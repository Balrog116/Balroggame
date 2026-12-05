-- =====================================================================
-- MĚSTO KHAZAD-DÛM (strategická část hry „Stíny Středozemě“)
-- =====================================================================
-- Zdroj pravdy pro čas je server (now()). Stav města se „vyúčtuje“ líně:
-- při každém volání RPC se dopočítá produkce a dokončené stavby od posledního
-- vyúčtování, chronologicky po úsecích (když se důl vylepší uprostřed noci,
-- od té chvíle těží novou rychlostí). Funguje i po dnech zavřené hry,
-- nic neběží na pozadí a nejde nic započítat dvakrát (zámek řádku hráče).
--
-- Vyvážení (ceny, časy, produkce) je v mesto_def() – jediné místo pravdy,
-- klient dostává definice v odpovědi mesto_stav.

create table if not exists public.mesto (
  nick text primary key references public.hraci(nick) on update cascade on delete cascade,
  suroviny jsonb not null,
  budovy jsonb not null,
  posledni timestamptz not null default now(),
  vytvoreno timestamptz not null default now()
);
create table if not exists public.mesto_fronta (
  id bigserial primary key,
  nick text not null references public.mesto(nick) on update cascade on delete cascade,
  budova text not null,
  uroven int not null,
  zacatek timestamptz not null,
  konec timestamptz not null
);
create index if not exists mesto_fronta_nick on public.mesto_fronta(nick, konec);
-- armáda: počty vycvičených jednotek {jednotka: počet}
alter table public.mesto add column if not exists armada jsonb not null default '{}'::jsonb;
-- výcvik: dávka N jednotek v jedné budově; jednotky přibývají po jedné (každá trvá cas1 sekund)
create table if not exists public.mesto_vycvik (
  id bigserial primary key,
  nick text not null references public.mesto(nick) on update cascade on delete cascade,
  budova text not null,
  jednotka text not null,
  pocet int not null,
  hotovo int not null default 0,
  cas1 int not null,
  zacatek timestamptz not null,
  konec timestamptz not null
);
create index if not exists mesto_vycvik_nick on public.mesto_vycvik(nick, budova, konec);
alter table public.mesto_vycvik enable row level security;
revoke all on public.mesto_vycvik from anon, authenticated;
alter table public.mesto enable row level security;
alter table public.mesto_fronta enable row level security;
revoke all on public.mesto, public.mesto_fronta from anon, authenticated;

-- ---------------------------------------------------------------------
-- Definice budov a ekonomiky
--   prod: produkce za hodinu na úrovni 1..10 (surovina "sur")
--   cena: cena za úroveň 1 (každá další ×1.6, zaokrouhleno na 5)
--   cas:  násobek základních časů stavby TT (úroveň 1 = 2 min … 10 = 40 h)
--   start: úroveň na začátku (0 = trosky, nutno obnovit)
-- ---------------------------------------------------------------------
create or replace function public.mesto_def() returns jsonb
language sql immutable set search_path = public as $$
select jsonb_build_object(
  'suroviny', jsonb_build_array('zlato','zelezo','drevo','hlina','drahokamy','mithril','temna'),
  'start', jsonb_build_object('zlato',500,'zelezo',300,'drevo',300,'hlina',300,'drahokamy',50,'mithril',0,'temna',0),
  'tt', jsonb_build_array(120,300,900,2400,5400,10800,21600,43200,86400,144000),
  'narust', 1.6,
  'max', 10,
  'fronta', 2,
  'sklad', jsonb_build_array(1000,1500,2200,3200,4600,6600,9400,13400,19000,27000),
  -- jednotky: cena a čas za 1 kus; čas se zkracuje s úrovní budovy (×0.92 za každou úroveň nad 1)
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
    jsonb_build_object('id','sin_podmanenych','nazev','Síň podmaněných','typ','spec','start',0,'cas',1.3,
      'cena',jsonb_build_object('zlato',130,'hlina',110,'drevo',90))
  )
);
$$;

-- definice jedné budovy
create or replace function public.mesto_budova(p_id text) returns jsonb
language sql immutable set search_path = public as $$
  select b from jsonb_array_elements(public.mesto_def()->'budovy') b where b->>'id' = p_id
$$;

