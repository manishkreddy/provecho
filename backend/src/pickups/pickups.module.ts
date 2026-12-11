import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
  Module,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { PushService } from '../notifications/push.service';

class UpdatePickupStatusDto {
  @IsIn(['confirmed', 'volunteer_assigned', 'en_route', 'picked_up', 'delivered', 'no_show'])
  status!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

// Statuses people other than an admin may set through PATCH /pickups/:id/status.
// 'volunteer_assigned' is only set by accept-task, and 'confirmed' by the donor accepting a claim.
const PARTY_SETTABLE_STATUSES = ['en_route', 'picked_up', 'delivered', 'no_show'];
const FINAL_PICKUP_STATUSES = ['delivered', 'no_show', 'cancelled'];

class ToggleAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}

@ApiTags('pickups')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('pickups')
export class PickupsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly push: PushService,
  ) {}

  /** The volunteer's own profile, including whether an admin has approved them yet. */
  @Get('volunteer/me')
  @Roles('volunteer')
  async getVolunteerProfile(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT verification_status, rejection_reason, is_available, city, service_radius_km, vehicle_type,
              completed_tasks_count
       FROM volunteers WHERE user_id = $1`,
      [req.user.id],
    );
    return rows[0] ?? { verification_status: 'pending' };
  }

  @Get('volunteer/tasks')
  @Roles('volunteer')
  async getVolunteerTasks(@Req() req: any) {
    // Volunteers waiting for approval see no open tasks (and so no pickup areas or receivers).
    const verified = await this.isVerifiedVolunteer(req.user.id);
    const { rows } = await this.db.query(
      `SELECT
         p.id, p.claim_id, p.status, p.scheduled_pickup_time, p.picked_up_at, p.delivered_at,
         (p.volunteer_user_id = $1) AS is_mine,
         fl.id AS listing_id, fl.title AS food_title, fl.approximate_area,
         -- Exact address only for the volunteer who has taken the task, not for open tasks.
         CASE WHEN p.volunteer_user_id = $1 THEN fl.exact_pickup_address ELSE NULL END AS exact_pickup_address,
         CASE WHEN p.volunteer_user_id = $1 THEN fl.pickup_instructions ELSE NULL END AS pickup_instructions,
         c.requested_quantity, fl.quantity_unit,
         o.name AS receiver_org_name, o.approximate_area AS drop_area
       FROM pickups p
       JOIN claims c ON c.id = p.claim_id
       JOIN food_listings fl ON fl.id = c.listing_id
       JOIN organizations o ON o.id = c.receiver_org_id
       WHERE p.volunteer_user_id = $1
          OR ($2 AND p.volunteer_user_id IS NULL AND p.status = 'confirmed' AND c.status = 'accepted'
              AND fl.status <> 'suspended')
       ORDER BY p.created_at DESC`,
      [req.user.id, verified],
    );
    return rows;
  }

  @Patch('volunteer/availability')
  @Roles('volunteer')
  async setAvailability(@Req() req: any, @Body() dto: ToggleAvailabilityDto) {
    const { rows } = await this.db.query(
      `UPDATE volunteers SET is_available = $2, updated_at = NOW() WHERE user_id = $1 RETURNING is_available`,
      [req.user.id, dto.isAvailable],
    );
    return rows[0];
  }

  @Patch(':id/accept-task')
  @Roles('volunteer')
  async acceptVolunteerTask(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string) {
    if (!(await this.isVerifiedVolunteer(req.user.id))) {
      throw new ForbiddenException('Your volunteer account is waiting for approval. You can take pickups once it is approved.');
    }
    const { rows } = await this.db.query(
      `UPDATE pickups p
       SET volunteer_user_id = $2, is_direct_collection = FALSE, status = 'volunteer_assigned', updated_at = NOW()
       FROM claims c, food_listings fl
       WHERE p.id = $1 AND p.volunteer_user_id IS NULL AND p.status = 'confirmed'
         AND c.id = p.claim_id AND c.status = 'accepted'
         AND fl.id = c.listing_id AND fl.status <> 'suspended'
       RETURNING p.*`,
      [pickupId, req.user.id],
    );
    if (rows.length === 0) {
      throw new BadRequestException('Task is already assigned or unavailable');
    }
    void this.notifyVolunteerAssigned(rows[0].claim_id);
    return rows[0];
  }

  private async notifyVolunteerAssigned(claimId: string) {
    try {
      const { rows } = await this.db.query<{ receiver_user_id: string; donor_user_id: string; title: string }>(
        `SELECT c.receiver_user_id, fl.donor_user_id, fl.title
         FROM claims c JOIN food_listings fl ON fl.id = c.listing_id
         WHERE c.id = $1`,
        [claimId],
      );
      if (rows.length === 0) return;
      const { receiver_user_id, donor_user_id, title } = rows[0];
      const base = {
        type: 'volunteer_assigned',
        title: 'Volunteer assigned for pickup',
        category: 'pickup_reminders' as const,
        metadata: { claimId },
      };
      await Promise.all([
        this.push.notifyUsers([receiver_user_id], {
          ...base,
          body: `A volunteer will deliver "${title}" to you.`,
          actionUrl: '/dashboard/receiver',
        }),
        this.push.notifyUsers([donor_user_id], {
          ...base,
          body: `A volunteer is coming to collect "${title}".`,
          actionUrl: '/dashboard/donor',
        }),
      ]);
    } catch {
      // Notification failures must never affect the pickup assignment.
    }
  }

  private async isVerifiedVolunteer(userId: string): Promise<boolean> {
    const { rows } = await this.db.query<{ verification_status: string }>(
      `SELECT verification_status FROM volunteers WHERE user_id = $1`,
      [userId],
    );
    return rows[0]?.verification_status === 'verified';
  }

  @Patch(':id/status')
  async updateStatus(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) pickupId: string,
    @Body() dto: UpdatePickupStatusDto,
  ) {
    return this.db.withTransaction(async (client) => {
      // Only people involved in this pickup (or an admin) may change it.
      const { rows: found } = await client.query<{
        status: string;
        volunteer_user_id: string | null;
        receiver_user_id: string;
        donor_user_id: string;
        claim_status: string;
      }>(
        `SELECT p.status, p.volunteer_user_id, c.receiver_user_id, fl.donor_user_id, c.status AS claim_status
         FROM pickups p
         JOIN claims c ON c.id = p.claim_id
         JOIN food_listings fl ON fl.id = c.listing_id
         WHERE p.id = $1
         FOR UPDATE OF p`,
        [pickupId],
      );
      if (found.length === 0) throw new BadRequestException('Pickup not found');
      const current = found[0];
      const userId: string = req.user.id;
      const isAdmin = req.user.role === 'admin';
      const isParty = [current.volunteer_user_id, current.receiver_user_id, current.donor_user_id].includes(userId);
      if (!isAdmin && !isParty) {
        throw new ForbiddenException('You are not part of this pickup');
      }
      if (!isAdmin && !PARTY_SETTABLE_STATUSES.includes(dto.status)) {
        throw new ForbiddenException('You cannot set this pickup status');
      }
      if (FINAL_PICKUP_STATUSES.includes(current.status)) {
        throw new BadRequestException('This pickup is already finished');
      }
      if (current.claim_status !== 'accepted') {
        throw new BadRequestException('This claim is no longer active');
      }

      const { rows } = await client.query(
        `UPDATE pickups
         SET status = $2::pickup_status,
             picked_up_at = CASE WHEN $2 = 'picked_up' THEN NOW() ELSE picked_up_at END,
             delivered_at = CASE WHEN $2 = 'delivered' THEN NOW() ELSE delivered_at END,
             handover_notes = COALESCE($3, handover_notes),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [pickupId, dto.status, dto.notes ?? null],
      );
      if (rows.length === 0) throw new BadRequestException('Pickup not found');

      if (dto.status === 'delivered') {
        const claimRes = await client.query<{ id: string; listing_id: string; requested_quantity: number; receiver_user_id: string }>(
          `SELECT id, listing_id, requested_quantity, receiver_user_id FROM claims WHERE id = $1`,
          [rows[0].claim_id],
        );
        if (claimRes.rows.length > 0) {
          const cl = claimRes.rows[0];
          await client.query(`UPDATE claims SET status = 'completed', completed_at = NOW() WHERE id = $1`, [cl.id]);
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
      }

      return rows[0];
    });
  }
}

@Module({
  controllers: [PickupsController],
})
export class PickupsModule {}
