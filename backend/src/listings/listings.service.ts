import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { DonorsService } from '../donors/donors.service';
import { MatchingService } from '../matching/matching.module';
import { PushService } from '../notifications/push.service';
import { CURRENT_DECLARATION_VERSION, CreateListingDto, UpdateListingDto } from './listings.dto';
import { SearchFilters, buildSearchWhere, orderBySql } from './search-filters';
import { LISTING_TRANSPORT_COST_SQL } from '../costs/cost-rules';

/**
 * A listing can be requested only while it is open, has food left, is inside its
 * safe-to-eat time and (if the donor set one) its pickup window hasn't closed.
 * Needs alias fl.
 */
export const CLAIMABLE_SQL = `(fl.status IN ('active', 'partially_claimed')
  AND fl.safe_until > NOW()
  AND fl.available_quantity > 0
  AND (fl.pickup_window_end IS NULL OR fl.pickup_window_end > NOW()))`;

/** Columns for listing cards (search and recommendations). Needs $1/$2 = lat/lng or null. */
const LISTING_CARD_COLUMNS = `         fl.id,
         fl.title,
         fl.description,
         fl.total_quantity,
         fl.available_quantity,
         fl.quantity_unit,
         fl.prepared_at,
         fl.safe_until,
         fl.city,
         fl.approximate_area,
         fl.image_urls,
         fl.dietary_tags,
         fl.status,
         fl.is_demo,
         fl.created_at,
         fc.slug AS category_slug,
         fc.name_en AS category_name,
         fsd.storage_method,
         fsd.allergens,
         fsd.packaging_condition,
         CASE WHEN dp.is_public THEN dp.id END AS donor_profile_id,
         CASE WHEN dp.is_public THEN COALESCE(dp.display_name, o.name)
              WHEN o.verification_status = 'verified' THEN o.name END AS donor_org_name,
         dp.donor_category,
         COALESCE(o.verification_status = 'verified', FALSE) AS donor_verified,
         (SELECT ROUND(AVG(r.overall)::numeric, 1) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))::float AS donor_rating,
         (SELECT COUNT(*) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))::int AS donor_review_count,
         o.verification_status AS donor_verification_status,
         fl.food_form, fl.packing_style, fl.diet_type, fl.servings_estimate,
         fl.pickup_window_start, fl.pickup_window_end,
         ${CLAIMABLE_SQL} AS is_claimable,
         ROUND(ST_Y(fl.location::geometry)::numeric, 2) AS approx_lat,
         ROUND(ST_X(fl.location::geometry)::numeric, 2) AS approx_lng,
         CASE WHEN $1::double precision IS NOT NULL AND $2::double precision IS NOT NULL
           THEN ROUND((ST_Distance(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000.0)::numeric, 1)
           ELSE NULL
         END AS distance_km,
         -- Estimated two-wheeler fuel for a round trip from the searcher's point (spec Part 9). An estimate only.
         CASE WHEN $1::double precision IS NOT NULL AND $2::double precision IS NOT NULL
           THEN ${LISTING_TRANSPORT_COST_SQL}::float
           ELSE NULL
         END AS est_transport_cost`;

@Injectable()
export class ListingsService {
  /** How many top-ranked receivers get a "new food nearby" alert per listing. */
  static readonly MAX_MATCH_ALERTS = 20;
  private readonly logger = new Logger(ListingsService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly matching: MatchingService,
    private readonly push: PushService,
  ) {}

  async getCategories() {
    const { rows } = await this.db.query(
      `SELECT id, slug, name_en, name_kn, name_hi, icon_name, default_shelf_life_hours
       FROM food_categories WHERE is_active = TRUE ORDER BY name_en`,
    );
    return rows;
  }

