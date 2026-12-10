-- =====================================================================
-- CuDanDeals.vn - Luoc do co so du lieu (Supabase / Postgres)
-- Nhom N13, IE104. Ban dau: 27/10/2026.
-- Cach chay: Supabase > SQL Editor > New query > dan toan bo file > Run.
-- Ten bang va cot dung snake_case khong dau (Postgres tu doi chu hoa
-- thanh chu thuong, nen camelCase cua ERD duoc doi: hoTen -> ho_ten).
-- =====================================================================

-- ---------- 1. Danh muc ----------
create table public.khu_dan_cu (
  khu_dan_cu_id text primary key,              -- ma ngan, vi du: sunrise
  ten_khu       text not null,
  dia_chi       text,
  ngay_tao      timestamptz not null default now()
);

create table public.nganh_hang (
  nganh_hang_id text primary key,              -- vi du: coffee
  ten_nganh     text not null,
  icon          text
);

-- ---------- 2. Nguoi dung (ho so, gan voi tai khoan dang nhap cua Supabase) ----------
create table public.nguoi_dung (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  ho_ten              text,
  anh_dai_dien        text,
  email               text unique,
  so_dien_thoai       text,
  vai_tro             text not null default 'cu_dan'
                      check (vai_tro in ('cu_dan', 'doi_tac', 'ban_quan_ly')),
  trang_thai          text not null default 'hoat_dong'
                      check (trang_thai in ('hoat_dong', 'bi_khoa')),
  khu_dan_cu_id       text references public.khu_dan_cu (khu_dan_cu_id),
  xem_thong_bao_luc   timestamptz,
  ngay_tao            timestamptz not null default now()
);

-- ---------- 3. Cua hang ----------
create table public.cua_hang (
  cua_hang_id         uuid primary key default gen_random_uuid(),
  chu_so_huu_id       uuid not null unique references public.nguoi_dung (user_id),
  nganh_hang_id       text references public.nganh_hang (nganh_hang_id),
  ten_cua_hang        text not null,
  dia_chi             text,
  hotline             text,
  ten_nguoi_dai_dien  text,
  sdt_nguoi_dai_dien  text,
  mo_ta               text,
  anh                 text,
  vi_do               double precision,
  kinh_do             double precision,
  trang_thai_duyet    text not null default 'cho_duyet'
                      check (trang_thai_duyet in ('cho_duyet', 'da_duyet', 'tu_choi')),
  ly_do_tu_choi       text,
  ngay_dang_ky        timestamptz not null default now()
);

-- ---------- 4. Voucher ----------
create table public.voucher (
  voucher_id            uuid primary key default gen_random_uuid(),
  cua_hang_id           uuid not null references public.cua_hang (cua_hang_id),
  nganh_hang_id         text references public.nganh_hang (nganh_hang_id),  -- BR-11: co the khac nganh cua cua hang
  khu_dan_cu_id         text references public.khu_dan_cu (khu_dan_cu_id),
  pham_vi               text not null default 'cong_khai'
                        check (pham_vi in ('cong_khai', 'rieng_khu')),
  tieu_de               text not null,
  mo_ta                 text,
  dieu_kien             text,
  loai_uu_dai           text check (loai_uu_dai in ('giam_phan_tram', 'giam_tien', 'tang_mon', 'dong_gia')),
  gia_tri               numeric,
  ngay_bat_dau          date,
  ngay_ket_thuc         date,
  so_luot_toi_da        integer not null check (so_luot_toi_da > 0),
  thoi_han_giu_cho_gio  integer not null default 48
                        check (thoi_han_giu_cho_gio between 6 and 72),      -- do doi tac dat (gioi han 6-72h la de xuat, can chot)
  trang_thai            text not null default 'cho_duyet'
                        check (trang_thai in ('cho_duyet', 'dang_chay', 'tam_tat', 'het_han', 'het_luot', 'bi_go', 'tu_choi')),
  dia_chi_chi_nhanh     text,
  tao_bang_ai           boolean not null default false,
  anh                   text,
  ngay_duyet            timestamptz,
  ngay_tao              timestamptz not null default now(),
  -- voucher rieng khu bat buoc co khu; voucher cong khai khong gan khu
  constraint voucher_pham_vi_khu check (
    (pham_vi = 'rieng_khu' and khu_dan_cu_id is not null)
    or (pham_vi = 'cong_khai' and khu_dan_cu_id is null)
  )
);
-- Luu y: khong luu so_luot_da_nhan. So luot con lai duoc tinh (BR-5):
--   con lai = so_luot_toi_da - so ma da_dung - so ma chua_dung chua het han giu cho

-- ---------- 5. Hanh dong cua cu dan ----------
create table public.voucher_da_luu (
  cu_dan_id   uuid not null references public.nguoi_dung (user_id) on delete cascade,
  voucher_id  uuid not null references public.voucher (voucher_id) on delete cascade,
  ngay_luu    timestamptz not null default now(),
  primary key (cu_dan_id, voucher_id)          -- FR-3.3: moi cu dan luu 1 lan cho moi voucher
);

