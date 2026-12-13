import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { AppConfig } from '../../shared/config/app-config';
import { UsersService } from '../identity/users.service';
import { SessionService, hashSecret } from './session.service';
import { AuthenticatedRequest } from './security.types';

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const origin = request.headers.origin;
    if (!origin || !this.config.settings.webOrigins.includes(origin)) {
      throw new ForbiddenException('The request origin is not allowed.');
    }
    return true;
  }
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readCookie(request.headers.cookie, 'fv_session');
    if (!token) throw new UnauthorizedException();
    const session = await this.sessions.findValid(token);
    if (!session) throw new UnauthorizedException();
    const user = await this.users.findActiveById(session.userId);
    if (!user) throw new UnauthorizedException();

    request.auth = {
      userId: user._id,
      sessionId: session._id,
      tokenHash: session.tokenHash,
      csrfTokenHash: session.csrfTokenHash,
      absoluteExpiresAt: session.absoluteExpiresAt,
      session,
      profile: this.users.profile(user),
    };
    return true;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const expectedHash = request.auth?.csrfTokenHash;
    const token = request.headers['x-csrf-token'];
    if (!expectedHash || typeof token !== 'string')
      throw new ForbiddenException('A valid CSRF token is required.');
    const actualHash = hashSecret(token);
    const expected = Buffer.from(expectedHash, 'hex');
    const actual = Buffer.from(actualHash, 'hex');
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new ForbiddenException('A valid CSRF token is required.');
    }
    return true;
  }
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, number[]>();

  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const key = `${request.route?.path ?? request.path}:${request.socket.remoteAddress ?? 'unknown'}`;
    const now = Date.now();
    const cutoff = now - 60_000;
    const recent = (this.attempts.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
    const limit = this.config.settings.environment === 'test' ? 100 : 12;
    if (recent.length >= limit)
      throw new HttpException('Too many attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    recent.push(now);
    this.attempts.set(key, recent);
    return true;
  }
}

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0 || item.slice(0, separator).trim() !== name) continue;
    const value = item.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{32,}$/.test(value) ? value : null;
  }
  return null;
}
