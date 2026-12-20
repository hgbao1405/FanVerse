# FanVerse — Mongoose model specification

**Phase:** 3 — Data & API  
**Trạng thái:** Hợp đồng Phase 3 được duyệt làm nền triển khai; đây là specification, không phải mã schema có thể chạy.  
**Persistence:** MongoDB + Mongoose trong NestJS; collection names tường minh.

## Quy ước chung

- Dùng `Schema.Types.ObjectId` cho `_id` và mọi reference; không đổi collection/field đã duyệt. Các `id` trong Prisma draft đã map tới MongoDB `_id`; specification dùng tên vật lý `_id`, không phải đổi dữ liệu.
- Parse/validate route IDs at the API boundary before creating ObjectIds; normalize identity/scope from the authenticated principal. Compare ObjectIds with `.equals()` or canonical hex strings, not JavaScript object identity.
- Mongoose `ref` hỗ trợ populate, nhưng không phải foreign key. Service kiểm tra tồn tại, owner, trạng thái và quyền trước khi ghi.
- Model đăng ký đúng tên collection trong bảng dưới; không dựa vào tên pluralize tự động.
- Schema bật `strict: true`, `strictQuery: true`, timestamps đúng theo từng collection; tắt Mongoose version key `__v`. Poll có trường `version` riêng theo hợp đồng hiện hành.
- Embedded value types `OfficialLink`, `MediaRef`, `PollOption` không có `_id` con để không thêm field ngoài hợp đồng. `PollOption` được embed trong Poll; vote vẫn là collection riêng.
- `Notification.payload` là Mixed/object có shape theo `type`; DTO và MongoDB validator giới hạn nội dung phù hợp.
- Enum dưới đây giữ nguyên giá trị từ `contract.prisma.draft`.

## Enum catalogue

| Enum | Giá trị |
|---|---|
| `GlobalRole` | `FAN`, `MODERATOR`, `ADMIN` |
| `UserStatus` | `ACTIVE`, `LOCKED`, `DELETED` |
| `VerificationStatus` | `UNVERIFIED`, `PENDING`, `VERIFIED`, `REJECTED` |
| `ProposalStatus` | `PENDING`, `APPROVED`, `REJECTED` |
| `ManagerRole` | `MANAGER` |
| `PostSource` | `FAN`, `OFFICIAL` |
| `PostVisibility` | `PUBLIC`, `FOLLOWERS` |
| `ContentStatus` | `ACTIVE`, `HIDDEN`, `REMOVED` |
| `ReactionType` | `LIKE` |
| `PollType` | `AVATAR`, `COVER`, `FANDOM_NAME` |
| `PollState` | `DRAFT`, `PUBLISHED`, `CANCELLED` |
| `MediaPurpose` | `AVATAR`, `COVER`, `POST_IMAGE`, `POLL_OPTION` |
| `MediaState` | `PENDING`, `READY`, `REJECTED`, `DELETED` |
| `ReportTargetType` | `POST`, `COMMENT`, `ARTIST`, `USER` |
| `ReportStatus` | `OPEN`, `REVIEWING`, `RESOLVED`, `DISMISSED` |
| `ApplicationStatus` | `PENDING`, `APPLIED`, `FAILED` |

## Embedded schemas

| Type | Fields | Rule |
|---|---|---|
| `OfficialLink` | `label: String`, `url: String` | Embedded value, no `_id`. |
| `MediaRef` | `mediaId: ObjectId`, `altText?: String`, `sortOrder: Number` | `mediaId` references `MediaAsset`; bounded array in Post. |
| `PollOption` | `optionKey: String`, `label: String`, `mediaId?: ObjectId`, `altText?: String`, `sortOrder: Number`, `voteCount: Number` | Embedded in Poll, 2–10 items, no `_id`; keys unique within Poll by service validation. Counter changes only with committed vote transaction. |

## Collection/model catalogue

All fields listed here are retained from the Prisma draft; `?` means optional. Standard fields such as `createdAt`/`updatedAt` are included explicitly where present in the draft.

