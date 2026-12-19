# FanVerse — Kiến trúc hệ thống

**Phase:** 2 — Architecture accepted; 3 — Data & API accepted; 4 — Foundation implemented, awaiting user acceptance  
**Trạng thái:** Mongoose compatibility spike đã được chấp nhận; frontend/backend foundation đã triển khai và kiểm tra theo tiêu chí Phase 4.  
**Phạm vi tài liệu:** Kiến trúc ứng dụng, module, ranh giới tin cậy, dữ liệu, API, auth, media, logging và chạy local. Source foundation nằm trong `apps/api` và `apps/web`; Phase 4 không tạo tài nguyên hạ tầng cloud.

## 1. Quyết định đầu vào

- Frontend: React + TypeScript + Vite + Tailwind CSS.
- Backend: Node.js + NestJS, REST API, Modular Monolith.
- Data: MongoDB + Mongoose với `@nestjs/mongoose`, theo ADR-0006; spike độc lập đã xác nhận Node 24.14.0, NestJS 12.6.3, `@nestjs/mongoose` 12.0.2, Mongoose 9.13.4 và MongoDB 7.0.2/Replica Set `rs0`.
- Redis chỉ khi có use case; Socket.IO sau MVP.
- Media qua S3-compatible storage abstraction.
- MVP ưu tiên khám phá nghệ sĩ, trang nghệ sĩ, feed, post, follow, Fan Voting, notifications cơ bản và moderation/Admin.

## 2. Sơ đồ hệ thống

~~~mermaid
flowchart LR
    Browser[Web browser<br/>React SPA] -->|HTTPS / JSON REST| API[NestJS API<br/>Modular Monolith]
    Browser -->|Signed upload URL| S3[S3-compatible object storage]
    API --> Mongo[(MongoDB)]
    API -->|Create / verify upload| S3
    API -.-> Redis[(Redis, optional later)]
    API -.-> Socket[Socket.IO, post-MVP]
    Admin[Admin / Moderator browser] -->|Role-guarded REST| API
~~~

Vite phục vụ frontend trong development/build; API giữ quyền nghiệp vụ. Browser không kết nối MongoDB, không nhận secret storage, và không tự quyết định role/source/status. Upload dùng URL ký ngắn hạn; metadata và quyền do API kiểm soát.

Luồng signed-upload trong sơ đồ là adapter cho upload ảnh thực tế. Ban đầu Fake Storage phục vụ UI/luồng nghiệp vụ mà không cần file thật; khi bật upload ảnh, local adapter chuyển sang MinIO.

## 3. Backend module boundary

| Module | Trách nhiệm / dữ liệu sở hữu |
|---|---|
| Auth & Sessions | Đăng ký, credentials, phiên, logout và khôi phục credential |
| Users | Hồ sơ và trạng thái user |
| Artists | Hồ sơ, xuất bản, verification, manager grants, proposal và quyết định duyệt |
| Follows | Quan hệ user–artist và eligibility check |
| Posts | Bài fan/chính thức, media attachment, visibility/status |
| Engagement | Comment, reaction và report target references |
| Feed | Query feed theo artist follow, phân trang; không sở hữu post |
| Polls | Poll, embedded options, vote, tally và apply-result request |
| Notifications | In-app notification và read state |
| Moderation | Report, decision, content/account action |
| Admin | Back-office orchestration; gọi application services, không bypass domain |
| Media | Upload intent/completion, object metadata, validation/quarantine/delete |
| Audit | Nhật ký append-only cho hành động nhạy cảm |

**Quy tắc phụ thuộc:** Controller parse/validate DTO, xác định principal rồi gọi application service. Module không truy cập collection module khác tùy tiện; đọc chéo qua service/query port có ownership rõ. Authorization nằm ở backend. Không dựng broker/microservices trong MVP.

## 4. Ranh giới và luồng dữ liệu

~~~mermaid
flowchart TB
    subgraph Web[React Web]
      Pages[Pages and route guards]
      UI[Shared UI and forms]
      Client[Typed REST client]
      Pages --> UI
      Pages --> Client
    end
    subgraph Backend[NestJS Modular Monolith]
      Controllers[Versioned controllers]
      Guards[Auth, role and scope guards]
      Services[Use-case services]
      Domain[Domain policies]
      Repos[Repository ports and adapters]
      Infra[Mongoose/MongoDB, storage, logger]
      Controllers --> Guards --> Services
      Services --> Domain
      Services --> Repos
      Repos --> Infra
    end
    Client --> Controllers
    Infra --> DB[(MongoDB)]
    Infra --> Store[(S3-compatible storage)]
~~~

### 4.1 Data access với Mongoose

