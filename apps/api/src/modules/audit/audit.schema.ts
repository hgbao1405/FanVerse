import { Schema, Types } from 'mongoose';

export const AUDIT_MODEL = 'AuditEvent';

export interface AuditRecord {
  _id: Types.ObjectId;
  actorUserId: Types.ObjectId;
  action: string;
  targetType: string;
  targetId: Types.ObjectId;
  outcome: string;
  reason?: string | null;
  requestId?: string | null;
  details?: Record<string, unknown> | null;
  createdAt: Date;
}

export const AuditSchema = new Schema<AuditRecord>(
  {
    actorUserId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    action: { type: String, required: true, maxlength: 120 },
    targetType: { type: String, required: true, maxlength: 80 },
    targetId: { type: Schema.Types.ObjectId, required: true },
    outcome: { type: String, required: true, maxlength: 40 },
    reason: { type: String, default: null, maxlength: 500 },
    requestId: { type: String, default: null, maxlength: 100 },
    details: { type: Schema.Types.Mixed, default: null },
  },
  {
    collection: 'audit_events',
    timestamps: { createdAt: true, updatedAt: false },
    strict: true,
    versionKey: false,
  },
);

AuditSchema.index({ targetType: 1, targetId: 1, createdAt: 1 }, { name: 'ix_audit_target_time' });
AuditSchema.index({ actorUserId: 1, createdAt: 1 }, { name: 'ix_audit_actor_time' });
AuditSchema.index(
  { action: 1 },
  {
    unique: true,
    partialFilterExpression: { action: 'ADMIN_BOOTSTRAPPED' },
    name: 'uq_audit_initial_admin_bootstrap',
  },
);
