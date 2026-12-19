# FanVerse — Phase 1: Product & UX

**Phiên bản:** 1.0  
**Ngày:** 13/12/2026  
**Trạng thái:** Đã được người dùng xác nhận để chuyển sang Phase 2  
**Phạm vi:** Sitemap, luồng theo vai trò, wireframe khung, UX specification MVP. Không bao gồm code, UI hoàn chỉnh, prototype tương tác hay thiết kế thương hiệu cuối.

## 1. Mục tiêu trải nghiệm

FanVerse giúp fan nhanh chóng tìm nghệ sĩ mình yêu thích, theo dõi họ, xem nội dung liên quan trong feed và tham gia hoạt động cộng đồng được gắn nhãn rõ. Trang nghệ sĩ, Bảng tin và Khám phá nghệ sĩ là ba điểm vào quan trọng nhất.

### Ưu tiên thiết kế

1. **Khám phá nghệ sĩ:** tìm kiếm dễ thấy, danh sách dễ quét, hồ sơ có đủ thông tin để fan quyết định follow.
2. **Trang nghệ sĩ:** nhận diện rõ nghệ sĩ, trạng thái xác minh, bài chính thức so với bài fan, poll đang mở và lịch sử poll.
3. **Bảng tin:** tập trung bài từ nghệ sĩ fan theo dõi; nguồn bài và thao tác tương tác rõ ràng.
4. Các luồng auth, đề xuất nghệ sĩ, notifications và moderation phải nhất quán, nhưng không lấn át các bề mặt cốt lõi.

### Nguyên tắc UX

- Luôn cho biết nội dung thuộc về ai và do ai đăng; nhãn **Chính thức** và **Fan chia sẻ** không phụ thuộc vào màu sắc đơn thuần.
- Khách có thể khám phá nội dung công khai. Khi cần đăng nhập để thực hiện hành động, giữ lại đích đến để quay lại sau khi đăng nhập.
- Không hiển thị trang nghệ sĩ chưa duyệt công khai. Không dùng nội dung demo như thông tin thực đã xác minh.
- Hành động không thể đảo ngược (đặc biệt xác nhận phiếu) phải được giải thích trước khi xác nhận.
- Mỗi trang có trạng thái đang tải, rỗng, lỗi, thành công và trường hợp không có quyền phù hợp.
- Thiết kế responsive, ưu tiên một cột trên điện thoại; bảo đảm dùng được bàn phím, focus rõ, nội dung có nhãn trợ năng.

## 2. Sitemap toàn ứng dụng

~~~text
FanVerse
├── Công khai
│   ├── Khám phá nghệ sĩ
│   │   ├── Danh sách nghệ sĩ đã xuất bản
│   │   ├── Tìm kiếm / lọc cơ bản
│   │   └── Đề xuất tạo trang nghệ sĩ (yêu cầu đăng nhập)
│   ├── Trang nghệ sĩ
│   │   ├── Tổng quan
│   │   ├── Bài viết
│   │   ├── Âm nhạc (MVP: nội dung được cấp phép nếu có / trạng thái trống)
│   │   ├── Hình ảnh (MVP: media được phép nếu có / trạng thái trống)
│   │   ├── Video (MVP: nội dung được phép nếu có / trạng thái trống)
│   │   ├── Sự kiện (MVP: trạng thái chưa hỗ trợ hoặc chỉ nguồn được duyệt)
│   │   └── Bình chọn: đang diễn ra / sắp diễn ra / đã kết thúc
│   ├── Chi tiết bài viết
│   ├── Đăng nhập / đăng ký / quên mật khẩu / đặt lại mật khẩu
│   ├── Điều khoản / quyền riêng tư / nguyên tắc cộng đồng
│   └── Trang lỗi: 404 / nội dung không khả dụng
├── Khu vực Fan (đăng nhập)
│   ├── Bảng tin
│   ├── Đang theo dõi
│   ├── Hồ sơ của tôi / chỉnh sửa / cài đặt tài khoản
│   ├── Thông báo
│   ├── Bài viết: tạo bài fan / chi tiết / bình luận / báo cáo
│   ├── Bình chọn: xác nhận / trạng thái đã vote / kết quả
│   ├── Đề xuất nghệ sĩ: gửi / đề xuất của tôi / trạng thái
│   └── Báo cáo của tôi
├── Khu vực Artist Manager (đăng nhập, quyền theo nghệ sĩ)
│   ├── Chọn trang được quản lý
│   ├── Tổng quan quản lý trang
│   ├── Cập nhật hồ sơ nghệ sĩ
│   ├── Tạo / quản lý nội dung chính thức
│   ├── Bình chọn: tạo nháp / xem trước / lên lịch / phát hành
│   │   └── Kết quả live / kết thúc / xác nhận áp dụng phương án thắng
│   └── Lịch sử poll / thay đổi hồ sơ
├── Khu vực Moderator (đăng nhập, nội dung được phân công)
│   ├── Hàng đợi báo cáo
│   ├── Chi tiết mục bị báo cáo
│   └── Xử lý / ghi kết quả / lịch sử
└── Khu vực Admin (đăng nhập)
    ├── Tổng quan quản trị
    ├── Người dùng / trạng thái tài khoản
    ├── Nghệ sĩ / xuất bản / xác minh
    ├── Đề xuất nghệ sĩ / kiểm tra trùng / duyệt
    ├── Bài viết / bình luận
    ├── Báo cáo / phân công / kết quả
    ├── Artist Manager / cấp và thu hồi quyền
    └── Nhật ký kiểm toán
