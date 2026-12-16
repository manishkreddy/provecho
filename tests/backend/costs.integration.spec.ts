import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { __setRoadDistanceFetch } from '../../backend/src/common/road-distance';
import { costShares, fuelCost, packagingCost, routeKm } from '../../backend/src/costs/cost-rules';
import { CostsService } from '../../backend/src/costs/costs.service';
import { ListingsService } from '../../backend/src/listings/listings.service';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

const SETTINGS = {
  fuel_price_per_litre: 111.68,
  mileage_two_wheeler: 45,
  mileage_car: 15,
  mileage_van: 10,
  road_distance_factor: 1.3,
  round_trip: true,
};

describe('cost rules', () => {
  it('estimates fuel as distance / mileage x fuel price', () => {
    expect(routeKm(5, SETTINGS)).toBe(13); // 5 km x 1.3 road factor x 2 (round trip)
    expect(fuelCost(13, SETTINGS)).toBe(32.26); // 13 / 45 x 111.68
    expect(fuelCost(13, SETTINGS, 'car')).toBe(96.79);
    expect(fuelCost(13, SETTINGS, 'bicycle')).toBe(0);
    expect(routeKm(5, { ...SETTINGS, round_trip: false })).toBe(6.5);
  });

  it('adds packaging and splits the total without any margin', () => {
    expect(packagingCost([{ quantity: 10, unit_cost: 8 }, { quantity: 3, unit_cost: '2.50' }])).toBe(87.5);
    const shared = costShares('shared', 32.26, 87.5, 30);
    expect(shared.donor + shared.receiver).toBeCloseTo(119.76, 2);
    expect(shared.donor).toBe(35.93);
    expect(costShares('community_fund', 10, 5).fund).toBe(15);
    expect(costShares('volunteer', 10, 5)).toEqual(
      expect.objectContaining({ receiver: 0, donor: 0, fund: 0, covered_by_volunteer: 10, covered_by_donor_in_kind: 5 }),
    );
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Delivery costs and the community fund (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let claims: ClaimsService;
  let costs: CostsService;
  let logistics: LogisticsService;
  let listings: ListingsService;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    claims = new ClaimsService(db);
    costs = new CostsService(db);
    logistics = new LogisticsService(db);
    listings = new ListingsService(db);
    adminId = await insertUser(pool, 'admin');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  async function volunteer(vehicle = 'two_wheeler') {
    const id = await insertUser(pool, 'volunteer');
    await pool.query(
      `INSERT INTO volunteers (user_id, city, area_label, base_location, vehicle_type, verification_status)
       VALUES ($1, 'Bengaluru', 'Indiranagar', ST_SetSRID(ST_MakePoint(77.65, 12.98), 4326)::geography, $2, 'verified')`,
      [id, vehicle],
    );
    return id;
  }

  /**
   * Requests can now only choose 'receiver' (the NGO pays the fuel) or 'donor' (donor-sponsored).
   * Older pickups may still carry the arrangements that are no longer offered, so tests of those
   * create a normal request and then set the old arrangement directly.
   */
  async function request(arrangement: string, extra: Record<string, unknown> = {}) {
    const offered = arrangement === 'receiver' || arrangement === 'donor';
    const d = await newRequest(offered ? arrangement : 'receiver', offered ? extra : {});
    if (!offered) {
      const share = (extra.donorSharePercent as number | undefined) ?? null;
      await pool.query(`UPDATE claims SET cost_arrangement = $2, donor_share_percent = $3 WHERE id = $1`, [d.claimId, arrangement, share]);
      await pool.query(
        `UPDATE pickups SET cost_arrangement = $2, donor_share_percent = $3, receiver_agreed_total = NULL, donor_agreed_total = NULL WHERE id = $1`,
        [d.pickupId, arrangement, share],
      );
    }
    return d;
  }

  async function newRequest(arrangement: string, extra: Record<string, unknown> = {}) {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    // Drop-off 5 km north of the pickup point.
    await pool.query(
      `UPDATE organizations SET location = ST_SetSRID(ST_MakePoint(77.6408, 13.0234), 4326)::geography WHERE id = $1`,
      [r.orgId],
    );
    const c = await claims.createClaim(r.userId, {
      listingId,
      requestedQuantity: 5,
      idempotencyKey: randomUUID(),
      deliveryMode: 'volunteer',
      costArrangement: arrangement as any,
      ...extra,
    });
    await claims.acceptClaim(donorId, c.claim_id);
    const { rows } = await pool.query(`SELECT id FROM pickups WHERE claim_id = $1`, [c.claim_id]);
    return { donorId, listingId, receiver: r, claimId: c.claim_id as string, pickupId: rows[0].id as string };
  }

  const open = async (volunteerId: string) =>
    (await logistics.volunteerTasks(volunteerId)).available.map((t: any) => t.id);
  const as = (id: string, role: string) => ({ id, role });

  it('estimates fuel when the donor accepts, and waits for the paying receiver to agree to it', async () => {
    const v = await volunteer();
    const d = await request('receiver');
    expect(await open(v)).not.toContain(d.pickupId);
    expect((await costs.pickupCosts(as(d.receiver.userId, 'receiver'), d.pickupId)).missing_agreements).toEqual(['receiver']);
    await costs.agree(as(d.receiver.userId, 'receiver'), d.pickupId);
    const breakdown = await costs.pickupCosts(as(d.receiver.userId, 'receiver'), d.pickupId);
    expect(breakdown.estimate.route_km).toBeCloseTo(13, 0);
    expect(breakdown.estimate.fuel_cost).toBeGreaterThan(25);
    expect(breakdown.estimate.fuel_cost).toBeLessThan(40);
    expect(breakdown.shares.receiver).toBe(breakdown.estimate.total);
    expect(breakdown.ready).toBe(true);
    expect(await open(v)).toContain(d.pickupId);

    // Only people involved can see it.
    const stranger = await insertUser(pool, 'donor');
    await expect(costs.pickupCosts(as(stranger, 'donor'), d.pickupId)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses the routed road distance when a routing service is set up', async () => {
    const before = process.env.ORS_API_KEY;
    process.env.ORS_API_KEY = 'test-key';
    __setRoadDistanceFetch(() =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ routes: [{ summary: { distance: 9000 } }] }) }),
    );
    try {
      const v = await volunteer();
      const d = await request('receiver');
      const breakdown = await costs.pickupCosts(as(d.receiver.userId, 'receiver'), d.pickupId);
      expect(breakdown.estimate.route_km).toBe(18); // 9 km each way, trip back counted, no factor
      await costs.agree(as(d.receiver.userId, 'receiver'), d.pickupId);
      await logistics.acceptTask(v, d.pickupId);
      const { rows } = await pool.query(`SELECT distance_km::float AS km FROM pickups WHERE id = $1`, [d.pickupId]);
      expect(rows[0].km).toBe(9);
    } finally {
      if (before === undefined) delete process.env.ORS_API_KEY;
      else process.env.ORS_API_KEY = before;
      __setRoadDistanceFetch();
    }
  });

  it('waits for the donor to agree, and asks again when packaging changes the total', async () => {
    const v = await volunteer();
    const d = await request('donor');
    expect(await open(v)).not.toContain(d.pickupId);
    expect((await costs.pickupCosts(as(d.donorId, 'donor'), d.pickupId)).missing_agreements).toEqual(['donor']);

    await costs.agree(as(d.donorId, 'donor'), d.pickupId);
    expect(await open(v)).toContain(d.pickupId);

    const { rows: items } = await pool.query(`SELECT id, unit_cost::float FROM packaging_items ORDER BY name LIMIT 1`);
    const after = await costs.setPackaging(d.donorId, d.pickupId, [{ itemId: items[0].id, quantity: 10 }]);
    expect(after.estimate.packaging_cost).toBe(items[0].unit_cost * 10);
    expect(after.packaging).toHaveLength(1);
    expect(await open(v)).not.toContain(d.pickupId);
    await costs.agree(as(d.donorId, 'donor'), d.pickupId);
    expect(await open(v)).toContain(d.pickupId);

    // The receiver isn't asked for anything under this arrangement.
    await expect(costs.agree(as(d.receiver.userId, 'receiver'), d.pickupId)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lets the donor say no to sharing, so the receiver chooses again', async () => {
    const v = await volunteer();
    const d = await request('shared', { donorSharePercent: 30 });
    const b = await costs.pickupCosts(as(d.receiver.userId, 'receiver'), d.pickupId);
    expect(b.missing_agreements).toEqual(['receiver', 'donor']);
    expect(b.shares.donor + b.shares.receiver).toBeCloseTo(b.estimate.total, 2);

    await costs.declineSponsorship(d.donorId, d.pickupId);
    expect(await open(v)).not.toContain(d.pickupId);
    // Choosing to pay the fuel themselves counts as the receiver agreeing to it.
    await costs.setArrangement(d.receiver.userId, d.pickupId, 'receiver');
    expect(await open(v)).toContain(d.pickupId);
  });

  it('covers a delivery from the fund only when the fund has the money, and records the payout', async () => {
    const v = await volunteer();
    const d = await request('community_fund');
    expect(await open(v)).not.toContain(d.pickupId);
    expect((await costs.adminQueue()).approvals.map((a: any) => a.id)).toContain(d.pickupId);

    await expect(costs.approveFunding(adminId, d.pickupId)).rejects.toThrow(/available/);
    await costs.recordContribution(adminId, 500, 'Lakeview Rotary', 'Cheque received');
    const before = await costs.publicFund();
    expect(before.available).toBe(500);
    await costs.approveFunding(adminId, d.pickupId);
    const total = (await costs.pickupCosts(as(adminId, 'admin'), d.pickupId)).estimate.total;
    const mid = await costs.publicFund();
    expect(mid.available).toBeCloseTo(500 - total, 2);
    expect(mid.reserved).toBeCloseTo(total, 2);
    expect(await open(v)).toContain(d.pickupId);

    // Deliver it.
    await logistics.acceptTask(v, d.pickupId);
    // Costs are fixed once a volunteer has the task.
    const { rows: items } = await pool.query(`SELECT id FROM packaging_items LIMIT 1`);
    await expect(costs.setPackaging(d.donorId, d.pickupId, [{ itemId: items[0].id, quantity: 1 }])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    const { rows: c } = await pool.query(`SELECT pickup_code, delivery_code FROM pickups WHERE id = $1`, [d.pickupId]);
    await logistics.confirmPickup(v, d.pickupId, c[0].pickup_code);
    await logistics.confirmDelivery(v, d.pickupId, c[0].delivery_code);

    const after = await costs.pickupCosts(as(v, 'volunteer'), d.pickupId);
    expect(after.reimbursement.status).toBe('eligible');
    expect(after.reimbursement.amount).toBe(after.estimate.fuel_cost);
    expect((await costs.volunteerReimbursements(v)).waiting).toBe(after.estimate.fuel_cost);

    await costs.recordReimbursementPaid(adminId, d.pickupId, 'Paid by UPI on 12 Dec');
    const end = await costs.publicFund();
    expect(end.paid_out).toBeCloseTo(total, 2);
    expect(end.reserved).toBeCloseTo(0, 2);
    expect(end.entries.find((e: any) => e.entry_type === 'contribution')!.sponsor).toBe('Lakeview Rotary');
    expect(JSON.stringify(end)).not.toContain('Test meals'); // no delivery details in public
    await expect(costs.recordReimbursementPaid(adminId, d.pickupId, 'again')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('gives fund money back when the request is cancelled', async () => {
    const d = await request('community_fund');
    await costs.recordContribution(adminId, 200, undefined, undefined);
    const before = (await costs.publicFund()).available;
    await costs.approveFunding(adminId, d.pickupId);
    expect((await costs.publicFund()).available).toBeLessThan(before);
    await claims.rejectOrCancelClaim(d.receiver.userId, d.claimId, 'cancelled');
    expect((await costs.publicFund()).available).toBeCloseTo(before, 2);
    const { rows } = await pool.query(`SELECT status::text FROM pickups WHERE id = $1`, [d.pickupId]);
    expect(rows[0].status).toBe('cancelled');
  });

  it("doesn't owe a cyclist fuel, or a volunteer who chose to cover it", async () => {
    const bike = await volunteer('bicycle');
    const d = await request('receiver');
    await costs.agree(as(d.receiver.userId, 'receiver'), d.pickupId);
    await logistics.acceptTask(bike, d.pickupId);
    const { rows: c } = await pool.query(`SELECT pickup_code, delivery_code FROM pickups WHERE id = $1`, [d.pickupId]);
    await logistics.confirmPickup(bike, d.pickupId, c[0].pickup_code);
    await logistics.confirmDelivery(bike, d.pickupId, c[0].delivery_code);
    expect((await costs.pickupCosts(as(bike, 'volunteer'), d.pickupId)).reimbursement.status).toBe('not_applicable');

    const v = await volunteer();
    const d2 = await request('volunteer');
    await logistics.acceptTask(v, d2.pickupId);
    const { rows: c2 } = await pool.query(`SELECT pickup_code, delivery_code FROM pickups WHERE id = $1`, [d2.pickupId]);
    await logistics.confirmPickup(v, d2.pickupId, c2[0].pickup_code);
    await logistics.confirmDelivery(v, d2.pickupId, c2[0].delivery_code);
    expect((await costs.pickupCosts(as(v, 'volunteer'), d2.pickupId)).reimbursement.status).toBe('not_applicable');
  });

  it('asks the NGO to agree to the fuel only, never packaging, and shows the same figure before it requests', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    await pool.query(
      `UPDATE organizations SET location = ST_SetSRID(ST_MakePoint(77.6408, 13.0234), 4326)::geography WHERE id = $1`,
      [r.orgId],
    );
    const before = await costs.deliveryEstimate(r.userId, listingId);
    expect(before.fuel_cost).toBeGreaterThan(25);

    // No arrangement sent: the NGO pays the fuel.
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 5, idempotencyKey: randomUUID(), deliveryMode: 'volunteer' });
    await claims.acceptClaim(donorId, c.claim_id);
    const { rows } = await pool.query(`SELECT id FROM pickups WHERE claim_id = $1`, [c.claim_id]);
    const pickupId = rows[0].id as string;
    const { rows: items } = await pool.query(`SELECT id FROM packaging_items ORDER BY name LIMIT 1`);
    await costs.setPackaging(donorId, pickupId, [{ itemId: items[0].id, quantity: 10 }]);

    const b = await costs.pickupCosts(as(r.userId, 'receiver'), pickupId);
    expect(b.arrangement).toBe('receiver');
    expect(b.estimate.fuel_cost).toBe(before.fuel_cost);
    expect(b.estimate.packaging_cost).toBeGreaterThan(0);
    expect(b.shares.receiver).toBe(b.estimate.fuel_cost);
    expect((b as any).estimate.payable).toBe(b.estimate.fuel_cost);

    const v = await volunteer();
    expect(await open(v)).not.toContain(pickupId);
    await costs.agree(as(r.userId, 'receiver'), pickupId);
    const { rows: agreed } = await pool.query(`SELECT receiver_agreed_total::float AS t FROM pickups WHERE id = $1`, [pickupId]);
    expect(agreed[0].t).toBe(b.estimate.fuel_cost);
    expect(await open(v)).toContain(pickupId);
  });

  it('offers only NGO-paid fuel or donor-sponsored transport', async () => {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    for (const arrangement of ['shared', 'community_fund', 'admin_subsidy', 'volunteer']) {
      await expect(
        claims.createClaim(r.userId, {
          listingId,
          requestedQuantity: 1,
          idempotencyKey: randomUUID(),
          deliveryMode: 'volunteer',
          costArrangement: arrangement as any,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    const d = await request('receiver');
    await expect(costs.setArrangement(d.receiver.userId, d.pickupId, 'community_fund')).rejects.toBeInstanceOf(BadRequestException);
    await costs.setArrangement(d.receiver.userId, d.pickupId, 'donor');
    expect((await costs.pickupCosts(as(d.donorId, 'donor'), d.pickupId)).missing_agreements).toEqual(['donor']);
  });

  it('updates open estimates when an admin changes the fuel price', async () => {
    const d = await request('receiver');
    await costs.agree(as(d.receiver.userId, 'receiver'), d.pickupId);
    const before = (await costs.pickupCosts(as(adminId, 'admin'), d.pickupId)).estimate.fuel_cost;
    await costs.updateSettings(adminId, {
      fuelPricePerLitre: 223.36,
      mileageTwoWheeler: 45,
      mileageCar: 15,
      mileageVan: 10,
      roadDistanceFactor: 1.3,
      roundTrip: true,
    });
    const after = (await costs.pickupCosts(as(adminId, 'admin'), d.pickupId)).estimate.fuel_cost;
    expect(after).toBeCloseTo(before * 2, 1);
    // The receiver agreed to the old total, so the task waits for them again.
    expect((await costs.pickupCosts(as(adminId, 'admin'), d.pickupId)).missing_agreements).toEqual(['receiver']);
    await costs.updateSettings(adminId, {
      fuelPricePerLitre: 111.68,
      mileageTwoWheeler: 45,
      mileageCar: 15,
      mileageVan: 10,
      roadDistanceFactor: 1.3,
      roundTrip: true,
    });
  });

  it('shows an estimated transport cost on food cards when a location is given', async () => {
    const donorId = await insertUser(pool, 'donor');
    await insertListing(pool, donorId);
    const res = await listings.searchNearby({ lat: 13.0234, lng: 77.6408, sort: 'transport_cost' } as any);
    const item = res.items[0];
    expect(item.est_transport_cost).toBeGreaterThan(0);
    const none = await listings.searchNearby({} as any);
    expect(none.items[0].est_transport_cost).toBeNull();
  });
});
