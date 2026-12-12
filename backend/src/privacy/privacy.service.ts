import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { ClaimsService } from '../claims/claims.module';
import { LogisticsService } from '../pickups/logistics.service';
import { applyRetention, RETENTION } from './retention-rules';
import { ConsentType, DELETE_CONFIRMATION, recordConsent } from './privacy-rules';

export { CONSENT_TYPES, ConsentType, DELETE_CONFIRMATION } from './privacy-rules';

@Injectable()
export class PrivacyService {
  constructor(
    private readonly db: DatabaseService,
    private readonly claims: ClaimsService,
    private readonly logistics: LogisticsService,
  ) {}

  // ---------------------------------------------------------------- consent

  async consents(userId: string) {
    const { rows } = await this.db.query(
      `SELECT id, consent_type, choice, document_version, created_at
       FROM consent_records WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [userId],
    );
    return rows;
  }

  recordConsent(userId: string, type: ConsentType, choice: string, version: string) {
    return recordConsent(this.db, userId, type, choice, version);
  }

  // ------------------------------------------------------------ data export

  /** Everything Provecho holds about the person, as one JSON document. */
  async exportMyData(userId: string) {
    const q = async (sql: string) => (await this.db.query(sql, [userId])).rows;
    const [profile] = await q(
      `SELECT id, email, full_name, phone_hint, role, preferred_language, avatar_url, created_at, updated_at,
              posting_restricted_at, posting_restriction_reason
       FROM users WHERE id = $1`,
    );
    if (!profile) throw new NotFoundException('Account not found');

    const data = {
      generated_at: new Date().toISOString(),
      about:
        'This file holds the personal data Provecho keeps about you. ' +
        'Locations are given as latitude/longitude. Food-safety reports about donations stay with Provecho ' +
        'even after an account is deleted, without your name.',
      profile,
      consents: await this.consents(userId),
      notification_preferences: await q(
        `SELECT in_app_enabled, push_enabled, (fcm_token IS NOT NULL) AS has_phone_push, email_enabled, nearby_food_alerts,
                claim_updates, pickup_reminders, updated_at
         FROM notification_preferences WHERE user_id = $1`,
      ),
      organizations: await q(
        `SELECT id, name, type, registration_number, fssai_number, description, city, state, approximate_area,
                exact_address, ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude,
                verification_status, verification_doc_urls, created_at, updated_at
         FROM organizations WHERE owner_user_id = $1`,
      ),
      verification_documents: await q(
        `SELECT id, kind, file_name, content_type, size_bytes, scan_status, scanned_at, created_at
         FROM verification_documents WHERE owner_user_id = $1 ORDER BY created_at`,
      ),
      donor_profile: await q(
        `SELECT donor_type, donor_category, donor_subtype, display_name, public_area, city, about, is_public,
                default_pickup_area, default_exact_address,
                ST_Y(default_location::geometry) AS latitude, ST_X(default_location::geometry) AS longitude,
                total_donations_count, total_portions_donated, created_at
         FROM donor_profiles WHERE user_id = $1`,
      ),
      receiver_profile: await q(
        `SELECT daily_capacity_portions, max_pickup_radius_km, accepted_categories, dietary_restrictions,
                has_own_transport, total_collections_count, created_at
         FROM receiver_profiles WHERE user_id = $1`,
      ),
      volunteer_profile: await q(
        `SELECT city, area_label, service_radius_km, vehicle_type, vehicle_details, is_available,
                verification_status, completed_tasks_count, total_distance_km,
                ST_Y(base_location::geometry) AS latitude, ST_X(base_location::geometry) AS longitude, created_at
         FROM volunteers WHERE user_id = $1`,
      ),
      donations: await q(
        `SELECT id, title, description, total_quantity, quantity_unit, status, city, approximate_area,
                exact_pickup_address, pickup_instructions, prepared_at, safe_until, created_at
         FROM food_listings WHERE donor_user_id = $1 ORDER BY created_at DESC`,
      ),
      requests: await q(
        `SELECT c.id, c.listing_id, fl.title AS food_title, c.requested_quantity, c.status, c.notes,
                c.delivery_mode, c.cost_arrangement, c.created_at
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         WHERE c.receiver_user_id = $1 ORDER BY c.created_at DESC`,
      ),
      deliveries_as_volunteer: await q(
        `SELECT id, status, distance_km, picked_up_at, delivered_at, reimbursement_amount, reimbursement_status, created_at
         FROM pickups WHERE volunteer_user_id = $1 ORDER BY created_at DESC`,
      ),
      reviews_written: await q(
        `SELECT id, listing_id, food_quality, freshness, packaging, quantity_accuracy, reliability, timeliness,
                communication, overall, comment, status, created_at
         FROM ratings WHERE rater_user_id = $1 ORDER BY created_at DESC`,
      ),
      reviews_received: await q(
        `SELECT id, listing_id, overall, comment, status, created_at
         FROM ratings WHERE rated_user_id = $1 AND status = 'published' ORDER BY created_at DESC`,
      ),
      reports_made: await q(
        `SELECT id, listing_id, reason, details, status, created_at FROM reports WHERE reporter_user_id = $1`,
      ),
      safety_reports_made: await q(
        `SELECT reference, listing_title, category, description, severity, status, created_at
         FROM food_safety_incidents WHERE reporter_user_id = $1 ORDER BY created_at DESC`,
      ),
      notifications: await q(
        `SELECT type, title, body, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`,
      ),
    };

    await this.db.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id) VALUES ($1, 'data_export', 'users', $1)`,
      [userId],
    );
    return data;
  }

