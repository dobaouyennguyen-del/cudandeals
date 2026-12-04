# BUG-01 · Ví voucher thiếu giờ dùng mã

**Mức đề xuất thấp.** Lỗi hiển thị lịch sử, chưa có bằng chứng mất dữ liệu giao dịch.

1. Chạy TC-06 bằng `npm test`. Dữ liệu giả lập có trạng thái da_dung và thoi_diem_dung bằng 2026-10-18T14:30:00+07:00.
2. Kiểm tra usedAt của phần tử đầu tiên trong danh sách đã dùng.
3. Mong đợi “14:30 · 18/10/2026” theo giờ Việt Nam. Thực tế nhận chuỗi rỗng.

TC-10 xác nhận hàm SQL lưu thoi_diem_dung. Trong js/api-cu-dan.js, taiVi đọc ngay_su_dung, ngay_dung hoặc ngay_xac_nhan. Trang wallet.html dùng usedAt để ghép dòng “Đã dùng lúc …”.

Đã tái hiện ở tầng chuyển dữ liệu JavaScript. Chưa xác nhận trực quan trên Supabase test. Để kiểm tra thủ công, xác nhận một mã thử tại quầy rồi mở Ví → Đã dùng của cư dân.

Đề xuất ưu tiên m.thoi_diem_dung khi gọi ngayGio và giữ các tên cũ nếu cần tương thích. Chạy lại TC-06 sau khi sửa. Bản này giữ nguyên mã ứng dụng để nhóm quan sát lỗi.
