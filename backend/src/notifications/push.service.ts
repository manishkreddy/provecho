import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { DatabaseService } from '../common/database.service';

/**
 * Which per-user preference toggle gates a push. `null` means the push is gated
 * only by `push_enabled` (e.g. donor-facing expiry warnings).
 */
export type PushCategory = 'nearby_food_alerts' | 'claim_updates' | 'pickup_reminders' | null;

export interface PushPayload {
  type: string;
  title: string;
  body: string;
  actionUrl?: string;
}

export interface NotifyOptions extends PushPayload {
  category: PushCategory;
  metadata?: Record<string, unknown>;
}

interface PushTarget {
  push_enabled: boolean;
  fcm_token: string | null;
  nearby_food_alerts: boolean;
  claim_updates: boolean;
  pickup_reminders: boolean;
}

// FCM error codes meaning the stored token will never work again.
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Sends Firebase Cloud Messaging pushes. Push is optional: when
 * FIREBASE_SERVICE_ACCOUNT_JSON is not set, every send is a silent no-op so
 * local dev and tests work without credentials. Sends never throw, so a push
 * failure can't break the request or job that triggered it.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private messaging: Messaging | null | undefined;

  constructor(private readonly db: DatabaseService) {}

  /** Test seam: inject a messaging client instead of initialising firebase-admin. */
  setMessagingClient(client: Messaging | null) {
    this.messaging = client;
  }

  private getMessagingClient(): Messaging | null {
    if (this.messaging !== undefined) return this.messaging;

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) {
      this.logger.log('FIREBASE_SERVICE_ACCOUNT_JSON not set; push notifications disabled');
      this.messaging = null;
      return null;
    }

    try {
      const existing = getApps().find((a) => a.name === 'provecho-push');
      const app: App =
        existing ?? initializeApp({ credential: cert(JSON.parse(raw)) }, 'provecho-push');
      this.messaging = getMessaging(app);
    } catch (err: any) {
      this.logger.error(`Failed to initialise firebase-admin: ${err?.message ?? err}`);
      this.messaging = null;
    }
    return this.messaging;
  }

  get isEnabled(): boolean {
    return this.getMessagingClient() !== null;
  }

  /**
   * Records an in-app notification and sends a push to each user, honouring
   * their notification preferences. Call after the triggering transaction has
   * committed.
   */
  async notifyUsers(userIds: string[], opts: NotifyOptions): Promise<void> {
    const unique = [...new Set(userIds.filter(Boolean))];
    if (unique.length === 0) return;

    try {
      await this.db.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url, metadata)
         SELECT unnest($1::uuid[]), $2, $3, $4, $5, $6::jsonb`,
        [unique, opts.type, opts.title, opts.body, opts.actionUrl ?? null, JSON.stringify(opts.metadata ?? {})],
      );
    } catch (err: any) {
      this.logger.error(`Failed to record ${opts.type} notifications: ${err?.message ?? err}`);
    }

    await this.sendPush(unique, opts, opts.category);
  }

  /** Sends a push only (for callers that already wrote the in-app row). */
  async sendPush(userIds: string[], payload: PushPayload, category: PushCategory): Promise<void> {
    const messaging = this.getMessagingClient();
    if (!messaging) return;
    const unique = [...new Set(userIds.filter(Boolean))];
    if (unique.length === 0) return;

    let targets: (PushTarget & { user_id: string })[];
    try {
      const { rows } = await this.db.query<PushTarget & { user_id: string }>(
        `SELECT user_id, push_enabled, fcm_token, nearby_food_alerts, claim_updates, pickup_reminders
         FROM notification_preferences
         WHERE user_id = ANY($1::uuid[]) AND push_enabled = TRUE AND fcm_token IS NOT NULL`,
        [unique],
      );
      targets = rows.filter((r) => category === null || r[category]);
    } catch (err: any) {
      this.logger.error(`Failed to load push targets: ${err?.message ?? err}`);
      return;
    }

    await Promise.all(targets.map((t) => this.sendOne(messaging, t.user_id, t.fcm_token!, payload)));
  }

  private async sendOne(messaging: Messaging, userId: string, token: string, payload: PushPayload) {
    const link = this.absoluteLink(payload.actionUrl);
    try {
      await messaging.send({
        token,
        notification: { title: payload.title, body: payload.body },
        data: { type: payload.type, actionUrl: payload.actionUrl ?? '' },
        webpush: link ? { fcmOptions: { link } } : undefined,
      });
    } catch (err: any) {
      const code = err?.code ?? err?.errorInfo?.code;
      if (DEAD_TOKEN_CODES.has(code)) {
        await this.db
          .query(
            `UPDATE notification_preferences SET fcm_token = NULL, updated_at = NOW()
             WHERE user_id = $1 AND fcm_token = $2`,
            [userId, token],
          )
          .catch(() => undefined);
      } else {
        this.logger.warn(`Push ${payload.type} to ${userId} failed: ${code ?? err?.message ?? err}`);
      }
    }
  }

  // FCM web push requires an absolute HTTPS link to open on click.
  private absoluteLink(actionUrl?: string): string | undefined {
    if (!actionUrl) return undefined;
    if (/^https:\/\//.test(actionUrl)) return actionUrl;
    const base = process.env.FRONTEND_URL;
    if (!base || !base.startsWith('https://')) return undefined;
    return base.replace(/\/$/, '') + (actionUrl.startsWith('/') ? actionUrl : `/${actionUrl}`);
  }
}

@Global()
@Module({
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
