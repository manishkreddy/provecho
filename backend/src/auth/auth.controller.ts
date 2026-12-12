import { Body, Controller, Get, Post, Req, UseGuards, UnauthorizedException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../common/database.service';
import { AllowWithoutMfa, AllowWithoutProfile, SupabaseJwtGuard } from '../common/supabase-jwt.guard';
import { recordConsent } from '../privacy/privacy-rules';

class SyncProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName!: string;

  @IsIn(['donor', 'receiver', 'volunteer'])
  role!: 'donor' | 'receiver' | 'volunteer';

  @IsOptional()
  @IsIn(['en', 'kn', 'hi'])
  preferredLanguage?: 'en' | 'kn' | 'hi';

  /** Version of the Terms and Privacy Policy the person ticked to agree to. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  acceptedTermsVersion?: string;
}

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly db: DatabaseService) {}

  @Get('me')
  @UseGuards(SupabaseJwtGuard)
  @AllowWithoutProfile()
  @AllowWithoutMfa()
  async getMe(@Req() req: any) {
    if (!req.user) {
      return { needsOnboarding: true, claims: req.authClaims };
    }
    const { rows: orgRows } = await this.db.query(
      `SELECT id, name, type, verification_status, city, approximate_area
       FROM organizations WHERE owner_user_id = $1 LIMIT 1`,
      [req.user.id],
    );
    return {
      needsOnboarding: false,
      user: req.user,
      organization: orgRows[0] ?? null,
      // Only for admins: whether admin tools need the authenticator code.
      mfa: req.adminMfa ?? null,
    };
  }

  @Post('sync')
  @UseGuards(SupabaseJwtGuard)
  @AllowWithoutProfile()
  async syncProfile(@Req() req: any, @Body() dto: SyncProfileDto) {
    if (req.user) {
      return { user: req.user };
    }
    const claims = req.authClaims;
    if (!claims?.authUserId || !claims?.email) {
      throw new UnauthorizedException('Invalid Supabase session claims');
    }

    // Never allow self-assigning 'admin' via public registration
    const { rows } = await this.db.query(
      `INSERT INTO users (auth_user_id, email, full_name, role, preferred_language)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (auth_user_id) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id, auth_user_id AS "authUserId", email, full_name AS "fullName", role, preferred_language AS "preferredLanguage"`,
      [claims.authUserId, claims.email, dto.fullName, dto.role, dto.preferredLanguage ?? 'en'],
    );

    const user = rows[0];
    if (dto.role === 'donor') {
      await this.db.query(
        `INSERT INTO donor_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [user.id],
      );
    } else if (dto.role === 'volunteer') {
      await this.db.query(
        `INSERT INTO volunteers (user_id, city) VALUES ($1, 'Bengaluru') ON CONFLICT (user_id) DO NOTHING`,
        [user.id],
      );
    }

    await this.db.query(
      `INSERT INTO notification_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id],
    );
    if (dto.acceptedTermsVersion) {
      await recordConsent(this.db, user.id, 'terms_privacy', 'accepted', dto.acceptedTermsVersion);
    }

    return { user };
  }
}