~~~

### Điều hướng chính

- **Desktop:** thanh đầu trang gồm logo, ô tìm nghệ sĩ, Bảng tin, Khám phá; khi đăng nhập có Tạo bài, Thông báo và menu hồ sơ. Liên kết quản lý/Admin chỉ hiện với vai trò phù hợp.
- **Mobile:** header gọn với logo/tìm kiếm; điều hướng dưới gồm Bảng tin, Khám phá, Tạo, Thông báo, Hồ sơ.
- Trong trang nghệ sĩ, điều hướng con đặt dưới phần nhận diện; poll đang mở được ưu tiên gần đầu Tổng quan.
- URL trực tiếp vẫn phải được backend bảo vệ dù liên kết vai trò được ẩn trên giao diện.

## 3. User Flow theo vai trò

### 3.1 Khách truy cập

~~~text
[Mở FanVerse]
  → [Khám phá nghệ sĩ]
  → [Tìm kiếm / duyệt danh sách]
  → [Trang nghệ sĩ công khai]
      ├─ [Xem Tổng quan / bài / poll / kết quả]
      ├─ [Follow] → [Đăng nhập/đăng ký] → quay lại → [Follow thành công]
      ├─ [Vote] → [Đăng nhập/đăng ký] → quay lại poll
      │      └─ chưa follow → [Follow nghệ sĩ] → [Vote]
      └─ [Bình luận/thích/báo cáo] → yêu cầu đăng nhập → quay lại hành động
~~~

Khách chỉ xem dữ liệu công khai. Nếu poll đang mở, khách xem phương án và số phiếu/tỷ lệ; CTA giải thích cần đăng nhập và follow để vote. Đăng nhập không đồng nghĩa với phiếu đã được ghi nhận.

### 3.2 Fan/User

~~~text
[Đăng ký/đăng nhập]
  → [Khám phá nghệ sĩ] → [Trang nghệ sĩ] → [Follow]
  → [Bảng tin theo dõi]
      ├─ [Mở bài] → [Thích/bỏ thích] / [Bình luận] / [Báo cáo]
      ├─ [Tạo bài] → [Chọn nghệ sĩ] → nhập văn bản/ảnh
      │      → xem trước nhãn “Fan chia sẻ” → [Đăng]
      └─ [Poll]
             → [Xem phương án + số phiếu/tỷ lệ]
             → chọn phương án → [Xác nhận phiếu]
             → [Đã ghi nhận; không thể đổi] → xem kết quả live

[Hồ sơ] → [Chỉnh sửa thông tin / cài đặt]
[Đề xuất nghệ sĩ] → [Nhập tên/thông tin] → [Xem ứng viên trùng]
  → [Gửi] → [Pending / Approved / Rejected]
[Thông báo] → [Mở mục liên quan] → [Đánh dấu đã đọc]
~~~

