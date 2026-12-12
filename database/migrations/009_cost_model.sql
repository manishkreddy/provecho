-- Phase 6: minimal-cost, zero-commission model (Provecho 2.0 spec, Part 9).
--
-- Food is free and Provecho takes no commission. The only costs are the
-- essential ones: fuel for a delivery and food-grade packaging. This migration
-- adds:
-- * cost_settings: the fuel price and vehicle mileages an admin configures,
--   used for every estimate (estimate = distance / mileage x fuel price).
-- * packaging_items: food-grade packaging types with a unit cost, and
--   pickup_packaging: what the donor says a pickup needs.
-- * A cost arrangement on volunteer pickups (who covers the estimate) and the
--   agreements it needs before volunteers are offered the task.
-- * delivery_fund_entries: a ledger for the optional community delivery fund.
--   Money is NOT handled by Provecho yet: admins record contributions and
--   payments made outside the site, and every screen says so.

-- 1. Cost settings (one row).
CREATE TABLE IF NOT EXISTS cost_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    fuel_price_per_litre NUMERIC(7, 2) NOT NULL DEFAULT 111.68 CHECK (fuel_price_per_litre > 0 AND fuel_price_per_litre < 1000),
    fuel_price_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Kilometres per litre. Bicycles use no fuel.
    mileage_two_wheeler NUMERIC(5, 1) NOT NULL DEFAULT 45 CHECK (mileage_two_wheeler BETWEEN 1 AND 200),
    mileage_car NUMERIC(5, 1) NOT NULL DEFAULT 15 CHECK (mileage_car BETWEEN 1 AND 100),
    mileage_van NUMERIC(5, 1) NOT NULL DEFAULT 10 CHECK (mileage_van BETWEEN 1 AND 100),
    -- Straight-line distance x this factor = estimated road distance.
    road_distance_factor NUMERIC(3, 2) NOT NULL DEFAULT 1.30 CHECK (road_distance_factor BETWEEN 1 AND 2),
    -- Count the volunteer's way back as well.
    round_trip BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Default fuel price: Bengaluru petrol, 12 Dec 2026 (Rs 111.68/litre). Admins update it.
INSERT INTO cost_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. Packaging.
CREATE TABLE IF NOT EXISTS packaging_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE CHECK (length(name) BETWEEN 2 AND 80),
    unit_cost NUMERIC(8, 2) NOT NULL CHECK (unit_cost >= 0 AND unit_cost <= 1000),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Indicative starting prices; admins should check and update them.
INSERT INTO packaging_items (name, unit_cost) VALUES
    ('Food-grade container with lid (750 ml)', 8.00),
    ('Aluminium foil container with lid', 6.00),
    ('Food-grade carry bag', 2.00)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS pickup_packaging (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pickup_id UUID NOT NULL REFERENCES pickups(id) ON DELETE CASCADE,
    packaging_item_id UUID REFERENCES packaging_items(id) ON DELETE SET NULL,
    -- Copied from the item so later price changes don't rewrite agreed costs.
    name TEXT NOT NULL,
    unit_cost NUMERIC(8, 2) NOT NULL CHECK (unit_cost >= 0),
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pickup_packaging_pickup ON pickup_packaging(pickup_id);

-- 3. Cost arrangement and estimate on pickups.
ALTER TABLE pickups
    ADD COLUMN IF NOT EXISTS cost_arrangement TEXT,
    ADD COLUMN IF NOT EXISTS donor_share_percent SMALLINT,
    ADD COLUMN IF NOT EXISTS est_route_km NUMERIC(7, 2),
    ADD COLUMN IF NOT EXISTS est_fuel_cost NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS est_packaging_cost NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS est_fuel_price NUMERIC(7, 2),
    ADD COLUMN IF NOT EXISTS estimated_at TIMESTAMPTZ,
    -- The total each party agreed to. A change in the total clears it.
    ADD COLUMN IF NOT EXISTS receiver_agreed_total NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS donor_agreed_total NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS admin_approved_total NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS admin_approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    -- What the volunteer can claim back once delivered, and whether an admin
    -- has recorded it as paid (outside Provecho).
    ADD COLUMN IF NOT EXISTS reimbursement_amount NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS reimbursement_status TEXT NOT NULL DEFAULT 'not_applicable',
    ADD COLUMN IF NOT EXISTS reimbursement_recorded_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reimbursement_recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reimbursement_note TEXT;

-- Existing volunteer pickups: the volunteer covers their own fuel, nothing changes hands.
UPDATE pickups SET cost_arrangement = 'volunteer' WHERE delivery_mode = 'volunteer' AND cost_arrangement IS NULL;

ALTER TABLE pickups DROP CONSTRAINT IF EXISTS chk_pickups_cost;
ALTER TABLE pickups ADD CONSTRAINT chk_pickups_cost CHECK (
    (cost_arrangement IS NULL OR cost_arrangement IN ('volunteer', 'receiver', 'donor', 'shared', 'community_fund', 'admin_subsidy'))
    AND (donor_share_percent IS NULL OR donor_share_percent BETWEEN 1 AND 99)
    AND (cost_arrangement <> 'shared' OR donor_share_percent IS NOT NULL)
    AND reimbursement_status IN ('not_applicable', 'eligible', 'paid_outside')
    AND (reimbursement_note IS NULL OR length(reimbursement_note) <= 500)
);

-- The same choice on the request, made before a pickup exists.
ALTER TABLE claims
    ADD COLUMN IF NOT EXISTS cost_arrangement TEXT,
    ADD COLUMN IF NOT EXISTS donor_share_percent SMALLINT;
ALTER TABLE claims DROP CONSTRAINT IF EXISTS chk_claims_cost;
ALTER TABLE claims ADD CONSTRAINT chk_claims_cost CHECK (
    (cost_arrangement IS NULL OR cost_arrangement IN ('volunteer', 'receiver', 'donor', 'shared', 'community_fund', 'admin_subsidy'))
    AND (donor_share_percent IS NULL OR donor_share_percent BETWEEN 1 AND 99)
);

-- 4. Community delivery fund ledger.
--   contribution: money a sponsor gave (recorded by an admin).
--   allocation:   money set aside for a pickup's agreed cost.
--   release:      an allocation returned because the pickup didn't happen.
--   payout:       an allocation recorded as paid out (outside Provecho).
CREATE TABLE IF NOT EXISTS delivery_fund_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entry_type TEXT NOT NULL CHECK (entry_type IN ('contribution', 'allocation', 'release', 'payout')),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0 AND amount <= 10000000),
    -- Shown publicly only if the sponsor agreed; NULL = anonymous.
    sponsor_name TEXT CHECK (sponsor_name IS NULL OR length(sponsor_name) <= 80),
    pickup_id UUID REFERENCES pickups(id) ON DELETE SET NULL,
    note TEXT CHECK (note IS NULL OR length(note) <= 500),
    -- NULL = recorded automatically (for example a release when a pickup is cancelled).
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_delivery_fund_entries_created ON delivery_fund_entries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_fund_entries_pickup ON delivery_fund_entries(pickup_id);

-- Same rule as every other table: only the backend touches these.
ALTER TABLE cost_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE packaging_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickup_packaging ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_fund_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cost_settings, packaging_items, pickup_packaging, delivery_fund_entries FROM anon, authenticated;
