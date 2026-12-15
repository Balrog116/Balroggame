-- Město: budovy až do úrovně 20. Úrovně 11–20 jsou extrémně drahé a dlouhé:
--  · cena ×1,6 za úroveň (stejný růst jako dosud → úroveň 20 ≈ 7 600× základ),
--  · čas stavby ×1,5 za úroveň (úroveň 20 ≈ 96 dní × koeficient budovy),
--  · těžba ×1,28 za úroveň (úroveň 20 ≈ 12× úroveň 10),
--  · sklad ×1,9 za úroveň (úroveň 20 ≈ 17 mil. od každé suroviny – vydrží dlouho a pokryje i nejdražší stavbu).
-- Původní definice zůstává jako mesto_def_zaklad() (úrovně 1–10), mesto_def() ji jen rozšíří.
do $$
begin
  if not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'mesto_def_zaklad') then
    alter function public.mesto_def() rename to mesto_def_zaklad;
  end if;
end $$;

create or replace function public.mesto_def() returns jsonb
language sql immutable set search_path = public as $$
select d || jsonb_build_object(
  'max', 20,
  'tt', (select jsonb_agg(v order by l) from (
           select l, case when l <= 10 then (d->'tt'->>(l - 1))::numeric
                          else round(144000 * power(1.5, l - 10)) end as v from generate_series(1, 20) l) q),
  'sklad', (select jsonb_agg(v order by l) from (
           select l, case when l <= 10 then (d->'sklad'->>(l - 1))::numeric
                          else round(27000 * power(1.9, l - 10) / 1000) * 1000 end as v from generate_series(1, 20) l) q),
  'budovy', (select jsonb_agg(
      case when b ? 'prod' then b || jsonb_build_object('prod',
        (select jsonb_agg(v order by l) from (
           select l, case when l <= 10 then (b->'prod'->>(l - 1))::numeric
                          else round((b->'prod'->>9)::numeric * power(1.28, l - 10)) end as v from generate_series(1, 20) l) p))
      else b end order by o)
    from jsonb_array_elements(d->'budovy') with ordinality as t(b, o))
)
from (select public.mesto_def_zaklad() as d) x
$$;

-- Trůnní síň: −50 % času ostatních staveb na úrovni 10 (jako dosud), na úrovni 20 −80 %
create or replace function public.mesto_trun_bonus(p_budovy jsonb) returns numeric
language sql immutable set search_path = public as $$
  select case when l <= 10 then 0.5 * (l - 1) / 9.0 else 0.5 + 0.3 * (l - 10) / 10.0 end
  from (select greatest(1, least(20, coalesce((p_budovy->>'trunni_sin')::int, 1))) as l) x
$$;
