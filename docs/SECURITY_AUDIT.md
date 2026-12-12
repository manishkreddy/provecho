# Security audit

State of Provecho's security as of 12 December 2026 (after Phase 7). The first
review was on 11 December 2026 and its fixes shipped in PR 9; later phases were
reviewed as they were built. This is a self-review by the development team, not
an independent penetration test. Get one before handling payments or large
amounts of personal data.

## Summary

| Area | State |
|------|-------|
| Authentication | Passwordless email code (Supabase Auth). Tokens verified against Supabase's published keys (ES256) or the HS256 secret. Only `authenticated` audience accepted. |
| Admin accounts | Two-step sign-in with an authenticator app. Once an admin sets it up, the API refuses that admin's session everywhere except the Account page until the code is entered (`aal2`). `ADMIN_MFA_REQUIRED=true` forces it for all admins. |
| Authorisation | Role and suspension read from the database on every request; ownership checks on every record (fixed in PR 9: pickup status changes, matching, volunteer address visibility). |
| Database exposure | RLS on every table, no grants to `anon`/`authenticated`, `public` schema removed from Supabase's Data API. The browser key reads nothing. |
| SQL injection | All queries parameterised; dynamic sort/filter values come from allowlists (`search-filters.ts`). |
| Input validation | Global `ValidationPipe` with whitelist + forbid unknown fields + type conversion; length and range limits on every DTO; database CHECK constraints as a second layer. |
| Rate limiting | 60 requests/minute per IP by default; tighter on data export (5), account deletion (3), consent (10), retention run (2), public fund/settings. `trust proxy` set for Render. |
| Transport and headers | HTTPS, HSTS (2 years), X-Frame-Options DENY, nosniff, strict referrer, Permissions-Policy, narrow CSP on the site; Helmet on the API; CORS limited to the site and (optionally) its Vercel previews, no credentials. |
| Secrets | Only in Render/Vercel settings. Repository history checked: none committed. Swagger docs off in production unless `ENABLE_API_DOCS=true`. |
| Personal data | Exact addresses hidden from public endpoints; photo GPS stripped; data export, account deletion and daily retention clean-up (see `PERSONAL_DATA_SECURITY.md`). |
| Handover fraud | Six-digit pickup and delivery codes, 5 tries then locked; repeated wrong codes raise an admin security alert. |
| Money | No payments are processed; delivery fund is an admin-entered ledger with balance checks and append-only entries. |
| Audit trail | Admin decisions (verification, suspension, volunteer vetting, incidents, cost settings, fund entries, disputes), data exports, account deletions and retention runs are logged; admins can browse and filter the log. |
| Monitoring | Rule-based security alerts in the admin console: wrong handover codes, many cancelled requests, repeatedly reported users, donors with repeated safety reports, old delivery problems, admins without two-step sign-in, bursts of suspensions. |
| Supply chain | Dependabot (weekly, grouped), CodeQL (JavaScript/TypeScript and Python), CI runs type checks, 174 backend tests and the production build on every PR; `main` is protected and needs green checks. |

## Scan of the live site and API (12 Dec 2026, evening)

Non-destructive checks against https://provecho-mu.vercel.app and https://provecho-backend.onrender.com,
using only made-up data. No active attacks, no load testing, no real accounts touched.

| Check | Result |
|-------|--------|
| `npm audit` (all dependencies) | Frontend 0. Backend 21 moderate, all in build and test tools (`@nestjs/cli` via `glob`/`minimatch`, and `jest`/`ts-jest`). None is reached by a request at runtime. Fixes are major upgrades; left to Dependabot. |
| `pip-audit` (ml-service) | 0 known vulnerabilities. |
| OWASP ZAP 2.16 baseline (passive, spider 3 min) on the site | 0 failures, 8 warnings: CSP has no `default-src`/`script-src` (deliberately narrow, see below), no Subresource Integrity on Next.js's own same-origin scripts, `Access-Control-Allow-Origin: *` on static pages (Vercel default, pages hold no private data), HSTS absent on 304 replies only, cache and timestamp notices. None exploitable. |
| OWASP ZAP baseline on the API | 0 failures, 1 warning (cache-control on a public listing endpoint). |
| Every sign-in-only API route (98) with no token, an `alg: none` token, a forged HS256 token and a forged ES256 token | All 98 answered 401. |
| CORS preflight from another origin | Refused (no `Access-Control-Allow-Origin`). |
| Swagger docs in production | Not served (404). |
| Public routes (12, all GET) | Return only public fields. One leak found: `GET /analytics/schema-info` listed every table with its row count (e.g. how many users, consents and audit entries exist). Now admin-only; the `/database` page shows "Admin only" to others. |

Role and ownership rules (donor vs receiver vs volunteer vs admin, other people's records) are covered by the
174 backend tests that run against a real Postgres with PostGIS on every pull request.

## Dependency scan (12 Dec 2026)

- Frontend: `npm audit --omit=dev` reports 0 vulnerabilities.
- Backend: 3 moderate advisories in `glob`/`minimatch`, pulled in by
  `@nestjs/cli` (the build tool). They are not reachable from requests at
  runtime. The fix is a major `@nestjs/cli` upgrade; leave it to Dependabot.

## Findings still open

| # | Finding | Risk | Suggested fix |
|---|---------|------|---------------|
| 1 | Two-step sign-in is optional for new admins | Low | The live admin set it up on 12 Dec 2026. Set `ADMIN_MFA_REQUIRED=true` on Render so any future admin must too. |
| 2 | Some admin endpoints return more columns than the screens use; donor and receiver request lists use `c.*` | Low | Narrow the selects when those screens are next changed. |
| 3 | Verification documents are stored in the database, not object storage | Low | Fine for a few thousand organisations (3 MB x 5 files each). Move to a private Supabase Storage bucket with signed links if volume grows or virus scanning is added. |
| 4 | Render free plan: no log retention or alerting outside the dashboard | Low | Add an uptime/error monitor when moving off the free plan. |
| 5 | Expiry job without Redis runs in-process; a sleeping free instance delays it | Low | Searches and claims already ignore expired food; upgrade the plan or add Redis. |
| 6 | Email notifications are built but off until SMTP is configured | Low (availability) | Set `SMTP_*` on Render with a sender on your own domain (SPF/DKIM). Emails already exclude addresses and codes. |
| 7 | No independent penetration test | Medium | Commission one before payments or scale. |
| 8 | Site CSP sets no `script-src`, so it would not stop an injected script | Low | React escapes output and there is no user HTML; add a nonce-based `script-src` when Next.js middleware is introduced. |

## How to report a vulnerability

Email the address on the Privacy Policy page. Please don't test against other
people's accounts or data.
