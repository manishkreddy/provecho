import { BadRequestException, ConflictException } from '@nestjs/common';
import { Pool } from 'pg';
import { DatabaseService } from '../../backend/src/common/database.service';
import { AdminController } from '../../backend/src/admin/admin.module';
import { DocumentScanner, ScanUnavailableError, ScanVerdict } from '../../backend/src/organizations/document-scanner';
import { DocumentsService } from '../../backend/src/organizations/documents.service';
import { TEST_DATABASE_URL, TestDatabase, createTestDatabase, insertOrganization, insertUser } from './helpers/test-database';

const pdf = Buffer.from('%PDF-1.4\nplain certificate');

/** A scanner whose answer each test sets. */
function controllableScanner() {
  const scanner = new DocumentScanner();
  const state: { next: () => Promise<ScanVerdict> } = { next: async () => ({ verdict: 'clean', engine: 'test' }) };
  scanner.engine = { name: 'test', scan: () => state.next() };
  return { scanner, state };
}

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Virus scanning of verification documents (Postgres)', () => {
  jest.setTimeout(60_000);
  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    adminId = await insertUser(pool, 'admin');
  });
  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  async function newOrg() {
    const owner = await insertUser(pool, 'receiver');
    const orgId = await insertOrganization(pool, owner, 'pending');
    return { owner, orgId };
  }
  const statusOf = async (id: string) =>
    (await pool.query(`SELECT scan_status, scan_attempts, length(content) AS bytes FROM verification_documents WHERE id = $1`, [id])).rows[0];

  it('refuses a PDF with scripts at upload, before it is stored', async () => {
    const { owner } = await newOrg();
    const docs = new DocumentsService(db, controllableScanner().scanner);
    const evil = Buffer.from('%PDF-1.4\n<< /OpenAction << /S /JavaScript /JS (app.launchURL("x")) >> >>');
    await expect(docs.add(owner, 'other', { buffer: evil, originalname: 'x.pdf' })).rejects.toBeInstanceOf(BadRequestException);
    expect(await docs.listMine(owner)).toHaveLength(0);
  });

  it('a clean file opens; a blocked one is wiped and opens for nobody', async () => {
    const { owner } = await newOrg();
    const { scanner, state } = controllableScanner();
    const docs = new DocumentsService(db, scanner);

    const good = await docs.add(owner, 'fssai_licence', { buffer: pdf, originalname: 'ok.pdf' });
    expect(good.scan_status).toBe('clean');
    await expect(docs.open({ id: owner, role: 'receiver' }, good.id)).resolves.toMatchObject({ file_name: 'ok.pdf' });

    state.next = async () => ({ verdict: 'blocked', engine: 'test', detail: 'Virus found: EICAR' });
    const bad = await docs.add(owner, 'other', { buffer: pdf, originalname: 'bad.pdf' });
    expect(bad).toMatchObject({ scan_status: 'blocked', scan_detail: 'Virus found: EICAR' });
    expect((await statusOf(bad.id)).bytes).toBe(0);
    await expect(docs.open({ id: owner, role: 'receiver' }, bad.id)).rejects.toBeInstanceOf(ConflictException);
    await expect(docs.open({ id: adminId, role: 'admin' }, bad.id)).rejects.toBeInstanceOf(ConflictException);
    const logged = await pool.query(`SELECT 1 FROM audit_logs WHERE action = 'verification_document_blocked' AND target_id = $1`, [bad.id]);
    expect(logged.rowCount).toBe(1);
    // The owner sees why, and can remove it.
    expect((await docs.listMine(owner)).find((d: any) => d.id === bad.id)).toMatchObject({ scan_status: 'blocked' });
    await expect(docs.removeMine(owner, bad.id)).resolves.toEqual({ deleted: true });
  });

  it('with no scanner, or a scanner that is down, files stay pending and cannot be opened', async () => {
    const { owner } = await newOrg();
    const none = new DocumentsService(db, new DocumentScanner());
    (none as any).scanner.engine = null;
    const a = await none.add(owner, 'other', { buffer: pdf });
    expect(a.scan_status).toBe('pending');
    await expect(none.open({ id: adminId, role: 'admin' }, a.id)).rejects.toBeInstanceOf(ConflictException);
    await expect(none.scanPending()).resolves.toMatchObject({ scanned: 0 });

    const { scanner, state } = controllableScanner();
    state.next = async () => {
      throw new ScanUnavailableError('scanner down');
    };
    const down = new DocumentsService(db, scanner);
    const b = await down.add(owner, 'other', { buffer: pdf });
    expect(b.scan_status).toBe('pending');
    expect(await statusOf(b.id)).toMatchObject({ scan_status: 'pending', scan_attempts: 1 });

    // The background job waits a minute after a failed try, then picks it up.
    await pool.query(`UPDATE verification_documents SET scanned_at = NOW() - interval '2 minutes' WHERE id = ANY($1)`, [[a.id, b.id]]);
    state.next = async () => ({ verdict: 'clean', engine: 'test' });
    await expect(down.scanPending(50)).resolves.toMatchObject({ scanned: 2 });
    expect((await statusOf(a.id)).scan_status).toBe('clean');
    await expect(down.open({ id: owner, role: 'receiver' }, b.id)).resolves.toBeTruthy();
  });

  it('an admin can retry a pending file now and see the scanner status', async () => {
    const { owner } = await newOrg();
    const { scanner, state } = controllableScanner();
    const docs = new DocumentsService(db, scanner);
    state.next = async () => {
      throw new ScanUnavailableError('limit reached');
    };
    const d = await docs.add(owner, 'other', { buffer: pdf });
    await expect(docs.scannerStatus()).resolves.toMatchObject({ engine: 'test', configured: true });
    expect((await docs.scannerStatus()).pending).toBeGreaterThan(0);
    state.next = async () => ({ verdict: 'clean', engine: 'test' });
    await expect(docs.rescan(d.id)).resolves.toMatchObject({ scan_status: 'clean' });
  });

  it('an organisation cannot be approved while a document is pending or blocked', async () => {
    const admin = new AdminController(db);
    const req = { user: { id: adminId, role: 'admin' } };
    const { owner, orgId } = await newOrg();
    const { scanner, state } = controllableScanner();
    const docs = new DocumentsService(db, scanner);

    state.next = async () => {
      throw new ScanUnavailableError('down');
    };
    const d = await docs.add(owner, 'registration_certificate', { buffer: pdf });
    await expect(admin.verifyOrganization(req, orgId, { status: 'verified' })).rejects.toBeInstanceOf(BadRequestException);

    await pool.query(`UPDATE verification_documents SET scan_status = 'blocked' WHERE id = $1`, [d.id]);
    await expect(admin.verifyOrganization(req, orgId, { status: 'verified' })).rejects.toThrow(/blocked/);

    // Rejecting is always allowed.
    await expect(admin.verifyOrganization(req, orgId, { status: 'rejected', rejectionReason: 'bad file' })).resolves.toMatchObject({
      verification_status: 'rejected',
    });

    const { owner: owner2, orgId: org2 } = await newOrg();
    state.next = async () => ({ verdict: 'clean', engine: 'test' });
    await docs.add(owner2, 'registration_certificate', { buffer: pdf });
    await expect(admin.verifyOrganization(req, org2, { status: 'verified' })).resolves.toMatchObject({ verification_status: 'verified' });

    const pendingList = await admin.getPendingOrganizations();
    for (const o of pendingList) for (const doc of o.documents) expect(doc).toHaveProperty('scan_status');
  });
});
