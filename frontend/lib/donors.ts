/** Donor categories and labels (mirror backend/src/donors/donor-categories.ts). */
export type DonorCategory = 'restaurant' | 'caterer' | 'hostel_pg' | 'hotel' | 'household' | 'other';

export const DONOR_CATEGORIES: {
  value: DonorCategory;
  label: string;
  hint: string;
  subtypes: { value: string; label: string }[];
}[] = [
  {
    value: 'restaurant',
    label: 'Restaurant',
    hint: 'Restaurants, chains, cafes and fast food',
    subtypes: [
      { value: 'independent_restaurant', label: 'Independent restaurant' },
      { value: 'restaurant_chain', label: 'Restaurant chain' },
      { value: 'cafe', label: 'Cafe' },
      { value: 'fast_food', label: 'Fast food' },
    ],
  },
  {
    value: 'caterer',
    label: 'Catering service',
    hint: 'Wedding, corporate, party and institutional caterers',
    subtypes: [
      { value: 'wedding_caterer', label: 'Wedding caterer' },
      { value: 'corporate_caterer', label: 'Corporate event caterer' },
      { value: 'party_caterer', label: 'Birthday and party caterer' },
      { value: 'institutional_caterer', label: 'Institutional catering' },
      { value: 'professional_caterer', label: 'Professional catering business' },
    ],
  },
  {
    value: 'hostel_pg',
    label: 'Hostel or PG',
    hint: 'College and private hostels, PGs, student messes',
    subtypes: [
      { value: 'college_hostel', label: 'College hostel' },
      { value: 'private_hostel', label: 'Private hostel' },
      { value: 'paying_guest', label: 'Paying guest (PG)' },
      { value: 'student_mess', label: 'Student mess' },
    ],
  },
  {
    value: 'hotel',
    label: 'Hotel',
    hint: 'Hotels, resorts and guest houses',
    subtypes: [
      { value: 'hotel', label: 'Hotel' },
      { value: 'resort', label: 'Resort' },
      { value: 'guest_house', label: 'Guest house' },
    ],
  },
  {
    value: 'household',
    label: 'Household',
    hint: 'Families, home cooks and community kitchens. No business papers needed.',
    subtypes: [
      { value: 'family', label: 'Family' },
      { value: 'home_kitchen', label: 'Home-based cook' },
      { value: 'community_kitchen', label: 'Community kitchen' },
    ],
  },
  {
    value: 'other',
    label: 'Other donor',
    hint: 'Canteens, cafeterias, bakeries, supermarkets, events, marriage halls',
    subtypes: [
      { value: 'college_canteen', label: 'College canteen' },
      { value: 'corporate_cafeteria', label: 'Corporate cafeteria' },
      { value: 'bakery', label: 'Bakery' },
      { value: 'supermarket', label: 'Supermarket' },
      { value: 'event_organizer', label: 'Event organiser' },
      { value: 'marriage_hall', label: 'Marriage hall' },
    ],
  },
];

export function donorCategoryLabel(category?: string | null): string {
  return DONOR_CATEGORIES.find((c) => c.value === category)?.label ?? 'Donor';
}

export function donorSubtypeLabel(category?: string | null, subtype?: string | null): string | null {
  const cat = DONOR_CATEGORIES.find((c) => c.value === category);
  return cat?.subtypes.find((s) => s.value === subtype)?.label ?? null;
}

export type DonorTrust = 'verified' | 'pending_verification' | 'not_verified' | 'individual' | 'profile_incomplete';

export const TRUST_TEXT: Record<DonorTrust, { label: string; tone: 'good' | 'wait' | 'bad' | 'neutral' }> = {
  verified: { label: 'Verified donor', tone: 'good' },
  pending_verification: { label: 'Verification pending', tone: 'wait' },
  not_verified: { label: 'Not verified', tone: 'bad' },
  individual: { label: 'Individual donor', tone: 'neutral' },
  profile_incomplete: { label: 'Profile not finished', tone: 'wait' },
};

/** "Based on N donations" wording that doesn't overstate donors with very little history. */
export function sampleSizeNote(completed: number, min = 5): string {
  if (completed === 0) return 'No completed donations yet';
  if (completed < min) return `New donor: based on ${completed} completed donation${completed === 1 ? '' : 's'}`;
  return `Based on ${completed} completed donations`;
}

export const DIET_TYPES = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'contains_egg', label: 'Contains egg' },
  { value: 'non_vegetarian', label: 'Non-vegetarian' },
] as const;

export const FOOD_FORMS = [
  { value: 'cooked', label: 'Cooked' },
  { value: 'raw', label: 'Raw' },
  { value: 'packaged', label: 'Packaged' },
] as const;

export const PACKING_STYLES = [
  { value: 'individually_packed', label: 'Individually packed' },
  { value: 'bulk_packed', label: 'Bulk packed' },
  { value: 'loose', label: 'Loose (needs containers)' },
] as const;

export function labelFor(list: readonly { value: string; label: string }[], v?: string | null): string | null {
  return list.find((x) => x.value === v)?.label ?? null;
}

/**
 * How fresh donated fruit is. Asked instead of "when was it prepared" for the Fruits
 * category only. `days` is the suggested "stays good for".
 */
export const FRESHNESS = [
  { value: 'fresh', label: 'Fresh', hint: 'Firm, no bruises or soft spots', days: 4 },
  { value: 'ripe', label: 'Ripe', hint: 'Best eaten in 1 to 2 days', days: 2 },
  { value: 'very_ripe', label: 'Very ripe', hint: 'Eat today', days: 0.5 },
] as const;

export type Freshness = (typeof FRESHNESS)[number]['value'];

export function freshnessLabel(v: string | null | undefined): string | null {
  return FRESHNESS.find((f) => f.value === v)?.label ?? null;
}
