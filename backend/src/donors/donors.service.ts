import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import {
  DONOR_CATEGORIES,
  DONOR_TRUST_SQL,
  DonorCategory,
  DonorTrust,
  MIN_ESTABLISHED_DONATIONS,
  UNVERIFIED_ACTIVE_LISTING_LIMIT,
  orgTypeFor,
} from './donor-categories';
import { BADGE_EXTRA_SQL, MIN_REVIEWS_FOR_ESTABLISHED_RATING, earnedBadges, ratingSummarySql } from '../reviews/review-rules';

export interface DonorOrganizationInput {
  name: string;
  registrationNumber?: string;
  fssaiNumber?: string;
  city: string;
  approximateArea: string;
  exactAddress: string;
  latitude: number;
  longitude: number;
}

export interface DonorProfileInput {
  category: DonorCategory;
  subtype?: string;
  displayName: string;
  publicArea: string;
  city: string;
  about?: string;
  isPublic?: boolean;
  organization?: DonorOrganizationInput;
}

/** Fields that are safe to show anyone. Never includes email, phone, exact address or coordinates. */
const PUBLIC_DONOR_FIELDS = `
  dp.id,
  dp.display_name,
  dp.donor_category,
  dp.donor_subtype,
  dp.public_area,
  dp.city,
  dp.about,
  dp.created_at AS member_since,
  (o.verification_status = 'verified') AS is_verified,
  o.verified_at`;

/** Completed-donation statistics for one donor user (alias: dp). */
const DONOR_STATS_SQL = `
  (SELECT COUNT(DISTINCT c.listing_id) FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
    WHERE fl.donor_user_id = dp.user_id AND c.status = 'completed' AND NOT fl.is_demo)::int AS completed_donations,
  (SELECT COALESCE(SUM(c.requested_quantity), 0) FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
    WHERE fl.donor_user_id = dp.user_id AND c.status = 'completed' AND fl.quantity_unit = 'portions' AND NOT fl.is_demo)::float AS meals_donated,
  (SELECT COUNT(*) FROM food_listings fl
    WHERE fl.donor_user_id = dp.user_id AND NOT fl.is_demo
      AND (fl.status IN ('completed', 'expired', 'cancelled', 'removed', 'suspended')
           OR EXISTS (SELECT 1 FROM claims c WHERE c.listing_id = fl.id AND c.status = 'completed')))::int AS finished_listings,
  ${ratingSummarySql('dp.user_id')} AS rating,
  ${BADGE_EXTRA_SQL}`;

@Injectable()
export class DonorsService {
  constructor(private readonly db: DatabaseService) {}

