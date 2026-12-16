import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { DatabaseService } from '../common/database.service';
import { roadDistanceKm } from '../common/road-distance';
import { COST_AGREED_SQL, COST_ARRANGEMENTS, CostArrangement, OFFERED_ARRANGEMENTS } from '../costs/cost-rules';
import { recomputePickupEstimate, releaseFundAllocation, setReimbursementOnDelivery } from '../costs/costs.service';

/**
 * Logistics: how food gets from the donor to the receiver (spec Parts 7 and 8).
 *
 * A receiver either collects food themselves ('self_pickup') or asks for a
 * volunteer ('volunteer'). Only volunteer pickups are offered to volunteers.
 * The volunteer proves collection with the donor's one-time pickup code and
 * the drop-off with the receiver's one-time delivery code.
 */

export const DELIVERY_MODES = ['self_pickup', 'volunteer'] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export const VEHICLE_TYPES = ['bicycle', 'two_wheeler', 'car', 'van'] as const;

/** Wrong codes allowed before the code is locked and someone has to report a problem. */
export const MAX_CODE_ATTEMPTS = 5;
export const FINAL_PICKUP_STATUSES = ['delivered', 'no_show', 'cancelled'];
/** Statuses where a volunteer has the task but hasn't collected the food yet. */
const ASSIGNED_NOT_COLLECTED = ['volunteer_assigned', 'en_route'];
/** How many nearby volunteers get a "new task" notification. */
const NEARBY_ALERT_LIMIT = 25;

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number | null }> };
type Actor = { id: string; role: string };

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export interface VolunteerProfileInput {
  areaLabel: string;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  vehicleType: string;
  vehicleDetails?: string;
}

export type DisputeOutcome = 'resume' | 'delivered' | 'cancelled';

/** Rows locked for a pickup change. */
interface LockedPickup {
  id: string;
  claim_id: string;
  status: string;
  delivery_mode: DeliveryMode;
  volunteer_user_id: string | null;
  pickup_code: string | null;
  delivery_code: string | null;
  pickup_code_attempts: number;
  delivery_code_attempts: number;
  distance_km: string | null;
  status_before_dispute: string | null;
  receiver_user_id: string;
  donor_user_id: string;
  claim_status: string;
  listing_id: string;
  requested_quantity: number;
  food_title: string;
}

const LOCK_PICKUP_SQL = `
  SELECT p.id, p.claim_id, p.status::text AS status, p.delivery_mode, p.volunteer_user_id,
         p.pickup_code, p.delivery_code, p.pickup_code_attempts, p.delivery_code_attempts, p.distance_km,
         p.status_before_dispute::text AS status_before_dispute,
         c.receiver_user_id, fl.donor_user_id, c.status::text AS claim_status, c.listing_id,
         c.requested_quantity, fl.title AS food_title
  FROM pickups p
  JOIN claims c ON c.id = p.claim_id
  JOIN food_listings fl ON fl.id = c.listing_id
  WHERE p.id = $1
  FOR UPDATE OF p`;

async function notify(client: Queryable, userIds: (string | null | undefined)[], type: string, title: string, body: string, url: string) {
  const ids = [...new Set(userIds.filter((u): u is string => !!u))];
  if (ids.length === 0) return;
  await client.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url)
     SELECT u, $2, $3, $4, $5 FROM unnest($1::uuid[]) AS u`,
    [ids, type, title, body, url],
  );
}

async function notifyAdmins(client: Queryable, title: string, body: string) {
  await client.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url)
     SELECT id, 'logistics_admin', $1, $2, '/dashboard/admin#logistics' FROM users
     WHERE role = 'admin' AND is_active AND NOT is_suspended`,
    [title, body],
  );
}

/**
 * Tells approved, available volunteers whose service area covers the pickup
 * point that a new task is open. Never names the exact address.
 */
