/**
 * Find Food filters and sorting (Provecho 2.0, part 5). Each filter is a real
 * SQL condition, and filters combine with AND (values inside one group with OR).
 * The site mirrors these keys in frontend/lib/findFood.ts.
 */

export const DIET_FILTERS = ['vegetarian', 'vegan', 'contains_egg', 'non_vegetarian'] as const;
export const FOOD_FORM_FILTERS = ['cooked', 'raw', 'packaged'] as const;
export const PACKING_FILTERS = ['individually_packed', 'bulk_packed'] as const;

/** Category groups shown on the site -> food_categories slugs. */
export const CATEGORY_GROUPS: Record<string, string[]> = {
  meals: ['cooked-meals'],
  rice: ['rice-dishes'],
  vegetables: ['vegetables', 'fresh-produce'],
  fruits: ['fruits', 'fresh-produce'],
  bakery: ['bakery-bread'],
  snacks: ['snacks'],
  dairy: ['dairy-beverages'],
  packaged: ['packaged-grains'],
  other: ['other-food'],
};

/** Donor type filter -> condition on donor_profiles (alias dp). */
export const DONOR_TYPE_FILTERS: Record<string, string> = {
  restaurant: `dp.donor_category = 'restaurant'`,
  caterer: `dp.donor_category = 'caterer'`,
  hostel: `dp.donor_subtype IN ('college_hostel', 'private_hostel', 'student_mess')`,
  pg: `dp.donor_subtype = 'paying_guest'`,
  hotel: `dp.donor_category = 'hotel'`,
  household: `dp.donor_category = 'household'`,
  college_canteen: `dp.donor_subtype = 'college_canteen'`,
  corporate_cafeteria: `dp.donor_subtype = 'corporate_cafeteria'`,
  bakery: `dp.donor_subtype = 'bakery'`,
  supermarket: `dp.donor_subtype = 'supermarket'`,
};

/** Servings: the donor's estimate, else the quantity when it's counted in portions. */
export const SERVINGS_SQL = `COALESCE(fl.servings_estimate, CASE WHEN fl.quantity_unit = 'portions' THEN fl.available_quantity END)`;

/** Inclusive ranges that don't overlap: 1-10, 11-25, 26-50, 51-100, 101+. */
export const SERVING_BUCKETS: Record<string, [number, number | null]> = {
  '1-10': [1, 10],
  '10-25': [11, 25],
  '25-50': [26, 50],
  '50-100': [51, 100],
  '100+': [101, null],
};

/** "Expiring soon" = safe to eat for at most this many more hours. */
export const EXPIRING_SOON_HOURS = 2;
/** "More pickup time" = at least this many hours left. */
export const MORE_TIME_HOURS = 6;

export const AVAILABILITY_FILTERS: Record<string, string> = {
  // Prepared already and inside the pickup window (or no window set).
  ready_now: `(fl.prepared_at <= NOW() AND (fl.pickup_window_start IS NULL OR fl.pickup_window_start <= NOW()))`,
  expiring_soon: `(fl.safe_until <= NOW() + INTERVAL '${EXPIRING_SOON_HOURS} hours')`,
  scheduled: `(fl.pickup_window_start > NOW())`,
  more_time: `(fl.safe_until > NOW() + INTERVAL '${MORE_TIME_HOURS} hours')`,
};

const RATING_AVG = `(SELECT AVG(r.overall) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))`;
const RATING_COUNT = `(SELECT COUNT(*) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))`;

/** Highly rated: at least 5 reviews averaging 4.0 or more (same bar as the badges). */
export const HIGHLY_RATED_SQL = `(${RATING_COUNT} >= 5 AND ${RATING_AVG} >= 4)`;

export const REPUTATION_FILTERS: Record<string, string> = {
  verified: `(o.verification_status = 'verified')`,
  highly_rated: HIGHLY_RATED_SQL,
  verified_caterer: `(o.verification_status = 'verified' AND dp.donor_category = 'caterer')`,
  // Same rule as the Trusted Food Donor badge.
  trusted: `(o.verification_status = 'verified' AND ${HIGHLY_RATED_SQL}
    AND (SELECT COUNT(DISTINCT c.listing_id) FROM claims c JOIN food_listings f2 ON f2.id = c.listing_id
         WHERE f2.donor_user_id = fl.donor_user_id AND c.status = 'completed' AND NOT f2.is_demo) >= 10
    AND NOT EXISTS (SELECT 1 FROM food_safety_incidents i WHERE i.donor_user_id = fl.donor_user_id
         AND i.created_at >= NOW() - INTERVAL '12 months' AND i.status NOT IN ('resolved', 'closed')))`,
};

export const SORTS = ['nearest', 'newest', 'expiring', 'rating', 'quantity', 'transport_cost'] as const;
export type SortKey = (typeof SORTS)[number];

