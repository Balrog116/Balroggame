-- Balrog: obchod s vylepšeními za tokeny.
-- Spusť v Supabase: SQL Editor -> New query -> Run (po supabase_ucty.sql).
-- Ceny jsou tady na serveru, hráč je nemůže podvrhnout.
-- Cena stupně = základ × (aktuální stupeň + 1).

create or replace function public.koupit(p_nick text, p_pin text, p_id text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r public.hraci; lvl int; mx int; base int; cena int;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;

  if    p_id = 'rychlost' then mx := 5; base := 1500;
  elsif p_id = 'ohen'     then mx := 5; base := 2000;
  elsif p_id = 'zivot'    then mx := 3; base := 3000;
  elsif p_id = 'dosah'    then mx := 5; base := 2000;
  elsif p_id = 'mensi'    then mx := 5; base := 2500;
  elsif p_id = 'bic'      then mx := 3; base := 4000;
  else return json_build_object('ok', false, 'chyba', 'neznama');
  end if;

  lvl := coalesce((r.vylepseni ->> p_id)::int, 0);
  if lvl >= mx then
    return json_build_object('ok', false, 'chyba', 'max');
  end if;
  cena := base * (lvl + 1);
  if r.tokeny < cena then
    return json_build_object('ok', false, 'chyba', 'tokeny');
  end if;

  update public.hraci
     set tokeny = tokeny - cena,
         vylepseni = jsonb_set(vylepseni, array[p_id], to_jsonb(lvl + 1), true)
   where nick = r.nick
   returning tokeny, vylepseni into r.tokeny, r.vylepseni;

  return json_build_object('ok', true, 'tokeny', r.tokeny, 'vylepseni', r.vylepseni);
end;
$$;

revoke all on function public.koupit(text, text, text) from public;
grant execute on function public.koupit(text, text, text) to anon;