  /** The signed-in donor's own profile, organisation, trust level and limits. */
  async getMine(userId: string) {
    await this.db.query(`INSERT INTO donor_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [userId]);
    const { rows } = await this.db.query(
      `SELECT ${PUBLIC_DONOR_FIELDS},
              dp.is_public, dp.profile_completed_at,
              ${DONOR_TRUST_SQL} AS trust,
              ${DONOR_STATS_SQL},
              (SELECT COUNT(*) FROM food_listings fl WHERE fl.donor_user_id = dp.user_id
                 AND fl.status IN ('active', 'partially_claimed', 'claimed'))::int AS open_listings,
              CASE WHEN o.id IS NULL THEN NULL ELSE json_build_object(
                'id', o.id, 'name', o.name, 'type', o.type, 'registration_number', o.registration_number,
                'fssai_number', o.fssai_number, 'city', o.city, 'approximate_area', o.approximate_area,
                'exact_address', o.exact_address,
                'latitude', ST_Y(o.location::geometry), 'longitude', ST_X(o.location::geometry),
                'verification_status', o.verification_status, 'rejection_reason', o.rejection_reason,
                'verified_at', o.verified_at
              ) END AS organization
       FROM donor_profiles dp
       LEFT JOIN organizations o ON o.owner_user_id = dp.user_id
       WHERE dp.user_id = $1`,
      [userId],
    );
    const p: any = rows[0];
    return {
      ...p,
      active_listing_limit: p.trust === 'verified' ? null : UNVERIFIED_ACTIVE_LISTING_LIMIT,
      ...withBadges(p),
    };
  }

  /** Create or update the donor profile (and the donor's organisation, for businesses). */
  async saveMine(userId: string, input: DonorProfileInput) {
    const cat = DONOR_CATEGORIES[input.category];
    if (!cat) throw new BadRequestException('Unknown donor category');
    if (input.subtype && !(cat.subtypes as readonly string[]).includes(input.subtype)) {
      throw new BadRequestException(`That type doesn't belong to "${cat.label}"`);
    }
    const isHousehold = input.category === 'household';

    return this.db.withTransaction(async (client) => {
      await client.query(`INSERT INTO donor_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [userId]);
      const { rows: orgRows } = await client.query(
        `SELECT id, verification_status, name, type::text AS type, registration_number, fssai_number
         FROM organizations WHERE owner_user_id = $1 LIMIT 1 FOR UPDATE`,
        [userId],
      );
      let org = orgRows[0] as
        | { id: string; verification_status: string; name: string; type: string; registration_number: string | null; fssai_number: string | null }
        | undefined;

      if (!isHousehold && !org && !input.organization) {
        throw new BadRequestException('Please add your business details so we can verify them');
      }

      if (input.organization) {
        const o = input.organization;
        const type = orgTypeFor(input.category, input.subtype);
        if (!org) {
          const { rows } = await client.query(
            `INSERT INTO organizations (
               owner_user_id, name, type, registration_number, fssai_number, city,
               approximate_area, exact_address, location, verification_status
             ) VALUES ($1, $2, $3::org_type, $4, $5, $6, $7, $8,
               ST_SetSRID(ST_MakePoint($9, $10), 4326)::geography, 'pending')
             RETURNING id, verification_status`,
            [userId, o.name, type, o.registrationNumber || null, o.fssaiNumber || null, o.city, o.approximateArea, o.exactAddress, o.longitude, o.latitude],
          );
          org = { ...rows[0], name: o.name, type, registration_number: o.registrationNumber || null, fssai_number: o.fssaiNumber || null };
        } else {
          // Changing who the business is (name, type, licence numbers) sends a verified
          // organisation back for checking. Address changes alone don't.
          const identityChanged =
            org.name !== o.name ||
            org.type !== type ||
            (org.registration_number ?? null) !== (o.registrationNumber || null) ||
            (org.fssai_number ?? null) !== (o.fssaiNumber || null);
          const nextStatus =
            identityChanged && org.verification_status !== 'suspended' ? 'pending' : org.verification_status;
          await client.query(
            `UPDATE organizations SET
               name = $2, type = $3::org_type, registration_number = $4, fssai_number = $5,
               city = $6, approximate_area = $7, exact_address = $8,
               location = ST_SetSRID(ST_MakePoint($9, $10), 4326)::geography,
               verification_status = $11::verification_status,
               verified_at = CASE WHEN $11::text = 'verified' THEN verified_at ELSE NULL END,
               updated_at = NOW()
             WHERE id = $1`,
            [org.id, o.name, type, o.registrationNumber || null, o.fssaiNumber || null, o.city, o.approximateArea, o.exactAddress, o.longitude, o.latitude, nextStatus],
          );
        }
      }

      await client.query(
        `UPDATE donor_profiles SET
           donor_category = $2, donor_subtype = $3, display_name = $4, public_area = $5, city = $6,
           about = $7, is_public = $8, organization_id = $9,
           donor_type = $2,
           profile_completed_at = COALESCE(profile_completed_at, NOW()),
           updated_at = NOW()
         WHERE user_id = $1`,
        [
          userId,
          input.category,
          input.subtype || null,
          input.displayName.trim(),
          input.publicArea.trim(),
          input.city.trim(),
          input.about?.trim() || null,
          // Businesses are listed in the directory by default; households only if they opt in.
          input.isPublic ?? !isHousehold,
          org?.id ?? null,
        ],
      );

      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'donor_profile_saved', 'donor_profiles', $1, $2)`,
        [userId, JSON.stringify({ category: input.category, subtype: input.subtype ?? null, organization: Boolean(org) })],
      );
      return { ok: true };
    }).then(() => this.getMine(userId));
  }

