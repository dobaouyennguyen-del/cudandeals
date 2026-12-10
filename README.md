# CuDanDeals.vn

Website ưu đãi dành riêng cho cư dân. Cư dân tìm, nhận và dùng mã ưu đãi của các cửa hàng gần nơi ở; đối tác kinh doanh đăng voucher và xác nhận mã; Ban quản lý duyệt cửa hàng, duyệt voucher và quản lý khu dân cư, ngành hàng.

## Thông tin đồ án

- **Môn học:** IE104 – Internet và công nghệ web (UIT)
- **Nhóm:** Nhóm 13
- **Thành viên:** Nguyễn Đỗ Bảo Uyên (24521970, nhóm trưởng) · Văn Thanh Thảo (24521652) · Nguyễn Ngọc Tường Vi (24521988) · Huỳnh Nguyễn Thảo Uyên (24521967)
- **Ba vai trò:** Cư dân · Đối tác kinh doanh · Ban quản lý
- **Ngoài phạm vi:** thanh toán, ứng dụng di động riêng, GPS thời gian thực
- **Trình duyệt hỗ trợ:** Chrome và Edge (NFR-2)

## Phiên bản

Phiên bản hiện tại: **v1.0.0** (nhánh `main`, tag `v1.0.0`). Địa chỉ chính là bản triển khai trên Vercel.

## Liên kết

- **Địa chỉ chính (Vercel, Production):** https://cudandeals.vercel.app/
- **Bản dự phòng (GitHub Pages):** https://dobaouyennguyen-del.github.io/cudandeals/
- **Mã nguồn:** https://github.com/dobaouyennguyen-del/cudandeals
- **Tài liệu thiết kế:** `design/index.html`
- **Kiến trúc hệ thống và quy tắc điều hướng:** `docs/kien-truc-va-dieu-huong.html`
- **Hướng dẫn triển khai:** `docs/huong-dan-trien-khai.md`

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Giao diện | HTML, CSS, JavaScript, Bootstrap 5 (chạy trực tiếp, không cần build) |
| Cơ sở dữ liệu và đăng nhập | Supabase (Postgres và Auth) |
| Phân quyền | Row Level Security (RLS) theo vai trò, trong `database/04_rls.sql` và `database/06_rls_khu_nganh.sql` |
| Nhận, trả, xác nhận mã | Hàm SQL `nhan_ma`, `tra_ma`, `xac_nhan_ma` trong Supabase |
| Tạo voucher bằng AI (FR-5.1) | Server Node.js trên Vercel (`server/`); khóa API chỉ nằm ở biến môi trường của Vercel |
| Triển khai trang web | Vercel (địa chỉ chính), GitHub Pages (bản dự phòng) |

Trang cần Internet để tải Bootstrap, icon, font, Chart.js và qrcode.js từ CDN. Các màn của ba vai trò đều đọc dữ liệu thật từ Supabase, trừ màn bản đồ R-01b (`pages/resident/explore-map.html`) vẫn là bản minh họa dùng dữ liệu mẫu trong `js/mock-data.js`. Trang chủ công khai (`index.html`) cũng dùng tệp này cho phần ưu đãi và nhận xét giới thiệu, có ghi nhãn "minh họa".

## Tài khoản thử

| Vai trò | Email |
|---|---|
| Cư dân | `hoanggiang@gmail.com` |
| Đối tác | `sunrisecoffee@gmail.com` |
| Ban quản lý | `bql.sunrise@gmail.com` |

Mật khẩu không ghi trong kho mã.

## Chạy trên máy

1. Mở thư mục dự án bằng VS Code, chạy **Live Server** để trang mở tại `http://127.0.0.1:5500` hoặc `http://localhost:5500`. Hai địa chỉ này nằm trong danh sách được phép của server AI; địa chỉ khác sẽ không gọi được AI. Quên mật khẩu chỉ chạy khi địa chỉ đó có trong Redirect URLs của Supabase.
2. Máy cần có Internet.
3. Nếu dự án Supabase gói miễn phí đã bị tạm dừng do lâu không dùng, vào trang quản lý Supabase và bấm khôi phục dự án trước khi chạy.

Cách dựng lại toàn bộ hệ thống trên Supabase và Vercel mới: xem `docs/huong-dan-trien-khai.md`.

## Cấu trúc thư mục

```
index.html, login.html, register.html,
forgot-password.html, reset-password.html   Trang công khai
pages/resident/                             Màn của cư dân
pages/partner/                              Màn của đối tác
pages/admin/                                Màn của Ban quản lý
pages/common/                               Hồ sơ cá nhân, thông báo (dùng chung ba vai trò)
css/style.css                               Màu, chữ và thành phần dùng chung
js/layout.js                                Header và footer theo vai trò: <body data-role="public|resident|partner|admin">
js/components.js                            Thẻ voucher, popup mã, hộp xác nhận, toast
js/supabase-config.js                       Địa chỉ dự án và khóa publishable của Supabase
js/phien.js                                 Kiểm tra đăng nhập và vai trò, đăng xuất
js/api-cu-dan.js                            Truy vấn và hàm của cư dân
js/api-doi-tac.js                           Truy vấn và hàm của đối tác (gồm địa chỉ server AI)
js/api-ban-quan-ly.js                       Truy vấn và hàm của Ban quản lý
js/charts.js, js/map.js, js/effects.js      Biểu đồ, sơ đồ khu dân cư, hiệu ứng
js/mock-data.js                             Dữ liệu mẫu cho bản đồ minh họa R-01b và trang chủ
js/auth.js, js/firebase-config.js           Bản cũ viết cho Firebase, không còn dùng
database/                                   File SQL, chạy theo số thứ tự (xem hướng dẫn triển khai)
server/                                     Server Node.js gọi AI, triển khai trên Vercel
design/                                     Tài liệu thiết kế (Design Hub)
docs/                                       Tài liệu kiến trúc và hướng dẫn triển khai
assets/img/                                 Ảnh minh họa
```

