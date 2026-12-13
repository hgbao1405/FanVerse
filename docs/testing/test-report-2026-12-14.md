# Báo cáo kiểm thử FanVerse

**Ngày kiểm thử:** 14/12/2026  
**Phạm vi:** Kiểm thử repository và các luồng đã triển khai. Đây là kiểm thử tự động/API và rà soát mã; chưa thực hiện kiểm thử thao tác trình duyệt thủ công hoặc kiểm thử tải.

## Tóm tắt

Các luồng tài khoản hiện có vượt qua bộ unit/integration đã cung cấp. Build, lint và kiểm tra định dạng cũng thành công. Tuy vậy, sản phẩm chưa đạt phạm vi MVP: repository hiện chỉ triển khai nền tảng và nhóm tài khoản. Tính năng khôi phục mật khẩu phụ thuộc hộp thư giả trong phát triển; chưa có dịch vụ gửi email thật. Rate limit hiện lưu trong bộ nhớ từng tiến trình nên không phù hợp khi chạy nhiều instance hoặc sau khi mở rộng triển khai.

## Kết quả lệnh kiểm tra

| Hạng mục | Kết quả |
|---|---|
| `npm.cmd test` | Đạt — API 2 test, web 4 test; tổng 6 |
| `npm.cmd run test:integration` | Đạt — 3 test: đăng ký/hồ sơ/khôi phục/đổi mật khẩu/thu hồi phiên và health/readiness với MongoDB Replica Set cục bộ |
| `npm.cmd run build` | Đạt — TypeScript API/web và Vite production build |
| `npm.cmd run lint` | Đạt |
| `npm.cmd run format:check` | Đạt |

## Các luồng đã được xác minh

- Đăng ký fan, đăng nhập, lấy thông tin tài khoản và cập nhật hồ sơ.
- CSRF: request cập nhật hồ sơ với token sai bị từ chối; luồng đúng token được chấp nhận.
- Khôi phục mật khẩu: tạo yêu cầu, dùng token một lần; token đã dùng bị từ chối; phiên cũ bị thu hồi.
- Đổi mật khẩu: yêu cầu mật khẩu hiện tại; xoay session/cookie; phiên cũ không dùng được.
- Đăng xuất thu hồi session.
- Bootstrap Admin chạy một lần, mật khẩu được băm, có audit event; đăng ký công khai không thể tự đặt role Admin.
- Health liveness và readiness trả kết quả mong đợi.

## Rủi ro cần xử lý

| Mức | Rủi ro | Tác động / bằng chứng | Khuyến nghị |
|---|---|---|---|
| **Cao — chặn phát hành MVP** | Phần lớn chức năng MVP chưa có | Chưa có mã cho danh sách/tìm kiếm nghệ sĩ, follow, bài viết/feed, bình luận/reaction, thông báo, đề xuất, kiểm duyệt và fan voting. README cũng xác nhận các nhóm MVP sau chưa bắt đầu. Người dùng sẽ không thể sử dụng các chức năng chính của FanVerse. | Chỉ công bố sản phẩm trong phạm vi tài khoản/nền tảng hiện tại; hoàn thành từng vertical slice MVP cùng tiêu chí nghiệm thu và test trước khi giới thiệu là MVP. |
| **Cao — chặn khôi phục thực tế** | Khôi phục mật khẩu không gửi email bên ngoài môi trường phát triển | Adapter hiện là fake mailbox cục bộ; README nêu rõ chưa cấu hình dịch vụ email thật. Người dùng ở môi trường triển khai không có kênh nhận token để tự khôi phục tài khoản. | Tích hợp email provider đã được phê duyệt, cấu hình secret theo môi trường và kiểm thử gửi/nhận/expiry trước khi bật tính năng ngoài dev. |
| **Trung bình/Cao** | Rate limit không dùng chung giữa instance | `AuthRateLimitGuard` giữ bộ đếm trong `Map` tại tiến trình, chia theo route và IP. Restart làm mất bộ đếm; nhiều instance không đồng bộ; lưu lượng phân tán IP dễ né giới hạn. Map cũng không có bước dọn các key cũ không được truy cập lại. Có thể tăng khả năng brute force/DoS khi triển khai mở rộng. | Trước khi scale, dùng bộ đếm dùng chung có TTL (ví dụ Redis hoặc gateway), thêm chính sách theo định danh tài khoản và dọn dữ liệu hết hạn. Kiểm tra cấu hình proxy trước khi tin IP chuyển tiếp. |
| **Trung bình** | Ảnh đại diện hồ sơ chưa hoạt động như chức năng người dùng | API DTO nhận `avatarMediaId` nhưng chưa có luồng upload/media trong web; mapper hiện trả `avatarUrl: null`. Cập nhật hồ sơ không thể hiện một ảnh đại diện thực sự cho người dùng. | Bổ sung upload, kiểm tra quyền sở hữu và loại/dung lượng media, ánh xạ media sang URL; nếu chưa triển khai thì không đưa ảnh đại diện vào tiêu chí hoàn thành hồ sơ. |
| **Trung bình — chưa được xác minh** | Chưa có kiểm thử trình duyệt end-to-end hoặc kiểm thử tải | Bộ hiện tại kiểm thử API/unit; chưa kiểm tra responsive, tương tác bàn phím/trình đọc màn hình, xử lý nhiều lần bấm, thời hạn session hoặc tải đồng thời từ góc nhìn trình duyệt. | Trước release, bổ sung E2E cho các luồng tài khoản trên trình duyệt hỗ trợ và kiểm thử tải/rate-limit theo cấu hình production. |

## Giới hạn và ghi chú

- Integration test đã chạy với MongoDB Replica Set cục bộ; không kiểm thử cấu hình production, trình duyệt thật, email provider, upload media hoặc nhiều API instance.
- Một số tiêu chí bảo mật có kiểm chứng trong test hiện tại (CSRF sai, thu hồi session, không tự cấp Admin), nhưng không thay cho pentest hoặc kiểm tra bảo mật độc lập.
- Lệnh `npm` dạng PowerShell ban đầu bị Execution Policy chặn tại `npm.ps1`; chạy lại cùng các lệnh qua `npm.cmd` thành công, không cần đổi chính sách hệ thống.
