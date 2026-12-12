import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Roles, RolesGuard } from '../common/roles.guard';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { ALL_DONOR_SUBTYPES, DONOR_CATEGORY_KEYS, DonorCategory } from './donor-categories';
import { DonorsService } from './donors.service';

class DonorOrganizationDto {
  @IsString() @MinLength(2) @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(80) registrationNumber?: string;
  @IsOptional() @IsString() @Matches(/^\d{14}$/, { message: 'FSSAI number must be 14 digits' }) fssaiNumber?: string;
  @IsString() @MinLength(2) @MaxLength(80) city!: string;
  @IsString() @MinLength(2) @MaxLength(120) approximateArea!: string;
  @IsString() @MinLength(5) @MaxLength(500) exactAddress!: string;
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
}

class SaveDonorProfileDto {
  @IsIn(DONOR_CATEGORY_KEYS) category!: DonorCategory;
  @IsOptional() @IsIn(ALL_DONOR_SUBTYPES) subtype?: string;
  @IsString() @MinLength(2) @MaxLength(120) displayName!: string;
  @IsString() @MinLength(2) @MaxLength(120) publicArea!: string;
  @IsString() @MinLength(2) @MaxLength(80) city!: string;
  @IsOptional() @IsString() @MaxLength(600) about?: string;
  @IsOptional() @IsBoolean() isPublic?: boolean;
  @IsOptional() @ValidateNested() @Type(() => DonorOrganizationDto) organization?: DonorOrganizationDto;
}

@ApiTags('donors')
@Controller('donors')
export class DonorsController {
  constructor(private readonly donors: DonorsService) {}

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  getMine(@Req() req: any) {
    return this.donors.getMine(req.user.id);
  }

  /** Monthly or yearly contribution report (also used for the printable certificate). */
  @Get('me/report')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  report(@Req() req: any, @Query('period') period?: string) {
    return this.donors.report(req.user.id, typeof period === 'string' ? period.trim() : '');
  }

  @Put('me')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  saveMine(@Req() req: any, @Body() dto: SaveDonorProfileDto) {
    return this.donors.saveMine(req.user.id, dto);
  }

  /** Public donor directory. Paged and capped so it can't be used to export everyone. */
  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  directory(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('verified') verified?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const num = (v: string | undefined, min: number, max: number) => {
      const n = v === undefined || v === '' ? NaN : Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
    };
    return this.donors.directory({
      q: typeof q === 'string' && q.trim() ? q.trim().slice(0, 80) : undefined,
      category: DONOR_CATEGORY_KEYS.includes(category as DonorCategory) ? category : undefined,
      verifiedOnly: verified === 'true' || verified === '1',
      page: num(page, 1, 200),
      limit: num(limit, 1, 24),
    });
  }

  @Get(':id')
  getPublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.donors.getPublic(id);
  }
}

@Module({
  controllers: [DonorsController],
  providers: [DonorsService],
  exports: [DonorsService],
})
export class DonorsModule {}
