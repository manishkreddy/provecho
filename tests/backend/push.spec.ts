import { Pool } from 'pg';
import { DatabaseService } from '../../backend/src/common/database.service';
import { notifyUsers } from '../../backend/src/notifications/notify';
import { PushMessage, PushSender, deliverQueuedPushes, fcmSender, pushLink } from '../../backend/src/notifications/push.service';
import { TEST_DATABASE_URL, TestDatabase, createTestDatabase, insertUser } from './helpers/test-database';

describe('push setup', () => {
  it('is off without FIREBASE_SERVICE_ACCOUNT_JSON', () => {
    expect(fcmSender({} as any)).toBeNull();
    expect(fcmSender({ FIREBASE_SERVICE_ACCOUNT_JSON: '  ' } as any)).toBeNull();
  });

  it('is off, without throwing, when the key is not valid JSON', () => {
    expect(fcmSender({ FIREBASE_SERVICE_ACCOUNT_JSON: 'not json' } as any)).toBeNull();
  });

  it('turns relative action URLs into links on the site', () => {
    const old = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'https://provecho.example/, http://localhost:3000';
    expect(pushLink('/food/1')).toBe('https://provecho.example/food/1');
    expect(pushLink(null)).toBe('https://provecho.example');
    process.env.FRONTEND_URL = old;
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Push queue (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const outbox = async (userId: string) =>
    (await pool.query(`SELECT * FROM push_outbox WHERE user_id = $1 ORDER BY created_at`, [userId])).rows;
  const prefs = (userId: string, cols: Record<string, unknown>) => {
    const keys = Object.keys(cols);
    return pool.query(
      `INSERT INTO notification_preferences (user_id, ${keys.join(', ')}) VALUES ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')})
       ON CONFLICT (user_id) DO UPDATE SET ${keys.map((k) => `${k} = EXCLUDED.${k}`).join(', ')}`,
      [userId, ...keys.map((k) => cols[k])],
    );
  };
  const fakeSender = (impl?: (m: PushMessage) => Promise<void>) => {
    const sent: PushMessage[] = [];
    const sender: PushSender = {
      async send(m) {
        if (impl) await impl(m);
        sent.push(m);
      },
    };
    return { sender, sent };
  };
  const drain = (sender: PushSender | null) => deliverQueuedPushes(db, sender, 500);
  const notifyOne = (userId: string, type = 'request_received', url = '/dashboard/donor') =>
    notifyUsers(db, [userId], type, 'New request', 'A shelter asked for your food.', url);

  it('queues a push only for people with push on and a device token', async () => {
    const on = await insertUser(pool, 'receiver');
    const noToken = await insertUser(pool, 'receiver');
    const off = await insertUser(pool, 'receiver');
    await prefs(on, { push_enabled: true, fcm_token: 'tok-on' });
    await prefs(noToken, { push_enabled: true });
    await prefs(off, { push_enabled: false, fcm_token: 'tok-off' });

    await notifyUsers(db, [on, noToken, off], 'request_accepted', 'Food request accepted', 'Accepted.', '/dashboard/receiver');

    expect(await outbox(on)).toHaveLength(1);
    expect(await outbox(noToken)).toHaveLength(0);
    expect(await outbox(off)).toHaveLength(0);
  });

  it('respects the category switches, because switched-off notifications are never created', async () => {
    const u = await insertUser(pool, 'receiver');
    await prefs(u, { push_enabled: true, fcm_token: 'tok', nearby_food_alerts: false });
    await notifyOne(u, 'new_nearby_food', '/food/x');
    expect(await outbox(u)).toHaveLength(0);
  });

  it('sends with the current token and a link, then marks it sent', async () => {
    const u = await insertUser(pool, 'donor');
    await prefs(u, { push_enabled: true, fcm_token: 'old-token' });
    await notifyOne(u);
    await prefs(u, { fcm_token: 'new-token' });

    const { sender, sent } = fakeSender();
    await drain(sender);

    expect(sent.find((m) => m.token === 'old-token')).toBeUndefined();
    const mine = sent.filter((m) => m.token === 'new-token');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ type: 'request_received', title: 'New request' });
    expect(mine[0].link).toMatch(/\/dashboard\/donor$/);
    expect((await outbox(u))[0].status).toBe('sent');
  });

  it('skips the queue when push is not set up', async () => {
    const u = await insertUser(pool, 'donor');
    await prefs(u, { push_enabled: true, fcm_token: 'tok' });
    await notifyOne(u);
    await drain(null);
    expect((await outbox(u))[0].status).toBe('skipped');
  });

  it('removes a dead token and stops trying', async () => {
    const u = await insertUser(pool, 'donor');
    await prefs(u, { push_enabled: true, fcm_token: 'dead' });
    await notifyOne(u);

    const { sender } = fakeSender(async (m) => {
      if (m.token === 'dead') throw Object.assign(new Error('gone'), { code: 'messaging/registration-token-not-registered' });
    });
    await drain(sender);

    expect((await outbox(u))[0].status).toBe('failed');
    const { rows } = await pool.query(`SELECT fcm_token FROM notification_preferences WHERE user_id = $1`, [u]);
    expect(rows[0].fcm_token).toBeNull();
  });

  it('retries other errors, then gives up', async () => {
    const u = await insertUser(pool, 'donor');
    await prefs(u, { push_enabled: true, fcm_token: 'flaky' });
    await notifyOne(u);

    const { sender } = fakeSender(async (m) => {
      if (m.token === 'flaky') throw new Error('Firebase unavailable');
    });
    await drain(sender);
    expect((await outbox(u))[0]).toMatchObject({ status: 'queued', attempts: 1 });
    await drain(sender);
    await drain(sender);
    expect((await outbox(u))[0]).toMatchObject({ status: 'failed', attempts: 3 });
  });

  it('drops pushes that waited too long', async () => {
    const u = await insertUser(pool, 'donor');
    await prefs(u, { push_enabled: true, fcm_token: 'late' });
    await notifyOne(u);
    await pool.query(`UPDATE push_outbox SET created_at = NOW() - INTERVAL '1 hour' WHERE user_id = $1`, [u]);

    const { sender, sent } = fakeSender();
    await drain(sender);
    expect(sent.find((m) => m.token === 'late')).toBeUndefined();
    expect((await outbox(u))[0].status).toBe('skipped');
  });
});
