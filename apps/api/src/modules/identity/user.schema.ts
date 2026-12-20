import { Schema, Types } from 'mongoose';

export const USER_MODEL = 'User';

export const GlobalRole = {
  FAN: 'FAN',
  MODERATOR: 'MODERATOR',
  ADMIN: 'ADMIN',
} as const;

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
  DELETED: 'DELETED',
} as const;

export interface UserRecord {
  _id: Types.ObjectId;
  /** Legacy alias retained while existing account documents converge on username. */
  loginIdentifier: string;
  username: string;
  email?: string | null;
  emailVerifiedAt?: Date | null;
  pendingEmail?: string | null;
  /** Normalized current and pending email reservations; protected by a unique multikey index. */
  emailClaimKeys: string[];
  passwordHash: string;
  displayName: string;
  avatarMediaId?: Types.ObjectId | null;
  bio?: string | null;
  globalRole: (typeof GlobalRole)[keyof typeof GlobalRole];
  status: (typeof UserStatus)[keyof typeof UserStatus];
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = new Schema<UserRecord>(
  {
    loginIdentifier: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: null },
    emailVerifiedAt: { type: Date, default: null },
    pendingEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: null },
    emailClaimKeys: { type: [String], lowercase: true, default: [] },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-z0-9_]{3,30}$/,
    },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    avatarMediaId: { type: Schema.Types.ObjectId, default: null },
    bio: { type: String, maxlength: 500, default: null },
    globalRole: {
      type: String,
      enum: Object.values(GlobalRole),
      required: true,
      default: GlobalRole.FAN,
    },
    status: {
      type: String,
      enum: Object.values(UserStatus),
      required: true,
      default: UserStatus.ACTIVE,
    },
  },
  { collection: 'users', timestamps: true, strict: true, strictQuery: true, versionKey: false },
);

// Required legacy alias: uniqueness applies to every user, without a partial filter.
UserSchema.index({ loginIdentifier: 1 }, { unique: true, name: 'uq_users_login_identifier' });
UserSchema.index({ username: 1 }, { unique: true, name: 'uq_users_username' });
UserSchema.index(
  { emailClaimKeys: 1 },
  {
    unique: true,
    name: 'uq_users_email_claim',
    // Users without a current or pending email have no claim to reserve.
    partialFilterExpression: { 'emailClaimKeys.0': { $exists: true } },
  },
);