  /** Public, searchable donor directory. Only donors who chose to be listed. */
  async directory(params: { q?: string; category?: string; verifiedOnly?: boolean; page?: number; limit?: number }) {
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(24, Math.max(1, Math.floor(params.limit ?? 12)));
    const where = `dp.is_public AND dp.profile_completed_at IS NOT NULL AND dp.display_name IS NOT NULL
      AND u.is_active AND NOT u.is_suspended
      AND ($1::text IS NULL OR dp.display_name ILIKE '%' || $1 || '%' OR dp.public_area ILIKE '%' || $1 || '%')
      AND ($2::text IS NULL OR dp.donor_category = $2)
      AND (NOT $3::boolean OR o.verification_status = 'verified')`;
    const args = [params.q || null, params.category || null, Boolean(params.verifiedOnly)];
    const [{ rows }, { rows: countRows }] = await Promise.all([
      this.db.query(
        `SELECT ${PUBLIC_DONOR_FIELDS}, ${DONOR_STATS_SQL}
         FROM donor_profiles dp
         JOIN users u ON u.id = dp.user_id
         LEFT JOIN organizations o ON o.owner_user_id = dp.user_id
         WHERE ${where}
         ORDER BY (o.verification_status = 'verified') DESC NULLS LAST, dp.display_name ASC
         LIMIT $4 OFFSET $5`,
        [...args, limit, (page - 1) * limit],
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS total FROM donor_profiles dp
         JOIN users u ON u.id = dp.user_id
         LEFT JOIN organizations o ON o.owner_user_id = dp.user_id
         WHERE ${where}`,
        args,
      ),
    ]);
    return {
      items: rows.map((r: any) => withBadges(withoutUserId(r))),
      total: countRows[0].total,
      page,
      limit,
    };
  }

  /** Public donor profile with impact statistics. 404 for donors who aren't listed publicly. */
  async getPublic(profileId: string) {
    const { rows } = await this.db.query(
      `SELECT ${PUBLIC_DONOR_FIELDS}, ${DONOR_STATS_SQL}, dp.user_id
       FROM donor_profiles dp
       JOIN users u ON u.id = dp.user_id
       LEFT JOIN organizations o ON o.owner_user_id = dp.user_id
       WHERE dp.id = $1 AND dp.is_public AND dp.profile_completed_at IS NOT NULL
         AND u.is_active AND NOT u.is_suspended`,
      [profileId],
    );
    const p: any = rows[0];
    if (!p) throw new NotFoundException('Donor not found');

    const [monthly, yearly, recent] = await Promise.all([
      this.db.query(
        `SELECT to_char(date_trunc('month', c.completed_at), 'YYYY-MM') AS month,
                COUNT(DISTINCT c.listing_id)::int AS donations,
                COALESCE(SUM(c.requested_quantity) FILTER (WHERE fl.quantity_unit = 'portions'), 0)::float AS meals
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         WHERE fl.donor_user_id = $1 AND c.status = 'completed' AND NOT fl.is_demo
           AND c.completed_at >= date_trunc('month', NOW()) - INTERVAL '11 months'
         GROUP BY 1 ORDER BY 1`,
        [p.user_id],
      ),
      this.db.query(
        `SELECT EXTRACT(YEAR FROM c.completed_at)::int AS year,
                COUNT(DISTINCT c.listing_id)::int AS donations,
                COALESCE(SUM(c.requested_quantity) FILTER (WHERE fl.quantity_unit = 'portions'), 0)::float AS meals
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         WHERE fl.donor_user_id = $1 AND c.status = 'completed' AND NOT fl.is_demo AND c.completed_at IS NOT NULL
         GROUP BY 1 ORDER BY 1 DESC LIMIT 5`,
        [p.user_id],
      ),
      // Recent contributions: what and when, never who received it.
      this.db.query(
        `SELECT fl.title, fc.name_en AS category_name, MAX(c.completed_at) AS completed_at,
                SUM(c.requested_quantity)::float AS quantity, fl.quantity_unit
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         JOIN food_categories fc ON fc.id = fl.category_id
         WHERE fl.donor_user_id = $1 AND c.status = 'completed' AND NOT fl.is_demo
         GROUP BY fl.id, fl.title, fc.name_en, fl.quantity_unit
         ORDER BY MAX(c.completed_at) DESC NULLS LAST LIMIT 10`,
        [p.user_id],
      ),
    ]);

    return {
      ...withBadges(withoutUserId(p)),
      is_established: p.completed_donations >= MIN_ESTABLISHED_DONATIONS,
      min_established_donations: MIN_ESTABLISHED_DONATIONS,
      monthly: fillMonths(monthly.rows as any),
      yearly: yearly.rows,
      recent_donations: recent.rows,
    };
  }

  /**
   * Contribution report / certificate data for a month (YYYY-MM) or year (YYYY).
   * Counts only food a receiver actually collected, never demo listings.
   */
  async report(userId: string, period: string) {
    const m = /^(\d{4})(?:-(\d{2}))?$/.exec(period);
    if (!m) throw new BadRequestException('Period must look like 2026 or 2026-11');
    const year = Number(m[1]);
    const month = m[2] ? Number(m[2]) : null;
    if (year < 2024 || year > 2100 || (month !== null && (month < 1 || month > 12))) {
      throw new BadRequestException('That period is out of range');
    }
    const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1));
    const end = new Date(Date.UTC(month ? year : year + 1, month ? month : 0, 1));
    if (start.getTime() > Date.now()) throw new BadRequestException('That period has not started yet');

    const { rows: prof } = await this.db.query(
      `SELECT ${PUBLIC_DONOR_FIELDS}, dp.profile_completed_at FROM donor_profiles dp
       LEFT JOIN organizations o ON o.owner_user_id = dp.user_id WHERE dp.user_id = $1`,
      [userId],
    );
    const p: any = prof[0];
    if (!p?.profile_completed_at) throw new BadRequestException('Finish your donor profile first');

    const window = [userId, start.toISOString(), end.toISOString()];
    const [totals, byCategory, rating] = await Promise.all([
      this.db.query(
        `SELECT COUNT(DISTINCT c.listing_id)::int AS donations,
                COUNT(DISTINCT c.receiver_org_id)::int AS receivers_helped,
                COALESCE(SUM(c.requested_quantity) FILTER (WHERE fl.quantity_unit = 'portions'), 0)::float AS meals,
                COALESCE(SUM(c.requested_quantity) FILTER (WHERE fl.quantity_unit = 'kg'), 0)::float AS kg
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         WHERE fl.donor_user_id = $1 AND c.status = 'completed' AND NOT fl.is_demo
           AND c.completed_at >= $2 AND c.completed_at < $3`,
        window,
      ),
      this.db.query(
        `SELECT fc.name_en AS category, COUNT(DISTINCT c.listing_id)::int AS donations
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id JOIN food_categories fc ON fc.id = fl.category_id
         WHERE fl.donor_user_id = $1 AND c.status = 'completed' AND NOT fl.is_demo
           AND c.completed_at >= $2 AND c.completed_at < $3
         GROUP BY fc.name_en ORDER BY 2 DESC`,
        window,
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count, ROUND(AVG(overall)::numeric, 2) AS average
         FROM ratings WHERE rated_user_id = $1 AND status IN ('published', 'disputed')
           AND created_at >= $2 AND created_at < $3`,
        window,
      ),
    ]);
    // Stable reference so a printed certificate can be matched to these figures.
    const ref = `PRV-${period.replace('-', '')}-${String(p.id).replace(/-/g, '').slice(0, 8).toUpperCase()}`;
    return {
      reference: ref,
      period,
      period_start: start.toISOString(),
      period_end: end.toISOString(),
      generated_at: new Date().toISOString(),
      donor: {
        display_name: p.display_name,
        donor_category: p.donor_category,
        donor_subtype: p.donor_subtype,
        city: p.city,
        is_verified: p.is_verified,
      },
      totals: totals.rows[0],
      by_category: byCategory.rows,
      rating: rating.rows[0],
    };
  }