export async function notifyNearbyVolunteers(client: Queryable, pickupId: string): Promise<number> {
  const res = await client.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url)
     SELECT v.user_id, 'new_volunteer_task', 'New delivery near you',
            'Food near ' || fl.approximate_area || ' needs a volunteer to take it to a shelter.', '/dashboard/volunteer'
     FROM pickups p
     JOIN claims c ON c.id = p.claim_id
     JOIN food_listings fl ON fl.id = c.listing_id
     JOIN volunteers v ON v.verification_status = 'verified' AND v.is_available AND v.base_location IS NOT NULL
       AND ST_DWithin(v.base_location, fl.location, v.service_radius_km * 1000)
     JOIN users u ON u.id = v.user_id AND u.is_active AND NOT u.is_suspended
     WHERE p.id = $1 AND p.delivery_mode = 'volunteer' AND p.volunteer_user_id IS NULL AND p.status = 'confirmed'
       AND c.status = 'accepted' AND ${COST_AGREED_SQL}
       AND NOT EXISTS (SELECT 1 FROM volunteer_task_declines d WHERE d.pickup_id = p.id AND d.volunteer_user_id = v.user_id)
     ORDER BY ST_Distance(v.base_location, fl.location)
     LIMIT ${NEARBY_ALERT_LIMIT}`,
    [pickupId],
  );
  return res.rowCount ?? 0;
}

/**
 * Finishes a delivery: the pickup, the claim, the listing's quantities, the
 * receiver's counters and the volunteer's totals. Shared by the volunteer's
 * code check, the receiver's own confirmation and an admin resolving a dispute.
 */
export async function completeDelivery(
  client: Queryable,
  p: { id: string; claim_id: string; volunteer_user_id: string | null; distance_km: string | number | null; delivery_mode?: string },
) {
  const { rows } = await client.query(
    `UPDATE pickups
     SET status = 'delivered', delivered_at = NOW(),
         picked_up_at = COALESCE(picked_up_at, NOW()),
         pickup_code = NULL, delivery_code = NULL, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [p.id],
  );
  const claimRes = await client.query(
    `SELECT id, listing_id, requested_quantity, receiver_user_id FROM claims WHERE id = $1`,
    [p.claim_id],
  );
  if (claimRes.rows.length > 0) {
    const cl = claimRes.rows[0];
    await client.query(`UPDATE claims SET status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1`, [cl.id]);
    await client.query(
      `UPDATE food_listings
       SET reserved_quantity = GREATEST(0, reserved_quantity - $2),
           collected_quantity = collected_quantity + $2,
           status = CASE WHEN status <> 'suspended' AND available_quantity = 0 AND (reserved_quantity - $2) <= 0
                         THEN 'completed'::listing_status ELSE status END,
           updated_at = NOW()
       WHERE id = $1`,
      [cl.listing_id, cl.requested_quantity],
    );
    await client.query(
      `UPDATE receiver_profiles SET last_received_at = NOW(), total_collections_count = total_collections_count + 1 WHERE user_id = $1`,
      [cl.receiver_user_id],
    );
  }
  await setReimbursementOnDelivery(client, p.id);
  if (p.volunteer_user_id && p.delivery_mode === 'volunteer') {
    await client.query(
      `UPDATE volunteers
       SET completed_tasks_count = completed_tasks_count + 1,
           total_distance_km = total_distance_km + COALESCE($2::numeric, 0),
           updated_at = NOW()
       WHERE user_id = $1`,
      [p.volunteer_user_id, p.distance_km],
    );
  }
  return rows[0];
}

@Injectable()
export class LogisticsService {
  constructor(private readonly db: DatabaseService) {}

  // ---------------------------------------------------------------- volunteers

  async volunteerProfile(userId: string) {
    const { rows } = await this.db.query(
      `SELECT v.verification_status, v.rejection_reason, v.is_available, v.city, v.area_label,
              v.service_radius_km::float AS service_radius_km, v.vehicle_type, v.vehicle_details,
              v.completed_tasks_count, v.total_distance_km::float AS total_distance_km,
              CASE WHEN v.base_location IS NULL THEN NULL ELSE ST_Y(v.base_location::geometry) END AS lat,
              CASE WHEN v.base_location IS NULL THEN NULL ELSE ST_X(v.base_location::geometry) END AS lng,
              (v.base_location IS NOT NULL AND v.area_label IS NOT NULL) AS profile_ready,
              (SELECT COUNT(*)::int FROM pickups p WHERE p.volunteer_user_id = v.user_id
                 AND p.status IN ('volunteer_assigned', 'en_route', 'picked_up', 'disputed')) AS active_task_count
       FROM volunteers v WHERE v.user_id = $1`,
      [userId],
    );
    return rows[0] ?? { verification_status: 'pending', profile_ready: false };
  }

