-- Úkoly, denní výzva, úspěchy a tituly (js/ukoly/).
-- Postup se nikam neposílá: počítá se ze záznamů her v tabulce skore (a z hraci / mesto), takže ukládání skóre se neměnilo.
-- Odměny (jen tokeny a svitky) přiděluje server v ukoly_vyhodnot; co už bylo vyplaceno, je v ukoly_splneno.
-- Den a týden (pondělí–neděle) se počítají v čase Europe/Prague.

alter table public.hraci add column if not exists titul text not null default '';

create table if not exists public.ukoly_splneno (
  nick text not null references public.hraci(nick) on delete cascade,
  druh text not null check (druh in ('den', 'vyzva', 'tyden', 'blessed', 'uspech')),
  obdobi date not null,           -- den / pondělí týdne; u úspěchů 2000-01-01
  id text not null,
  cas timestamptz not null default now(),
  primary key (nick, druh, obdobi, id)
);
create table if not exists public.vyzva_beh (
  nick text not null references public.hraci(nick) on delete cascade,
  den date not null,
  zacatek timestamptz not null default now(),
  skore int not null default 0,
  cil int not null default 0,     -- nejlepší dosažená hodnota cíle
  pokusu int not null default 1,
  primary key (nick, den)
);
create index if not exists vyzva_beh_den on public.vyzva_beh (den, skore desc);
create index if not exists skore_nick_cas on public.skore (nick, created_at);
alter table public.ukoly_splneno enable row level security;
alter table public.vyzva_beh enable row level security;
revoke all on public.ukoly_splneno, public.vyzva_beh from anon, authenticated;

create or replace function public.ukoly_dnes() returns date language sql stable set search_path to 'public'
as $$ select (now() at time zone 'Europe/Prague')::date $$;

