# FanVerse — MongoDB schema and data evolution

**Phase:** 3 — Data & API  
**Status:** Process design; no migration has been generated or run.  
**Tooling:** Mongoose schemas plus reviewed, versioned MongoDB migration scripts. Mongoose is not treated as a migration engine.

Phase 5 contract additions approved before Group 1: `password_reset_tokens`, optional `reports.assignedModeratorId`, and their index definitions. They are not backfilled or applied to unrelated/existing databases; local app work is scoped to the separate FanVerse development database.

Group 1 identity changes add required unique `users.username`, keep the existing `loginIdentifier` unique index as a synchronized legacy alias, and add `emailVerifiedAt`/`pendingEmail` plus `email_verification_tokens`. Email uniqueness is enforced across current and pending addresses using normalized `emailClaimKeys` and a unique multikey index. Before applying this index to an existing database, preflight duplicates across the union of `email` and `pendingEmail` values, then backfill each user's distinct normalized addresses into `emailClaimKeys`; stop on conflicts and do not invent, delete, or merge user data. Existing email values without `emailVerifiedAt` remain unverified but their addresses are still reserved. The migration is a reviewed operation and is not run at startup.

## Rules

1. Keep persisted names and types explicit. Mongoose schema changes do not transform existing BSON documents.
2. Each migration has a stable ID, checksum, owner, preconditions, idempotency behavior, expected write volume, verification query and recovery/forward-fix plan. Do not execute a migration from app startup.
3. Back up and verify restore before high-risk production changes. Review `explain()` and estimated lock/load impact for large scans or index builds.
4. Prefer forward-compatible **expand → backfill → switch → contract** releases. Deploy readers that accept old/new representation first, then writers, then resumable backfill, verify coverage, and remove old representation only in a later release after old code is gone.
5. Backfills use bounded batches, stable ordering, checkpoints, rate limits and idempotent updates. Record progress in the controlled migration runner/release log; an operational migration ledger collection requires separate approval before it is added.
6. Before creating unique indexes, scan duplicates and missing/null values, report them, and stop for a reviewed resolution. Never silently delete or merge user data to make index creation pass.
7. MongoDB collection validators use staged rollout: inspect existing documents first; initially use warning/moderate validation if required, backfill invalid legacy documents, then tighten to strict/error in an explicit release.
8. Index changes use `docs/data/indexes.md`. No automatic `syncIndexes()` in production; index drops are separate reviewed changes.

## Migration categories

| Change | Approach |
|---|---|
| Add optional field or enum value | Expand validator/schema first; readers tolerate absence; deploy writer; backfill only if product behavior needs it. |
| Rename/type conversion | Temporary dual-read/dual-write; idempotent batch backfill with checkpoint; verify equality; switch reads; remove old field in a later release. |
| New required field | Add optional, deploy dual-compatible code, backfill and verify, then tighten Mongoose and database validation. |
| Index addition | Duplicate/data preflight, reviewed index build, `listIndexes()` verification, then enable code that relies on uniqueness. |
| Index removal/change | Confirm no deployed query needs it; build replacement first where needed; remove only in a later reviewed operation. |
| Embedded-to-reference or reverse | Separate data migration with size/consistency checks and dual-read window; not allowed as an incidental schema refactor. |

## FanVerse data integrity

- MongoDB has no relational foreign keys. Migrations that re-key references must verify source and target counts, orphan counts and representative ownership before and after the write.
- Preserve audit history, accepted votes and poll applications. Do not rewrite or delete votes as part of schema evolution.
- Rollback of a destructive data transform is not assumed. Prefer restoring a verified backup or writing a compensating forward migration.
- If a script stops mid-run, rerun from checkpoint or replay the idempotent batch; never infer completion solely from process exit status.

## Phase gate

The isolated Mongoose compatibility spike verified transaction/index behavior in disposable databases before Phase 4. It did not implement or validate a migration runner. Phase 4 must not run migrations against existing local databases; schema evolution tooling remains a separately reviewed release operation.
