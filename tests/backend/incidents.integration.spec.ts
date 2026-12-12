import { noMatches, pushStub } from './helpers/push-stub';
import { BadRequestException, ForbiddenException, HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { DonorsService } from '../../backend/src/donors/donors.service';
import { IncidentsService, MAX_REPORTS_PER_HOUR } from '../../backend/src/incidents/incidents.service';
import { ListingsService } from '../../backend/src/listings/listings.service';
import { PickupsController } from '../../backend/src/pickups/pickups.module';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  getListingQuantities,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

/**
 * Food safety incidents, batch suspension, donor posting restrictions and
 * volunteer vetting, against real Postgres with all migrations applied.
 */
const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Food safety incidents and volunteer vetting (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let incidents: IncidentsService;
  let claims: ClaimsService;
  let listings: ListingsService;
  let pickups: PickupsController;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    incidents = new IncidentsService(db);
    claims = new ClaimsService(db, pushStub());
    listings = new ListingsService(db, noMatches(), pushStub());
    pickups = new PickupsController(db, new LogisticsService(db, pushStub()));
    adminId = await insertUser(pool, 'admin');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const asUser = (id: string, role: 'donor' | 'receiver' | 'volunteer' | 'admin') => ({ id, role });

  async function claimAndAccept(receiverId: string, listingId: string, donorId: string, qty = 5) {
    const c = await claims.createClaim(receiverId, { listingId, requestedQuantity: qty, idempotencyKey: randomUUID() });
    await claims.acceptClaim(donorId, c.claim_id);
    return c.claim_id as string;
  }

  async function pickupFor(claimId: string): Promise<string> {
    const { rows } = await pool.query(`SELECT id FROM pickups WHERE claim_id = $1`, [claimId]);
    return rows[0].id;
  }

  async function notificationsFor(userId: string) {
    const { rows } = await pool.query(`SELECT type, title, body FROM notifications WHERE user_id = $1`, [userId]);
    return rows as Array<{ type: string; title: string; body: string }>;
  }

  async function sameBatch(listingId: string, otherListingId: string) {
    await pool.query(
      `UPDATE food_listings SET batch_id = (SELECT batch_id FROM food_listings WHERE id = $1) WHERE id = $2`,
      [listingId, otherListingId],
    );
  }

  it('pauses the whole batch at once when someone who received the food reports spoiled food', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingA = await insertListing(pool, donorId, { quantity: 20 });
    const listingB = await insertListing(pool, donorId, { quantity: 20 });
    const unrelated = await insertListing(pool, donorId, { quantity: 20 });
    await sameBatch(listingA, listingB);

    // Receiver 1 has collected and received food from A.
    const r1 = await insertReceiver(pool);
    const delivered = await claimAndAccept(r1.userId, listingA, donorId);
    await pickups.updateStatus({ user: { id: r1.userId, role: 'receiver' } }, await pickupFor(delivered), { status: 'delivered' });
    // Receiver 2 has an accepted request on B, not collected yet. Receiver 3 has a pending request on B.
    const r2 = await insertReceiver(pool);
    const accepted = await claimAndAccept(r2.userId, listingB, donorId, 4);
    const r3 = await insertReceiver(pool);
    const pending = await claims.createClaim(r3.userId, { listingId: listingB, requestedQuantity: 3, idempotencyKey: randomUUID() });

    const result = await incidents.report(asUser(r1.userId, 'receiver'), {
      listingId: listingA,
      category: 'spoiled',
      description: 'The rice smelled sour when we opened it.',
      foodConsumed: 'no',
      someoneUnwell: 'no',
    });

    expect(result.autoSuspended).toBe(true);
    expect(result.status).toBe('receivers_notified');
    expect(result.reference).toMatch(/^INC-[0-9A-F]{8}$/);

    // Both listings in the batch are paused; the unrelated listing is not.
    const a = await getListingQuantities(pool, listingA);
    const b = await getListingQuantities(pool, listingB);
    expect(a.status).toBe('suspended');
    expect(b.status).toBe('suspended');
    expect((await getListingQuantities(pool, unrelated)).status).toBe('active');
    // Requests not yet collected are cancelled and their quantity is back on the (paused) listing.
    expect(b.available).toBe(20);
    expect(b.reserved).toBe(0);
    const { rows: claimRows } = await pool.query(
      `SELECT c.id, c.status::text, p.status::text AS pickup_status FROM claims c LEFT JOIN pickups p ON p.claim_id = c.id
       WHERE c.id = ANY($1::uuid[])`,
      [[delivered, accepted, pending.claim_id]],
    );
    const byId = Object.fromEntries(claimRows.map((r) => [r.id, r]));
    expect(byId[delivered].status).toBe('completed');
    expect(byId[accepted].status).toBe('cancelled');
    expect(byId[accepted].pickup_status).toBe('cancelled');
    expect(byId[pending.claim_id].status).toBe('cancelled');

    // The receiver who got the food gets the urgent alert; others are told their request stopped.
    const r1Notes = await notificationsFor(r1.userId);
    expect(r1Notes.some((n) => n.type === 'food_safety_alert' && n.body.includes('do not consume'))).toBe(true);
    expect((await notificationsFor(r2.userId)).some((n) => n.type === 'request_cancelled')).toBe(true);
    expect((await notificationsFor(r3.userId)).some((n) => n.type === 'request_cancelled')).toBe(true);
    // Admins and the donor are told; the donor's message names no receiver.
    expect((await notificationsFor(adminId)).some((n) => n.type === 'food_safety_admin')).toBe(true);
    const donorNotes = await notificationsFor(donorId);
    expect(donorNotes.some((n) => n.type === 'food_safety_review')).toBe(true);
    expect(donorNotes.map((n) => n.body).join(' ')).not.toContain('Test receiver');

    // No one can claim a paused listing, and the donor can't accept old requests on it.
    const r4 = await insertReceiver(pool);
    await expect(
      claims.createClaim(r4.userId, { listingId: listingA, requestedQuantity: 1, idempotencyKey: randomUUID() }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // The admin sees the whole batch trail and the history.
    const detail = await incidents.adminGet(result.id);
    expect(detail.incident.affected_receivers_count).toBe(1);
    expect(detail.batch.listings).toHaveLength(2);
    expect(detail.batch.handovers).toHaveLength(3);
    expect(detail.actions.map((x: any) => x.action)).toEqual(['reported', 'batch_suspended', 'receivers_notified']);
    expect(detail.incident.evidence_snapshot.listings).toHaveLength(2);
  });

  it("doesn't pause food on a report from someone with no link to it, but tells the admins", async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const stranger = await insertUser(pool, 'receiver');

    const result = await incidents.report(asUser(stranger, 'receiver'), {
      listingId,
      category: 'suspected_illness',
      description: 'Heard people got sick from this.',
    });

    expect(result.autoSuspended).toBe(false);
    expect(result.status).toBe('reported');
    expect((await getListingQuantities(pool, listingId)).status).toBe('active');
    const { rows } = await pool.query(`SELECT severity FROM food_safety_incidents WHERE id = $1`, [result.id]);
    expect(rows[0].severity).toBe('high');

    // An admin can still pause it by hand.
    const manual = await incidents.suspendBatch(result.id, adminId, 'Checked with the donor');
    expect(manual.pausedListings).toBe(1);
    expect((await getListingQuantities(pool, listingId)).status).toBe('suspended');
  });

  it("doesn't pause food for a low-risk report such as wrong information", async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const r = await insertReceiver(pool);
    await claimAndAccept(r.userId, listingId, donorId);

    const result = await incidents.report(asUser(r.userId, 'receiver'), {
      listingId,
      category: 'incorrect_information',
      description: 'Listed as 20 portions, there were about 15.',
    });
    expect(result.autoSuspended).toBe(false);
    expect((await getListingQuantities(pool, listingId)).status).not.toBe('suspended');
  });

  it('adds a second report from the same person to the first, and limits reports per hour', async () => {
    const donorId = await insertUser(pool, 'donor');
    const reporter = await insertUser(pool, 'receiver');
    const first = await insertListing(pool, donorId);
    const a = await incidents.report(asUser(reporter, 'receiver'), { listingId: first, category: 'other', description: 'First report' });
    const b = await incidents.report(asUser(reporter, 'receiver'), { listingId: first, category: 'other', description: 'More detail' });
    expect(b.addedToExisting).toBe(true);
    expect(b.id).toBe(a.id);

    for (let i = 1; i < MAX_REPORTS_PER_HOUR; i++) {
      const l = await insertListing(pool, donorId);
      await incidents.report(asUser(reporter, 'receiver'), { listingId: l, category: 'other', description: `Report ${i}` });
    }
    const extra = await insertListing(pool, donorId);
    const err = await incidents
      .report(asUser(reporter, 'receiver'), { listingId: extra, category: 'other', description: 'One too many' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect(err.getStatus()).toBe(429);
  });

  it('never deletes incident records or rewrites their history', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const r = await incidents.report(asUser(donorId, 'donor'), { listingId, category: 'other', description: 'Wrong label' });
    await expect(pool.query(`DELETE FROM food_safety_incidents WHERE id = $1`, [r.id])).rejects.toThrow(/cannot be deleted/);
    await expect(pool.query(`DELETE FROM food_safety_incident_actions WHERE incident_id = $1`, [r.id])).rejects.toThrow(
      /cannot be deleted/,
    );
    await expect(
      pool.query(`UPDATE food_safety_incident_actions SET notes = 'changed' WHERE incident_id = $1`, [r.id]),
    ).rejects.toThrow(/cannot be changed/);
  });

  it('only records an escalation with the authority and reference, and a resolution with an outcome', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const r = await incidents.report(asUser(donorId, 'donor'), { listingId, category: 'other', description: 'Check this' });

    await expect(
      incidents.adminUpdate(adminId, r.id, { status: 'escalated_to_authorities' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await incidents.adminUpdate(adminId, r.id, {
      status: 'escalated_to_authorities',
      authorityName: 'Food Safety Officer, BBMP East',
      authorityReference: 'FSO/2026/123',
    });
    await expect(incidents.adminUpdate(adminId, r.id, { status: 'resolved' })).rejects.toBeInstanceOf(BadRequestException);
    await incidents.adminUpdate(adminId, r.id, { status: 'closed', resolution: 'Mislabelled, no risk found' });
    await expect(incidents.adminUpdate(adminId, r.id, { notes: 'late note' })).rejects.toBeInstanceOf(BadRequestException);

    const { rows } = await pool.query(`SELECT status, authority_reference FROM food_safety_incidents WHERE id = $1`, [r.id]);
    expect(rows[0]).toEqual({ status: 'closed', authority_reference: 'FSO/2026/123' });
  });

  it('lets an admin pause a donor from publishing (drafts still allowed) and reinstate them', async () => {
    const donorId = await insertUser(pool, 'donor');
    await new DonorsService(db).saveMine(donorId, {
      category: 'household',
      displayName: 'Test household',
      publicArea: 'Indiranagar',
      city: 'Bengaluru',
    });
    const { rows: cat } = await pool.query(`SELECT id FROM food_categories LIMIT 1`);
    const dto: any = {
      categoryId: cat[0].id,
      title: 'Dal rice',
      totalQuantity: 10,
      quantityUnit: 'portions',
      preparedAt: new Date(Date.now() - 3600_000).toISOString(),
      safeUntil: new Date(Date.now() + 3 * 3600_000).toISOString(),
      city: 'Bengaluru',
      approximateArea: 'Indiranagar',
      exactPickupAddress: '1 Test Road',
      latitude: 12.97,
      longitude: 77.64,
      storageMethod: 'hot_held',
      packagingCondition: 'sealed_food_grade',
      donorSafetyConfirmed: true,
      foodForm: 'cooked',
      dietType: 'vegetarian',
    };

    await expect(incidents.setPostingRestriction(adminId, donorId, true, '')).rejects.toBeInstanceOf(BadRequestException);
    await incidents.setPostingRestriction(adminId, donorId, true, 'Food safety report under review');
    await expect(listings.createListing(donorId, dto)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(listings.createListing(donorId, { ...dto, isDraft: true })).resolves.toHaveProperty('id');
    expect((await incidents.listForDonor(donorId)).postingRestricted).toBe(true);

    await incidents.setPostingRestriction(adminId, donorId, false, undefined);
    const first = await listings.createListing(donorId, dto);
    // A later listing can join the same batch, but only the donor's own.
    const second = await listings.createListing(donorId, { ...dto, sameBatchAsListingId: first.id });
    expect(second.batch_id).toBe(first.batch_id);
    const other = await insertUser(pool, 'donor');
    await expect(listings.createListing(other, { ...dto, sameBatchAsListingId: first.id })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('keeps a paused listing paused when a request on it is cancelled', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const r = await insertReceiver(pool);
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 2, idempotencyKey: randomUUID() });
    await pool.query(`UPDATE food_listings SET status = 'suspended' WHERE id = $1`, [listingId]);
    await claims.rejectOrCancelClaim(r.userId, c.claim_id, 'cancelled');
    expect((await getListingQuantities(pool, listingId)).status).toBe('suspended');
  });

  it("stops volunteers taking pickups or seeing open tasks until an admin approves them", async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId);
    const r = await insertReceiver(pool);
    const claimId = await claimAndAccept(r.userId, listingId, donorId);
    const pickupId = await pickupFor(claimId);

    const volunteerId = await insertUser(pool, 'volunteer');
    // A volunteer with their area set, near the pickup point.
    await pool.query(
      `INSERT INTO volunteers (user_id, city, area_label, base_location)
       VALUES ($1, 'Bengaluru', 'Indiranagar', ST_SetSRID(ST_MakePoint(77.64, 12.97), 4326)::geography)`,
      [volunteerId],
    );
    await pool.query(`UPDATE pickups SET delivery_mode = 'volunteer', cost_arrangement = 'volunteer', is_direct_collection = FALSE WHERE id = $1`, [pickupId]);
    const req = { user: { id: volunteerId, role: 'volunteer' } };

    expect((await pickups.getVolunteerProfile(req)).verification_status).toBe('pending');
    expect((await pickups.getVolunteerTasks(req)).available).toEqual([]);
    await expect(pickups.acceptVolunteerTask(req, pickupId)).rejects.toBeInstanceOf(ForbiddenException);

    await pool.query(`UPDATE volunteers SET verification_status = 'verified' WHERE user_id = $1`, [volunteerId]);
    const tasks = (await pickups.getVolunteerTasks(req)).available;
    expect(tasks.map((t: any) => t.id)).toContain(pickupId);
    expect(tasks.find((t: any) => t.id === pickupId)?.exact_pickup_address).toBeUndefined();
    await pickups.acceptVolunteerTask(req, pickupId);
    const mine = (await pickups.getVolunteerTasks(req)).assigned;
    expect(mine.find((t: any) => t.id === pickupId)?.exact_pickup_address).toBe('1 Test Road');
    expect(mine.find((t: any) => t.id === pickupId)?.drop_address).toBe('1 Test Road');
  });
});