-- m = metrika (ukoly_metriky), cil = kolik, tok = tokeny, sv = svitky enchantu
create or replace function public.ukoly_def() returns jsonb language sql immutable set search_path to 'public' as $$
select '{
 "lehke": [
  {"id":"zab100","n":"Zabij 100 nepřátel v Morii nebo Khazad-dûmu","m":"zabito","cil":100,"tok":1000,"sv":0},
  {"id":"moria5","n":"Dojdi v Morii do vlny 5","m":"vlna_moria","cil":5,"tok":1000,"sv":0},
  {"id":"hry2","n":"Odehraj 2 kola","m":"her","cil":2,"tok":1000,"sv":0},
  {"id":"trol8","n":"Zabij 8 trollů v Morii","m":"troll","cil":8,"tok":1000,"sv":0},
  {"id":"khazad6","n":"Dojdi v Khazad-dûmu do vlny 6","m":"vlna_khazad","cil":6,"tok":1000,"sv":0},
  {"id":"skore1","n":"Získej ve všech kolech dohromady skóre 1 000","m":"skore","cil":1000,"tok":1000,"sv":0},
  {"id":"zab150","n":"Zabij 150 nepřátel v Morii nebo Khazad-dûmu","m":"zabito","cil":150,"tok":1000,"sv":0}],
 "stredni": [
  {"id":"zab400","n":"Zabij 400 nepřátel v Morii nebo Khazad-dûmu","m":"zabito","cil":400,"tok":2500,"sv":0},
  {"id":"erebor4","n":"Získej v Ereboru skóre 4 000 v jednom kole","m":"max_erebor","cil":4000,"tok":2500,"sv":0},
  {"id":"moria8","n":"Dojdi v Morii do vlny 8","m":"vlna_moria","cil":8,"tok":2500,"sv":0},
  {"id":"kombo10","n":"Udělej kombo 10× bičem v Ereboru nebo Hlubinách","m":"kombo","cil":10,"tok":2500,"sv":0},
  {"id":"ruzne2","n":"Zahraj si 2 různé levely","m":"ruzne","cil":2,"tok":2500,"sv":0},
  {"id":"khazad9","n":"Dojdi v Khazad-dûmu do vlny 9","m":"vlna_khazad","cil":9,"tok":2500,"sv":0},
  {"id":"hlub3","n":"Získej v Hlubinách skóre 3 000 v jednom kole","m":"max_hlubiny","cil":3000,"tok":2500,"sv":0},
  {"id":"trol30","n":"Zabij 30 trollů v Morii","m":"troll","cil":30,"tok":2500,"sv":0},
  {"id":"skore5","n":"Získej ve všech kolech dohromady skóre 5 000","m":"skore","cil":5000,"tok":2500,"sv":0}],
 "tezke": [
  {"id":"gandalf","n":"Poraz Gandalfa v Morii","m":"vyhra_moria","cil":1,"tok":3000,"sv":1},
  {"id":"drak","n":"Poraz draka v Ereboru","m":"vyhra_erebor","cil":1,"tok":3000,"sv":1},
  {"id":"zab1000","n":"Zabij 1 000 nepřátel v Morii nebo Khazad-dûmu","m":"zabito","cil":1000,"tok":3000,"sv":1},
  {"id":"durin","n":"Poraz Durina v Khazad-dûmu","m":"vyhra_khazad","cil":1,"tok":3000,"sv":1},
  {"id":"kombo20","n":"Udělej kombo 20× bičem v Ereboru nebo Hlubinách","m":"kombo","cil":20,"tok":3000,"sv":1},
  {"id":"ruzne3","n":"Zahraj si 3 různé levely","m":"ruzne","cil":3,"tok":3000,"sv":1}],
 "tyden": [
  {"id":"t_zab","n":"Zabij 3 000 nepřátel","m":"zabito","cil":3000,"tok":8000,"sv":2},
  {"id":"t_boss","n":"Poraz 3 bosse (Gandalf, Durin, drak)","m":"bossu","cil":3,"tok":8000,"sv":2},
  {"id":"t_skore","n":"Získej ve všech kolech dohromady skóre 30 000","m":"skore","cil":30000,"tok":8000,"sv":2},
  {"id":"t_ruzne","n":"Zahraj si 4 různé levely","m":"ruzne","cil":4,"tok":8000,"sv":2},
  {"id":"t_trol","n":"Zabij 150 trollů v Morii","m":"troll","cil":150,"tok":8000,"sv":2},
  {"id":"t_hry","n":"Odehraj 15 kol","m":"her","cil":15,"tok":8000,"sv":2}],
 "pravidla": {
  "bez_ohne": {"n":"Vyhaslý plamen","d":"Balrog nemá oheň. Spolehni se na bič a skok."},
  "horda": {"n":"Dvojitá horda","d":"Nepřátel přichází dvakrát tolik."},
  "zbesili": {"n":"Zběsilost","d":"Nepřátelé jsou o 40 % rychlejší."},
  "jeden_zivot": {"n":"Poslední srdce","d":"Máš jediný život a další nedostaneš."},
  "tma": {"n":"Temnota","d":"Vidíš jen kousek kolem sebe."},
  "tezky_dech": {"n":"Těžký dech","d":"Oheň, bič i skok se dobíjejí téměř dvakrát déle."},
  "drtive": {"n":"Drtivé údery","d":"Nepřátelé ti ubírají dvakrát víc životů."}},
 "vyzvy": [
  {"level":"moria","pravidlo":"bez_ohne","m":"vlna","cil":5},
  {"level":"erebor","pravidlo":"drtive","m":"skore","cil":3000},
  {"level":"khazad","pravidlo":"horda","m":"zabito","cil":200},
  {"level":"hlubiny","pravidlo":"tma","m":"skore","cil":2500},
  {"level":"moria","pravidlo":"zbesili","m":"vlna","cil":6},
  {"level":"erebor","pravidlo":"bez_ohne","m":"skore","cil":3000},
  {"level":"khazad","pravidlo":"jeden_zivot","m":"zabito","cil":100},
  {"level":"hlubiny","pravidlo":"horda","m":"skore","cil":3000},
  {"level":"moria","pravidlo":"tma","m":"vlna","cil":6},
  {"level":"erebor","pravidlo":"zbesili","m":"skore","cil":3000},
  {"level":"khazad","pravidlo":"bez_ohne","m":"zabito","cil":150},
  {"level":"moria","pravidlo":"horda","m":"vlna","cil":8},
  {"level":"hlubiny","pravidlo":"jeden_zivot","m":"skore","cil":1500},
  {"level":"erebor","pravidlo":"tezky_dech","m":"skore","cil":3000},
  {"level":"khazad","pravidlo":"tma","m":"zabito","cil":150},
  {"level":"moria","pravidlo":"jeden_zivot","m":"vlna","cil":4},
  {"level":"hlubiny","pravidlo":"bez_ohne","m":"skore","cil":2500},
  {"level":"erebor","pravidlo":"jeden_zivot","m":"skore","cil":2000},
  {"level":"khazad","pravidlo":"zbesili","m":"zabito","cil":150},
  {"level":"moria","pravidlo":"tezky_dech","m":"vlna","cil":6},
  {"level":"hlubiny","pravidlo":"zbesili","m":"skore","cil":2500}],
 "vyzva_tok": 3000, "vyzva_sv": 1
}'::jsonb $$;

