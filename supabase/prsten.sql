-- Nasazený prsten v Inventáři (ukládá se na server k hráči).
-- '' = žádný, 'moria' = prsten za Morii, 'khazad' = prsten za Khazad-dûm.
alter table public.hraci add column if not exists prsten text not null default '';

-- nasadí / sundá prsten; hráč ho musí vlastnit (dohraná hra), účet test má oba
create or replace function public.nastav_prsten(p_nick text, p_pin text, p_prsten text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci; t boolean;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  p_prsten := coalesce(p_prsten, '');
  t := lower(r.nick) = 'test';
  if p_prsten not in ('', 'moria', 'khazad')
     or (p_prsten = 'moria' and not (r.dokoncil or t))
     or (p_prsten = 'khazad' and not (r.dokoncil_khazad or t)) then
    return json_build_object('ok', false, 'chyba', 'nevlastni');
  end if;
  update public.hraci set prsten = p_prsten where nick = r.nick;
  return json_build_object('ok', true, 'prsten', p_prsten);
end; $$;
revoke all on function public.nastav_prsten(text, text, text) from public;
grant execute on function public.nastav_prsten(text, text, text) to anon;

-- přihlášení vrací i nasazený prsten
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
      'dokoncil_khazad', r.dokoncil_khazad, 'prsten', r.prsten);
  end if;
  if r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  return json_build_object('ok', true, 'novy', false, 'nick', r.nick,
    'tokeny', r.tokeny, 'vylepseni', r.vylepseni, 'skin', r.skin, 'dokoncil', r.dokoncil,
    'dokoncil_khazad', r.dokoncil_khazad, 'prsten', r.prsten);
end; $$;
