-- =====================================================================
-- INVENTÁŘ A ENCHANTOVÁNÍ (BUILD 20261205-4420)
-- hraci.inventar = {
--   "veci":    [{"u": "<uid>", "id": "bic"|"kridla"|"bic_masostip"|"kridla_andela", "en": 0..11}],
--   "nasazeno":{"bic": "<uid>", "kridla": "<uid>"},
--   "svitky":  počet svitků enchantu,
--   "prsteny": {"moria": {"en": n, "ztracen": bool}, "khazad": {...}}
-- }
-- Enchant: +1 až +3 bez rizika, od +4 do +11 šance, že věc rupne (zmizí i s enchantem); svitek se spotřebuje vždy.
-- Rupnutý prsten se vrátí (na +0) dalším zabitím bosse (ulozit_skore s p_dokonceno).
-- Náhoda se losuje jen na serveru.
-- =====================================================================
alter table public.hraci add column if not exists inventar jsonb not null default '{}'::jsonb;

create or replace function public.inv_def() returns jsonb
language sql immutable set search_path = public as $$
select jsonb_build_object(
  'predmety', jsonb_build_object(
    'bic',           jsonb_build_object('typ','bic'),
    'kridla',        jsonb_build_object('typ','kridla'),
    'bic_masostip',  jsonb_build_object('typ','bic', 'cena', 100000),
    'kridla_andela', jsonb_build_object('typ','kridla', 'cena', 150000)),
  'svitek_tokeny', 1000,
  'max', 11,
  'bez_rizika', 3,
  -- šance (%), že věc rupne při enchantu na +4, +5, … +11 (stoupá čím dál rychleji)
  'riziko', jsonb_build_array(11, 14, 21, 31, 42, 56, 71, 88));
$$;
create or replace function public.inv_uid() returns text
language sql volatile set search_path = public as $$
  select substr(md5(random()::text || clock_timestamp()::text), 1, 10)
$$;
create or replace function public.inv_overeni(p_nick text, p_pin text) returns public.hraci
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, ''))) for update;
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    raise exception 'pin_spatny';
  end if;
  return r;
end $$;

-- převod dřívějších dropů (sloupce predmety / nasazene) do inventáře
update public.hraci h set inventar = jsonb_build_object(
    'veci', x.veci,
    'nasazeno', coalesce((select jsonb_object_agg(public.inv_def()->'predmety'->(v->>'id')->>'typ', v->>'u')
                          from jsonb_array_elements(x.veci) v
                          where (v->>'id') = any(string_to_array(h.nasazene, ','))), '{}'::jsonb))
from (select nick, coalesce((select jsonb_agg(jsonb_build_object('u', public.inv_uid(), 'id', i, 'en', 0))
                              from unnest(string_to_array(predmety, ',')) i where i <> ''), '[]'::jsonb) veci
      from public.hraci where predmety <> '') x
where h.nick = x.nick and not (h.inventar ? 'veci');

