import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { MatchingService } from '../matching/matching.module';
import { PushService } from '../notifications/push.service';
import { CreateListingDto } from './listings.dto';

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
   * Public & Receiver geospatial search.
   * Pickup instructions are also withheld; receivers see them once their claim is accepted.
   * NEVER returns exact_pickup_address; only returns approximate_area and rounded coordinates.
   */
  async searchNearby(params: {
    lat?: number;
    lng?: number;
    radiusKm?: number;
    city?: string;
    categorySlug?: string;
    query?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(50, Math.max(1, Math.floor(params.limit ?? 12)));
    const offset = (page - 1) * limit;
    const radiusMeters = (params.radiusKm ?? 25) * 1000;

    const hasCoords = typeof params.lat === 'number' && typeof params.lng === 'number';

    const { rows } = await this.db.query(
      `SELECT
         fl.id,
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
         o.name AS donor_org_name,
         o.verification_status AS donor_verification_status,
         ROUND(ST_Y(fl.location::geometry)::numeric, 2) AS approx_lat,
         ROUND(ST_X(fl.location::geometry)::numeric, 2) AS approx_lng,
         CASE WHEN $1::double precision IS NOT NULL AND $2::double precision IS NOT NULL
           THEN ROUND((ST_Distance(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000.0)::numeric, 1)
           ELSE NULL
         END AS distance_km
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       LEFT JOIN organizations o ON o.id = fl.organization_id
       WHERE fl.status IN ('active', 'partially_claimed')
         AND fl.safe_until > NOW()
         AND fl.available_quantity > 0
         AND ($3::text IS NULL OR LOWER(fl.city) = LOWER($3))
         AND ($4::text IS NULL OR fc.slug = $4)
         AND ($5::text IS NULL OR fl.title ILIKE '%' || $5 || '%' OR fl.description ILIKE '%' || $5 || '%')
         AND (
           $1::double precision IS NULL OR $2::double precision IS NULL OR
           ST_DWithin(fl.location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $6)
         )
       ORDER BY fl.safe_until ASC, fl.created_at DESC
       LIMIT $7 OFFSET $8`,
      [
        hasCoords ? params.lat : null,
        hasCoords ? params.lng : null,
        params.city || null,
        params.categorySlug || null,
        params.query || null,
        radiusMeters,
        limit,
        offset,
      ],
    );

    return { items: rows, page, limit };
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
         o.name AS donor_org_name, o.verification_status AS donor_verification_status
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       LEFT JOIN food_safety_details fsd ON fsd.listing_id = fl.id
       LEFT JOIN organizations o ON o.id = fl.organization_id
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
          pickup_instructions, location, image_urls, dietary_tags, status, batch_id
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11, $12, $13,
          ST_SetSRID(ST_MakePoint($14, $15), 4326)::geography, $16, $17, $18::listing_status,
          COALESCE($19::uuid, uuid_generate_v4())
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
          dto.dietaryTags ?? [],
          status,
          batchId,
        ],
      );

      const listing = rows[0];
      await client.query(
        `INSERT INTO food_safety_details (
          listing_id, storage_method, temperature_celsius, allergens,
          packaging_condition, donor_safety_confirmed
        ) VALUES ($1, $2::storage_method, $3, $4, $5, $6)`,
        [
          listing.id,
          dto.storageMethod,
          dto.temperatureCelsius ?? null,
          dto.allergens ?? [],
          dto.packagingCondition,
          dto.donorSafetyConfirmed,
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
      `SELECT fl.*, fc.name_en AS category_name
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       WHERE fl.donor_user_id = $1
       ORDER BY fl.created_at DESC`,
      [donorUserId],
    );
    return rows;
  }
}
