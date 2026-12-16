/**
 * Provecho's minimal-cost model (spec Part 9).
 *
 * Food: Rs 0. Commission: Rs 0. The only costs are essential ones:
 *   fuel  = estimated road distance / vehicle mileage x fuel price per litre
 *   packaging = sum of (quantity x unit cost) for food-grade packaging
 * Every figure is an estimate. Provecho does not move money: who pays is an
 * agreement between the people involved, settled outside the site (or from
 * the community fund, recorded by an admin).
 */

export const COST_ARRANGEMENTS = ['volunteer', 'receiver', 'donor', 'shared', 'community_fund', 'admin_subsidy'] as const;
export type CostArrangement = (typeof COST_ARRANGEMENTS)[number];

/**
 * The ways a receiver can choose for a volunteer delivery today (Manish, 2026-12-16):
 *   'receiver' = the NGO pays the agreed fuel estimate only (no food, packaging or platform charge);
 *   'donor'    = the donor sponsors the transport.
 * The other arrangements stay valid for older pickups but can't be chosen any more.
 */
export const OFFERED_ARRANGEMENTS = ['receiver', 'donor'] as const satisfies readonly CostArrangement[];

/**
 * The amount the paying side agrees to. When the NGO pays, that is the fuel
 * estimate only: any food-grade packaging stays the donor's own contribution.
 */
export function agreementAmount(arrangement: CostArrangement | null, fuel: number, packaging: number): number {
  return arrangement === 'receiver' ? round2(fuel) : round2(fuel + packaging);
}

export interface CostSettings {
  fuel_price_per_litre: number;
  mileage_two_wheeler: number;
  mileage_car: number;
  mileage_van: number;
  road_distance_factor: number;
  round_trip: boolean;
}

/** Vehicle used for estimates before a volunteer is known, and for agreements. */
export const STANDARD_VEHICLE = 'two_wheeler';

export function mileageFor(settings: CostSettings, vehicle: string): number | null {
  switch (vehicle) {
    case 'bicycle':
      return null; // no fuel
    case 'car':
      return Number(settings.mileage_car);
    case 'van':
      return Number(settings.mileage_van);
    default:
      return Number(settings.mileage_two_wheeler);
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Estimated road distance (km), counting the return trip if configured.
 * Uses the routed one-way road distance when a routing service gave one,
 * otherwise straight-line distance x the admin's road distance factor.
 */
export function routeKm(straightKm: number, settings: CostSettings, roadKm?: number | null): number {
  const oneWay = roadKm != null && Number.isFinite(roadKm) ? roadKm : straightKm * Number(settings.road_distance_factor);
  return round2(oneWay * (settings.round_trip ? 2 : 1));
}

/** Estimated fuel cost in rupees. Zero for bicycles. */
export function fuelCost(km: number, settings: CostSettings, vehicle: string = STANDARD_VEHICLE): number {
  const mileage = mileageFor(settings, vehicle);
  if (!mileage) return 0;
  return round2((km / mileage) * Number(settings.fuel_price_per_litre));
}

export function packagingCost(lines: { quantity: number; unit_cost: number | string }[]): number {
  return round2(lines.reduce((sum, l) => sum + Number(l.quantity) * Number(l.unit_cost), 0));
}

export interface CostShares {
  receiver: number;
  donor: number;
  fund: number;
  provecho: number;
  /** For 'volunteer': the volunteer covers their own fuel and the donor their own packaging. */
  covered_by_volunteer: number;
  covered_by_donor_in_kind: number;
}

/** Who covers what for a total, under an arrangement. */
export function costShares(
  arrangement: CostArrangement | null,
  fuel: number,
  packaging: number,
  donorSharePercent?: number | null,
): CostShares {
  const total = round2(fuel + packaging);
  const s: CostShares = { receiver: 0, donor: 0, fund: 0, provecho: 0, covered_by_volunteer: 0, covered_by_donor_in_kind: 0 };
  switch (arrangement) {
    case 'receiver':
      // The NGO pays the fuel only; packaging is the donor's own contribution.
      s.receiver = round2(fuel);
      s.covered_by_donor_in_kind = round2(packaging);
      break;
    case 'donor':
      s.donor = total;
      break;
    case 'shared': {
      const pct = Math.min(99, Math.max(1, Number(donorSharePercent ?? 50)));
      s.donor = round2((total * pct) / 100);
      s.receiver = round2(total - s.donor);
      break;
    }
    case 'community_fund':
      s.fund = total;
      break;
    case 'admin_subsidy':
      s.provecho = total;
      break;
    case 'volunteer':
      s.covered_by_volunteer = round2(fuel);
      s.covered_by_donor_in_kind = round2(packaging);
      break;
    default:
      break;
  }
  return s;
}

/** Who has to say yes before volunteers are offered the task. */
export function requiredAgreements(arrangement: CostArrangement | null): ('receiver' | 'donor' | 'admin')[] {
  switch (arrangement) {
    case 'receiver':
      return ['receiver'];
    case 'donor':
      return ['donor'];
    case 'shared':
      return ['receiver', 'donor'];
    case 'community_fund':
    case 'admin_subsidy':
      return ['admin'];
    default:
      return [];
  }
}

// ----------------------------------------------------------------- SQL pieces

/** Current estimated total on a pickup row aliased `p`. */
export const PICKUP_TOTAL_SQL = `(COALESCE(p.est_fuel_cost, 0) + COALESCE(p.est_packaging_cost, 0))`;

/**
 * True when a volunteer pickup (alias `p`) has a cost arrangement everyone
 * required has agreed to at the current total. Nothing to pay = agreed.
 */
export const COST_AGREED_SQL = `(p.cost_arrangement IS NOT NULL AND (
    ${PICKUP_TOTAL_SQL} = 0
    OR p.cost_arrangement = 'volunteer'
    OR (p.cost_arrangement = 'receiver' AND (COALESCE(p.est_fuel_cost, 0) = 0 OR p.receiver_agreed_total = COALESCE(p.est_fuel_cost, 0)))
    OR (p.cost_arrangement = 'donor' AND p.donor_agreed_total = ${PICKUP_TOTAL_SQL})
    OR (p.cost_arrangement = 'shared' AND p.receiver_agreed_total = ${PICKUP_TOTAL_SQL} AND p.donor_agreed_total = ${PICKUP_TOTAL_SQL})
    OR (p.cost_arrangement IN ('community_fund', 'admin_subsidy') AND p.admin_approved_total = ${PICKUP_TOTAL_SQL})
  ))`;

/**
 * Estimated two-wheeler fuel cost (rupees, rounded) from the point $1/$2
 * (lat/lng) to a listing aliased `fl`, using the configured settings.
 */
export const LISTING_TRANSPORT_COST_SQL = `(SELECT ROUND((
      ST_Distance(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000.0
      * cs.road_distance_factor * CASE WHEN cs.round_trip THEN 2 ELSE 1 END
      / cs.mileage_two_wheeler * cs.fuel_price_per_litre)::numeric, 0)
    FROM cost_settings cs WHERE cs.id = 1)`;
