-- Balrog: sloupec "vlna" v žebříčku (už spuštěno přes Supabase MCP 3.12.2026).
alter table public.skore add column if not exists vlna int check (vlna is null or (vlna >= 1 and vlna <= 99));
drop function if exists public.ulozit_skore(text, text, integer, boolean);
create or replace function public.ulozit_skore(p_nick text, p_pin text, p_skore integer, p_dokonceno boolean, p_vlna integer default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; s int; v int;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  s := greatest(0, least(coalesce(p_skore, 0), 1000000));
  v := case when p_vlna is null then null else greatest(1, least(p_vlna, 99)) end;
  insert into public.skore (nick, skore, dokonceno, vlna) values (r.nick, s, coalesce(p_dokonceno, false), v);
  update public.hraci set tokeny = tokeny + s where nick = r.nick returning tokeny into r.tokeny;
  return json_build_object('ok', true, 'tokeny', r.tokeny);
end;
$$;
revoke all on function public.ulozit_skore(text, text, integer, boolean, integer) from public;
grant execute on function public.ulozit_skore(text, text, integer, boolean, integer) to anon;
