# CuDanDeals · 13 trường hợp kiểm thử

Kết quả lần chạy trên bản 2b7e5cb. Cập nhật hai cột cuối khi chạy lại. Mỗi ca tự chuẩn bị dữ liệu.

|ID|Chức năng|Mức|Kỹ thuật|Tiền điều kiện|Dữ liệu vào|Bước thực hiện|Kết quả mong đợi|Kết quả thực tế|Trạng thái|
|---|---|---|---|---|---|---|---|---|---|
|TC-01|Nhận|Unit|Phân vùng tương đương|Thông báo SQL|Voucher da het luot|Gọi dichLoi|Voucher đã hết lượt nhận.|Voucher đã hết lượt nhận.|Pass|
|TC-02|Nhận|Unit|Phân vùng tương đương|Thông báo SQL|Ban da giu ma cua voucher nay|Gọi dichLoi|Báo đã giữ mã và hướng dẫn xem trong Ví|Báo đã giữ mã và hướng dẫn xem trong Ví|Pass|
|TC-03|Nhận|Unit|Phân vùng tương đương|Thông báo SQL|Lỗi giữ tối đa 10 mã|Gọi dichLoi|Báo tối đa 10 và hướng dẫn dùng hoặc trả|Báo tối đa 10 và hướng dẫn dùng hoặc trả|Pass|
|TC-04|Nhận|Unit|Giá trị biên|Có dữ liệu voucher|0 lượt|Gọi chuyenVoucher|left bằng 0|left bằng 0|Pass|
|TC-05|Trả|Unit|Chuyển trạng thái|Ví giả lập chỉ có một mã|da_tra|Gọi taiVi|Các danh sách chưa dùng, đã dùng, hết hạn đều trống|Các danh sách chưa dùng, đã dùng, hết hạn đều trống|Pass|
|TC-06|Xác nhận|Unit|Chuyển trạng thái|Ví giả lập có mã đã dùng|thoi_diem_dung 14:30 ngày 18/10/2026 giờ VN|Gọi taiVi và đọc usedAt|14:30 · 18/10/2026|Chuỗi rỗng, BUG-01|Fail|
|TC-07|Nhận|Integration|Giá trị biên|Cư dân và 11 voucher còn lượt|9 mã đang giữ|Nhận mã thứ 10 rồi thử thứ 11|Lần 10 được, lần 11 báo tối đa 10, DB giữ đúng 10|Lần 10 được, lần 11 báo tối đa 10, DB giữ đúng 10|Pass|
|TC-08|Trả|Integration|Chuyển trạng thái|Voucher một lượt đã được giữ|Mã còn hạn|Gọi tra_ma rồi đọc DB và luot_con_lai|da_tra, lượt từ 0 lên 1|da_tra, lượt từ 0 lên 1|Pass|
|TC-09|Trả|Integration|Giá trị biên|Mã chưa dùng|Hạn bằng now() trong cùng giao dịch|Gọi tra_ma|Báo hết hạn, không chuyển da_tra, còn 1 lượt|Báo hết hạn, không chuyển da_tra, còn 1 lượt|Pass|
|TC-10|Xác nhận|Integration|Giá trị biên|Đối tác đúng cửa hàng đã duyệt, mã còn hạn|Hóa đơn 0|Gọi xac_nhan_ma|da_dung, ghi thời điểm, hóa đơn 0, còn 0 lượt|da_dung, ghi thời điểm, hóa đơn 0, còn 0 lượt|Pass|
|TC-11|Xác nhận|Integration|Giá trị biên|Như TC-10 với dữ liệu riêng|Hóa đơn -1|Gọi xac_nhan_ma|Báo tổng hóa đơn không hợp lệ, vẫn chua_dung|Báo tổng hóa đơn không hợp lệ, vẫn chua_dung|Pass|
|TC-12|Xác nhận|Integration|Chuyển trạng thái|Như TC-10 với dữ liệu riêng|50.000 rồi 60.000|Xác nhận cùng mã hai lần|Lần hai báo đã dùng, giữ da_dung và 50.000|Lần hai báo đã dùng, giữ da_dung và 50.000|Pass|
|TC-13|Nhận|E2E|Phân vùng tương đương|Cư dân test đủ điều kiện, voucher đang chạy còn lượt|ID voucher test|Đăng nhập, mở chi tiết, nhận mã, xem Ví|RPC thành công, mã chua_dung dạng CDD-XXXXXXXX trùng trên popup và Ví, trả lại sau test|Mã CDD-XXXXXXXX hiện trên popup và trong Ví, mã được trả lại sau test|Pass|
