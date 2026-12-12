import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, Module, NotFoundException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';

class VerifyOrgDto {
  @IsIn(['verified', 'rejected'])
  status!: 'verified' | 'rejected';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  rejectionReason?: string;
}

class SuspendUserDto {
  @IsBoolean()
  isSuspended!: boolean;
}

class VerifyVolunteerDto {
  @IsIn(['verified', 'rejected', 'suspended'])
  status!: 'verified' | 'rejected' | 'suspended';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

class CreateReportDto {
  @IsOptional() @IsUUID() listingId?: string;
  @IsString() @MaxLength(200) reason!: string;
  @IsOptional() @IsString() @MaxLength(2000) details?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly db: DatabaseService) {}

  @Get('organizations/pending')
  @Roles('admin')
  async getPendingOrganizations() {
    const { rows } = await this.db.query(
      `SELECT o.*, u.email AS owner_email, u.full_name AS owner_name, u.role AS owner_role,
              dp.donor_category, dp.donor_subtype, dp.display_name AS donor_display_name,
              COALESCE((SELECT json_agg(json_build_object('id', d.id, 'kind', d.kind, 'file_name', d.file_name,
                                                          'content_type', d.content_type, 'size_bytes', d.size_bytes,
                                                          'scan_status', d.scan_status,
                                                          'scan_detail', CASE WHEN d.scan_status = 'blocked' THEN d.scan_detail END)
                                        ORDER BY d.created_at)
                        FROM verification_documents d WHERE d.organization_id = o.id), '[]'::json) AS documents
       FROM organizations o
       JOIN users u ON u.id = o.owner_user_id
       LEFT JOIN donor_profiles dp ON dp.user_id = o.owner_user_id
       WHERE o.verification_status = 'pending'
       ORDER BY o.created_at ASC`,
    );
    return rows;
  }

