import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { roadDistanceKm, routingProvider } from '../common/road-distance';
import { notifyNearbyVolunteers } from '../pickups/logistics.service';
import {
  COST_ARRANGEMENTS,
  OFFERED_ARRANGEMENTS,
  agreementAmount,
  CostArrangement,
  CostSettings,
  STANDARD_VEHICLE,
  costShares,
  fuelCost,
  packagingCost,
  requiredAgreements,
  routeKm,
} from './cost-rules';

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number | null }> };
type Actor = { id: string; role: string };

const SETTINGS_SQL = `SELECT fuel_price_per_litre::float AS fuel_price_per_litre, fuel_price_updated_at,
       mileage_two_wheeler::float AS mileage_two_wheeler, mileage_car::float AS mileage_car, mileage_van::float AS mileage_van,
       road_distance_factor::float AS road_distance_factor, round_trip, updated_at
FROM cost_settings WHERE id = 1`;

export async function loadSettings(client: Queryable): Promise<CostSettings & { fuel_price_updated_at: string }> {
  const { rows } = await client.query(SETTINGS_SQL);
  if (!rows[0]) throw new Error('cost_settings row missing');
  return rows[0];
}

/**
 * Works out a pickup's fuel and packaging estimate from the listing's point
 * to the receiver's organisation, with the standard vehicle (two-wheeler).
 * Agreements store the total they agreed to, so a changed total simply stops
 * matching and has to be agreed again.
 */
export async function recomputePickupEstimate(client: Queryable, pickupId: string) {
  const settings = await loadSettings(client);
  const { rows } = await client.query(
    `SELECT ST_Distance(fl.location, o.location) / 1000.0 AS straight_km,
            ST_Y(fl.location::geometry) AS from_lat, ST_X(fl.location::geometry) AS from_lng,
            ST_Y(o.location::geometry) AS to_lat, ST_X(o.location::geometry) AS to_lng,
            (SELECT COALESCE(json_agg(json_build_object('quantity', pp.quantity, 'unit_cost', pp.unit_cost)), '[]'::json)
             FROM pickup_packaging pp WHERE pp.pickup_id = p.id) AS packaging
     FROM pickups p
     JOIN claims c ON c.id = p.claim_id
     JOIN food_listings fl ON fl.id = c.listing_id
     JOIN organizations o ON o.id = c.receiver_org_id
     WHERE p.id = $1`,
    [pickupId],
  );
  if (!rows[0]) return null;
  const r = rows[0];
  const road = await roadDistanceKm(
    r.from_lat == null ? null : { lat: Number(r.from_lat), lng: Number(r.from_lng) },
    r.to_lat == null ? null : { lat: Number(r.to_lat), lng: Number(r.to_lng) },
  );
  const km = routeKm(Number(r.straight_km), settings, road);
  const fuel = fuelCost(km, settings, STANDARD_VEHICLE);
  const packaging = packagingCost(rows[0].packaging ?? []);
  await client.query(
    `UPDATE pickups SET est_route_km = $2, est_fuel_cost = $3, est_packaging_cost = $4, est_fuel_price = $5,
            estimated_at = NOW(), updated_at = NOW()
     WHERE id = $1`,
    [pickupId, km, fuel, packaging, settings.fuel_price_per_litre],
  );
  return { route_km: km, fuel, packaging, total: Math.round((fuel + packaging) * 100) / 100 };
}

/**
 * After delivery: a volunteer on a motorised vehicle can claim the agreed
 * fuel estimate back when someone other than them agreed to cover it.
 */
/**
 * Before a request is made: the fuel a volunteer delivery of this listing to the
 * requester's own organisation is expected to cost. Same formula as the pickup
 * estimate, so the figure the NGO sees here is the one it is later asked to agree to
 * (unless fuel prices or the route change in between).
 */
