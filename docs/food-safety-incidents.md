# Food safety incidents

How Provecho handles a report that food may be unsafe. Code: `backend/src/incidents/`, table definitions: `database/migrations/005_food_safety_incidents.sql`.

## Reporting

Every donation page has **Report food safety issue**. Receivers and volunteers also get a link next to each pickup on their dashboards. Only the issue type and a short description are required. Photos and medical details are not asked for. The form tells people to call 112 if someone is seriously unwell, and Provecho never gives medical advice.

## What happens automatically

A report is **urgent** when someone feels unwell, illness is suspected, or the food looks spoiled, smells or looks wrong, has damaged packaging, or was stored or carried unsafely. *Wrong information* and *Other* are not urgent on their own.

If the report is urgent **and** comes from someone linked to the food (a receiver who got it, the volunteer who carried it, the donor, or an admin), the system acts without waiting for an admin:

1. Every listing in the same **batch** is set to `suspended`, so it can't be requested, accepted or picked up.
2. Requests that haven't been collected yet are cancelled, along with their pickups. The receivers and volunteers are told not to collect.
3. Receivers who already got the food are sent the food safety alert. A volunteer carrying it is told not to hand it over.
4. Admins and the donor are notified. The donor's message says it isn't a finding against them and doesn't name anyone.
5. The records at that moment (listing, safety details, requests, pickups and timestamps for the whole batch) are saved with the incident.

Reports from people with no link to the food are logged and sent to admins, who can suspend the batch by hand. This stops a stranger taking a donor's food offline with one click.

## Batches

Each listing has a `batch_id`. A donor can say a new listing comes from the same batch as an earlier one (API field `sameBatchAsListingId`). Separate listings are never assumed to share a batch.

## Admin work

Admin console → **Food Safety Incidents**: severity, status, batch trail, history. Admins can:

- suspend the batch (if it wasn't done automatically)
- move the status to *Under investigation*, *Escalated to authorities*, *Resolved* or *Closed*
- record an escalation only with the authority's name and reference number (Provecho never contacts authorities itself, and never says it did)
- pause a donor from publishing new donations, with a reason the donor sees, and lift it after review. The account isn't banned and drafts still work.

The donor can add their explanation from their dashboard.

## Records

Incidents and their history can't be deleted (a database trigger blocks it), and history entries can't be edited. Deleting a user account keeps the incident, with the link to that user cleared.

## Not done yet

- Optional photo uploads (they need a private storage bucket, because the current photo bucket is public).
- Email or SMS alerts: alerts are in-app notifications only for now.
- Lifting a batch suspension. A suspended listing stays suspended. The donor can post the food again if it is judged safe and still within its safe-to-eat time.
