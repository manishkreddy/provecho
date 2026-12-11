import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
  Injectable,
  Module,
  OnModuleInit,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectQueue, Processor, WorkerHost, BullModule } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { REDIS_URL } from '../common/redis-config';
import { PushService } from './push.service';

class UpdatePrefsDto {
  @IsOptional() @IsBoolean() inAppEnabled?: boolean;
  @IsOptional() @IsBoolean() pushEnabled?: boolean;
  @IsOptional() @IsString() @MaxLength(4096) fcmToken?: string;
  @IsOptional() @IsBoolean() nearbyFoodAlerts?: boolean;
  @IsOptional() @IsBoolean() claimUpdates?: boolean;
  @IsOptional() @IsBoolean() pickupReminders?: boolean;
}

@Processor('provecho-jobs')
export class ProvechoJobsProcessor extends WorkerHost {
  constructor(
    private readonly db: DatabaseService,
    private readonly inventoryService: InventoryService,
    private readonly push: PushService,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'expire-listings-and-reservations') {
      await this.inventoryService.releaseExpiredReservations();
      await this.db.query(
        `UPDATE food_listings
         SET status = 'expired', updated_at = NOW()
         WHERE status IN ('active', 'partially_claimed') AND safe_until <= NOW()`,
      );
    } else if (job.name === 'expiring-soon-alerts') {
      const { rows } = await this.db.query<{ user_id: string; title: string; body: string; action_url: string }>(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         SELECT fl.donor_user_id, 'expiring_soon', 'Listing expiring soon',
                'Your listing "' || fl.title || '" reaches its safe-to-eat deadline within 1 hour.',
                '/dashboard/donor'
         FROM food_listings fl
         WHERE fl.status IN ('active', 'partially_claimed')
           AND fl.safe_until BETWEEN NOW() AND NOW() + INTERVAL '1 hour'
           AND NOT EXISTS (
             SELECT 1 FROM notifications n
             WHERE n.user_id = fl.donor_user_id AND n.type = 'expiring_soon'
               AND n.created_at > NOW() - INTERVAL '2 hours'
           )
         RETURNING user_id, title, body, action_url`,
      );
      // Expiry warnings go to donors and have no dedicated toggle, so only push_enabled gates them.
      await Promise.all(
        rows.map((r) =>
          this.push.sendPush(
            [r.user_id],
            { type: 'expiring_soon', title: r.title, body: r.body, actionUrl: r.action_url },
            null,
          ),
        ),
      );
    }
  }
}

@Injectable()
export class NotificationsScheduler implements OnModuleInit {
  private readonly logger = new Logger(NotificationsScheduler.name);
  private lastErrorLoggedAt = 0;

  constructor(@InjectQueue('provecho-jobs') private readonly queue: Queue) {}

  onModuleInit() {
    if (!REDIS_URL) return;
    // Log Redis problems (at most once a minute) instead of crashing on an unhandled 'error' event.
    this.queue.on('error', (err) => {
      if (Date.now() - this.lastErrorLoggedAt > 60_000) {
        this.lastErrorLoggedAt = Date.now();
        this.logger.warn(`Background jobs: Redis error: ${err.message}`);
      }
    });
    // Don't await: if Redis is slow or unreachable, the API must still start and
    // serve requests. Scheduling happens as soon as Redis answers.
    void this.scheduleRecurringJobs()
      .then(() => this.logger.log('Background jobs scheduled'))
      .catch((err) => this.logger.warn(`Background jobs not scheduled: ${err?.message ?? err}`));
  }

  private async scheduleRecurringJobs() {
    await this.queue.add(
      'expire-listings-and-reservations',
      {},
      { repeat: { every: 60_000 }, jobId: 'recurring-expiry-check' },
    );
    await this.queue.add(
      'expiring-soon-alerts',
      {},
      { repeat: { every: 300_000 }, jobId: 'recurring-expiring-alerts' },
    );
  }
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async listMine(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT id, type, title, body, action_url, is_read, created_at
       FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id],
    );
    return rows;
  }

  @Patch(':id/read')
  async markRead(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = $1 AND user_id = $2`,
      [id, req.user.id],
    );
    return { ok: true };
  }

  @Patch('read-all')
  async markAllRead(@Req() req: any) {
    await this.db.query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = $1 AND is_read = FALSE`,
      [req.user.id],
    );
    return { ok: true };
  }

  @Patch('preferences')
  async updatePrefs(@Req() req: any, @Body() dto: UpdatePrefsDto) {
    const { rows } = await this.db.query(
      `INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, fcm_token, nearby_food_alerts, claim_updates, pickup_reminders)
       VALUES ($1, COALESCE($2, TRUE), COALESCE($3, FALSE), $4, COALESCE($5, TRUE), COALESCE($6, TRUE), COALESCE($7, TRUE))
       ON CONFLICT (user_id) DO UPDATE SET
         in_app_enabled = COALESCE($2, notification_preferences.in_app_enabled),
         push_enabled = COALESCE($3, notification_preferences.push_enabled),
         fcm_token = COALESCE($4, notification_preferences.fcm_token),
         nearby_food_alerts = COALESCE($5, notification_preferences.nearby_food_alerts),
         claim_updates = COALESCE($6, notification_preferences.claim_updates),
         pickup_reminders = COALESCE($7, notification_preferences.pickup_reminders),
         updated_at = NOW()
       RETURNING *`,
      [
        req.user.id,
        dto.inAppEnabled ?? null,
        dto.pushEnabled ?? null,
        dto.fcmToken ?? null,
        dto.nearbyFoodAlerts ?? null,
        dto.claimUpdates ?? null,
        dto.pickupReminders ?? null,
      ],
    );
    return rows[0];
  }
}

const bullImports = REDIS_URL
  ? [InventoryModule, BullModule.registerQueue({ name: 'provecho-jobs' })]
  : [InventoryModule];

const bullProviders = REDIS_URL
  ? [ProvechoJobsProcessor, NotificationsScheduler]
  : [];

@Module({
  imports: bullImports,
  controllers: [NotificationsController],
  providers: bullProviders,
})
export class NotificationsModule {}
