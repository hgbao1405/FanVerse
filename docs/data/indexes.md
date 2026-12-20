# FanVerse — MongoDB index manifest

**Phase:** 3 — Data & API  
**Status:** Design contract; index definitions must be reviewed against query plans before implementation.  
**Owner:** Domain modules own their collection indexes; release operation applies and verifies the manifest.

## Required unique indexes

| Collection | Keys / options | Purpose / precondition |
|---|---|---|
| `users` | `{ username: 1 }`, unique, no partial filter | Normalize lowercase; required login identity. Preflight existing records for missing/duplicate usernames before applying. |
| `users` | `{ emailClaimKeys: 1 }`, unique multikey, partial filter `{ "emailClaimKeys.0": { $exists: true } }` | Reserves every normalized current or pending email across accounts, regardless of verification, while allowing accounts without an email claim. Before creation, backfill claim keys from both `email` and `pendingEmail` after a cross-field duplicate preflight. |
| `users` | `{ loginIdentifier: 1 }`, unique, no partial filter | Legacy alias retained during transition; registration and username edits keep it in sync. Every user document has this required alias, so uniqueness applies to all users. |
| `email_verification_tokens` | `{ tokenHash: 1 }`, unique | One-time email verification; raw token is never stored. |
| `sessions` | `{ tokenHash: 1 }`, unique | Session token lookup/revocation. |
| `password_reset_tokens` | `{ tokenHash: 1 }`, unique | One-time password reset token lookup; only token hashes are stored. |
| `audit_events` | `{ action: 1 }`, unique, partial filter `{ action: "ADMIN_BOOTSTRAPPED" }` | Enforces single-use initial Admin bootstrap even under concurrent CLI invocation. |
| `artists` | `{ slug: 1 }`, unique | Public route identity. |
| `artist_follows` | `{ userId: 1, artistId: 1 }`, unique | Idempotent follow and vote eligibility lookup. |
| `reactions` | `{ postId: 1, userId: 1, type: 1 }`, unique | One reaction of the same type per user/post. |
| `poll_votes` | `{ pollId: 1, userId: 1 }`, unique | Final defense against duplicate voting and natural idempotency key. |
| `poll_result_applications` | `{ pollId: 1 }`, unique | At most one application per poll. |
| `media_assets` | `{ storageKey: 1 }`, unique | Storage object identity. |

## Query indexes retained from the approved Phase 3 data draft

| Collection | Keys | Query |
|---|---|---|
| `sessions` | `{ userId: 1, expiresAt: 1 }` | User sessions and expiry cleanup. |
| `password_reset_tokens` | `{ userId: 1, expiresAt: 1 }` | Active reset lookup and expiry checks; expiry is enforced by application, not TTL. |
| `email_verification_tokens` | `{ userId: 1, expiresAt: 1 }` | Current verification request/expiry checks; consumed tokens are retained for auditability. |
| `artists` | `{ normalizedName: 1 }`, `{ normalizedStageName: 1 }`, `{ publishedAt: 1 }` | Discovery, exact/prefix normalized search and published list. |
| `artist_follows` | `{ artistId: 1, createdAt: 1 }` | Follower count/list and artist fan eligibility. |
| `artist_manager_grants` | `{ artistId: 1, userId: 1, revokedAt: 1 }`, `{ userId: 1, revokedAt: 1 }` | Current artist-scoped authority and grant history. |
| `artist_proposals` | `{ status: 1, createdAt: 1 }`, `{ normalizedName: 1 }` | Review queue and duplicate candidate lookup. |
| `posts` | `{ artistId: 1, status: 1, createdAt: -1 }`, `{ authorUserId: 1, createdAt: -1 }` | Artist feed and author history. |
| `comments` | `{ postId: 1, status: 1, createdAt: 1 }`, `{ authorUserId: 1, createdAt: 1 }` | Thread and author history. |
| `reactions` | `{ postId: 1, type: 1 }` | Reaction counts by type. |
| `polls` | `{ artistId: 1, state: 1, startsAt: 1 }`, `{ artistId: 1, endsAt: 1 }` | Artist poll list and scheduled/open/ended selection. |
| `poll_votes` | `{ pollId: 1, optionKey: 1 }` | Per-option count/aggregation and audit. |
| `poll_result_applications` | `{ status: 1, updatedAt: 1 }` | Recovery/reconciliation lookup. |
| `artist_fandom_history` | `{ artistId: 1, appliedAt: -1 }` | Current/history views. |
| `media_assets` | `{ ownerUserId: 1, state: 1, createdAt: 1 }` | User upload state/cleanup. |
| `notifications` | `{ recipientUserId: 1, createdAt: -1 }`, `{ recipientUserId: 1, readAt: 1, createdAt: -1 }` | Inbox and unread cursor. |
| `reports` | `{ status: 1, createdAt: 1 }`, `{ assignedModeratorId: 1, status: 1, createdAt: 1 }`, `{ targetType: 1, targetId: 1, status: 1 }` | Admin/moderator moderation queues and target reports. |
| `audit_events` | `{ targetType: 1, targetId: 1, createdAt: 1 }`, `{ actorUserId: 1, createdAt: 1 }` | Audit investigation. |

Every email address is reserved uniquely as soon as it is submitted, whether verified or pending. `emailClaimKeys` contains the normalized current and pending addresses, so a unique multikey index prevents cross-field collisions. On verification, the new address remains claimed and the replaced current address is released. Existing email values without `emailVerifiedAt` are unverified and must be verified before use. Do not add TTL to sessions/audit/votes or verification tokens until retention is approved.

## Apply, verify, and readiness

- `autoIndex` and `autoCreate` are off in production. Never use `syncIndexes()` in automatic startup because it may drop indexes not declared in the active schema.
- A versioned release operation calls explicit `createIndexes()`/database index creation from this manifest; before each unique index it scans for duplicates and reports blocking records without deleting/changing them.
- After index creation, compare `listIndexes()` (name, key order, uniqueness, partial filter/collation) to the manifest. Application readiness must fail if a required unique index is absent or mismatched; do not accept writes first and build unique indexes later.
- Development may create indexes automatically only against isolated data. Production index builds are an explicit reviewed operation with expected load/time and rollback plan.
- Duplicate-key errors are mapped by owning service to stable domain/API errors; never retry a duplicate vote as a new vote.
- Revisit non-unique indexes after observing real `explain()` plans and cursor patterns; do not add speculative indexes by default.
