# FanVerse — MongoDB document model

**Phase:** 3 — Data & API  
**Trạng thái:** Data contract Mongoose theo ADR-0006 được chấp nhận; compatibility spike hoàn tất trước Phase 4  
**Database:** MongoDB; mọi reference là ObjectId/application-enforced, không có foreign-key enforcement.

## 1. Thiết kế aggregate

| Collection/document | Dữ liệu và vòng đời | Embed / reference |
|---|---|---|
| users | Username đăng nhập, email xác minh, display name, password hash, profile, global role/status | Collection riêng; normalized username unique; `loginIdentifier` được giữ tạm làm legacy alias |
| email_verification_tokens | User, email chờ xác minh, token hash, expiry, consumed time | Collection riêng; token hash unique; raw token chỉ gửi qua email adapter giả |
| sessions | Hash session secret/CSRF, user, idle + absolute expiry, lastSeenAt, revoked time | Collection riêng; index theo user và expiry |
| password_reset_tokens | Owner, token hash, expiry, consumed time | Collection riêng; unique token hash; consumed cùng đổi password/revoke sessions trong transaction |
| artists | Hồ sơ public, verification, avatar/cover media refs, fandom hiện hành, links | Links embed; media là reference |
| artist_follows | Một user follow một artist | Collection riêng; unique (userId, artistId) |
| artist_manager_grants | Quyền theo artist, actor cấp/thu hồi | Collection riêng để giữ lịch sử grant |
| artist_proposals | User-submitted proposal và Admin decision | Collection riêng; không public trước approval |
| posts | Nội dung, author, artist liên quan, source/visibility/status | Collection riêng; media references embed bounded list |
| comments | Bình luận tăng độc lập, cần moderation/query theo user | Collection riêng |
| reactions | Like theo user/post/type | Collection riêng; unique compound |
| polls | Poll, lịch, trạng thái, tally | Collection riêng; options embed vì tập option nhỏ, khóa khi poll bắt đầu |
| poll_votes | Phiếu bất biến, một document/tài khoản/poll | Collection riêng; unique compound; không embed vì số vote tăng không giới hạn |
| poll_result_applications | Xác nhận áp dụng option thắng, trạng thái workflow và snapshot trước/sau | Collection riêng; pollId unique để chống áp dụng hai lần |
| artist_fandom_history | Tên fandom đã áp dụng, nguồn poll, người xác nhận, thời gian thay thế | Collection riêng; Artist lưu fandom hiện tại để đọc nhanh |
| media_assets | Owner, key, MIME/size, rights/source, lifecycle state | Metadata only; binary nằm storage adapter |
| notifications | Recipient, type/payload, read time | Collection riêng, phân trang theo recipient/time |
| reports | Reporter, generic target type/id, reason, state, moderator assignment, resolution | Collection riêng; polymorphic target được kiểm tra service-side; Moderator chỉ xử lý report được giao |
| audit_events | Actor, action, target, time, outcome, reason | Append-only collection; retention theo policy |

### Sơ đồ reference

