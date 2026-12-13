# FanVerse — Schema evolution, concurrency và idempotency

**Phase:** 3 — Data & API  
**Trạng thái:** Thiết kế Phase 3 theo ADR-0006 được chấp nhận; compatibility spike hoàn tất trước Phase 4.

## 1. Phân loại atomicity theo nghiệp vụ

| Nghiệp vụ | Consistency boundary | Chiến lược |
|---|---|---|
| Cập nhật profile một document | Một document | Atomic update; dùng version để phát hiện ghi đè nếu có chỉnh sửa đồng thời. |
| Follow/unfollow | Một follow document + unique index | Insert/delete atomic; duplicate insert trả trạng thái đã follow. Không cần transaction. |
| Đăng ký user | User unique normalized identifier; session riêng | Tạo user trước, tạo session sau. Nếu tạo session lỗi, user login lại được. Unique index xử lý đăng ký đua; không cần transaction. |
| Đăng post | Một post document chứa bounded media refs | Kiểm tra media READY/owner rồi insert post atomic. Dọn object upload mồ côi bằng workflow retry được. |
| Reaction/comment | Mỗi thao tác ghi một document | Atomic insert/delete; unique index chặn reaction lặp. |
| Publish/edit poll | Poll và options trong cùng document | Conditional atomic update; khóa options khi bình chọn bắt đầu. Không cần transaction. |
| Cast vote | Poll tally update + PollVote insert | Cần multi-document transaction để tally và phiếu cùng commit/rollback; dùng Mongoose connection session và truyền session cho mọi thao tác. |
| Đọc kết quả live | Poll counters materialized từ ledger | Đọc counter trong Poll cho live UX; đối soát/kết quả chuẩn tính aggregation trên `poll_votes`. |
| Poll hết hạn theo lịch | Thời gian cố định trong Poll | Trạng thái hiển thị suy ra từ UTC; không cần cron để chuyển state. |
| Apply winning option | Artist update + application + audit (+ fandom history khi áp dụng) | Tạo application claim PENDING duy nhất theo pollId; Mongoose transaction đổi Artist/history/audit và PENDING → APPLIED cùng commit. Retry/resume cùng option; không cho option khác. |
| Duyệt proposal | Proposal + tạo/liên kết Artist | Transaction hoặc approvedArtistId/sourceProposalId idempotency và recovery. |
| Grant/revoke manager | Grant + audit event | Transaction hoặc ghi command intent trước, apply quyền idempotent rồi hoàn tất audit. |
| Moderation decision | Report + content/account state + audit | Transaction hoặc command workflow pending/completed, retry và reconcile. |
| Notification phát sinh | Domain write + notification write | Eventual, idempotent key theo recipient/type/source; lỗi notification không rollback post nếu policy cho phép. |
| Session login/logout/revoke | Một session document mỗi thao tác | Atomic create/update; logout idempotent; expiry kiểm tra server-side dù TTL cleanup trễ. |
| Password reset | Reset token + User password + sessions + audit | Token hash unique, expiresAt và consumedAt; một transaction xác thực/consume token, đổi password, revoke mọi session và ghi audit. Generic response không tiết lộ identity. |
| Password change | User password + current/other sessions + audit | Kiểm tra current password; transaction đổi hash, revoke sessions khác, xoay session hiện tại và ghi audit. |

## 2. Fan Voting: concurrency model

### 2.1 Dữ liệu và invariant

Poll có options bounded embedded, mỗi option chứa key, label/media reference, sortOrder và voteCount. Poll lưu totalVotes, state, startsAt/endsAt UTC và version. Mỗi phiếu là document riêng. `poll_votes` là source of truth bất biến; các counter trên Poll là materialized data, không phải ledger độc lập.

MongoDB indexes: unique pollId + userId; index pollId + optionKey. Vote insert và tally increment dùng cùng driver session transaction:

1. Lấy acceptedAt theo UTC từ server cho lần thử hiện tại.
2. Kiểm tra Poll đang PUBLISHED và startsAt ≤ acceptedAt < endsAt; optionKey tồn tại.
3. Kiểm tra voter đang follow artist.
4. Conditional update Poll với điều kiện poll vẫn PUBLISHED/trong thời gian; tăng voteCount option, totalVotes và version.
5. Insert PollVote với acceptedAt.
6. Commit; chỉ trả receipt sau commit. Tất cả model operations nhận cùng ClientSession.

