/** Find Food filters (mirror backend/src/listings/search-filters.ts). */
import { ALLERGEN_OPTIONS, Listing, hoursLeft } from './listings';

export type SortKey = 'nearest' | 'newest' | 'expiring' | 'rating' | 'quantity' | 'transport_cost';

export interface FindFilters {
  diets: string[];
  categories: string[];
  donorTypes: string[];
  foodForms: string[];
  packing: string[];
  servings: string[];
  availability: string[];
  excludeAllergens: string[];
  reputation: string[];
  radiusKm: number | null;
  sort: SortKey;
}

export const EMPTY_FILTERS: FindFilters = {
  diets: [],
  categories: [],
  donorTypes: [],
  foodForms: [],
  packing: [],
  servings: [],
  availability: [],
  excludeAllergens: [],
  reputation: [],
  radiusKm: null,
  sort: 'expiring',
};

type Opt = { value: string; label: string };
type ListKey = Exclude<keyof FindFilters, 'radiusKm' | 'sort'>;

export const FILTER_GROUPS: { key: ListKey; title: string; options: Opt[]; note?: string }[] = [
  {
    key: 'categories',
    title: 'Food category',
    options: [
      { value: 'meals', label: 'Meals' },
      { value: 'rice', label: 'Rice' },
      { value: 'vegetables', label: 'Vegetables' },
      { value: 'fruits', label: 'Fruits' },
      { value: 'bakery', label: 'Bakery' },
      { value: 'snacks', label: 'Snacks' },
      { value: 'dairy', label: 'Dairy' },
      { value: 'packaged', label: 'Packaged food' },
      { value: 'other', label: 'Other' },
    ],
  },
  {
    key: 'diets',
    title: 'Dietary preference',
    options: [
      { value: 'vegetarian', label: 'Vegetarian' },
      { value: 'vegan', label: 'Vegan' },
      { value: 'contains_egg', label: 'Contains egg' },
      { value: 'non_vegetarian', label: 'Non-vegetarian' },
    ],
  },
  {
    key: 'availability',
    title: 'Availability',
    options: [
      { value: 'ready_now', label: 'Ready for pickup now' },
      { value: 'expiring_soon', label: 'Expiring soon (2 hours or less)' },
      { value: 'scheduled', label: 'Pickup starts later' },
      { value: 'more_time', label: 'More pickup time (6+ hours)' },
    ],
  },
  {
    key: 'donorTypes',
    title: 'Donor type',
    options: [
      { value: 'restaurant', label: 'Restaurants' },
      { value: 'caterer', label: 'Caterers' },
      { value: 'hostel', label: 'Hostels' },
      { value: 'pg', label: 'PGs' },
      { value: 'hotel', label: 'Hotels' },
      { value: 'household', label: 'Households' },
      { value: 'college_canteen', label: 'College canteens' },
      { value: 'corporate_cafeteria', label: 'Corporate cafeterias' },
      { value: 'bakery', label: 'Bakeries' },
      { value: 'supermarket', label: 'Supermarkets' },
    ],
  },
  {
    key: 'servings',
    title: 'Quantity',
    options: [
      { value: '1-10', label: '1–10 servings' },
      { value: '10-25', label: '11–25 servings' },
      { value: '25-50', label: '26–50 servings' },
      { value: '50-100', label: '51–100 servings' },
      { value: '100+', label: '100+ servings' },
    ],
  },
  {
    key: 'foodForms',
    title: 'Food preparation',
    options: [
      { value: 'cooked', label: 'Cooked' },
      { value: 'raw', label: 'Raw' },
      { value: 'packaged', label: 'Packaged' },
    ],
  },
  {
    key: 'packing',
    title: 'Packing',
    options: [
      { value: 'individually_packed', label: 'Individually packed' },
      { value: 'bulk_packed', label: 'Bulk packed' },
    ],
  },
  {
    key: 'excludeAllergens',
    title: 'Hide food that declares',
    options: ALLERGEN_OPTIONS.map((a) => ({ value: a.value, label: a.label })),
    note: 'This uses what donors declared. It does not prove food is free of an allergen: always check with the donor.',
  },
  {
    key: 'reputation',
    title: 'Donor reputation',
    options: [
      { value: 'verified', label: 'Verified donors' },
      { value: 'highly_rated', label: 'Highly rated (4.0+, 5+ reviews)' },
      { value: 'verified_caterer', label: 'Verified caterers' },
      { value: 'trusted', label: 'Trusted Food Donors' },
    ],
  },
];

export const RADIUS_OPTIONS = [3, 5, 10, 25];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'expiring', label: 'Safe time ending soonest' },
  { value: 'nearest', label: 'Nearest first' },
  { value: 'newest', label: 'Recently added' },
  { value: 'rating', label: 'Highest donor rating' },
  { value: 'quantity', label: 'Largest quantity' },
  { value: 'transport_cost', label: 'Lowest estimated transport cost' },
];

export function optionLabel(key: ListKey, value: string): string {
  return FILTER_GROUPS.find((g) => g.key === key)?.options.find((o) => o.value === value)?.label ?? value;
}

/** Every active filter as a removable chip. */
export function activeChips(f: FindFilters): { id: string; label: string; remove: (f: FindFilters) => FindFilters }[] {
  const chips: { id: string; label: string; remove: (f: FindFilters) => FindFilters }[] = [];
  for (const g of FILTER_GROUPS) {
    for (const v of f[g.key]) {
      chips.push({
        id: `${g.key}:${v}`,
        label: g.key === 'excludeAllergens' ? `No declared ${optionLabel(g.key, v).toLowerCase()}` : optionLabel(g.key, v),
        remove: (x) => ({ ...x, [g.key]: x[g.key].filter((y) => y !== v) }),
      });
    }
  }
  if (f.radiusKm != null) chips.push({ id: 'radius', label: `Within ${f.radiusKm} km`, remove: (x) => ({ ...x, radiusKm: null }) });
  return chips;
}

