import { pushStub } from './helpers/push-stub';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { DonorsService } from '../../backend/src/donors/donors.service';
import { earnedBadges } from '../../backend/src/reviews/review-rules';
import { ReviewsService } from '../../backend/src/reviews/reviews.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

const base = {
  donor_category: 'caterer',
  is_verified: true,
  completed_donations: 0,
  meals_donated: 0,
  finished_listings: 0,
  success_rate: null,
  active_months_6: 0,
  open_incidents_12m: 0,
  rating: { count: 0, average: null, criteria: null },
};

describe('badge rules', () => {
  it('only gives badges that the numbers support', () => {
    expect(earnedBadges(base)).toEqual(['verified_caterer']);
    expect(earnedBadges({ ...base, is_verified: false })).toEqual([]);
    const strong = {
      ...base,
      completed_donations: 12,
      meals_donated: 1200,
      finished_listings: 12,
      success_rate: 100,
      active_months_6: 4,
      rating: { count: 5, average: 4.2, criteria: null },
    };
    expect(earnedBadges(strong).sort()).toEqual(
      ['community_impact_champion', 'consistent_donor', 'high_reliability_donor', 'trusted_food_donor', 'verified_caterer'].sort(),
    );
    // Too few reviews, or an open safety report, takes away the trust badges.
    expect(earnedBadges({ ...strong, rating: { count: 4, average: 5, criteria: null } })).not.toContain('trusted_food_donor');
    const withIncident = earnedBadges({ ...strong, open_incidents_12m: 1 });
    expect(withIncident).not.toContain('trusted_food_donor');
    expect(withIncident).not.toContain('high_reliability_donor');
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Donor reviews and disputes (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let reviews: ReviewsService;
  let donors: DonorsService;
  let claims: ClaimsService;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    reviews = new ReviewsService(db);
    donors = new DonorsService(db);
    claims = new ClaimsService(db, pushStub());
    adminId = await insertUser(pool, 'admin');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const scores = (n = 4) => ({
    foodQuality: n,
    freshness: n,
    packaging: n,
    quantityAccuracy: n,
    reliability: n,
    timeliness: n,
    communication: n,
  });

  async function publicDonor() {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, {
      category: 'household',
      subtype: 'family',
      displayName: 'The Rao family',
      publicArea: 'Jayanagar',
      city: 'Bengaluru',
      isPublic: true,
    });
    const { rows } = await pool.query(`SELECT id FROM donor_profiles WHERE user_id = $1`, [donorId]);
    return { donorId, profileId: rows[0].id as string };
  }

  async function completedClaim(donorId: string, receiver?: { userId: string; orgId: string }) {
    const listingId = await insertListing(pool, donorId);
    const r = receiver ?? (await insertReceiver(pool));
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 10, idempotencyKey: randomUUID() });
    await pool.query(`UPDATE claims SET status = 'completed', completed_at = NOW() WHERE id = $1`, [c.claim_id]);
    return { listingId, claimId: c.claim_id as string, receiver: r };
  }

  it('lets the receiver review a completed donation once, with a transparent overall score', async () => {
    const { donorId, profileId } = await publicDonor();
    const { claimId, receiver } = await completedClaim(donorId);

    const review = await reviews.create(receiver.userId, { claimId, ...scores(4), foodQuality: 5, comment: 'Lovely food' });
    // (5 + 4*6) / 7 = 4.142857 -> 4.14
    expect(Number(review.overall)).toBe(4.14);

    await expect(reviews.create(receiver.userId, { claimId, ...scores(5) })).rejects.toBeInstanceOf(ConflictException);

    const pub = await reviews.listForDonorProfile(profileId);
    expect(pub.total).toBe(1);
    expect(pub.items[0].comment).toBe('Lovely food');
    expect(pub.items[0].receiver_type).toBe('shelter');
    expect(pub.items[0]).not.toHaveProperty('rater_user_id');
    expect(pub.items[0]).not.toHaveProperty('receiver_org_name');

    const profile: any = await donors.getPublic(profileId);
    expect(profile.rating.count).toBe(1);
    expect(Number(profile.rating.average)).toBe(4.14);
    expect(profile.rating.is_established).toBe(false);
    expect(Number(profile.rating.criteria.food_quality)).toBe(5);

    const mine = await claims.getMyClaims(receiver.userId, 'receiver');
    expect(mine[0].can_review).toBe(false);
    expect(mine[0].review_id).toBe(review.id);

    const notes = await pool.query(`SELECT type FROM notifications WHERE user_id = $1`, [donorId]);
    expect(notes.rows.map((n) => n.type)).toContain('rating_received');
  });

  it('refuses reviews from people who did not receive the food, too early, too late, or about themselves', async () => {
    const { donorId } = await publicDonor();
    const { claimId, listingId } = await completedClaim(donorId);

    const stranger = await insertReceiver(pool);
    await expect(reviews.create(stranger.userId, { claimId, ...scores() })).rejects.toBeInstanceOf(NotFoundException);
    await expect(reviews.create(donorId, { claimId, ...scores() })).rejects.toBeInstanceOf(NotFoundException);

    // Not collected yet.
    const r2 = await insertReceiver(pool);
    const pending = await claims.createClaim(r2.userId, { listingId, requestedQuantity: 2, idempotencyKey: randomUUID() });
    await expect(reviews.create(r2.userId, { claimId: pending.claim_id, ...scores() })).rejects.toBeInstanceOf(BadRequestException);

    // Too late.
    const old = await completedClaim(donorId);
    await pool.query(`UPDATE claims SET completed_at = NOW() - INTERVAL '31 days' WHERE id = $1`, [old.claimId]);
    await expect(reviews.create(old.receiver.userId, { claimId: old.claimId, ...scores() })).rejects.toBeInstanceOf(BadRequestException);

    // Organisation no longer verified.
    const susp = await completedClaim(donorId);
    await pool.query(`UPDATE organizations SET verification_status = 'suspended' WHERE id = $1`, [susp.receiver.orgId]);
    await expect(reviews.create(susp.receiver.userId, { claimId: susp.claimId, ...scores() })).rejects.toBeInstanceOf(ForbiddenException);

    // Bad scores never reach the database.
    const fresh = await completedClaim(donorId);
    await expect(reviews.create(fresh.receiver.userId, { claimId: fresh.claimId, ...scores(), packaging: 6 })).rejects.toBeInstanceOf(
      BadRequestException,
    );

    // The database itself refuses a self-review.
    await expect(
      pool.query(
        `INSERT INTO ratings (claim_id, listing_id, rater_user_id, rated_user_id, score, food_quality, freshness, packaging,
           quantity_accuracy, reliability, timeliness, communication)
         VALUES ($1, $2, $3, $3, 5, 5, 5, 5, 5, 5, 5, 5)`,
        [fresh.claimId, fresh.listingId, donorId],
      ),
    ).rejects.toThrow(/chk_ratings_not_self/);
  });

  it('allows one review per organisation per donation, even across two requests', async () => {
    const { donorId } = await publicDonor();
    const listingId = await insertListing(pool, donorId);
    const r = await insertReceiver(pool);
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 5, idempotencyKey: randomUUID() });
      await pool.query(`UPDATE claims SET status = 'completed', completed_at = NOW() WHERE id = $1`, [c.claim_id]);
      ids.push(c.claim_id);
    }
    await reviews.create(r.userId, { claimId: ids[0], ...scores() });
    await expect(reviews.create(r.userId, { claimId: ids[1], ...scores() })).rejects.toBeInstanceOf(ConflictException);
  });

  it('runs a dispute through admin moderation', async () => {
    const { donorId, profileId } = await publicDonor();
    const { claimId, receiver } = await completedClaim(donorId);
    const review = await reviews.create(receiver.userId, { claimId, ...scores(1) });

    const other = await insertUser(pool, 'donor');
    await expect(reviews.dispute(other, review.id, 'This is not about my food at all')).rejects.toBeInstanceOf(NotFoundException);

    const dispute = await reviews.dispute(donorId, review.id, 'We never received this request, wrong donor');
    await expect(reviews.dispute(donorId, review.id, 'Second try at the same dispute')).rejects.toBeInstanceOf(ConflictException);

    // Still counted while an admin looks at it, so disputing can't hide a bad review by itself.
    expect((await donors.getPublic(profileId) as any).rating.count).toBe(1);
    expect((await reviews.openDisputes()).map((d: any) => d.id)).toContain(dispute.id);

    await reviews.resolveDispute(adminId, dispute.id, 'upheld', 'Wrong listing');
    expect((await donors.getPublic(profileId) as any).rating.count).toBe(0);
    expect((await reviews.listForDonorProfile(profileId)).total).toBe(0);
    const mine = await reviews.listMine(donorId);
    expect(mine.items[0].status).toBe('hidden');
    expect(mine.items[0].dispute.status).toBe('upheld');

    await expect(reviews.resolveDispute(adminId, dispute.id, 'rejected')).rejects.toBeInstanceOf(NotFoundException);

    // An admin can restore a review directly; a rejected dispute can't be reopened.
    await reviews.moderate(adminId, review.id, 'published', 'Restored after donor confirmed');
    const d2 = await reviews.dispute(donorId, review.id, 'Trying again with the same complaint');
    await reviews.resolveDispute(adminId, d2.id, 'rejected', 'Receiver confirmed the pickup');
    expect((await donors.getPublic(profileId) as any).rating.count).toBe(1);
    await expect(reviews.dispute(donorId, review.id, 'And again with no new facts')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('builds a contribution report for a period', async () => {
    const { donorId } = await publicDonor();
    const a = await completedClaim(donorId);
    await completedClaim(donorId, a.receiver);
    await reviews.create(a.receiver.userId, { claimId: a.claimId, ...scores(5) });

    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rep: any = await donors.report(donorId, month);
    expect(rep.totals.donations).toBe(2);
    expect(rep.totals.meals).toBe(20);
    expect(rep.totals.receivers_helped).toBe(1);
    expect(rep.rating.count).toBe(1);
    expect(rep.reference).toMatch(/^PRV-\d{6}-[0-9A-F]{8}$/);
    expect(JSON.stringify(rep)).not.toMatch(/Secret|Test Road|@test\.example/);

    const year: any = await donors.report(donorId, String(now.getUTCFullYear()));
    expect(year.totals.donations).toBe(2);
    await expect(donors.report(donorId, '2026-13')).rejects.toBeInstanceOf(BadRequestException);
    await expect(donors.report(donorId, `${now.getUTCFullYear() + 1}`)).rejects.toBeInstanceOf(BadRequestException);
    await expect(donors.report(donorId, 'last-month')).rejects.toBeInstanceOf(BadRequestException);
  });
});
