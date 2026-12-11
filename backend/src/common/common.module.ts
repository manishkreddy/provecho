import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { SupabaseJwtGuard } from './supabase-jwt.guard';
import { RolesGuard } from './roles.guard';

@Global()
@Module({
  providers: [DatabaseService, SupabaseJwtGuard, RolesGuard],
  exports: [DatabaseService, SupabaseJwtGuard, RolesGuard],
})
export class CommonModule {}
