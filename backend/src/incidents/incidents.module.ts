import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_STATUSES,
  IncidentCategory,
  IncidentStatus,
  IncidentsService,
} from './incidents.service';

class ReportIncidentDto {
  @IsUUID()
  listingId!: string;

  @IsIn(INCIDENT_CATEGORIES as unknown as string[])
  category!: IncidentCategory;

  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsIn(['yes', 'no', 'unknown'])
  foodConsumed?: 'yes' | 'no' | 'unknown';

  @IsOptional()
  @IsIn(['yes', 'no', 'unknown'])
  someoneUnwell?: 'yes' | 'no' | 'unknown';
}

class DonorResponseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  response!: string;
}

class AdminUpdateIncidentDto {
  @IsOptional()
  @IsIn(INCIDENT_STATUSES as unknown as string[])
  status?: IncidentStatus;

  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsString() @MaxLength(200) authorityName?: string;
  @IsOptional() @IsString() @MaxLength(200) authorityReference?: string;
  @IsOptional() @IsString() @MaxLength(4000) findings?: string;
  @IsOptional() @IsString() @MaxLength(4000) resolution?: string;
}

class SuspendBatchDto {
  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}

class PostingRestrictionDto {
  @IsBoolean()
  restricted!: boolean;

  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
  @IsOptional() @IsUUID() incidentId?: string;
}

@ApiTags('incidents')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  /** "Report food safety issue" — any signed-in user. No photo or medical details required. */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  report(@Req() req: any, @Body() dto: ReportIncidentDto) {
    return this.incidents.report({ id: req.user.id, role: req.user.role }, dto);
  }

  /** Reports I have sent, and where they stand. */
  @Get('mine')
  mine(@Req() req: any) {
    return this.incidents.listMine(req.user.id);
  }

  /** Reports about my donations (without reporter identity), and whether I may publish. */
  @Get('about-my-donations')
  @Roles('donor')
  aboutMyDonations(@Req() req: any) {
    return this.incidents.listForDonor(req.user.id);
  }

  @Post(':id/donor-response')
  @Roles('donor')
  donorRespond(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DonorResponseDto) {
    return this.incidents.donorRespond(req.user.id, id, dto.response.trim());
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Roles('admin')
@Controller('admin')
export class AdminIncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  @Get('incidents')
  list(@Query('status') status?: string) {
    const valid = (INCIDENT_STATUSES as readonly string[]).includes(status ?? '') ? status : undefined;
    return this.incidents.adminList(valid);
  }

  @Get('incidents/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.incidents.adminGet(id);
  }

  @Patch('incidents/:id')
  update(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminUpdateIncidentDto) {
    return this.incidents.adminUpdate(req.user.id, id, dto);
  }

  @Post('incidents/:id/suspend-batch')
  suspend(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SuspendBatchDto) {
    return this.incidents.suspendBatch(id, req.user.id, dto.reason);
  }

  @Patch('users/:id/posting')
  posting(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PostingRestrictionDto) {
    return this.incidents.setPostingRestriction(req.user.id, id, dto.restricted, dto.reason, dto.incidentId);
  }
}

@Module({
  controllers: [IncidentsController, AdminIncidentsController],
  providers: [IncidentsService],
  exports: [IncidentsService],
})
export class IncidentsModule {}
