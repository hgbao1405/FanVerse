import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { USER_MODEL, UserRecord, UserStatus } from './user.schema';

export interface RegisterUserInput {
  loginIdentifier: string;
  email?: string | null;
  displayName: string;
  passwordHash: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string | null;
  username: string | null;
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
        loginIdentifier: normalizeLoginIdentifier(input.loginIdentifier),
        email: input.email?.trim().toLowerCase() ?? null,
        displayName: input.displayName.trim(),
        passwordHash: input.passwordHash,
        globalRole: 'FAN',
        status: UserStatus.ACTIVE,
      });
    } catch (error) {
      if (isDuplicateKey(error))
        throw new ConflictException('An account with this login identifier already exists.');
      throw error;
    }
  }

  async findCredential(loginIdentifier: string): Promise<UserRecord | null> {
    const normalized = normalizeLoginIdentifier(loginIdentifier);
    const byLogin = await this.users
      .findOne({ loginIdentifier: normalized })
      .select('+passwordHash')
      .lean<UserRecord>()
      .exec();
    if (byLogin) return byLogin;
    const byEmail = await this.users
      .find({ email: normalized })
      .limit(2)
      .select('+passwordHash')
      .lean<UserRecord[]>()
      .exec();
    return byEmail.length === 1 ? byEmail[0]! : null;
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

  findById(userId: string | Types.ObjectId): Promise<UserRecord | null> {
    return this.users.findById(userId).lean<UserRecord>().exec();
  }

  async updateProfile(
    userId: Types.ObjectId,
    changes: Partial<Pick<UserRecord, 'displayName' | 'username' | 'avatarMediaId' | 'bio'>>,
  ): Promise<UserProfile> {
    const update: Record<string, unknown> = {};
    if (changes.displayName !== undefined) update.displayName = changes.displayName.trim();
    if (changes.username !== undefined)
      update.username = changes.username?.trim().toLowerCase() ?? null;
    if (changes.avatarMediaId !== undefined) update.avatarMediaId = changes.avatarMediaId;
    if (changes.bio !== undefined) update.bio = changes.bio?.trim() ?? null;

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

function toUserProfile(user: UserRecord): UserProfile {
  return {
    id: user._id.toString(),
    displayName: user.displayName,
    email: user.email ?? null,
    username: user.username ?? null,
    avatarUrl: null,
    bio: user.bio ?? null,
    globalRole: user.globalRole,
    status: user.status,
  };
}

function isDuplicateKey(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
