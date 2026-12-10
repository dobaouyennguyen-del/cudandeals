
-- 08_thong_bao.sql
-- FR-6.1: Thong bao trong app. Du 4 loai da khai bao o bang thong_bao:
--   1. voucher_moi   : voucher duoc duyet -> bao cu dan dung khu (trigger tren voucher)
--   2. ho_so_moi     : doi tac dang ky ho so -> bao Ban quan ly (trigger tren cua_hang)
--   3. ho_so_duyet   : Ban quan ly duyet/tu choi ho so -> bao chu cua hang (trigger tren cua_hang)
--   4. sap_het_han   : voucher cu dan da luu con <= 3 ngay -> ham tao_thong_bao_sap_het_han()
--                      do trang Thong bao goi moi khi cu dan mo trang (khop quy tac FR-6.1:
--                      "thong bao duoc cap nhat khi nguoi dung mo trang", khong can lap lich).
-- Cach chay: Supabase > SQL Editor > New query > dan toan bo file > Run.
-- An toan chay lai nhieu lan (create or replace / drop trigger if exists).
-- Phan 1 da duoc chay truoc day; chay lai khong gay loi va khong tao thong bao trung.
-- Bao Uyen chay file nay trong Supabase SQL Editor sau khi PR da duoc review.

-- =====================================================================
-- 1. voucher_moi
-- =====================================================================
create or replace function public.tao_thong_bao_voucher_moi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Chi khi voucher vua chuyen sang dang_chay (duoc duyet)
  if new.trang_thai = 'dang_chay'
     and old.trang_thai = 'cho_duyet' then
    insert into public.thong_bao (nguoi_nhan_id, loai, noi_dung, lien_ket)
    select nd.user_id,
        'voucher_moi',
        ch.ten_cua_hang || ': ' || new.tieu_de,
        'pages/resident/voucher-detail.html?id=' || new.voucher_id::text
    from public.nguoi_dung nd
    join public.cua_hang ch on ch.cua_hang_id = new.cua_hang_id
    where nd.vai_tro = 'cu_dan'
      and nd.trang_thai = 'hoat_dong'
      and (new.pham_vi = 'cong_khai' or nd.khu_dan_cu_id = new.khu_dan_cu_id);
  end if;
  return new;
end;
$$;

-- Ham trigger khong can ai goi truc tiep
revoke all on function public.tao_thong_bao_voucher_moi() from public, anon, authenticated;

drop trigger if exists thong_bao_khi_duyet_voucher on public.voucher;
create trigger thong_bao_khi_duyet_voucher
  after update of trang_thai on public.voucher
  for each row execute function public.tao_thong_bao_voucher_moi();

-- =====================================================================
-- 2. ho_so_moi : doi tac vua gui ho so -> moi tai khoan Ban quan ly dang hoat dong
-- =====================================================================
create or replace function public.tao_thong_bao_ho_so_moi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.trang_thai_duyet = 'cho_duyet' then
    insert into public.thong_bao (nguoi_nhan_id, loai, noi_dung, lien_ket)
    select nd.user_id,
        'ho_so_moi',
        'Hồ sơ đối tác mới cần duyệt: ' || new.ten_cua_hang,
        'pages/admin/partners.html?tab=pending'
    from public.nguoi_dung nd
    where nd.vai_tro = 'ban_quan_ly'
      and nd.trang_thai = 'hoat_dong';
  end if;
  return new;
end;
$$;

revoke all on function public.tao_thong_bao_ho_so_moi() from public, anon, authenticated;

drop trigger if exists thong_bao_khi_co_ho_so_moi on public.cua_hang;
create trigger thong_bao_khi_co_ho_so_moi
  after insert on public.cua_hang
  for each row execute function public.tao_thong_bao_ho_so_moi();

-- =====================================================================
-- 3. ho_so_duyet : Ban quan ly duyet hoac tu choi -> bao chu cua hang
-- =====================================================================
create or replace function public.tao_thong_bao_ho_so_duyet()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.trang_thai_duyet is distinct from old.trang_thai_duyet
     and new.trang_thai_duyet in ('da_duyet', 'tu_choi') then
    insert into public.thong_bao (nguoi_nhan_id, loai, noi_dung, lien_ket)
    values (
      new.chu_so_huu_id,
      'ho_so_duyet',
      case when new.trang_thai_duyet = 'da_duyet'
        then 'Hồ sơ cửa hàng "' || new.ten_cua_hang || '" đã được duyệt. Bạn có thể bắt đầu tạo voucher.'
        else 'Hồ sơ cửa hàng "' || new.ten_cua_hang || '" bị từ chối'
             || coalesce('. Lý do: ' || nullif(btrim(new.ly_do_tu_choi), ''), '.')
      end,
      'pages/partner/store-profile.html'
    );
  end if;
  return new;
end;
$$;

revoke all on function public.tao_thong_bao_ho_so_duyet() from public, anon, authenticated;

drop trigger if exists thong_bao_khi_duyet_ho_so on public.cua_hang;
create trigger thong_bao_khi_duyet_ho_so
  after update of trang_thai_duyet on public.cua_hang
  for each row execute function public.tao_thong_bao_ho_so_duyet();

-- =====================================================================
-- 4. sap_het_han : voucher cu dan da luu, con tu 0 den 3 ngay (gio Viet Nam)
--    Moi voucher chi bao 1 lan cho moi cu dan (kiem tra theo duong dan lien ket).
--    Tra ve so thong bao moi vua tao. Chi cu dan dang hoat dong moi co tac dung.
-- =====================================================================
create or replace function public.tao_thong_bao_sap_het_han()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_hom_nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_so      integer := 0;
begin
  if v_uid is null then
    raise exception 'Can dang nhap' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.nguoi_dung
    where user_id = v_uid and vai_tro = 'cu_dan' and trang_thai = 'hoat_dong'
  ) then
    return 0;
  end if;

  insert into public.thong_bao (nguoi_nhan_id, loai, noi_dung, lien_ket)
  select v_uid,
      'sap_het_han',
      ch.ten_cua_hang || ': ' || v.tieu_de || case
        when v.ngay_ket_thuc = v_hom_nay then ' hết hạn hôm nay'
        else ' hết hạn ngày ' || to_char(v.ngay_ket_thuc, 'DD/MM/YYYY')
      end,
      'pages/resident/voucher-detail.html?id=' || v.voucher_id::text
  from public.voucher_da_luu l
  join public.voucher v on v.voucher_id = l.voucher_id
  join public.cua_hang ch on ch.cua_hang_id = v.cua_hang_id
  where l.cu_dan_id = v_uid
    and v.trang_thai = 'dang_chay'
    and v.ngay_ket_thuc between v_hom_nay and v_hom_nay + 3
    and not exists (
      select 1 from public.thong_bao t
      where t.nguoi_nhan_id = v_uid
        and t.loai = 'sap_het_han'
        and t.lien_ket = 'pages/resident/voucher-detail.html?id=' || v.voucher_id::text
    );

  get diagnostics v_so = row_count;
  return v_so;
end;
$$;

-- Chi nguoi da dang nhap moi goi duoc (anon khong)
revoke all on function public.tao_thong_bao_sap_het_han() from public, anon;
grant execute on function public.tao_thong_bao_sap_het_han() to authenticated;