  // -------------------------------------------------------- account deletion

  /** What would stop the account being deleted right now. */
  async deletionBlockers(userId: string, role: string) {
    const blockers: string[] = [];
    if (role === 'admin') {
      const { rows } = await this.db.query(
        `SELECT COUNT(*)::int AS n FROM users
         WHERE role = 'admin' AND id <> $1 AND deleted_at IS NULL AND NOT is_suspended`,
        [userId],
      );
      if (rows[0].n === 0) blockers.push('You are the only admin. Make someone else an admin first.');
    }
    const { rows: busy } = await this.db.query(
      `SELECT p.id, fl.title, p.status
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       WHERE p.status IN ('picked_up', 'disputed')
         AND (p.volunteer_user_id = $1 OR c.receiver_user_id = $1 OR fl.donor_user_id = $1)`,
      [userId],
    );
    for (const b of busy) {
      blockers.push(
        b.status === 'disputed'
          ? `"${b.title}" has an open delivery problem. An admin needs to settle it first.`
          : `"${b.title}" has been collected and is on its way. Finish the delivery first.`,
      );
    }
    return blockers;
  }

  async deleteMyAccount(user: { id: string; role: string }, confirmation: string) {
    if (confirmation.trim().toUpperCase() !== DELETE_CONFIRMATION) {
      throw new BadRequestException(`Type "${DELETE_CONFIRMATION}" to confirm.`);
    }
    const blockers = await this.deletionBlockers(user.id, user.role);
    if (blockers.length) throw new ConflictException({ message: blockers[0], blockers });

    // 1. Hand back tasks and close open requests through the normal flows, so
    //    quantities, volunteers and the delivery fund are all updated properly.
    const { rows: tasks } = await this.db.query(
      `SELECT id FROM pickups WHERE volunteer_user_id = $1 AND status IN ('volunteer_assigned', 'en_route')`,
      [user.id],
    );
    for (const t of tasks) await this.logistics.releaseTask(user.id, t.id, 'The volunteer closed their account');

    const { rows: myClaims } = await this.db.query(
      `SELECT id FROM claims WHERE receiver_user_id = $1 AND status IN ('pending', 'accepted')`,
      [user.id],
    );
    for (const c of myClaims) {
      await this.claims.rejectOrCancelClaim(user.id, c.id, 'cancelled', 'The receiver closed their account');
    }

    const { rows: theirClaims } = await this.db.query(
      `SELECT c.id FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
       WHERE fl.donor_user_id = $1 AND c.status IN ('pending', 'accepted')`,
      [user.id],
    );
    for (const c of theirClaims) {
      await this.claims.rejectOrCancelClaim(user.id, c.id, 'rejected', 'The donor closed their account');
    }

    // 2. Remove or blur the personal data itself.
    return this.db.withTransaction(async (client) => {
      const { rows: u } = await client.query(
        `SELECT auth_user_id, role FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [user.id],
      );
      if (!u[0]) throw new NotFoundException('Account not found');
      const authUserId = u[0].auth_user_id;

      const { rowCount: listingsClosed } = await client.query(
        `UPDATE food_listings SET status = 'cancelled', updated_at = NOW()
         WHERE donor_user_id = $1 AND status IN ('draft', 'active', 'partially_claimed', 'claimed')`,
        [user.id],
      );
      await client.query(
        `UPDATE food_listings
         SET exact_pickup_address = 'Removed (account deleted, area: ' || approximate_area || ')',
             location = ST_SnapToGrid(location::geometry, 0.01)::geography,
             pickup_instructions = NULL,
             address_redacted_at = NOW()
         WHERE donor_user_id = $1 AND address_redacted_at IS NULL`,
        [user.id],
      );
      await client.query(
        `UPDATE donor_profiles
         SET is_public = FALSE, about = NULL, default_exact_address = NULL, default_location = NULL, updated_at = NOW()
         WHERE user_id = $1`,
        [user.id],
      );
      // The organisation's name and licence numbers stay so food-safety records
      // can still be traced, but it can no longer be used and its address and
      // documents go.
      await client.query(
        `UPDATE organizations
         SET verification_status = 'suspended',
             exact_address = 'Removed (account deleted, area: ' || approximate_area || ')',
             location = ST_SnapToGrid(location::geometry, 0.01)::geography,
             verification_doc_urls = '{}',
             updated_at = NOW()
         WHERE owner_user_id = $1`,
        [user.id],
      );
      await client.query(`DELETE FROM verification_documents WHERE owner_user_id = $1`, [user.id]);
      await client.query(
        `UPDATE volunteers
         SET base_location = NULL, area_label = NULL, vehicle_details = NULL, is_available = FALSE, updated_at = NOW()
         WHERE user_id = $1`,
        [user.id],
      );
      // Review scores still count for the donor; the written comment goes.
      await client.query(`UPDATE ratings SET comment = NULL WHERE rater_user_id = $1`, [user.id]);
      await client.query(`DELETE FROM notifications WHERE user_id = $1`, [user.id]);
      await client.query(`DELETE FROM notification_preferences WHERE user_id = $1`, [user.id]);
      await client.query(`DELETE FROM event_notices WHERE organizer_user_id = $1`, [user.id]);
      await client.query(`DELETE FROM volunteer_task_declines WHERE volunteer_user_id = $1`, [user.id]);

      await client.query(
        `UPDATE users
         SET email = 'deleted-' || id || '@deleted.invalid',
             full_name = 'Deleted user',
             phone_hint = NULL,
             avatar_url = NULL,
             is_active = FALSE,
             deleted_at = NOW(),
             -- Detach the sign-in so the same email can register afresh.
             auth_user_id = uuid_generate_v4(),
             updated_at = NOW()
         WHERE id = $1`,
        [user.id],
      );
      // Remove the sign-in itself (email address) from Supabase Auth.
      const { rows: authTable } = await client.query(`SELECT to_regclass('auth.users') IS NOT NULL AS present`);
      if (authTable[0].present) {
        await client.query(`DELETE FROM auth.users WHERE id = $1`, [authUserId]);
      }
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'account_deleted', 'users', $1, $2)`,
        [
          user.id,
          JSON.stringify({
            role: u[0].role,
            tasks_handed_back: tasks.length,
            requests_cancelled: myClaims.length,
            requests_declined: theirClaims.length,
            listings_closed: listingsClosed ?? 0,
          }),
        ],
      );
      return {
        deleted: true,
        tasks_handed_back: tasks.length,
        requests_cancelled: myClaims.length + theirClaims.length,
        listings_closed: listingsClosed ?? 0,
      };
    });
  }

