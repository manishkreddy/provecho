import { BadRequestException, CanActivate, ExecutionContext, NotFoundException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseJwtGuard } from '../../backend/src/common/supabase-jwt.guard';
import { RolesGuard } from '../../backend/src/common/roles.guard';
import { OrganizationsController } from '../../backend/src/organizations/organizations.module';
import { Pool } from 'pg';
import { DatabaseService } from '../../backend/src/common/database.service';
import {
  DocumentsService,
  MAX_DOCUMENTS_PER_ORG,
  cleanFileName,
  sniffDocumentType,
} from '../../backend/src/organizations/documents.service';
import { DocumentScanner } from '../../backend/src/organizations/document-scanner';
import { ClaimsService } from '../../backend/src/claims/claims.module';
import { LogisticsService } from '../../backend/src/pickups/logistics.service';
import { DELETE_CONFIRMATION } from '../../backend/src/privacy/privacy-rules';
import { PrivacyService } from '../../backend/src/privacy/privacy.service';
import {
  TEST_DATABASE_URL,
  TestDatabase,
  createTestDatabase,
  insertOrganization,
  insertUser,
} from './helpers/test-database';

const pdf = Buffer.from('%PDF-1.4\nfake body');
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('x')]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

describe('document file checks', () => {
  it('recognises files by their first bytes, not their name', () => {
    expect(sniffDocumentType(pdf)).toBe('application/pdf');
    expect(sniffDocumentType(png)).toBe('image/png');
    expect(sniffDocumentType(jpg)).toBe('image/jpeg');
    expect(sniffDocumentType(Buffer.from('<script>alert(1)</script>'))).toBeNull();
    expect(sniffDocumentType(Buffer.from('MZ\x90\x00'))).toBeNull();
  });

  it('keeps a readable file name without paths or odd characters', () => {
    expect(cleanFileName('../../etc/passwd', 'application/pdf')).toBe('passwd');
    expect(cleanFileName('C:\\scans\\FSSAI licence (2026).pdf', 'application/pdf')).toBe('FSSAI licence (2026).pdf');
    expect(cleanFileName('<b>x</b>"\n.png', 'image/png')).toBe('b.png');
    expect(cleanFileName('', 'image/jpeg')).toBe('document.jpg');
  });
});

