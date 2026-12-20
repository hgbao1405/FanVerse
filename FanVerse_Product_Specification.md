# FanVerse — Đặc tả sản phẩm và kế hoạch triển khai

**Phiên bản:** 1.6 (cập nhật quyết định Mongoose và Data & API Phase 3 ngày 13/12/2026)  
**Trạng thái:** Đặc tả nền/UX và kiến trúc Modular Monolith đã duyệt; data access đã chuyển sang Mongoose theo quyết định mới, tài liệu Phase 3 cập nhật chờ review; repository chưa có mã ứng dụng.  
**Mục đích:** Tài liệu đầu vào cho thiết kế UX, kiến trúc và triển khai theo từng phase. Đây không phải yêu cầu xây toàn bộ sản phẩm trong một lượt.

## 1. Trạng thái repository và phạm vi lượt này

Phase 0 ghi nhận thư mục ban đầu chưa có ứng dụng, README, cấu hình, test hoặc Git repository. Hiện workspace có tài liệu sản phẩm/UX/kiến trúc/data; chưa có mã ứng dụng hay dependency trong workspace. Người dùng đã thay quyết định ORM từ Prisma sang Mongoose; compatibility spike Node/Nest/Mongoose/MongoDB vẫn cần thực hiện trước Foundation.

## 2. Tầm nhìn, nguyên tắc và phạm vi

FanVerse là mạng xã hội dành cho fan nghệ sĩ Việt Nam, tổ chức trải nghiệm quanh trang riêng của từng nghệ sĩ. Sản phẩm ưu tiên theo dõi nghệ sĩ, khám phá và tương tác với nội dung, đồng thời cho phép fan tham gia các cuộc bình chọn do nghệ sĩ hoặc đại diện đủ quyền tổ chức.

Nguyên tắc: artist-centric, fan-first, trust & safety, tôn trọng bản quyền, MVP-first. Không dùng thông tin nghệ sĩ, lịch diễn, hình ảnh, video, âm nhạc hoặc nội dung có bản quyền như dữ liệu thật nếu chưa có nguồn/quyền phù hợp. Dữ liệu mẫu phải được gắn nhãn rõ.

### MVP / Version 1.0

- Đăng ký, đăng nhập, đăng xuất, hồ sơ người dùng.
- Danh sách, tìm kiếm, hồ sơ nghệ sĩ, trạng thái xác minh; đề xuất trang nghệ sĩ và quy trình Admin duyệt.
- Theo dõi/bỏ theo dõi nghệ sĩ.
- Bài viết văn bản và ảnh, bình luận, thích; phân biệt rõ bài chính thức và bài fan.
- Feed từ nghệ sĩ đang theo dõi, có phân trang.
- Thông báo trong ứng dụng cơ bản.
- Báo cáo và trang quản trị tối thiểu cho nghệ sĩ, bài viết, báo cáo và đề xuất nghệ sĩ.
- Fan Voting cho ảnh đại diện, ảnh bìa và tên fandom theo đặc tả tại Mục 7.
- Phân quyền phía server, validation, rate limit và logging cơ bản.

### Ngoài MVP

Cộng đồng thảo luận độc lập, chat/realtime, sự kiện và lịch diễn có dữ liệu vận hành, đăng ký sự kiện, livestream, đề xuất nội dung phức tạp và microservices. Trang nghệ sĩ có thể dành sẵn mục/tab Âm nhạc, Hình ảnh, Video, Sự kiện; trong MVP chỉ hiển thị nội dung hợp lệ đã có hoặc trạng thái trống, không tự tạo dữ liệu hay triển khai một hệ quản lý sự kiện/media độc lập.

## 3. Vai trò và phân quyền

| Vai trò | Quyền chính |
|---|---|
| Khách | Xem nội dung công khai; không đăng, bình luận, reaction, follow hay vote. |
| Fan/User | Quản lý hồ sơ; follow nghệ sĩ; tạo bài fan, bình luận, reaction, báo cáo; vote khi đủ điều kiện. |
| Moderator | Xem/xử lý báo cáo được phân công; ẩn/gỡ nội dung theo chính sách và ghi nhận kết quả. |
| Artist Manager | Người đại diện/nghệ sĩ đã được cấp quyền trên trang cụ thể; quản lý hồ sơ/nội dung chính thức và tạo poll trong phạm vi được cấp. |
| Admin | Quản lý user, nghệ sĩ, đề xuất, xác minh, nội dung, báo cáo, cấp/thu hồi quyền và cấu hình. Thao tác nhạy cảm được audit log. |

