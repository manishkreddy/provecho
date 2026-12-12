import { SetMetadata, CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from './supabase-jwt.guard';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: AuthenticatedUser['role'][]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<AuthenticatedUser['role'][]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }

    // Admin tools need the second sign-in step once an admin has set it up
    // (or always, with ADMIN_MFA_REQUIRED=true).
    if (requiredRoles.includes('admin') && user.role === 'admin') {
      const mfa = request.adminMfa;
      if (mfa?.required && !mfa.satisfied) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'mfa_required',
          message: mfa.enrolled
            ? 'Enter the code from your authenticator app to use admin tools.'
            : 'Set up two-step sign-in on your Account page to use admin tools.',
        });
      }
    }

    return true;
  }
}