- Root application đăng ký một `MongooseModule.forRootAsync` connection qua config provider. URI, credentials, database name, timeout và pool settings đến từ environment/secret provider; không hard-code trong module.
- Mỗi domain module sở hữu schema/model của collection mình, đăng ký qua `MongooseModule.forFeature`. Chỉ export application services/query ports; không export raw Model cho module khác.
- Repository/data-access layer inject Model/Connection. Application service điều phối nghiệp vụ và gọi repository. Controller chỉ validate DTO, resolve principal, gọi application service và map response; tuyệt đối không inject Model/Connection/collection.
- Cross-module read/write đi qua application service/query port có owner rõ. Không dùng `populate()` ngầm để xuyên module; repository khai báo query, projection và giới hạn populate cần thiết.
- Model đặt `collection` tường minh; `strict: true`, `strictQuery: true`, `versionKey: false` (Poll dùng field `version` đã có), timestamp theo contract. Production tắt `autoIndex`, `autoCreate`; không `syncIndexes()` tự động.
- Chỉ bật `populate()` cho read cần document tham chiếu, giới hạn path/projection/độ sâu, và không dùng nó như integrity check hoặc thay thế authorization. Aggregation đặt trong repository sở hữu collection, trả projection/DTO có kiểu và kiểm thử riêng.
- Transaction tạo session từ đúng Mongoose connection; ưu tiên `Connection#transaction()` hoặc `ClientSession#withTransaction()` theo use case, truyền session tường minh vào mọi query/write. Không chạy song song `Promise.all` trong cùng transaction callback. Chỉ dùng transaction cho consistency nhiều document; write một document dùng conditional atomic update.
- Release operation tạo index đã duyệt trước deploy. Trước `app.listen()`, startup preflight đọc `listIndexes()` và so khớp tên/key order/unique/options với manifest; thiếu hoặc sai required index thì process không nhận request. `waitForModelInit` chỉ là model-init gate, không thay bước index preflight khi `autoIndex:false`.

Quy ước chi tiết từng schema, references và field xem `docs/data/mongoose-models.md`; index manifest xem `docs/data/indexes.md`; thay đổi cấu trúc xem `docs/data/migrations.md`.

## 5. Luồng Fan Voting và dữ liệu

~~~mermaid
sequenceDiagram
    actor Fan
    participant Web
    participant API
    participant Polls
    participant DB as MongoDB
    Fan->>Web: Chọn option và xác nhận
    Web->>API: POST vote (pollId, optionKey)
    API->>Polls: Principal đã xác thực + command
    Polls->>Polls: Kiểm tra poll mở, follow, option
    Polls->>DB: Insert PollVote
    DB-->>Polls: Unique index pollId + userId
    Polls-->>API: Accepted hoặc already voted
    API-->>Web: Receipt + current totals
    Web-->>Fan: Phiếu đã ghi; không thể đổi
~~~

- Unique compound index trên pollId + userId chặn vote đôi. Duplicate-key trả lỗi nghiệp vụ ổn định (409), không retry tạo vote.
- Service kiểm tra identity, follow, thời gian và option thuộc poll. Không tin userId, eligibility, vote count hay thời gian do client gửi.
- `poll_votes` là ledger/nguồn sự thật; `Poll.totalVotes` và `PollOption.voteCount` là materialized counters cho live read, được tăng cùng insert vote trong transaction. Aggregation trên ledger dùng đối soát/kết quả chuẩn và phục hồi.
- Thời gian lưu/so sánh UTC; UI manager hiển thị UTC+7; vote được chấp nhận khi `startsAt ≤ acceptedAt < endsAt`.
- Đề xuất embed options trong Poll và khóa sau khi bắt đầu; vote để collection riêng.
- Áp dụng phương án thắng cần cập nhật Artist, application/history và AuditEvent. Mongoose connection session bao trọn các thao tác; unique `pollId` + conditional state update đảm bảo idempotency. Transaction yêu cầu Replica Set. Lỗi transaction không để partial business writes; retry/unknown commit được giải quyết bằng truy vấn business key và cùng option.

## 6. MongoDB document strategy

- Dùng ObjectId cho _id và reference. MongoDB không có foreign keys; service kiểm tra reference, ownership và trạng thái.
- Embed dữ liệu nhỏ được đọc/cập nhật cùng aggregate, ví dụ poll options nếu giới hạn kích thước hợp lý. Tách votes, posts, comments, follows, notifications do tăng độc lập và cần index/query riêng.
- Mỗi collection có module sở hữu; index theo manifest/query thực tế, unique cho định danh và nghiệp vụ. References/populate không tạo foreign key; service kiểm tra existence, scope và state.
- Chặn orphan references trong use case xóa/ẩn; ưu tiên moderation status/soft-delete. Chốt retention trước MVP.
- Schema evolution có kế hoạch chuyển đổi và tương thích đọc/ghi; BSON linh hoạt không thay validation.
- Backup/restore, index checks và TTL thuộc release prep. Không dùng TTL cho audit, vote hay kết quả cần lưu.

