import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
  Injectable,
  Module,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { DELIVERY_MODES, DeliveryMode, notifyNearbyVolunteers } from '../pickups/logistics.service';
import { notifyUsers } from '../notifications/notify';
import { COST_AGREED_SQL, COST_ARRANGEMENTS, CostArrangement, OFFERED_ARRANGEMENTS } from '../costs/cost-rules';
import { recomputePickupEstimate, releaseFundAllocation } from '../costs/costs.service';

/** A receiver with no food through Provecho for this many days is flagged to donors as a fair-share pick. */
export const FAIR_SHARE_DAYS = 7;

class CreateClaimDto {
  @IsUUID()
  listingId!: string;

  @IsNumber()
  @Min(1)
  @Max(100000)
  requestedQuantity!: number;

  @IsString()
  @MaxLength(100)
  idempotencyKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  /** Collect it themselves (default) or ask for a volunteer to bring it. */
  @IsOptional()
  @IsIn(DELIVERY_MODES as unknown as string[])
  deliveryMode?: DeliveryMode;

  /** For volunteer delivery: who covers the estimated fuel and packaging. Defaults to the volunteer (nothing to pay). */
  @IsOptional()
  @IsIn(COST_ARRANGEMENTS as unknown as string[])
  costArrangement?: CostArrangement;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  donorSharePercent?: number;
}

class DecisionDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

@Injectable()
export class ClaimsService {
  constructor(private readonly db: DatabaseService) {}

  async createClaim(receiverUserId: string, dto: CreateClaimDto) {
    const { rows: orgRows } = await this.db.query<{ id: string; verification_status: string }>(
      `SELECT id, verification_status FROM organizations WHERE owner_user_id = $1 LIMIT 1`,
      [receiverUserId],
    );

    if (orgRows.length === 0) {
      throw new ForbiddenException('Please register your receiver organisation first');
    }
    if (orgRows[0].verification_status !== 'verified') {
      throw new ForbiddenException('Your organisation is not verified yet, so you can\'t request food. The Provecho team will check it soon.');
    }

    // Volunteer delivery: the NGO pays the agreed fuel estimate, or the donor sponsors the transport.
    if (dto.deliveryMode === 'volunteer' && dto.costArrangement && !(OFFERED_ARRANGEMENTS as readonly string[]).includes(dto.costArrangement)) {
      throw new BadRequestException('Choose whether your organisation pays the fuel or the donor sponsors the transport');
    }

    try {
      const { rows } = await this.db.query(
        `SELECT * FROM create_atomic_claim($1, $2, $3, $4, $5, $6, 30)`,
        [
          dto.listingId,
          receiverUserId,
          orgRows[0].id,
          dto.requestedQuantity,
          dto.idempotencyKey,
          dto.notes ?? null,
        ],
      );
      const claim: any = rows[0];
      if (claim?.claim_id && dto.deliveryMode) {
        const volunteer = dto.deliveryMode === 'volunteer';
        const arrangement = volunteer ? dto.costArrangement ?? 'receiver' : null;
        await this.db.query(
          `UPDATE claims SET delivery_mode = $3, cost_arrangement = $4, donor_share_percent = NULL
           WHERE id = $1 AND receiver_user_id = $2 AND status = 'pending'`,
          [claim.claim_id, receiverUserId, dto.deliveryMode, arrangement],
        );
      }
      if (claim?.claim_id) {
        // Tell the donor. The dedupe key means a retried request doesn't notify twice.
        // The request already exists, so a notification problem must never fail it.
        try {
          const { rows: info } = await this.db.query(
            `SELECT fl.donor_user_id, fl.title, fl.quantity_unit FROM claims c JOIN food_listings fl ON fl.id = c.listing_id WHERE c.id = $1`,
            [claim.claim_id],
          );
          if (info[0]) {
            await notifyUsers(
              this.db,
              [info[0].donor_user_id],
              'request_received',
              'New request for your food',
              `A verified organisation asked for ${dto.requestedQuantity} ${info[0].quantity_unit} of "${info[0].title}". Please accept or decline soon.`,
              '/dashboard/donor',
              `request:${claim.claim_id}`,
            );
          }
        } catch {
          /* the donor still sees the request on their dashboard */
        }
      }
      return claim ? { ...claim, delivery_mode: dto.deliveryMode ?? 'self_pickup' } : claim;
    } catch (err: any) {
      // P0001 = a message our own claim function raised on purpose (e.g. "exceeds available
      // quantity"). Anything else is an internal database error, which we don't echo back.
      if (err?.code === 'P0001' && typeof err.message === 'string') {
        throw new BadRequestException(err.message);
      }
      throw new BadRequestException('Unable to claim food right now. Please try again.');
    }
  }

