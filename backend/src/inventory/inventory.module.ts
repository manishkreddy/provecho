import { Injectable, Module } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';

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
      }>(
        `SELECT ir.id AS reservation_id, ir.claim_id, ir.listing_id, ir.reserved_quantity
         FROM inventory_reservations ir
         WHERE ir.status = 'active' AND ir.expires_at <= NOW()
         FOR UPDATE OF ir`,
      );

      for (const item of expired) {
        await client.query(
          `UPDATE inventory_reservations SET status = 'expired', released_at = NOW() WHERE id = $1`,
          [item.reservation_id],
        );

        await client.query(
          `UPDATE claims SET status = 'expired', updated_at = NOW() WHERE id = $1 AND status = 'pending'`,
          [item.claim_id],
        );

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

@Module({
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
