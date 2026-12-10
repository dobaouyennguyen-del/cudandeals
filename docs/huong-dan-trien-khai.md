# Hướng dẫn triển khai

Dựng lại CuDanDeals.vn từ đầu theo thứ tự: Supabase, cấu hình trang web, server AI trên Vercel, đưa giao diện lên Vercel.

Đây là hướng dẫn dựng mới trên một dự án Supabase trống, áp dụng cho phiên bản v1.0.0. Không chạy lại các file SQL dưới đây trên dự án Supabase đang dùng cho bản chạy thật.

## Chuẩn bị

- Tài khoản Supabase, Vercel và GitHub.
- Khóa API của dịch vụ AI theo chuẩn OpenAI (dùng cho server AI).

## 1. Dựng Supabase

1. Tạo dự án Supabase mới.
2. Vào **SQL Editor**, bấm **New query**, dán nội dung từng file trong thư mục `database/` rồi bấm **Run**, theo đúng thứ tự:

   | Thứ tự | File | Nội dung |
   |---|---|---|
   | 1 | `01_schema.sql` | Bảng, trigger tạo hồ sơ khi đăng ký. Chỉ chạy một lần. |
   | 2 | `02_ham_nhan_ma.sql` | Hàm `nhan_ma`, `tra_ma` |
   | 3 | `03_ham_xac_nhan_ma_va_luot_con_lai.sql` | Hàm `xac_nhan_ma`, `luot_con_lai` |
   | 4 | `04_rls.sql` | Quy tắc phân quyền (RLS) cho các bảng |
   | 5 | `06_rls_khu_nganh.sql` | Quyền thêm, sửa, xóa khu dân cư và ngành hàng của Ban quản lý |
   | 6 | `07_luot_goi_ai.sql` | Giới hạn 10 lượt gọi AI mỗi ngày cho mỗi người |
   | 7 | `08_thong_bao.sql` | Thông báo trong ứng dụng (FR-6.1): trigger báo cư dân cùng khu khi voucher được duyệt, báo Ban quản lý khi có hồ sơ đối tác mới, báo chủ cửa hàng khi hồ sơ được duyệt hoặc từ chối; hàm `tao_thong_bao_sap_het_han` báo cư dân khi voucher đã lưu còn từ 3 ngày trở xuống |
   | 8 | `09_sua_mui_gio_viet_nam.sql` | Kiểm tra ngày theo giờ Việt Nam (Asia/Ho_Chi_Minh) thay cho UTC trong hàm `nhan_ma` và chính sách cư dân xem voucher đang hiện. `02_ham_nhan_ma.sql` và `04_rls.sql` đã có sẵn bản sửa này; chạy lại file 09 không gây lỗi. |
   | 9 | `10_kho_anh.sql` | Kho ảnh trên Supabase Storage: bucket `anh` công khai (tối đa 5 MB, nhận JPG, PNG, WebP), chính sách cho mỗi người chỉ tải lên và xóa trong thư mục mang mã tài khoản của mình, cột `anh_cua_hang` (tối đa 8 ảnh) cho bảng `cua_hang` |
   | 10 | `11_quyen_doc_ma_ban_quan_ly.sql` | Chính sách cho Ban quản lý chỉ đọc bảng `ma_uu_dai`, dùng cho Tổng quan, Quản lý đối tác và Báo cáo |
   | 11 | `12_diem_danh_gia.sql` | Điểm đánh giá voucher (FR-7.3): các hàm chỉ đọc `xem_duoc_voucher`, `diem_danh_gia_voucher`, `chi_tiet_danh_gia_voucher` |

   File `05_kiem_thu_rls.sql` là bộ kiểm thử cần 6 tài khoản mẫu có sẵn, không chạy khi dựng mới.

   Sau khi chạy `10_kho_anh.sql`, vào **Storage** kiểm tra có bucket `anh` ở chế độ Public. File SQL đã tự tạo bucket và chính sách truy cập, không cần tạo bằng tay. Nếu thiếu bucket, chạy lại file này.
3. Thêm dữ liệu ban đầu. Kho mã không có file dữ liệu mẫu, nên cần thêm khu dân cư và ngành hàng trước khi có người đăng ký. Trong SQL Editor, ví dụ:

   ```sql
   insert into public.khu_dan_cu (khu_dan_cu_id, ten_khu) values ('sunrise', 'Khu dân cư Sunrise');
   insert into public.nganh_hang (nganh_hang_id, ten_nganh) values ('coffee', 'Cà phê và trà');
   ```
4. Tạo tài khoản Ban quản lý. Vai trò này không chọn được khi đăng ký. Đăng ký một tài khoản bình thường trên trang web, rồi chạy trong SQL Editor:

   ```sql
   update public.nguoi_dung set vai_tro = 'ban_quan_ly' where email = '<email của tài khoản>';
   ```
