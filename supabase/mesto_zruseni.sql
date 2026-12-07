-- Stíny Středozemě: zrušení stavby ve frontě (BUILD 20261205-4440).
-- Vrátí celou cenu (všechny suroviny). Zrušit jde i rozestavěnou stavbu; se stavbou se zruší i vyšší
-- úrovně téže budovy, které na ni ve frontě čekají. Zbytek fronty se posune dopředu.
create or replace function public.mesto_zrusit(p_nick text, p_pin text, p_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare r public.hraci; m public.mesto; q public.mesto_fronta; z public.mesto_fronta; k text; v int;
        zac timestamptz; delka interval;
begin
  begin
    r := public.mesto_overeni(p_nick, p_pin);
  exception when others then
    return json_build_object('ok', false, 'chyba', sqlerrm);
  end;
  perform public.mesto_vyuctuj(r.nick);
  select * into m from public.mesto where nick = r.nick for update;
  select * into q from public.mesto_fronta where id = p_id and nick = r.nick;
  if not found then return json_build_object('ok', false, 'chyba', 'neni_ve_fronte'); end if;
  for z in select * from public.mesto_fronta
           where nick = r.nick and budova = q.budova and uroven >= q.uroven loop
    for k, v in select key, value::int from jsonb_each_text(public.mesto_cena(z.budova, z.uroven)) loop
      m.suroviny := jsonb_set(m.suroviny, array[k], to_jsonb(coalesce((m.suroviny->>k)::numeric, 0) + v));
    end loop;
    delete from public.mesto_fronta where id = z.id;
  end loop;
  update public.mesto set suroviny = m.suroviny where nick = r.nick;
  -- přeplánovat zbytek fronty: rozestavěná stavba běží dál, ostatní navazují bez mezer
  zac := now();
  for z in select * from public.mesto_fronta where nick = r.nick order by zacatek, id loop
    if z.zacatek <= now() then
      zac := greatest(zac, z.konec);
    else
      delka := z.konec - z.zacatek;
      update public.mesto_fronta set zacatek = zac, konec = zac + delka where id = z.id;
      zac := zac + delka;
    end if;
  end loop;
  return public.mesto_odpoved(r.nick);
end $$;
revoke all on function public.mesto_zrusit(text, text, bigint) from public;
grant execute on function public.mesto_zrusit(text, text, bigint) to anon, authenticated;
