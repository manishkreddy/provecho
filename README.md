# Provecho — Bringing Surplus Food to Every Table

Provecho is a production-oriented, accessible, multi-role food donation and redistribution platform connecting surplus food donors (individuals, restaurants, hotels, caterers, event organizers, cafeterias) with verified food receivers (NGOs, shelters, orphanages, old-age homes, community kitchens) and volunteers.

---

## Key Features

- **Human-Centered & Accessible UI (WCAG 2.2 AA)**: Large touch targets (44×44px+), high contrast deep-forest green & warm off-white palette, keyboard navigation, screen-reader landmarks, reduced-motion support, font-size control, and multi-language switcher (**English**, **Kannada**, **Hindi**).
- **Passwordless Email OTP Authentication**: Powered by Supabase Auth (no SMS/WhatsApp OTP, no OTPs exposed in client/logs) with JWT verification and strict Role-Based Access Control (RBAC).
- **Atomic Inventory & Claims**: PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), idempotency keys, reservation expiry, and automatic claim release prevent over-claiming.
- **Geospatial Search & Matching Engine**: PostGIS `GEOGRAPHY(POINT, 4326)` queries with weighted receiver ranking (`0.40 × Urgency + 0.25 × Distance + 0.20 × Capacity + 0.15 × Fairness`).
- **Background Jobs & Realtime**: Redis + BullMQ workers for food expiry, claim timeouts, no-show handling, and notification retries, paired with Supabase Realtime & optional Firebase Cloud Messaging push notifications.
- **Optional Python ML Service**: FastAPI service with rule-based baselines for daily demand forecasting (same-weekday average) and multi-stop pickup route ordering (nearest neighbour + 2-opt). No trained models yet: XGBoost/LightGBM forecasting, spoilage-risk estimation and OR-Tools routing come once real labelled data is collected.

---

## Project Structure

```text
provecho/
├── frontend/               # Next.js (App Router), TypeScript, Tailwind CSS, Leaflet, PWA
│   ├── app/                # Pages: Landing, Auth, Donor, Receiver, Volunteer, Admin, Food Details, Donate
│   ├── components/         # Accessible UI components, Navbar, Language/Font controls, Map/List views
│   ├── services/           # API client, Supabase client, i18n dictionary
│   ├── hooks/              # Auth, Realtime, Accessibility hooks
│   └── public/             # PWA manifest, icons, service worker
├── backend/                # NestJS modular monolith (TypeScript)
│   └── src/
│       ├── auth/           # Supabase JWT guard & RBAC decorators
│       ├── users/          # User profiles & role management
│       ├── organizations/  # Organization onboarding & verification workflow
│       ├── listings/       # Food listings, safety details, geospatial search
│       ├── inventory/      # Atomic reservations & quantity tracking
│       ├── matching/       # Weighted PostGIS receiver matching engine
│       ├── claims/         # Idempotent claim lifecycle
│       ├── pickups/        # Volunteer & direct pickup tracking
│       ├── notifications/  # Internal notification centre + FCM push + BullMQ
│       ├── analytics/      # City-wise & platform impact metrics
│       ├── admin/          # Verification approvals, moderation, audit logs
│       └── common/         # Guards, filters, rate-limiting, Supabase/DB services
├── ml-service/             # Optional FastAPI service: rule-based demand forecast + route ordering
├── database/
│   ├── migrations/         # PostgreSQL + PostGIS SQL migrations (18 core tables + RLS)
│   └── seed/               # Clearly labelled demonstration seed data
├── docs/
│   ├── architecture/       # System architecture & data-flow diagrams
│   └── api/                # OpenAPI / Swagger overview
└── tests/                  # Unit, integration, concurrency, and accessibility tests
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm** (or **pnpm**)
- **Docker** (for local PostgreSQL + PostGIS and Redis) OR **Supabase** + **Upstash/Managed Redis**
- **Python 3.11+** (optional, for `ml-service`)

### 1. Environment Variables
Copy `.env.example` to `.env` in the root, `frontend/.env.local`, and `backend/.env`:
```bash
cp .env.example .env
```
Fill in your Supabase URL, Anon Key, Service Role Key, JWT Secret, Database URL, and Redis URL.

### 2. Start Local Infrastructure (Optional Docker)
```bash
docker compose up -d
```
Run database migrations in `database/migrations/` against your PostgreSQL + PostGIS instance:
```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f database/migrations/002_rls_and_functions.sql
psql "$DATABASE_URL" -f database/migrations/003_idempotent_claim_retries.sql
psql "$DATABASE_URL" -f database/seed/001_demo_data.sql
```

### 3. Start the Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
Swagger API docs will be available at `http://localhost:4000/api/docs` (they are switched off in production unless `ENABLE_API_DOCS=true`).

