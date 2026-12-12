import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { AllowWithoutMfa, SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { ClaimsModule } from '../claims/claims.module';
import { PickupsModule } from '../pickups/pickups.module';
import { CONSENT_TYPES, ConsentType, PrivacyService, RetentionJob } from './privacy.service';

class ConsentDto {
  @IsIn(CONSENT_TYPES as unknown as string[])
  type!: ConsentType;

  @IsString()
  @MaxLength(20)
  choice!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  version!: string;
}

class DeleteAccountDto {
  @IsString()
  @MaxLength(40)
  confirmation!: string;
}

class AuditLogQuery {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  action?: string;

  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsISO8601()
  before?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

class UserListQuery {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsIn(['donor', 'receiver', 'volunteer', 'admin'])
  role?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeDeleted?: boolean;
}

@ApiTags('privacy')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@AllowWithoutMfa()
@Controller('users/me')
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('consents')
  consents(@Req() req: any) {
    return this.privacy.consents(req.user.id);
  }

  @Post('consents')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  recordConsent(@Req() req: any, @Body() dto: ConsentDto) {
    return this.privacy.recordConsent(req.user.id, dto.type, dto.choice, dto.version);
  }

  @Get('export')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  export(@Req() req: any) {
    return this.privacy.exportMyData(req.user.id);
  }

  @Get('deletion-check')
  async deletionCheck(@Req() req: any) {
    return { blockers: await this.privacy.deletionBlockers(req.user.id, req.user.role) };
  }

  @Delete()
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  deleteAccount(@Req() req: any, @Body() dto: DeleteAccountDto) {
    return this.privacy.deleteMyAccount(req.user, dto.confirmation);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Roles('admin')
@Controller('admin')
export class PrivacyAdminController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('audit-logs')
  auditLogs(@Query() q: AuditLogQuery) {
    return this.privacy.auditLogs(q);
  }

  @Get('security-alerts')
  securityAlerts() {
    return this.privacy.securityAlerts();
  }

  @Get('users/search')
  users(@Query() q: UserListQuery) {
    return this.privacy.listUsers(q);
  }

  @Get('privacy/retention')
  retention() {
    return this.privacy.retentionOverview();
  }

  @Post('privacy/retention/run')
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  runRetention(@Req() req: any) {
    return this.privacy.runRetention(req.user.id);
  }
}

@Module({
  imports: [ClaimsModule, PickupsModule],
  controllers: [PrivacyController, PrivacyAdminController],
  providers: [PrivacyService, RetentionJob],
  exports: [PrivacyService],
})
export class PrivacyModule {}
