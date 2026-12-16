import { BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { UNVERIFIED_ACTIVE_LISTING_LIMIT } from '../../backend/src/donors/donor-categories';
import { DonorsService, fillMonths, successRate } from '../../backend/src/donors/donors.service';
import { InventoryService, expireListings } from '../../backend/src/inventory/inventory.module';
import { ListingsService, mergeDietTags } from '../../backend/src/listings/listings.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

describe('donor helpers', () => {
  it('fills the last 12 months with zeroes', () => {
    const months = fillMonths([{ month: '2026-11', donations: 2, meals: 40 }], new Date('2026-12-11T00:00:00Z'));
    expect(months).toHaveLength(12);
    expect(months[0].month).toBe('2026-01');
    expect(months[11]).toEqual({ month: '2026-12', donations: 0, meals: 0 });
    expect(months[10]).toEqual({ month: '2026-11', donations: 2, meals: 40 });
  });

  it('only gives a success rate once something has finished', () => {
    expect(successRate({ completed_donations: 0, finished_listings: 0 })).toBeNull();
    expect(successRate({ completed_donations: 3, finished_listings: 4 })).toBe(75);
  });

  it('keeps the older dietary tags in step with the diet type', () => {
    expect(mergeDietTags(['halal', 'vegetarian'], 'non_vegetarian')).toEqual(['halal', 'non_vegetarian']);
    expect(mergeDietTags([], 'vegan')).toEqual(['vegan', 'vegetarian']);
    expect(mergeDietTags(['vegetarian'], undefined)).toEqual(['vegetarian']);
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Donor profiles, verification and donation details (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let donors: DonorsService;
  let listings: ListingsService;
  let claims: ClaimsService;
  let adminId: string;
  let categoryId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    donors = new DonorsService(db);
    listings = new ListingsService(db);
    claims = new ClaimsService(db);
    adminId = await insertUser(pool, 'admin');
    const { rows } = await pool.query(`SELECT id FROM food_categories WHERE slug = 'rice-dishes'`);
    categoryId = rows[0].id;
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const HOUR = 3600_000;
  const listingDto = (over: Record<string, any> = {}): any => ({
    categoryId,
    title: 'Veg pulao',
    totalQuantity: 20,
    quantityUnit: 'portions',
    preparedAt: new Date(Date.now() - HOUR).toISOString(),
    safeUntil: new Date(Date.now() + 4 * HOUR).toISOString(),
    city: 'Bengaluru',
    approximateArea: 'Indiranagar',
    exactPickupAddress: '12 Secret Lane',
    latitude: 12.97,
    longitude: 77.64,
    storageMethod: 'hot_held',
    packagingCondition: 'sealed_food_grade',
    donorSafetyConfirmed: true,
    foodForm: 'cooked',
    dietType: 'vegetarian',
    ...over,
  });

  const household = (over: Record<string, any> = {}): any => ({
    category: 'household',
    subtype: 'family',
    displayName: 'The Rao family',
    publicArea: 'Jayanagar',
    city: 'Bengaluru',
    ...over,
  });

  const business = (over: Record<string, any> = {}): any => ({
    category: 'caterer',
    subtype: 'wedding_caterer',
    displayName: 'Annapoorna Caterers',
    publicArea: 'Malleshwaram',
    city: 'Bengaluru',
    organization: {
      name: 'Annapoorna Caterers Pvt Ltd',
      fssaiNumber: '12345678901234',
      city: 'Bengaluru',
      approximateArea: 'Malleshwaram',
      exactAddress: '45 Private Street, Malleshwaram',
      latitude: 13.0,
      longitude: 77.57,
    },
    ...over,
  });

  async function verifyOrg(userId: string) {
    await pool.query(
      `UPDATE organizations SET verification_status = 'verified', verified_by = $2, verified_at = NOW() WHERE owner_user_id = $1`,
      [userId, adminId],
    );
  }

  it('makes donors finish their profile before publishing, but allows drafts', async () => {
    const donorId = await insertUser(pool, 'donor');
    expect((await donors.getMine(donorId)).trust).toBe('profile_incomplete');
    await expect(listings.createListing(donorId, listingDto())).rejects.toThrow(/finish your donor profile/);
    await expect(listings.createListing(donorId, listingDto({ isDraft: true }))).resolves.toHaveProperty('id');

    const me = await donors.saveMine(donorId, household());
    expect(me.trust).toBe('individual');
    expect(me.is_public).toBe(false); // households stay out of the directory unless they opt in
    expect(me.organization).toBeNull();
    expect(me.active_listing_limit).toBe(UNVERIFIED_ACTIVE_LISTING_LIMIT);
    await expect(listings.createListing(donorId, listingDto())).resolves.toHaveProperty('id');
  });

  it('asks fruit donors how fresh it is, and stores freshness only for fruit', async () => {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, household());
    const { rows: cat } = await pool.query(`SELECT id FROM food_categories WHERE slug = 'fruits'`);
    const fruit = (over: Record<string, any> = {}) => listingDto({ categoryId: cat[0].id, foodForm: 'raw', quantityUnit: 'kg', ...over });

    await expect(listings.createListing(donorId, fruit())).rejects.toThrow(/how fresh/);
    await expect(listings.createListing(donorId, fruit({ isDraft: true }))).resolves.toHaveProperty('id');
    const made = await listings.createListing(donorId, fruit({ freshness: 'ripe' }));
    const { rows: saved } = await pool.query(`SELECT freshness FROM food_listings WHERE id = $1`, [made.id]);
    expect(saved[0].freshness).toBe('ripe');
    expect((await listings.getPublicListingById(made.id)).freshness).toBe('ripe');

    // Other food never stores it, even if sent.
    const rice = await listings.createListing(donorId, listingDto({ freshness: 'fresh' }));
    const { rows: riceRow } = await pool.query(`SELECT freshness FROM food_listings WHERE id = $1`, [rice.id]);
    expect(riceRow[0].freshness).toBeNull();
  });

  it('requires cooked/raw/packaged, diet type and a future safe time to publish', async () => {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, household());
    await expect(listings.createListing(donorId, listingDto({ foodForm: undefined }))).rejects.toThrow(/cooked, raw or packaged/);
    await expect(listings.createListing(donorId, listingDto({ dietType: undefined }))).rejects.toThrow(/vegetarian/);
    await expect(
      listings.createListing(donorId, listingDto({ preparedAt: new Date(Date.now() - 5 * HOUR).toISOString(), safeUntil: new Date(Date.now() - HOUR).toISOString() })),
    ).rejects.toThrow(/already passed/);
    await expect(
      listings.createListing(donorId, listingDto({ pickupWindowEnd: new Date(Date.now() + 5 * HOUR).toISOString() })),
    ).rejects.toThrow(/by the safe-to-eat time/);

    const created = await listings.createListing(
      donorId,
      listingDto({
        dietType: 'contains_egg',
        packingStyle: 'individually_packed',
        servingsEstimate: 25,
        pickupWindowStart: new Date(Date.now()).toISOString(),
        pickupWindowEnd: new Date(Date.now() + 2 * HOUR).toISOString(),
      }),
    );
    const { rows } = await pool.query(
      `SELECT fl.food_form, fl.diet_type, fl.packing_style, fl.servings_estimate, fl.dietary_tags,
              fsd.declaration_version, fsd.declared_at IS NOT NULL AS declared
       FROM food_listings fl JOIN food_safety_details fsd ON fsd.listing_id = fl.id WHERE fl.id = $1`,
      [created.id],
    );
    expect(rows[0]).toMatchObject({
      food_form: 'cooked',
      diet_type: 'contains_egg',
      packing_style: 'individually_packed',
      servings_estimate: 25,
      dietary_tags: ['contains_egg'],
      declared: true,
    });
    expect(rows[0].declaration_version).toBeTruthy();
  });

  it(`limits donors who aren't verified to ${UNVERIFIED_ACTIVE_LISTING_LIMIT} open donations`, async () => {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, household());
    for (let i = 0; i < UNVERIFIED_ACTIVE_LISTING_LIMIT; i++) {
      await listings.createListing(donorId, listingDto());
    }
    await expect(listings.createListing(donorId, listingDto())).rejects.toThrow(/up to 3 open donations/);
  });

  it('sends business donors for verification, and back again when the business identity changes', async () => {
    const donorId = await insertUser(pool, 'donor');
    await expect(donors.saveMine(donorId, business({ organization: undefined }))).rejects.toBeInstanceOf(BadRequestException);
    await expect(donors.saveMine(donorId, business({ subtype: 'resort' }))).rejects.toThrow(/doesn't belong/);

    let me = await donors.saveMine(donorId, business());
    expect(me.trust).toBe('pending_verification');
    expect(me.is_public).toBe(true);
    expect(me.organization).toMatchObject({ type: 'caterer', fssai_number: '12345678901234', verification_status: 'pending' });

    await verifyOrg(donorId);
    me = await donors.getMine(donorId);
    expect(me.trust).toBe('verified');
    expect(me.active_listing_limit).toBeNull();
    for (let i = 0; i <= UNVERIFIED_ACTIVE_LISTING_LIMIT; i++) {
      await listings.createListing(donorId, listingDto());
    }

    // An address change alone keeps the verification...
    me = await donors.saveMine(donorId, business({ organization: { ...business().organization, exactAddress: '46 Private Street' } }));
    expect(me.trust).toBe('verified');
    // ...a new business name doesn't.
    me = await donors.saveMine(donorId, business({ organization: { ...business().organization, name: 'Another Name' } }));
    expect(me.trust).toBe('pending_verification');

    // Rejected organisations can't publish at all.
    await pool.query(`UPDATE organizations SET verification_status = 'rejected' WHERE owner_user_id = $1`, [donorId]);
    await expect(listings.createListing(donorId, listingDto())).rejects.toThrow(/could not be verified/);
  });

  it('lists only public donors in the directory, without private details', async () => {
    const pub = await insertUser(pool, 'donor');
    await donors.saveMine(pub, business({ displayName: 'Directory Kitchen' }));
    await verifyOrg(pub);
    const hidden = await insertUser(pool, 'donor');
    await donors.saveMine(hidden, household({ displayName: 'Hidden Household' }));

    const all = await donors.directory({ q: 'Kitchen' });
    expect(all.items.map((d: any) => d.display_name)).toContain('Directory Kitchen');
    expect((await donors.directory({ q: 'Hidden Household' })).total).toBe(0);
    expect((await donors.directory({ category: 'household', verifiedOnly: true })).total).toBe(0);
    expect((await donors.directory({ verifiedOnly: true })).items.every((d: any) => d.is_verified)).toBe(true);

    const json = JSON.stringify(all);
    for (const secret of ['exact_address', 'email', 'user_id', 'Private Street', 'fssai']) {
      expect(json).not.toContain(secret);
    }
    expect((await donors.directory({ limit: 500 } as any)).limit).toBeLessThanOrEqual(24);
  });

  it('shows public impact statistics and hides non-public donors', async () => {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, business({ displayName: 'Stats Caterer' }));
    await verifyOrg(donorId);
    const listingId = (await listings.createListing(donorId, listingDto({ totalQuantity: 30 }))).id;
    const r = await insertReceiver(pool);
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 12, idempotencyKey: randomUUID() });
    await pool.query(`UPDATE claims SET status = 'completed', completed_at = NOW() WHERE id = $1`, [c.claim_id]);
    // One more that expired unused, so the success rate is 1 of 2.
    const expiredId = (await listings.createListing(donorId, listingDto())).id;
    await pool.query(`UPDATE food_listings SET status = 'expired' WHERE id = $1`, [expiredId]);

    const me = await donors.getMine(donorId);
    const profile = await donors.getPublic(me.id);
    expect(profile).toMatchObject({
      display_name: 'Stats Caterer',
      is_verified: true,
      completed_donations: 1,
      meals_donated: 12,
      success_rate: 50,
      is_established: false,
    });
    expect(profile.monthly).toHaveLength(12);
    expect(profile.monthly[11].meals).toBe(12);
    expect(profile.recent_donations[0]).toMatchObject({ title: 'Veg pulao', quantity: 12 });
    expect(JSON.stringify(profile)).not.toMatch(/Private Street|receiver|user_id|Test Org/);

    const house = await insertUser(pool, 'donor');
    const hp = await donors.saveMine(house, household());
    await expect(donors.getPublic(hp.id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('shows the donor name on listings only when the donor is public or verified', async () => {
    const house = await insertUser(pool, 'donor');
    await donors.saveMine(house, household({ displayName: 'Private Family' }));
    const id = (await listings.createListing(house, listingDto())).id;
    const pub = await listings.getPublicListingById(id);
    expect(pub.donor_org_name).toBeNull();
    expect(pub.donor_profile_id).toBeNull();
    expect(pub.donor_category).toBe('household');
    expect(pub.is_claimable).toBe(true);
    expect(JSON.stringify(pub)).not.toContain('Secret Lane');
  });

  it('lets donors edit open donations, only making safety facts stricter, and tells requesters', async () => {
    const donorId = await insertUser(pool, 'donor');
    await donors.saveMine(donorId, household());
    const created = await listings.createListing(donorId, listingDto({ allergens: ['nuts'] }));
    const r = await insertReceiver(pool);
    await claims.createClaim(r.userId, { listingId: created.id, requestedQuantity: 2, idempotencyKey: randomUUID() });

    const later = new Date(Date.now() + 8 * HOUR).toISOString();
    await expect(listings.updateListing(donorId, created.id, { safeUntil: later })).rejects.toThrow(/only be made earlier/);
    await expect(listings.updateListing(donorId, created.id, { allergens: [] })).rejects.toThrow(/not removed/);
    const other = await insertUser(pool, 'donor');
    await expect(listings.updateListing(other, created.id, { title: 'Mine now' })).rejects.toBeInstanceOf(NotFoundException);

    const earlier = new Date(Date.now() + 2 * HOUR).toISOString();
    const updated = await listings.updateListing(donorId, created.id, {
      safeUntil: earlier,
      allergens: ['nuts', 'dairy'],
      pickupInstructions: 'Ring the back bell',
    });
    expect(new Date(updated.safe_until).toISOString()).toBe(earlier);
    expect(updated.allergens).toEqual(['nuts', 'dairy']);

    const { rows: notes } = await pool.query(
      `SELECT body FROM notifications WHERE user_id = $1 AND type = 'listing_updated'`,
      [r.userId],
    );
    expect(notes[0].body).toMatch(/safe-to-eat time, allergens, pickup instructions/);

    await pool.query(`UPDATE food_listings SET status = 'completed' WHERE id = $1`, [created.id]);
    await expect(listings.updateListing(donorId, created.id, { title: 'x' })).rejects.toThrow(/no longer be edited/);
  });

  it('expires donations once the safe time or pickup window passes, and refuses requests after it', async () => {
    const donorId = await insertUser(pool, 'donor');
    const windowClosed = await insertListing(pool, donorId);
    await pool.query(
      `UPDATE food_listings SET pickup_window_start = NOW() - INTERVAL '2 hours', pickup_window_end = NOW() - INTERVAL '1 minute' WHERE id = $1`,
      [windowClosed],
    );
    const r = await insertReceiver(pool);
    await expect(
      claims.createClaim(r.userId, { listingId: windowClosed, requestedQuantity: 1, idempotencyKey: randomUUID() }),
    ).rejects.toThrow(/pickup time for this donation has ended/);
    expect((await listings.getPublicListingById(windowClosed)).is_claimable).toBe(false);
    const search = await listings.searchNearby({});
    expect(search.items.map((i: any) => i.id)).not.toContain(windowClosed);

    const pastSafe = await insertListing(pool, donorId, { safeUntilSql: `NOW() - INTERVAL '1 minute'` });
    const stillOpen = await insertListing(pool, donorId);
    expect(await expireListings(db)).toBeGreaterThanOrEqual(2);
    const { rows } = await pool.query(
      `SELECT id, status::text FROM food_listings WHERE id = ANY($1)`,
      [[windowClosed, pastSafe, stillOpen]],
    );
    const status = Object.fromEntries(rows.map((x: any) => [x.id, x.status]));
    expect(status[windowClosed]).toBe('expired');
    expect(status[pastSafe]).toBe('expired');
    expect(status[stillOpen]).toBe('active');
    // The reservation clean-up used by the same job still works alongside it.
    await expect(new InventoryService(db).releaseExpiredReservations()).resolves.toBeGreaterThanOrEqual(0);
  });
});
