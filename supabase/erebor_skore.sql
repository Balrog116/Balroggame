-- Žebříček Ereboru (už nasazeno na serveru): skóre souboje s drakem, vlna = nejvyšší kombo bičem, s tokeny jako ostatní kola.
create or replace function public.ulozit_erebor(p_nick text, p_pin text, p_skore int, p_dokonceno boolean, p_kombo int default 1)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r public.hraci; s int; k int;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  s := greatest(0, least(coalesce(p_skore, 0), 50000));
  k := greatest(1, least(coalesce(p_kombo, 1), 99));
  insert into public.skore (nick, skore, dokonceno, vlna, skryty, mapa)
  values (r.nick, s, coalesce(p_dokonceno, false), k, r.skryty, 'erebor');
  update public.hraci set tokeny = tokeny + s where nick = r.nick returning tokeny into r.tokeny;
  return json_build_object('ok', true, 'tokeny', r.tokeny);
end;
$$;
revoke all on function public.ulozit_erebor(text, text, int, boolean, int) from public;
grant execute on function public.ulozit_erebor(text, text, int, boolean, int) to anon;

-- Dračí křídla (už nasazeno na serveru): inv_def má 'kridla_draci' (typ kridla, bez ceny) a ulozit_erebor je po prvním
-- zabití draka (p_dokonceno) přidá do inventáře a vrátí {inventar, novy_predmet}.
