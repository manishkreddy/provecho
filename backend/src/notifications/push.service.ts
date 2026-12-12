import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { DatabaseService } from '../common/database.service';
import { siteUrl } from './email.service';

export interface PushMessage {
  token: string;
  type: string;
  title: string;
  body: string;
  /** Absolute link opened when the person taps the notification. */
  link: string;
}

/** Something that can send one push. Firebase in production, a fake in tests. */
export interface PushSender {
  send(message: PushMessage): Promise<void>;
}

export const MAX_PUSH_ATTEMPTS = 3;
const BATCH = 50;
/** Push is for "now": a queued push older than this is dropped instead of sent late. */
const MAX_AGE_MINUTES = 15;
/** Finished queue rows are kept this long for troubleshooting, then deleted. */
const KEEP_FINISHED_HOURS = 24;

// FCM error codes meaning the stored token will never work again.
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

export function pushLink(actionUrl: string | null): string {
  const site = siteUrl();
  if (!actionUrl) return site;
  return `${site}${actionUrl.startsWith('/') ? '' : '/'}${actionUrl}`;
}

/**
 * Sends queued pushes (push_outbox, migration 013). Without a sender (Firebase
 * not set up) every queued push is marked 'skipped', so switching push on later
 * never sends a pile of old alerts. A token Firebase says is dead is removed
 * from the person's preferences.
 */
export async function deliverQueuedPushes(db: DatabaseService, sender: PushSender | null, limit = BATCH) {
  return db.withTransaction(async (client) => {
    await client.query(
      `DELETE FROM push_outbox WHERE status <> 'queued' AND created_at < NOW() - make_interval(hours => $1)`,
      [KEEP_FINISHED_HOURS],
    );
    await client.query(
      `UPDATE push_outbox SET status = 'skipped', last_error = 'Too old to send'
       WHERE status = 'queued' AND created_at < NOW() - make_interval(mins => $1)`,
      [MAX_AGE_MINUTES],
    );
    const { rows } = await client.query(
      `SELECT o.id, o.user_id, o.type, o.title, o.body, o.action_url, o.attempts,
              p.fcm_token, COALESCE(p.push_enabled, FALSE) AS push_enabled, u.is_suspended
       FROM push_outbox o
       JOIN users u ON u.id = o.user_id AND u.deleted_at IS NULL
       LEFT JOIN notification_preferences p ON p.user_id = o.user_id
       WHERE o.status = 'queued'
       ORDER BY o.created_at
       LIMIT $1
       FOR UPDATE OF o SKIP LOCKED`,
      [limit],
    );
    const result = { sent: 0, failed: 0, skipped: 0, retry: 0 };
    const skip = async (id: string, reason: string) => {
      await client.query(`UPDATE push_outbox SET status = 'skipped', last_error = $2 WHERE id = $1`, [id, reason]);
      result.skipped++;
    };

    for (const row of rows) {
      if (!sender) {
        await skip(row.id, 'Push sending is not set up');
        continue;
      }
      if (row.is_suspended || !row.push_enabled || !row.fcm_token) {
        await skip(row.id, 'Push is off for this person');
        continue;
      }
      try {
        await sender.send({
          token: row.fcm_token,
          type: row.type,
          title: row.title,
          body: row.body,
          link: pushLink(row.action_url),
        });
        await client.query(
          `UPDATE push_outbox SET status = 'sent', sent_at = NOW(), attempts = attempts + 1, last_error = NULL WHERE id = $1`,
          [row.id],
        );
        result.sent++;
      } catch (err: any) {
        const code = err?.code ?? err?.errorInfo?.code;
        const message = String(code ?? err?.message ?? err).slice(0, 300);
        if (DEAD_TOKEN_CODES.has(code)) {
          await client.query(
            `UPDATE notification_preferences SET fcm_token = NULL, updated_at = NOW() WHERE user_id = $1 AND fcm_token = $2`,
            [row.user_id, row.fcm_token],
          );
          await client.query(
            `UPDATE push_outbox SET status = 'failed', attempts = attempts + 1, last_error = $2 WHERE id = $1`,
            [row.id, message],
          );
          result.failed++;
          continue;
        }
        const attempts = row.attempts + 1;
        const final = attempts >= MAX_PUSH_ATTEMPTS;
        await client.query(`UPDATE push_outbox SET attempts = $2, status = $3, last_error = $4 WHERE id = $1`, [
          row.id,
          attempts,
          final ? 'failed' : 'queued',
          message,
        ]);
        if (final) result.failed++;
        else result.retry++;
      }
    }
    return result;
  });
}

/**
 * Firebase Cloud Messaging from FIREBASE_SERVICE_ACCOUNT_JSON (the service
 * account key as one line of JSON). Returns null when push isn't set up or the
 * key can't be read.
 */
export function fcmSender(env = process.env, logger?: Logger): PushSender | null {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const app =
      getApps().find((a) => a.name === 'provecho-push') ??
      initializeApp({ credential: cert(JSON.parse(raw)) }, 'provecho-push');
    const messaging = getMessaging(app);
    return {
      async send(m) {
        await messaging.send({
          token: m.token,
          notification: { title: m.title, body: m.body },
          data: { type: m.type, link: m.link },
          // Web push only opens https links on tap.
          webpush: m.link.startsWith('https://') ? { fcmOptions: { link: m.link } } : undefined,
        });
      },
    };
  } catch (err: any) {
    logger?.error(`Push sending is off: FIREBASE_SERVICE_ACCOUNT_JSON could not be used (${err?.message ?? err})`);
    return null;
  }
}

@Injectable()
export class PushWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PushWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  readonly sender = fcmSender(process.env, this.logger);

  constructor(private readonly db: DatabaseService) {}

  isConfigured() {
    return this.sender !== null;
  }

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_PUSH_JOB === 'true') return;
    this.logger.log(this.sender ? 'Push sending is on (Firebase)' : 'Push sending is off: FIREBASE_SERVICE_ACCOUNT_JSON is not set');
    this.timer = setInterval(() => void this.tick(), 15_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const r = await deliverQueuedPushes(this.db, this.sender);
      if (r.sent || r.failed) this.logger.log(`Pushes: ${JSON.stringify(r)}`);
    } catch (err: any) {
      this.logger.warn(`Push run failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }
}