Trước xác nhận, người dùng có thể thay lựa chọn trên giao diện. Khi bấm xác nhận, hiển thị lựa chọn cụ thể và cảnh báo không thể đổi. Sau thành công, khóa lựa chọn và cho biết phương án đã chọn. Request thất bại không được hiển thị như phiếu đã ghi nhận.

### 3.3 Artist Manager

~~~text
[Đăng nhập] → [Chọn trang được cấp quyền]
  ├─ [Cập nhật hồ sơ] → xem trước → lưu
  ├─ [Tạo bài chính thức] → soạn → xem trước nhãn “Chính thức” → đăng
  └─ [Tạo poll]
        → chọn loại (avatar / cover / fandom)
        → tiêu đề, mô tả, phương án, thời gian UTC+7
        → xem trước và kiểm tra quyền media
        → lưu nháp hoặc lên lịch/phát hành
        → xem kết quả live
        → kết thúc / xem kết quả cuối
        → [Áp dụng phương án thắng] (tùy chọn)
        → xác nhận giá trị thay đổi → cập nhật hồ sơ + audit
~~~

Không có quyền trên artist: trang quản lý không xuất hiện trong bộ chọn; URL trực tiếp báo không có quyền. Khi poll đã bắt đầu, phương án và thời gian bị khóa. Người đăng chọn startsAt/endsAt theo UTC+7; vote hợp lệ khi startsAt ≤ acceptedAt < endsAt sau khi backend chuẩn hóa UTC. Chỉ hủy trước khi poll bắt đầu; không đóng sớm poll đang mở.

### 3.4 Moderator

~~~text
[Đăng nhập] → [Hàng đợi được phân công]
  → [Mở báo cáo] → xem nội dung và lý do trong phạm vi
  → [Ẩn/gỡ/không vi phạm/chuyển cấp] → ghi chú/kết quả
  → [Xác nhận] → audit log → báo cáo cập nhật trạng thái
~~~

Moderator chỉ thấy hàng đợi được phân công; không thể cấp role, duyệt artist hoặc áp dụng kết quả poll nếu không có quyền riêng.

### 3.5 Admin

~~~text
[Đăng nhập] → [Quản trị]
  ├─ [Đề xuất nghệ sĩ] → tìm tên/nghệ danh/slug gần giống
  │      → xem ứng viên trùng → duyệt/liên kết hoặc từ chối có lý do
  ├─ [Nghệ sĩ] → tạo/sửa/xuất bản/xác minh
  ├─ [Artist Manager] → đối soát → cấp/thu hồi → audit
  ├─ [Báo cáo] → phân công → xử lý / ghi kết quả
  ├─ [Người dùng] → xem trạng thái / hạn chế theo chính sách
  └─ [Audit] → lọc actor, mục tiêu, thời gian, hành động
~~~

Các hành động duyệt, cấp quyền, ẩn/gỡ, khóa tài khoản cần xác nhận phù hợp và lưu nhật ký.

## 4. Wireframe khung

Wireframe mô tả cấu trúc và thứ tự ưu tiên, không khóa màu sắc/branding. Trên mobile, cột phụ chuyển thành khối phía dưới; nội dung chính giữ thứ tự.

### 4.1 Bảng tin — Desktop

~~~text
┌───────────────────────────────────────────────────────────────────────────┐
│ FanVerse  [Tìm nghệ sĩ....................]  Bảng tin  Khám phá  +  🔔  ○ │
├───────────────────────────────────────────────────────────────────────────┤
│ [Tạo bài viết về nghệ sĩ bạn theo dõi................................]   │
│                                                                           │
│ ┌────────────────────────── MAIN FEED ───────────────────┐ ┌───────────┐ │
│ │ Bộ lọc: Tất cả | Chính thức | Fan chia sẻ             │ │ Nghệ sĩ   │ │
│ │                                                       │ │ đang theo │ │
│ │ (avatar) Artist · Đã xác minh · CHÍNH THỨC · giờ      │ │ dõi       │ │
│ │ Nội dung bài / ảnh                                   │ │           │ │
│ │ [Thích] [Bình luận] [Chia sẻ URL] [Báo cáo]          │ │ Poll đang │ │
│ │───────────────────────────────────────────────────────│ │ mở        │ │
│ │ (avatar) Fan · FAN CHIA SẺ · nghệ sĩ liên quan        │ │ [poll card]│ │
│ │ Nội dung ...                                          │ │           │ │
│ │ [Thích] [Bình luận] [Báo cáo]                        │ │ Đề xuất   │ │
│ │ [Tải thêm / phân trang]                               │ │ nghệ sĩ   │ │
│ └───────────────────────────────────────────────────────┘ └───────────┘ │
└───────────────────────────────────────────────────────────────────────────┘
~~~

