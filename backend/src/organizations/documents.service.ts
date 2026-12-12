import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../common/database.service';

export const DOCUMENT_KINDS = ['registration_certificate', 'fssai_licence', 'address_proof', 'other'] as const;
export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_ORG = 5;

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
  constructor(private readonly db: DatabaseService) {}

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
      `SELECT d.id, d.kind, d.file_name, d.content_type, d.size_bytes, d.created_at
       FROM verification_documents d JOIN organizations o ON o.id = d.organization_id
       WHERE o.owner_user_id = $1 ORDER BY d.created_at`,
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

    const org = await this.ownOrganization(userId);
    if (org.verification_status === 'suspended') throw new ForbiddenException('Your organisation is suspended.');

    return this.db.withTransaction(async (client) => {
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
         RETURNING id, kind, file_name, content_type, size_bytes, created_at`,
        [org.id, userId, kind, cleanFileName(file.originalname, type), type, file.buffer.length, file.buffer],
      );
      return rows[0];
    });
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
      `SELECT id, kind, file_name, content_type, size_bytes, created_at
       FROM verification_documents WHERE organization_id = $1 ORDER BY created_at`,
      [orgId],
    );
    return rows;
  }

  /** The owner or an admin opens one file. Admin views are written to the audit log. */
  async open(actor: { id: string; role: string }, documentId: string) {
    const { rows } = await this.db.query(
      `SELECT id, organization_id, owner_user_id, file_name, content_type, content
       FROM verification_documents WHERE id = $1`,
      [documentId],
    );
    const doc = rows[0];
    if (!doc || (doc.owner_user_id !== actor.id && actor.role !== 'admin')) {
      throw new NotFoundException('Document not found');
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
