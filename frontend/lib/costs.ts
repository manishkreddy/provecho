import { tr, trf } from '@/services/i18n-labels';
import type { LanguageCode } from '@/services/i18n';

/**
 * The one rule on optional delivery costs. Shown word for word on /refunds and /delivery-fund
 * so the two pages can never disagree.
 */
export const COST_SHARING_RULE =
  'Food is always free, and Provecho charges no fees or commission. When a volunteer delivers, the only possible costs are fuel and food-grade packaging. Sharing them is optional, the estimate is agreed by whoever pays before a volunteer is asked, and it is settled directly between the people involved (or from the community delivery fund), never paid to Provecho. Provecho does not collect or hold this money, so it cannot refund it.';

/** Delivery cost labels. Mirrors backend/src/costs/cost-rules.ts. */

export type CostArrangement = 'volunteer' | 'receiver' | 'donor' | 'shared' | 'community_fund' | 'admin_subsidy';

export const COST_ARRANGEMENT_OPTIONS: { value: CostArrangement; label: string; hint: string }[] = [
  { value: 'volunteer', label: 'Volunteer-supported', hint: 'The volunteer covers their own fuel and the donor their own packaging. No money changes hands.' },
  { value: 'receiver', label: 'We contribute', hint: 'Your organisation covers the estimate, settled directly with the volunteer and donor.' },
  { value: 'donor', label: 'Ask the donor to sponsor it', hint: 'The donor is asked to cover the estimate. They can say no.' },
  { value: 'shared', label: 'Share with the donor', hint: 'You and the donor split the estimate. The donor has to agree.' },
  { value: 'community_fund', label: 'Ask the community fund', hint: 'The sponsored delivery fund covers it if there is money in it. An admin approves.' },
  { value: 'admin_subsidy', label: 'Ask Provecho to subsidise it', hint: 'For receivers who cannot pay. An admin approves.' },
];

export const COST_ARRANGEMENT_LABEL: Record<string, string> = Object.fromEntries(
  COST_ARRANGEMENT_OPTIONS.map((o) => [o.value, o.label]),
);

export function rupees(n?: number | null): string {
  if (n == null || !Number.isFinite(Number(n))) return '–';
  const v = Number(n);
  return `₹${v % 1 === 0 ? v.toFixed(0) : v.toFixed(2)}`;
}

export interface PickupCosts {
  pickup_id: string;
  delivery_mode: string;
  status: string;
  arrangement: CostArrangement | null;
  donor_share_percent: number | null;
  estimate: {
    route_km: number | null;
    fuel_cost: number;
    packaging_cost: number;
    total: number;
    fuel_price_per_litre: number | null;
    vehicle: string;
    estimated_at: string | null;
  };
  packaging: { id: string; name: string; unit_cost: number; quantity: number }[];
  shares: { receiver: number; donor: number; fund: number; provecho: number; covered_by_volunteer: number; covered_by_donor_in_kind: number };
  required_agreements: ('receiver' | 'donor' | 'admin')[];
  agreed: { receiver: boolean; donor: boolean; admin: boolean };
  missing_agreements: string[];
  ready: boolean;
  reimbursement: { amount: number | null; status: string; recorded_at: string | null; note: string | null };
}

/** One line saying who covers the cost, for task cards and lists. */
export function whoPays(arrangement: string | null | undefined, sharePct?: number | null): string {
  switch (arrangement) {
    case 'volunteer':
      return 'Volunteer-supported (no money changes hands)';
    case 'receiver':
      return 'Covered by the receiver';
    case 'donor':
      return 'Sponsored by the donor';
    case 'shared':
      return `Shared: donor ${sharePct ?? 50}%, receiver ${100 - (sharePct ?? 50)}%`;
    case 'community_fund':
      return 'Covered by the community delivery fund';
    case 'admin_subsidy':
      return 'Subsidised by Provecho';
    default:
      return 'Not agreed yet';
  }
}

/** whoPays() in the chosen language, including the shared-percentage line. */
export function whoPaysIn(lang: LanguageCode, arrangement: string | null | undefined, sharePct?: number | null): string {
  if (arrangement === 'shared') {
    const donor = sharePct ?? 50;
    return trf(lang, 'Shared: donor {donor}%, receiver {receiver}%', { donor, receiver: 100 - donor });
  }
  return tr(lang, whoPays(arrangement, sharePct));
}
