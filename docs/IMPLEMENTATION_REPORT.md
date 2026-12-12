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
| 11. Receiver dashboard in Kannada and Hindi | #42 | none | My food requests, pickup tracker, delivery status, handover code and "report a problem" (shared with the donor and volunteer dashboards) in Kannada and Hindi; a test checks every text has both. Cost panel and review form still English |
| 12. Donor dashboard in Kannada and Hindi | #43 | none | Donor dashboard (profile card, requests, volunteer line, pickup code, your donations, statuses) in Kannada and Hindi; a test checks every text has both. Safety reviews, ratings panels, cost panel and edit form still English |
| 13. Volunteer dashboard in Kannada and Hindi | #46 | none | Volunteer dashboard (profile form, tasks, codes, costs, past deliveries) in Kannada and Hindi; a test checks every text has both. Server error messages, the "shared" cost wording with percentages, and the cost panel stay English |
| 14. Cost panel and review form in Kannada and Hindi, account menu | #47 | none | Cost panel, "Rate this donation" form, star labels and cost options in Kannada and Hindi (tested). The top bar now shows "My dashboard" and a sign-out button when someone is signed in, instead of always "Sign in" |
| 15. Donate form in Kannada and Hindi | #48 | none | All 7 steps of the donate form (labels, hints, validation messages, success screen, photo dialog) in Kannada and Hindi (services/i18n-donate.ts); a test checks every text has both. Wording not reviewed by a native speaker. Admin screens still English. |
| 16. Document safety check | #49, #50 | 014 | Verification documents get a built-in check (file type, PDFs with scripts or attached files refused, blocked files wiped) before anyone can open them. A virus scanner (Cloudmersive API or your own ClamAV) plugs in through `CLOUDMERSIVE_API_KEY` or `CLAMAV_HOST`; none is set on the live site, so there is no full virus scan |
| Push alerts | #1, #44 | 013 | Phone and browser push through Firebase Cloud Messaging; people turn it on per device on the Notifications page. Live with Firebase keys on Vercel and Render |
| Road distances | #45 | none | Fuel estimates and volunteer trip distances use OpenRouteService road distances (`ORS_API_KEY`, live); straight-line fallback |
| 17. Security scan, maps, fair share | this PR | none | Live security scan (`SECURITY_AUDIT.md`), `/analytics/schema-info` made admin-only, task and pickup maps with directions for volunteers and self-pickup receivers, "Fair share" tag and ordering on donors' incoming requests |
| 18. Admin console (first part) in Kannada and Hindi | this PR | none | Console page and its verification list, People, Volunteer approvals, Review disputes, Security alerts and clean-up, Audit log, document list in Kannada and Hindi (services/i18n-admin.ts); tested. Raw data (audit action names, alert texts, server errors) stays English. Incidents, Logistics and Costs panels are still English. |
| 19. Admin Incidents, Logistics and Costs in Kannada and Hindi | this PR | none | The food safety incident panel (list, batch trail, history, actions), the logistics panel and the costs and delivery fund panel in Kannada and Hindi; tested. Server data and errors stay English. Wording not reviewed by a native speaker. |

## Spec coverage

Built: Parts 1–10 core flows (roles, donor categories, listings with safety
declarations, Find Food with combined filters, sorting, paging and saved
filters, recommendations, reviews and badges, logistics with maps and handover
codes, fair-share hints, cost model as records), Part 11 (privacy), Part 12
(security, see `SECURITY_AUDIT.md`), Part 13 (admin console), Part 14
(in-app, email and push notifications), Part 15 (UI) and the food safety
incident system.

Not built, by the owner's choice or waiting on outside decisions:

- **Online payments for the delivery fund.** Needs a payment provider such as
  Razorpay, KYC and legal advice (80G, FCRA). The owner chose "record only".
- **Legal pages** are drafts with placeholders (entity, address, grievance
  officer, dates) and need a lawyer's review (`docs/legal-compliance.md`).
- **Full virus scanning** of verification documents: only the built-in check
  runs until a scanner key is set.
- **Kannada and Hindi for the admin screens** and for notification text the
  server writes (in progress separately).
- **Not in scope yet:** phone number verification (needs an SMS provider),
  delivery partners, live GPS tracking and multi-stop route planning.
- **Email delivery** depends on the `SMTP_*` settings on Render; check
  `email_outbox` statuses after the first notifications.

## Testing

- Backend: 174 Jest tests (unit and Postgres integration with PostGIS), run in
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
