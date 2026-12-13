import { Schema, Types } from 'mongoose';

export const SESSION_MODEL = 'Session';

export interface SessionRecord {
  _id: Types.ObjectId;
  tokenHash: string;
  userId: Types.ObjectId;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  csrfTokenHash: string;
  revokedAt?: Date | null;
  updatedAt: Date;
}

export const SessionSchema = new Schema<SessionRecord>(
  {
    tokenHash: { type: String, required: true, select: false },
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    lastSeenAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    absoluteExpiresAt: { type: Date, required: true },
    csrfTokenHash: { type: String, required: true, select: false },
    revokedAt: { type: Date, default: null },
  },
  { collection: 'sessions', timestamps: true, strict: true, strictQuery: true, versionKey: false },
);

SessionSchema.index({ tokenHash: 1 }, { unique: true, name: 'uq_sessions_token_hash' });
SessionSchema.index({ userId: 1, expiresAt: 1 }, { name: 'ix_sessions_user_expiry' });
