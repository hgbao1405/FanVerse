import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Connection, Model } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { UserProfile, UsersService, normalizeLoginIdentifier } from '../identity/users.service';
import { SessionSecrets, SessionService, hashSecret } from '../security/session.service';
import { SessionPrincipal } from '../security/security.types';
import { AppConfig } from '../../shared/config/app-config';
import { EmailDeliveryService } from './email-delivery.service';
import type { EmailDeliveryMode } from './email-delivery.service';
import { PASSWORD_RESET_MODEL, PasswordResetRecord } from './password-reset.schema';
import { PasswordHasher } from './password-hasher.service';
import { ChangePasswordDto, RegisterDto } from './auth.dto';
import { EMAIL_VERIFICATION_MODEL, EmailVerificationRecord } from './email-verification.schema';

const RESET_TOKEN_LIFETIME_MS = 30 * 60 * 1000;
const EMAIL_VERIFICATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

export interface AuthResult {
  user: UserProfile;
  secrets: SessionSecrets;
}

export interface RegisterResult {
  user: UserProfile;
  emailDelivery: EmailDeliveryMode;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(PASSWORD_RESET_MODEL) private readonly resetTokens: Model<PasswordResetRecord>,
    @InjectModel(EMAIL_VERIFICATION_MODEL)
    private readonly emailVerificationTokens: Model<EmailVerificationRecord>,
    private readonly users: UsersService,
    private readonly sessions: SessionService,
    private readonly hasher: PasswordHasher,
    private readonly emailDelivery: EmailDeliveryService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  async register(input: RegisterDto, requestId: string): Promise<RegisterResult> {
    const user = await this.users.create({
      username: input.username,
      email: input.email,
      displayName: input.displayName,
      passwordHash: await this.hasher.hash(input.password),
    });
    const emailDelivery = await this.requestEmailVerification(user._id, input.email, requestId);
    return { user: this.users.profile(user), emailDelivery };
  }

  async login(identifier: string, password: string): Promise<AuthResult> {
    const user = await this.users.findCredential(identifier);
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      (user.globalRole === 'FAN' &&
        Boolean(user.email || user.pendingEmail) &&
        !user.emailVerifiedAt) ||
      !(await this.hasher.verify(password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Email, username, or password is incorrect.');
    }
    const secrets = await this.sessions.create(user._id);
    return { user: this.users.profile(user), secrets };
  }

  async logout(sessionToken: string | null, csrfToken: string | undefined): Promise<void> {
    if (!sessionToken) return;
    const session = await this.sessions.findValid(sessionToken);
    if (!session) return;
    if (!csrfToken || !constantTimeHashMatch(session.csrfTokenHash, hashSecret(csrfToken))) {
      throw new ForbiddenException('A valid CSRF token is required.');
    }
    await this.sessions.revokeCurrent(session);
  }

  async issueCsrf(principal: SessionPrincipal): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.sessions.updateCsrf(principal.sessionId, hashSecret(token));
    return token;
  }

