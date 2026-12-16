-- 015: freshness for donated fruit.
-- Fruit isn't "prepared", so the donate form asks how fresh it is instead
-- (fresh, ripe or very ripe). Only the Fruits category uses it; other food leaves it empty.
-- Safe to run more than once.

ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS freshness TEXT;

ALTER TABLE food_listings DROP CONSTRAINT IF EXISTS chk_listing_freshness;
ALTER TABLE food_listings
    ADD CONSTRAINT chk_listing_freshness CHECK (freshness IS NULL OR freshness IN ('fresh', 'ripe', 'very_ripe'));
