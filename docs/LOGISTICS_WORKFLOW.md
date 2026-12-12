# Logistics workflow: self pickup and volunteer delivery

Phase 5 of the Provecho 2.0 spec (Parts 7 and 8). Migration: `database/migrations/008_logistics.sql`.
Code: `backend/src/pickups/logistics.service.ts`, `backend/src/pickups/pickups.module.ts`.

## Flow

1. The receiver requests food and chooses **We'll collect it** (`self_pickup`) or **Ask a volunteer** (`volunteer`).
   They can switch while the request is pending, or after it is accepted as long as no volunteer has taken it.
2. The donor accepts. A pickup is created with the chosen mode. For `volunteer`, up to 25 nearby volunteers are
   notified (approved, available, and the pickup point is inside their service radius).
3. Volunteers see open tasks near them with the approximate areas, a straight-line trip distance, their own
   distance to the pickup (rounded to 0.5 km) and how long the food stays safe. No exact addresses.
   They can take a task or say "Not for me" (it stops being offered to them).
4. Taking a task creates two six-digit codes. The **donor** sees the pickup code, the **receiver** sees the
   delivery code. The volunteer now sees both exact addresses, the donor's name and the shelter's name.
   Donor and receiver see the volunteer's first name and vehicle, never a phone number.
5. The volunteer marks "I'm on my way", types the donor's code at collection (`picked_up`), then the receiver's
   code at drop-off (`delivered`). Five wrong tries lock a code; the volunteer then reports a problem.
   The receiver can also confirm "The food has arrived" themselves.
6. Delivery completes the request, updates the listing quantities, and adds to the volunteer's completed count
   and distance carried.

A volunteer can hand a task back before collecting the food. It goes back to the open list for others.

Self pickup works as before: the receiver confirms pickup and handover on their dashboard.

## Problems

Anyone involved can **Report a problem**. The pickup goes to `disputed` (on hold) and admins are notified.
In **Admin → Logistics** an admin adds a note (everyone involved sees it) and chooses:

- **Carry on**: back to the status before the report, code tries reset.
- **Mark delivered**: completes it as above.
- **Cancel pickup**: the request is cancelled. If the food hadn't been collected yet it goes back on offer.

## Status names shown to people

Waiting for the donor → Looking for a volunteer → Volunteer assigned → Volunteer on the way to the donor →
Picked up, on the way to you → Delivered. Plus Ready to collect (self pickup), Cancelled and Problem reported.

## Costs (Phase 6)

Volunteer delivery has a fuel and packaging estimate before anyone is asked to carry it. The receiver chooses who
covers it (themselves, the donor, a split, the community fund, an admin subsidy, or the volunteer), and **volunteers
only see the task once whoever pays has agreed to the current total**. Once delivered, a volunteer who wasn't covering
it themselves can claim the fuel estimate, recorded by an admin as paid outside the site. Full rules:
[cost-model.md](cost-model.md).

## Privacy in the handover

- Exact addresses are shown only to the volunteer who took the task, and only until it is finished.
- Phone numbers are never shown to the other parties.
- Pickup and delivery codes are cleared 7 days after the handover ends, and the exact pickup address of a finished
  donation is blurred to the area after 180 days ([PERSONAL_DATA_SECURITY.md](PERSONAL_DATA_SECURITY.md)).
- Admins see repeated wrong codes as a security alert.

## Not built yet

- Road distances and routing: distances are straight-line estimates (the cost estimate multiplies by 1.30).
- A map on the admin logistics view, live GPS tracking, and SMS/email alerts (in-app notifications only).
- Kannada and Hindi strings for the new screens.
