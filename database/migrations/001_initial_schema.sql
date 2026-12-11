-- ============================================================================
-- PROVECHO DATABASE MIGRATION 001: INITIAL SCHEMA (PostgreSQL + PostGIS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Custom ENUM types
CREATE TYPE user_role AS ENUM ('donor', 'receiver', 'volunteer', 'admin');
CREATE TYPE org_type AS ENUM ('restaurant', 'hotel', 'caterer', 'event_organizer', 'cafeteria', 'ngo', 'orphanage', 'shelter', 'old_age_home', 'community_kitchen', 'other');
CREATE TYPE verification_status AS ENUM ('pending', 'verified', 'rejected', 'suspended');
CREATE TYPE listing_status AS ENUM ('draft', 'active', 'partially_claimed', 'claimed', 'expired', 'completed', 'cancelled', 'removed');
CREATE TYPE claim_status AS ENUM ('pending', 'accepted', 'rejected', 'cancelled', 'expired', 'released', 'completed');
CREATE TYPE reservation_status AS ENUM ('active', 'confirmed', 'released', 'expired');
CREATE TYPE pickup_status AS ENUM ('awaiting_confirmation', 'confirmed', 'volunteer_assigned', 'en_route', 'picked_up', 'delivered', 'no_show', 'cancelled');
CREATE TYPE storage_method AS ENUM ('hot_held', 'refrigerated', 'frozen', 'room_temperature');
CREATE TYPE report_status AS ENUM ('open', 'under_review', 'resolved', 'dismissed');

-- 1. USERS
CREATE TABLE users (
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
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_auth_id ON users(auth_user_id);

-- 2. ORGANIZATIONS
CREATE TABLE organizations (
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
CREATE INDEX idx_organizations_location ON organizations USING GIST(location);
CREATE INDEX idx_organizations_verification ON organizations(verification_status);
CREATE INDEX idx_organizations_city ON organizations(city);

-- 3. DONOR PROFILES
CREATE TABLE donor_profiles (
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
CREATE INDEX idx_donor_profiles_location ON donor_profiles USING GIST(default_location);

-- 4. RECEIVER PROFILES
CREATE TABLE receiver_profiles (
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
CREATE TABLE volunteers (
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
CREATE INDEX idx_volunteers_location ON volunteers USING GIST(base_location);
CREATE INDEX idx_volunteers_available ON volunteers(is_available) WHERE is_available = TRUE;

-- 6. FOOD CATEGORIES
CREATE TABLE food_categories (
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
CREATE TABLE food_listings (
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
CREATE INDEX idx_food_listings_location ON food_listings USING GIST(location);
CREATE INDEX idx_food_listings_status_safe ON food_listings(status, safe_until);
CREATE INDEX idx_food_listings_city ON food_listings(city);
CREATE INDEX idx_food_listings_donor ON food_listings(donor_user_id);

-- 8. FOOD SAFETY DETAILS
CREATE TABLE food_safety_details (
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
CREATE TABLE claims (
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
CREATE INDEX idx_claims_listing ON claims(listing_id);
CREATE INDEX idx_claims_receiver ON claims(receiver_user_id);
CREATE INDEX idx_claims_status ON claims(status);

-- 10. INVENTORY RESERVATIONS
CREATE TABLE inventory_reservations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    reserved_quantity NUMERIC(10, 2) NOT NULL CHECK (reserved_quantity > 0),
    status reservation_status NOT NULL DEFAULT 'active',
    expires_at TIMESTAMPTZ NOT NULL,
    released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_reservations_active_expiry ON inventory_reservations(status, expires_at) WHERE status = 'active';

-- 11. PICKUPS
CREATE TABLE pickups (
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
CREATE INDEX idx_pickups_volunteer ON pickups(volunteer_user_id);
CREATE INDEX idx_pickups_status ON pickups(status);

-- 12. NOTIFICATIONS
CREATE TABLE notifications (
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
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- 13. NOTIFICATION PREFERENCES
CREATE TABLE notification_preferences (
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
CREATE TABLE ratings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    claim_id UUID UNIQUE NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    rater_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rated_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ratings_rated_user ON ratings(rated_user_id);

-- 15. REPORTS
CREATE TABLE reports (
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
CREATE INDEX idx_reports_status ON reports(status);

-- 16. LISTING EVENTS (Status history & outbox support)
CREATE TABLE listing_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL, -- listed, claimed, claim_accepted, claim_rejected, claim_cancelled, reservation_expired, picked_up, delivered, expired, removed
    payload JSONB DEFAULT '{}'::jsonb,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_listing_events_unprocessed ON listing_events(processed, created_at) WHERE processed = FALSE;

-- 17. EVENT NOTICES (Community & scheduled surplus food notices)
CREATE TABLE event_notices (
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
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_user_id);
