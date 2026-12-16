import { tr, trf } from '@/services/i18n-labels';
import type { LanguageCode } from '@/services/i18n';

/**
 * The one rule on optional delivery costs. Shown word for word on /refunds and /delivery-fund
 * so the two pages can never disagree.
 */
export const COST_SHARING_RULE =
  'Food is always free, and Provecho charges no fees or commission. When a volunteer delivers, the NGO pays only the agreed fuel estimate, which it sees before it confirms, unless the donor sponsors the transport. When the NGO collects the food itself, nothing is paid. Any fuel payment is settled directly between the people involved, never paid to Provecho. Provecho does not collect or hold this money, so it cannot refund it.';

/** Delivery cost labels. Mirrors backend/src/costs/cost-rules.ts. */

export type CostArrangement = 'volunteer' | 'receiver' | 'donor' | 'shared' | 'community_fund' | 'admin_subsidy';

/** The two ways a volunteer delivery can be paid for. Mirrors OFFERED_ARRANGEMENTS in the backend. */
export const COST_ARRANGEMENT_OPTIONS: { value: CostArrangement; label: string; hint: string }[] = [
  {
    value: 'receiver',
    label: 'We pay the fuel',
    hint: 'Your organisation pays only the agreed fuel estimate, settled directly with the volunteer. No food charges and no Provecho fee.',
  },
  {
    value: 'donor',
    label: 'Donor-sponsored transport',
    hint: 'The donor is asked to cover the transport. Your organisation pays nothing. If the donor says no, you choose again.',
  },
];

/** Names for every arrangement, including ones older deliveries may still carry. */
export const COST_ARRANGEMENT_LABEL: Record<string, string> = {
  volunteer: 'Volunteer-supported',
  shared: 'Share with the donor',
  community_fund: 'Ask the community fund',
  admin_subsidy: 'Ask Provecho to subsidise it',
  ...Object.fromEntries(COST_ARRANGEMENT_OPTIONS.map((o) => [o.value, o.label])),
};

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
      return 'Fuel paid by the receiver';
    case 'donor':
      return 'Transport sponsored by the donor';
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