create table public.ma_uu_dai (
  ma_uu_dai_id      uuid primary key default gen_random_uuid(),
  ma_code           text not null unique,      -- vi du CDD-HG2026-001, sinh o ham nhan ma
  cu_dan_id         uuid not null references public.nguoi_dung (user_id),
  voucher_id        uuid not null references public.voucher (voucher_id),
  ngay_nhan         timestamptz not null default now(),
  han_giu_cho       timestamptz not null,      -- BR-4: ngay_nhan + thoi han giu cho, khong vuot han voucher
  trang_thai        text not null default 'chua_dung'
                    check (trang_thai in ('chua_dung', 'da_dung', 'het_han', 'da_tra')),
  thoi_diem_dung    timestamptz,
  tong_hoa_don      numeric,
  so_tien_tiet_kiem numeric
);
-- BR-2: moi cu dan chi co 1 ma dang hoat dong cho moi voucher
create unique index ma_uu_dai_mot_ma_dang_giu
  on public.ma_uu_dai (cu_dan_id, voucher_id)
  where trang_thai = 'chua_dung';
create index ma_uu_dai_theo_voucher on public.ma_uu_dai (voucher_id, trang_thai);
create index ma_uu_dai_theo_cu_dan on public.ma_uu_dai (cu_dan_id, trang_thai);

create table public.danh_gia (
  danh_gia_id   uuid primary key default gen_random_uuid(),
  ma_uu_dai_id  uuid not null unique references public.ma_uu_dai (ma_uu_dai_id),  -- FR-7.1
  so_sao        integer not null check (so_sao between 1 and 5),
  noi_dung      text,
  ngay_danh_gia timestamptz not null default now(),
  phan_hoi      text,
  ngay_phan_hoi timestamptz
);

create table public.thong_bao (
  thong_bao_id  uuid primary key default gen_random_uuid(),
  nguoi_nhan_id uuid not null references public.nguoi_dung (user_id) on delete cascade,
  loai          text check (loai in ('voucher_moi', 'sap_het_han', 'ho_so_duyet', 'ho_so_moi')),
  noi_dung      text,
  lien_ket      text,
  da_doc        boolean not null default false,
  thoi_gian     timestamptz not null default now()
);

-- ---------- 6. Tu tao ho so khi co nguoi dang ky ----------
-- Trinh duyet gui kem thong tin khi dang ky (options.data):
--   ho_ten, vai_tro ('cu_dan' | 'doi_tac'), khu_dan_cu_id, so_dien_thoai
-- Vai tro ban_quan_ly KHONG the tu chon: chi gan thu cong trong SQL Editor.
create or replace function public.tao_ho_so_nguoi_dung()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nguoi_dung (user_id, email, ho_ten, so_dien_thoai, vai_tro, khu_dan_cu_id)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'ho_ten',
    new.raw_user_meta_data ->> 'so_dien_thoai',
    case when new.raw_user_meta_data ->> 'vai_tro' = 'doi_tac' then 'doi_tac' else 'cu_dan' end,
    nullif(new.raw_user_meta_data ->> 'khu_dan_cu_id', '')
  );
  return new;
end;
$$;

create trigger khi_dang_ky_tao_ho_so
  after insert on auth.users
  for each row execute function public.tao_ho_so_nguoi_dung();

-- ---------- 7. Bao mat co ban (RLS) ----------
-- Day chi la muc toi thieu de dang ky/dang nhap chay duoc.
-- Cac quy tac con lai viet theo ma tran phan quyen (muc 9.1), viec cua Thanh Thao.
alter table public.khu_dan_cu     enable row level security;
alter table public.nganh_hang     enable row level security;
alter table public.nguoi_dung     enable row level security;
alter table public.cua_hang       enable row level security;
alter table public.voucher        enable row level security;
alter table public.voucher_da_luu enable row level security;
alter table public.ma_uu_dai      enable row level security;
alter table public.danh_gia       enable row level security;
alter table public.thong_bao      enable row level security;

-- Danh sach khu va nganh: ai cung doc duoc (can cho man dang ky)
create policy "doc khu dan cu" on public.khu_dan_cu for select to anon, authenticated using (true);
create policy "doc nganh hang" on public.nganh_hang for select to anon, authenticated using (true);

-- Moi nguoi doc va sua ho so cua chinh minh
create policy "doc ho so cua minh" on public.nguoi_dung for select to authenticated
  using (user_id = (select auth.uid()));
create policy "sua ho so cua minh" on public.nguoi_dung for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Chan tu nang quyen: nguoi dung chi duoc sua cac cot ho so, khong sua vai_tro, trang_thai, email
revoke update on public.nguoi_dung from authenticated, anon;
grant update (ho_ten, anh_dai_dien, so_dien_thoai, khu_dan_cu_id, xem_thong_bao_luc)
  on public.nguoi_dung to authenticated;
-- =====================================================================
-- CuDanDeals.vn - Ham nhan ma va tra lai ma (BR-2 den BR-10)
-- Cach chay: Supabase > SQL Editor > New query > dan toan bo file > Run.
-- Trinh duyet goi: supabase.rpc('nhan_ma', { p_voucher_id: '...' })
--                  supabase.rpc('tra_ma',  { p_ma_uu_dai_id: '...' })
-- Chua co quy tac cho sau khi tra ma (nhom chua ban).
-- =====================================================================

