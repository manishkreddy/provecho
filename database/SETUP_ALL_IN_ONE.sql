-- ============================================================================
-- PROVECHO DATABASE MIGRATION 001: INITIAL SCHEMA (PostgreSQL + PostGIS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Custom ENUM types
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('donor', 'receiver', 'volunteer', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE org_type AS ENUM ('restaurant', 'hotel', 'caterer', 'event_organizer', 'cafeteria', 'ngo', 'orphanage', 'shelter', 'old_age_home', 'community_kitchen', 'other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE verification_status AS ENUM ('pending', 'verified', 'rejected', 'suspended'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE listing_status AS ENUM ('draft', 'active', 'partially_claimed', 'claimed', 'expired', 'completed', 'cancelled', 'removed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE claim_status AS ENUM ('pending', 'accepted', 'rejected', 'cancelled', 'expired', 'released', 'completed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE reservation_status AS ENUM ('active', 'confirmed', 'released', 'expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pickup_status AS ENUM ('awaiting_confirmation', 'confirmed', 'volunteer_assigned', 'en_route', 'picked_up', 'delivered', 'no_show', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE storage_method AS ENUM ('hot_held', 'refrigerated', 'frozen', 'room_temperature'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE report_status AS ENUM ('open', 'under_review', 'resolved', 'dismissed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_user_id UUID UNIQUE NOT NULL, -- Maps to Supabase auth.users(id)
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone_hint TEXT,
    role user_role NOT NULL DEFAULT 'donor',
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'kn', 'hi')),
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_user_id);

-- 2. ORGANIZATIONS
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type org_type NOT NULL,
    registration_number TEXT,
    description TEXT,
    city TEXT NOT NULL,
    state TEXT,
    country TEXT NOT NULL DEFAULT 'India',
    approximate_area TEXT NOT NULL, -- Publicly safe neighborhood/area label
    exact_address TEXT NOT NULL,    -- Protected: only revealed after claim authorization
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    verification_status verification_status NOT NULL DEFAULT 'pending',
    verification_doc_urls TEXT[] DEFAULT '{}',
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_organizations_location ON organizations USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_organizations_verification ON organizations(verification_status);
CREATE INDEX IF NOT EXISTS idx_organizations_city ON organizations(city);

-- 3. DONOR PROFILES
CREATE TABLE IF NOT EXISTS donor_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    donor_type TEXT NOT NULL DEFAULT 'individual', -- individual, restaurant, hotel, caterer, event, cafeteria
    default_pickup_area TEXT,
    default_exact_address TEXT,
    default_location GEOGRAPHY(POINT, 4326),
    total_donations_count INTEGER NOT NULL DEFAULT 0,
    total_portions_donated NUMERIC(12, 2) NOT NULL DEFAULT 0,
    average_rating NUMERIC(3, 2) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_donor_profiles_location ON donor_profiles USING GIST(default_location);

-- 4. RECEIVER PROFILES
CREATE TABLE IF NOT EXISTS receiver_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    daily_capacity_portions INTEGER NOT NULL DEFAULT 50 CHECK (daily_capacity_portions > 0),
    max_pickup_radius_km NUMERIC(6, 2) NOT NULL DEFAULT 15.0 CHECK (max_pickup_radius_km > 0),
    accepted_categories TEXT[] DEFAULT '{}', -- Empty means all categories
    dietary_restrictions TEXT[] DEFAULT '{}',
    has_own_transport BOOLEAN NOT NULL DEFAULT FALSE,
    last_received_at TIMESTAMPTZ, -- Used for fairness scoring in matching engine
    total_collections_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. VOLUNTEERS
CREATE TABLE IF NOT EXISTS volunteers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    city TEXT NOT NULL,
    base_location GEOGRAPHY(POINT, 4326),
    service_radius_km NUMERIC(6, 2) NOT NULL DEFAULT 10.0,
    vehicle_type TEXT NOT NULL DEFAULT 'two_wheeler', -- bicycle, two_wheeler, car, van
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    completed_tasks_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_volunteers_location ON volunteers USING GIST(base_location);
CREATE INDEX IF NOT EXISTS idx_volunteers_available ON volunteers(is_available) WHERE is_available = TRUE;

-- 6. FOOD CATEGORIES
CREATE TABLE IF NOT EXISTS food_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    name_en TEXT NOT NULL,
    name_kn TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    icon_name TEXT NOT NULL DEFAULT 'utensils',
    default_shelf_life_hours INTEGER NOT NULL DEFAULT 4,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. FOOD LISTINGS
CREATE TABLE IF NOT EXISTS food_listings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    category_id UUID NOT NULL REFERENCES food_categories(id),
    title TEXT NOT NULL,
    description TEXT,
    total_quantity NUMERIC(10, 2) NOT NULL CHECK (total_quantity > 0),
    available_quantity NUMERIC(10, 2) NOT NULL CHECK (available_quantity >= 0),
    reserved_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    collected_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (collected_quantity >= 0),
    quantity_unit TEXT NOT NULL DEFAULT 'portions' CHECK (quantity_unit IN ('portions', 'kg', 'liters', 'boxes', 'packets')),
    prepared_at TIMESTAMPTZ NOT NULL,
    safe_until TIMESTAMPTZ NOT NULL,
    city TEXT NOT NULL,
    approximate_area TEXT NOT NULL, -- Shown publicly
    exact_pickup_address TEXT NOT NULL, -- Protected until claim accepted
    pickup_instructions TEXT,
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    image_urls TEXT[] DEFAULT '{}',
    dietary_tags TEXT[] DEFAULT '{}', -- e.g. vegetarian, vegan, halal, gluten_free
    status listing_status NOT NULL DEFAULT 'active',
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_listing_quantities CHECK (available_quantity + reserved_quantity + collected_quantity <= total_quantity),
    CONSTRAINT chk_safe_until_after_prepared CHECK (safe_until > prepared_at)
);
CREATE INDEX IF NOT EXISTS idx_food_listings_location ON food_listings USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_food_listings_status_safe ON food_listings(status, safe_until);
CREATE INDEX IF NOT EXISTS idx_food_listings_city ON food_listings(city);
CREATE INDEX IF NOT EXISTS idx_food_listings_donor ON food_listings(donor_user_id);

-- 8. FOOD SAFETY DETAILS
CREATE TABLE IF NOT EXISTS food_safety_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID UNIQUE NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    storage_method storage_method NOT NULL DEFAULT 'room_temperature',
    temperature_celsius NUMERIC(5, 2),
    allergens TEXT[] DEFAULT '{}', -- nuts, dairy, gluten, soy, eggs, shellfish
    packaging_condition TEXT NOT NULL DEFAULT 'sealed_food_grade',
    donor_safety_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    safety_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. CLAIMS
CREATE TABLE IF NOT EXISTS claims (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    receiver_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    requested_quantity NUMERIC(10, 2) NOT NULL CHECK (requested_quantity > 0),
    idempotency_key TEXT UNIQUE NOT NULL,
    status claim_status NOT NULL DEFAULT 'pending',
    notes TEXT,
    rejection_reason TEXT,
    accepted_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_claims_listing ON claims(listing_id);
CREATE INDEX IF NOT EXISTS idx_claims_receiver ON claims(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);

-- 10. INVENTORY RESERVATIONS
CREATE TABLE IF NOT EXISTS inventory_reservations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    reserved_quantity NUMERIC(10, 2) NOT NULL CHECK (reserved_quantity > 0),
    status reservation_status NOT NULL DEFAULT 'active',
    expires_at TIMESTAMPTZ NOT NULL,
    released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reservations_active_expiry ON inventory_reservations(status, expires_at) WHERE status = 'active';

-- 11. PICKUPS
CREATE TABLE IF NOT EXISTS pickups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    volunteer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_direct_collection BOOLEAN NOT NULL DEFAULT TRUE,
    status pickup_status NOT NULL DEFAULT 'awaiting_confirmation',
    scheduled_pickup_time TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    handover_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pickups_volunteer ON pickups(volunteer_user_id);
CREATE INDEX IF NOT EXISTS idx_pickups_status ON pickups(status);

-- 12. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- new_nearby_food, new_request, request_accepted, request_rejected, pickup_reminder, collected, delivered, expiring_soon, verification_update
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    action_url TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- 13. NOTIFICATION PREFERENCES
CREATE TABLE IF NOT EXISTS notification_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    fcm_token TEXT,
    nearby_food_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    claim_updates BOOLEAN NOT NULL DEFAULT TRUE,
    pickup_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. RATINGS
CREATE TABLE IF NOT EXISTS ratings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    rater_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rated_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ratings_rated_user ON ratings(rated_user_id);

-- 15. REPORTS
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    listing_id UUID REFERENCES food_listings(id) ON DELETE SET NULL,
    reported_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    details TEXT,
    status report_status NOT NULL DEFAULT 'open',
    resolved_by UUID REFERENCES users(id),
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);

-- 16. LISTING EVENTS (Status history & outbox support)
CREATE TABLE IF NOT EXISTS listing_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL, -- listed, claimed, claim_accepted, claim_rejected, claim_cancelled, reservation_expired, picked_up, delivered, expired, removed
    payload JSONB DEFAULT '{}'::jsonb,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_listing_events_unprocessed ON listing_events(processed, created_at) WHERE processed = FALSE;

-- 17. EVENT NOTICES (Community & scheduled surplus food notices)
CREATE TABLE IF NOT EXISTS event_notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organizer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL, -- wedding, conference, festival, campus_event
    city TEXT NOT NULL,
    approximate_area TEXT NOT NULL,
    expected_surplus_portions INTEGER NOT NULL CHECK (expected_surplus_portions > 0),
    event_end_at TIMESTAMPTZ NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_user_id);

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
DROP POLICY IF EXISTS "Users read own profile" ON users;
CREATE POLICY "Users read own profile" ON users FOR SELECT
USING (auth.uid() = auth_user_id);

-- Active food listings are publicly readable (exact_pickup_address is omitted in public API/views)
DROP POLICY IF EXISTS "Public read active listings" ON food_listings;
CREATE POLICY "Public read active listings" ON food_listings FOR SELECT
USING (status IN ('active', 'partially_claimed'));

-- Users can read their own notifications (for Supabase Realtime subscriptions)
DROP POLICY IF EXISTS "Users read own notifications" ON notifications;
CREATE POLICY "Users read own notifications" ON notifications FOR SELECT
USING (
    user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
);

-- Receivers and donors can read claims they are party to
DROP POLICY IF EXISTS "Parties read own claims" ON claims;
CREATE POLICY "Parties read own claims" ON claims FOR SELECT
USING (
    receiver_user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
    OR listing_id IN (
        SELECT id FROM food_listings WHERE donor_user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid())
    )
);

-- ============================================================================
-- PROVECHO DEMONSTRATION SEED DATA (CLEARLY LABELLED AS DEMO DATA)
-- ============================================================================

-- Food Categories (English, Kannada, Hindi)
INSERT INTO food_categories (slug, name_en, name_kn, name_hi, icon_name, default_shelf_life_hours) VALUES
('cooked-meals', 'Cooked Meals', 'ಬೇಯಿಸಿದ ಆಹಾರ', 'पका हुआ भोजन', 'utensils', 4),
('fresh-produce', 'Fresh Fruits & Vegetables', 'ತಾಜಾ ಹಣ್ಣು ಮತ್ತು ತರಕಾರಿ', 'ताज़े फल और सब्ज़ियाँ', 'apple', 24),
('bakery-bread', 'Bakery & Bread', 'ಬೇಕರಿ ಮತ್ತು ಬ್ರೆಡ್', 'बेकरी और ब्रेड', 'croissant', 12),
('dairy-beverages', 'Dairy & Beverages', 'ಹಾಲು ಮತ್ತು ಪಾನೀಯಗಳು', 'डेयरी और पेय', 'milk', 8),
('packaged-grains', 'Packaged & Dry Grains', 'ಪ್ಯಾಕ್ ಮಾಡಿದ ಧಾನ್ಯಗಳು', 'पैक्ड अनाज और राशन', 'package', 72)
ON CONFLICT (slug) DO NOTHING;

-- Demo Users (Replace auth_user_id with real Supabase Auth UUIDs in production)
INSERT INTO users (id, auth_user_id, email, full_name, role, preferred_language) VALUES
('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'demo.donor@provecho.example', 'Green Leaf Kitchen (Demo)', 'donor', 'en'),
('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', 'demo.receiver@provecho.example', 'Harbor Haven Shelter (Demo)', 'receiver', 'en'),
('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3', 'demo.volunteer@provecho.example', 'Asha Volunteer (Demo)', 'volunteer', 'kn'),
('44444444-4444-4444-4444-444444444444', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4', 'admin@provecho.example', 'Provecho Admin (Demo)', 'admin', 'en')
ON CONFLICT (email) DO NOTHING;

-- Demo Organizations
INSERT INTO organizations (id, owner_user_id, name, type, registration_number, city, state, approximate_area, exact_address, location, verification_status, verified_at) VALUES
('55555555-5555-5555-5555-555555555551', '11111111-1111-1111-1111-111111111111', 'Green Leaf Kitchen (Demo)', 'restaurant', 'DEMO-DONOR-001', 'Bengaluru', 'Karnataka', 'Indiranagar 100ft Road', '42, 100 Feet Road, Indiranagar, Bengaluru 560038', ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography, 'verified', NOW()),
('55555555-5555-5555-5555-555555555552', '22222222-2222-2222-2222-222222222222', 'Harbor Haven Shelter (Demo)', 'shelter', 'DEMO-NGO-001', 'Bengaluru', 'Karnataka', 'Koramangala 4th Block', '18, 4th Block, Koramangala, Bengaluru 560034', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, 'verified', NOW())
ON CONFLICT (id) DO NOTHING;

INSERT INTO donor_profiles (user_id, organization_id, donor_type, default_pickup_area, default_exact_address, default_location) VALUES
('11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555551', 'restaurant', 'Indiranagar 100ft Road', '42, 100 Feet Road, Indiranagar, Bengaluru 560038', ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO receiver_profiles (user_id, organization_id, daily_capacity_portions, max_pickup_radius_km, has_own_transport) VALUES
('22222222-2222-2222-2222-222222222222', '55555555-5555-5555-5555-555555555552', 120, 15.0, TRUE)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO volunteers (user_id, city, base_location, service_radius_km, vehicle_type, is_available) VALUES
('33333333-3333-3333-3333-333333333333', 'Bengaluru', ST_SetSRID(ST_MakePoint(77.6300, 12.9550), 4326)::geography, 12.0, 'two_wheeler', TRUE)
ON CONFLICT (user_id) DO NOTHING;

-- Demo Food Listings
INSERT INTO food_listings (
    id, donor_user_id, organization_id, category_id, title, description,
    total_quantity, available_quantity, quantity_unit,
    prepared_at, safe_until, city, approximate_area, exact_pickup_address,
    pickup_instructions, location, dietary_tags, status, is_demo
)
SELECT
    '66666666-6666-6666-6666-666666666661',
    '11111111-1111-1111-1111-111111111111',
    '55555555-5555-5555-5555-555555555551',
    fc.id,
    'Vegetable Pulao & Dal Tadka (Demo)',
    'Freshly prepared surplus lunch portions packed in food-grade steel/insulated containers.',
    50, 50, 'portions',
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '4 hours',
    'Bengaluru',
    'Indiranagar 100ft Road',
    '42, 100 Feet Road, Indiranagar, Bengaluru 560038',
    'Ask for Kitchen Manager at the side delivery gate.',
    ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography,
    ARRAY['vegetarian'],
    'active',
    TRUE
FROM food_categories fc WHERE fc.slug = 'cooked-meals'
ON CONFLICT (id) DO NOTHING;

INSERT INTO food_safety_details (listing_id, storage_method, temperature_celsius, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666666-6666-6666-6666-666666666661', 'hot_held', 65.0, ARRAY['dairy'], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;
