# Kế hoạch kiểm thử CuDanDeals (Nhóm 13, IE104)

## Kiểm thử bài thực hành (TC-01 đến TC-13)

**Phạm vi.** Nhóm lựa chọn kiểm thử ba chức năng chính trong quá trình nhận và sử dụng mã ưu đãi:

- **Nhận mã:** cư dân bấm nhận voucher, hệ thống giữ chỗ một lượt và cấp mã dạng CDD-XXXXXXXX.
- **Trả mã:** cư dân trả lại mã chưa dùng, lượt được hoàn lại cho cư dân khác.
- **Xác nhận mã:** cửa hàng nhập hóa đơn tại quầy, mã chuyển sang đã dùng và ghi thời điểm dùng.

Nhóm chọn ba chức năng này vì đây là nghiệp vụ cốt lõi của hệ thống. Nếu các chức năng này hoạt động không chính xác, hệ thống có thể ghi nhận sai số lượt ưu đãi còn lại, ảnh hưởng đến quyền lợi của cư dân và số liệu của cửa hàng.

| Chức năng | Tần suất | Thiệt hại | Rủi ro | Mức kiểm thử và lý do lựa chọn |
|---|---:|---:|---:|---|
| Nhận mã | 3 | 3 | 9 | Unit: thông báo lỗi và số lượt hiển thị cho cư dân. Integration: giới hạn 10 mã chưa dùng. E2E: nhận mã qua trình duyệt thật và đối chiếu mã trong Ví. Đây là chức năng có rủi ro cao nhất nên nhóm kiểm thử ở cả ba mức. |
| Xác nhận mã | 2 | 3 | 6 | Unit: giờ dùng hiển thị trong Ví. Integration: tổng hóa đơn hợp lệ, một mã chỉ dùng một lần. Việc xác nhận sai có thể ảnh hưởng đến quyền lợi của cư dân và cửa hàng. |
| Trả mã | 2 | 2 | 4 | Unit: mã đã trả không còn trong Ví. Integration: hoàn lượt và kiểm tra hạn giữ chỗ. Nếu lượt ưu đãi không được hoàn lại chính xác, cư dân khác có thể mất cơ hội nhận mã. |

Điểm tần suất và thiệt hại theo thang 1–3 do nhóm tự ước lượng. Rủi ro là tích hai điểm. Nhóm xây dựng 6 unit test, 6 integration test và 1 E2E test. Các quy tắc nghiệp vụ quan trọng của CuDanDeals (giới hạn 10 mã, hoàn lượt, hạn giữ chỗ, xác nhận hóa đơn) được xử lý trực tiếp bằng hàm SQL trong cơ sở dữ liệu, nên nhóm dành nhiều ca integration để kiểm tra dữ liệu và sự thay đổi trạng thái mã. E2E chỉ viết một ca cho chức năng nhận mã vì đây là luồng có rủi ro cao nhất, đồng thời E2E chạy chậm và dễ hỏng vì lý do ngoài code.

**Môi trường test.** Node 22.15 trở lên (nhóm dùng Node 24), `node:test`, PGlite (PostgreSQL chạy trong bộ nhớ, nạp đúng các file SQL của dự án) cho integration, Playwright (Chromium) cho E2E. Mỗi ca integration chạy trong một giao dịch rồi hoàn tác nên các ca độc lập với nhau. E2E chạy trên một dự án Supabase test riêng, không dùng database đang phát triển. Lệnh chạy: `npm test` ở thư mục gốc (xem README).

**Ngoài phạm vi.** Do thời gian thực hành giới hạn trong 90 phút, nhóm chưa kiểm thử các chức năng duyệt cửa hàng, gợi ý voucher bằng AI và báo cáo thống kê. Kiểm thử hiệu năng khi nhiều người dùng truy cập cùng lúc và kiểm thử trên nhiều trình duyệt cũng nằm ngoài phạm vi. Integration test gọi trực tiếp hàm SQL nên chưa kiểm tra lớp truy cập qua API của Supabase.

**Phân công.**

- Nguyễn Đỗ Bảo Uyên (trưởng nhóm): viết kế hoạch và bảng test case, tổng hợp kết quả, nộp bài.
- Huỳnh Nguyễn Thảo Uyên: unit test (TC-01 đến TC-06).
- Nguyễn Ngọc Tường Vi: integration test (TC-07 đến TC-12).
- Văn Thanh Thảo: E2E test (TC-13), dự án Supabase test và theo dõi BUG-01.

Cả nhóm cùng chạy lại `npm test`, đối chiếu kết quả.
## Kiểm thử CI của phiên bản 1.0.0

Phần trên là kế hoạch của bài thực hành (13 ca, kết quả ngày 04/12 và 07/12/2026), được giữ nguyên làm lịch sử. Đến phiên bản 1.0.0, bộ kiểm thử tự động được mở rộng và chạy trên GitHub Actions.

**Phạm vi.** Lệnh `npm run test:ci` chạy 53 ca trong 5 tệp:

| Tệp | Mức | Số ca | Nội dung |
|---|---|---:|---|
| `tests/unit/ui.test.mjs` | Unit | 6 | Thông báo lỗi khi nhận mã, số lượt còn lại, Ví voucher (TC-01 đến TC-06 của bài thực hành) |
| `tests/unit/analytics.test.mjs` | Unit | 6 | Nạp Google Analytics chỉ trên Production, gửi sự kiện `app_error` và các trường hợp bỏ qua |
| `tests/integration/sql.test.mjs` | Integration | 10 | Hàm `nhan_ma`, `tra_ma`, `xac_nhan_ma` (TC-07 đến TC-12 của bài thực hành) và thông báo trong `database/08_thong_bao.sql` |
| `tests/integration/danh-gia.test.mjs` | Integration | 9 | Hàm điểm đánh giá trong `database/12_diem_danh_gia.sql`: điểm trung bình, phân bố sao, không lộ dữ liệu nhạy cảm, quyền gọi hàm |
| `tests/integration/rls.test.mjs` | Integration | 22 | Phân quyền RLS: 20 ca tương ứng `database/05_kiem_thu_rls.sql` trên 6 tài khoản mẫu và 2 ca về khóa tài khoản |

**Môi trường.** Node 24 trên GitHub Actions (`.github/workflows/ci.yml`), biến `TZ=Asia/Ho_Chi_Minh`. Các ca integration dùng PGlite, không kết nối dự án Supabase. CI chạy khi có push hoặc Pull Request vào `develop` và `main`. Bài E2E (TC-13) không nằm trong CI, chạy riêng bằng `npm test` trên dự án Supabase test.

**Kết quả.** Lần chạy ngày 11/12/2026 trên mã của phiên bản 1.0.0: 53/53 đạt. Chi tiết từng ca ở `docs/TEST_CASES.md`.
