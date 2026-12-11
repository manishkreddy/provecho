-- ============================================================================
-- PROVECHO DATABASE MIGRATION 005: FOOD SAFETY INCIDENTS, BATCH TRACING,
-- DONOR POSTING RESTRICTIONS AND VOLUNTEER VETTING
--
-- Safe to run more than once. Nothing here deletes data.
--
-- Run 003 before this one if it has not been applied yet. 003 replaces the
-- claim function, which drops the search_path that 004 set, so step 7 below
-- sets it again.
--
-- Note for Supabase: "ALTER TYPE ... ADD VALUE" cannot be used in the same
-- transaction that adds it, so nothing in this file uses the new 'suspended'
-- listing status; the backend code does.
-- ============================================================================

-- 1. A listing can be paused while a food safety report is checked.
ALTER TYPE listing_status ADD VALUE IF NOT EXISTS 'suspended';

-- 2. Batch traceability. Every listing gets a batch ID. A donor can put a new
--    listing in the same batch as an earlier one (same pot, same preparation);
--    otherwise each listing is its own batch. Never assume two listings share a
--    batch unless the donor said so.
ALTER TABLE food_listings
    ADD COLUMN IF NOT EXISTS batch_id UUID NOT NULL DEFAULT uuid_generate_v4();
CREATE INDEX IF NOT EXISTS idx_food_listings_batch ON food_listings(batch_id);

-- 3. Donor posting restriction (separate from suspending the whole account).
--    Set by an admin while an incident is investigated; the reason is kept.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS posting_restricted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS posting_restriction_reason TEXT,
    ADD COLUMN IF NOT EXISTS posting_restricted_by UUID REFERENCES users(id);

-- 4. Volunteer vetting. New and existing volunteers start as 'pending' and
--    cannot take pickups (or see pickup addresses) until an admin approves them.
ALTER TABLE volunteers
    ADD COLUMN IF NOT EXISTS verification_status verification_status NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_volunteers_verification ON volunteers(verification_status);

-- 5. Food safety incidents.
--    Links to the listing and user are SET NULL on delete so that deleting an
--    account never deletes an incident; the snapshot columns keep what was
--    reported. Rows can't be deleted at all (trigger below).
CREATE TABLE IF NOT EXISTS food_safety_incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reference TEXT UNIQUE NOT NULL DEFAULT ('INC-' || upper(substr(replace(uuid_generate_v4()::text, '-', ''), 1, 8))),
    listing_id UUID REFERENCES food_listings(id) ON DELETE SET NULL,
    batch_id UUID NOT NULL,
    reporter_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reporter_role TEXT NOT NULL,
    reporter_connection TEXT NOT NULL CHECK (reporter_connection IN ('receiver', 'volunteer', 'donor', 'admin', 'none')),
    donor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    listing_title TEXT NOT NULL,
    donor_display_name TEXT,
    category TEXT NOT NULL CHECK (category IN (
        'spoiled', 'smell_or_appearance', 'damaged_packaging', 'incorrect_information',
        'unsafe_storage_or_transport', 'suspected_illness', 'other')),
    description TEXT NOT NULL CHECK (char_length(description) BETWEEN 5 AND 2000),
    food_consumed TEXT NOT NULL DEFAULT 'unknown' CHECK (food_consumed IN ('yes', 'no', 'unknown')),
    someone_unwell TEXT NOT NULL DEFAULT 'unknown' CHECK (someone_unwell IN ('yes', 'no', 'unknown')),
    severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
    status TEXT NOT NULL DEFAULT 'reported' CHECK (status IN (
        'reported', 'batch_suspended', 'receivers_notified', 'under_investigation',
        'escalated_to_authorities', 'resolved', 'closed')),
    auto_suspended BOOLEAN NOT NULL DEFAULT FALSE,
    affected_receivers_count INTEGER NOT NULL DEFAULT 0,
    -- Records as they were when the report came in: listing and safety details,
    -- every listing in the batch, requests, pickups and their timestamps.
    evidence_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    donor_response TEXT,
    donor_responded_at TIMESTAMPTZ,
    -- Only filled in by an admin who has actually contacted the authority.
    authority_name TEXT,
    authority_reference TEXT,
    authority_notified_at TIMESTAMPTZ,
    findings TEXT,
    resolution TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON food_safety_incidents(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_batch ON food_safety_incidents(batch_id);
CREATE INDEX IF NOT EXISTS idx_incidents_donor ON food_safety_incidents(donor_user_id);
CREATE INDEX IF NOT EXISTS idx_incidents_reporter ON food_safety_incidents(reporter_user_id, created_at DESC);

-- Append-only history of everything done about an incident.
CREATE TABLE IF NOT EXISTS food_safety_incident_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES food_safety_incidents(id) ON DELETE RESTRICT,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    notes TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_incident_actions_incident ON food_safety_incident_actions(incident_id, created_at);

-- Incident records and their history are never deleted, even after closing.
CREATE OR REPLACE FUNCTION prevent_incident_delete() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    RAISE EXCEPTION 'Food safety incident records cannot be deleted';
END;
$$;
DROP TRIGGER IF EXISTS trg_no_delete_incidents ON food_safety_incidents;
CREATE TRIGGER trg_no_delete_incidents BEFORE DELETE ON food_safety_incidents
    FOR EACH ROW EXECUTE FUNCTION prevent_incident_delete();
DROP TRIGGER IF EXISTS trg_no_delete_incident_actions ON food_safety_incident_actions;
CREATE TRIGGER trg_no_delete_incident_actions BEFORE DELETE ON food_safety_incident_actions
    FOR EACH ROW EXECUTE FUNCTION prevent_incident_delete();
-- History rows are also never edited.
CREATE OR REPLACE FUNCTION prevent_incident_action_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.incident_id IS DISTINCT FROM OLD.incident_id OR NEW.action IS DISTINCT FROM OLD.action
       OR NEW.notes IS DISTINCT FROM OLD.notes OR NEW.metadata IS DISTINCT FROM OLD.metadata
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Food safety incident history cannot be changed';
    END IF;
    RETURN NEW; -- only actor_user_id may become NULL when an account is deleted
END;
$$;
DROP TRIGGER IF EXISTS trg_no_update_incident_actions ON food_safety_incident_actions;
CREATE TRIGGER trg_no_update_incident_actions BEFORE UPDATE ON food_safety_incident_actions
    FOR EACH ROW EXECUTE FUNCTION prevent_incident_action_update();

-- 6. Same lock-down as every other table: RLS on, no access for the browser
--    roles. Only the backend (privileged connection) reads or writes these.
ALTER TABLE food_safety_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_safety_incident_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON food_safety_incidents, food_safety_incident_actions FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION prevent_incident_delete(), prevent_incident_action_update() FROM PUBLIC, anon, authenticated;

-- 7. Re-apply 004's hardening to the claim function in case 003 replaced it.
ALTER FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.create_atomic_claim(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, INTEGER)
    FROM PUBLIC, anon, authenticated;
