# Deploying Provecho

Provecho runs as three pieces, each on a free tier:

| Piece | Host | What it serves |
|---|---|---|
| Website (`frontend/`) | **Vercel** | The public site, sign-in, donate form, dashboards |
| API (`backend/`) | **Render** | REST API at `/api/v1`. Swagger at `/api/docs` locally only (off in production unless `ENABLE_API_DOCS=true`) |
| Database + Auth | **Supabase** | Postgres + PostGIS, email OTP sign-in |
| Background jobs (optional) | **Upstash Redis** | Food expiry and claim timeouts via BullMQ |

The website works on its own (it falls back to demo data when the API is unreachable), so you can put it online first and add the API after.

Do the steps in this order, because each one needs a URL from the one before.

---

## 1. Supabase (database and sign-in)

The schema (`database/migrations/001`, `002`) and demo seed data are already in the `provecho` Supabase project. Apply any newer migration in `database/migrations/` with the SQL editor before deploying the code that needs it.

Collect these from the Supabase dashboard:

- **Project URL**: Project Settings → Data API, e.g. `https://<ref>.supabase.co`.
- **Anon / publishable key**: Project Settings → API Keys.
- **Session pooler connection string**: click **Connect** at the top of the dashboard → *Session pooler*. It looks like
  `postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`.
  Use this one, not the *Direct connection* (`db.<ref>.supabase.co`), because that host is IPv6-only and Render cannot reach it.
- **JWT secret** (only if the project still uses the legacy HS256 secret): Project Settings → JWT Keys. Newer projects sign tokens with asymmetric keys, and the API verifies those automatically from `SUPABASE_URL`, so this is optional.

Sign-in setup (Authentication):

- **Sign In / Providers → Email**: enabled.
- **Emails → Magic Link template**: make sure it includes `{{ .Token }}` so people receive the 6-digit code the login page asks for.
- **URL Configuration**: set *Site URL* to the Vercel URL from step 3, and add it to *Redirect URLs*.
- The built-in email sender is heavily rate-limited (a few emails per hour). Before real users sign up, add a custom SMTP provider under Authentication → Emails → SMTP settings (Resend, Brevo, etc. have free tiers).

## 2. Redis (optional)

Skip this to start. Without `REDIS_URL` the API runs fine but food expiry and claim timeouts are not processed automatically.

