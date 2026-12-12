-- Phase 7: personal data privacy and admin security (Provecho 2.0 spec, Parts 11-13).
--
-- * users.deleted_at: accounts are deleted by anonymising the person's row.
--   Food-safety records, reviews and handovers that other people rely on keep
--   pointing at a "Deleted user" with no name, email or address.
-- * consent_records: what each signed-in person agreed to, and when, kept on
--   the server (DPDP Act 2023 asks us to be able to show consent).
-- * food_listings.address_redacted_at: exact pickup addresses and GPS points
--   of finished listings are blurred after the retention period.

ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS consent_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- terms_privacy: Terms of Use + Privacy Policy at sign-up.
    -- device_storage: the privacy banner choice (essential only, or also campaign tags).
    consent_type TEXT NOT NULL CHECK (consent_type IN ('terms_privacy', 'device_storage')),
    choice TEXT NOT NULL CHECK (choice IN ('accepted', 'withdrawn', 'essential', 'all')),
    document_version TEXT NOT NULL CHECK (length(document_version) BETWEEN 1 AND 40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_consent_records_user ON consent_records(user_id, created_at DESC);

ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS address_redacted_at TIMESTAMPTZ;

-- The admin audit log viewer filters by action and target.
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs(target_table, target_id);

ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON consent_records FROM anon, authenticated;
