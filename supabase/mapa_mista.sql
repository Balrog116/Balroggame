-- Polohy míst na mapách (mapa světa, Mlžné hory, strategická mapa Středozem).
-- Výchozí polohy jsou v js/zaklad/mista.js; tady jsou úpravy z editoru (účet TEST, klávesa G na mapě), mají přednost.
-- mista = { "<id>": [x, y, popisek?] }, x a y jsou zlomky šířky a výšky obrázku mapy (0–1), popisek l/r/u/d.
create table if not exists public.mapa_mista (
  id int primary key default 1 check (id = 1),
  mista jsonb not null default '{}'::jsonb,
  upraveno timestamptz not null default now()
);
alter table public.mapa_mista enable row level security;

create or replace function public.nacti_mista() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select mista from public.mapa_mista where id = 1), '{}'::jsonb)
$$;

create or replace function public.uloz_mista(p_nick text, p_pin text, p_mista jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; k text; v jsonb;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  if lower(r.nick) <> 'test' then return json_build_object('ok', false, 'chyba', 'nepovoleno'); end if;
  if jsonb_typeof(p_mista) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_mista)) > 60 then
    return json_build_object('ok', false, 'chyba', 'neplatna_data');
  end if;
  for k, v in select key, value from jsonb_each(p_mista) loop
    if k !~ '^[a-z_]{1,30}$' or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 2 and 3
       or jsonb_typeof(v->0) <> 'number' or jsonb_typeof(v->1) <> 'number'
       or (v->>0)::numeric not between 0 and 1 or (v->>1)::numeric not between 0 and 1
       or (jsonb_array_length(v) = 3 and coalesce(v->>2, '') not in ('l', 'r', 'u', 'd')) then
      return json_build_object('ok', false, 'chyba', 'neplatna_data', 'misto', k);
    end if;
  end loop;
  insert into public.mapa_mista (id, mista, upraveno) values (1, p_mista, now())
  on conflict (id) do update set mista = excluded.mista, upraveno = now();
  return json_build_object('ok', true);
end $$;

revoke execute on function public.uloz_mista(text, text, jsonb), public.nacti_mista() from public;
grant execute on function public.nacti_mista() to anon, authenticated;
grant execute on function public.uloz_mista(text, text, jsonb) to anon, authenticated;

-- Hranice říší (strategická mapa Středozem) upravené editorem: { "<id říše>": [[x, y], ...] } v pixelech mapy 1920 × 1080.
-- Výchozí obrysy jsou v js/mesto/kraje.js; nové říše se tu nepřidávají, jen se upravují existující.
alter table public.mapa_mista add column if not exists kraje jsonb not null default '{}'::jsonb;

create or replace function public.nacti_kraje() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select kraje from public.mapa_mista where id = 1), '{}'::jsonb)
$$;

create or replace function public.uloz_kraje(p_nick text, p_pin text, p_kraje jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; k text; v jsonb; b jsonb;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  if lower(r.nick) <> 'test' then return json_build_object('ok', false, 'chyba', 'nepovoleno'); end if;
  if jsonb_typeof(p_kraje) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_kraje)) > 20 then
    return json_build_object('ok', false, 'chyba', 'neplatna_data');
  end if;
  for k, v in select key, value from jsonb_each(p_kraje) loop
    if k !~ '^[a-z_]{1,30}$' or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 3 and 80 then
      return json_build_object('ok', false, 'chyba', 'neplatna_data', 'kraj', k);
    end if;
    for b in select * from jsonb_array_elements(v) loop
      if jsonb_typeof(b) <> 'array' or jsonb_array_length(b) <> 2
         or jsonb_typeof(b->0) <> 'number' or jsonb_typeof(b->1) <> 'number'
         or (b->>0)::numeric not between 0 and 1920 or (b->>1)::numeric not between 0 and 1080 then
        return json_build_object('ok', false, 'chyba', 'neplatna_data', 'kraj', k);
      end if;
    end loop;
  end loop;
  insert into public.mapa_mista (id, kraje, upraveno) values (1, p_kraje, now())
  on conflict (id) do update set kraje = excluded.kraje, upraveno = now();
  return json_build_object('ok', true);
end $$;

revoke execute on function public.uloz_kraje(text, text, jsonb), public.nacti_kraje() from public;
grant execute on function public.nacti_kraje() to anon, authenticated;
grant execute on function public.uloz_kraje(text, text, jsonb) to anon, authenticated;