  @Patch('organizations/:id/verify')
  @Roles('admin')
  async verifyOrganization(@Req() req: any, @Param('id', ParseUUIDPipe) orgId: string, @Body() dto: VerifyOrgDto) {
    return this.db.withTransaction(async (client) => {
      if (dto.status === 'verified') {
        // Approving rests on the documents, so every one of them must have passed the virus check.
        const { rows: unchecked } = await client.query(
          `SELECT COUNT(*) FILTER (WHERE scan_status = 'pending')::int AS pending,
                  COUNT(*) FILTER (WHERE scan_status = 'blocked')::int AS blocked
           FROM verification_documents WHERE organization_id = $1`,
          [orgId],
        );
        const { pending, blocked } = unchecked[0];
        if (blocked > 0) {
          throw new BadRequestException(
            'One of this organisation\'s documents was blocked by the virus check. Ask them to remove it and send a clean copy, or reject.',
          );
        }
        if (pending > 0) {
          throw new BadRequestException('Some documents have not passed the virus check yet, so this organisation cannot be approved yet.');
        }
      }
      const { rows } = await client.query(
        `UPDATE organizations
         SET verification_status = $2::verification_status,
             verified_by = $3,
             verified_at = CASE WHEN $2::text = 'verified' THEN NOW() ELSE NULL END,
             rejection_reason = $4,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, owner_user_id, name, verification_status`,
        [orgId, dto.status, req.user.id, dto.rejectionReason ?? null],
      );

      if (rows.length > 0) {
        const org = rows[0];
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, action_url)
           SELECT $1, 'verification_update', 'Organization verification ' || $2::text,
                  'Your organization "' || $3::text || '" status is now: ' || $2::text,
                  CASE WHEN u.role = 'donor' THEN '/dashboard/donor/profile' ELSE '/dashboard/receiver' END
           FROM users u WHERE u.id = $1`,
          [org.owner_user_id, dto.status, org.name],
        );
        await client.query(
          `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
           VALUES ($1, 'verify_organization', 'organizations', $2, $3)`,
          [req.user.id, orgId, JSON.stringify({ status: dto.status, reason: dto.rejectionReason })],
        );
      }
      if (rows.length === 0) throw new NotFoundException('Organization not found');
      return rows[0];
    });
  }

  @Get('users')
  @Roles('admin')
  async listUsers() {
    const { rows } = await this.db.query(
      `SELECT id, email, full_name, role, is_active, is_suspended, created_at
       FROM users ORDER BY created_at DESC LIMIT 100`,
    );
    return rows;
  }

  @Patch('users/:id/suspend')
  @Roles('admin')
  async suspendUser(@Req() req: any, @Param('id', ParseUUIDPipe) userId: string, @Body() dto: SuspendUserDto) {
    if (userId === req.user.id) {
      throw new BadRequestException('You cannot suspend your own account');
    }
    const { rows } = await this.db.query(
      `UPDATE users SET is_suspended = $2, updated_at = NOW() WHERE id = $1 RETURNING id, email, is_suspended`,
      [userId, dto.isSuspended],
    );
    if (rows.length === 0) throw new NotFoundException('User not found');
    await this.db.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
       VALUES ($1, $2, 'users', $3, '{}'::jsonb)`,
      [req.user.id, dto.isSuspended ? 'suspend_user' : 'unsuspend_user', userId],
    );
    return rows[0];
  }

  // Volunteer vetting: nobody can take a pickup (and so see a donor's exact
  // address) until an admin has approved them here.
  @Get('volunteers')
  @Roles('admin')
  async listVolunteers(@Query('status') status?: string) {
    const valid = ['pending', 'verified', 'rejected', 'suspended'].includes(status ?? '') ? status : null;
    const { rows } = await this.db.query(
      `SELECT v.user_id, u.full_name, u.email, u.created_at AS joined_at, v.city, v.vehicle_type,
              v.service_radius_km, v.completed_tasks_count, v.verification_status, v.verified_at,
              v.rejection_reason
       FROM volunteers v JOIN users u ON u.id = v.user_id
       WHERE ($1::text IS NULL OR v.verification_status::text = $1)
       ORDER BY (v.verification_status = 'pending') DESC, u.created_at DESC
       LIMIT 200`,
      [valid],
    );
    return rows;
  }

  @Patch('volunteers/:userId/verify')
  @Roles('admin')
  async verifyVolunteer(
    @Req() req: any,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: VerifyVolunteerDto,
  ) {
    if (dto.status !== 'verified' && !dto.reason?.trim()) {
      throw new BadRequestException('Give a reason');
    }
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE volunteers
         SET verification_status = $2::verification_status,
             verified_by = $3, verified_at = CASE WHEN $2::text = 'verified' THEN NOW() ELSE verified_at END,
             rejection_reason = CASE WHEN $2::text = 'verified' THEN NULL ELSE $4 END,
             is_available = CASE WHEN $2::text = 'verified' THEN is_available ELSE FALSE END,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING user_id, verification_status`,
        [userId, dto.status, req.user.id, dto.reason?.trim() ?? null],
      );
      if (rows.length === 0) throw new NotFoundException('Volunteer not found');

      // Someone no longer approved gives back pickups they haven't collected yet.
      let released = 0;
      if (dto.status !== 'verified') {
        const res = await client.query(
          `UPDATE pickups
           SET volunteer_user_id = NULL, status = 'confirmed', volunteer_assigned_at = NULL, en_route_at = NULL,
               pickup_code = NULL, delivery_code = NULL, pickup_code_attempts = 0, delivery_code_attempts = 0,
               updated_at = NOW()
           WHERE volunteer_user_id = $1 AND status IN ('volunteer_assigned', 'en_route')`,
          [userId],
        );
        released = res.rowCount ?? 0;
      }

      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_table, target_id, metadata)
         VALUES ($1, $2, 'volunteers', $3, $4)`,
        [req.user.id, `volunteer_${dto.status}`, userId, JSON.stringify({ reason: dto.reason ?? null, releasedPickups: released })],
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, action_url)
         VALUES ($1, 'verification_update', $2, $3, '/dashboard/volunteer')`,
        [
          userId,
          dto.status === 'verified' ? 'Volunteer account approved' : 'Volunteer account update',
          dto.status === 'verified'
            ? 'You are approved and can now take pickup tasks.'
            : `Your volunteer account is not approved for pickups right now. Reason: ${dto.reason?.trim()}`,
        ],
      );
      return { ...rows[0], releasedPickups: released };
    });
  }

  @Get('reports')
  @Roles('admin')
  async listReports() {
    const { rows } = await this.db.query(
      `SELECT r.*, u.email AS reporter_email, fl.title AS listing_title
       FROM reports r
       JOIN users u ON u.id = r.reporter_user_id
       LEFT JOIN food_listings fl ON fl.id = r.listing_id
       ORDER BY r.created_at DESC`,
    );
    return rows;
  }

  @Post('reports')
  async submitReport(@Req() req: any, @Body() dto: CreateReportDto) {
    const { rows } = await this.db.query(
      `INSERT INTO reports (reporter_user_id, listing_id, reason, details)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.id, dto.listingId ?? null, dto.reason, dto.details ?? null],
    );
    return rows[0];
  }
}

@Module({
  controllers: [AdminController],
})
export class AdminModule {}
