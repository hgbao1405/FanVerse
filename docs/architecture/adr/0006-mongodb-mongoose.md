# ADR-0006: MongoDB với Mongoose trong NestJS

- **Trạng thái:** Accepted — thay thế quyết định truy cập dữ liệu Prisma của ADR-0002 theo xác nhận của người dùng trong Phase 3; compatibility spike được chấp nhận trước Phase 4.
- **Ngày:** 13/12/2026
- **Phạm vi:** Data access của backend NestJS Modular Monolith. MongoDB vẫn là database chính; không đổi ranh giới module, API, auth, media hay MVP.

## Bối cảnh

Prisma MongoDB connector đang Early Access và phát hành dưới dạng Release Candidate; quy trình và API theo major mới thay đổi, trong khi transaction multi-document vẫn phải dùng MongoDB Driver session riêng. Điều đó làm tăng rủi ro và lớp tích hợp chưa phù hợp với yêu cầu hiện tại. Người dùng đã chọn Mongoose thay Prisma để dùng schema/model MongoDB trực tiếp và tích hợp NestJS chính thức.

Quyết định này không phải kết luận Prisma không thể dùng. Nó là lựa chọn giảm rủi ro connector cho FanVerse ở thời điểm hiện tại. Compatibility spike độc lập đã hoàn tất và được người dùng chấp nhận trước khi cài dependency vào workspace.

## Quyết định

- Dùng MongoDB làm database chính; dùng Mongoose và `@nestjs/mongoose` làm lớp schema/model của NestJS.
- Một connection do `MongooseModule.forRootAsync` cấu hình ở tầng ứng dụng. Domain module đăng ký model mình sở hữu bằng `forFeature`; connection/module không bị truy cập tùy tiện.
- Tách `schemas`, repository/data-access và application service theo module. Controller chỉ gọi application service; không inject Mongoose `Model`, `Connection` hoặc raw collection vào controller.
- Mọi collection có tên tường minh để không phụ thuộc pluralization của Mongoose. ObjectId giữ nguyên; relation là ObjectId reference, không phải foreign key.
- Multi-document transaction dùng Mongoose connection/session gắn với cùng MongoDB client. Chỉ thao tác cần consistency cross-document mới dùng transaction. Transaction yêu cầu Replica Set hoặc sharded deployment.
- Compatibility spike và workspace lockfile dùng Node 24.14.0, TypeScript 6.0.3, NestJS 12.6.3, `@nestjs/mongoose` 12.0.2, Mongoose 9.13.4 và MongoDB 7.0.2 Replica Set `rs0`. Adapter peer ranges chấp nhận Nest 11/12, Mongoose 7/8/9 và RxJS 7; Nest/Mongoose yêu cầu Node 20 trở lên. Spike xác nhận import ESM/CJS, TypeScript compile, Nest connection/model injection, transaction commit/rollback, unique index, duplicate vote concurrency và result replay trên database dùng một lần.

## Ưu điểm

- Adapter chính thức của NestJS hỗ trợ module/model injection, async connection config và kiểm thử provider.
- MongoDB schema, validation, ObjectId, embedded subdocuments, index, aggregation và session nằm trong cùng mô hình lập trình.
- Không phải ghép ORM MongoDB Early Access với Driver transaction adapter.
- TypeScript bindings, type inference, middleware và populate có thể giảm boilerplate truy cập document.

## Nhược điểm và trade-off

- Mongoose schema không tạo foreign key; reference integrity, quyền sở hữu và nghiệp vụ liên-document vẫn do application service kiểm soát.
- Mongoose document/hydration, middleware, casting và populate thêm abstraction và cần được dùng nhất quán; aggregation là pipeline thô và kết quả phải được type/validate riêng.
- Mongoose validation có thể bị bỏ qua bởi raw Driver, công cụ ngoài ứng dụng hoặc một số update operators; DTO validation và MongoDB collection validation có mục tiêu riêng.
- Session phải được truyền qua mọi thao tác trong transaction; bỏ sót session tạo partial write ngoài transaction. Không chạy song song thao tác cùng session.
- `@nestjs/mongoose` 12 là native ESM; package release notes cho biết Node 20.19+ / 22.12+ hỗ trợ `require(esm)`. Spike đã kiểm tra ESM/CJS interop; backend Foundation compile và chạy trên Node 24.14.
- `autoIndex`/`syncIndexes` tiện trong dev nhưng có thể tạo index chậm hoặc drop index ngoài ý muốn. Production phải có index plan, preflight và readiness gate riêng.
- Nest 12/Mongoose 9 là major versions mới hơn baseline ban đầu; package interoperability, TypeScript compile, session transaction/rollback và unique index đã được kiểm tra. Full production schema/index preflight, tải cao và migration runner vẫn cần kiểm chứng trước khi dùng nghiệp vụ MVP.

## Hệ quả

- ADR-0002 được giữ lại nguyên lịch sử và đánh dấu Superseded.
- Prisma draft chuyển thành tài liệu lịch sử, không còn là hợp đồng thực thi. Hợp đồng mới nằm trong `docs/data/mongoose-models.md`.
- `docs/data/indexes.md` là manifest index mong muốn; `docs/data/migrations.md` là quy trình thay đổi dữ liệu/index.
- Fan vote ledger (`poll_votes`) là nguồn sự thật. Poll counter nhúng là materialized counter, chỉ tăng cùng insert phiếu trong một transaction; kết quả đối soát bằng aggregation trên ledger.
- Môi trường local được xác minh là Windows 11 26H2 build 26300.10253 x64, MongoDB Server 7.0.2, Replica Set `rs0` primary trên port 27017. Spike chạy trong DB dùng một lần và thư mục tạm độc lập; không thay đổi DB hiện hữu.
- Không thêm dependency, mã ứng dụng, database validator, collection hoặc migration trong Phase 3 này.

## Compatibility spike đã hoàn tất

Spike chạy trong thư mục tạm và database dùng một lần, không thay đổi dữ liệu hiện có. Đã đạt: peer compatibility, ESM/CJS import, TypeScript compile, Nest connection/model injection, transaction commit/abort, unique index/duplicate key, aggregation, same-user concurrent vote và apply-result replay. Chưa bao gồm full production schema validation, load testing, production index preflight hoặc migration runner; các phần đó là giới hạn cần nhớ khi các module nghiệp vụ được triển khai.

## Nguồn kỹ thuật

- [NestJS database integrations](https://docs.nestjs.com/techniques/database)
- [NestJS MongoDB/Mongoose integration](https://docs.nestjs.com/data/mongodb)
- [NestJS version compatibility](https://docs.nestjs.com/faq/versions)
- [`@nestjs/mongoose` 12 ESM release notes](https://github.com/nestjs/mongoose/releases)
- [Mongoose TypeScript](https://mongoosejs.com/docs/typescript.html), [transactions](https://mongoosejs.com/docs/transactions.html), [validation](https://mongoosejs.com/docs/validation.html)
- [MongoDB Node.js driver transaction requirements](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/)