-- b = body do síně slávy, t = titul, který úspěch odemkne; sk = skupina
create or replace function public.uspechy_def() returns jsonb language sql immutable set search_path to 'public' as $$
select '[
 {"id":"zab100","sk":"Boj","n":"První krev","d":"Zabij 100 nepřátel","m":"zabito","cil":100,"b":5,"tok":500,"sv":0},
 {"id":"zab1k","sk":"Boj","n":"Řezník z hlubin","d":"Zabij 1 000 nepřátel","m":"zabito","cil":1000,"b":10,"tok":2000,"sv":0},
 {"id":"zab10k","sk":"Boj","n":"Metla skřetů","d":"Zabij 10 000 nepřátel","m":"zabito","cil":10000,"b":25,"tok":5000,"sv":2,"t":"Metla skřetů"},
 {"id":"zab50k","sk":"Boj","n":"Stín smrti","d":"Zabij 50 000 nepřátel","m":"zabito","cil":50000,"b":50,"tok":15000,"sv":5,"t":"Stín smrti"},
 {"id":"trol100","sk":"Boj","n":"Lovec trollů","d":"Zabij 100 trollů","m":"troll","cil":100,"b":10,"tok":2000,"sv":0},
 {"id":"trol2k","sk":"Boj","n":"Zkáza trollů","d":"Zabij 2 000 trollů","m":"troll","cil":2000,"b":25,"tok":5000,"sv":2,"t":"Zkáza trollů"},
 {"id":"sku50","sk":"Boj","n":"Lamač šípů","d":"Zabij 50 skurutů","m":"skurut","cil":50,"b":10,"tok":2000,"sv":0},
 {"id":"sku500","sk":"Boj","n":"Postrach skurutů","d":"Zabij 500 skurutů","m":"skurut","cil":500,"b":25,"tok":5000,"sv":2},
 {"id":"kombo15","sk":"Boj","n":"Tanec biče","d":"Udělej kombo 15×","m":"kombo","cil":15,"b":10,"tok":2000,"sv":0},
 {"id":"kombo30","sk":"Boj","n":"Mistr biče","d":"Udělej kombo 30×","m":"kombo","cil":30,"b":25,"tok":5000,"sv":2,"t":"Mistr biče"},
 {"id":"gandalf1","sk":"Levely","n":"Neprojdeš!","d":"Poraz Gandalfa v Morii","m":"vyhra_moria","cil":1,"b":10,"tok":2000,"sv":1,"t":"Pán Morie"},
 {"id":"gandalf10","sk":"Levely","n":"Most je můj","d":"Poraz Gandalfa 10×","m":"vyhra_moria","cil":10,"b":25,"tok":5000,"sv":2},
 {"id":"gandalf50","sk":"Levely","n":"Zhouba čarodějů","d":"Poraz Gandalfa 50×","m":"vyhra_moria","cil":50,"b":50,"tok":15000,"sv":5,"t":"Zhouba čarodějů"},
 {"id":"moria20k","sk":"Levely","n":"Nekonečný boj","d":"Získej v Morii skóre 20 000 v jednom kole","m":"max_moria","cil":20000,"b":25,"tok":5000,"sv":2},
 {"id":"moria100k","sk":"Levely","n":"Věčný plamen","d":"Získej v Morii skóre 100 000 v jednom kole","m":"max_moria","cil":100000,"b":50,"tok":15000,"sv":5,"t":"Věčný plamen"},
 {"id":"durin1","sk":"Levely","n":"Durinova zhouba","d":"Poraz Durina v Khazad-dûmu","m":"vyhra_khazad","cil":1,"b":10,"tok":2000,"sv":1,"t":"Durinova zhouba"},
 {"id":"durin5","sk":"Levely","n":"Konec Durinova rodu","d":"Poraz Durina 5×","m":"vyhra_khazad","cil":5,"b":25,"tok":5000,"sv":2},
 {"id":"khazad10k","sk":"Levely","n":"Mithrilová koruna","d":"Získej v Khazad-dûmu skóre 10 000 v jednom kole","m":"max_khazad","cil":10000,"b":25,"tok":5000,"sv":2},
 {"id":"drak1","sk":"Levely","n":"Drakobijec","d":"Poraz draka v Ereboru","m":"vyhra_erebor","cil":1,"b":10,"tok":2000,"sv":1,"t":"Drakobijec"},
 {"id":"drak10","sk":"Levely","n":"Poklad pod horou","d":"Poraz draka 10×","m":"vyhra_erebor","cil":10,"b":25,"tok":5000,"sv":2},
 {"id":"erebor25k","sk":"Levely","n":"Pán Osamělé hory","d":"Získej v Ereboru skóre 25 000","m":"max_erebor","cil":25000,"b":25,"tok":5000,"sv":2,"t":"Pán Osamělé hory"},
 {"id":"cerv1","sk":"Levely","n":"Únik z hlubin","d":"Poraz lávového červa v Hlubinách","m":"vyhra_hlubiny","cil":1,"b":25,"tok":5000,"sv":2,"t":"Pán hlubin"},
 {"id":"ruzne5","sk":"Levely","n":"Poutník Středozemě","d":"Zahraj si všech 5 levelů","m":"ruzne","cil":5,"b":10,"tok":2000,"sv":1},
 {"id":"her25","sk":"Postup","n":"Probuzený","d":"Odehraj 25 kol","m":"her","cil":25,"b":10,"tok":2000,"sv":0},
 {"id":"her200","sk":"Postup","n":"Neúnavný","d":"Odehraj 200 kol","m":"her","cil":200,"b":25,"tok":5000,"sv":2,"t":"Neúnavný"},
 {"id":"uroven10","sk":"Postup","n":"Sílící stín","d":"Dosáhni úrovně 10","m":"uroven","cil":10,"b":10,"tok":2000,"sv":1},
 {"id":"uroven25","sk":"Postup","n":"Pán plamenů","d":"Dosáhni úrovně 25","m":"uroven","cil":25,"b":25,"tok":5000,"sv":2,"t":"Pán plamenů"},
 {"id":"uroven50","sk":"Postup","n":"Maia ohně","d":"Dosáhni úrovně 50","m":"uroven","cil":50,"b":50,"tok":15000,"sv":5,"t":"Maia ohně"},
 {"id":"ench5","sk":"Postup","n":"Žhavá ocel","d":"Měj předmět nebo prsten +5","m":"enchant","cil":5,"b":10,"tok":2000,"sv":1},
 {"id":"ench8","sk":"Postup","n":"Runový kovář","d":"Měj předmět nebo prsten +8","m":"enchant","cil":8,"b":25,"tok":5000,"sv":2,"t":"Runový kovář"},
 {"id":"ench11","sk":"Postup","n":"Dokonalost","d":"Měj předmět nebo prsten +11","m":"enchant","cil":11,"b":50,"tok":15000,"sv":5,"t":"Vládce run"},
 {"id":"mesto1k","sk":"Postup","n":"Stavitel","d":"Měj ve městě 1 000 bodů","m":"mesto","cil":1000,"b":10,"tok":2000,"sv":1},
 {"id":"mesto10k","sk":"Postup","n":"Král pod horou","d":"Měj ve městě 10 000 bodů","m":"mesto","cil":10000,"b":25,"tok":5000,"sv":2,"t":"Král pod horou"},
 {"id":"ukol10","sk":"Výzvy","n":"Spolehlivý","d":"Splň 10 denních úkolů","m":"ukolu","cil":10,"b":10,"tok":2000,"sv":1},
 {"id":"ukol100","sk":"Výzvy","n":"Neochvějný","d":"Splň 100 denních úkolů","m":"ukolu","cil":100,"b":50,"tok":15000,"sv":5,"t":"Neochvějný"},
 {"id":"vyzva1","sk":"Výzvy","n":"Výzva přijata","d":"Splň denní výzvu","m":"vyzev","cil":1,"b":5,"tok":500,"sv":0},
 {"id":"vyzva10","sk":"Výzvy","n":"Vyzyvatel","d":"Splň 10 denních výzev","m":"vyzev","cil":10,"b":25,"tok":5000,"sv":2,"t":"Vyzyvatel"},
 {"id":"vyzva50","sk":"Výzvy","n":"Nepokořený","d":"Splň 50 denních výzev","m":"vyzev","cil":50,"b":50,"tok":15000,"sv":5,"t":"Nepokořený"},
 {"id":"tyden1","sk":"Výzvy","n":"Celý týden v ohni","d":"Splň něco každý den v týdnu","m":"tydnu","cil":1,"b":25,"tok":5000,"sv":2},
 {"id":"tyden8","sk":"Výzvy","n":"Věrný Morgothovi","d":"Splň 8 celých týdnů","m":"tydnu","cil":8,"b":50,"tok":15000,"sv":5,"t":"Věrný Morgothovi"}
]'::jsonb $$;