-- drop ze hry: přidá věc (jen pokud ji hráč zrovna nemá)
create or replace function public.pridej_predmet(p_nick text, p_pin text, p_predmet text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; inv jsonb;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  if p_predmet is null or p_predmet not in ('bic', 'kridla') then
    return json_build_object('ok', false, 'chyba', 'predmet');
  end if;
  inv := r.inventar;
  if not exists (select 1 from jsonb_array_elements(coalesce(inv->'veci', '[]')) v where v->>'id' = p_predmet) then
    inv := jsonb_set(inv, '{veci}', coalesce(inv->'veci', '[]') || jsonb_build_array(
             jsonb_build_object('u', public.inv_uid(), 'id', p_predmet, 'en', 0)));
    update public.hraci set inventar = inv where nick = r.nick;
  end if;
  return json_build_object('ok', true, 'inventar', inv);
end $$;

-- nasadit (p_uid) nebo sundat (p_uid = '') věc daného typu
create or replace function public.inv_nasadit(p_nick text, p_pin text, p_typ text, p_uid text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; inv jsonb; v jsonb;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  if p_typ not in ('bic', 'kridla') then return json_build_object('ok', false, 'chyba', 'typ'); end if;
  inv := r.inventar;
  if coalesce(p_uid, '') = '' then
    inv := jsonb_set(inv, '{nasazeno}', coalesce(inv->'nasazeno', '{}') - p_typ);
  else
    select e into v from jsonb_array_elements(coalesce(inv->'veci', '[]')) e where e->>'u' = p_uid;
    if v is null or public.inv_def()->'predmety'->(v->>'id')->>'typ' <> p_typ then
      return json_build_object('ok', false, 'chyba', 'nevlastni');
    end if;
    inv := jsonb_set(inv, '{nasazeno}', coalesce(inv->'nasazeno', '{}') || jsonb_build_object(p_typ, p_uid));
  end if;
  update public.hraci set inventar = inv where nick = r.nick;
  return json_build_object('ok', true, 'inventar', inv);
end $$;

-- koupit vzácnou věc za tokeny (Temná svatyně)
create or replace function public.inv_koupit(p_nick text, p_pin text, p_id text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; inv jsonb; c bigint;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  c := (public.inv_def()->'predmety'->p_id->>'cena')::bigint;
  if c is null then return json_build_object('ok', false, 'chyba', 'neprodejne'); end if;
  if r.tokeny < c then return json_build_object('ok', false, 'chyba', 'malo_tokenu'); end if;
  inv := jsonb_set(r.inventar, '{veci}', coalesce(r.inventar->'veci', '[]') || jsonb_build_array(
           jsonb_build_object('u', public.inv_uid(), 'id', p_id, 'en', 0)));
  update public.hraci set inventar = inv, tokeny = tokeny - c where nick = r.nick returning tokeny into r.tokeny;
  return json_build_object('ok', true, 'inventar', inv, 'tokeny', r.tokeny);
end $$;

-- koupit svitky enchantu za temnou energii (tokeny) v Temné svatyni ve městě: 1000 tokenů za kus (od BUILD 20261205-4490)
create or replace function public.inv_svitky(p_nick text, p_pin text, p_pocet int)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; m public.mesto; inv jsonb; c bigint;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  if p_pocet is null or p_pocet < 1 or p_pocet > 100 then return json_build_object('ok', false, 'chyba', 'spatny_pocet'); end if;
  perform public.mesto_vyuctuj(r.nick); -- temná energie ze svatyně se připíše k tokenům
  select * into m from public.mesto where nick = r.nick for update;
  -- od BUILD 20261205-4580 se kupuje v Temné svatyni (dříve Tržiště)
  if coalesce((m.budovy->>'temna_svatyne')::int, 0) < 1 then return json_build_object('ok', false, 'chyba', 'bez_svatyne'); end if;
  c := (public.inv_def()->>'svitek_tokeny')::bigint * p_pocet;
  select * into r from public.hraci where nick = r.nick for update;
  if r.tokeny < c then return json_build_object('ok', false, 'chyba', 'malo_tokenu'); end if;
  inv := jsonb_set(r.inventar, '{svitky}', to_jsonb(coalesce((r.inventar->>'svitky')::int, 0) + p_pocet));
  update public.hraci set inventar = inv, tokeny = tokeny - c where nick = r.nick;
  return (public.mesto_odpoved(r.nick)::jsonb || jsonb_build_object('inventar', inv))::json;
end $$;

-- ENCHANT: p_cil = uid věci, nebo 'prsten:moria' / 'prsten:khazad'
create or replace function public.inv_enchant(p_nick text, p_pin text, p_cil text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; inv jsonb; d jsonb := public.inv_def(); en int; p numeric := 0; rupl boolean;
        idx int; prs text; sv int; nprs text;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  inv := r.inventar;
  nprs := r.prsten;
  sv := coalesce((inv->>'svitky')::int, 0);
  if sv < 1 then return json_build_object('ok', false, 'chyba', 'bez_svitku'); end if;
  if p_cil like 'prsten:%' then
    prs := substr(p_cil, 8);
    if prs not in ('moria', 'khazad')
       or not (lower(r.nick) = 'test' or (prs = 'moria' and r.dokoncil) or (prs = 'khazad' and r.dokoncil_khazad))
       or coalesce((inv#>>array['prsteny', prs, 'ztracen'])::boolean, false) then
      return json_build_object('ok', false, 'chyba', 'nevlastni');
    end if;
    en := coalesce((inv#>>array['prsteny', prs, 'en'])::int, 0);
  else
    select o - 1 into idx from jsonb_array_elements(coalesce(inv->'veci', '[]')) with ordinality e(v, o) where v->>'u' = p_cil;
    if idx is null then return json_build_object('ok', false, 'chyba', 'nevlastni'); end if;
    en := coalesce((inv->'veci'->idx->>'en')::int, 0);
  end if;
  if en >= (d->>'max')::int then return json_build_object('ok', false, 'chyba', 'max_enchant'); end if;
  if en + 1 > (d->>'bez_rizika')::int then
    p := (d->'riziko'->>(en + 1 - (d->>'bez_rizika')::int - 1))::numeric / 100;
  end if;
  rupl := random() < p;
  inv := jsonb_set(inv, '{svitky}', to_jsonb(sv - 1));
  if prs is not null then
    if not (inv ? 'prsteny') then inv := inv || '{"prsteny": {}}'::jsonb; end if;
    inv := jsonb_set(inv, array['prsteny', prs], jsonb_build_object('en', case when rupl then 0 else en + 1 end, 'ztracen', rupl));
    if rupl and nprs = prs then nprs := ''; end if;
  elsif rupl then
    inv := jsonb_set(inv, '{veci}', (inv->'veci') - idx);
    inv := jsonb_set(inv, '{nasazeno}', coalesce((select jsonb_object_agg(key, value) from jsonb_each(coalesce(inv->'nasazeno', '{}'))
                                                  where value #>> '{}' <> p_cil), '{}'::jsonb));
  else
    inv := jsonb_set(inv, array['veci', idx::text, 'en'], to_jsonb(en + 1));
  end if;
  update public.hraci set inventar = inv, prsten = nprs where nick = r.nick;
  return json_build_object('ok', true, 'vysledek', case when rupl then 'rupl' else 'uspech' end,
    'en', case when rupl then 0 else en + 1 end, 'riziko', p, 'inventar', inv, 'prsten', nprs);
end $$;

revoke execute on function public.inv_overeni(text, text) from public, anon, authenticated;
revoke execute on function public.pridej_predmet(text, text, text), public.inv_nasadit(text, text, text, text),
  public.inv_koupit(text, text, text), public.inv_svitky(text, text, int), public.inv_enchant(text, text, text) from public;
grant execute on function public.pridej_predmet(text, text, text), public.inv_nasadit(text, text, text, text),
  public.inv_koupit(text, text, text), public.inv_svitky(text, text, int), public.inv_enchant(text, text, text) to anon, authenticated;

-- přihlášení vrací inventář; nasazení prstenu: rupnutý prsten nejde nasadit;
-- zabití bosse (ulozit_skore s p_dokonceno) vrátí rupnutý prsten na +0
do $do$ declare s text; s0 text; begin
  select pg_get_functiondef('public.prihlas(text,text)'::regprocedure) into s; s0 := s;
  s := replace(s, '''predmety'', r.predmety, ''nasazene'', r.nasazene)', '''predmety'', r.predmety, ''nasazene'', r.nasazene, ''inventar'', r.inventar)');
  if s = s0 then raise exception 'prihlas'; end if;
  execute s;
  select pg_get_functiondef('public.nastav_prsten(text,text,text)'::regprocedure) into s; s0 := s;
  s := replace(s, 'or (p_prsten = ''khazad'' and not (r.dokoncil_khazad or t)) then',
    'or (p_prsten = ''khazad'' and not (r.dokoncil_khazad or t))' || chr(10) ||
    '     or (p_prsten <> '''' and coalesce((r.inventar#>>array[''prsteny'', p_prsten, ''ztracen''])::boolean, false)) then');
  if s = s0 then raise exception 'nastav_prsten'; end if;
  execute s;
  select pg_get_functiondef('public.ulozit_skore(text,text,integer,boolean,integer,integer,integer,integer,text)'::regprocedure) into s; s0 := s;
  s := replace(s, 'where nick = r.nick returning tokeny, dokoncil, dokoncil_khazad into r.tokeny, r.dokoncil, r.dokoncil_khazad;',
    'where nick = r.nick returning tokeny, dokoncil, dokoncil_khazad into r.tokeny, r.dokoncil, r.dokoncil_khazad;' || chr(10) ||
    '  if coalesce(p_dokonceno, false) and m in (''moria'', ''khazad'') then' || chr(10) ||
    '    update public.hraci set inventar = jsonb_set(inventar, array[''prsteny'', m], ''{"en": 0, "ztracen": false}''::jsonb)' || chr(10) ||
    '    where nick = r.nick and coalesce((inventar#>>array[''prsteny'', m, ''ztracen''])::boolean, false);' || chr(10) ||
    '  end if;');
  if s = s0 then raise exception 'ulozit_skore'; end if;
  execute s;
end $do$;

-- BUILD 20261205-4500: ulozit_skore vrací i 'inventar' (po vítězství s vráceným rupnutým prstenem), klient ho
-- hned převezme. Na serveru doplněno úpravou funkce (pg_get_functiondef + replace):
--   select inventar into r.inventar from public.hraci where nick = r.nick;
--   return json_build_object('ok', true, 'id', nid, 'inventar', r.inventar, 'tokeny', r.tokeny, …);
