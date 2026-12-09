-- 10_kho_anh.sql — Kho ảnh (Supabase Storage) và cột ảnh quán
-- Chạy một lần trong SQL Editor. Chỉ THÊM MỚI, không đổi dữ liệu cũ; chạy lại nhiều lần không lỗi.
-- Dùng cho: ảnh đại diện (nguoi_dung.anh_dai_dien), logo (cua_hang.anh), ảnh quán (cua_hang.anh_cua_hang).

-- 1. Kho ảnh công khai để xem, tối đa 5MB, chỉ nhận JPG/PNG/WebP
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anh', 'anh', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Mỗi người chỉ tải lên / xóa được trong thư mục mang mã tài khoản của chính mình: anh/<user_id>/...
drop policy if exists "tai anh vao thu muc cua minh" on storage.objects;
create policy "tai anh vao thu muc cua minh" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'anh'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "xoa anh trong thu muc cua minh" on storage.objects;
create policy "xoa anh trong thu muc cua minh" on storage.objects for delete to authenticated
  using (
    bucket_id = 'anh'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 3. Ảnh quán (tối đa 8 ảnh, kiểm tra ở cả giao diện lẫn database)
alter table public.cua_hang add column if not exists anh_cua_hang text[] not null default '{}';
alter table public.cua_hang drop constraint if exists cua_hang_anh_cua_hang_toi_da_8;
alter table public.cua_hang add constraint cua_hang_anh_cua_hang_toi_da_8
  check (cardinality(anh_cua_hang) <= 8);
