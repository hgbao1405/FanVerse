import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { AppConfig } from '../config/app-config';

const required: Array<{
  collection: string;
  key: Record<string, 1>;
  name: string;
  options?: Record<string, unknown>;
}> = [
  {
    collection: 'users',
    key: { loginIdentifier: 1 },
    name: 'uq_users_login_identifier',
    options: { unique: true },
  },
  {
    collection: 'users',
    key: { username: 1 },
    name: 'uq_users_username',
    options: { unique: true },
  },
  {
    collection: 'users',
    key: { email: 1 },
    name: 'uq_users_verified_email',
    options: {
      unique: true,
      partialFilterExpression: { email: { $type: 'string' }, emailVerifiedAt: { $type: 'date' } },
    },
  },
  {
    collection: 'sessions',
    key: { tokenHash: 1 },
    name: 'uq_sessions_token_hash',
    options: { unique: true },
  },
  { collection: 'sessions', key: { userId: 1, expiresAt: 1 }, name: 'ix_sessions_user_expiry' },
  {
    collection: 'password_reset_tokens',
    key: { tokenHash: 1 },
    name: 'uq_password_reset_token_hash',
    options: { unique: true },
  },
  {
    collection: 'email_verification_tokens',
    key: { tokenHash: 1 },
    name: 'uq_email_verification_token_hash',
    options: { unique: true },
  },
  {
    collection: 'email_verification_tokens',
    key: { userId: 1, expiresAt: 1 },
    name: 'ix_email_verification_user_expiry',
  },
  {
    collection: 'password_reset_tokens',
    key: { userId: 1, expiresAt: 1 },
    name: 'ix_password_reset_user_expiry',
  },
  {
    collection: 'audit_events',
    key: { actorUserId: 1, createdAt: 1 },
    name: 'ix_audit_actor_time',
  },
  {
    collection: 'audit_events',
    key: { targetType: 1, targetId: 1, createdAt: 1 },
    name: 'ix_audit_target_time',
  },
  {
    collection: 'audit_events',
    key: { action: 1 },
    name: 'uq_audit_initial_admin_bootstrap',
    options: { unique: true, partialFilterExpression: { action: 'ADMIN_BOOTSTRAPPED' } },
  },
];

@Injectable()
export class DatabaseIndexesService implements OnApplicationBootstrap {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly config: AppConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const database = this.connection.db;
    if (!database) throw new Error('MongoDB connection has no selected database.');
    const environment = this.config.settings.environment;
    const name = this.config.settings.mongoDatabase;
    const mayCreate =
      (environment === 'development' && name === 'fanverse_dev') ||
      (environment === 'test' && name.startsWith('fanverse_group1_test_'));
    for (const index of required) {
      if (mayCreate) {
        await database
          .collection(index.collection)
          .createIndex(index.key, { ...index.options, name: index.name });
      } else {
        const present = await database
          .collection(index.collection)
          .listIndexes()
          .toArray()
          .catch(() => []);
        const actual = present.find((item) => item.name === index.name);
        const keyMatches =
          actual &&
          JSON.stringify(Object.entries(actual.key)) === JSON.stringify(Object.entries(index.key));
        const uniquenessMatches = Boolean(actual?.unique) === Boolean(index.options?.unique);
        const partialFilterMatches =
          stable(actual?.partialFilterExpression) ===
          stable(index.options?.partialFilterExpression);
        if (!actual || !keyMatches || !uniquenessMatches || !partialFilterMatches) {
          throw new Error(`Required MongoDB index is missing or mismatched: ${index.name}`);
        }
      }
    }
  }
}

function stable(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return JSON.stringify(value);
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, stable(nested)]),
    ),
  );
}
