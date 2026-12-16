import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { LogisticsService, MAX_CODE_ATTEMPTS } from '../../backend/src/pickups/logistics.service';
import { CostsService } from '../../backend/src/costs/costs.service';
import { PickupsController } from '../../backend/src/pickups/pickups.module';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  getListingQuantities,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Logistics: volunteer deliveries (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let claims: ClaimsService;
  let logistics: LogisticsService;
  let pickups: PickupsController;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    claims = new ClaimsService(db);
    logistics = new LogisticsService(db);
    pickups = new PickupsController(db, logistics);
    adminId = await insertUser(pool, 'admin');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  /** An approved, available volunteer based at the given point (default: 1 km from the test listings). */
  async function volunteer(opts: { lng?: number; lat?: number; radiusKm?: number; verified?: boolean } = {}) {
    const id = await insertUser(pool, 'volunteer');
    await pool.query(
      `INSERT INTO volunteers (user_id, city, area_label, base_location, service_radius_km, verification_status)
       VALUES ($1, 'Bengaluru', 'Indiranagar', ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4, $5)`,
      [id, opts.lng ?? 77.65, opts.lat ?? 12.98, opts.radiusKm ?? 10, opts.verified === false ? 'pending' : 'verified'],
    );
    return id;
  }

  async function volunteerDelivery(mode: 'volunteer' | 'self_pickup' = 'volunteer', qty = 5) {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    // Drop-off about 5 km north of the pickup point.
    await pool.query(
      `UPDATE organizations SET location = ST_SetSRID(ST_MakePoint(77.6408, 13.0234), 4326)::geography, exact_address = '9 Shelter Lane'
       WHERE id = $1`,
      [r.orgId],
    );
    const c = await claims.createClaim(r.userId, {
      listingId,
      requestedQuantity: qty,
      idempotencyKey: randomUUID(),
      deliveryMode: mode,
    });
    await claims.acceptClaim(donorId, c.claim_id);
    const { rows } = await pool.query(`SELECT id FROM pickups WHERE claim_id = $1`, [c.claim_id]);
    if (mode === 'volunteer') await ngoAgreesToFuel(rows[0].id);
    return { donorId, listingId, receiver: r, claimId: c.claim_id as string, pickupId: rows[0].id as string };
  }

  /** Volunteer delivery: the NGO agrees to pay the fuel estimate before volunteers are asked. */
  const ngoAgreesToFuel = async (pickupId: string) => {
    const { rows } = await pool.query(
      `SELECT c.receiver_user_id FROM pickups p JOIN claims c ON c.id = p.claim_id WHERE p.id = $1`,
      [pickupId],
    );
    await new CostsService(db).agree({ id: rows[0].receiver_user_id, role: 'receiver' }, pickupId);
  };

  const as = (id: string, role: string) => ({ user: { id, role } });
  const codes = async (pickupId: string) =>
    (await pool.query(`SELECT pickup_code, delivery_code FROM pickups WHERE id = $1`, [pickupId])).rows[0];

  it('offers volunteer deliveries only to nearby approved volunteers, and never the exact address', async () => {
    const near = await volunteer();
    const far = await volunteer({ lng: 77.2, lat: 28.6 }); // Delhi
    const pending = await volunteer({ verified: false });
    const d = await volunteerDelivery();
    const self = await volunteerDelivery('self_pickup');

    const nearTasks = await pickups.getVolunteerTasks(as(near, 'volunteer'));
    const ids = nearTasks.available.map((t: any) => t.id);
    expect(ids).toContain(d.pickupId);
    expect(ids).not.toContain(self.pickupId);
    const task = nearTasks.available.find((t: any) => t.id === d.pickupId)!;
    expect(task.exact_pickup_address).toBeUndefined();
    expect(task.trip_km).toBeCloseTo(5, 0);
    expect(task.distance_to_pickup_km).toBeGreaterThan(0);

    expect((await pickups.getVolunteerTasks(as(far, 'volunteer'))).available.map((t: any) => t.id)).not.toContain(d.pickupId);
    expect((await pickups.getVolunteerTasks(as(pending, 'volunteer'))).available).toEqual([]);

    // The nearby volunteer got told about it; the far one didn't.
    const { rows: n } = await pool.query(
      `SELECT user_id FROM notifications WHERE type = 'new_volunteer_task' AND user_id = ANY($1::uuid[])`,
      [[near, far]],
    );
    expect(n.map((x) => x.user_id)).toContain(near);
    expect(n.map((x) => x.user_id)).not.toContain(far);

    // Unavailable volunteers see no open tasks.
    await pickups.setAvailability(as(near, 'volunteer'), { isAvailable: false });
    expect((await pickups.getVolunteerTasks(as(near, 'volunteer'))).available).toEqual([]);
    await pickups.setAvailability(as(near, 'volunteer'), { isAvailable: true });
  });

  it('runs a delivery end to end with pickup and delivery codes', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery();
    const req = as(v, 'volunteer');

    await pickups.acceptVolunteerTask(req, d.pickupId);
    const { pickup_code, delivery_code } = await codes(d.pickupId);
    expect(pickup_code).toMatch(/^[0-9]{6}$/);
    expect(delivery_code).toMatch(/^[0-9]{6}$/);

    // The donor sees only the pickup code, the receiver only the delivery code.
    const donorView = (await claims.getMyClaims(d.donorId, 'donor')).find((c: any) => c.id === d.claimId)!;
    expect(donorView.pickup_code).toBe(pickup_code);
    expect(donorView.delivery_code).toBeUndefined();
    expect(donorView.volunteer_first_name).toBe('Test');
    const receiverView = (await claims.getMyClaims(d.receiver.userId, 'receiver')).find((c: any) => c.id === d.claimId)!;
    expect(receiverView.delivery_code).toBe(delivery_code);
    expect(receiverView.pickup_code).toBeUndefined();
    expect(receiverView.delivery_mode).toBe('volunteer');

    // The volunteer sees the addresses but not the codes.
    const mine = (await pickups.getVolunteerTasks(req)).assigned.find((t: any) => t.id === d.pickupId)!;
    expect(mine.exact_pickup_address).toBe('1 Test Road');
    expect(mine.drop_address).toBe('9 Shelter Lane');
    expect(mine.pickup_code).toBeUndefined();

    // Volunteer deliveries can't be pushed along without the codes.
    await expect(pickups.updateStatus(req, d.pickupId, { status: 'picked_up' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(pickups.confirmDelivery(req, d.pickupId, { code: delivery_code })).rejects.toBeInstanceOf(BadRequestException);

    await pickups.startTrip(req, d.pickupId);
    const wrong = pickup_code === '000000' ? '111111' : '000000';
    await expect(pickups.confirmPickup(req, d.pickupId, { code: wrong })).rejects.toThrow(/tries left/);
    // The wrong attempt was saved even though the request failed.
    expect((await pool.query(`SELECT pickup_code_attempts FROM pickups WHERE id = $1`, [d.pickupId])).rows[0].pickup_code_attempts).toBe(1);

    await expect(pickups.confirmPickup(req, d.pickupId, { code: pickup_code })).resolves.toEqual(
      expect.objectContaining({ status: 'picked_up' }),
    );
    await expect(pickups.confirmDelivery(req, d.pickupId, { code: delivery_code })).resolves.toEqual(
      expect.objectContaining({ status: 'delivered' }),
    );

    const { rows: claim } = await pool.query(`SELECT status::text FROM claims WHERE id = $1`, [d.claimId]);
    expect(claim[0].status).toBe('completed');
    const q = await getListingQuantities(pool, d.listingId);
    expect(q.reserved).toBe(0);
    const { rows: vol } = await pool.query(
      `SELECT completed_tasks_count, total_distance_km::float AS km FROM volunteers WHERE user_id = $1`,
      [v],
    );
    expect(vol[0].completed_tasks_count).toBe(1);
    expect(vol[0].km).toBeCloseTo(5, 0);
    const tasks = await pickups.getVolunteerTasks(req);
    expect(tasks.completed.map((t: any) => t.id)).toContain(d.pickupId);
    expect(tasks.assigned).toEqual([]);
  });

  it('locks the code after too many wrong tries', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery();
    const req = as(v, 'volunteer');
    await pickups.acceptVolunteerTask(req, d.pickupId);
    const { pickup_code } = await codes(d.pickupId);
    const wrong = pickup_code === '000000' ? '111111' : '000000';
    for (let i = 0; i < MAX_CODE_ATTEMPTS; i++) {
      await expect(pickups.confirmPickup(req, d.pickupId, { code: wrong })).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(pickups.confirmPickup(req, d.pickupId, { code: pickup_code })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets a volunteer decline or hand back a task, and stops offering it to them', async () => {
    const v1 = await volunteer();
    const v2 = await volunteer();
    const d = await volunteerDelivery();

    await pickups.declineTask(as(v1, 'volunteer'), d.pickupId);
    expect((await pickups.getVolunteerTasks(as(v1, 'volunteer'))).available.map((t: any) => t.id)).not.toContain(d.pickupId);

    await pickups.acceptVolunteerTask(as(v2, 'volunteer'), d.pickupId);
    await expect(pickups.acceptVolunteerTask(as(v1, 'volunteer'), d.pickupId)).rejects.toBeInstanceOf(BadRequestException);
    await pickups.releaseTask(as(v2, 'volunteer'), d.pickupId, { reason: 'Bike broke down' });

    const { rows } = await pool.query(`SELECT status::text, volunteer_user_id, pickup_code FROM pickups WHERE id = $1`, [d.pickupId]);
    expect(rows[0]).toEqual({ status: 'confirmed', volunteer_user_id: null, pickup_code: null });
    expect((await pickups.getVolunteerTasks(as(v2, 'volunteer'))).available.map((t: any) => t.id)).not.toContain(d.pickupId);
    const v3 = await volunteer();
    expect((await pickups.getVolunteerTasks(as(v3, 'volunteer'))).available.map((t: any) => t.id)).toContain(d.pickupId);
  });

  it('lets the receiver switch between self pickup and a volunteer until a volunteer takes it', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery('self_pickup');
    const rq = as(d.receiver.userId, 'receiver');

    expect((await pickups.getVolunteerTasks(as(v, 'volunteer'))).available.map((t: any) => t.id)).not.toContain(d.pickupId);
    await pickups.setDeliveryMode(rq, d.claimId, { mode: 'volunteer' });
    expect((await pickups.getVolunteerTasks(as(v, 'volunteer'))).available.map((t: any) => t.id)).not.toContain(d.pickupId);
    await ngoAgreesToFuel(d.pickupId);
    expect((await pickups.getVolunteerTasks(as(v, 'volunteer'))).available.map((t: any) => t.id)).toContain(d.pickupId);

    const stranger = await insertReceiver(pool);
    await expect(
      pickups.setDeliveryMode(as(stranger.userId, 'receiver'), d.claimId, { mode: 'self_pickup' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await pickups.acceptVolunteerTask(as(v, 'volunteer'), d.pickupId);
    await expect(pickups.setDeliveryMode(rq, d.claimId, { mode: 'self_pickup' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('puts a pickup on hold when a problem is reported, until an admin resolves it', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery('volunteer', 5);
    await pickups.acceptVolunteerTask(as(v, 'volunteer'), d.pickupId);
    const before = await getListingQuantities(pool, d.listingId);

    const outsider = await insertUser(pool, 'donor');
    await expect(
      pickups.reportProblem(as(outsider, 'donor'), d.pickupId, { reason: 'Not mine but reporting' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await pickups.reportProblem(as(d.donorId, 'donor'), d.pickupId, { reason: 'Volunteer did not arrive' });
    await expect(
      pickups.updateStatus(as(d.receiver.userId, 'receiver'), d.pickupId, { status: 'delivered' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    const { pickup_code } = await codes(d.pickupId);
    await expect(pickups.confirmPickup(as(v, 'volunteer'), d.pickupId, { code: pickup_code })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    const overview = await logistics.adminOverview();
    expect(overview.counts.disputed).toBeGreaterThanOrEqual(1);
    const row = overview.pickups.find((p: any) => p.id === d.pickupId)!;
    expect(row.status).toBe('disputed');
    expect(row.exact_pickup_address).toBeUndefined();
    expect(JSON.stringify(overview)).not.toContain('9 Shelter Lane');

    // Cancelled before collection: the food goes back on offer.
    await logistics.resolveDispute(adminId, d.pickupId, 'cancelled', 'Volunteer unreachable');
    const after = await getListingQuantities(pool, d.listingId);
    expect(after.available).toBe(before.available + 5);
    expect(after.reserved).toBe(before.reserved - 5);
    const { rows } = await pool.query(`SELECT status::text FROM claims WHERE id = $1`, [d.claimId]);
    expect(rows[0].status).toBe('cancelled');
  });

  it('lets an admin resume a pickup after a problem is cleared', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery();
    await pickups.acceptVolunteerTask(as(v, 'volunteer'), d.pickupId);
    await pickups.reportProblem(as(v, 'volunteer'), d.pickupId, { reason: 'Gate was locked' });
    await logistics.resolveDispute(adminId, d.pickupId, 'resume', 'Donor opened the gate');
    const { rows } = await pool.query(`SELECT status::text FROM pickups WHERE id = $1`, [d.pickupId]);
    expect(rows[0].status).toBe('volunteer_assigned');
    await expect(logistics.resolveDispute(adminId, d.pickupId, 'resume', 'again')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps the old self pickup flow working', async () => {
    const d = await volunteerDelivery('self_pickup');
    const rq = as(d.receiver.userId, 'receiver');
    await pickups.updateStatus(rq, d.pickupId, { status: 'picked_up' });
    await pickups.updateStatus(rq, d.pickupId, { status: 'delivered' });
    const { rows } = await pool.query(`SELECT status::text FROM claims WHERE id = $1`, [d.claimId]);
    expect(rows[0].status).toBe('completed');
  });

  it('saves the volunteer profile and needs it before showing open tasks', async () => {
    const id = await insertUser(pool, 'volunteer');
    await pool.query(`INSERT INTO volunteers (user_id, city, verification_status) VALUES ($1, 'Bengaluru', 'verified')`, [id]);
    const req = as(id, 'volunteer');
    expect((await pickups.getVolunteerTasks(req)).can_see_open_tasks).toBe(false);
    const profile = await pickups.updateVolunteerProfile(req, {
      areaLabel: 'Koramangala',
      lat: 12.93,
      lng: 77.62,
      serviceRadiusKm: 8,
      vehicleType: 'car',
      vehicleDetails: 'White hatchback',
    });
    expect(profile).toEqual(expect.objectContaining({ area_label: 'Koramangala', service_radius_km: 8, vehicle_type: 'car', profile_ready: true }));
    expect((await pickups.getVolunteerTasks(req)).can_see_open_tasks).toBe(true);
  });

  it('gives the volunteer and a self-pickup receiver map points only once they may see the address', async () => {
    const v = await volunteer();
    const d = await volunteerDelivery();
    const req = as(v, 'volunteer');
    const offer = (await pickups.getVolunteerTasks(req)).available.find((t: any) => t.id === d.pickupId)!;
    expect(offer.pickup_lat).toBeUndefined();
    await pickups.acceptVolunteerTask(req, d.pickupId);
    const mine = (await pickups.getVolunteerTasks(req)).assigned.find((t: any) => t.id === d.pickupId)!;
    expect(mine.drop_lat).toBeCloseTo(13.0234, 4);
    expect(mine.drop_lng).toBeCloseTo(77.6408, 4);
    expect(typeof mine.pickup_lat).toBe('number');

    // Self pickup: no point while the request is pending, the exact point once accepted.
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 2, idempotencyKey: randomUUID(), deliveryMode: 'self_pickup' });
    const pending = (await claims.getMyClaims(r.userId, 'receiver')).find((x: any) => x.id === c.claim_id)!;
    expect(pending.pickup_lat).toBeNull();
    await claims.acceptClaim(donorId, c.claim_id);
    const accepted = (await claims.getMyClaims(r.userId, 'receiver')).find((x: any) => x.id === c.claim_id)!;
    expect(typeof accepted.pickup_lat).toBe('number');
    expect(typeof accepted.own_lat).toBe('number');
  });

  it('flags requests from receivers who have not had food recently as a fair share', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const fresh = await insertReceiver(pool);
    const servedToday = await insertReceiver(pool);
    const servedLongAgo = await insertReceiver(pool);
    for (const [r, sql] of [
      [servedToday, `NOW() - INTERVAL '2 hours'`],
      [servedLongAgo, `NOW() - INTERVAL '10 days'`],
    ] as const) {
      await pool.query(
        `INSERT INTO receiver_profiles (user_id, organization_id, last_received_at) VALUES ($1, $2, ${sql})`,
        [r.userId, r.orgId],
      );
    }
    const ids: Record<string, string> = {};
    for (const [name, r] of Object.entries({ fresh, servedToday, servedLongAgo })) {
      ids[name] = (await claims.createClaim(r.userId, { listingId, requestedQuantity: 2, idempotencyKey: randomUUID() })).claim_id;
    }
    const view = await claims.getMyClaims(donorId, 'donor');
    const byId = (id: string) => view.find((c: any) => c.id === id)!;
    expect(byId(ids.fresh)).toEqual(expect.objectContaining({ receiver_fair_share: true, receiver_days_since_food: null }));
    expect(byId(ids.servedToday)).toEqual(expect.objectContaining({ receiver_fair_share: false, receiver_days_since_food: 0 }));
    expect(byId(ids.servedLongAgo)).toEqual(expect.objectContaining({ receiver_fair_share: true, receiver_days_since_food: 10 }));
    expect(view.length).toBe(3);
  });
});
