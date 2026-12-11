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
  preparedAt: string;
  safeUntil: string;
  categoryName: string;
  categorySlug?: string;
  imageUrl?: string;
  donorOrgName?: string;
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
    preparedAt: item.prepared_at,
    safeUntil: item.safe_until,
    categoryName: item.category_name,
    categorySlug: item.category_slug,
    imageUrl: item.image_urls?.[0],
    donorOrgName: item.donor_org_name,
    dietaryTags: item.dietary_tags ?? [],
    allergens: item.allergens ?? [],
    storageMethod: item.storage_method ?? undefined,
    lat: item.approx_lat != null ? Number(item.approx_lat) : null,
    lng: item.approx_lng != null ? Number(item.approx_lng) : null,
    isDemo: Boolean(item.is_demo),
  };
}

const HOUR = 3600_000;

/**
 * Sample listings shown only when the API is unreachable or returns nothing.
 * Every one is flagged isDemo so the UI labels it "Demo Data".
 */
export function demoListings(): Listing[] {
  const now = Date.now();
  return [
    {
      id: '66666666-6666-6666-6666-666666666661',
      title: 'Vegetable Pulao & Dal Tadka',
      availableQuantity: 35,
      quantityUnit: 'portions',
      approximateArea: 'Indiranagar',
      city: 'Bengaluru',
      preparedAt: new Date(now - 1 * HOUR).toISOString(),
      safeUntil: new Date(now + 2 * HOUR).toISOString(),
      categoryName: 'Cooked Meals',
      categorySlug: 'cooked-meals',
      donorOrgName: 'Green Leaf Kitchen',
      dietaryTags: ['vegetarian'],
      allergens: ['dairy'],
      storageMethod: 'hot_held',
      imageUrl: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=900&q=75',
      lat: 12.9784,
      lng: 77.6408,
      isDemo: true,
    },
    {
      id: 'demo-2',
      title: 'Seasonal Fruit Crates',
      availableQuantity: 12,
      quantityUnit: 'kg',
      approximateArea: 'Koramangala',
      city: 'Bengaluru',
      preparedAt: new Date(now - 3 * HOUR).toISOString(),
      safeUntil: new Date(now + 20 * HOUR).toISOString(),
      categoryName: 'Fresh Produce',
      categorySlug: 'fresh-produce',
      donorOrgName: 'Fresh Harvest Market',
      dietaryTags: ['vegetarian', 'vegan'],
      allergens: [],
      storageMethod: 'room_temperature',
      imageUrl: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=900&q=75',
      lat: 12.9352,
      lng: 77.6245,
      isDemo: true,
    },
    {
      id: 'demo-3',
      title: 'Whole Wheat Bread Loaves',
      availableQuantity: 40,
      quantityUnit: 'packets',
      approximateArea: 'Jayanagar',
      city: 'Bengaluru',
      preparedAt: new Date(now - 5 * HOUR).toISOString(),
      safeUntil: new Date(now + 1.5 * HOUR).toISOString(),
      categoryName: 'Bakery & Bread',
      categorySlug: 'bakery-bread',
      donorOrgName: 'Sunrise Bakery',
      dietaryTags: ['vegetarian'],
      allergens: ['gluten'],
      storageMethod: 'room_temperature',
      imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=75',
      lat: 12.925,
      lng: 77.5938,
      isDemo: true,
    },
    {
      id: 'demo-4',
      title: 'Chicken Biryani Trays',
      availableQuantity: 25,
      quantityUnit: 'portions',
      approximateArea: 'Shivajinagar',
      city: 'Bengaluru',
      preparedAt: new Date(now - 0.5 * HOUR).toISOString(),
      safeUntil: new Date(now + 4 * HOUR).toISOString(),
      categoryName: 'Cooked Meals',
      categorySlug: 'cooked-meals',
      donorOrgName: 'Hotel Udupi Caterers',
      dietaryTags: [],
      allergens: ['dairy', 'nuts'],
      storageMethod: 'hot_held',
      imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=75',
      lat: 12.9857,
      lng: 77.6057,
      isDemo: true,
    },
    {
      id: 'demo-5',
      title: 'Curd Rice & Lemon Rice Boxes',
      availableQuantity: 60,
      quantityUnit: 'boxes',
      approximateArea: 'Malleshwaram',
      city: 'Bengaluru',
      preparedAt: new Date(now - 2 * HOUR).toISOString(),
      safeUntil: new Date(now + 3 * HOUR).toISOString(),
      categoryName: 'Cooked Meals',
      categorySlug: 'cooked-meals',
      donorOrgName: 'Wedding event, Malleshwaram',
      dietaryTags: ['vegetarian'],
      allergens: ['dairy'],
      storageMethod: 'refrigerated',
      imageUrl: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=900&q=75',
      lat: 13.0035,
      lng: 77.5709,
      isDemo: true,
    },
    {
      id: 'demo-6',
      title: 'Rice & Dal Ration Packs',
      availableQuantity: 30,
      quantityUnit: 'packets',
      approximateArea: 'HSR Layout',
      city: 'Bengaluru',
      preparedAt: new Date(now - 24 * HOUR).toISOString(),
      safeUntil: new Date(now + 30 * 24 * HOUR).toISOString(),
      categoryName: 'Packaged Staples',
      categorySlug: 'packaged-grains',
      donorOrgName: 'Corner Grocery Store',
      dietaryTags: ['vegetarian', 'vegan'],
      allergens: [],
      storageMethod: 'room_temperature',
      imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=75',
      lat: 12.9116,
      lng: 77.6474,
      isDemo: true,
    },
  ];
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

export function quantityLabel(qty: number, unit: string): string {
  return `${qty} ${UNIT_LABEL[unit] ?? unit}`;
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
  };
  return map[a] ?? `Contains ${a}`;
}
