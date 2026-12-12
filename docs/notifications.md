# Notifications and email (Phase 8)

Spec Part 14. Migration: `database/migrations/011_notifications.sql`. Code: `backend/src/notifications/`.

## What people are told

| Event | Who | In app | Email |
|-------|-----|:------:|:-----:|
| A receiver requests food (`request_received`) | Donor | yes | yes |
| Request accepted / declined | Receiver | yes | yes |
| Request cancelled by the receiver | Donor | yes | yes |
| Request timed out unanswered (`request_expired`) | Receiver and donor | yes | yes |
| Donation expired with food left (`listing_expired`) | Donor | yes | no |
| A donation you requested was edited | Receiver | yes | yes |
| Volunteer takes or hands back a delivery | Donor and receiver | yes | yes |
| Food collected (volunteer or self pickup) | The other people involved | yes | no |
| Food delivered | The other people involved | yes | yes |
| Pickup did not happen (`no_show`) | The other people involved | yes | yes |
| Pickup reminder: safe time or pickup window ends within 90 minutes (receiver, self pickup) or 60 minutes (volunteer) | Receiver / volunteer | yes | yes |
| New donation nearby that matches what a receiver accepts (`new_nearby_food`) | Up to 25 nearest receivers | yes | no |
| A delivery needs a volunteer | Up to 25 nearby volunteers | yes | no |
| Delivery cost requests, approvals, payments recorded; reviews received | People involved | yes | yes |
| Food safety alert, review, admin report | Receivers who got the food, donor, admins | always | yes |
| Verification decision, problem on a delivery, delivery cancelled | People involved | always | yes |

Every message is short, written for a person, and links to the right page. **Bodies never contain exact addresses, phone
numbers or handover codes**, because they can be emailed.

## Preferences

Under **Notifications** (`/notifications`) each person can switch off:

- Requests and deliveries (`claim_updates`)
- Pickup reminders (`pickup_reminders`)
- New food nearby (`nearby_food_alerts`, receivers)
- Email (`email_enabled`)

Types marked "always" (table `notification_types`, preference `always`) can't be switched off in the app. Of those, only
`food_safety_alert` is emailed even if the person turned email off, because someone may have eaten the food.

The preferences are enforced in the database, not in each piece of code: a trigger drops a notification the person switched
off (and anything for a deleted account), and a second trigger queues the email. So new code only has to insert a
notification (`notifyUsers` in `notify.ts`) and register its type in `notification_types`. A type missing from that table is
treated as an in-app request update with no email.

`dedupe_key` (unique per person) stops repeats: one request notice per request, one reminder per pickup and person, one
nearby alert per donation.

## Email

Emails are queued in `email_outbox` and sent by a worker every 30 seconds with nodemailer over SMTP. Set these on the
backend (Render):

| Variable | Meaning |
|----------|---------|
| `SMTP_HOST` | e.g. `smtp.gmail.com`, `smtp-relay.brevo.com`, `smtp.resend.com` |
| `SMTP_PORT` | 587 (STARTTLS) or 465 (TLS). Default 587 |
| `SMTP_USER`, `SMTP_PASS` | Account login. For Gmail use an app password |
| `EMAIL_FROM` | Optional, e.g. `Provecho <notifications@yourdomain.org>`. Defaults to the SMTP user |
| `FRONTEND_URL` | First origin is used for links in emails |
| `DISABLE_EMAIL_JOB=true` | Stop the worker |

If SMTP isn't set, queued emails are marked `skipped` (never held back), so switching email on later doesn't send a flood of
old messages. A failing email is retried twice more, then marked `failed`. Anything older than 24 hours is dropped. The
admin console (Security alerts) shows whether email is on and the last 24 hours of results.

Use a sender on your own domain with SPF/DKIM set up if you can; mail from a personal Gmail account is limited to a few
hundred a day and may land in spam.

Emails are English only for now. The address is looked up when sending and skipped for deleted or suspended accounts.
Email queue records are deleted after 30 days (`retention-rules.ts`).

## Scheduled work

Every minute (in-process without Redis, a BullMQ job with it): release timed-out requests, expire donations, send pickup
reminders. Nearby alerts go out when a donation is published (`ListingsService.createListing`).

## Push (Firebase Cloud Messaging)

Migration: `database/migrations/013_push_notifications.sql`. Code: `backend/src/notifications/push.service.ts`.

Push is a third channel next to in-app and email, built the same way. A trigger on `notifications` queues a row in
`push_outbox` for every notification that survived the person's preferences, if they have `push_enabled` and an
`fcm_token`. So every event in the table above can reach a phone or browser, with the same switches, and new code still only
calls `notifyUsers`.

A worker sends the queue every 15 seconds with `firebase-admin`:

- The device token is read when sending, so a changed or removed token is never used.
- A token Firebase reports as unregistered or invalid is removed from the person's preferences.
- Other errors are retried twice more, then marked `failed`.
- Push is for "now": anything queued for more than 15 minutes is dropped (`skipped`). Finished rows are deleted after 24 hours.
- Without Firebase set up, queued pushes are marked `skipped`, so turning it on later sends nothing old.
- Tapping a push opens the notification's page on the site (first `FRONTEND_URL` origin).

| Variable | Meaning |
|----------|---------|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | The Firebase service account key, as one line of JSON. Leave empty to keep push off |
| `DISABLE_PUSH_JOB=true` | Stop the worker |

On the site, **Notifications > Alerts on this phone or computer** asks the browser for permission, gets a device token
from Firebase (`frontend/lib/push.ts`) and saves it. One device per account: switching it on elsewhere replaces the earlier
device. Pushes are shown by `frontend/public/push-sw.js`, a push-only service worker registered with scope `/push/`, so it
never controls or caches pages. Tapping an alert opens its page (links to other sites are replaced with `/notifications`).
On iPhone, web push only works after adding Provecho to the Home Screen (iOS 16.4+).

The site needs these Vercel variables, all from the same Firebase project (Project settings): `NEXT_PUBLIC_FIREBASE_API_KEY`,
`NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` (General tab,
web app config) and `NEXT_PUBLIC_FIREBASE_VAPID_KEY` (Cloud Messaging tab, Web Push certificates key pair). These are public
values. The switch says push isn't switched on until both these and the backend key are set.

A device registers with `PATCH /notifications/preferences` and `{ "pushEnabled": true, "fcmToken": "..." }`. Admins can
check `GET /admin/push/status` (Firebase on or off, devices registered, last 24 hours of results).

## Not done

- SMS and WhatsApp.
- Kannada and Hindi text for notifications and emails.
- Per-event email switches (today email is one switch).
