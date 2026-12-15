import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Roles, RolesGuard } from '../common/roles.guard';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { ReviewsService } from './reviews.service';

class CreateReviewDto {
  @IsUUID() claimId!: string;
  @IsInt() @Min(1) @Max(5) foodQuality!: number;
  @IsInt() @Min(1) @Max(5) freshness!: number;
  @IsInt() @Min(1) @Max(5) packaging!: number;
  @IsInt() @Min(1) @Max(5) quantityAccuracy!: number;
  @IsInt() @Min(1) @Max(5) reliability!: number;
  @IsInt() @Min(1) @Max(5) timeliness!: number;
  @IsInt() @Min(1) @Max(5) communication!: number;
  @IsOptional() @IsString() @MaxLength(1000) comment?: string;
}

class DisputeDto {
  @IsString() @MinLength(10) @MaxLength(1000) reason!: string;
}

class ResolveDisputeDto {
  @IsIn(['upheld', 'rejected']) decision!: 'upheld' | 'rejected';
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

class ModerateReviewDto {
  @IsIn(['hidden', 'published']) status!: 'hidden' | 'published';
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

const pageNum = (v?: string) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 500 ? n : 1;
};

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('reviews')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('receiver', 'admin') // admins can also act as a receiver organisation
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@Req() req: any, @Body() dto: CreateReviewDto) {
    return this.reviews.create(req.user.id, dto);
  }

  @Get('reviews/mine')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  mine(@Req() req: any, @Query('page') page?: string) {
    return this.reviews.listMine(req.user.id, pageNum(page));
  }

  @Post('reviews/:id/dispute')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  dispute(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DisputeDto) {
    return this.reviews.dispute(req.user.id, id, dto.reason);
  }

  /** Public reviews for a public donor profile. */
  @Get('donors/:id/reviews')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  forDonor(@Param('id', ParseUUIDPipe) id: string, @Query('page') page?: string) {
    return this.reviews.listForDonorProfile(id, pageNum(page));
  }

  @Get('admin/review-disputes')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('admin')
  openDisputes() {
    return this.reviews.openDisputes();
  }

  @Patch('admin/review-disputes/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('admin')
  resolve(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveDisputeDto) {
    return this.reviews.resolveDispute(req.user.id, id, dto.decision, dto.note);
  }

  @Patch('admin/reviews/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('admin')
  moderate(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateReviewDto) {
    return this.reviews.moderate(req.user.id, id, dto.status, dto.note);
  }
}

@Module({
  controllers: [ReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
