-- Balrog: hráčské účty (nick + PIN), tokeny a bezpečné ukládání skóre.
-- Spusť celé najednou v Supabase: SQL Editor -> New query -> Run.
-- Tabulka "skore" (žebříček) už existuje a zůstává.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.hraci (
  nick text primary key check (char_length(nick) between 1 and 16),
  pin_hash text not null,
  tokeny bigint not null default 0,
  vylepseni jsonb not null default '{}'::jsonb,
  skin text,
  vytvoreno timestamptz not null default now()
);
create unique index if not exists hraci_nick_lower on public.hraci (lower(nick));

-- Hráči nesmí k tabulce hraci přímo (kvůli PINům). Vše jde přes funkce níže.
alter table public.hraci enable row level security;
revoke all on public.hraci from anon, authenticated;

create or replace function public.prihlas(p_nick text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r public.hraci;
begin
  p_nick := btrim(coalesce(p_nick, ''));
  if char_length(p_nick) < 1 or char_length(p_nick) > 16 then
    return json_build_object('ok', false, 'chyba', 'nick');
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return json_build_object('ok', false, 'chyba', 'pin');
  end if;

  select * into r from public.hraci where lower(nick) = lower(p_nick);
  if not found then
    insert into public.hraci (nick, pin_hash)
    values (p_nick, crypt(p_pin, gen_salt('bf')))
    returning * into r;
    return json_build_object('ok', true, 'novy', true, 'nick', r.nick,
      'tokeny', r.tokeny, 'vylepseni', r.vylepseni, 'skin', r.skin);
  end if;

  if r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  return json_build_object('ok', true, 'novy', false, 'nick', r.nick,
    'tokeny', r.tokeny, 'vylepseni', r.vylepseni, 'skin', r.skin);
end;
$$;

create or replace function public.ulozit_skore(p_nick text, p_pin text, p_skore int, p_dokonceno boolean)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r public.hraci; s int;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  s := greatest(0, least(coalesce(p_skore, 0), 1000000));
  insert into public.skore (nick, skore, dokonceno) values (r.nick, s, coalesce(p_dokonceno, false));
  update public.hraci set tokeny = tokeny + s where nick = r.nick returning tokeny into r.tokeny;
  return json_build_object('ok', true, 'tokeny', r.tokeny);
end;
$$;

revoke all on function public.prihlas(text, text) from public;
revoke all on function public.ulozit_skore(text, text, int, boolean) from public;
grant execute on function public.prihlas(text, text) to anon;
grant execute on function public.ulozit_skore(text, text, int, boolean) to anon;

-- Skóre už se nepřidává přímo z prohlížeče, jen přes funkci (nikdo nepošle falešný nick).
revoke insert on public.skore from anon;
drop policy if exists "pridat" on public.skore;
-- Čtení žebříčku zůstává.
grant select on public.skore to anon;
