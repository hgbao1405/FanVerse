import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AUDIT_MODEL, AuditRecord } from './audit.schema';

export interface AuditInput {
  actorUserId: Types.ObjectId;
  action: string;
  targetType: string;
  targetId: Types.ObjectId;
  outcome: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(@InjectModel(AUDIT_MODEL) private readonly events: Model<AuditRecord>) {}

  async record(input: AuditInput, session?: ClientSession): Promise<void> {
    await this.events.create(
      [
        {
          ...input,
          reason: null,
        },
      ],
      { ...(session ? { session } : {}) },
    );
  }
}