## Danh sách màn hình

| Mã | Màn | File |
|---|---|---|
| P-01 | Trang chủ | `index.html` |
| P-02 | Đăng nhập | `login.html` |
| P-03 | Đăng ký | `register.html` |
| P-04 | Quên mật khẩu | `forgot-password.html` |
| P-05 | Đặt lại mật khẩu | `reset-password.html` |
| R-01 | Khám phá ưu đãi | `pages/resident/explore.html` |
| R-01b | Khám phá – chế độ bản đồ (FR-3.6) | `pages/resident/explore-map.html` |
| R-02 | Chi tiết voucher | `pages/resident/voucher-detail.html` |
| R-03 | Ví voucher | `pages/resident/wallet.html` |
| R-04 | Đánh giá của tôi | `pages/resident/my-reviews.html` |
| B-00/01 | Tổng quan đối tác | `pages/partner/dashboard.html` |
| B-02 | Hồ sơ cửa hàng | `pages/partner/store-profile.html` |
| B-03 | Danh sách voucher | `pages/partner/voucher-list.html` |
| B-04 | Tạo voucher (AI) | `pages/partner/create-voucher.html` |
| B-05 | Xác nhận mã | `pages/partner/confirm-redeem.html` |
| B-06 | Thống kê hiệu quả | `pages/partner/statistics.html` |
| B-07 | Đánh giá từ cư dân | `pages/partner/reviews.html` |
| A-01 | Tổng quan Ban quản lý | `pages/admin/dashboard.html` |
| A-02 | Quản lý cư dân | `pages/admin/residents.html` |
| A-03 | Quản lý và duyệt đối tác | `pages/admin/partners.html` |
| A-04 | Duyệt và gỡ voucher | `pages/admin/approve-vouchers.html` |
| A-05 | Báo cáo và thống kê | `pages/admin/reports.html` |
| A-06 | Quản lý khu dân cư | `pages/admin/residential-areas.html` |
| A-07 | Quản lý ngành hàng | `pages/admin/categories.html` |
| C-01 | Hồ sơ cá nhân, tài khoản và mật khẩu | `pages/common/profile.html` |
| C-02 | Thông báo | `pages/common/notifications.html` |

## Kiểm thử

### Kiểm thử tự động của phiên bản 1.0.0

Lệnh kiểm thử dùng cho CI, chạy với múi giờ Asia/Ho_Chi_Minh:

```
TZ=Asia/Ho_Chi_Minh npm run test:ci
```

Trên PowerShell: `$env:TZ="Asia/Ho_Chi_Minh"; npm run test:ci`.

Lần chạy ngày 11/12/2026 trên mã của phiên bản 1.0.0: 53 ca, 53 đạt, 0 không đạt.

| Tệp | Nhóm | Số ca |
|---|---|---|
| `tests/unit/ui.test.mjs` | Giao diện nhận mã và Ví voucher | 6 |
| `tests/unit/analytics.test.mjs` | Google Analytics và ghi nhận lỗi | 6 |
| `tests/integration/sql.test.mjs` | Hàm nhận, trả, xác nhận mã và thông báo | 10 |
| `tests/integration/danh-gia.test.mjs` | Điểm đánh giá voucher | 9 |
| `tests/integration/rls.test.mjs` | Phân quyền RLS | 22 |
| **Tổng** | | **53** |

GitHub Actions (`.github/workflows/ci.yml`) chạy lệnh này khi có push hoặc Pull Request vào `develop` và `main`. Bài E2E (`tests/e2e/claim.test.mjs`) không nằm trong `test:ci`, chạy riêng bằng `npm test` khi có dự án Supabase test.

### Kiểm thử bài thực hành (TC-01 đến TC-13)

Bộ kiểm thử của bài thực hành gồm 13 trường hợp: 6 unit, 6 integration và 1 E2E. Các tài liệu kiểm thử được lưu trong thư mục `docs/`:

- [Kế hoạch kiểm thử](docs/TEST_PLAN.md)
- [Bảng trường hợp kiểm thử](docs/TEST_CASES.md)
- [Kết quả chạy test](docs/test-results.txt)
- [Danh sách lỗi](docs/BUGS.md)

Yêu cầu Node 22.15 trở lên (nhóm dùng Node 24). Cài thư viện và trình duyệt cho E2E một lần:

```
npm ci
npx playwright install chromium
```

Chạy toàn bộ test bằng một lệnh:

```
npm test
```

Unit và integration chạy ngay, integration dùng PostgreSQL tạm trong bộ nhớ (PGlite), không dùng database của dự án. Test E2E (TC-13) cần một dự án Supabase test riêng. Chạy `tests/supabase/01_thiet_lap.sql` rồi `tests/supabase/02_du_lieu_test.sql` trong SQL Editor của dự án đó, sau đó tạo file `.env.test` ở thư mục gốc theo mẫu `tests/env.example`. Không có `.env.test` thì TC-13 được bỏ qua. Test từ chối chạy trên dự án Supabase đang dùng trong `js/supabase-config.js`.

Trong lần chạy ngày 04/12/2026, nhóm thực hiện 13 trường hợp kiểm thử, trong đó 12 đạt (Pass) và 1 không đạt (Fail). TC-06 phát hiện lỗi hiển thị thời điểm sử dụng mã trong Ví voucher. Chi tiết được ghi nhận trong [docs/BUGS.md](docs/BUGS.md).
