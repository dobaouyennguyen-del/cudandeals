
-- 08_thong_bao.sql
-- Tu dong tao thong bao 'voucher_moi' cho cu dan khi voucher duoc duyet (FR-6.1).
-- Bao Uyen chay file nay trong Supabase SQL Editor sau khi PR da duoc review.

create or replace function public.tao_thong_bao_voucher_moi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Chi khi voucher vua chuyen sang dang_chay (duoc duyet)
  if new.trang_thai = 'dang_chay'
     and old.trang_thai is distinct from 'dang_chay' then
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
