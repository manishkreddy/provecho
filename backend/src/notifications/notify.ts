/**
 * One place to create notifications from code. The database applies each
 * person's preferences and queues emails (migration 011), so callers only say
 * who, what and where to go. Bodies must never contain exact addresses or
 * handover codes: they can be emailed.
 */
export type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number | null }> };

export async function notifyUsers(
  db: Queryable,
  userIds: (string | null | undefined)[],
  type: string,
  title: string,
  body: string,
  url: string,
  dedupeKey?: string,
): Promise<void> {
  const ids = [...new Set(userIds.filter((u): u is string => !!u))];
  if (ids.length === 0) return;
  await db.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url, dedupe_key)
     SELECT u, $2, $3, $4, $5, CASE WHEN $6::text IS NULL THEN NULL ELSE $6::text END
     FROM unnest($1::uuid[]) AS u
     ON CONFLICT DO NOTHING`,
    [ids, type, title.slice(0, 200), body.slice(0, 600), url, dedupeKey ?? null],
  );
}

/** Same message to every admin. */
export async function notifyAdminUsers(db: Queryable, type: string, title: string, body: string, url: string): Promise<void> {
  await db.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url)
     SELECT id, $1, $2, $3, $4 FROM users WHERE role = 'admin' AND is_active AND NOT is_suspended AND deleted_at IS NULL`,
    [type, title.slice(0, 200), body.slice(0, 600), url],
  );
}
