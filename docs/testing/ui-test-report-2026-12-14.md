# Báo cáo kiểm thử UI và hồ sơ FanVerse

**Cập nhật:** 19/12/2026
**Phạm vi:** Username đăng nhập, menu tài khoản, hồ sơ chỉnh từng trường, quản lý/xác minh email, khôi phục/đổi mật khẩu, hiện/ẩn mật khẩu và icon Font Awesome.

Email development mặc định vẫn dùng hộp thư giả. Khi cấu hình SMTP, Nodemailer gửi email xác minh/khôi phục thật; SMTP chưa được cấu hình hoặc kiểm thử bằng thông tin tài khoản người dùng trong lần cập nhật này.

## Phương pháp

- Component UI: Vitest + React Testing Library + jsdom; request giả lập để không tác động tài khoản thật.
- Luồng lưu hồ sơ: chạy API thật nối MongoDB Replica Set với database test tạm riêng, có marker sở hữu và tự dọn sau test.
- Trình duyệt headless/DevTools không sẵn sàng trong phiên này, nên chưa kiểm tra trực quan trên Chrome/Edge hoặc responsive thật.

## Kết quả

- **22 test web/UI/API client đạt** trong 4 file test; gồm đồng bộ BroadcastChannel và storage fallback, popup không lặp, 401 từ tab nền, chặn API riêng tư sau logout, truy cập route cần đăng nhập, response cũ trả 401 hoặc 200 sau khi đăng nhập lại bằng tài khoản khác, giữ nguyên dữ liệu công khai, email bắt buộc khi đăng ký, không tạo phiên trước xác minh và xóa state riêng tư phía client.
- **2 test API unit và 3 test integration đạt.** Integration chạy tuần tự để tránh hai Nest API cạnh tranh tài nguyên khởi động.
- **Build, lint, format check đạt.** Kiểm thử tích hợp đăng ký/xác minh/session chạy trên MongoDB test riêng; không đụng dữ liệu `fanverse_dev`.

### Kiểm tra lỗi tên hiển thị/email

Đã chạy đăng ký, xác minh email lần đầu, đổi email, xác minh lại email và cập nhật `displayName` từ **Fan One** thành **Fan Updated** qua API thật trên database test tạm:

- `displayName` đổi thành `Fan Updated`.
- `email` được gán/chuyển sang địa chỉ mới chỉ sau khi tiêu thụ token xác minh một lần.
- Payload từ UI chỉ gồm trường hồ sơ đang chỉnh sửa (`displayName`, `username` hoặc `bio`); không gửi `email` trong request cập nhật hồ sơ. Email được quản lý riêng và cần xác minh trước khi dùng khôi phục tài khoản.

**Không có đường ghi email qua thao tác lưu hồ sơ.** Email được đổi riêng qua endpoint yêu cầu xác minh; token sai/hết hạn/đã dùng bị từ chối.

## Kiểm tra hồi quy đã bổ sung

- UI test kiểm tra payload hồ sơ giữ đúng key/value và không gửi email: [auth-page.test.tsx](../../apps/web/src/pages/auth-page.test.tsx).
- API integration test kiểm tra username/email đăng nhập, chặn email trùng khi xác minh, email xác minh một lần, đổi email, profile và document MongoDB: [auth.integration.test.mjs](../../apps/api/test/auth.integration.test.mjs).
- Database `fanverse_dev` được kiểm tra chỉ đọc sau thay đổi: 1 user, 0 thiếu username; unique index `uq_users_username` tồn tại. Email hiện có nhưng thiếu `emailVerifiedAt` nên được xem là chưa xác minh; giá trị tài khoản không bị sửa trong lần rà soát.
- Icon Font Awesome được dùng cho đăng nhập/đăng xuất, hiện/ẩn mật khẩu, sửa/lưu/hủy; nhãn text và aria-label được giữ lại.
- Đăng ký yêu cầu email và không cấp session cho đến khi email được xác minh. Tài khoản legacy thiếu email có cảnh báo đỏ trong hồ sơ/cài đặt email; trang khôi phục mật khẩu giải thích email cần được xác minh.

## Giới hạn còn lại

- Chưa kiểm tra trực tiếp tài khoản trong ảnh hoặc thao tác trên trình duyệt của bạn.
- Chưa kiểm tra responsive, trình đọc màn hình, mạng chập chờn, session hết hạn hoặc rate limit từ browser.
- Nếu lỗi vẫn xuất hiện trên máy bạn, cần xác minh giá trị `displayName` và `email` trước/sau khi bấm lưu trên đúng môi trường đang chạy; test hiện tại xác nhận hành vi source/API trong database test riêng.
