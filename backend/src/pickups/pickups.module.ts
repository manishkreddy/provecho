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
  Put,
  Req,
  UseGuards,
  Module,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import {
  DELIVERY_MODES,
  DeliveryMode,
  DisputeOutcome,
  FINAL_PICKUP_STATUSES,
  LogisticsService,
  VEHICLE_TYPES,
  completeDelivery,
} from './logistics.service';
import { COST_ARRANGEMENTS, CostArrangement } from '../costs/cost-rules';
import { notifyUsers } from '../notifications/notify';

class UpdatePickupStatusDto {
  @IsIn(['confirmed', 'volunteer_assigned', 'en_route', 'picked_up', 'delivered', 'no_show'])
  status!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

// Statuses people other than an admin may set through PATCH /pickups/:id/status
// on a pickup the receiver collects themselves. Volunteer deliveries move
// through the code endpoints instead; the receiver may still confirm the
// food arrived.
const PARTY_SETTABLE_STATUSES = ['en_route', 'picked_up', 'delivered', 'no_show'];

class ToggleAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}

class VolunteerProfileDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  areaLabel!: string;

  @IsLatitude()
  lat!: number;

  @IsLongitude()
  lng!: number;

  @IsNumber()
  @Min(1)
  @Max(50)
  serviceRadiusKm!: number;

  @IsIn(VEHICLE_TYPES as unknown as string[])
  vehicleType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  vehicleDetails?: string;
}

class CodeDto {
  @Matches(/^\s*[0-9]{6}\s*$/, { message: 'Enter the 6-digit code' })
  code!: string;
}

class ReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

class ProblemDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;
}

class DeliveryModeDto {
  @IsIn(DELIVERY_MODES as unknown as string[])
  mode!: DeliveryMode;

  /** For volunteer delivery: who covers the estimated costs. Defaults to the volunteer. */
  @IsOptional()
  @IsIn(COST_ARRANGEMENTS as unknown as string[])
  costArrangement?: CostArrangement;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  donorSharePercent?: number;
}

class ResolveDisputeDto {
  @IsIn(['resume', 'delivered', 'cancelled'])
  outcome!: DisputeOutcome;

  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  note!: string;
}

