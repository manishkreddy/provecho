# Database schema

Provecho runs on Supabase Postgres with PostGIS. The schema is built only by the
SQL files in `database/migrations/`, applied in number order. This file was
generated from those migrations on 12 December 2026 (001 to 012); regenerate the
table list when a migration adds columns.

## Rules that apply to every table

- **Row Level Security is on for every table, and the `anon` and
  `authenticated` roles have no grants.** The site never reads the database
  through Supabase's Data API; only the NestJS backend connects, as the
  database owner, and every query checks the caller's role and ownership in
  code (`backend/src/common/supabase-jwt.guard.ts`, `roles.guard.ts`).
- Identity comes from Supabase Auth (`auth.users`). `users.auth_user_id` links
  to it; roles and suspension are always read from `users`, never from the
  token.
- Exact addresses (`food_listings.exact_pickup_address`,
  `organizations.exact_address`, volunteer base points) are never returned by
  public endpoints. Public reads use `approximate_area`.
- Money columns are `NUMERIC`, never floating point. No table stores payment
  card or bank details: Provecho moves no money.

## Migrations

| File | What it adds |
|------|--------------|
| 001_initial_schema | Users, organisations, profiles, categories, listings, safety details, claims, reservations, pickups, notifications, ratings, reports, audit log |
| 002_rls_and_functions | RLS policies and `create_atomic_claim()` (row-locked claim that can't over-allocate) |
| 003_idempotent_claim_retries | Same idempotency key returns the original claim |
| 004_security_hardening | Revokes all table grants from `anon`/`authenticated`, photo bucket rules |
| 005_food_safety_incidents | Incidents, append-only incident actions, `batch_id`, listing status `suspended`, posting restrictions, volunteer vetting |
| 006_donor_ecosystem | Donor categories, FSSAI number, food form/diet/pickup window, more org types |
| 007_donor_reviews | Seven-criteria ratings with generated `overall`, review disputes |
| 008_logistics | Delivery mode, 6-digit pickup/delivery codes with attempt counters, `disputed` status, volunteer area/vehicle, task declines |
| 009_cost_model | Cost settings, packaging, cost agreements on pickups, delivery fund ledger |
| 010_privacy_security | `users.deleted_at`, `consent_records`, `food_listings.address_redacted_at`, audit log indexes |
| 011_notifications | `notification_types`, `email_outbox`, `notifications.dedupe_key`, `notification_preferences.email_enabled`, and two triggers that apply preferences and queue emails |
| 012_verification_documents | `verification_documents`: private files for organisation verification (RLS on, no public grants) |

## Important functions and triggers

- `create_atomic_claim(...)`: locks the listing row, checks availability and
  the pickup window, creates the claim and reservation in one step.
- `prevent_incident_delete`, `prevent_incident_action_update`: food safety
  incidents can't be deleted and their action history can't be edited.
- `notifications_apply_preferences` (before insert) drops notifications a person switched off or for deleted accounts;
  `notifications_queue_email` (after insert) queues emails. See `notifications.md`.

## Enumerated types

| Type | Values |
|------|--------|
| `claim_status` | pending, accepted, rejected, cancelled, expired, released, completed |
| `listing_status` | draft, active, partially_claimed, claimed, expired, completed, cancelled, removed, suspended |
| `org_type` | restaurant, hotel, caterer, event_organizer, cafeteria, ngo, orphanage, shelter, old_age_home, community_kitchen, other, hostel, bakery, supermarket, marriage_hall |
| `pickup_status` | awaiting_confirmation, confirmed, volunteer_assigned, en_route, picked_up, delivered, no_show, cancelled, disputed |
| `report_status` | open, under_review, resolved, dismissed |
| `reservation_status` | active, confirmed, released, expired |
| `storage_method` | hot_held, refrigerated, frozen, room_temperature |
| `user_role` | donor, receiver, volunteer, admin |
| `verification_status` | pending, verified, rejected, suspended |

## Tables

Columns in table order. `geography` columns are WGS84 points.

| Table | Columns |
|-------|---------|
| `audit_logs` | id uuid, actor_user_id uuid, action text, target_table text, target_id uuid, metadata jsonb, ip_address text, created_at timestamptz |
| `claims` | id uuid, listing_id uuid, receiver_user_id uuid, receiver_org_id uuid, requested_quantity numeric, idempotency_key text, status claim_status, notes text, rejection_reason text, accepted_at timestamptz, completed_at timestamptz, expires_at timestamptz, created_at timestamptz, updated_at timestamptz, delivery_mode text, cost_arrangement text, donor_share_percent smallint |
| `consent_records` | id uuid, user_id uuid, consent_type text, choice text, document_version text, created_at timestamptz |
| `cost_settings` | id smallint, fuel_price_per_litre numeric, fuel_price_updated_at timestamptz, mileage_two_wheeler numeric, mileage_car numeric, mileage_van numeric, road_distance_factor numeric, round_trip boolean, updated_by uuid, updated_at timestamptz |
| `delivery_fund_entries` | id uuid, entry_type text, amount numeric, sponsor_name text, pickup_id uuid, note text, recorded_by uuid, created_at timestamptz |
| `donor_profiles` | id uuid, user_id uuid, organization_id uuid, donor_type text, default_pickup_area text, default_exact_address text, default_location geography, total_donations_count integer, total_portions_donated numeric, average_rating numeric, created_at timestamptz, updated_at timestamptz, donor_category text, donor_subtype text, display_name text, public_area text, city text, about text, is_public boolean, profile_completed_at timestamptz |
| `email_outbox` | id uuid, notification_id uuid, user_id uuid, subject text, body text, action_url text, status text, attempts smallint, last_error text, created_at timestamptz, sent_at timestamptz |
| `verification_documents` | id uuid, organization_id uuid, owner_user_id uuid, kind text, file_name text, content_type text, size_bytes integer, content bytea, created_at timestamptz |
| `event_notices` | id uuid, organizer_user_id uuid, title text, event_type text, city text, approximate_area text, expected_surplus_portions integer, event_end_at timestamptz, notes text, created_at timestamptz |
| `food_categories` | id uuid, slug text, name_en text, name_kn text, name_hi text, icon_name text, default_shelf_life_hours integer, is_active boolean, created_at timestamptz |
| `food_listings` | id uuid, donor_user_id uuid, organization_id uuid, category_id uuid, title text, description text, total_quantity numeric, available_quantity numeric, reserved_quantity numeric, collected_quantity numeric, quantity_unit text, prepared_at timestamptz, safe_until timestamptz, city text, approximate_area text, exact_pickup_address text, pickup_instructions text, location geography, image_urls ARRAY, dietary_tags ARRAY, status listing_status, is_demo boolean, created_at timestamptz, updated_at timestamptz, batch_id uuid, food_form text, packing_style text, diet_type text, servings_estimate integer, pickup_window_start timestamptz, pickup_window_end timestamptz, address_redacted_at timestamptz |
| `food_safety_details` | id uuid, listing_id uuid, storage_method storage_method, temperature_celsius numeric, allergens ARRAY, packaging_condition text, donor_safety_confirmed boolean, safety_notes text, created_at timestamptz, declaration_version text, declared_at timestamptz |
| `food_safety_incident_actions` | id uuid, incident_id uuid, actor_user_id uuid, action text, notes text, metadata jsonb, created_at timestamptz |
| `food_safety_incidents` | id uuid, reference text, listing_id uuid, batch_id uuid, reporter_user_id uuid, reporter_role text, reporter_connection text, donor_user_id uuid, listing_title text, donor_display_name text, category text, description text, food_consumed text, someone_unwell text, severity text, status text, auto_suspended boolean, affected_receivers_count integer, evidence_snapshot jsonb, donor_response text, donor_responded_at timestamptz, authority_name text, authority_reference text, authority_notified_at timestamptz, findings text, resolution text, created_at timestamptz, updated_at timestamptz |
| `inventory_reservations` | id uuid, listing_id uuid, claim_id uuid, reserved_quantity numeric, status reservation_status, expires_at timestamptz, released_at timestamptz, created_at timestamptz |
| `listing_events` | id uuid, listing_id uuid, actor_user_id uuid, event_type text, payload jsonb, processed boolean, created_at timestamptz |
| `notification_preferences` | id uuid, user_id uuid, in_app_enabled boolean, push_enabled boolean, fcm_token text, nearby_food_alerts boolean, claim_updates boolean, pickup_reminders boolean, updated_at timestamptz, email_enabled boolean |
| `notification_types` | type text, preference text, send_email boolean, label text |
| `notifications` | id uuid, user_id uuid, type text, title text, body text, action_url text, metadata jsonb, is_read boolean, read_at timestamptz, created_at timestamptz, dedupe_key text |
| `organizations` | id uuid, owner_user_id uuid, name text, type org_type, registration_number text, description text, city text, state text, country text, approximate_area text, exact_address text, location geography, verification_status verification_status, verification_doc_urls ARRAY, verified_by uuid, verified_at timestamptz, rejection_reason text, created_at timestamptz, updated_at timestamptz, fssai_number text |
| `packaging_items` | id uuid, name text, unit_cost numeric, is_active boolean, created_at timestamptz, updated_at timestamptz |
| `pickup_packaging` | id uuid, pickup_id uuid, packaging_item_id uuid, name text, unit_cost numeric, quantity integer, created_at timestamptz |
| `pickups` | id uuid, claim_id uuid, volunteer_user_id uuid, is_direct_collection boolean, status pickup_status, scheduled_pickup_time timestamptz, picked_up_at timestamptz, delivered_at timestamptz, handover_notes text, created_at timestamptz, updated_at timestamptz, delivery_mode text, transport_requested_at timestamptz, volunteer_assigned_at timestamptz, en_route_at timestamptz, pickup_code text, delivery_code text, pickup_code_attempts smallint, delivery_code_attempts smallint, distance_km numeric, disputed_at timestamptz, disputed_by uuid, dispute_reason text, status_before_dispute pickup_status, resolved_by uuid, resolution_note text, cost_arrangement text, donor_share_percent smallint, est_route_km numeric, est_fuel_cost numeric, est_packaging_cost numeric, est_fuel_price numeric, estimated_at timestamptz, receiver_agreed_total numeric, donor_agreed_total numeric, admin_approved_total numeric, admin_approved_by uuid, reimbursement_amount numeric, reimbursement_status text, reimbursement_recorded_at timestamptz, reimbursement_recorded_by uuid, reimbursement_note text |
| `ratings` | id uuid, claim_id uuid, rater_user_id uuid, rated_user_id uuid, score integer, comment text, created_at timestamptz, listing_id uuid, receiver_org_id uuid, food_quality smallint, freshness smallint, packaging smallint, quantity_accuracy smallint, reliability smallint, timeliness smallint, communication smallint, status text, moderation_note text, moderated_by uuid, moderated_at timestamptz, updated_at timestamptz, overall numeric |
| `receiver_profiles` | id uuid, user_id uuid, organization_id uuid, daily_capacity_portions integer, max_pickup_radius_km numeric, accepted_categories ARRAY, dietary_restrictions ARRAY, has_own_transport boolean, last_received_at timestamptz, total_collections_count integer, created_at timestamptz, updated_at timestamptz |
| `reports` | id uuid, reporter_user_id uuid, listing_id uuid, reported_user_id uuid, reason text, details text, status report_status, resolved_by uuid, resolution_notes text, created_at timestamptz, updated_at timestamptz |
| `review_disputes` | id uuid, rating_id uuid, raised_by uuid, reason text, status text, resolution_note text, resolved_by uuid, resolved_at timestamptz, created_at timestamptz |
| `users` | id uuid, auth_user_id uuid, email text, full_name text, phone_hint text, role user_role, preferred_language text, avatar_url text, is_active boolean, is_suspended boolean, created_at timestamptz, updated_at timestamptz, posting_restricted_at timestamptz, posting_restriction_reason text, posting_restricted_by uuid, deleted_at timestamptz |
| `volunteer_task_declines` | pickup_id uuid, volunteer_user_id uuid, created_at timestamptz |
| `volunteers` | id uuid, user_id uuid, city text, base_location geography, service_radius_km numeric, vehicle_type text, is_available boolean, completed_tasks_count integer, created_at timestamptz, updated_at timestamptz, verification_status verification_status, verified_by uuid, verified_at timestamptz, rejection_reason text, area_label text, vehicle_details text, total_distance_km numeric |

## How a donation moves through the tables

1. A donor creates `food_listings` (+ `food_safety_details`). Status `draft` or `active`.
2. A receiver calls `create_atomic_claim`, which writes `claims` and
   `inventory_reservations` and moves quantity from available to reserved.
3. The donor accepts: a `pickups` row is created with handover codes, a delivery
   mode and (for volunteer delivery) a cost estimate.
4. Pickup and delivery codes move the pickup to `picked_up` and `delivered`;
   the claim becomes `completed` and the receiver can write a `ratings` row.
5. Problems create `food_safety_incidents` (food) or set the pickup to
   `disputed` (handover). Admin actions write `audit_logs`.

See `docs/LOGISTICS_WORKFLOW.md` for the handover rules and
`docs/PERSONAL_DATA_SECURITY.md` for what is deleted when.