Unique index là chốt chống vote lặp. Nếu hai request cùng user/poll tranh nhau, tối đa một transaction commit. Duplicate-key làm transaction abort nên tally increment cũng rollback. Hai vote đồng thời của nhiều fan ghi vào cùng Poll có thể gặp write conflict; retry transaction có giới hạn, tính lại acceptedAt và eligibility. Nếu retry đã qua endsAt thì từ chối vote.

Đổi lại, Poll document trở thành điểm ghi chung cho tất cả phiếu của poll đó. Đây là lựa chọn đơn giản để có live tally nhất quán cho MVP; cần đo tỷ lệ write conflict/retry khi test tải. Không thêm counter partitioning hoặc eventual tally trước khi có số liệu và quyết định sản phẩm.

Aggregation chuẩn trên ledger bắt đầu bằng `$match: { pollId }`, sau đó `$group` theo `optionKey` với `$sum: 1`; join counts trở lại embedded options trong Polls service để giữ cả option có 0 phiếu. `totalVotes` là tổng ledger hoặc tổng nhóm; tỷ lệ là `count / totalVotes`, bằng 0 khi chưa có vote. Kết quả hòa được trả nguyên trạng, không tự chọn winner. Pipeline/projection được giữ trong Polls repository và output được ánh xạ sang API DTO; không populate toàn bộ Vote documents để dựng kết quả.

### 2.2 Idempotency và retry

Vote dùng business key pollId + userId làm idempotency key tự nhiên:

- Lần đầu thành công: 201, trả receipt, optionKey, acceptedAt và totals.
- Retry cùng option sau timeout: đọc vote đã tồn tại, trả 200 cùng receipt; không tăng tally.
- Retry option khác: 409 VOTE_ALREADY_CAST; vote gốc không đổi.
- Duplicate-key: abort transaction; đọc vote hiện có ngoài transaction để phân biệt retry cùng lựa chọn với conflict.
- Không hiển thị thành công trước commit. Frontend khóa nút trong lúc gửi; sau timeout gọi GET my-vote trước khi cho phép hành động tiếp.
- GET poll my-vote khôi phục trạng thái sau refresh/network retry.
- Timestamp do server ghi; không tin thời gian client.

### 2.3 Poll end/cancel race — quyết định

Người đăng chọn startsAt và endsAt trong UI theo giờ Việt Nam (UTC+7); API nhận timestamp RFC3339 có offset và backend chuẩn hóa UTC. Quy tắc kỹ thuật cố định là khoảng nửa mở: startsAt ≤ acceptedAt < endsAt. Vote đúng startsAt được nhận; vote đúng endsAt bị từ chối. Người đăng quyết định độ dài/khoảng thời gian bằng hai mốc này; cách so sánh nhất quán cho toàn hệ thống.

Có thể chỉnh phương án và lịch trước khi poll bắt đầu. Khi poll mở, phương án và thời gian khóa. Poll tự chuyển sang trạng thái kết thúc theo endsAt UTC, không cần job đổi state. Không cho đóng sớm sau khi bình chọn mở. Manager/Admin có thể hủy poll trước startsAt; thao tác hủy là atomic update một Poll document và idempotent. Khi đã bắt đầu, không thể hủy hoặc đóng sớm trong MVP. Do đó hủy không tranh chấp với vote đang chạy.

### 2.4 Transaction retry policy

- Retry transient/write-conflict/unknown commit result theo MongoDB driver guidance, có giới hạn và jitter.
- Không retry validation errors, not-following, poll-closed hay duplicate vote như một vote mới.
- Nếu commit result không rõ, query unique pollId/userId. Có vote thì dựng lại receipt; không có thì client retry cùng use case.
- Dùng Mongoose session từ connection của chính app và truyền session vào mọi thao tác model/aggregation thuộc transaction; không trộn operation không gắn session. Không chạy `Promise.all` trên một session.
- MongoDB driver có thể gọi lại transaction callback khi gặp transient error; tính lại `acceptedAt` trong mỗi attempt, không tái dùng thời gian từ attempt đã thất bại.
- Telemetry chỉ log requestId/pollId/error category/retry count, không log token/session hoặc dữ liệu nhạy cảm.

## 3. Áp dụng kết quả poll

