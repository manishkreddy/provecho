import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { DatabaseService } from '../common/database.service';

/** Something that can send one email. nodemailer in production, a fake in tests. */
export interface EmailSender {
  send(message: { to: string; subject: string; text: string; html: string; replyTo?: string }): Promise<void>;
}

export const MAX_EMAIL_ATTEMPTS = 3;
const BATCH = 10;
/** A queued email older than this is dropped instead of sent late. */
const MAX_AGE_HOURS = 24;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function siteUrl(): string {
  const first = (process.env.FRONTEND_URL || '').split(',')[0]?.trim().replace(/\/$/, '');
  return first || 'https://provecho-mu.vercel.app';
}

export function renderEmail(row: { subject: string; body: string; action_url: string | null }) {
  const site = siteUrl();
  const link = row.action_url ? `${site}${row.action_url.startsWith('/') ? '' : '/'}${row.action_url}` : site;
  const settings = `${site}/notifications`;
  const text =
    `${row.body}\n\nOpen Provecho: ${link}\n\n--\n` +
    `You get this email because of your notification settings. Change them here: ${settings}\n`;
  const html =
    `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1c241f">` +
    `<h2 style="margin:0 0 12px;font-size:18px">${esc(row.subject)}</h2>` +
    `<p style="font-size:15px;line-height:1.5">${esc(row.body)}</p>` +
    `<p><a href="${esc(link)}" style="display:inline-block;background:#166a45;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Open Provecho</a></p>` +
    `<p style="font-size:12px;color:#5b665f">You get this email because of your notification settings. ` +
    `<a href="${esc(settings)}">Change them</a>.</p></div>`;
  return { subject: `[Provecho] ${row.subject}`, text, html };
}

/**
 * Sends queued emails. Without a sender (SMTP not set up) every queued email is
 * marked 'skipped', so turning email on later never sends a pile of old mail.
 */
export async function deliverQueuedEmails(db: DatabaseService, sender: EmailSender | null, limit = BATCH) {
  return db.withTransaction(async (client) => {
    await client.query(
      `UPDATE email_outbox SET status = 'skipped', last_error = 'Too old to send'
       WHERE status = 'queued' AND created_at < NOW() - make_interval(hours => $1)`,
      [MAX_AGE_HOURS],
    );
    const { rows } = await client.query(
      `SELECT o.id, o.subject, o.body, o.action_url, o.attempts, u.email, u.is_suspended
       FROM email_outbox o JOIN users u ON u.id = o.user_id AND u.deleted_at IS NULL
       WHERE o.status = 'queued'
       ORDER BY o.created_at
       LIMIT $1
       FOR UPDATE OF o SKIP LOCKED`,
      [limit],
    );
    const result = { sent: 0, failed: 0, skipped: 0, retry: 0 };
    for (const row of rows) {
      if (!sender) {
        await client.query(`UPDATE email_outbox SET status = 'skipped', last_error = 'Email sending is not set up' WHERE id = $1`, [row.id]);
        result.skipped++;
        continue;
      }
      if (row.is_suspended || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email) || row.email.endsWith('@deleted.invalid')) {
        await client.query(`UPDATE email_outbox SET status = 'skipped', last_error = 'No usable address' WHERE id = $1`, [row.id]);
        result.skipped++;
        continue;
      }
      try {
        await sender.send({ to: row.email, ...renderEmail(row) });
        await client.query(`UPDATE email_outbox SET status = 'sent', sent_at = NOW(), attempts = attempts + 1, last_error = NULL WHERE id = $1`, [row.id]);
        result.sent++;
      } catch (err: any) {
        const attempts = row.attempts + 1;
        const final = attempts >= MAX_EMAIL_ATTEMPTS;
        await client.query(
          `UPDATE email_outbox SET attempts = $2, status = $3, last_error = $4 WHERE id = $1`,
          [row.id, attempts, final ? 'failed' : 'queued', String(err?.message ?? err).slice(0, 300)],
        );
        if (final) result.failed++;
        else result.retry++;
      }
    }
    return result;
  });
}

/** SMTP settings from the environment. Returns null when email isn't set up. */
export function smtpSender(env = process.env): EmailSender | null {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  const port = Number(env.SMTP_PORT) || 587;
  const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  const from = env.EMAIL_FROM?.trim() || `Provecho <${user}>`;
  return {
    async send(m) {
      await transport.sendMail({ from, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text, html: m.html });
    },
  };
}

@Injectable()
export class EmailWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  readonly sender = smtpSender();

  constructor(private readonly db: DatabaseService) {}

  isConfigured() {
    return this.sender !== null;
  }

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_EMAIL_JOB === 'true') return;
    this.logger.log(this.sender ? 'Email sending is on (SMTP)' : 'Email sending is off: SMTP_HOST, SMTP_USER and SMTP_PASS are not set');
    this.timer = setInterval(() => void this.tick(), 30_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const r = await deliverQueuedEmails(this.db, this.sender);
      if (r.sent || r.failed) this.logger.log(`Emails: ${JSON.stringify(r)}`);
    } catch (err: any) {
      this.logger.warn(`Email run failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }
}
