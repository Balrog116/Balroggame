# Balrog – pokyny pro Clauda

Prohlížečová hra v čistém JS (ES moduly, bez buildu), GitHub Pages. Komunikace s uživatelem **česky**.
Tento soubor je mapa: čti z kódu jen to, co úkol potřebuje (hlavička modulu + grep), ne celé složky.

## Pravidla
- Pushovat rovnou do `main`. Před commitem `git stash; git pull --rebase; git stash pop` (pushuje i jiná session).
- Před každým commitem zvýšit BUILD: `python3 tools/novy_build.py <BUILD>` (formát `RRRRMMDD-NNNN`,
  pokračovat v řadě z `js/config.js`, krok 10). Skript přegeneruje importmapu a modulepreload v `index.html` – ty ručně neupravovat.
- Kontrola: `npx --no-install eslint js` a bot `node --expose-gc testy/bot/bot.mjs --rychle` (poprvé `cd testy/bot && npm install`).
  Jen část: `node --expose-gc testy/bot/bot.mjs erebor angmar --rychle`. Snímky v `testy/vystup/` (necommitovat).
- **Úpravy ověřovat botem, ne čtením souvisejícího kódu**: před změnou `… --rychle --zaklad`, po ní `… --rychle --porovnej`
  (stejné scénáře) → pixelové porovnání snímků; refaktoring má dát 0 rozdílů, jinak prohlédnout snímek v `testy/vystup/`.
- WebP obrázky: `tools/obrazky.js` (volá ho `novy_build.py`) potřebuje `sharp` – poprvé `cd tools && npm install`.
- Testy v prohlížeči (Playwright) nepoužívat. Nemazat, o co uživatel nežádal (PSD soubory v `obrazky/` zůstávají).
- Skilly v `.claude/skills/`: `vydat`, `novy-level`, `zmena-databaze` (na ostrou databázi nic bez souhlasu uživatele); agent `kontrola` jen čte.

## Kde co je
- Telefon na výšku: `js/zaklad/pv.js` (společné rozhraní her: pruh ukazatelů nad mapou 3:4, joystick dole; Moria + Khazad, `body.pv` v css/hra.css; akční levely mají panel nad hrou) · bot `--vyska` to simuluje
- VR brýle na telefon (zkouška): `js/zaklad/vr.js` (hra na zakřivené obrazovce ve dvou půlkách, gyroskop, ovladač; zapíná Nastavení → VR brýle; herní logika beze změny)
- `js/main.js` vstup · `js/config.js` BUILD + CFG · `js/zaklad/stav.js` sdílený stav `S`
- `js/zaklad/` jádro: plátno, grafika, zvuk, video, vstup, menu, pauza, mapa světa, výběr levelů (`levely.js`)
  telefon: `telefon.js` (Wake Lock, vibrace, klávesnice, vzhled ovládání), `zpet.js` (systémové Zpět), `offline.js` + `/sw.js` (offline, instalace),
  `snimky.js` (omezení fps na telefonu, Kvalita), výkon a měření: `docs/VYKON_TELEFON.md`, bot `--vyska`, `--raster`, scénář `okna`
- `js/ucet/` Supabase (`rpc`), účet (nick+PIN), žebříček a ukládání skóre (`zebricek.js`), inventář, předměty/dropy
- `js/moria/` level Moria (vlny, Gandalf) · `js/khazad/` Khazad-dûm (mapa, Durin, editor) · `js/sit/` online/coop
- `js/ukoly/` Úkoly a výzvy: `vyzva.js` (server, hlášky, tituly), `okno.js` (HTML okno), `pravidla.js` (pravidla denní výzvy `pr('…')`,
  `S.vyzva`); definice úkolů, výzev a úspěchů na serveru `supabase/ukoly.sql` · bot `vyzvy vyzvy_vlny vyzvy_akcni staty`
- `js/mesto/` strategické město (HTML vrstva) – viz `docs/STINY_STREDOZEME.md`
- **Registr levelů** `js/zaklad/registr-levelu.js`: jeden seznam pro karty Levelů, mapu světa, záložky žebříčku a bota.
  Akční levely, engine i město se stahují až při vstupu (dynamický `import()`; `spustLevel(id)`), ne při startu.