-- úkoly platné pro daný den / týden (pro všechny hráče stejné)
create or replace function public.ukoly_pro_den(p_den date) returns jsonb language sql immutable set search_path to 'public' as $$
  with d as (select public.ukoly_def() j, (p_den - date '2026-12-21') n)
  select jsonb_build_array(
    j->'lehke'->(((n % 7) + 7) % 7), j->'stredni'->(((n % 9) + 9) % 9), j->'tezke'->(((n % 6) + 6) % 6)) from d $$;
create or replace function public.ukoly_pro_tyden(p_po date) returns jsonb language sql immutable set search_path to 'public' as $$
  with d as (select public.ukoly_def() j, ((p_po - date '2026-12-21') / 7) n)
  select jsonb_build_array(j->'tyden'->((((n * 2) % 6) + 6) % 6), j->'tyden'->((((n * 2 + 1) % 6) + 6) % 6)) from d $$;
create or replace function public.vyzva_pro_den(p_den date) returns jsonb language sql immutable set search_path to 'public' as $$
  with d as (select public.ukoly_def() j, (((p_den - date '2026-12-21') % 21) + 21) % 21 n)
  select (j->'vyzvy'->n) || jsonb_build_object('den', p_den, 'tok', j->'vyzva_tok', 'sv', j->'vyzva_sv',
    'n', j->'pravidla'->(j->'vyzvy'->n->>'pravidlo')->'n', 'd', j->'pravidla'->(j->'vyzvy'->n->>'pravidlo')->'d') from d $$;