| Collection / Model | Fields and schema requirements | References / notes |
|---|---|---|
| `users` / `User` | `_id`, `loginIdentifier` (legacy alias), `username`, `email?`, `emailVerifiedAt?`, `pendingEmail?`, `emailClaimKeys`, `passwordHash`, `displayName`, `avatarMediaId?`, `bio?`, `globalRole`, `status`, `createdAt`, `updatedAt` | `username` required normalized and unique. Required `loginIdentifier` remains unique across all users with no partial filter while it is synchronized as a legacy alias. `emailClaimKeys` has a unique multikey index with partial filter `{"emailClaimKeys.0":{"$exists":true}}` so users with no email claim are excluded. `avatarMediaId → MediaAsset`. |
| `sessions` / `Session` | `_id`, `tokenHash`, `userId`, `createdAt`, `lastSeenAt`, `expiresAt`, `absoluteExpiresAt`, `csrfTokenHash`, `revokedAt?`, `updatedAt` | `userId → User`; unique `tokenHash`; no TTL until retention/cleanup policy approves. |
| `password_reset_tokens` / `PasswordResetToken` | `_id`, `userId`, `tokenHash`, `createdAt`, `expiresAt`, `consumedAt?` | Unique token hash; raw token is delivered only through the email adapter and is never persisted. Expiry and one-time consumption are enforced in the reset transaction; no TTL cleanup is assumed. |
| `email_verification_tokens` / `EmailVerificationToken` | `_id`, `userId`, `email`, `tokenHash`, `createdAt`, `expiresAt`, `consumedAt?` | Unique token hash; a new request consumes prior active requests. Email is committed to `users.email` only when the token is consumed with matching `pendingEmail`. |
| `artists` / `Artist` | `_id`, `name`, `stageName`, `slug`, `normalizedName`, `normalizedStageName`, `bio?`, `avatarMediaId?`, `coverMediaId?`, `genres[]`, `officialLinks[]`, `currentFandomName?`, `verificationStatus`, `publishedAt?`, `createdAt`, `updatedAt` | Media IDs → `MediaAsset`; slug unique. Manager grants, posts, polls and history remain separate collections. |
| `artist_follows` / `ArtistFollow` | `_id`, `userId`, `artistId`, `createdAt` | `userId → User`, `artistId → Artist`; unique pair. |
| `artist_manager_grants` / `ArtistManagerGrant` | `_id`, `userId`, `artistId`, `grantedByUserId`, `role`, `grantedAt`, `revokedAt?`, `revocationReason?` | Recipient/actor → `User`, artist → `Artist`; retain revocation history. |
| `artist_proposals` / `ArtistProposal` | `_id`, `proposerUserId`, `proposedName`, `proposedStageName?`, `normalizedName`, `details?`, `status`, `reviewedByUserId?`, `approvedArtistId?`, `decisionNote?`, `createdAt`, `updatedAt`, `reviewedAt?` | Proposer/reviewer → `User`; approved artist → `Artist`. |
| `posts` / `Post` | `_id`, `authorUserId`, `artistId?`, `source`, `body`, `media[]`, `visibility`, `status`, `createdAt`, `updatedAt` | Author → `User`, optional artist → `Artist`, embedded media refs → `MediaAsset`. `source` backend-owned. |
| `comments` / `Comment` | `_id`, `postId`, `authorUserId`, `body`, `status`, `createdAt`, `updatedAt` | Post → `Post`; author → `User`. |
| `reactions` / `Reaction` | `_id`, `postId`, `userId`, `type`, `createdAt` | Post → `Post`; user → `User`; unique `(postId,userId,type)`. |
| `polls` / `Poll` | `_id`, `artistId`, `createdByUserId`, `type`, `title`, `description?`, `options[]`, `totalVotes`, `state`, `startsAt`, `endsAt`, `finalizedAt?`, `tieParentPollId?`, `createdAt`, `updatedAt`, `version` | Artist and creator references; tie parent references Poll. `options` embeds `PollOption`. State `ENDED` is derived from UTC window, not persisted enum. |
| `poll_votes` / `PollVote` | `_id`, `pollId`, `optionKey`, `userId`, `acceptedAt` | Poll/user references; immutable ledger; unique `(pollId,userId)`. |
| `poll_result_applications` / `PollResultApplication` | `_id`, `pollId`, `artistId`, `optionKey`, `appliedByUserId`, `status`, `previousValue?`, `appliedValue?`, `failureCode?`, `createdAt`, `updatedAt`, `appliedAt?` | Unique `pollId`; artist/user refs. Snapshot and status support idempotency/recovery. |
| `artist_fandom_history` / `ArtistFandomHistory` | `_id`, `artistId`, `name`, `sourcePollId?`, `confirmedById`, `appliedAt`, `retiredAt?`, `createdAt` | Artist, optional poll, confirming user references. |
| `media_assets` / `MediaAsset` | `_id`, `ownerUserId`, `storageKey`, `purpose`, `state`, `mimeType`, `sizeBytes`, `altText?`, `sourceUrl?`, `rightsNote?`, `createdAt`, `updatedAt` | Owner → User; unique storageKey; binary remains in storage adapter. |
| `notifications` / `Notification` | `_id`, `recipientUserId`, `type`, `payload`, `readAt?`, `createdAt` | Recipient → User; payload validated per notification type. |
| `reports` / `Report` | `_id`, `reporterUserId`, `targetType`, `targetId`, `reason`, `details?`, `status`, `assignedModeratorId?`, `resolvedByUserId?`, `resolution?`, `resolvedAt?`, `createdAt`, `updatedAt` | Reporter/assignee/resolver → User. `targetId` is polymorphic and service-validated; do not populate it as one fixed model. Admin assignment is audited; Moderator scope is restricted to the assigned user. |
| `audit_events` / `AuditEvent` | `_id`, `actorUserId`, `action`, `targetType`, `targetId`, `outcome`, `reason?`, `requestId?`, `details?`, `createdAt` | Actor → User; append-only policy. |

