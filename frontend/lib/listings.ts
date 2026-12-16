/** Shared listing shape used by the home page, Find Food and the donate preview. */
export interface Listing {
  id: string;
  title: string;
  description?: string;
  availableQuantity: number;
  quantityUnit: string;
  approximateArea: string;
  city?: string;
  distanceKm?: number | null;
  /** Estimated two-wheeler fuel for a round trip from the searcher's location, in rupees. */
  estTransportCost?: number | null;
  preparedAt: string;
  safeUntil: string;
  categoryName: string;
  categorySlug?: string;
  imageUrl?: string;
  donorOrgName?: string;
  /** Link target for the donor's public profile, when they have one. */
  donorProfileId?: string | null;
  donorCategory?: string | null;
  donorVerified?: boolean;
  donorRating?: number | null;
  donorReviewCount?: number;
  dietType?: string | null;
  foodForm?: string | null;
  /** Raw food only: fresh, ripe or very_ripe. */
  freshness?: string | null;
  dietaryTags: string[];
  allergens: string[];
  storageMethod?: string;
  lat?: number | null;
  lng?: number | null;
  isDemo?: boolean;
}

export const BENGALURU_CENTRE = { lat: 12.9756, lng: 77.605 };

/** Maps a row from GET /listings/nearby (snake_case) to a Listing. */
export function mapApiListing(item: any): Listing {
  return {
    id: item.id,
    title: item.title,
    description: item.description ?? undefined,
    availableQuantity: Number(item.available_quantity),
    quantityUnit: item.quantity_unit,
    approximateArea: item.approximate_area,
    city: item.city,
    distanceKm: item.distance_km != null ? Number(item.distance_km) : null,
    estTransportCost: item.est_transport_cost != null ? Number(item.est_transport_cost) : null,
    preparedAt: item.prepared_at,
    safeUntil: item.safe_until,
    categoryName: item.category_name,
    categorySlug: item.category_slug,
    imageUrl: item.image_urls?.[0],
    donorOrgName: item.donor_org_name ?? undefined,
    donorProfileId: item.donor_profile_id ?? null,
    donorCategory: item.donor_category ?? null,
    donorVerified: Boolean(item.donor_verified),
    donorRating: item.donor_rating != null ? Number(item.donor_rating) : null,
    donorReviewCount: Number(item.donor_review_count ?? 0),
    dietType: item.diet_type ?? null,
    foodForm: item.food_form ?? null,
    freshness: item.freshness ?? null,
    dietaryTags: item.dietary_tags ?? [],
    allergens: item.allergens ?? [],
    storageMethod: item.storage_method ?? undefined,
    lat: item.approx_lat != null ? Number(item.approx_lat) : null,
    lng: item.approx_lng != null ? Number(item.approx_lng) : null,
    isDemo: Boolean(item.is_demo),
  };
}

const HOUR = 3600_000;

type DemoSeed = Omit<Listing, 'preparedAt' | 'safeUntil' | 'isDemo' | 'city'> & {
  preparedHoursAgo: number;
  safeForHours: number;
};

