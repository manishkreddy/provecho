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