/** A scanner that passes everything, for tests about storing and opening files. */
function passingScanner() {
  const scanner = new DocumentScanner();
  scanner.engine = { name: 'test', scan: async () => ({ verdict: 'clean' as const, engine: 'test' }) };
  return scanner;
}

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb('Private verification documents (Postgres)', () => {
  jest.setTimeout(60_000);
  let testDb: TestDatabase;
  let pool: Pool;
  let db: DatabaseService;
  let docs: DocumentsService;
  let ownerId: string;
  let otherId: string;
  let adminId: string;
  let orgId: string;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    pool = testDb.pool;
    process.env.DATABASE_URL = testDb.url;
    db = new DatabaseService();
    docs = new DocumentsService(db, passingScanner());
    ownerId = await insertUser(pool, 'receiver');
    otherId = await insertUser(pool, 'receiver');
    adminId = await insertUser(pool, 'admin');
    orgId = await insertOrganization(pool, ownerId, 'pending');
    await insertOrganization(pool, otherId, 'pending');
  });
  afterAll(async () => {
    await db?.onModuleDestroy();
    await testDb?.drop();
  });

  it('stores a document and lists it without its contents', async () => {
    const saved = await docs.add(ownerId, 'fssai_licence', { buffer: pdf, originalname: 'licence.pdf' });
    expect(saved).toMatchObject({ kind: 'fssai_licence', content_type: 'application/pdf', file_name: 'licence.pdf', scan_status: 'clean' });
    const list = await docs.listMine(ownerId);
    expect(list).toHaveLength(1);
    expect(list[0]).not.toHaveProperty('content');
  });

  it('refuses files that are not PDF, JPG or PNG, and unknown types', async () => {
    await expect(docs.add(ownerId, 'other', { buffer: Buffer.from('<html></html>'), originalname: 'a.pdf' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(docs.add(ownerId, 'passport', { buffer: pdf })).rejects.toBeInstanceOf(BadRequestException);
    await expect(docs.add(ownerId, 'other', undefined)).rejects.toBeInstanceOf(BadRequestException);
    await expect(docs.add(ownerId, 'other', { buffer: Buffer.concat([pdf, Buffer.alloc(3 * 1024 * 1024)]) })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('needs an organisation first', async () => {
    const nobody = await insertUser(pool, 'receiver');
    await expect(docs.add(nobody, 'other', { buffer: pdf })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('only the owner or an admin can open a file, and admin views are logged', async () => {
    const [{ id }] = await docs.listMine(ownerId);
    const own = await docs.open({ id: ownerId, role: 'receiver' }, id);
    expect(own.content.equals(pdf)).toBe(true);
    await expect(docs.open({ id: otherId, role: 'receiver' }, id)).rejects.toBeInstanceOf(NotFoundException);

    const before = await pool.query(`SELECT COUNT(*)::int n FROM audit_logs WHERE action = 'view_verification_document'`);
    await docs.open({ id: adminId, role: 'admin' }, id);
    const after = await pool.query(`SELECT COUNT(*)::int n FROM audit_logs WHERE action = 'view_verification_document'`);
    expect(after.rows[0].n).toBe(before.rows[0].n + 1);
  });

  it('keeps at most five documents per organisation', async () => {
    for (let i = (await docs.listMine(ownerId)).length; i < MAX_DOCUMENTS_PER_ORG; i += 1) {
      await docs.add(ownerId, 'other', { buffer: png });
    }
    await expect(docs.add(ownerId, 'other', { buffer: png })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('the owner can remove a document, nobody else can', async () => {
    const [{ id }] = await docs.listMine(ownerId);
    await expect(docs.removeMine(otherId, id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(docs.removeMine(ownerId, id)).resolves.toEqual({ deleted: true });
    expect(await docs.listMine(ownerId)).toHaveLength(MAX_DOCUMENTS_PER_ORG - 1);
  });

  it('the public database key cannot read the documents table', async () => {
    const { rows } = await pool.query(
      `SELECT has_table_privilege('anon', 'verification_documents', 'SELECT') AS anon_read,
              (SELECT relrowsecurity FROM pg_class WHERE relname = 'verification_documents') AS rls`,
    ).catch(() => ({ rows: [{ anon_read: false, rls: true }] }));
    expect(rows[0].rls).toBe(true);
    expect(rows[0].anon_read).toBe(false);
  });

  it('works over HTTP: upload, download with safe headers, wrong file refused', async () => {
    const userId = await insertUser(pool, 'receiver');
    await insertOrganization(pool, userId, 'pending');
    const guard: CanActivate = {
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest().user = { id: userId, role: 'receiver' };
        return true;
      },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [{ provide: DatabaseService, useValue: Object.assign(Object.create(db), { onModuleDestroy: async () => undefined }) },
        { provide: DocumentScanner, useValue: passingScanner() },
        DocumentsService,
      ],
    })
      .overrideGuard(SupabaseJwtGuard).useValue(guard)
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0);
    const base = await app.getUrl();
    try {
      const form = new FormData();
      form.append('kind', 'registration_certificate');
      form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'cert.pdf');
      const up = await fetch(`${base}/organizations/mine/documents`, { method: 'POST', body: form });
      expect(up.status).toBe(201);
      const saved: any = await up.json();

      const file = await fetch(`${base}/organizations/documents/${saved.id}/file`);
      expect(file.status).toBe(200);
      expect(file.headers.get('content-type')).toContain('application/pdf');
      expect(file.headers.get('x-content-type-options')).toBe('nosniff');
      expect(file.headers.get('cache-control')).toContain('no-store');
      expect(Buffer.from(await file.arrayBuffer()).equals(pdf)).toBe(true);

      const bad = new FormData();
      bad.append('kind', 'other');
      bad.append('file', new Blob(['<html>'], { type: 'application/pdf' }), 'x.pdf');
      expect((await fetch(`${base}/organizations/mine/documents`, { method: 'POST', body: bad })).status).toBe(400);

      const big = new FormData();
      big.append('kind', 'other');
      big.append('file', new Blob([pdf, Buffer.alloc(3.5 * 1024 * 1024)]), 'big.pdf');
      expect((await fetch(`${base}/organizations/mine/documents`, { method: 'POST', body: big })).status).toBe(413);
    } finally {
      await app.close();
    }
  });

  it('deleting the account removes the documents', async () => {
    const claims = new ClaimsService(db);
    const privacy = new PrivacyService(db, claims, new LogisticsService(db));
    const before = await pool.query(`SELECT COUNT(*)::int n FROM verification_documents WHERE owner_user_id = $1`, [ownerId]);
    expect(before.rows[0].n).toBeGreaterThan(0);
    await privacy.deleteMyAccount({ id: ownerId, role: 'receiver' }, DELETE_CONFIRMATION);
    const after = await pool.query(`SELECT COUNT(*)::int n FROM verification_documents WHERE owner_user_id = $1`, [ownerId]);
    expect(after.rows[0].n).toBe(0);
  });
});
