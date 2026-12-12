import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { CreateListingDto, UpdateListingDto } from './listings.dto';
import { ListingsService } from './listings.service';
import { MatchingModule } from '../matching/matching.module';
import { Throttle } from '@nestjs/throttler';
import {
  AVAILABILITY_FILTERS,
  CATEGORY_GROUPS,
  DIET_FILTERS,
  DONOR_TYPE_FILTERS,
  FOOD_FORM_FILTERS,
  PACKING_FILTERS,
  REPUTATION_FILTERS,
  SERVING_BUCKETS,
  SORTS,
  SortKey,
  pickList,
  pickTokens,
} from './search-filters';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get('categories')
  getCategories() {
    return this.listingsService.getCategories();
  }

  /**
   * Find Food search. Every filter is optional and they combine (AND across groups,
   * OR inside a group). List values are comma-separated; unknown values are ignored.
   */
  @Get('nearby')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  searchNearby(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('city') city?: string,
    @Query('category') categorySlug?: string,
    @Query('q') query?: string,
    @Query('diet') diet?: string,
    @Query('categories') categories?: string,
    @Query('donorTypes') donorTypes?: string,
    @Query('foodForm') foodForm?: string,
    @Query('packing') packing?: string,
    @Query('servings') servings?: string,
    @Query('availability') availability?: string,
    @Query('excludeAllergens') excludeAllergens?: string,
    @Query('reputation') reputation?: string,
    @Query('sort') sort?: string,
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
      diets: pickList(diet, DIET_FILTERS),
      categories: pickList(categories, Object.keys(CATEGORY_GROUPS)),
      donorTypes: pickList(donorTypes, Object.keys(DONOR_TYPE_FILTERS)),
      foodForms: pickList(foodForm, FOOD_FORM_FILTERS),
      packing: pickList(packing, PACKING_FILTERS),
      servings: pickList(servings, Object.keys(SERVING_BUCKETS)),
      availability: pickList(availability, Object.keys(AVAILABILITY_FILTERS)),
      excludeAllergens: pickTokens(excludeAllergens),
      reputation: pickList(reputation, Object.keys(REPUTATION_FILTERS)),
      sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as SortKey) : undefined,
      page: num(page, 1, 1000),
      limit: num(limit, 1, 50),
    });
  }

  /** Autocomplete for the Find Food search box. */
  @Get('suggest')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  suggest(@Query('q') q?: string) {
    const t = typeof q === 'string' ? q.trim().slice(0, 60) : '';
    if (t.length < 2) return [];
    return this.listingsService.suggest(t);
  }

  /** Food picked for the signed-in receiver's organisation, with reasons. */
  @Get('recommended')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('receiver')
  recommended(@Req() req: any) {
    return this.listingsService.recommendFor(req.user.id);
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