/** Fictional sample listings. Every one is flagged isDemo so the UI labels it "Demo Data". */
const DEMO_SEEDS: DemoSeed[] = [
  {
    id: 'demo-1',
    title: 'Vegetable Pulao & Dal Tadka',
    availableQuantity: 35, quantityUnit: 'portions', approximateArea: 'Indiranagar',
    preparedHoursAgo: 1, safeForHours: 2,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'Green Leaf Kitchen',
    dietaryTags: ['vegetarian'], allergens: ['dairy'], storageMethod: 'hot_held',
    imageUrl: 'https://images.unsplash.com/photo-1789992252165-28c05878c442?auto=format&fit=crop&w=900&q=75',
    lat: 12.9784, lng: 77.6408,
  },
  {
    id: 'demo-2',
    title: 'Seasonal Fruit Crates',
    freshness: 'fresh',
    availableQuantity: 12, quantityUnit: 'kg', approximateArea: 'Koramangala',
    preparedHoursAgo: 3, safeForHours: 20,
    categoryName: 'Fresh Produce', categorySlug: 'fresh-produce', donorOrgName: 'Fresh Harvest Market',
    dietaryTags: ['vegetarian', 'vegan'], allergens: [], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=900&q=75',
    lat: 12.9352, lng: 77.6245,
  },
  {
    id: 'demo-3',
    title: 'Whole Wheat Bread Loaves',
    availableQuantity: 40, quantityUnit: 'packets', approximateArea: 'Jayanagar',
    preparedHoursAgo: 5, safeForHours: 1.5,
    categoryName: 'Bakery & Bread', categorySlug: 'bakery-bread', donorOrgName: 'Sunrise Bakery',
    dietaryTags: ['vegetarian'], allergens: ['gluten'], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=75',
    lat: 12.925, lng: 77.5938,
  },
  {
    id: 'demo-4',
    title: 'Chicken Biryani Trays',
    availableQuantity: 25, quantityUnit: 'portions', approximateArea: 'Shivajinagar',
    preparedHoursAgo: 0.5, safeForHours: 4,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'Tulasi Caterers',
    dietaryTags: [], allergens: ['dairy', 'nuts'], storageMethod: 'hot_held',
    imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=75',
    lat: 12.9857, lng: 77.6057,
  },
  {
    id: 'demo-5',
    title: 'Curd Rice & Lemon Rice Boxes',
    availableQuantity: 60, quantityUnit: 'boxes', approximateArea: 'Malleshwaram',
    preparedHoursAgo: 2, safeForHours: 3,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'Wedding reception, Malleshwaram',
    dietaryTags: ['vegetarian'], allergens: ['dairy'], storageMethod: 'refrigerated',
    imageUrl: 'https://images.unsplash.com/photo-1633383718081-22ac93e3db65?auto=format&fit=crop&w=900&q=75',
    lat: 13.0035, lng: 77.5709,
  },
  {
    id: 'demo-6',
    title: 'Rice & Dal Ration Packs',
    availableQuantity: 30, quantityUnit: 'packets', approximateArea: 'HSR Layout',
    preparedHoursAgo: 24, safeForHours: 30 * 24,
    categoryName: 'Packaged Staples', categorySlug: 'packaged-grains', donorOrgName: 'Corner Grocery Store',
    dietaryTags: ['vegetarian', 'vegan'], allergens: [], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=75',
    lat: 12.9116, lng: 77.6474,
  },
  {
    id: 'demo-7',
    title: 'Idli, Vada & Sambar',
    availableQuantity: 45, quantityUnit: 'portions', approximateArea: 'Basavanagudi',
    preparedHoursAgo: 1.5, safeForHours: 2.5,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'Gandhi Bazaar Tiffin Room',
    dietaryTags: ['vegetarian'], allergens: [], storageMethod: 'hot_held',
    imageUrl: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=900&q=75',
    lat: 12.9416, lng: 77.5737,
  },
  {
    id: 'demo-8',
    title: 'Chapati & Mixed Veg Curry',
    availableQuantity: 80, quantityUnit: 'portions', approximateArea: 'Whitefield',
    preparedHoursAgo: 1, safeForHours: 3,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'TechPark Cafeteria, Whitefield',
    dietaryTags: ['vegetarian'], allergens: ['gluten', 'dairy'], storageMethod: 'hot_held',
    imageUrl: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=75',
    lat: 12.9698, lng: 77.75,
  },
  {
    id: 'demo-9',
    title: 'Fresh Vegetable Bundles',
    availableQuantity: 18, quantityUnit: 'kg', approximateArea: 'Yeshwanthpur',
    preparedHoursAgo: 4, safeForHours: 36,
    categoryName: 'Fresh Produce', categorySlug: 'fresh-produce', donorOrgName: 'Hasiru Farmers Stall',
    dietaryTags: ['vegetarian', 'vegan'], allergens: [], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=75',
    lat: 13.0285, lng: 77.5401,
  },
  {
    id: 'demo-10',
    title: 'Milk & Buttermilk Packets',
    availableQuantity: 20, quantityUnit: 'liters', approximateArea: 'Rajajinagar',
    preparedHoursAgo: 2, safeForHours: 10,
    categoryName: 'Dairy & Beverages', categorySlug: 'dairy-beverages', donorOrgName: 'Nandi Dairy Outlet',
    dietaryTags: ['vegetarian'], allergens: ['dairy'], storageMethod: 'refrigerated',
    imageUrl: 'https://images.unsplash.com/photo-1596151163116-98a5033814c2?auto=format&fit=crop&w=900&q=75',
    lat: 12.9915, lng: 77.5554,
  },
  {
    id: 'demo-11',
    title: 'Veg Sandwiches & Muffins',
    availableQuantity: 50, quantityUnit: 'packets', approximateArea: 'MG Road',
    preparedHoursAgo: 3, safeForHours: 5,
    categoryName: 'Bakery & Bread', categorySlug: 'bakery-bread', donorOrgName: 'Conference event, MG Road',
    dietaryTags: ['vegetarian'], allergens: ['gluten', 'dairy', 'eggs'], storageMethod: 'refrigerated',
    imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=75',
    lat: 12.9756, lng: 77.6066,
  },
  {
    id: 'demo-12',
    title: 'Paneer Butter Masala & Jeera Rice',
    availableQuantity: 30, quantityUnit: 'portions', approximateArea: 'Indiranagar',
    preparedHoursAgo: 0.5, safeForHours: 3.5,
    categoryName: 'Cooked Meals', categorySlug: 'cooked-meals', donorOrgName: 'Saffron Spoon Restaurant',
    dietaryTags: ['vegetarian'], allergens: ['dairy', 'nuts'], storageMethod: 'hot_held',
    imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=75',
    lat: 12.9719, lng: 77.6412,
  },
  {
    id: 'demo-13',
    title: 'Bananas & Papayas',
    freshness: 'ripe',
    availableQuantity: 15, quantityUnit: 'kg', approximateArea: 'BTM Layout',
    preparedHoursAgo: 6, safeForHours: 24,
    categoryName: 'Fresh Produce', categorySlug: 'fresh-produce', donorOrgName: 'Lakshmi Fruit Mart',
    dietaryTags: ['vegetarian', 'vegan'], allergens: [], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=900&q=75',
    lat: 12.9166, lng: 77.6101,
  },
  {
    id: 'demo-14',
    title: 'Atta & Cooking Oil Kits',
    availableQuantity: 24, quantityUnit: 'boxes', approximateArea: 'Electronic City',
    preparedHoursAgo: 48, safeForHours: 60 * 24,
    categoryName: 'Packaged Staples', categorySlug: 'packaged-grains', donorOrgName: 'Office pantry drive, Electronic City',
    dietaryTags: ['vegetarian', 'vegan'], allergens: ['gluten'], storageMethod: 'room_temperature',
    imageUrl: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=75',
    lat: 12.8452, lng: 77.6602,
  },
];