export async function estimateDeliveryForListing(client: Queryable, userId: string, listingId: string) {
  const { rows } = await client.query(
    `SELECT ST_Distance(fl.location, o.location) / 1000.0 AS straight_km,
            ST_Y(fl.location::geometry) AS from_lat, ST_X(fl.location::geometry) AS from_lng,
            ST_Y(o.location::geometry) AS to_lat, ST_X(o.location::geometry) AS to_lng
     FROM food_listings fl
     JOIN organizations o ON o.owner_user_id = $1
     WHERE fl.id = $2 AND fl.status <> 'draft'
     LIMIT 1`,
    [userId, listingId],
  );
  const r = rows[0];
  if (!r) throw new NotFoundException('Register your organisation to see a delivery estimate');
  if (r.straight_km == null) throw new BadRequestException('Add your organisation\'s location to see a delivery estimate');
  const settings = await loadSettings(client);
  const road = await roadDistanceKm(
    { lat: Number(r.from_lat), lng: Number(r.from_lng) },
    { lat: Number(r.to_lat), lng: Number(r.to_lng) },
  );
  const km = routeKm(Number(r.straight_km), settings, road);
  return {
    route_km: km,
    fuel_cost: fuelCost(km, settings, STANDARD_VEHICLE),
    fuel_price_per_litre: settings.fuel_price_per_litre,
    round_trip: settings.round_trip,
    vehicle: STANDARD_VEHICLE,
  };
}

export async function setReimbursementOnDelivery(client: Queryable, pickupId: string) {
  await client.query(
    `UPDATE pickups p
     SET reimbursement_amount = CASE WHEN eligible THEN p.est_fuel_cost END,
         reimbursement_status = CASE WHEN eligible THEN 'eligible' ELSE 'not_applicable' END
     FROM (
       SELECT p2.id, (p2.delivery_mode = 'volunteer' AND p2.cost_arrangement IS NOT NULL AND p2.cost_arrangement <> 'volunteer'
                      AND COALESCE(p2.est_fuel_cost, 0) > 0 AND COALESCE(v.vehicle_type, 'two_wheeler') <> 'bicycle') AS eligible
       FROM pickups p2 LEFT JOIN volunteers v ON v.user_id = p2.volunteer_user_id
       WHERE p2.id = $1
     ) x
     WHERE p.id = x.id`,
    [pickupId],
  );
}

/** Money set aside from the fund for a pickup that is not going ahead goes back. */
export async function releaseFundAllocation(client: Queryable, pickupId: string, actorId: string | null, note: string) {
  const { rows } = await client.query(
    `SELECT COALESCE(SUM(CASE entry_type WHEN 'allocation' THEN amount WHEN 'release' THEN -amount WHEN 'payout' THEN -amount ELSE 0 END), 0)::float AS open
     FROM delivery_fund_entries WHERE pickup_id = $1`,
    [pickupId],
  );
  const open = Number(rows[0]?.open ?? 0);
  if (open > 0) {
    await client.query(
      `INSERT INTO delivery_fund_entries (entry_type, amount, pickup_id, note, recorded_by) VALUES ('release', $2, $1, $3, $4)`,
      [pickupId, open, note, actorId],
    );
  }
  return open;
}

const FUND_TOTALS_SQL = `SELECT
  COALESCE(SUM(amount) FILTER (WHERE entry_type = 'contribution'), 0)::float AS contributions,
  COALESCE(SUM(amount) FILTER (WHERE entry_type = 'allocation'), 0)::float AS allocations,
  COALESCE(SUM(amount) FILTER (WHERE entry_type = 'release'), 0)::float AS releases,
  COALESCE(SUM(amount) FILTER (WHERE entry_type = 'payout'), 0)::float AS payouts
FROM delivery_fund_entries`;

function fundSummaryFrom(t: any) {
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    contributions: r(t.contributions),
    // Set aside for agreed deliveries and not yet paid out.
    reserved: r(t.allocations - t.releases - t.payouts),
    paid_out: r(t.payouts),
    available: r(t.contributions - t.allocations + t.releases),
  };
}

export interface SettingsInput {
  fuelPricePerLitre: number;
  mileageTwoWheeler: number;
  mileageCar: number;
  mileageVan: number;
  roadDistanceFactor: number;
  roundTrip: boolean;
}

