import 'reflect-metadata';
import { stdin, stdout } from 'node:process';
import mongoose from 'mongoose';
import { AppConfig } from '../shared/config/app-config.js';
import { AuditSchema, AUDIT_MODEL } from '../modules/audit/audit.schema.js';
import { PasswordHasher } from '../modules/auth/password-hasher.service.js';
import { GlobalRole, USER_MODEL, UserSchema } from '../modules/identity/user.schema.js';

async function promptMasked(label: string): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function')
    throw new Error('Run bootstrap:admin in an interactive terminal.');
  stdout.write(label);
  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve) => {
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdout.write('\n');
          resolve(value);
        } else if (char === '\u0003') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          resolve('');
        } else if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        } else if (char >= ' ') {
          value += char;
          stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  const config = new AppConfig().settings;
  const permittedDevelopment =
    config.environment === 'development' && config.mongoDatabase === 'fanverse_dev';
  const permittedTest =
    config.environment === 'test' && config.mongoDatabase.startsWith('fanverse_group1_test_');
  if (!permittedDevelopment && !permittedTest) {
    throw new Error(
      'Admin bootstrap is limited to the FanVerse development database or an isolated Group 1 test database.',
    );
  }
  const username = process.env.FANVERSE_BOOTSTRAP_USERNAME?.trim().normalize('NFKC').toLowerCase();
  const displayName = process.env.FANVERSE_BOOTSTRAP_DISPLAY_NAME?.trim();
  if (!username || !/^[a-z0-9_]{3,30}$/.test(username) || !displayName || displayName.length > 80) {
    throw new Error(
      'Set FANVERSE_BOOTSTRAP_USERNAME and FANVERSE_BOOTSTRAP_DISPLAY_NAME for this command.',
    );
  }
  const password = permittedTest
    ? (process.env.FANVERSE_BOOTSTRAP_PASSWORD ?? '')
    : await promptMasked('Choose an Admin password (8+ characters): ');
  if (password.length < 8 || password.length > 256)
    throw new Error('Password must contain 8–256 characters.');

  const connection = await mongoose
    .createConnection(config.mongoUri, {
      dbName: config.mongoDatabase,
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: config.mongoServerSelectionTimeoutMs,
    })
    .asPromise();
  const session = await connection.startSession();
  try {
    const hello = await connection.db!.admin().command({ hello: 1 });
    if (hello.setName !== 'rs0' || hello.isWritablePrimary !== true)
      throw new Error('MongoDB must be the rs0 writable primary.');
    const User = connection.model(USER_MODEL, UserSchema);
    const Audit = connection.model(AUDIT_MODEL, AuditSchema);
    await User.createIndexes();
    await Audit.createIndexes();
    if (await User.exists({ globalRole: GlobalRole.ADMIN }))
      throw new Error('An Admin already exists; bootstrap is one-time only.');
    if (await User.exists({ username })) throw new Error('That username is already in use.');
    const passwordHash = await new PasswordHasher().hash(password);
    await session.withTransaction(async () => {
      const [admin] = await User.create(
        [
          {
            loginIdentifier: username,
            username,
            email: null,
            emailVerifiedAt: null,
            pendingEmail: null,
            displayName,
            passwordHash,
            globalRole: GlobalRole.ADMIN,
            status: 'ACTIVE',
          },
        ],
        { session },
      );
      if (!admin) throw new Error('Admin account creation did not return a document.');
      await Audit.create(
        [
          {
            actorUserId: admin._id,
            action: 'ADMIN_BOOTSTRAPPED',
            targetType: 'USER',
            targetId: admin._id,
            outcome: 'SUCCESS',
            details: { source: 'cli-bootstrap' },
          },
        ],
        { session },
      );
    });
    stdout.write('Initial Admin created. The password was not displayed or stored in plaintext.\n');
  } finally {
    await session.endSession();
    await connection.close();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown bootstrap failure';
  console.error(`Admin bootstrap failed: ${message}`);
  process.exitCode = 1;
});