  /** Throws if a donor may not publish another donation right now. Used by ListingsService. */
  static async assertCanPublish(
    client: { query: (sql: string, args?: any[]) => Promise<{ rows: any[] }> },
    userId: string,
  ): Promise<DonorTrust> {
    const { rows } = await client.query(
      `SELECT ${DONOR_TRUST_SQL} AS trust,
              (SELECT COUNT(*) FROM food_listings fl WHERE fl.donor_user_id = $1
                 AND fl.status IN ('active', 'partially_claimed', 'claimed'))::int AS open_listings
       FROM users u
       LEFT JOIN donor_profiles dp ON dp.user_id = u.id
       LEFT JOIN organizations o ON o.owner_user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );
    const trust: DonorTrust = rows[0]?.trust ?? 'profile_incomplete';
    if (trust === 'profile_incomplete') {
      throw new BadRequestException('Please finish your donor profile before publishing food. You can still save drafts.');
    }
    if (trust === 'not_verified') {
      throw new BadRequestException(
        'Your organisation could not be verified, so you can’t publish donations right now. Please update your details or contact Provecho.',
      );
    }
    if (trust !== 'verified' && rows[0].open_listings >= UNVERIFIED_ACTIVE_LISTING_LIMIT) {
      throw new BadRequestException(
        `Until your organisation is verified you can have up to ${UNVERIFIED_ACTIVE_LISTING_LIMIT} open donations at a time.`,
      );
    }
    return trust;
  }
}

/** Adds success rate, badges and the small-sample flag; drops the internal badge inputs. */
function withBadges<T extends Record<string, any>>(p: T) {
  const success_rate = successRate(p as any);
  const rating = p.rating ?? { count: 0, average: null, criteria: null };
  const badges = earnedBadges({
    donor_category: p.donor_category,
    is_verified: Boolean(p.is_verified),
    completed_donations: p.completed_donations ?? 0,
    meals_donated: p.meals_donated ?? 0,
    finished_listings: p.finished_listings ?? 0,
    success_rate,
    active_months_6: p.active_months_6 ?? 0,
    open_incidents_12m: p.open_incidents_12m ?? 0,
    rating,
  });
  const { active_months_6: _a, open_incidents_12m: _o, ...rest } = p;
  return {
    ...rest,
    success_rate,
    rating: { ...rating, is_established: rating.count >= MIN_REVIEWS_FOR_ESTABLISHED_RATING },
    badges,
  };
}

function withoutUserId<T extends Record<string, any>>(row: T) {
  const { user_id: _u, ...rest } = row;
  return rest;
}

/** Share of finished donations that reached a receiver. Null until there is something to measure. */
export function successRate(p: { completed_donations: number; finished_listings: number }): number | null {
  if (!p.finished_listings) return null;
  return Math.round((Math.min(p.completed_donations, p.finished_listings) / p.finished_listings) * 100);
}

/** Return the last 12 months in order, with zeroes for months without donations. */
export function fillMonths(rows: { month: string; donations: number; meals: number }[], now = new Date()) {
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const out: { month: string; donations: number; meals: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const r = byMonth.get(key);
    out.push({ month: key, donations: r?.donations ?? 0, meals: r?.meals ?? 0 });
  }
  return out;
}
