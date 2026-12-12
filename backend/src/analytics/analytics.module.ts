import { Controller, Get, UseGuards, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { Roles, RolesGuard } from '../common/roles.guard';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly db: DatabaseService) {}

  @Get('public-summary')
  async getPublicSummary() {
    const { rows } = await this.db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'completed') AS completed_donations,
         COALESCE(SUM(collected_quantity), 0) AS total_portions_redistributed,
         COUNT(*) FILTER (WHERE status IN ('active', 'partially_claimed') AND safe_until > NOW()) AS active_listings,
         COUNT(DISTINCT city) AS cities_active
       FROM food_listings`,
    );
    return rows[0];
  }

  @Get('admin-overview')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('admin')
  async getAdminOverview() {
    const [usersRes, orgsRes, listingsRes, citiesRes] = await Promise.all([
      this.db.query(`
        SELECT
          COUNT(*) AS total_users,
          COUNT(*) FILTER (WHERE role = 'donor') AS total_donors,
          COUNT(*) FILTER (WHERE role = 'receiver') AS total_receivers,
          COUNT(*) FILTER (WHERE role = 'volunteer') AS total_volunteers
        FROM users
      `),
      this.db.query(`
        SELECT
          COUNT(*) FILTER (WHERE verification_status = 'verified') AS verified_orgs,
          COUNT(*) FILTER (WHERE verification_status = 'pending') AS pending_verifications
        FROM organizations
      `),
      this.db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('active', 'partially_claimed')) AS active_listings,
          COUNT(*) FILTER (WHERE status = 'completed') AS completed_donations,
          COUNT(*) FILTER (WHERE status = 'expired') AS expired_donations
        FROM food_listings
      `),
      this.db.query(`
        SELECT city, COUNT(*) AS listings_count, COALESCE(SUM(collected_quantity), 0) AS portions_collected
        FROM food_listings
        GROUP BY city
        ORDER BY listings_count DESC
        LIMIT 10
      `),
    ]);

    return {
      users: usersRes.rows[0],
      organizations: orgsRes.rows[0],
      listings: listingsRes.rows[0],
      cityStats: citiesRes.rows,
    };
  }

  /** Table names and row counts. Admin-only: row counts (users, documents, ...) are not public. */
  @Get('schema-info')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, RolesGuard)
  @Roles('admin')
  async getSchemaInfo() {
    const { rows } = await this.db.query(
      `SELECT relname AS table_name, n_live_tup AS estimated_rows
       FROM pg_stat_user_tables
       WHERE schemaname = 'public'
       ORDER BY relname`,
    );
    return {
      engine: 'PostgreSQL + PostGIS',
      tables: rows,
    };
  }
}

@Module({
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