export interface SearchFilters {
  lat?: number;
  lng?: number;
  radiusKm?: number;
  city?: string;
  categorySlug?: string;
  query?: string;
  diets?: string[];
  categories?: string[];
  donorTypes?: string[];
  foodForms?: string[];
  packing?: string[];
  servings?: string[];
  availability?: string[];
  excludeAllergens?: string[];
  reputation?: string[];
  sort?: SortKey;
  page?: number;
  limit?: number;
}

/** Keep only known values from a comma-separated query value. */
export function pickList(raw: string | undefined, allowed: readonly string[], max = 20): string[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const set = new Set(allowed);
  const out = [...new Set(raw.split(',').map((s) => s.trim()).filter((s) => set.has(s)))].slice(0, max);
  return out.length ? out : undefined;
}

/** Free-form tokens (allergens) limited to safe characters. */
export function pickTokens(raw: string | undefined, max = 15): string[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const out = [...new Set(raw.split(',').map((s) => s.trim().toLowerCase()).filter((s) => /^[a-z_ -]{2,40}$/.test(s)))].slice(0, max);
  return out.length ? out : undefined;
}

/**
 * WHERE conditions and parameters for a search. $1/$2 are always lat/lng
 * (or null) so the distance column can use them.
 */
export function buildSearchWhere(f: SearchFilters): { where: string[]; args: any[]; hasCoords: boolean } {
  const hasCoords = typeof f.lat === 'number' && typeof f.lng === 'number';
  const args: any[] = [hasCoords ? f.lat : null, hasCoords ? f.lng : null];
  const p = (v: any) => {
    args.push(v);
    return `$${args.length}`;
  };
  const where: string[] = [];

  if (f.city) where.push(`LOWER(fl.city) = LOWER(${p(f.city)})`);
  if (f.categorySlug) where.push(`fc.slug = ${p(f.categorySlug)}`);
  if (f.query) {
    const q = p(f.query);
    where.push(`(fl.title ILIKE '%' || ${q} || '%' OR fl.description ILIKE '%' || ${q} || '%'
      OR fc.name_en ILIKE '%' || ${q} || '%' OR fl.approximate_area ILIKE '%' || ${q} || '%'
      OR (dp.is_public AND dp.display_name ILIKE '%' || ${q} || '%'))`);
  }
  if (hasCoords) {
    where.push(`ST_DWithin(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, ${p((f.radiusKm ?? 25) * 1000)})`);
  }
  if (f.diets?.length) {
    // Older listings without a diet type fall back to their dietary tags.
    const d = p(f.diets);
    where.push(`(fl.diet_type = ANY(${d}::text[]) OR (fl.diet_type IS NULL AND fl.dietary_tags && ${d}::text[]))`);
  }
  if (f.categories?.length) {
    const slugs = [...new Set(f.categories.flatMap((c) => CATEGORY_GROUPS[c] ?? []))];
    where.push(`fc.slug = ANY(${p(slugs)}::text[])`);
  }
  if (f.donorTypes?.length) where.push(`(${f.donorTypes.map((k) => DONOR_TYPE_FILTERS[k]).filter(Boolean).join(' OR ')})`);
  if (f.foodForms?.length) where.push(`fl.food_form = ANY(${p(f.foodForms)}::text[])`);
  if (f.packing?.length) where.push(`fl.packing_style = ANY(${p(f.packing)}::text[])`);
  if (f.servings?.length) {
    const parts = f.servings
      .map((b) => SERVING_BUCKETS[b])
      .filter(Boolean)
      .map(([lo, hi]) => (hi == null ? `${SERVINGS_SQL} >= ${lo}` : `(${SERVINGS_SQL} >= ${lo} AND ${SERVINGS_SQL} <= ${hi})`));
    if (parts.length) where.push(`(${parts.join(' OR ')})`);
  }
  if (f.availability?.length) where.push(`(${f.availability.map((k) => AVAILABILITY_FILTERS[k]).filter(Boolean).join(' OR ')})`);
  if (f.excludeAllergens?.length) {
    // Only removes food whose donor declared the allergen. It never proves food is allergen-free.
    where.push(`NOT (COALESCE(fsd.allergens, '{}') && ${p(f.excludeAllergens)}::text[])`);
  }
  if (f.reputation?.length) where.push(...f.reputation.map((k) => REPUTATION_FILTERS[k]).filter(Boolean));

  return { where, args, hasCoords };
}

export function orderBySql(sort: SortKey | undefined, hasCoords: boolean): string {
  switch (sort) {
    // Every estimate uses the same vehicle and fuel price, so the cheapest trip is the shortest one.
    case 'transport_cost':
    case 'nearest':
      return hasCoords
        ? `ST_Distance(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) ASC, fl.safe_until ASC`
        : `fl.safe_until ASC, fl.created_at DESC`;
    case 'newest':
      return `fl.created_at DESC`;
    case 'rating':
      return `${RATING_AVG} DESC NULLS LAST, ${RATING_COUNT} DESC, fl.safe_until ASC`;
    case 'quantity':
      return `${SERVINGS_SQL} DESC NULLS LAST, fl.available_quantity DESC`;
    case 'expiring':
    default:
      return `fl.safe_until ASC, fl.created_at DESC`;
  }
}