@Injectable()
export class CostsService {
  constructor(private readonly db: DatabaseService) {}

  // ------------------------------------------------------------ settings

  deliveryEstimate(userId: string, listingId: string) {
    return estimateDeliveryForListing(this.db, userId, listingId);
  }

  async publicSettings() {
    const s = await loadSettings(this.db);
    const { rows: packaging } = await this.db.query(
      `SELECT id, name, unit_cost::float AS unit_cost FROM packaging_items WHERE is_active ORDER BY name`,
    );
    return { ...s, standard_vehicle: STANDARD_VEHICLE, routing_provider: routingProvider(), packaging_items: packaging };
  }

  async updateSettings(adminId: string, s: SettingsInput) {
    await this.db.withTransaction(async (client) => {
      const before = await loadSettings(client);
      await client.query(
        `UPDATE cost_settings
         SET fuel_price_per_litre = $1, mileage_two_wheeler = $2, mileage_car = $3, mileage_van = $4,
             road_distance_factor = $5, round_trip = $6,
             fuel_price_updated_at = CASE WHEN fuel_price_per_litre <> $1 THEN NOW() ELSE fuel_price_updated_at END,
             updated_by = $7, updated_at = NOW()
         WHERE id = 1`,
        [s.fuelPricePerLitre, s.mileageTwoWheeler, s.mileageCar, s.mileageVan, s.roadDistanceFactor, s.roundTrip, adminId],
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, metadata) VALUES ($1, 'cost_settings_updated', 'cost_settings', $2)`,
        [adminId, JSON.stringify({ before, after: s })],
      );
      // Pickups whose costs aren't settled yet get the new figures.
      const { rows } = await client.query(
        `SELECT p.id FROM pickups p WHERE p.status = 'confirmed' AND p.volunteer_user_id IS NULL`,
      );
      for (const r of rows) await recomputePickupEstimate(client, r.id);
    });
    return this.publicSettings();
  }

  async listPackagingItems() {
    const { rows } = await this.db.query(
      `SELECT id, name, unit_cost::float AS unit_cost, is_active FROM packaging_items ORDER BY is_active DESC, name`,
    );
    return rows;
  }

  async savePackagingItem(adminId: string, input: { id?: string; name: string; unitCost: number; isActive?: boolean }) {
    try {
      const { rows } = input.id
        ? await this.db.query(
            `UPDATE packaging_items SET name = $2, unit_cost = $3, is_active = COALESCE($4, is_active), updated_at = NOW()
             WHERE id = $1 RETURNING id, name, unit_cost::float AS unit_cost, is_active`,
            [input.id, input.name.trim(), input.unitCost, input.isActive ?? null],
          )
        : await this.db.query(
            `INSERT INTO packaging_items (name, unit_cost, is_active) VALUES ($1, $2, COALESCE($3, TRUE))
             RETURNING id, name, unit_cost::float AS unit_cost, is_active`,
            [input.name.trim(), input.unitCost, input.isActive ?? null],
          );
      if (!rows[0]) throw new NotFoundException('Packaging item not found');
      await this.db.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata) VALUES ($1, 'packaging_item_saved', 'packaging_items', $2, $3)`,
        [adminId, rows[0].id, JSON.stringify(input)],
      );
      return rows[0];
    } catch (err: any) {
      if (err?.code === '23505') throw new BadRequestException('A packaging item with that name already exists');
      throw err;
    }
  }

  // ------------------------------------------------------- pickup costs