  /**
   * Public & Receiver search with combined filters, sorting and paging.
   * Pickup instructions are also withheld; receivers see them once their claim is accepted.
   * NEVER returns exact_pickup_address; only returns approximate_area and rounded coordinates.
   */
  async searchNearby(params: SearchFilters) {
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(50, Math.max(1, Math.floor(params.limit ?? 12)));
    const offset = (page - 1) * limit;
    const { where, args, hasCoords } = buildSearchWhere(params);
    const whereSql = [CLAIMABLE_SQL, ...where].join('\n         AND ');
    const from = `FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       LEFT JOIN organizations o ON o.id = fl.organization_id
       LEFT JOIN donor_profiles dp ON dp.user_id = fl.donor_user_id`;

    const [{ rows }, { rows: countRows }] = await Promise.all([
      this.db.query(
        `SELECT
${LISTING_CARD_COLUMNS}
       ${from}
       WHERE ${whereSql}
       ORDER BY ${orderBySql(params.sort, hasCoords)}
       LIMIT ${limit} OFFSET ${offset}`,
        args,
      ),
      // $1/$2 (lat/lng) are always sent, so mention them even when no distance filter uses them.
      this.db.query(`SELECT COUNT(*)::int AS total ${from} WHERE ${whereSql} AND ($1::float8 IS NULL OR $2::float8 IS NULL OR TRUE)`, args),
    ]);

    return { items: rows, total: countRows[0].total, page, limit, sort: params.sort ?? 'expiring', has_location: hasCoords };
  }

  /** Search-box suggestions from food that can be requested right now. Never exact addresses. */
  async suggest(q: string) {
    const { rows } = await this.db.query(
      `WITH open AS (
         SELECT fl.title, fc.name_en, fl.approximate_area, CASE WHEN dp.is_public THEN dp.display_name END AS donor
         FROM food_listings fl
         JOIN food_categories fc ON fc.id = fl.category_id
         LEFT JOIN donor_profiles dp ON dp.user_id = fl.donor_user_id
         WHERE ${CLAIMABLE_SQL}
       )
       SELECT * FROM (
         SELECT DISTINCT 'food' AS kind, title AS label FROM open WHERE title ILIKE '%' || $1 || '%'
         UNION SELECT DISTINCT 'category', name_en FROM open WHERE name_en ILIKE '%' || $1 || '%'
         UNION SELECT DISTINCT 'donor', donor FROM open WHERE donor ILIKE '%' || $1 || '%'
         UNION SELECT DISTINCT 'area', approximate_area FROM open WHERE approximate_area ILIKE '%' || $1 || '%'
       ) s ORDER BY (lower(label) LIKE lower($1) || '%') DESC, label LIMIT 8`,
      [q],
    );
    return rows;
  }

