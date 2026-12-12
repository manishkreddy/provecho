import { ForbiddenException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { SupabaseJwtGuard, ALLOW_WITHOUT_PROFILE_KEY, ALLOW_WITHOUT_MFA_KEY } from '../../backend/src/common/supabase-jwt.guard';
import { PickupsController } from '../../backend/src/pickups/pickups.module';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { MatchingController } from '../../backend/src/matching/matching.module';

const SECRET = 'test-secret-for-hs256-tokens';

function token(claims: Record<string, unknown>) {
  return jwt.sign(claims, SECRET, { algorithm: 'HS256', expiresIn: 60 });
}

function httpContext(request: any, allowWithoutProfile = false) {
  const handler = () => undefined;
  if (allowWithoutProfile) Reflect.defineMetadata(ALLOW_WITHOUT_PROFILE_KEY, true, handler);
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => class {},
  } as any;
}

describe('SupabaseJwtGuard', () => {
  beforeAll(() => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
  });

  const noProfileDb = { query: jest.fn().mockResolvedValue({ rows: [] }) } as any;

  it('rejects a signed-in person without a profile on ordinary routes', async () => {
    const guard = new SupabaseJwtGuard(noProfileDb, new Reflector());
    const req = { headers: { authorization: `Bearer ${token({ sub: 'u1', aud: 'authenticated' })}` } };
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets a person without a profile reach onboarding routes', async () => {
    const guard = new SupabaseJwtGuard(noProfileDb, new Reflector());
    const req: any = {
      headers: { authorization: `Bearer ${token({ sub: 'u1', aud: 'authenticated', email: 'a@b.c' })}` },
    };
    await expect(guard.canActivate(httpContext(req, true))).resolves.toBe(true);
    expect(req.authClaims).toEqual({ authUserId: 'u1', email: 'a@b.c' });
    expect(req.user).toBeUndefined();
  });

  it('rejects tokens that were not issued to a signed-in user', async () => {
    const guard = new SupabaseJwtGuard(noProfileDb, new Reflector());
    const req = { headers: { authorization: `Bearer ${token({ sub: 'u1', aud: 'anon' })}` } };
    await expect(guard.canActivate(httpContext(req, true))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('admin two-step sign-in', () => {
    const adminRow = { id: 'a1', auth_user_id: 'u1', email: 'a@b.c', role: 'admin', full_name: 'Admin', is_suspended: false };
    const adminDb = (enrolled: boolean) =>
      ({
        query: jest.fn(async (sql: string) =>
          sql.includes('mfa_factors') ? { rows: [{ enrolled }] } : { rows: [adminRow] },
        ),
      }) as any;
    const ctx = (req: any, allowWithoutMfa = false) => {
      const handler = () => undefined;
      if (allowWithoutMfa) Reflect.defineMetadata(ALLOW_WITHOUT_MFA_KEY, true, handler);
      return { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => handler, getClass: () => class {} } as any;
    };
    const req = (aal: string) => ({ headers: { authorization: `Bearer ${token({ sub: 'u1', aud: 'authenticated', aal })}` } });

    it('blocks every route for an enrolled admin until the second step, except the account routes', async () => {
      const guard = new SupabaseJwtGuard(adminDb(true), new Reflector());
      await expect(guard.canActivate(ctx(req('aal1')))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(guard.canActivate(ctx(req('aal1'), true))).resolves.toBe(true);
      await expect(guard.canActivate(ctx(req('aal2')))).resolves.toBe(true);
    });

    it('lets an admin without an authenticator through unless ADMIN_MFA_REQUIRED is set', async () => {
      const guard = new SupabaseJwtGuard(adminDb(false), new Reflector());
      await expect(guard.canActivate(ctx(req('aal1')))).resolves.toBe(true);
      process.env.ADMIN_MFA_REQUIRED = 'true';
      try {
        await expect(guard.canActivate(ctx(req('aal1')))).rejects.toBeInstanceOf(ForbiddenException);
      } finally {
        delete process.env.ADMIN_MFA_REQUIRED;
      }
    });
  });

  it('rejects tokens signed with the wrong key', async () => {
    const guard = new SupabaseJwtGuard(noProfileDb, new Reflector());
    const forged = jwt.sign({ sub: 'u1', aud: 'authenticated' }, 'not-the-secret', { algorithm: 'HS256' });
    const req = { headers: { authorization: `Bearer ${forged}` } };
    await expect(guard.canActivate(httpContext(req, true))).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('PATCH /pickups/:id/status access control', () => {
  const pickupRow = {
    status: 'confirmed',
    volunteer_user_id: 'volunteer-1',
    receiver_user_id: 'receiver-1',
    donor_user_id: 'donor-1',
    claim_status: 'accepted',
  };

  function controllerWith(row: Record<string, unknown> | null) {
    const client = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FOR UPDATE OF p')) return Promise.resolve({ rows: row ? [row] : [] });
        if (sql.trim().startsWith('UPDATE pickups')) return Promise.resolve({ rows: [{ id: 'p1', claim_id: 'c1' }] });
        return Promise.resolve({ rows: [] });
      }),
    };
    const db = { withTransaction: (fn: any) => fn(client) } as any;
    return { controller: new PickupsController(db, new LogisticsService(db)), client };
  }

  const as = (id: string, role = 'volunteer') => ({ user: { id, role } });

  it('blocks people who are not part of the pickup', async () => {
    const { controller, client } = controllerWith(pickupRow);
    await expect(
      controller.updateStatus(as('stranger', 'receiver'), 'p1', { status: 'delivered' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it('lets the assigned volunteer mark it picked up', async () => {
    const { controller } = controllerWith(pickupRow);
    await expect(controller.updateStatus(as('volunteer-1'), 'p1', { status: 'picked_up' })).resolves.toEqual(
      expect.objectContaining({ id: 'p1' }),
    );
  });

  it('does not let a party set internal statuses', async () => {
    const { controller } = controllerWith(pickupRow);
    await expect(
      controller.updateStatus(as('receiver-1', 'receiver'), 'p1', { status: 'volunteer_assigned' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses to change a pickup that is already delivered', async () => {
    const { controller } = controllerWith({ ...pickupRow, status: 'delivered' });
    await expect(
      controller.updateStatus(as('receiver-1', 'receiver'), 'p1', { status: 'delivered' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('Matching is limited to the listing owner', () => {
  it('refuses another donor', async () => {
    const db = { query: jest.fn().mockResolvedValue({ rows: [{ donor_user_id: 'donor-1' }] }) } as any;
    const service = { findEligibleReceivers: jest.fn() } as any;
    const controller = new MatchingController(service, db);
    await expect(
      controller.getMatches({ user: { id: 'donor-2', role: 'donor' } }, 'l1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.findEligibleReceivers).not.toHaveBeenCalled();
  });
});

describe('Claim errors', () => {
  async function claimError(dbError: any) {
    const db = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [{ id: 'org-1', verification_status: 'verified' }] })
        .mockRejectedValueOnce(dbError),
    } as any;
    const service = new ClaimsService(db);
    try {
      await service.createClaim('r1', { listingId: 'l1', requestedQuantity: 1, idempotencyKey: 'k' } as any);
    } catch (e: any) {
      return e.message as string;
    }
    return '';
  }

  it('passes on messages the claim function raises on purpose', async () => {
    const msg = await claimError(Object.assign(new Error('Requested quantity (5) exceeds available quantity (2)'), { code: 'P0001' }));
    expect(msg).toContain('exceeds available quantity');
  });

  it('hides internal database errors', async () => {
    const msg = await claimError(Object.assign(new Error('relation "secret_table" does not exist'), { code: '42P01' }));
    expect(msg).not.toContain('secret_table');
  });
});

describe('Public analytics routes', () => {
  it('keeps table names and row counts admin-only', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { AnalyticsController } = require('../../backend/src/analytics/analytics.module');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ROLES_KEY } = require('../../backend/src/common/roles.guard');
    const handler = AnalyticsController.prototype.getSchemaInfo;
    const guards = Reflect.getMetadata('__guards__', handler) ?? [];
    expect(guards).toContain(SupabaseJwtGuard);
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['admin']);
    // The public summary stays open for the home page.
    expect(Reflect.getMetadata('__guards__', AnalyticsController.prototype.getPublicSummary)).toBeUndefined();
  });
});
