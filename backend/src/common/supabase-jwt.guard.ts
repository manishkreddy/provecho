import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { DatabaseService } from './database.service';

export interface AuthenticatedUser {
  id: string;
  authUserId: string;
  email: string;
  role: 'donor' | 'receiver' | 'volunteer' | 'admin';
  fullName: string;
}

@Injectable()
export class SupabaseJwtGuard implements CanActivate {
  constructor(private readonly db: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7);
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;
    if (!jwtSecret) {
      throw new UnauthorizedException('Server authentication is not configured');
    }

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, jwtSecret) as jwt.JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    const authUserId = decoded.sub;
    if (!authUserId) {
      throw new UnauthorizedException('Invalid token subject');
    }

    // Always resolve role & suspension status from PostgreSQL, never trust client claims
    const { rows } = await this.db.query<{
      id: string;
      auth_user_id: string;
      email: string;
      role: AuthenticatedUser['role'];
      full_name: string;
      is_suspended: boolean;
    }>(
      `SELECT id, auth_user_id, email, role, full_name, is_suspended
       FROM users
       WHERE auth_user_id = $1`,
      [authUserId],
    );

    if (rows.length === 0) {
      // Attach minimal identity for initial profile setup (/auth/sync)
      request.authClaims = { authUserId, email: decoded.email };
      return true;
    }

    const user = rows[0];
    if (user.is_suspended) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    request.user = {
      id: user.id,
      authUserId: user.auth_user_id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
    } satisfies AuthenticatedUser;

    return true;
  }
}
