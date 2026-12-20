import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

const database = `fanverse_group1_test_health_${process.pid}_${Date.now()}`;
const marker = `health-test-owner-${process.pid}`;
const admin = await mongoose
  .createConnection('mongodb://127.0.0.1:27017/?replicaSet=rs0')
  .asPromise();
const port = 33147;
const baseUrl = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['dist/main.js'], {
  cwd: new URL('..', import.meta.url),
  env: {
    ...process.env,
    NODE_ENV: 'test',
    API_PORT: String(port),
    WEB_ORIGIN: 'http://127.0.0.1:5173',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
    MONGODB_DB: database,
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: '5000',
  },
  stdio: ['ignore', 'ignore', 'inherit'],
});

before(async () => {
  const existing = await admin.db.admin().listDatabases({ nameOnly: true });
  assert.ok(!existing.databases.some((entry) => entry.name === database));
  await admin.useDb(database).collection('_test_owner').insertOne({ _id: marker });
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`API exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/v1/health/live`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error('API did not start within 30 seconds');
});

after(async () => {
  if (child.exitCode === null) {
    child.kill();
    await once(child, 'exit');
  }
  const owner = await admin.useDb(database).collection('_test_owner').findOne({ _id: marker });
  if (owner?._id === marker) await admin.useDb(database).dropDatabase();
  await admin.close();
});

test('liveness endpoint responds without checking MongoDB documents', async () => {
  const response = await fetch(`${baseUrl}/api/v1/health/live`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', service: 'fanverse-api' });
});

test('readiness reports a read-only MongoDB ping', async () => {
  const response = await fetch(`${baseUrl}/api/v1/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', checks: { mongodb: 'ok' } });

  const userIndexes = await admin.useDb(database).collection('users').listIndexes().toArray();
  const loginIdentifierIndex = userIndexes.find(
    (index) => index.name === 'uq_users_login_identifier',
  );
  const emailClaimIndex = userIndexes.find((index) => index.name === 'uq_users_email_claim');
  assert.equal(loginIdentifierIndex?.unique, true);
  assert.equal(loginIdentifierIndex?.partialFilterExpression, undefined);
  assert.equal(emailClaimIndex?.unique, true);
  assert.deepEqual(emailClaimIndex?.partialFilterExpression, {
    'emailClaimKeys.0': { $exists: true },
  });
});
