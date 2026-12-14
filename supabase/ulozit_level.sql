-- Jedno volání serveru pro skóre akčních levelů (Erebor, Angmar a další na enginu js/erebor/engine.js).
-- Klient volá vždy ulozit_level(…, p_level); nový level = jeden řádek v tabulce levely (a v js/zaklad/registr-levelu.js).
-- Levely se zvláštní odměnou (předmět po výhře) mají vlastní funkci, na kterou se volání předá (erebor, angmar).
create table if not exists public.levely (
  id text primary key check (id ~ '^[a-z0-9_]{2,24}$'),
  nazev text not null
);
alter table public.levely enable row level security;
revoke all on public.levely from anon, authenticated;
insert into public.levely (id, nazev) values ('erebor', 'Erebor'), ('angmar', 'Angmar'), ('hlubiny', 'Hlubiny') on conflict do nothing;

create or replace function public.ulozit_level(p_nick text, p_pin text, p_level text, p_skore integer, p_dokonceno boolean,
  p_kombo integer default 1, p_tokeny integer default null)
returns json language plpgsql security definer set search_path to 'public','extensions' as $function$
declare r public.hraci; s int; k int; tk int;
begin
  if p_level = 'erebor' then return public.ulozit_erebor(p_nick, p_pin, p_skore, p_dokonceno, p_kombo); end if;
  if p_level = 'angmar' then return public.ulozit_angmar(p_nick, p_pin, p_skore, p_dokonceno, p_kombo, p_tokeny); end if;
  if not exists (select 1 from public.levely where id = p_level) then
    return json_build_object('ok', false, 'chyba', 'neznamy_level');
  end if;
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  s := greatest(0, least(coalesce(p_skore, 0), 50000));
  k := greatest(1, least(coalesce(p_kombo, 1), 99));
  tk := greatest(0, least(coalesce(p_tokeny, s), s));
  insert into public.skore (nick, skore, dokonceno, vlna, skryty, mapa)
  values (r.nick, s, coalesce(p_dokonceno, false), k, r.skryty, p_level);
  update public.hraci set tokeny = tokeny + tk where nick = r.nick returning tokeny into r.tokeny;
  return json_build_object('ok', true, 'tokeny', r.tokeny);
end; $function$;
revoke all on function public.ulozit_level(text, text, text, integer, boolean, integer, integer) from public;
grant execute on function public.ulozit_level(text, text, text, integer, boolean, integer, integer) to anon;
