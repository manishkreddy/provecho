/**
 * Donor review and badge rules (Provecho 2.0, part 3). Everything a donor's
 * rating or badges depend on is defined here, so the numbers on the site can
 * be explained in one place (see docs/donor-reviews.md).
 */

/** The seven scores a receiver gives, each 1-5. Overall = their plain average. */
export const REVIEW_CRITERIA = [
  { key: 'food_quality', dto: 'foodQuality', label: 'Food quality' },
  { key: 'freshness', dto: 'freshness', label: 'Freshness' },
  { key: 'packaging', dto: 'packaging', label: 'Packaging' },
  { key: 'quantity_accuracy', dto: 'quantityAccuracy', label: 'Quantity as described' },
  { key: 'reliability', dto: 'reliability', label: 'Reliability' },
  { key: 'timeliness', dto: 'timeliness', label: 'On time' },
  { key: 'communication', dto: 'communication', label: 'Communication' },
] as const;

export type CriterionKey = (typeof REVIEW_CRITERIA)[number]['key'];

/** A receiver can review a completed request for this many days. */
export const REVIEW_WINDOW_DAYS = 30;

/** Below this many reviews the rating is shown as "new" (small sample). */
export const MIN_REVIEWS_FOR_ESTABLISHED_RATING = 5;

/** Reviews that count towards a donor's rating. Disputed ones count until an admin decides. */
export const COUNTED_REVIEW_STATUSES = ['published', 'disputed'] as const;

/** SQL: rating summary for the donor user id given as `userIdSql`. */
export function ratingSummarySql(userIdSql: string): string {
  const avgs = REVIEW_CRITERIA.map((c) => `'${c.key}', ROUND(AVG(r.${c.key})::numeric, 2)`).join(', ');
  return `(SELECT json_build_object(
      'count', COUNT(*)::int,
      'average', ROUND(AVG(r.overall)::numeric, 2),
      'criteria', CASE WHEN COUNT(*) = 0 THEN NULL ELSE json_build_object(${avgs}) END
    ) FROM ratings r WHERE r.rated_user_id = ${userIdSql} AND r.status IN ('published', 'disputed'))`;
}

export interface RatingSummary {
  count: number;
  average: number | null;
  criteria: Record<CriterionKey, number> | null;
}

export interface BadgeInput {
  donor_category: string | null;
  is_verified: boolean;
  completed_donations: number;
  meals_donated: number;
  finished_listings: number;
  success_rate: number | null;
  active_months_6: number;
  open_incidents_12m: number;
  rating: RatingSummary;
}

export const BADGES = [
  {
    key: 'verified_caterer',
    label: 'Verified Caterer',
    rule: 'A catering service whose business the Provecho team has verified.',
  },
  {
    key: 'trusted_food_donor',
    label: 'Trusted Food Donor',
    rule: 'Verified, at least 10 donations that reached a receiver, at least 5 reviews averaging 4.0 or more, and no open food safety report in the last 12 months.',
  },
  {
    key: 'consistent_donor',
    label: 'Consistent Donor',
    rule: 'Donations reached receivers in at least 4 of the last 6 months.',
  },
  {
    key: 'community_impact_champion',
    label: 'Community Impact Champion',
    rule: 'At least 1,000 meals shared with receivers.',
  },
  {
    key: 'high_reliability_donor',
    label: 'High Reliability Donor',
    rule: 'At least 10 finished donations, 90% or more reached a receiver, and no open food safety report in the last 12 months.',
  },
] as const;

export type BadgeKey = (typeof BADGES)[number]['key'];

/** Which badges a donor has earned. Pure function of measured numbers. */
export function earnedBadges(d: BadgeInput): BadgeKey[] {
  const out: BadgeKey[] = [];
  const avg = d.rating.average == null ? null : Number(d.rating.average);
  const clean = d.open_incidents_12m === 0;
  if (d.donor_category === 'caterer' && d.is_verified) out.push('verified_caterer');
  if (d.is_verified && d.completed_donations >= 10 && d.rating.count >= 5 && avg != null && avg >= 4 && clean) {
    out.push('trusted_food_donor');
  }
  if (d.active_months_6 >= 4) out.push('consistent_donor');
  if (d.meals_donated >= 1000) out.push('community_impact_champion');
  if (d.finished_listings >= 10 && (d.success_rate ?? 0) >= 90 && clean) out.push('high_reliability_donor');
  return out;
}

/** SQL columns needed by earnedBadges besides the donor stats. Needs alias dp. */
export const BADGE_EXTRA_SQL = `
  (SELECT COUNT(DISTINCT date_trunc('month', c.completed_at)) FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
    WHERE fl.donor_user_id = dp.user_id AND c.status = 'completed' AND NOT fl.is_demo
      AND c.completed_at >= date_trunc('month', NOW()) - INTERVAL '5 months')::int AS active_months_6,
  (SELECT COUNT(*) FROM food_safety_incidents i
    WHERE i.donor_user_id = dp.user_id AND i.created_at >= NOW() - INTERVAL '12 months'
      AND i.status NOT IN ('resolved', 'closed'))::int AS open_incidents_12m`;
