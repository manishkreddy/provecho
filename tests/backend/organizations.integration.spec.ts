import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DatabaseService } from '../../backend/src/common/database.service';
import { OrganizationsController } from '../../backend/src/organizations/organizations.module';
import { DocumentsService } from '../../backend/src/organizations/documents.service';
import { DocumentScanner } from '../../backend/src/organizations/document-scanner';
import { TEST_DATABASE_URL, TestDatabase, createTestDatabase, insertUser } from './helpers/test-database';

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Receiver organisation sign-up (Postgres)', () => {
  jest.setTimeout(60_000);
  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let orgs: OrganizationsController;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    orgs = new OrganizationsController(db, new DocumentsService(db, new DocumentScanner()));
    adminId = await insertUser(pool, 'admin');
  });
  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  const dto = (over: Record<string, any> = {}): any => ({
    name: 'Hope Shelter',
    type: 'shelter',
    registrationNumber: 'NGO-123',
    city: 'Bengaluru',
    approximateArea: 'Shivajinagar',
    exactAddress: '7 Private Road, Shivajinagar',
    latitude: 12.98,
    longitude: 77.6,
    dailyCapacityPortions: 120,
    hasOwnTransport: true,
    maxPickupRadiusKm: 8,
    ...over,
  });
  const req = (id: string) => ({ user: { id, role: 'receiver' } });

  it('registers a receiver organisation as pending, with capacity, and tells admins', async () => {
    const userId = await insertUser(pool, 'receiver');
    expect(await orgs.getMyOrganization(req(userId))).toBeNull();
    const org = await orgs.registerOrganization(req(userId), dto());
    expect(org).toMatchObject({
      name: 'Hope Shelter',
      type: 'shelter',
      verification_status: 'pending',
      daily_capacity_portions: 120,
      has_own_transport: true,
    });
    expect(Number(org.max_pickup_radius_km)).toBe(8);
    expect(Number(org.latitude)).toBeCloseTo(12.98);
    await expect(orgs.registerOrganization(req(userId), dto())).rejects.toBeInstanceOf(BadRequestException);

    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'verification_request'`, [adminId]);
    expect(rows[0].n).toBeGreaterThanOrEqual(1);
  });

  it('sends rejected organisations back for checking, keeps verification for address changes, and locks suspended ones', async () => {
    const userId = await insertUser(pool, 'receiver');
    await expect(orgs.updateMyOrganization(req(userId), dto())).rejects.toBeInstanceOf(NotFoundException);
    await orgs.registerOrganization(req(userId), dto());

    await pool.query(`UPDATE organizations SET verification_status = 'rejected', rejection_reason = 'Unclear address' WHERE owner_user_id = $1`, [userId]);
    let org = await orgs.updateMyOrganization(req(userId), dto({ exactAddress: '8 Private Road' }));
    expect(org.verification_status).toBe('pending');
    expect(org.rejection_reason).toBeNull();

    await pool.query(`UPDATE organizations SET verification_status = 'verified', verified_at = NOW() WHERE owner_user_id = $1`, [userId]);
    org = await orgs.updateMyOrganization(req(userId), dto({ exactAddress: '9 Private Road', dailyCapacityPortions: 200 }));
    expect(org.verification_status).toBe('verified');
    expect(org.daily_capacity_portions).toBe(200);
    org = await orgs.updateMyOrganization(req(userId), dto({ name: 'Hope Shelter Trust' }));
    expect(org.verification_status).toBe('pending');

    await pool.query(`UPDATE organizations SET verification_status = 'suspended' WHERE owner_user_id = $1`, [userId]);
    await expect(orgs.updateMyOrganization(req(userId), dto())).rejects.toBeInstanceOf(ForbiddenException);
  });
});
