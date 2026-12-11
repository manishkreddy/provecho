import { Body, Controller, Get, Patch, Req, UseGuards, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { SupabaseJwtGuard } from '../common/supabase-jwt.guard';

class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsIn(['en', 'kn', 'hi'])
  preferredLanguage?: 'en' | 'kn' | 'hi';
}

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly db: DatabaseService) {}

  @Get('profile')
  async getProfile(@Req() req: any) {
    const { rows } = await this.db.query(
      `SELECT id, email, full_name, role, preferred_language, avatar_url, created_at
       FROM users WHERE id = $1`,
      [req.user.id],
    );
    return rows[0];
  }

  @Patch('profile')
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    const { rows } = await this.db.query(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           preferred_language = COALESCE($3, preferred_language),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, full_name, role, preferred_language`,
      [req.user.id, dto.fullName ?? null, dto.preferredLanguage ?? null],
    );
    return rows[0];
  }
}

@Module({
  controllers: [UsersController],
})
export class UsersModule {}