Role checks luôn chạy ở backend. Quyền Artist Manager gắn với nghệ sĩ cụ thể, có người cấp, thời điểm cấp/thu hồi; không cấp chỉ dựa trên tự khai. Người tạo nội dung chính thức phải là Artist Manager còn hiệu lực hoặc Admin. Fan không thể gắn nhãn nội dung của mình là chính thức bằng cách gửi dữ liệu từ client.

## 4. Trang nghệ sĩ, nội dung và đề xuất trang

Trang nghệ sĩ là trung tâm, gồm Tổng quan, Bài viết, Âm nhạc, Hình ảnh, Video, Sự kiện và khu vực bình chọn. Hồ sơ gồm tên/nghệ danh, slug, ảnh đại diện, ảnh bìa, tiểu sử, thể loại, liên kết chính thức, trạng thái xác minh và nội dung liên quan. Ảnh/media phải qua giới hạn định dạng/dung lượng và lưu nguồn/quyền sử dụng khi phù hợp.

### Bài viết

- Mọi bài có tác giả, thời gian tạo/cập nhật, trạng thái, phạm vi hiển thị và nguồn đăng.
- Bài do fan tạo liên quan nghệ sĩ hiển thị nhãn **Fan chia sẻ**; không trình bày như phát ngôn/thông báo chính thức.
- Bài chính thức có nhãn **Chính thức**, chỉ được tạo bởi Artist Manager hợp lệ hoặc Admin và được backend xác thực.
- Chủ bài hoặc vai trò có quyền mới sửa/xóa. Bình luận và reaction có kiểm tra quyền tương tự.
- MVP hỗ trợ văn bản và ảnh theo giới hạn cấu hình. Feed và danh sách phân trang.

### Tạo trang nghệ sĩ

Admin có thể tạo trang trực tiếp. Người dùng có thể gửi đề xuất; đề xuất không được công khai như Artist trước khi duyệt. Trạng thái: `PENDING`, `APPROVED`, `REJECTED`. Admin ghi người xử lý, thời gian và kết quả/lý do. Khi gửi và khi duyệt cần kiểm tra trùng theo tên/nghệ danh/slug và hiển thị ứng viên tương tự để Admin xem xét; so khớp tên không tự động thay thế quyết định của Admin. Duyệt tạo hoặc liên kết trang nghệ sĩ hợp lệ; từ chối lưu trạng thái và thông tin xử lý.

## 5. Luồng người dùng chính

1. **Khám phá:** Khách hoặc fan xem danh sách nghệ sĩ đã xuất bản, tìm theo tên/nghệ danh (hỗ trợ tìm không dấu nếu phù hợp), mở trang nghệ sĩ và thấy trạng thái xác minh.
2. **Theo dõi:** Fan đăng nhập, follow/bỏ follow; quan hệ duy nhất theo cặp user–artist. Follow artist là điều kiện vote.
3. **Đăng và tương tác:** Fan đăng bài gắn nghệ sĩ, thấy nhãn Fan chia sẻ; Artist Manager đăng nội dung chính thức; user bình luận/thích; chủ bài xóa/sửa trong phạm vi quyền.
4. **Bảng tin:** Fan xem bài từ nghệ sĩ đang theo dõi, phân trang, có loading/empty/error và nội dung được phân biệt theo nguồn.
5. **Đề xuất nghệ sĩ:** User gửi đề xuất; Admin xem trùng lặp, duyệt/từ chối; user/Admin có trạng thái xử lý phù hợp.
6. **Fan Voting:** Artist Manager tạo poll nháp, chọn loại, tiêu đề/mô tả, phương án và thời gian; publish poll; fan đăng nhập và follow nghệ sĩ để xem đủ điều kiện vote; backend chặn phiếu lặp và phiếu ngoài thời gian; khi poll đóng, kết quả được tổng hợp; nghệ sĩ/đại diện xác nhận riêng nếu muốn áp dụng phương án thắng.
7. **Báo cáo:** User chọn đối tượng và lý do; Moderator/Admin xử lý, cập nhật trạng thái, kết quả và audit trail.

