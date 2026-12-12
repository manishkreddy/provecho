import { pushStub } from './helpers/push-stub';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ClaimsService } from '../../backend/src/claims/claims.module';

/**
 * Unit tests for ClaimsService guard logic with a mocked database.
 * The locking behaviour itself is covered by claims.integration.spec.ts.
 */
function mockDb(opts: { queryResults?: any[]; txRows?: any[] } = {}) {
  const query = jest.fn();
  for (const r of opts.queryResults ?? []) query.mockResolvedValueOnce(r);

  const clientQuery = jest.fn().mockResolvedValue({ rows: [] });
  if (opts.txRows) clientQuery.mockResolvedValueOnce({ rows: opts.txRows });

  const db = {
    query,
    withTransaction: jest.fn(async (fn: any) => fn({ query: clientQuery })),
  };
  return { db: db as any, query, clientQuery };
}

const dto = { listingId: 'listing-1', requestedQuantity: 3, idempotencyKey: 'key-1' };

describe('ClaimsService.createClaim', () => {
  it('requires the receiver to have an organization', async () => {
    const { db, query } = mockDb({ queryResults: [{ rows: [] }] });
    await expect(new ClaimsService(db, pushStub()).createClaim('u1', dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('blocks unverified receivers before touching inventory', async () => {
    const { db, query } = mockDb({ queryResults: [{ rows: [{ id: 'o1', verification_status: 'pending' }] }] });
    await expect(new ClaimsService(db, pushStub()).createClaim('u1', dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('delegates to create_atomic_claim with the receiver org and idempotency key', async () => {
    const created = { claim_id: 'c1', reservation_id: 'r1', remaining_available: 7 };
    const { db, query } = mockDb({
      queryResults: [{ rows: [{ id: 'o1', verification_status: 'verified' }] }, { rows: [created] }],
    });

    await expect(new ClaimsService(db, pushStub()).createClaim('u1', dto)).resolves.toEqual({ ...created, delivery_mode: 'self_pickup' });
    const [sql, params] = query.mock.calls[1];
    expect(sql).toContain('create_atomic_claim');
    expect(params).toEqual(['listing-1', 'u1', 'o1', 3, 'key-1', null]);
  });

  it('passes on messages raised by the claim function as a 400', async () => {
    const { db } = mockDb({ queryResults: [{ rows: [{ id: 'o1', verification_status: 'verified' }] }] });
    db.query.mockRejectedValueOnce(
      Object.assign(new Error('Requested quantity (3) exceeds available quantity (1)'), { code: 'P0001' }),
    );

    const err = await new ClaimsService(db, pushStub()).createClaim('u1', dto).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.message).toMatch(/exceeds available quantity/);
  });

  it('hides other database errors behind a generic 400', async () => {
    const { db } = mockDb({ queryResults: [{ rows: [{ id: 'o1', verification_status: 'verified' }] }] });
    db.query.mockRejectedValueOnce(Object.assign(new Error('relation "secret" does not exist'), { code: '42P01' }));

    const err = await new ClaimsService(db, pushStub()).createClaim('u1', dto).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.message).not.toMatch(/secret/);
  });
});

describe('ClaimsService.acceptClaim', () => {
  const pending = { id: 'c1', listing_id: 'l1', donor_user_id: 'd1', receiver_user_id: 'u1', status: 'pending' };

  it('rejects a missing claim', async () => {
    const { db } = mockDb({ txRows: [] });
    await expect(new ClaimsService(db, pushStub()).acceptClaim('d1', 'c1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('only lets the listing owner accept', async () => {
    const { db, clientQuery } = mockDb({ txRows: [pending] });
    await expect(new ClaimsService(db, pushStub()).acceptClaim('someone-else', 'c1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(clientQuery).toHaveBeenCalledTimes(1);
  });

  it('refuses claims that are no longer pending', async () => {
    const { db } = mockDb({ txRows: [{ ...pending, status: 'cancelled' }] });
    await expect(new ClaimsService(db, pushStub()).acceptClaim('d1', 'c1')).rejects.toThrow('Claim is not pending');
  });

  it('locks the claim row and confirms the reservation', async () => {
    const { db, clientQuery } = mockDb({ txRows: [pending] });
    await expect(new ClaimsService(db, pushStub()).acceptClaim('d1', 'c1')).resolves.toEqual({ claimId: 'c1', status: 'accepted' });

    const sql = clientQuery.mock.calls.map((c) => c[0] as string);
    expect(sql[0]).toMatch(/FOR UPDATE/);
    expect(sql.some((s) => /UPDATE inventory_reservations SET status = 'confirmed'/.test(s))).toBe(true);
  });
});

describe('ClaimsService.rejectOrCancelClaim', () => {
  const claim = {
    id: 'c1',
    listing_id: 'l1',
    donor_user_id: 'd1',
    receiver_user_id: 'u1',
    requested_quantity: 4,
    status: 'pending',
  };

  it('only the donor can reject', async () => {
    const { db } = mockDb({ txRows: [claim] });
    await expect(new ClaimsService(db, pushStub()).rejectOrCancelClaim('u1', 'c1', 'rejected')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('only the receiver can cancel', async () => {
    const { db } = mockDb({ txRows: [claim] });
    await expect(new ClaimsService(db, pushStub()).rejectOrCancelClaim('d1', 'c1', 'cancelled')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it.each(['rejected', 'cancelled', 'completed', 'expired'])('does not release quantity again for a %s claim', async (status) => {
    const { db, clientQuery } = mockDb({ txRows: [{ ...claim, status }] });
    await expect(new ClaimsService(db, pushStub()).rejectOrCancelClaim('u1', 'c1', 'cancelled')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(clientQuery).toHaveBeenCalledTimes(1);
  });

  it('releases the reservation and returns the claimed quantity to the listing', async () => {
    const { db, clientQuery } = mockDb({ txRows: [claim] });
    await new ClaimsService(db, pushStub()).rejectOrCancelClaim('u1', 'c1', 'cancelled', 'plans changed');

    const restore = clientQuery.mock.calls.find((c) => /UPDATE food_listings/.test(c[0]));
    expect(restore?.[1]).toEqual(['l1', 4]);
    expect(clientQuery.mock.calls.some((c) => /SET status = 'released'/.test(c[0]))).toBe(true);
  });
});
