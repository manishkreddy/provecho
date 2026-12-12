# Personal data security

How Provecho collects, protects, keeps and deletes personal data. The law that
applies is India's Digital Personal Data Protection Act 2023 and the DPDP Rules
2025 (phased in over 18 months from November 2025). The legal pages
(`/privacy`, `/terms`, `/cookies`) are drafts until a lawyer has reviewed them;
see `docs/legal-compliance.md` for open placeholders.

## What we collect, and why

| Who | Data | Why |
|-----|------|-----|
| Everyone signed in | Email, name, role, language | Sign-in (email code, no passwords) and showing who is who |
| Donors | Business name, category, FSSAI/registration number, pickup address and map point, food details and photos | Listing food and tracing it if there is a safety problem |
| Receivers | Organisation name, type, registration number, address and map point, what food they accept | Verifying the organisation and matching food to it |
| Volunteers | Base area and map point, service radius, vehicle | Offering nearby tasks and estimating fuel |
| Everyone | Consent records, notifications, reviews, reports | Showing what was agreed, keeping people informed, safety |

We do not collect phone numbers (only an optional hint), passwords, payment
details, Aadhaar or other government ID numbers, or medical details. Photos are
re-encoded in the browser so their GPS (EXIF) data is stripped before upload.

## Who can see what

- **Public**: listing title, food details, approximate area and donor display
  name. Never exact addresses or pickup instructions.
- **Donor and receiver of a request**: each other's organisation name, and the
  volunteer's first name and vehicle.
- **The volunteer who took a task**: both exact addresses, only while the task
  is theirs.
- **Admins**: what they need to verify organisations, handle reports and settle
  problems. Every admin decision is written to the audit log.

## How it is protected

- Database: Row Level Security on every table and no grants for Supabase's
  public roles, so the browser key can't read anything. Only the backend
  connects. All SQL is parameterised.
- API: every route checks the signed-in user and their role from the database
  (not from the token), ownership checks on every record, input validation
  that rejects unknown fields, rate limits (60 requests a minute by default,
  tighter on exports, deletions and consent).
- **Admin two-step sign-in**: once an admin adds an authenticator app on the
  Account page, admin tools need a code from it on top of the email code
  (Supabase TOTP, session level `aal2`). Set `ADMIN_MFA_REQUIRED=true` on the
  backend to require it from every admin even before they set it up.
- Transport: HTTPS everywhere, HSTS, strict security headers and CSP on the
  site, Helmet on the API, CORS limited to the site's own domains.
- Secrets live only in Render and Vercel environment settings, never in the
  repository.

## Email

When email is switched on, notification emails are sent through the SMTP provider the owner chooses. They carry the
notification title and short text and a link, never an exact address, phone number or handover code. People can turn email
off on the Notifications page (except food safety alerts). Deleted and suspended accounts get no email.

## Consent

- At sign-up, people tick that they agree to the Terms and Privacy Policy. The
  backend stores that as a `consent_records` row with the document version
  (`LEGAL_VERSION` in `frontend/lib/legal.ts`; change it when the text changes).
- The privacy banner choice (essential storage only, or also campaign tags) is
  kept on the device, and also on the server for signed-in people.
- People see their consent history on **Your account and data**
  (`/dashboard/account`).

## Rights: access, correction, deletion

- **Download**: `/dashboard/account` → *Download my data* gives one JSON file
  with everything held about the person (`GET /users/me/export`). Each export
  is logged.
- **Correction**: profile, organisation and volunteer details are editable on
  the dashboards.
- **Deletion**: `/dashboard/account` → *Delete your account*
  (`DELETE /users/me`, confirmed by typing `DELETE MY ACCOUNT`). It:
  1. hands back any volunteer task not yet collected, cancels the person's open
     requests and declines requests for their food, through the normal flows so
     quantities and the delivery fund stay correct;
  2. closes their open donations and blurs the exact address of all their
     donations to the area;
  3. removes their name, email, phone hint, avatar, notifications, preferences
     and event notices, clears volunteer location and vehicle details, and
     removes the text of reviews they wrote (scores stay);
  4. suspends their organisation and removes its exact address and documents
     (its name and licence numbers stay for food-safety tracing);
  5. deletes their Supabase sign-in, so the email can register again as a new
     account.
  It is refused while food they are handling has been collected but not
  delivered, while a delivery problem involving them is open, or if they are
  the only admin.

## How long we keep things

The clean-up runs once a day in the API (`RetentionJob`) and can be run from
**Admin → Security alerts**. Each run is logged. Rules live in
`backend/src/privacy/retention-rules.ts`.

| Data | Kept for |
|------|----------|
| Read notifications | 90 days |
| Email queue records | 30 days |
| Any notification | 1 year |
| Pickup and delivery codes | 7 days after the handover ends |
| "Not for me" task passes | 30 days |
| Processed listing events | 90 days |
| Exact address and map point of a finished donation | 180 days, then only the area (point snapped to about 1 km) |
| Admin audit log | 3 years |
| Food safety incidents, reviews, delivery fund ledger | Not deleted automatically (safety and accounting records) |
| Accounts | Until the person deletes theirs |

## Breaches

If personal data is exposed: contain it (rotate keys in Supabase and Render,
suspend affected accounts), work out what was exposed and who is affected
(audit log, Render logs, Supabase logs), then tell affected people and the Data
Protection Board of India as the DPDP Act and Rules require.

## Verification documents (Phase 9)

- Organisations can upload up to five documents (PDF, JPG or PNG, 3 MB each).
  The real file type is checked from the file's first bytes, not its name.
  Photos are re-drawn in the browser first, which drops hidden GPS data.
- Files live in the `verification_documents` table (migration 012). Row-level
  security is on and the public database key has no rights, so they cannot be
  read through the Supabase API. They are never public links.
- Only the owner and admins can open a file through the API. Each time an admin
  opens one, `view_verification_document` is written to the audit log. Files are
  served with `no-store`, `nosniff` and a sandboxing Content-Security-Policy.
- The owner can remove a file at any time. Deleting the account removes all of
  them. The data download lists them (name, type, size, date) without contents.

## Still to do

- Virus scanning for uploaded verification documents (today files are checked
  by their real type and size only), and a retention period for the documents of
  rejected organisations.
- Recording withdrawal of the Terms consent (today deleting the account is the
  way to withdraw).
- Nominee requests and the grievance response period are handled by email
  until the grievance officer details are filled in.
