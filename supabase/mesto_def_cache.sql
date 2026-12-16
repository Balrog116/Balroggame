-- mesto_def() se při načtení města volala tisíckrát a pokaždé se skládala od nuly (po rozšíření na 20 úrovní
-- ~5 s na hráče, hra se na serveru zadrhla a město se nenačetlo). Výpočet zůstává jako mesto_def_vypocet(),
-- výsledek je uložený v tabulce mesto_def_cache a mesto_def() ho jen čte. Po změně vyvážení (mesto_def_vypocet,
-- mesto_uroven20.sql) zavolat: select public.mesto_def_obnov();   (Aplikováno na server 2026-12-16.)
do $$ begin
  if not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'mesto_def_vypocet') then
    alter function public.mesto_def() rename to mesto_def_vypocet;
  end if;
end $$;
create table if not exists public.mesto_def_cache (id int primary key default 1 check (id = 1), d jsonb not null);
alter table public.mesto_def_cache enable row level security;
revoke all on public.mesto_def_cache from anon, authenticated;
insert into public.mesto_def_cache (id, d) values (1, public.mesto_def_vypocet())
  on conflict (id) do update set d = excluded.d;
create or replace function public.mesto_def() returns jsonb
language sql stable security definer set search_path = public as $$
  select d from public.mesto_def_cache where id = 1
$$;
create or replace function public.mesto_def_obnov() returns void
language sql security definer set search_path = public as $$
  insert into public.mesto_def_cache (id, d) values (1, public.mesto_def_vypocet())
  on conflict (id) do update set d = excluded.d
$$;
revoke execute on function public.mesto_def_obnov() from public, anon, authenticated;
revoke execute on function public.mesto_def_vypocet() from public, anon, authenticated;