-- metriky ze záznamů her za období <od, do) (null = od začátku / dosud)
create or replace function public.ukoly_metriky(p_nick text, p_od date, p_do date) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'zabito', coalesce(sum(zabito_skret + zabito_troll + zabito_skurut), 0),
    'troll', coalesce(sum(zabito_troll), 0), 'skurut', coalesce(sum(zabito_skurut), 0),
    'her', count(*) filter (where skore >= 50),
    -- Angmar a Hlubiny můžou jedno kolo zapsat víckrát (součty) → do součtu skóre se nepočítají
    'skore', coalesce(sum(skore) filter (where mapa in ('moria', 'khazad', 'erebor')), 0),
    'ruzne', count(distinct mapa) filter (where skore >= 50),
    'vlna_moria', coalesce(max(vlna) filter (where mapa = 'moria'), 0),
    'vlna_khazad', coalesce(max(vlna) filter (where mapa = 'khazad'), 0),
    'kombo', coalesce(max(vlna) filter (where mapa in ('erebor', 'hlubiny', 'angmar')), 0),
    'max_moria', coalesce(max(skore) filter (where mapa = 'moria'), 0),
    'max_khazad', coalesce(max(skore) filter (where mapa = 'khazad'), 0),
    'max_erebor', coalesce(max(skore) filter (where mapa = 'erebor'), 0),
    'max_hlubiny', coalesce(max(skore) filter (where mapa = 'hlubiny'), 0),
    'vyhra_moria', count(*) filter (where mapa = 'moria' and dokonceno),
    'vyhra_khazad', count(*) filter (where mapa = 'khazad' and dokonceno),
    'vyhra_erebor', count(*) filter (where mapa = 'erebor' and dokonceno),
    'vyhra_hlubiny', count(*) filter (where mapa = 'hlubiny' and dokonceno),
    'bossu', count(*) filter (where mapa in ('moria', 'khazad', 'erebor') and dokonceno))
  from public.skore
  where nick = p_nick
    and (p_od is null or created_at >= p_od::timestamp at time zone 'Europe/Prague')
    and (p_do is null or created_at < p_do::timestamp at time zone 'Europe/Prague') $$;

