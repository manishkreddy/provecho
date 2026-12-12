import { Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { REDIS_URL } from '../common/redis-config';
import { notifyUsers } from '../notifications/notify';
import { sendPickupReminders } from '../notifications/scheduled-alerts';

@Injectable()
export class InventoryService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Releases expired active reservations and returns reserved quantity back to available_quantity
   * if the listing has not yet expired.
   */
  async releaseExpiredReservations(): Promise<number> {
    return this.db.withTransaction(async (client) => {
      const { rows: expired } = await client.query<{
        reservation_id: string;
        claim_id: string;
        listing_id: string;
        reserved_quantity: number;
        receiver_user_id: string;
        donor_user_id: string;
        title: string;
      }>(
        `SELECT ir.id AS reservation_id, ir.claim_id, ir.listing_id, ir.reserved_quantity,
                c.receiver_user_id, fl.donor_user_id, fl.title
         FROM inventory_reservations ir
         JOIN claims c ON c.id = ir.claim_id
         JOIN food_listings fl ON fl.id = ir.listing_id
         WHERE ir.status = 'active' AND ir.expires_at <= NOW()
         FOR UPDATE OF ir`,
      );

      for (const item of expired) {
        await client.query(
          `UPDATE inventory_reservations SET status = 'expired', released_at = NOW() WHERE id = $1`,
          [item.reservation_id],
        );

        const { rowCount: timedOut } = await client.query(
          `UPDATE claims SET status = 'expired', updated_at = NOW() WHERE id = $1 AND status = 'pending'`,
          [item.claim_id],
        );
        if (timedOut) {
          await notifyUsers(
            client,
            [item.receiver_user_id],
            'request_expired',
            'Your request timed out',
            `The donor didn't answer your request for "${item.title}" in time, so it was released. You can look for other food.`,
            '/find-food',
            `expired:${item.claim_id}:receiver`,
          );
          await notifyUsers(
            client,
            [item.donor_user_id],
            'request_expired',
            'A request timed out',
            `A request for "${item.title}" expired because it wasn't answered. The food is available to others again.`,
            '/dashboard/donor',
            `expired:${item.claim_id}:donor`,
          );
        }

        await client.query(
          `UPDATE food_listings
           SET available_quantity = available_quantity + $2,
               reserved_quantity = GREATEST(0, reserved_quantity - $2),
               status = CASE
                 WHEN status NOT IN ('active', 'partially_claimed', 'claimed') THEN status
                 WHEN safe_until <= NOW() THEN 'expired'::listing_status
                 WHEN (available_quantity + $2) = total_quantity THEN 'active'::listing_status
                 ELSE 'partially_claimed'::listing_status
               END,
               updated_at = NOW()
           WHERE id = $1`,
          [item.listing_id, item.reserved_quantity],
        );

        await client.query(
          `INSERT INTO listing_events (listing_id, event_type, payload)
           VALUES ($1, 'reservation_expired', $2)`,
          [item.listing_id, JSON.stringify({ claimId: item.claim_id, quantity: item.reserved_quantity })],
        );
      }

      return expired.length;
    });
  }
}

/**
 * Marks open donations as expired once their safe-to-eat time or pickup window has passed,
 * so they can't stay requestable. Returns how many were expired.
 */
export async function expireListings(db: DatabaseService): Promise<number> {
  const { rows } = await db.query(
    `UPDATE food_listings
     SET status = 'expired', updated_at = NOW()
     WHERE status IN ('active', 'partially_claimed')
       AND (safe_until <= NOW() OR (pickup_window_end IS NOT NULL AND pickup_window_end <= NOW()))
     RETURNING id, donor_user_id, title, available_quantity, quantity_unit`,
  );
  for (const l of rows) {
    if (Number(l.available_quantity) > 0) {
      await notifyUsers(
        db,
        [l.donor_user_id],
        'listing_expired',
        'A donation expired',
        `"${l.title}" ran out of safe time with ${Number(l.available_quantity)} ${l.quantity_unit} left. Next time, a shorter pickup window or a smaller batch may help.`,
        '/dashboard/donor',
        `listing_expired:${l.id}`,
      );
    }
  }
  return rows.length;
}

/** Everything the one-minute job does: expiry, reminders. */
export async function runScheduledWork(db: DatabaseService) {
  await expireListings(db);
  await sendPickupReminders(db);
}

/**
 * Without Redis there is no job queue, so run the expiry check in-process every minute.
 * (With Redis, NotificationsModule schedules the same work as a repeating job.)
 */
@Injectable()
export class InProcessExpiryJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InProcessExpiryJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly inventory: InventoryService,
  ) {}

  onModuleInit() {
    if (REDIS_URL || process.env.NODE_ENV === 'test' || process.env.DISABLE_EXPIRY_JOB === 'true') return;
    this.timer = setInterval(() => void this.tick(), 60_000);
    this.timer.unref();
    void this.tick();
    this.logger.log('Expiry check running in-process every minute (no Redis configured)');
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.inventory.releaseExpiredReservations();
      await runScheduledWork(this.db);
    } catch (err: any) {
      this.logger.warn(`Expiry check failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }
}

@Module({
  providers: [InventoryService, InProcessExpiryJob],
  exports: [InventoryService],
})
export class InventoryModule {}
