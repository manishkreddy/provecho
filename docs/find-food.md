# Find Food search, filters and suggestions (Provecho 2.0, Phase 4)

## Search and filters
`GET /listings/nearby` takes every filter as an optional query parameter. Filters in
different groups combine with AND; values inside one group combine with OR. Unknown values
are ignored (`pickList` in `backend/src/listings/search-filters.ts`). Only food that can be
requested right now is ever returned (open, food left, inside its safe time and pickup window).

| Parameter | Values |
| --- | --- |
| `q` | Matches food name, description, category, area and public donor name |
| `lat`, `lng`, `radiusKm` | Real distance with PostGIS (`ST_DWithin`); `distance_km` comes back rounded |
| `diet` | `vegetarian`, `vegan`, `contains_egg`, `non_vegetarian` |
| `categories` | `meals`, `rice`, `vegetables`, `fruits`, `bakery`, `snacks`, `dairy`, `packaged`, `other` |
| `donorTypes` | `restaurant`, `caterer`, `hostel`, `pg`, `hotel`, `household`, `college_canteen`, `corporate_cafeteria`, `bakery`, `supermarket` |
| `foodForm` | `cooked`, `raw`, `packaged` |
| `packing` | `individually_packed`, `bulk_packed` |
| `servings` | `1-10`, `10-25` (11-25), `25-50` (26-50), `50-100` (51-100), `100+` (101+). Uses the donor's servings estimate, else the quantity when it's in portions |
| `availability` | `ready_now` (prepared and inside the pickup window), `expiring_soon` (≤2 h safe time left), `scheduled` (pickup starts later), `more_time` (>6 h left) |
| `excludeAllergens` | Hides food whose donor **declared** these allergens. It never claims food is allergen-free |
| `reputation` | `verified`, `highly_rated` (≥5 reviews averaging ≥4.0), `verified_caterer`, `trusted` (same rule as the Trusted Food Donor badge) |
| `sort` | `expiring` (default), `nearest`, `newest`, `rating`, `quantity` |
| `page`, `limit` | Paging, at most 50 per page. The response includes `total` |

`GET /listings/suggest?q=` returns up to 8 search suggestions (food, category, donor, area)
from food that is open right now.

## Suggestions for receivers
`GET /listings/recommended` (signed-in receiver) scores open food within the organisation's
pickup radius, leaving out diet types it said it can't accept, food it already requested,
and food with under 45 minutes of safe time. Score out of 100 (`scoreRecommendation`):

- Distance: 35 (closer is better, relative to the pickup radius)
- Time to collect: 25 (full marks from about 3¾ hours of safe time)
- Quantity fits daily capacity: 20
- A food type the organisation accepts: 10
- Verified donor: 10

Each suggestion lists its reasons. The page says suggestions don't guarantee suitability or
safety, and the full list stays visible below. Receivers set accepted food types and diets
they can't accept on their organisation page (stored in `receiver_profiles.accepted_categories`
and `receiver_profiles.dietary_restrictions`).

## On the site
Search box with suggestions, quick filters (All, Vegetarian, Non-vegetarian, Ready now,
Within 3 km, Expiring soon), a filter drawer that shows the live match count, removable
filter chips, Reset all, sort, page numbers, and empty states. Filters and sort are remembered
in the browser (`provecho:find-food`, listed on the Cookie & Storage page); location and
searches are not stored. Location is only asked for when a distance filter or "Nearest
first" is chosen; until then distances are from Bengaluru city centre.

## Not done yet
- Collection preference filters (self pickup, volunteer or sponsored delivery) and sorting by
  transport cost need the logistics and cost phases.
- Fair allocation between receivers (Part 10).
- Kannada/Hindi text for the new controls.
