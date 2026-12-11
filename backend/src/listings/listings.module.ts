import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { CreateListingDto, UpdateListingDto } from './listings.dto';
import { ListingsService } from './listings.service';
import { MatchingModule } from '../matching/matching.module';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get('categories')
  getCategories() {
    return this.listingsService.getCategories();
  }

  @Get('nearby')
  searchNearby(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('city') city?: string,
    @Query('category') categorySlug?: string,
    @Query('q') query?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    // Ignore anything that isn't a sensible number, and cap text inputs, so odd
    // query strings can't cause database errors or very expensive searches.
    const num = (v: string | undefined, min: number, max: number) => {
      const n = v === undefined || v === '' ? NaN : Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
    };
    const text = (v: string | undefined, max: number) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
    return this.listingsService.searchNearby({
      lat: num(lat, -90, 90),
      lng: num(lng, -180, 180),
      radiusKm: num(radiusKm, 0.1, 100),
      city: text(city, 80),
      categorySlug: text(categorySlug, 60),
      query: text(query, 100),
      page: num(page, 1, 1000),
      limit: num(limit, 1, 50),
    });
  }

  @Get('mine')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  getMyListings(@Req() req: any) {
    return this.listingsService.getDonorListings(req.user.id);
  }

  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.listingsService.getPublicListingById(id);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  createListing(@Req() req: any, @Body() dto: CreateListingDto) {
    return this.listingsService.createListing(req.user.id, dto);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  updateListing(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateListingDto) {
    return this.listingsService.updateListing(req.user.id, id, dto);
  }
}

@Module({
  imports: [MatchingModule],
  controllers: [ListingsController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
