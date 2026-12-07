-- =====================================================================
-- STÍNY STŘEDOZEMĚ – rozšíření (BUILD 20261205-4410)
--   * Tržiště (dřív Síň podmaněných): směna surovin, kurz podle vzácnosti; úroveň 1 = poplatek 2:1, úroveň 10 = 1:1
--   * Enchanty za mithril (trvalé runy města): těžba, útok armády, rychlost staveb
--   * Dokončení stavby, když zbývá nejvýš 1 minuta
--   * Přeřazení čekajících staveb ve frontě
--   * Tutoriál: jednou za život hráče (mesto.tutorial)
-- Pozn.: na serveru jsou novější verze mesto_def / mesto_vyuctuj / mesto_produkce / mesto_vyprava_bitva
-- než v supabase/mesto.sql; tady jsou celé v aktuální podobě (platí tento soubor).
-- =====================================================================
alter table public.mesto add column if not exists enchanty jsonb not null default '{}'::jsonb;
alter table public.mesto add column if not exists tutorial boolean not null default false;

create or replace function public.mesto_def() returns jsonb
language sql immutable set search_path = public as $$
select jsonb_build_object(
  'suroviny', jsonb_build_array('zlato','zelezo','drevo','hlina','drahokamy','mithril'),
  'start', jsonb_build_object('zlato',800,'zelezo',800,'drevo',800,'hlina',800,'drahokamy',800,'mithril',800),
  'tt', jsonb_build_array(120,300,900,2400,5400,10800,21600,43200,86400,144000),
  'narust', 1.6,
  'max', 10,
  'fronta', 5,
  'sklad', jsonb_build_array(1000,1500,2200,3200,4600,6600,9400,13400,19000,27000),
  'vycvik_fronta', 2,
  'vycvik_max', 500,
  'jednotky', jsonb_build_array(
    jsonb_build_object('id','skret','nazev','Skřet','budova','kasarny_skreti','min',1,'cas',60,
      'utok',10,'obrana',8,'zivoty',30,'rychlost',12,'nosnost',20,
      'cena',jsonb_build_object('zlato',30,'zelezo',15,'drevo',10),
      'popis','Levná skřetí pěchota. Rychlí, početní, ale slabí.'),
    jsonb_build_object('id','troll','nazev','Jeskynní troll','budova','kasarny_jeskynni','min',1,'cas',300,
      'utok',45,'obrana',35,'zivoty',160,'rychlost',22,'nosnost',60,
      'cena',jsonb_build_object('zlato',120,'zelezo',60,'hlina',40,'drahokamy',5),
      'popis','Těžká síla. Pomalý, ale vydrží a rozdrtí obranu.')
  ),
  'budovy', jsonb_build_array(
    jsonb_build_object('id','dul_zlato','nazev','Důl na zlato','typ','eko','sur','zlato','start',1,'cas',1.0,
      'prod',jsonb_build_array(30,55,90,135,195,270,360,470,600,760),'cena',jsonb_build_object('drevo',60,'hlina',50,'zelezo',30)),
    jsonb_build_object('id','dul_zelezo','nazev','Železný důl','typ','eko','sur','zelezo','start',1,'cas',1.0,
      'prod',jsonb_build_array(25,45,75,115,165,230,310,405,520,660),'cena',jsonb_build_object('zlato',50,'drevo',60,'hlina',40)),
    jsonb_build_object('id','drevorubci','nazev','Dřevorubecký tábor','typ','eko','sur','drevo','start',1,'cas',0.9,
      'prod',jsonb_build_array(15,28,45,68,95,130,175,230,295,370),'cena',jsonb_build_object('zlato',40,'hlina',40,'zelezo',20)),
    jsonb_build_object('id','lom_hlina','nazev','Hliněný lom','typ','eko','sur','hlina','start',1,'cas',0.9,
      'prod',jsonb_build_array(15,28,45,68,95,130,175,230,295,370),'cena',jsonb_build_object('zlato',40,'drevo',40,'zelezo',20)),
    jsonb_build_object('id','dul_drahokamy','nazev','Drahokamový důl','typ','eko','sur','drahokamy','start',0,'cas',1.3,
      'prod',jsonb_build_array(10,20,35,55,80,115,160,220,300,400),'cena',jsonb_build_object('zlato',120,'drevo',90,'zelezo',80,'hlina',60)),
    jsonb_build_object('id','dul_mithril','nazev','Mithrilové žíly','typ','eko','sur','mithril','start',0,'cas',1.6,
      'prod',jsonb_build_array(2,4,7,11,16,23,32,44,60,80),'cena',jsonb_build_object('zlato',200,'zelezo',150,'drevo',120,'drahokamy',40)),
    jsonb_build_object('id','temna_svatyne','nazev','Temná svatyně','typ','spec','sur','temna','start',0,'cas',1.4,
      'prod',jsonb_build_array(5,9,15,23,33,46,62,82,106,135),'cena',jsonb_build_object('zlato',150,'hlina',100,'drahokamy',30)),
    jsonb_build_object('id','sklad','nazev','Sklad surovin','typ','eko','start',1,'cas',0.8,
      'cena',jsonb_build_object('drevo',70,'hlina',70,'zelezo',30)),
    jsonb_build_object('id','trunni_sin','nazev','Trůnní síň','typ','spec','start',1,'cas',1.5,
      'cena',jsonb_build_object('zlato',150,'zelezo',100,'drevo',80,'hlina',80)),
    jsonb_build_object('id','kasarny_skreti','nazev','Kasárny skřetů','typ','voj','start',0,'cas',1.0,
      'cena',jsonb_build_object('zlato',80,'drevo',70,'hlina',60,'zelezo',40)),
    jsonb_build_object('id','kasarny_jeskynni','nazev','Jeskynní kasárny','typ','voj','start',0,'cas',1.3,
      'cena',jsonb_build_object('zlato',140,'zelezo',110,'drevo',80,'hlina',80)),
    jsonb_build_object('id','zbrojnice','nazev','Zbrojnice','typ','voj','start',0,'cas',1.2,
      'cena',jsonb_build_object('zlato',100,'zelezo',120,'drevo',60)),
    jsonb_build_object('id','kovarna','nazev','Kovárna','typ','voj','start',0,'cas',1.1,
      'cena',jsonb_build_object('zlato',90,'zelezo',90,'drevo',70,'hlina',40)),
    jsonb_build_object('id','valecna_sin','nazev','Válečná síň','typ','voj','start',0,'cas',1.4,
      'cena',jsonb_build_object('zlato',160,'zelezo',120,'hlina',100)),
    jsonb_build_object('id','mucirna','nazev','Mučírna','typ','spec','start',0,'cas',1.2,
      'cena',jsonb_build_object('zlato',110,'zelezo',90,'drevo',60)),
    jsonb_build_object('id','sin_podmanenych','nazev','Tržiště','typ','spec','start',0,'cas',1.3,
      'cena',jsonb_build_object('zlato',130,'hlina',110,'drevo',90))
  )
);
$$;

