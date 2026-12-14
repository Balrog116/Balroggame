-- Mapy akčních levelů upravené editorem ve hře (účet TEST, např. Angmar: klávesa O).
-- Jeden řádek na level; data určuje level sám (Angmar: { akty: [ { pl, braz, vlny } × 3 ] }).
-- Výchozí data jsou v kódu (js/angmar/angmar.js, AKTY); uložená mají přednost. Klient data před použitím
-- kontroluje (js/angmar/angmar.js → angMapa), server hlídá jen tvar a velikost.
create table if not exists public.level_mapy (
  level text primary key check (level ~ '^[a-z_]{1,30}$'),
  data jsonb not null,
  upraveno timestamptz not null default now()
);
alter table public.level_mapy enable row level security;

create or replace function public.nacti_mapu_levelu(p_level text) returns jsonb
language sql stable security definer set search_path = public as $$
  select data from public.level_mapy where level = p_level
$$;

create or replace function public.uloz_mapu_levelu(p_nick text, p_pin text, p_level text, p_data jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  if lower(r.nick) <> 'test' then return json_build_object('ok', false, 'chyba', 'nepovoleno'); end if;
  if coalesce(p_level, '') !~ '^[a-z_]{1,30}$' or jsonb_typeof(p_data) is distinct from 'object'
     or octet_length(p_data::text) > 100000 then
    return json_build_object('ok', false, 'chyba', 'neplatna_data');
  end if;
  insert into public.level_mapy (level, data, upraveno) values (p_level, p_data, now())
  on conflict (level) do update set data = excluded.data, upraveno = now();
  return json_build_object('ok', true);
end $$;

revoke execute on function public.uloz_mapu_levelu(text, text, text, jsonb), public.nacti_mapu_levelu(text) from public;
grant execute on function public.nacti_mapu_levelu(text) to anon, authenticated;
grant execute on function public.uloz_mapu_levelu(text, text, text, jsonb) to anon, authenticated;
