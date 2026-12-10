# Danh sách lỗi

## BUG-01: Ví voucher không hiển thị giờ dùng mã

**Trạng thái: Đã sửa** trong Pull Request #3 (đã merge vào nhánh `develop`) và đã kiểm chứng trên bản Staging ngày 07/12/2026. Chưa phát hành lên Production.

**Cập nhật ngày 11/12/2026: Đã phát hành lên Production** trong phiên bản v1.0.0. Pull Request #28 (từ `develop`) đã merge vào `main` và được gắn tag `v1.0.0`. Hàm `taiVi` trong `js/api-cu-dan.js` của bản v1.0.0 đọc giờ dùng từ cột `thoi_diem_dung`. TC-06 đạt trong lần chạy `npm run test:ci` của phiên bản này.

**Mức độ nghiêm trọng: Thấp.** Chỉ ảnh hưởng phần hiển thị lịch sử trong Ví. Việc xác nhận mã và lưu giờ dùng vào database vẫn đúng.

### Bước tái hiện

Cách 1, trên trang demo (đã làm thủ công):

1. Mở `https://cudandeals.vercel.app/` và đăng nhập bằng tài khoản cư dân thử `minhtu@gmail.com`. Tài khoản này có 2 mã đã dùng, cả hai đều có `thoi_diem_dung` trong database.
2. Vào Ví voucher, chọn tab Đã dùng.
3. Xem dòng "Đã dùng lúc" ở mã `CDD-B0A652A2` và `CDD-4B619140`.

Cách 2, bằng test tự động:

1. Mở terminal ở thư mục gốc dự án và chạy `npm test`.
2. Xem kết quả TC-06 trong `tests/unit/ui.test.mjs`.

### Kết quả mong đợi

Mỗi mã đã dùng hiển thị giờ dùng theo giờ Việt Nam, ví dụ "Đã dùng lúc 14:30 · 18/10/2026". Với dữ liệu giả lập của TC-06, `usedAt` phải bằng `14:30 · 18/10/2026`.

### Kết quả thực tế

Trên trang demo, nhãn "Đã dùng lúc" hiện ra nhưng phần ngày giờ phía sau để trống ở cả hai mã. Trong TC-06, `usedAt` nhận chuỗi rỗng thay vì `14:30 · 18/10/2026`.

![Trước khi sửa: dòng Đã dùng lúc để trống](minh-chung/BUG-01_truoc-khi-sua.png)

### Test phát hiện

TC-06 (Unit, `tests/unit/ui.test.mjs`) không đạt vì `usedAt` trả về chuỗi rỗng. TC-10 (Integration) đạt, xác nhận hàm SQL `xac_nhan_ma` đã ghi thời điểm sử dụng vào cột `thoi_diem_dung`. Qua đối chiếu mã nguồn, nhóm xác định lỗi nằm ở bước chuyển dữ liệu để hiển thị trên giao diện.

### Nguyên nhân

Trong `js/api-cu-dan.js` (hàm `taiVi`, dòng 230), mã đọc giờ dùng từ các cột `ngay_su_dung`, `ngay_dung` hoặc `ngay_xac_nhan`. Các cột này không tồn tại trong bảng `ma_uu_dai`. Cột đúng là `thoi_diem_dung`, nên `ngayGio` nhận giá trị rỗng và trả về chuỗi rỗng.

### Cách sửa

Đổi `ngayGio(m.ngay_su_dung ?? m.ngay_dung ?? m.ngay_xac_nhan)` thành `ngayGio(m.thoi_diem_dung)` ở `js/api-cu-dan.js`, dòng 230 (1 file, 1 dòng). Bảo Uyên sửa, Thanh Thảo (người phụ trách file) review.

### Kiểm chứng sau khi sửa

- Pull Request #2 (chưa sửa): CI báo đỏ, 11 đạt, 1 lỗi (TC-06). Pull Request #3 (đã sửa): CI báo xanh, 4 kiểm tra đạt.
- Trên bản Staging (nhánh `develop`), tài khoản cư dân thử có mã `CDD-8D7C2440`, tab Đã dùng hiển thị "Đã dùng lúc 09:37 · 29/11/2026", khớp với `thoi_diem_dung` lưu trong database.

![Sau khi sửa: hiển thị 09:37 · 29/11/2026](minh-chung/BUG-01_sau-khi-sua.png)

Ảnh "trước" chụp trên GitHub Pages (nhánh `main`, chưa có bản sửa), ảnh "sau" chụp trên Staging.