  async updateVolunteerProfile(userId: string, input: VolunteerProfileInput) {
    const { rows } = await this.db.query(
      `UPDATE volunteers
       SET area_label = $2,
           base_location = ST_SetSRID(ST_MakePoint($4, $3), 4326)::geography,
           service_radius_km = $5, vehicle_type = $6, vehicle_details = $7, updated_at = NOW()
       WHERE user_id = $1
       RETURNING user_id`,
      [userId, input.areaLabel.trim(), input.lat, input.lng, input.serviceRadiusKm, input.vehicleType, input.vehicleDetails?.trim() || null],
    );
    if (rows.length === 0) throw new NotFoundException('Volunteer profile not found');
    return this.volunteerProfile(userId);
  }

  async setAvailability(userId: string, isAvailable: boolean) {
    const { rows } = await this.db.query(
      `UPDATE volunteers SET is_available = $2, updated_at = NOW() WHERE user_id = $1 RETURNING is_available`,
      [userId, isAvailable],
    );
    return rows[0];
  }

  /**
   * Open tasks near the volunteer, their own current tasks, and their history.
   * Open tasks show only the approximate areas; the exact pickup and drop-off
   * addresses are revealed once the volunteer has taken the task.
   */
  async volunteerTasks(userId: string) {
    const profile = await this.volunteerProfile(userId);
    const canSeeOpen = profile.verification_status === 'verified' && profile.is_available && profile.profile_ready;

    const available = canSeeOpen
      ? (
          await this.db.query(
            `SELECT p.id, p.status, p.created_at, p.transport_requested_at,
                    fl.id AS listing_id, fl.title AS food_title, fl.approximate_area AS pickup_area,
                    fl.safe_until, fl.pickup_window_start, fl.pickup_window_end, fl.food_form, fl.diet_type,
                    c.requested_quantity, fl.quantity_unit,
                    o.name AS receiver_org_name, o.approximate_area AS drop_area,
                    p.cost_arrangement, p.est_fuel_cost::float AS est_fuel_cost, p.est_route_km::float AS est_route_km,
                    -- Rounded to 0.5 km so the exact pickup point can't be worked out.
                    (ROUND((ST_Distance(v.base_location, fl.location) / 1000)::numeric * 2) / 2)::float AS distance_to_pickup_km,
                    ROUND((ST_Distance(fl.location, o.location) / 1000)::numeric, 1)::float AS trip_km
             FROM volunteers v
             JOIN pickups p ON p.delivery_mode = 'volunteer' AND p.volunteer_user_id IS NULL AND p.status = 'confirmed'
               AND ${COST_AGREED_SQL}
             JOIN claims c ON c.id = p.claim_id AND c.status = 'accepted'
             JOIN food_listings fl ON fl.id = c.listing_id AND fl.status <> 'suspended' AND fl.safe_until > NOW()
             JOIN organizations o ON o.id = c.receiver_org_id
             WHERE v.user_id = $1
               AND ST_DWithin(v.base_location, fl.location, v.service_radius_km * 1000)
               AND NOT EXISTS (SELECT 1 FROM volunteer_task_declines d WHERE d.pickup_id = p.id AND d.volunteer_user_id = $1)
             ORDER BY ST_Distance(v.base_location, fl.location), fl.safe_until
             LIMIT 50`,
            [userId],
          )
        ).rows
      : [];

    const { rows: assigned } = await this.db.query(
      `SELECT p.id, p.status::text AS status, p.volunteer_assigned_at, p.en_route_at, p.picked_up_at,
              p.distance_km::float AS trip_km, p.dispute_reason,
              p.cost_arrangement, p.est_fuel_cost::float AS est_fuel_cost, p.est_route_km::float AS est_route_km,
              GREATEST(0, ${MAX_CODE_ATTEMPTS} - p.pickup_code_attempts) AS pickup_code_tries_left,
              GREATEST(0, ${MAX_CODE_ATTEMPTS} - p.delivery_code_attempts) AS delivery_code_tries_left,
              fl.id AS listing_id, fl.title AS food_title, fl.approximate_area AS pickup_area,
              fl.exact_pickup_address, fl.pickup_instructions, fl.safe_until, fl.pickup_window_end,
              c.requested_quantity, fl.quantity_unit,
              COALESCE(NULLIF(dp.display_name, ''), split_part(du.full_name, ' ', 1)) AS donor_name,
              o.name AS receiver_org_name, o.approximate_area AS drop_area, o.exact_address AS drop_address,
              -- Exact points for the task map; this volunteer already sees both exact addresses.
              ST_Y(fl.location::geometry) AS pickup_lat, ST_X(fl.location::geometry) AS pickup_lng,
              CASE WHEN o.location IS NULL THEN NULL ELSE ST_Y(o.location::geometry) END AS drop_lat,
              CASE WHEN o.location IS NULL THEN NULL ELSE ST_X(o.location::geometry) END AS drop_lng
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       JOIN users du ON du.id = fl.donor_user_id
       LEFT JOIN donor_profiles dp ON dp.user_id = fl.donor_user_id
       WHERE p.volunteer_user_id = $1 AND p.status IN ('volunteer_assigned', 'en_route', 'picked_up', 'disputed')
       ORDER BY p.volunteer_assigned_at NULLS LAST`,
      [userId],
    );

    const { rows: completed } = await this.db.query(
      `SELECT p.id, p.status::text AS status, p.delivered_at, p.updated_at, p.distance_km::float AS trip_km,
              p.reimbursement_amount::float AS reimbursement_amount, p.reimbursement_status,
              fl.title AS food_title, fl.approximate_area AS pickup_area, o.approximate_area AS drop_area,
              c.requested_quantity, fl.quantity_unit
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       WHERE p.volunteer_user_id = $1 AND p.status IN ('delivered', 'cancelled', 'no_show')
       ORDER BY COALESCE(p.delivered_at, p.updated_at) DESC
       LIMIT 30`,
      [userId],
    );

    return {
      can_see_open_tasks: canSeeOpen,
      available,
      assigned,
      completed,
      totals: {
        completed_tasks: profile.completed_tasks_count ?? 0,
        distance_km: profile.total_distance_km ?? 0,
      },
    };
  }