## 6. Yêu cầu chức năng và tiêu chí nghiệm thu

### Auth và hồ sơ (USR)

- Đăng ký username duy nhất (3–30 ký tự chữ/số/`_`); đăng nhập bằng username hoặc email đã xác minh. Username được tách khỏi tên hiển thị công khai và chỉnh sửa độc lập.
- Email bắt buộc khi đăng ký và phải được xác minh bằng token một lần có hạn trước khi đăng nhập. Email đã xác minh được dùng để đăng nhập hoặc khôi phục tài khoản; người dùng có thể gửi lại xác minh bằng username. Tài khoản cũ chưa có email có thể bổ sung trong trang Quản lý email và nhận cảnh báo rõ ràng khi chưa cấu hình.
- Người dùng đã đăng nhập có thể đổi mật khẩu sau khi xác thực mật khẩu hiện tại.
- Mật khẩu phải có ít nhất 8 ký tự; giới hạn tối đa 256 ký tự.
- Khôi phục mật khẩu dùng token một lần, lưu dạng hash, có thời hạn; phản hồi không tiết lộ tài khoản/email có tồn tại. Nodemailer gửi qua SMTP khi được cấu hình; development không có SMTP dùng hộp thư giả cục bộ.
- Admin đầu tiên chỉ được tạo bằng CLI bootstrap có điều kiện và audit; không có public Admin registration hay mật khẩu mặc định.
- Xem/cập nhật tên hiển thị, ảnh đại diện, mô tả; đổi/khôi phục mật khẩu theo luồng không tiết lộ mật khẩu/token.
- **Nghiệm thu:** lỗi đầu vào/trùng được báo rõ; mật khẩu không lưu dạng rõ; endpoint riêng tư từ chối user không xác thực; quyền không chỉ được thực thi bằng ẩn nút UI.

### Nghệ sĩ và follow (ART)

- Danh sách chỉ gồm nghệ sĩ đã xuất bản, phân trang; tìm theo tên/nghệ danh.
- Trang có thông tin, liên kết, nhãn xác minh và các khu vực nội dung.
- Follow/unfollow duy nhất cho mỗi cặp user–artist; Admin duyệt đề xuất trước công khai.
- **Nghiệm thu:** khách không tạo follow; request lặp không tạo quan hệ trùng; trang pending/rejected không xuất hiện công khai; chỉ Admin quyết định duyệt; trùng lặp được cảnh báo và ghi nhận xử lý.

### Bài viết, feed, bình luận, reaction (FED)

- Tạo bài văn bản/ảnh theo giới hạn; nhãn nguồn chính thức/fan đúng với quyền server.
- Sửa/xóa theo quyền; bình luận; thích/bỏ thích không tạo reaction trùng; feed theo nghệ sĩ đang follow và phân trang.
- **Nghiệm thu:** giả mạo trường `official` từ client không cấp quyền; người không phải chủ/Moderator/Admin không sửa hoặc xóa; một user chỉ có một reaction cùng loại theo quy tắc; feed có trạng thái rỗng/lỗi/loading và chỉ trả dữ liệu được phép xem.

### Thông báo (NTF)

- Thông báo trong ứng dụng cho bài mới từ nghệ sĩ theo dõi và phản hồi liên quan; có đọc/chưa đọc và phân trang.
- **Nghiệm thu:** chỉ người nhận được xem/cập nhật trạng thái; đánh dấu đã đọc có hiệu lực bền vững. Realtime để sau.

### Moderation/Admin (ADM)

- Báo cáo bài, bình luận, hồ sơ/tài khoản; lưu lý do, người xử lý, thời điểm, kết quả.
- Quản lý nghệ sĩ/đề xuất, nội dung và báo cáo ở mức tối thiểu; hạn chế spam/rate limit; khóa tài khoản theo quyền.
- **Nghiệm thu:** user chỉ xem báo cáo của mình ở mức trạng thái phù hợp; chỉ vai trò được phân công xử lý; thao tác nhạy cảm có audit record.

### Fan Voting (VOT)

