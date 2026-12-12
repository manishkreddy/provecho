import { noMatches, pushStub } from './helpers/push-stub';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { ListingsService, scoreRecommendation } from '../../backend/src/listings/listings.service';
import { pickList, pickTokens } from '../../backend/src/listings/search-filters';
import { TEST_DATABASE_URL, TestDatabase, createTestDatabase, insertListing, insertOrganization, insertReceiver, insertUser } from './helpers/test-database';

describe('find food helpers', () => {
  it('keeps only known filter values', () => {
    expect(pickList('vegan,bogus,vegan', ['vegan', 'vegetarian'])).toEqual(['vegan']);
    expect(pickList('', ['vegan'])).toBeUndefined();
    expect(pickTokens("nuts,'; drop table x;--,dairy")).toEqual(['nuts', 'dairy']);
  });

  it('explains and scores a recommendation', () => {
    const now = Date.parse('2026-12-12T08:00:00Z');
    const near = scoreRecommendation(
      { distance_km: 1, safe_until: '2026-12-12T13:00:00Z', available_quantity: 40, quantity_unit: 'portions', servings_estimate: null, donor_verified: true, category_slug: 'rice-dishes' },
      { radius_km: 10, capacity: 50, accepted_categories: ['rice-dishes'] },
      now,
    );
    const far = scoreRecommendation(
      { distance_km: 9, safe_until: '2026-12-12T09:00:00Z', available_quantity: 300, quantity_unit: 'portions', servings_estimate: null, donor_verified: false, category_slug: 'snacks' },
      { radius_km: 10, capacity: 50, accepted_categories: ['rice-dishes'] },
      now,
    );
    expect(near.score).toBeGreaterThan(far.score);
    expect(near.reasons).toEqual(
      expect.arrayContaining(['1.0 km from your organisation', 'Verified donor', 'A food type you said you accept']),
    );
    expect(far.reasons.join(' ')).toMatch(/Collect soon/);
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Find Food search and recommendations (Postgres)', () => {
  jest.setTimeout(60_000);
  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let listings: ListingsService;
  let claims: ClaimsService;
  const ids: Record<string, string> = {};
  // Test org/listings sit at Bengaluru centre; this point is ~5.5 km north.
  const north = { lat: 13.02, lng: 77.6 };

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    listings = new ListingsService(db, noMatches(), pushStub());
    claims = new ClaimsService(db, pushStub());

    const caterer = await insertUser(pool, 'donor');
    const home = await insertUser(pool, 'donor');
    await pool.query(
      `INSERT INTO donor_profiles (user_id, donor_category, donor_subtype, display_name, public_area, city, is_public, profile_completed_at)
       VALUES ($1, 'caterer', 'wedding_caterer', 'Annapoorna Caterers', 'Malleshwaram', 'Bengaluru', TRUE, NOW()),
              ($2, 'household', 'family', 'The Rao family', 'Jayanagar', 'Bengaluru', TRUE, NOW())`,
      [caterer, home],
    );
    const cat = async (slug: string) =>
      (
        await pool.query(
          `INSERT INTO food_categories (slug, name_en, name_kn, name_hi) VALUES ($1, $1, $1, $1)
           ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id`,
          [slug],
        )
      ).rows[0].id;
    const make = async (key: string, donor: string, set: string, args: any[]) => {
      ids[key] = await insertListing(pool, donor);
      await pool.query(`UPDATE food_listings SET ${set} WHERE id = $1`, [ids[key], ...args]);
    };
    await make('biryani', caterer, `title = 'Veg biryani', category_id = $2, diet_type = 'vegetarian', food_form = 'cooked', servings_estimate = 60, safe_until = NOW() + INTERVAL '5 hours'`, [await cat('rice-dishes')]);
    await make('chicken', caterer, `title = 'Chicken curry', diet_type = 'non_vegetarian', food_form = 'cooked', servings_estimate = 20, safe_until = NOW() + INTERVAL '90 minutes'`, []);
    await make('bread', home, `title = 'Bread loaves', category_id = $2, diet_type = 'vegan', food_form = 'packaged', packing_style = 'individually_packed', servings_estimate = 8, safe_until = NOW() + INTERVAL '10 hours',
                  location = ST_SetSRID(ST_MakePoint(77.6, 13.03), 4326)::geography`, [await cat('bakery-bread')]);
    await make('later', home, `title = 'Dinner later', diet_type = 'vegetarian', food_form = 'cooked', pickup_window_start = NOW() + INTERVAL '1 hour', pickup_window_end = NOW() + INTERVAL '3 hours'`, []);
    await pool.query(`INSERT INTO food_safety_details (listing_id, storage_method, allergens, packaging_condition, donor_safety_confirmed)
                      VALUES ($1, 'room_temperature', '{gluten}', 'sealed_food_grade', TRUE)`, [ids.bread]);
    const orgId = await insertOrganization(pool, caterer, 'verified');
    await pool.query(`UPDATE food_listings SET organization_id = $1 WHERE donor_user_id = $2`, [orgId, caterer]);
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const titles = async (f: any) => (await listings.searchNearby(f)).items.map((i: any) => i.title).sort();

  it('combines filters across groups', async () => {
    expect(await titles({ diets: ['vegetarian', 'vegan'] })).toEqual(['Bread loaves', 'Dinner later', 'Veg biryani']);
    expect(await titles({ diets: ['vegetarian', 'vegan'], donorTypes: ['caterer'] })).toEqual(['Veg biryani']);
    expect(await titles({ diets: ['non_vegetarian'], availability: ['expiring_soon'] })).toEqual(['Chicken curry']);
    expect(await titles({ availability: ['scheduled'] })).toEqual(['Dinner later']);
    expect(await titles({ availability: ['ready_now'], foodForms: ['cooked'] })).toEqual(['Chicken curry', 'Veg biryani']);
    expect(await titles({ categories: ['rice'] })).toEqual(['Veg biryani']);
    expect(await titles({ servings: ['50-100'] })).toEqual(['Veg biryani']);
    expect(await titles({ servings: ['1-10', '10-25'] })).toEqual(['Bread loaves', 'Chicken curry']);
    expect(await titles({ packing: ['individually_packed'] })).toEqual(['Bread loaves']);
    expect(await titles({ excludeAllergens: ['gluten'] })).not.toContain('Bread loaves');
    expect(await titles({ reputation: ['verified'] })).toEqual(['Chicken curry', 'Veg biryani']);
    expect(await titles({ reputation: ['highly_rated'] })).toEqual([]);
    expect(await titles({ query: 'annapoorna' })).toEqual(['Chicken curry', 'Veg biryani']);
  });

  it('filters by real distance and sorts', async () => {
    const near = await listings.searchNearby({ ...north, radiusKm: 3 });
    expect(near.items.map((i: any) => i.title)).toEqual(['Bread loaves']);
    expect(Number(near.items[0].distance_km)).toBeLessThan(3);
    expect(near.total).toBe(1);

    const nearest = await listings.searchNearby({ ...north, radiusKm: 25, sort: 'nearest' });
    expect(nearest.items[0].title).toBe('Bread loaves');
    expect((await listings.searchNearby({ sort: 'expiring' })).items[0].title).toBe('Chicken curry');
    expect((await listings.searchNearby({ sort: 'quantity' })).items[0].title).toBe('Veg biryani');
    const paged = await listings.searchNearby({ limit: 2, page: 2, sort: 'newest' });
    expect(paged.total).toBe(4);
    expect(paged.items).toHaveLength(2);
    expect(JSON.stringify(paged.items)).not.toMatch(/exact_pickup_address|1 Test Road/);
  });

  it('suggests food, donors and areas', async () => {
    const s = await listings.suggest('bi');
    expect(s).toEqual(expect.arrayContaining([{ kind: 'food', label: 'Veg biryani' }]));
    expect(await listings.suggest('rao')).toEqual([{ kind: 'donor', label: 'The Rao family' }]);
  });

  it('recommends food that suits the receiver and explains why', async () => {
    const r = await insertReceiver(pool);
    await pool.query(
      `INSERT INTO receiver_profiles (user_id, organization_id, daily_capacity_portions, max_pickup_radius_km, accepted_categories, dietary_restrictions)
       VALUES ($1, $2, 50, 10, '{rice-dishes}', '{non_vegetarian}')`,
      [r.userId, r.orgId],
    );
    const rec: any = await listings.recommendFor(r.userId);
    const got = rec.items.map((i: any) => i.title);
    expect(got).not.toContain('Chicken curry'); // diet they can't accept
    expect(got[0]).toBe('Veg biryani');
    expect(rec.items[0].reasons).toContain('A food type you said you accept');

    // Already requested food isn't recommended again.
    await claims.createClaim(r.userId, { listingId: ids.biryani, requestedQuantity: 5, idempotencyKey: randomUUID() });
    expect(((await listings.recommendFor(r.userId)) as any).items.map((i: any) => i.title)).not.toContain('Veg biryani');

    const nobody = await insertUser(pool, 'receiver');
    expect(await listings.recommendFor(nobody)).toEqual({ items: [], reason: 'no_organisation' });
  });
});
