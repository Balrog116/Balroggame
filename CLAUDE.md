# Balrog – pokyny pro Clauda

Prohlížečová hra v čistém JS (ES moduly, bez buildu), GitHub Pages. Komunikace s uživatelem **česky**.
Tento soubor je mapa: čti z kódu jen to, co úkol potřebuje (hlavička modulu + grep), ne celé složky.

## Pravidla
- Pushovat rovnou do `main`. Před commitem `git stash; git pull --rebase; git stash pop` (pushuje i jiná session).
- Před každým commitem zvýšit BUILD: `python3 tools/novy_build.py <BUILD>` (formát `RRRRMMDD-NNNN`,
  pokračovat v řadě z `js/config.js`, krok 10). Skript přegeneruje importmapu a modulepreload v `index.html` – ty ručně neupravovat.
- Kontrola: `npx --no-install eslint js` a bot `node --expose-gc testy/bot/bot.mjs --rychle` (poprvé `cd testy/bot && npm install`).
  Jen část: `node --expose-gc testy/bot/bot.mjs erebor angmar --rychle`. Snímky v `testy/vystup/` (necommitovat).
- Testy v prohlížeči (Playwright) nepoužívat. Nemazat, o co uživatel nežádal (PSD soubory v `obrazky/` zůstávají).

## Kde co je
- `js/main.js` vstup · `js/config.js` BUILD + CFG · `js/zaklad/stav.js` sdílený stav `S`
- `js/zaklad/` jádro: plátno, grafika, zvuk, video, vstup, menu, pauza, mapa světa, výběr levelů (`levely.js`)
- `js/ucet/` Supabase (`rpc`), účet (nick+PIN), žebříček a ukládání skóre (`zebricek.js`), inventář, předměty/dropy
- `js/moria/` level Moria (vlny, Gandalf) · `js/khazad/` Khazad-dûm (mapa, Durin, editor) · `js/sit/` online/coop
- `js/mesto/` strategické město (HTML vrstva) – viz `docs/STINY_STREDOZEME.md`
- **Akční levely** (Erebor, Angmar, budoucí): engine `js/erebor/engine.js` (Balrog, ovládání, částice, kamera;
  seznam háčků levelu v hlavičce), `js/erebor/souboj.js` (životy, nabíjení, skóre, HUD; zatím i AI draka),
  level = objekt háčků: `level-erebor.js`, `js/angmar/level-angmar.js`; výchozí háčky `level-zaklad.js`;
  **nový level: zkopírovat `js/erebor/level-sablona.js`** (postup v její hlavičce), otevřít `otevriLevel(…)`.
  Editor Angmaru (klávesa O, TEST): `js/angmar/editor.js`, data levelů na serveru přes `js/erebor/level-mapy.js`.
- `supabase/` SQL (RPC funkce, SECURITY DEFINER, ověření nick+PIN) · `tools/` skripty · `testy/` (README)
- `docs/ARCHITEKTURA.md` architektura · `docs/PLAN_DALSI_KROKY.md` plán optimalizací a budoucích levelů
- `docs/POZNAMKY_VYVOJAR.md` je dlouhá historie (~100 kB) – číst jen hledanou část (grep), ne celou.
