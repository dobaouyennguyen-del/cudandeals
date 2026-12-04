-- CuDanDeals.vn - Gioi han luot goi AI moi ngay cho doi tac (FR-5.1)
-- Chay sau 01_schema.sql. Co the chay lai nhieu lan.
-- Server Vercel goi supabase rpc('ghi_luot_goi_ai') bang token cua doi tac; moi nguoi toi da 10 luot moi ngay (gio Viet Nam).

create table if not exists public.luot_goi_ai (
  user_id uuid not null references auth.users (id) on delete cascade,
  ngay    date not null,
  so_lan  integer not null default 0,
  primary key (user_id, ngay)
);

alter table public.luot_goi_ai enable row level security;

create or replace function public.ghi_luot_goi_ai()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_ngay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_so int;
begin
  if auth.uid() is null then
    raise exception 'Can dang nhap';
  end if;

  insert into public.luot_goi_ai (user_id, ngay, so_lan)
  values (auth.uid(), v_ngay, 1)
  on conflict (user_id, ngay)
  do update set so_lan = public.luot_goi_ai.so_lan + 1
  returning so_lan into v_so;

  if v_so > 10 then
    raise exception 'Het luot goi AI hom nay';
  end if;

  return v_so;
end $function$;

revoke all on function public.ghi_luot_goi_ai() from public, anon;
grant execute on function public.ghi_luot_goi_ai() to authenticated, service_role;
revoke all on table public.luot_goi_ai from anon, authenticated;
