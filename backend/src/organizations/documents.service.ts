import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';
import { DocumentScanner, ScanUnavailableError, riskyPdfReason } from './document-scanner';

export const DOCUMENT_KINDS = ['registration_certificate', 'fssai_licence', 'address_proof', 'other'] as const;
export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_ORG = 5;
/** How long an upload waits for its virus scan before answering "still checking". */
export const INLINE_SCAN_WAIT_MS = 20_000;
/** After this many failed tries a document is left pending for an admin to retry by hand. */
export const MAX_SCAN_ATTEMPTS = 30;

const LIST_COLUMNS = `id, kind, file_name, content_type, size_bytes, scan_status,
  CASE WHEN scan_status = 'blocked' THEN scan_detail END AS scan_detail, scanned_at, created_at`;

/** What the file really is, judged from its first bytes, never from its name or the type the browser claims. */
export function sniffDocumentType(buf: Buffer): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  return null;
}

/** Keeps a readable name but drops paths and odd characters. */
export function cleanFileName(name: string | undefined, contentType: string): string {
  const ext = contentType === 'application/pdf' ? 'pdf' : contentType === 'image/png' ? 'png' : 'jpg';
  const base = (name ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 100);
  return cleaned || `document.${ext}`;
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  constructor(private readonly db: DatabaseService, private readonly scanner: DocumentScanner) {}

  private async ownOrganization(userId: string) {
    const { rows } = await this.db.query(
      `SELECT id, verification_status FROM organizations WHERE owner_user_id = $1`,
      [userId],
    );
    if (rows.length === 0) throw new NotFoundException('Register your organisation first, then add documents.');
    return rows[0] as { id: string; verification_status: string };
  }

  async listMine(userId: string) {
    const { rows } = await this.db.query(
      `SELECT ${LIST_COLUMNS}
       FROM verification_documents
       WHERE organization_id IN (SELECT id FROM organizations WHERE owner_user_id = $1) ORDER BY created_at`,
      [userId],
    );
    return rows;
  }

  async add(userId: string, kind: string, file: { buffer: Buffer; originalname?: string } | undefined) {
    if (!file || !file.buffer?.length) throw new BadRequestException('Choose a file to upload.');
    if (!DOCUMENT_KINDS.includes(kind as any)) throw new BadRequestException('Unknown document type.');
    if (file.buffer.length > MAX_DOCUMENT_BYTES) throw new BadRequestException('The file is larger than 3 MB.');
    const type = sniffDocumentType(file.buffer);
    if (!type) throw new BadRequestException('Only PDF, JPG or PNG files can be uploaded.');
    const risky = riskyPdfReason(file.buffer);
    if (risky) {
      throw new BadRequestException(
        `This PDF contains ${risky}, so it can't be accepted. Save it again as a plain PDF (for example with "Print to PDF") or upload a photo of the paper.`,
      );
    }

    const org = await this.ownOrganization(userId);
    if (org.verification_status === 'suspended') throw new ForbiddenException('Your organisation is suspended.');

    const saved = await this.db.withTransaction(async (client) => {
      // Lock the organisation row so two uploads at once can't both pass the limit.
      await client.query(`SELECT id FROM organizations WHERE id = $1 FOR UPDATE`, [org.id]);
      const { rows: counted } = await client.query(
        `SELECT COUNT(*)::int AS n FROM verification_documents WHERE organization_id = $1`,
        [org.id],
      );
      if (counted[0].n >= MAX_DOCUMENTS_PER_ORG) {
        throw new BadRequestException(`You can keep up to ${MAX_DOCUMENTS_PER_ORG} documents. Remove one first.`);
      }
      const { rows } = await client.query(
        `INSERT INTO verification_documents (organization_id, owner_user_id, kind, file_name, content_type, size_bytes, content)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${LIST_COLUMNS}`,
        [org.id, userId, kind, cleanFileName(file.originalname, type), type, file.buffer.length, file.buffer],
      );
      return rows[0];
    });

    // Scan straight away so the person usually sees the result at once. A slow
    // or missing scanner leaves the file pending; the background job retries.
    const status = await this.scanSoon(saved.id);
    return { ...saved, ...status };
  }

  /** Waits a short while for the scan; returns the new status if it finished. */
  private async scanSoon(id: string): Promise<{ scan_status: string; scan_detail?: string | null }> {
    if (!this.scanner.engineName) return { scan_status: 'pending' };
    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), INLINE_SCAN_WAIT_MS);
      timer.unref?.();
    });
    const done = await Promise.race([this.scanOne(id).catch(() => null), waited]);
    if (timer) clearTimeout(timer);
    return done ?? { scan_status: 'pending' };
  }

  /**
   * Scans one pending document and saves the verdict. A blocked file's contents
   * are wiped. Returns null when the scan could not finish (it stays pending).
   */
  async scanOne(id: string): Promise<{ scan_status: string; scan_detail: string | null } | null> {
    const { rows } = await this.db.query(
      `SELECT id, file_name, content FROM verification_documents WHERE id = $1 AND scan_status = 'pending'`,
      [id],
    );
    if (rows.length === 0) return null;
    try {
      const result = await this.scanner.scan(rows[0].content, rows[0].file_name);
      const { rows: saved } = await this.db.query(
        `UPDATE verification_documents
         SET scan_status = $2, scan_engine = $3, scan_detail = $4, scanned_at = NOW(), scan_attempts = scan_attempts + 1,
             content = CASE WHEN $2 = 'blocked' THEN '\\x'::bytea ELSE content END
         WHERE id = $1 AND scan_status = 'pending'
         RETURNING scan_status, scan_detail`,
        [id, result.verdict, result.engine, result.detail ?? null],
      );
      if (result.verdict === 'blocked' && saved.length) {
        await this.db.query(
          `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
           VALUES (NULL, 'verification_document_blocked', 'verification_documents', $1, $2)`,
          [id, JSON.stringify({ engine: result.engine, detail: result.detail ?? null })],
        ).catch(() => undefined);
      }
      return (saved[0] as { scan_status: string; scan_detail: string | null }) ?? null;
    } catch (err: any) {
      const message = err instanceof ScanUnavailableError ? err.message : `Scan failed: ${err?.message ?? err}`;
      await this.db.query(
        `UPDATE verification_documents
         SET scan_attempts = LEAST(scan_attempts + 1, 32000), scanned_at = NOW(), scan_detail = left($2, 300)
         WHERE id = $1 AND scan_status = 'pending'`,
        [id, message],
      );
      this.logger.warn(`Document ${id} not scanned yet: ${message}`);
      return null;
    }
  }

  /** The background job: scans pending documents, waiting longer after each failed try. */
  async scanPending(limit = 5) {
    if (!this.scanner.engineName) return { scanned: 0, skipped: 'no scanner' as const };
    const { rows } = await this.db.query(
      `SELECT id FROM verification_documents
       WHERE scan_status = 'pending' AND scan_attempts < $2
         AND (scanned_at IS NULL OR scanned_at < NOW() - make_interval(mins => LEAST(scan_attempts, 60)))
       ORDER BY created_at LIMIT $1`,
      [limit, MAX_SCAN_ATTEMPTS],
    );
    let scanned = 0;
    for (const { id } of rows) {
      if (await this.scanOne(id)) scanned += 1;
    }
    return { scanned, tried: rows.length };
  }

  /** Admin: try a pending document again now, even after many failed tries. */
  async rescan(id: string) {
    const { rows } = await this.db.query(`SELECT scan_status FROM verification_documents WHERE id = $1`, [id]);
    if (rows.length === 0) throw new NotFoundException('Document not found');
    if (rows[0].scan_status !== 'pending') return { scan_status: rows[0].scan_status };
    if (!this.scanner.engineName) throw new ConflictException('No virus scanner is set up yet.');
    const result = await this.scanOne(id);
    if (result) return result;
    const { rows: after } = await this.db.query(`SELECT scan_status, scan_detail FROM verification_documents WHERE id = $1`, [id]);
    return after[0];
  }

  /** Admin: whether scanning is on and how many files wait. */
  async scannerStatus() {
    const { rows } = await this.db.query(
      `SELECT COUNT(*) FILTER (WHERE scan_status = 'pending')::int AS pending,
              COUNT(*) FILTER (WHERE scan_status = 'blocked')::int AS blocked,
              COUNT(*) FILTER (WHERE scan_status = 'pending' AND scan_attempts >= $1)::int AS gave_up
       FROM verification_documents`,
      [MAX_SCAN_ATTEMPTS],
    );
    const counts = rows[0] as { pending: number; blocked: number; gave_up: number };
    return { engine: this.scanner.engineName, configured: this.scanner.engineName !== null, ...counts };
  }

  async removeMine(userId: string, documentId: string) {
    const { rowCount } = await this.db.query(
      `DELETE FROM verification_documents WHERE id = $1 AND owner_user_id = $2`,
      [documentId, userId],
    );
    if (!rowCount) throw new NotFoundException('Document not found');
    return { deleted: true };
  }

  /** Admin: which documents an organisation sent (no file contents). */
  async listForOrganization(orgId: string) {
    const { rows } = await this.db.query(
      `SELECT ${LIST_COLUMNS}
       FROM verification_documents WHERE organization_id = $1 ORDER BY created_at`,
      [orgId],
    );
    return rows;
  }

  /** The owner or an admin opens one file. Admin views are written to the audit log. */
  async open(actor: { id: string; role: string }, documentId: string) {
    const { rows } = await this.db.query(
      `SELECT id, organization_id, owner_user_id, file_name, content_type, scan_status, content
       FROM verification_documents WHERE id = $1`,
      [documentId],
    );
    const doc = rows[0];
    if (!doc || (doc.owner_user_id !== actor.id && actor.role !== 'admin')) {
      throw new NotFoundException('Document not found');
    }
    // Nobody opens a file that hasn't passed the virus check, not even its owner.
    if (doc.scan_status === 'blocked') {
      throw new ConflictException('This file was blocked by the virus check and can\'t be opened. Remove it and upload a clean copy.');
    }
    if (doc.scan_status !== 'clean') {
      throw new ConflictException('This file is still being checked for viruses. Try again in a minute.');
    }
    if (actor.role === 'admin' && doc.owner_user_id !== actor.id) {
      await this.db.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, 'view_verification_document', 'verification_documents', $2, $3)`,
        [actor.id, doc.id, JSON.stringify({ organization_id: doc.organization_id })],
      );
    }
    return doc as { file_name: string; content_type: string; content: Buffer };
  }
}

@Injectable()
export class DocumentScanJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DocumentScanJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly documents: DocumentsService, private readonly scanner: DocumentScanner) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_DOCUMENT_SCAN_JOB === 'true') return;
    this.logger.log(
      this.scanner.engineName === 'built-in'
        ? 'Document checks: built-in only (no virus scanner set; add CLOUDMERSIVE_API_KEY or CLAMAV_HOST for full scanning)'
        : this.scanner.engineName
        ? `Document virus scanning is on (${this.scanner.engineName})`
        : 'Document virus scanning is off (DOCUMENT_SCAN_REQUIRED=true and no CLOUDMERSIVE_API_KEY or CLAMAV_HOST): documents stay pending and cannot be opened.',
    );
    if (!this.scanner.engineName) return;
    this.timer = setInterval(() => void this.tick(), 60_000);
    this.timer.unref();
    setTimeout(() => void this.tick(), 5_000).unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const r = await this.documents.scanPending();
      if ('tried' in r && r.tried) this.logger.log(`Document scans: ${JSON.stringify(r)}`);
    } catch (err: any) {
      this.logger.warn(`Document scan run failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }
}
