import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { InventoryService, expireListings, runScheduledWork } from '../../backend/src/inventory/inventory.module';
import { EmailSender, deliverQueuedEmails, renderEmail, smtpSender } from '../../backend/src/notifications/email.service';
import { alertNearbyReceivers, sendPickupReminders } from '../../backend/src/notifications/scheduled-alerts';
import { notifyUsers } from '../../backend/src/notifications/notify';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

describe('email rendering and setup', () => {
  it('builds a plain and HTML email with a link and no raw HTML from the message', () => {
    const m = renderEmail({ subject: 'Food <b>delivered</b>', body: 'Thanks & bye', action_url: '/dashboard' });
    expect(m.subject).toBe('[Provecho] Food <b>delivered</b>');
    expect(m.html).toContain('Food &lt;b&gt;delivered&lt;/b&gt;');
    expect(m.html).toContain('Thanks &amp; bye');
    expect(m.text).toContain('/dashboard');
    expect(m.text).toContain('/notifications');
  });

  it('is off unless host, user and password are all set', () => {
    expect(smtpSender({} as any)).toBeNull();
    expect(smtpSender({ SMTP_HOST: 'smtp.example.com', SMTP_USER: 'a@example.com' } as any)).toBeNull();
    expect(smtpSender({ SMTP_HOST: 'smtp.example.com', SMTP_USER: 'a@example.com', SMTP_PASS: 'x' } as any)).not.toBeNull();
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Notifications, preferences and email (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let claims: ClaimsService;
  let inventory: InventoryService;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    claims = new ClaimsService(db);
    inventory = new InventoryService(db);
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const notes = async (userId: string, type?: string) =>
    (await pool.query(`SELECT * FROM notifications WHERE user_id = $1 AND ($2::text IS NULL OR type = $2) ORDER BY created_at`, [userId, type ?? null]))
      .rows;
  const outbox = async (userId: string) => (await pool.query(`SELECT * FROM email_outbox WHERE user_id = $1`, [userId])).rows;
  const setPrefs = (userId: string, cols: Record<string, boolean>) => {
    const keys = Object.keys(cols);
    return pool.query(
      `INSERT INTO notification_preferences (user_id, ${keys.join(', ')}) VALUES ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')})
       ON CONFLICT (user_id) DO UPDATE SET ${keys.map((k) => `${k} = EXCLUDED.${k}`).join(', ')}`,
      [userId, ...keys.map((k) => cols[k])],
    );
  };

  async function request(opts: { quantity?: number } = {}) {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: opts.quantity ?? 20 });
    const r = await insertReceiver(pool);
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 5, idempotencyKey: randomUUID() });
    return { donorId, listingId, receiver: r, claimId: c.claim_id as string, key: c };
  }

  it('tells the donor about a new request once, and queues an email', async () => {
    const { donorId, claimId } = await request();
    const got = await notes(donorId, 'request_received');
    expect(got).toHaveLength(1);
    expect(got[0].body).not.toMatch(/Test Org|Road/); // no names or addresses
    expect(got[0].dedupe_key).toBe(`request:${claimId}`);
    const mail = await outbox(donorId);
    expect(mail).toHaveLength(1);
    expect(mail[0].status).toBe('queued');
  });

  it('tells the receiver when a request is declined, and the donor when it is cancelled', async () => {
    const a = await request();
    await claims.rejectOrCancelClaim(a.donorId, a.claimId, 'rejected', 'Already given away');
    const rejected = await notes(a.receiver.userId, 'request_rejected');
    expect(rejected[0].body).toContain('Already given away');

    const b = await request();
    await claims.rejectOrCancelClaim(b.receiver.userId, b.claimId, 'cancelled');
    expect(await notes(b.donorId, 'request_cancelled')).toHaveLength(1);
  });

  it('tells both people when a request times out', async () => {
    const { donorId, receiver, claimId } = await request();
    await pool.query(`UPDATE inventory_reservations SET expires_at = NOW() - INTERVAL '1 minute' WHERE claim_id = $1`, [claimId]);
    await inventory.releaseExpiredReservations();
    expect(await notes(receiver.userId, 'request_expired')).toHaveLength(1);
    expect(await notes(donorId, 'request_expired')).toHaveLength(1);
  });

  it('tells the donor when a donation expires with food left, but not when it is all taken', async () => {
    const donorId = await insertUser(pool, 'donor');
    const left = await insertListing(pool, donorId, { quantity: 10 });
    await pool.query(`UPDATE food_listings SET safe_until = NOW() - INTERVAL '1 minute' WHERE id = $1`, [left]);
    await expireListings(db);
    expect(await notes(donorId, 'listing_expired')).toHaveLength(1);
    await expireListings(db);
    expect(await notes(donorId, 'listing_expired')).toHaveLength(1);
  });

  it('follows the preferences: switched-off updates are dropped, safety alerts are not', async () => {
    const userId = await insertUser(pool, 'receiver');
    await setPrefs(userId, { claim_updates: false });
    await notifyUsers(db, [userId], 'request_accepted', 'Accepted', 'x', '/');
    await notifyUsers(db, [userId], 'food_safety_alert', 'Safety', 'x', '/');
    expect((await notes(userId)).map((n) => n.type)).toEqual(['food_safety_alert']);

    await setPrefs(userId, { in_app_enabled: false, claim_updates: true });
    await notifyUsers(db, [userId], 'request_accepted', 'Accepted', 'x', '/');
    await notifyUsers(db, [userId], 'verification_update', 'Verified', 'x', '/');
    expect((await notes(userId)).map((n) => n.type)).toEqual(['food_safety_alert', 'verification_update']);
  });

  it('only emails people who allow it, except food safety alerts', async () => {
    const userId = await insertUser(pool, 'receiver');
    await setPrefs(userId, { email_enabled: false });
    await notifyUsers(db, [userId], 'request_accepted', 'Accepted', 'x', '/');
    expect(await outbox(userId)).toHaveLength(0);
    expect(await notes(userId, 'request_accepted')).toHaveLength(1); // still in the app
    await notifyUsers(db, [userId], 'food_safety_alert', 'Safety', 'x', '/');
    expect(await outbox(userId)).toHaveLength(1);
    await notifyUsers(db, [userId], 'new_volunteer_task', 'Task', 'x', '/'); // in-app only type
    expect(await outbox(userId)).toHaveLength(1);
  });

  it('sends nothing to deleted accounts', async () => {
    const userId = await insertUser(pool, 'donor');
    await pool.query(`UPDATE users SET deleted_at = NOW(), is_active = FALSE WHERE id = $1`, [userId]);
    await notifyUsers(db, [userId], 'request_received', 'Hi', 'x', '/');
    expect(await notes(userId)).toHaveLength(0);
  });

  it('reminds a receiver once when self-pickup food is about to run out', async () => {
    const { listingId, receiver, donorId, claimId } = await request();
    await claims.acceptClaim(donorId, claimId);
    await pool.query(`UPDATE food_listings SET safe_until = NOW() + INTERVAL '40 minutes' WHERE id = $1`, [listingId]);
    await sendPickupReminders(pool);
    await sendPickupReminders(pool);
    const got = await notes(receiver.userId, 'pickup_reminder');
    expect(got).toHaveLength(1);
    expect(got[0].body).toMatch(/within about (39|40) minutes/);
    await runScheduledWork(db);
    expect(await notes(receiver.userId, 'pickup_reminder')).toHaveLength(1);
  });

  it('alerts nearby receivers who accept the food, and nobody else', async () => {
    const donorId = await insertUser(pool, 'donor');
    const near = await insertReceiver(pool);
    await pool.query(`INSERT INTO receiver_profiles (user_id, organization_id, max_pickup_radius_km, accepted_categories) VALUES ($1, $2, 10, '{}')`, [near.userId, near.orgId]);
    const fussy = await insertReceiver(pool);
    await pool.query(`INSERT INTO receiver_profiles (user_id, organization_id, max_pickup_radius_km, accepted_categories) VALUES ($1, $2, 10, '{bakery}')`, [fussy.userId, fussy.orgId]);
    const far = await insertReceiver(pool);
    await pool.query(`INSERT INTO receiver_profiles (user_id, organization_id, max_pickup_radius_km, accepted_categories) VALUES ($1, $2, 10, '{}')`, [far.userId, far.orgId]);
    await pool.query(`UPDATE organizations SET location = ST_SetSRID(ST_MakePoint(78.4867, 17.385), 4326)::geography WHERE id = $1`, [far.orgId]);
    const quiet = await insertReceiver(pool);
    await pool.query(`INSERT INTO receiver_profiles (user_id, organization_id, max_pickup_radius_km, accepted_categories) VALUES ($1, $2, 10, '{}')`, [quiet.userId, quiet.orgId]);
    await setPrefs(quiet.userId, { nearby_food_alerts: false });

    const listingId = await insertListing(pool, donorId, { quantity: 12 });
    expect(await alertNearbyReceivers(pool, listingId)).toBe(1); // only `near`: the quiet receiver's alert is dropped by their preference
    expect(await alertNearbyReceivers(pool, listingId)).toBe(0); // no repeats

    expect(await notes(near.userId, 'new_nearby_food')).toHaveLength(1);
    expect(await notes(fussy.userId, 'new_nearby_food')).toHaveLength(0);
    expect(await notes(far.userId, 'new_nearby_food')).toHaveLength(0);
    expect(await notes(quiet.userId, 'new_nearby_food')).toHaveLength(0);
    expect(await outbox(near.userId)).toHaveLength(0); // in-app only
  });

  describe('sending', () => {
    const sent: any[] = [];
    const good: EmailSender = { send: async (m) => void sent.push(m) };

    it('sends queued emails with the right address, then not again', async () => {
      const userId = await insertUser(pool, 'donor');
      await notifyUsers(db, [userId], 'request_received', 'New request', 'Please answer', '/dashboard/donor');
      const r = await deliverQueuedEmails(db, good, 500);
      expect(r.sent).toBeGreaterThanOrEqual(1);
      const mine = sent.find((m) => m.subject === '[Provecho] New request');
      expect(mine.to).toBe(`${userId}@test.example`);
      expect(mine.text).toContain('/dashboard/donor');
      expect((await outbox(userId))[0].status).toBe('sent');
      const again = await deliverQueuedEmails(db, good, 500);
      expect(again.sent).toBe(0);
    });

    it('retries a failing email, then gives up', async () => {
      const userId = await insertUser(pool, 'donor');
      await notifyUsers(db, [userId], 'request_received', 'Retry me', 'x', '/');
      const bad: EmailSender = { send: async () => { throw new Error('SMTP down'); } };
      await deliverQueuedEmails(db, bad, 500);
      expect((await outbox(userId))[0]).toEqual(expect.objectContaining({ status: 'queued', attempts: 1, last_error: 'SMTP down' }));
      await deliverQueuedEmails(db, bad, 500);
      await deliverQueuedEmails(db, bad, 500);
      expect((await outbox(userId))[0].status).toBe('failed');
    });

    it('marks emails skipped, not queued for later, when email is not set up', async () => {
      const userId = await insertUser(pool, 'donor');
      await notifyUsers(db, [userId], 'request_received', 'No sender', 'x', '/');
      await deliverQueuedEmails(db, null, 500);
      expect((await outbox(userId))[0]).toEqual(expect.objectContaining({ status: 'skipped', last_error: 'Email sending is not set up' }));
      await deliverQueuedEmails(db, good, 500);
      expect((await outbox(userId))[0].status).toBe('skipped');
    });

    it('skips accounts without a usable address', async () => {
      const userId = await insertUser(pool, 'donor');
      await notifyUsers(db, [userId], 'request_received', 'Bad address', 'x', '/');
      await pool.query(`UPDATE users SET email = 'deleted-x@deleted.invalid' WHERE id = $1`, [userId]);
      await deliverQueuedEmails(db, good, 500);
      expect((await outbox(userId))[0].status).toBe('skipped');
    });
  });
});
