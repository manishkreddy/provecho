/**
 * Donor categories and sub-types (Provecho 2.0, part 2). The same lists are
 * enforced by CHECK constraints in database/migrations/006_donor_ecosystem.sql.
 */
export const DONOR_CATEGORIES = {
  restaurant: {
    label: 'Restaurant',
    subtypes: ['independent_restaurant', 'restaurant_chain', 'cafe', 'fast_food'],
  },
  caterer: {
    label: 'Catering service',
    subtypes: ['wedding_caterer', 'corporate_caterer', 'party_caterer', 'institutional_caterer', 'professional_caterer'],
  },
  hostel_pg: {
    label: 'Hostel or PG',
    subtypes: ['college_hostel', 'private_hostel', 'paying_guest', 'student_mess'],
  },
  hotel: {
    label: 'Hotel',
    subtypes: ['hotel', 'resort', 'guest_house'],
  },
  household: {
    label: 'Household',
    subtypes: ['family', 'home_kitchen', 'community_kitchen'],
  },
  other: {
    label: 'Other donor',
    subtypes: ['college_canteen', 'corporate_cafeteria', 'bakery', 'supermarket', 'event_organizer', 'marriage_hall'],
  },
} as const;

export type DonorCategory = keyof typeof DONOR_CATEGORIES;
export const DONOR_CATEGORY_KEYS = Object.keys(DONOR_CATEGORIES) as DonorCategory[];
export const ALL_DONOR_SUBTYPES: string[] = DONOR_CATEGORY_KEYS.flatMap((k) => [...DONOR_CATEGORIES[k].subtypes]);

/** Organisation type (org_type enum) to store for a donor business. */
export function orgTypeFor(category: DonorCategory, subtype?: string | null): string {
  switch (subtype) {
    case 'college_canteen':
    case 'corporate_cafeteria':
      return 'cafeteria';
    case 'bakery':
      return 'bakery';
    case 'supermarket':
      return 'supermarket';
    case 'event_organizer':
      return 'event_organizer';
    case 'marriage_hall':
      return 'marriage_hall';
    case 'community_kitchen':
      return 'community_kitchen';
  }
  switch (category) {
    case 'restaurant':
      return 'restaurant';
    case 'caterer':
      return 'caterer';
    case 'hotel':
      return 'hotel';
    case 'hostel_pg':
      return 'hostel';
    default:
      return 'other';
  }
}

/**
 * How far a donor is trusted:
 * - verified: their organisation was checked by an admin.
 * - pending_verification: organisation details sent, waiting for an admin.
 * - not_verified: an admin rejected or suspended the organisation.
 * - individual: a household donor without an organisation (email checked at sign-in).
 * - profile_incomplete: hasn't finished the donor profile yet.
 */
export type DonorTrust = 'verified' | 'pending_verification' | 'not_verified' | 'individual' | 'profile_incomplete';

/** SQL expression for DonorTrust. Needs aliases dp (donor_profiles) and o (organizations). */
export const DONOR_TRUST_SQL = `CASE
    WHEN dp.profile_completed_at IS NULL THEN 'profile_incomplete'
    WHEN o.verification_status = 'verified' THEN 'verified'
    WHEN o.verification_status = 'pending' THEN 'pending_verification'
    WHEN o.id IS NOT NULL THEN 'not_verified'
    WHEN dp.donor_category = 'household' THEN 'individual'
    ELSE 'profile_incomplete'
  END`;

/**
 * Donors who aren't verified can only have this many donations open at once.
 * Verified organisations have no limit.
 */
export const UNVERIFIED_ACTIVE_LISTING_LIMIT = 3;

/** Shown as "Based on N donations" until there are at least this many (avoids overstating new donors). */
export const MIN_ESTABLISHED_DONATIONS = 5;