-- cena budovy pro cílovou úroveň (jsonb surovina -> množství)
create or replace function public.mesto_cena(p_id text, p_uroven int) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(k, (round((v::numeric * power((public.mesto_def()->>'narust')::numeric, p_uroven - 1)) / 5) * 5)::int), '{}'::jsonb)
  from jsonb_each_text(public.mesto_budova(p_id)->'cena') as c(k, v)
$$;

-- doba stavby v sekundách pro cílovou úroveň
create or replace function public.mesto_cas(p_id text, p_uroven int) returns int
language sql immutable set search_path = public as $$
  select round((public.mesto_def()->'tt'->>(p_uroven - 1))::numeric * (public.mesto_budova(p_id)->>'cas')::numeric)::int
$$;

-- kapacita skladu pro úrovně budov
create or replace function public.mesto_kapacita(p_budovy jsonb) returns numeric
language sql immutable set search_path = public as $$
  select (public.mesto_def()->'sklad'->>(greatest(1, coalesce((p_budovy->>'sklad')::int, 1)) - 1))::numeric
$$;

-- přičte produkci za interval (strop = kapacita skladu; nad strop se nic neubírá)
create or replace function public.mesto_produkce(p_sur jsonb, p_budovy jsonb, p_od timestamptz, p_do timestamptz) returns jsonb
language plpgsql immutable set search_path = public as $$
declare h numeric := greatest(0, extract(epoch from (p_do - p_od)) / 3600.0);
        cap numeric := public.mesto_kapacita(p_budovy);
        b jsonb; lvl int; s text; cur numeric;
begin
  if h <= 0 then return p_sur; end if;
  for b in select * from jsonb_array_elements(public.mesto_def()->'budovy') loop
    s := b->>'sur';
    lvl := coalesce((p_budovy->>(b->>'id'))::int, 0);
    if s is null or lvl < 1 then continue; end if;
    cur := coalesce((p_sur->>s)::numeric, 0);
    p_sur := jsonb_set(p_sur, array[s], to_jsonb(greatest(cur, least(cap, cur + (b->'prod'->>(lvl - 1))::numeric * h))));
  end loop;
  return p_sur;
end $$;

