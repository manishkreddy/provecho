import {
  SetMetadata,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { createPublicKey, KeyObject } from 'crypto';
import { Reflector } from '@nestjs/core';
import { DatabaseService } from './database.service';
import { adminMfaState } from '../privacy/privacy-rules';

/**
 * Marks a route that a signed-in person may call before they have finished
 * onboarding (no row in `users` yet). Only /auth/me and /auth/sync need this.
 * Every other guarded route rejects people without a profile, so `req.user`
 * is always set there.
 */
export const ALLOW_WITHOUT_PROFILE_KEY = 'allowWithoutProfile';
export const AllowWithoutProfile = () => SetMetadata(ALLOW_WITHOUT_PROFILE_KEY, true);

/**
 * Marks a route an admin may call before entering their authenticator code:
 * /auth/me (so the site knows to ask for it) and the Account page routes.
 * Every other route refuses an admin session that still needs the second step.
 */
export const ALLOW_WITHOUT_MFA_KEY = 'allowWithoutMfa';
export const AllowWithoutMfa = () => SetMetadata(ALLOW_WITHOUT_MFA_KEY, true);

export interface AuthenticatedUser {
  id: string;
  authUserId: string;
  email: string;
  role: 'donor' | 'receiver' | 'volunteer' | 'admin';
  fullName: string;
}

@Injectable()
export class SupabaseJwtGuard implements CanActivate {
  constructor(
    private readonly db: DatabaseService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7);

    let decoded: jwt.JwtPayload;
    try {
      decoded = await verifySupabaseToken(token);
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid or expired session token');
    }

    const authUserId = decoded.sub;
    if (!authUserId) {
      throw new UnauthorizedException('Invalid token subject');
    }
    // Only accept tokens issued to signed-in users (not anon/service tokens).
    const audiences = Array.isArray(decoded.aud) ? decoded.aud : [decoded.aud];
    if (!audiences.includes('authenticated')) {
      throw new UnauthorizedException('Invalid token audience');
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
       WHERE auth_user_id = $1 AND deleted_at IS NULL`,
      [authUserId],
    );

    if (rows.length === 0) {
      const allowWithoutProfile = this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_PROFILE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!allowWithoutProfile) {
        throw new ForbiddenException('Please finish setting up your Provecho profile first');
      }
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
    request.authAal = decoded.aal ?? 'aal1';
    if (user.role === 'admin') {
      // Checked by RolesGuard on admin-only routes.
      request.adminMfa = await adminMfaState(this.db, user.auth_user_id, decoded.aal);
      const allowWithoutMfa = this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_MFA_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (request.adminMfa.required && !request.adminMfa.satisfied && !allowWithoutMfa) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'mfa_required',
          message: request.adminMfa.enrolled
            ? 'Enter the code from your authenticator app to use admin tools.'
            : 'Set up two-step sign-in on your Account page to use admin tools.',
        });
      }
    }

    return true;
  }
}

// ---------------------------------------------------------------------------
// Token verification
//
// Newer Supabase projects sign access tokens with asymmetric keys (ES256/RS256)
// published at <SUPABASE_URL>/auth/v1/.well-known/jwks.json. Older projects use
// the shared HS256 "JWT secret". We accept either, depending on the token's alg.
// ---------------------------------------------------------------------------

const JWKS_CACHE_MS = 10 * 60 * 1000;
let jwksCache: { fetchedAt: number; keys: Map<string, KeyObject> } | null = null;

async function loadJwks(force = false): Promise<Map<string, KeyObject>> {
  if (!force && jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_CACHE_MS) {
    return jwksCache.keys;
  }
  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  if (!baseUrl) {
    throw new UnauthorizedException('Server authentication is not configured (SUPABASE_URL missing)');
  }
  const res = await fetch(`${baseUrl}/auth/v1/.well-known/jwks.json`);
  if (!res.ok) {
    throw new UnauthorizedException('Unable to load signing keys');
  }
  const body = (await res.json()) as { keys?: Array<Record<string, any>> };
  const keys = new Map<string, KeyObject>();
  for (const jwk of body.keys || []) {
    if (!jwk.kid) continue;
    keys.set(jwk.kid, createPublicKey({ key: jwk as any, format: 'jwk' }));
  }
  jwksCache = { fetchedAt: Date.now(), keys };
  return keys;
}

export async function verifySupabaseToken(token: string): Promise<jwt.JwtPayload> {
  const header = jwt.decode(token, { complete: true })?.header;
  if (!header) {
    throw new UnauthorizedException('Invalid or expired session token');
  }

  if (header.alg === 'HS256') {
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;
    if (!jwtSecret) {
      throw new UnauthorizedException('Server authentication is not configured');
    }
    return jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  }

  if (!header.kid || !['ES256', 'RS256'].includes(header.alg)) {
    throw new UnauthorizedException('Unsupported token signature');
  }
  let keys = await loadJwks();
  if (!keys.has(header.kid)) {
    // Keys may have been rotated since we cached them.
    keys = await loadJwks(true);
  }
  const key = keys.get(header.kid);
  if (!key) {
    throw new UnauthorizedException('Unknown signing key');
  }
  return jwt.verify(token, key, { algorithms: [header.alg as jwt.Algorithm] }) as jwt.JwtPayload;
}