1. Authorize active Artist Manager/Admin của đúng artist; poll ended; option được xác nhận là winner; không có tie chưa xử lý.
2. Tạo hoặc đọc application claim `PENDING` với unique `pollId`, `optionKey` và actor. Nếu application tồn tại với option khác, trả 409; nếu `APPLIED` cùng option, trả kết quả đã ghi.
3. Transaction trên đúng Mongoose connection: đọc lại poll/winner và artist state; conditional update Artist; insert `ArtistFandomHistory` nếu là fandom; lưu `previousValue`/`appliedValue`, AuditEvent và chuyển application `PENDING → APPLIED`. Tất cả writes nhận cùng session.
4. Unique pollId là idempotency key. Hai request đồng thời tranh claim/transition thì chỉ một transaction được phép hoàn tất; request còn lại đọc application và trả kết quả đã lưu nếu cùng option.
5. Nếu transaction abort trước commit, các cập nhật Artist/history/audit không tồn tại; application claim giữ `PENDING`. Trả lỗi retryable, giữ nguyên option/claim. Lần POST lại cùng pollId+option tiếp tục; option khác vẫn 409. Không ghi `sourcePollId` mới lên Artist và không thêm field nghiệp vụ.
6. Nếu commit response không rõ, đọc `PollResultApplication` theo pollId: `APPLIED` cùng option nghĩa là thành công; `PENDING` nghĩa là có thể retry transaction an toàn. Sau crash, cùng POST là recovery path MVP; không cần queue/worker hoặc endpoint mới.
7. Chỉ trả 200/APPLIED sau khi profile, history (nếu fandom) và audit đã commit cùng application. Retry cùng option trả snapshot đã lưu.

Tên fandom hiện hành có thể nằm trên Artist để đọc nhanh; history là collection riêng. Avatar/cover tham chiếu media key/id, không copy binary vào MongoDB.

## 4. Schema evolution cho MongoDB + Mongoose

### Compatibility gate trước package install

Compatibility spike ran outside the application workspace, using Node 24.14.0, NestJS 12.6.3, `@nestjs/mongoose` 12.0.2, Mongoose 9.13.4, TypeScript 6.0.3 and MongoDB 7.0.2 Replica Set `rs0`. It verified ESM/CommonJS imports and TypeScript compile, Nest connection/model injection, vote and unique index behavior, duplicate handling, aggregation, transaction commit/abort, same-user concurrent vote and result-application replay in disposable databases. This was accepted before Phase 4. Full production schema, load behavior and migration runner remain outside the spike.

### Thay đổi tương thích ngược

1. Sửa contract và chạy công cụ đúng phiên bản đã duyệt để emit/validate.
2. Review migration plan/diff index/document validation; không apply tự động trên production.
3. Expand: thêm field optional hoặc giá trị do app tạo; reader chấp nhận document cũ.
4. Backfill theo batch/checkpoint/idempotency, log tiến độ và số document còn thiếu.
5. Chuyển writer rồi reader; xác minh coverage.
6. Tighten validator hoặc bỏ field cũ ở release sau, sau khi code cũ ngừng đọc/ghi và backup/restore đã được kiểm tra.
7. Trước unique index: scan duplicate/null/missing, sửa có audit, tạo index, rồi mới dựa vào uniqueness.
8. Rename/type break: dual-read/write có thời hạn, backfill, chuyển reader, remove field cũ trong release sau.

### Mongo-specific cautions

- MongoDB schema changes không phải transactional SQL migrations; Mongoose không tự sinh migration/backfill. Migration nhiều bước có thể dừng giữa chừng; script phải resumable/idempotent.
- Index create/drop và MongoDB `$jsonSchema` validator là release operations được review, không chạy ngầm từ request/startup; quy tắc nằm trong `docs/data/indexes.md` và `docs/data/migrations.md`.
- Validator mới không tự backfill document cũ; xử lý missing khác null.
- Không drop/rename field hoặc unique index trong rollout khi code cũ còn đọc/ghi.
- Production change cần backup, plan review, rollback/recovery strategy, duplicate scan.
- Ghi workflow/version-specific vào ADR sau compatibility spike và approval.

## 5. Tiêu chí nghiệm thu Phase 3

- Mỗi collection có owner, keys, references, embed/reference rationale và retention note.
- ObjectId mapping và unique indexes rõ cho login identifier, follow, vote, reaction và apply-result.
- Mongoose model specification bao quát các collection/fields/enums đã duyệt; không phải executable schema trước compatibility spike.
- OpenAPI draft mô tả auth, errors, pagination, MVP routes và Fan Voting.
- Vote đua cùng user không thể tăng tally hai lần; retry cùng option trả receipt, option khác trả 409.
- Apply-result có unique pollId, retry cùng option idempotent và transaction failure không để partial Artist/history/audit writes.
- Transaction rollback không để tally/vote lệch; UTC+7/UTC nhất quán.
- Multi-document transaction và single-document atomic/recovery paths được phân loại.
- Schema evolution có expand/backfill/contract, precheck unique index, database validator rollout và version caveat.
- Không cài application dependencies, không tạo application source, không chuyển Phase 4.