  async requestPasswordReset(identifier: string): Promise<EmailDeliveryMode> {
    const user = await this.users.findCredential(normalizeLoginIdentifier(identifier));
    if (!user || user.status !== 'ACTIVE' || !user.email || !user.emailVerifiedAt) {
      return this.emailDelivery.mode;
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashSecret(token);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.resetTokens.updateMany(
          { userId: user._id, consumedAt: null },
          { $set: { consumedAt: new Date() } },
          { session },
        );
        await this.resetTokens.create(
          [
            {
              userId: user._id,
              tokenHash,
              expiresAt: new Date(Date.now() + RESET_TOKEN_LIFETIME_MS),
              consumedAt: null,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    const resetUrl = new URL('/reset-password', this.config.settings.webOrigins[0]);
    resetUrl.searchParams.set('token', token);
    return this.emailDelivery.sendPasswordReset(user.email, resetUrl.toString());
  }

  async resendPendingEmailVerification(
    username: string,
    requestId: string,
  ): Promise<EmailDeliveryMode> {
    const user = await this.users.findActiveByUsername(username);
    const unverifiedLegacyEmail = user && !user.emailVerifiedAt ? user.email : null;
    const email = user?.pendingEmail ?? unverifiedLegacyEmail;
    if (!user || !email) return this.emailDelivery.mode;
    return this.requestEmailVerification(user._id, email, requestId);
  }

  async requestEmailVerification(
    userId: import('mongoose').Types.ObjectId,
    emailAddress: string,
    requestId: string,
  ): Promise<EmailDeliveryMode> {
    const email = emailAddress.trim().toLowerCase();
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashSecret(token);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const changed = await this.users.setPendingEmail(userId, email, session);
        if (!changed) throw new UnauthorizedException('The account is no longer active.');
        await this.emailVerificationTokens.updateMany(
          { userId, consumedAt: null },
          { $set: { consumedAt: new Date() } },
          { session },
        );
        await this.emailVerificationTokens.create(
          [
            {
              userId,
              email,
              tokenHash,
              expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_LIFETIME_MS),
              consumedAt: null,
            },
          ],
          { session },
        );
        await this.audit.record(
          {
            actorUserId: userId,
            action: 'EMAIL_VERIFICATION_REQUESTED',
            targetType: 'USER',
            targetId: userId,
            outcome: 'SUCCESS',
            requestId,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const verificationUrl = new URL('/verify-email', this.config.settings.webOrigins[0]);
    verificationUrl.searchParams.set('token', token);
    return this.emailDelivery.sendEmailVerification(email, verificationUrl.toString());
  }

  async verifyEmail(token: string, requestId: string): Promise<void> {
    const tokenHash = hashSecret(token);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const verification = await this.emailVerificationTokens
          .findOne({ tokenHash, consumedAt: null, expiresAt: { $gt: now } })
          .session(session)
          .lean<EmailVerificationRecord>()
          .exec();
        if (!verification)
          throw new BadRequestException('The verification link is invalid or expired.');
        const consumed = await this.emailVerificationTokens.updateOne(
          { _id: verification._id, consumedAt: null, expiresAt: { $gt: now } },
          { $set: { consumedAt: now } },
          { session },
        );
        if (consumed.modifiedCount !== 1)
          throw new BadRequestException('The verification link is invalid or expired.');
        const confirmed = await this.users.confirmPendingEmail(
          verification.userId,
          verification.email,
          now,
          session,
        );
        if (!confirmed) throw new BadRequestException('The email request is no longer current.');
        await this.audit.record(
          {
            actorUserId: verification.userId,
            action: 'EMAIL_VERIFIED',
            targetType: 'USER',
            targetId: verification.userId,
            outcome: 'SUCCESS',
            requestId,
          },
          session,
        );
      });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException(
          'That verified email is already associated with another account.',
        );
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async resetPassword(token: string, newPassword: string, requestId: string): Promise<void> {
    const tokenHash = hashSecret(token);
    const newHash = await this.hasher.hash(newPassword);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const reset = await this.resetTokens
          .findOne({ tokenHash, consumedAt: null, expiresAt: { $gt: now } })
          .session(session)
          .lean<PasswordResetRecord>()
          .exec();
        if (!reset) throw new BadRequestException('The reset link is invalid or has expired.');

        const consumed = await this.resetTokens.updateOne(
          { _id: reset._id, consumedAt: null, expiresAt: { $gt: now } },
          { $set: { consumedAt: now } },
          { session },
        );
        if (consumed.modifiedCount !== 1)
          throw new BadRequestException('The reset link is invalid or has expired.');
        const updated = await this.users.setPasswordHash(reset.userId, newHash, session);
        if (!updated) throw new BadRequestException('The account is no longer active.');
        await this.sessions.revokeAll(reset.userId, session);
        await this.audit.record(
          {
            actorUserId: reset.userId,
            action: 'PASSWORD_RESET',
            targetType: 'USER',
            targetId: reset.userId,
            outcome: 'SUCCESS',
            requestId,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
  }

  async changePassword(
    principal: SessionPrincipal,
    input: ChangePasswordDto,
    requestId: string,
  ): Promise<AuthResult> {
    const user = await this.users.findCredentialById(principal.userId);
    if (!user || !(await this.hasher.verify(input.currentPassword, user.passwordHash))) {
      throw new ForbiddenException('The current password is incorrect.');
    }
    const newHash = await this.hasher.hash(input.newPassword);
    const session = await this.connection.startSession();
    let rotatedSecrets: SessionSecrets | null = null;
    try {
      await session.withTransaction(async () => {
        const changed = await this.users.changePasswordHash(
          user._id,
          user.passwordHash,
          newHash,
          session,
        );
        if (!changed)
          throw new UnauthorizedException('The account credentials changed; sign in again.');
        await this.sessions.revokeOtherSessions(user._id, principal.sessionId, session);
        rotatedSecrets = await this.sessions.rotateCurrent(principal.session, session);
        if (!rotatedSecrets)
          throw new UnauthorizedException('The current session is no longer valid.');
        await this.audit.record(
          {
            actorUserId: user._id,
            action: 'PASSWORD_CHANGED',
            targetType: 'USER',
            targetId: user._id,
            outcome: 'SUCCESS',
            requestId,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (!rotatedSecrets) throw new UnauthorizedException('The current session is no longer valid.');
    return { user: this.users.profile(user), secrets: rotatedSecrets };
  }

  async findCurrentUser(principal: SessionPrincipal): Promise<UserProfile> {
    const user = await this.users.findActiveById(principal.userId);
    if (!user) throw new UnauthorizedException();
    return this.users.profile(user);
  }
}

function constantTimeHashMatch(expectedHex: string, actualHex: string): boolean {
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = Buffer.from(actualHex, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function isDuplicateKey(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
