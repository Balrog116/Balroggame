-- Fronta staveb: zkrácení za temnou energii (3 stupně), přeřazení i před probíhající stavbu (ta se pozastaví a
-- pak pokračuje), Trůnní síň zkracuje stavby ostatních budov (−50 % na úrovni 10). Už nasazeno na serveru.
alter table public.mesto_fronta add column if not exists zkr int not null default 0;

-- čas stavby po slevě Trůnní síně: 0 % na úrovni 1 … 50 % na úrovni 10 (lineárně), týká se všech budov kromě ní samé
create or replace function public.mesto_trun_bonus(p_budovy jsonb) returns numeric
language sql immutable set search_path to 'public' as $$
  select 0.5 * (greatest(1, least(10, coalesce((p_budovy->>'trunni_sin')::int, 1))) - 1) / 9.0
$$;
create or replace function public.mesto_cas_trun(p_id text, p_uroven int, p_en jsonb, p_budovy jsonb) returns int
language sql immutable set search_path to 'public' as $$
  select greatest(1, round(public.mesto_cas_en(p_id, p_uroven, p_en) *
           (1 - case when p_id = 'trunni_sin' then 0 else public.mesto_trun_bonus(p_budovy) end)))::int
$$;

create or replace function public.mesto_stavet(p_nick text, p_pin text, p_budova text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare r public.hraci; m public.mesto; cil int; cena jsonb; k text; v int; zac timestamptz; delka int; nq int;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  select * into m from public.mesto where nick = r.nick for update;
  if public.mesto_budova(p_budova) is null then return json_build_object('ok', false, 'chyba', 'neznama_budova'); end if;
  select count(*) into nq from public.mesto_fronta where nick = r.nick;
  if nq >= (public.mesto_def()->>'fronta')::int then return json_build_object('ok', false, 'chyba', 'fronta_plna'); end if;
  cil := coalesce((m.budovy->>p_budova)::int, 0) + 1 +
         (select count(*)::int from public.mesto_fronta where nick = r.nick and budova = p_budova);
  if cil > (public.mesto_def()->>'max')::int then return json_build_object('ok', false, 'chyba', 'max_uroven'); end if;
  cena := public.mesto_cena(p_budova, cil);
  for k, v in select key, value::int from jsonb_each_text(cena) loop
    if coalesce((m.suroviny->>k)::numeric, 0) < v then return json_build_object('ok', false, 'chyba', 'malo_surovin', 'surovina', k); end if;
  end loop;
  for k, v in select key, value::int from jsonb_each_text(cena) loop
    m.suroviny := jsonb_set(m.suroviny, array[k], to_jsonb((m.suroviny->>k)::numeric - v));
  end loop;
  update public.mesto set suroviny = m.suroviny where nick = r.nick;
  select greatest(now(), coalesce(max(konec), now())) into zac from public.mesto_fronta where nick = r.nick;
  delka := public.mesto_cas_trun(p_budova, cil, m.enchanty, m.budovy);
  insert into public.mesto_fronta (nick, budova, uroven, zacatek, konec)
  values (r.nick, p_budova, cil, zac, zac + make_interval(secs => delka));
  return public.mesto_odpoved(r.nick);
end $$;

-- zkrácení zbývajícího času stavby o 20 %: 1. 20 000, 2. 50 000, 3. 100 000 temné energie (víc už ne)
create or replace function public.mesto_zkratit(p_nick text, p_pin text, p_id bigint) returns json
language plpgsql security definer set search_path to 'public' as $$
declare r public.hraci; q public.mesto_fronta; cena bigint; rem interval; d interval; ceny bigint[] := array[20000, 50000, 100000];
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  perform 1 from public.mesto where nick = r.nick for update;
  select * into q from public.mesto_fronta where id = p_id and nick = r.nick;
  if not found then return json_build_object('ok', false, 'chyba', 'neni_ve_fronte'); end if;
  if q.zkr >= 3 then return json_build_object('ok', false, 'chyba', 'max_zkraceni'); end if;
  cena := ceny[q.zkr + 1];
  select tokeny into r.tokeny from public.hraci where nick = r.nick for update;
  if coalesce(r.tokeny, 0) < cena then return json_build_object('ok', false, 'chyba', 'malo_tokenu'); end if;
  rem := q.konec - greatest(q.zacatek, now());
  if rem <= interval '1 second' then return json_build_object('ok', false, 'chyba', 'neni_ve_fronte'); end if;
  d := rem * 0.2;
  update public.hraci set tokeny = tokeny - cena where nick = r.nick;
  update public.mesto_fronta set zacatek = zacatek - d, konec = konec - d
    where nick = r.nick and id <> q.id and zacatek >= q.konec;
  update public.mesto_fronta set konec = konec - d, zkr = zkr + 1 where id = q.id;
  return public.mesto_odpoved(r.nick);
end $$;
revoke all on function public.mesto_zkratit(text, text, bigint) from public;
grant execute on function public.mesto_zkratit(text, text, bigint) to anon;

-- přeřazení čekající stavby o místo nahoru / dolů nebo na začátek (p_smer <= -50); i před probíhající stavbu:
-- ta se pozastaví (zbývající čas zůstane) a pokračuje, až na ni přijde řada
create or replace function public.mesto_fronta_posun(p_nick text, p_pin text, p_id bigint, p_smer int) returns json
language plpgsql security definer set search_path to 'public' as $$
declare r public.hraci; ids bigint[]; i int; j int; k int; n int; a public.mesto_fronta; q public.mesto_fronta;
        zac timestamptz; delky interval[]; nova bigint[];
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  perform 1 from public.mesto where nick = r.nick for update;
  select array_agg(id order by konec, id) into ids from public.mesto_fronta where nick = r.nick;
  i := array_position(ids, p_id);
  if i is null then return json_build_object('ok', false, 'chyba', 'nelze_presunout'); end if;
  select * into a from public.mesto_fronta where id = p_id;
  if a.zacatek <= now() then return json_build_object('ok', false, 'chyba', 'nelze_presunout'); end if;
  n := array_length(ids, 1);
  j := case when p_smer <= -50 then 1 when p_smer < 0 then i - 1 else i + 1 end;
  if j < 1 or j > n or j = i then return json_build_object('ok', false, 'chyba', 'nelze_presunout'); end if;
  -- úrovně stejné budovy musí zůstat po sobě
  for k in least(i, j) .. greatest(i, j) loop
    if ids[k] <> p_id then
      select * into q from public.mesto_fronta where id = ids[k];
      if q.budova = a.budova then return json_build_object('ok', false, 'chyba', 'stejna_budova'); end if;
    end if;
  end loop;
  -- nové pořadí: p_id se vyjme a vloží na pozici j
  nova := array[]::bigint[];
  declare rest bigint[] := array[]::bigint[]; x bigint;
  begin
    foreach x in array ids loop
      if x <> p_id then rest := rest || x; end if;
    end loop;
    for k in 1 .. n - 1 loop
      if k = j then nova := nova || p_id; end if;
      nova := nova || rest[k];
    end loop;
    if j = n then nova := nova || p_id; end if;
  end;
  -- délky (probíhající: zbývá, čekající: celá)
  delky := array[]::interval[];
  for k in 1 .. n loop
    select * into q from public.mesto_fronta where id = nova[k];
    delky[k] := q.konec - greatest(q.zacatek, now());
  end loop;
  zac := now();
  for k in 1 .. n loop
    select * into q from public.mesto_fronta where id = nova[k];
    if k = 1 and q.zacatek <= now() then
      zac := q.konec; -- probíhající stavba zůstává první beze změny
    else
      update public.mesto_fronta set zacatek = zac, konec = zac + delky[k] where id = q.id;
      zac := zac + delky[k];
    end if;
  end loop;
  return public.mesto_odpoved(r.nick);
end $$;

-- odpověď serveru: zkr u staveb, ceny zkrácení, sleva Trůnní síně a časy staveb po slevě
create or replace function public.mesto_odpoved(p_nick text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare m public.mesto; r public.hraci;
begin
  select * into m from public.mesto where nick = p_nick;
  select * into r from public.hraci where nick = p_nick;
  return json_build_object('ok', true, 'cas', now(), 'def', public.mesto_def(),
    'suroviny', m.suroviny, 'budovy', m.budovy, 'kapacita', public.mesto_kapacita(m.budovy), 'armada', m.armada,
    'body', public.mesto_body(m.budovy), 'body_max', 33000, 'naklad_celkem', public.mesto_naklad_celkem(),
    'enchanty', m.enchanty, 'enchanty_def', public.mesto_enchanty_def(),
    'trh', public.mesto_trh_def() || jsonb_build_object('poplatek',
            public.mesto_poplatek(coalesce((m.budovy->>'sin_podmanenych')::int, 0))),
    'tutorial', m.tutorial, 'prsten', r.prsten, 'prsten_bonus', public.mesto_prsten_bonus(p_nick),
    'kraje', public.mesto_kraje(),
    'kraje_zasoba', (select jsonb_object_agg(k->>'id', public.mesto_kraj_zasoba(p_nick, k->>'id', now()))
                     from jsonb_array_elements(public.mesto_kraje()->'seznam') k),
    'vypravy_max', (public.mesto_kraje()->>'vypravy_zaklad')::int + coalesce((m.budovy->>'valecna_sin')::int, 0) / 2,
    'vypravy', coalesce((select json_agg(json_build_object('id', id, 'kraj', kraj, 'jednotky', jednotky, 'zacatek', zacatek,
                        'prichod', prichod, 'navrat', navrat, 'stav', stav, 'vysledek', vysledek) order by navrat desc, id desc)
                        from public.mesto_vyprava where nick = p_nick), '[]'::json),
    'vycvik', coalesce((select json_agg(json_build_object('id', id, 'budova', budova, 'jednotka', jednotka, 'pocet', pocet,
                        'hotovo', hotovo, 'cas1', cas1, 'zacatek', zacatek, 'konec', konec) order by konec)
                        from public.mesto_vycvik where nick = p_nick), '[]'::json),
    'tokeny', r.tokeny, 'prsteny', json_build_object('durin', r.dokoncil_khazad, 'narya', r.dokoncil),
    'fronta', coalesce((select json_agg(json_build_object('id', id, 'budova', budova, 'uroven', uroven, 'zacatek', zacatek, 'konec', konec, 'zkr', zkr) order by konec)
                        from public.mesto_fronta where nick = p_nick), '[]'::json),
    'zkraceni', json_build_object('ceny', json_build_array(20000, 50000, 100000), 'podil', 0.2),
    'trun_bonus', public.mesto_trun_bonus(m.budovy),
    'ceny', (select jsonb_object_agg(b->>'id', json_build_object(
               'cena', public.mesto_cena(b->>'id', u.dalsi), 'cas', public.mesto_cas_trun(b->>'id', u.dalsi, m.enchanty, m.budovy), 'uroven', u.dalsi))
             from jsonb_array_elements(public.mesto_def()->'budovy') b,
             lateral (select coalesce((m.budovy->>(b->>'id'))::int, 0) + 1 +
                        (select count(*)::int from public.mesto_fronta f where f.nick = p_nick and f.budova = b->>'id') as dalsi) u
             where u.dalsi <= (public.mesto_def()->>'max')::int));
end $$;
