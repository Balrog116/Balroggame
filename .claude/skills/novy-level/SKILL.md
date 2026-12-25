---
name: novy-level
description: Založení nového levelu ve hře Balrog na enginu akčních levelů – ujasnění námětu, šablona, registr, server, výzvy, telefon, bot. Použít, když uživatel chce nový level nebo kolo.
---
# Nový level

Hlavní postup je v hlavičce `js/erebor/level-sablona.js` a seznam háčků v hlavičce `js/erebor/engine.js`: přečíst obojí
a držet se toho. Mapa kódu je v `CLAUDE.md`. Tady je jen to, co tam není.

## Před psaním
Ujasnit s uživatelem a počkat na odpověď (na co už odpověděl, se neptat):
- námět a **čím se hraje jinak** než ostatní levely, cíl kola a jeho konec (boss, čas, nekonečný režim),
- odměna (jen skóre a tokeny, nebo i předmět), jaká grafika existuje a jaká chybí,
- kde se otevírá: karta v Levelech, místo na mapě světa.

Vzor pro level bez draka je `js/hlubiny/`, pro level s vlnami a editorem `js/angmar/`.

## Navíc k šabloně
- **Server:** řádek v tabulce `levely` a případná odměna jen přes skill `zmena-databaze`. Bez řádku se skóre neuloží
  (`neznamy_level`).
- **Denní výzva** (`js/ukoly/pravidla.js`): engine sám řeší životy, zranění, dobíjení, oheň a tmu. Počet a rychlost nepřátel
  musí level násobit `pr('pocet')` a `pr('rychlost')` (vzor `js/hlubiny/hlubiny.js`). Zařazení mezi výzvy a úkoly je
  v `supabase/ukoly.sql` – jen když to uživatel chce.
- **Telefon:** ovládání dotykem, čitelnost na výšku i na šířku, žádné přechody ani `shadowBlur` v každém snímku
  (`docs/VYKON_TELEFON.md`).
- **Paměť a stav:** háček `uvolni()` zahodí obrázky; po odchodu nesmí nic zůstat ve stavu `S` ani běžet časovač.
- **Bot:** scénář projde celý level až do výhry i prohry a uloží snímky. Pustit i s `--vyska`.
- **Dokumentace:** řádek do mapy v `CLAUDE.md` a stručný záznam v `docs/POZNAMKY_VYVOJAR.md`.

Nakonec nechat změny projít agentem `kontrola`. Vydání až na pokyn uživatele, skillem `vydat`.