To add it: create a free database at [upstash.com](https://upstash.com) (region `ap-south-1` Mumbai) and copy the `rediss://...` URL.

## 3. Website on Vercel

1. [vercel.com/new](https://vercel.com/new) → import `manishkreddy/provecho`.
2. **Root Directory**: `frontend`. Framework is detected as Next.js.
3. Environment variables:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon / publishable key |
   | `NEXT_PUBLIC_API_URL` | `https://<render-service>.onrender.com/api/v1` (fill in after step 4, then redeploy) |
   | `NEXT_PUBLIC_SITE_URL` | The production URL, e.g. `https://provecho.vercel.app` or your own domain |

4. Deploy. Every push to `main` redeploys production, and each pull request gets a preview URL.

`NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

## 4. API on Render

1. [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** → pick this repo. Render reads `render.yaml`.
2. Fill in the values it asks for:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Supabase Session pooler string |
   | `SUPABASE_URL` | Supabase Project URL |
   | `SUPABASE_JWT_SECRET` | Legacy JWT secret, or leave empty |
   | `FRONTEND_URL` | The Vercel production URL (several allowed, comma-separated, no trailing slash) |
   | `REDIS_URL` | Upstash URL, or leave empty |

3. Deploy, then open `https://<service>.onrender.com/api/v1/health`. It should return `{"status":"ok"}`.
4. Put `https://<service>.onrender.com/api/v1` into Vercel's `NEXT_PUBLIC_API_URL` and redeploy the website.

The free Render plan sleeps after 15 minutes without traffic, so the first request after a quiet period takes 30–60 seconds. Upgrade to the Starter plan when real users depend on it.

## 5. Check it works

- Open the site: the landing page loads and the language switcher works.
- Sign in with your email: a 6-digit code arrives and logs you in.
- Visit `/database`: it should say the API is connected and list table row counts.
- Create a donation from `/donate` and see it appear on the receiver dashboard.

## Custom domain (optional)

Vercel → Project → Settings → Domains → add your domain and follow the DNS instructions. Then update `NEXT_PUBLIC_SITE_URL` in Vercel, `FRONTEND_URL` in Render, and the Site URL in Supabase to the new domain.

## Optional security and privacy settings (backend)

- `ADMIN_MFA_REQUIRED=true`: every admin must use two-step sign-in (an authenticator app) before admin tools work. Without it, it is required only for admins who have set it up on their Account page. Set it up first, then turn this on.
- `DISABLE_RETENTION_JOB=true`: stop the daily personal-data clean-up (it can still be run from the admin console).

## Road distances (backend, optional)

Pickup fuel estimates and volunteer trip distances use real road distances when a routing service is set up, and fall back to straight-line distance × the road distance factor (Admin → Costs) otherwise, or whenever the service is slow or down.

1. Sign up for a free key at https://account.heigit.org (OpenRouteService, OpenStreetMap data, 2,000 routes a day, 40 a minute).
2. On Render, add `ORS_API_KEY` with that key and redeploy.

Optional: `OSRM_URL` points at your own OSRM server instead (used only when `ORS_API_KEY` is empty), `ORS_BASE_URL` overrides the OpenRouteService host (default `https://api.heigit.org/openrouteservice`), `ROUTING_TIMEOUT_MS` sets the per-request timeout (default 3000). Admin → Costs says whether road distances are on. Find Food lists and volunteer task lists still show straight-line distances, so browsing doesn't use up the daily quota.

## Virus scanning for verification documents (backend)

Every verification document is checked before anyone, the owner or an admin, can open it, and an organisation can't be approved while any of its documents is unchecked or blocked.

With no scanner set up (the default), the built-in check is used: only real PDF, JPG and PNG files are accepted, and PDFs with scripts, launch actions, attached files or embedded media are refused. It does not look for other viruses. Set `DOCUMENT_SCAN_REQUIRED=true` to keep every document locked until a real scanner is set up instead.

For full virus scanning, Render's free plan (512 MB) is too small for a ClamAV daemon, so use Cloudmersive's scan API (their sign-up asks for a credit card, which is not charged on the free plan):

1. Make a free account at https://account.cloudmersive.com and copy the API key (free plan: 600 scans a month, 1 a second, files up to 3.5 MB; scans run in North America).
2. On Render, add `CLOUDMERSIVE_API_KEY` with that key, then "Save, rebuild, and deploy".
3. Admin → Organisations shows each document as passed, checking or blocked. A "Check now" button retries a file that is still waiting.

What happens:

- At upload, PDFs with scripts, launch actions, attached files or embedded media are refused straight away (no key needed).
- The file is then sent to the scanner. A clean file opens as before. A blocked one (a virus, a password, macros, a disguised file type) has its contents wiped, is written to the audit log, and the owner sees that they need to upload a clean copy.
- If the scanner is down, slow or out of quota, the file stays "checking" and a background job tries again, waiting a little longer each time (up to 30 tries; the admin "Check now" button works after that).

Instead of Cloudmersive you can run your own ClamAV (needs about 1.5 GB of memory, so a paid Render plan or another server): set `CLAMAV_HOST` (and `CLAMAV_PORT`, default 3310) to a reachable `clamd`. ClamAV is used when both are set. Documents already passed by the built-in check are not scanned again. `DISABLE_DOCUMENT_SCAN_JOB=true` stops the background retries.

## Email notifications (backend)

Notifications always appear in the app. To also send them by email, set `SMTP_HOST`, `SMTP_PORT` (587 or 465), `SMTP_USER`, `SMTP_PASS` and optionally `EMAIL_FROM` on Render, then redeploy. Admin → Security alerts shows whether email is on. Details and limits: [notifications.md](notifications.md).

The contact form (`/contact`) sends through the same SMTP settings. Messages go to `CONTACT_TO` if set, otherwise to `SMTP_USER`, with Reply-To set to the visitor's address. Without SMTP the form says it is unavailable and offers the support email instead.