### 4.2 Bảng tin — Mobile

~~~text
┌────────────────────────────┐
│ FanVerse             🔔  ○ │
│ [Tìm nghệ sĩ..............]│
├────────────────────────────┤
│ [Tạo bài viết............] │
│ Tất cả | Chính thức | Fan  │
│────────────────────────────│
│ (avatar) Artist · ✓        │
│ [CHÍNH THỨC] · thời gian   │
│ Nội dung bài / media       │
│ Thích · Bình luận · Báo cáo│
│────────────────────────────│
│ Poll đang diễn ra          │
│ Phương án ...  48 phiếu    │
│ ███████░░░  48%            │
├────────────────────────────┤
│ Feed   Khám phá   +   🔔  ○│
└────────────────────────────┘
~~~

### 4.3 Khám phá nghệ sĩ

~~~text
┌──────────────────────────────────────────────────────────────────────┐
│ Header / điều hướng                                                  │
├──────────────────────────────────────────────────────────────────────┤
│ Khám phá nghệ sĩ                                                      │
│ [Tìm theo tên hoặc nghệ danh................................] [Tìm] │
│ Gợi ý: tìm theo tên/nghệ danh · [Xóa tìm kiếm]                       │
│                                                                      │
│ Kết quả (phân trang)                                                 │
│ ┌────────────┐ ┌────────────┐ ┌────────────┐                         │
│ │ ảnh artist │ │ ảnh artist │ │ ảnh artist │                         │
│ │ Tên / ✓    │ │ Tên / trạng│ │ Tên        │                         │
│ │ mô tả ngắn │ │ thái verify│ │ mô tả ngắn │                         │
│ │ [Xem trang]│ │ [Xem trang]│ │ [Xem trang]│                         │
│ └────────────┘ └────────────┘ └────────────┘                         │
│                                                                      │
│ Không tìm thấy? [Đề xuất tạo trang nghệ sĩ]                          │
└──────────────────────────────────────────────────────────────────────┘
~~~

### 4.4 Trang nghệ sĩ — Tổng quan

~~~text
┌──────────────────────────────────────────────────────────────────────┐
│ Header / tìm kiếm                                                    │
├──────────────────────────────────────────────────────────────────────┤
│ ┌──────────────────────── ẢNH BÌA ────────────────────────────────┐ │
│ └─────────────────────────────────────────────────────────────────┘ │
│ [Avatar] Nghệ danh · tên [✓ Đã xác minh / Chưa xác minh] [Follow]   │
│         Tiểu sử ngắn · thể loại · liên kết chính thức               │
│ [Tổng quan] [Bài viết] [Âm nhạc] [Hình ảnh] [Video] [Sự kiện] [Vote]│
├────────────────────────────────────────┬─────────────────────────────┤
│ NỘI DUNG CHÍNH                         │ THÔNG TIN / HÀNH ĐỘNG      │
│                                        │                             │
│ Bình chọn đang diễn ra (nếu có)        │ Nghệ sĩ đang theo dõi       │
│ [poll card, thời gian UTC+7, trạng thái]│ Thông tin công khai         │
│                                        │ Liên kết chính thức         │
│ Bài viết mới                           │                             │
│ [Chính thức / Fan chia sẻ]             │                             │
│                                        │                             │
│ Âm nhạc / Hình ảnh / Video / Sự kiện   │                             │
│ (nội dung có nguồn hoặc trạng thái trống)                             │
└────────────────────────────────────────┴─────────────────────────────┘
~~~

Trên điện thoại, ảnh bìa và phần nhận diện xếp đầu; tên, xác minh và Follow luôn dễ thấy. Tab cuộn ngang hoặc dùng menu phụ có nhãn. Poll đang diễn ra xuất hiện trước feed trên Tổng quan; trang Bình chọn có lọc trạng thái và lịch sử.