/**
 * Sample listings shown when the API is unreachable or has no real listings.
 * Times are relative to now so the countdowns always look current.
 */
export function demoListings(): Listing[] {
  const now = Date.now();
  return DEMO_SEEDS.map(({ preparedHoursAgo, safeForHours, ...rest }) => ({
    ...rest,
    city: 'Bengaluru',
    preparedAt: new Date(now - preparedHoursAgo * HOUR).toISOString(),
    safeUntil: new Date(now + safeForHours * HOUR).toISOString(),
    isDemo: true,
  }));
}

/**
 * Use the API's listings if any are real. If the API only has demo rows (or none),
 * top them up with the local demo set so the feed never looks empty.
 */
export function withDemoFallback(apiItems: Listing[]): { items: Listing[]; demoOnly: boolean } {
  if (apiItems.some((l) => !l.isDemo)) return { items: apiItems, demoOnly: false };
  const ids = new Set(apiItems.map((l) => l.id));
  return { items: [...apiItems, ...demoListings().filter((d) => !ids.has(d.id))], demoOnly: true };
}

/** The local sample listing with this id, shaped like the API's listing detail. */
export function demoListingDetail(id: string): Record<string, any> | null {
  const l = demoListings().find((d) => d.id === id);
  if (!l) return null;
  return {
    id: l.id,
    title: `${l.title} (Demo)`,
    description: l.description ?? 'Sample listing to show how Provecho works. It is not real food.',
    available_quantity: l.availableQuantity,
    quantity_unit: l.quantityUnit,
    category_name: l.categoryName,
    prepared_at: l.preparedAt,
    safe_until: l.safeUntil,
    freshness: l.freshness ?? null,
    approximate_area: `${l.approximateArea}, Bengaluru`,
    storage_method: l.storageMethod,
    allergens: l.allergens,
    image_urls: l.imageUrl ? [l.imageUrl] : [],
    donor_org_name: `${l.donorOrgName ?? 'Sample donor'} (Demo)`,
    donor_verification_status: 'verified',
    is_demo: true,
  };
}

