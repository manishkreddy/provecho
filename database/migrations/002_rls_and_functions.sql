-- ============================================================================
-- PROVECHO DATABASE MIGRATION 002: ATOMIC CLAIM FUNCTIONS & ROW-LEVEL SECURITY
-- ============================================================================

-- Atomic Claim & Reservation Function
-- Prevents concurrent receivers from reserving more than available_quantity
CREATE OR REPLACE FUNCTION create_atomic_claim(
    p_listing_id UUID,
    p_receiver_user_id UUID,
    p_receiver_org_id UUID,
    p_requested_quantity NUMERIC,
    p_idempotency_key TEXT,
    p_notes TEXT DEFAULT NULL,
    p_reservation_minutes INTEGER DEFAULT 30
)
RETURNS TABLE(claim_id UUID, reservation_id UUID, remaining_available NUMERIC) AS $$
DECLARE
    v_existing_claim_id UUID;
    v_existing_res_id UUID;
    v_available NUMERIC;
    v_safe_until TIMESTAMPTZ;
    v_status listing_status;
    v_org_verified verification_status;
    v_claim_id UUID;
    v_res_id UUID;
BEGIN
    -- 1. Idempotency check
    SELECT c.id, r.id INTO v_existing_claim_id, v_existing_res_id
    FROM claims c
    LEFT JOIN inventory_reservations r ON r.claim_id = c.id
    WHERE c.idempotency_key = p_idempotency_key;

    IF v_existing_claim_id IS NOT NULL THEN
        SELECT fl.available_quantity INTO v_available FROM food_listings fl WHERE fl.id = p_listing_id;
        RETURN QUERY SELECT v_existing_claim_id, v_existing_res_id, v_available;
        RETURN;
    END IF;

    -- 2. Verify receiver organization is verified
    SELECT verification_status INTO v_org_verified
    FROM organizations
    WHERE id = p_receiver_org_id AND owner_user_id = p_receiver_user_id;

    IF v_org_verified IS DISTINCT FROM 'verified' THEN
        RAISE EXCEPTION 'Receiver organization must be verified before claiming food';
    END IF;

    -- 3. Lock listing row FOR UPDATE to prevent race conditions
    SELECT available_quantity, safe_until, status
    INTO v_available, v_safe_until, v_status
    FROM food_listings
    WHERE id = p_listing_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Food listing not found';
    END IF;

    IF v_status NOT IN ('active', 'partially_claimed') THEN
        RAISE EXCEPTION 'Food listing is no longer available (status: %)', v_status;
    END IF;

    IF v_safe_until <= NOW() THEN
        RAISE EXCEPTION 'Food listing has passed its safe-to-eat deadline';
    END IF;

    IF p_requested_quantity <= 0 OR p_requested_quantity > v_available THEN
        RAISE EXCEPTION 'Requested quantity (%) exceeds available quantity (%)', p_requested_quantity, v_available;
    END IF;

    -- 4. Deduct from available and add to reserved
    UPDATE food_listings
    SET available_quantity = available_quantity - p_requested_quantity,
        reserved_quantity = reserved_quantity + p_requested_quantity,
        status = CASE WHEN (available_quantity - p_requested_quantity) = 0 THEN 'claimed'::listing_status ELSE 'partially_claimed'::listing_status END,
        updated_at = NOW()
    WHERE id = p_listing_id
    RETURNING available_quantity INTO v_available;

    -- 5. Insert claim
    INSERT INTO claims (
        listing_id, receiver_user_id, receiver_org_id,
        requested_quantity, idempotency_key, status, notes, expires_at
    ) VALUES (
        p_listing_id, p_receiver_user_id, p_receiver_org_id,
        p_requested_quantity, p_idempotency_key, 'pending', p_notes,
        LEAST(v_safe_until, NOW() + make_interval(mins => p_reservation_minutes))
    )
    RETURNING id INTO v_claim_id;

    -- 6. Insert inventory reservation
    INSERT INTO inventory_reservations (
        listing_id, claim_id, reserved_quantity, status, expires_at
    ) VALUES (
        p_listing_id, v_claim_id, p_requested_quantity, 'active',
        LEAST(v_safe_until, NOW() + make_interval(mins => p_reservation_minutes))
    )
    RETURNING id INTO v_res_id;

    -- 7. Record listing event for outbox/audit
    INSERT INTO listing_events (listing_id, actor_user_id, event_type, payload)
    VALUES (p_listing_id, p_receiver_user_id, 'claimed', jsonb_build_object('claim_id', v_claim_id, 'quantity', p_requested_quantity));

    RETURN QUERY SELECT v_claim_id, v_res_id, v_available;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES FOR SUPABASE CLIENT ACCESS
-- Note: NestJS backend connects with service role / privileged DB role and
-- enforces full RBAC. RLS protects direct Supabase client queries (Realtime).
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickups ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users read own profile"
ON users FOR SELECT
USING (auth.uid() = auth_user_id);

-- Active food listings are publicly readable (exact_pickup_address is omitted in public API/views)
CREATE POLICY "Public read active listings"
ON food_listings FOR SELECT
USING (status IN ('active', 'partially_claimed'));

-- Users can read their own notifications (for Supabase Realtime subscriptions)
CREATE POLICY "Users read own notifications"
ON notifications FOR SELECT
USING (
    user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
);

-- Receivers and donors can read claims they are party to
CREATE POLICY "Parties read own claims"
ON claims FOR SELECT
USING (
    receiver_user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
    OR listing_id IN (
        SELECT id FROM food_listings WHERE donor_user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
    )
);
