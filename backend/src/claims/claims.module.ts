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
import { IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { PushService } from '../notifications/push.service';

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
}

class DecisionDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

@Injectable()
export class ClaimsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly push: PushService,
  ) {}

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
      return rows[0];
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
    if (role === 'receiver') {
      const { rows } = await this.db.query(
        `SELECT
           c.*,
           fl.title AS listing_title,
           fl.quantity_unit,
           fl.approximate_area,
           fl.safe_until,
           CASE WHEN c.status IN ('accepted', 'completed') THEN fl.exact_pickup_address ELSE NULL END AS exact_pickup_address,
           CASE WHEN c.status IN ('accepted', 'completed') THEN fl.pickup_instructions ELSE NULL END AS pickup_instructions,
           p.status AS pickup_status,
           p.id AS pickup_id,
           (SELECT r.id FROM ratings r WHERE r.listing_id = c.listing_id AND r.receiver_org_id = c.receiver_org_id LIMIT 1) AS review_id,
           (c.status = 'completed' AND NOT fl.is_demo AND c.completed_at > NOW() - INTERVAL '30 days'
             AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.listing_id = c.listing_id AND r.receiver_org_id = c.receiver_org_id)
           ) AS can_review
         FROM claims c
         JOIN food_listings fl ON fl.id = c.listing_id
         LEFT JOIN pickups p ON p.claim_id = c.id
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
         p.id AS pickup_id
       FROM claims c
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       LEFT JOIN pickups p ON p.claim_id = c.id
       WHERE fl.donor_user_id = $1
       ORDER BY c.created_at DESC`,
      [userId],
    );
    return rows;
  }

  async acceptClaim(donorUserId: string, claimId: string) {
    const { receiverUserId, ...result } = await this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{
        id: string;
        listing_id: string;
        donor_user_id: string;
        receiver_user_id: string;
        status: string;
        listing_status: string;
      }>(
        `SELECT c.id, c.listing_id, fl.donor_user_id, c.receiver_user_id, c.status, fl.status AS listing_status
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
      await client.query(
        `INSERT INTO pickups (claim_id, is_direct_collection, status)
         VALUES ($1, TRUE, 'confirmed') ON CONFLICT (claim_id) DO NOTHING`,
        [claimId],
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         VALUES ($1, 'request_accepted', 'Food request accepted', 'Your food request was accepted. Exact pickup details are now available.', '/dashboard/receiver')`,
        [claim.receiver_user_id],
      );

      return { claimId, status: 'accepted' as const, receiverUserId: claim.receiver_user_id };
    });

    // In-app row is written inside the transaction above; push only after commit.
    void this.push.sendPush(
      [receiverUserId],
      {
        type: 'request_accepted',
        title: 'Food request accepted',
        body: 'Your food request was accepted. Exact pickup details are now available.',
        actionUrl: '/dashboard/receiver',
      },
      'claim_updates',
    );

    return result;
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
      }>(
        `SELECT c.id, c.listing_id, fl.donor_user_id, c.receiver_user_id, c.requested_quantity, c.status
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
  @Roles('receiver')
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
  @Roles('receiver')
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