export function filterCount(f: FindFilters): number {
  return activeChips(f).length;
}

export function toggle(list: string[], v: string): string[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** Query string for GET /listings/nearby. */
export function toQuery(f: FindFilters, opts: { q?: string; origin?: { lat: number; lng: number } | null; page?: number; limit?: number }) {
  const sp = new URLSearchParams();
  if (opts.q?.trim()) sp.set('q', opts.q.trim());
  if (opts.origin) {
    sp.set('lat', opts.origin.lat.toFixed(4));
    sp.set('lng', opts.origin.lng.toFixed(4));
    // No distance chosen: search the whole service area (the API's maximum).
    sp.set('radiusKm', String(f.radiusKm ?? 100));
  }
  const map: [ListKey, string][] = [
    ['diets', 'diet'],
    ['categories', 'categories'],
    ['donorTypes', 'donorTypes'],
    ['foodForms', 'foodForm'],
    ['packing', 'packing'],
    ['servings', 'servings'],
    ['availability', 'availability'],
    ['excludeAllergens', 'excludeAllergens'],
    ['reputation', 'reputation'],
  ];
  for (const [k, param] of map) if (f[k].length) sp.set(param, f[k].join(','));
  sp.set('sort', f.sort);
  sp.set('page', String(opts.page ?? 1));
  sp.set('limit', String(opts.limit ?? 12));
  return sp.toString();
}

const STORAGE_KEY = 'provecho:find-food';

export function loadSavedFilters(): FindFilters {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FILTERS;
    const v = JSON.parse(raw);
    const out: FindFilters = { ...EMPTY_FILTERS };
    for (const g of FILTER_GROUPS) {
      const allowed = new Set(g.options.map((o) => o.value));
      out[g.key] = Array.isArray(v[g.key]) ? v[g.key].filter((x: unknown) => typeof x === 'string' && allowed.has(x)) : [];
    }
    out.radiusKm = typeof v.radiusKm === 'number' && v.radiusKm > 0 && v.radiusKm <= 100 ? v.radiusKm : null;
    out.sort = SORT_OPTIONS.some((s) => s.value === v.sort) ? v.sort : 'expiring';
    return out;
  } catch {
    return EMPTY_FILTERS;
  }
}

export function saveFilters(f: FindFilters) {
  try {
    if (filterCount(f) === 0 && f.sort === 'expiring') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(f));
  } catch {
    /* storage full or blocked: filters just aren't remembered */
  }
}

const CATEGORY_SLUGS: Record<string, string[]> = {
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

/**
 * Same rules applied in the browser, used only for the labelled demo listings
 * shown when there is no real food yet. Real searches are filtered by the API.
 */
export function matchesLocally(l: Listing, f: FindFilters, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text && !`${l.title} ${l.categoryName} ${l.approximateArea} ${l.donorOrgName ?? ''}`.toLowerCase().includes(text)) return false;
  const diet = l.dietType ?? (l.dietaryTags.includes('vegan') ? 'vegan' : l.dietaryTags.includes('vegetarian') ? 'vegetarian' : l.dietaryTags.includes('non_vegetarian') ? 'non_vegetarian' : null);
  if (f.diets.length && (!diet || !f.diets.includes(diet))) return false;
  if (f.categories.length && !f.categories.some((c) => CATEGORY_SLUGS[c]?.includes(l.categorySlug ?? ''))) return false;
  if (f.radiusKm != null && (l.distanceKm == null || l.distanceKm > f.radiusKm)) return false;
  const h = hoursLeft(l.safeUntil);
  if (f.availability.length) {
    const ok = f.availability.some((a) =>
      a === 'ready_now' ? new Date(l.preparedAt).getTime() <= Date.now() : a === 'expiring_soon' ? h <= 2 : a === 'more_time' ? h > 6 : false,
    );
    if (!ok) return false;
  }
  if (f.donorTypes.length && !f.donorTypes.includes(l.donorCategory ?? '')) return false;
  if (f.foodForms.length && !f.foodForms.includes(l.foodForm ?? '')) return false;
  if (f.packing.length) return false;
  if (f.servings.length) {
    const s = l.quantityUnit === 'portions' ? l.availableQuantity : null;
    const ranges: Record<string, [number, number]> = { '1-10': [1, 10], '10-25': [11, 25], '25-50': [26, 50], '50-100': [51, 100], '100+': [101, Infinity] };
    if (s == null || !f.servings.some((b) => s >= ranges[b][0] && s <= ranges[b][1])) return false;
  }
  if (f.excludeAllergens.length && l.allergens.some((a) => f.excludeAllergens.includes(a))) return false;
  if (f.reputation.length && !(f.reputation.length === 1 && f.reputation[0] === 'verified' && l.donorVerified)) return false;
  return true;
}

export function sortLocally(list: Listing[], sort: SortKey): Listing[] {
  const out = [...list];
  switch (sort) {
    case 'nearest':
    case 'transport_cost':
      return out.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
    case 'quantity':
      return out.sort((a, b) => b.availableQuantity - a.availableQuantity);
    case 'rating':
      return out.sort((a, b) => (b.donorRating ?? -1) - (a.donorRating ?? -1));
    case 'newest':
      return out.sort((a, b) => Date.parse(b.preparedAt) - Date.parse(a.preparedAt));
    default:
      return out.sort((a, b) => Date.parse(a.safeUntil) - Date.parse(b.safeUntil));
  }
}