- Ba loại poll: chọn ảnh đại diện, chọn ảnh bìa, chọn tên fandom.
- Chỉ Artist Manager có quyền còn hiệu lực của artist hoặc Admin tạo/quản lý poll. Poll có tiêu đề, mô tả, loại, thời gian mở/đóng, trạng thái, phương án và người tạo.
- Phương án ảnh chứa một tham chiếu media ảnh đã upload hợp lệ; phương án fandom là chuỗi văn bản đã validate. Không sửa/xóa/thêm phương án hoặc thời gian khi poll đã bắt đầu.
- Người đăng chọn startsAt và endsAt theo UTC+7; backend chuẩn hóa UTC. Vote hợp lệ khi startsAt ≤ acceptedAt < endsAt: đúng startsAt được nhận, đúng endsAt không được nhận. Poll chỉ hủy trước startsAt; không đóng sớm sau khi bình chọn bắt đầu.
- Fan phải đăng nhập và đang follow nghệ sĩ tại thời điểm vote. Mỗi tài khoản chỉ được xác nhận một phiếu trong một poll; không được đổi/rút phiếu sau xác nhận. Backend và database phải chặn phiếu lặp.
- Giới hạn MVP: poll có 2–10 phương án, tiêu đề tối đa 160 ký tự, mô tả 3.000 ký tự, nhãn phương án 200 ký tự; một ảnh cho mỗi option ảnh. Ảnh JPEG/PNG/WebP tối đa 10 MiB/file; bài fan tối đa 8 ảnh. Giới hạn được cấu hình phía server.
- Trong thời gian poll mở, hiển thị số phiếu và tỷ lệ của từng phương án. Trạng thái: Sắp diễn ra, Đang diễn ra, Đã kết thúc. Khi kết thúc, kết quả cuối cùng vẫn được lưu và xem lại.
- Hòa phiếu không tự động chọn người thắng. Artist Manager có thể chủ động tạo vòng phụ liên kết poll trước; đây là poll mới và tuân thủ cùng điều kiện. Kết quả poll được lưu để xem lại.
- Phương án thắng không tự đổi ảnh hoặc tên fandom. Artist Manager xác nhận áp dụng bằng hành động riêng; lưu actor, thời điểm, poll/option nguồn và giá trị cũ/mới trong lịch sử. Với MVP, thay đổi này cập nhật Artist.avatar/cover hoặc ArtistFandom sau xác nhận hợp lệ.
- **Nghiệm thu:** user chưa đăng nhập hoặc không follow không vote được; phiếu lặp/bị đổi bị chặn ở cả API và unique constraint database; vote trước/sau thời gian bị từ chối; poll đang chạy không sửa phương án; poll hết hạn chuyển kết quả sang trạng thái kết thúc; phiếu và tỷ lệ hiển thị trong lúc poll mở; poll hòa không tự áp dụng; chỉ người có quyền xác nhận áp dụng kết quả; lịch sử poll/kết quả và thay đổi chính thức truy vấn được.

## 7. API REST dự kiến

Đây là hợp đồng mức sản phẩm để làm đầu vào Phase 2–3; tên route/DTO/versioning sẽ được chốt trong thiết kế API. Endpoint riêng tư yêu cầu authentication và authorization server-side; response lỗi thống nhất; danh sách dùng pagination.

