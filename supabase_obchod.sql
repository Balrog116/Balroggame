-- Balrog: obchod s vylepšeními za tokeny (aktuální verze, už nahraná přes Supabase MCP 3.12.2026).
-- Ceny jsou na serveru, hráč je nemůže podvrhnout. Extra životy platí jen na jednu hru (zacit_hru je vynuluje).

create or replace function public.koupit(p_nick text, p_pin text, p_id text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; lvl int; ceny int[]; cena int;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  if    p_id = 'rychlost' then ceny := array[1000,1500,2500,3500,5000];
  elsif p_id = 'ohen'     then ceny := array[1000,1500,2500,3500,5000];
  elsif p_id = 'dosah'    then ceny := array[1000,1500,2500,3500,5000];
  elsif p_id = 'mensi'    then ceny := array[500,2200,3000,4000,5000];
  elsif p_id = 'dash'     then ceny := array[500,1500,2500,3500,5000];
  elsif p_id = 'zivot'    then ceny := array[1000,2500,5000];
  elsif p_id = 'bic'      then ceny := array[500,3000,5000];
  else return json_build_object('ok', false, 'chyba', 'neznama');
  end if;
  lvl := coalesce((r.vylepseni ->> p_id)::int, 0);
  if lvl >= array_length(ceny, 1) then return json_build_object('ok', false, 'chyba', 'max'); end if;
  cena := ceny[lvl + 1];
  if r.tokeny < cena then return json_build_object('ok', false, 'chyba', 'tokeny'); end if;
  update public.hraci set tokeny = tokeny - cena,
         vylepseni = jsonb_set(vylepseni, array[p_id], to_jsonb(lvl + 1), true)
   where nick = r.nick returning tokeny, vylepseni into r.tokeny, r.vylepseni;
  return json_build_object('ok', true, 'tokeny', r.tokeny, 'vylepseni', r.vylepseni);
end;
$$;
revoke all on function public.koupit(text, text, text) from public;
grant execute on function public.koupit(text, text, text) to anon;

-- + sloupec her (počet her): alter table public.hraci add column if not exists her int not null default 0;
create or replace function public.zacit_hru(p_nick text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  update public.hraci set her = her + 1, vylepseni = vylepseni - 'zivot' where nick = r.nick
    returning vylepseni, her into r.vylepseni, r.her;
  return json_build_object('ok', true, 'vylepseni', r.vylepseni, 'her', r.her);
end;
$$;
revoke all on function public.zacit_hru(text, text) from public;
grant execute on function public.zacit_hru(text, text) to anon;
