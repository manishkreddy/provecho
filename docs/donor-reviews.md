# Donor reviews, badges and reports (Provecho 2.0, Phase 3)

## Who can review
A receiver can review a donation only when **all** of these hold (checked on the server in `ReviewsService.create`):

- The request (claim) is theirs and its status is `completed` (the food was collected).
- It was completed within the last **30 days**.
- Their organisation is still **verified**.
- They are not the donor, and their organisation isn't owned by the donor.
- Nobody from their organisation has reviewed this donation yet.

The database backs this up: one review per request (`ratings.claim_id` is unique), one per
organisation per donation (`uq_ratings_listing_org`), no self-reviews (`chk_ratings_not_self`)
and scores must be 1–5 (`chk_ratings_criteria`). Demo listings can't be reviewed.

## How the rating is worked out
Each review scores seven things from 1 to 5: food quality, freshness, packaging, quantity as
described, reliability, on time, and communication. A review's **overall** score is the plain
average of the seven (a generated column, so it can't drift). A donor's rating is the plain
average of their reviews' overall scores. Nothing is weighted.

Below **5 reviews** the donor is shown as "New: N reviews so far", so one good review doesn't
look like an established record.

Reviews show the receiver's organisation **type** only (for example "Shelter"), never its name.

## Disputes and moderation
- A donor can dispute a review once (`POST /reviews/:id/dispute`). While open, the review is
  marked "disputed" and **still counts**, so disputing alone can't hide a bad review.
- An admin decides in the Admin Console: **uphold** hides the review (it stops counting) or
  **reject** keeps it. After a rejected dispute the donor can't dispute that review again.
- An admin can also hide or restore any review directly (`PATCH /admin/reviews/:id`), for
  example for abusive text or personal details.
- Every step writes an `audit_logs` row; the donor and admins get notifications.

## Badges
Worked out on every request from measured numbers (`earnedBadges` in
`backend/src/reviews/review-rules.ts`), never set by hand:

| Badge | Rule |
| --- | --- |
| Verified Caterer | Catering service whose organisation an admin verified |
| Trusted Food Donor | Verified, ≥10 donations that reached a receiver, ≥5 reviews averaging ≥4.0, no open food safety report in 12 months |
| Consistent Donor | Donations reached receivers in ≥4 of the last 6 months |
| Community Impact Champion | ≥1,000 meals (portions) shared |
| High Reliability Donor | ≥10 finished donations, ≥90% reached a receiver, no open food safety report in 12 months |

## Reports and certificates
`GET /donors/me/report?period=2026` (year) or `?period=2026-11` (month) returns donations,
meals, kilograms, receiving organisations, food categories and the rating for that period.
The page `/dashboard/donor/report` shows it as a certificate that prints or saves as PDF.
Only food a receiver collected counts. The reference (`PRV-<period>-<id>`) ties a printed
certificate to the donor and period.

## Not done yet
- Receivers can't edit a review after sending it.
- Certificates can't be checked online by a third party yet.
- Find Food doesn't sort or filter by rating yet (Find Food upgrade phase).
