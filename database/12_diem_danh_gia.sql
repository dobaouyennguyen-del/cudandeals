-- =====================================================================
-- CuDanDeals.vn - 12: Diem danh gia that cho the voucher, bo loc va trang chi tiet (FR-7.3, FR-3.8)
-- Van de: bang voucher khong co diem_danh_gia / so_danh_gia, nen giao dien luon hien 0 sao.
-- Giai phap: ba ham CHI DOC, khong sua bang, policy hay trigger nao dang co.
--   xem_duoc_voucher(uuid)                   : kiem tra quyen xem voucher (noi bo, khong cap quyen goi)
--   diem_danh_gia_voucher(uuid[])            : diem trung binh + so luot cho nhieu voucher
--   chi_tiet_danh_gia_voucher(uuid, integer) : diem, phan bo sao, danh sach binh luan cua 1 voucher
-- Vi sao can ham: bang danh_gia chi co ma_uu_dai_id, muon biet voucher nao phai noi qua ma_uu_dai,
--   ma quyen doc ma_uu_dai gioi han theo tai khoan. Ham chay voi quyen chu so huu (security definer)
--   nhung tu kiem tra lai quyen xem voucher, va khong bao gio tra user_id, email, so dien thoai, ma uu dai.
-- Cach chay: Supabase > SQL Editor > New query > dan toan bo file > Run.
-- An toan chay lai nhieu lan (create or replace).
-- =====================================================================

-- 1. Quyen xem voucher: lap lai cac policy doc voucher o 04_rls.sql
create or replace function public.xem_duoc_voucher(p_voucher_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.voucher v
    where v.voucher_id = p_voucher_id
      and (
        (select public.la_ban_quan_ly())
        or v.cua_hang_id = (select public.cua_hang_cua_toi())
        or ((select public.rls_vai_tro()) = 'cu_dan' and (
              (v.trang_thai in ('dang_chay', 'het_luot')
               and (v.ngay_bat_dau  is null or v.ngay_bat_dau  <= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
               and (v.ngay_ket_thuc is null or v.ngay_ket_thuc >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
               and (v.pham_vi = 'cong_khai' or v.khu_dan_cu_id = (select public.rls_khu())))
              or public.rls_da_nhan_hoac_luu(v.voucher_id)))
      )
  );
$$;

-- 2. Diem trung binh nhieu voucher. Chua co danh gia: diem_trung_binh = null, so_danh_gia = 0.
--    Voucher nguoi goi khong duoc xem thi khong co dong nao.
create or replace function public.diem_danh_gia_voucher(p_voucher_ids uuid[])
returns table (voucher_id uuid, diem_trung_binh numeric, so_danh_gia integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.voucher_id,
         round(avg(dg.so_sao)::numeric, 1),
         count(dg.danh_gia_id)::integer
  from unnest(p_voucher_ids) as ids(id)
  join public.voucher v on v.voucher_id = ids.id
  left join public.ma_uu_dai m on m.voucher_id = v.voucher_id
  left join public.danh_gia dg on dg.ma_uu_dai_id = m.ma_uu_dai_id
  where public.xem_duoc_voucher(v.voucher_id)
  group by v.voucher_id;
$$;

-- 3. Chi tiet mot voucher, tra ve jsonb:
--    { voucher_id, so_danh_gia, diem_trung_binh, phan_bo: {"5":n,...,"1":n},
--      danh_sach: [ { so_sao, noi_dung, ngay_danh_gia, ten_hien_thi, phan_hoi, ngay_phan_hoi } ] }
--    Voucher khong duoc xem: tra null. Ten rut gon: "Nguyen G." (ho + chu cai dau cua ten cuoi);
--    mot tu: "Cu dan G."; trong: "Cu dan".
create or replace function public.chi_tiet_danh_gia_voucher(p_voucher_id uuid, p_gioi_han integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tong jsonb;
  v_ds   jsonb;
begin
  if not public.xem_duoc_voucher(p_voucher_id) then
    return null;
  end if;

  select jsonb_build_object(
           'voucher_id', p_voucher_id,
           'so_danh_gia', count(dg.danh_gia_id),
           'diem_trung_binh', round(avg(dg.so_sao)::numeric, 1),
           'phan_bo', jsonb_build_object(
             '5', count(*) filter (where dg.so_sao = 5),
             '4', count(*) filter (where dg.so_sao = 4),
             '3', count(*) filter (where dg.so_sao = 3),
             '2', count(*) filter (where dg.so_sao = 2),
             '1', count(*) filter (where dg.so_sao = 1)))
    into v_tong
  from public.ma_uu_dai m
  join public.danh_gia dg on dg.ma_uu_dai_id = m.ma_uu_dai_id
  where m.voucher_id = p_voucher_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'so_sao', t.so_sao,
           'noi_dung', t.noi_dung,
           'ngay_danh_gia', t.ngay_danh_gia,
           'ten_hien_thi', t.ten,
           'phan_hoi', t.phan_hoi,
           'ngay_phan_hoi', t.ngay_phan_hoi) order by t.ngay_danh_gia desc), '[]'::jsonb)
    into v_ds
  from (
    select dg.so_sao, dg.noi_dung, dg.ngay_danh_gia, dg.phan_hoi, dg.ngay_phan_hoi,
           case
             when n.p[1] = '' then 'Cư dân'
             when array_length(n.p, 1) = 1 then 'Cư dân ' || upper(left(n.p[1], 1)) || '.'
             else n.p[1] || ' ' || upper(left(n.p[array_length(n.p, 1)], 1)) || '.'
           end as ten
    from public.ma_uu_dai m
    join public.danh_gia dg on dg.ma_uu_dai_id = m.ma_uu_dai_id
    join public.nguoi_dung nd on nd.user_id = m.cu_dan_id
    cross join lateral (
      select regexp_split_to_array(btrim(coalesce(nd.ho_ten, '')), '\s+') as p
    ) n
    where m.voucher_id = p_voucher_id
    order by dg.ngay_danh_gia desc
    limit least(greatest(p_gioi_han, 1), 50)
  ) t;

  return v_tong || jsonb_build_object('danh_sach', v_ds);
end;
$$;

-- Quyen goi: ham 1 chi dung noi bo; ham 2 va 3 chi cho nguoi da dang nhap
revoke all on function public.xem_duoc_voucher(uuid) from public, anon, authenticated;
revoke all on function public.diem_danh_gia_voucher(uuid[]) from public, anon;
revoke all on function public.chi_tiet_danh_gia_voucher(uuid, integer) from public, anon;
grant execute on function public.diem_danh_gia_voucher(uuid[]) to authenticated;
grant execute on function public.chi_tiet_danh_gia_voucher(uuid, integer) to authenticated;
