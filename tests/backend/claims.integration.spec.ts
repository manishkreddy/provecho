import { pushStub } from './helpers/push-stub';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  getListingQuantities,
  insertListing,
  insertReceiver,
  insertUser,
  lockListing,
} from './helpers/test-database';

/**
 * Integration tests for the claim & reservation flow against real Postgres.
 *
 * These exercise ClaimsService end to end through create_atomic_claim(), so the
 * row locking that prevents over-claiming is actually tested rather than mocked.
 * They need TEST_DATABASE_URL (Postgres + PostGIS); CI provides one.
 */
const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

if (!TEST_DATABASE_URL) {
  // eslint-disable-next-line no-console
  console.warn('Skipping claim-flow integration tests: TEST_DATABASE_URL is not set');
}

describeDb('Claim & reservation flow (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let service: ClaimsService;
  let donorId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    service = new ClaimsService(db, pushStub());
    donorId = await insertUser(pool, 'donor');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const claim = (receiverUserId: string, listingId: string, requestedQuantity: number, idempotencyKey = randomUUID()) =>
    service.createClaim(receiverUserId, { listingId, requestedQuantity, idempotencyKey });

  // Starts all requests while the listing is locked, then lets them race.
  // Keep each race at or below DatabaseService's pool size (20) so every request can block on the lock.
  async function race<T>(requests: Array<() => Promise<T>>, listingId: string) {
    const lock = await lockListing(pool, listingId);
    const pending = Promise.allSettled(requests.map((r) => r()));
    try {
      await lock.waitForBlocked(requests.length);
    } finally {
      await lock.release();
    }
    return pending;
  }

  async function receivers(n: number) {
    return Promise.all(Array.from({ length: n }, () => insertReceiver(pool)));
  }

  function expectConsistent(q: Awaited<ReturnType<typeof getListingQuantities>>) {
    expect(q.available).toBeGreaterThanOrEqual(0);
    expect(q.available + q.reserved).toBe(q.total);
    expect(q.reserved).toBe(q.activeReservations);
    expect(q.reserved).toBe(q.liveClaimQuantity);
  }

  describe('single claims', () => {
    it('reserves quantity and creates a pending claim with an active reservation', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 50 });

      const result = await claim(r.userId, listingId, 20);

      expect(result.claim_id).toBeDefined();
      expect(result.reservation_id).toBeDefined();
      expect(Number(result.remaining_available)).toBe(30);

      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 30, reserved: 20, status: 'partially_claimed' });
      expectConsistent(q);
    });

    it('marks the listing claimed when the last unit is reserved', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 10 });

      await claim(r.userId, listingId, 10);

      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 0, reserved: 10, status: 'claimed' });
    });

    it('rejects a claim larger than what is available', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 5 });

      await expect(claim(r.userId, listingId, 6)).rejects.toThrow(/exceeds available quantity/);
      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 5, reserved: 0, status: 'active' });
    });

    it('rejects a claim on a listing past its safe-to-eat deadline', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { safeUntilSql: `NOW() - INTERVAL '1 minute'` });

      await expect(claim(r.userId, listingId, 1)).rejects.toThrow(/safe-to-eat deadline/);
    });

    it('rejects claims from unverified receivers', async () => {
      const r = await insertReceiver(pool, 'pending');
      const listingId = await insertListing(pool, donorId);

      await expect(claim(r.userId, listingId, 1)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('returns the same claim when a request is retried with the same idempotency key', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 50 });
      const key = randomUUID();

      const first = await claim(r.userId, listingId, 10, key);
      const second = await claim(r.userId, listingId, 10, key);

      expect(second.claim_id).toBe(first.claim_id);
      expect(second.reservation_id).toBe(first.reservation_id);
      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 40, reserved: 10 });
    });
  });

  describe('concurrent claims', () => {
    it('never reserves more than available when many receivers race for the same listing', async () => {
      const listingId = await insertListing(pool, donorId, { quantity: 50 });
      const rs = await receivers(20);

      const results = await race(rs.map((r) => () => claim(r.userId, listingId, 10)), listingId);

      const ok = results.filter((x) => x.status === 'fulfilled');
      const failed = results.filter((x): x is PromiseRejectedResult => x.status === 'rejected');
      expect(ok).toHaveLength(5);
      expect(failed).toHaveLength(15);
      for (const f of failed) {
        expect(f.reason).toBeInstanceOf(BadRequestException);
        expect(f.reason.message).toMatch(/exceeds available quantity|no longer available/);
      }

      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 0, reserved: 50, status: 'claimed' });
      expectConsistent(q);
    });

    it('keeps quantities consistent with uneven concurrent requests', async () => {
      const listingId = await insertListing(pool, donorId, { quantity: 37 });
      const rs = await receivers(20);
      const sizes = rs.map((_, i) => (i % 7) + 1); // 1..7

      const results = await race(rs.map((r, i) => () => claim(r.userId, listingId, sizes[i])), listingId);

      const granted = results.reduce((sum, x, i) => (x.status === 'fulfilled' ? sum + sizes[i] : sum), 0);
      const q = await getListingQuantities(pool, listingId);
      expect(granted).toBeLessThanOrEqual(37);
      expect(q.reserved).toBe(granted);
      expectConsistent(q);
    });

    it('creates exactly one claim when the same request is retried concurrently', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 50 });
      const key = randomUUID();

      const results = await race(Array.from({ length: 8 }, () => () => claim(r.userId, listingId, 10, key)), listingId);

      const ok = results.filter((x): x is PromiseFulfilledResult<any> => x.status === 'fulfilled');
      expect(ok).toHaveLength(8);
      expect(new Set(ok.map((x) => x.value.claim_id)).size).toBe(1);

      const { rows } = await pool.query(`SELECT COUNT(*)::int AS n FROM claims WHERE idempotency_key = $1`, [key]);
      expect(rows[0].n).toBe(1);
      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 40, reserved: 10 });
      expectConsistent(q);
    });
  });

  describe('accept, reject and cancel', () => {
    it('accepting confirms the reservation and creates a pickup', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 20 });
      const { claim_id } = await claim(r.userId, listingId, 5);

      await expect(service.acceptClaim(donorId, claim_id)).resolves.toEqual({ claimId: claim_id, status: 'accepted' });

      const { rows } = await pool.query(
        `SELECT c.status::text AS claim, r.status::text AS reservation, p.status::text AS pickup
         FROM claims c JOIN inventory_reservations r ON r.claim_id = c.id LEFT JOIN pickups p ON p.claim_id = c.id
         WHERE c.id = $1`,
        [claim_id],
      );
      expect(rows[0]).toEqual({ claim: 'accepted', reservation: 'confirmed', pickup: 'confirmed' });
      expectConsistent(await getListingQuantities(pool, listingId));
    });

    it('only the listing owner can accept', async () => {
      const [r] = await receivers(1);
      const otherDonor = await insertUser(pool, 'donor');
      const listingId = await insertListing(pool, donorId);
      const { claim_id } = await claim(r.userId, listingId, 5);

      await expect(service.acceptClaim(otherDonor, claim_id)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejecting returns the quantity to the listing and releases the reservation', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 10 });
      const { claim_id } = await claim(r.userId, listingId, 10);

      await service.rejectOrCancelClaim(donorId, claim_id, 'rejected', 'Already collected');

      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 10, reserved: 0, status: 'active' });
      expectConsistent(q);
    });

    it('released quantity can be claimed again', async () => {
      const [a, b] = await receivers(2);
      const listingId = await insertListing(pool, donorId, { quantity: 10 });
      const first = await claim(a.userId, listingId, 10);
      await expect(claim(b.userId, listingId, 1)).rejects.toThrow();

      await service.rejectOrCancelClaim(a.userId, first.claim_id, 'cancelled');
      await claim(b.userId, listingId, 10);

      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 0, reserved: 10, status: 'claimed' });
      expectConsistent(q);
    });

    it('a racing reject and cancel only returns the quantity once', async () => {
      const [r] = await receivers(1);
      const listingId = await insertListing(pool, donorId, { quantity: 30 });
      const { claim_id } = await claim(r.userId, listingId, 12);

      const results = await Promise.allSettled([
        service.rejectOrCancelClaim(donorId, claim_id, 'rejected'),
        service.rejectOrCancelClaim(r.userId, claim_id, 'cancelled'),
        service.rejectOrCancelClaim(donorId, claim_id, 'rejected'),
      ]);

      expect(results.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
      const q = await getListingQuantities(pool, listingId);
      expect(q).toMatchObject({ available: 30, reserved: 0 });
      expectConsistent(q);
    });

    it('concurrent claims and cancellations never push the listing over its total', async () => {
      const listingId = await insertListing(pool, donorId, { quantity: 20 });
      const first = await receivers(4);
      const held = await Promise.all(first.map((r) => claim(r.userId, listingId, 5)));

      const late = await receivers(10);
      await Promise.allSettled([
        ...held.slice(0, 2).map((c, i) => service.rejectOrCancelClaim(first[i].userId, c.claim_id, 'cancelled')),
        ...late.map((r) => claim(r.userId, listingId, 5)),
      ]);

      const q = await getListingQuantities(pool, listingId);
      expect(q.reserved).toBeLessThanOrEqual(20);
      expectConsistent(q);
    });
  });
});
