import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { ClientSession, Model, Types } from 'mongoose';
import { SESSION_MODEL, SessionRecord } from './session.schema';

const IDLE_SESSION_MS = 30 * 60 * 1000;
const ABSOLUTE_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export interface SessionSecrets {
  sessionToken: string;
  csrfToken: string;
  expiresAt: Date;
  absoluteExpiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(@InjectModel(SESSION_MODEL) private readonly sessions: Model<SessionRecord>) {}

  async create(userId: Types.ObjectId): Promise<SessionSecrets> {
    const now = new Date();
    const secrets = createSessionSecrets(now);
    await this.sessions.create({
      tokenHash: hashSecret(secrets.sessionToken),
      userId,
      lastSeenAt: now,
      expiresAt: secrets.expiresAt,
      absoluteExpiresAt: secrets.absoluteExpiresAt,
      csrfTokenHash: hashSecret(secrets.csrfToken),
      revokedAt: null,
    });
    return secrets;
  }

  async findValid(sessionToken: string): Promise<SessionRecord | null> {
    const now = new Date();
    const tokenHash = hashSecret(sessionToken);
    const session = await this.sessions
      .findOne({
        tokenHash,
        revokedAt: null,
        expiresAt: { $gt: now },
        absoluteExpiresAt: { $gt: now },
      })
      .select('+tokenHash +csrfTokenHash')
      .lean<SessionRecord>()
      .exec();
    if (!session) return null;

    const expiresAt = new Date(
      Math.min(now.getTime() + IDLE_SESSION_MS, session.absoluteExpiresAt.getTime()),
    );
    const refreshed = await this.sessions.updateOne(
      {
        _id: session._id,
        tokenHash,
        revokedAt: null,
        expiresAt: { $gt: now },
        absoluteExpiresAt: { $gt: now },
      },
      { $set: { lastSeenAt: now, expiresAt } },
    );
    if (refreshed.modifiedCount !== 1) return null;
    return { ...session, lastSeenAt: now, expiresAt };
  }

  async rotateCurrent(
    current: SessionRecord,
    session: ClientSession,
  ): Promise<SessionSecrets | null> {
    const secrets = createSessionSecrets(new Date(), current.absoluteExpiresAt);
    const result = await this.sessions.updateOne(
      { _id: current._id, tokenHash: current.tokenHash, revokedAt: null },
      {
        $set: {
          tokenHash: hashSecret(secrets.sessionToken),
          csrfTokenHash: hashSecret(secrets.csrfToken),
          lastSeenAt: new Date(),
          expiresAt: secrets.expiresAt,
        },
      },
      { session },
    );
    return result.modifiedCount === 1 ? secrets : null;
  }

  async revokeCurrent(current: SessionRecord, session?: ClientSession): Promise<void> {
    await this.sessions.updateOne(
      { _id: current._id, tokenHash: current.tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { ...(session ? { session } : {}) },
    );
  }

  async revokeOtherSessions(
    userId: Types.ObjectId,
    currentId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void> {
    await this.sessions.updateMany(
      { userId, _id: { $ne: currentId }, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { session },
    );
  }

  async revokeAll(userId: Types.ObjectId, session: ClientSession): Promise<void> {
    await this.sessions.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { session },
    );
  }

  async updateCsrf(sessionId: Types.ObjectId, tokenHash: string): Promise<void> {
    const result = await this.sessions.updateOne(
      { _id: sessionId, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { csrfTokenHash: tokenHash } },
    );
    if (result.modifiedCount !== 1) throw new UnauthorizedException();
  }
}

export function hashSecret(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function createSessionSecrets(now: Date, absoluteExpiresAt?: Date): SessionSecrets {
  const absolute = absoluteExpiresAt ?? new Date(now.getTime() + ABSOLUTE_SESSION_MS);
  return {
    sessionToken: randomBytes(32).toString('base64url'),
    csrfToken: randomBytes(32).toString('base64url'),
    expiresAt: new Date(Math.min(now.getTime() + IDLE_SESSION_MS, absolute.getTime())),
    absoluteExpiresAt: absolute,
  };
}
