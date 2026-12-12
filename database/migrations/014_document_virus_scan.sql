-- Virus scanning for verification documents.
--
-- Every document starts as 'pending'. The backend scans it (ClamAV or the
-- Cloudmersive scan API, whichever is set up) and marks it 'clean' or
-- 'blocked' (a virus, or something risky such as scripts or a password).
-- Nobody, not even the owner or an admin, can open a document that is not
-- 'clean', and an organisation can't be approved while any of its
-- documents is pending or blocked. A blocked file's contents are wiped
-- straight away; the row stays so the owner can see why and remove it.
--
-- Documents uploaded before this migration become 'pending' and are scanned
-- by the backend's background job once a scanner is configured.

ALTER TABLE verification_documents
    ADD COLUMN IF NOT EXISTS scan_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (scan_status IN ('pending', 'clean', 'blocked')),
    ADD COLUMN IF NOT EXISTS scan_engine TEXT CHECK (scan_engine IS NULL OR length(scan_engine) <= 40),
    ADD COLUMN IF NOT EXISTS scan_detail TEXT CHECK (scan_detail IS NULL OR length(scan_detail) <= 300),
    ADD COLUMN IF NOT EXISTS scan_attempts SMALLINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_verification_documents_pending_scan
    ON verification_documents(created_at) WHERE scan_status = 'pending';
