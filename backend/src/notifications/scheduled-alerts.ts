import { Queryable } from './notify';

/** Reminders go out when this little time is left before the food has to be collected. */
export const SELF_PICKUP_REMINDER_MINUTES = 90;
export const VOLUNTEER_REMINDER_MINUTES = 60;
/** At most this many receivers hear about one new donation. */
export const NEARBY_RECEIVER_ALERT_LIMIT = 25;

/**
 * Tells people the food they have agreed to move is about to run out of time.
 * Safe to run every minute: each pickup gets one reminder per person.
 */
export async function sendPickupReminders(db: Queryable): Promise<number> {
  const deadline = `LEAST(fl.safe_until, COALESCE(fl.pickup_window_end, fl.safe_until))`;
  const minutesLeft = `GREATEST(1, CEIL(EXTRACT(EPOCH FROM (${deadline} - NOW())) / 60))::int`;

  const receivers = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url, dedupe_key)
     SELECT c.receiver_user_id, 'pickup_reminder', 'Collect your food soon',
            'Collect "' || fl.title || '" within about ' || ${minutesLeft} || ' minutes, while it is still safe to eat.',
            '/dashboard/receiver', 'reminder:receiver:' || p.id
     FROM pickups p
     JOIN claims c ON c.id = p.claim_id
     JOIN food_listings fl ON fl.id = c.listing_id
     WHERE p.status = 'confirmed' AND p.delivery_mode = 'self_pickup' AND c.status = 'accepted'
       AND ${deadline} BETWEEN NOW() AND NOW() + make_interval(mins => $1)
     ON CONFLICT DO NOTHING`,
    [SELF_PICKUP_REMINDER_MINUTES],
  );

  const volunteers = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url, dedupe_key)
     SELECT p.volunteer_user_id, 'pickup_reminder', 'Your delivery is time-sensitive',
            '"' || fl.title || '" must reach the shelter within about ' || ${minutesLeft} || ' minutes.',
            '/dashboard/volunteer', 'reminder:volunteer:' || p.id
     FROM pickups p
     JOIN claims c ON c.id = p.claim_id
     JOIN food_listings fl ON fl.id = c.listing_id
     WHERE p.status IN ('volunteer_assigned', 'en_route', 'picked_up') AND p.volunteer_user_id IS NOT NULL
       AND c.status = 'accepted'
       AND ${deadline} BETWEEN NOW() AND NOW() + make_interval(mins => $1)
     ON CONFLICT DO NOTHING`,
    [VOLUNTEER_REMINDER_MINUTES],
  );
  return (receivers.rowCount ?? 0) + (volunteers.rowCount ?? 0);
}

/**
 * Tells verified receivers nearby, who accept this kind of food, about a new
 * donation. Uses the public area only. The receiver's own switch decides
 * whether it reaches them.
 */
export async function alertNearbyReceivers(db: Queryable, listingId: string): Promise<number> {
  const res = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url, dedupe_key)
     SELECT o.owner_user_id, 'new_nearby_food', 'New food near you',
            fl.available_quantity::numeric::text || ' ' || fl.quantity_unit || ' of "' || fl.title || '" in ' || fl.approximate_area || '.',
            '/food/' || fl.id, 'nearby:' || fl.id
     FROM food_listings fl
     JOIN food_categories fc ON fc.id = fl.category_id
     JOIN organizations o ON o.verification_status = 'verified' AND o.owner_user_id <> fl.donor_user_id
     JOIN receiver_profiles rp ON rp.user_id = o.owner_user_id
     JOIN users u ON u.id = o.owner_user_id AND u.is_active AND NOT u.is_suspended AND u.deleted_at IS NULL AND u.role = 'receiver'
     WHERE fl.id = $1 AND fl.status = 'active' AND fl.available_quantity > 0
       AND ST_DWithin(o.location, fl.location, COALESCE(rp.max_pickup_radius_km, 10) * 1000)
       AND (COALESCE(array_length(rp.accepted_categories, 1), 0) = 0 OR fc.slug = ANY(rp.accepted_categories))
       AND NOT (COALESCE(fl.diet_type, '') = ANY(COALESCE(rp.dietary_restrictions, '{}')))
     ORDER BY ST_Distance(o.location, fl.location)
     LIMIT ${NEARBY_RECEIVER_ALERT_LIMIT}
     ON CONFLICT DO NOTHING`,
    [listingId],
  );
  return res.rowCount ?? 0;
}