-- enchanty (runy) za mithril; bonus = 'za' × stupeň
create or replace function public.mesto_enchanty_def() returns jsonb
language sql immutable set search_path = public as $$
select jsonb_build_object(
  'max', 5,
  'cena', jsonb_build_array(60, 150, 300, 550, 900),
  'seznam', jsonb_build_array(
    jsonb_build_object('id','tezba','nazev','Runa hojnosti','za',0.05,'popis','Všechny doly a svatyně těží o 5 % víc za stupeň.'),
    jsonb_build_object('id','utok','nazev','Runa zkázy','za',0.05,'popis','Armáda má na výpravách o 5 % větší útok za stupeň.'),
    jsonb_build_object('id','stavba','nazev','Runa spěchu','za',0.05,'popis','Stavby budov trvají o 5 % kratší dobu za stupeň.')
  ));
$$;
-- tržiště: hodnota suroviny (čím vzácnější, tím dražší) a poplatek podle úrovně (1 → 2,0; 10 → 1,0)
create or replace function public.mesto_trh_def() returns jsonb
language sql immutable set search_path = public as $$
select jsonb_build_object(
  'budova', 'sin_podmanenych',
  'hodnota', jsonb_build_object('zlato',1,'zelezo',1,'drevo',1.5,'hlina',1.5,'drahokamy',3,'mithril',12),
  'poplatek_od', 2.0, 'poplatek_do', 1.0);
