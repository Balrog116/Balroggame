-- Vzácné předměty z dropů (Moria, Khazad-dûm): bič a křídla.
-- predmety = vlastněné (id oddělená čárkou), nasazene = nasazená v Inventáři.
alter table public.hraci add column if not exists predmety text not null default '';
alter table public.hraci add column if not exists nasazene text not null default '';

-- přidá sebraný předmět (jen známá id; každý jen jednou)
create or replace function public.pridej_predmet(p_nick text, p_pin text, p_predmet text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; a text[];
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  if p_predmet is null or p_predmet not in ('bic', 'kridla') then
    return json_build_object('ok', false, 'chyba', 'predmet');
  end if;
  a := array_remove(string_to_array(r.predmety, ','), '');
  if not (p_predmet = any(coalesce(a, '{}'))) then
    a := array_append(coalesce(a, '{}'), p_predmet);
    update public.hraci set predmety = array_to_string(a, ',') where nick = r.nick;
  end if;
  return json_build_object('ok', true, 'predmety', array_to_string(a, ','));
end; $$;
revoke all on function public.pridej_predmet(text, text, text) from public;
grant execute on function public.pridej_predmet(text, text, text) to anon;

-- nastaví nasazené předměty; hráč je musí vlastnit
create or replace function public.nastav_predmety(p_nick text, p_pin text, p_nasazene text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; a text[]; n text[];
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  a := coalesce(array_remove(string_to_array(r.predmety, ','), ''), '{}');
  n := coalesce(array_remove(string_to_array(coalesce(p_nasazene, ''), ','), ''), '{}');
  if not (n <@ a) then
    return json_build_object('ok', false, 'chyba', 'nevlastni');
  end if;
  update public.hraci set nasazene = array_to_string(n, ',') where nick = r.nick;
  return json_build_object('ok', true, 'nasazene', array_to_string(n, ','));
end; $$;
revoke all on function public.nastav_predmety(text, text, text) from public;
grant execute on function public.nastav_predmety(text, text, text) to anon;

-- přihlášení vrací i předměty
create or replace function public.prihlas(p_nick text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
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
    insert into public.hraci (nick, pin_hash) values (p_nick, crypt(p_pin, gen_salt('bf'))) returning * into r;
    return json_build_object('ok', true, 'novy', true, 'nick', r.nick,
      'tokeny', r.tokeny, 'vylepseni', r.vylepseni, 'skin', r.skin, 'dokoncil', r.dokoncil,
      'dokoncil_khazad', r.dokoncil_khazad, 'prsten', r.prsten,
      'predmety', r.predmety, 'nasazene', r.nasazene);
  end if;
  if r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  return json_build_object('ok', true, 'novy', false, 'nick', r.nick,
    'tokeny', r.tokeny, 'vylepseni', r.vylepseni, 'skin', r.skin, 'dokoncil', r.dokoncil,
    'dokoncil_khazad', r.dokoncil_khazad, 'prsten', r.prsten,
    'predmety', r.predmety, 'nasazene', r.nasazene);
end; $$;
