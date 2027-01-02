-- Hra 2: uložení postavy na server (úroveň, zkušenosti, zlato, skilly, pasivky, věci, svitky). Nasazeno 2. 1. 2027 (migrace hra2_ulozeni_postavy).
-- Jen přidává: jedna nová tabulka a tři funkce, na data Hry 1 nesahá. Ukládat smí každý účet, vždy jen svou postavu.
-- Server hlídá meze a součet bodů, ne to, jestli si hráč věci opravdu vybojoval: to přijde s online hrou.
-- Vrácení: drop function hra2_nacti(text, text), hra2_uloz(text, text, integer, jsonb), hra2_v_mezich(jsonb, bigint, bigint, boolean); drop table hra2_postavy;
create table if not exists public.hra2_postavy (
  nick text primary key references public.hraci (nick) on update cascade on delete cascade,
  data jsonb not null,
  verze integer not null default 1,
  zmeneno timestamptz not null default now()
);
alter table public.hra2_postavy enable row level security;
revoke all on public.hra2_postavy from public, anon, authenticated;

-- je to číslo v mezích? (cele = jen celé; zlato a zkušenosti můžou mít zlomek)
create or replace function public.hra2_v_mezich(j jsonb, od bigint, po bigint, cele boolean default true) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(j) = 'number' then (j #>> '{}')::numeric between od and po and (not cele or (j #>> '{}')::numeric % 1 = 0) end, false)
$$;

create or replace function public.hra2_nacti(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; q public.hra2_postavy;
begin
  r := public.inv_overeni(p_nick, p_pin);
  select * into q from public.hra2_postavy where nick = r.nick;
  return json_build_object('verze', coalesce(q.verze, 0), 'data', q.data);
end $$;

-- p_verze = verze, ze které hráč vyšel; když mezitím uložilo jiné zařízení, nic se nepřepíše a vrátí se novější postava
create or replace function public.hra2_uloz(p_nick text, p_pin text, p_verze integer, p_data jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  r public.hraci; q public.hra2_postavy; soucet int; v jsonb;
  skilly constant text[] := array['skok', 'dash', 'bic', 'pritah', 'priskok', 'mec', 'ohen', 'vlna', 'vir', 'trhlina', 'udun'];
  pasivky constant text[] := array['zivot', 'obrana', 'poskozeni', 'kriticky', 'rychlost', 'dobijeni', 'vysavani'];
  typy constant jsonb := '{"mec":"mec","bic":"bic","bic_masostip":"bic","kridla":"kridla","kridla_andela":"kridla","kridla_draci":"kridla","rohy":"rohy","prsten_ohne":"prsten","prsten_khazad":"prsten","prsten_angmar":"prsten"}';
begin
  r := public.inv_overeni(p_nick, p_pin); -- zamkne řádek hráče, dvě uložení se nepotkají
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 60000
     or jsonb_typeof(p_data->'skilly') is distinct from 'object' or jsonb_typeof(p_data->'pasivky') is distinct from 'object' or jsonb_typeof(p_data->'veci') is distinct from 'array'
     or jsonb_typeof(p_data->'nasazeno') is distinct from 'object' or jsonb_typeof(p_data->'svitky') is distinct from 'object' then
    raise exception 'spatna_data';
  end if;
  if not (public.hra2_v_mezich(p_data->'uroven', 1, 30) and public.hra2_v_mezich(p_data->'xp', 0, 100000, false)
          and public.hra2_v_mezich(p_data->'zlato', 0, 1000000000, false) and public.hra2_v_mezich(p_data->'body', 0, 29) and public.hra2_v_mezich(p_data->'bodyP', 0, 29)
          and public.hra2_v_mezich(p_data->'svitky'->'svitek', 0, 100000) and public.hra2_v_mezich(p_data->'svitky'->'blessed', 0, 100000)) then
    raise exception 'spatna_data';
  end if;
  if exists (select 1 from unnest(skilly) s where not public.hra2_v_mezich(p_data->'skilly'->s, case when s in ('ohen', 'vlna', 'vir', 'trhlina', 'udun') then 0 else 1 end, 5))
     or exists (select 1 from unnest(pasivky) s where not public.hra2_v_mezich(p_data->'pasivky'->s, 0, 5)) then
    raise exception 'spatna_data';
  end if;
  -- za úroveň je jeden bod do schopností a jeden do pasivek (účet TEST má všechno na maximu); šest skillů má první stupeň zdarma
  select sum((p_data->'skilly'->>s)::int) - 6 into soucet from unnest(skilly) s;
  if lower(r.nick) <> 'test' and soucet + (p_data->>'body')::int <> (p_data->>'uroven')::int - 1 then raise exception 'spatna_data'; end if;
  select sum((p_data->'pasivky'->>s)::int) into soucet from unnest(pasivky) s;
  if lower(r.nick) <> 'test' and soucet + (p_data->>'bodyP')::int <> (p_data->>'uroven')::int - 1 then raise exception 'spatna_data'; end if;
  -- dobytá místa { místo: nejvyšší kolo } a krok výuky
  if jsonb_typeof(p_data->'hotovo') is distinct from 'object' or not public.hra2_v_mezich(coalesce(p_data->'vyuka', '0'), 0, 99) then raise exception 'spatna_data'; end if;
  if (select count(*) from jsonb_object_keys(p_data->'hotovo')) > 60
     or exists (select 1 from jsonb_each(p_data->'hotovo') h where h.key !~ '^[a-z_]{2,24}$' or not public.hra2_v_mezich(h.value, 1, 100000)) then
    raise exception 'spatna_data';
  end if;
  if jsonb_array_length(p_data->'veci') > 600 then raise exception 'spatna_data'; end if;
  for v in select * from jsonb_array_elements(p_data->'veci') loop
    if (typy ? (v->>'id') and length(v->>'u') between 1 and 24 and public.hra2_v_mezich(v->'en', 0, 11)) is not true then raise exception 'spatna_data'; end if;
  end loop;
  -- Srdce ohně, barva ohně, titul po konci příběhu a Balrogova říše
  if not (public.hra2_v_mezich(coalesce(p_data->'navic', '0'), 0, 3) and public.hra2_v_mezich(coalesce(p_data->'modry', '0'), 0, 2))
     or length(coalesce(p_data->>'titul', '')) > 30 or coalesce(p_data->>'titul', '') ~ '[<>&]'
     or jsonb_typeof(coalesce(p_data->'rise', '{}')) <> 'object' then
    raise exception 'spatna_data';
  end if;
  -- nasazená věc musí být v batohu a na správném místě
  if exists (select 1 from jsonb_each_text(p_data->'nasazeno') n
             where not exists (select 1 from jsonb_array_elements(p_data->'veci') x where x->>'u' = n.value and typy->>(x->>'id') = n.key)) then
    raise exception 'spatna_data';
  end if;

  select * into q from public.hra2_postavy where nick = r.nick;
  if coalesce(q.verze, 0) is distinct from p_verze then
    return json_build_object('ok', false, 'verze', coalesce(q.verze, 0), 'data', q.data);
  end if;
  insert into public.hra2_postavy as h (nick, data)
  values (r.nick, p_data) -- celá postava, ať se neztratí nic, co do hry přibude později
  on conflict (nick) do update set data = excluded.data, verze = h.verze + 1, zmeneno = now()
  returning * into q;
  return json_build_object('ok', true, 'verze', q.verze);
end $$;

revoke execute on function public.hra2_v_mezich(jsonb, bigint, bigint, boolean) from public, anon, authenticated;
revoke execute on function public.hra2_nacti(text, text) from public, anon, authenticated;
revoke execute on function public.hra2_uloz(text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.hra2_nacti(text, text) to anon;
grant execute on function public.hra2_uloz(text, text, integer, jsonb) to anon;
