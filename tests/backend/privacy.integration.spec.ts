import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { DatabaseService } from '../../backend/src/common/database.service';
import { RolesGuard } from '../../backend/src/common/roles.guard';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';
import { adminMfaState, DELETE_CONFIRMATION } from '../../backend/src/privacy/privacy-rules';
import { PrivacyService } from '../../backend/src/privacy/privacy.service';
import { RETENTION } from '../../backend/src/privacy/retention-rules';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertListing,
  insertReceiver,
  insertUser,
} from './helpers/test-database';

function adminContext(adminMfa: unknown) {
  const request = { user: { id: 'a', role: 'admin' }, adminMfa };
  return {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => request }),
  } as any;
}

describe('admin two-step sign-in gate', () => {
  const reflector = { getAllAndOverride: () => ['admin'] } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  it('lets an admin through when two-step sign-in is not required yet', () => {
    expect(guard.canActivate(adminContext({ enrolled: false, required: false, satisfied: false }))).toBe(true);
  });

  it('asks for the authenticator code once the admin has set it up', () => {
    expect(() => guard.canActivate(adminContext({ enrolled: true, required: true, satisfied: false }))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(adminContext({ enrolled: true, required: true, satisfied: true }))).toBe(true);
  });
});

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Personal data: consent, export, deletion and retention (Postgres)', () => {
  jest.setTimeout(60_000);

  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let claims: ClaimsService;
  let logistics: LogisticsService;
  let privacy: PrivacyService;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    claims = new ClaimsService(db);
    logistics = new LogisticsService(db);
    privacy = new PrivacyService(db, claims, logistics);
    adminId = await insertUser(pool, 'admin');
  });

  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  async function authIdOf(userId: string) {
    const { rows } = await pool.query(`SELECT auth_user_id FROM users WHERE id = $1`, [userId]);
    return rows[0].auth_user_id as string;
  }

  async function acceptedRequest() {
    const donorId = await insertUser(pool, 'donor');
    const listingId = await insertListing(pool, donorId, { quantity: 20 });
    const r = await insertReceiver(pool);
    const c = await claims.createClaim(r.userId, { listingId, requestedQuantity: 5, idempotencyKey: randomUUID() });
    await claims.acceptClaim(donorId, c.claim_id);
    return { donorId, listingId, receiver: r, claimId: c.claim_id as string };
  }

  it('records consent on the server and refuses made-up choices', async () => {
    const userId = await insertUser(pool, 'donor');
    await privacy.recordConsent(userId, 'terms_privacy', 'accepted', '2026-12-11-draft');
    await privacy.recordConsent(userId, 'device_storage', 'essential', '2026-12-11-draft');
    await expect(privacy.recordConsent(userId, 'device_storage', 'accepted', 'v1')).rejects.toThrow(BadRequestException);
    const list = await privacy.consents(userId);
    expect(list.map((c: any) => c.consent_type).sort()).toEqual(['device_storage', 'terms_privacy']);
  });

  it('exports the data held about a person and logs the export', async () => {
    const { receiver } = await acceptedRequest();
    const data = await privacy.exportMyData(receiver.userId);
    expect(data.profile.email).toContain('@test.example');
    expect(data.organizations[0].exact_address).toBe('1 Test Road');
    expect(data.requests).toHaveLength(1);
    const { rows } = await pool.query(
      `SELECT 1 FROM audit_logs WHERE action = 'data_export' AND actor_user_id = $1`,
      [receiver.userId],
    );
    expect(rows).toHaveLength(1);
  });

  it('deletes a receiver: cancels open requests, frees the food and removes personal details', async () => {
    const { listingId, receiver } = await acceptedRequest();
    await pool.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'r@test.example')`, [await authIdOf(receiver.userId)]);
    const oldAuthId = await authIdOf(receiver.userId);

    await expect(privacy.deleteMyAccount({ id: receiver.userId, role: 'receiver' }, 'yes')).rejects.toThrow(
      BadRequestException,
    );
    const result = await privacy.deleteMyAccount({ id: receiver.userId, role: 'receiver' }, DELETE_CONFIRMATION);
    expect(result.requests_cancelled).toBe(1);

    const { rows: u } = await pool.query(`SELECT email, full_name, deleted_at, auth_user_id FROM users WHERE id = $1`, [
      receiver.userId,
    ]);
    expect(u[0].full_name).toBe('Deleted user');
    expect(u[0].email).toMatch(/@deleted\.invalid$/);
    expect(u[0].deleted_at).not.toBeNull();
    expect(u[0].auth_user_id).not.toBe(oldAuthId);
    expect((await pool.query(`SELECT 1 FROM auth.users WHERE id = $1`, [oldAuthId])).rows).toHaveLength(0);

    const { rows: org } = await pool.query(`SELECT verification_status, exact_address FROM organizations WHERE id = $1`, [
      receiver.orgId,
    ]);
    expect(org[0].verification_status).toBe('suspended');
    expect(org[0].exact_address).toContain('Removed');

    const { rows: l } = await pool.query(`SELECT available_quantity, status FROM food_listings WHERE id = $1`, [listingId]);
    expect(Number(l[0].available_quantity)).toBe(20);
    expect(l[0].status).toBe('active');
  });

  it('deletes a donor: declines requests and closes their listings', async () => {
    const { donorId, listingId, claimId } = await acceptedRequest();
    await privacy.deleteMyAccount({ id: donorId, role: 'donor' }, DELETE_CONFIRMATION.toLowerCase());
    const { rows: c } = await pool.query(`SELECT status FROM claims WHERE id = $1`, [claimId]);
    expect(c[0].status).toBe('rejected');
    const { rows: l } = await pool.query(
      `SELECT status, exact_pickup_address, address_redacted_at FROM food_listings WHERE id = $1`,
      [listingId],
    );
    expect(l[0].status).toBe('cancelled');
    expect(l[0].exact_pickup_address).toContain('Removed');
    expect(l[0].address_redacted_at).not.toBeNull();
  });

  it("won't delete an account while food it is handling is on the way", async () => {
    const { receiver, claimId } = await acceptedRequest();
    await pool.query(`UPDATE pickups SET status = 'picked_up' WHERE claim_id = $1`, [claimId]);
    await expect(privacy.deleteMyAccount({ id: receiver.userId, role: 'receiver' }, DELETE_CONFIRMATION)).rejects.toThrow(
      ConflictException,
    );
  });

  it("won't let the only admin delete themselves", async () => {
    const blockers = await privacy.deletionBlockers(adminId, 'admin');
    expect(blockers[0]).toContain('only admin');
  });

  it('applies the retention rules and logs the run', async () => {
    const userId = await insertUser(pool, 'donor');
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, is_read, created_at) VALUES
         ($1, 't', 'old read', 'x', TRUE, NOW() - make_interval(days => $2 + 1)),
         ($1, 't', 'new read', 'x', TRUE, NOW()),
         ($1, 't', 'ancient unread', 'x', FALSE, NOW() - make_interval(days => $3 + 1))`,
      [userId, RETENTION.readNotificationsDays, RETENTION.allNotificationsDays],
    );
    const listingId = await insertListing(pool, userId);
    await pool.query(
      `UPDATE food_listings SET status = 'completed', updated_at = NOW() - make_interval(days => $2 + 1) WHERE id = $1`,
      [listingId, RETENTION.exactAddressDays],
    );

    const result: any = await privacy.runRetention(adminId);
    expect(result.notifications_deleted).toBe(2);
    expect(result.addresses_blurred).toBeGreaterThanOrEqual(1);
    const { rows: n } = await pool.query(`SELECT title FROM notifications WHERE user_id = $1`, [userId]);
    expect(n.map((r) => r.title)).toEqual(['new read']);
    const { rows: l } = await pool.query(`SELECT exact_pickup_address FROM food_listings WHERE id = $1`, [listingId]);
    expect(l[0].exact_pickup_address).toContain('Removed after');

    const overview = await privacy.retentionOverview();
    expect(overview.last_run?.metadata.notifications_deleted).toBe(2);
  });

  it('flags admins without two-step sign-in, and knows when they have it', async () => {
    let alerts = await privacy.securityAlerts();
    expect(alerts.some((a) => a.kind === 'admin_without_two_step')).toBe(true);

    const authId = await authIdOf(adminId);
    expect((await adminMfaState(pool, authId, 'aal1')).required).toBe(false);
    await pool.query(`INSERT INTO auth.mfa_factors (user_id, factor_type, status) VALUES ($1, 'totp', 'verified')`, [authId]);
    const state = await adminMfaState(pool, authId, 'aal1');
    expect(state).toEqual({ enrolled: true, required: true, satisfied: false });
    expect((await adminMfaState(pool, authId, 'aal2')).satisfied).toBe(true);

    alerts = await privacy.securityAlerts();
    expect(alerts.some((a) => a.kind === 'admin_without_two_step')).toBe(false);
  });

  it('flags repeated wrong handover codes and shows the audit log', async () => {
    const { claimId } = await acceptedRequest();
    await pool.query(`UPDATE pickups SET pickup_code_attempts = 4 WHERE claim_id = $1`, [claimId]);
    const alerts = await privacy.securityAlerts();
    expect(alerts.find((a) => a.kind === 'handover_code_guessing')?.severity).toBe('high');

    const log = await privacy.auditLogs({ action: 'account_deleted' });
    expect(log.entries.length).toBeGreaterThanOrEqual(2);
    expect(log.actions.map((a: any) => a.action)).toEqual(expect.arrayContaining(['account_deleted', 'data_export']));
  });

  it('searches users and hides deleted accounts unless asked', async () => {
    const all = await privacy.listUsers({ q: 'Deleted', includeDeleted: true });
    expect(all.length).toBeGreaterThanOrEqual(1);
    const active = await privacy.listUsers({ q: 'Deleted' });
    expect(active).toHaveLength(0);
  });
});
