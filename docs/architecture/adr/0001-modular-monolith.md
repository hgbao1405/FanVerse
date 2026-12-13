# ADR-0001: Modular Monolith cho backend

- **Trạng thái:** Được duyệt trong quyết định nền tảng sản phẩm
- **Ngày:** 13/12/2026
- **Bối cảnh:** MVP có nhiều domain nhưng team/sản phẩm mới bắt đầu; cần kiểm soát quyền và thay đổi nhanh mà không thêm vận hành phân tán.
- **Quyết định:** Dùng một ứng dụng NestJS triển khai như Modular Monolith. Mỗi domain có module, controller, application services, policy và repository boundary.
- **Module ban đầu:** Auth/Sessions, Users, Artists/Proposals/ManagerGrants, Follows, Posts, Engagement, Feed, Polls, Notifications, Moderation, Media, Audit, Admin orchestration.
- **Ranh giới:** Module sở hữu collection/use case của mình. Gọi module khác qua service/query contract; không ghi trực tiếp vào collection module khác. Controller mỏng; business rule và authorization ở service.
- **Trade-off:** Triển khai/deploy đơn giản hơn microservices; cần kỷ luật để module không phụ thuộc chéo hoặc tạo shared database access tùy tiện.
- **Hệ quả:** Có thể tách service sau nếu tải/ownership yêu cầu, nhưng không thiết kế distributed transactions/broker trong MVP. Internal events dùng interface trong process; Notifications là consumer nội bộ, chưa cần queue.
- **Kiểm tra:** Rà dependency graph theo module; acceptance test qua API/use case boundary ở Phase 5–6.