- **Postava Balroga** (jediný kód kreslení): `js/balrog/` – `postava.js` (`kresliPostavu` = díly, bič, oheň, záře; `kresliKlidne` pro Inventář),
  `kresba.js` (síť biče, díly, aury), `data.js`, `dily.js` (generuje tools/erebor_vrstvy.py), `obrazky.js`. Úprava vzhledu Balroga = jen tato složka;
  levely (engine.js/snimek.js) dodávají jen pózu, Inventář (`js/ucet/inventar-balrog.js`) klidnou pózu.
- **Akční levely** (Erebor, Angmar, budoucí): engine `js/erebor/engine.js` (otevření/zavření, stav `B`/`ES`; seznam háčků
  levelu v hlavičce), `snimek.js` (smyčka, pohyb, kamera, kreslení), `akce.js` (bič, oheň, skok, lano),
  `castice.js` (částice, záře), `souboj.js` (životy, nabíjení, skóre), `hud.js` (ukazatele), drak: `drak.js`
  (kreslení), `drak-ai.js` (AI), `drak-data.js` (útoky – ladění obtížnosti). Level = objekt háčků: `level-erebor.js`,
  `js/angmar/level-angmar.js` (data Angmaru: `js/angmar/data.js`); výchozí háčky `level-zaklad.js` (i `uvolni`).
  **Nový level: zkopírovat `js/erebor/level-sablona.js`** (postup v hlavičce) + řádek v registru + řádek v tabulce
  `levely` na serveru; skóre ukládá společné RPC `ulozit_level` (`submitLevel(id, …)` v `js/ucet/zebricek.js`).
  Hlubiny (Útěk z hlubin, mapa Mlžných hor): `js/hlubiny/` – `hlubiny.js` (trať, zával, nepřátelé, truhly),
  `boj.js`, `cerv.js` (boss), `kresba.js`, data `data.js`; grafika `obrazky/Hlubiny/`.
  Editor Angmaru (klávesa O, TEST): `js/angmar/editor.js`, data levelů na serveru přes `js/erebor/level-mapy.js`.
- **Balrog 3D** (zkouška, kartu vidí jen účet TEST): `js/balrog3d/` – `level.js` (ovládání, pohyb, kamera; ladění `LADENI`), `boj.js` (skřeti a vlny; ladění `VLNY`, `SKRET`), `sin.js` (kreslení síně a skřetů, tvary `modely/sin.json` z `3d/sin/sin.py`), `zare.js` (barevný kouř vybavení podle enchantu), `plamen.js` (chrlení ohně), `mlha.js` (černý závoj kolem Balroga), `rozhrani.js` + `css/balrog3d.css` (vlastní ukazatele, pauza, konec, tlačítka; na dotyku `body.b3d` = hra přes celou obrazovku), `zvuky.js` (vlastní zvuky `zvuky/balrog3d/`, staví je `3d/zvuky/zvuky.py`; zvuky společného souboje přebírá přes `S.zvuky3d`), `model.js` (GLB a WebGL2
  bez knihoven); model `modely/balrog.glb` (asi 20 000 trojúhelníků, barva + záře + reliéf kůže) staví Blender: tvar `3d/balrog/balrog.py`, pak `hra.py` (kostra, pohyby, oheň). Neběží na enginu akčních levelů, ale klávesy, životy, nabíjení, schopnosti a volby pauzy má společné s nimi (`G`, `soubojKrok`, `pauzaPolozky`) – neduplikovat. Bot ho neumí (nemá WebGL).
- `supabase/` SQL (RPC funkce, SECURITY DEFINER, ověření nick+PIN) · `tools/` skripty · `testy/` (README)
- `docs/ARCHITEKTURA.md` architektura · `docs/PLAN_DALSI_KROKY.md` plán optimalizací a budoucích levelů
- `docs/POZNAMKY_VYVOJAR.md` aktuální stav (krátký); stará historie `docs/archiv/POZNAMKY_VYVOJAR_historie.md` – jen grep.
