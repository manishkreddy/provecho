# Provecho System Architecture

## Modular Monolith Overview

```mermaid
flowchart TB
  User["Donor / Receiver / Volunteer / Admin (Next.js PWA)"] -->|HTTPS + JWT| API["NestJS Modular Monolith"]
  User -->|Email OTP + Realtime| SupaAuth["Supabase Auth & Realtime"]
  API --> DB[("PostgreSQL + PostGIS (18 Tables)")]
  API --> Redis[("Redis + BullMQ Workers")]
  API -.->|Optional Future| ML["FastAPI ML Service"]
```

## Team Module Ownership (4-Developer Split)

1. **Developer 1 — Auth, Users & Organizations**: `backend/src/auth`, `backend/src/users`, `backend/src/organizations`, `frontend/app/auth/`
2. **Developer 2 — Listings, Food Safety & Donor Flow**: `backend/src/listings`, `frontend/app/donate/`, `frontend/app/dashboard/donor/`
3. **Developer 3 — Matching, Atomic Claims & Pickups**: `backend/src/inventory`, `backend/src/matching`, `backend/src/claims`, `backend/src/pickups`, `frontend/app/dashboard/receiver/`, `frontend/app/dashboard/volunteer/`
4. **Developer 4 — Notifications, Admin, Analytics & Accessibility**: `backend/src/notifications`, `backend/src/analytics`, `backend/src/admin`, `frontend/app/dashboard/admin/`, `frontend/app/notifications/`
