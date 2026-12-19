import { Schema, Types } from 'mongoose';

export const EMAIL_VERIFICATION_MODEL = 'EmailVerificationToken';

export interface EmailVerificationRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  email: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  consumedAt?: Date | null;
}

export const EmailVerificationSchema = new Schema<EmailVerificationRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  {
    collection: 'email_verification_tokens',
    timestamps: { createdAt: true, updatedAt: false },
    strict: true,
    versionKey: false,
  },
);

EmailVerificationSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'uq_email_verification_token_hash' },
);
EmailVerificationSchema.index(
  { userId: 1, expiresAt: 1 },
  { name: 'ix_email_verification_user_expiry' },
);