| Nhóm | Endpoint dự kiến | Quyền / mục đích |
|---|---|---|
| Auth | `POST /api/v1/auth/register`, `/login`, `/logout`, `/password/forgot`, `/password/reset` | Tạo phiên, kết thúc phiên và khôi phục an toàn. |
| User | `GET/PATCH /api/v1/users/me` | User quản lý hồ sơ mình. |
| Artist | `GET /api/v1/artists`, `GET /api/v1/artists/:slug` | Công khai danh sách đã xuất bản và trang nghệ sĩ. |
| Follow | `PUT/DELETE /api/v1/artists/:id/follow`, `GET /api/v1/users/me/follows` | User xác thực; quan hệ duy nhất. |
| Artist proposal | `POST /api/v1/artist-proposals`, `GET /api/v1/artist-proposals/mine`; `GET /api/v1/admin/artist-proposals`, `POST /api/v1/admin/artist-proposals/:id/decision` | User gửi/xem đề xuất; Admin duyệt/từ chối. |
| Posts | `GET /api/v1/feed`, `GET /api/v1/artists/:id/posts`, `POST /api/v1/posts`, `PATCH/DELETE /api/v1/posts/:id` | Feed và CRUD theo quyền; nguồn bài xác định phía server. |
| Engagement | `POST/DELETE /api/v1/posts/:id/reaction`, `GET/POST /api/v1/posts/:id/comments`, `DELETE /api/v1/comments/:id` | Reaction và bình luận theo quyền. |
| Notifications | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read` | Người nhận xem và đánh dấu đọc. |
| Reports/Admin | `POST /api/v1/reports`, `GET /api/v1/admin/reports`, `POST /api/v1/admin/reports/:id/decision` | Gửi báo cáo; Moderator/Admin xử lý theo phạm vi. |
| Polls | `GET /api/v1/artists/:id/polls`, `GET /api/v1/polls/:id`, `GET /api/v1/polls/:id/results` | Xem poll công khai, trạng thái, số phiếu và tỷ lệ khi đang mở. |
| Poll management | `POST /api/v1/artists/:id/polls`, `PATCH /api/v1/polls/:id`, `POST /api/v1/polls/:id/publish`, `POST /api/v1/polls/:id/cancel` | Artist Manager/Admin; chỉnh/hủy trước khi bắt đầu; không đóng sớm poll đang mở. |
| Voting | `POST /api/v1/polls/:id/votes`, `GET /api/v1/polls/:id/my-vote` | User đăng nhập, follow artist; unique vote, transaction tally và thời gian được kiểm tra server/DB. |
| Apply result | `POST /api/v1/polls/:id/apply-result` | Artist Manager/Admin xác nhận rõ ràng; cập nhật hồ sơ và audit theo transaction hoặc workflow phục hồi. |

API phải kiểm tra ownership/scope để ngăn IDOR; không tin role, nguồn bài, trạng thái poll, userId hoặc quyền follow do client gửi. Poll hiển thị số phiếu/tỷ lệ khi đang mở; một tài khoản chỉ được vote một lần, không sửa phiếu; thời gian nhập/hiển thị theo UTC+7 và lưu UTC. Xử lý tranh chấp thời điểm đóng poll cần được chốt ở Phase 2 trước khi đóng contract.

## 8. Mô hình dữ liệu sơ bộ

Mongoose model specification trong `docs/data/mongoose-models.md` là hợp đồng field/enum/collection chi tiết được chuyển từ Phase 3 data draft. Không dùng lại các tên sơ bộ cũ tại mục này nếu khác với specification. MongoDB không có foreign key; application service, validator và unique index thực thi tính nhất quán. Index đầy đủ tại `docs/data/indexes.md`; migration policy tại `docs/data/migrations.md`.

Các collection đã giữ nguyên theo data draft: `users`, `sessions`, `artists`, `artist_follows`, `artist_manager_grants`, `artist_proposals`, `posts`, `comments`, `reactions`, `polls`, `poll_votes`, `poll_result_applications`, `artist_fandom_history`, `media_assets`, `notifications`, `reports`, `audit_events`. Role nằm trong `User.globalRole`; không thêm collection Role/UserRole. Post media là bounded embedded `MediaRef[]`; không tạo collection PostMedia. PollOption được embed trong Poll; PollVote là immutable ledger riêng, unique `(pollId,userId)`. Những lựa chọn này giữ collection/field contract đã được xác nhận trong Phase 3 data draft.

## 9. Công nghệ và kiến trúc đã xác nhận

- Frontend: React, TypeScript, Vite, Tailwind CSS; responsive.
- Backend: Node.js, NestJS, REST API; Modular Monolith theo domain.
- Database/data access: MongoDB + Mongoose (`@nestjs/mongoose`) trong NestJS Modular Monolith, theo ADR-0006. Phiên bản cụ thể chỉ dùng sau compatibility spike và duyệt kết quả.
- Redis chỉ thêm khi có use case cụ thể; Socket.IO để giai đoạn sau; media qua S3-compatible storage abstraction.
- Git và GitHub.

Validation, authorization, rate limit, lỗi API thống nhất, pagination và logging nằm ở backend. Cấu hình theo môi trường; cung cấp `.env.example` không chứa secret. Không đưa tài nguyên cloud hoặc dịch vụ trả phí vào sử dụng nếu chưa có chấp thuận riêng.

## 10. Kế hoạch phase và file dự kiến

Repository ban đầu trống; hiện có các tài liệu product, UX và architecture. Danh sách dưới đây là kế hoạch kỹ thuật còn lại; tên/chia package có thể điều chỉnh sau review phase tương ứng. Không tạo hàng loạt file ứng dụng trước khi có xác nhận chuyển phase.

| Phase | Công việc và đầu ra | File/thư mục dự kiến | Cách kiểm tra / rủi ro |
|---|---|---|---|
| 0 — Audit | Đã khảo sát: thư mục trống, chưa có Git/app/docs/tests. Đặc tả này ghi lại hiện trạng và kế hoạch. | `FanVerse_Product_Specification.md` | Không có code để kiểm tra. Rủi ro: không có baseline hoặc lịch sử thay đổi. |
| 1 — Product & UX | Sitemap, user flow theo vai trò, wireframe mức MVP và UX spec; các quyết định vote được xác nhận. | `docs/product/phase-1-product-ux.md` | Review đủ luồng auth, follow, post, proposal, vote, moderation; ưu tiên khám phá/feed/trang nghệ sĩ; tránh ngầm mở rộng Events/Community. |
| 2 — Architecture | ADR, module boundary, auth/session, upload, logging, lỗi, local deploy và sơ đồ Modular Monolith đã duyệt; ADR-0002 Prisma được supersede bởi ADR-0006 Mongoose. | `docs/architecture/system.md`, `docs/architecture/adr/0001-*.md` … `0006-*.md` | Không thay đổi các quyết định đã duyệt ngoài data access; compatibility spike Mongoose còn trước Foundation. |
| 3 — Data & API | Document model, Mongoose model specification, index manifest, migration policy, OpenAPI contract và concurrency/idempotency cho vote được cập nhật để review. | `docs/data/document-model.md`, `docs/data/mongoose-models.md`, `docs/data/indexes.md`, `docs/data/migrations.md`, `docs/data/schema-evolution-and-voting.md`, `docs/api/openapi.yaml` | Chưa tạo executable schemas hoặc chạy Mongoose; spike phải xác minh version, ESM/CJS, indexes và transactions trước khi cài trong workspace. Quy tắc giờ/cancel poll giữ nguyên. |
| 4 — Foundation | Chỉ bắt đầu sau khi Phase 3 và môi trường compatibility được duyệt. Spike riêng dùng Node/Nest/Mongoose và MongoDB Replica Set trên nền tảng được hỗ trợ; sau kết quả và phê duyệt mới dựng workspace/app dependencies, health check, env mẫu, README. | `apps/web/`, `apps/api/`, `package.json`/workspace config, `.env.example`, `README.md`, môi trường MongoDB Replica Set riêng | Máy hiện tại là Windows 10 Home/MongoDB 7.0.2 standalone, không phù hợp làm spike target chính thức; không thêm dependency hoặc chạy migration trước approval, không thay đổi database hiện có. |
| 5 — MVP modules | Vertical slices: auth/profile; artist/search/proposal/follow; posts/feed/comment/reaction; notification; moderation; polls và xác nhận áp dụng. | Module tương ứng trong `apps/api/src/`, màn hình/component trong `apps/web/src/`, thay đổi schema/index và test theo module | Acceptance test mỗi slice; rà soát quyền server, upload, IDOR, vote trùng/race, tham chiếu mồ côi và quyền áp dụng kết quả. |
| 6 — Integration | Tích hợp các luồng chính từ UI tới DB/API, kiểm thử e2e, xử lý lỗi. | `apps/web/tests/`, `apps/api/test/`, báo cáo trong `docs/` | Chạy test tích hợp/e2e và ghi lỗi; rủi ro phụ thuộc storage/email nếu bật các luồng đó. |
| 7 — Release prep | Rà soát bảo mật/hiệu năng, backup/restore, cấu hình production và vận hành. | `docs/deployment/`, `.github/workflows/`, checklist release | Không phát hành với lỗi nghiêm trọng; kiểm tra backup/restore và cấu hình môi trường. |
| 8 — Launch & iterate | Chỉ triển khai khi được chỉ thị; theo dõi, release notes, backlog. | Tài liệu vận hành/release notes | Cần xác nhận trước mọi dịch vụ trả phí, tài nguyên cloud hoặc hành động bên ngoài. |

## 11. Bảo mật, quyền riêng tư và phi chức năng

- Hash mật khẩu phù hợp; không lưu rõ password/token; kiểm soát session.
- Server-side authz, chống IDOR, validate/sanitize đầu vào, rate limit endpoint nhạy cảm.
- Phân trang feed/danh sách; index theo truy vấn; health check và logging lỗi.
- Responsive; loading/empty/error/success rõ ràng.
- Có test phù hợp, lint/format/type-check; không tuyên bố hoàn thành nếu chưa chạy kiểm tra và báo giới hạn.
- Thu thập dữ liệu tối thiểu; có chính sách xóa/ẩn tài khoản và media.
- Media kiểm tra MIME/dung lượng, lưu qua storage abstraction, metadata nguồn/quyền; có quy trình tiếp nhận khiếu nại.
- Audit hành động cấp quyền, duyệt đề xuất, xử lý report, quản lý poll và xác nhận áp dụng kết quả.
- Backup/restore và thay đổi schema/index MongoDB có kiểm soát; không sửa production DB thủ công. Thiết kế thao tác nhiều document có tính nguyên tử khi cần.
- Mongoose/MongoDB cần xác minh version, ESM/CommonJS, schema/index startup và session transactions trước khi khóa foundation. Thao tác nhiều document dùng session trên Replica Set; thao tác một document dùng atomic conditional update hoặc workflow idempotent.

## 12. Các điểm cần chốt trước thiết kế chi tiết

Quyết định sản phẩm và stack tại Mục 3–4, 7, 9 được coi là đã xác nhận. Các điểm chi tiết cần chốt trong Phase 2–3:

1. Thời lượng idle/absolute của session sẽ được chốt trước Foundation.
2. Chính sách ảnh do nghệ sĩ cung cấp: quyền sử dụng, lưu trữ, alt text và thời điểm xóa.
3. Nodemailer gửi thư qua SMTP cấu hình bằng biến môi trường; không khóa vào một nhà cung cấp. Gmail cần App Password nếu dùng SMTP Gmail.

## 13. Definition of Done

Chức năng đạt acceptance criteria đã chốt; quyền và validation phía server; giao diện có trạng thái cần thiết; test phù hợp chạy thành công hoặc lỗi môi trường được nêu rõ; lint/type-check/build đạt hoặc có giới hạn được ghi nhận; không có secret/dữ liệu cá nhân thật; tài liệu và thay đổi schema/index cập nhật; diff được rà soát và thay đổi ngoài phạm vi được giải thích.

### Quy trình sửa lỗi

- Mỗi lần sửa lỗi phải rà soát tài liệu liên quan và cập nhật tài liệu trong cùng thay đổi nếu hành vi, API/DTO, schema/index, cấu hình, luồng UI hoặc cách chạy/kiểm thử bị ảnh hưởng.
- Tài liệu phải mô tả trạng thái sau khi sửa; không để ví dụ, hợp đồng hoặc hướng dẫn cũ mâu thuẫn với mã nguồn.
- Bổ sung hoặc cập nhật test để khóa lỗi đã sửa khi có thể. Nếu báo cáo kiểm thử hoặc hướng dẫn vận hành bị ảnh hưởng, cập nhật chúng cùng lúc.
- Phần bàn giao nêu tài liệu đã cập nhật; nếu sau khi rà soát không cần sửa tài liệu nào, ghi rõ đã rà soát và lý do.

Mỗi nhiệm vụ triển khai cần báo cáo phạm vi, kế hoạch ngắn, file dự kiến, tiêu chí nghiệm thu; sau khi làm báo cáo file thay đổi, lệnh kiểm tra/kết quả, rủi ro và việc còn lại. Làm theo từng phase/module nhỏ; chỉ chuyển phase sau khi kết quả phase trước được báo cáo và người dùng xác nhận.