export function hoursLeft(safeUntil: string): number {
  return Math.max(0, (new Date(safeUntil).getTime() - Date.now()) / HOUR);
}

export function formatClock(iso: string, lang = 'en'): string {
  const locale = lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  return new Date(iso).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export function formatTimeLeft(safeUntil: string): string {
  const mins = Math.round(hoursLeft(safeUntil) * 60);
  if (mins <= 0) return '0m';
  if (mins < 60) return `${mins}m`;
  if (mins < 48 * 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m >= 10 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.round(mins / 1440)} days`;
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const UNIT_LABEL: Record<string, string> = {
  portions: 'Meal Portions',
  kg: 'kg',
  liters: 'Litres',
  boxes: 'Boxes',
  packets: 'Packets',
};

const QTY_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/**
 * Quantities come from the API as numeric strings such as "50.00".
 * Show whole numbers without decimals (50) and keep real fractions (2.5 kg).
 */
export function formatQty(qty: number | string | null | undefined): string {
  const n = Number(qty);
  return Number.isFinite(n) ? QTY_FORMAT.format(n) : '0';
}

export function quantityLabel(qty: number, unit: string): string {
  return `${formatQty(qty)} ${UNIT_LABEL[unit] ?? unit}`;
}

const STORAGE_LABEL: Record<string, string> = {
  hot_held: 'Kept Hot',
  refrigerated: 'Keep Refrigerated',
  frozen: 'Keep Frozen',
  room_temperature: 'Room Temperature',
};

export function storageLabel(method?: string): string | null {
  return method ? STORAGE_LABEL[method] ?? null : null;
}

export function allergenLabel(a: string): string {
  const map: Record<string, string> = {
    dairy: 'Contains Dairy',
    nuts: 'Contains Nuts',
    gluten: 'Contains Gluten',
    soy: 'Contains Soy',
    eggs: 'Contains Eggs',
    shellfish: 'Contains Shellfish',
    fish: 'Contains Fish',
    sesame: 'Contains Sesame',
    mustard: 'Contains Mustard',
  };
  return map[a] ?? `Contains ${a}`;
}

/** Allergens a donor can declare (FSSAI labelling list, simplified). */
export const ALLERGEN_OPTIONS = [
  { value: 'nuts', label: 'Nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'soy', label: 'Soy' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'fish', label: 'Fish' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'sesame', label: 'Sesame' },
  { value: 'mustard', label: 'Mustard' },
] as const;
