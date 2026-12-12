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

## Reviews and badges

| Method | Path | Who | What |
| --- | --- | --- | --- |
| POST | /reviews | receiver | Review a collected donation: `claimId`, seven 1-5 scores (`foodQuality`, `freshness`, `packaging`, `quantityAccuracy`, `reliability`, `timeliness`, `communication`), optional `comment` |
| GET | /reviews/mine | donor | Reviews of your donations, including hidden ones and dispute status |
| POST | /reviews/:id/dispute | donor | Ask an admin to check a review (`reason`, 10-1000 chars) |
| GET | /donors/:id/reviews | public | Published reviews of a public donor (paged, 10 per page) |
| GET | /donors/me/report?period=YYYY or YYYY-MM | donor | Contribution report / certificate data |
| GET | /admin/review-disputes | admin | Open disputes |
| PATCH | /admin/review-disputes/:id | admin | `decision`: `upheld` (hide review) or `rejected` (keep), optional `note` |
| PATCH | /admin/reviews/:id | admin | `status`: `hidden` or `published`, optional `note` |

`GET /donors`, `/donors/:id` and `/donors/me` now include `rating` (`count`, `average`,
`criteria`, `is_established`) and `badges`. Listings include `donor_rating` and
`donor_review_count`. `GET /claims/mine` (receiver) includes `can_review` and `review_id`.
See docs/donor-reviews.md for the rules.

## Find Food

`GET /listings/nearby` now supports combined filters, sorting and paging and returns
`total`; `GET /listings/suggest?q=` gives search suggestions; `GET /listings/recommended`
(receiver) gives scored suggestions with `score` and `reasons`. `POST`/`PUT /organizations`
accept `acceptedCategories` and `excludedDietTypes`. See docs/find-food.md.

## Logistics and volunteers (Phase 5)

See [docs/LOGISTICS_WORKFLOW.md](../LOGISTICS_WORKFLOW.md) for the full flow.

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/claims` | receiver | Now takes `deliveryMode`: `self_pickup` (default) or `volunteer` |
| PATCH | `/pickups/claims/:claimId/delivery-mode` | receiver | Switch mode while the request is pending, or accepted with no volunteer yet |
| GET / PUT | `/pickups/volunteer/me` | volunteer | Profile: area, start point, radius (1–50 km), vehicle |
| GET | `/pickups/volunteer/tasks` | volunteer | `{ available, assigned, completed, totals, can_see_open_tasks }` |
| PATCH | `/pickups/:id/accept-task` | volunteer | Take an open volunteer delivery; creates the two codes |
| POST | `/pickups/:id/decline` | volunteer | Stop offering this task to me |
| POST | `/pickups/:id/release` | volunteer | Hand back a task before collecting the food |
| POST | `/pickups/:id/start` | volunteer | On the way to the donor |
| POST | `/pickups/:id/confirm-pickup` | volunteer | `{ code }` from the donor (5 tries) |
| POST | `/pickups/:id/confirm-delivery` | volunteer | `{ code }` from the receiver (5 tries); completes the request |
| POST | `/pickups/:id/problem` | any party | `{ reason }`; puts the pickup on hold (`disputed`) |
| GET | `/admin/logistics` | admin | Counts, live pickups (areas only), approved volunteers |
| PATCH | `/admin/pickups/:id/resolve` | admin | `{ outcome: resume \| delivered \| cancelled, note }` |

## Costs and delivery fund (Phase 6)

No money moves through the API; amounts are estimates or admin-entered records. See `docs/cost-model.md`.

- `GET /costs/settings`, `GET /costs/fund`: public estimate settings, packaging prices and fund totals.
- `GET /pickups/:id/costs`: breakdown, shares and missing agreements (donor, receiver, admin only).
- `PATCH /pickups/:id/cost-arrangement` (receiver), `POST /pickups/:id/cost-agreement` (receiver or donor), `POST /pickups/:id/cost-decline` (donor), `PUT /pickups/:id/packaging` (donor).
- `GET /pickups/volunteer/reimbursements` (volunteer).
- Admin: `PUT /admin/costs/settings`, `GET|POST|PATCH /admin/packaging-items`, `GET /admin/costs/queue`, `POST /admin/pickups/:id/approve-funding`, `POST /admin/pickups/:id/reimbursement-paid`, `GET /admin/fund`, `POST /admin/fund/contributions`.
- `POST /claims` and `PATCH /pickups/claims/:id/delivery-mode` accept `costArrangement` and `donorSharePercent`.
- Listing cards include `est_transport_cost`; `sort=transport_cost` is accepted.

## Privacy and admin security (Phase 7)

See `docs/PERSONAL_DATA_SECURITY.md` and `docs/SECURITY_AUDIT.md`.

- `GET|POST /users/me/consents`: consent history; record `{type: terms_privacy|device_storage, choice, version}`.
- `GET /users/me/export`: everything held about the caller, as JSON (logged).
- `GET /users/me/deletion-check`, `DELETE /users/me` with `{confirmation: "DELETE MY ACCOUNT"}`.
- `POST /auth/sync` accepts `acceptedTermsVersion`; `GET /auth/me` returns `mfa` for admins.
- Admin: `GET /admin/audit-logs?action=&actorId=&before=&limit=`, `GET /admin/security-alerts`, `GET /admin/users/search?q=&role=&includeDeleted=`, `GET /admin/privacy/retention`, `POST /admin/privacy/retention/run`.
- Admin sessions that need the authenticator code get `403 {code: "mfa_required"}` on every route except `/auth/me` and `/users/me/*`.

## Verification documents (Phase 9)

| Method and path | Who | What |
|---|---|---|
| `GET /organizations/mine/documents` | owner | List own documents (no contents). |
| `POST /organizations/mine/documents` | owner | Upload one file (multipart: `kind`, `file`). PDF/JPG/PNG, max 3 MB, five per organisation. |
| `DELETE /organizations/mine/documents/:id` | owner | Remove a document. |
| `GET /organizations/documents/:id/file` | owner or admin | Download one file. Admin views are audit-logged. |

`GET /admin/organizations/pending` now includes each organisation's `documents` (metadata only).

## Notifications and email (Phase 8)

See `docs/notifications.md`.

- `GET /notifications` (adds `important` for always-on types), `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- `GET /notifications/preferences` (includes `email_configured`), `PATCH /notifications/preferences` with `claimUpdates`, `pickupReminders`, `nearbyFoodAlerts`, `emailEnabled`, `inAppEnabled`.
- Admin: `GET /admin/email/status`.
