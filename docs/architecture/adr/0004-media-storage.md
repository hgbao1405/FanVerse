# ADR-0004: Media upload và storage

- **Trạng thái:** Abstraction và local storage approach được người dùng duyệt
- **Ngày:** 13/12/2026
- **Bối cảnh:** MVP cho phép ảnh bài viết và ảnh option poll; ảnh artist cũng cần được quản lý. Không lưu file lớn trong MongoDB.
- **Quyết định:** Định nghĩa MediaStorage abstraction trong backend. Bắt đầu bằng Fake Storage; khi triển khai upload ảnh thực tế dùng MinIO local. Production adapter vẫn hướng tới S3-compatible storage nhưng chưa chọn hoặc provision provider. Browser tải file bằng presigned URL ngắn hạn tới bucket private.
- **Luồng:** API tạo upload intent sau auth/permission/type/size checks → ký key ngẫu nhiên → client upload → API completion xác minh object/size/type và tạo media state ready hoặc pending → domain chỉ nhận media hợp lệ.
- **Bảo vệ:** Giới hạn MIME/size, xác minh MIME thực tế thay vì tin extension, filename/key do server tạo, không nhận SVG/định dạng nguy hiểm nếu chưa có sanitization, không cho public write. Ghi alt text, nguồn/quyền và owner khi phù hợp.
- **Phân phối:** Chỉ phục vụ media được phép; signed GET hoặc proxy/CDN theo policy. Cần takedown/ẩn media qua metadata mà không phá tham chiếu lịch sử.
- **Trade-off:** Presigned upload giảm tải API; cần completion verification và dọn object mồ côi. Storage production/provider, scanning và CDN chưa được chọn, không tạo tài nguyên trong phase này.
- **Kiểm tra:** Test quyền upload, MIME giả, vượt dung lượng, URL hết hạn, upload dở dang, media mồ côi và liên kết media bị ẩn.