## Validation and schema options

- Mongoose schema: field types, required, enum, string/array bounds, embedded shape, strict writes and timestamps. `runValidators: true` is required on update operations that rely on Mongoose validators; validators do not replace business checks.
- DTO validation: request shape, normalization, authorization context, length/size, cross-field conditions such as `startsAt < endsAt`, and client-controlled fields rejection.
- MongoDB collection validation: `$jsonSchema` for durable type/required/enum/shape checks that should also apply to Compass/other writers. It cannot enforce references, follower eligibility, unique composite vote by application semantics, or cross-document transactions.
- Production `autoIndex: false`, `autoCreate: false`; never call `syncIndexes()` automatically. Create/verify indexes in a controlled release step before traffic. Development may create declared indexes only in an isolated database.
- Spike đã xác nhận package interoperability, transaction và các index đại diện. Khi triển khai từng domain schema, cần compile/kiểm thử toàn bộ metadata/index contract và review manifest trước khi cho phép nghiệp vụ ghi dữ liệu.

## Runtime/version đã kiểm chứng

Compatibility spike completed in a disposable database on **14 Dec 2026**; the user accepted its results and approved Phase 4. Versions below were used only by the isolated spike; workspace dependency selection is made in Phase 4.

| Package/runtime | Spike version | Compatibility evidence |
|---|---:|---|
| Node.js | `24.14.0` | Current host runtime; Nest 12 and Mongoose 9 minimums are lower than this. |
| `@nestjs/common`, `@nestjs/core` | `12.6.3` | Nest 12 supports Node `20.19+` or `22.12+` and RxJS `7.1+`; Node 24 is within the supported runtime line. |
| `@nestjs/mongoose` | `12.0.2` | Peer ranges accept `@nestjs/common`/`core` 11 or 12, Mongoose 7/8/9, and RxJS 7. |
| `mongoose` | `9.13.4` | `engines.node >=20.19.0`; depends on MongoDB Node.js Driver `~7.9`; package ships TypeScript declarations. |

`@nestjs/mongoose` 12 is published as native ESM. Its release notes state CommonJS `require()` interop works through Node's `require(esm)` on Node 20.19+ or 22.12+; Node 24.14 meets that floor. Keep the app module format undecided until the spike compiles and boots the actual Nest TypeScript configuration in both intended modes. Do not change the project to ESM solely to accommodate this package. `@nestjs/mongoose` 12.0.2 also exposes `waitForModelInit`; test it alongside `autoIndex:false` and the explicit required-index preflight, and do not assume it creates production indexes when autoIndex is disabled.

Sources: [Nest version matrix](https://docs.nestjs.com/faq/versions), [Nest Mongoose setup/index readiness](https://docs.nestjs.com/data/mongodb), [`@nestjs/mongoose` 12 ESM release note](https://github.com/nestjs/mongoose/releases), [Mongoose TypeScript](https://mongoosejs.com/docs/typescript.html).

The current machine is Windows 11 26H2 (build 26300.10253, x64) and MongoDB Server 7.0.2 runs as Replica Set `rs0`. Compatibility spike used only disposable database names in this replica set and removed the marked test databases after verification; no existing database was modified. Windows registry `ProductName` still reports an old Windows 10 label, while build/version metadata identifies Windows 11 26H2.
