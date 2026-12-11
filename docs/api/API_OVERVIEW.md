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