  private async requireVerifiedVolunteer(userId: string) {
    const { rows } = await this.db.query<{ verification_status: string; is_available: boolean }>(
      `SELECT verification_status, is_available FROM volunteers WHERE user_id = $1`,
      [userId],
    );
    if (rows[0]?.verification_status !== 'verified') {
      throw new ForbiddenException('Your volunteer account is waiting for approval. You can take pickups once it is approved.');
    }
    return rows[0];
  }

  /** One-way road distance (km) from the listing to the receiver, or null to use straight-line distance. */
  private async roadTripKm(pickupId: string): Promise<number | null> {
    const { rows } = await this.db.query(
      `SELECT ST_Y(fl.location::geometry) AS from_lat, ST_X(fl.location::geometry) AS from_lng,
              ST_Y(o.location::geometry) AS to_lat, ST_X(o.location::geometry) AS to_lng
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       WHERE p.id = $1`,
      [pickupId],
    );
    const r = rows[0];
    if (!r || r.from_lat == null || r.to_lat == null) return null;
    return roadDistanceKm({ lat: Number(r.from_lat), lng: Number(r.from_lng) }, { lat: Number(r.to_lat), lng: Number(r.to_lng) });
  }

  async acceptTask(userId: string, pickupId: string) {
    const v = await this.requireVerifiedVolunteer(userId);
    if (!v.is_available) throw new BadRequestException('Set yourself as available before taking a task.');
    // Road distance is looked up before the transaction so a slow routing
    // service never holds row locks. Null means straight-line distance.
    const tripKm = await this.roadTripKm(pickupId);
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE pickups p
         SET volunteer_user_id = $2, is_direct_collection = FALSE, status = 'volunteer_assigned',
             volunteer_assigned_at = NOW(), pickup_code = $3, delivery_code = $4,
             pickup_code_attempts = 0, delivery_code_attempts = 0,
             distance_km = COALESCE($5::numeric, ROUND((ST_Distance(fl.location, o.location) / 1000)::numeric, 2)),
             updated_at = NOW()
         FROM claims c, food_listings fl, organizations o
         WHERE p.id = $1 AND p.delivery_mode = 'volunteer' AND p.volunteer_user_id IS NULL AND p.status = 'confirmed'
           AND ${COST_AGREED_SQL}
           AND c.id = p.claim_id AND c.status = 'accepted'
           AND fl.id = c.listing_id AND fl.status <> 'suspended' AND fl.safe_until > NOW()
           AND o.id = c.receiver_org_id
         RETURNING p.id, p.status, p.claim_id, c.receiver_user_id, fl.donor_user_id, fl.title`,
        [pickupId, userId, newCode(), newCode(), tripKm],
      );
      if (rows.length === 0) throw new BadRequestException('Task is already assigned or unavailable');
      const r = rows[0];
      await notify(
        client,
        [r.donor_user_id, r.receiver_user_id],
        'volunteer_assigned',
        'A volunteer is on this delivery',
        `A Provecho volunteer has taken the delivery of "${r.title}". Show them your code when they arrive.`,
        '/dashboard',
      );
      return { id: r.id, status: r.status, claim_id: r.claim_id };
    });
  }

  async declineTask(userId: string, pickupId: string) {
    await this.requireVerifiedVolunteer(userId);
    const { rows } = await this.db.query(
      `INSERT INTO volunteer_task_declines (pickup_id, volunteer_user_id)
       SELECT p.id, $2 FROM pickups p
       WHERE p.id = $1 AND p.delivery_mode = 'volunteer' AND p.volunteer_user_id IS NULL AND p.status = 'confirmed'
       ON CONFLICT DO NOTHING
       RETURNING pickup_id`,
      [pickupId, userId],
    );
    if (rows.length === 0) {
      const { rows: existing } = await this.db.query(
        `SELECT 1 FROM volunteer_task_declines WHERE pickup_id = $1 AND volunteer_user_id = $2`,
        [pickupId, userId],
      );
      if (existing.length === 0) throw new BadRequestException('This task is no longer open');
    }
    return { pickupId, declined: true };
  }

  /** The assigned volunteer hands a task back before collecting the food. */
  async releaseTask(userId: string, pickupId: string, reason?: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(LOCK_PICKUP_SQL, [pickupId]);
      const p: LockedPickup | undefined = rows[0];
      if (!p || p.volunteer_user_id !== userId) throw new ForbiddenException('This is not your task');
      if (!ASSIGNED_NOT_COLLECTED.includes(p.status)) {
        throw new BadRequestException('You can only hand back a task before you collect the food. Report a problem instead.');
      }
      await client.query(
        `UPDATE pickups
         SET volunteer_user_id = NULL, status = 'confirmed', volunteer_assigned_at = NULL, en_route_at = NULL,
             pickup_code = NULL, delivery_code = NULL, pickup_code_attempts = 0, delivery_code_attempts = 0,
             handover_notes = COALESCE($2, handover_notes), updated_at = NOW()
         WHERE id = $1`,
        [pickupId, reason?.trim() || null],
      );
      // Don't offer it straight back to the same person.
      await client.query(
        `INSERT INTO volunteer_task_declines (pickup_id, volunteer_user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [pickupId, userId],
      );
      await notify(
        client,
        [p.donor_user_id, p.receiver_user_id],
        'volunteer_released',
        'Looking for another volunteer',
        `The volunteer for "${p.food_title}" can no longer make it. We're asking other volunteers nearby.`,
        '/dashboard',
      );
      await notifyNearbyVolunteers(client, pickupId);
      return { id: pickupId, status: 'confirmed' };
    });
  }

  async startTrip(userId: string, pickupId: string) {
    const { rows } = await this.db.query(
      `UPDATE pickups SET status = 'en_route', en_route_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND volunteer_user_id = $2 AND status = 'volunteer_assigned'
       RETURNING id, status`,
      [pickupId, userId],
    );
    if (rows.length === 0) throw new BadRequestException('This task is not waiting to start');
    return rows[0];
  }

  /** Volunteer types the donor's pickup code at collection. */
  async confirmPickup(userId: string, pickupId: string, code: string) {
    return this.checkCode(userId, pickupId, code, 'pickup');
  }

  /** Volunteer types the receiver's delivery code at drop-off. */
  async confirmDelivery(userId: string, pickupId: string, code: string) {
    return this.checkCode(userId, pickupId, code, 'delivery');
  }

  private async checkCode(userId: string, pickupId: string, code: string, kind: 'pickup' | 'delivery') {
    const result = await this.db.withTransaction(async (client) => {
      const { rows } = await client.query(LOCK_PICKUP_SQL, [pickupId]);
      const p: LockedPickup | undefined = rows[0];
      if (!p || p.volunteer_user_id !== userId) throw new ForbiddenException('This is not your task');
      const allowed = kind === 'pickup' ? ASSIGNED_NOT_COLLECTED : ['picked_up'];
      if (!allowed.includes(p.status)) {
        throw new BadRequestException(kind === 'pickup' ? 'This food is not waiting to be collected' : 'Collect the food before confirming the drop-off');
      }
      if (p.claim_status !== 'accepted') throw new BadRequestException('This request is no longer active');
      const attempts = kind === 'pickup' ? p.pickup_code_attempts : p.delivery_code_attempts;
      const expected = kind === 'pickup' ? p.pickup_code : p.delivery_code;
      if (attempts >= MAX_CODE_ATTEMPTS || !expected) {
        throw new ForbiddenException('Too many wrong codes. Use "Report a problem" so the Provecho team can help.');
      }
      if (code.trim() !== expected) {
        const column = kind === 'pickup' ? 'pickup_code_attempts' : 'delivery_code_attempts';
        await client.query(`UPDATE pickups SET ${column} = ${column} + 1, updated_at = NOW() WHERE id = $1`, [pickupId]);
        // Return instead of throwing so the attempt count is saved.
        return { wrong: true, left: MAX_CODE_ATTEMPTS - attempts - 1 };
      }

      if (kind === 'pickup') {
        await client.query(
          `UPDATE pickups SET status = 'picked_up', picked_up_at = NOW(), pickup_code = NULL,
                  en_route_at = COALESCE(en_route_at, NOW()), updated_at = NOW()
           WHERE id = $1`,
          [pickupId],
        );
        await notify(
          client,
          [p.receiver_user_id, p.donor_user_id],
          'collected',
          'Food collected',
          `The volunteer has collected "${p.food_title}" and is on the way to the shelter.`,
          '/dashboard',
        );
        return { wrong: false, status: 'picked_up' };
      }
      await completeDelivery(client, p);
      await notify(
        client,
        [p.donor_user_id, p.receiver_user_id],
        'delivered',
        'Food delivered',
        `"${p.food_title}" has been delivered. Thank you!`,
        '/dashboard',
      );
      return { wrong: false, status: 'delivered' };
    });
    if (result.wrong) {
      throw new BadRequestException(
        result.left! > 0
          ? `That code is not right. ${result.left} ${result.left === 1 ? 'try' : 'tries'} left.`
          : 'That code is not right, and the code is now locked. Use "Report a problem" so the Provecho team can help.',
      );
    }
    return { id: pickupId, status: result.status };
  }

  // ----------------------------------------------------------------- receivers

  /**
   * The receiver switches between collecting the food themselves and asking
   * for a volunteer. Allowed while the request is pending, or after it is
   * accepted as long as no volunteer has taken it yet.
   */
  async setDeliveryMode(
    receiverUserId: string,
    claimId: string,
    mode: DeliveryMode,
    costArrangement?: CostArrangement,
    donorSharePercent?: number,
  ) {
    const arrangement: CostArrangement | null = mode === 'volunteer' ? costArrangement ?? 'receiver' : null;
    if (arrangement && !(OFFERED_ARRANGEMENTS as readonly string[]).includes(arrangement)) {
      throw new BadRequestException('Choose whether your organisation pays the fuel or the donor sponsors the transport');
    }
    void donorSharePercent; // older clients may still send it; splitting costs is no longer offered
    const share = null;
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT c.id, c.status::text AS status, c.receiver_user_id, p.id AS pickup_id, p.status::text AS pickup_status,
                p.volunteer_user_id
         FROM claims c LEFT JOIN pickups p ON p.claim_id = c.id
         WHERE c.id = $1 FOR UPDATE OF c`,
        [claimId],
      );
      const c = rows[0];
      if (!c) throw new NotFoundException('Request not found');
      if (c.receiver_user_id !== receiverUserId) throw new ForbiddenException('Not your request');
      if (!['pending', 'accepted'].includes(c.status)) throw new BadRequestException('This request is finished');
      if (c.pickup_id && (c.volunteer_user_id || c.pickup_status !== 'confirmed')) {
        throw new BadRequestException(
          'A volunteer is already on this delivery. If plans changed, use "Report a problem" so everyone knows.',
        );
      }
      await client.query(
        `UPDATE claims SET delivery_mode = $2, cost_arrangement = $3, donor_share_percent = $4, updated_at = NOW() WHERE id = $1`,
        [claimId, mode, arrangement, share],
      );
      if (c.pickup_id) {
        await releaseFundAllocation(client, c.pickup_id, null, 'Receiver changed how the food reaches them');
        await client.query(
          `UPDATE pickups SET delivery_mode = $2, is_direct_collection = ($2 = 'self_pickup'),
                  transport_requested_at = CASE WHEN $2 = 'volunteer' THEN NOW() ELSE NULL END,
                  cost_arrangement = $3, donor_share_percent = $4,
                  receiver_agreed_total = NULL, donor_agreed_total = NULL, admin_approved_total = NULL, updated_at = NOW()
           WHERE id = $1`,
          [c.pickup_id, mode, arrangement, share],
        );
        // Anyone paying agrees on their dashboard once they've seen the new estimate.
        await recomputePickupEstimate(client, c.pickup_id);
        if (mode === 'volunteer') await notifyNearbyVolunteers(client, c.pickup_id);
      }
      return { claimId, delivery_mode: mode, cost_arrangement: arrangement };
    });
  }

  // ------------------------------------------------------------------ problems

  /** Any party flags a problem. The pickup is put on hold until an admin resolves it. */
  async reportProblem(actor: Actor, pickupId: string, reason: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(LOCK_PICKUP_SQL, [pickupId]);
      const p: LockedPickup | undefined = rows[0];
      if (!p) throw new NotFoundException('Pickup not found');
      const parties = [p.volunteer_user_id, p.receiver_user_id, p.donor_user_id];
      if (!parties.includes(actor.id)) throw new ForbiddenException('You are not part of this pickup');
      if (FINAL_PICKUP_STATUSES.includes(p.status)) throw new BadRequestException('This pickup is already finished');
      if (p.status === 'disputed') throw new BadRequestException('A problem is already being looked at for this pickup');
      await client.query(
        `UPDATE pickups SET status_before_dispute = status, status = 'disputed', disputed_at = NOW(),
                disputed_by = $2, dispute_reason = $3, updated_at = NOW()
         WHERE id = $1`,
        [pickupId, actor.id, reason.trim()],
      );
      await notify(
        client,
        parties.filter((u) => u !== actor.id),
        'pickup_problem',
        'Problem reported on a pickup',
        `Someone reported a problem with "${p.food_title}". The Provecho team is looking at it.`,
        '/dashboard',
      );
      await notifyAdmins(client, 'Pickup problem reported', `A problem was reported on "${p.food_title}": ${reason.trim().slice(0, 200)}`);
      return { id: pickupId, status: 'disputed' };
    });
  }

  // --------------------------------------------------------------------- admin

  async adminOverview() {
    const { rows: counts } = await this.db.query(
      `SELECT
         COUNT(*) FILTER (WHERE p.delivery_mode = 'volunteer' AND p.status = 'confirmed' AND p.volunteer_user_id IS NULL
                            AND c.status = 'accepted' AND ${COST_AGREED_SQL})::int AS awaiting_volunteer,
         COUNT(*) FILTER (WHERE p.delivery_mode = 'volunteer' AND p.status = 'confirmed' AND p.volunteer_user_id IS NULL
                            AND c.status = 'accepted' AND NOT ${COST_AGREED_SQL})::int AS awaiting_cost_agreement,
         COUNT(*) FILTER (WHERE p.status IN ('volunteer_assigned', 'en_route'))::int AS assigned,
         COUNT(*) FILTER (WHERE p.status = 'picked_up')::int AS in_transit,
         COUNT(*) FILTER (WHERE p.status = 'disputed')::int AS disputed,
         COUNT(*) FILTER (WHERE p.delivery_mode = 'self_pickup' AND p.status = 'confirmed')::int AS self_pickup_waiting,
         COUNT(*) FILTER (WHERE p.status = 'delivered' AND p.delivered_at > NOW() - INTERVAL '7 days')::int AS delivered_7d
       FROM pickups p JOIN claims c ON c.id = p.claim_id`,
    );
    const { rows: pickups } = await this.db.query(
      `SELECT p.id, p.status::text AS status, p.delivery_mode, p.created_at, p.volunteer_assigned_at, p.picked_up_at,
              p.delivered_at, p.disputed_at, p.dispute_reason, p.status_before_dispute::text AS status_before_dispute,
              p.distance_km::float AS trip_km, p.cost_arrangement,
              (COALESCE(p.est_fuel_cost, 0) + COALESCE(p.est_packaging_cost, 0))::float AS est_total_cost,
              ${COST_AGREED_SQL} AS cost_ready,
              fl.title AS food_title, fl.approximate_area AS pickup_area, fl.safe_until,
              o.name AS receiver_org_name, o.approximate_area AS drop_area,
              vu.full_name AS volunteer_name,
              ST_Y(fl.location::geometry) AS pickup_lat, ST_X(fl.location::geometry) AS pickup_lng
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       LEFT JOIN users vu ON vu.id = p.volunteer_user_id
       WHERE p.status NOT IN ('delivered', 'cancelled', 'no_show')
          OR COALESCE(p.delivered_at, p.updated_at) > NOW() - INTERVAL '2 days'
       ORDER BY (p.status = 'disputed') DESC, p.created_at DESC
       LIMIT 200`,
    );
    const { rows: volunteers } = await this.db.query(
      `SELECT v.user_id, u.full_name, v.area_label, v.service_radius_km::float AS service_radius_km, v.vehicle_type,
              v.is_available, v.completed_tasks_count, v.total_distance_km::float AS total_distance_km,
              (SELECT COUNT(*)::int FROM pickups p WHERE p.volunteer_user_id = v.user_id
                 AND p.status IN ('volunteer_assigned', 'en_route', 'picked_up', 'disputed')) AS active_tasks
       FROM volunteers v JOIN users u ON u.id = v.user_id
       WHERE v.verification_status = 'verified'
       ORDER BY v.is_available DESC, u.full_name`,
    );
    // Pickup points are blurred (about 1 km) so the admin map doesn't need exact addresses.
    for (const p of pickups) {
      p.pickup_lat = p.pickup_lat == null ? null : Math.round(Number(p.pickup_lat) * 100) / 100;
      p.pickup_lng = p.pickup_lng == null ? null : Math.round(Number(p.pickup_lng) * 100) / 100;
    }
    return { counts: counts[0], pickups, volunteers };
  }

  async resolveDispute(adminId: string, pickupId: string, outcome: DisputeOutcome, note: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(LOCK_PICKUP_SQL, [pickupId]);
      const p: LockedPickup | undefined = rows[0];
      if (!p) throw new NotFoundException('Pickup not found');
      if (p.status !== 'disputed') throw new BadRequestException('This pickup has no open problem');
      const before = p.status_before_dispute ?? 'confirmed';
      const parties = [p.volunteer_user_id, p.receiver_user_id, p.donor_user_id];

      if (outcome === 'resume') {
        await client.query(
          `UPDATE pickups SET status = $2::pickup_status, resolved_by = $3, resolution_note = $4,
                  pickup_code_attempts = 0, delivery_code_attempts = 0, updated_at = NOW()
           WHERE id = $1`,
          [pickupId, before, adminId, note],
        );
      } else if (outcome === 'delivered') {
        if (p.claim_status !== 'accepted') throw new BadRequestException('This request is no longer active');
        await completeDelivery(client, p);
        await client.query(`UPDATE pickups SET resolved_by = $2, resolution_note = $3 WHERE id = $1`, [pickupId, adminId, note]);
      } else {
        const foodStillWithDonor = ['confirmed', 'volunteer_assigned', 'en_route'].includes(before);
        await client.query(
          `UPDATE pickups SET status = 'cancelled', pickup_code = NULL, delivery_code = NULL,
                  resolved_by = $2, resolution_note = $3, updated_at = NOW()
           WHERE id = $1`,
          [pickupId, adminId, note],
        );
        await releaseFundAllocation(client, pickupId, adminId, `Pickup cancelled: ${note}`);
        if (p.claim_status === 'accepted') {
          await client.query(
            `UPDATE claims SET status = 'cancelled', rejection_reason = $2, updated_at = NOW() WHERE id = $1`,
            [p.claim_id, `Cancelled by Provecho after a reported problem: ${note}`],
          );
          await client.query(
            `UPDATE inventory_reservations SET status = 'released', released_at = NOW() WHERE claim_id = $1`,
            [p.claim_id],
          );
          // Food still with the donor goes back on offer; food already collected doesn't.
          await client.query(
            `UPDATE food_listings
             SET reserved_quantity = GREATEST(0, reserved_quantity - $2),
                 available_quantity = available_quantity + CASE WHEN $3 THEN $2 ELSE 0 END,
                 status = CASE
                   WHEN NOT $3 OR status NOT IN ('active', 'partially_claimed', 'claimed') THEN status
                   WHEN safe_until <= NOW() THEN 'expired'::listing_status
                   ELSE 'active'::listing_status
                 END,
                 updated_at = NOW()
             WHERE id = $1`,
            [p.listing_id, p.requested_quantity, foodStillWithDonor],
          );
        }
      }

      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, $2, 'pickups', $3, $4)`,
        [adminId, `pickup_dispute_${outcome}`, pickupId, JSON.stringify({ note, statusBefore: before })],
      );
      const message =
        outcome === 'resume'
          ? 'The Provecho team has looked at the problem and the pickup can carry on.'
          : outcome === 'delivered'
            ? 'The Provecho team has marked this delivery as done.'
            : 'The Provecho team has cancelled this pickup.';
      await notify(client, parties, 'pickup_problem_resolved', `Update on "${p.food_title}"`, `${message} Note: ${note}`, '/dashboard');
      return { id: pickupId, outcome };
    });
  }
}