### 4.5 Poll — thẻ và xác nhận vote

~~~text
┌─────────────────────────────────────────────┐
│ ĐANG DIỄN RA · kết thúc 20:00, 20/12 (UTC+7)│
│ Bình chọn ảnh đại diện                       │
│ Mô tả ngắn / mục đích                        │
│                                               │
│ ○ [Ảnh A]  Phương án A                       │
│   125 phiếu · 50%  ██████████░░              │
│ ○ [Ảnh B]  Phương án B                       │
│    75 phiếu · 30%  ██████░░░░░░              │
│ ○ [Ảnh C]  Phương án C                       │
│    50 phiếu · 20%  ████░░░░░░░░              │
│ [Bình chọn]                                   │
│ Kết quả cập nhật trong thời gian bình chọn.   │
└─────────────────────────────────────────────┘

Sau khi chọn và bấm Bình chọn:
┌─────────────────────────────────────────────┐
│ Xác nhận lựa chọn                            │
│ Bạn chọn: [Ảnh B]                            │
│ Mỗi tài khoản chỉ được bình chọn một lần.     │
│ Bạn không thể đổi phiếu sau khi xác nhận.     │
│ [Quay lại chọn]             [Xác nhận phiếu] │
└─────────────────────────────────────────────┘
~~~

Sau xác nhận thành công, option được chọn khóa; có thông báo **Bạn đã bình chọn** và kết quả vẫn hiển thị live. Thanh tỷ lệ đi kèm số phiếu và phần trăm dạng chữ, không phụ thuộc màu sắc.

### 4.6 Quản lý — tạo poll

~~~text
┌─────────────────────────────────────────────────────────────────────┐
│ Quản lý trang nghệ sĩ / Bình chọn / Tạo mới                         │
│ Loại: ( ) Ảnh đại diện ( ) Ảnh bìa ( ) Tên fandom                  │
│ Tiêu đề [........................................................]  │
│ Mô tả   [........................................................]  │
│ Phương án: [Tải ảnh / nhập tên] [Alt text / nguồn] [Xóa] [+ Thêm]  │
│ Bắt đầu [dd/mm/yyyy hh:mm]  Múi giờ: Việt Nam (UTC+7)               │
│ Kết thúc [dd/mm/yyyy hh:mm] Múi giờ: Việt Nam (UTC+7)               │
│ Kết quả trong lúc mở: hiển thị số phiếu và tỷ lệ                   │
│ [Lưu nháp] [Xem trước] [Phát hành/lên lịch]                        │
└─────────────────────────────────────────────────────────────────────┘
~~~

Sau khi bắt đầu, phương án không chỉnh sửa. Xem trước thể hiện nhãn poll, cách hiển thị option, số phiếu/tỷ lệ, giờ địa phương và lưu ý phiếu không thể đổi. Lỗi đặt cạnh trường và giữ dữ liệu đã nhập.

### 4.7 Admin — duyệt đề xuất nghệ sĩ

~~~text
┌─────────────────────────────────────────────────────────────────────┐
│ Admin / Đề xuất nghệ sĩ     [Tìm tên/nghệ danh] [Pending ▾]        │
├──────────────────────┬──────────────────────────────────────────────┤
│ Danh sách đề xuất     │ Chi tiết                                     │
│ Tên · ngày · Pending │ Tên / người gửi / thông tin bổ sung         │
│ ...                  │ Ứng viên trùng: [mở trang] [không trùng]     │
│                      │ [Duyệt / liên kết] [Từ chối] [Lý do]         │
└──────────────────────┴──────────────────────────────────────────────┘
~~~

## 5. UX Specification cho chức năng MVP

### 5.1 Điều hướng và hệ thống trạng thái

- Header/điều hướng nhất quán; breadcrumb cho trang quản lý sâu.
- Danh sách phân trang có trạng thái tải rõ; cách dùng “Tải thêm” hoặc phân trang cổ điển chốt trong prototype.
- Skeleton chỉ dùng khi bố cục đã biết; lỗi tải có nút thử lại; empty state có hành động kế tiếp hữu ích.
- Form giữ dữ liệu khi validation lỗi; lỗi server hiển thị cạnh hành động.
- Xác nhận thành công chỉ sau khi thao tác lưu thực sự thành công; hành động nguy hiểm yêu cầu xác nhận có ngữ cảnh.

