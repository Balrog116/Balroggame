-- Stíny Středozemě: bonus nasazeného prstenu k produkci surovin (BUILD 20261205-4450).
-- Durinův prsten (khazad) +10 %, Gandalfův prsten / Prsten Morie (moria) +20 %, každý enchant prstenu +3 %;
-- sčítá se s runou těžby.
-- Platí pro všechna hráčova města (zatím má každý hráč jedno). Rupnutý prsten nic nedává.
create or replace function public.mesto_prsten_bonus(p_nick text)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when coalesce((h.inventar#>>array['prsteny', h.prsten, 'ztracen'])::boolean, false) then 0
                when h.prsten = 'khazad' then 0.10
                when h.prsten = 'moria' then 0.20
                else 0 end
           -- každý stupeň enchantu nasazeného prstenu +3 % (BUILD 20261205-4460)
           + case when h.prsten in ('khazad', 'moria')
                   and not coalesce((h.inventar#>>array['prsteny', h.prsten, 'ztracen'])::boolean, false)
                  then 0.03 * coalesce((h.inventar#>>array['prsteny', h.prsten, 'en'])::int, 0) else 0 end
    from public.hraci h where h.nick = p_nick), 0)
$$;
revoke all on function public.mesto_prsten_bonus(text) from public, anon, authenticated;

do $$
declare f text;
begin
  -- produkce: bonus prstenu k násobku runy těžby
  f := pg_get_functiondef('public.mesto_vyuctuj'::regproc);
  if position('mesto_prsten_bonus' in f) = 0 then
    if position('bon := public.mesto_en(m.enchanty, ''tezba'');' in f) = 0 then raise exception 'vyuctuj: nenalezeno'; end if;
    execute replace(f, 'bon := public.mesto_en(m.enchanty, ''tezba'');',
      'bon := public.mesto_en(m.enchanty, ''tezba'') + public.mesto_prsten_bonus(p_nick);');
  end if;
  -- odpověď města: bonus pro klienta (výpočet produkce, zobrazení)
  f := pg_get_functiondef('public.mesto_odpoved'::regproc);
  if position('prsten_bonus' in f) = 0 then
    if position('''tutorial'', m.tutorial,' in f) = 0 then raise exception 'odpoved: nenalezeno'; end if;
    execute replace(f, '''tutorial'', m.tutorial,',
      '''tutorial'', m.tutorial, ''prsten'', r.prsten, ''prsten_bonus'', public.mesto_prsten_bonus(p_nick),');
  end if;
  -- před změnou prstenu dopočítat produkci starou sazbou
  f := pg_get_functiondef('public.nastav_prsten'::regproc);
  if position('mesto_vyuctuj' in f) = 0 then
    if position('update public.hraci set prsten = p_prsten' in f) = 0 then raise exception 'nastav_prsten: nenalezeno'; end if;
    execute replace(f, 'update public.hraci set prsten = p_prsten',
      'perform public.mesto_vyuctuj(r.nick);
  update public.hraci set prsten = p_prsten');
  end if;
  f := pg_get_functiondef('public.inv_enchant'::regproc);
  if position('mesto_vyuctuj' in f) = 0 then
    if position('nprs := r.prsten;' in f) = 0 then raise exception 'inv_enchant: nenalezeno'; end if;
    execute replace(f, 'nprs := r.prsten;', 'nprs := r.prsten;
  if p_cil like ''prsten:%'' then perform public.mesto_vyuctuj(r.nick); end if;');
  end if;
end $$;