-- ---------- 1. Nhan ma (giu cho) ----------
create or replace function public.nhan_ma(p_voucher_id uuid)
returns public.ma_uu_dai
language plpgsql
security definer          -- chay voi quyen chu so huu ham, bo qua RLS: moi kiem tra nam trong ham nay
set search_path = ''      -- bat buoc voi security definer, tranh bi danh lua ten bang
as $$
declare
  v_uid       uuid := auth.uid();
  v_nguoi     public.nguoi_dung%rowtype;
  v_voucher   public.voucher%rowtype;
  v_da_dung   integer;
  v_dang_giu  integer;
  v_con_lai   integer;
  v_cuoi_ngay timestamptz;
  v_han       timestamptz;
  v_ma        public.ma_uu_dai%rowtype;
  v_code      text;
  v_lan       integer := 0;
begin
  -- 0. Phai dang nhap
  if v_uid is null then
    raise exception 'Can dang nhap de nhan ma' using errcode = 'P0001';
  end if;

  -- BR-10: chi cu dan dang hoat dong moi nhan duoc ma
  select * into v_nguoi from public.nguoi_dung where user_id = v_uid;
  if not found or v_nguoi.vai_tro <> 'cu_dan' then
    raise exception 'Chi tai khoan cu dan moi nhan duoc ma' using errcode = 'P0001';
  end if;
  if v_nguoi.trang_thai = 'bi_khoa' then
    raise exception 'Tai khoan dang bi khoa' using errcode = 'P0001';
  end if;

  -- BR-9: khoa dong voucher. Hai nguoi cung bam se xep hang, nguoi sau doi nguoi truoc xong.
  select * into v_voucher from public.voucher where voucher_id = p_voucher_id for update;
  if not found then
    raise exception 'Khong tim thay voucher' using errcode = 'P0001';
  end if;

  -- Voucher phai dang chay va con trong thoi gian ap dung (BR-13)
  if v_voucher.trang_thai <> 'dang_chay' then
    raise exception 'Voucher hien khong nhan duoc' using errcode = 'P0001';
  end if;
  if v_voucher.ngay_bat_dau is not null and (now() at time zone 'Asia/Ho_Chi_Minh')::date < v_voucher.ngay_bat_dau then
    raise exception 'Voucher chua den ngay ap dung' using errcode = 'P0001';
  end if;
  if v_voucher.ngay_ket_thuc is not null and (now() at time zone 'Asia/Ho_Chi_Minh')::date > v_voucher.ngay_ket_thuc then
    raise exception 'Voucher da het han' using errcode = 'P0001';
  end if;

  -- BR-12: voucher rieng khu chi danh cho cu dan cua khu do
  if v_voucher.pham_vi = 'rieng_khu'
     and v_voucher.khu_dan_cu_id is distinct from v_nguoi.khu_dan_cu_id then
    raise exception 'Voucher chi danh cho cu dan khu khac' using errcode = 'P0001';
  end if;

  -- Don ma qua han giu cho cua chinh nguoi nay (neu khong, chi muc BR-2 se chan nham)
  update public.ma_uu_dai
     set trang_thai = 'het_han'
   where cu_dan_id = v_uid and trang_thai = 'chua_dung' and han_giu_cho <= now();

  -- BR-2: da giu ma con han cua voucher nay thi khong nhan them
  if exists (select 1 from public.ma_uu_dai
              where cu_dan_id = v_uid and voucher_id = p_voucher_id
                and trang_thai = 'chua_dung') then
    raise exception 'Ban da giu ma cua voucher nay' using errcode = 'P0001';
  end if;

  -- BR-3: toi da 10 ma chua dung va chua het han giu cho
  if (select count(*) from public.ma_uu_dai
       where cu_dan_id = v_uid and trang_thai = 'chua_dung') >= 10 then
    raise exception 'Ban dang giu toi da 10 ma chua dung' using errcode = 'P0001';
  end if;

  -- BR-5, BR-6: luot con lai = toi da - da dung - dang giu con han
  select count(*) filter (where trang_thai = 'da_dung'),
         count(*) filter (where trang_thai = 'chua_dung' and han_giu_cho > now())
    into v_da_dung, v_dang_giu
    from public.ma_uu_dai where voucher_id = p_voucher_id;
  v_con_lai := v_voucher.so_luot_toi_da - v_da_dung - v_dang_giu;
  if v_con_lai <= 0 then
    raise exception 'Voucher da het luot' using errcode = 'P0001';
  end if;

  -- BR-4: han giu cho = bay gio + thoi han do doi tac dat, khong vuot het ngay cuoi cua voucher
  v_han := now() + make_interval(hours => v_voucher.thoi_han_giu_cho_gio);
  if v_voucher.ngay_ket_thuc is not null then
    v_cuoi_ngay := ((v_voucher.ngay_ket_thuc + 1)::timestamp) at time zone 'Asia/Ho_Chi_Minh';
    v_han := least(v_han, v_cuoi_ngay);
  end if;

  -- Sinh ma dang CDD-XXXXXXXX, thu lai neu trung (cot ma_code la unique)
  loop
    v_code := 'CDD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.ma_uu_dai where ma_code = v_code);
    v_lan := v_lan + 1;
    if v_lan > 10 then
      raise exception 'Khong sinh duoc ma, thu lai' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.ma_uu_dai (ma_code, cu_dan_id, voucher_id, han_giu_cho)
  values (v_code, v_uid, p_voucher_id, v_han)
  returning * into v_ma;

  return v_ma;