$$;
create or replace function public.mesto_poplatek(p_lvl int) returns numeric
language sql immutable set search_path = public as $$
  select (public.mesto_trh_def()->>'poplatek_od')::numeric
       - ((public.mesto_trh_def()->>'poplatek_od')::numeric - (public.mesto_trh_def()->>'poplatek_do')::numeric)
         * least(9, greatest(0, p_lvl - 1)) / 9.0
$$;
-- násobek z enchantu (1 + za × stupeň)
create or replace function public.mesto_en(p_en jsonb, p_id text) returns numeric
language sql immutable set search_path = public as $$
  select 1 + coalesce((e->>'za')::numeric, 0) * coalesce((p_en->>p_id)::int, 0)
  from jsonb_array_elements(public.mesto_enchanty_def()->'seznam') e where e->>'id' = p_id
$$;

-- produkce s bonusem (Runa hojnosti); temná energie se nestropuje skladem
create or replace function public.mesto_produkce(p_sur jsonb, p_budovy jsonb, p_od timestamptz, p_do timestamptz, p_bonus numeric) returns jsonb
language plpgsql immutable set search_path = public as $$
declare h numeric := greatest(0, extract(epoch from (p_do - p_od)) / 3600.0);
        cap numeric := public.mesto_kapacita(p_budovy);
        b jsonb; lvl int; s text; cur numeric; pr numeric;
begin
  if h <= 0 then return p_sur; end if;
  for b in select * from jsonb_array_elements(public.mesto_def()->'budovy') loop
    s := b->>'sur';
    lvl := coalesce((p_budovy->>(b->>'id'))::int, 0);
    if s is null or lvl < 1 then continue; end if;
    cur := coalesce((p_sur->>s)::numeric, 0);
    pr := (b->'prod'->>(lvl - 1))::numeric * coalesce(p_bonus, 1) * h;
    p_sur := jsonb_set(p_sur, array[s], to_jsonb(case when s = 'temna' then cur + pr else greatest(cur, least(cap, cur + pr)) end));
  end loop;
  return p_sur;
end $$;