### 5.2 Auth và hồ sơ

- Đăng ký yêu cầu username riêng (3–30 ký tự chữ/số/`_`) và email; tài khoản Fan phải xác minh email trước khi đăng nhập. Đăng nhập và quên mật khẩu nhận username hoặc email đã xác minh. Username tách khỏi tên hiển thị. Người dùng có thể yêu cầu gửi lại email xác minh bằng username. Sau đăng nhập, avatar mở menu hồ sơ, quản lý email và đăng xuất.
- Mật khẩu mới dài tối thiểu 8 ký tự; có nút hiện/ẩn để người dùng kiểm tra nội dung trước khi gửi.
- Email được quản lý ở trang Quản lý email; chỉ địa chỉ đã xác minh mới dùng đăng nhập hoặc khôi phục mật khẩu. Tài khoản cũ không có email nhận cảnh báo nổi bật và có thể thêm email trong trang này. Email xác minh là duy nhất, token xác minh dùng một lần và có thời hạn; SMTP gửi thư thật khi được cấu hình, Development không có SMTP dùng hộp thư giả.
- Sau đăng nhập quay về URL/hành động ban đầu nếu an toàn; nếu không, về Bảng tin.
- Đăng xuất thu hồi phiên, xóa thông tin tài khoản và CSRF khỏi bộ nhớ phía trình duyệt, rồi đưa người dùng về màn hình đăng nhập.
- Đổi mật khẩu yêu cầu phiên hợp lệ và mật khẩu hiện tại; sau đổi, thu hồi các phiên khác và xoay phiên hiện tại.
- Hồ sơ hiển thị tên, username, email, giới thiệu riêng; mỗi trường hồ sơ có chế độ Sửa/Lưu/Hủy độc lập. Email có trạng thái xác minh và liên kết sang trang quản lý email.
- Khôi phục mật khẩu dùng token một lần có hạn, chỉ lưu hash và không xác nhận email/tài khoản có tồn tại; token không hiển thị trong API/log. SMTP gửi thư thật khi được cấu hình; hộp thư giả là fallback cho Development.
- Admin đầu tiên được cấp bằng CLI bootstrap riêng sau khi kiểm tra điều kiện; không có đăng ký Admin công khai hoặc mật khẩu mặc định.

### 5.3 Khám phá nghệ sĩ

- Ô tìm kiếm nổi bật, tìm theo tên và nghệ danh; debounce/submit chốt trong thiết kế tương tác.
- Card gồm ảnh có alt, tên/nghệ danh, trạng thái xác minh, mô tả ngắn và hành động mở trang.
- Trạng thái: gợi ý trước tìm, loading, kết quả, không có kết quả (đề xuất nghệ sĩ), lỗi (thử lại).
- Trang pending/rejected không xuất hiện công khai. Xác minh dùng chữ/biểu tượng có accessible name.
- Form đề xuất giải thích kiểm tra trùng và duyệt Admin.

### 5.4 Trang nghệ sĩ

- Header có ảnh bìa/avatar, tên, xác minh, follow, tiểu sử và liên kết; điều khiển không che nội dung mobile.
- Người chưa đăng nhập được giữ đích quay lại sau auth.
- Tổng quan ưu tiên poll đang diễn ra, sau đó bài mới.
- Bài hiển thị nhãn nguồn cạnh tác giả. Nhãn “Chính thức” chỉ khi backend cấp; bài fan là “Fan chia sẻ”.
- Âm nhạc/Hình ảnh/Video/Sự kiện: không tạo nội dung hư cấu; nếu chưa có nguồn/nội dung hỗ trợ thì hiển thị empty state.
- Artist chưa xác minh có nhãn rõ; không dùng dấu tick/ngôn từ ngụ ý xác thực.

### 5.5 Bảng tin

- Nguồn mặc định là artist đang follow; feed rỗng gợi ý sang Khám phá.
- Filter “Tất cả / Chính thức / Fan chia sẻ” là lựa chọn UI; dù không lọc, nguồn phải nhìn thấy trên từng card.
- Card có tác giả, artist liên quan, nhãn nguồn, thời gian, nội dung/media, thích, bình luận và báo cáo.
- MVP ưu tiên bài mới theo thời gian; không cá nhân hóa phức tạp.
- Có trạng thái chưa follow ai, chưa có bài, lỗi mạng, tải thêm và cuối danh sách.
- Không autoplay hoặc nhúng media trái phép; media có alt text và điều khiển có nhãn.

