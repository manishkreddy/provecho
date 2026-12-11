import { Body, Controller, Get, Param, Post, Query, Req, UseGuards, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';
import { CreateListingDto } from './listings.dto';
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
    return this.listingsService.searchNearby({
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      radiusKm: radiusKm ? Number(radiusKm) : undefined,
      city,
      categorySlug,
      query,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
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
  getById(@Param('id') id: string) {
    return this.listingsService.getPublicListingById(id);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('donor')
  createListing(@Req() req: any, @Body() dto: CreateListingDto) {
    return this.listingsService.createListing(req.user.id, dto);
  }
}

@Module({
  imports: [MatchingModule],
  controllers: [ListingsController],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
