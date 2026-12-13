# Báo cáo kiểm thử UI và hồ sơ FanVerse

**Ngày:** 14/12/2026  
**Phạm vi:** Đăng nhập/đăng ký, khôi phục phiên, quên/đặt lại mật khẩu, xem và cập nhật hồ sơ, đổi mật khẩu, hiện/ẩn mật khẩu, đăng xuất; kiểm tra riêng ánh xạ `displayName` và `email` qua frontend, API và MongoDB test.

## Phương pháp

- Component UI: Vitest + React Testing Library + jsdom; request giả lập để không tác động tài khoản thật.
- Luồng lưu hồ sơ: chạy API thật nối MongoDB Replica Set với database test tạm riêng, có marker sở hữu và tự dọn sau test.
- Trình duyệt headless/DevTools không sẵn sàng trong phiên này, nên chưa kiểm tra trực quan trên Chrome/Edge hoặc responsive thật.

## Kết quả

- **10 kịch bản UI đạt** (5 test UI lưu trong workspace, 5 luồng tương tác bổ sung chạy tạm).
- **4 test API client đạt.**
- **3 test API integration đạt** khi chạy riêng. Chạy đồng thời ban đầu bị timeout khởi động API; chạy lại riêng thì qua.

### Kiểm tra lỗi tên hiển thị/email

Đã gửi yêu cầu cập nhật `displayName` từ **Fan One** thành **Fan Updated** qua API thật, sau đó kiểm tra cả response lẫn document MongoDB:

- `displayName` đổi thành `Fan Updated`.
- `email` vẫn là email đăng ký ban đầu.
- Payload từ UI chỉ gồm `displayName`, `username`, `bio`; không gửi trường `email`.

**Chưa tái hiện được việc lưu hồ sơ ghi tên hiển thị vào email trong mã hiện tại.** Email trong form là trường chỉ đọc; backend profile DTO không cho phép cập nhật email. Ảnh cho thấy hai giá trị đang giống nhau, nhưng chưa đủ để xác định chúng đã bị ghi đè khi bấm lưu hay vốn đã giống nhau trước đó.

## Kiểm tra hồi quy đã bổ sung

- UI test kiểm tra payload hồ sơ giữ đúng key/value và không gửi email: [auth-page.test.tsx](../../apps/web/src/pages/auth-page.test.tsx).
- API integration test kiểm tra response và document MongoDB giữ nguyên email sau khi đổi tên: [auth.integration.test.mjs](../../apps/api/test/auth.integration.test.mjs).

## Giới hạn còn lại

- Chưa kiểm tra trực tiếp tài khoản trong ảnh hoặc thao tác trên trình duyệt của bạn.
- Chưa kiểm tra responsive, trình đọc màn hình, mạng chập chờn, session hết hạn hoặc rate limit từ browser.
- Nếu lỗi vẫn xuất hiện trên máy bạn, cần xác minh giá trị `displayName` và `email` trước/sau khi bấm lưu trên đúng môi trường đang chạy; test hiện tại xác nhận hành vi source/API trong database test riêng.