### 5.6 Tạo bài, bình luận, reaction

- Composer chọn artist liên quan khi cần và hiển thị trước nhãn **Fan chia sẻ**.
- Công cụ quản lý Artist Manager/Admin hiển thị rõ đang đăng với tư cách trang nào.
- Validation văn bản/media hiển thị trước submit; upload có tiến trình, lỗi và thử lại.
- Bình luận có sắp xếp nhất quán; xóa có xác nhận nhẹ; quyền sửa/xóa được kiểm tra.
- Thích/bỏ thích có phản hồi tức thời nhưng hoàn nguyên nếu server từ chối; báo cáo chọn lý do và xác nhận gửi.

### 5.7 Fan Voting

**Trạng thái poll:** Sắp diễn ra, Đang diễn ra, Đã kết thúc; trạng thái suy ra từ thời gian và trạng thái quản trị. Ngày/giờ người dùng thấy ghi rõ giờ Việt Nam (UTC+7). Backend lưu UTC.

| Trạng thái người xem | Nội dung và hành động |
|---|---|
| Khách, poll mở | Phương án + số phiếu/tỷ lệ; CTA đăng nhập; giải thích cần follow. |
| Fan chưa follow | Phương án + số phiếu/tỷ lệ; CTA Follow; sau follow quay lại poll. |
| Fan đủ điều kiện, chưa vote | Chọn option; xác nhận; cảnh báo không thể đổi. |
| Đã vote | Lựa chọn ghi nhận, option khóa, kết quả live; không có CTA vote lại. |
| Poll sắp diễn ra | Giờ bắt đầu UTC+7; vote disabled. |
| Poll kết thúc | Kết quả cuối, tổng phiếu, giờ kết thúc; manager có thể thấy hành động áp dụng nếu có quyền. |
| Tài khoản không đủ điều kiện | Giải thích trung tính và đường hỗ trợ phù hợp. |

- Số phiếu và tỷ lệ hiển thị xuyên suốt lúc poll mở. Làm tròn nhất quán; tổng phiếu hiển thị để nêu mẫu số. Nếu 0 phiếu, hiện “Chưa có phiếu”.
- Một tài khoản chỉ có một phiếu mỗi poll. Trước xác nhận có thể đổi lựa chọn trong form; sau khi server xác nhận thành công, không đổi hoặc rút.
- Hộp xác nhận nêu option đã chọn và tính không đảo ngược; khóa nút gửi khi request đang xử lý. Unique constraint phía server/database là bảo vệ cuối.
- Nếu request timeout, khi tải lại phải truy vấn trạng thái phiếu hiện có; không khuyên gửi lại mù quáng.
- Nếu vote bị từ chối do hết giờ hoặc quyền follow thay đổi, tải lại trạng thái và giải thích rõ. Quy tắc thời điểm biên chốt ở Phase 2.
- Manager nhập giờ địa phương UTC+7; backend lưu UTC. Xem trước cả giờ địa phương; bắt đầu phải trước kết thúc.
- Hòa được trình bày là hòa; không tự áp dụng option. Vòng phụ là poll mới do manager chủ động tạo.
- Kết thúc poll không tự đổi avatar, cover hoặc fandom. Hành động áp dụng riêng, nêu trường và giá trị thay đổi, cần xác nhận.
- Poll ảnh có thumbnail phóng to và alt text; poll fandom dùng văn bản dễ so sánh. Tránh crop mất nội dung quan trọng.

### 5.8 Thông báo

- Danh sách phân biệt chưa đọc/đã đọc, thời gian, mô tả rõ; nhấp mở đúng nội dung.
- Empty state giải thích thông báo về bài mới/phản hồi sẽ xuất hiện tại đây.
- Chỉ người nhận xem và cập nhật trạng thái.

### 5.9 Đề xuất nghệ sĩ

