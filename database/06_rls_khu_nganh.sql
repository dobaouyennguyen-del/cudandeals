-- CuDanDeals.vn - Quyen them, sua, xoa khu dan cu va nganh hang cho Ban quan ly (FR-4.3, FR-4.6)
-- Chay sau 04_rls.sql. Co the chay lai nhieu lan.
-- Quyen doc cua hai bang da co o 04_rls.sql. Xoa mot khu hoac nganh dang duoc tham chieu bi chan boi khoa ngoai (loi 23503).

-- Policy: khu_dan_cu
drop policy if exists "ban quan ly them khu dan cu" on public.khu_dan_cu;
create policy "ban quan ly them khu dan cu" on public.khu_dan_cu for insert to authenticated
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly sua khu dan cu" on public.khu_dan_cu;
create policy "ban quan ly sua khu dan cu" on public.khu_dan_cu for update to authenticated
  using ((select public.la_ban_quan_ly()))
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly xoa khu dan cu" on public.khu_dan_cu;
create policy "ban quan ly xoa khu dan cu" on public.khu_dan_cu for delete to authenticated
  using ((select public.la_ban_quan_ly()));

-- Policy: nganh_hang
drop policy if exists "ban quan ly them nganh hang" on public.nganh_hang;
create policy "ban quan ly them nganh hang" on public.nganh_hang for insert to authenticated
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly sua nganh hang" on public.nganh_hang;
create policy "ban quan ly sua nganh hang" on public.nganh_hang for update to authenticated
  using ((select public.la_ban_quan_ly()))
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly xoa nganh hang" on public.nganh_hang;
create policy "ban quan ly xoa nganh hang" on public.nganh_hang for delete to authenticated
  using ((select public.la_ban_quan_ly()));