-- vyúčtování města hráče k aktuálnímu času (volat jen z RPC níže; řádek musí být zamčený)
create or replace function public.mesto_vyuctuj(p_nick text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.mesto; q public.mesto_fronta; v public.mesto_vycvik; hot int; t timestamptz; ted timestamptz := now();
begin
  select * into m from public.mesto where nick = p_nick for update;
  if not found then return; end if;
  t := m.posledni;
  loop
    select * into q from public.mesto_fronta where nick = p_nick and konec <= ted order by konec, id limit 1;
    exit when not found;
    m.suroviny := public.mesto_produkce(m.suroviny, m.budovy, t, q.konec);
    m.budovy := jsonb_set(m.budovy, array[q.budova], to_jsonb(greatest(q.uroven, coalesce((m.budovy->>q.budova)::int, 0))));
    t := greatest(t, q.konec);
    delete from public.mesto_fronta where id = q.id;
  end loop;
  m.suroviny := public.mesto_produkce(m.suroviny, m.budovy, t, ted);
  -- výcvik: kolik jednotek z každé dávky je už hotových (po jedné, každá cas1 sekund)
  for v in select * from public.mesto_vycvik where nick = p_nick and zacatek <= ted order by konec loop
    hot := least(v.pocet, floor(extract(epoch from (ted - v.zacatek)) / v.cas1)::int);
    if hot > v.hotovo then
      m.armada := jsonb_set(m.armada, array[v.jednotka], to_jsonb(coalesce((m.armada->>v.jednotka)::int, 0) + hot - v.hotovo));
    end if;
    if hot >= v.pocet then delete from public.mesto_vycvik where id = v.id;
    elsif hot > v.hotovo then update public.mesto_vycvik set hotovo = hot where id = v.id;
    end if;
  end loop;
  update public.mesto set suroviny = m.suroviny, budovy = m.budovy, armada = m.armada, posledni = ted where nick = p_nick;
end $$;

-- ověření hráče + přístup do města (Durinův prsten = dokončený Khazad-dûm, nebo účet test)
create or replace function public.mesto_overeni(p_nick text, p_pin text) returns public.hraci
language plpgsql security definer set search_path = public, extensions as $$
declare r public.hraci;
begin
  select * into r from public.hraci where lower(nick) = lower(btrim(coalesce(p_nick, '')));
  if not found or p_pin is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    raise exception 'pin_spatny';
  end if;
  if not (r.dokoncil_khazad or lower(r.nick) = 'test') then
    raise exception 'bez_prstenu';
  end if;
  if not exists (select 1 from public.mesto where nick = r.nick) then
    insert into public.mesto (nick, suroviny, budovy)
    select r.nick, public.mesto_def()->'start',
           (select jsonb_object_agg(b->>'id', (b->>'start')::int) from jsonb_array_elements(public.mesto_def()->'budovy') b)
    on conflict do nothing;
  end if;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- BODY a žebříček „Stíny Středozemě“
-- Body města = podíl nákladů (součet všech surovin) postavených úrovní na nákladech celého dostavěného
-- města × 33 000. Plně dostavěný Khazad-dûm = 33 000 bodů. Žebříček sčítá body všech měst hráče
-- (zatím jedno; další dobytá města se jen přičtou – cíl: celá Středozem ~300 000 bodů).
-- ---------------------------------------------------------------------
create or replace function public.mesto_naklad(p_id text, p_uroven int) returns numeric
language sql immutable set search_path = public as $$
  select coalesce(sum(value::numeric), 0) from jsonb_each_text(public.mesto_cena(p_id, p_uroven))
$$;
create or replace function public.mesto_naklad_celkem() returns numeric
language sql immutable set search_path = public as $$
  select sum(public.mesto_naklad(b->>'id', l))
  from jsonb_array_elements(public.mesto_def()->'budovy') b, generate_series(1, (public.mesto_def()->>'max')::int) l
$$;
create or replace function public.mesto_body(p_budovy jsonb) returns int
language sql immutable set search_path = public as $$
  select round(33000 * coalesce(sum(public.mesto_naklad(b->>'id', l)), 0) / public.mesto_naklad_celkem())::int
  from jsonb_array_elements(public.mesto_def()->'budovy') b,
       generate_series(1, least(coalesce((p_budovy->>(b->>'id'))::int, 0), (public.mesto_def()->>'max')::int)) l
$$;
-- úrovně budov včetně staveb, které už doběhly, ale hráč od té doby hru neotevřel
create or replace function public.mesto_budovy_ted(p_nick text) returns jsonb
language sql stable security definer set search_path = public as $$
  select m.budovy || coalesce((select jsonb_object_agg(budova, u) from (
           select budova, max(uroven) u from public.mesto_fronta f
           where f.nick = m.nick and f.konec <= now() group by budova) x
         where x.u > coalesce((m.budovy->>x.budova)::int, 0)), '{}'::jsonb)
  from public.mesto m where m.nick = p_nick
$$;
create or replace function public.mesto_zebricek() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('nick', nick, 'body', body, 'mest', mest) order by body desc, nick), '[]'::json)
  from (
    select m.nick, sum(public.mesto_body(public.mesto_budovy_ted(m.nick)))::int body, count(*)::int mest
    from public.mesto m join public.hraci h on h.nick = m.nick
    where not coalesce(h.skryty, false)
    group by m.nick
    order by body desc, m.nick
    limit 100
  ) t
$$;
revoke execute on function public.mesto_budovy_ted(text) from public, anon, authenticated;
grant execute on function public.mesto_zebricek() to anon, authenticated;

-- stav města pro klienta
create or replace function public.mesto_odpoved(p_nick text) returns json
language plpgsql security definer set search_path = public as $$
declare m public.mesto; r public.hraci;
begin
  select * into m from public.mesto where nick = p_nick;
  select * into r from public.hraci where nick = p_nick;
  return json_build_object('ok', true, 'cas', now(), 'def', public.mesto_def(),
    'suroviny', m.suroviny, 'budovy', m.budovy, 'kapacita', public.mesto_kapacita(m.budovy), 'armada', m.armada,
    'body', public.mesto_body(m.budovy), 'body_max', 33000, 'naklad_celkem', public.mesto_naklad_celkem(),
    'vycvik', coalesce((select json_agg(json_build_object('id', id, 'budova', budova, 'jednotka', jednotka, 'pocet', pocet,
                        'hotovo', hotovo, 'cas1', cas1, 'zacatek', zacatek, 'konec', konec) order by konec)
                        from public.mesto_vycvik where nick = p_nick), '[]'::json),
    'tokeny', r.tokeny, 'prsteny', json_build_object('durin', r.dokoncil_khazad, 'narya', r.dokoncil),
    'fronta', coalesce((select json_agg(json_build_object('id', id, 'budova', budova, 'uroven', uroven, 'zacatek', zacatek, 'konec', konec) order by konec)
                        from public.mesto_fronta where nick = p_nick), '[]'::json),
    'ceny', (select jsonb_object_agg(b->>'id', json_build_object(
               'cena', public.mesto_cena(b->>'id', u.dalsi), 'cas', public.mesto_cas(b->>'id', u.dalsi), 'uroven', u.dalsi))
             from jsonb_array_elements(public.mesto_def()->'budovy') b,
             lateral (select coalesce((m.budovy->>(b->>'id'))::int, 0) + 1 +
                        (select count(*)::int from public.mesto_fronta f where f.nick = p_nick and f.budova = b->>'id') as dalsi) u
             where u.dalsi <= (public.mesto_def()->>'max')::int));
