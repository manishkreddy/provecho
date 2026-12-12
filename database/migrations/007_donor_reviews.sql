-- ============================================================================
-- 007: Donor reviews, disputes and moderation (Provecho 2.0, Phase 3)
--
-- * The existing (unused) ratings table becomes the donor review table:
--   seven 1-5 scores per review, an overall score (their plain average),
--   the listing and receiver organisation, and a moderation status.
-- * One review per completed request (claim_id is already UNIQUE) and one per
--   organisation per donation. A user can never review themselves.
-- * review_disputes: a donor can dispute a review; an admin upholds the
--   dispute (review hidden) or rejects it (review stays).
--
-- Safe to run on the live database: ratings has no rows yet (checked
-- 2026-12-12), so the new NOT NULL columns can't fail. Nothing is removed.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Seven criteria + overall score on ratings
-- ---------------------------------------------------------------------------
ALTER TABLE ratings
    ADD COLUMN IF NOT EXISTS listing_id UUID REFERENCES food_listings(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS receiver_org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS food_quality SMALLINT,
    ADD COLUMN IF NOT EXISTS freshness SMALLINT,
    ADD COLUMN IF NOT EXISTS packaging SMALLINT,
    ADD COLUMN IF NOT EXISTS quantity_accuracy SMALLINT,
    ADD COLUMN IF NOT EXISTS reliability SMALLINT,
    ADD COLUMN IF NOT EXISTS timeliness SMALLINT,
    ADD COLUMN IF NOT EXISTS communication SMALLINT,
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published',
    ADD COLUMN IF NOT EXISTS moderation_note TEXT,
    ADD COLUMN IF NOT EXISTS moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Overall = plain average of the seven scores, so anyone can check it.
ALTER TABLE ratings
    ADD COLUMN IF NOT EXISTS overall NUMERIC(3, 2) GENERATED ALWAYS AS (
        ROUND((food_quality + freshness + packaging + quantity_accuracy
               + reliability + timeliness + communication)::numeric / 7, 2)
    ) STORED;

ALTER TABLE ratings DROP CONSTRAINT IF EXISTS chk_ratings_criteria;
ALTER TABLE ratings ADD CONSTRAINT chk_ratings_criteria CHECK (
    food_quality BETWEEN 1 AND 5 AND freshness BETWEEN 1 AND 5 AND packaging BETWEEN 1 AND 5
    AND quantity_accuracy BETWEEN 1 AND 5 AND reliability BETWEEN 1 AND 5
    AND timeliness BETWEEN 1 AND 5 AND communication BETWEEN 1 AND 5);

ALTER TABLE ratings DROP CONSTRAINT IF EXISTS chk_ratings_not_self;
ALTER TABLE ratings ADD CONSTRAINT chk_ratings_not_self CHECK (rater_user_id <> rated_user_id);

ALTER TABLE ratings DROP CONSTRAINT IF EXISTS chk_ratings_status;
ALTER TABLE ratings ADD CONSTRAINT chk_ratings_status CHECK (status IN ('published', 'disputed', 'hidden'));

ALTER TABLE ratings DROP CONSTRAINT IF EXISTS chk_ratings_comment_length;
ALTER TABLE ratings ADD CONSTRAINT chk_ratings_comment_length CHECK (comment IS NULL OR char_length(comment) <= 1000);

ALTER TABLE ratings ALTER COLUMN listing_id SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN food_quality SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN freshness SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN packaging SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN quantity_accuracy SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN reliability SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN timeliness SET NOT NULL;
ALTER TABLE ratings ALTER COLUMN communication SET NOT NULL;

-- One review per organisation per donation, even across several requests.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ratings_listing_org ON ratings(listing_id, receiver_org_id);
CREATE INDEX IF NOT EXISTS idx_ratings_rated_status ON ratings(rated_user_id, status);

-- ---------------------------------------------------------------------------
-- 2. Review disputes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS review_disputes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rating_id UUID NOT NULL REFERENCES ratings(id) ON DELETE CASCADE,
    raised_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 1000),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'rejected')),
    resolution_note TEXT,
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Only one open dispute per review at a time.
CREATE UNIQUE INDEX IF NOT EXISTS uq_review_disputes_open ON review_disputes(rating_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_review_disputes_status ON review_disputes(status, created_at);

-- ---------------------------------------------------------------------------
-- 3. Access: the site only talks to the database through the API.
-- ---------------------------------------------------------------------------
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_disputes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ratings, review_disputes FROM PUBLIC, anon, authenticated;
