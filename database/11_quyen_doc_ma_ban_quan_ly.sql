-- 11_quyen_doc_ma_ban_quan_ly.sql — Cho Ban quản lý ĐỌC bảng mã ưu đãi (chỉ đọc, không sửa)
-- Dùng cho trang Tổng quan, Quản lý đối tác và Báo cáo: đếm lượt nhận mã, lượt đã dùng, đánh giá theo cửa hàng.
-- Chạy một lần trong SQL Editor. Chạy lại nhiều lần không lỗi. Không đổi dữ liệu, không thêm bảng hay cột.

drop policy if exists "ban quan ly doc ma uu dai" on public.ma_uu_dai;
create policy "ban quan ly doc ma uu dai" on public.ma_uu_dai for select to authenticated
  using ((select public.la_ban_quan_ly()));