~~~mermaid
erDiagram
  USER ||--o{ SESSION : owns
  USER ||--o{ ARTIST_FOLLOW : creates
  ARTIST ||--o{ ARTIST_FOLLOW : receives
  USER ||--o{ MANAGER_GRANT : receives
  ARTIST ||--o{ MANAGER_GRANT : scopes
  USER ||--o{ ARTIST_PROPOSAL : submits
  USER ||--o{ POST : authors
  ARTIST ||--o{ POST : relates_to
  POST ||--o{ COMMENT : has
  POST ||--o{ REACTION : receives
  ARTIST ||--o{ POLL : owns
  POLL ||--o{ POLL_VOTE : receives
  USER ||--o{ POLL_VOTE : casts
  POLL ||--o| RESULT_APPLICATION : may_apply
  USER ||--o{ NOTIFICATION : receives
~~~

PollOption is embedded in Poll; MediaRef inside post/poll/artist carries a MediaAsset ObjectId, checked by Media service. Report targets are polymorphic and checked by the owning service. Mongoose `ref` is a populate hint, not referential integrity.

## 2. Aggregate rules and write ownership

- **User:** Auth owns identity/credentials/session lifecycle; Users owns public profile fields. Profile update cannot modify global role or account status.
- **Artist:** Artists owns canonical profile, verification, manager grants and proposal decisions. Official post/poll creation requires active grant for the same artist, or Admin.
- **Post:** Posts owns sourceType. API derives OFFICIAL only from server authorization; client-supplied source is rejected. Post may reference MediaAssets only after each asset is READY and owned/authorized.
- **Poll:** Polls owns embedded option array, publication window and tally. Option keys are generated server-side, unique within poll, immutable after poll begins. Time window is UTC in storage; presentation is Asia/Ho_Chi_Minh (UTC+7).
- **PollVote:** Polls owns append-only vote records and eligibility policy. Do not update/delete a vote for a user-requested vote change; changing is forbidden.
- **Apply result:** Polls initiates application; Artists owns canonical avatar/cover/fandom update; Audit owns audit record. Cross-module changes go through application services/workflow, not direct collection writes from controllers.
- **Moderation:** Moderation owns Report and decision; content module owns visibility/status. Sensitive multi-document action uses transaction or recoverable command workflow.
- **Deletion:** Prefer hidden/soft-deleted states for content and revoke media access; hard-delete/retention behavior is a separate policy decision.

## 3. Index overview

Field names are persisted MongoDB fields. The complete required/query index contract and deployment checks are in `docs/data/indexes.md`; verify query plans in the Mongoose compatibility spike and create required indexes before serving writes that depend on uniqueness.

| Collection | Index | Purpose |
|---|---|---|
| users | unique username; unique `emailClaimKeys` multikey; unique legacy loginIdentifier | Registration/email reservation race protection across current and pending email values; legacy field retained during transition |
| email_verification_tokens | unique tokenHash; userId + expiresAt | One-time email verification lookup |
| sessions | userId + expiresAt; unique tokenHash | Session lookup/revocation |
| password_reset_tokens | userId + expiresAt; unique tokenHash | One-time password reset and expiration lookup |
| artists | unique slug; stageName/name search indexes to validate search approach | Public profile and discovery |
| artist_follows | unique userId + artistId; artistId + createdAt | No duplicate follow; follower lookup |
| artist_manager_grants | artistId + userId + revokedAt; userId + revokedAt | Scoped authorization lookup |
| artist_proposals | status + createdAt; normalized proposed name | Admin queue and duplicate review |
| posts | artistId + status + createdAt desc; authorUserId + createdAt desc | Artist page and profile queries |
| comments | postId + status + createdAt; authorUserId + createdAt | Thread and user history |
| reactions | unique postId + userId + type; postId + type | Duplicate prevention and counts |
| polls | artistId + state + startsAt; artistId + endsAt | Artist page/status lookup |
| poll_votes | unique pollId + userId; pollId + optionKey | One vote and tally |
| poll_result_applications | unique pollId; status + updatedAt | Single application and recovery scan |
| artist_fandom_history | artistId + appliedAt desc | History |
| media_assets | unique storageKey; ownerId + state + createdAt | Upload completion and cleanup |
| notifications | recipientUserId + createdAt desc; recipientUserId + readAt + createdAt | Inbox and unread list |
| reports | status + createdAt; assignedModeratorId + status + createdAt; targetType + targetId + status | Admin/moderator queues and duplicate target lookup |
| audit_events | targetType + targetId + createdAt; actorUserId + createdAt; unique partial action=ADMIN_BOOTSTRAPPED | Audit investigation and one-time Admin bootstrap guard |

An account can sign in with username or verified email. Every submitted email is reserved uniquely, including pending/unverified addresses; an address becomes eligible for email login only after its one-time verification token is consumed. Existing email values without `emailVerifiedAt` are treated as unverified but still reserve the address. Username is required, normalized, and unique. Text search/no-diacritic behavior must be checked against the selected MongoDB deployment; MVP can begin with normalized prefix search if acceptable.

## 4. Data invariants not guaranteed by foreign keys

Service-level checks and tests must verify:

1. Every referenced User/Artist/Post/Poll/MediaAsset exists and is in an allowed state.
2. PollVote.pollId exists; optionKey belongs to that poll; option type matches poll type.
3. Only a currently following Fan can cast a vote; manager grant is active and scoped to the artist.
4. Post source type cannot be set by client; official post author has current manager/admin permission.
5. Media owner/scope, READY state, MIME and size are valid before attachment.
6. Proposal approval creates/links exactly one public Artist; duplicate candidates are reviewed, not auto-merged.
7. Result application is unique per poll and only applies an actual winning option after confirmation.
8. Deletes/hides preserve or explicitly retire dependent references; never silently cascade audit history.

## 5. Index and deployment notes

- MongoDB enforces unique compound indexes, but writes can fail during index creation if existing duplicates exist. Phase 4/6 must check clean seed data and surface duplicate-key as domain errors.
- Index ordering follows actual equality/sort/range query patterns. Do not add every candidate index by default.
- A compound unique index for pollId/userId is the final duplicate vote guard; route checks alone are insufficient.
- Mongoose `ref`/populate does not create foreign-key constraints. The app must perform reference validation and deletion strategy.
- For multi-document transaction tests use the approved one-node local replica set. Avoid requiring cloud Atlas in development.

### MVP validation limits

- Poll: 2–10 options; title ≤160 characters; description ≤3,000; option label ≤200; one image per image option.
- Fan post: at most 8 images; each uploaded image at most 10 MiB; MVP formats JPEG, PNG and WebP.
- Comment: ≤5,000 characters; post body: ≤10,000 characters.
- Limits are server-enforced configuration, not client-only checks. Final values can be tuned without changing the storage model.

## 6. Mongoose contract

The current model/field/enum/reference contract is in `mongoose-models.md`; index deployment rules are in `indexes.md`; migration policy is in `migrations.md`. The former `contract.prisma.draft` is retained only as a superseded historical artifact and must not be used to implement new persistence code. These documents are design specifications, not executable schemas; selected Mongoose/Nest/Node/Mongo runtime compatibility was verified in the isolated spike before Phase 4.

