-- Dữ liệu cho dự án Supabase TEST (không chạy trên dự án thật của nhóm).
-- Trước khi chạy: Authentication > Users > Add user > Create new user (bật Auto Confirm User) cho hai email:
--   cudan.test@example.com  (cư dân dùng để chạy E2E, đặt mật khẩu tùy ý và ghi vào .env.test ở thư mục gốc dự án)
--   doitac.test@example.com (chủ cửa hàng test, mật khẩu tùy ý)
-- Sau đó dán file này vào SQL Editor và Run.

-- Tạo hồ sơ cho các tài khoản đã tạo trước khi chạy 01_thiet_lap.sql (lúc đó trigger chưa tồn tại).
insert into public.nguoi_dung (user_id, email, vai_tro)
select id, email, 'cu_dan' from auth.users
on conflict (user_id) do nothing;

insert into public.khu_dan_cu (khu_dan_cu_id, ten_khu) values ('test', 'Khu thử nghiệm')
  on conflict do nothing;
insert into public.nganh_hang (nganh_hang_id, ten_nganh) values ('coffee', 'Cà phê')
  on conflict do nothing;

update public.nguoi_dung set vai_tro = 'doi_tac', ho_ten = 'Đối tác thử nghiệm'
  where email = 'doitac.test@example.com';
update public.nguoi_dung set vai_tro = 'cu_dan', ho_ten = 'Cư dân thử nghiệm', khu_dan_cu_id = 'test'
  where email = 'cudan.test@example.com';

insert into public.cua_hang (cua_hang_id, chu_so_huu_id, nganh_hang_id, ten_cua_hang, dia_chi, trang_thai_duyet)
select '22222222-2222-4222-8222-222222222222', user_id, 'coffee', 'Quán thử nghiệm', 'Địa chỉ thử nghiệm', 'da_duyet'
  from public.nguoi_dung where email = 'doitac.test@example.com'
  on conflict do nothing;

insert into public.voucher (voucher_id, cua_hang_id, nganh_hang_id, pham_vi, tieu_de, mo_ta, dieu_kien,
                            loai_uu_dai, gia_tri, ngay_bat_dau, ngay_ket_thuc, so_luot_toi_da, trang_thai, ngay_duyet)
values ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'coffee', 'cong_khai',
        'Giảm 20% đồ uống (thử nghiệm)', 'Voucher dùng cho kiểm thử E2E', 'Áp dụng tại quầy',
        'giam_phan_tram', 20, date '2026-12-01', date '2027-12-31', 50, 'dang_chay', now())
on conflict do nothing;

select u.email, u.vai_tro, u.khu_dan_cu_id from public.nguoi_dung u order by u.email;
select voucher_id, tieu_de, trang_thai from public.voucher;
