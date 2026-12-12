-- Phase 5: logistics, volunteers and delivery (Provecho 2.0 spec, Parts 7 and 8).
--
-- * A receiver chooses, per request, whether they collect the food themselves
--   ('self_pickup') or need a volunteer to bring it ('volunteer').
-- * Only volunteer-mode pickups are offered to volunteers as open tasks.
-- * A volunteer confirms collection with a one-time code the donor shows them,
--   and the drop-off with a one-time code the receiver shows them.
-- * Any party can flag a problem, which puts the pickup on hold ('disputed')
--   until an admin resolves it.
-- * Volunteers record their area, service radius and vehicle, and we keep the
--   distance they have travelled (straight-line estimate) for later
--   reimbursement. No money moves in this phase.

-- 1. New pickup status. Not used anywhere in this file, so it is safe to add in
--    the same transaction.
ALTER TYPE pickup_status ADD VALUE IF NOT EXISTS 'disputed';

-- 2. The receiver's choice, made when they request food (and changeable later).
ALTER TABLE claims ADD COLUMN IF NOT EXISTS delivery_mode TEXT NOT NULL DEFAULT 'self_pickup';
ALTER TABLE claims DROP CONSTRAINT IF EXISTS chk_claims_delivery_mode;
ALTER TABLE claims ADD CONSTRAINT chk_claims_delivery_mode CHECK (delivery_mode IN ('self_pickup', 'volunteer'));

-- 3. Pickup logistics fields.
ALTER TABLE pickups
    ADD COLUMN IF NOT EXISTS delivery_mode TEXT NOT NULL DEFAULT 'self_pickup',
    ADD COLUMN IF NOT EXISTS transport_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS volunteer_assigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS en_route_at TIMESTAMPTZ,
    -- Six-digit one-time codes. The donor sees pickup_code, the receiver sees
    -- delivery_code; the volunteer types them in. Cleared once used.
    ADD COLUMN IF NOT EXISTS pickup_code TEXT,
    ADD COLUMN IF NOT EXISTS delivery_code TEXT,
    ADD COLUMN IF NOT EXISTS pickup_code_attempts SMALLINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS delivery_code_attempts SMALLINT NOT NULL DEFAULT 0,
    -- Straight-line distance from the pickup point to the receiver, in km.
    ADD COLUMN IF NOT EXISTS distance_km NUMERIC(7, 2),
    ADD COLUMN IF NOT EXISTS disputed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS disputed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS dispute_reason TEXT,
    ADD COLUMN IF NOT EXISTS status_before_dispute pickup_status,
    ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS resolution_note TEXT;

UPDATE pickups SET delivery_mode = 'volunteer' WHERE NOT is_direct_collection;

ALTER TABLE pickups DROP CONSTRAINT IF EXISTS chk_pickups_delivery_mode;
ALTER TABLE pickups ADD CONSTRAINT chk_pickups_delivery_mode CHECK (delivery_mode IN ('self_pickup', 'volunteer'));
ALTER TABLE pickups DROP CONSTRAINT IF EXISTS chk_pickups_codes;
ALTER TABLE pickups ADD CONSTRAINT chk_pickups_codes CHECK (
    (pickup_code IS NULL OR pickup_code ~ '^[0-9]{6}$') AND (delivery_code IS NULL OR delivery_code ~ '^[0-9]{6}$')
);
ALTER TABLE pickups DROP CONSTRAINT IF EXISTS chk_pickups_dispute_reason;
ALTER TABLE pickups ADD CONSTRAINT chk_pickups_dispute_reason CHECK (dispute_reason IS NULL OR length(dispute_reason) <= 1000);

CREATE INDEX IF NOT EXISTS idx_pickups_open_tasks ON pickups(created_at)
    WHERE delivery_mode = 'volunteer' AND volunteer_user_id IS NULL;

-- 4. Volunteer profile details.
ALTER TABLE volunteers
    ADD COLUMN IF NOT EXISTS area_label TEXT,
    ADD COLUMN IF NOT EXISTS vehicle_details TEXT,
    ADD COLUMN IF NOT EXISTS total_distance_km NUMERIC(10, 2) NOT NULL DEFAULT 0;

ALTER TABLE volunteers DROP CONSTRAINT IF EXISTS chk_volunteers_profile;
ALTER TABLE volunteers ADD CONSTRAINT chk_volunteers_profile CHECK (
    vehicle_type IN ('bicycle', 'two_wheeler', 'car', 'van')
    AND service_radius_km BETWEEN 1 AND 50
    AND (area_label IS NULL OR length(area_label) <= 80)
    AND (vehicle_details IS NULL OR length(vehicle_details) <= 120)
);

-- 5. Tasks a volunteer said no to, so we stop offering them.
CREATE TABLE IF NOT EXISTS volunteer_task_declines (
    pickup_id UUID NOT NULL REFERENCES pickups(id) ON DELETE CASCADE,
    volunteer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (pickup_id, volunteer_user_id)
);

-- Same rule as every other table: the site talks to the database only through
-- the backend, so the Data API roles get nothing.
ALTER TABLE volunteer_task_declines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON volunteer_task_declines FROM anon, authenticated;
