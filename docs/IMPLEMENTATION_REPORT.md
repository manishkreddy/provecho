# Implementation report: Provecho 2.0

What was built against the Provecho 2.0 spec, in seven phases between 11 and
12 December 2026, and what is still missing. Each phase was one pull request,
reviewed and merged by the owner, with any database migration applied to the
live Supabase project first.

| Phase | PR | Migration | What it delivered |
|-------|----|-----------|-------------------|
| 1. Safety basics | #13 | 003, 005 | CI and claim-flow tests, Dependabot + CodeQL, food safety incident system with batch IDs and automatic batch suspension, "Report food safety issue" everywhere, volunteer vetting |
| 2. Donor ecosystem | #30 | 006 | Donor categories and sub-types, FSSAI number, food form/diet/packing/pickup window, donor profiles, listing editing, limits for unverified donors |
| Receiver sign-up | #33 | none | Receiver organisation form and updates, re-verification on identity changes |
| 3. Reviews | #34 | 007 | Seven-criteria reviews, disputes, rule-based donor badges, donor impact certificate |
| 4. Find Food | #35 | none | Combined filters, search suggestions, five sort orders, paging, saved receiver preferences, recommendations with reasons |
| 5. Logistics | #36 | 008 | Self pickup or volunteer delivery, volunteer area/radius/vehicle, task offers and declines, pickup and delivery codes, delivery problems and admin resolution, logistics dashboard |
| 6. Cost model | #37 | 009 | Fuel and packaging estimates, who-pays arrangements and agreements gating volunteer offers, volunteer reimbursement records, community delivery fund ledger, public `/delivery-fund` page |
| 7. Privacy, security, docs | #38 | 010 | Account deletion, data download, server-side consent records, daily retention clean-up, admin two-step sign-in, audit log viewer, security alerts, people search/suspend, the six spec documents |
| 8. Notifications | #39 | 011 | A notification for every request and delivery step, pickup reminders, nearby food alerts, preferences enforced in the database, notification bell and settings page, email queue and SMTP worker (off until configured) |
| 9. Private documents | #40 | 012 | Organisations upload verification documents (PDF/JPG/PNG, 3 MB, five files); only the owner and admins can open them, admin views are audit-logged, files go when the account is deleted |
| 10. Kannada and Hindi | #41 | none | Notifications page and bell, notification settings, verification document upload, Find Food filters and sort, in Kannada and Hindi (wording not yet reviewed by a native speaker; a test checks every filter label has both) |
| 11. Receiver dashboard in Kannada and Hindi | this PR | none | My food requests, pickup tracker, delivery status, handover code and "report a problem" (shared with the donor and volunteer dashboards) in Kannada and Hindi; a test checks every text has both. Cost panel and review form still English |
| 12. Donor dashboard in Kannada and Hindi | this PR | none | Donor dashboard (profile card, requests, volunteer line, pickup code, your donations, statuses) in Kannada and Hindi; a test checks every text has both. Safety reviews, ratings panels, cost panel and edit form still English |
| 13. Volunteer dashboard in Kannada and Hindi | this PR | none | Volunteer dashboard (profile form, tasks, codes, costs, past deliveries) in Kannada and Hindi; a test checks every text has both. Server error messages, the "shared" cost wording with percentages, and the cost panel stay English |
| 14. Cost panel and review form in Kannada and Hindi, account menu | this PR | none | Cost panel, "Rate this donation" form, star labels and cost options in Kannada and Hindi (tested). The top bar now shows "My dashboard" and a sign-out button when someone is signed in, instead of always "Sign in" |
| 15. Donate form in Kannada and Hindi | this PR | none | All 7 steps of the donate form (labels, hints, validation messages, success screen, photo dialog) in Kannada and Hindi (services/i18n-donate.ts); a test checks every text has both. Wording not reviewed by a native speaker. Admin screens still English. |
| 16. Virus scanning for documents | this PR | 014 | Verification documents are scanned (Cloudmersive API, or your own ClamAV) before anyone can open them; PDFs with scripts or attached files are refused at upload; blocked files are wiped; an organisation can't be approved while a document is unchecked or blocked. Without `CLOUDMERSIVE_API_KEY` on Render only the built-in check runs (type, scripts, attachments; no virus signatures) |

## Spec coverage after Phase 14

Built: Parts 1–9 core flows (roles, donor categories, listings with safety
declarations, Find Food, reviews and badges, logistics, cost model as records),
Part 11 (privacy) except a private document bucket, Part 12 (security) as in
`SECURITY_AUDIT.md`, most of Part 13 (admin console), Part 15 (UI) and the
safety incident system.

Not built yet:

- **Email sending** (Part 14). Built in Phase 8 and off until the owner sets
  `SMTP_*` on Render. Phone push code (PR 1) was never finished on the site.
- **Online payments for the delivery fund.** Needs a payment provider, KYC and
  legal advice (80G, FCRA). The owner chose "record only" for now.
- **Road distances and routing.** Pickup fuel estimates and volunteer trip
  distances use OpenRouteService road distances once `ORS_API_KEY` is set on
  Render (straight-line fallback otherwise). Find Food and task lists stay
  straight-line; multi-stop route planning (ml-service) is not wired in.
- **Kannada and Hindi** for the donor and volunteer dashboards, the cost panel, the review form, the donate form and the admin screens. Notification titles and text are written by the server in English and are not translated yet.
- **Legal pages** are drafts with placeholders (entity, grievance officer,
  dates) and need a lawyer's review (`docs/legal-compliance.md`).

## Testing

- Backend: 137 Jest tests (unit and Postgres integration with PostGIS), run in
  CI on every pull request, covering claims and concurrency, donors, reviews,
  Find Food, logistics, costs, incidents, privacy and the auth guards.
- Frontend: type check and production build in CI; screens checked with
  Playwright screenshots at phone and desktop widths for each phase;
  axe-core found no WCAG AA issues on the 11 main pages (Phase 0 audit).
- Repository invariants test (structure checks).

## Operations notes

- Migrations are applied by hand to Supabase, before the backend that needs
  them deploys. `database/migrations/` is the source of truth.
- Render (API) and Vercel (site) deploy automatically from `main`.
- Optional backend settings: `ADMIN_MFA_REQUIRED`, `DISABLE_RETENTION_JOB`,
  `DISABLE_EXPIRY_JOB`, `REDIS_URL`, `ENABLE_API_DOCS`,
  `FIREBASE_SERVICE_ACCOUNT_JSON`, `CLOUDMERSIVE_API_KEY` or `CLAMAV_HOST`
  (document virus scanning; without one, only the built-in check runs),
  `DOCUMENT_SCAN_REQUIRED` (keep documents locked until a scanner is set),
  `DISABLE_DOCUMENT_SCAN_JOB`.

## Related documents

- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)
- [SECURITY_AUDIT.md](SECURITY_AUDIT.md)
- [PERSONAL_DATA_SECURITY.md](PERSONAL_DATA_SECURITY.md)
- [LOGISTICS_WORKFLOW.md](LOGISTICS_WORKFLOW.md), [cost-model.md](cost-model.md) and [notifications.md](notifications.md)
- [FOOD_SAFETY_GUIDELINES.md](FOOD_SAFETY_GUIDELINES.md) and [food-safety-incidents.md](food-safety-incidents.md)
- [api/API_OVERVIEW.md](api/API_OVERVIEW.md), [deployment.md](deployment.md), [legal-compliance.md](legal-compliance.md)
