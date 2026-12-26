# Balrog – poznámky pro vývojáře (aktuální stav)

Krátký přehled toho, co platí **teď** (prosinec 2026). Celá historie změn verze po verzi (v1–v28, Khazad-dûm v2–v9,
refaktoring, optimalizace, město, inventář…) je v **`docs/archiv/POZNAMKY_VYVOJAR_historie.md`**. Ta část je
z velké části zastaralá (např. „celá hra je v `index.html`“, testy přes Playwright), proto ji číst jen přes grep, když se
hledá, proč něco vzniklo. Nové záznamy psát sem, stručně. Až tenhle soubor přeroste ~15 kB, starší přesunout do archivu.

Mapa kódu: `CLAUDE.md` · architektura: `docs/ARCHITEKTURA.md` · plán: `docs/PLAN_DALSI_KROKY.md` ·
město: `docs/STINY_STREDOZEME.md` · Angmar: `docs/ANGMAR_POZNAMKY.md` · grafika Hlubin: `docs/PROMPTY_HLUBINY.md`.

## Hra v kostce
- **Balrog – Durinova zhouba** (autor Patrik Hon), čisté JS ES moduly bez buildu, GitHub Pages
  (https://balrog116.github.io/Balroggame/), PWA (manifest, ikony). Repo `Balrog116/Balroggame`, větev `main`.
- Tok: prolog → menu → mapa Středozemě → místa (Mlžné hory: Moria, Khazad-dûm, Město; Erebor; Angmar) nebo
  menu Hra → Levely (karty levelů, `js/zaklad/levely.js`).
- Levely:
  - **Moria** (`js/moria/`) – vlny 1–10 a Gandalf, pak nekonečný boj; hodnoty v `hodnoty.json`.
  - **Khazad-dûm** (`js/khazad/`) – bránění mithrilu, perspektivní mapa, Durin, editor mapy (účet TEST).
  - **Erebor** (`js/erebor/`) – akční level s drakem; **Angmar** (`js/angmar/`) – akty, chodníky, vlny, editor (O).
  - **Stíny Středozemě** (`js/mesto/`) – strategické město (HTML vrstva), suroviny, armáda, výpravy, mapa říší.
  - **Balrog 3D** (`js/balrog3d/`) – síň v Morii ve 3D, 5 vln skřetů, životy, kombo, skóre a konec kola; ovládání, ukazatele a schopnosti stejné jako v Ereboru a Angmaru podle vylepšení a vybavení účtu, záře podle enchantu; jen účet TEST, rekord jen v prohlížeči (skóre, tokeny a dropy na server zatím ne). Vzorce dobíjení a sérií jsou společné s Ereborem v `js/ucet/staty-boje.js`.
    V registru má `samo` (vlastní otevření místo enginu) a `jenTest` (karta jen pro TEST). Časy skoku v `level.js` (SKOK) musí
    sedět s `3d/balrog/hra.py`.
- Online/coop: `js/sit/` (místnosti, seznam her, až 4 hráči), místní hra 2–4 hráčů (klávesnice + ovladače).

## Účet, postup, předměty
- Účet = nick + 4místný PIN (bcrypt na serveru). Žádné Supabase Auth – každá RPC ověřuje nick+PIN uvnitř.
- Skóre → tokeny = XP. Dovednostní body z úrovně: každé vylepšení (schopnosti i trvalá) stojí 1 bod, `body_reset`.
- Inventář (`js/ucet/inventar.js`): sloty (prsten, křídla, bič…), enchant svitky (+1…+11, může rupnout), aura
  enchantu (`js/zaklad/aura.js`) se kreslí i ve hrách. Prsteny: Durinův (+10 % produkce města), Gandalfův (+20 %),
  každý enchant nasazeného prstenu +3 %.
- Žebříček (`js/ucet/zebricek.js`): záložky `BLOCS` v `js/ucet/ucet.js`; ukládání přes `ulozSkore` / `submitLevel`.

- **Úkoly a výzvy** (`js/ukoly/`, menu Hra → Úkoly a výzvy, `supabase/ukoly.sql`): 3 denní + 2 týdenní úkoly, denní výzva
  se zvláštním pravidlem a vlastním pořadím, 40 úspěchů, tituly, síň slávy. Postup se počítá na serveru ze záznamů `skore`
  (klient nic nehlásí), odměny = jen tokeny a svitky, vyplácí je `ukoly_vyhodnot` při každém `ukoly_stav`. Každý den po–ne aspoň
  1 denní úkol nebo výzva → 1× Blessed Enchant za týden. Texty, cíle, odměny i pořadí výzev se mění jen v `ukoly_def` /
  `uspechy_def` na serveru (bez nového BUILD); pravidla výzev v `js/ukoly/pravidla.js` (`pr('…')`, `S.vyzva`). Ve výzvě hraje
  každý se svým vylepšením a předměty; její záznam ve `skore` je `skryty` (nejde do běžného žebříčku).
- Poškození a Obrana z Inventáře platí ve všech levelech (bot: scénář `staty`).

## Supabase
- Projekt `uwgeroezmjgmvwkcynej` (eu-west-1). Claude mění DB přes Supabase konektor (migrace v `list_migrations`).
  Zdroj pravdy je databáze; `supabase/*.sql` jsou přehledné kopie.
- Hlavní tabulky: `hraci` (zamčená, jen přes RPC), `skore` (anon jen čte; RLS skrývá `skryty`), `mesto*`,
  `predmety`/inventář, `level_mapy` (data editorů levelů, zapisuje jen TEST).
- Funkce: SECURITY DEFINER, `execute` jen `anon`. Lint „anon může spouštět security definer“ a „RLS bez policy“ je záměr.
- Testovací účet `TEST` (PIN jen v konverzaci, ne v repu): vše na maximu, `skryty = true` (v žebříčku není),
  jen on vidí editory (mapa Khazad-dûmu, hranice říší, Angmar).

## Postup práce
- Pravidla commitů, BUILD a kontroly jsou v `CLAUDE.md`. Testy prohlížečem (Playwright) se nepoužívají.
- **Ověřování botem** (`testy/bot/`, Node + `@napi-rs/canvas`, virtuální čas, seedovaná náhoda):
  - `node --expose-gc testy/bot/bot.mjs --rychle` – všechny scénáře, snímky v `testy/vystup/`.
  - Před úpravou `--zaklad`, po úpravě `--porovnej` (stejné scénáře ve stejném pořadí) → pixelové porovnání
    snímků. Refaktoring má dát 0 rozdílů; místo čtení souvisejícího kódu stačí bot.
- Automatická aktualizace (`js/zaklad/aktualizace.js`): hra se sama přenačte při novém BUILD, ale jen na titulce
  nebo po konci kola (nikdy uprostřed hry, v pauze, síťové hře ani v Khazad-dûmu/Ereboru).

## Grafika a zvuk
- Obrázky: originály v `obrazky/<oblast>/`, WebP kopie v `obrazky/web/` z `tools/obrazky.js` (sharp; volá ho
  `novy_build.py`, převádí jen změněné, otisky v `js/zaklad/obrazky-web.js`). Bez WebP se stáhne originál.
- PSD zdroje (`obrazky/Balrog_hd_vrstvy/balrog_hd.psd`, `obrazky/Drak/drak.psd`) zůstávají v repu.
- Zvuky `zvuky/{hudba,efekty}`; hudba levelů se stahuje až při potřebě (`nactiZvuk`). Chybějící soubory hra přeskočí
  (syntetická náhrada). Hudba města je komerční soundtrack (Lineage II) – pozor při zveřejnění.
- Videa `videa/{spolecne,moria,khazad}` v H.264 s `faststart` (HEVC Firefox nepřehraje).
- ElevenLabs (zvuky, hlasy): šetřit kredity.

## Známé dluhy a otevřené věci
- Tokeny se přičítají i za nedohranou hru (lze „farmit“) – zatím záměr.
- Úkoly a výzvy: vzhled okna (HTML) neověřen v prohlížeči; obtížnost cílů výzev je odhad ze statistik – doladit v `ukoly_def`.
- Nevyzkoušeno na reálném zařízení: iPhone appka na ploše (videa), vibrace ovladače.
- Další kroky: `docs/PLAN_DALSI_KROKY.md` (zbývající velké soubory, sdílení nepřátel, přejmenování `G.angmar`).
- Záložka Středozem města se v Node testu (`mesto_porovnani`) zasekne – v prohlížeči funguje; netestováno botem.

## Novější změny
- 12/2026: Erebor rozdělen na engine akčních levelů (`js/erebor/engine.js`) + levely jako objekty háčků
  (`level-erebor.js`, `level-angmar.js`, šablona `level-sablona.js`). Editor Angmaru (O, TEST) s ukládáním na server
  (`level_mapy`). Jednotné ukládání skóre `ulozSkore`. Bot v `testy/bot/`. Prompty grafiky Hlubin.
- 12/2026 (2): jeden registr levelů (`js/zaklad/registr-levelu.js`) a načítání Ereboru, Angmaru a města až při
  vstupu; společné RPC `ulozit_level` (tabulka `levely`); částice bez `splice`, předkreslené záře; uvolnění paměti
  po odchodu z levelu (háček `uvolni`); rozdělení `engine.js`, `souboj.js`, `mesto.js`, `inventar.js`; data
  Angmaru a draka mimo logiku; WebP přes `sharp` v `tools/`. Ověřeno botem (`--porovnej`): Moria, Khazad-dûm,
  mapa, inventář pixelově shodné; akční levely liší se jen o ≤ 5/255 (záře ze sprajtů); město porovnáním DOM.
- 12/2026 (4): nový level **Hlubiny – Útěk z hlubin** (`js/hlubiny/`, místo na mapě Mlžných hor + karta v Levelech,
  žebříček `hlubiny`): zával za Balrogem, láva, valící se balvany, brány k rozbití, truhly s výběrem 1 ze 3
  vylepšení (klávesy 1–3 / klik – nové obecné háčky enginu `klavesa`, `klik`), boss lávový červ. Režim „Pád do
  hlubin“ čeká na grafiku. Prompty nepřátel Angmaru: `docs/PROMPTY_ANGMAR_NEPRATELE.md`.
- 12/2026 (5): joystick a tlačítka schopností řídí třída `body.ovl` (`zaklad/smycka.js`) – jen při skutečném hraní,
  ne v menu/oknech/na konci kola; akční levely přes `S.ereborHraje` a nový háček `menu()`. Návrhy pro telefon:
  `docs/NAVRHY_MOBIL.md`.
- 12/2026 (6): telefon podle `docs/NAVRHY_MOBIL.md` (bod 9): plovoucí joystick (`vstup-dotyk.js`), pauza akčních levelů
  (`ES.pauza`, ⏸ / systémové Zpět / zamknutí telefonu), systémové Zpět = Esc (`zaklad/zpet.js`), užší okna na výšku
  zvětšená (`S.vk` 1,45), Wake Lock + vibrace + vzhled ovládání (`zaklad/telefon.js`), Nastavení: Grafika, Joystick
  vlevo/vpravo, velikost tlačítek; service worker `sw.js` + instalace (`zaklad/offline.js`); široké telefony na šířku:
  obraz k okraji, joystick v pásu vedle.
- 12/2026 (3): rozděleny i zbylé velké soubory (engine → `akce.js` + `snimek.js`, Moria, Khazad-dûm, Angmar,
  vstup, inventář, HUD souboje); žádný soubor v `js/` nad 570 ř. Ověřeno botem (`--porovnej`).
- 12/2026 (7): výkon a baterie na telefonu – `docs/VYKON_TELEFON.md` (měření, čísla před/po). Plátno podle displeje,
  Nastavení → Kvalita, omezení snímků na dotyku (`zaklad/snimky.js`: menu 30 fps, hra max ~100 fps, pod městem nic),
  `ctx.filter` → `fimg`, aura ze spritů, síť Balroga bez save/restore, ořez mimo kameru. Bot: `--vyska`
  (390×844, dpr 3), `--raster`, tabulka času snímku, scénář `okna` (klepnutí na Zpět/Pokračovat ve všech oknech).
  Opraveno Zpět ve Skinech na výšku.
- 12/2026 (8): kreslení postavy Balroga zrychleno bez změny vzhledu (bot pixelově shodný i s enchanty +4/+9/+10/+11):
  síť biče jednou za pózu, pomocné plátno záře biče jen roste, váhy záře křídel jednou, obrázky dílů se po startu
  menu stáhnou a dekódují. Postup ověření s enchanty: `docs/ARCHITEKTURA.md` (Načítání a výkon). Bot: `Date.now()`
  začíná na celé hodině (blikání ukazatelů podle času je v každém běhu stejné – dřív náhodné rozdíly v HUD).