  async getMyClaims(userId: string, role: string) {
    // Admins can request food for their own (verified) organisation, so they see their requests like a receiver.
    if (role === 'receiver' || role === 'admin') {
      const { rows } = await this.db.query(
        `SELECT
           c.*,
           fl.title AS listing_title,
           fl.quantity_unit,
           fl.approximate_area,
           fl.safe_until,
           CASE WHEN c.status IN ('accepted', 'completed') THEN fl.exact_pickup_address ELSE NULL END AS exact_pickup_address,
           CASE WHEN c.status IN ('accepted', 'completed') THEN fl.pickup_instructions ELSE NULL END AS pickup_instructions,
           -- Exact pickup point for the map, only once the address itself is shown.
           CASE WHEN c.status IN ('accepted', 'completed') AND fl.address_redacted_at IS NULL THEN ST_Y(fl.location::geometry) END AS pickup_lat,
           CASE WHEN c.status IN ('accepted', 'completed') AND fl.address_redacted_at IS NULL THEN ST_X(fl.location::geometry) END AS pickup_lng,
           CASE WHEN o.location IS NULL THEN NULL ELSE ST_Y(o.location::geometry) END AS own_lat,
           CASE WHEN o.location IS NULL THEN NULL ELSE ST_X(o.location::geometry) END AS own_lng,
           p.status AS pickup_status,
           p.id AS pickup_id,
           COALESCE(p.delivery_mode, c.delivery_mode) AS delivery_mode,
           p.volunteer_assigned_at, p.en_route_at, p.picked_up_at, p.delivered_at,
           p.distance_km::float AS trip_km, p.dispute_reason,
           COALESCE(p.cost_arrangement, c.cost_arrangement) AS cost_arrangement,
           (COALESCE(p.est_fuel_cost, 0) + COALESCE(p.est_packaging_cost, 0))::float AS est_total_cost,
           CASE WHEN p.id IS NULL THEN NULL ELSE ${COST_AGREED_SQL} END AS cost_ready,
           -- The receiver gives this code to the volunteer at drop-off.
           CASE WHEN p.status IN ('volunteer_assigned', 'en_route', 'picked_up') THEN p.delivery_code ELSE NULL END AS delivery_code,
           split_part(vu.full_name, ' ', 1) AS volunteer_first_name,
           v.vehicle_type AS volunteer_vehicle_type, v.vehicle_details AS volunteer_vehicle_details,
           (SELECT r.id FROM ratings r WHERE r.listing_id = c.listing_id AND r.receiver_org_id = c.receiver_org_id LIMIT 1) AS review_id,
           (c.status = 'completed' AND NOT fl.is_demo AND c.completed_at > NOW() - INTERVAL '30 days'
             AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.listing_id = c.listing_id AND r.receiver_org_id = c.receiver_org_id)
           ) AS can_review
         FROM claims c
         JOIN food_listings fl ON fl.id = c.listing_id
         LEFT JOIN organizations o ON o.id = c.receiver_org_id
         LEFT JOIN pickups p ON p.claim_id = c.id
         LEFT JOIN users vu ON vu.id = p.volunteer_user_id
         LEFT JOIN volunteers v ON v.user_id = p.volunteer_user_id
         WHERE c.receiver_user_id = $1
         ORDER BY c.created_at DESC`,
        [userId],
      );
      return rows;
    }

    // Donor sees incoming claims for their listings
    const { rows } = await this.db.query(
      `SELECT
         c.*,
         fl.title AS listing_title,
         fl.quantity_unit,
         o.name AS receiver_org_name,
         o.verification_status AS receiver_verification_status,
         p.status AS pickup_status,
         p.id AS pickup_id,
         COALESCE(p.delivery_mode, c.delivery_mode) AS delivery_mode,
         p.volunteer_assigned_at, p.picked_up_at, p.delivered_at, p.dispute_reason,
         COALESCE(p.cost_arrangement, c.cost_arrangement) AS cost_arrangement,
         (COALESCE(p.est_fuel_cost, 0) + COALESCE(p.est_packaging_cost, 0))::float AS est_total_cost,
         CASE WHEN p.id IS NULL THEN NULL ELSE ${COST_AGREED_SQL} END AS cost_ready,
         -- The donor gives this code to the volunteer when they collect the food.
         CASE WHEN p.status IN ('volunteer_assigned', 'en_route') THEN p.pickup_code ELSE NULL END AS pickup_code,
         split_part(vu.full_name, ' ', 1) AS volunteer_first_name,
         v.vehicle_type AS volunteer_vehicle_type, v.vehicle_details AS volunteer_vehicle_details,
         -- Fair allocation hints: how recently this receiver last got food through Provecho.
         FLOOR(EXTRACT(EPOCH FROM (NOW() - rp.last_received_at)) / 86400)::int AS receiver_days_since_food,
         (SELECT COUNT(*) FROM claims c2
           WHERE c2.receiver_org_id = c.receiver_org_id AND c2.status = 'completed'
             AND c2.completed_at > NOW() - INTERVAL '30 days')::int AS receiver_collections_30d,
         (rp.last_received_at IS NULL OR rp.last_received_at < NOW() - INTERVAL '${FAIR_SHARE_DAYS} days') AS receiver_fair_share
       FROM claims c
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       LEFT JOIN receiver_profiles rp ON rp.user_id = c.receiver_user_id
       LEFT JOIN pickups p ON p.claim_id = c.id
       LEFT JOIN users vu ON vu.id = p.volunteer_user_id
       LEFT JOIN volunteers v ON v.user_id = p.volunteer_user_id
       WHERE fl.donor_user_id = $1
       ORDER BY c.created_at DESC`,
      [userId],
    );
    return rows;
  }

