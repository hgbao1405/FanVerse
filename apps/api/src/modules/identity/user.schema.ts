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
  loginIdentifier: string;
  email?: string | null;
  username?: string | null;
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
    username: { type: String, trim: true, lowercase: true, maxlength: 40, default: null },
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

UserSchema.index({ loginIdentifier: 1 }, { unique: true, name: 'uq_users_login_identifier' });
