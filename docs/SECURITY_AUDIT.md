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
| Supply chain | Dependabot (weekly, grouped), CodeQL (JavaScript/TypeScript and Python), CI runs type checks, 137 backend tests and the production build on every PR; `main` is protected and needs green checks. |

## Dependency scan (12 Dec 2026)

- Frontend: `npm audit --omit=dev` reports 0 vulnerabilities.
- Backend: 3 moderate advisories in `glob`/`minimatch`, pulled in by
  `@nestjs/cli` (the build tool). They are not reachable from requests at
  runtime. The fix is a major `@nestjs/cli` upgrade; leave it to Dependabot.

## Findings still open

| # | Finding | Risk | Suggested fix |
|---|---------|------|---------------|
| 1 | Two-step sign-in is optional until an admin sets it up | Medium | The one live admin should set it up now; then set `ADMIN_MFA_REQUIRED=true` on Render. |
| 2 | Some admin endpoints return more columns than the screens use | Low | Narrow the selects when those screens are next changed. |
| 3 | Verification documents are stored in the database, not object storage | Low | Fine for a few thousand organisations (3 MB x 5 files each). Move to a private Supabase Storage bucket with signed links if volume grows or virus scanning is added. |
| 4 | Render free plan: no log retention or alerting outside the dashboard | Low | Add an uptime/error monitor when moving off the free plan. |
| 5 | Expiry job without Redis runs in-process; a sleeping free instance delays it | Low | Searches and claims already ignore expired food; upgrade the plan or add Redis. |
| 6 | Email notifications are built but off until SMTP is configured | Low (availability) | Set `SMTP_*` on Render with a sender on your own domain (SPF/DKIM). Emails already exclude addresses and codes. |
| 7 | No independent penetration test | Medium | Commission one before payments or scale. |

## How to report a vulnerability

Email the address on the Privacy Policy page. Please don't test against other
people's accounts or data.
