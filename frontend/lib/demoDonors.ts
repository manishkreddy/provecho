/**
 * Fictional sample donors for the /donors directory, shown only while the live directory is empty.
 * Names match the sample food listings in lib/listings.ts. Every one is labelled "Demo Data".
 */
export interface DemoDonor {
  id: string;
  display_name: string;
  donor_category: string;
  public_area: string;
  city: string;
  is_verified: boolean;
  meals_donated: number;
  completed_donations: number;
  rating: { average: number; count: number } | null;
}

export const DEMO_DONORS: DemoDonor[] = [
  { id: 'demo-donor-1', display_name: 'Green Leaf Kitchen', donor_category: 'restaurant', public_area: 'Indiranagar', city: 'Bengaluru', is_verified: true, meals_donated: 420, completed_donations: 18, rating: { average: 4.7, count: 12 } },
  { id: 'demo-donor-2', display_name: 'Tulasi Caterers', donor_category: 'caterer', public_area: 'Shivajinagar', city: 'Bengaluru', is_verified: true, meals_donated: 960, completed_donations: 24, rating: { average: 4.5, count: 15 } },
  { id: 'demo-donor-3', display_name: 'Saffron Spoon Restaurant', donor_category: 'restaurant', public_area: 'Jayanagar', city: 'Bengaluru', is_verified: false, meals_donated: 85, completed_donations: 3, rating: null },
  { id: 'demo-donor-4', display_name: 'Sunrise Bakery', donor_category: 'other', public_area: 'Jayanagar', city: 'Bengaluru', is_verified: true, meals_donated: 310, completed_donations: 11, rating: { average: 4.8, count: 7 } },
  { id: 'demo-donor-5', display_name: 'Green Nest PG for Women', donor_category: 'hostel_pg', public_area: 'Koramangala', city: 'Bengaluru', is_verified: false, meals_donated: 140, completed_donations: 6, rating: { average: 4.2, count: 4 } },
  { id: 'demo-donor-6', display_name: 'Hotel Cauvery Residency', donor_category: 'hotel', public_area: 'Majestic', city: 'Bengaluru', is_verified: true, meals_donated: 530, completed_donations: 14, rating: { average: 4.6, count: 9 } },
];

/** Applies the directory's search, type and verified filters to the sample donors. */
export function filterDemoDonors(q: string, category: string, verified: boolean): DemoDonor[] {
  const needle = q.trim().toLowerCase();
  return DEMO_DONORS.filter(
    (d) =>
      (!category || d.donor_category === category) &&
      (!verified || d.is_verified) &&
      (!needle || `${d.display_name} ${d.public_area}`.toLowerCase().includes(needle)),
  );
}
