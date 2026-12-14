-- Angmar: uložení skóre (tabulka skore, mapa 'angmar'), tokeny a Prsten Angmaru za zabití Čaroděje (jen poprvé).
-- Vlastnictví prstenu = záznam inventar.prsteny.angmar (bez dalšího sloupce).
create or replace function public.ulozit_angmar(p_nick text, p_pin text, p_skore integer, p_dokonceno boolean, p_kombo integer default 1, p_tokeny integer default null)
returns json language plpgsql security definer set search_path to 'public','extensions' as $function$
declare r public.hraci; s int; k int; tk int; inv jsonb; novy boolean := false;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  s := greatest(0, least(coalesce(p_skore, 0), 50000));
  k := greatest(1, least(coalesce(p_kombo, 1), 99));
  tk := greatest(0, least(coalesce(p_tokeny, s), s));
  insert into public.skore (nick, skore, dokonceno, vlna, skryty, mapa)
  values (r.nick, s, coalesce(p_dokonceno, false), k, r.skryty, 'angmar');
  update public.hraci set tokeny = tokeny + tk where nick = r.nick returning tokeny, inventar into r.tokeny, inv;
  if coalesce(p_dokonceno, false) and not (coalesce(inv->'prsteny', '{}'::jsonb) ? 'angmar') then
    inv := jsonb_set(coalesce(inv, '{}'::jsonb), '{prsteny}', coalesce(inv->'prsteny', '{}'::jsonb) || '{"angmar": {"en": 0, "ztracen": false}}'::jsonb);
    update public.hraci set inventar = inv where nick = r.nick;
    novy := true;
  end if;
  return json_build_object('ok', true, 'tokeny', r.tokeny, 'inventar', inv, 'novy_predmet', novy);
end; $function$;
grant execute on function public.ulozit_angmar(text,text,integer,boolean,integer,integer) to anon, authenticated;

create or replace function public.nastav_prsten(p_nick text, p_pin text, p_prsten text)
returns json language plpgsql security definer set search_path to 'public','extensions' as $function$
declare r public.hraci; t boolean;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end if;
  p_prsten := coalesce(p_prsten, '');
  t := lower(r.nick) = 'test';
  if p_prsten not in ('', 'moria', 'khazad', 'angmar')
     or (p_prsten = 'moria' and not (r.dokoncil or t))
     or (p_prsten = 'khazad' and not (r.dokoncil_khazad or t))
     or (p_prsten = 'angmar' and not (t or coalesce(r.inventar->'prsteny', '{}'::jsonb) ? 'angmar'))
     or (p_prsten <> '' and coalesce((r.inventar#>>array['prsteny', p_prsten, 'ztracen'])::boolean, false)) then
    return json_build_object('ok', false, 'chyba', 'nevlastni');
  end if;
  perform public.mesto_vyuctuj(r.nick);
  update public.hraci set prsten = p_prsten where nick = r.nick;
  return json_build_object('ok', true, 'prsten', p_prsten);
end; $function$;

-- enchant Prstenu Angmaru (inv_enchant: povolit 'angmar', vlastnictví = záznam v inventar.prsteny)
do $q$
declare d text;
begin
  d := pg_get_functiondef('public.inv_enchant(text,text,text,boolean)'::regprocedure);
  d := replace(d, $a$if prs not in ('moria', 'khazad')$a$, $a$if prs not in ('moria', 'khazad', 'angmar')$a$);
  d := replace(d, $a$(prs = 'khazad' and r.dokoncil_khazad))$a$, $a$(prs = 'khazad' and r.dokoncil_khazad) or (prs = 'angmar' and coalesce(inv->'prsteny', '{}'::jsonb) ? 'angmar'))$a$);
  execute d;
end $q$;
