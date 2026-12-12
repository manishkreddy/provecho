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
import { InventoryModule, InventoryService, runScheduledWork } from '../inventory/inventory.module';
import { REDIS_URL } from '../common/redis-config';
import { Roles, RolesGuard } from '../common/roles.guard';
import { EmailWorker } from './email.service';
import { PushWorker } from './push.service';

class UpdatePrefsDto {
  @IsOptional() @IsBoolean() inAppEnabled?: boolean;
  @IsOptional() @IsBoolean() pushEnabled?: boolean;
  @IsOptional() @IsString() @MaxLength(4096) fcmToken?: string;
  @IsOptional() @IsBoolean() nearbyFoodAlerts?: boolean;
  @IsOptional() @IsBoolean() claimUpdates?: boolean;
  @IsOptional() @IsBoolean() pickupReminders?: boolean;
  @IsOptional() @IsBoolean() emailEnabled?: boolean;
}

@Processor('provecho-jobs')
export class ProvechoJobsProcessor extends WorkerHost {
  constructor(
    private readonly db: DatabaseService,
    private readonly inventoryService: InventoryService,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'expire-listings-and-reservations') {
      await this.inventoryService.releaseExpiredReservations();
      await runScheduledWork(this.db);
    } else if (job.name === 'expiring-soon-alerts') {
      await this.db.query(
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
           )`,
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
  constructor(
    private readonly db: DatabaseService,
    private readonly email: EmailWorker,
    private readonly push: PushWorker,
  ) {}

  @Get()
  async listMine(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT n.id, n.type, n.title, n.body, n.action_url, n.is_read, n.created_at,
              (nt.preference = 'always') AS important
       FROM notifications n LEFT JOIN notification_types nt ON nt.type = n.type
       WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT 50`,
      [req.user.id],
    );
    return rows;
  }

  @Get('unread-count')
  async unreadCount(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND NOT is_read`,
      [req.user.id],
    );
    return { unread: rows[0].unread };
  }

  @Get('preferences')
  async getPrefs(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT COALESCE(p.in_app_enabled, TRUE) AS in_app_enabled,
              COALESCE(p.email_enabled, TRUE) AS email_enabled,
              COALESCE(p.claim_updates, TRUE) AS claim_updates,
              COALESCE(p.pickup_reminders, TRUE) AS pickup_reminders,
              COALESCE(p.nearby_food_alerts, TRUE) AS nearby_food_alerts,
              (p.fcm_token IS NOT NULL AND COALESCE(p.push_enabled, FALSE)) AS push_enabled
       FROM users u LEFT JOIN notification_preferences p ON p.user_id = u.id WHERE u.id = $1`,
      [req.user.id],
    );
    return {
      ...rows[0],
      email_configured: this.email.isConfigured(),
      push_configured: this.push.isConfigured(),
      role: req.user.role,
    };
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
      `INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, fcm_token, nearby_food_alerts, claim_updates, pickup_reminders, email_enabled)
       VALUES ($1, COALESCE($2, TRUE), COALESCE($3, FALSE), $4, COALESCE($5, TRUE), COALESCE($6, TRUE), COALESCE($7, TRUE), COALESCE($8, TRUE))
       ON CONFLICT (user_id) DO UPDATE SET
         in_app_enabled = COALESCE($2, notification_preferences.in_app_enabled),
         push_enabled = COALESCE($3, notification_preferences.push_enabled),
         fcm_token = COALESCE($4, notification_preferences.fcm_token),
         nearby_food_alerts = COALESCE($5, notification_preferences.nearby_food_alerts),
         claim_updates = COALESCE($6, notification_preferences.claim_updates),
         pickup_reminders = COALESCE($7, notification_preferences.pickup_reminders),
         email_enabled = COALESCE($8, notification_preferences.email_enabled),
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
        dto.emailEnabled ?? null,
      ],
    );
    const { fcm_token: _token, ...safe } = rows[0];
    return safe;
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Roles('admin')
@Controller('admin/email')
export class EmailAdminController {
  constructor(
    private readonly db: DatabaseService,
    private readonly email: EmailWorker,
  ) {}

  @Get('status')
  async status() {
    const { rows } = await this.db.query(
      `SELECT status, COUNT(*)::int AS n FROM email_outbox WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY status`,
    );
    const last24h: Record<string, number> = { queued: 0, sent: 0, failed: 0, skipped: 0 };
    for (const r of rows) last24h[r.status] = r.n;
    const { rows: errs } = await this.db.query(
      `SELECT last_error, created_at FROM email_outbox WHERE status = 'failed' ORDER BY created_at DESC LIMIT 1`,
    );
    return { configured: this.email.isConfigured(), last24h, last_failure: errs[0] ?? null };
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Roles('admin')
@Controller('admin/push')
export class PushAdminController {
  constructor(
    private readonly db: DatabaseService,
    private readonly push: PushWorker,
  ) {}

  @Get('status')
  async status() {
    const { rows } = await this.db.query(
      `SELECT status, COUNT(*)::int AS n FROM push_outbox WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY status`,
    );
    const last24h: Record<string, number> = { queued: 0, sent: 0, failed: 0, skipped: 0 };
    for (const r of rows) last24h[r.status] = r.n;
    const { rows: devices } = await this.db.query(
      `SELECT COUNT(*)::int AS n FROM notification_preferences WHERE push_enabled AND fcm_token IS NOT NULL`,
    );
    return { configured: this.push.isConfigured(), devices: devices[0].n, last24h };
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
  controllers: [NotificationsController, EmailAdminController, PushAdminController],
  providers: [...bullProviders, EmailWorker, PushWorker],
})
export class NotificationsModule {}
