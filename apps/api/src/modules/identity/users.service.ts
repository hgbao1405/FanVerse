import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { USER_MODEL, UserRecord, UserStatus } from './user.schema';

export interface RegisterUserInput {
  username: string;
  email?: string | null;
  displayName: string;
  passwordHash: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  emailVerifiedAt: string | null;
  pendingEmail: string | null;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  globalRole: UserRecord['globalRole'];
  status: UserRecord['status'];
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(USER_MODEL) private readonly users: Model<UserRecord>) {}

  async create(input: RegisterUserInput): Promise<UserRecord> {
    try {
      return await this.users.create({
        loginIdentifier: normalizeLoginIdentifier(input.username),
        username: normalizeLoginIdentifier(input.username),
        email: null,
        emailVerifiedAt: null,
        pendingEmail: input.email?.trim().toLowerCase() ?? null,
        emailClaimKeys: input.email ? [normalizeEmail(input.email)] : [],
        displayName: input.displayName.trim(),
        passwordHash: input.passwordHash,
        globalRole: 'FAN',
        status: UserStatus.ACTIVE,
      });
    } catch (error) {
      if (isDuplicateKey(error))
        throw new ConflictException('The username or email address is already in use.');
      throw error;
    }
  }

  async findCredential(identifier: string): Promise<UserRecord | null> {
    const normalized = normalizeLoginIdentifier(identifier);
    return this.users
      .findOne({
        $or: [{ username: normalized }, { email: normalized, emailVerifiedAt: { $type: 'date' } }],
      })
      .select('+passwordHash')
      .lean<UserRecord>()
      .exec();
  }

  findCredentialById(userId: Types.ObjectId): Promise<UserRecord | null> {
    return this.users
      .findOne({ _id: userId, status: UserStatus.ACTIVE })
      .select('+passwordHash')
      .lean<UserRecord>()
      .exec();
  }

  findActiveById(userId: string | Types.ObjectId): Promise<UserRecord | null> {
    return this.users.findOne({ _id: userId, status: UserStatus.ACTIVE }).lean<UserRecord>().exec();
  }

  findActiveByUsername(username: string): Promise<UserRecord | null> {
    return this.users
      .findOne({ username: normalizeLoginIdentifier(username), status: UserStatus.ACTIVE })
      .lean<UserRecord>()
      .exec();
  }

  findById(userId: string | Types.ObjectId): Promise<UserRecord | null> {
    return this.users.findById(userId).lean<UserRecord>().exec();
  }

  async updateProfile(
    userId: Types.ObjectId,
    changes: Partial<Pick<UserRecord, 'displayName' | 'username' | 'avatarMediaId' | 'bio'>>,
  ): Promise<UserProfile> {
    const update: Record<string, unknown> = {};
    if (changes.displayName !== undefined) update.displayName = changes.displayName.trim();
    if (changes.username !== undefined) {
      const username = normalizeLoginIdentifier(changes.username);
      update.username = username;
      update.loginIdentifier = username;
    }
    if (changes.avatarMediaId !== undefined) update.avatarMediaId = changes.avatarMediaId;
    if (changes.bio !== undefined) update.bio = changes.bio?.trim() ?? null;

    try {
      const user = await this.users
        .findOneAndUpdate(
          { _id: userId, status: UserStatus.ACTIVE },
          { $set: update },
          { returnDocument: 'after', runValidators: true },
        )
        .lean<UserRecord>()
        .exec();
      if (!user) throw new ConflictException('The account is no longer active.');
      return toUserProfile(user);
    } catch (error) {
      if (isDuplicateKey(error)) throw new ConflictException('That username is already in use.');
      throw error;
    }
  }

  async setPendingEmail(
    userId: Types.ObjectId,
    email: string,
    session: ClientSession,
  ): Promise<boolean> {
    try {
      const result = await this.users.updateOne(
        { _id: userId, status: UserStatus.ACTIVE },
        [
          {
            $set: {
              pendingEmail: email,
              emailClaimKeys: {
                $setUnion: [
                  { $ifNull: ['$emailClaimKeys', []] },
                  [email],
                  {
                    $cond: [
                      { $eq: [{ $type: '$email' }, 'string'] },
                      ['$email'],
                      [],
                    ],
                  },
                ],
              },
            },
          },
        ],
        { session },
      );
      return result.modifiedCount === 1 || result.matchedCount === 1;
    } catch (error) {
      if (isDuplicateKey(error))
        throw new ConflictException('That email address is already reserved by another account.');
      throw error;
    }
  }

  async confirmPendingEmail(
    userId: Types.ObjectId,
    email: string,
    verifiedAt: Date,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await this.users.updateOne(
      { _id: userId, status: UserStatus.ACTIVE, pendingEmail: email },
      { $set: { email, emailVerifiedAt: verifiedAt, pendingEmail: null, emailClaimKeys: [email] } },
      { session, runValidators: true },
    );
    return result.modifiedCount === 1;
  }

  async changePasswordHash(
    userId: Types.ObjectId,
    currentHash: string,
    newHash: string,
    session: import('mongoose').ClientSession,
  ): Promise<boolean> {
    const result = await this.users.updateOne(
      { _id: userId, status: UserStatus.ACTIVE, passwordHash: currentHash },
      { $set: { passwordHash: newHash } },
      { session, runValidators: true },
    );
    return result.modifiedCount === 1;
  }

  async setPasswordHash(
    userId: Types.ObjectId,
    newHash: string,
    session: import('mongoose').ClientSession,
  ): Promise<boolean> {
    const result = await this.users.updateOne(
      { _id: userId, status: UserStatus.ACTIVE },
      { $set: { passwordHash: newHash } },
      { session, runValidators: true },
    );
    return result.modifiedCount === 1;
  }

  profile(user: UserRecord): UserProfile {
    return toUserProfile(user);
  }
}

export function normalizeLoginIdentifier(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase();
}

function normalizeEmail(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase();
}

function toUserProfile(user: UserRecord): UserProfile {
  return {
    id: user._id.toString(),
    displayName: user.displayName,
    email: user.email ?? null,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    pendingEmail: user.pendingEmail ?? null,
    username: user.username,
    avatarUrl: null,
    bio: user.bio ?? null,
    globalRole: user.globalRole,
    status: user.status,
  };
}

function isDuplicateKey(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
