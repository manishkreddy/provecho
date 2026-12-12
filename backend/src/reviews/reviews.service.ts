import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { REVIEW_CRITERIA, REVIEW_WINDOW_DAYS } from './review-rules';

export type ReviewScores = Record<(typeof REVIEW_CRITERIA)[number]['dto'], number>;

export interface CreateReviewInput extends ReviewScores {
  claimId: string;
  comment?: string;
}

/** Public review fields. Never the receiver's name or any contact detail. */
const PUBLIC_REVIEW_FIELDS = `
  r.id, r.overall, r.comment, r.created_at, r.status,
  ${REVIEW_CRITERIA.map((c) => `r.${c.key}`).join(', ')},
  fl.title AS listing_title,
  ro.type::text AS receiver_type`;

@Injectable()
export class ReviewsService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * A receiver reviews a donation they collected. Checks, all on the server:
   * the request is theirs and completed, within the review window, their
   * organisation is verified, they aren't the donor, and nobody from their
   * organisation has reviewed this donation already.
   */
  async create(userId: string, input: CreateReviewInput) {
    for (const c of REVIEW_CRITERIA) {
      const v = input[c.dto];
      if (!Number.isInteger(v) || v < 1 || v > 5) throw new BadRequestException(`${c.label} must be a whole number from 1 to 5`);
    }
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT c.id, c.status, c.completed_at, c.receiver_user_id, c.receiver_org_id, c.listing_id,
                fl.donor_user_id, fl.title, fl.is_demo,
                o.verification_status AS org_status, o.owner_user_id AS org_owner
         FROM claims c
         JOIN food_listings fl ON fl.id = c.listing_id
         JOIN organizations o ON o.id = c.receiver_org_id
         WHERE c.id = $1
         FOR UPDATE OF c`,
        [input.claimId],
      );
      const c: any = rows[0];
      // Same answer for "doesn't exist" and "not yours", so ids can't be probed.
      if (!c || c.receiver_user_id !== userId) throw new NotFoundException('Request not found');
      if (c.status !== 'completed') throw new BadRequestException('You can review a donation once you have received it');
      if (c.is_demo) throw new BadRequestException('Demo donations cannot be reviewed');
      if (c.donor_user_id === userId || c.org_owner === c.donor_user_id) {
        throw new ForbiddenException('You cannot review your own donation');
      }
      if (c.org_status !== 'verified') throw new ForbiddenException('Only verified receiver organisations can leave reviews');
      const completedAt = c.completed_at ? new Date(c.completed_at).getTime() : 0;
      if (!completedAt || Date.now() - completedAt > REVIEW_WINDOW_DAYS * 86_400_000) {
        throw new BadRequestException(`Reviews can be left up to ${REVIEW_WINDOW_DAYS} days after receiving the food`);
      }

      const scores = REVIEW_CRITERIA.map((k) => input[k.dto]);
      const overall = scores.reduce((a, b) => a + b, 0) / scores.length;
      let inserted: any;
      try {
        const res = await client.query(
          `INSERT INTO ratings (claim_id, listing_id, receiver_org_id, rater_user_id, rated_user_id, score, comment,
             ${REVIEW_CRITERIA.map((k) => k.key).join(', ')})
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           RETURNING id, overall, created_at`,
          [c.id, c.listing_id, c.receiver_org_id, userId, c.donor_user_id, Math.round(overall), input.comment?.trim() || null, ...scores],
        );
        inserted = res.rows[0];
      } catch (err: any) {
        if (err?.code === '23505') throw new ConflictException('Your organisation has already reviewed this donation');
        throw err;
      }

      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         VALUES ($1::uuid, 'rating_received', 'New review', 'A receiver rated "' || $2::text || '" ' || $3::text || ' out of 5.', '/dashboard/donor')`,
        [c.donor_user_id, c.title, Number(inserted.overall).toFixed(1)],
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'review_created', 'ratings', $2, $3)`,
        [userId, inserted.id, JSON.stringify({ claim_id: c.id, overall: inserted.overall })],
      );
      return inserted;
    });
  }

  /** Public reviews of a public donor profile, newest first. Hidden reviews are left out. */
  async listForDonorProfile(profileId: string, page = 1, limit = 10) {
    const { rows: prof } = await this.db.query(
      `SELECT dp.user_id FROM donor_profiles dp JOIN users u ON u.id = dp.user_id
       WHERE dp.id = $1 AND dp.is_public AND dp.profile_completed_at IS NOT NULL AND u.is_active AND NOT u.is_suspended`,
      [profileId],
    );
    if (!prof[0]) throw new NotFoundException('Donor not found');
    return this.list(prof[0].user_id, ['published', 'disputed'], page, limit, false);
  }

  /** A donor's own reviews, including hidden ones and any dispute. */
  async listMine(donorUserId: string, page = 1, limit = 20) {
    return this.list(donorUserId, ['published', 'disputed', 'hidden'], page, limit, true);
  }

  private async list(donorUserId: string, statuses: string[], page: number, limit: number, withDisputes: boolean) {
    page = Math.max(1, Math.floor(page));
    limit = Math.min(20, Math.max(1, Math.floor(limit)));
    const disputeSql = withDisputes
      ? `, r.moderation_note,
         (SELECT json_build_object('id', d.id, 'status', d.status, 'reason', d.reason, 'resolution_note', d.resolution_note, 'created_at', d.created_at)
            FROM review_disputes d WHERE d.rating_id = r.id ORDER BY d.created_at DESC LIMIT 1) AS dispute`
      : '';
    const [{ rows }, { rows: cnt }] = await Promise.all([
      this.db.query(
        `SELECT ${PUBLIC_REVIEW_FIELDS}${disputeSql}
         FROM ratings r
         JOIN food_listings fl ON fl.id = r.listing_id
         LEFT JOIN organizations ro ON ro.id = r.receiver_org_id
         WHERE r.rated_user_id = $1 AND r.status = ANY($2::text[])
         ORDER BY r.created_at DESC LIMIT $3 OFFSET $4`,
        [donorUserId, statuses, limit, (page - 1) * limit],
      ),
      this.db.query(`SELECT COUNT(*)::int AS total FROM ratings r WHERE r.rated_user_id = $1 AND r.status = ANY($2::text[])`, [
        donorUserId,
        statuses,
      ]),
    ]);
    return { items: rows, total: cnt[0].total, page, limit };
  }

  /** The donor who was reviewed asks an admin to look at a review. */
  async dispute(donorUserId: string, ratingId: string, reason: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(`SELECT id, rated_user_id, status FROM ratings WHERE id = $1 FOR UPDATE`, [ratingId]);
      const r: any = rows[0];
      if (!r || r.rated_user_id !== donorUserId) throw new NotFoundException('Review not found');
      if (r.status === 'hidden') throw new BadRequestException('This review is already hidden');
      const { rows: prior } = await client.query(
        `SELECT status FROM review_disputes WHERE rating_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [ratingId],
      );
      if (prior[0]?.status === 'open') throw new ConflictException('This review is already being checked');
      if (prior[0]?.status === 'rejected') {
        throw new BadRequestException('An admin already checked this review and kept it. Contact Provecho if something new has come up.');
      }
      const { rows: ins } = await client.query(
        `INSERT INTO review_disputes (rating_id, raised_by, reason) VALUES ($1, $2, $3) RETURNING id, status, created_at`,
        [ratingId, donorUserId, reason.trim()],
      );
      await client.query(`UPDATE ratings SET status = 'disputed', updated_at = NOW() WHERE id = $1`, [ratingId]);
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         SELECT id, 'review_dispute', 'Review disputed', 'A donor disputed a review. Please check it.', '/dashboard/admin'
         FROM users WHERE role = 'admin' AND is_active AND NOT is_suspended`,
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'review_disputed', 'ratings', $2, $3)`,
        [donorUserId, ratingId, JSON.stringify({ dispute_id: ins[0].id })],
      );
      return ins[0];
    });
  }

  /** Admin queue of open disputes with both sides' text. */
  async openDisputes() {
    const { rows } = await this.db.query(
      `SELECT d.id, d.reason, d.created_at, d.rating_id,
              r.overall, r.comment, r.created_at AS review_created_at,
              ${REVIEW_CRITERIA.map((c) => `r.${c.key}`).join(', ')},
              fl.title AS listing_title,
              dp.display_name AS donor_name, ro.name AS receiver_org_name
       FROM review_disputes d
       JOIN ratings r ON r.id = d.rating_id
       JOIN food_listings fl ON fl.id = r.listing_id
       LEFT JOIN donor_profiles dp ON dp.user_id = r.rated_user_id
       LEFT JOIN organizations ro ON ro.id = r.receiver_org_id
       WHERE d.status = 'open'
       ORDER BY d.created_at ASC
       LIMIT 100`,
    );
    return rows;
  }

  /** upheld = the review is hidden and stops counting; rejected = it stays. */
  async resolveDispute(adminId: string, disputeId: string, decision: 'upheld' | 'rejected', note?: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE review_disputes SET status = $2, resolution_note = $3, resolved_by = $4, resolved_at = NOW()
         WHERE id = $1 AND status = 'open'
         RETURNING id, rating_id, raised_by, status`,
        [disputeId, decision, note?.trim() || null, adminId],
      );
      const d: any = rows[0];
      if (!d) throw new NotFoundException('Open dispute not found');
      await client.query(
        `UPDATE ratings SET status = $2, moderation_note = $3, moderated_by = $4, moderated_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [d.rating_id, decision === 'upheld' ? 'hidden' : 'published', note?.trim() || null, adminId],
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         VALUES ($1::uuid, 'review_dispute', 'Review dispute decided', $2::text, '/dashboard/donor')`,
        [
          d.raised_by,
          decision === 'upheld'
            ? 'We agreed with your dispute. The review is hidden and no longer counts towards your rating.'
            : 'We checked the review and kept it.' + (note?.trim() ? ` Note: ${note.trim()}` : ''),
        ],
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'review_dispute_resolved', 'review_disputes', $2, $3)`,
        [adminId, disputeId, JSON.stringify({ decision, rating_id: d.rating_id })],
      );
      return d;
    });
  }

  /** Admin hides or restores any review directly (e.g. abusive text). */
  async moderate(adminId: string, ratingId: string, status: 'hidden' | 'published', note?: string) {
    const { rows } = await this.db.query(
      `UPDATE ratings SET status = $2, moderation_note = $3, moderated_by = $4, moderated_at = NOW(), updated_at = NOW()
       WHERE id = $1 RETURNING id, status`,
      [ratingId, status, note?.trim() || null, adminId],
    );
    if (!rows[0]) throw new NotFoundException('Review not found');
    await this.db.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
       VALUES ($1, 'review_moderated', 'ratings', $2, $3)`,
      [adminId, ratingId, JSON.stringify({ status, note: note ?? null })],
    );
    return rows[0];
  }
}