  private async loadPickup(client: Queryable, pickupId: string, lock = false) {
    const { rows } = await client.query(
      `SELECT p.id, p.claim_id, p.status::text AS status, p.delivery_mode, p.volunteer_user_id, p.cost_arrangement,
              p.donor_share_percent, p.est_route_km::float AS est_route_km, p.est_fuel_cost::float AS est_fuel_cost,
              p.est_packaging_cost::float AS est_packaging_cost, p.est_fuel_price::float AS est_fuel_price, p.estimated_at,
              p.receiver_agreed_total::float AS receiver_agreed_total, p.donor_agreed_total::float AS donor_agreed_total,
              p.admin_approved_total::float AS admin_approved_total,
              p.reimbursement_amount::float AS reimbursement_amount, p.reimbursement_status, p.reimbursement_recorded_at,
              p.reimbursement_note,
              c.receiver_user_id, c.status::text AS claim_status, fl.donor_user_id, fl.title AS food_title
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       WHERE p.id = $1 ${lock ? 'FOR UPDATE OF p' : ''}`,
      [pickupId],
    );
    if (!rows[0]) throw new NotFoundException('Pickup not found');
    return rows[0];
  }

  private roleIn(p: any, actor: Actor): 'receiver' | 'donor' | 'volunteer' | 'admin' | null {
    // An admin who requested this food acts as its receiver here (so they can't sign off their own costs as admin).
    if (p.receiver_user_id === actor.id) return 'receiver';
    if (actor.role === 'admin') return 'admin';
    if (p.donor_user_id === actor.id) return 'donor';
    if (p.volunteer_user_id && p.volunteer_user_id === actor.id) return 'volunteer';
    return null;
  }

  /**
   * Describes the pickup after a cost change. When that change is the agreement that makes the
   * delivery ready, nearby volunteers are told about it now (not only when the donor accepted).
   */
  private async describeAndOffer(client: Queryable, before: any, pickupId: string) {
    const after = this.describe(await this.loadPickup(client, pickupId), []);
    if (after.ready && !this.describe(before, []).ready) await notifyNearbyVolunteers(client, pickupId);
    return after;
  }

  private describe(p: any, packaging: any[]) {
    const fuel = Number(p.est_fuel_cost ?? 0);
    const pack = Number(p.est_packaging_cost ?? 0);
    const total = Math.round((fuel + pack) * 100) / 100;
    // What the paying side agrees to: the fuel only when the NGO pays, otherwise the whole estimate.
    const payable = agreementAmount(p.cost_arrangement, fuel, pack);
    const required = requiredAgreements(p.cost_arrangement);
    const agreed = {
      receiver: p.receiver_agreed_total != null && Number(p.receiver_agreed_total) === payable,
      donor: p.donor_agreed_total != null && Number(p.donor_agreed_total) === payable,
      admin: p.admin_approved_total != null && Number(p.admin_approved_total) === payable,
    };
    const missing = payable === 0 ? [] : required.filter((r) => !agreed[r]);
    return {
      pickup_id: p.id,
      delivery_mode: p.delivery_mode,
      status: p.status,
      arrangement: p.cost_arrangement,
      donor_share_percent: p.donor_share_percent,
      estimate: {
        route_km: p.est_route_km,
        fuel_cost: fuel,
        packaging_cost: pack,
        total,
        /** What the paying side is asked to agree to (fuel only when the NGO pays). */
        payable,
        fuel_price_per_litre: p.est_fuel_price,
        vehicle: STANDARD_VEHICLE,
        estimated_at: p.estimated_at,
      },
      packaging,
      shares: costShares(p.cost_arrangement, fuel, pack, p.donor_share_percent),
      required_agreements: required,
      agreed,
      missing_agreements: p.cost_arrangement ? missing : ['arrangement'],
      ready: p.delivery_mode !== 'volunteer' || (p.cost_arrangement != null && missing.length === 0),
      reimbursement: {
        amount: p.reimbursement_amount,
        status: p.reimbursement_status,
        recorded_at: p.reimbursement_recorded_at,
        note: p.reimbursement_note,
      },
    };
  }

  /** The cost breakdown for one pickup, for the people involved and admins. */
  async pickupCosts(actor: Actor, pickupId: string) {
    const p = await this.loadPickup(this.db, pickupId);
    if (!this.roleIn(p, actor)) throw new ForbiddenException('You are not part of this pickup');
    const { rows: packaging } = await this.db.query(
      `SELECT id, name, unit_cost::float AS unit_cost, quantity FROM pickup_packaging WHERE pickup_id = $1 ORDER BY created_at`,
      [pickupId],
    );
    return this.describe(p, packaging);
  }