5. Vào **Authentication → URL Configuration**:
   - **Site URL:** địa chỉ trang web (xem mục 4), ví dụ `https://cudandeals.vercel.app`.
   - **Redirect URLs:** thêm từng địa chỉ trang đặt lại mật khẩu sẽ dùng, ví dụ:
     - `https://cudandeals.vercel.app/reset-password.html`
     - `https://<tài khoản>.github.io/<tên repo>/reset-password.html` (nếu dùng thêm GitHub Pages)
     - `http://127.0.0.1:5500/reset-password.html`
     - `http://localhost:5500/reset-password.html`

   `127.0.0.1` và `localhost` được tính là hai địa chỉ khác nhau, cần thêm cả hai nếu dùng cả hai.
6. Email quên mật khẩu: dịch vụ gửi email có sẵn của Supabase chỉ gửi tới địa chỉ của thành viên tổ chức Supabase và giới hạn 2 email mỗi giờ. Muốn gửi cho người khác, cấu hình SMTP riêng ở **Authentication → SMTP Settings**.

## 2. Cấu hình trang web

Mở `js/supabase-config.js`, đổi hai giá trị:

- `SUPABASE_URL`: địa chỉ dự án, có dạng `https://<mã dự án>.supabase.co`.
- `SUPABASE_KEY`: khóa **publishable** của dự án, lấy ở **Project Settings → API Keys**.

Chỉ dùng khóa publishable. Không đưa khóa secret vào mã nguồn.

## 3. Server AI trên Vercel

1. Trên Vercel chọn **Add New → Project**, chọn repo của nhóm, đặt **Root Directory** là `server`.
2. Thêm các biến môi trường (**Settings → Environment Variables**):

   | Biến | Bắt buộc | Ý nghĩa |
   |---|---|---|
   | `OPENAI_API_KEY` | Có | Khóa API của dịch vụ AI |
   | `SUPABASE_URL` | Có | Địa chỉ dự án Supabase, cùng giá trị với `js/supabase-config.js` |
   | `SUPABASE_KEY` | Có | Khóa publishable, cùng giá trị với `js/supabase-config.js` |
   | `OPENAI_BASE_URL` | Không | Địa chỉ máy chủ AI theo chuẩn OpenAI, nếu không dùng địa chỉ mặc định |
   | `AI_MODEL` | Không | Tên mô hình AI |
   | `ALLOWED_ORIGINS` | Không | Các địa chỉ trang web được gọi server, cách nhau bằng dấu phẩy, chỉ gồm tên miền và không có đường dẫn. Khi đặt biến này, danh sách mặc định (GitHub Pages của nhóm và Live Server) không còn được dùng. |

3. Bấm **Deploy**. Sau khi xong, lấy địa chỉ của dự án Vercel và sửa hằng `AI_API_URL` trong `js/api-doi-tac.js` thành `https://<tên dự án>.vercel.app/api/goi-y-voucher`.

## 4. Đưa giao diện lên Vercel

1. Đưa toàn bộ mã nguồn lên nhánh `main` của repo.
2. Trên Vercel chọn **Add New → Project**, chọn cùng repo, đặt **Project Name** là `cudandeals`, **Framework Preset** là `Other`, **Root Directory** là `./`, để trống Build Command và Output Directory, rồi bấm **Deploy**. Mỗi lần đẩy mã lên `main`, Vercel tự triển khai lại.
3. Địa chỉ trang có dạng `https://<tên dự án>.vercel.app`. Thêm tên miền này vào `ALLOWED_ORIGINS` (mục 3) và địa chỉ `reset-password.html` vào Redirect URLs (mục 1).

Giao diện cũng có thể chạy trên GitHub Pages (**Settings → Pages**, **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`). Địa chỉ GitHub Pages cũng phải có trong `ALLOWED_ORIGINS` và Redirect URLs.

## 5. Kiểm tra sau khi triển khai

- Mở địa chỉ trang bằng một máy hoặc điện thoại khác (dùng mạng di động) và đăng nhập bằng từng vai trò.
- Cư dân xem được voucher và nhận được mã; đối tác tạo được voucher (thử cả nút tự động điền bằng AI) và xác nhận được mã; Ban quản lý duyệt được cửa hàng và voucher.
- Quên mật khẩu: email đến, mở liên kết, đặt được mật khẩu mới.
- Mở F12, tab Console không có lỗi từ mã của trang.
- Dự án Supabase gói miễn phí tự tạm dừng sau 1 tuần không hoạt động. Vào trang quản lý Supabase để khôi phục dự án trước mỗi buổi demo hoặc chấm bài.