  /**
   * Recommendations for a receiver, scored from their organisation's location,
   * pickup radius, daily capacity, accepted food and diets, and time left. Every
   * item says why it was picked. Nothing is hidden: the full list stays on Find Food.
   */
  async recommendFor(receiverUserId: string, limit = 6) {
    const { rows: prof } = await this.db.query(
      `SELECT o.verification_status, ST_Y(o.location::geometry) AS lat, ST_X(o.location::geometry) AS lng,
              COALESCE(rp.max_pickup_radius_km, 15)::float AS radius_km,
              COALESCE(rp.daily_capacity_portions, 50)::int AS capacity,
              COALESCE(rp.accepted_categories, '{}') AS accepted_categories,
              COALESCE(rp.dietary_restrictions, '{}') AS excluded_diets
       FROM organizations o LEFT JOIN receiver_profiles rp ON rp.user_id = o.owner_user_id
       WHERE o.owner_user_id = $1 LIMIT 1`,
      [receiverUserId],
    );
    const r: any = prof[0];
    if (!r) return { items: [], reason: 'no_organisation' };

    const { rows } = await this.db.query(
      `SELECT
${LISTING_CARD_COLUMNS}
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       LEFT JOIN organizations o ON o.id = fl.organization_id
       LEFT JOIN donor_profiles dp ON dp.user_id = fl.donor_user_id
       WHERE ${CLAIMABLE_SQL} AND NOT fl.is_demo
         AND ST_DWithin(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3)
         AND (cardinality($4::text[]) = 0 OR fc.slug = ANY($4::text[]))
         AND (fl.diet_type IS NULL OR NOT (fl.diet_type = ANY($5::text[])))
         AND fl.safe_until > NOW() + INTERVAL '45 minutes'
         AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing_id = fl.id AND c.receiver_user_id = $6
                          AND c.status IN ('pending', 'accepted', 'completed'))
       LIMIT 60`,
      [r.lat, r.lng, r.radius_km * 1000, r.accepted_categories, r.excluded_diets, receiverUserId],
    );
    const scored = rows
      .map((l: any) => ({ ...l, ...scoreRecommendation(l, r) }))
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, limit);
    return { items: scored, reason: r.verification_status === 'verified' ? null : 'not_verified' };
  }

  async getPublicListingById(id: string) {
    const { rows } = await this.db.query(
      `SELECT
         fl.id, fl.title, fl.description, fl.total_quantity, fl.available_quantity,
         fl.reserved_quantity, fl.collected_quantity, fl.quantity_unit,
         fl.prepared_at, fl.safe_until, fl.city, fl.approximate_area,
         fl.image_urls, fl.dietary_tags, fl.status, fl.is_demo,
         fc.slug AS category_slug, fc.name_en AS category_name,
         fsd.storage_method, fsd.temperature_celsius, fsd.allergens,
         fsd.packaging_condition, fsd.donor_safety_confirmed, fsd.safety_notes,
         CASE WHEN dp.is_public THEN dp.id END AS donor_profile_id,
         CASE WHEN dp.is_public THEN COALESCE(dp.display_name, o.name)
              WHEN o.verification_status = 'verified' THEN o.name END AS donor_org_name,
         dp.donor_category,
         COALESCE(o.verification_status = 'verified', FALSE) AS donor_verified,
         (SELECT ROUND(AVG(r.overall)::numeric, 1) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))::float AS donor_rating,
         (SELECT COUNT(*) FROM ratings r WHERE r.rated_user_id = fl.donor_user_id AND r.status IN ('published', 'disputed'))::int AS donor_review_count,
         o.verification_status AS donor_verification_status,
         fl.food_form, fl.packing_style, fl.diet_type, fl.servings_estimate,
         fl.pickup_window_start, fl.pickup_window_end,
         ${CLAIMABLE_SQL} AS is_claimable
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       LEFT JOIN organizations o ON o.id = fl.organization_id
       LEFT JOIN donor_profiles dp ON dp.user_id = fl.donor_user_id
       WHERE fl.id = $1
         AND fl.status NOT IN ('draft', 'cancelled', 'removed')`,
      [id],
    );

    if (rows.length === 0) {
      throw new NotFoundException('Food listing not found');
    }
    return rows[0];
  }

  async createListing(donorUserId: string, dto: CreateListingDto) {
    if (new Date(dto.safeUntil) <= new Date(dto.preparedAt)) {
      throw new BadRequestException('Safe-to-eat deadline must be after preparation time');
    }
    if (!dto.isDraft && !dto.donorSafetyConfirmed) {
      throw new BadRequestException('Please confirm food safety guidelines before publishing');
    }
    if (!dto.isDraft) {
      if (new Date(dto.safeUntil).getTime() <= Date.now()) {
        throw new BadRequestException('The safe-to-eat time has already passed');
      }
      if (!dto.foodForm) throw new BadRequestException('Please say whether the food is cooked, raw or packaged');
      if (!dto.dietType) throw new BadRequestException('Please say whether the food is vegetarian or not');
    }
    checkPickupWindow(dto.pickupWindowStart, dto.pickupWindowEnd, dto.safeUntil);

    const listing = await this.db.withTransaction(async (client) => {
      // A donor under review after a food safety report can't publish new food (drafts are fine).
      const { rows: donorRows } = await client.query<{ posting_restricted_at: string | null }>(
        `SELECT posting_restricted_at FROM users WHERE id = $1`,
        [donorUserId],
      );
      if (!dto.isDraft && donorRows[0]?.posting_restricted_at) {
        throw new ForbiddenException(
          'New donations are paused on your account while a food safety report is reviewed. You can still save drafts.',
        );
      }
      if (!dto.isDraft) {
        await DonorsService.assertCanPublish(client, donorUserId);
      }

      let batchId: string | null = null;
      if (dto.sameBatchAsListingId) {
        const { rows: batchRows } = await client.query<{ batch_id: string; status: string }>(
          `SELECT batch_id, status FROM food_listings WHERE id = $1 AND donor_user_id = $2`,
          [dto.sameBatchAsListingId, donorUserId],
        );
        if (!batchRows[0]) throw new BadRequestException('That earlier donation was not found');
        if (batchRows[0].status === 'suspended') {
          throw new BadRequestException('That batch is paused for a food safety check');
        }
        batchId = batchRows[0].batch_id;
      }

      const orgRes = await client.query(
        `SELECT id FROM organizations WHERE owner_user_id = $1 LIMIT 1`,
        [donorUserId],
      );
      const organizationId = orgRes.rows[0]?.id ?? null;

      const status = dto.isDraft ? 'draft' : 'active';
      const { rows } = await client.query(
        `INSERT INTO food_listings (
          donor_user_id, organization_id, category_id, title, description,
          total_quantity, available_quantity, quantity_unit,
          prepared_at, safe_until, city, approximate_area, exact_pickup_address,
          pickup_instructions, location, image_urls, dietary_tags, status, batch_id,
          food_form, packing_style, diet_type, servings_estimate, pickup_window_start, pickup_window_end
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11, $12, $13,
          ST_SetSRID(ST_MakePoint($14, $15), 4326)::geography, $16, $17, $18::listing_status,
          COALESCE($19::uuid, uuid_generate_v4()),
          $20, $21, $22, $23, $24, $25
        )
        RETURNING id, title, available_quantity, quantity_unit, status, safe_until, approximate_area, batch_id`,
        [
          donorUserId,
          organizationId,
          dto.categoryId,
          dto.title,
          dto.description ?? null,
          dto.totalQuantity,
          dto.quantityUnit,
          dto.preparedAt,
          dto.safeUntil,
          dto.city,
          dto.approximateArea,
          dto.exactPickupAddress,
          dto.pickupInstructions ?? null,
          dto.longitude,
          dto.latitude,
          dto.imageUrls ?? [],
          mergeDietTags(dto.dietaryTags ?? [], dto.dietType),
          status,
          batchId,
          dto.foodForm ?? null,
          dto.packingStyle ?? null,
          dto.dietType ?? null,
          dto.servingsEstimate ?? null,
          dto.pickupWindowStart ?? null,
          dto.pickupWindowEnd ?? null,
        ],
      );

      const listing = rows[0];
      await client.query(
        `INSERT INTO food_safety_details (
          listing_id, storage_method, temperature_celsius, allergens,
          packaging_condition, donor_safety_confirmed, declaration_version, declared_at
        ) VALUES ($1, $2::storage_method, $3, $4, $5, $6, $7, CASE WHEN $6 THEN NOW() END)`,
        [
          listing.id,
          dto.storageMethod,
          dto.temperatureCelsius ?? null,
          dto.allergens ?? [],
          dto.packagingCondition,
          dto.donorSafetyConfirmed,
          dto.donorSafetyConfirmed ? dto.declarationVersion || CURRENT_DECLARATION_VERSION : null,
        ],
      );

      await client.query(
        `INSERT INTO listing_events (listing_id, actor_user_id, event_type, payload)
         VALUES ($1, $2, $3, $4)`,
        [listing.id, donorUserId, dto.isDraft ? 'draft_saved' : 'listed', JSON.stringify({ title: dto.title })],
      );

      return listing;
    });

    if (listing.status === 'active') {
      void this.alertMatchingReceivers(listing.id, listing.title, listing.approximate_area);
    }
    return listing;
  }

  /** Notifies the best-matching receivers that new food is available nearby. */
  async alertMatchingReceivers(listingId: string, title: string, area: string) {
    try {
      const matches = await this.matching.findEligibleReceivers(listingId);
      const receiverIds = matches.slice(0, ListingsService.MAX_MATCH_ALERTS).map((m) => m.receiverUserId);
      await this.push.notifyUsers(receiverIds, {
        type: 'new_nearby_food',
        title: 'New food available nearby',
        body: `"${title}" was just listed in ${area}.`,
        actionUrl: `/food/${listingId}`,
        category: 'nearby_food_alerts',
        metadata: { listingId },
      });
    } catch (err: any) {
      this.logger.warn(`Match alerts for listing ${listingId} failed: ${err?.message ?? err}`);
    }
  }

  async getDonorListings(donorUserId: string) {
    const { rows } = await this.db.query(
      `SELECT fl.*, fc.name_en AS category_name,
              fsd.allergens, fsd.storage_method, fsd.packaging_condition,
              ${CLAIMABLE_SQL} AS is_claimable,
              (SELECT COUNT(*) FROM claims c WHERE c.listing_id = fl.id AND c.status = 'completed')::int AS completed_requests,
              (SELECT COALESCE(SUM(c.requested_quantity), 0) FROM claims c
                 WHERE c.listing_id = fl.id AND c.status = 'completed')::float AS quantity_delivered
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       WHERE fl.donor_user_id = $1
       ORDER BY fl.created_at DESC
       LIMIT 200`,
      [donorUserId],
    );
    return rows;
  }

  /**
   * Edit a donation. Only open donations (draft, active, partly requested) can change,
   * and safety facts can only get stricter. Receivers with a live request are told.
   */
  async updateListing(donorUserId: string, listingId: string, dto: UpdateListingDto) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT fl.id, fl.title, fl.description, fl.pickup_instructions, fl.status, fl.safe_until, fl.prepared_at,
                fl.pickup_window_start, fl.pickup_window_end, fl.packing_style, fl.servings_estimate, fl.image_urls,
                fsd.allergens, fsd.packaging_condition
         FROM food_listings fl
         LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
         WHERE fl.id = $1 AND fl.donor_user_id = $2
         FOR UPDATE OF fl`,
        [listingId, donorUserId],
      );
      const cur = rows[0];
      if (!cur) throw new NotFoundException('Donation not found');
      if (!['draft', 'active', 'partially_claimed'].includes(cur.status)) {
        throw new BadRequestException('This donation can no longer be edited');
      }

      const changed: string[] = [];
      let safeUntil = new Date(cur.safe_until);
      if (dto.safeUntil) {
        const next = new Date(dto.safeUntil);
        if (next.getTime() > safeUntil.getTime()) {
          throw new BadRequestException('The safe-to-eat time can only be made earlier, not later');
        }
        if (next.getTime() <= new Date(cur.prepared_at).getTime()) {
          throw new BadRequestException('Safe-to-eat deadline must be after preparation time');
        }
        if (next.getTime() !== safeUntil.getTime()) changed.push('safe-to-eat time');
        safeUntil = next;
      }
      const start = dto.pickupWindowStart !== undefined ? dto.pickupWindowStart : cur.pickup_window_start;
      const end = dto.pickupWindowEnd !== undefined ? dto.pickupWindowEnd : cur.pickup_window_end;
      checkPickupWindow(start, end, safeUntil.toISOString());
      const time = (v: any) => (v ? new Date(v).getTime() : null);
      if (time(start) !== time(cur.pickup_window_start) || time(end) !== time(cur.pickup_window_end)) {
        changed.push('pickup time');
      }

      if (dto.allergens) {
        const before: string[] = cur.allergens ?? [];
        const removed = before.filter((a) => !dto.allergens!.includes(a));
        if (removed.length) {
          throw new BadRequestException(
            'Allergens can be added but not removed after publishing. If the listing is wrong, cancel it and post a new one.',
          );
        }
        if (new Set(dto.allergens).size !== before.length) changed.push('allergens');
      }
      const differs = (next: any, prev: any) => next !== undefined && (next || null) !== (prev || null);
      if (dto.title !== undefined && dto.title.trim() && dto.title.trim() !== cur.title) changed.push('name');
      if (differs(dto.description?.trim(), cur.description)) changed.push('description');
      if (differs(dto.pickupInstructions?.trim(), cur.pickup_instructions)) changed.push('pickup instructions');
      if (differs(dto.packingStyle, cur.packing_style) || differs(dto.packagingCondition, cur.packaging_condition)) {
        changed.push('packing');
      }
      if (differs(dto.servingsEstimate, cur.servings_estimate)) changed.push('servings');
      if (dto.imageUrls !== undefined && JSON.stringify(dto.imageUrls) !== JSON.stringify(cur.image_urls ?? [])) {
        changed.push('photos');
      }
      if (!changed.length) return this.getOwnListing(client, listingId);

      await client.query(
        `UPDATE food_listings SET
           title = COALESCE($2, title),
           description = CASE WHEN $3::boolean THEN $4 ELSE description END,
           pickup_instructions = CASE WHEN $5::boolean THEN $6 ELSE pickup_instructions END,
           pickup_window_start = $7,
           pickup_window_end = $8,
           safe_until = $9,
           packing_style = COALESCE($10, packing_style),
           servings_estimate = COALESCE($11, servings_estimate),
           image_urls = COALESCE($12, image_urls),
           updated_at = NOW()
         WHERE id = $1`,
        [
          listingId,
          dto.title?.trim() || null,
          dto.description !== undefined,
          dto.description?.trim() || null,
          dto.pickupInstructions !== undefined,
          dto.pickupInstructions?.trim() || null,
          start ?? null,
          end ?? null,
          safeUntil.toISOString(),
          dto.packingStyle ?? null,
          dto.servingsEstimate ?? null,
          dto.imageUrls ?? null,
        ],
      );
      if (dto.allergens || dto.packagingCondition !== undefined) {
        await client.query(
          `UPDATE food_safety_details SET
             allergens = COALESCE($2, allergens),
             packaging_condition = COALESCE($3, packaging_condition)
           WHERE listing_id = $1`,
          [listingId, dto.allergens ? Array.from(new Set(dto.allergens)) : null, dto.packagingCondition ?? null],
        );
      }
      await client.query(
        `INSERT INTO listing_events (listing_id, actor_user_id, event_type, payload)
         VALUES ($1, $2, 'edited', $3)`,
        [listingId, donorUserId, JSON.stringify({ changed })],
      );
      // Tell receivers with a live request what changed (not the new values: they open the listing for that).
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         SELECT DISTINCT c.receiver_user_id, 'listing_updated', 'A donation you requested was updated',
                'The donor changed the ' || $2::text || ' for "' || $3::text || '". Please check the details before pickup.',
                '/food/' || $1::text
         FROM claims c WHERE c.listing_id = $1::uuid AND c.status IN ('pending', 'accepted')`,
        [listingId, changed.join(', '), dto.title?.trim() || cur.title],
      );
      return this.getOwnListing(client, listingId);
    });
  }

  private async getOwnListing(client: { query: (q: string, a?: any[]) => Promise<{ rows: any[] }> }, id: string) {
    const { rows } = await client.query(
      `SELECT fl.*, fsd.allergens, fsd.packaging_condition, ${CLAIMABLE_SQL} AS is_claimable
       FROM food_listings fl LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id WHERE fl.id = $1`,
      [id],
    );
    return rows[0];
  }
}