end $$;

-- RPC: stav města (vyúčtuje a vrátí)
create or replace function public.mesto_stav(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: zařadit vylepšení budovy do fronty (suroviny se platí hned)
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
  delka := public.mesto_cas(p_budova, cil);
  insert into public.mesto_fronta (nick, budova, uroven, zacatek, konec)
  values (r.nick, p_budova, cil, zac, zac + make_interval(secs => delka));
  return public.mesto_odpoved(r.nick);
end $$;

-- RPC: výcvik jednotek (suroviny za celou dávku se platí hned; dávka navazuje na předchozí v téže budově)
create or replace function public.mesto_cvicit(p_nick text, p_pin text, p_jednotka text, p_pocet int) returns json
language plpgsql security definer set search_path = public as $$
declare r public.hraci; m public.mesto; j jsonb; lvl int; cas1 int; k text; v int; zac timestamptz; nq int;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  select * into m from public.mesto where nick = r.nick for update;
  select x into j from jsonb_array_elements(public.mesto_def()->'jednotky') x where x->>'id' = p_jednotka;
  if j is null then return json_build_object('ok', false, 'chyba', 'neznama_jednotka'); end if;
  if p_pocet is null or p_pocet < 1 or p_pocet > (public.mesto_def()->>'vycvik_max')::int then
    return json_build_object('ok', false, 'chyba', 'spatny_pocet');
  end if;
  lvl := coalesce((m.budovy->>(j->>'budova'))::int, 0);
  if lvl < (j->>'min')::int then return json_build_object('ok', false, 'chyba', 'bez_budovy'); end if;
  select count(*) into nq from public.mesto_vycvik where nick = r.nick and budova = j->>'budova';
  if nq >= (public.mesto_def()->>'vycvik_fronta')::int then return json_build_object('ok', false, 'chyba', 'vycvik_plny'); end if;
  for k, v in select key, value::int from jsonb_each_text(j->'cena') loop
    if coalesce((m.suroviny->>k)::numeric, 0) < v * p_pocet then
      return json_build_object('ok', false, 'chyba', 'malo_surovin', 'surovina', k);
    end if;
  end loop;
  for k, v in select key, value::int from jsonb_each_text(j->'cena') loop
    m.suroviny := jsonb_set(m.suroviny, array[k], to_jsonb((m.suroviny->>k)::numeric - v * p_pocet));
  end loop;
  update public.mesto set suroviny = m.suroviny where nick = r.nick;
  cas1 := greatest(1, round((j->>'cas')::numeric * power(0.92, lvl - 1))::int);
  select greatest(now(), coalesce(max(konec), now())) into zac from public.mesto_vycvik where nick = r.nick and budova = j->>'budova';
  insert into public.mesto_vycvik (nick, budova, jednotka, pocet, cas1, zacatek, konec)
  values (r.nick, j->>'budova', p_jednotka, p_pocet, cas1, zac, zac + make_interval(secs => cas1 * p_pocet));
  return public.mesto_odpoved(r.nick);
end $$;

-- Veřejně volatelné jsou jen mesto_stav, mesto_stavet a mesto_cvicit; pomocné funkce ne.
revoke execute on function public.mesto_vyuctuj(text), public.mesto_overeni(text, text), public.mesto_odpoved(text),
  public.mesto_produkce(jsonb, jsonb, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.mesto_stav(text, text), public.mesto_stavet(text, text, text),
  public.mesto_cvicit(text, text, text, int) to anon, authenticated;
