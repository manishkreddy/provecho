-- Phase 9: private verification documents (Provecho 2.0 spec, Part 16).
--
-- Documents an organisation sends to prove who it is (registration certificate,
-- FSSAI licence, address proof) are kept in this table, not behind a public
-- link. Nothing in the database API can read it (RLS on, no grants); the API
-- hands a file only to the organisation's owner or to an admin, and every admin
-- view is written to the audit log.
--
-- The old organizations.verification_doc_urls column held public links. It is
-- kept for old rows but no longer written by the site.

CREATE TABLE IF NOT EXISTS verification_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('registration_certificate', 'fssai_licence', 'address_proof', 'other')),
    file_name TEXT NOT NULL CHECK (length(file_name) <= 120),
    content_type TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png')),
    size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 3145728),
    content BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_verification_documents_org ON verification_documents(organization_id, created_at);

ALTER TABLE verification_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON verification_documents FROM anon, authenticated;
