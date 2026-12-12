/**
 * How long Provecho keeps personal data before deleting or blurring it.
 * docs/PERSONAL_DATA_SECURITY.md explains each rule. Change the numbers here
 * and the privacy policy together.
 */
export const RETENTION = {
  /** Notifications the person has read. */
  readNotificationsDays: 90,
  /** Any notification, read or not. */
  allNotificationsDays: 365,
  /** Pickup and delivery codes, once the handover is finished. */
  handoverCodesDays: 7,
  /** "Don't offer me this task again" markers. */
  taskDeclinesDays: 30,
  /** Processed background events about listings. */
  listingEventsDays: 90,
  /** Exact pickup address and GPS point of a finished listing. Only the area is kept after this. */
  exactAddressDays: 180,
  /** Email queue records (the message text also sits in notifications, which has its own limits). */
  emailQueueDays: 30,
  /** Admin audit log. Food safety incidents are kept separately and not deleted here. */
  auditLogDays: 3 * 365,
} as const;

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number | null }> };

export interface RetentionResult {
  notifications_deleted: number;
  handover_codes_cleared: number;
  task_declines_deleted: number;
  listing_events_deleted: number;
  addresses_blurred: number;
  emails_deleted: number;
  audit_logs_deleted: number;
}

const FINISHED_LISTING = `('completed', 'expired', 'cancelled', 'removed', 'claimed')`;

/** Applies every rule once. Safe to run repeatedly. */
export async function applyRetention(db: Queryable): Promise<RetentionResult> {
  const count = (r: { rowCount?: number | null }) => r.rowCount ?? 0;

  const notifications = await db.query(
    `DELETE FROM notifications
     WHERE (is_read AND created_at < NOW() - make_interval(days => $1))
        OR created_at < NOW() - make_interval(days => $2)`,
    [RETENTION.readNotificationsDays, RETENTION.allNotificationsDays],
  );

  const codes = await db.query(
    `UPDATE pickups SET pickup_code = NULL, delivery_code = NULL
     WHERE status IN ('delivered', 'no_show', 'cancelled')
       AND (pickup_code IS NOT NULL OR delivery_code IS NOT NULL)
       AND updated_at < NOW() - make_interval(days => $1)`,
    [RETENTION.handoverCodesDays],
  );

  const declines = await db.query(
    `DELETE FROM volunteer_task_declines WHERE created_at < NOW() - make_interval(days => $1)`,
    [RETENTION.taskDeclinesDays],
  );

  const events = await db.query(
    `DELETE FROM listing_events WHERE processed AND created_at < NOW() - make_interval(days => $1)`,
    [RETENTION.listingEventsDays],
  );

  // Keep the area (for reports and maps) but drop the street address, and snap
  // the point to a ~1 km grid. Never while a handover could still be going on.
  const addresses = await db.query(
    `UPDATE food_listings fl
     SET exact_pickup_address = 'Removed after ' || $1::int::text || ' days (area: ' || fl.approximate_area || ')',
         location = ST_SnapToGrid(fl.location::geometry, 0.01)::geography,
         pickup_instructions = NULL,
         address_redacted_at = NOW()
     WHERE fl.address_redacted_at IS NULL
       AND fl.status IN ${FINISHED_LISTING}
       AND fl.updated_at < NOW() - make_interval(days => $1::int)
       AND NOT EXISTS (
         SELECT 1 FROM claims c JOIN pickups p ON p.claim_id = c.id
         WHERE c.listing_id = fl.id AND p.status NOT IN ('delivered', 'no_show', 'cancelled')
       )`,
    [RETENTION.exactAddressDays],
  );

  const emails = await db.query(
    `DELETE FROM email_outbox WHERE created_at < NOW() - make_interval(days => $1)`,
    [RETENTION.emailQueueDays],
  );

  const audit = await db.query(
    `DELETE FROM audit_logs WHERE created_at < NOW() - make_interval(days => $1)`,
    [RETENTION.auditLogDays],
  );

  return {
    notifications_deleted: count(notifications),
    handover_codes_cleared: count(codes),
    task_declines_deleted: count(declines),
    listing_events_deleted: count(events),
    addresses_blurred: count(addresses),
    emails_deleted: count(emails),
    audit_logs_deleted: count(audit),
  };
}