end;
$$;

-- ---------- 2. Tra lai ma (BR-7) ----------
create or replace function public.tra_ma(p_ma_uu_dai_id uuid)
returns public.ma_uu_dai
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ma  public.ma_uu_dai%rowtype;
begin
  if v_uid is null then
    raise exception 'Can dang nhap' using errcode = 'P0001';
  end if;

  -- Khoa dong ma; dieu kien cu_dan_id = v_uid dam bao chi tra duoc ma cua chinh minh
  select * into v_ma from public.ma_uu_dai
   where ma_uu_dai_id = p_ma_uu_dai_id and cu_dan_id = v_uid for update;
  if not found then
    raise exception 'Khong tim thay ma' using errcode = 'P0001';
  end if;
  if v_ma.trang_thai <> 'chua_dung' then
    raise exception 'Chi tra lai duoc ma chua dung' using errcode = 'P0001';
  end if;
  if v_ma.han_giu_cho <= now() then
    update public.ma_uu_dai set trang_thai = 'het_han' where ma_uu_dai_id = v_ma.ma_uu_dai_id;
    raise exception 'Ma da het han giu cho' using errcode = 'P0001';
  end if;

  update public.ma_uu_dai set trang_thai = 'da_tra'
   where ma_uu_dai_id = v_ma.ma_uu_dai_id
   returning * into v_ma;
  return v_ma;
end;
$$;

-- ---------- 3. Quyen goi ham ----------
-- Mac dinh Postgres cho moi nguoi goi ham. Thu hoi, chi de nguoi da dang nhap goi.
revoke execute on function public.nhan_ma(uuid) from public, anon;
revoke execute on function public.tra_ma(uuid)  from public, anon;
grant  execute on function public.nhan_ma(uuid) to authenticated;
grant  execute on function public.tra_ma(uuid)  to authenticated;
-- =====================================================================
-- CuDanDeals.vn - Ham xac nhan ma da dung (BR-8) va tinh luot con lai (BR-5)
-- Cach chay: Supabase > SQL Editor > New query > dan toan bo file > Run.
-- Phai chay SAU 01_schema.sql va 02_ham_nhan_ma.sql.
-- Trinh duyet goi:
--   supabase.rpc('xac_nhan_ma', { p_ma_code: 'CDD-XXXXXXXX', p_tong_hoa_don: 120000, p_so_tien_tiet_kiem: 20000 })
--   supabase.rpc('luot_con_lai', { p_voucher_ids: ['<voucher_id>', ...] })
-- =====================================================================

-- ---------- 1. Xac nhan ma da dung (BR-8) ----------
-- Chi doi tac so huu cua hang cua voucher moi duoc xac nhan.
create or replace function public.xac_nhan_ma(
  p_ma_code           text,
  p_tong_hoa_don      numeric default null,
  p_so_tien_tiet_kiem numeric default null
)
returns public.ma_uu_dai
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_nguoi     public.nguoi_dung%rowtype;
  v_cua_hang  uuid;
  v_ma        public.ma_uu_dai%rowtype;
  v_cua_hang_voucher uuid;
begin
  if v_uid is null then
    raise exception 'Can dang nhap de xac nhan ma' using errcode = 'P0001';
  end if;

  -- Phai la doi tac dang hoat dong
  select * into v_nguoi from public.nguoi_dung where user_id = v_uid;
  if not found or v_nguoi.vai_tro <> 'doi_tac' then
    raise exception 'Chi tai khoan doi tac moi xac nhan duoc ma' using errcode = 'P0001';
  end if;
  if v_nguoi.trang_thai = 'bi_khoa' then
    raise exception 'Tai khoan dang bi khoa' using errcode = 'P0001';
  end if;

  -- Cua hang cua doi tac phai da duoc duyet
  select cua_hang_id into v_cua_hang
    from public.cua_hang
   where chu_so_huu_id = v_uid and trang_thai_duyet = 'da_duyet';
  if v_cua_hang is null then
    raise exception 'Cua hang chua duoc duyet' using errcode = 'P0001';
  end if;

  if p_tong_hoa_don is not null and p_tong_hoa_don < 0 then
    raise exception 'Tong hoa don khong hop le' using errcode = 'P0001';
  end if;
  if p_so_tien_tiet_kiem is not null and p_so_tien_tiet_kiem < 0 then
    raise exception 'So tien tiet kiem khong hop le' using errcode = 'P0001';
  end if;

  -- Khoa dong ma de hai nguoi khong cung xac nhan mot ma
  select * into v_ma
    from public.ma_uu_dai
   where ma_code = upper(trim(p_ma_code))
     for update;
  if not found then
    raise exception 'Khong tim thay ma' using errcode = 'P0001';
  end if;

  -- BR-8: ma phai thuoc voucher cua cua hang nay
  select cua_hang_id into v_cua_hang_voucher
    from public.voucher where voucher_id = v_ma.voucher_id;
  if v_cua_hang_voucher is distinct from v_cua_hang then
    raise exception 'Ma khong thuoc cua hang cua ban' using errcode = 'P0001';
  end if;

  if v_ma.trang_thai = 'da_dung' then
    raise exception 'Ma da duoc su dung' using errcode = 'P0001';
  end if;
  if v_ma.trang_thai <> 'chua_dung' then
    raise exception 'Ma khong con hieu luc' using errcode = 'P0001';
  end if;
  if v_ma.han_giu_cho <= now() then
    raise exception 'Ma da het han giu cho' using errcode = 'P0001';
  end if;

  update public.ma_uu_dai
     set trang_thai        = 'da_dung',
         thoi_diem_dung    = now(),
         tong_hoa_don      = p_tong_hoa_don,
         so_tien_tiet_kiem = p_so_tien_tiet_kiem
   where ma_uu_dai_id = v_ma.ma_uu_dai_id
   returning * into v_ma;

  return v_ma;