@ApiTags('pickups')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('pickups')
export class PickupsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly logistics: LogisticsService,
  ) {}

  /** The volunteer's own profile, including whether an admin has approved them yet. */
  @Get('volunteer/me')
  @Roles('volunteer')
  getVolunteerProfile(@Req() req: any) {
    return this.logistics.volunteerProfile(req.user.id);
  }

  /** Area, service radius and vehicle. Needed before open tasks are shown. */
  @Put('volunteer/me')
  @Roles('volunteer')
  updateVolunteerProfile(@Req() req: any, @Body() dto: VolunteerProfileDto) {
    return this.logistics.updateVolunteerProfile(req.user.id, dto);
  }

  @Get('volunteer/tasks')
  @Roles('volunteer')
  getVolunteerTasks(@Req() req: any) {
    return this.logistics.volunteerTasks(req.user.id);
  }

  @Patch('volunteer/availability')
  @Roles('volunteer')
  setAvailability(@Req() req: any, @Body() dto: ToggleAvailabilityDto) {
    return this.logistics.setAvailability(req.user.id, dto.isAvailable);
  }

  @Patch(':id/accept-task')
  @Roles('volunteer')
  acceptVolunteerTask(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string) {
    return this.logistics.acceptTask(req.user.id, pickupId);
  }

  @Post(':id/decline')
  @Roles('volunteer')
  declineTask(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string) {
    return this.logistics.declineTask(req.user.id, pickupId);
  }

  @Post(':id/release')
  @Roles('volunteer')
  releaseTask(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string, @Body() dto: ReasonDto) {
    return this.logistics.releaseTask(req.user.id, pickupId, dto.reason);
  }

  @Post(':id/start')
  @Roles('volunteer')
  startTrip(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string) {
    return this.logistics.startTrip(req.user.id, pickupId);
  }

  @Post(':id/confirm-pickup')
  @Roles('volunteer')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmPickup(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string, @Body() dto: CodeDto) {
    return this.logistics.confirmPickup(req.user.id, pickupId, dto.code);
  }

  @Post(':id/confirm-delivery')
  @Roles('volunteer')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmDelivery(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string, @Body() dto: CodeDto) {
    return this.logistics.confirmDelivery(req.user.id, pickupId, dto.code);
  }

  /** Receiver chooses self pickup or a volunteer for one of their requests. */
  @Patch('claims/:claimId/delivery-mode')
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  setDeliveryMode(@Req() req: any, @Param('claimId', ParseUUIDPipe) claimId: string, @Body() dto: DeliveryModeDto) {
    return this.logistics.setDeliveryMode(req.user.id, claimId, dto.mode, dto.costArrangement, dto.donorSharePercent);
  }

  @Post(':id/problem')
  reportProblem(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string, @Body() dto: ProblemDto) {
    return this.logistics.reportProblem(req.user, pickupId, dto.reason);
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
        id: string;
        claim_id: string;
        status: string;
        delivery_mode: string | null;
        volunteer_user_id: string | null;
        distance_km: string | null;
        receiver_user_id: string;
        donor_user_id: string;
        claim_status: string;
      }>(
        `SELECT p.id, p.claim_id, p.status, p.delivery_mode, p.volunteer_user_id, p.distance_km,
                c.receiver_user_id, fl.donor_user_id, c.status AS claim_status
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
      // Volunteer deliveries are confirmed with the one-time codes. The only
      // shortcut is the receiver saying the food has arrived.
      if (!isAdmin && current.delivery_mode === 'volunteer' && !(dto.status === 'delivered' && userId === current.receiver_user_id)) {
        throw new ForbiddenException('Volunteer deliveries are confirmed with the pickup and delivery codes');
      }
      if (FINAL_PICKUP_STATUSES.includes(current.status)) {
        throw new BadRequestException('This pickup is already finished');
      }
      if (current.status === 'disputed') {
        throw new BadRequestException('A problem was reported on this pickup. The Provecho team will sort it out.');
      }
      if (current.claim_status !== 'accepted') {
        throw new BadRequestException('This claim is no longer active');
      }

      const others = [current.donor_user_id, current.receiver_user_id, current.volunteer_user_id].filter((u) => u && u !== userId);
      const { rows: titleRows } = await client.query(
        `SELECT fl.title FROM claims c JOIN food_listings fl ON fl.id = c.listing_id WHERE c.id = $1`,
        [current.claim_id],
      );
      const foodTitle: string = titleRows[0]?.title ?? 'the food';

      if (dto.status === 'delivered') {
        if (dto.notes) {
          await client.query(`UPDATE pickups SET handover_notes = $2 WHERE id = $1`, [pickupId, dto.notes]);
        }
        const row = await completeDelivery(client, { ...current, delivery_mode: current.delivery_mode ?? 'self_pickup' });
        if (!row) throw new BadRequestException('Pickup not found');
        await notifyUsers(client, others, 'delivered', 'Food delivered', `"${foodTitle}" has reached the receiver. Thank you!`, '/dashboard');
        return row;
      }

      const { rows } = await client.query(
        `UPDATE pickups
         SET status = $2::pickup_status,
             picked_up_at = CASE WHEN $2 = 'picked_up' THEN NOW() ELSE picked_up_at END,
             en_route_at = CASE WHEN $2 = 'en_route' THEN NOW() ELSE en_route_at END,
             handover_notes = COALESCE($3, handover_notes),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [pickupId, dto.status, dto.notes ?? null],
      );
      if (rows.length === 0) throw new BadRequestException('Pickup not found');
      if (dto.status === 'picked_up') {
        await notifyUsers(client, others, 'collected', 'Food collected', `"${foodTitle}" has been collected.`, '/dashboard');
      } else if (dto.status === 'no_show') {
        await notifyUsers(client, others, 'no_show', 'Pickup did not happen', `The pickup of "${foodTitle}" was marked as not collected.`, '/dashboard');
      }
      return rows[0];
    });
  }
}

/** Admin logistics dashboard and problem resolution. */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('admin')
export class LogisticsAdminController {
  constructor(private readonly logistics: LogisticsService) {}

  @Get('logistics')
  @Roles('admin')
  overview() {
    return this.logistics.adminOverview();
  }

  @Patch('pickups/:id/resolve')
  @Roles('admin')
  resolve(@Req() req: any, @Param('id', ParseUUIDPipe) pickupId: string, @Body() dto: ResolveDisputeDto) {
    return this.logistics.resolveDispute(req.user.id, pickupId, dto.outcome, dto.note.trim());
  }
}

@Module({
  controllers: [PickupsController, LogisticsAdminController],
  providers: [LogisticsService],
  exports: [LogisticsService],
})
export class PickupsModule {}
