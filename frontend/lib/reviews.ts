/** Review criteria and badges (mirror backend/src/reviews/review-rules.ts). */
export const REVIEW_CRITERIA = [
  { key: 'food_quality', dto: 'foodQuality', label: 'Food quality', hint: 'Taste and how good the food was' },
  { key: 'freshness', dto: 'freshness', label: 'Freshness', hint: 'Was it fresh and safe-looking?' },
  { key: 'packaging', dto: 'packaging', label: 'Packaging', hint: 'Clean, sealed, food-grade containers' },
  { key: 'quantity_accuracy', dto: 'quantityAccuracy', label: 'Quantity as described', hint: 'Did you get the amount listed?' },
  { key: 'reliability', dto: 'reliability', label: 'Reliability', hint: 'Was the food ready as promised?' },
  { key: 'timeliness', dto: 'timeliness', label: 'On time', hint: 'Was pickup on time?' },
  { key: 'communication', dto: 'communication', label: 'Communication', hint: 'Clear instructions and replies' },
] as const;

export type CriterionKey = (typeof REVIEW_CRITERIA)[number]['key'];

export const REVIEW_WINDOW_DAYS = 30;
export const MIN_REVIEWS_FOR_ESTABLISHED_RATING = 5;

export const BADGES: Record<string, { label: string; rule: string }> = {
  verified_caterer: { label: 'Verified Caterer', rule: 'A catering service whose business the Provecho team has verified.' },
  trusted_food_donor: {
    label: 'Trusted Food Donor',
    rule: 'Verified, at least 10 donations that reached a receiver, at least 5 reviews averaging 4.0 or more, and no open food safety report in the last 12 months.',
  },
  consistent_donor: { label: 'Consistent Donor', rule: 'Donations reached receivers in at least 4 of the last 6 months.' },
  community_impact_champion: { label: 'Community Impact Champion', rule: 'At least 1,000 meals shared with receivers.' },
  high_reliability_donor: {
    label: 'High Reliability Donor',
    rule: 'At least 10 finished donations, 90% or more reached a receiver, and no open food safety report in the last 12 months.',
  },
};

export interface RatingSummary {
  count: number;
  average: number | string | null;
  criteria: Record<CriterionKey, number | string> | null;
  is_established?: boolean;
}

/** "4.3 from 6 reviews", or "New: 2 reviews so far". */
export function ratingNote(r?: RatingSummary | null): string {
  if (!r || r.count === 0) return 'No reviews yet';
  const n = `${r.count} review${r.count === 1 ? '' : 's'}`;
  return r.count < MIN_REVIEWS_FOR_ESTABLISHED_RATING ? `New: ${n} so far` : `from ${n}`;
}

export const RECEIVER_TYPE_PUBLIC: Record<string, string> = {
  ngo: 'NGO',
  shelter: 'Shelter',
  orphanage: "Children's home",
  old_age_home: 'Old age home',
  community_kitchen: 'Community kitchen',
  other: 'Receiver',
};
