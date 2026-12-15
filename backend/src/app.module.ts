import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD } from '@nestjs/core';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { ListingsModule } from './listings/listings.module';
import { InventoryModule } from './inventory/inventory.module';
import { MatchingModule } from './matching/matching.module';
import { ClaimsModule } from './claims/claims.module';
import { PickupsModule } from './pickups/pickups.module';
import { PrivacyModule } from './privacy/privacy.module';
import { CostsModule } from './costs/costs.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AdminModule } from './admin/admin.module';
import { IncidentsModule } from './incidents/incidents.module';
import { DonorsModule } from './donors/donors.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ContactModule } from './contact/contact.module';
import { REDIS_URL } from './common/redis-config';

const redisImports = REDIS_URL
  ? [
      BullModule.forRoot({
        connection: { url: REDIS_URL },
      }),
      BullModule.registerQueue({ name: 'provecho-jobs' }),
    ]
  : [];

/** Liveness probe used by Render's health check (GET /api/v1/health). */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    ...redisImports,
    CommonModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    ListingsModule,
    InventoryModule,
    MatchingModule,
    ClaimsModule,
    PickupsModule,
    PrivacyModule,
    CostsModule,
    NotificationsModule,
    AnalyticsModule,
    AdminModule,
    IncidentsModule,
    DonorsModule,
    ReviewsModule,
    ContactModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