  async acceptClaim(donorUserId: string, claimId: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{
        id: string;
        listing_id: string;
        donor_user_id: string;
        receiver_user_id: string;
        status: string;
        listing_status: string;
        delivery_mode: string;
        cost_arrangement: string | null;
        donor_share_percent: number | null;
      }>(
        `SELECT c.id, c.listing_id, fl.donor_user_id, c.receiver_user_id, c.status, fl.status AS listing_status, c.delivery_mode,
                c.cost_arrangement, c.donor_share_percent
         FROM claims c
         JOIN food_listings fl ON fl.id = c.listing_id
         WHERE c.id = $1 FOR UPDATE OF c`,
        [claimId],
      );

      if (rows.length === 0) throw new BadRequestException('Claim not found');
      const claim = rows[0];
      if (claim.donor_user_id !== donorUserId) throw new ForbiddenException('Not your listing');
      if (claim.status !== 'pending') throw new BadRequestException('Claim is not pending');
      if (claim.listing_status === 'suspended') {
        throw new BadRequestException('This donation is paused for a food safety check');
      }

      await client.query(
        `UPDATE claims SET status = 'accepted', accepted_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [claimId],
      );
      await client.query(
        `UPDATE inventory_reservations SET status = 'confirmed' WHERE claim_id = $1`,
        [claimId],
      );
      const { rows: pickupRows } = await client.query<{ id: string }>(
        `INSERT INTO pickups (claim_id, is_direct_collection, status, delivery_mode, transport_requested_at,
                              cost_arrangement, donor_share_percent)
         VALUES ($1, $2 = 'self_pickup', 'confirmed', $2, CASE WHEN $2 = 'volunteer' THEN NOW() ELSE NULL END,
                 CASE WHEN $2 = 'volunteer' THEN COALESCE($3, 'volunteer') END, $4)
         ON CONFLICT (claim_id) DO NOTHING
         RETURNING id`,
        [claimId, claim.delivery_mode ?? 'self_pickup', claim.cost_arrangement, claim.donor_share_percent],
      );
      if (pickupRows[0]) {
        // The receiver sees this estimate on their dashboard and agrees to it there if they are paying.
        await recomputePickupEstimate(client, pickupRows[0].id);
        if (claim.delivery_mode === 'volunteer') await notifyNearbyVolunteers(client, pickupRows[0].id);
      }
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         VALUES ($1, 'request_accepted', 'Food request accepted', 'Your food request was accepted. Exact pickup details are now available.', '/dashboard/receiver')`,
        [claim.receiver_user_id],
      );

      return { claimId, status: 'accepted' };
    });
  }

  async rejectOrCancelClaim(actorUserId: string, claimId: string, action: 'rejected' | 'cancelled', reason?: string) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{
        id: string;
        listing_id: string;
        donor_user_id: string;
        receiver_user_id: string;
        requested_quantity: number;
        status: string;
        title: string;
      }>(
        `SELECT c.id, c.listing_id, fl.donor_user_id, c.receiver_user_id, c.requested_quantity, c.status, fl.title
         FROM claims c
         JOIN food_listings fl ON fl.id = c.listing_id
         WHERE c.id = $1 FOR UPDATE OF c`,
        [claimId],
      );

      if (rows.length === 0) throw new BadRequestException('Claim not found');
      const claim = rows[0];

      if (action === 'rejected' && claim.donor_user_id !== actorUserId) {
        throw new ForbiddenException('Only the donor can reject a claim');
      }
      if (action === 'cancelled' && claim.receiver_user_id !== actorUserId) {
        throw new ForbiddenException('Only the receiver can cancel their claim');
      }
      if (!['pending', 'accepted'].includes(claim.status)) {
        throw new BadRequestException('Claim cannot be modified in its current state');
      }

      await client.query(
        `UPDATE claims SET status = $2::claim_status, rejection_reason = $3, updated_at = NOW() WHERE id = $1`,
        [claimId, action, reason ?? null],
      );
      await client.query(
        `UPDATE inventory_reservations SET status = 'released', released_at = NOW() WHERE claim_id = $1`,
        [claimId],
      );
      const { rows: pk } = await client.query<{ id: string; volunteer_user_id: string | null }>(
        `UPDATE pickups SET status = 'cancelled', pickup_code = NULL, delivery_code = NULL, updated_at = NOW()
         WHERE claim_id = $1 AND status NOT IN ('delivered', 'no_show', 'cancelled') RETURNING id, volunteer_user_id`,
        [claimId],
      );
      if (pk[0]) {
        await releaseFundAllocation(client, pk[0].id, null, `Request ${action}`);
        if (pk[0].volunteer_user_id) {
          await client.query(
            `INSERT INTO notifications (user_id, type, title, body, action_url)
             VALUES ($1, 'task_cancelled', 'Delivery cancelled', 'A delivery you took was cancelled. Please don''t collect it.', '/dashboard/volunteer')`,
            [pk[0].volunteer_user_id],
          );
        }
      }
      await client.query(
        `UPDATE food_listings
         SET available_quantity = available_quantity + $2,
             reserved_quantity = GREATEST(0, reserved_quantity - $2),
             -- Leave paused, removed or finished listings as they are.
             status = CASE
               WHEN status NOT IN ('active', 'partially_claimed', 'claimed') THEN status
               WHEN safe_until <= NOW() THEN 'expired'::listing_status
               ELSE 'active'::listing_status
             END,
             updated_at = NOW()
         WHERE id = $1`,
        [claim.listing_id, claim.requested_quantity],
      );

      if (action === 'rejected') {
        await notifyUsers(
          client,
          [claim.receiver_user_id],
          'request_rejected',
          'Your request was declined',
          `The donor couldn't give you "${claim.title}".${reason?.trim() ? ` Reason: ${reason.trim().slice(0, 200)}` : ''} Other food nearby may suit you.`,
          '/find-food',
        );
      } else {
        await notifyUsers(
          client,
          [claim.donor_user_id],
          'request_cancelled',
          'A request was cancelled',
          `The receiver cancelled their request for "${claim.title}". The food is available to others again.`,
          '/dashboard/donor',
        );
      }

      return { claimId, status: action };
    });
  }
}

@ApiTags('claims')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('claims')
export class ClaimsController {
  constructor(private readonly claimsService: ClaimsService) {}

  @Post()
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  create(@Req() req: any, @Body() dto: CreateClaimDto) {
    return this.claimsService.createClaim(req.user.id, dto);
  }

  @Get('mine')
  getMine(@Req() req: any) {
    return this.claimsService.getMyClaims(req.user.id, req.user.role);
  }

  @Patch(':id/accept')
  @Roles('donor')
  accept(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.claimsService.acceptClaim(req.user.id, id);
  }

  @Patch(':id/reject')
  @Roles('donor')
  reject(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DecisionDto) {
    return this.claimsService.rejectOrCancelClaim(req.user.id, id, 'rejected', dto.reason);
  }

  @Patch(':id/cancel')
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  cancel(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DecisionDto) {
    return this.claimsService.rejectOrCancelClaim(req.user.id, id, 'cancelled', dto.reason);
  }
}

@Module({
  controllers: [ClaimsController],
  providers: [ClaimsService],
  exports: [ClaimsService],
})
export class ClaimsModule {}
