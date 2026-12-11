# Donor categories, verification and donation details (Phase 2)

## Categories
Restaurant, catering service, hostel/PG, hotel, household, other (canteens, cafeterias, bakeries, supermarkets, event organisers, marriage halls). Lists live in `backend/src/donors/donor-categories.ts` and are enforced by CHECK constraints in migration 006.

## Trust levels
| Trust | Meaning | Publishing |
| --- | --- | --- |
| profile_incomplete | Donor profile not saved | Drafts only |
| individual | Household, no organisation | Up to 3 open donations |
| pending_verification | Business details sent | Up to 3 open donations |
| verified | Admin checked the organisation (FSSAI number recommended) | No limit, verified badge |
| not_verified | Admin rejected or suspended the organisation | Cannot publish |

Changing a verified business's name, type or licence numbers sends it back to pending. Address changes don't.

## Privacy
- Households are not in the directory unless they opt in; their listings say "a household".
- Public profiles and the directory never return email, phone, exact address, coordinates, FSSAI number or receiver identities.
- Success rate = donations collected by a receiver ÷ donations that finished (completed, expired, cancelled, removed, paused). New donors (< 5 completed) are labelled as such.

## Donation details
Cooked/raw/packaged and diet type (vegetarian, vegan, contains egg, non-vegetarian) are required to publish. Optional: servings, packing style, pickup window. The safety declaration version and time are stored. Allergens are shown as "No allergens declared", never "allergen-free".

## Expiry
Listings expire when the safe-to-eat time or the pickup window ends. Without Redis, the API runs the check in-process every minute (`InProcessExpiryJob`). Requests are refused by `create_atomic_claim` once the pickup window closes.

## Not yet
Ratings and reviews, badges beyond "verified", certificates and reports (Phase 3). Phone verification needs an SMS provider. Kannada/Hindi strings for the new screens.