## 7. Auth, session và authorization

- Đề xuất web/API cùng site khi deploy production. Dùng opaque session ID trong cookie HttpOnly, Secure, SameSite=Lax; không lưu bearer token trong localStorage.
- Session collection lưu hash session secret, userId, csrfTokenHash, createdAt, lastSeenAt, idle expiresAt, absoluteExpiresAt, revokedAt và metadata tối thiểu. Cookie chứa secret ngẫu nhiên; chỉ hash lưu server-side. Logout/revoke vô hiệu session; password reset/lock account thu hồi mọi phiên. Password reset token riêng được hash, có hạn và tiêu thụ một lần trong cùng transaction đổi password/revoke sessions/audit.
- Dùng synchronizer CSRF token ngẫu nhiên gắn với session: trả token trong response login hoặc endpoint lấy lại sau refresh, frontend giữ trong memory và gửi X-CSRF-Token cho mutation. Backend so token constant-time, kiểm tra Origin exact match allowlist, và áp dụng CORS allowlist cụ thể; không dùng wildcard credentials.
- Password hash dùng scrypt qua `node:crypto`; đổi password cần xác thực password hiện tại, thu hồi session khác và xoay session hiện tại. Reset không tiết lộ account tồn tại; email chỉ dùng adapter giả cục bộ ở development, không log token hay gửi email thật.
- Authorization: authentication → role/scope policy → ownership/domain policy. Manager grant còn hiệu lực và đúng artist. Admin action/role grant phải audit.
- Admin đầu tiên được bootstrap bằng CLI riêng, không có public role registration hoặc mật khẩu mặc định; điều kiện và audit được ghi theo ADR-0007.
- Rate limit login/register/reset/report/vote/upload. Single instance có thể dùng limiter cục bộ; trước scale ngang cần shared limiter như Redis hoặc tương đương.

## 8. REST API conventions

- Base path /api/v1; JSON UTF-8; route admin tách rõ.
- Backend DTO validation: whitelist, reject unknown fields trên mutation nhạy cảm, giới hạn length/size/page.
- Auth state lấy từ guard; body không được chọn authorUserId, source type, role, status, createdAt hay vote totals.
- Cursor pagination cho feed/posts/notifications; giới hạn page size server-side.
- Follow PUT/DELETE idempotent; reaction unique; vote single insert + unique index; upload completion kiểm tra state.
- Error response đề xuất: status, code, title, detail, requestId, fieldErrors tùy chọn. Mapping: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found/concealed theo policy, 409 conflict/already voted, 413 too large, 429 rate limited, 5xx unexpected.
- Không trả stack trace/secret/PII. Nodemailer gửi email qua SMTP cấu hình bằng environment; Development không có SMTP ghi link vào hộp thư giả, Production yêu cầu SMTP.

## 9. Error, logging và audit

- Global exception filter đổi lỗi framework/domain thành error contract thống nhất; lỗi bất ngờ ghi server-side, trả message tổng quát.
- Request ID sinh tại edge/API và trả trong response, truyền vào structured logs.
- Log JSON gồm UTC timestamp, level, requestId, route template, duration, status, module và actor ID nội bộ khi cần. Không log password, cookie, token, signed URL, body nhạy cảm hoặc nội dung riêng tư đầy đủ.
- Audit append-only: actor, action, target type/id, UTC time, outcome, reason/correlation ID. Ghi role grant/revoke, artist approval/verification, moderation, poll lifecycle và result application.
- Liveness không gọi dependency; readiness kiểm tra MongoDB. Storage lỗi không làm fail toàn app nếu chỉ upload tạm unavailable; endpoint upload phản ánh dependency error.
- Metrics/tracing nâng cao không bắt buộc MVP; log schema có thể mở rộng OpenTelemetry.

## 10. Upload media

1. Client xin upload intent từ API với mục đích, kích thước dự kiến và MIME.
2. API xác thực user/quyền artist, hạn mức, loại/dung lượng; tạo key ngẫu nhiên và URL ký ngắn hạn tới private bucket.
3. Client upload; gọi completion. Backend xác nhận object tồn tại, kích thước và MIME thực, tạo metadata, đánh dấu pending/ready theo validation.
4. Chỉ media ready mới đính vào post/poll/profile. Lỗi được retry an toàn; dọn object mồ côi theo job.
5. MVP chỉ bật image formats được chốt Phase 3; không audio/video nếu chưa được duyệt. Không lưu binary trong MongoDB.
6. Ban đầu local dùng Fake Storage; khi bắt đầu upload ảnh thật chuyển adapter sang MinIO local. Production bucket, scanning, CDN và retention chốt theo rights/security; không provision trong phase này.