- Form hỏi thông tin tối thiểu; trước gửi hiển thị artist tương tự để tránh trùng.
- Sau gửi cung cấp trạng thái Pending, Approved, Rejected với lời giải thích thân thiện.
- Người dùng không thể tự biến đề xuất thành trang công khai; Admin quyết định.

### 5.10 Báo cáo và kiểm duyệt

- Báo cáo chọn lý do, mô tả tùy chọn và xác nhận; tránh thu dữ liệu không cần.
- Người báo cáo nhận xác nhận đã gửi, không hứa trước kết quả.
- Moderator thấy ngữ cảnh cần thiết, mục tiêu, lý do và hành động; xử lý cần kết quả/audit.
- Nội dung bị ẩn/gỡ có trạng thái nhất quán và giải thích phù hợp.

### 5.11 Admin và Artist Manager

- Khu vực quản trị theo vai trò; ẩn hành động không đủ quyền nhưng API luôn kiểm tra lại.
- Duyệt đề xuất hiển thị ứng viên trùng cạnh dữ liệu; quyết định cần xác nhận và lý do phù hợp.
- Quản lý poll có preview, giờ UTC+7, khóa option sau bắt đầu, kết quả live và lịch sử.
- Áp dụng kết quả có xác nhận riêng, tóm tắt giá trị hiện tại/mới; thành công hiển thị actor/time.
- Lỗi quyền/phiên hết hạn chỉ dẫn quay lại/đăng nhập, giữ bản nháp nếu có thể.

## 6. Trợ năng, nội dung và responsive

- Heading theo thứ bậc, landmark, label form; thao tác bằng bàn phím, focus không bị che.
- Màu tương phản; trạng thái/xác minh/nguồn bài không chỉ dựa vào màu hoặc icon không nhãn.
- Media có alt phù hợp; ảnh trang trí alt rỗng; biểu đồ vote có số phiếu và tỷ lệ dạng chữ.
- Vùng chạm phù hợp mobile; lỗi đặt cạnh trường và được trình đọc màn hình thông báo.
- Tiếng Việt mặc định; định dạng số/giờ theo locale Việt Nam. Poll ghi UTC+7, backend lưu UTC.
- Desktop có thể hai cột; mobile một cột, tránh bảng/modal khó thao tác.

## 7. Phạm vi chủ động giữ ngoài thiết kế MVP

- Không thiết kế cộng đồng độc lập, chat, livestream, sự kiện đăng ký, realtime notification, badge hoặc recommendation nâng cao.
- Tab Âm nhạc/Hình ảnh/Video/Sự kiện là vị trí trải nghiệm và trạng thái trống/nguồn được duyệt; không mặc định có CMS hay ingestion riêng trong MVP.
- Không mặc định mọi artist có Artist Manager hoặc nội dung chính thức.
- Không bật email provider, object storage thật, analytics ngoài hoặc dịch vụ trả phí trong Phase 1.

## 8. Tiêu chí review và bàn giao Phase 1

- Sitemap bao quát khách, Fan, Artist Manager, Moderator và Admin.
- Luồng nêu điểm vào/ra, yêu cầu quyền, thành công, lỗi và đường quay lại cho tác vụ chính.
- Wireframe xác định thứ bậc thông tin cho Khám phá, Bảng tin, Trang nghệ sĩ, vote và trang vai trò hỗ trợ.
- UX spec mô tả auth, hồ sơ, follow, bài/feed, comment/reaction, notifications, proposal, moderation/Admin và voting.
- Poll hiển thị vote live, không đổi phiếu, yêu cầu login+follow, xác nhận không thể đảo ngược, UTC+7; backend UTC.
- Nội dung fan/chính thức phân biệt; quyền và trạng thái loading/error/empty được mô tả.
- Không mở rộng MVP ngoài phạm vi đã duyệt.

## 9. Việc còn để Phase 2–3

- Hiện thực quy tắc biên thời gian và giới hạn hủy poll đã được chốt trong Phase 3.
- Chốt session/auth, upload, nguồn ảnh/quyền sử dụng và retention.
- Hiện thực giới hạn poll, phân trang và hành vi moderation đã được ghi trong Phase 3 API contract.
- Thiết kế module boundary, threat model, document model/index, API/DTO/error contract và quy trình thay đổi schema.
- Tài liệu này chưa khóa branding, màu, typography hay component visual cuối.