/** The pickup window must be in order and finish by the safe-to-eat time. */
export function checkPickupWindow(start?: string | Date | null, end?: string | Date | null, safeUntil?: string) {
  const s = start ? new Date(start).getTime() : null;
  const e = end ? new Date(end).getTime() : null;
  if (s !== null && e !== null && e <= s) {
    throw new BadRequestException('The pickup window must end after it starts');
  }
  if (e !== null && safeUntil && e > new Date(safeUntil).getTime()) {
    throw new BadRequestException('Pickup must finish by the safe-to-eat time');
  }
}

/** Keep the older dietary_tags array in step with diet_type, so existing filters keep working. */
export function mergeDietTags(tags: string[], dietType?: string): string[] {
  const out = tags.filter((t) => !['vegetarian', 'vegan', 'non_vegetarian', 'contains_egg'].includes(t));
  if (dietType === 'vegan') out.push('vegan', 'vegetarian');
  else if (dietType) out.push(dietType);
  else out.push(...tags.filter((t) => t === 'vegetarian' || t === 'vegan'));
  return Array.from(new Set(out));
}

/**
 * Score one listing for a receiver (0-100) and explain it. Pure function so the
 * weights are easy to read and test:
 *   distance 35, enough time to collect 25, quantity fits capacity 20,
 *   preferred category 10, verified donor 10.
 */
