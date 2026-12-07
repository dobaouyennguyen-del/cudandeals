# Bảng trường hợp kiểm thử CuDanDeals

Kết quả chạy ngày 4/12/2026 bằng `npm test`: 12 Pass, 1 Fail (TC-06). TC-06 được chạy lại ngày 7/12/2026 sau khi sửa BUG-01 và đạt (CI xanh trên Pull Request #3). Mỗi ca tự tạo dữ liệu riêng nên chạy độc lập.

**Giải thích tên dùng trong bảng**

- `dichLoi`, `chuyenVoucher`, `taiVi`: các hàm trong `js/api-cu-dan.js`. `dichLoi` đổi thông báo lỗi của database (tiếng Việt không dấu) thành câu có dấu hiển thị cho cư dân. `chuyenVoucher` đổi một dòng voucher từ database thành dữ liệu vẽ thẻ voucher, trong đó `left` là số lượt còn lại. `taiVi` tải Ví voucher và chia mã thành chưa dùng, đã dùng, hết hạn.
- `nhan_ma`, `tra_ma`, `xac_nhan_ma`, `luot_con_lai`: các hàm SQL trong thư mục `database/`.
- Trạng thái mã: `chua_dung` (đang giữ), `da_dung`, `da_tra`, `het_han`.

|ID|Chức năng|Mức|Kỹ thuật|Tiền điều kiện|Dữ liệu vào|Bước thực hiện|Kết quả mong đợi|Kết quả thực tế|Trạng thái|
|---|---|---|---|---|---|---|---|---|---|
|TC-01|Nhận mã|Unit|Phân vùng tương đương|Không cần database|Thông báo lỗi "Voucher da het luot"|Gọi dichLoi|Hiển thị "Voucher đã hết lượt nhận."|Đúng như mong đợi|Pass|
|TC-02|Nhận mã|Unit|Phân vùng tương đương|Không cần database|Thông báo lỗi "Ban da giu ma cua voucher nay"|Gọi dichLoi|Hiển thị "Bạn đã giữ mã của voucher này. Xem trong Ví voucher."|Đúng như mong đợi|Pass|
|TC-03|Nhận mã|Unit|Phân vùng tương đương|Không cần database|Thông báo lỗi "Ban dang giu toi da 10 ma chua dung"|Gọi dichLoi|Hiển thị "Bạn đang giữ tối đa 10 mã chưa dùng. Hãy dùng hoặc trả bớt mã."|Đúng như mong đợi|Pass|
|TC-04|Nhận mã|Unit|Giá trị biên|Một dòng voucher bất kỳ|Số lượt còn lại bằng 0|Gọi chuyenVoucher|Trường left bằng 0, không bị trống hay âm|left bằng 0|Pass|
|TC-05|Trả mã|Unit|Phân vùng tương đương|Ví giả lập có đúng một mã|Mã ở trạng thái da_tra|Gọi taiVi|Mã không xuất hiện trong cả ba danh sách chưa dùng, đã dùng, hết hạn|Cả ba danh sách đều trống|Pass|
|TC-06|Xác nhận mã|Unit|Phân vùng tương đương|Ví giả lập có một mã đã dùng|Trạng thái da_dung, thoi_diem_dung là 14:30 ngày 18/10/2026 (giờ Việt Nam)|Gọi taiVi, đọc usedAt của mã đầu tiên|usedAt là "14:30 · 18/10/2026"|Ngày 4/12: usedAt là chuỗi rỗng (lỗi BUG-01). Ngày 7/12 sau khi sửa: usedAt là "14:30 · 18/10/2026"|Pass (đã sửa BUG-01)|
|TC-07|Nhận mã|Integration|Giá trị biên|Một cư dân, 11 voucher, mỗi voucher còn 1 lượt|Nhận 10 mã khác nhau, rồi thử nhận mã thứ 11 (quy định tối đa 10 mã chưa dùng)|Gọi nhan_ma 11 lần|Mã thứ 10 nhận được. Mã thứ 11 bị từ chối với thông báo chứa "toi da 10". Database có đúng 10 mã chưa dùng|Nhận được mã thứ 10, mã thứ 11 bị từ chối, database giữ đúng 10 mã chưa dùng|Pass|
|TC-08|Trả mã|Integration|Chuyển trạng thái|Voucher còn 1 lượt, cư dân đã nhận mã còn hạn (lượt còn lại là 0)|Mã còn hạn|Gọi tra_ma, đọc lại bảng ma_uu_dai và luot_con_lai|Mã chuyển sang da_tra. Lượt còn lại tăng từ 0 lên 1|Mã chuyển sang da_tra, lượt còn lại tăng từ 0 lên 1|Pass|
|TC-09|Trả mã|Integration|Giá trị biên|Cư dân đã nhận một mã|Hạn giữ chỗ vừa bằng thời điểm hiện tại|Đặt han_giu_cho bằng now() rồi gọi tra_ma|Bị từ chối với thông báo chứa "het han giu cho". Mã không thành da_tra. Lượt còn lại là 1 vì mã đã hết hạn giữ|Hệ thống từ chối trả mã đã hết hạn giữ chỗ, mã không thành da_tra, lượt còn lại bằng 1|Pass|
|TC-10|Xác nhận mã|Integration|Giá trị biên|Mã còn hạn, người thao tác là chủ cửa hàng đã được duyệt|Tổng hóa đơn bằng 0|Gọi xac_nhan_ma|Mã chuyển sang da_dung, có ghi thoi_diem_dung, tong_hoa_don bằng 0, lượt còn lại bằng 0|Mã chuyển sang da_dung, có thời điểm sử dụng, tổng hóa đơn bằng 0, lượt còn lại bằng 0|Pass|
|TC-11|Xác nhận mã|Integration|Giá trị biên|Như TC-10, dữ liệu tạo riêng|Tổng hóa đơn bằng -1|Gọi xac_nhan_ma|Bị từ chối với thông báo chứa "Tong hoa don khong hop le". Mã vẫn là chua_dung|Hệ thống từ chối hóa đơn âm, mã vẫn ở trạng thái chua_dung|Pass|
|TC-12|Xác nhận mã|Integration|Chuyển trạng thái|Như TC-10, dữ liệu tạo riêng|Tổng hóa đơn 50.000, sau đó 60.000|Gọi xac_nhan_ma hai lần cho cùng một mã|Lần hai bị từ chối với thông báo chứa "da duoc su dung". Mã giữ da_dung và tổng hóa đơn 50.000|Lần xác nhận thứ hai bị từ chối, tổng hóa đơn vẫn là 50.000|Pass|
|TC-13|Nhận mã|E2E|Phân vùng tương đương (luồng đúng)|Dự án Supabase test, cư dân thử đủ điều kiện, voucher đang chạy còn lượt|ID của voucher test|Đăng nhập trên trình duyệt, mở chi tiết voucher, bấm nhận mã, mở Ví|Lệnh nhan_ma thành công. Mã dạng CDD-XXXXXXXX (8 ký tự chữ và số), trạng thái chua_dung, giống nhau trên popup và trong Ví. Sau test mã được trả lại|Mã trên popup trùng với mã trong Ví voucher, mã được trả lại sau khi kiểm thử|Pass|
