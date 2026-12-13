# ADR-0003: Auth và session web

- **Trạng thái:** Được người dùng duyệt
- **Ngày:** 13/12/2026
- **Bối cảnh:** Web app cần login/logout, thu hồi phiên, authorization theo vai trò và manager grant cụ thể. MVP không cần OAuth hay mobile token.
- **Quyết định:** Dùng server-managed opaque session với cookie HttpOnly, Secure, SameSite=Lax; ưu tiên frontend/API cùng site; không lưu bearer token trong localStorage. Lưu hash session secret trong collection Sessions cùng userId, idle expiry, absolute expiry, lastSeenAt, revokedAt và metadata tối thiểu.
- **CSRF/CORS:** Bắt buộc synchronizer CSRF token gắn với session, gửi qua header trên mutation; token raw chỉ trả client để giữ trong memory, server lưu hash. Kiểm tra Origin exact match allowlist trên mutation. CORS allowlist origin cấu hình cụ thể; không bật wildcard credentials.
- **Revocation:** Logout thu hồi phiên hiện tại; reset password/khóa account thu hồi các phiên còn hiệu lực. Server kiểm tra idle và absolute expiration trên mọi request; TTL chỉ dọn document trễ, không quyết định quyền.
- **Credential:** Password hash bằng `node:crypto` scrypt với salt ngẫu nhiên và tham số có phiên bản; generic response cho login/reset để không tiết lộ email tồn tại. Email đăng ký tùy chọn. Reset token một lần được hash khi lưu, có hạn dùng và được tiêu thụ trong transaction đổi password/thu hồi mọi session. Development dùng fake email adapter cục bộ; không gửi email thật hoặc log token. Đổi password yêu cầu mật khẩu hiện tại, thu hồi các session khác và xoay session hiện tại. Session secret, bootstrap secret và DB credential không có giá trị mặc định.
- **Authorization:** Auth guard thiết lập principal; role guard; scope policy (artist manager grant đang hiệu lực); domain ownership checks ở use case. Client role/author/source fields bị bỏ hoặc reject.
- **Admin bootstrap:** Tạo Admin đầu tiên qua CLI riêng; chỉ khi kiểm tra database/local deployment đủ điều kiện, không có Admin hiện hữu và identity không trùng. User/Admin cùng audit event được ghi trong transaction; không có API public cấp role.
- **Trade-off:** Session lookup/revocation đơn giản và an toàn hơn token lưu trong browser; thêm database read và phụ thuộc cookie/domain/CORS. Session store trong MongoDB đủ cho MVP; Redis không bắt buộc.
- **Rủi ro:** Nếu frontend và API khác site, SameSite/cookie/CSRF/deployment phức tạp hơn. Chốt domain topology trước production.
- **Development:** Cookie local không đặt `Secure` khi chạy HTTP loopback; production bắt buộc `Secure`. CORS/Origin dùng origin cụ thể khớp địa chỉ Vite đang mở.
- **Kiểm tra:** Test session expiry/revocation, privilege escalation, IDOR, CSRF, CORS, session fixation và brute-force rate limit ở Phase 5–6.
