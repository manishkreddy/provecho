import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Req, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors, Module, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Organisation types a food receiver can register as. Donor businesses register through /donors/me. */
const ACCEPTED_CATEGORY_SLUGS = [
  'cooked-meals', 'rice-dishes', 'vegetables', 'fruits', 'bakery-bread', 'snacks', 'dairy-beverages', 'packaged-grains', 'other-food',
];

export const RECEIVER_ORG_TYPES = ['ngo', 'orphanage', 'shelter', 'old_age_home', 'community_kitchen', 'other'];
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { DOCUMENT_KINDS, DocumentScanJob, DocumentsService, MAX_DOCUMENT_BYTES } from './documents.service';
import { DocumentScanner } from './document-scanner';

class UploadDocumentDto {
  @IsIn([...DOCUMENT_KINDS])
  kind!: string;
}

class CreateOrganizationDto {
  @IsString()
  @MaxLength(160)
  name!: string;

  @IsIn(RECEIVER_ORG_TYPES)
  type!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  registrationNumber?: string;

  @IsString()
  @MaxLength(80)
  city!: string;

  @IsString()
  @MaxLength(120)
  approximateArea!: string;

  @IsString()
  @MaxLength(500)
  exactAddress!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;


  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100000)
  dailyCapacityPortions?: number;

  @IsOptional()
  @IsBoolean()
  hasOwnTransport?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxPickupRadiusKm?: number;

  /** Food types the organisation accepts (category slugs). Empty = everything. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsIn(ACCEPTED_CATEGORY_SLUGS, { each: true })
  acceptedCategories?: string[];

  /** Diet types the organisation can't accept, e.g. non_vegetarian for a vegetarian home. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(['vegetarian', 'vegan', 'contains_egg', 'non_vegetarian'], { each: true })
  excludedDietTypes?: string[];
}

@ApiTags('organizations')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly db: DatabaseService, private readonly documents: DocumentsService) {}

  // ---- Verification documents: private, never a public link ----

  @Get('mine/documents')
  listMyDocuments(@Req() req: any) {
    return this.documents.listMine(req.user.id);
  }

  @Post('mine/documents')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } }))
  addMyDocument(@Req() req: any, @Body() dto: UploadDocumentDto, @UploadedFile() file: any) {
    return this.documents.add(req.user.id, dto.kind, file);
  }

  @Delete('mine/documents/:id')
  removeMyDocument(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.documents.removeMine(req.user.id, id);
  }

  /** Admin: whether virus scanning is set up, and how many files wait or were blocked. */
  @Get('documents/scanner')
  @Roles('admin')
  scannerStatus() {
    return this.documents.scannerStatus();
  }

  /** Admin: scan a document that is still pending again, now. */
  @Post('documents/:id/rescan')
  @Roles('admin')
  rescanDocument(@Param('id', ParseUUIDPipe) id: string) {
    return this.documents.rescan(id);
  }

  /** The owner, or an admin, opens one file. Only files that passed the virus check open. */
  @Get('documents/:id/file')
  async openDocument(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: any) {
    const doc = await this.documents.open(req.user, id);
    res.set({
      'Content-Type': doc.content_type,
      'Content-Disposition': `inline; filename="${encodeURIComponent(doc.file_name)}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    return new StreamableFile(doc.content);
  }

  @Get('mine')
  async getMyOrganization(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT o.id, o.name, o.type, o.registration_number, o.city, o.approximate_area,
              o.exact_address, o.verification_status, o.rejection_reason, o.verified_at, o.created_at,
              ST_Y(o.location::geometry) AS latitude, ST_X(o.location::geometry) AS longitude,
              rp.daily_capacity_portions, rp.has_own_transport, rp.max_pickup_radius_km,
              COALESCE(rp.accepted_categories, '{}') AS accepted_categories,
              COALESCE(rp.dietary_restrictions, '{}') AS excluded_diet_types
       FROM organizations o
       LEFT JOIN receiver_profiles rp ON rp.user_id = o.owner_user_id
       WHERE o.owner_user_id = $1`,
      [req.user.id],
    );
    return rows[0] ?? null;
  }

  /** A receiver registers their organisation. It starts as pending until an admin verifies it. */
  @Post()
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  async registerOrganization(@Req() req: any, @Body() dto: CreateOrganizationDto) {
    await this.db.withTransaction(async (client) => {
      const existing = await client.query(`SELECT id FROM organizations WHERE owner_user_id = $1`, [req.user.id]);
      if (existing.rows.length > 0) {
        throw new BadRequestException('Organization already exists for this user');
      }
      const { rows } = await client.query(
        `INSERT INTO organizations (
          owner_user_id, name, type, registration_number, city,
          approximate_area, exact_address, location, verification_doc_urls, verification_status
        ) VALUES (
          $1, $2, $3::org_type, $4, $5, $6, $7,
          ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography, $10, 'pending'
        )
        RETURNING id`,
        [
          req.user.id,
          dto.name.trim(),
          dto.type,
          dto.registrationNumber?.trim() || null,
          dto.city.trim(),
          dto.approximateArea.trim(),
          dto.exactAddress.trim(),
          dto.longitude,
          dto.latitude,
          [],
        ],
      );
      await saveReceiverProfile(client, req.user.id, rows[0].id, dto);
      await notifyAdmins(client, dto.name.trim(), 'New organisation to verify');
      await audit(client, req.user.id, 'organization_registered', rows[0].id, { type: dto.type });
    });
    return this.getMyOrganization(req);
  }

  /**
   * Update the organisation. A rejected organisation is sent back for checking. A verified one
   * stays verified for address and capacity changes, but goes back to pending if its name, type or
   * registration number changes. A suspended one can't be edited.
   */
  @Put('mine')
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  async updateMyOrganization(@Req() req: any, @Body() dto: CreateOrganizationDto) {
    await this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT id, name, type::text AS type, registration_number, verification_status
         FROM organizations WHERE owner_user_id = $1 FOR UPDATE`,
        [req.user.id],
      );
      const org = rows[0];
      if (!org) throw new NotFoundException('Register your organisation first');
      if (org.verification_status === 'suspended') {
        throw new ForbiddenException('Your organisation is suspended. Please contact Provecho to make changes.');
      }
      const identityChanged =
        org.name !== dto.name.trim() ||
        org.type !== dto.type ||
        (org.registration_number ?? null) !== (dto.registrationNumber?.trim() || null);
      const next =
        org.verification_status === 'rejected' || identityChanged ? 'pending' : org.verification_status;
      await client.query(
        `UPDATE organizations SET
           name = $2, type = $3::org_type, registration_number = $4, city = $5, approximate_area = $6,
           exact_address = $7, location = ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography,
           verification_status = $10::verification_status,
           rejection_reason = CASE WHEN $10::text = 'pending' THEN NULL ELSE rejection_reason END,
           verified_at = CASE WHEN $10::text = 'verified' THEN verified_at ELSE NULL END,
           updated_at = NOW()
         WHERE id = $1`,
        [
          org.id,
          dto.name.trim(),
          dto.type,
          dto.registrationNumber?.trim() || null,
          dto.city.trim(),
          dto.approximateArea.trim(),
          dto.exactAddress.trim(),
          dto.longitude,
          dto.latitude,
          next,
        ],
      );
      await saveReceiverProfile(client, req.user.id, org.id, dto);
      if (next === 'pending' && org.verification_status !== 'pending') {
        await notifyAdmins(client, dto.name.trim(), 'Organisation sent for checking again');
      }
      await audit(client, req.user.id, 'organization_updated', org.id, { from: org.verification_status, to: next });
    });
    return this.getMyOrganization(req);
  }
}

type Client = { query: (q: string, a?: any[]) => Promise<{ rows: any[] }> };

async function saveReceiverProfile(client: Client, userId: string, orgId: string, dto: CreateOrganizationDto) {
  await client.query(
    `INSERT INTO receiver_profiles (user_id, organization_id, daily_capacity_portions, has_own_transport, max_pickup_radius_km,
       accepted_categories, dietary_restrictions)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::text[], '{}'), COALESCE($7::text[], '{}'))
     ON CONFLICT (user_id) DO UPDATE SET
       organization_id = EXCLUDED.organization_id,
       daily_capacity_portions = EXCLUDED.daily_capacity_portions,
       has_own_transport = EXCLUDED.has_own_transport,
       max_pickup_radius_km = EXCLUDED.max_pickup_radius_km,
       -- Omitted preferences keep what was saved before.
       accepted_categories = COALESCE($6::text[], receiver_profiles.accepted_categories),
       dietary_restrictions = COALESCE($7::text[], receiver_profiles.dietary_restrictions),
       updated_at = NOW()`,
    [
      userId,
      orgId,
      dto.dailyCapacityPortions ?? 50,
      dto.hasOwnTransport ?? false,
      dto.maxPickupRadiusKm ?? 15,
      dto.acceptedCategories ?? null,
      dto.excludedDietTypes ?? null,
    ],
  );
}

async function notifyAdmins(client: Client, orgName: string, title: string) {
  await client.query(
    `INSERT INTO notifications (user_id, type, title, body, action_url)
     SELECT id, 'verification_request', $1::text, '"' || $2::text || '" is waiting for verification.', '/dashboard/admin'
     FROM users WHERE role = 'admin' AND is_active AND NOT is_suspended`,
    [title, orgName],
  );
}

async function audit(client: Client, userId: string, action: string, orgId: string, metadata: object) {
  await client.query(
    `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
     VALUES ($1, $2, 'organizations', $3, $4)`,
    [userId, action, orgId, JSON.stringify(metadata)],
  );
}

@Module({
  controllers: [OrganizationsController],
  providers: [DocumentScanner, DocumentsService, DocumentScanJob],
  exports: [DocumentsService],
})
export class OrganizationsModule {}
