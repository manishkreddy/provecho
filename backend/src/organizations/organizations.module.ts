import { Body, Controller, Get, Post, Req, UseGuards, Module, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const ORG_TYPES = [
  'restaurant',
  'hotel',
  'caterer',
  'event_organizer',
  'cafeteria',
  'ngo',
  'orphanage',
  'shelter',
  'old_age_home',
  'community_kitchen',
  'other',
];
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';

class CreateOrganizationDto {
  @IsString()
  @MaxLength(160)
  name!: string;

  @IsIn(ORG_TYPES)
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
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  @MaxLength(1000, { each: true })
  verificationDocUrls?: string[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100000)
  dailyCapacityPortions?: number;

  @IsOptional()
  @IsBoolean()
  hasOwnTransport?: boolean;
}

@ApiTags('organizations')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly db: DatabaseService) {}

  @Get('mine')
  async getMyOrganization(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT id, name, type, registration_number, city, approximate_area,
              exact_address, verification_status, verification_doc_urls, rejection_reason, verified_at
       FROM organizations WHERE owner_user_id = $1`,
      [req.user.id],
    );
    return rows[0] ?? null;
  }

  @Post()
  async registerOrganization(@Req() req: any, @Body() dto: CreateOrganizationDto) {
    return this.db.withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT id FROM organizations WHERE owner_user_id = $1`,
        [req.user.id],
      );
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
        RETURNING id, name, type, verification_status, city, approximate_area`,
        [
          req.user.id,
          dto.name,
          dto.type,
          dto.registrationNumber ?? null,
          dto.city,
          dto.approximateArea,
          dto.exactAddress,
          dto.longitude,
          dto.latitude,
          dto.verificationDocUrls ?? [],
        ],
      );

      const org = rows[0];
      if (req.user.role === 'receiver') {
        await client.query(
          `INSERT INTO receiver_profiles (user_id, organization_id, daily_capacity_portions, has_own_transport)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id) DO UPDATE SET organization_id = EXCLUDED.organization_id`,
          [req.user.id, org.id, dto.dailyCapacityPortions ?? 50, dto.hasOwnTransport ?? false],
        );
      }

      return org;
    });
  }
}

@Module({
  controllers: [OrganizationsController],
})
export class OrganizationsModule {}
