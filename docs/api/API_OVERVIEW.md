# Provecho REST API Overview

Base URL: `/api/v1` (Interactive Swagger UI at `/api/docs`)

## Key Endpoints

- `GET /auth/me` — Resolve current authenticated user & organization status
- `POST /auth/sync` — Complete onboarding profile (`donor` | `receiver` | `volunteer`)
- `GET /listings/nearby` — Geospatial PostGIS search (omits `exact_pickup_address`)
- `POST /listings` — Create/publish or save draft food donation listing
- `GET /matching/listing/:listingId` — Weighted receiver ranking (`0.40*Urgency + 0.25*Distance + 0.20*Capacity + 0.15*Fairness`)
- `POST /claims` — Atomic claim & inventory reservation (requires verified receiver + idempotency key)
- `PATCH /claims/:id/accept` | `reject` | `cancel` — Claim lifecycle transitions
- `PATCH /pickups/:id/status` — Update direct or volunteer pickup progress
- `GET /notifications` & `PATCH /notifications/read-all` — Internal notification centre
- `GET /analytics/admin-overview` & `PATCH /admin/organizations/:id/verify` — Protected admin endpoints

### Food safety incidents and volunteer vetting (migration 005)

- `POST /incidents` — Report a food safety issue (any signed-in user; max 5 an hour). Urgent reports from someone who handled or received the food pause the whole batch at once; others wait for an admin.
- `GET /incidents/mine` — Reports I sent and their status
- `GET /incidents/about-my-donations` & `POST /incidents/:id/donor-response` — Donor view (no reporter identity) and the donor's explanation
- `GET /admin/incidents` & `GET /admin/incidents/:id` — Incident list and detail with batch trail, evidence snapshot and history
- `PATCH /admin/incidents/:id` — Status, notes, findings; escalation needs authority + reference, resolving needs an outcome
- `POST /admin/incidents/:id/suspend-batch` — Pause the batch, cancel uncollected requests, alert receivers
- `PATCH /admin/users/:id/posting` — Pause or restore a donor's ability to publish
- `GET /pickups/volunteer/me`, `GET /admin/volunteers`, `PATCH /admin/volunteers/:userId/verify` — Volunteers must be approved before they see open tasks or take a pickup

## Donors (Phase 2)

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/donors/me` | donor | Own profile, organisation, trust level, stats, open-donation limit |
| PUT | `/donors/me` | donor | Save category, sub-type, public name and area; businesses also send organisation details (sent for verification) |
| GET | `/donors?q=&category=&verified=&page=&limit=` | anyone | Public donor directory (opt-in donors only, max 24 per page) |
| GET | `/donors/:id` | anyone | Public donor profile with impact statistics (no receiver names, addresses or contacts) |
| PATCH | `/listings/:id` | donor (owner) | Edit an open donation. Safe-to-eat time can only move earlier, allergens can only be added. Requesters are notified |

Listing responses now include `food_form`, `diet_type`, `packing_style`, `servings_estimate`, `pickup_window_start/end`, `donor_category`, `donor_verified`, `donor_profile_id` (only for public donors) and `is_claimable`.

## Receiver organisations

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/organizations/mine` | signed in | Own organisation with capacity, transport and pickup radius |
| POST | `/organizations` | receiver | Register (starts pending; admins are notified) |
| PUT | `/organizations/mine` | receiver | Update. Rejected → pending again. Verified stays verified unless name, type or registration number change. Suspended can't edit |