create or replace function public.mesto_vyuctuj(p_nick text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.mesto; q public.mesto_fronta; v public.mesto_vycvik; hot int; t timestamptz; ted timestamptz := now(); dt numeric;
        vp public.mesto_vyprava; k text; n int; cap numeric; bon numeric;
begin
  select * into m from public.mesto where nick = p_nick for update;
  if not found then return; end if;
  bon := public.mesto_en(m.enchanty, 'tezba');
  t := m.posledni;
  loop
    select * into q from public.mesto_fronta where nick = p_nick and konec <= ted order by konec, id limit 1;
    exit when not found;
    m.suroviny := public.mesto_produkce(m.suroviny, m.budovy, t, q.konec, bon);
    -- odměna za dostavění kasáren: úroveň × 10 skřetů, resp. × 3 trollů (jednorázově)
    if q.budova in ('kasarny_skreti', 'kasarny_jeskynni') and q.uroven > coalesce((m.budovy->>q.budova)::int, 0) then
      m.armada := jsonb_set(m.armada, array[case q.budova when 'kasarny_skreti' then 'skret' else 'troll' end],
        to_jsonb(coalesce((m.armada->>(case q.budova when 'kasarny_skreti' then 'skret' else 'troll' end))::int, 0)
                 + q.uroven * (case q.budova when 'kasarny_skreti' then 10 else 3 end)));
    end if;
    m.budovy := jsonb_set(m.budovy, array[q.budova], to_jsonb(greatest(q.uroven, coalesce((m.budovy->>q.budova)::int, 0))));
    t := greatest(t, q.konec);
    delete from public.mesto_fronta where id = q.id;
  end loop;
  m.suroviny := public.mesto_produkce(m.suroviny, m.budovy, t, ted, bon);
  for v in select * from public.mesto_vycvik where nick = p_nick and zacatek <= ted order by konec loop
    hot := least(v.pocet, floor(extract(epoch from (ted - v.zacatek)) / v.cas1)::int);
    if hot > v.hotovo then
      m.armada := jsonb_set(m.armada, array[v.jednotka], to_jsonb(coalesce((m.armada->>v.jednotka)::int, 0) + hot - v.hotovo));
    end if;
    if hot >= v.pocet then delete from public.mesto_vycvik where id = v.id;
    elsif hot > v.hotovo then update public.mesto_vycvik set hotovo = hot where id = v.id;
    end if;
  end loop;
  for vp in select * from public.mesto_vyprava where nick = p_nick and stav = 'tam' and prichod <= ted order by prichod, id loop
    perform public.mesto_vyprava_bitva(vp.id, m.budovy);
  end loop;
  for vp in select * from public.mesto_vyprava where nick = p_nick and stav = 'zpet' and navrat <= ted order by navrat, id loop
    for k, n in select key, value::int from jsonb_each_text(vp.vysledek->'prezili') loop
      m.armada := jsonb_set(m.armada, array[k], to_jsonb(coalesce((m.armada->>k)::int, 0) + n));
    end loop;
    for k, n in select key, value::int from jsonb_each_text(vp.vysledek->'korist') loop
      cap := public.mesto_kapacita(m.budovy);
      m.suroviny := jsonb_set(m.suroviny, array[k], to_jsonb(greatest(coalesce((m.suroviny->>k)::numeric, 0),
                      least(cap, coalesce((m.suroviny->>k)::numeric, 0) + n))));
    end loop;
    update public.mesto_vyprava set stav = 'hotovo' where id = vp.id;
  end loop;
  delete from public.mesto_vyprava where nick = p_nick and stav = 'hotovo' and id not in (
    select id from public.mesto_vyprava where nick = p_nick and stav = 'hotovo' order by navrat desc, id desc limit 15);
  dt := floor(coalesce((m.suroviny->>'temna')::numeric, 0));
  if dt > 0 then
    update public.hraci set tokeny = tokeny + dt::bigint where nick = p_nick;
    m.suroviny := jsonb_set(m.suroviny, array['temna'], to_jsonb((m.suroviny->>'temna')::numeric - dt));
  end if;
  update public.mesto set suroviny = m.suroviny, budovy = m.budovy, armada = m.armada, posledni = ted where nick = p_nick;
end $$;

-- bitva výpravy (navíc Runa zkázy: útok × (1 + 5 % za stupeň))
create or replace function public.mesto_vyprava_bitva(p_id bigint, p_budovy jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare vp public.mesto_vyprava; kd jsonb := public.mesto_kraje(); kr jsonb; j jsonb; n int; zt int;
        sila numeric := 0; r numeric; f numeric; nos numeric := 0; zas jsonb; celk numeric; vezme numeric;
        ztraty jsonb := '{}'; prezili jsonb := '{}'; korist jsonb := '{}'; e record; zive int := 0;
begin
  select * into vp from public.mesto_vyprava where id = p_id for update;
  kr := public.mesto_kraj_def(vp.kraj);
  for j in select * from jsonb_array_elements(public.mesto_def()->'jednotky') loop
    sila := sila + coalesce((vp.jednotky->>(j->>'id'))::int, 0) * (j->>'utok')::numeric;
  end loop;
  sila := sila * (1 + (kd->>'kovarna_utok')::numeric * coalesce((p_budovy->>'kovarna')::int, 0)) * (0.9 + random() * 0.2)
        * public.mesto_en((select enchanty from public.mesto where nick = vp.nick), 'utok');
  r := sila / (kr->>'obrana')::numeric;
  f := case when r >= 1 then 0.5 / power(r, 1.5) else 1 - 0.4 * r end;
  f := f * greatest(0, 1 - (kd->>'zbrojnice_ztraty')::numeric * coalesce((p_budovy->>'zbrojnice')::int, 0));
  for j in select * from jsonb_array_elements(public.mesto_def()->'jednotky') loop
    n := coalesce((vp.jednotky->>(j->>'id'))::int, 0);
    if n = 0 then continue; end if;
    zt := least(n, floor(n * least(1, f * sqrt(30 / (j->>'zivoty')::numeric)) + random())::int);
    ztraty := ztraty || jsonb_build_object(j->>'id', zt);
    prezili := prezili || jsonb_build_object(j->>'id', n - zt);
    zive := zive + n - zt;
    nos := nos + (n - zt) * (j->>'nosnost')::numeric;
  end loop;
  if r >= 1 and nos > 0 then
    zas := public.mesto_kraj_zasoba(vp.nick, vp.kraj, vp.prichod);
    select sum(value::numeric) into celk from jsonb_each_text(zas);
    if celk > 0 then
      vezme := least(nos, celk);
      for e in select key, value::numeric v from jsonb_each_text(zas) loop
        korist := korist || jsonb_build_object(e.key, floor(e.v * vezme / celk)::int);
        zas := jsonb_set(zas, array[e.key], to_jsonb(e.v - floor(e.v * vezme / celk)));
      end loop;
    end if;
    insert into public.mesto_kraj (nick, kraj, zasoba, cas) values (vp.nick, vp.kraj, coalesce(zas, kr->'zasoba'), vp.prichod)
    on conflict (nick, kraj) do update set zasoba = excluded.zasoba, cas = excluded.cas;
  end if;
  update public.mesto_vyprava set
    stav = case when zive > 0 then 'zpet' else 'hotovo' end,
    navrat = case when zive > 0 then navrat else prichod end,
    vysledek = jsonb_build_object('vyhra', r >= 1, 'sila', round(sila), 'obrana', (kr->>'obrana')::int,
                                  'ztraty', ztraty, 'prezili', prezili, 'korist', korist)
  where id = p_id;
end $$;

-- doba stavby s Runou spěchu
create or replace function public.mesto_cas_en(p_id text, p_uroven int, p_en jsonb) returns int
language sql immutable set search_path = public as $$
  select greatest(1, round(public.mesto_cas(p_id, p_uroven) * (2 - public.mesto_en(p_en, 'stavba'))))::int
$$;

-- stav města pro klienta (navíc enchanty, tržiště, tutoriál; časy staveb po Runě spěchu)
create or replace function public.mesto_odpoved(p_nick text) returns json
language plpgsql security definer set search_path = public as $$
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
    'tutorial', m.tutorial,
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
    'fronta', coalesce((select json_agg(json_build_object('id', id, 'budova', budova, 'uroven', uroven, 'zacatek', zacatek, 'konec', konec) order by konec)
                        from public.mesto_fronta where nick = p_nick), '[]'::json),
    'ceny', (select jsonb_object_agg(b->>'id', json_build_object(
               'cena', public.mesto_cena(b->>'id', u.dalsi), 'cas', public.mesto_cas_en(b->>'id', u.dalsi, m.enchanty), 'uroven', u.dalsi))
             from jsonb_array_elements(public.mesto_def()->'budovy') b,
             lateral (select coalesce((m.budovy->>(b->>'id'))::int, 0) + 1 +
                        (select count(*)::int from public.mesto_fronta f where f.nick = p_nick and f.budova = b->>'id') as dalsi) u
             where u.dalsi <= (public.mesto_def()->>'max')::int));
end $$;

-- RPC: zařadit vylepšení budovy do fronty (doba stavby po Runě spěchu)
create or replace function public.mesto_stavet(p_nick text, p_pin text, p_budova text) returns json
language plpgsql security definer set search_path = public as $$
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
  delka := public.mesto_cas_en(p_budova, cil, m.enchanty);
  insert into public.mesto_fronta (nick, budova, uroven, zacatek, konec)
  values (r.nick, p_budova, cil, zac, zac + make_interval(secs => delka));
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: dokončit probíhající stavbu, když zbývá nejvýš minuta (zbytek fronty se posune dopředu)
create or replace function public.mesto_dokoncit(p_nick text, p_pin text, p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci; q public.mesto_fronta; d interval;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform 1 from public.mesto where nick = r.nick for update;
  select * into q from public.mesto_fronta where id = p_id and nick = r.nick;
  if not found then return json_build_object('ok', false, 'chyba', 'neni_ve_fronte'); end if;
  if q.zacatek > now() then return json_build_object('ok', false, 'chyba', 'jeste_neza'); end if;
  if q.konec > now() + interval '61 seconds' then return json_build_object('ok', false, 'chyba', 'moc_casu'); end if;
  if q.konec > now() then
    d := q.konec - now();
    update public.mesto_fronta set zacatek = zacatek - d, konec = konec - d
      where nick = r.nick and id <> q.id and zacatek >= q.konec;
    update public.mesto_fronta set konec = now() where id = q.id;
  end if;
  perform public.mesto_vyuctuj(r.nick);
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: přeřadit čekající stavbu o místo dopředu (p_smer = -1) nebo dozadu (+1); časy se přepočítají
create or replace function public.mesto_fronta_posun(p_nick text, p_pin text, p_id bigint, p_smer int) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci; ids bigint[]; i int; j int; a public.mesto_fronta; b public.mesto_fronta; zac timestamptz;
        q public.mesto_fronta; delka interval; x bigint;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  perform 1 from public.mesto where nick = r.nick for update;
  -- jen čekající stavby (ještě nezačaly); první probíhající zůstává
  select array_agg(id order by konec, id) into ids from public.mesto_fronta where nick = r.nick and zacatek > now();
  i := array_position(ids, p_id);
  if i is null then return json_build_object('ok', false, 'chyba', 'nelze_presunout'); end if;
  j := i + case when p_smer < 0 then -1 else 1 end;
  if j < 1 or j > array_length(ids, 1) then return json_build_object('ok', false, 'chyba', 'nelze_presunout'); end if;
  select * into a from public.mesto_fronta where id = ids[i];
  select * into b from public.mesto_fronta where id = ids[j];
  -- úrovně téže budovy musí jít po sobě
  if a.budova = b.budova then return json_build_object('ok', false, 'chyba', 'stejna_budova'); end if;
  x := ids[i]; ids[i] := ids[j]; ids[j] := x;
  select coalesce(max(konec), now()) into zac from public.mesto_fronta where nick = r.nick and zacatek <= now();
  zac := greatest(zac, now());
  for i in 1 .. array_length(ids, 1) loop
    select * into q from public.mesto_fronta where id = ids[i];
    delka := q.konec - q.zacatek;
    update public.mesto_fronta set zacatek = zac, konec = zac + delka where id = q.id;
    zac := zac + delka;
  end loop;
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: koupit další stupeň enchantu za mithril
create or replace function public.mesto_enchant(p_nick text, p_pin text, p_id text) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci; m public.mesto; d jsonb := public.mesto_enchanty_def(); l int; c numeric;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  select * into m from public.mesto where nick = r.nick for update;
  if not exists (select 1 from jsonb_array_elements(d->'seznam') e where e->>'id' = p_id) then
    return json_build_object('ok', false, 'chyba', 'neznamy_enchant');
  end if;
  l := coalesce((m.enchanty->>p_id)::int, 0);
  if l >= (d->>'max')::int then return json_build_object('ok', false, 'chyba', 'max_uroven'); end if;
  c := (d->'cena'->>l)::numeric;
  if coalesce((m.suroviny->>'mithril')::numeric, 0) < c then
    return json_build_object('ok', false, 'chyba', 'malo_surovin', 'surovina', 'mithril');
  end if;
  update public.mesto set
    suroviny = jsonb_set(m.suroviny, '{mithril}', to_jsonb((m.suroviny->>'mithril')::numeric - c)),
    enchanty = jsonb_set(m.enchanty, array[p_id], to_jsonb(l + 1))
  where nick = r.nick;
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: tržiště – vymění p_kolik suroviny p_z za surovinu p_na
create or replace function public.mesto_smena(p_nick text, p_pin text, p_z text, p_na text, p_kolik int) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci; m public.mesto; t jsonb := public.mesto_trh_def(); lvl int; dost int; cap numeric;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  select * into m from public.mesto where nick = r.nick for update;
  lvl := coalesce((m.budovy->>(t->>'budova'))::int, 0);
  if lvl < 1 then return json_build_object('ok', false, 'chyba', 'bez_trhu'); end if;
  if p_z is null or p_na is null or p_z = p_na or (t->'hodnota'->>p_z) is null or (t->'hodnota'->>p_na) is null then
    return json_build_object('ok', false, 'chyba', 'spatna_smena');
  end if;
  if p_kolik is null or p_kolik < 1 then return json_build_object('ok', false, 'chyba', 'spatny_pocet'); end if;
  if coalesce((m.suroviny->>p_z)::numeric, 0) < p_kolik then
    return json_build_object('ok', false, 'chyba', 'malo_surovin', 'surovina', p_z);
  end if;
  dost := floor(p_kolik * (t->'hodnota'->>p_z)::numeric / (t->'hodnota'->>p_na)::numeric / public.mesto_poplatek(lvl))::int;
  if dost < 1 then return json_build_object('ok', false, 'chyba', 'malo_na_smenu'); end if;
  cap := public.mesto_kapacita(m.budovy);
  if coalesce((m.suroviny->>p_na)::numeric, 0) + dost > cap then
    return json_build_object('ok', false, 'chyba', 'sklad_plny', 'surovina', p_na);
  end if;
  m.suroviny := jsonb_set(m.suroviny, array[p_z], to_jsonb((m.suroviny->>p_z)::numeric - p_kolik));
  m.suroviny := jsonb_set(m.suroviny, array[p_na], to_jsonb(coalesce((m.suroviny->>p_na)::numeric, 0) + dost));
  update public.mesto set suroviny = m.suroviny where nick = r.nick;
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: hráč viděl tutoriál (už se mu nikdy neukáže)
create or replace function public.mesto_tutorial_videl(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  update public.mesto set tutorial = true where nick = r.nick;
  return json_build_object('ok', true);
end $$;

revoke execute on function public.mesto_vyuctuj(text), public.mesto_odpoved(text),
  public.mesto_produkce(jsonb, jsonb, timestamptz, timestamptz, numeric), public.mesto_vyprava_bitva(bigint, jsonb)
  from public, anon, authenticated;
revoke execute on function public.mesto_dokoncit(text, text, bigint), public.mesto_fronta_posun(text, text, bigint, int),
  public.mesto_enchant(text, text, text), public.mesto_smena(text, text, text, text, int),
  public.mesto_tutorial_videl(text, text) from public;
grant execute on function public.mesto_stav(text, text), public.mesto_stavet(text, text, text),
  public.mesto_dokoncit(text, text, bigint), public.mesto_fronta_posun(text, text, bigint, int),
  public.mesto_enchant(text, text, text), public.mesto_smena(text, text, text, text, int),
  public.mesto_tutorial_videl(text, text) to anon, authenticated;
