import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards, Module, NotFoundException } from '@nestjs/common';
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
      `SELECT o.*, u.email AS owner_email, u.full_name AS owner_name
       FROM organizations o
       JOIN users u ON u.id = o.owner_user_id
       WHERE o.verification_status = 'pending'
       ORDER BY o.created_at ASC`,
    );
    return rows;
  }

  @Patch('organizations/:id/verify')
  @Roles('admin')
  async verifyOrganization(@Req() req: any, @Param('id', ParseUUIDPipe) orgId: string, @Body() dto: VerifyOrgDto) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE organizations
         SET verification_status = $2::verification_status,
             verified_by = $3,
             verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE NULL END,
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
           VALUES ($1, 'verification_update', 'Organization verification ' || $2,
                   'Your organization "' || $3 || '" status is now: ' || $2, '/dashboard/receiver')`,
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
