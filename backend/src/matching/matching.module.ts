import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
  Injectable,
  Module,
  NotFoundException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';

export interface RankedReceiverMatch {
  receiverUserId: string;
  organizationId: string;
  organizationName: string;
  city: string;
  approximateArea: string;
  distanceKm: number;
  dailyCapacityPortions: number;
  urgencyScore: number;
  distanceScore: number;
  capacityScore: number;
  fairnessScore: number;
  totalScore: number;
}

@Injectable()
export class MatchingService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Weighted rule-based matching engine:
   * Score = (0.40 * Urgency) + (0.25 * Distance) + (0.20 * Capacity) + (0.15 * Fairness)
   * All factors normalized to 0-100.
   * Note: Matching score is NOT a food safety guarantee.
   */
  async findEligibleReceivers(listingId: string): Promise<RankedReceiverMatch[]> {
    const { rows: listingRows } = await this.db.query<{
      id: string;
      available_quantity: number;
      safe_until: Date;
      category_slug: string;
      dietary_tags: string[];
      location: string;
    }>(
      `SELECT fl.id, fl.available_quantity, fl.safe_until, fc.slug AS category_slug, fl.dietary_tags, fl.location
       FROM food_listings fl
       JOIN food_categories fc ON fc.id = fl.category_id
       WHERE fl.id = $1 AND fl.status IN ('active', 'partially_claimed') AND fl.safe_until > NOW()`,
      [listingId],
    );

    if (listingRows.length === 0) {
      throw new NotFoundException('Active listing not found for matching');
    }

    const listing = listingRows[0];
    const hoursRemaining = Math.max(0, (new Date(listing.safe_until).getTime() - Date.now()) / 3600000);

    // Must have at least 30 mins to collect before safe_until
    if (hoursRemaining < 0.5) {
      return [];
    }

    const { rows: candidates } = await this.db.query<{
      receiver_user_id: string;
      organization_id: string;
      organization_name: string;
      city: string;
      approximate_area: string;
      daily_capacity_portions: number;
      max_pickup_radius_km: number;
      last_received_at: Date | null;
      distance_km: number;
    }>(
      `SELECT
         rp.user_id AS receiver_user_id,
         o.id AS organization_id,
         o.name AS organization_name,
         o.city,
         o.approximate_area,
         rp.daily_capacity_portions,
         rp.max_pickup_radius_km,
         rp.last_received_at,
         ROUND((ST_Distance(o.location, $1::geography) / 1000.0)::numeric, 2)::double precision AS distance_km
       FROM receiver_profiles rp
       JOIN organizations o ON o.id = rp.organization_id
       JOIN users u ON u.id = rp.user_id
       WHERE o.verification_status = 'verified'
         AND u.is_suspended = FALSE
         AND rp.daily_capacity_portions >= LEAST($2, 10)
         AND ST_DWithin(o.location, $1::geography, rp.max_pickup_radius_km * 1000)
         AND (cardinality(rp.accepted_categories) = 0 OR $3 = ANY(rp.accepted_categories))`,
      [listing.location, Number(listing.available_quantity), listing.category_slug],
    );

    const urgencyScore = Math.max(0, Math.min(100, Math.round((1 - Math.min(hoursRemaining, 12) / 12) * 100)));

    return candidates
      .map((c) => {
        const maxRadius = Math.max(1, Number(c.max_pickup_radius_km));
        const distanceScore = Math.max(0, Math.min(100, Math.round((1 - c.distance_km / maxRadius) * 100)));
        const capacityRatio = Math.min(1, Number(c.daily_capacity_portions) / Math.max(1, Number(listing.available_quantity)));
        const capacityScore = Math.round(capacityRatio * 100);

        const hoursSinceLast = c.last_received_at
          ? (Date.now() - new Date(c.last_received_at).getTime()) / 3600000
          : 168; // 7 days default if never received
        const fairnessScore = Math.max(0, Math.min(100, Math.round((Math.min(hoursSinceLast, 168) / 168) * 100)));

        const totalScore = Number(
          (0.4 * urgencyScore + 0.25 * distanceScore + 0.2 * capacityScore + 0.15 * fairnessScore).toFixed(2),
        );

        return {
          receiverUserId: c.receiver_user_id,
          organizationId: c.organization_id,
          organizationName: c.organization_name,
          city: c.city,
          approximateArea: c.approximate_area,
          distanceKm: c.distance_km,
          dailyCapacityPortions: c.daily_capacity_portions,
          urgencyScore,
          distanceScore,
          capacityScore,
          fairnessScore,
          totalScore,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore);
  }
}

@ApiTags('matching')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('matching')
export class MatchingController {
  constructor(
    private readonly matchingService: MatchingService,
    private readonly db: DatabaseService,
  ) {}

  /** Ranked receivers for a listing. Only the listing's donor (or an admin) may see them. */
  @Get('listing/:listingId')
  @Roles('donor', 'admin')
  async getMatches(@Req() req: any, @Param('listingId', ParseUUIDPipe) listingId: string) {
    if (req.user.role !== 'admin') {
      const { rows } = await this.db.query<{ donor_user_id: string }>(
        `SELECT donor_user_id FROM food_listings WHERE id = $1`,
        [listingId],
      );
      if (rows.length === 0) throw new NotFoundException('Food listing not found');
      if (rows[0].donor_user_id !== req.user.id) throw new ForbiddenException('Not your listing');
    }
    return this.matchingService.findEligibleReceivers(listingId);
  }
}

@Module({
  controllers: [MatchingController],
  providers: [MatchingService],
  exports: [MatchingService],
})
export class MatchingModule {}