  /** Costs can change only before a volunteer takes the task. */
  private assertOpenForCostChanges(p: any) {
    if (p.claim_status !== 'accepted' && p.claim_status !== 'pending') throw new BadRequestException('This request is finished');
    if (p.volunteer_user_id || p.status !== 'confirmed') {
      throw new BadRequestException('A volunteer has already taken this delivery, so its costs are fixed.');
    }
  }

  /**
   * Receiver picks who covers the delivery estimate. Choosing an arrangement
   * where they pay counts as agreeing to the current total.
   */
  async setArrangement(receiverUserId: string, pickupId: string, arrangement: CostArrangement, donorSharePercent?: number) {
    if (!(OFFERED_ARRANGEMENTS as readonly string[]).includes(arrangement)) {
      throw new BadRequestException('Choose whether your organisation pays the fuel or the donor sponsors the transport');
    }
    const result = await this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      if (p.receiver_user_id !== receiverUserId) throw new ForbiddenException('Not your request');
      if (p.delivery_mode !== 'volunteer') throw new BadRequestException('Costs are only shared for volunteer deliveries');
      this.assertOpenForCostChanges(p);
      const est = await recomputePickupEstimate(client, pickupId);
      const total = est ? agreementAmount(arrangement, est.fuel, est.packaging) : 0;
      const receiverPays = arrangement === 'receiver';
      // Moving away from the fund gives back anything set aside for this pickup.
      if (p.cost_arrangement === 'community_fund' && arrangement !== 'community_fund') {
        await releaseFundAllocation(client, pickupId, null, 'Receiver chose another way to cover costs');
      }
      await client.query(
        `UPDATE pickups SET cost_arrangement = $2, donor_share_percent = $3,
                receiver_agreed_total = CASE WHEN $4 THEN $5::numeric ELSE NULL END,
                donor_agreed_total = NULL, admin_approved_total = NULL, admin_approved_by = NULL, updated_at = NOW()
         WHERE id = $1`,
        [pickupId, arrangement, arrangement === 'shared' ? donorSharePercent : null, receiverPays, total],
      );
      await client.query(
        `UPDATE claims SET cost_arrangement = $2, donor_share_percent = $3, updated_at = NOW() WHERE id = $1`,
        [p.claim_id, arrangement, arrangement === 'shared' ? donorSharePercent : null],
      );
      if (total > 0 && (arrangement === 'donor' || arrangement === 'shared')) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, action_url) VALUES ($1, 'cost_request', $2, $3, '/dashboard/donor')`,
          [
            p.donor_user_id,
            'Can you help with delivery costs?',
            `The receiver asked if you can cover ${arrangement === 'shared' ? `${donorSharePercent}% of ` : ''}the estimated delivery cost for "${p.food_title}" (about Rs ${total}). You can say yes or no.`,
          ],
        );
      }
      if (total > 0 && (arrangement === 'community_fund' || arrangement === 'admin_subsidy')) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, action_url)
           SELECT id, 'cost_approval_needed', 'Delivery cost support requested', $1, '/dashboard/admin#costs'
           FROM users WHERE role = 'admin' AND is_active AND NOT is_suspended`,
          [`A receiver asked for ${arrangement === 'community_fund' ? 'the community fund' : 'Provecho'} to cover about Rs ${total} for "${p.food_title}".`],
        );
      }
      return this.describeAndOffer(client, p, pickupId);
    });
    return result;
  }

  /** Receiver or donor agrees to cover their share of the current total. */
  async agree(actor: Actor, pickupId: string) {
    return this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      const role = this.roleIn(p, actor);
      if (role !== 'receiver' && role !== 'donor') throw new ForbiddenException('Only the receiver or donor can agree to costs');
      this.assertOpenForCostChanges(p);
      if (!requiredAgreements(p.cost_arrangement).includes(role)) {
        throw new BadRequestException('Your agreement is not needed for this arrangement');
      }
      const total = agreementAmount(p.cost_arrangement, Number(p.est_fuel_cost ?? 0), Number(p.est_packaging_cost ?? 0));
      await client.query(`UPDATE pickups SET ${role}_agreed_total = $2, updated_at = NOW() WHERE id = $1`, [pickupId, total]);
      return this.describeAndOffer(client, p, pickupId);
    });
  }

  /** Donor says no to sponsoring. The receiver has to choose another way. */
  async declineSponsorship(donorUserId: string, pickupId: string) {
    return this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      if (p.donor_user_id !== donorUserId) throw new ForbiddenException('Not your donation');
      this.assertOpenForCostChanges(p);
      if (!['donor', 'shared'].includes(p.cost_arrangement)) throw new BadRequestException('You were not asked to cover costs');
      await client.query(
        `UPDATE pickups SET cost_arrangement = NULL, donor_share_percent = NULL, receiver_agreed_total = NULL,
                donor_agreed_total = NULL, updated_at = NOW() WHERE id = $1`,
        [pickupId],
      );
      await client.query(`UPDATE claims SET cost_arrangement = NULL, donor_share_percent = NULL WHERE id = $1`, [p.claim_id]);
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url) VALUES ($1, 'cost_declined', $2, $3, '/dashboard/receiver')`,
        [p.receiver_user_id, 'Choose how to cover delivery costs', `The donor can't cover the delivery cost for "${p.food_title}". Please choose another option.`],
      );
      return this.describe(await this.loadPickup(client, pickupId), []);
    });
  }

  /** Donor lists the food-grade packaging the pickup needs. Replaces earlier lines. */
  async setPackaging(donorUserId: string, pickupId: string, lines: { itemId: string; quantity: number }[]) {
    return this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      if (p.donor_user_id !== donorUserId) throw new ForbiddenException('Not your donation');
      this.assertOpenForCostChanges(p);
      const ids = [...new Set(lines.map((l) => l.itemId))];
      const { rows: items } = ids.length
        ? await client.query(`SELECT id, name, unit_cost FROM packaging_items WHERE id = ANY($1::uuid[]) AND is_active`, [ids])
        : { rows: [] as any[] };
      if (items.length !== ids.length) throw new BadRequestException('One of the packaging types is not available');
      await client.query(`DELETE FROM pickup_packaging WHERE pickup_id = $1`, [pickupId]);
      for (const l of lines) {
        const item = items.find((i: any) => i.id === l.itemId);
        await client.query(
          `INSERT INTO pickup_packaging (pickup_id, packaging_item_id, name, unit_cost, quantity) VALUES ($1, $2, $3, $4, $5)`,
          [pickupId, item.id, item.name, item.unit_cost, l.quantity],
        );
      }
      await recomputePickupEstimate(client, pickupId);
      const { rows: packaging } = await client.query(
        `SELECT id, name, unit_cost::float AS unit_cost, quantity FROM pickup_packaging WHERE pickup_id = $1 ORDER BY created_at`,
        [pickupId],
      );
      return this.describe(await this.loadPickup(client, pickupId), packaging);
    });
  }

  // ------------------------------------------------------------ admin + fund

  /** Admin approves the fund (or Provecho) covering a pickup. Sets money aside from the fund. */
  async approveFunding(adminId: string, pickupId: string) {
    return this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      this.assertOpenForCostChanges(p);
      if (!['community_fund', 'admin_subsidy'].includes(p.cost_arrangement)) {
        throw new BadRequestException('This pickup did not ask for fund or Provecho support');
      }
      const total = Math.round((Number(p.est_fuel_cost ?? 0) + Number(p.est_packaging_cost ?? 0)) * 100) / 100;
      if (p.cost_arrangement === 'community_fund') {
        await releaseFundAllocation(client, pickupId, adminId, 'Replaced by a new approval');
        // Serialise approvals so two can't spend the same balance.
        await client.query(`LOCK TABLE delivery_fund_entries IN SHARE ROW EXCLUSIVE MODE`);
        const { rows } = await client.query(FUND_TOTALS_SQL);
        const summary = fundSummaryFrom(rows[0]);
        if (summary.available < total) {
          throw new BadRequestException(`The fund has Rs ${summary.available} available, which is less than the Rs ${total} needed.`);
        }
        if (total > 0) {
          await client.query(
            `INSERT INTO delivery_fund_entries (entry_type, amount, pickup_id, note, recorded_by) VALUES ('allocation', $2, $1, $3, $4)`,
            [pickupId, total, `Delivery support for "${p.food_title}"`, adminId],
          );
        }
      }
      await client.query(
        `UPDATE pickups SET admin_approved_total = $2, admin_approved_by = $3, updated_at = NOW() WHERE id = $1`,
        [pickupId, total, adminId],
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata) VALUES ($1, 'delivery_cost_approved', 'pickups', $2, $3)`,
        [adminId, pickupId, JSON.stringify({ arrangement: p.cost_arrangement, total })],
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url) VALUES ($1, 'cost_approved', 'Delivery costs covered', $2, '/dashboard/receiver')`,
        [p.receiver_user_id, `Provecho approved support for the delivery of "${p.food_title}". We're asking volunteers nearby.`],
      );
      return this.describeAndOffer(client, p, pickupId);
    });
  }

  /** Pickups waiting for an admin to approve support, and reimbursements waiting to be paid. */
  async adminQueue() {
    const total = `(COALESCE(p.est_fuel_cost, 0) + COALESCE(p.est_packaging_cost, 0))`;
    const { rows: approvals } = await this.db.query(
      `SELECT p.id, p.cost_arrangement, ${total}::float AS total, p.est_fuel_cost::float AS fuel_cost,
              p.est_packaging_cost::float AS packaging_cost, p.est_route_km::float AS route_km,
              fl.title AS food_title, fl.approximate_area AS pickup_area, o.name AS receiver_org_name, fl.safe_until
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       WHERE p.delivery_mode = 'volunteer' AND p.status = 'confirmed' AND p.volunteer_user_id IS NULL
         AND c.status = 'accepted' AND p.cost_arrangement IN ('community_fund', 'admin_subsidy')
         AND ${total} > 0 AND (p.admin_approved_total IS NULL OR p.admin_approved_total <> ${total})
       ORDER BY fl.safe_until`,
    );
    const { rows: reimbursements } = await this.db.query(
      `SELECT p.id, p.reimbursement_amount::float AS amount, p.cost_arrangement, p.delivered_at,
              vu.full_name AS volunteer_name, fl.title AS food_title
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       LEFT JOIN users vu ON vu.id = p.volunteer_user_id
       WHERE p.reimbursement_status = 'eligible'
       ORDER BY p.delivered_at`,
    );
    return { approvals, reimbursements };
  }

  /** Admin records that a volunteer's reimbursement was paid outside Provecho. */
  async recordReimbursementPaid(adminId: string, pickupId: string, note: string) {
    return this.db.withTransaction(async (client) => {
      const p = await this.loadPickup(client, pickupId, true);
      if (p.reimbursement_status !== 'eligible') throw new BadRequestException('Nothing is waiting to be paid for this pickup');
      await client.query(
        `UPDATE pickups SET reimbursement_status = 'paid_outside', reimbursement_recorded_at = NOW(),
                reimbursement_recorded_by = $2, reimbursement_note = $3, updated_at = NOW()
         WHERE id = $1`,
        [pickupId, adminId, note],
      );
      if (p.cost_arrangement === 'community_fund') {
        const { rows } = await client.query(
          `SELECT COALESCE(SUM(CASE entry_type WHEN 'allocation' THEN amount WHEN 'release' THEN -amount WHEN 'payout' THEN -amount ELSE 0 END), 0)::float AS open
           FROM delivery_fund_entries WHERE pickup_id = $1`,
          [pickupId],
        );
        if (Number(rows[0].open) > 0) {
          await client.query(
            `INSERT INTO delivery_fund_entries (entry_type, amount, pickup_id, note, recorded_by) VALUES ('payout', $2, $1, $3, $4)`,
            [pickupId, rows[0].open, note, adminId],
          );
        }
      }
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata) VALUES ($1, 'reimbursement_recorded_paid', 'pickups', $2, $3)`,
        [adminId, pickupId, JSON.stringify({ amount: p.reimbursement_amount, note })],
      );
      if (p.volunteer_user_id) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, action_url) VALUES ($1, 'reimbursement_recorded', 'Travel cost recorded as paid', $2, '/dashboard/volunteer')`,
          [p.volunteer_user_id, `Provecho recorded your Rs ${p.reimbursement_amount} travel cost for "${p.food_title}" as paid. Contact us if you haven't received it.`],
        );
      }
      return { id: pickupId, reimbursement_status: 'paid_outside' };
    });
  }

  async recordContribution(adminId: string, amount: number, sponsorName: string | undefined, note: string | undefined) {
    const { rows } = await this.db.query(
      `INSERT INTO delivery_fund_entries (entry_type, amount, sponsor_name, note, recorded_by)
       VALUES ('contribution', $1, $2, $3, $4) RETURNING id, amount::float AS amount, created_at`,
      [amount, sponsorName?.trim() || null, note?.trim() || null, adminId],
    );
    await this.db.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata) VALUES ($1, 'fund_contribution_recorded', 'delivery_fund_entries', $2, $3)`,
      [adminId, rows[0].id, JSON.stringify({ amount, sponsorName: sponsorName ?? null })],
    );
    return rows[0];
  }

  /** Public view of the fund: totals and recent entries, with no personal or delivery details. */
  async publicFund() {
    const { rows } = await this.db.query(FUND_TOTALS_SQL);
    const { rows: entries } = await this.db.query(
      `SELECT entry_type, amount::float AS amount,
              CASE WHEN entry_type = 'contribution' THEN COALESCE(sponsor_name, 'Anonymous sponsor') END AS sponsor,
              created_at
       FROM delivery_fund_entries ORDER BY created_at DESC LIMIT 50`,
    );
    const { rows: deliveries } = await this.db.query(
      `SELECT COUNT(DISTINCT pickup_id)::int AS supported FROM delivery_fund_entries WHERE entry_type = 'payout'`,
    );
    return { ...fundSummaryFrom(rows[0]), deliveries_supported: deliveries[0].supported, entries, online_payments: false };
  }

  async adminFund() {
    const { rows } = await this.db.query(FUND_TOTALS_SQL);
    const { rows: entries } = await this.db.query(
      `SELECT e.id, e.entry_type, e.amount::float AS amount, e.sponsor_name, e.note, e.created_at,
              u.full_name AS recorded_by_name, fl.title AS food_title
       FROM delivery_fund_entries e
       LEFT JOIN users u ON u.id = e.recorded_by
       LEFT JOIN pickups p ON p.id = e.pickup_id
       LEFT JOIN claims c ON c.id = p.claim_id
       LEFT JOIN food_listings fl ON fl.id = c.listing_id
       ORDER BY e.created_at DESC LIMIT 200`,
    );
    return { ...fundSummaryFrom(rows[0]), entries };
  }

  /** Totals for the volunteer's "Travel costs" card. */
  async volunteerReimbursements(userId: string) {
    const { rows } = await this.db.query(
      `SELECT COALESCE(SUM(reimbursement_amount) FILTER (WHERE reimbursement_status = 'eligible'), 0)::float AS waiting,
              COALESCE(SUM(reimbursement_amount) FILTER (WHERE reimbursement_status = 'paid_outside'), 0)::float AS recorded_paid,
              COUNT(*) FILTER (WHERE reimbursement_status = 'eligible')::int AS waiting_count
       FROM pickups WHERE volunteer_user_id = $1`,
      [userId],
    );
    return rows[0];
  }
}
