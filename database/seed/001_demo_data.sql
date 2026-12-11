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