-- metriky navíc pro úspěchy (celá historie účtu)
create or replace function public.uspechy_metriky(p_nick text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare m jsonb := public.ukoly_metriky(p_nick, null, null); r public.hraci; e int; b int;
begin
  select * into r from public.hraci where nick = p_nick;
  select greatest(
    coalesce((select max((v->>'en')::int) from jsonb_array_elements(coalesce(r.inventar->'veci', '[]')) v), 0),
    coalesce((select max((p.value->>'en')::int) from jsonb_each(coalesce(r.inventar->'prsteny', '{}')) p), 0)) into e;
  select coalesce(sum(public.mesto_body(public.mesto_budovy_ted(nick))), 0)::int into b from public.mesto where nick = p_nick;
  return m || jsonb_build_object('enchant', e, 'mesto', b, 'uroven', public.hrac_uroven(p_nick),
    'ukolu', (select count(*) from public.ukoly_splneno where nick = p_nick and druh = 'den'),
    'vyzev', (select count(*) from public.ukoly_splneno where nick = p_nick and druh = 'vyzva'),
    'tydnu', (select count(*) from public.ukoly_splneno where nick = p_nick and druh = 'blessed'));
end $$;

-- zapíše splněné věci a vyplatí odměny; vrací seznam nově splněných (pro hlášky). Řádek hráče musí být zamčený.
create or replace function public.ukoly_vyhodnot(p_nick text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare dnes date := public.ukoly_dnes(); po date := date_trunc('week', public.ukoly_dnes())::date;
        d date; u jsonb; m jsonb; v jsonb; nove jsonb := '[]'; tok bigint := 0; sv int := 0; bl int := 0; b public.vyzva_beh;
begin
  -- dnešek a včerejšek (kolo dohrané před půlnocí, uložené po ní)
  foreach d in array array[dnes - 1, dnes] loop
    m := public.ukoly_metriky(p_nick, d, d + 1);
    for u in select * from jsonb_array_elements(public.ukoly_pro_den(d)) loop
      if (m->>(u->>'m'))::bigint >= (u->>'cil')::bigint then
        insert into public.ukoly_splneno (nick, druh, obdobi, id) values (p_nick, 'den', d, u->>'id') on conflict do nothing;
        if found then
          tok := tok + (u->>'tok')::int; sv := sv + (u->>'sv')::int;
          nove := nove || jsonb_build_object('druh', 'den', 'n', u->'n', 'tok', u->'tok', 'sv', u->'sv');
        end if;
      end if;
    end loop;
    v := public.vyzva_pro_den(d);
    select * into b from public.vyzva_beh where nick = p_nick and den = d;
    if found and b.cil >= (v->>'cil')::int then
      insert into public.ukoly_splneno (nick, druh, obdobi, id) values (p_nick, 'vyzva', d, 'vyzva') on conflict do nothing;
      if found then
        tok := tok + (v->>'tok')::int; sv := sv + (v->>'sv')::int;
        nove := nove || jsonb_build_object('druh', 'vyzva', 'n', v->'n', 'tok', v->'tok', 'sv', v->'sv');
      end if;
    end if;
  end loop;
  foreach d in array array[po - 7, po] loop
    m := public.ukoly_metriky(p_nick, d, d + 7);
    for u in select * from jsonb_array_elements(public.ukoly_pro_tyden(d)) loop
      if (m->>(u->>'m'))::bigint >= (u->>'cil')::bigint then
        insert into public.ukoly_splneno (nick, druh, obdobi, id) values (p_nick, 'tyden', d, u->>'id') on conflict do nothing;
        if found then
          tok := tok + (u->>'tok')::int; sv := sv + (u->>'sv')::int;
          nove := nove || jsonb_build_object('druh', 'tyden', 'n', u->'n', 'tok', u->'tok', 'sv', u->'sv');
        end if;
      end if;
    end loop;
    -- každý den v týdnu (po–ne) aspoň jeden splněný úkol nebo denní výzva → Blessed Enchant
    if (select count(distinct obdobi) from public.ukoly_splneno
         where nick = p_nick and druh in ('den', 'vyzva') and obdobi >= d and obdobi < d + 7) = 7 then
      insert into public.ukoly_splneno (nick, druh, obdobi, id) values (p_nick, 'blessed', d, 'blessed') on conflict do nothing;
      if found then
        bl := bl + 1;
        nove := nove || jsonb_build_object('druh', 'blessed', 'n', 'Celý týden splněn', 'tok', 0, 'sv', 0, 'blessed', 1);
      end if;
    end if;
  end loop;
  m := public.uspechy_metriky(p_nick);
  for u in select * from jsonb_array_elements(public.uspechy_def()) loop
    if (m->>(u->>'m'))::bigint >= (u->>'cil')::bigint then
      insert into public.ukoly_splneno (nick, druh, obdobi, id) values (p_nick, 'uspech', date '2000-01-01', u->>'id') on conflict do nothing;
      if found then
        tok := tok + (u->>'tok')::int; sv := sv + (u->>'sv')::int;
        nove := nove || (jsonb_build_object('druh', 'uspech', 'n', u->'n', 'tok', u->'tok', 'sv', u->'sv') || case when u ? 't' then jsonb_build_object('t', u->'t') else '{}' end);
      end if;
    end if;
  end loop;
  if tok > 0 or sv > 0 or bl > 0 then
    update public.hraci set tokeny = tokeny + tok,
      inventar = coalesce(inventar, '{}'::jsonb) || jsonb_build_object(
        'svitky', coalesce((inventar->>'svitky')::int, 0) + sv, 'blessed', coalesce((inventar->>'blessed')::int, 0) + bl)
    where nick = p_nick;
  end if;
  return nove;
end $$;

-- celý stav pro okno Úkoly a výzvy (a zároveň vyplacení odměn)
create or replace function public.ukoly_stav(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.hraci; nove jsonb; dnes date := public.ukoly_dnes(); po date := date_trunc('week', public.ukoly_dnes())::date;
        md jsonb; mt jsonb; mu jsonb; b public.vyzva_beh;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  nove := public.ukoly_vyhodnot(r.nick);
  select * into r from public.hraci where nick = r.nick;
  md := public.ukoly_metriky(r.nick, dnes, dnes + 1);
  mt := public.ukoly_metriky(r.nick, po, po + 7);
  mu := public.uspechy_metriky(r.nick);
  select * into b from public.vyzva_beh where nick = r.nick and den = dnes;
  return json_build_object('ok', true, 'nove', nove, 'tokeny', r.tokeny, 'inventar', r.inventar, 'titul', r.titul, 'den', dnes,
    'do_pulnoci', extract(epoch from ((dnes + 1)::timestamp at time zone 'Europe/Prague') - now())::int,
    'dny', (select jsonb_agg(exists (select 1 from public.ukoly_splneno s where s.nick = r.nick and s.druh in ('den', 'vyzva') and s.obdobi = po + i) order by i) from generate_series(0, 6) i),
    'den_i', dnes - po,
    'blessed', exists (select 1 from public.ukoly_splneno s where s.nick = r.nick and s.druh = 'blessed' and s.obdobi = po),
    'denni', (select jsonb_agg(u || jsonb_build_object('stav', least((md->>(u->>'m'))::bigint, (u->>'cil')::bigint))) from jsonb_array_elements(public.ukoly_pro_den(dnes)) u),
    'tydenni', (select jsonb_agg(u || jsonb_build_object('stav', least((mt->>(u->>'m'))::bigint, (u->>'cil')::bigint))) from jsonb_array_elements(public.ukoly_pro_tyden(po)) u),
    'vyzva', public.vyzva_pro_den(dnes) || jsonb_build_object('nej', coalesce(b.skore, 0), 'stav', coalesce(b.cil, 0)),
    'uspechy', (select jsonb_agg((u - 'm') || jsonb_build_object('stav', least((mu->>(u->>'m'))::bigint, (u->>'cil')::bigint),
        'ma', exists (select 1 from public.ukoly_splneno s where s.nick = r.nick and s.druh = 'uspech' and s.id = u->>'id'))) from jsonb_array_elements(public.uspechy_def()) u),
    'statistiky', mu);
end $$;

-- začátek pokusu o denní výzvu
create or replace function public.vyzva_start(p_nick text, p_pin text) returns json
language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.hraci; dnes date := public.ukoly_dnes();
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  insert into public.vyzva_beh (nick, den) values (r.nick, dnes)
  on conflict (nick, den) do update set pokusu = public.vyzva_beh.pokusu + 1;
  return json_build_object('ok', true, 'vyzva', public.vyzva_pro_den(dnes));
end $$;

-- zápis výsledku výzvy: skóre se nebere od klienta, ale ze záznamu hry (p_id, nebo poslední záznam hráče v tom levelu).
-- Záznam se skryje z běžného žebříčku levelu, ať se výzva se zvláštními pravidly nemíchá s normální hrou.
create or replace function public.vyzva_zapsat(p_nick text, p_pin text, p_den date, p_id bigint default null) returns json
language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.hraci; v jsonb; b public.vyzva_beh; o public.skore; h int;
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  -- včerejší výzvu jde dopsat do dvou hodin po půlnoci (kolo rozehrané přes půlnoc)
  if p_den is null or p_den <> (now() at time zone 'Europe/Prague')::date
     and p_den <> ((now() - interval '2 hours') at time zone 'Europe/Prague')::date then
    return json_build_object('ok', false, 'chyba', 'stara_vyzva');
  end if;
  select * into b from public.vyzva_beh where nick = r.nick and den = p_den;
  if not found then return json_build_object('ok', false, 'chyba', 'nezacal'); end if;
  v := public.vyzva_pro_den(p_den);
  select * into o from public.skore
   where nick = r.nick and mapa = v->>'level' and created_at >= b.zacatek
     and (p_id is not null and id = p_id or p_id is null and created_at > now() - interval '1 minute')
   order by id desc limit 1;
  if not found then return json_build_object('ok', false, 'chyba', 'radek'); end if;
  h := case v->>'m' when 'vlna' then coalesce(o.vlna, 0)
                    when 'zabito' then o.zabito_skret + o.zabito_troll + o.zabito_skurut
                    else o.skore end;
  update public.skore set skryty = true where id = o.id;
  update public.vyzva_beh set skore = greatest(skore, o.skore), cil = greatest(cil, h) where nick = r.nick and den = p_den;
  return json_build_object('ok', true, 'skore', o.skore, 'cil', h, 'splneno', h >= (v->>'cil')::int);
end $$;

create or replace function public.vyzva_zebricek(p_den date default null) returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(json_build_object('nick', nick, 'skore', skore, 'pokusu', pokusu, 'titul', titul) order by skore desc, zacatek), '[]'::json)
  from (select b.nick, b.skore, b.pokusu, b.zacatek, h.titul from public.vyzva_beh b join public.hraci h using (nick)
        where b.den = coalesce(p_den, public.ukoly_dnes()) and b.skore > 0 and not coalesce(h.skryty, false)
        order by b.skore desc, b.zacatek limit 20) t $$;

create or replace function public.sin_slavy() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(json_build_object('nick', nick, 'titul', titul, 'body', body, 'pocet', pocet) order by body desc, nick), '[]'::json)
  from (select h.nick, h.titul, sum((u->>'b')::int) body, count(*) pocet
        from public.ukoly_splneno s join public.hraci h using (nick)
        join lateral jsonb_array_elements(public.uspechy_def()) u on u->>'id' = s.id
        where s.druh = 'uspech' and not coalesce(h.skryty, false)
        group by h.nick, h.titul order by 3 desc, h.nick limit 50) t $$;

-- tituly hráčů pro žebříčky { nick: titul }
create or replace function public.tituly() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_object_agg(nick, titul), '{}'::json) from public.hraci where titul <> '' and not coalesce(skryty, false) $$;

