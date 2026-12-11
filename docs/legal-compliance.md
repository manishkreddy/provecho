# Legal pages and compliance audit (draft, 11 Dec 2026)

Not legal advice. The pages at `/privacy`, `/terms`, `/cookies` and `/refunds` are
templates written from what the code does today. A lawyer should review them, and
every `[PLACEHOLDER]` in `frontend/lib/legal.ts` must be filled before they are
relied on. Then set `LEGAL_DRAFT = false` to remove the draft notice.

Main law: India's Digital Personal Data Protection Act 2023 and DPDP Rules 2025
(notified Nov 2025, most duties phase in over 18 months). GDPR only matters if
the site targets people in the EU.

## Before launch (owner actions)

- Fill in legal entity, postal address, grievance officer name and email,
  effective date, retention period and response period (`frontend/lib/legal.ts`,
  `app/privacy/page.tsx`).
- Confirm `support@provecho.org` is a mailbox you own. It is shown site-wide.
- Have a lawyer set the liability cap / indemnity wording in the Terms.
- Decide how to handle access, correction and deletion requests (there is no
  self-serve delete yet; requests go by email).
- Consent is ticked in the sign-up form but not recorded on the server. Consider
  storing the time and policy version with the user row so consent can be proven.
- Legal pages are English only. DPDP lets users ask for notices in Kannada,
  Hindi and other scheduled languages; translate once the text is final.

## Audit results

| Item | Result |
| --- | --- |
| Cookie consent | Site sets no cookies of its own. Only `localStorage`; all items are essential except UTM tags, which already wait for opt-in. A banner is not strictly required for essential storage, but keeping it is fine. |
| Analytics / tracking | No analytics, ad or tracking scripts in code. UTM tags stay in the browser. Check Vercel dashboard that Web Analytics / Speed Insights are off, or disclose them. |
| Third-party requests | OpenStreetMap tiles (attributed), Nominatim address search on click only, Unsplash demo images, Supabase, Render API. No iframes, videos, social widgets or chat embeds. All disclosed in the privacy policy. |
| Data minimisation | Sign-up asks only email, name and role. Fixed: uploaded food photos were sent with their original EXIF, which can hold the GPS position of the donor's home; they are now re-drawn without metadata. Unused schema columns (`phone_hint`, `avatar_url`) are never collected. |
| Fake reviews | None. No testimonials or star ratings are shown. Demo listings, receivers and admin stats are badged Demo Data. |
| Hidden fees / refunds | No payments anywhere in code. `/refunds` says so plainly. |
| Unsupported claims | "Verified" claims are backed by the admin verify flow, but no real organisation has been verified yet, so it is a promise the team must keep. "Leaves the feed when safe time passes" is true (query filters `safe_until > NOW()`). Address privacy holds: exact address only after approval. |
| Image copyright | Demo photos are from `images.unsplash.com` (Unsplash License: free commercial use, no attribution needed; Unsplash+ images use a different host). Fonts are SIL OFL with licences in `app/fonts`. Map data credited to OpenStreetMap. NGO photos show real people next to fictional names; they are labelled illustrative, but swap them for real partner photos (with consent) when available. |
| Accessibility | axe-core (WCAG 2.2 AA rules) on 11 pages in light and dark: 0 violations after fixing language/text-size button names, a filter badge and a hero caption contrast. Automated checks do not replace a manual screen-reader test. |
