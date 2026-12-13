# ADR-0005: REST contract, lỗi và observability

- **Trạng thái:** Đề xuất
- **Ngày:** 13/12/2026
- **Bối cảnh:** Frontend cần lỗi nhất quán và dữ liệu phân trang; moderation và quyền nhạy cảm cần audit trail.
- **API:** Prefix /api/v1; JSON; DTO validation whitelist; cursor pagination cho feed/posts/notifications; giới hạn size server-side. Body không cho client quyết định author, role, source, status, vote count hoặc actor.
- **Errors:** Global exception filter ánh xạ domain/framework errors sang status, code, title, detail, requestId và fieldErrors tùy chọn. Dùng 400, 401, 403, 404, 409, 413, 429, 5xx theo semantics; không lộ stack/secret/PII.
- **Logging:** Structured JSON, UTC time, requestId, route template, duration, status, module. Redact cookie, password, token, signed URL và body nhạy cảm. Request ID trả về client để hỗ trợ liên hệ.
- **Audit:** Append-only records cho role grants, verification/proposal decisions, moderation, poll lifecycle/result apply. Actor lấy từ session, có target/action/time/outcome/reason; không ghi secret.
- **Health:** Liveness kiểm tra process; readiness kiểm tra MongoDB. Storage failure chỉ ảnh hưởng use case upload, phản ánh dependency error.
- **Rate limits:** Auth, reset, report, vote, upload phải có limit. In-memory chỉ hợp lý single instance; shared limiter cần trước horizontal scale.
- **Trade-off:** Contract ổn định giúp frontend xử lý nhất quán; audit/logging cần tránh thu thập quá mức và phải có retention policy.
- **Kiểm tra:** Contract tests cho mapping lỗi, validation, pagination, requestId/redaction và audit của thao tác nhạy cảm.