-- p_id = id splněného úspěchu, který má titul; '' = bez titulu
create or replace function public.nastav_titul(p_nick text, p_pin text, p_id text) returns json
language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.hraci; t text := '';
begin
  begin
    r := public.inv_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', 'pin_spatny');
  end;
  if coalesce(p_id, '') <> '' then
    select u->>'t' into t from jsonb_array_elements(public.uspechy_def()) u
      join public.ukoly_splneno s on s.id = u->>'id' and s.druh = 'uspech' and s.nick = r.nick where u->>'id' = p_id;
    if t is null then return json_build_object('ok', false, 'chyba', 'nevlastni'); end if;
  end if;
  update public.hraci set titul = t where nick = r.nick;
  return json_build_object('ok', true, 'titul', t);
end $$;

-- práva: veřejné jen RPC pro hru, pomocné funkce jen uvnitř serveru
revoke execute on function public.ukoly_dnes(), public.ukoly_def(), public.uspechy_def(), public.ukoly_pro_den(date), public.ukoly_pro_tyden(date),
  public.vyzva_pro_den(date), public.ukoly_metriky(text, date, date), public.uspechy_metriky(text), public.ukoly_vyhodnot(text),
  public.ukoly_stav(text, text), public.vyzva_start(text, text), public.vyzva_zapsat(text, text, date, bigint), public.vyzva_zebricek(date),
  public.sin_slavy(), public.tituly(), public.nastav_titul(text, text, text) from public, anon, authenticated;
grant execute on function public.ukoly_stav(text, text), public.vyzva_start(text, text), public.vyzva_zapsat(text, text, date, bigint),
  public.vyzva_zebricek(date), public.sin_slavy(), public.tituly(), public.nastav_titul(text, text, text) to anon;
