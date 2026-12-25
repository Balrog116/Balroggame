---
name: zmena-databaze
description: Změna databáze hry Balrog (Supabase) – úprava SQL v supabase/, kontrola nick+PIN a práv, nasazení až po souhlasu uživatele. Použít při každé změně tabulky, RPC funkce, práv, odměn nebo dat hráčů.
---
# Změna databáze

Projekt, tabulky a pravidla: `docs/POZNAMKY_VYVOJAR.md`, část **Supabase**. Zdroj pravdy je databáze, ne soubory.

> **Na ostrou databázi se bez souhlasu uživatele nepouští nic, co by mohlo měnit data nebo strukturu.** Patří sem migrace,
> `insert`/`update`/`delete`, `do $$` blok, volání RPC, která zapisuje, i zkouška, která se má hned vrátit zpět.
> Bez souhlasu je dovolené jen čtení (`select` z tabulek a katalogu). Data hráčů číst jen v nutném rozsahu, nikdy `pin_hash`.

## 1. Zjistit skutečný stav (jen čtení)
Současná definice funkce (`pg_get_functiondef`), sloupce, omezení, práva a kdo ji v `js/` volá. Když se liší od souboru
v `supabase/`, vycházet z databáze a rozdíl uživateli říct.

## 2. Napsat SQL do `supabase/`
Upravit soubor, kam změna patří, nebo založit nový. Musí jít pustit opakovaně (`if not exists`, `create or replace`).
Hra na GitHub Pages běží i ve staré verzi: nový parametr dostane výchozí hodnotu, stávající odpověď se jen rozšiřuje.

## 3. Zkontrolovat
- [ ] Každá RPC, která čte soukromá data nebo zapisuje, ověří **nick + PIN** (`inv_overeni`, vzor `supabase/ukoly.sql`) dřív, než cokoli udělá.
- [ ] Špatný PIN i neznámý nick dají stejnou chybu; PIN ani `pin_hash` se nevrací.
- [ ] `security definer` má pevný `set search_path`; žádné skládané SQL z textu hráče.
- [ ] `revoke execute … from public, anon, authenticated` a `grant` pro `anon` jen u RPC, které volá hra. Pomocné funkce zavřené.
- [ ] Nová tabulka: RLS zapnuté a `revoke all` pro `anon, authenticated`.
- [ ] Skóre, tokeny, předměty a odměny počítá nebo omezuje server; hodnoty od klienta mají meze a ošetřený `null`.
- [ ] Odměna se nedá vyplatit dvakrát (souběžné volání, opakování): zámek řádku nebo `on conflict do nothing`.
- [ ] Účet TEST (`skryty`) se neobjeví v žebříčcích.

## 4. Ukázat a zastavit se
Uživateli česky ukázat: celé SQL (nebo přesný rozdíl), co se změní pro hráče, kterých dat se dotkne, výsledek kontroly
a jak změnu vrátit. Pak se zeptat na souhlas a **skončit**. Souhlas platí jen pro ukázané SQL: po každé jeho úpravě znovu.
Souhlas s úkolem, vydáním hry nebo dřívější změnou neplatí.

## 5. Po souhlasu
Nasadit přesně schválené SQL jako migraci. Čtením ověřit definici a práva (`has_function_privilege('anon', …)`).
Při chybě nic neopravovat naslepo: vrátit se ke kroku 4. Soubor v `supabase/` nechat shodný s databází a říct, co je
nasazené a co neověřené. Vydání klienta je zvlášť, skillem `vydat`; databáze jde první.
