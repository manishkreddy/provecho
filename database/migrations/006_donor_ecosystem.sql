-- ============================================================================
-- 006: Donor ecosystem and fuller donation details (Provecho 2.0, Phase 2)
--
-- * Donor categories (restaurants, caterers, hostels/PGs, hotels, households, other)
--   with sub-types, a public display name and an opt-in public profile.
-- * New organisation types for donor businesses, and an optional FSSAI number.
-- * New donation fields: cooked/raw/packaged, packing style, diet type, servings,
--   pickup window, and the version of the safety declaration the donor accepted.
-- * New food categories (rice dishes, snacks, fruits, vegetables, other).
-- * Requests are refused once the pickup window has closed.
--
-- Safe to run on the live database: only adds columns, constraints that existing
-- rows already satisfy, and new lookup rows. No data is removed.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Organisation types used by donor businesses
--    (ADD VALUE can run in a transaction as long as the value isn't used in it.)
-- ---------------------------------------------------------------------------
ALTER TYPE org_type ADD VALUE IF NOT EXISTS 'hostel';
ALTER TYPE org_type ADD VALUE IF NOT EXISTS 'bakery';
ALTER TYPE org_type ADD VALUE IF NOT EXISTS 'supermarket';
ALTER TYPE org_type ADD VALUE IF NOT EXISTS 'marriage_hall';

-- FSSAI licence / registration numbers are 14 digits. Optional: households and
-- small donors don't have one.
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS fssai_number TEXT;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS chk_org_fssai_number;
ALTER TABLE organizations
    ADD CONSTRAINT chk_org_fssai_number CHECK (fssai_number IS NULL OR fssai_number ~ '^[0-9]{14}$');

-- ---------------------------------------------------------------------------
-- 2. Donor profiles: category, sub-type, public name, opt-in public profile
-- ---------------------------------------------------------------------------
ALTER TABLE donor_profiles
    ADD COLUMN IF NOT EXISTS donor_category TEXT NOT NULL DEFAULT 'household',
    ADD COLUMN IF NOT EXISTS donor_subtype TEXT,
    ADD COLUMN IF NOT EXISTS display_name TEXT,
    ADD COLUMN IF NOT EXISTS public_area TEXT,
    ADD COLUMN IF NOT EXISTS city TEXT,
    ADD COLUMN IF NOT EXISTS about TEXT,
    ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS profile_completed_at TIMESTAMPTZ;

-- Carry over the old free-text donor_type.
UPDATE donor_profiles
SET donor_category = CASE donor_type
        WHEN 'restaurant' THEN 'restaurant'
        WHEN 'hotel' THEN 'hotel'
        WHEN 'caterer' THEN 'caterer'
        WHEN 'individual' THEN 'household'
        ELSE 'other'
    END
WHERE profile_completed_at IS NULL;

ALTER TABLE donor_profiles DROP CONSTRAINT IF EXISTS chk_donor_category;
ALTER TABLE donor_profiles
    ADD CONSTRAINT chk_donor_category CHECK (
        donor_category IN ('restaurant', 'caterer', 'hostel_pg', 'hotel', 'household', 'other')
    );

ALTER TABLE donor_profiles DROP CONSTRAINT IF EXISTS chk_donor_subtype;
ALTER TABLE donor_profiles
    ADD CONSTRAINT chk_donor_subtype CHECK (
        donor_subtype IS NULL OR
        (donor_category = 'restaurant' AND donor_subtype IN ('independent_restaurant', 'restaurant_chain', 'cafe', 'fast_food')) OR
        (donor_category = 'caterer' AND donor_subtype IN ('wedding_caterer', 'corporate_caterer', 'party_caterer', 'institutional_caterer', 'professional_caterer')) OR
        (donor_category = 'hostel_pg' AND donor_subtype IN ('college_hostel', 'private_hostel', 'paying_guest', 'student_mess')) OR
        (donor_category = 'hotel' AND donor_subtype IN ('hotel', 'resort', 'guest_house')) OR
        (donor_category = 'household' AND donor_subtype IN ('family', 'home_kitchen', 'community_kitchen')) OR
        (donor_category = 'other' AND donor_subtype IN ('college_canteen', 'corporate_cafeteria', 'bakery', 'supermarket', 'event_organizer', 'marriage_hall'))
    );

ALTER TABLE donor_profiles DROP CONSTRAINT IF EXISTS chk_donor_profile_text_lengths;
ALTER TABLE donor_profiles
    ADD CONSTRAINT chk_donor_profile_text_lengths CHECK (
        (display_name IS NULL OR char_length(display_name) BETWEEN 2 AND 120) AND
        (public_area IS NULL OR char_length(public_area) <= 120) AND
        (city IS NULL OR char_length(city) <= 80) AND
        (about IS NULL OR char_length(about) <= 600)
    );

CREATE INDEX IF NOT EXISTS idx_donor_profiles_public
    ON donor_profiles (donor_category) WHERE is_public = TRUE;

-- ---------------------------------------------------------------------------
-- 3. Donation details
-- ---------------------------------------------------------------------------
ALTER TABLE food_listings
    ADD COLUMN IF NOT EXISTS food_form TEXT,
    ADD COLUMN IF NOT EXISTS packing_style TEXT,
    ADD COLUMN IF NOT EXISTS diet_type TEXT,
    ADD COLUMN IF NOT EXISTS servings_estimate INTEGER,
    ADD COLUMN IF NOT EXISTS pickup_window_start TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS pickup_window_end TIMESTAMPTZ;

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_food_form;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_food_form CHECK (food_form IS NULL OR food_form IN ('cooked', 'raw', 'packaged'));

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_packing_style;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_packing_style CHECK (
        packing_style IS NULL OR packing_style IN ('individually_packed', 'bulk_packed', 'loose')
    );

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_diet_type;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_diet_type CHECK (
        diet_type IS NULL OR diet_type IN ('vegetarian', 'vegan', 'contains_egg', 'non_vegetarian')
    );

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_servings;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_servings CHECK (
        servings_estimate IS NULL OR (servings_estimate > 0 AND servings_estimate <= 100000)
    );

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_pickup_window;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_pickup_window CHECK (
        (pickup_window_start IS NULL OR pickup_window_end IS NULL OR pickup_window_end > pickup_window_start)
        AND (pickup_window_end IS NULL OR pickup_window_end <= safe_until)
    );

-- Fill diet type for existing listings that were tagged vegetarian/vegan.
UPDATE food_listings
SET diet_type = CASE WHEN 'vegan' = ANY(dietary_tags) THEN 'vegan' ELSE 'vegetarian' END
WHERE diet_type IS NULL AND dietary_tags && ARRAY['vegetarian', 'vegan'];

CREATE INDEX IF NOT EXISTS idx_food_listings_diet_type ON food_listings (diet_type);

-- Which wording of the food safety declaration the donor ticked (for accountability).
ALTER TABLE food_safety_details
    ADD COLUMN IF NOT EXISTS declaration_version TEXT,
    ADD COLUMN IF NOT EXISTS declared_at TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- 4. Food categories used by the new donation form and (later) Find Food filters
-- ---------------------------------------------------------------------------
INSERT INTO food_categories (slug, name_en, name_kn, name_hi, icon_name, default_shelf_life_hours) VALUES
('rice-dishes', 'Rice Dishes', 'ಅನ್ನದ ಖಾದ್ಯಗಳು', 'चावल के व्यंजन', 'soup', 4),
('snacks', 'Snacks & Sweets', 'ತಿಂಡಿ ಮತ್ತು ಸಿಹಿ', 'नाश्ता और मिठाई', 'cookie', 8),
('fruits', 'Fruits', 'ಹಣ್ಣುಗಳು', 'फल', 'apple', 48),
('vegetables', 'Vegetables', 'ತರಕಾರಿಗಳು', 'सब्ज़ियाँ', 'carrot', 48),
('other-food', 'Other Food', 'ಇತರೆ ಆಹಾರ', 'अन्य भोजन', 'utensils', 4)
ON CONFLICT (slug) DO NOTHING;

-- "Fresh produce" is replaced by separate Fruits and Vegetables for new donations.
-- Existing listings keep their category.
UPDATE food_categories SET is_active = FALSE WHERE slug = 'fresh-produce';

-- ---------------------------------------------------------------------------
-- 5. Requests: refuse once the donor's pickup window has closed (same as 003
--    otherwise), and don't hold a reservation past the end of the window.
-- ---------------------------------------------------------------------------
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
    v_pickup_end TIMESTAMPTZ;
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
    SELECT available_quantity, safe_until, status, pickup_window_end
    INTO v_available, v_safe_until, v_status, v_pickup_end
    FROM food_listings
    WHERE id = p_listing_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Food listing not found';
    END IF;

    -- 3b. Re-check idempotency now that we hold the listing lock. A concurrent
    -- retry with the same key may have committed while we waited; return its
    -- claim instead of failing on the unique idempotency_key constraint.
    SELECT c.id, r.id INTO v_existing_claim_id, v_existing_res_id
    FROM claims c
    LEFT JOIN inventory_reservations r ON r.claim_id = c.id
    WHERE c.idempotency_key = p_idempotency_key;

    IF v_existing_claim_id IS NOT NULL THEN
        RETURN QUERY SELECT v_existing_claim_id, v_existing_res_id, v_available;
        RETURN;
    END IF;

    IF v_status NOT IN ('active', 'partially_claimed') THEN
        RAISE EXCEPTION 'Food listing is no longer available (status: %)', v_status;
    END IF;

    IF v_safe_until <= NOW() THEN
        RAISE EXCEPTION 'Food listing has passed its safe-to-eat deadline';
    END IF;

    IF v_pickup_end IS NOT NULL AND v_pickup_end <= NOW() THEN
        RAISE EXCEPTION 'The pickup time for this donation has ended';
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
        LEAST(v_safe_until, COALESCE(v_pickup_end, v_safe_until), NOW() + make_interval(mins => p_reservation_minutes))
    )
    RETURNING id INTO v_claim_id;

    -- 6. Insert inventory reservation
    INSERT INTO inventory_reservations (
        listing_id, claim_id, reserved_quantity, status, expires_at
    ) VALUES (
        p_listing_id, v_claim_id, p_requested_quantity, 'active',
        LEAST(v_safe_until, COALESCE(v_pickup_end, v_safe_until), NOW() + make_interval(mins => p_reservation_minutes))
    )
    RETURNING id INTO v_res_id;

    -- 7. Record listing event for outbox/audit
    INSERT INTO listing_events (listing_id, actor_user_id, event_type, payload)
    VALUES (p_listing_id, p_receiver_user_id, 'claimed', jsonb_build_object('claim_id', v_claim_id, 'quantity', p_requested_quantity));

    RETURN QUERY SELECT v_claim_id, v_res_id, v_available;
END;
$$ LANGUAGE plpgsql;

ALTER FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    FROM PUBLIC, anon, authenticated;
