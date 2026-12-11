-- ============================================================================
-- PROVECHO EXTRA DEMONSTRATION DATA (ALL FICTIONAL, CLEARLY LABELLED "(Demo)")
-- Run after 001_demo_data.sql. Safe to re-run: every insert is ON CONFLICT DO NOTHING.
-- Listing times are relative to NOW(), so cooked food expires within hours of running this.
-- ============================================================================

-- Demo receiver and donor accounts (auth_user_id values are placeholders, not real logins)
INSERT INTO users (id, auth_user_id, email, full_name, role, preferred_language) VALUES
('22222223-2222-2222-2222-222222222223', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb3', 'demo.receiver3@provecho.example', 'Asha Community Kitchen (Demo)', 'receiver', 'en'),
('22222224-2222-2222-2222-222222222224', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb4', 'demo.receiver4@provecho.example', 'Little Sprouts Children''s Home (Demo)', 'receiver', 'en'),
('22222225-2222-2222-2222-222222222225', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb5', 'demo.receiver5@provecho.example', 'Sandhya Elders Home (Demo)', 'receiver', 'en'),
('22222226-2222-2222-2222-222222222226', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb6', 'demo.receiver6@provecho.example', 'Nammura Night Shelter (Demo)', 'receiver', 'en'),
('22222227-2222-2222-2222-222222222227', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb7', 'demo.receiver7@provecho.example', 'Seva Setu Food Bank (Demo)', 'receiver', 'en'),
('22222228-2222-2222-2222-222222222228', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb8', 'demo.receiver8@provecho.example', 'Hasiru Hands Trust (Demo)', 'receiver', 'en'),
('22222229-2222-2222-2222-222222222229', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb9', 'demo.receiver9@provecho.example', 'Ujjwala Women''s Hostel (Demo)', 'receiver', 'en'),
('1111111b-1111-1111-1111-11111111111b', 'cccccccc-cccc-cccc-cccc-cccccccccccb', 'demo.donor.b@provecho.example', 'Saffron Spoon Restaurant (Demo)', 'donor', 'en'),
('1111111c-1111-1111-1111-11111111111c', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'demo.donor.c@provecho.example', 'Sunrise Bakery (Demo)', 'donor', 'en'),
('1111111d-1111-1111-1111-11111111111d', 'cccccccc-cccc-cccc-cccc-cccccccccccd', 'demo.donor.d@provecho.example', 'Tulasi Caterers (Demo)', 'donor', 'en'),
('1111111e-1111-1111-1111-11111111111e', 'cccccccc-cccc-cccc-cccc-ccccccccccce', 'demo.donor.e@provecho.example', 'TechPark Cafeteria (Demo)', 'donor', 'en'),
('1111111f-1111-1111-1111-11111111111f', 'cccccccc-cccc-cccc-cccc-cccccccccccf', 'demo.donor.f@provecho.example', 'Fresh Harvest Market (Demo)', 'donor', 'en')
ON CONFLICT (email) DO NOTHING;

-- Demo organisations (verified so they appear as receivers/donors)
INSERT INTO organizations (id, owner_user_id, name, type, registration_number, city, state, approximate_area, exact_address, location, verification_status, verified_at) VALUES
('55555553-5555-5555-5555-555555555553', '22222223-2222-2222-2222-222222222223', 'Asha Community Kitchen (Demo)', 'community_kitchen', 'DEMO-NGO-003', 'Bengaluru', 'Karnataka', 'Shivajinagar', 'Demo address, Shivajinagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6057, 12.9857), 4326)::geography, 'verified', NOW()),
('55555554-5555-5555-5555-555555555554', '22222224-2222-2222-2222-222222222224', 'Little Sprouts Children''s Home (Demo)', 'orphanage', 'DEMO-NGO-004', 'Bengaluru', 'Karnataka', 'Jayanagar', 'Demo address, Jayanagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.5938, 12.925), 4326)::geography, 'verified', NOW()),
('55555555-5555-5555-5555-555555555555', '22222225-2222-2222-2222-222222222225', 'Sandhya Elders Home (Demo)', 'old_age_home', 'DEMO-NGO-005', 'Bengaluru', 'Karnataka', 'Malleshwaram', 'Demo address, Malleshwaram, Bengaluru', ST_SetSRID(ST_MakePoint(77.5709, 13.0035), 4326)::geography, 'verified', NOW()),
('55555556-5555-5555-5555-555555555556', '22222226-2222-2222-2222-222222222226', 'Nammura Night Shelter (Demo)', 'shelter', 'DEMO-NGO-006', 'Bengaluru', 'Karnataka', 'Majestic', 'Demo address, Majestic, Bengaluru', ST_SetSRID(ST_MakePoint(77.5713, 12.9767), 4326)::geography, 'verified', NOW()),
('55555557-5555-5555-5555-555555555557', '22222227-2222-2222-2222-222222222227', 'Seva Setu Food Bank (Demo)', 'ngo', 'DEMO-NGO-007', 'Bengaluru', 'Karnataka', 'Yeshwanthpur', 'Demo address, Yeshwanthpur, Bengaluru', ST_SetSRID(ST_MakePoint(77.5401, 13.0285), 4326)::geography, 'verified', NOW()),
('55555558-5555-5555-5555-555555555558', '22222228-2222-2222-2222-222222222228', 'Hasiru Hands Trust (Demo)', 'ngo', 'DEMO-NGO-008', 'Bengaluru', 'Karnataka', 'Whitefield', 'Demo address, Whitefield, Bengaluru', ST_SetSRID(ST_MakePoint(77.75, 12.9698), 4326)::geography, 'verified', NOW()),
('55555559-5555-5555-5555-555555555559', '22222229-2222-2222-2222-222222222229', 'Ujjwala Women''s Hostel (Demo)', 'shelter', 'DEMO-NGO-009', 'Bengaluru', 'Karnataka', 'HSR Layout', 'Demo address, HSR Layout, Bengaluru', ST_SetSRID(ST_MakePoint(77.6474, 12.9116), 4326)::geography, 'verified', NOW()),
('5555555b-5555-5555-5555-55555555555b', '1111111b-1111-1111-1111-11111111111b', 'Saffron Spoon Restaurant (Demo)', 'restaurant', 'DEMO-DONOR-00b', 'Bengaluru', 'Karnataka', 'Indiranagar', 'Demo address, Indiranagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6412, 12.9719), 4326)::geography, 'verified', NOW()),
('5555555c-5555-5555-5555-55555555555c', '1111111c-1111-1111-1111-11111111111c', 'Sunrise Bakery (Demo)', 'restaurant', 'DEMO-DONOR-00c', 'Bengaluru', 'Karnataka', 'Jayanagar', 'Demo address, Jayanagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.5938, 12.925), 4326)::geography, 'verified', NOW()),
('5555555d-5555-5555-5555-55555555555d', '1111111d-1111-1111-1111-11111111111d', 'Tulasi Caterers (Demo)', 'caterer', 'DEMO-DONOR-00d', 'Bengaluru', 'Karnataka', 'Shivajinagar', 'Demo address, Shivajinagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6057, 12.9857), 4326)::geography, 'verified', NOW()),
('5555555e-5555-5555-5555-55555555555e', '1111111e-1111-1111-1111-11111111111e', 'TechPark Cafeteria (Demo)', 'cafeteria', 'DEMO-DONOR-00e', 'Bengaluru', 'Karnataka', 'Whitefield', 'Demo address, Whitefield, Bengaluru', ST_SetSRID(ST_MakePoint(77.75, 12.9698), 4326)::geography, 'verified', NOW()),
('5555555f-5555-5555-5555-55555555555f', '1111111f-1111-1111-1111-11111111111f', 'Fresh Harvest Market (Demo)', 'other', 'DEMO-DONOR-00f', 'Bengaluru', 'Karnataka', 'Koramangala', 'Demo address, Koramangala, Bengaluru', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, 'verified', NOW())
ON CONFLICT (id) DO NOTHING;

INSERT INTO receiver_profiles (user_id, organization_id, daily_capacity_portions, max_pickup_radius_km, has_own_transport) VALUES
('22222223-2222-2222-2222-222222222223', '55555553-5555-5555-5555-555555555553', 200, 15.0, TRUE),
('22222224-2222-2222-2222-222222222224', '55555554-5555-5555-5555-555555555554', 60, 15.0, FALSE),
('22222225-2222-2222-2222-222222222225', '55555555-5555-5555-5555-555555555555', 45, 15.0, FALSE),
('22222226-2222-2222-2222-222222222226', '55555556-5555-5555-5555-555555555556', 150, 15.0, TRUE),
('22222227-2222-2222-2222-222222222227', '55555557-5555-5555-5555-555555555557', 300, 15.0, TRUE),
('22222228-2222-2222-2222-222222222228', '55555558-5555-5555-5555-555555555558', 90, 15.0, TRUE),
('22222229-2222-2222-2222-222222222229', '55555559-5555-5555-5555-555555555559', 70, 15.0, FALSE)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO donor_profiles (user_id, organization_id, donor_type, default_pickup_area, default_exact_address, default_location) VALUES
('1111111b-1111-1111-1111-11111111111b', '5555555b-5555-5555-5555-55555555555b', 'restaurant', 'Indiranagar', 'Demo address, Indiranagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6412, 12.9719), 4326)::geography),
('1111111c-1111-1111-1111-11111111111c', '5555555c-5555-5555-5555-55555555555c', 'restaurant', 'Jayanagar', 'Demo address, Jayanagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.5938, 12.925), 4326)::geography),
('1111111d-1111-1111-1111-11111111111d', '5555555d-5555-5555-5555-55555555555d', 'caterer', 'Shivajinagar', 'Demo address, Shivajinagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6057, 12.9857), 4326)::geography),
('1111111e-1111-1111-1111-11111111111e', '5555555e-5555-5555-5555-55555555555e', 'cafeteria', 'Whitefield', 'Demo address, Whitefield, Bengaluru', ST_SetSRID(ST_MakePoint(77.75, 12.9698), 4326)::geography),
('1111111f-1111-1111-1111-11111111111f', '5555555f-5555-5555-5555-55555555555f', 'other', 'Koramangala', 'Demo address, Koramangala, Bengaluru', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography)
ON CONFLICT (user_id) DO NOTHING;

-- Demo food listings
INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666662-6666-6666-6666-666666666662', '1111111b-1111-1111-1111-11111111111b', '5555555b-5555-5555-5555-55555555555b', fc.id,
       'Paneer Butter Masala & Jeera Rice (Demo)', 'Dinner buffet surplus in sealed foil trays.', 30, 30, 'portions',
       NOW() - INTERVAL '0.5 hours', NOW() + INTERVAL '3.5 hours', 'Bengaluru', 'Indiranagar', 'Demo address, Indiranagar, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.6412, 12.9719), 4326)::geography, ARRAY['vegetarian']::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'cooked-meals'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666662-6666-6666-6666-666666666662', 'hot_held', ARRAY['dairy','nuts']::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666663-6666-6666-6666-666666666663', '1111111c-1111-1111-1111-11111111111c', '5555555c-5555-5555-5555-55555555555c', fc.id,
       'Whole Wheat Bread Loaves (Demo)', 'Baked this morning, individually bagged.', 40, 40, 'packets',
       NOW() - INTERVAL '5 hours', NOW() + INTERVAL '10 hours', 'Bengaluru', 'Jayanagar', 'Demo address, Jayanagar, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.5938, 12.925), 4326)::geography, ARRAY['vegetarian']::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'bakery-bread'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666663-6666-6666-6666-666666666663', 'room_temperature', ARRAY['gluten']::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666664-6666-6666-6666-666666666664', '1111111d-1111-1111-1111-11111111111d', '5555555d-5555-5555-5555-55555555555d', fc.id,
       'Chicken Biryani Trays (Demo)', 'Event surplus, kept hot in chafing dishes.', 25, 25, 'portions',
       NOW() - INTERVAL '0.5 hours', NOW() + INTERVAL '4 hours', 'Bengaluru', 'Shivajinagar', 'Demo address, Shivajinagar, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.6057, 12.9857), 4326)::geography, '{}'::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'cooked-meals'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666664-6666-6666-6666-666666666664', 'hot_held', ARRAY['dairy','nuts']::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666665-6666-6666-6666-666666666665', '1111111e-1111-1111-1111-11111111111e', '5555555e-5555-5555-5555-55555555555e', fc.id,
       'Chapati & Mixed Veg Curry (Demo)', 'Cafeteria lunch surplus, packed in steel containers.', 80, 80, 'portions',
       NOW() - INTERVAL '1 hours', NOW() + INTERVAL '3 hours', 'Bengaluru', 'Whitefield', 'Demo address, Whitefield, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.75, 12.9698), 4326)::geography, ARRAY['vegetarian']::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'cooked-meals'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666665-6666-6666-6666-666666666665', 'hot_held', ARRAY['gluten','dairy']::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666666-6666-6666-6666-666666666666', '1111111f-1111-1111-1111-11111111111f', '5555555f-5555-5555-5555-55555555555f', fc.id,
       'Seasonal Fruit Crates (Demo)', 'Ripe but unblemished fruit, sorted into crates.', 12, 12, 'kg',
       NOW() - INTERVAL '3 hours', NOW() + INTERVAL '24 hours', 'Bengaluru', 'Koramangala', 'Demo address, Koramangala, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, ARRAY['vegetarian','vegan']::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'fresh-produce'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666666-6666-6666-6666-666666666666', 'room_temperature', '{}'::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO food_listings (id, donor_user_id, organization_id, category_id, title, description, total_quantity, available_quantity, quantity_unit, prepared_at, safe_until, city, approximate_area, exact_pickup_address, pickup_instructions, location, dietary_tags, status, is_demo, image_urls)
SELECT '66666667-6666-6666-6666-666666666667', '1111111f-1111-1111-1111-11111111111f', '5555555f-5555-5555-5555-55555555555f', fc.id,
       'Rice & Dal Ration Packs (Demo)', 'Sealed 1 kg packs, best before next quarter.', 30, 30, 'packets',
       NOW() - INTERVAL '24 hours', NOW() + INTERVAL '720 hours', 'Bengaluru', 'Koramangala', 'Demo address, Koramangala, Bengaluru',
       'Demo listing: no real pickup.', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, ARRAY['vegetarian','vegan']::text[], 'active', TRUE, ARRAY['https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=75']::text[]
FROM food_categories fc WHERE fc.slug = 'packaged-grains'
ON CONFLICT (id) DO NOTHING;
INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
VALUES ('66666667-6666-6666-6666-666666666667', 'room_temperature', '{}'::text[], 'sealed_food_grade', TRUE)
ON CONFLICT (listing_id) DO NOTHING;
