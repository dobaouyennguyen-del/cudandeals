# Danh sách lỗi

## BUG-01: Ví voucher không hiển thị giờ dùng mã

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

### Test phát hiện

TC-06 (Unit, `tests/unit/ui.test.mjs`) không đạt vì `usedAt` trả về chuỗi rỗng. TC-10 (Integration) đạt, xác nhận hàm SQL `xac_nhan_ma` đã ghi thời điểm sử dụng vào cột `thoi_diem_dung`. Qua đối chiếu mã nguồn, nhóm xác định lỗi nằm ở bước chuyển dữ liệu để hiển thị trên giao diện.

### Nguyên nhân

Trong `js/api-cu-dan.js` (hàm `taiVi`, dòng 230), mã đọc giờ dùng từ các cột `ngay_su_dung`, `ngay_dung` hoặc `ngay_xac_nhan`. Các cột này không tồn tại trong bảng `ma_uu_dai`. Cột đúng là `thoi_diem_dung`, nên `ngayGio` nhận giá trị rỗng và trả về chuỗi rỗng.

### Hướng sửa đề xuất

Đổi thành `ngayGio(m.thoi_diem_dung)`. Sau khi khắc phục, nhóm sẽ chạy lại TC-06 và toàn bộ bộ kiểm thử để xác nhận lỗi đã được xử lý và không ảnh hưởng chức năng khác. Tại thời điểm lập báo cáo, lỗi vẫn chưa được khắc phục.