export function scoreRecommendation(
  l: { distance_km: number | null; safe_until: string; available_quantity: number; quantity_unit: string; servings_estimate: number | null; donor_verified: boolean; category_slug: string },
  r: { radius_km: number; capacity: number; accepted_categories: string[] },
  now = Date.now(),
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const d = l.distance_km == null ? r.radius_km : Number(l.distance_km);
  score += 35 * Math.max(0, 1 - d / Math.max(1, r.radius_km));
  if (l.distance_km != null) reasons.push(`${Number(l.distance_km).toFixed(1)} km from your organisation`);

  const hours = (new Date(l.safe_until).getTime() - now) / 3_600_000;
  score += 25 * Math.min(1, Math.max(0, (hours - 0.75) / 3));
  if (hours >= 3) reasons.push(`Safe to eat for ${Math.floor(hours)}+ hours, time to collect`);
  else reasons.push(`Collect soon: safe for about ${Math.max(1, Math.round(hours * 60))} minutes`);

  const servings = l.servings_estimate ?? (l.quantity_unit === 'portions' ? Number(l.available_quantity) : null);
  if (servings != null) {
    const fit = servings <= r.capacity ? servings / r.capacity : r.capacity / servings;
    score += 20 * Math.max(0.2, fit);
    if (servings <= r.capacity) reasons.push(`${servings} servings fits your capacity of ${r.capacity} a day`);
    else reasons.push(`Larger than your daily capacity; you can request part of it`);
  } else {
    score += 10;
  }

  if (r.accepted_categories.length && r.accepted_categories.includes(l.category_slug)) {
    score += 10;
    reasons.push('A food type you said you accept');
  }
  if (l.donor_verified) {
    score += 10;
    reasons.push('Verified donor');
  }
  return { score: Math.round(score), reasons };
}
