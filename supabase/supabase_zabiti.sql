-- Balrog: počty zabitých nepřátel podle tieru v žebříčku (už nahráno přes Supabase MCP 3.12.2026).
alter table public.skore
  add column if not exists zabito_skret int not null default 0 check (zabito_skret between 0 and 100000),
  add column if not exists zabito_troll int not null default 0 check (zabito_troll between 0 and 100000),
  add column if not exists zabito_skurut int not null default 0 check (zabito_skurut between 0 and 100000);
-- funkce ulozit_skore(p_nick,p_pin,p_skore,p_dokonceno,p_vlna,p_skret,p_troll,p_skurut) viz Supabase migrace "skore_zabiti_podle_tieru"
