import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

const database = `fanverse_group1_test_${process.pid}_${Date.now()}`;
const port = 33158;
const baseUrl = `http://127.0.0.1:${port}`;
const marker = `group1-owner-${process.pid}-${Date.now()}`;
const mailbox = await mkdtemp(join(tmpdir(), 'fanverse-group1-mail-'));
const admin = await mongoose
  .createConnection('mongodb://127.0.0.1:27017/?replicaSet=rs0', { serverSelectionTimeoutMS: 5000 })
  .asPromise();
let owned = false;
let child;

async function request(path, { method = 'GET', body, cookie, csrf } = {}) {
  const headers = { Origin: 'http://127.0.0.1:5173' };
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function cookieOf(response) {
  const value = response.headers.get('set-cookie');
  assert.ok(value?.startsWith('fv_session='), 'expected a session cookie');
  return value.split(';', 1)[0];
}

before(async () => {
  const existing = await admin.db.admin().listDatabases({ nameOnly: true });
  assert.ok(
    !existing.databases.some((entry) => entry.name === database),
    `test database already exists: ${database}`,
  );
  await admin.useDb(database).collection('_group1_test_owner').insertOne({ _id: marker });
  owned = true;
  child = spawn(process.execPath, ['dist/main.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      API_PORT: String(port),
      WEB_ORIGIN: 'http://127.0.0.1:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
      MONGODB_DB: database,
      MONGODB_SERVER_SELECTION_TIMEOUT_MS: '5000',
      FAKE_EMAIL_DIR: mailbox,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`API exited early with code ${child.exitCode}`);
    try {
      if ((await fetch(`${baseUrl}/api/v1/health`)).ok) return;
    } catch {
      /* retry startup */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('API did not start within 20 seconds');
});

after(async () => {
  if (child?.exitCode === null) {
    child.kill();
    await once(child, 'exit');
  }
  if (owned) {
    const markerDoc = await admin
      .useDb(database)
      .collection('_group1_test_owner')
      .findOne({ _id: marker });
    if (markerDoc?._id === marker) await admin.useDb(database).dropDatabase();
  }
  await admin.close();
  await rm(mailbox, { recursive: true, force: true });
});

test('registration, profile, password reset, password change, and session revocation work', async () => {
  const credentials = {
    loginIdentifier: `fan-${process.pid}@example.test`,
    email: `fan-${process.pid}@example.test`,
    displayName: 'Fan One',
    password: 'InitialPassword!123',
  };
  const registration = await request('/auth/register', { method: 'POST', body: credentials });
  assert.equal(registration.status, 201);
  const auth = await registration.json();
  assert.equal(auth.user.displayName, 'Fan One');
  const firstCookie = cookieOf(registration);

  const me = await request('/users/me', { cookie: firstCookie });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).email, credentials.email);

  const badCsrf = await request('/users/me', {
    method: 'PATCH',
    cookie: firstCookie,
    csrf: 'not-the-token',
    body: { bio: 'hello' },
  });
  assert.equal(badCsrf.status, 403);
  const update = await request('/users/me', {
    method: 'PATCH',
    cookie: firstCookie,
    csrf: auth.csrfToken,
    body: { displayName: 'Fan Updated', username: `fan${process.pid}`, bio: 'Music fan' },
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).displayName, 'Fan Updated');

  const forgot = await request('/auth/password/forgot', {
    method: 'POST',
    body: { loginIdentifier: credentials.loginIdentifier },
  });
  assert.equal(forgot.status, 202);
  const message = JSON.parse(
    (await readFile(join(mailbox, 'outbox.jsonl'), 'utf8')).trim().split('\n').at(-1),
  );
  const resetToken = new URL(message.resetUrl).searchParams.get('token');
  assert.ok(resetToken);
  const reset = await request('/auth/password/reset', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'ReplacementPassword!456' },
  });
  assert.equal(reset.status, 204);
  assert.equal((await request('/users/me', { cookie: firstCookie })).status, 401);
  assert.equal(
    (
      await request('/auth/password/reset', {
        method: 'POST',
        body: { token: resetToken, newPassword: 'ThirdPassword!789' },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/auth/login', {
        method: 'POST',
        body: { loginIdentifier: credentials.loginIdentifier, password: credentials.password },
      })
    ).status,
    401,
  );

  const login = await request('/auth/login', {
    method: 'POST',
    body: { loginIdentifier: credentials.loginIdentifier, password: 'ReplacementPassword!456' },
  });
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  const oldCookie = cookieOf(login);
  const changed = await request('/users/me/password', {
    method: 'PUT',
    cookie: oldCookie,
    csrf: loginBody.csrfToken,
    body: { currentPassword: 'ReplacementPassword!456', newPassword: 'FinalPassword!7890' },
  });
  assert.equal(changed.status, 200);
  const changedBody = await changed.json();
  const newCookie = cookieOf(changed);
  assert.notEqual(newCookie, oldCookie);
  assert.equal((await request('/users/me', { cookie: oldCookie })).status, 401);
  assert.equal((await request('/users/me', { cookie: newCookie })).status, 200);

  const logout = await request('/auth/logout', {
    method: 'POST',
    cookie: newCookie,
    csrf: changedBody.csrfToken,
  });
  assert.equal(logout.status, 204);
  assert.equal((await request('/users/me', { cookie: newCookie })).status, 401);
});
