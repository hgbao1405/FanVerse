import { Request } from 'express';
import { Types } from 'mongoose';
import { UserProfile } from '../identity/users.service';
import { SessionRecord } from './session.schema';

export interface SessionPrincipal {
  userId: Types.ObjectId;
  sessionId: Types.ObjectId;
  tokenHash: string;
  csrfTokenHash: string;
  absoluteExpiresAt: Date;
  session: SessionRecord;
  profile: UserProfile;
}

export interface AuthenticatedRequest extends Request {
  auth?: SessionPrincipal;
}