  // ------------------------------------------------------------- retention

  async runRetention(actorId: string | null) {
    return this.db.withTransaction(async (client) => {
      // Only one server instance runs the clean-up at a time.
      const { rows } = await client.query(`SELECT pg_try_advisory_xact_lock(70070) AS ok`);
      if (!rows[0].ok) return { skipped: true };
      const result = await applyRetention(client);
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, metadata)
         VALUES ($1, 'retention_cleanup', 'system', $2)`,
        [actorId, JSON.stringify(result)],
      );
      return result;
    });
  }

  async retentionOverview() {
    const { rows } = await this.db.query(
      `SELECT created_at, metadata, actor_user_id IS NULL AS automatic
       FROM audit_logs WHERE action = 'retention_cleanup' ORDER BY created_at DESC LIMIT 1`,
    );
    return { rules: RETENTION, last_run: rows[0] ?? null };
  }

  // ------------------------------------------------------------ admin views

  async auditLogs(filters: { action?: string; actorId?: string; before?: string; limit?: number }) {
    const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    const { rows } = await this.db.query(
      `SELECT a.id, a.action, a.target_table, a.target_id, a.metadata, a.created_at,
              a.actor_user_id, u.full_name AS actor_name, u.role AS actor_role
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE ($1::text IS NULL OR a.action = $1)
         AND ($2::uuid IS NULL OR a.actor_user_id = $2)
         AND ($3::timestamptz IS NULL OR a.created_at < $3)
       ORDER BY a.created_at DESC
       LIMIT $4`,
      [filters.action ?? null, filters.actorId ?? null, filters.before ?? null, limit],
    );
    const { rows: actions } = await this.db.query(
      `SELECT action, COUNT(*)::int AS count FROM audit_logs GROUP BY action ORDER BY action`,
    );
    return { entries: rows, actions };
  }

  /**
   * Patterns worth an admin's look. Each rule is a plain query over data the
   * site already has; nothing is blocked automatically here.
   */
  async securityAlerts() {
    const alerts: Array<{ kind: string; severity: 'high' | 'medium'; title: string; detail: string; at: string | null }> = [];

    const { rows: codes } = await this.db.query(
      `SELECT p.id, fl.title, p.pickup_code_attempts, p.delivery_code_attempts, p.updated_at
       FROM pickups p JOIN claims c ON c.id = p.claim_id JOIN food_listings fl ON fl.id = c.listing_id
       WHERE (p.pickup_code_attempts >= 3 OR p.delivery_code_attempts >= 3)
         AND p.updated_at > NOW() - INTERVAL '7 days'
       ORDER BY p.updated_at DESC LIMIT 20`,
    );
    for (const r of codes) {
      alerts.push({
        kind: 'handover_code_guessing',
        severity: 'high',
        title: `Several wrong handover codes for "${r.title}"`,
        detail: `${r.pickup_code_attempts} wrong pickup code(s), ${r.delivery_code_attempts} wrong delivery code(s). Check the volunteer is who they say they are.`,
        at: r.updated_at,
      });
    }

    const { rows: cancels } = await this.db.query(
      `SELECT u.full_name, COUNT(*)::int AS n, MAX(c.updated_at) AS at
       FROM claims c JOIN users u ON u.id = c.receiver_user_id
       WHERE c.status = 'cancelled' AND c.updated_at > NOW() - INTERVAL '7 days' AND u.deleted_at IS NULL
       GROUP BY u.id, u.full_name HAVING COUNT(*) >= 5
       ORDER BY n DESC LIMIT 20`,
    );
    for (const r of cancels) {
      alerts.push({
        kind: 'many_cancelled_requests',
        severity: 'medium',
        title: `${r.full_name} cancelled ${r.n} requests this week`,
        detail: 'Lots of cancelled requests can hold food back from other receivers.',
        at: r.at,
      });
    }

    const { rows: reported } = await this.db.query(
      `SELECT u.full_name, COUNT(*)::int AS n, MAX(r.created_at) AS at
       FROM reports r JOIN users u ON u.id = r.reported_user_id
       WHERE r.status IN ('open', 'under_review') AND r.created_at > NOW() - INTERVAL '30 days'
       GROUP BY u.id, u.full_name HAVING COUNT(*) >= 2
       ORDER BY n DESC LIMIT 20`,
    );
    for (const r of reported) {
      alerts.push({
        kind: 'repeatedly_reported',
        severity: 'medium',
        title: `${r.full_name} was reported ${r.n} times this month`,
        detail: 'Look at the open reports before they act again.',
        at: r.at,
      });
    }

    const { rows: incidents } = await this.db.query(
      `SELECT donor_display_name, COUNT(*)::int AS n, MAX(created_at) AS at
       FROM food_safety_incidents
       WHERE status NOT IN ('resolved', 'closed') AND donor_user_id IS NOT NULL
       GROUP BY donor_user_id, donor_display_name HAVING COUNT(*) >= 2
       ORDER BY n DESC LIMIT 20`,
    );
    for (const r of incidents) {
      alerts.push({
        kind: 'repeat_safety_reports',
        severity: 'high',
        title: `${r.donor_display_name ?? 'A donor'} has ${r.n} open food safety reports`,
        detail: 'See Food safety incidents.',
        at: r.at,
      });
    }

    const { rows: disputes } = await this.db.query(
      `SELECT fl.title, p.disputed_at
       FROM pickups p JOIN claims c ON c.id = p.claim_id JOIN food_listings fl ON fl.id = c.listing_id
       WHERE p.status = 'disputed' AND p.disputed_at < NOW() - INTERVAL '24 hours'
       ORDER BY p.disputed_at LIMIT 20`,
    );
    for (const r of disputes) {
      alerts.push({
        kind: 'old_delivery_problem',
        severity: 'medium',
        title: `Delivery problem for "${r.title}" open for over a day`,
        detail: 'Settle it under Deliveries and volunteers.',
        at: r.disputed_at,
      });
    }

    const { rows: admins } = await this.db.query(
      `SELECT u.full_name,
              CASE WHEN to_regclass('auth.mfa_factors') IS NULL THEN FALSE
                   ELSE EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = u.auth_user_id AND f.status = 'verified')
              END AS enrolled
       FROM users u WHERE u.role = 'admin' AND u.deleted_at IS NULL AND NOT u.is_suspended`,
    );
    for (const a of admins.filter((x) => !x.enrolled)) {
      alerts.push({
        kind: 'admin_without_two_step',
        severity: 'high',
        title: `${a.full_name} hasn't set up two-step sign-in`,
        detail: 'Admins can see addresses and suspend people. Set up an authenticator app under Account.',
        at: null,
      });
    }

    const { rows: suspensions } = await this.db.query(
      `SELECT COUNT(*)::int AS n, MAX(created_at) AS at FROM audit_logs
       WHERE action = 'suspend_user' AND created_at > NOW() - INTERVAL '24 hours'`,
    );
    if (suspensions[0].n >= 5) {
      alerts.push({
        kind: 'many_suspensions',
        severity: 'high',
        title: `${suspensions[0].n} accounts suspended in the last day`,
        detail: 'Check the audit log in case an admin account is being misused.',
        at: suspensions[0].at,
      });
    }

    const rank = { high: 0, medium: 1 };
    return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  }

  async listUsers(filters: { q?: string; role?: string; includeDeleted?: boolean }) {
    const { rows } = await this.db.query(
      `SELECT id, email, full_name, role, is_active, is_suspended, deleted_at, created_at
       FROM users
       WHERE ($1::text IS NULL OR full_name ILIKE '%' || $1 || '%' OR email ILIKE '%' || $1 || '%')
         AND ($2::text IS NULL OR role::text = $2)
         AND ($3::boolean OR deleted_at IS NULL)
       ORDER BY created_at DESC LIMIT 100`,
      [filters.q?.trim() || null, filters.role ?? null, Boolean(filters.includeDeleted)],
    );
    return rows;
  }
}

/** Runs the retention rules once a day in the server process. */
@Injectable()
export class RetentionJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RetentionJob.name);
  private timers: NodeJS.Timeout[] = [];

  constructor(private readonly privacy: PrivacyService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_RETENTION_JOB === 'true') return;
    const first = setTimeout(() => void this.tick(), 10 * 60_000);
    const daily = setInterval(() => void this.tick(), 24 * 60 * 60_000);
    first.unref();
    daily.unref();
    this.timers.push(first, daily);
  }

  onModuleDestroy() {
    for (const t of this.timers) clearTimeout(t);
  }

  async tick() {
    try {
      const result = await this.privacy.runRetention(null);
      this.logger.log(`Retention clean-up: ${JSON.stringify(result)}`);
    } catch (err: any) {
      this.logger.warn(`Retention clean-up failed: ${err?.message ?? err}`);
    }
  }
}
