import { PushService } from '../../backend/src/notifications/push.service';
import { ListingsService } from '../../backend/src/listings/listings.service';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';

const prefs = (overrides: Record<string, unknown> = {}) => ({
  user_id: 'u1',
  push_enabled: true,
  fcm_token: 'tok-1',
  nearby_food_alerts: true,
  claim_updates: true,
  pickup_reminders: true,
  ...overrides,
});

describe('PushService', () => {
  const OLD_ENV = process.env;
  beforeEach(() => {
    process.env = { ...OLD_ENV };
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  });
  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('is a silent no-op when FIREBASE_SERVICE_ACCOUNT_JSON is not set', async () => {
    const db = { query: jest.fn() } as any;
    const push = new PushService(db);
    expect(push.isEnabled).toBe(false);
    await push.sendPush(['u1'], { type: 't', title: 'x', body: 'y' }, null);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('still records in-app notifications when push is disabled', async () => {
    const db = { query: jest.fn().mockResolvedValue({ rows: [] }) } as any;
    const push = new PushService(db);
    await push.notifyUsers(['u1', 'u1', 'u2'], {
      type: 'new_nearby_food',
      title: 'New food',
      body: 'b',
      category: 'nearby_food_alerts',
    });
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0][0]).toContain('INSERT INTO notifications');
    expect(db.query.mock.calls[0][1][0]).toEqual(['u1', 'u2']);
  });

  it('sends only to users whose category toggle is on', async () => {
    const db = {
      query: jest.fn().mockResolvedValue({
        rows: [prefs(), prefs({ user_id: 'u2', fcm_token: 'tok-2', claim_updates: false })],
      }),
    } as any;
    const send = jest.fn().mockResolvedValue('msg-id');
    const push = new PushService(db);
    push.setMessagingClient({ send } as any);

    await push.sendPush(['u1', 'u2'], { type: 'request_accepted', title: 'T', body: 'B', actionUrl: '/x' }, 'claim_updates');

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      token: 'tok-1',
      notification: { title: 'T', body: 'B' },
      data: { type: 'request_accepted', actionUrl: '/x' },
    });
  });

  it('adds an absolute click link when FRONTEND_URL is https', async () => {
    process.env.FRONTEND_URL = 'https://provecho.example/';
    const db = { query: jest.fn().mockResolvedValue({ rows: [prefs()] }) } as any;
    const send = jest.fn().mockResolvedValue('msg-id');
    const push = new PushService(db);
    push.setMessagingClient({ send } as any);

    await push.sendPush(['u1'], { type: 't', title: 'T', body: 'B', actionUrl: '/food/1' }, null);
    expect(send.mock.calls[0][0].webpush).toEqual({ fcmOptions: { link: 'https://provecho.example/food/1' } });
  });

  it('clears a dead FCM token and never throws', async () => {
    const db = {
      query: jest.fn().mockResolvedValueOnce({ rows: [prefs()] }).mockResolvedValue({ rows: [] }),
    } as any;
    const send = jest.fn().mockRejectedValue({ code: 'messaging/registration-token-not-registered' });
    const push = new PushService(db);
    push.setMessagingClient({ send } as any);

    await expect(push.sendPush(['u1'], { type: 't', title: 'T', body: 'B' }, null)).resolves.toBeUndefined();
    expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('SET fcm_token = NULL'), ['u1', 'tok-1']);
  });
});

describe('ListingsService match alerts', () => {
  it('alerts the top-ranked matching receivers', async () => {
    const matches = Array.from({ length: 25 }, (_, i) => ({ receiverUserId: `r${i}` }));
    const matching = { findEligibleReceivers: jest.fn().mockResolvedValue(matches) } as any;
    const push = { notifyUsers: jest.fn().mockResolvedValue(undefined) } as any;
    const service = new ListingsService({} as any, matching, push);

    await service.alertMatchingReceivers('l1', 'Biryani', 'Koramangala');

    const [ids, opts] = push.notifyUsers.mock.calls[0];
    expect(ids).toHaveLength(ListingsService.MAX_MATCH_ALERTS);
    expect(ids[0]).toBe('r0');
    expect(opts).toMatchObject({ type: 'new_nearby_food', category: 'nearby_food_alerts', actionUrl: '/food/l1' });
  });

  it('swallows matching errors', async () => {
    const matching = { findEligibleReceivers: jest.fn().mockRejectedValue(new Error('boom')) } as any;
    const push = { notifyUsers: jest.fn() } as any;
    const service = new ListingsService({} as any, matching, push);
    await expect(service.alertMatchingReceivers('l1', 't', 'a')).resolves.toBeUndefined();
    expect(push.notifyUsers).not.toHaveBeenCalled();
  });
});

describe('LogisticsService volunteer-assigned push', () => {
  it('pushes the donor and receiver after the task is taken', async () => {
    const client = {
      query: jest.fn().mockImplementation((sql: string) =>
        Promise.resolve(
          sql.trim().startsWith('UPDATE pickups')
            ? { rows: [{ id: 'p1', status: 'volunteer_assigned', claim_id: 'c1', receiver_user_id: 'r1', donor_user_id: 'd1', title: 'Biryani' }] }
            : { rows: [] },
        ),
      ),
    };
    const db = {
      query: jest.fn().mockResolvedValue({ rows: [{ verification_status: 'verified', is_available: true }] }),
      withTransaction: (fn: any) => fn(client),
    } as any;
    const push = { sendPush: jest.fn().mockResolvedValue(undefined) } as any;

    const result = await new LogisticsService(db, push).acceptTask('v1', 'p1');

    expect(result).toEqual({ id: 'p1', status: 'volunteer_assigned', claim_id: 'c1' });
    const [ids, payload, category] = push.sendPush.mock.calls[0];
    expect(ids).toEqual(['d1', 'r1']);
    expect(payload).toMatchObject({ type: 'volunteer_assigned', actionUrl: '/dashboard' });
    expect(payload.body).toContain('Biryani');
    expect(category).toBe('pickup_reminders');
  });
});