## 11. Local development và deployment

- Monorepo gồm apps/web và apps/api trong Phase 4; packages/contracts chỉ thêm khi cần cho hợp đồng API.
- MongoDB Replica Set một node `rs0` đã được xác nhận chạy local để hỗ trợ transaction tests. Môi trường hiện tại là Windows 11 26H2 (build 26300.10253, x64), MongoDB Server 7.0.2 trên port 27017; registry `ProductName` còn nhãn cũ Windows 10 nhưng build/version metadata nhận diện Windows 11. Dùng database ứng dụng development riêng; không reconfigure service/data hiện có.
- Fake Storage là lựa chọn đầu tiên; MinIO local được bật khi triển khai upload ảnh thực tế. README hướng dẫn phụ thuộc và lệnh chạy ở Phase 4.
- .env.example có tên biến và giá trị giả; không commit credentials hoặc secret.
- Production topology, provider, DNS/TLS, CI/CD, backup, scaling và chi phí thuộc Phase 7–8, cần xác nhận riêng.

## 12. Rủi ro và quyết định cần review

| Chủ đề | Trade-off / cách xử lý |
|---|---|
| Mongoose + MongoDB | Được chọn trong ADR-0006 để thay Prisma connector Early Access/RC. Spike đã xác nhận kết nối NestJS, ESM/CJS, transaction/rollback, unique index và vote concurrency trên DB dùng một lần. Schema validation và populate không thay DTO/domain validation hoặc FK; session phải đi qua mọi write transaction. |
| Reference integrity | Không có FK; dùng service checks, unique indexes, audit và integrity tests. |
| Feed query | Follow fan-out query có thể đắt; cursor pagination/index; đo trước denormalize hoặc queue. |
| Live tally | Aggregation có thể tốn tài nguyên khi poll lớn; index pollId/optionKey, đo trước counter cache. |
| Media rights/security | Signed URL không bảo đảm file an toàn/quyền sử dụng; private storage, validate, rights metadata, moderation/takedown. |
| Rate limit | In-memory không dùng chung replicas; Redis/shared limiter trước scale ngang. |
| Apply result | Artist + history là nhiều document; Mongoose session transaction trên replica set, retry bằng unique pollId và cùng option. |

### Lựa chọn đã được người dùng duyệt

1. Dùng MongoDB + Mongoose (`@nestjs/mongoose`); giữ MongoDB, NestJS và Modular Monolith. Compatibility spike độc lập đã hoàn tất và được người dùng chấp nhận trước Phase 4; exact versions/results được ghi trong Phase 4 handoff.
2. Dùng MongoDB Replica Set một node local để kiểm thử transaction.
3. Dùng server-managed session, cookie HttpOnly/Secure/SameSite=Lax; ưu tiên web/API cùng site; bắt buộc CSRF protection, kiểm tra Origin, CORS allowlist, expiration và revocation.
4. Dùng MediaStorage abstraction; Fake Storage đầu tiên, MinIO local khi upload ảnh thật. Chưa provision storage cloud production.

### Quy tắc Data & API đã chốt

- Người đăng chọn startsAt/endsAt theo giờ Việt Nam. Backend chuẩn hóa UTC; khoảng nhận vote là startsAt ≤ acceptedAt < endsAt. Lịch/options chỉnh được trước lúc bắt đầu, khóa sau đó.
- Poll chỉ hủy được trước startsAt; không đóng sớm/hủy sau khi vote đã mở.
- Mongoose compatibility spike đã chạy trong thư mục tạm và database riêng trước khi cài package vào application workspace; không thay đổi instance/database hiện có.

## 13. Definition of Done Phase 2

- Module boundary/dependency rõ; không microservices.
- Diagram thể hiện browser, API, MongoDB, media và optional services.
- Auth/session, authorization, API/error, logging/audit, upload/local có đề xuất.
- Trade-off MongoDB/Mongoose, no-FK, index gate và transaction/replica set được nêu rõ.
- Không có cloud resource, secret, code ứng dụng hay thay đổi ngoài phạm vi.
- Hợp đồng Mongoose, index manifest, migration policy và quy tắc nghiệp vụ có owner; không cài package trước khi compatibility spike và quyết định môi trường được duyệt.

