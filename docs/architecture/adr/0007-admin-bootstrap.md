# ADR-0007: Bootstrap Admin đầu tiên

- **Trạng thái:** Accepted — được người dùng duyệt trước Group 1 Phase 5.
- **Phạm vi:** Provisioning Admin ban đầu cho FanVerse; không tạo API đăng ký/cấp role công khai.

## Quyết định

- Tạo Admin đầu tiên bằng lệnh CLI riêng, không dùng tài khoản/mật khẩu mặc định và không nhận role từ client.
- CLI chỉ chạy khi environment/config hợp lệ, database đích là database FanVerse development được cấu hình, Replica Set đang primary, login identity hợp lệ/chưa tồn tại và chưa có Admin.
- Trong development, login identifier và display name được cung cấp qua environment của lần chạy; password được nhập qua prompt ẩn trong terminal. Test chỉ dùng biến password tạm trong database thử nghiệm cô lập. Cả hai chế độ đều hash password trước khi lưu.
- User/Admin và audit event `ADMIN_BOOTSTRAPPED` được ghi trong cùng MongoDB transaction. Lệnh từ chối nếu precondition không đạt; không ghi đè hoặc sửa tài khoản hiện hữu.
- Lệnh chỉ chạy thủ công; app startup không tự bootstrap Admin. Không đưa bootstrap credentials vào `.env.example`, source control, process arguments hoặc logs.

## Hệ quả và giới hạn

- CLI là operational entry point duy nhất để tạo Admin đầu tiên. Việc cấp thêm Admin sau đó thuộc quyền quản trị/audit trong nhóm tính năng quản trị.
- Development DB phải là database FanVerse riêng; không trỏ bootstrap tới các database MongoDB hiện hữu khác.
- Integration test dùng riêng database `fanverse_group1_test_*` để chứng minh bootstrap thành công một lần, từ chối lần chạy lặp và không lộ password/hash trong response hoặc logs.