### 4. Start the Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### 5. Start the Optional ML Service (FastAPI)
```bash
cd ml-service
pip install -r requirements.txt
uvicorn api.main:app --reload --port 8000
```

The service is stateless: callers send the data, nothing is read from the database. Both endpoints are rule-based baselines, not trained models.

| Endpoint | What it does |
| --- | --- |
| `GET /health` | Liveness, and `models_trained: false`. |
| `POST /forecast/demand` | Daily demand forecast. Body: `history` (list of `{date, count}`, one per day, missing days count as 0), `horizon_days` (1–28, default 7), `lookback_weeks` (default 8). Each forecast day is the mean of the same weekday over the last `lookback_weeks` weeks, with an 80% interval from their spread. Fewer than 28 days of history returns `status: "insufficient_data"`. |
| `POST /routes/optimize` | Orders up to 50 pickup/drop stops for one volunteer run. Body: `stops` (list of `{id, lat, lng}`, unique ids), optional `start` (`{lat, lng}`; if omitted the first stop is the fixed start), `return_to_start` (default false). Uses nearest neighbour then 2-opt on straight-line (haversine) distance, and returns `ordered_stop_ids`, `total_distance_km` and `input_order_distance_km`. Road distance, time windows, capacity and pickup-before-drop constraints are not modelled. |

Example:
```bash
curl -s localhost:8000/routes/optimize -H 'content-type: application/json' -d '{
  "start": {"lat": 12.9716, "lng": 77.5946},
  "stops": [{"id": "a", "lat": 12.93, "lng": 77.62}, {"id": "b", "lat": 12.98, "lng": 77.60}]
}'
```

Run the ML service tests:
```bash
cd ml-service
pip install -r requirements-dev.txt
python -m unittest
```

### 6. Run the Tests
```bash
cd backend
npm run typecheck
# Claim-flow integration tests need a Postgres + PostGIS server; they create and
# drop their own database on it. Without TEST_DATABASE_URL they are skipped.
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm test
```
CI (`.github/workflows/ci.yml`) runs the backend type check and tests against a PostGIS service, the frontend production build, the ML service tests, and the repo invariant checks on every pull request.

---

## Deployment Guide

Step-by-step instructions for putting the site online (Supabase, Render, Vercel, optional Upstash Redis) are in **[docs/deployment.md](docs/deployment.md)**. In short:


- **Frontend**: Deploy `frontend/` to **Vercel** (Root Directory `frontend`; set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`).
- **Backend & BullMQ Worker**: Deploy `backend/` to **Render** as a Web Service using `render.yaml` (with `DATABASE_URL`, `SUPABASE_URL`, `FRONTEND_URL`, optional `REDIS_URL` and `SUPABASE_JWT_SECRET`).
- **Database, Auth & Storage**: **Supabase** managed PostgreSQL (with `postgis` extension enabled), Supabase Auth (Email OTP enabled), and Supabase Storage buckets (`food-images`, `verification-docs`).
- **Future Scaling**: Migrate cleanly to AWS ECS Fargate, Amazon RDS PostgreSQL, Amazon S3, Amazon ElastiCache, and CloudFront without rewriting business logic.
