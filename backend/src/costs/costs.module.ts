import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { COST_ARRANGEMENTS, CostArrangement } from './cost-rules';
import { CostsService } from './costs.service';

class ArrangementDto {
  @IsIn(COST_ARRANGEMENTS as unknown as string[])
  arrangement!: CostArrangement;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  donorSharePercent?: number;
}

class PackagingLineDto {
  @IsUUID()
  itemId!: string;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity!: number;
}

class PackagingDto {
  @ValidateNested({ each: true })
  @Type(() => PackagingLineDto)
  @ArrayMaxSize(20)
  lines!: PackagingLineDto[];
}

class SettingsDto {
  @IsNumber()
  @Min(1)
  @Max(999)
  fuelPricePerLitre!: number;

  @IsNumber()
  @Min(1)
  @Max(200)
  mileageTwoWheeler!: number;

  @IsNumber()
  @Min(1)
  @Max(100)
  mileageCar!: number;

  @IsNumber()
  @Min(1)
  @Max(100)
  mileageVan!: number;

  @IsNumber()
  @Min(1)
  @Max(2)
  roadDistanceFactor!: number;

  @IsBoolean()
  roundTrip!: boolean;
}

class PackagingItemDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsNumber()
  @Min(0)
  @Max(1000)
  unitCost!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class NoteDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  note!: string;
}

class ContributionDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(10000000)
  amount!: number;

  /** Only if the sponsor agreed to be named publicly. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sponsorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** Public: the figures behind every estimate, and the community fund totals. */
@ApiTags('costs')
@Controller('costs')
export class CostsPublicController {
  constructor(private readonly costs: CostsService) {}

  @Get('settings')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  settings() {
    return this.costs.publicSettings();
  }

  @Get('fund')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  fund() {
    return this.costs.publicFund();
  }
}

/** What a volunteer delivery would cost the requesting NGO, shown before it confirms a request. */
@ApiTags('costs')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('costs')
export class CostsEstimateController {
  constructor(private readonly costs: CostsService) {}

  @Get('estimate/:listingId')
  @Roles('receiver', 'admin')
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) // each call may use the road-routing quota
  estimate(@Req() req: any, @Param('listingId', ParseUUIDPipe) listingId: string) {
    return this.costs.deliveryEstimate(req.user.id, listingId);
  }
}

/** Cost breakdown and agreements for one pickup. */
@ApiTags('costs')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('pickups')
export class PickupCostsController {
  constructor(private readonly costs: CostsService) {}

  @Get(':id/costs')
  get(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.costs.pickupCosts(req.user, id);
  }

  @Patch(':id/cost-arrangement')
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  arrangement(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ArrangementDto) {
    return this.costs.setArrangement(req.user.id, id, dto.arrangement, dto.donorSharePercent);
  }

  @Post(':id/cost-agreement')
  @Roles('receiver', 'donor')
  agree(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.costs.agree(req.user, id);
  }

  @Post(':id/cost-decline')
  @Roles('donor')
  decline(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.costs.declineSponsorship(req.user.id, id);
  }

  @Put(':id/packaging')
  @Roles('donor')
  packaging(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PackagingDto) {
    return this.costs.setPackaging(req.user.id, id, dto.lines);
  }

  @Get('volunteer/reimbursements')
  @Roles('volunteer')
  reimbursements(@Req() req: any) {
    return this.costs.volunteerReimbursements(req.user.id);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, RolesGuard)
@Controller('admin')
export class CostsAdminController {
  constructor(private readonly costs: CostsService) {}

  @Put('costs/settings')
  @Roles('admin')
  settings(@Req() req: any, @Body() dto: SettingsDto) {
    return this.costs.updateSettings(req.user.id, dto);
  }

  @Get('packaging-items')
  @Roles('admin')
  items() {
    return this.costs.listPackagingItems();
  }

  @Post('packaging-items')
  @Roles('admin')
  addItem(@Req() req: any, @Body() dto: PackagingItemDto) {
    return this.costs.savePackagingItem(req.user.id, dto);
  }

  @Patch('packaging-items/:id')
  @Roles('admin')
  editItem(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PackagingItemDto) {
    return this.costs.savePackagingItem(req.user.id, { ...dto, id });
  }

  @Get('costs/queue')
  @Roles('admin')
  queue() {
    return this.costs.adminQueue();
  }

  @Post('pickups/:id/approve-funding')
  @Roles('admin')
  approve(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.costs.approveFunding(req.user.id, id);
  }

  @Post('pickups/:id/reimbursement-paid')
  @Roles('admin')
  paid(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: NoteDto) {
    return this.costs.recordReimbursementPaid(req.user.id, id, dto.note.trim());
  }

  @Get('fund')
  @Roles('admin')
  fund() {
    return this.costs.adminFund();
  }

  @Post('fund/contributions')
  @Roles('admin')
  contribute(@Req() req: any, @Body() dto: ContributionDto) {
    return this.costs.recordContribution(req.user.id, dto.amount, dto.sponsorName, dto.note);
  }
}

@Module({
  controllers: [CostsPublicController, CostsEstimateController, PickupCostsController, CostsAdminController],
  providers: [CostsService],
  exports: [CostsService],
})
export class CostsModule {}
