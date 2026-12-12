import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import { releaseFundAllocation } from '../costs/costs.service';
import { DatabaseService } from '../common/database.service';

export const INCIDENT_CATEGORIES = [
  'spoiled',
  'smell_or_appearance',
  'damaged_packaging',
  'incorrect_information',
  'unsafe_storage_or_transport',
  'suspected_illness',
  'other',
] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_STATUSES = [
  'reported',
  'batch_suspended',
  'receivers_notified',
  'under_investigation',
  'escalated_to_authorities',
  'resolved',
  'closed',
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

/** Categories that point to a possible immediate risk to whoever eats the food. */
const URGENT_CATEGORIES: IncidentCategory[] = [
  'spoiled',
  'smell_or_appearance',
  'damaged_packaging',
  'unsafe_storage_or_transport',
  'suspected_illness',
];

/** Listing statuses that can still be claimed or handed out, so get paused. */
const PAUSABLE_LISTING_STATUSES = ['draft', 'active', 'partially_claimed', 'claimed'];

/** How many reports one person can file per hour, to stop the button being abused. */
export const MAX_REPORTS_PER_HOUR = 5;

export interface ReportInput {
  listingId: string;
  category: IncidentCategory;
  description: string;
  foodConsumed?: 'yes' | 'no' | 'unknown';
  someoneUnwell?: 'yes' | 'no' | 'unknown';
}

export interface Actor {
  id: string;
  role: 'donor' | 'receiver' | 'volunteer' | 'admin';
}

type Connection = 'receiver' | 'volunteer' | 'donor' | 'admin' | 'none';

export function assessSeverity(
  category: IncidentCategory,
  someoneUnwell: 'yes' | 'no' | 'unknown',
): 'high' | 'medium' | 'low' {
  if (someoneUnwell === 'yes' || category === 'suspected_illness') return 'high';
  if (URGENT_CATEGORIES.includes(category)) return 'medium';
  return 'low';
}

/**
 * Pause the batch straight away (without waiting for an admin) only when the
 * report points to an immediate risk AND comes from someone who actually
 * handled or received this food. Anyone else's report goes to an admin first,
 * so a stranger can't take a donor's food offline with one click.
 */
export function shouldAutoSuspend(severity: 'high' | 'medium' | 'low', connection: Connection): boolean {
  return severity !== 'low' && connection !== 'none';
}

export function receiverAlertText(listingTitle: string, listingId: string): string {
  return (
    `Food Safety Alert: A food safety concern has been reported involving donation "${listingTitle}" ` +
    `(ref ${shortRef(listingId)}). Please do not consume any remaining portions of this donation. ` +
    `If you have already consumed the food and feel unwell, seek appropriate medical care. ` +
    `Please contact Provecho through the incident reporting section if you need assistance.`
  );
}

export function shortRef(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

type Q = Pick<PoolClient, 'query'>;

@Injectable()
export class IncidentsService {
  constructor(private readonly db: DatabaseService) {}

  // -------------------------------------------------------------------------
  // Reporting
  // -------------------------------------------------------------------------

  async report(actor: Actor, input: ReportInput) {
    return this.db.withTransaction(async (client) => {
      const { rows: listingRows } = await client.query<{
        id: string;
        title: string;
        batch_id: string;
        donor_user_id: string;
        status: string;
        donor_display_name: string | null;
      }>(
        `SELECT fl.id, fl.title, fl.batch_id, fl.donor_user_id, fl.status,
                COALESCE(o.name, u.full_name) AS donor_display_name
         FROM food_listings fl
         JOIN users u ON u.id = fl.donor_user_id
         LEFT JOIN organizations o ON o.id = fl.organization_id
         WHERE fl.id = $1`,
        [input.listingId],
      );
      const listing = listingRows[0];
      // Drafts are private to their donor; treat them as not found for anyone else.
      if (!listing || (listing.status === 'draft' && listing.donor_user_id !== actor.id && actor.role !== 'admin')) {
        throw new NotFoundException('Donation not found');
      }

      const { rows: recent } = await client.query<{ n: string }>(
        `SELECT COUNT(*) AS n FROM food_safety_incidents
         WHERE reporter_user_id = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
        [actor.id],
      );
      if (Number(recent[0].n) >= MAX_REPORTS_PER_HOUR) {
        throw new HttpException(
          'You have sent several reports in the last hour. If this is an emergency, call 112.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // One open report per person per batch: a second one is added to the first.
      const { rows: existing } = await client.query<{ id: string; reference: string; status: string; auto_suspended: boolean }>(
        `SELECT id, reference, status, auto_suspended FROM food_safety_incidents
         WHERE reporter_user_id = $1 AND batch_id = $2 AND status NOT IN ('resolved', 'closed')
         ORDER BY created_at DESC LIMIT 1`,
        [actor.id, listing.batch_id],
      );
      if (existing[0]) {
        await this.logAction(client, existing[0].id, actor.id, 'follow_up_report', input.description, {
          category: input.category,
          foodConsumed: input.foodConsumed ?? 'unknown',
          someoneUnwell: input.someoneUnwell ?? 'unknown',
        });
        await this.notifyAdmins(
          client,
          'Food safety report updated',
          `More information was added to food safety report ${existing[0].reference}.`,
          `/dashboard/admin?incident=${existing[0].id}`,
        );
        return {
          id: existing[0].id,
          reference: existing[0].reference,
          status: existing[0].status,
          autoSuspended: existing[0].auto_suspended,
          addedToExisting: true,
        };
      }

      const connection = await this.connectionTo(client, actor, listing.batch_id, listing.donor_user_id);
      const someoneUnwell = input.someoneUnwell ?? 'unknown';
      const severity = assessSeverity(input.category, someoneUnwell);
      const evidence = await this.snapshot(client, listing.batch_id);

      const { rows: created } = await client.query<{ id: string; reference: string }>(
        `INSERT INTO food_safety_incidents
           (listing_id, batch_id, reporter_user_id, reporter_role, reporter_connection, donor_user_id,
            listing_title, donor_display_name, category, description, food_consumed, someone_unwell,
            severity, evidence_snapshot)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING id, reference`,
        [
          listing.id,
          listing.batch_id,
          actor.id,
          actor.role,
          connection,
          listing.donor_user_id,
          listing.title,
          listing.donor_display_name,
          input.category,
          input.description,
          input.foodConsumed ?? 'unknown',
          someoneUnwell,
          severity,
          JSON.stringify(evidence),
        ],
      );
      const incident = created[0];
      await this.logAction(client, incident.id, actor.id, 'reported', null, { severity, connection });
      await this.notifyAdmins(
        client,
        severity === 'high' ? 'URGENT food safety report' : 'New food safety report',
        `Report ${incident.reference} about "${listing.title}" (${severity} severity) needs review.`,
        `/dashboard/admin?incident=${incident.id}`,
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'food_safety_incident_reported', 'food_safety_incidents', $2, $3)`,
        [actor.id, incident.id, JSON.stringify({ severity, connection })],
      );

      let status: IncidentStatus = 'reported';
      let autoSuspended = false;
      if (shouldAutoSuspend(severity, connection)) {
        const result = await this.suspendBatchWith(client, incident.id, null, 'Automatic: credible urgent report');
        status = result.status;
        autoSuspended = true;
      }

      return { id: incident.id, reference: incident.reference, status, autoSuspended, addedToExisting: false };
    });
  }

  /** How the reporter is linked to this batch, which decides whether the report pauses it. */
  private async connectionTo(client: Q, actor: Actor, batchId: string, donorUserId: string): Promise<Connection> {
    if (actor.role === 'admin') return 'admin';
    if (actor.id === donorUserId) return 'donor';
    const { rows } = await client.query<{ receiver: boolean; volunteer: boolean }>(
      `SELECT
         EXISTS (SELECT 1 FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
                 WHERE fl.batch_id = $1 AND c.receiver_user_id = $2
                   AND c.status IN ('accepted', 'completed')) AS receiver,
         EXISTS (SELECT 1 FROM pickups p JOIN claims c ON c.id = p.claim_id
                 JOIN food_listings fl ON fl.id = c.listing_id
                 WHERE fl.batch_id = $1 AND p.volunteer_user_id = $2) AS volunteer`,
      [batchId, actor.id],
    );
    if (rows[0]?.receiver) return 'receiver';
    if (rows[0]?.volunteer) return 'volunteer';
    return 'none';
  }

  /** Freeze the records as they were when the report arrived. */
  private async snapshot(client: Q, batchId: string) {
    const { rows: listings } = await client.query(
      `SELECT fl.id, fl.title, fl.status, fl.total_quantity, fl.available_quantity, fl.reserved_quantity,
              fl.collected_quantity, fl.quantity_unit, fl.prepared_at, fl.safe_until, fl.created_at,
              fl.dietary_tags, fs.storage_method, fs.temperature_celsius, fs.allergens,
              fs.packaging_condition, fs.donor_safety_confirmed, fs.safety_notes
       FROM food_listings fl
       LEFT JOIN food_safety_details fs ON fs.listing_id = fl.id
       WHERE fl.batch_id = $1
       ORDER BY fl.created_at`,
      [batchId],
    );
    const { rows: handovers } = await client.query(
      `SELECT c.id AS claim_id, c.listing_id, c.status AS claim_status, c.requested_quantity,
              c.receiver_org_id, c.created_at AS requested_at, c.accepted_at, c.completed_at,
              p.id AS pickup_id, p.status AS pickup_status, p.volunteer_user_id, p.is_direct_collection,
              p.picked_up_at, p.delivered_at
       FROM claims c
       JOIN food_listings fl ON fl.id = c.listing_id
       LEFT JOIN pickups p ON p.claim_id = c.id
       WHERE fl.batch_id = $1
       ORDER BY c.created_at`,
      [batchId],
    );
    return { capturedAt: new Date().toISOString(), listings, handovers };
  }

  // -------------------------------------------------------------------------
  // Suspending a batch
  // -------------------------------------------------------------------------

  async suspendBatch(incidentId: string, adminUserId: string, reason?: string) {
    return this.db.withTransaction((client) =>
      this.suspendBatchWith(client, incidentId, adminUserId, reason ?? 'Suspended by an admin'),
    );
  }

  /**
   * Pauses every listing in the incident's batch, stops all requests and
   * pickups that haven't collected the food yet, and tells everyone involved.
   * Food already collected can't be recalled by the system, so those receivers
   * (and volunteers carrying it) get an urgent alert instead.
   */
  async suspendBatchWith(client: Q, incidentId: string, actorUserId: string | null, reason: string) {
    const { rows: incRows } = await client.query<{ id: string; batch_id: string; reference: string; status: string; donor_user_id: string | null; listing_title: string }>(
      `SELECT id, batch_id, reference, status, donor_user_id, listing_title
       FROM food_safety_incidents WHERE id = $1 FOR UPDATE`,
      [incidentId],
    );
    const incident = incRows[0];
    if (!incident) throw new NotFoundException('Incident not found');
    if (['resolved', 'closed'].includes(incident.status)) {
      throw new BadRequestException('This incident is already resolved');
    }

    const { rows: paused } = await client.query<{ id: string; title: string }>(
      `UPDATE food_listings
       SET status = 'suspended'::listing_status, updated_at = NOW()
       WHERE batch_id = $1 AND status::text = ANY($2::text[])
       RETURNING id, title`,
      [incident.batch_id, PAUSABLE_LISTING_STATUSES],
    );

    const { rows: claims } = await client.query<{
      claim_id: string;
      listing_id: string;
      listing_title: string;
      claim_status: string;
      requested_quantity: string;
      receiver_user_id: string;
      pickup_id: string | null;
      pickup_status: string | null;
      volunteer_user_id: string | null;
    }>(
      `SELECT c.id AS claim_id, c.listing_id, fl.title AS listing_title, c.status AS claim_status,
              c.requested_quantity, c.receiver_user_id,
              p.id AS pickup_id, p.status AS pickup_status, p.volunteer_user_id
       FROM claims c
       JOIN food_listings fl ON fl.id = c.listing_id
       LEFT JOIN pickups p ON p.claim_id = c.id
       WHERE fl.batch_id = $1 AND c.status IN ('pending', 'accepted', 'completed')
       FOR UPDATE OF c`,
      [incident.batch_id],
    );

    const alerted = new Set<string>(); // receivers who have (or are being brought) the food
    let cancelled = 0;
    for (const c of claims) {
      const foodLeftDonor =
        c.claim_status === 'completed' || c.pickup_status === 'picked_up' || c.pickup_status === 'delivered';

      if (foodLeftDonor) {
        if (!alerted.has(c.receiver_user_id)) {
          alerted.add(c.receiver_user_id);
          await this.notify(client, c.receiver_user_id, 'food_safety_alert', 'Food Safety Alert',
            receiverAlertText(c.listing_title, c.listing_id), '/dashboard/receiver');
        }
        if (c.pickup_status === 'picked_up' && c.volunteer_user_id) {
          await this.notify(client, c.volunteer_user_id, 'food_safety_alert', 'Food Safety Alert: stop this delivery',
            `A food safety concern was reported about "${c.listing_title}" (ref ${shortRef(c.listing_id)}). ` +
              `Please do not hand this food over. Contact Provecho for what to do with it.`,
            '/dashboard/volunteer');
        }
        continue;
      }

      // Not collected yet: stop the request and the pickup, give the quantity back to the (paused) listing.
      cancelled += 1;
      await client.query(
        `UPDATE claims SET status = 'cancelled', rejection_reason = 'Paused for a food safety check', updated_at = NOW()
         WHERE id = $1`,
        [c.claim_id],
      );
      await client.query(
        `UPDATE inventory_reservations SET status = 'released', released_at = NOW()
         WHERE claim_id = $1 AND status IN ('active', 'confirmed')`,
        [c.claim_id],
      );
      await client.query(
        `UPDATE food_listings
         SET available_quantity = available_quantity + $2,
             reserved_quantity = GREATEST(0, reserved_quantity - $2),
             updated_at = NOW()
         WHERE id = $1`,
        [c.listing_id, c.requested_quantity],
      );
      if (c.pickup_id) {
        await client.query(
          `UPDATE pickups SET status = 'cancelled', updated_at = NOW()
           WHERE id = $1 AND status NOT IN ('delivered', 'no_show', 'cancelled')`,
          [c.pickup_id],
        );        await releaseFundAllocation(client, c.pickup_id, null, 'Pickup cancelled for a food safety check');
      }
      await this.notify(client, c.receiver_user_id, 'request_cancelled', 'Food request cancelled for a safety check',
        `Your request for "${c.listing_title}" was cancelled because the donation was paused for a food safety check. ` +
          `Please do not collect it.`,
        '/dashboard/receiver');
      if (c.volunteer_user_id) {
        await this.notify(client, c.volunteer_user_id, 'task_cancelled', 'Pickup cancelled',
          `The pickup of "${c.listing_title}" was cancelled because the donation was paused for a food safety check. ` +
            `Please do not collect it.`,
          '/dashboard/volunteer');
      }
    }

    for (const l of paused) {
      await client.query(
        `INSERT INTO listing_events (listing_id, actor_user_id, event_type, payload)
         VALUES ($1, $2, 'suspended', $3)`,
        [l.id, actorUserId, JSON.stringify({ incidentId, reason })],
      );
    }

    if (incident.donor_user_id) {
      await this.notify(client, incident.donor_user_id, 'food_safety_review', 'Donation paused for a safety check',
        `A food safety concern was reported about "${incident.listing_title}" (${incident.reference}). ` +
          `We have paused this batch while we look into it. This is not a finding against you. ` +
          `You can add your side from your dashboard.`,
        '/dashboard/donor');
    }

    await this.logAction(client, incidentId, actorUserId, 'batch_suspended', reason, {
      listingIds: paused.map((l) => l.id),
      cancelledRequests: cancelled,
    });
    const status: IncidentStatus = alerted.size > 0 ? 'receivers_notified' : 'batch_suspended';
    if (alerted.size > 0) {
      await this.logAction(client, incidentId, actorUserId, 'receivers_notified', null, {
        receiverUserIds: [...alerted],
        count: alerted.size,
      });
    }
    // Never move an incident backwards (e.g. from under_investigation) when an admin re-runs this.
    await client.query(
      `UPDATE food_safety_incidents
       SET status = CASE WHEN status IN ('reported', 'batch_suspended') THEN $2 ELSE status END,
           auto_suspended = auto_suspended OR $3,
           affected_receivers_count = GREATEST(affected_receivers_count, $4),
           updated_at = NOW()
       WHERE id = $1`,
      [incidentId, status, actorUserId === null, alerted.size],
    );
    return { status, pausedListings: paused.length, cancelledRequests: cancelled, receiversAlerted: alerted.size };
  }

  // -------------------------------------------------------------------------
  // Reporter and donor views
  // -------------------------------------------------------------------------

  async listMine(userId: string) {
    const { rows } = await this.db.query(
      `SELECT id, reference, listing_id, listing_title, category, status, created_at, updated_at
       FROM food_safety_incidents WHERE reporter_user_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
    return rows;
  }

  /** What a donor sees about reports on their food: no reporter identity or free text. */
  async listForDonor(userId: string) {
    const { rows } = await this.db.query(
      `SELECT id, reference, listing_id, listing_title, category, status, donor_response, donor_responded_at,
              created_at, updated_at
       FROM food_safety_incidents WHERE donor_user_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
    const { rows: user } = await this.db.query<{ posting_restricted_at: string | null; posting_restriction_reason: string | null }>(
      `SELECT posting_restricted_at, posting_restriction_reason FROM users WHERE id = $1`,
      [userId],
    );
    return {
      incidents: rows,
      postingRestricted: Boolean(user[0]?.posting_restricted_at),
      postingRestrictionReason: user[0]?.posting_restriction_reason ?? null,
    };
  }

  async donorRespond(userId: string, incidentId: string, response: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{ donor_user_id: string | null; status: string }>(
        `SELECT donor_user_id, status FROM food_safety_incidents WHERE id = $1 FOR UPDATE`,
        [incidentId],
      );
      if (!rows[0] || rows[0].donor_user_id !== userId) throw new NotFoundException('Incident not found');
      if (rows[0].status === 'closed') throw new BadRequestException('This incident is closed');
      await client.query(
        `UPDATE food_safety_incidents SET donor_response = $2, donor_responded_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [incidentId, response],
      );
      await this.logAction(client, incidentId, userId, 'donor_response', response);
      await this.notifyAdmins(client, 'Donor replied to a food safety report',
        'A donor added their explanation to a food safety report.', `/dashboard/admin?incident=${incidentId}`);
      return { ok: true };
    });
  }

  // -------------------------------------------------------------------------
  // Admin
  // -------------------------------------------------------------------------

  async adminList(status?: string) {
    const { rows } = await this.db.query(
      `SELECT i.id, i.reference, i.listing_id, i.batch_id, i.listing_title, i.donor_display_name, i.category,
              i.severity, i.status, i.auto_suspended, i.affected_receivers_count, i.created_at, i.updated_at,
              (u.posting_restricted_at IS NOT NULL) AS donor_posting_restricted
       FROM food_safety_incidents i
       LEFT JOIN users u ON u.id = i.donor_user_id
       WHERE ($1::text IS NULL OR i.status = $1)
       ORDER BY (i.status IN ('resolved', 'closed')),
                CASE i.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
                i.created_at DESC
       LIMIT 200`,
      [status ?? null],
    );
    return rows;
  }

  async adminGet(incidentId: string) {
    const { rows } = await this.db.query(
      `SELECT i.*, r.full_name AS reporter_name, r.email AS reporter_email,
              d.full_name AS donor_name, d.email AS donor_email,
              d.posting_restricted_at AS donor_posting_restricted_at,
              d.posting_restriction_reason AS donor_posting_restriction_reason
       FROM food_safety_incidents i
       LEFT JOIN users r ON r.id = i.reporter_user_id
       LEFT JOIN users d ON d.id = i.donor_user_id
       WHERE i.id = $1`,
      [incidentId],
    );
    if (!rows[0]) throw new NotFoundException('Incident not found');
    const incident = rows[0];

    const { rows: actions } = await this.db.query(
      `SELECT a.id, a.action, a.notes, a.metadata, a.created_at, u.full_name AS actor_name
       FROM food_safety_incident_actions a LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.incident_id = $1 ORDER BY a.created_at`,
      [incidentId],
    );
    // Live traceability for the whole batch (the snapshot keeps the state at report time).
    const { rows: listings } = await this.db.query(
      `SELECT fl.id, fl.title, fl.status, fl.total_quantity, fl.available_quantity, fl.reserved_quantity,
              fl.collected_quantity, fl.quantity_unit, fl.prepared_at, fl.safe_until, fl.created_at,
              fs.storage_method, fs.temperature_celsius, fs.allergens, fs.packaging_condition
       FROM food_listings fl LEFT JOIN food_safety_details fs ON fs.listing_id = fl.id
       WHERE fl.batch_id = $1 ORDER BY fl.created_at`,
      [incident.batch_id],
    );
    const { rows: handovers } = await this.db.query(
      `SELECT c.id AS claim_id, c.listing_id, c.status AS claim_status, c.requested_quantity,
              o.name AS receiver_org_name, ru.full_name AS receiver_contact, ru.email AS receiver_email,
              c.created_at AS requested_at, c.accepted_at, c.completed_at,
              p.status AS pickup_status, p.is_direct_collection, p.picked_up_at, p.delivered_at,
              vu.full_name AS volunteer_name, vu.email AS volunteer_email
       FROM claims c
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       JOIN users ru ON ru.id = c.receiver_user_id
       LEFT JOIN pickups p ON p.claim_id = c.id
       LEFT JOIN users vu ON vu.id = p.volunteer_user_id
       WHERE fl.batch_id = $1 ORDER BY c.created_at`,
      [incident.batch_id],
    );
    const { rows: related } = await this.db.query(
      `SELECT id, reference, listing_title, category, status, created_at
       FROM food_safety_incidents
       WHERE id <> $1 AND (batch_id = $2 OR ($3::uuid IS NOT NULL AND donor_user_id = $3))
       ORDER BY created_at DESC LIMIT 20`,
      [incidentId, incident.batch_id, incident.donor_user_id],
    );
    return { incident, actions, batch: { listings, handovers }, relatedIncidents: related };
  }

  async adminUpdate(
    adminUserId: string,
    incidentId: string,
    dto: {
      status?: IncidentStatus;
      notes?: string;
      authorityName?: string;
      authorityReference?: string;
      findings?: string;
      resolution?: string;
    },
  ) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{ status: string }>(
        `SELECT status FROM food_safety_incidents WHERE id = $1 FOR UPDATE`,
        [incidentId],
      );
      if (!rows[0]) throw new NotFoundException('Incident not found');
      const current = rows[0].status;
      if (current === 'closed') throw new BadRequestException('This incident is closed');

      const next = dto.status;
      if (next === 'batch_suspended' || next === 'receivers_notified') {
        throw new BadRequestException('Use "Suspend batch" to pause the batch and alert receivers');
      }
      if (next === 'escalated_to_authorities' && (!dto.authorityName?.trim() || !dto.authorityReference?.trim())) {
        // We never mark an incident as escalated unless the admin records who they told and the reference.
        throw new BadRequestException('Record the authority you contacted and their reference number');
      }
      if ((next === 'resolved' || next === 'closed') && !dto.resolution?.trim()) {
        throw new BadRequestException('Write down the outcome before resolving or closing');
      }
      if (!next && !dto.notes?.trim() && !dto.findings?.trim()) {
        throw new BadRequestException('Nothing to update');
      }

      await client.query(
        `UPDATE food_safety_incidents SET
           status = COALESCE($2, status),
           authority_name = CASE WHEN $2 = 'escalated_to_authorities' THEN $3 ELSE authority_name END,
           authority_reference = CASE WHEN $2 = 'escalated_to_authorities' THEN $4 ELSE authority_reference END,
           authority_notified_at = CASE WHEN $2 = 'escalated_to_authorities' THEN NOW() ELSE authority_notified_at END,
           findings = COALESCE($5, findings),
           resolution = COALESCE($6, resolution),
           updated_at = NOW()
         WHERE id = $1`,
        [
          incidentId,
          next ?? null,
          dto.authorityName?.trim() ?? null,
          dto.authorityReference?.trim() ?? null,
          dto.findings?.trim() || null,
          dto.resolution?.trim() || null,
        ],
      );
      await this.logAction(client, incidentId, adminUserId, next ? `status_${next}` : 'note', dto.notes ?? null, {
        from: current,
        to: next ?? current,
        ...(dto.findings ? { findings: dto.findings } : {}),
        ...(dto.resolution ? { resolution: dto.resolution } : {}),
        ...(next === 'escalated_to_authorities'
          ? { authorityName: dto.authorityName, authorityReference: dto.authorityReference }
          : {}),
      });
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'food_safety_incident_updated', 'food_safety_incidents', $2, $3)`,
        [adminUserId, incidentId, JSON.stringify({ from: current, to: next ?? current })],
      );
      return { id: incidentId, status: next ?? current };
    });
  }

  /** Stop (or allow again) a donor publishing new donations. Never a permanent ban. */
  async setPostingRestriction(
    adminUserId: string,
    donorUserId: string,
    restricted: boolean,
    reason: string | undefined,
    incidentId?: string,
  ) {
    if (restricted && !reason?.trim()) throw new BadRequestException('Give a reason for the restriction');
    if (donorUserId === adminUserId) throw new ForbiddenException('You cannot restrict yourself');
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE users SET
           posting_restricted_at = CASE WHEN $2 THEN COALESCE(posting_restricted_at, NOW()) ELSE NULL END,
           posting_restriction_reason = CASE WHEN $2 THEN $3 ELSE NULL END,
           posting_restricted_by = CASE WHEN $2 THEN $4::uuid ELSE NULL END,
           updated_at = NOW()
         WHERE id = $1
         RETURNING id, posting_restricted_at`,
        [donorUserId, restricted, reason?.trim() ?? null, adminUserId],
      );
      if (!rows[0]) throw new NotFoundException('User not found');
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, $2, 'users', $3, $4)`,
        [
          adminUserId,
          restricted ? 'donor_posting_restricted' : 'donor_posting_reinstated',
          donorUserId,
          JSON.stringify({ reason: reason ?? null, incidentId: incidentId ?? null }),
        ],
      );
      if (incidentId) {
        await this.logAction(client, incidentId, adminUserId, restricted ? 'donor_restricted' : 'donor_reinstated', reason ?? null);
      }
      await this.notify(
        client,
        donorUserId,
        'verification_update',
        restricted ? 'New donations paused' : 'You can donate again',
        restricted
          ? `While a food safety report is reviewed, you can't publish new donations. Reason: ${reason?.trim()}. ` +
              `You can add your explanation from your dashboard.`
          : 'The review is finished and you can publish new donations again.',
        '/dashboard/donor',
      );
      return { userId: donorUserId, postingRestricted: restricted };
    });
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private async logAction(
    client: Q,
    incidentId: string,
    actorUserId: string | null,
    action: string,
    notes: string | null,
    metadata: Record<string, unknown> = {},
  ) {
    await client.query(
      // clock_timestamp(), not NOW(): several steps in one transaction must keep their order.
      `INSERT INTO food_safety_incident_actions (incident_id, actor_user_id, action, notes, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, clock_timestamp())`,
      [incidentId, actorUserId, action, notes, JSON.stringify(metadata)],
    );
  }

  private async notify(client: Q, userId: string, type: string, title: string, body: string, actionUrl: string) {
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, action_url) VALUES ($1, $2, $3, $4, $5)`,
      [userId, type, title, body, actionUrl],
    );
  }

  private async notifyAdmins(client: Q, title: string, body: string, actionUrl: string) {
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, action_url)
       SELECT id, 'food_safety_admin', $1, $2, $3 FROM users
       WHERE role = 'admin' AND is_active AND NOT is_suspended`,
      [title, body, actionUrl],
    );
  }
}
