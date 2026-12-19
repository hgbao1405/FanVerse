import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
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

async function request(
  path,
  { method = 'GET', body, cookie, csrf, origin = 'http://127.0.0.1:5173' } = {},
) {
  const headers = { Origin: origin };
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
      WEB_ORIGIN: 'http://127.0.0.1:5173,http://localhost:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
      MONGODB_DB: database,
      MONGODB_SERVER_SELECTION_TIMEOUT_MS: '5000',
      FAKE_EMAIL_DIR: mailbox,
      SMTP_HOST: '',
      SMTP_PORT: '',
      SMTP_SECURE: '',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      SMTP_FROM: '',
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
    username: `fan${process.pid}`,
    email: `fan-${process.pid}@example.test`,
    displayName: 'Fan One',
    password: 'Minimum8',
  };
  const tooShort = await request('/auth/register', {
    method: 'POST',
    body: { ...credentials, username: `short${process.pid}`, password: 'Short7!' },
  });
  assert.equal(tooShort.status, 400);
  const missingEmail = await request('/auth/register', {
    method: 'POST',
    body: {
      username: `noemail${process.pid}`,
      displayName: 'No Email',
      password: 'Minimum8',
    },
  });
  assert.equal(missingEmail.status, 400);
  const registration = await request('/auth/register', { method: 'POST', body: credentials });
  assert.equal(registration.status, 202);
  const auth = await registration.json();
  assert.equal(auth.user.displayName, 'Fan One');
  assert.equal(auth.user.username, credentials.username);
  assert.equal(auth.user.email, null);
  assert.equal(auth.user.pendingEmail, credentials.email);
  assert.equal(auth.delivery, 'fake');
  assert.equal(registration.headers.get('set-cookie'), null);
  assert.equal(
    (
      await request('/auth/login', {
        method: 'POST',
        body: { identifier: credentials.username, password: credentials.password },
      })
    ).status,
    401,
  );
  const verificationMessage = JSON.parse(
    (await readFile(join(mailbox, 'outbox.jsonl'), 'utf8')).trim().split('\n')[0],
  );
  assert.equal(verificationMessage.type, 'EMAIL_VERIFICATION');
  const verificationToken = new URL(verificationMessage.verificationUrl).searchParams.get('token');
  assert.ok(verificationToken);
  const verified = await request('/auth/email/verify', {
    method: 'POST',
    body: { token: verificationToken },
  });
  assert.equal(verified.status, 204);
  assert.equal(
    (await request('/auth/email/verify', { method: 'POST', body: { token: verificationToken } }))
      .status,
    400,
  );
  const emailLogin = await request('/auth/login', {
    method: 'POST',
    body: { identifier: credentials.username, password: credentials.password },
  });
  assert.equal(emailLogin.status, 200);
  const loginResponse = await emailLogin.json();
  const firstCookie = cookieOf(emailLogin);

  const duplicateEmailRegistration = await request('/auth/register', {
    method: 'POST',
    body: {
      username: `otherfan${process.pid}`,
      email: credentials.email,
      displayName: 'Another Fan',
      password: 'AnotherPass8',
    },
  });
  assert.equal(duplicateEmailRegistration.status, 202);
  const duplicateEmailMessage = JSON.parse(
    (await readFile(join(mailbox, 'outbox.jsonl'), 'utf8')).trim().split('\n').at(-1),
  );
  const duplicateEmailToken = new URL(duplicateEmailMessage.verificationUrl).searchParams.get(
    'token',
  );
  assert.equal(
    (await request('/auth/email/verify', { method: 'POST', body: { token: duplicateEmailToken } }))
      .status,
    409,
  );
  assert.equal(
    (
      await request('/auth/login', {
        method: 'POST',
        origin: 'http://localhost:5173',
        body: { identifier: 'missing_account', password: 'NoSuchPassword' },
      })
    ).status,
    401,
  );

  const me = await request('/users/me', { cookie: firstCookie });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).email, credentials.email);

  const changeEmail = await request('/users/me/email', {
    method: 'PUT',
    cookie: firstCookie,
    csrf: loginResponse.csrfToken,
    body: { email: `changed-${process.pid}@example.test` },
  });
  assert.equal(changeEmail.status, 202);
  const emailMessages = (await readFile(join(mailbox, 'outbox.jsonl'), 'utf8'))
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const changedEmailMessage = emailMessages.at(-1);
  assert.equal(changedEmailMessage.type, 'EMAIL_VERIFICATION');
  const changedEmailToken = new URL(changedEmailMessage.verificationUrl).searchParams.get('token');
  assert.ok(changedEmailToken);
  assert.equal(
    (await request('/auth/email/verify', { method: 'POST', body: { token: changedEmailToken } }))
      .status,
    204,
  );
  assert.equal((await request('/users/me', { cookie: firstCookie })).status, 200);
  assert.equal(
    (await (await request('/users/me', { cookie: firstCookie })).json()).email,
    `changed-${process.pid}@example.test`,
  );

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
    csrf: loginResponse.csrfToken,
    body: { displayName: 'Fan Updated', username: `updatedfan${process.pid}`, bio: 'Music fan' },
  });
  assert.equal(update.status, 200);
  const updatedProfile = await update.json();
  assert.equal(updatedProfile.displayName, 'Fan Updated');
  assert.equal(updatedProfile.email, `changed-${process.pid}@example.test`);
  const storedUser = await admin
    .useDb(database)
    .collection('users')
    .findOne({ username: updatedProfile.username });
  assert.equal(storedUser.displayName, 'Fan Updated');
  assert.equal(storedUser.email, `changed-${process.pid}@example.test`);

  const forgot = await request('/auth/password/forgot', {
    method: 'POST',
    body: { identifier: `changed-${process.pid}@example.test` },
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
        body: { identifier: credentials.username, password: credentials.password },
      })
    ).status,
    401,
  );

  const login = await request('/auth/login', {
    method: 'POST',
    body: { identifier: updatedProfile.username, password: 'ReplacementPassword!456' },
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

  const bootstrapEnv = {
    ...process.env,
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
    MONGODB_DB: database,
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: '5000',
    FANVERSE_BOOTSTRAP_USERNAME: `admin${process.pid}`,
    FANVERSE_BOOTSTRAP_DISPLAY_NAME: 'Test Admin',
    FANVERSE_BOOTSTRAP_PASSWORD: 'AdminTestPassword!123',
  };
  const bootstrap = spawnSync(process.execPath, ['dist/cli/bootstrap-admin.js'], {
    cwd: new URL('..', import.meta.url),
    env: bootstrapEnv,
    encoding: 'utf8',
  });
  assert.equal(bootstrap.status, 0, bootstrap.stderr);
  assert.doesNotMatch(`${bootstrap.stdout}${bootstrap.stderr}`, /AdminTestPassword/);
  const adminDocument = await admin
    .useDb(database)
    .collection('users')
    .findOne({ username: bootstrapEnv.FANVERSE_BOOTSTRAP_USERNAME });
  assert.notEqual(adminDocument.passwordHash, bootstrapEnv.FANVERSE_BOOTSTRAP_PASSWORD);
  assert.match(adminDocument.passwordHash, /^scrypt\$/);
  assert.equal(
    await admin
      .useDb(database)
      .collection('audit_events')
      .countDocuments({ action: 'ADMIN_BOOTSTRAPPED' }),
    1,
  );
  const repeatedBootstrap = spawnSync(process.execPath, ['dist/cli/bootstrap-admin.js'], {
    cwd: new URL('..', import.meta.url),
    env: bootstrapEnv,
    encoding: 'utf8',
  });
  assert.notEqual(repeatedBootstrap.status, 0);
  assert.match(repeatedBootstrap.stderr, /Admin already exists/);
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: {
      identifier: bootstrapEnv.FANVERSE_BOOTSTRAP_USERNAME,
      password: bootstrapEnv.FANVERSE_BOOTSTRAP_PASSWORD,
    },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal((await adminLogin.json()).user.globalRole, 'ADMIN');
  const publicAdminRegistration = await request('/auth/register', {
    method: 'POST',
    body: {
      username: 'self_admin',
      displayName: 'Self Admin',
      password: 'PublicAdminPassword!123',
      globalRole: 'ADMIN',
    },
  });
  assert.equal(publicAdminRegistration.status, 400);
});
