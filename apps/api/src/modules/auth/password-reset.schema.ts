import { Schema, Types } from 'mongoose';

export const PASSWORD_RESET_MODEL = 'PasswordResetToken';

export interface PasswordResetRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  consumedAt?: Date | null;
}

export const PasswordResetSchema = new Schema<PasswordResetRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  {
    collection: 'password_reset_tokens',
    timestamps: { createdAt: true, updatedAt: false },
    strict: true,
    versionKey: false,
  },
);

PasswordResetSchema.index({ tokenHash: 1 }, { unique: true, name: 'uq_password_reset_token_hash' });
PasswordResetSchema.index({ userId: 1, expiresAt: 1 }, { name: 'ix_password_reset_user_expiry' });