end;
$$;

-- ---------- 2. Luot con lai (BR-5) ----------
-- con lai = so_luot_toi_da - ma da_dung - ma chua_dung con han giu cho
-- Nhan mot mang voucher_id de danh sach voucher chi can goi 1 lan.
-- Chi tra ve voucher ma nguoi goi duoc phep thay: dang chay / het luot,
-- hoac voucher cua cua hang minh, hoac nguoi goi la ban quan ly.
create or replace function public.luot_con_lai(p_voucher_ids uuid[])
returns table (voucher_id uuid, luot_con_lai integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.voucher_id,
         greatest(
           v.so_luot_toi_da
           - count(m.ma_uu_dai_id) filter (where m.trang_thai = 'da_dung')
           - count(m.ma_uu_dai_id) filter (where m.trang_thai = 'chua_dung' and m.han_giu_cho > now()),
           0
         )::integer
    from public.voucher v
    left join public.ma_uu_dai m on m.voucher_id = v.voucher_id
   where v.voucher_id = any (p_voucher_ids)
     and (
           v.trang_thai in ('dang_chay', 'het_luot')
        or exists (select 1 from public.cua_hang c
                    where c.cua_hang_id = v.cua_hang_id
                      and c.chu_so_huu_id = (select auth.uid()))
        or exists (select 1 from public.nguoi_dung n
                    where n.user_id = (select auth.uid())
                      and n.vai_tro = 'ban_quan_ly')
         )
   group by v.voucher_id, v.so_luot_toi_da;
$$;

-- ---------- 3. Quyen goi ham ----------
revoke execute on function public.xac_nhan_ma(text, numeric, numeric) from public, anon;
revoke execute on function public.luot_con_lai(uuid[])                from public, anon;
grant  execute on function public.xac_nhan_ma(text, numeric, numeric) to authenticated;
grant  execute on function public.luot_con_lai(uuid[])                to authenticated;
-- CuDanDeals.vn - Row Level Security theo ma tran phan quyen
-- Chay sau: schema, ham nhan ma, ham xac nhan ma va luot con lai. Co the chay lai nhieu lan.

-- Ham tro giup
create or replace function public.la_ban_quan_ly()
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select exists (
    select 1 from public.nguoi_dung
     where user_id = (select auth.uid())
       and vai_tro = 'ban_quan_ly'
       and trang_thai = 'hoat_dong'
  );
$function$;

create or replace function public.cua_hang_cua_toi(p_chi_da_duyet boolean default false)
 returns uuid
 language sql
 stable security definer
 set search_path to ''
as $function$
  select c.cua_hang_id
    from public.cua_hang c
    join public.nguoi_dung n on n.user_id = c.chu_so_huu_id
   where c.chu_so_huu_id = (select auth.uid())
     and (not p_chi_da_duyet
          or (c.trang_thai_duyet = 'da_duyet' and n.trang_thai = 'hoat_dong'));
$function$;

create or replace function public.rls_vai_tro()
returns text language sql stable security definer set search_path = '' as $$
  select vai_tro from public.nguoi_dung
   where user_id = (select auth.uid()) and trang_thai = 'hoat_dong'
$$;

create or replace function public.rls_khu()
returns text language sql stable security definer set search_path = '' as $$
  select khu_dan_cu_id from public.nguoi_dung where user_id = (select auth.uid())
$$;

create or replace function public.rls_cua_hang()
returns uuid language sql stable security definer set search_path = '' as $$
  select cua_hang_id from public.cua_hang where chu_so_huu_id = (select auth.uid())
$$;

create or replace function public.rls_da_nhan_hoac_luu(p_voucher_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ma_uu_dai
                  where voucher_id = p_voucher_id and cu_dan_id = (select auth.uid()))
      or exists (select 1 from public.voucher_da_luu
                  where voucher_id = p_voucher_id and cu_dan_id = (select auth.uid()))
$$;

create or replace function public.rls_voucher_cua_toi(p_voucher_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.voucher v
                  where v.voucher_id = p_voucher_id
                    and v.cua_hang_id = public.rls_cua_hang())
$$;

create or replace function public.rls_ma_cua_toi(p_ma_uu_dai_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ma_uu_dai
                  where ma_uu_dai_id = p_ma_uu_dai_id and cu_dan_id = (select auth.uid()))
$$;

create or replace function public.rls_ma_da_dung_cua_toi(p_ma_uu_dai_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ma_uu_dai
                  where ma_uu_dai_id = p_ma_uu_dai_id
                    and cu_dan_id = (select auth.uid()) and trang_thai = 'da_dung')
$$;

create or replace function public.rls_ma_thuoc_cua_hang_toi(p_ma_uu_dai_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ma_uu_dai m
                   join public.voucher v on v.voucher_id = m.voucher_id
                  where m.ma_uu_dai_id = p_ma_uu_dai_id
                    and v.cua_hang_id = public.rls_cua_hang())
$$;

-- Ham nghiep vu
create or replace function public.bat_tat_voucher(p_voucher_id uuid, p_bat boolean)
 returns voucher
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_cua_hang uuid := public.cua_hang_cua_toi(true);
  v_voucher  public.voucher%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Can dang nhap' using errcode = 'P0001';
  end if;
  if v_cua_hang is null then
    raise exception 'Cua hang chua duoc duyet' using errcode = 'P0001';
  end if;

  select * into v_voucher from public.voucher
   where voucher_id = p_voucher_id and cua_hang_id = v_cua_hang
     for update;
  if not found then
    raise exception 'Khong tim thay voucher' using errcode = 'P0001';
  end if;
  if v_voucher.trang_thai not in ('dang_chay', 'tam_tat') then
    raise exception 'Chi bat tat duoc voucher dang chay hoac tam tat' using errcode = 'P0001';
  end if;

  update public.voucher
     set trang_thai = case when p_bat then 'dang_chay' else 'tam_tat' end
   where voucher_id = p_voucher_id
   returning * into v_voucher;
  return v_voucher;
end;
$function$;

create or replace function public.khoa_tai_khoan(p_user_id uuid, p_khoa boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select public.rls_vai_tro()) is distinct from 'ban_quan_ly' then
    raise exception 'Chi Ban quan ly moi khoa duoc tai khoan' using errcode = 'P0001';
  end if;
  update public.nguoi_dung
     set trang_thai = case when p_khoa then 'bi_khoa' else 'hoat_dong' end
   where user_id = p_user_id and vai_tro <> 'ban_quan_ly';
  if not found then
    raise exception 'Khong tim thay tai khoan hoac khong duoc khoa tai khoan nay' using errcode = 'P0001';
  end if;
end;
$$;

-- Ham trigger
create or replace function public.bao_ve_cap_nhat_cua_hang()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.rls_vai_tro() = 'doi_tac' then
    if new.trang_thai_duyet is distinct from old.trang_thai_duyet
       or new.ly_do_tu_choi   is distinct from old.ly_do_tu_choi
       or new.chu_so_huu_id   is distinct from old.chu_so_huu_id
       or new.ngay_dang_ky    is distinct from old.ngay_dang_ky then
      raise exception 'Doi tac khong duoc sua trang thai duyet cua ho so' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.bao_ve_cap_nhat_voucher()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.rls_vai_tro() = 'doi_tac' then
    if new.cua_hang_id is distinct from old.cua_hang_id
       or new.ngay_duyet is distinct from old.ngay_duyet
       or new.ngay_tao   is distinct from old.ngay_tao then
      raise exception 'Doi tac khong duoc sua cua hang hoac ngay duyet cua voucher' using errcode = 'P0001';
    end if;
    if new.trang_thai is distinct from old.trang_thai
       and not ((old.trang_thai = 'dang_chay' and new.trang_thai = 'tam_tat')
             or (old.trang_thai = 'tam_tat'   and new.trang_thai = 'dang_chay')) then
      raise exception 'Doi tac chi duoc bat hoac tat voucher da duyet' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.rls_chan_tai_khoan_bi_khoa()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and exists (
       select 1 from public.nguoi_dung
        where user_id = (select auth.uid()) and trang_thai = 'bi_khoa') then
    raise exception 'Tai khoan dang bi khoa' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.bao_ve_cap_nhat_danh_gia()
returns trigger language plpgsql set search_path = '' as $$
declare v_vai_tro text := public.rls_vai_tro();
begin
  if new.ma_uu_dai_id is distinct from old.ma_uu_dai_id then
    raise exception 'Khong duoc doi ma cua danh gia' using errcode = 'P0001';
  end if;
  if v_vai_tro = 'cu_dan' then
    if new.phan_hoi is distinct from old.phan_hoi or new.ngay_phan_hoi is distinct from old.ngay_phan_hoi then
      raise exception 'Cu dan khong duoc sua phan hoi cua doi tac' using errcode = 'P0001';
    end if;
  elsif v_vai_tro = 'doi_tac' then
    if new.so_sao is distinct from old.so_sao or new.noi_dung is distinct from old.noi_dung
       or new.ngay_danh_gia is distinct from old.ngay_danh_gia then
      raise exception 'Doi tac khong duoc sua noi dung danh gia' using errcode = 'P0001';
    end if;
    if old.phan_hoi is not null then
      raise exception 'Moi danh gia chi duoc phan hoi mot lan' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- Quyen goi ham
revoke execute on function public.rls_vai_tro()                   from public, anon;
revoke execute on function public.rls_khu()                       from public, anon;
revoke execute on function public.rls_cua_hang()                  from public, anon;
revoke execute on function public.rls_da_nhan_hoac_luu(uuid)      from public, anon;
revoke execute on function public.rls_voucher_cua_toi(uuid)       from public, anon;
revoke execute on function public.rls_ma_cua_toi(uuid)            from public, anon;
revoke execute on function public.rls_ma_da_dung_cua_toi(uuid)    from public, anon;
revoke execute on function public.rls_ma_thuoc_cua_hang_toi(uuid) from public, anon;
revoke execute on function public.khoa_tai_khoan(uuid, boolean)   from public, anon;

grant execute on function public.rls_vai_tro()                    to authenticated;
grant execute on function public.rls_khu()                        to authenticated;
grant execute on function public.rls_cua_hang()                   to authenticated;
grant execute on function public.rls_da_nhan_hoac_luu(uuid)       to authenticated;
grant execute on function public.rls_voucher_cua_toi(uuid)        to authenticated;
grant execute on function public.rls_ma_cua_toi(uuid)             to authenticated;
grant execute on function public.rls_ma_da_dung_cua_toi(uuid)     to authenticated;
grant execute on function public.rls_ma_thuoc_cua_hang_toi(uuid)  to authenticated;
grant execute on function public.khoa_tai_khoan(uuid, boolean)    to authenticated;

-- Policy: nguoi_dung
drop policy if exists "bql doc nguoi dung" on public.nguoi_dung;
create policy "bql doc nguoi dung" on public.nguoi_dung for select to authenticated
  using ((select public.rls_vai_tro()) = 'ban_quan_ly');

-- Policy: cua_hang
drop policy if exists "ban quan ly doc cua hang" on public.cua_hang;
create policy "ban quan ly doc cua hang" on public.cua_hang for select to authenticated
  using ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly sua cua hang" on public.cua_hang;
create policy "ban quan ly sua cua hang" on public.cua_hang for update to authenticated
  using ((select public.la_ban_quan_ly()))
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "doi tac doc cua hang cua minh" on public.cua_hang;
create policy "doi tac doc cua hang cua minh" on public.cua_hang for select to authenticated
  using (chu_so_huu_id = (select auth.uid()));

drop policy if exists "doi tac tao cua hang cua minh" on public.cua_hang;
create policy "doi tac tao cua hang cua minh" on public.cua_hang for insert to authenticated
  with check (
    chu_so_huu_id = (select auth.uid())
    and trang_thai_duyet = 'cho_duyet'
    and exists (select 1 from public.nguoi_dung
                 where user_id = (select auth.uid()) and vai_tro = 'doi_tac')
  );

drop policy if exists "cu dan xem cua hang da duyet" on public.cua_hang;
create policy "cu dan xem cua hang da duyet" on public.cua_hang for select to authenticated
  using (trang_thai_duyet = 'da_duyet');

drop policy if exists "doi tac sua cua hang cua minh" on public.cua_hang;
create policy "doi tac sua cua hang cua minh" on public.cua_hang for update to authenticated
  using ((select public.rls_vai_tro()) = 'doi_tac' and chu_so_huu_id = (select auth.uid()))
  with check ((select public.rls_vai_tro()) = 'doi_tac' and chu_so_huu_id = (select auth.uid()));

-- Policy: voucher
drop policy if exists "ban quan ly doc voucher" on public.voucher;
create policy "ban quan ly doc voucher" on public.voucher for select to authenticated
  using ((select public.la_ban_quan_ly()));

drop policy if exists "ban quan ly sua voucher" on public.voucher;
create policy "ban quan ly sua voucher" on public.voucher for update to authenticated
  using ((select public.la_ban_quan_ly()))
  with check ((select public.la_ban_quan_ly()));

drop policy if exists "doi tac doc voucher cua minh" on public.voucher;
create policy "doi tac doc voucher cua minh" on public.voucher for select to authenticated
  using (cua_hang_id = (select public.cua_hang_cua_toi()));

drop policy if exists "doi tac tao voucher cho duyet" on public.voucher;
create policy "doi tac tao voucher cho duyet" on public.voucher for insert to authenticated
  with check (
    cua_hang_id = (select public.cua_hang_cua_toi(true))
    and trang_thai = 'cho_duyet'
    and ngay_duyet is null
  );

drop policy if exists "cu dan xem voucher dang hien" on public.voucher;
create policy "cu dan xem voucher dang hien" on public.voucher for select to authenticated
  using (
    (select public.rls_vai_tro()) = 'cu_dan'
    and trang_thai in ('dang_chay', 'het_luot')
    and (ngay_bat_dau  is null or ngay_bat_dau  <= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    and (ngay_ket_thuc is null or ngay_ket_thuc >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    and (pham_vi = 'cong_khai' or khu_dan_cu_id = (select public.rls_khu()))
  );

drop policy if exists "cu dan xem voucher da nhan hoac luu" on public.voucher;
create policy "cu dan xem voucher da nhan hoac luu" on public.voucher for select to authenticated
  using ((select public.rls_vai_tro()) = 'cu_dan' and public.rls_da_nhan_hoac_luu(voucher_id));

drop policy if exists "doi tac sua voucher cua minh" on public.voucher;
create policy "doi tac sua voucher cua minh" on public.voucher for update to authenticated
  using ((select public.rls_vai_tro()) = 'doi_tac'
         and cua_hang_id = (select public.rls_cua_hang()))
  with check ((select public.rls_vai_tro()) = 'doi_tac'
         and cua_hang_id = (select public.rls_cua_hang()));

-- Policy: voucher_da_luu
drop policy if exists "cu dan xem voucher da luu" on public.voucher_da_luu;
create policy "cu dan xem voucher da luu" on public.voucher_da_luu for select to authenticated
  using ((select public.rls_vai_tro()) = 'cu_dan' and cu_dan_id = (select auth.uid()));

drop policy if exists "cu dan luu voucher" on public.voucher_da_luu;
create policy "cu dan luu voucher" on public.voucher_da_luu for insert to authenticated
  with check ((select public.rls_vai_tro()) = 'cu_dan' and cu_dan_id = (select auth.uid()));

drop policy if exists "cu dan bo luu voucher" on public.voucher_da_luu;
create policy "cu dan bo luu voucher" on public.voucher_da_luu for delete to authenticated
  using ((select public.rls_vai_tro()) = 'cu_dan' and cu_dan_id = (select auth.uid()));

-- Policy: ma_uu_dai
drop policy if exists "doi tac doc ma cua cua hang minh" on public.ma_uu_dai;
create policy "doi tac doc ma cua cua hang minh" on public.ma_uu_dai for select to authenticated
  using (exists (select 1 from public.voucher v
                  where v.voucher_id = ma_uu_dai.voucher_id
                    and v.cua_hang_id = (select public.cua_hang_cua_toi())));

drop policy if exists "cu dan xem ma cua minh" on public.ma_uu_dai;
create policy "cu dan xem ma cua minh" on public.ma_uu_dai for select to authenticated
  using (cu_dan_id = (select auth.uid()));

-- Policy: danh_gia
drop policy if exists "moi nguoi xem danh gia" on public.danh_gia;
create policy "moi nguoi xem danh gia" on public.danh_gia for select to authenticated
  using (true);

drop policy if exists "cu dan danh gia ma da dung" on public.danh_gia;
create policy "cu dan danh gia ma da dung" on public.danh_gia for insert to authenticated
  with check ((select public.rls_vai_tro()) = 'cu_dan' and public.rls_ma_da_dung_cua_toi(ma_uu_dai_id));

drop policy if exists "cu dan sua danh gia cua minh" on public.danh_gia;
create policy "cu dan sua danh gia cua minh" on public.danh_gia for update to authenticated
  using ((select public.rls_vai_tro()) = 'cu_dan' and public.rls_ma_cua_toi(ma_uu_dai_id))
  with check ((select public.rls_vai_tro()) = 'cu_dan' and public.rls_ma_cua_toi(ma_uu_dai_id));

drop policy if exists "cu dan xoa danh gia cua minh" on public.danh_gia;
create policy "cu dan xoa danh gia cua minh" on public.danh_gia for delete to authenticated
  using ((select public.rls_vai_tro()) = 'cu_dan' and public.rls_ma_cua_toi(ma_uu_dai_id));

drop policy if exists "doi tac phan hoi danh gia" on public.danh_gia;
create policy "doi tac phan hoi danh gia" on public.danh_gia for update to authenticated
  using ((select public.rls_vai_tro()) = 'doi_tac' and public.rls_ma_thuoc_cua_hang_toi(ma_uu_dai_id))
  with check ((select public.rls_vai_tro()) = 'doi_tac' and public.rls_ma_thuoc_cua_hang_toi(ma_uu_dai_id));

-- Policy: thong_bao
drop policy if exists "xem thong bao cua minh" on public.thong_bao;
create policy "xem thong bao cua minh" on public.thong_bao for select to authenticated
  using (nguoi_nhan_id = (select auth.uid()));

drop policy if exists "danh dau da doc" on public.thong_bao;
create policy "danh dau da doc" on public.thong_bao for update to authenticated
  using (nguoi_nhan_id = (select auth.uid()))
  with check (nguoi_nhan_id = (select auth.uid()));
revoke update on public.thong_bao from authenticated, anon;
grant  update (da_doc) on public.thong_bao to authenticated;

drop policy if exists "bql tao thong bao" on public.thong_bao;
create policy "bql tao thong bao" on public.thong_bao for insert to authenticated
  with check ((select public.rls_vai_tro()) = 'ban_quan_ly');

-- Trigger
drop trigger if exists bao_ve_cap_nhat_cua_hang on public.cua_hang;
create trigger bao_ve_cap_nhat_cua_hang before update on public.cua_hang
  for each row execute function public.bao_ve_cap_nhat_cua_hang();

drop trigger if exists bao_ve_cap_nhat_voucher on public.voucher;
create trigger bao_ve_cap_nhat_voucher before update on public.voucher
  for each row execute function public.bao_ve_cap_nhat_voucher();

drop trigger if exists rls_chan_tai_khoan_bi_khoa on public.voucher;
create trigger rls_chan_tai_khoan_bi_khoa before insert or update on public.voucher
  for each row execute function public.rls_chan_tai_khoan_bi_khoa();

drop trigger if exists bao_ve_cap_nhat_danh_gia on public.danh_gia;
create trigger bao_ve_cap_nhat_danh_gia before update on public.danh_gia
  for each row execute function public.bao_ve_cap_nhat_danh_gia();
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
