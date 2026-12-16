# Delivery costs and the community delivery fund (Phase 6)

Provecho never charges for food and takes no commission. The only real cost in
a donation is getting the food from the donor to the receiver: fuel and, if
needed, food-safe packaging. Phase 6 makes that cost visible and agreed before
a volunteer is asked to carry the food.

**No money moves through Provecho.** There is no payment provider. Every
amount on the site is either an estimate or a record an admin typed in after
money changed hands somewhere else (UPI, bank transfer, cash, cheque). The
site never says a payment was processed.

## How the estimate is worked out

Only pickups with delivery mode `volunteer` have a cost estimate. Self pickup
by the receiver costs the platform nothing.

```
road km   = straight-line km (donor -> receiver) x road distance factor (1.30)
route km  = road km x 2 when "count the trip back" is on (default)
fuel cost = route km / two-wheeler mileage (45 km/l) x fuel price (Rs 111.68/l)
total     = fuel cost + packaging (unit price x quantity, per item)
```

- The estimate always uses a two-wheeler, so it is the same whoever takes the
  task. When the volunteer is known, their vehicle decides whether a
  reimbursement is owed (a bicycle is never owed fuel).
- Settings live in `cost_settings` (one row). Admins change them under
  Admin > Costs and delivery fund. Saving recomputes every open pickup that no
  volunteer has taken yet, and is written to the audit log.
- The default fuel price is Bengaluru petrol on 12 Dec 2026. The packaging
  prices (Rs 8 container, Rs 6 foil tray, Rs 2 carry bag) are indicative and
  should be updated by an admin.
- Food cards on Find Food show "Est. transport: about Rs X" from the viewer's
  location, and Find Food can sort by lowest transport cost.

The rules live in `backend/src/costs/cost-rules.ts`.

## Who pays: the three delivery choices

When an NGO requests food it picks one of three choices (request form on the
food page, `DELIVERY_CHOICES` in `frontend/lib/logistics.ts`):

| Choice                    | Delivery mode | Arrangement | NGO pays            | Who must agree |
|---------------------------|---------------|-------------|---------------------|----------------|
| Volunteer delivery        | `volunteer`   | `receiver`  | the fuel estimate   | receiver       |
| Donor-sponsored transport | `volunteer`   | `donor`     | nothing             | donor          |
| Self-pickup               | `self_pickup` | none        | nothing             | nobody         |

- Before the NGO confirms a volunteer delivery, the form calls
  `GET /costs/estimate/:listingId`, which uses the same formula from the listing
  to the NGO's own location, so the NGO sees the fuel charge first.
- Under `receiver` the NGO agrees to the **fuel only**. Packaging is provided by
  the donor in kind and is never charged to the NGO. No food charge, no fee.
- Only `receiver` and `donor` can be chosen now (`OFFERED_ARRANGEMENTS` in
  `cost-rules.ts`). `volunteer`, `shared`, `community_fund` and `admin_subsidy`
  remain only so older pickups that carry them keep working.
- If the donor declines to sponsor, the NGO chooses again on its dashboard.
- When the last needed agreement arrives, nearby volunteers are notified then.

An agreement is a stored amount (`receiver_agreed_total`,
`donor_agreed_total`, `admin_approved_total`). It only counts while it equals
the current total, so if the donor adds packaging or the fuel price changes,
the parties must agree again. A donor can decline to sponsor, which moves the
pickup back to the receiver paying.

**Volunteers are only notified, and only see the task, once the costs are
agreed.** Once a volunteer has the task the costs are fixed.

## Reimbursing volunteers

When a volunteer-mode delivery is completed, the volunteer becomes
`eligible` for the fuel estimate unless the arrangement was `volunteer`, the
fuel cost was zero, or they rode a bicycle. The volunteer sees it under
"Travel costs you can claim". Whoever pays settles it outside the site, and an
admin then records it as `paid_outside` with a note. For fund-paid trips that
also writes a payout entry to the fund ledger.

## The community delivery fund ledger

`delivery_fund_entries` is append-only. Entry types:

- `contribution`: money a sponsor gave, recorded by an admin. The public name
  is shown only if the sponsor agreed; otherwise "Anonymous sponsor".
- `allocation`: money set aside when an admin approves a fund-paid pickup.
  Approval is refused if the available balance is too low.
- `release`: an allocation given back because the pickup was cancelled,
  rejected, changed arrangement, or the dispute ended in cancellation
  (`recorded_by` is NULL when the system did it).
- `payout`: money paid to a volunteer for a fund-paid trip.

Available = contributions - allocations + releases. Paid out is shown
separately. `/delivery-fund` shows the totals and recent entries publicly,
without any delivery addresses or people's names other than consenting
sponsors.

## Not done yet

- Online contributions or payouts. This needs a payment provider (for example
  Razorpay), KYC, and legal advice on receiving donations (80G, FCRA if
  foreign money is involved). The public page says contributions are not open.
- Real road distance from a routing service; the 1.30 factor is an estimate.
- Kannada and Hindi strings for the new screens.
