# FanVerse

FanVerse is a React/TypeScript/Vite/Tailwind frontend and a NestJS Modular Monolith API backed by MongoDB and Mongoose. Group 1 of Phase 5 implements account registration, login/logout, profile editing, password reset, and password change. Later MVP groups have not started.

## Requirements

- Node.js 24.14 or newer and npm 11.
- MongoDB Server with a writable single-node Replica Set named `rs0` on `127.0.0.1:27017`.

The local app uses the separate `fanverse_dev` database. It does not migrate or remove other databases. On development startup it explicitly ensures only Group 1 required indexes in `fanverse_dev`; Mongoose `autoIndex` and `autoCreate` remain disabled.

## Local setup (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env
npm run dev:api
```

In a second terminal:

```powershell
npm run dev:web
```

Open `http://127.0.0.1:5173`, then choose **Tài khoản** to register or sign in. Vite proxies `/api` to `http://127.0.0.1:3000`.

The backend validates its environment and MongoDB connection before accepting requests. Its liveness and readiness endpoints are `GET /api/v1/health/live` and `GET /api/v1/health`.

## Account flows

- Registration creates Fan accounts only. Admin cannot be self-assigned through the public API.
- Session credentials use an HttpOnly, SameSite=Lax cookie; write requests require the in-memory CSRF token and an allowed Origin.
- Email is optional. In development, reset messages are written to `apps/api/.fake-mailbox/outbox.jsonl`; the reset token is hashed in MongoDB and is one-time, expiring, and never logged by the app. This fake mailbox is local only; no real email service is configured.
- To create the first Admin, set `FANVERSE_BOOTSTRAP_LOGIN` and `FANVERSE_BOOTSTRAP_DISPLAY_NAME` in the current PowerShell session, then run `npm --workspace apps/api run bootstrap:admin`. The command is limited to `fanverse_dev` on `rs0`, asks for a masked password interactively, and can run only once.

## Quality checks

```powershell
npm run build
npm run lint
npm run format:check
npm test
npm run test:integration
```

Integration tests first confirm their unique `fanverse_group1_test_*` database does not exist, add a private ownership marker, and drop only that test database when the marker still matches. They never connect for writes to other databases.

## Structure

```text
apps/api/  NestJS bootstrap, auth, identity, security, audit, health and shared infrastructure
apps/web/  React routes, account/profile UI, API client and Tailwind CSS
docs/      Approved product, architecture, data and API contracts
```

Never put real credentials in `.env.example` or source control. Keep local development settings in the ignored `.env` file.
