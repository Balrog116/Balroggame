# Balrog – poznámky pro vývojáře

Stav k 3. 12. 2026. Hra: **Balrog – Durinova zhouba** (autor Patrik Hon). Interní poznámky, žádná tajemství (klíč Supabase `sb_publishable_…` je veřejný a je i v `index.html`).

## 1. Kde co je

| Co | Kde |
|---|---|
| Hra (celý kód) | `index.html` – jeden soubor, canvas + JS, ~67 kB |
| Hostování | GitHub Pages: https://balrog116.github.io/Balroggame/ |
| Repozitář | `Balrog116/Balroggame`, větev `main` (Claude pushuje rovnou do `main`, bez pull requestů) |
| PWA | `manifest.webmanifest`, `ikona-192.png`, `ikona-512.png`, apple meta tagy v `index.html` |
| Obrázky | `obrazky/` (balrog, gandalf, skret, skurut, troll, vybuch, pozadi, nazev) |
| Videa | `videa/` (uvod, boss, vyhra, youshallnotpass – mp4, H.264) |
| Zvuky | `zvuky/` (hudba, hudba_boss, plivani_ohne, prolog, …; seznam názvů v `zvuky/CO_SEM_PATRI.txt`; menu hudba = `hudba_menu.mp3` – Lothlórien Theme, hraje ve smyčce po prokliknutí úvodu, dokud hráč nevybere úroveň) |
| SQL | `supabase_ucty.sql`, `supabase_obchod.sql`, `supabase_vlna.sql`, `supabase_zabiti.sql` |
| Příběh pro hráče | `pribeh.html` (veřejná stránka) |
| Návod | `NAVOD.txt` – návod pro hráče, aktualizovaný 3. 12. 2026 |

Chybějící soubory (zvuky, videa) hra přeskočí: zvuky nahradí syntetizátor, videa se nepřehrají.

## 2. Architektura hry

- Smyčka `loop(now)` přes `requestAnimationFrame`, `dt` v „snímcích při 60 fps“ (max 2.5), `hitStop` zastavuje logiku.
- Rozlišení `H=800`, `W=1200` (v celé obrazovce 1422, poměr 16:9). `W` je `let`.
- Stavy: `title`, `prolog`, `video`, `play`, `over`, `win`. Příznaky: `paused`, `launched`, překryvy `boardOpen`, `helpOpen`, `shopOpen`, `setOpen`, `nickOpen`.
- Vstupy: klávesnice (`keys`), myš (pointer události), gamepad (`pollPad()`, standardní mapování), dotyk: virtuální joystick vlevo dole (`#joy`, `joyX/joyY`, vrací ho `inputDir()`) a sloupec tlačítek po pravém boku (`#btns`: 🔥, 💨 skok, 🤏 zmenšení, ➰ bič; zobrazení a kruhový cooldown řídí `syncAbilBtns()`). Na dotyku se nekreslí spodní levý HUD (lišty schopností).
- Zvuk: WebAudio buffery (`fetch` + `decodeAudioData`, `playBuf`), na `file://` záložní HTMLAudio. Zvuk se odemyká prvním dotykem/klávesou (`unlockAudio`). Pauza uspí `AudioContext`.
- Video: `<video id="vid" playsinline webkit-playsinline>`, `playVideo(name, done, once)` s událostmi a 15 s timeoutem, přeskočitelné. (Oprava pro iPhone „aplikace na ploše“ je nasazená, **ale nevyzkoušená na reálném iPhonu**.)

### Průběh spuštění
Prolog (po prvním ťuknutí/klávese, jen jednou za spuštění aplikace) → menu → Hrát → video „úvod“ (jen jednou za spuštění) → vlna 1.

### Hra
- Vlny 1–10, vlna 11 = Gandalf (`BOSSW=11`, 8 životů). `wcfg(w)` dává počty, rychlost, interval, šanci na trolla. Skuruti (střelci) od vlny 5.
- Body: skřet 1, troll 5, skurut 10, Gandalf 100 × násobek combo (až ×8). Combo zkracuje dobití ohně. Skřet, který proběhne, combo zruší.
- Oheň (mezerník / A / 🔥): ~2 s kužel, `FCD` dobití (základ 480 snímků), `FL` délka (základ 150 px, na max stupni obchodu 333 px; rychlost částic ohně se škáluje s `FL`, automatické míření bere cíle do `FL+120`).
- Zkrácení dobití ohně za zabití (`refundFire`): podíl z aktuálního dobití `FCD` – skřet 6 %, troll 19 %, skurut 25 %, combo bonus nejvýš ×1.75, a s každým stupněm vylepšení „Rychlejší oheň“ o 10 % slabší (na max stupni polovina). Dvě zabití skřetů tak na max stupni vrátí cca 11 % dobití.
- Skok (Shift / B / dvojité ťuknutí): `dashT=7`, cooldown `DCDV()` = 70 snímků, nezranitelný.
- Zmenšení (Q / △ / 🤏): 3 s (`SHR_T=180`), `300*(1-.1*stupeň)` px, pak 10 s pauza.
- Bič (E / □ / ➰): 2 s (`WHIP_T=120`), pauza `whipCDV()` = 12 s, každý stupeň od 2. ji zkrátí o 2 s. Dosah `WHIP_R` = 150 px od středu Balroga (škáluje se s velikostí Balroga). Nepřítel padne, jakmile se jeho **první neprůhledný pixel** dotkne dosahu (`whipTouch`: maska 40×40 z alfa kanálu obrázku nepřítele, odzrcadlená podle směru; na `file://` kde nejde číst pixely se použije obdélník). Pořád sahá dál než hitbox (~87 px), takže bič nesebere život. Gandalfa zraní o 1.
- Všechny tři schopnosti jsou zamčené, dokud je hráč nekoupí (stupeň ≥ 1).

## 3. Účty, tokeny, obchod

- Účet = nick (1–16 znaků, nezávisle na velikosti písmen) + 4místný PIN. První přihlášení s novým nickem účet **vytvoří**, další vyžadují stejný PIN. Přihlášení uloženo v `localStorage` (`balrog_acct`). Při nedostupném serveru lze druhým klikem hrát „bez ukládání“.
- Skóre z každé hry se po jejím konci (i po odchodu z pauzy do menu) přičte jako **tokeny** (`ulozit_skore`).
- Obchod (`drawShop`, `buyUpg`): sekce Extra život (jen na 1 hru, max 3), Trvalá vylepšení, Schopnosti. Ceny jsou na serveru, klient má stejnou tabulku jen pro zobrazení (`UPG[].pr`).

| id | Název | Stupně | Ceny |
|---|---|---|---|
| `zivot` | Extra život (1 hra) | 3 | 1000 / 2500 / 5000 |
| `rychlost` | Rychlost +5 % | 5 | 1000 / 1500 / 2500 / 3500 / 5000 |
| `ohen` | Dobití ohně −8 % | 5 | 1000 / 1500 / 2500 / 3500 / 5000 |
| `dosah` | Dosah ohně 150 → 333 px (+~37 px za stupeň) | 5 | 1000 / 1500 / 2500 / 3500 / 5000 |
| `dash` | Skok (odemčení; další −10 % cooldown) | 5 | 500 / 1500 / 2500 / 3500 / 5000 |
| `mensi` | Zmenšení (nejsilnější, proto drahé) | 5 | 500 / 4000 / 15000 / 60000 / 250000 |
| `bic` | Bič | 3 | 500 / 3000 / 5000 |

- Extra životy: při startu hry klient zavolá `zacit_hru`, která `zivot` v databázi vynuluje (záměrně, aby peníze stále „žraly“).
- Žebříček: top 10 podle skóre; nedokončené hry: jen nejlepší skóre na nick, každá dokončená hra má vždy vlastní řádek (načítá se 500 řádků a skládá se na klientu); sloupce Skóre, Vlna, Zabití (skřet 1 + troll 3 + skurut 5, Gandalf se nepočítá; součet se skládá až při zobrazení ze tří uložených počtů), Dokončil ANO/NE. Starší záznamy mají u zabití „–“.

## 4. Supabase

Projekt `uwgeroezmjgmvwkcynej` (region eu-west-1, „Balrog116's Project“). Claude je připojený přes Supabase konektor a mění databázi přímo (migrace jsou vidět v `list_migrations`).

**Tabulky** (obě mají zapnuté RLS)
- `skore` – `id`, `nick`, `skore`, `dokonceno`, `vlna`, `zabito_skret`, `zabito_troll`, `zabito_skurut`, `created_at`. Anonymní uživatel smí jen **číst**; zapisuje se jen přes funkci.
- `hraci` – `nick` (PK, unikátní i bez ohledu na velikost písmen), `pin_hash` (bcrypt, `pgcrypto` ve schématu `extensions`), `tokeny`, `vylepseni` (jsonb), `skin`, `her` (počet her se skóre nad 100; zatím jen zapisovaný, ve hře se nezobrazuje), `vytvoreno`. Pro anonymního uživatele zamčená úplně.

**Funkce** (security definer, `execute` jen pro `anon`, ověřují nick + PIN)
- `prihlas(p_nick, p_pin)` – přihlásí nebo vytvoří účet, vrací tokeny a vylepšení.
- `ulozit_skore(p_nick, p_pin, p_skore, p_dokonceno, p_vlna, p_skret, p_troll, p_skurut)` – uloží záznam, přičte tokeny a **zvýší `her`, jen když je skóre nad 100** (hry do 100 bodů se jako hry nepočítají).
- `koupit(p_nick, p_pin, p_id)` – kontroluje cenu, maximum a tokeny.
- `zacit_hru(p_nick, p_pin)` – volá se při startu hry, jen když má hráč koupené extra životy; vynuluje je.

Bezpečnostní lint hlásí „anon může spouštět security definer funkce“ a „hraci má RLS bez policy“ – obojí je záměr (bez přihlášení přes Supabase Auth se ověřuje PINem uvnitř funkcí).

Zdroj pravdy je **databáze** a její migrace; `.sql` soubory v repu jsou přehledná kopie (u `supabase_zabiti.sql` je plná definice jen v migraci).

### Testovací účet
Nick `TEST` (PIN je v konverzaci s Claudem, v repu záměrně není), všechna vylepšení na maximu, v tabulce `hraci` má `skryty = true`. Jeho záznamy ve `skore` mají také `skryty = true` a RLS politika `cist` je anonymnímu uživateli nevrací, takže v žebříčku nikdy není (ověřeno). `zacit_hru` mu extra životy nemaže. Další skrytý účet = nastavit `hraci.skryty = true`.

## 5. Postup práce a testování

- Úpravy se dělají v `index.html` a rovnou se pushují do `main`; GitHub Pages se aktualizují za pár minut. PWA/iPhone může držet starou verzi v cache (zavřít a znovu otevřít aplikaci).
- Test bez prohlížeče uživatele: Playwright (headless Chromium) proti lokálnímu `python3 -m http.server`, volání Supabase se v testech mockují (`route('**/*.supabase.co/**')`). Syntaxe: vytáhnout `<script>` a `node --check`.
- Headless Chromium nepřehraje H.264 mp4, takže videa se tam testují jen po timeout.
- Dosud jen mockované nebo ručně ověřené věci: reálný nákup v obchodě na živé DB, iPhone aplikace na ploše (videa), vibrace ovladače, dotykové ovládání schopností.

## 6. Známé dluhy

- Tokeny se přičítají i za nedohranou hru a odchod z pauzy – lze „farmit“ krátkými hrami; zatím záměr.
- Hráči bez schopnosti skoku ho teď nemají (od zavedení nákupu); případný dárek 500 tokenů zatím nepřidán.
- Offline hra bez ukládání umožňuje zadat libovolný nick (jen pro sebe, na serveru se nic neukládá).

## 7. Plán (viz `pribeh.html`) a otevřené otázky

Dohodnuté pořadí: **menu a účty (hotovo) → obchod (hotovo) → levely a pozadí → lokální hra dvou → příběh a další nepřátelé → online duo na dvou telefonech.**

1. **Levely:** L1 = vlny 1–5, L2 = vlny 6–10, L3 = Gandalf. Každý má vlastní pozadí (dodá Patrik, 16:9: `pozadi1–3`). Dokončení levelu změní skóre na tokeny, nižší levely lze opakovat kvůli tokenům. **Otevřeno:** co se stane při neúspěchu – varianta A (přijdeš o všechna vylepšení) nebo B (doporučeno: přijdeš jen o tokeny z té hry).
2. **Hra dvou lokálně:** každý hráč jiný skin (žádné duplicity na jedné obrazovce), vlastní skóre a životy, oživení stoupnutím na hrob partnera ~2 s (dá 1 život), srážka hráčů stojí oba život (krátká nezranitelnost), ovládání WASD + mezerník + Shift vs. šipky + Enter + pravý Shift, dva ovladače nebo ovladač + klávesnice.
3. **Menu hudba:** hotovo – `hudba_menu.mp3` (Lothlórien Theme, BUILD 20261205-3780).
4. **Příběh:** kapitoly, mapa Středozemě, nepřátelé s rozdílnými slabinami (Strážce, jeskynní troll, vargové, enti hoří, Shelob – pavučiny hoří, Smaug – imunní vůči ohni, Nazgûl ve vzduchu, tajný level Tom Bombadil). **Otevřeno:** kdo nebo co je „Odula“ (Patrik zmínil, upřesnit); jméno Balroga před „Durinovou zhoubou“.
5. **Online duo:** místnosti přes kód, poslední fáze.

- Fullscreen: `toggleFS()` zkouší `requestFullscreen` znovu při dalším `pointerup`/`click`/`keydown` (na dotyku `pointerdown` není platné gesto); iPhone Safari API nemá → okno `#iosfs` s návodem „Přidat na plochu“ (standalone běží bez lišt). Zvuk: `setMute` → `applyMuteNow()` ztlumí hned i v pauze.
- Aktualizace: `BUILD` v index.html (před každým pushem změnit, např. datum-čas); hra si každých 5 min a při návratu do popředí stáhne `index.html` bez cache, a když se BUILD liší, sama se načte znovu (jen v menu/pauze, max 1× na verzi). Nutné pro appku na ploše iPhonu. iPhone Safari: `body.fsios` = stránka je delší než okno, hráč přejede prstem nahoru a lišta se zmenší.
- Rozlišení v fullscreenu/appce na ploše: `fitFS()` přizpůsobí šířku herního plátna poměru stran obrazovky (1.5–2.2, výška vždy 800), respektuje safe-area (`#safe`) a při otočení se přepočítá; v standalone režimu se zapne automaticky.
- Dva hráči (lokálně): globální proměnné hráče (seznam `K` v `savePl/loadPl`: balrog, acct, UP, lives, score, combo, flame, dash/shrink/whip časovače…) se přepínají funkcí `asP(i,fn)`; vždy platí, že v klidu jsou v globálech data hráče 1 a `PL[1]` drží hráče 2. `eachP(fn)` projde živé hráče (fn vrátí `true` = přeruš), `eachAll` všechny. Nepřátelé/Gandalf mířící na hráče používají `nearB(x,y)` (nejbližší živý Balrog). Hráč 2 se loguje přes `askNick(cb,1)` (jeho PIN se neukládá do localStorage). Skóre se ukládá hned po smrti hráče, `endAll()` uloží ostatní na konci hry. HUD v coopu: `hudC/hudP`. Klávesy: P1 WASD/Mezerník/L-Shift/Q/E, P2 šipky/Enter/R-Shift/Čárka/Tečka; ovladač a dotyk ovládají jen hráče 1. Zatím neladěno: obtížnost pro dva (stejný počet nepřátel jako pro jednoho), druhá postava je jen barevně odlišená jmenovkou.
- Skiny: `SKINS[]` [0 klasik, 1 prémiový = `obrazky/balrog2.png` (vystřižený z JPEG) s modrým plamenem a bičem, 2 hráč 2 = klasický obrázek s `hue-rotate(200deg)`]. `skin()` vrací prémiový jen pro jednoho hráče na účtu s `dokoncil=true` (sloupec `hraci.dokoncil`, nastaví ho `ulozit_skore` při dokončené hře, vrací ho `prihlas`; zpětně doplněno z tabulky skóre a pro TEST). Volba skinu: Nastavení → Skin (localStorage `balrog_skin`). Oživení: po smrti `deadT=180` (3 s, jen v coopu), `drawCorpse`, přeživší zmáčkne oheň+bič do 300 ms (`reviveKey`, ověřuje překryv hitboxů a nabité cooldowny, oba se spotřebují); po vypršení `gone=true` a skóre se uloží (dřív ne, jinak by se po oživení uložilo dvakrát).
- Srážka hráčů v coopu: `bump(dt)` – když jsou středy Balrogů blíž než 100 px, rozdělí je (min. vzdálenost 100) a odrazí (`kx,ky`, utlumí se ×.85/snímek, cooldown 22 snímků, každý ztratí život přes `hurt()`, tj. s nesmrtelností po zásahu max 1× za ~100 snímků); při skoku (dash) se jeden druhým proletí.
- Spodní lišty schopností: `drawBars()` (pevné sloty: oheň oranžová, bič žlutá, skok modrá, zmenšení fialová; hráč 2 zrcadlově podle svislé osy); stejná funkce je i pro jednoho hráče.
- Konec vlny: unikající skřeti zrychlí ×1.4 (`finishWave`, dřív ×2), aby nerozbíjeli kombo.

## Online hra pro 2 hráče (kód)
- Menu „2 hráči“ → Lokálně / Hostovat online / Připojit se kódem. Hostitel dostane 5znakový kód, druhý ho zadá.
- Přenos: Supabase Realtime (broadcast kanál `balrog-<KÓD>`, bez databáze). Hostitel počítá celou hru, host jen posílá vstupy a kreslí snímky (~15×/s).
- Skóre hosta ukládá jeho vlastní prohlížeč na jeho účet; hostitelova hra skóre hosta neukládá.
- Online se pauza nepoužívá; Esc 2× rychle = opustit hru.
- Nezkoušeno na skutečném Realtime serveru (jen simulace) – je potřeba test ze dvou zařízení.
- Modré kuličky (výfuk) mají oba modří Balrogové.

## Plán: hra pro 4 hráče – barvy Balrogů
Originál zlatá (oranžová) · modrá · zelená · červená. Zatím existují zlatý a modrý (hráč 2 / prémiový skin); zelený a červený se přidají (hue-rotate nebo vlastní obrázky) spolu s režimem pro 4 hráče.

## Plamen
Plamen vychází z tlamy (~24 px široké místo) a postupně se rozšiřuje; modří Balrogové mají modrý plamen i kužel.

## Režim pro 4 hráče (online)
- Menu „Více hráčů“ → Hostovat online: lobby s kódem, hostitel + až 3 hosté, hostitel spouští tlačítkem / Enterem. Lokálně zůstává pro 2 hráče na jedné klávesnici.
- Barvy: zlatý (originál), modrý, zelený (hue-rotate 95°), červený (hue-rotate −28° + saturace). Každá barva má vlastní plamen, bič, jiskry a záři (PALS v kódu).
- Při 3–4 hráčích je měřítko postav 0,5 (při 2 hráčích 0,6). Přenos je řidší (20–25×/s), kvůli limitu zpráv Supabase Realtime.
- Nepřipojí se hráč, když hra už běží nebo je plno (4).

## Místní hra pro 2–4 (klávesnice + ovladače)
- Menu „Více hráčů“ → Lokálně: lobby. K = klávesnice zapnout/vypnout (2 hráči: WASD + šipky), ovladače se přidávají libovolným tlačítkem, Start na ovladači / Enter spouští. Max 4 zařízení.
- Hráč 1 = přihlášený účet, ostatní jsou hosté (bez ukládání), klik na řádek = přihlášení nickem+PINem.
- Kód: `LOC` (lobby, zařízení), `locPoll` (ovladače), `locKey` (klávesy), `inputDir`/`fireKey` čtou zařízení podle slotu.

## Profil a Vzhled (menu)
- Profil: Účet / Vzhled / Barva / Zpět. Barva (zlatá, modrá, zelená, červená) platí i pro hru jednoho hráče i pro více hráčů.
- Vzhled: obrazovka se dvěma velkými ikonami skinů (výchozí a modrý prémiový z originální hry). Zamčený prémiový je zešedlý se zámkem do dokončení hry.
- Nastavení: hlasitost hudby/efektů, vibrace ovladače, otřesy obrazovky, FPS, celá obrazovka.

## Seznam otevřených her (bez kódu)
- Host (Hostovat online) každých 1,5 s vysílá `adv` na veřejný Realtime kanál `balrog-lobby`, po startu/zrušení pošle `gone`. „Připojit se“ otevře seznam her (platnost záznamu 5 s), klik/Enter = připojení. Kód zůstává jako záloha („Zadat kód“).

## Společný oheň (multiplayer)
- Všichni živí hráči (min. 2) stisknou připravený oheň do 0,5 s od sebe → zabijí se všichni nepřátelé na mapě, Gandalf ztratí 1 život, ohně se spotřebují, sdílený cooldown 30 s (`teamCD`, `teamFire`, `teamBlast`; online posílá hostitel událost `tf`).
- Skuruti po konci vlny nemizí, zůstávají a střílí, dokud je hráči nezničí (i do další vlny).

## Mapa
- Menu → Mapa: `obrazky/mapa.jpg` (Středozem 1920×1080), lokace dungeonů v poli `MAPLOC` (x, y jako podíl šířky/výšky obrázku). Zatím: Khazad-dûm (Moria) pod Mlžnými horami.

## Khazad-dûm – velká mapa s perspektivou (zkušební verze)
- Mapa → klik na značku Khazad-dûm (nebo Enter) → `exOpen()`. Svět 4600×2588 (cca 10× plocha obrazovky) z `obrazky/khazad.jpg`, kamera plynule sleduje Balroga, měřítko postav podle výšky na mapě (`exK(y)`: nahoře ~16 %, dole 100 %), skok Shift/Mezerník, vzadu pobíhají zástupní skřeti. Zatím volný pohyb po celé mapě; další krok: maska cest (kam se dá chodit) a přelétávání mezi cestami.

### Khazad-dûm – souboj s trpaslíky (v2)
- Chůze jen po cestách: polygony `EXP` (souřadnice v obrázku 1672×941) se rastrují do masky 418×235 (`exMask`), `exWalk(x,y)`. Klávesa G v mapě zobrazí zelené hranice cest a červené spawn body (`EXS`: schody vlevo, schody vpravo, most vlevo, brána dole, horní mosty).
- Trpaslíci (`obrazky/trpaslik.png`, výška 115·k) chodí po cestách k Balrogovi (BFS pole `exFlow`), útočí na blízko, perspektiva `exK(y)`. Balrog: Mezerník oheň (míří na nejbližšího), E bič (kruh), Q zmenšení, Shift skok (přeletí propast a dopadne na nejbližší cestu). 5 životů, Enter = znovu po smrti.

## Khazad-dûm v3 – nová mapa (khazad2.jpg)
- Cesty se už nekreslí jako polygony, ale jako **silnice**: pole `EXR` = polyline bodů `[x,y,šířka]` v souřadnicích obrázku 1672×941; kreslí se kruhy v bodech + čtyřúhelníky mezi nimi (zaoblené, bez rohů, kde by se Balrog zasekl). `EXBL` = neprůchozí elipsy (krystal mithrilu). `EXS` = 9 spawnů trpaslíků (konce tunelů).
- Úprava: změň čísla v `EXR`/`EXS` (klávesa G ve hře ukáže hranice). Zdroj + generátor schématu: build/roads2.py, build/schema2.py.

## Khazad-dûm v4 – cesty podle ručně namalované masky
- Uživatel přemaloval schéma (zelená = cesty, červené čáry/křížek = zákaz). Skript build/mask_from_paint.py z obrázku vytáhne zelenou, odřízne slepé výběžky za červenými čarami, zaoblí hrany (gauss + opening) a uloží jako RLE řetězec `EXMS` (418×235 buněk) přímo do index.html. `EXS` = 10 spawnů. `EXR/EXBL` zrušeny.
- Další úprava: znovu namalovat schéma a spustit skript, nebo upravit `EXMS`.

## Khazad-dûm v5 – bránění mithrilu, vlny, Durin
- **Ložisko mithrilu** (elipsa `EXC`, uprostřed): trpaslíci k němu chodí po cestách (BFS pole `EXFM`) a těží – každý těžící ubírá `EXC.rate` (0.02/frame) z `EXC.max` (1000). Nahoře lišta „MITHRIL xx %“. Při 0 % konec hry. Pokud je Balrog blízko (dosah ≈ 560·perspektiva), trpaslík ho napadne a pak se zase vrací těžit.
- **Vlny** `exWave(n)`: vlna n = 10·n trpaslíků (jako v hlavní hře), spawn interval `max(22,100-5n)`, max naráz `min(30,8+2n)`, rychlost +3 %/vlnu, od vlny 8 mají 4 HP. Vlny 1–4: každou vlnu náhodné 3 spawnery, od 5: všech 10. Po vlně pauza 230 framů a +1 srdce.
- **Cooldowny na této mapě** `EXCD`: oheň 8 (+28 plamen), bič 300, zmenšení 360, skok 45 (dřív 29/720/600/70).
- **Vlna 11 = Durin** (obrazky/durin.png), 8 „životů“ (oheň 0.05/tik, bič 0.75). Schopnosti: seknutí kladivem (telegraf), dupnutí (kruh – uhnout/skočit Shiftem), nájezd po cestách (po něm vyčerpaný = dvojnásobné zranění), štít po 1.6 uděleného zranění (150 framů, pomalejší), při ≤5.5 a ≤2.5 HP volá 5/6 trpaslíků, při ≤4 HP zuří (rychlejší). Srdce se doplní na 5 na začátku souboje. Konec: Durin padne = výhra.
- Ladění: `EXC`, `EXCD`, konstanty ve funkcích `exWave`, `exBossStep`, `exBossHit`.

## Khazad-dûm v6 – schopnosti jako v hlavní hře
- Oheň = stejný jako v hlavní hře: chrlí `120` framů (2 s), pak cooldown `FCD` (480 framů, −8 %/úroveň „ohen“; 70 framů když nic nezasáhl), dosah `FL` z obchodu (222–444), kužel `22+s*.22+w*.38`, automatické mířené na nejbližšího; v EX zabíjí každého trpaslíka v kuželu okamžitě. Durinovi ubírá 0.0125/frame (≈1.5 HP za celý plamen).
- Skok = `DCDV()`, Zmenšení = `SHR_T` (180) + 600 cooldown a velikost `1−0.1·úroveň`.
- Bič (jediná úleva): cooldown `EXWC()` = 60 framů (−6 za úroveň od 2.), zabije jen **jednoho** nejbližšího trpaslíka; Durinovi dá 0.3.
- Skok/zmenšení/bič jsou odemčené jen když je mají hráči koupené v obchodě (`UP.dash/mensi/bic ≥ 1`); vypnout: `EXGATE=false`. HUD ukazuje zamčené schopnosti šedě.

## Khazad-dûm v7 – animace a útok trpaslíků
- Stavy trpaslíka `d.st`: walk (kolébání), mine (zvednutí–úder–zpět, synchronní jiskry/úlomky mithrilu každých 30 framů), alert (žluté „!“ a poskok 24 framů po spatření Balroga), wind (60 framů nápřah, červené blikání, červený „!“ a kruh na zemi = dosah), strike (úder, 10 framů).
- Zásah proběhne až na konci nápřahu (1 s) a jen pokud je Balrog v dosahu `R=95·k+25+40·k_balroga·exSc()` a neskáče (`EX.dT`). Uhnout = odejít z kruhu nebo skok; nebo trpaslíka zabít dřív (mrtvý neudeří). Po úderu cooldown 70 framů.

## Pozadí a zvuk biče
- `obrazky/pozadi_vlny.jpg` = pozadí vln 1–10, `obrazky/pozadi_gandalf.jpg` = pozadí vlny 11 (Gandalf; ztmaveno o 25 %, ořez na 16:9 z 3:2 s posunem dolů). Vybírá `drawBg()` (starý `spolecne/pozadi.png` je smazaný). Podpis autora je ve spodním rohu obrázku s Gandalfem.
- `zvuky/bic.mp3` = zvuk biče (`SFX_SOUBORY.whip`, `sfx.whip()`); použit v hlavní hře i v Khazad-dûmu, bez souboru se přehraje syntetický zvuk.

## v8 – Nový tok hry: menu → mapa Středozemě → Mlžné hory → Khazad-dûm / Moria
- Prolog → menu → **Hrát** → mapa Středozemě (`MAPS[0]`) → klik na **Mlžné hory** → mapa zevnitř (`MAPS[1]`, `obrazky/mlzne_hory.jpg`) → **Khazad-dûm** (trpaslíci, mithril) nebo **Moria** (skřeti 1–10 + Gandalf).
- Mapy a značky jsou v `MAPS` (souřadnice jako zlomky obrázku). Esc/Zpět: vnitřní mapa → Středozemě → menu.
- 5 budoucích míst (Fangorn (východní strana Mlžných hor), Erebor, Minas Morgul (plánovaný boj s Černokněžným králem z Angmaru), Cirith Ungol, Mordor) – šedá značka, po kliknutí hláška „Zatím není přístupné – je ve vývoji“. Přidat nové = řádek s `wip:1` v `MAPS[0].locs`.
- Videa (`videa/`): `uvod_khazad.mp4` = první vstup do Khazad-dûmu, `odletel.mp4` = po poražení Duřina, `uvod_morie.mp4` = první vstup do Morie (level s Gandalfem), `boss.mp4` = nové (před Gandalfem). Úvody se přehrají jen jednou za spuštění (`seen`).
- uvod_khazad.mp4 (nové video od autora, 12/2026) přeměněno na CRF 23 / faststart (15,9 MB → 4,5 MB); starý uvod.mp4 smazán.

## Inspirace pro mapu a odkazy
- https://lotromap.com/middle-earth.html – interaktivní mapa, kterou Patrik chválí (otevírání míst, přehledná navigace). Nepodařilo se ji otevřít (blokuje robots.txt, prohlížeč nebyl připojen), **poznámky z ní zatím chybí** – projít ji, až bude připojený Chrome.
- Z lotro-wiki: v LOTRO má mapa vrstvy Land > Region > Area > Settlement, otevírají se klikem a zpět pravým klikem. Podobně je to teď v naší hře (Středozemě → Mlžné hory → Khazad-dûm / Moria).
- Příběhová stránka `pribeh.html` je aktualizovaná o mapu, Khazad-dûm a Minas Morgul.

## Zvuky a velikost postav (Khazad-dûm)
- `zvuky/bic.mp3` nahrazen kratším zvukem biče (1,6 s), nový `zvuky/skok.mp3` = zvuk skoku/dashe (Shift; používá se i u zmenšení, `SFX_SOUBORY.dash`).
- Khazad-dûm: postavy zvětšeny ×1,5 (trpaslíci 115→170, Durin 215→320 px) a Balrog ×1,27 (300→380). Úměrně zvětšeny i zásahové oblasti ohně a dosah útoku trpaslíků (`exStep`, `exTel`).

## Čitelnost nepřátel na pozadí Morie
- Skřeti, trollové a skuruti se při načtení přes `rimify()` předpočítají do canvasu s tenkým oranžovým obrysem (světlo od pochodní) a o 30 % jasnější. Barva/síla: `RIM` a `brightness(1.3)` v `rimify`. Vypnout = smazat položku z `RIM`.

## Bič v Khazad-dûmu – dlouhý švih
- Bič trvá `EXWT`=99 snímků (délka zvuku `bic.mp3`, ~1,65 s); během švihu zabije nejbližšího trpaslíka hned a pak znovu každých 25 snímků (~0,4 s) – pořád jen jednoho najednou. Durin dostane zásah jen jednou za švih. Cooldown 2 s začíná až po konci švihu (`EXWC`), každé vylepšení biče ho zkrátí o 0,2 s (min. 1 s).

## Khazad-dûm v9 – sekery, těžba u zdi, vlny 1–5 naráz, zoom
- **Zoom:** `EXZ=.7` – svět se kreslí zmenšený (`VW=W/EXZ`, `VH=H/EXZ` = výřez kamery ve světových px); HUD je mimo zoom. Postavy ve světě zvětšeny: trpaslík 340, Durin 640, Balrog 600 (ve světových px × k). Úměrně zvětšeny dosahy (oheň ×1,4, bič ×1,4, zásah trpaslíka, rány Durina).
- **Útok trpaslíků:** místo červeného kolečka se kreslí červená sekera (`exAxe`/`exAxes`) mířící od trpaslíka k Balrogovi; úder = červený oblouk. Směr se zamkne ~0,3 s před úderem (`d.ga`, `d.aa`) → dá se uhnout; zásah jen když je Balrog v dosahu a v kuželu ±63° od sekery (nebo těsně u trpaslíka).
- **Těžba:** trpaslík těží, jen když stojí na dlaždici hned vedle vnitřní uzavřené stěny (nepruchozí oblast se středem v `EXC`, hledaná záplavou v `exFlowM`). Při těžbě se kreslí sekera mířící do ložiska.
- **Vlny 1–5:** všichni trpaslíci se objeví hned na začátku vlny (`EX.left` se vyprázdní při přechodu do `run`), pohybují se rychlostí ×0,5; pořád platí, že po zahlédnutí Balroga míří na něj.

## Oprava teleportace a těžby (v9.1)
- Příčina teleportu: skok (Shift) letěl přes zdi a na konci ho `exNearest` vrátil na nejbližší cestu (i o 200–500 px). Teď se veškerý pohyb (i skok) dělí na kroky max. 4 px a kolidují se zdmi (`exSlide`), takže se Balrog nikdy nepřemístí.
- Těžba: povolené jsou jen dlaždice u vnitřní stěny, které nejsou na severní (zadní) straně hromady (`EXC.y-40`), protože tam by trpaslík vizuálně stál „v krystalech".

## Trpaslík se štítem + hudba Khazad-dûmu
- `obrazky/trpaslik_stit.png` (`img.trps`): od vlny 3 je část trpaslíků štítonošů (šance `min(.4, .1+.04*vlna)`, `d.sh`). Štít míří k Balrogovi: oheň zepředu je blokuje (jiskry); po ~40 snímcích (≈0,7 s) souvislého ohně se štít rozbije, trpaslík je 28 snímků omráčený a další oheň ho zabije. Bič, oheň zboku/zezadu a oheň na těžícího trpaslíka (míří do ložiska) zabijí hned.
- `zvuky/hudba_khazad.mp3` (225 s) hraje v Khazad-dûmu (`wantMusic`: `EX.on`), při videu odletel utichne. Chybí-li soubor, hraje `hudba`.

## Pauza v Khazad-dûmu
- Esc / P / Start na ovladači pozastaví hru (stejná obrazovka „Pozastaveno" jako v Morii: pokračovat, zvuk, celá obrazovka, „Zpět na mapu" s potvrzením). Po smrti nebo výhře Esc vede rovnou na mapu. Hra se i sama pozastaví po přepnutí na jinou záložku.
- Pozor: v Khazad-dûmu je `state==='title'`, proto menu klávesy v `keydown` mají podmínku `!EX.on`.

## Morie: spawnování skřetů
- Strana spawnu je jako původně náhodná z `c.sides` (vlny 1–2 jen L/R, od 3. všechny 4).
- `edgeU(side)`: pozice podél okraje je v 80 % případů v prostředních 50 % (1/4–3/4), jinak 6–94 %; rohy tedy vzácně (~8 %). Roh se nepovolí, pokud v protilehlém rohu vznikl skřet před méně než 3 s (`spawnLog`, `spawnClk`) – pak se pozice přehodí doprostřed.

## Okraje mapy Khazad-dûmu
- Maska cest sahá až na pravý a spodní okraj obrázku, Balrog tam mohl zajít půlkou těla mimo obrazovku (kamera se u okraje zastaví). Pohyb je omezen na `x ∈ [300, EXW-300]` a `y ≤ EXH-40` (cesty ani maska se nezměnily; spawny 1, 4, 5, 9, 10 u okraje fungují jen pro trpaslíky).

## v10 (20261205-0100)
- Moria: v vlnách 1–5 se skřeti častěji objevují v rozích (šance na okraj 38 % místo 20 %); od vlny 6 beze změny. Pravidlo „žádné protilehlé rohy do 3 s“ platí dál.
- Combo: strop zvýšen z ×8 na ×11 (Moria i Khazad-dûm). Refund ohně má vlastní strop ×4, beze změny.
- Khazad-dûm: oheň vychází z tlamy (skin().mouth), combo (každých 5 zabití +1 násobek, max ×11, HUD + skóre), combo se ruší při zásahu a při úderu bičem do štítu (bič štítonoše nezabije, jen se odrazí).
- Teleport Balroga: fuzz test (i s nepřáteli a vlnou 9) nenašel skok > 100 px/snímek; zatím nereprodukováno.

## v10.1 (20261205-0130) – obchod
- Upgrade `dosah` je nově „Oheň“: +20 % délka a +12 % šířka plamene za stupeň (Moria i Khazad). Upgrade `ohen` je nově „Zkrácení přebíjecích dob“: −8 % dobíjení ohně, skoku, zmenšení i biče za stupeň (CDM()). Id v databázi beze změny, takže staré nákupy platí.
- Khazad: při skoku pozice Balroga >150 px v jednom snímku se vypíše hláška + console.warn (ladění teleportu; v testech nereprodukováno, ani napravo od krystalu).

## v10.2 (20261205-0200) – ceny
- Pořadí obchodu: Život, Rychlost, Zkrácení dob, Oheň, Bič, Skok, Zmenšení. Bič a Skok mají standardní ceny 1000/1500/2500/3500/5000, bič má 5 stupňů. Zmenšení dvojnásobně: 2000/3000/5000/7000/10000.
- Ceny hlídá i Supabase funkce `koupit` (migrace koupit_nove_ceny_bic_dash_mensi) – při změně cen upravit OBOJE (UPG v index.html + funkce).

## v10.3 (20261205-0230)
- Khazad: oddálení kamery EXZ .7 → .56 (vidět víc mapy, postavy menší).


## v10.4 (20261205-0245)
- Obchod: Oheň přesunut do sekce Schopnosti (nadpis a mezera posunuty o řádek výš).


## v11 (20261205-0330) – opravy a optimalizace
- **Automatická aktualizace byla rozbitá** (regex v checkUpdate se přepsal při zvyšování BUILD na pevnou starou hodnotu) → hra nepoznala novou verzi, na iPhonu z plochy mohla běžet stará verze. Opraveno na `/const BUILD='([\w-]+)'/`. POZOR: BUILD zvyšovat jen přesnou náhradou celé hodnoty, ne regexem `const BUILD='...'`.
- applyUpdate už nikdy nepřenačte stránku uprostřed Khazad-dûm ani na mapě (Khazad běží se state 'title').
- Khazad pohyb: krok se přijme jen pokud vede na pochozí buňku (i po ořezu okrajů); návrat na cestu max. 120 px; skluz po zdi max ~80° od směru (už necouvá).
- Perspektiva exK: min. měřítko .16 → .28 (vzadu menší rozdíl velikosti).
- exFlow: předalokované pole + fronta, přepočet jen když Balrog změní buňku (exStep s 50 trpaslíky 1,45 ms → 0,1 ms).
- fimg(): filtry (barevné skiny, záblesk zásahu, stun) se počítají jednou a ukládají; když prohlížeč nemá ctx.filter (Safari/iPhone), obarví se přes matici pixelů → skiny teď fungují i na iPhonu.

## v11.1 (20261205-0400) – kamera v Khazad-dûm
- Příčina „Balrog se objeví na kraji obrazovky“: kamera se zastavila o okraj obrázku mapy (clamp na 0..EXW-VW), Balrog šel dál k rohu → byl u okraje obrazovky/useknutý. Nově kamera smí přetáhnout okraj o EXOV=300 (mimo obrázek černo s měkkým přechodem) a Balrog je omezen x∈[700,EXW-700], y≤EXH-250 → zůstává blízko středu.
- Balrog vepředu menší: výška × exBF(y)=1-0.32·(y/EXH)² (vzadu skoro beze změny, úplně vepředu −32 %); ústa/oheň používají stejné měřítko.

## v11.2 (20261205-0430) – SKUTEČNÁ příčina „postavy vepředu se kreslí v pravém dolním rohu“
- V drawEx měla větev kreslení trpaslíka o jedno `ctx.restore()` navíc → zrušila `ctx.scale(EXZ)` pro všechno, co se kreslilo po prvním trpaslíkovi (řazení podle y = postavy blíž ke kameře) → kreslily se 1/EXZ× větší a posunuté doprava dolů. Bez trpaslíků (testy) se to neprojevilo. Opraveno, save/restore v drawEx teď vyvážené.
- Zmenšení vepředu: exBF(y) – od poloviny mapy směrem ke kameře plynule až na 55 % (smoothstep), platí pro Balroga i trpaslíky.
- Kontrola do budoucna: počet ctx.save()/ctx.restore() v každé funkci musí sedět.

## v11.3 (20261205-0510) – perspektiva a telefon
- exK(y)=.28+.40·(y/EXH) lineárně → postavy rovnoměrně rostou směrem dopředu (dřív k·exBF mělo maximum uprostřed). exBF zrušeno (=1). Všechny dosahy/rychlosti se řídí stejným k.
- Dotyková tlačítka (zdola): Oheň, Bič, Skok, Zmenšení – Morie i Khazad. V Khazad tlačítka nastavují TP.* (jednorázové stisky) / fireHeld, čte je exInput; exSyncBtns() ukazuje nabíjení a zamčené skryje. Skok jen při pohybu joystickem (jako Shift).
- Na dotykovém zařízení se v Khazad skryjí textové ukazatele schopností a nápověda kláves; po prohře ťuknutí vlevo = znovu, vpravo = zpět na mapu (po výhře ťuknutí = zpět).

## v11.4 (20261205-0530) – vlny 1–5 jako jedna fáze
- Vlna 1 = „Vlny 1–5“: 150 trpaslíků (10+20+30+40+50), přicházejí průběžně po 1–2 z náhodného otvoru (druhý o 30 snímků později stejným otvorem → chodí v řadách), interval 40–70 snímků, max. 45 živých naráz. Typ (štítonoši) podle postupu jako by šlo o vlnu 1→5. Po vyčištění pauza a pak vlna 6.

## v11.5 (20261205-0600)
- Balrog vepředu větší: exBF(y)=1+0.3·clamp((y/EXH−0.3)/0.7) (jen Balrog + ústa), vzadu beze změny.
- Bič v Khazad: jedno použití zabije až 10 nejbližších trpaslíků v dosahu (EX.whN), štítonoš otočený k Balrogovi dál blokuje a ruší combo. Každé zabití bičem zkrátí zbývající dobíjení ohně o 8 % (max. na 0).
- Dosah ohně v Khazad: násobek 1.6 → 1.25.

## v11.6 (20261205-0630)
- Bez hlášky o zkrácení dobíjení ohně (efekt zůstal tichý).
- Dosah biče ×1.7 → ×2.1 (i kroužek animace).
- Dosah ohně ×1.25 → ×1.125. Animace ohně: částice letí přesně na vzdálenost FR (rychlost = FR/životnost), užší rozptyl jako zásahový kužel, větší a nemizí tak rychle → viditelný plamen = dosah zásahu.

## v11.7 (20261205-0645)
- Na výšku (orientation:portrait) menší joystick (max 80 px) a tlačítka schopností (max 48 px); na šířku beze změny.


## v12 (20261205-0700)
- **Žebříčky podle lokací:** tabulka `skore` má sloupec `mapa` ('moria' výchozí, 'khazad'); `ulozit_skore(..., p_mapa default 'moria')` (migrace skore_mapa_zebricky_lokaci; stará verze funkce smazána, aby nebyla dvojznačná). Tokeny se připisují z obou lokací, „dokončil“ (skin) jen z Morie. V Khazad se do zabito_skret ukládá počet trpaslíků, vlna = EX.wave (1 = fáze 1–5).
- Menu Žebříček: nejdřív seznam lokací (BLOCS: Khazad-dûm, Moria + lokace ve vývoji šedě), pak tabulka; Esc = zpět na lokace. Po konci hry v Morii se rovnou ukáže tabulka Morie (boardDirect).
- Khazad: exSubmit() při prohře, výhře i odchodu (jen jednou za hru), na konci se ukáže skóre a připsané tokeny.
- Khazad skok: kratší (×1.9 místo ×2.8) a při dopadu dupnutí zabije trpaslíky ve stínové elipse pod Balrogem (i štítonoše), prach/jiskry.
- Telefon na výšku: hra nahoře, joystick a tlačítka (zdola oheň, bič, skok, zmenšení) pod herní plochou, větší; hláška „otoč telefon“ se během hry skryje. Na šířku beze změny.

## v13 (20261205-0800) – multiplayer v Khazad-dûm
- **Výběr mapy v lobby:** místní i online lobby má tlačítko „Mapa: Moria / Khazad-dûm“ (klik nebo M). Host posílá mapu hostům v `lobby` zprávě (map:'m'|'k'). locStart/hostStart při 'k' spustí exOpen() místo startGame.
- **Více Balrogů:** EX.P = pole hráčů, pole hráče jsou v EXPF. Aktivní hráč je načtený přímo v EX (EX.cur); `exAs(i,fn)` přepne EX pole + asP (účet, vylepšení, barva/skin). exStep: pro každého hráče exPStep (vstup, schopnosti, pohyb, oheň, bič), sdílené: vlny, trpaslíci, boss, mithril, kamera.
- Trpaslíci i Durin cílí na nejbližšího živého Balroga (exTgt), exFlow BFS z pozic všech hráčů.
- Padlý hráč (EX.out) se vrátí po vlně se 3 ♥ (exRevive); hra končí, když padnou všichni (exChkOut) nebo dojde mithril.
- Vstupy: exInputP(i) – sám = exInput; lokálně k1 (WASD, mezerník, levý Shift, E, Q) / k2 (šipky, Enter, pravý Shift, tečka, čárka) / ovladač (LOC.pin); online host: NET.rin (pohyb+oheň) + NET.rk latch pro skok/bič/zmenšení (zpráva {t:'xk',k:'d'|'e'|'q'}).
- **Kamera:** sám/online = vlastní Balrog (EX.view); lokálně více hráčů = exCam oddaluje (EXZ proměnné, min .24) aby byli vidět všichni.
- **Online:** host posílá snapshot {t:'x'} (hráči, trpaslíci s id, boss, slam kruhy, vlny, mithril, události 'xk' zabití, 'xs' dupnutí, 's' zvuky, 'go' start). Host = autorita; host-hráč (EX.gst) predikuje vlastní pohyb lokálně a jemně se srovnává, ostatní interpoluje. Oheň hostů se kreslí lokálně podle fl/fa/frv.
- Žebříček: každý hráč zapisuje své skóre do žebříčku Khazad-dûm (online každý ze svého zařízení, lokálně přihlášení hráči) – stejně jako Morie.
- Testy: lokálně 2 hráči (s2/s3), online přes falešný WebSocket na BroadcastChannel (/tmp/g/fakews.js, s4–s6), Morie ve všech režimech beze změny.

## v13.1 (20261205-0900)
- **Mapa:** výběr lokace WASD/šipkami/ovladačem (mapMove podle směru), Enter/oheň = vstoupit, myš přejetím vybírá; vybraná lokace svítí (zlatá záře + kroužek + zvýrazněný štítek). mapSelL[úroveň].
- **Zvuk v menu:** menuTick() v loop – při změně výběru (hlavní menu, mapa, obchod, nastavení, žebříček, skiny, seznam her) zahraje sfx.eat (zvuk zabití skřeta).
- **Smrt v multiplayeru jako v Morii:** padlý Balrog leží průhledný s odpočtem 5 s (deadT=300); živý hráč se postaví k němu a použije oheň → oživen s 1 ♥, 3 s nesmrtelný a bez kolizí (ghost=180). Po vypršení = mimo hru (gone) do konce. Na konci vlny se padlí už sami nevrací (jen živým +1 ♥).
- **Náraz Balrogů:** exBump – odstrčení, odhození, jiskry, otřes a oba ztratí život (ne při skoku / ghost / nesmrtelnosti), jako bump() v Morii.
- **Dupnutí:** větší oblast (exStompArea) a zabíjí už v druhé polovině skoku (dopadová fáze dT<9) i při dopadu → skok na trpaslíka ho rozdupe.
- **Animace z Morie:** umírající trpaslík odletí, otočí se a zmizí se zábleskem (EX.dy), vyskakující body +N / Combo ×N / Combo ztraceno / Padl / Oživen (EX.pp), výbuch boom + jiskry + otřes při zásahu (exHurtFx), záblesk Balroga při zásahu (hfl), záře hlavy/očí/tlamy podle skinu (tlama ukazuje nabití ohně), stopa při skoku (EX.gh), zvuk sfx.eat při zabití, pulz komba v HUD. Online přes události xk/xp/xh/xs.
- **Ikona okna:** favicon-32/48/192.png + favicon.ico (Balrog z obrázku od uživatele, odstraněné bílé pozadí), v index.html i pribeh.html. Ikona na plochu (ikona-192/512) beze změny.

## v13.2 (20261205-0930)
- Khazad: fáze EXPH = {1:[1,5], 6:[6,8], 9:[9,10]}, pak vlna 11 = Durin. Počet trpaslíků = součet vln (150 / 210 / 190), přísun po 1–2 z náhodných otvorů; strop živých a interval: 45/40–70, 50/32–56, 55/26–46 snímků. Typ trpaslíka (štít, 4 HP od „vlny“ 8) podle postupu uvnitř fáze (exEW). Po fázi 9–10 rovnou Durin. Platí pro sólo i multiplayer (sdílená logika).
- Oprava: fronta „druhého trpaslíka v řadě“ (EX.pq) mohla zůstat viset po vyčerpání EX.left → vlna nikdy neskončila. Teď se záznam vždy odebere.
- Moria: MSPAWN=1.2 – interval spawnu /1.2 (o 20 % častěji), šance na trolla /1.2 (trollů za čas stejně), rychlost pohybu beze změny. Boss vlna (BC) beze změny.

## v13.3 (20261205-1000)
- Ikonka stránky = Funko Balrog (obrazky/ikona_funko.png → favicon-32/48/192.png, favicon.ico), bílé pozadí odstraněno.
- Nový vzhled „Khazad-dûm“: obrazky/balrog3.png (899×889, původní velikost obrázku s bičem, bez pozadí), SKINS[5] (oči .464/.489,.388, tlama .465,.427, záře hlavy .495,.27). Odemkne se dohráním Khazad-dûm (porážka Durina): sloupec hraci.dokoncil_khazad (migrace dokoncil_khazad_skin), vrací prihlas i ulozit_skore → acct.dokoncilK. Výběr vzhledu má 3 políčka (Výchozí / Prémiový za Morii / Khazad-dûm), skinPick 'klasik'|'premium'|'khazad'.

## v13.4 (20261205-1040)
- Khazad: všechny postavy +20 % (EXCS=1.2 v exBF → Balrog, trpaslíci, umírající, stopa, mrtvola, dupnutí, ústa; Durin h×EXCS). Herní dosahy útoků beze změny.
- Trpaslíci o 20 % rychlejší (×1.2 k rychlosti chůze).
- Combo se ruší jen zásahem (bič do štítu už combo neruší) a po 5 s bez zabití (EX.cbt, běží jen když jsou ve vlně trpaslíci; v HUD tenký ukazatel zbývajícího času). Morie: comboT (per hráč v savePl/loadPl), 5 s bez zabití → loseCombo, počítá jen když jsou na scéně nepřátelé.
- Nápřah trpaslíka: exAxeBig – velká červená sekera s oboustranným ostřím, září a blikáním, zvedá se za hlavu a pak navazuje na úder. Kopání (krompáč) beze změny.

## v13.5 (20261205-1050)
- Khazad: po zvládnutí fáze vln (1–5, 6–8, 9–10) exMitHeal() obnoví 30 % chybějícího mithrilu (hláška + text v pauze, zvuk level). Po 9–10 se obnoví těsně před Durinem.


## v13.6 (20261205-1110)
- Vylepšení v multiplayeru: logika byla v pořádku (každý hráč má UP ze svého účtu; lokálně jen přihlášení hráči), ale online host-hráč viděl ukazatele schopností podle UP hostitele → nyní se HUD schopností počítá přes asP(EX.view).
- Klouzání po zdi (exSlide): normála zdi z okolí poloměru 2,4 buňky (24 vzorků) vyhladí „schody“ mřížky; pohyb se převede na tečnu podél zdi (min. 60 % rychlosti) a když je schod, zkusí mírný odklon od zdi (0,3/0,6/0,9 rad). Pak jemné hledání úhlu (krok 0,15 rad do 81°, i poloviční krok). Test na šikmých zdech s jednou klávesou: zaseknutí 145/166 → 62/166 (zbytek jsou skutečné rohy), ujetá vzdálenost ×3.
- Oživení: stačí zmáčknout oheň u padlého (oheň nemusí být nabitý), dosah 300·k·EXCS+60 (postavy se překrývají); když je oheň nabitý, normálně vyšlehne a vyčistí okolí.

## v14 (20261205-1130) – Morie: nekonečný boj po Gandalfovi
- Po porážce Gandalfa: video „vyhra“ → žebříček → obrazovka Vítězství; Mezerník/Enter/ťuknutí = POKRAČOVAT (contEndless), Menu = konec. Online pokračování spouští hostitel (událost 'cont' hostům).
- Nekonečný boj = wave ENDW=12 (endCfg): skřeti o 20 % častěji než ve vlně 10 (interval/1.2), trollové i skuruti 2× častěji než ve vlně 10 (troll šance ×2/1.2, skurut interval 4500→2250 ms), vše se každou minutu zrychlí o 15 % (endF). Bez cíle zabití, končí smrtí. HUD: „Nekonečný boj · m:ss“, banner „Nekonečný boj“.
- Skóre: při vítězství se uloží řádek (ulozit_skore vrací id → acct.lastSid). Po smrti v nekonečném boji se volá navysit_skore(id) – navýší stejný řádek a tokeny připíše jen za přírůstek. V žebříčku Morie vlna ≥12 = „∞“.

## v14.1 (20261205-1140)
- Testovací účet: nick TEST (bez ohledu na velikost písmen) – Morie v sólu začne rovnou nekonečným bojem (Gandalf poražen, wave ENDW). Skóre se ukládá normálně jako nový řádek.


## v14.2 (20261205-1200)
- Nekonečný boj: endF = 1 + minuty (každá minuta +100 % spawnu skřetů, trollů i skurutů; v 5. minutě 6×). Strop 170 nepřátel na scéně (výkon).
- fireTxt(): hořící text (záře, dvouvrstvé plamenné jazyky, jiskry, ohnivý přechod). Čísla „+N“ za zabití hoří vždy a nafouknou se při objevení, velikost roste s násobitelem (Morie i Khazad, popDraw). Combo hoří jen na ×11 (HUD i nápis „Combo ×11!“).

## v14.3 (20261205-1210)
- Žebříček (loadBoard, obě mapy): každý hráč nejvýš 1 výhra (ta s nejvyšším skóre); hra bez výhry se ukáže jen jednou a jen když má vyšší skóre než jeho nejlepší výhra. Jméno tedy 2× jen při vyšším skóre bez výhry. Data v DB se nemažou, jen se nezobrazují.


## v14.4 (20261205-1220)
- fireTxt: plamenné jazyky rozmístěné od prvního do posledního znaku (krajní jazyky na okrajích textu), vyrovnanější výška. Čísla za zabití o 1/3 menší (z·0,97), nápis Combo ×11! z·0,9.


## v14.5 (20261205-1230)
- fireTxt: základ plamenů u spodku řádku (by=y−0,08z), ne v půlce výšky. Čísla za zabití z·0,65, Combo ×11! z·0,6.


## v14.6 (20261205-1300) – výkon při velkém počtu nepřátel
- scaled(im,w,h): zmenšená kopie obrázku v cílové velikosti (postupné půlení, kvalitní převzorkování), cache na obrázku (im._sc, max 80 velikostí). Používá se pro skřety, trolly, skuruty, umírající, Balroga (Morie i Khazad), trpaslíky (Khazad, velikost kvantovaná q8). Dřív se každý snímek zmenšovaly obrázky 400–1000 px na ~100 px.
- Hořící čísla: fireSprite – 12 předkreslených snímků animace na text+velikost (FSC, max 600), kreslí se jedním drawImage. fireTxtX(ctx,…) kreslí do libovolného kontextu.
- Plameny jen nad číslicemi (ne nad „+“ ani nad slovem Combo), základ 6 px pod řádkem a každý jazyk v trochu jiné výšce (nepravidelný spodek).
- Pozn.: headless prohlížeč (bez GPU) nedává spolehlivá čísla FPS – ověřit na skutečném zařízení.

## v14.7 (20261205-1320) – sekání při hromadném zabití
- Zvuky: stejný sfx nejvýš 1× za 25 ms (zabití skřeta/trolla 55 ms, combo 120–150 ms, zásah 60 ms) – dřív desítky současných zvuků.
- Stropy: Morie dying ≤40, pops ≤40, částice burst ≤320; Khazad EX.dy ≤40, EX.pp ≤40, EX.pt ≤700.
- Hořící čísla: velikost kvantovaná po 3 px, 8 snímků animace, nově předkreslit nejvýš 2 sprity za snímek (FSB), jinak dočasně obyčejný text.
- Měření (60 zabití v jednom snímku, headless): zabití+vykreslení první snímek ~25 ms → ~10 ms, další ~5–7 ms → ~1–2 ms.

## v14.8 (20261205-1340) – další plynulost
- Hit-stop (zamrznutí po zabití trolla 5 / skuruta 4 snímky) jen při 1–2 zabitích v jednom snímku, ne v davu (≥30 nepřátel) ani v nekonečném boji; 3. zabití ve stejném snímku hit-stop zruší (KF = počet zabití ve snímku). Dřív se při kosení trollů hra opakovaně zastavovala = „sekání“.
- Automatický úsporný režim LQ (perfTick): průměr snímku >20 ms po ~0,9 s → LQ; <15,5 ms po 3 s → zpět. V LQ: poloviční jiskry (burst, drawFx, Khazad částice), bez záblesku umírajících, bez září Balroga (Morie), hořící čísla jako obyčejný text. Ukazatel FPS (Nastavení) píše „úsporný režim“.

## v14.9 (20261205-1350)
- Úvodní obrazovka: vpravo dole „verze BUILD“ (kontrola, že je hra aktualizovaná).


## v15 (20261205-1400) – efekty zpět (hra plynulá po úpravě hit-stopu)
- Zvuky zabití 35–40 ms rozestup, stropy: jiskry 480, umírající/čísla 60 (Morie i Khazad), Khazad částice 1000. Hořící čísla 12 snímků, 4 nové sprity za snímek. Zabití v Morii: víc jisker + stoupající žhavé uhlíky (troll 8, skřet 4). Úsporný režim LQ dál hlídá výkon automaticky.


## v15.1 (20261205-1410) – těžší nekonečný boj (cíl rekordů ~12–15 tis.)
- endF = 1 + 1,5·min + 0,25·min² (1 min 2,75×, 2 min 5×, 3 min 8,75×). Start: skřeti interval /1,5 (vs vlna 10), trollové 3× (šance roste +35 %/min, max 55 %), skuruti interval 1500/endF, rychlost nepřátel +6 %/min (max +30 %). Strop nepřátel v nekonečném boji 230.
- Simulace za 15 s (skřeti/trollové/skuruti): vlna 10 73/7/3; start 93/27/9; 1 min 232/68/23; 2 min 442/158/42; 3 min 578/322/63.


## v16 – hra čte pravidla z tabulky (hodnoty.json)
- Zdroj pravdy: `tabulka/hodnoty.csv` (schopnosti) a `tabulka/obchod.csv` (ceny). Stejná tabulka je v Claude (listy „Hodnoty" a „Obchod").
- `python3 tools/tabulka_na_json.py` z nich vyrobí `hodnoty.json`, který hra načítá při startu (`loadCfg()` → `CFG` → `cfgApply()`). Když soubor chybí nebo je vadný, platí výchozí hodnoty zabudované v `CFG` (= dnešní pravidla).
- Postup změny: upravit čísla v tabulce → říct Claudovi „hotovo" → ten přepíše CSV, vygeneruje JSON, zvedne BUILD, nahraje ceny do Supabase tabulky `ceny_obchodu` (funkce `koupit` už nemá ceny napevno) a pushne.
- Napojeno: dosah/šířka ohně (Moria i Khazad-dûm), dobíjení ohně/skoku/biče/zmenšení, doby trvání biče a zmenšení, velikost při zmenšení, zrychlení pohybu, zkrácení dob za stupeň, vrácení dobíjení ohně za zabití, ceny v obchodě.
- Dosah ohně v Khazad-dûm: vzadu 179→358, vepředu 214→428 (dřívější údaj 209→418 byl mírně mimo).
- Skok má dobíjení o setinu sekundy jiné kvůli zaokrouhlení (70,2 místo 70 tiků).
- BUILD 20261205-1520.

## v16.1 – hodnoty z upravené tabulky
- Uživatel upravil tabulky přímo na GitHubu (tabulka/*.csv); `hodnoty.json` znovu vygenerován, ceny nahrány do Supabase `ceny_obchodu`.
- BUILD 20261205-1540.

## v16.2 – Khazad-dûm: sklouzávání po hranici a větší čísla
- `exSlide`: při pohybu kolmo do zdi se směr klouzání drží (hysteze podle EX.slg) – dřív se při změně odhadu normály prohazoval vlevo/vpravo a Balrog jen „vibroval“ na místě. Přidány větší úhly odklonu od zdi (až 1,9 rad), aby šlo vystoupat po „schodech“ mřížky.
- Test: 1767 náhodných pokusů o chůzi do hranice – zaseknutí 428 → 2 (zbylé 2 dojely k okraji mapy).
- Čísla „+N“ při zabití trpaslíka o 35 % větší (`exDrawPops`).
- BUILD 20261205-1600.

## v16.3 – pozadí Khazad-dûm ve 4K (khazad3.jpg)
- `obrazky/khazad3.jpg` (3840×2160) obsahuje původní `khazad2.jpg` v měřítku 1:1, vycentrovaný na pozici (1084, 609) (nalezeno porovnáním obrázků, shoda 0,989). Hra ho kreslí jako pozadí: zdroj = `1084 + x_světa·1672/EXW`, `609 + y_světa·941/EXH`. Trasy a maska chůze se nezměnily a sedí.
- Rozšířené okraje se teď zobrazují místo černého přechodu (např. při oddálené kameře v místní hře pro více hráčů). Když se khazad3.jpg nenačte, použije se khazad2.jpg a černé okraje jako dřív.
- BUILD 20261205-1620.

## v16.4 – Khazad-dûm: bez bočních limitů a editor mapy (jen účet TEST)
- Odstraněny neviditelné limity pohybu po stranách (x 700 … EXW-700) i dole (EXH-250); chodit se dá všude, kde je trasa v masce.
- Editor: účet TEST v Khazad-dûm klávesa G (ostatní hráči mají G = zobrazení hranic jako dřív). Hra se zastaví, WASD posouvá kameru, kolečko zoomuje.
  - 1 / červená = maže, 2 / zelená = přidává (trasa táhnutím myši; štětec [ ] nebo tlačítka).
  - Tab = přepnutí cíle Trasa/Spawner (zelená spawner přidá, červená nejbližší smaže; poslední spawner nejde smazat).
  - Z = zpět, Enter = uložit do Supabase, „Původní“ = vrátí zabudovanou mapu, G/Esc = zavřít (po změnách se běh Khazad-dûm restartuje).
- Uložení: tabulka `khazad_mapa` (id=1, maska ve stejném RLE formátu jako EXMS, spawn jsonb) + RPC `uloz_mapu_khazad` (jen nick TEST + PIN). Hra ji při startu načte (`loadMapaK`) a přepíše EXMS/EXS. Bez řádku v tabulce platí zabudovaná mapa.
- Mapa je omezená na mřížku původního světa (EXW×EXH); do rozšířených okrajů khazad3.jpg se trasy zatím přidat nedají.
- BUILD 20261205-1650.

## v16.5 – ukládání mapy a rozšíření dolů (do popředí)
- Supabase: tabulka `khazad_mapa` a funkce `uloz_mapu_khazad` vytvořeny (ukládat smí jen TEST s PINem; čtení pro všechny).
- Mřížka tras rozšířena o 100 řádků dole: GH 235 → 335, `EXH = GH·EXH0/235` (≈3689), původní výška `EXH0 = 2588`. Perspektiva (`exK`, `exBF`) se počítá z `EXH0` a pokračuje do popředí (postavy dole větší), počáteční pozice hráče také z `EXH0`. Nové řádky jsou zatím neprůchozí – trasu tam kreslí editor (G). Pozadí dole bere z khazad3.jpg (zarovnání beze změny).
- BUILD 20261205-1710.

## v16.6 – „uši“ do stran v editoru mapy
- Mřížka tras rozšířena o 64 sloupců vlevo a 56 vpravo (GL, GR; GW 418 → 538). Svět zůstává posazen stejně (x=0 je levý okraj původní mapy), mřížka sahá do záporných x (`EXX0` = −704 … `EXX1` = 5216). Souřadnice → buňka: `floor(x/CW)+GL`, `floor(y/CH)`; pomocné konstanty `CW`, `CH`.
- Kódování mapy: nově s hlavičkou `W538:`; starý formát bez hlavičky (418 sloupců, např. dřívější uložení z editoru) se načte s posunem o GL. Průchodnost původní oblasti ověřena beze změny.
- Kamera smí do rozšířených stran (`EXX0/EXX1`). Nové sloupce jsou zatím neprůchozí – cesty tam kreslí editor (G), pozadí je z khazad3.jpg.
- Uložení mapy z editoru ověřeno v databázi (335 řádků, 10 spawnerů).
- BUILD 20261205-1730.

## v16.7 – oprava načítání uložené mapy
- Tabulka `khazad_mapa` neměla pro roli anon právo SELECT ani policy, takže `loadMapaK()` mapu nikdy nenačetl (ukládání fungovalo). Doplněno `grant select` + policy `khazad_mapa_cteni`. Změna je jen v DB, kód stejný. BUILD 20261205-1745.

## v16.8 – hladký okraj cest pro Balroga
- Z masky se při startu mapy spočítá hladké pole (`exSm`: binární ±1 rozmazané Gaussem σ=1,8 buňky). Nulová hladina je plynulá křivka, normála = gradient pole (`exSmN`). Pohyb Balroga (`exSlide`, kroky ve výpočtu pohybu a kontrola „stojím mimo“) používá `exWalkS`; trpaslíci, spawn, hledání cest a editor dál mřížku.
- Klouzání: při pohybu do zdi se rychlost rozloží na tečnu a normálu (min. 60 % rychlosti po stěně), znaménko tečny drží `EX.slg`. Starý mřížkový algoritmus zůstal jako záložní.
- Test (2500 náhodných startů u zdi, 60 snímků): zaseknutí 7 → 1–3, průměrná změna směru za krok 0,256 → 0,108 rad. Pole se liší od masky v ~0,07 % buněk (úzké výběžky).
- Pole se přepočítá v `exOpen` a `exMaskSet`. BUILD 20261205-1800.

## v16.9 – odpuzování trpaslíků (mračno)
- V `exStep` po pohybu trpaslíků běží pass odpuzování všech živých trpaslíků (prostorová mřížka, buňka 110): minimální odstup `EXSEP*exK(y)` (EXSEP=150, svislá osa stlačená ×1,6), síla `EXSEPF`=5, max. posun 9*dt za snímek, jen na průchodné buňky (`exWalk`). Tlačí se oba trpaslíci; stejná poloha se rozdělí náhodně.
- Test (90 trpaslíků ze všech spawnerů): nejbližší dvojice odstup poměr 0 → ~0,65 požadovaného minima, medián ~0,97; cena ~0,5 ms/snímek.
- Ladění: konstanty `EXSEP`, `EXSEPF` u `EXPH` v index.html. BUILD 20261205-1830.

## v16.10 – Khazad-dûm na telefonu na výšku: plátno 1:1
- `H` je nově `let` (800 normálně, 1422 = W ve čtvercovém režimu). `syncAR()` ve smyčce: pokud běží Khazad (`EX.on`) a zařízení je dotykové na výšku (`pointer:coarse` + `orientation:portrait`), nastaví se H=W a `cv.height=1920` (plátno 1:1), po opuštění zpět 16:9 (1080). Kamera počítá `VH=H/EXZ` každý snímek, takže vidět je víc mapy vertikálně; dotyky se převádějí přes `H`. Ovládání (joystick, tlačítka) zůstává pod plátnem. Na šířku a na PC beze změny.
- BUILD 20261205-1850.

## v16.11 – animace Balroga v Khazad-dûmu (sprite jako deformovaná síť)
- Hráč se v Khazad-dûmu nekreslí jako jeden obrázek, ale jako síť 14×14 buněk (`exMesh`, afinní mapování buněk, ~0,08 ms/snímek; bez průhledných buněk; v úsporném režimu LQ obyčejně). Posun vrcholů počítá `exWarpD` podle pózy `exPose(k)`:
  - klid: dýchání, pomalé mávání křídel, plápolání plamene hlavy
  - chůze: fáze kroku podle rychlosti, odrážení těla, náklon do směru, střídavé zvedání nohou, mávání křídel v rytmu, jiskry z kroků
  - skok (Shift): dřep → natažení s rozpjatými křídly → dopad se zploštěním, prach a prstenec při startu a dopadu
  - bič (E): na každý z pulzů (25 snímků) cuknutí těla (otočka trupu), roztažená křídla, rotující ohnivý oblouk (`exLash`)
  - oheň (Mezerník): hlava se zakloní, plamen na hlavě zesílí, křídla se rozevřou, záklon těla
  - zásah: smrštění a otřes
- Záře očí/úst/halo se přichytává přes `MP.pt(u,v)` na deformované tělo. Skin balrog3 má `amp=.45` (jeho glow vrstvy se při silné deformaci trhaly).
- Stav animace (`apx,apy,av,aph,alx,adT,asg`) je v EXPF (per hráč). BUILD 20261205-1930.

## v16.12 – bič jako samostatná vrstva + tlakové vlny + úvodní přílet kamery
- `tools/rozdel_bic.py` rozřízne každý skin (balrog, balrog2, balrog3) na `*_tel.png` (tělo bez biče) a `*_bic.png` (bič), stejné plátno. Trasa biče je ručně zadaná polyline (ve stejném tvaru i v `EXTR1`/`EXTR3` v index.html); jasné/poloprůhledné pixely v pásmu kolem trasy jdou do biče, tmavé tělo zůstává. Hotové vrstvy z Photoshopu stačí uložit pod stejnými jmény (nahradí tyto automatické) – kód se nemění.
- Vzhledy 3–5 (barevné filtry z balrog.png) používají stejné vrstvy přes `fimg(.., sk.flt)`.
- Bič se kreslí jemnější sítí 30×30 (`exMeshWhip`), každému bodu je přiřazena poloha na biči `s` (0 = ruka, 1 = konec; vyhlazeno Gaussem, aby se dvě blízká ramena nestrhala). `exSwing(s,P)`: při švihu se konec biče otáčí a roztahuje kolem těla se zpožděním podle `s`, tlumené doznívání, před dalším pulzem se stáhne. V klidu jemně vlní.
- Každý pulz biče (`exWaves`) vyšle 3 tlakové vlny (zpožděné o 4 snímky, slábnoucí); kreslí se aditivně (oranžová záře + světlý střed). Starý oblouk `exLash` odstraněn.
- Úvod Khazad-dûmu: `EX.zi=EXZI(150)` – 0,5 s celá mapa přes obrazovku, pak ~2 s plynulý zoom (geometricky, ease) na Balroga (`exCam`, větev `intro`); na úvod vlny to stihne, než přijdou trpaslíci.
- Úsporný režim (`LQ`) kreslí sprite jednoduše (bez animací) – v headless testech je LQ zapnuté, v testech nutno `LQ=false`.
- BUILD 20261205-2000.

## v16.13 (BUILD 20261205-2100)
- Úvod Khazad-dûm: výchozí zoom pokrývá celý svět (EXX0..EXX1 × EXH, tj. i „uši“ a spodek), ≈0.21; držení 40 snímků, celý úvod 170 snímků.
- Bič: `exSwing` přepsán – vlna běží po biči od ruky (s=0) ke špičce, doznívání ocasu, lusknutí u špičky (crack), krátký zpětný ráz; konec biče tlumen proti trhání.

## v16.14 (BUILD 20261205-2130)
- Bič: perioda švihu 25 → 60 snímků (`EXWP`), při whipDurK=2 s tedy 2 pomalejší švihy místo ~5. Rozpočet zásahů `whN` je za celý bič, takže síla se nemění.

## v16.15 (BUILD 20261205-2200)
- Moria: `drawBalrog` kreslí animované tělo (mesh) + vrstvu biče (`mPose(b)` – chůze, skok, oheň, zásah, švih po 60 snímcích). Původní svítící bič `drawWhip`, záře a oči zůstávají beze změny.

## v16.16 (BUILD 20261205-2230)
- Moria: animace těla vrácena zpět (statický sprite). Při švihu (`whipT>0`) se kreslí tělo bez biče + animovaná vrstva biče; původní svítící bič má 70 % krytí (`fade*.7`).
- v16.17 (BUILD 20261205-2240): Moria – svítící bič 40 % krytí.
- v16.18 (BUILD 20261205-2250): Moria – svítící bič se kreslí za Balrogem.

## v16.19 (BUILD 20261205-2300)
- Úvod Khazad-dûm: začíná na CELÉM obrázku khazad3.jpg (3840×2160 = svět −2982…7583 × −1675…4266, zoom ≈0.135), 1 s (60 snímků) beze změny, pak 2 s plynulý zoom na postavu. Kamera se při úvodu neomezuje na hranice mřížky.

## v16.20 (BUILD 20261205-2400) – boční ložiska mithrilu v Khazad-dûmu
- 4 pevná ložiska `EXDEP0` (souřadnice v IMW jednotkách, za běhu se přichytí na nejbližší průchozí buňku). Stav `EX.dep[i]`: `free` / `fort` (bariéra, hp 10) / `mined`.
- Balrog stiskne oheň (Mezerník) do ~420 jednotek od ložiska → ohnivá bariéra (`exDepFort`). Dokud stojí, dává do zásoby mithril navíc (`EXDREW`=.03/snímek na ložisko).
- Od vlny 2 míří ~28 % nově zrozených trpaslíků (`d.dep`) na ložisko (vlastní distanční pole `exDepF`, kruh `EXDRB`). Neopevněné ložisko začnou těžit hned; opevněné rozbíjejí (každý úder = −1 hp, `exDepHit`).
- Po průlomu zůstanou 3 nejbližší těžit (`d.dm`, ubírají mithril jako u krystalu), ostatní jdou ke krystalu. Až horníky Balrog zabije, ložisko je zase `free` a dá se znovu opevnit.
- Multiplayer: stav ložisek v snímku `DP`. Kresba `exDrawDep`.

## v16.21 (BUILD 20261205-2430) – důlní vozíky jako výbušniny
- 4 vozíky `EXCART0` (obrázkové souřadnice). Oheň (kužel plamene) odpálí připravený vozík (`exBlast`): zabije všechny trpaslíky v `EXCR`=200 obr. jednotek (elipsa y×1.4) a Durinovi vezme `EXCBOSS`=.6 (plamen ≈.75/s, bič .3). Dobíjení `EXCT`=3600 snímků (1 min), kruhový ukazatel na vozíku; připravený vozík svítí a po přiblížení hlásí „Vozík – zapal ohněm“. Plamen si vozík vybere jako cíl (automatické mířenní), když je blíž než trpaslík.
- Multiplayer: snímek `CT` (zbývající dobíjení), událost `xb` (efekt výbuchu).

## v16.22 (BUILD 20261205-2500) – editor: ložiska a vozíky
- Editor mapy (G, účet TEST): Tab přepíná cíl Trasa → Spawner → Ložisko → Vozík. Zelená přidá objekt kliknutím, červená smaže nejbližší. Ložisko = modrý kosočtverec „L“ s kruhem bariéry, vozík = oranžový čtverec „V“ s kruhem výbuchu. Zpět (Z) a „Původní“ je zahrnují.
- Seznamy `EXDEPL` / `EXCARTL` (výchozí `EXDEP0` / `EXCART0`).
- DB: `khazad_mapa` má sloupce `dep` a `cart` (jsonb); nová RPC `uloz_mapu_khazad(p_nick,p_pin,p_maska,p_spawn,p_dep,p_cart)` (stará 4parametrová zůstala). Pokud sloupce v DB jsou null, platí výchozí pozice z kódu. Po prvním uložení z editoru se pozice uloží pro všechny hráče.
- v16.23 (BUILD 20261205-2510): dosažitelnost ložiska – trpaslík, který se k ložisku nedostane (D<0), jde ke krystalu. V DB uloženo 7 ložisek a 5 vozíků (editor 2026-12-04 12:35 UTC).

## v16.24 (BUILD 20261205-2610) – krystal.png a všímání si ložisek
- Ložiska se kreslí z `obrazky/krystal.png` (OBR.krystal), šířka 760*exK(y), místo procedurálních střepů.
- Trpaslíci si ložisek všímají sami (`exDepNotice`, dosah `EXDN`=520 sv. jednotek): kdo jde nehlídaně kolem, zamíří tam. U volného ložiska první 3 zůstanou těžit (ubírají hlavní mithril), další pokračují ke krystalu (`d.dxi` = už odmítnuté ložisko). U opevněného ložiska bariéru ničí tolik trpaslíků naráz, kolik se jich u kruhu vejde. Náhodné přiřazení při spawnu zrušeno (`exPickDep` vrací -1).
- v16.25 (BUILD 20261205-2620): krystal ložiska zmenšen na polovinu (380*exK).
- v16.26 (BUILD 20261205-2630): zásoba mithrilu EXC.max 1000 → 3000 (trojnásobek; rychlost těžby beze změny).
- v16.27 (BUILD 20261205-2640): rychlost trpaslíků +20 % (koeficient 1.2 → 1.44 v exStep).

## v16.28 (BUILD 20261205-2650)
- Dosah biče v Khazad-dûmu +19 % (R ×2.1 → ×2.5 pro trpaslíky, ×1.4 → ×1.7 pro Durina). Švih biče navíc opevní ložisko v dosahu (`exDepFort(rg)`, min. 420 jednotek), stejně jako oheň.

## v16.29 (BUILD 20261205-2700) – štítonoši
- Štít už není nepropustný zepředu: štítonoš má „život navíc“. První švih biče nebo první oheň (≥15 snímků v plameni) mu štít sundá (omráčení 28) a on přežije; další zásah ho zabije. Kdo stojí v plameni celou dobu (≥85 % KFD), zemře i se štítem. Skok (stomp) a výbuch vozíku štítonoše zabíjí hned. `d.sh`, `d.sbk` (štít sundán při ohni `EX.fid`), `d.fx` (expozice), nové pole hráče `fid`.
- v16.30 (BUILD 20261205-2710): skok (stomp) štítonoši jen sundá štít (život navíc), druhý dopad zabije.
- v16.31 (BUILD 20261205-2720): štítonoš zemře v plameni po 66 % doby ohně (dříve 85 %).
- v16.32 (BUILD 20261205-2730): rychlejší příliv trpaslíků – interval ×`EXSPF`=.55, strop živých ×`EXSPC`=1.6, spawn střídá všechny otvory (`exPickH`, zamíchané pořadí), víc zpožděných trpaslíků z dalších otvorů naráz.
- v16.33 (BUILD 20261205-2740): odstup trpaslíků EXSEP 150→195, síla 5→6, buňka hashe 150. Při ≥7 aggro trpaslících (`EX.nag`) zahajuje útok jen každý třetí (rotuje podle id a času) – méně animací a plynulejší hra.

## v16.34 (BUILD 20261205-2750)
- Editor: ložiska se kreslí skutečným krystalem (krystal.png, stejná velikost jako ve hře), bílý bod = střed/patka ložiska. V režimu Ložisko/Vozík a zelené: klik na existující objekt ho chytí a táhnutím se přesune (`ED.drag`), klik do prázdna přidá nový.
- Oheň: dokud plamen hoří (EX.fl>0), automaticky opevňuje ložiska v dosahu (`exDepFort(0,true)`, bez zvuku); bič opevňuje při každém švihu (v. 16.28). Nápis u ložiska: „Oheň / bič = ohnivá bariéra“.

## v16.35 (BUILD 20261205-2760)
- Editor: odstraněn můj druhý (duplicitní) krystal, zůstává jen původní herní. Bílý bod + L# značí kotvu. Chycení ložiska táhnutím funguje i kliknutím na tělo krystalu (hledá se k patce i k bodu 130*exK nad ní), poloměr 90 px.

## v16.36 (BUILD 20261205-2800)
- Nový trpaslík se střelnou zbraní (obrazky/crossbow.png, `d.xb`): jeden život (jako obyčejný), spawn ~80 % šance štítonoše (od EW>=3, jen když to není štítonoš). V dosahu aggro (ar*1.15, ne těsně u hráče) se zastaví, 0,5 s (`XBC=30`) nabíjí (červená záře + !, stav 'xchg'), vystřelí červený šíp (`EX.ar`, rychlost `XBV=12`, zásah do hráče = exHurt, životnost 80 snímků), cooldown `XBCD=150`. Omráčení nabíjení ruší.
- Síť: snapshot D má navíc [xc,xb], nový klíč AR (šípy). Klient šípy jen kreslí.

## v16.37 (BUILD 20261205-2810)
- Ložiska se už při startu NEpřichytávají k nejbližší průchozí buňce (`exDepInit`), stojí přesně na souřadnicích z editoru/DB (dřív se 5 z 8 posunulo o 12–45 jednotek). Trpaslíci se k nim dostanou přes pole `exDepF`.
- Výchozí hodnoty v kódu srovnány s DB (2026-12-04 13:43 UTC): 8 ložisek `EXDEP0`, 5 vozíků `EXCART0`.

## v16.38 (BUILD 20261205-2820)
- Ložisko L2: trpaslíci od spawnu [1554,1274] ho ignorovali, protože byli ~570–600 jednotek daleko a poloměr všimnutí `EXDN` byl 520. Zvětšeno na 900; test s reálnou maskou z DB: všech 10 trpaslíků ze spawnu 9 jde těžit L2.
- Duplicitní krystal: L5 [610,806] a L8 [623,836] ležely 30 jedn. od sebe (dva krystaly přes sebe). Smazán starší L5 (DB `khazad_mapa.dep` upraveno SQL i `EXDEP0`), zůstává 7 ložisek, číslování se posunulo (bývalé L6→L5, L7→L6, L8→L7).
- Výchozí `EXS` (spawny) v kódu srovnány s DB (12 míst). Pozn.: headless test nemá přístup k Supabase, mapu z DB je nutné do testu vložit ručně (`exMaskSet`).

## v16.39 (BUILD 20261205-2900)
- Teleport z věže (klávesa T), hra běží dál bez pauzy. T: hráč se přesune na věž (`EXTWL` = [-323,757] v jedn. obrázku, vlevo mimo hrací mapu), je nezranitelný, kamera ukáže celou mapu (zoom jako úvod), u ložisek se objeví čísla (barva = volné/opevněné/vytěžené) a ×počet trpaslíků v okolí, trpaslíci jsou tečky (štítonoš modrá, střelec červená). Výběr: klik na číslo nebo klávesy 1–9 → skok k ložisku (cooldown `TWCD`=480 snímků, nezranitelnost 45 sn.). T znovu = zpět na původní místo bez cooldownu; po `TWMAX`=1200 sn. (20 s) automatický návrat. Neplatí v lokálním coopu na jedné obrazovce (sdílená kamera).
- Stav hráče: pole tw,twc,twt,tox,toy v `EXPF`; snapshot P má index 25 = tw; síť: klávesy 't' a 'p'(index ložiska) v xk. Lišta 'Věž (T)' mezi schopnostmi.

## v16.40 (BUILD 20261205-2910)
- Věž/teleport jde spustit JEN v zóně na cestičce pod věží (`EXTWZ`=[641,1285] jedn. obrázku, elipsa poloměr 330 svět. jedn., y×1.4); jinde T nic nedělá. Nápis „T – věž“ (nebo „Věž za N s“ při cooldownu) se ukáže jen v zóně nad Balrogem. Lišta „Věž (T)“ mezi schopnostmi odstraněna.
- Čísla ložisek v přehledu zmenšena na polovinu (poloměr 14, písmo 17, ×N 12).

## v16.41 (BUILD 20261205-2920)
- Odstraněn popisek „G = zobrazit hranice cest“; klávesa G funguje už jen na profilu TEST (editor), ostatním nedělá nic (dřív přepínala ladicí zobrazení hranic).
- Nápis věže už není nad Balrogem: v zóně se na cestě rozsvítí pulzující modrý kruh s velkým „T / věž“ (nebo „Věž za N s“ při cooldownu).
- V přehledu z věže zmizely tečky u trpaslíků, vidět jsou jen normální sprity.

## v16.42 (BUILD 20261205-2930)
- Kamera: zoom závisí na poloze (`exZy`): od ~40 % výšky mapy se plynule oddaluje až o 20 % v popředí (dřív pevných 0.56, vepředu moc přiblíženo). Platí i pro lokální coop (podle nejnižšího hráče).
- Vlny: fáze 1–5, 6–8, 9–10 na sebe navazují bez čekání. Jakmile se vyspawnuje poslední trpaslík fáze (`EX.left<=0` a prázdná fronta), ukáže se text „Vlny … zvládnuty ♥ +1 · mithril +N %“ a hned (stav 'intro' s `EX.rush=1`, spawn běží) jede další fáze, žijící trpaslíci zůstávají. Výjimka: přechod na bosse (vlna 11) čeká na vyhlazení všech (`alive===0`).

## v16.43 (BUILD 20261205-2940)
- Dopad po teleportu z věže: Balrog místo prostého objevení `spadne` shora (`EX.fall`, `TWFALL`=26 sn., posun sprite o až 1400*exK nad zem, stín zůstává; během pádu nezranitelný a bez ovládání) a při dopadu (`exLand`) vznikne tlaková vlna s 2× větším dosahem než dopad po skoku (`exStompArea`×2 v obou osách). Zabije všechny trpaslíky v elipse včetně štítonošů (štít se strhne a umřou); vizuální prstenec přes `EX.sl` s poměrem os `q`; otřes, částice, text „DOPAD ×N“ od 3 zabitých; net událost 'xs'. Test: 4 z 6 trpaslíků uvnitř 2× elipsy zabito, 2 venku přežili.

## v16.44 (BUILD 20261205-2950)
- Odstup trpaslíků zvětšen: `EXSEP` 195→255, `EXSEPF` 6→8 (test 60 trpaslíků: medián vzdálenosti nejbližšího souseda 186→242 jedn. při perspektivní korekci).
- Pobyt na věži už není časově omezen (žádný automatický návrat, zmizel text „zbývá N s“); návrat jen klávesou T nebo výběrem ložiska. `TWMAX` už se jen nastavuje a nepoužívá.

## v16.45 (BUILD 20261205-2960)
- Čísla „+N“ nad zabitým trpaslíkem zvětšena (písmo 24–29 → 32–38 podle násobiče combo, `exKill`).

## v17.0 – REFAKTORING (větev `refaktor`, BUILD 20261205-2960 → nový při sloučení)
- Celá hra rozdělena z jednoho `index.html` (255 KB) na 57 ES modulů v `js/` (zaklad, ucet, sit, moria, khazad).
  Popis struktury, toku dat a návody „jak přidat level/nepřítele/schopnost“: **docs/ARCHITEKTURA.md**.
- Rozdělení udělal nástroj `tools/migrace/rozdel.js` (acorn + eslint-scope) podle `tools/migrace/moduly.json`:
  proměnné sdílené víc moduly → objekt `S` (`js/zaklad/stav.js`), ostatní přes import/export. Žádné globální proměnné.
- Kód naformátován Prettierem (`.prettierrc.json`), kontrola eslintem (`eslint.config.mjs`) – 0 chyb, 0 varování.
  Odstraněn mrtvý kód (nikde nevolané funkce exLash, exFireBoss, drawAbil, askCode, endRun, mapDef a nepoužívané proměnné).
- Verze: `python3 tools/novy_build.py` zapisuje BUILD do `js/config.js`, `<meta name="build">` a importmapu s `?v=BUILD`
  u každého modulu (proti cache). **BUILD se už neupravuje ručně.**
- Oprava: kontrola nové verze (`checkUpdate`) byla rozbitá – hromadné přepisování BUILD dřív přepsalo i vzor, podle
  kterého se verze hledá. Teď čte `<meta name="build">` z index.html.
- Soubory roztříděny: obrazky/{spolecne,balrog,moria,khazad,zdroje}, zvuky/{hudba,efekty}, videa/{moria,khazad,zdroje},
  SQL do supabase/, dokumentace do docs/. Cesty: tabulka `OBR` (grafika.js), `zvukCesta`/`videoCesta` (zvuk.js).
  Nepoužívané obrázky/video přesunuty do `zdroje/` (nic se nemazalo).
- Testy (`testy/`): deterministický harness (seedovaná náhoda, virtuální čas), scénáře ui/moria/khazad/khazad_vez,
  porovnání stará vs. nová verze – stav hry i obraz pixel po pixelu shodné ve všech kontrolních bodech.
- Supabase: odebrána zbytečná práva TRUNCATE/TRIGGER/REFERENCES anonymní roli, smazána stará 4parametrová
  `uloz_mapu_khazad` (migrace `bezpecnost_odebrat_zbytecna_prava`). Funguje se starou i novou verzí hry.

## v17.1 (BUILD 20261205-3010)
- Oprava: úvodní video Khazad-dûmu (`uvod`, volá ho mapa světa) se nepřehrálo – při třídění bylo omylem
  přesunuto do videa/zdroje/ jako nepoužívané. Teď je ve videa/khazad/uvod_khazad.mp4 a `uvod_khazad` je ve `VIDEA_KHAZAD`.
- Nová kontrola `node testy/soubory.js`: přes parser najde všechny `playVideo(...)`, tabulku OBR a zvuky
  a ověří, že soubory existují ve správných podsložkách (na původní chybě hlásí „CHYBÍ video uvod“).

## v17.2 – OPTIMALIZACE (větev `optimalizace`)
- Obrázky: `tools/obrazky.js` (sharp) vytváří WebP do `obrazky/web/` + `js/zaklad/obrazky-web.js` (otisky zdrojů);
  volá se z `novy_build.py`, převádí jen změněné. Kvalita adaptivně (≥ 34 dB PSNR, alfa bezeztrátově), WebP se použije
  jen když je o ≥ 5 % menší (mapa.jpg a khazad3.jpg zůstávají JPG). 14,3 MB → 6,0 MB. Fallback na originál při chybě.
- Hudba úrovní (hudba, hudba_boss, hudba_khazad) se stahuje/dekóduje až když je potřeba (`nactiZvuk`, `ODLOZENE`);
  dřív se vše stahovalo při startu dvakrát (přehrávač + WebAudio) a dekódovalo do paměti (desítky MB).
  Oprava: když se skladba dodekódovala během hraní, hrála chvíli dvakrát přes sebe.
- Videa: bezeztrátově přeskládána s `faststart` (5 ze 6 mělo index na konci souboru → přehrávání čekalo).
  Nové zakódování nedělám – ušetřilo by 5–25 % za cenu kvality.
- Zkoušeno: kreslení sítě Balroga přes setTransform místo save/restore – dávalo nepatrně jiné pixely a přínos se
  v testu bez GPU nedal prokázat → vráceno. Při nízkém FPS stejně pomáhá automatický úsporný režim (S.LQ).
- Start hry: 22,6 MB → 8,7 MB stažených dat.

## v17.3 (BUILD 20261205-3110) – sloučení a úklid
- Větve `refaktor` a `optimalizace` sloučeny do main (smazat je jde ručně na GitHubu, odsud to proxy nedovolí).
- Smazáno, co už není potřeba: `tools/migrace/` (jednorázový převod na moduly – hotovo), `obrazky/zdroje/`
  (4 nepoužívané obrázky; jsou dál v záloze Balroggame_zaloha a v historii gitu), nepoužívané okno „Připojit kódem“
  (#codebox v index.html + CSS – nikde se neotvíralo; připojení jde přes seznam her).

## Plán: Balrog – Stíny Středozemě (BUILD 20261205-3120)
- Zadání navazující strategické hry (město Khazad-dûm, suroviny, budovy, armáda, mapa, prsteny moci) a můj
  technický rozbor jsou v **docs/STINY_STREDOZEME.md**. Zatím se neprogramuje – nejdřív probíráme s uživatelem.

## v18.0 – MĚSTO KHAZAD-DÛM, krok 1 (BUILD 20261205-3200)
- Server `supabase/mesto.sql` (migrace `mesto_khazad_zaklad`): tabulky `mesto`, `mesto_fronta`; `mesto_def()` (7 surovin,
  16 budov, 10 úrovní, ceny ×1,6/úroveň, časy 2 min → 40 h, sklad 1 000 → 27 000); líné vyúčtování `mesto_vyuctuj`
  (chronologicky po úsecích, strop skladu, zámek řádku); RPC `mesto_stav`, `mesto_stavet` (platba hned, fronta max 2,
  stavby jdou po sobě). Přístup jen s Durinovým prstenem (`dokoncil_khazad`) nebo účet `test`. Ověřeno SQL testy:
  produkce s dokončením stavby uprostřed intervalu (608 zlata = 30/h·5 min + 55/h·zbytek), 5 dní offline → strop
  skladu, opakované otevření nic nepřičte, plná fronta odmítnuta.
- Klient `js/mesto/` (mesto.js, data.js) + `css/mesto.css`: HTML vrstva, suroviny s živým dopočtem, fronta s odpočtem,
  pohled Obraz města (klikací budovy, detail) a Karty, spodní navigace (Město / Armáda brzy / Mapa světa), Esc.
- Mapa světa → Mlžné hory: nové místo „Město Khazad-dûm“ (zamčené bez prstenu, šedé).
- Prsteny: po výhře nad Durinem zpráva o Durinově prstenu a odemčení města; po Gandalfovi text o Naryi (elfí Prsten ohně).
- Obrázky budov od uživatele v `obrazky/mesto/` (zmenšené WebP), mithrilový důl = náhled mapy Khazad-dûmu.

## v18.1 (BUILD 20261205-3210)
- Nové pozadí města od uživatele (16:9, 1672×941) → `obrazky/mesto/mesto_pozadi.webp`; původní čtvercové uloženo
  jako `mesto_pozadi_stare.webp` (použije se jinde). Pohled Obraz města přepnut na poměr 16:9, pozice všech 16 budov
  (`POZICE` v js/mesto/data.js) nastaveny podle nového obrázku.

## v18.2 (BUILD 20261205-3220)
- Telefon na výšku: menu, okna (obchod, nastavení…), mapy i Khazad-dûm na čtvercovém plátně 1:1 (`S.sqUI` v smycka.js).
  Pozadí menu vyplní celý čtverec; prvky navržené pro 16:9 se kreslí do pásu uprostřed přes `virt()` (platno.js),
  kliknutí opravuje `vOff()` v `cpos`. Mapy vyplní výšku a posouvají se prstem do stran (mapPan, klik až po puštění),
  vybrané místo se vycentruje. Na PC beze změny (pixelový test menu shodný).
- Telefon na výšku: ikonky žebříček / celá obrazovka / zvuk / pauza nad obrazem hry (#wrap margin-top, tlačítka top -42px).
- Město na PC: suroviny v jednom řádku s názvem, roztažené přes šířku. Karty budov: cena, čas a tlačítko zarovnané
  dolů (stejná výška karet v řadě).

## v18.3 (BUILD 20261205-3230)
- Telefon na výšku: odstraněna lišta „Pro pohodlnější hraní otoč telefon na šířku“ (#rot) – hra se na výšku hraje normálně.
- Úvodní obrazovka a menu na čtverci zvětšené 1,7× (`S.vk`, virt(fn, k), cpos přepočítá); okna nad menu beze změny.
- Mimo hru (menu, mapy) je plátno na telefonu svisle uprostřed (body:not(.inplay) justify-content center), ve hře
  zůstává nahoře kvůli ovládání pod ním.

## v18.4 – MĚSTO, krok 2: ARMÁDA (BUILD 20261205-3300)
- Server (migrace `mesto_armada_vycvik`, zdroj `supabase/mesto.sql`): sloupec `mesto.armada`, tabulka `mesto_vycvik`,
  `mesto_def()->'jednotky'` (skřet: 30 zlata, 15 železa, 10 dřeva, 60 s; troll: 120 zlata, 60 železa, 40 hlíny,
  5 drahokamů, 300 s), vyúčtování výcviku v `mesto_vyuctuj` (jednotky po jedné), RPC `mesto_cvicit`.
  Ověřeno SQL: platba, 2 z 5 skřetů po 160 s, po dni všech 8, fronta max 2 dávky, bez kasáren troll nejde.
- Klient: záložka Armáda – přehled jednotek (obrázky skřeta a trolla z Morie), celkový útok/obrana/nosnost,
  panely kasáren s výcvikem (−/+/10/max, cena za kus, čas, odpočet „další za / vše za“), tlačítko „Výcvik jednotek“
  na kartách kasáren. Test `testy/mesto.py` rozšířen o záložku Armáda a odeslání výcviku.

## v18.5 – BODY a žebříček Stíny Středozemě (BUILD 20261205-3310)
- Server (migrace `mesto_body_zebricek`, `mesto_odpoved_body`): body města = podíl nákladů (součet všech surovin)
  postavených úrovní na nákladech celého města × 33 000 (`mesto_body`); plně dostavěný Khazad-dûm = 33 000, start 44.
  `mesto_budovy_ted` započítá i doběhlé stavby hráčů, kteří od té doby hru neotevřeli. Veřejné RPC `mesto_zebricek`
  (top 100, skryté účty vynechány) sčítá body všech měst hráče – další města se přičtou (cíl celá Středozem ~300 000).
- Klient: body města v hlavičce („🏆 X b.“), na kartě budovy body a přírůstek za další úroveň, záložka Žebříček ve městě,
  v hlavním žebříčku nová lokace „Stíny Středozemě (města)“.

## v18.6 – Středozem: kraje a výpravy (BUILD 20261205-3400)
- Server (migrace `mesto_kraje_vypravy`, `mesto_bitva_nahodne_ztraty`): 19 krajů (`mesto_kraje`), výpravy
  (`mesto_vyprava`), zásoby krajů po hráčích (`mesto_kraj`), RPC `mesto_vyslat`. Bitva: síla vs. obrana kraje
  se štěstím ±10 %, ztráty podle převahy (troll odolnější), kořist podle nosnosti přeživších; ztráty se zaokrouhlují
  náhodně. Kovárna/Zbrojnice/Válečná síň konečně mají efekt (útok, ztráty, počet výprav).
- Klient: záložka Středozem (`js/mesto/vypravy.js`, data `js/mesto/kraje.js`) – mapa s barevnými kraji podle síly
  armády doma, panel kraje s výběrem jednotek a odhadem, běžící výpravy s odpočtem, hlášení. 10 zamčených měst (boss).
- Telefon na výšku: obraz města i mapa Středozemě ve čtverci 1:1 s posouváním do stran; čísla a popisky budov o 20 % menší.
- Oprava iPhonu: rozmazaná kopie obrázku města (CSS `filter: blur`) přetékala přes horní lištu – nahrazena předem
  rozmazaným obrázkem `obrazky/mesto/mesto_pozadi_rozmazane.webp`; hlavička má odsazení pod pruhem s baterkou.

## v18.7 – 8 říší podle mapy uživatele (BUILD 20261205-3410)
- Kraje sloučeny do 8 říší podle nákresu uživatele: Lindon, Arnor, Eriador, Rhovanion, Rohan, Gondor, Ithilien, Mordor
  (migrace `mesto_rise_8`; staré zásoby krajů smazány, žádná výprava nebyla rozjetá).
- Každá říše má jedno hlavní město s bossem: Šedé přístavy, Angmar, Roklinka, Erebor, Železný pas, Minas Tirith,
  Minas Morgul, Barad-dûr. Obrázky od uživatele v `obrazky/mesto/mesta/<id>.webp` (kulatý náhled na mapě, velký v panelu).
- Cílové body: Khazad-dûm 33 000 + 8 měst ≈ 33 000 → celá Středozem ≈ 300 000.

## v18.8 – poznámky pro případné zveřejnění (BUILD 20261205-3420)
- Hra je soukromá (autor + ~5 kamarádů). Seznam toho, co by bylo nutné opravit při zveřejnění
  (obrázky, videa, hudba, texty, Tolkienova práva, přihlášení, podvádění se skóre, GDPR), je v `docs/VEREJNA_VERZE.md`.

## v18.9 – nápověda a stránka Příběh podle aktuální verze (BUILD 20261205-3430)
- Nápověda (`js/zaklad/napoveda.js`): 8 stránek – Cesta hrou (mapa, prsteny), Khazad-dûm, Moria, Ovládání (+ věž T),
  Více hráčů (Moria i Khazad-dûm, oživení ohněm), Účet a obchod (+ žebříčky), Stíny Středozemě – město,
  Armáda a výpravy. Podnadpis = řádek končící dvojtečkou (zlatě).
- Telefon na výšku: nápověda se kreslí přes celý čtverec s větším písmem a zalamováním (`drawHelpCtverec`),
  bez ztmavení pásů nad a pod (smycka.js).
- `pribeh.html`: aktualizováno – hotové věci (Khazad-dûm, Moria, prsteny, více hráčů, žebříčky, Stíny Středozemě:
  město, armáda, 8 říší), plán (dobývání hlavních měst minihrami, jednotky, rasy a strach, rozvoj Balroga,
  síla prstenů), tabulka prstenů, nepřátelé.

## v19.0 – Mlžné hory, hranice bez mezer, města na mapě světa (BUILD 20261205-3440)
- Nová říše **Mlžné hory** (`mlzne`, migrace `mesto_rise_mlzne_hory`; obrana 250, hlavní město = tvůj Khazad-dûm).
- Hranice všech 9 říší sdílejí body (bez mezer; výjimka okraje mapy a ostrovy) – `js/mesto/kraje.js`.
- Mapa světa (Hrát): přidána hlavní města 8 říší (zamčená, zpráva „souboj se strážcem připravujeme“),
  doplňková kola Cirith Ungol (u Minas Morgul) a Starý hvozd (tajné, Bombadil); místo „Mordor“ je Barad-dûr.
  Popisek místa může být vlevo/vpravo/nad/pod (`lp: 'l'|'r'|'u'|'d'`).
- Nápověda a pribeh.html upraveny (9 říší, doplňková kola).

## v19.1 – editor míst na mapě (G, účet TEST) a fotka Khazad-dûmu (BUILD 20261205-3450)
- Polohy všech míst (mapa světa, Mlžné hory, mapa Středozem ve městě) jsou v `js/zaklad/mista.js` (zlomky obrázku);
  úpravy z editoru v DB `mapa_mista` (`supabase/mapa_mista.sql`, RPC `nacti_mista` / `uloz_mista` jen pro TEST).
- Editor `js/zaklad/mapa-editor.js`: na otevřené mapě G (účet TEST) – tažení myší, Tab, šipky (Shift ×10),
  L strana popisku, R výchozí, Z zpět, Enter uložit, G/Esc konec. Na mapě světa je navíc bod Khazad-dûm pro mapu Středozem.
- Mapa Středozem: Khazad-dûm má kulatý náhled hlavního obrázku města.

## v19.2 – odkaz na interaktivní mapu (BUILD 20261205-3460)
- `pribeh.html`: sekce „Užitečné odkazy“ dole – https://middle-earth-interactive-map.web.app/

## v19.3 – skrytá místa, editor hranic říší (BUILD 20261205-3470)
- Mapa světa: Cirith Ungol, Starý hvozd a Fangorn vidí jen účet TEST (`skryte`, `MAPS[0].locs` je getter nad `vse`).
- Editor míst (G): klávesa K přepne režim **Hranice** – táhni bod obrysu říše, body se stejnými souřadnicemi
  v sousedních říších se posunou s ním; šipky, Z zpět, R všechny hranice výchozí, Enter uloží (RPC `uloz_kraje`,
  sloupec `mapa_mista.kraje`, migrace `mapa_kraje_editor`). Strategická mapa čte obrysy přes `obrys(id)` v mista.js.

## v19.4 – nová mapa Středozemě ve vyšším rozlišení (BUILD 20261205-3480)
- `obrazky/spolecne/mapa.jpg` nahrazena verzí od uživatele (originál 7680 × 4320, do hry zmenšeno na 3840 × 2160, JPG q82).
- Zarovnání staré a nové mapy (SIFT + RANSAC, rms 0,2 px): měřítko 1,00265, posun (−1,7; −0,6) px v prostoru 1920 × 1080.
  Tímto převodem přepočítány výchozí polohy míst (mista.js), obrysy a štítky říší (kraje.js) i úpravy z editoru v DB
  (`mapa_mista.mista`). Souřadnice zůstávají v prostoru 1920 × 1080 / zlomky obrázku.

## v19.5 – editor míst: menší panel dole (BUILD 20261205-3490)
- Panel editoru (místa i hranice) přesunut z horní lišty do malého průhledného pruhu vlevo dole (`panel()` v mapa-editor.js);
  H skryje/ukáže řádek s klávesami. Hlášky editoru jsou nad panelem.

## v19.6 – zoom kolečkem na mapě (BUILD 20261205-3500)
- Mapa světa i Mlžných hor: kolečko myši přibližuje 1–4× kolem kurzoru (pro všechny hráče i v editoru), přiblížená
  mapa se posouvá tažením (po tažení se klik na místo nespustí). `mapRozmer()` vrací {x, y, w, h}; editor a hover
  počítají s posunem y. Při změně mapy se zoom vrátí na 1×. V editoru tažení mimo bod posouvá mapu.
- Mapa světa: místa (hlavní města, Mlžné hory) se kreslí jako kulaté náhledy s názvem kurzívou a zámkem – stejně jako strategická mapa Středozem ve městě, jen bez barevných krajů (BUILD 20261205-3510). Hranice krajů se upravují v DB (mapa_mista.kraje).
- Oprava vzhledu Khazad-dûm: obrazky/balrog/balrog3.webp (2048×2025, stejný poměr jako dřív, ×2,278); tělo a bič (balrog3_tel/_bic.webp) z něj dělá tools/rozdel_bic.py se stejnou trasou TR3 přepočítanou podle REF3. Staré PNG odstraněny.

## v20 – Gandalfův štít, dropy předmětů, Stíny: tržiště, enchanty, fronta (BUILD 20261205-4400 a 4410)
- Moria: Gandalf má `S.g.sh` (štít, snímky) a `S.g.shc` (odpočet). Každých 7–11 s štít na 3 s; po zásahu
  `inv` 90 + `sh` 150. Zásah do štítu → `gOdraz()` (jiskry, žádné poškození). Síť posílá sh/shF v poli G.
- Dropy: `js/ucet/predmety.js` – šance 0,05 % za zabitého nepřítele (účet TEST 3 %), padá jen nevlastněný
  předmět, sebere se přejitím (v síťové hře jen vlastním Balrogem, dropy dělá jen hostitel/sólo). Nasazený
  Ohnivý bič = bič se dobíjí o 20 % rychleji, Křídla stínu = skok o 20 % rychleji (`predmetCD`).
  Server: `hraci.predmety`, `hraci.nasazene`, RPC `pridej_predmet`, `nastav_predmety` (supabase/predmety.sql).
- Stíny: `supabase/mesto_rozsireni.sql` (aktuální verze mesto_def / vyuctuj / bitva / odpoved / stavet).
  Pozor: supabase/mesto.sql je v těchto funkcích starší než server.
- Návrhy achievementů, doplnění Inventáře a staty z úrovně: docs/NAVRHY_ACHIEVEMENTY_INVENTAR.md.

## v21 – Enchantování předmětů (BUILD 20261205-4420)
- Server: `supabase/enchantovani.sql`. Inventář je v `hraci.inventar` (jsonb):
  `{veci: [{u, id, en}], nasazeno: {bic, kridla}, svitky, prsteny: {moria|khazad: {en, ztracen}}}`;
  staré sloupce predmety/nasazene se do něj přenesly. Ceník a rizika v `inv_def()`.
- RPC: `inv_nasadit`, `inv_koupit` (Bič Masoštíp 100 000 / Křídla padlého anděla 150 000 tokenů),
  `inv_svitky` (svitek 10 000 tokenů = temná energie (dřív 1000), od BUILD 4490; dřív 1000 mithrilu; nutné Tržiště),
  `inv_enchant` (náhoda jen na serveru).
- Enchant: +1…+3 bez rizika, +4…+11 šance rupnutí 11/14/21/31/42/56/71/88 %. Svitek se spotřebuje vždy.
  Rupnutá věc zmizí; rupnutý prsten je `ztracen` (nejde nasadit), dokud hráč znovu nezabije bosse
  (`ulozit_skore` s dokončením → prsten +0).
- Klient: okno enchantu v `js/ucet/inventar.js` (`E`, `kresliEnchant`), výsledek se zapíše až po animaci
  (`prevezmi`). Každý enchant věci = přebíjení −3 % navíc (`predmetCD`). Enchant prstenu zatím jen ukazatel.
- Nákup na Tržišti: `zboziPanel()` v `js/mesto/mesto.js`.

## v22 – sloty na bič a křídla, zrušení stavby, skóre Khazad-dûmu (BUILD 20261205-4440)
- Inventář: `SLOTY_VECI` (křídla vlevo nad prstenem, bič vpravo u druhé ruky); klik na slot věc sundá.
- Město: `supabase/mesto_zruseni.sql` – RPC `mesto_zrusit(nick, pin, id)` vrátí celou cenu (mesto_cena),
  zruší i vyšší úrovně téže budovy ve frontě a přeplánuje zbytek fronty. Tlačítko ✖ ve frontě (2 kliky).
- Khazad-dûm: průběžné uložení po pádu Durina si pamatuje id řádku (`EX.sidP`, Promise) a konečné uložení
  ho navýší přes `navysit_skore` (celkové skóre), místo aby zakládalo druhý řádek žebříčku.
- Prsteny a město (BUILD 20261205-4450, `supabase/mesto_prsteny.sql`): nasazený Durinův prsten +10 %,
  Gandalfův (Prsten Morie) +20 % produkce surovin (`mesto_prsten_bonus`, přičte se k runě těžby v
  `mesto_vyuctuj`; klient: `stav.prsten_bonus`). Před změnou prstenu / enchantem prstenu se město vyúčtuje.
  Od BUILD 20261205-4460 přidá každý enchant nasazeného prstenu +3 % (Gandalfův +11 = +53 %).
- Automatická aktualizace (`js/zaklad/aktualizace.js`, BUILD 20261205-4470): dřív se hra načetla i v pauze
  (pauza se zapíná sama při přepnutí okna) → hráč přišel o rozehrané kolo. Teď se načte jen na titulní
  obrazovce / po konci kola, nikdy při `S.state === 'play'`, pauze, Khazad-dûmu, Ereboru ani síťové hře.
- Runy města (Mithrilové žíly) mají místo obrázku svitku jednoduchou grafiku: `runa(id, stupen)` v
  `js/mesto/mesto.js` (SVG znak v kameni, `.m-runa`, rozsvícená od 1. stupně). Runy se budou předělávat.
- Vrácený rupnutý prsten (BUILD 20261205-4500): `ulozit_skore` vrací `inventar`; `submitScore` (Moria) a
  `exSubmit` (Khazad-dûm) ho hned zapíšou do `S.acct.inventar`, prsten je v Inventáři bez obnovení stránky.

## v23 – animace enchantu podle videa, záře předmětů, zvuky (BUILD 20261205-4510)
- Okno enchantu (`js/ucet/inventar.js`): čtverečky se 1,6 s (`PRIBLIZ`) přibližují, mezi nimi roste jiskřící
  koule (`koule`, `jiskrKoule`) a k rámečkům přeskakují výboje (`vyboj`); po překrytí záblesk a 0,2 s napětí
  (`NAPETI`), pak úspěch = záblesk, zlaté paprsky a mrak jisker (`vybuch`) + 3 s zlatých salv, nebo rupnutí =
  zešednutí, praskliny a šedé střepy (`strepy`). Efekty jsou oříznuté oknem.
- Záře předmětu podle enchantu (`barvaEnchantu`, `auraEnchant` v `kresliVec`): +4 světlý jemný oheň →
  +10 ostře červený, +11 královsky modrý; plameny = protažené měkké chuchvalce stoupající kolem předmětu.
- Zvuky (`js/zaklad/zvuk.js`): `enchJiskry` / `enchOk` / `enchRup` → soubory zvuky/efekty/enchant_jiskreni,
  enchant_uspech, enchant_prasknuti (.mp3); dokud chybí, hrají syntetické náhrady (`praskot`).
- Zvuky enchantu nahrané (ElevenLabs SFX v3): zvuky/efekty/enchant_jiskreni, enchant_uspech, enchant_prasknuti.
- Moria (BUILD 20261205-4520): dotyk Gandalfa ho nezraní – zraní Balroga (`hurt`, ubere život). Gandalf jde
  zasáhnout jen plamenem, bičem (a společným výbuchem ve více hráčích). Při skoku (dashT) dotyk nic nedělá.

## v24 – nové úvodní video Khazad-dûmu, hudba města
- `videa/khazad/uvod_khazad.mp4` nahradilo `uvod.mp4` (levely.js, mapa-sveta.js, `VIDEA_KHAZAD`).
- Smazán `obrazky/spolecne/pozadi.png` (+ jeho WebP) – hra ho nepoužívala.
- Hudba ve městě (Stíny Středozemě): `hudba_mesto` → `zvuky/hudba/LineageII/Lineage 2 - Giran Theme.mp3`
  (mapa `SOUBOR_HUDBY` v zvuk.js, stahuje se až při otevření města, hlasitost 70 %). Ostatní skladby
  v `zvuky/hudba/LineageII/` jsou zatím nevyužité (na později). Pozor: je to komerční soundtrack (NCSOFT).

## v25 – aura enchantu přímo na Balrogovi (náhled v inventáři)
- Nasazená křídla / bič s enchantem +4 a víc: záře kolem vrstvy (za Balrogem), nádech barvy na vrstvě, plameny
  z obrysu vrstvy, u +11 světle modré blesky (`auraNaBalrogovi` v inventar.js). Prsten na Balrogovi nesvítí.
- Vrstvy: bič = `<obrázek>_bic`, křídla = `obrazky/balrog/<obrázek>_kridla.webp` z `tools/kridla_maska.py`
  (balrog z HD vrstvy kridla.png, balrog2/3 z ručních obrysů + tmavé pixely bez biče). Zatím jen v inventáři,
  do hry se přidá po doladění.

## v26 – pauza, Trůnní síň, Temná svatyně
- Pauza Morie má položku „Žebříček Moria“ (openBoard jde otevřít z pauzy). Ukončení Khazad-dûmu z pauzy vede do menu Hra (`S.menuSub = 1`), ne na mapu.
- Trůnní síň: obchod s vylepšeními odebrán, místo něj tlačítko do Inventáře (`doInventare`: město se skryje, `S.mestoInv` drží hudbu města, `S.invZpet` vrátí do města po zavření Inventáře).
- Vzácné zboží (bič, křídla, svitky enchantu) se přesunulo z Tržiště do Temné svatyně; server `inv_svitky` vyžaduje temna_svatyne ≥ 1 (chyba `bez_svatyne`).

## v27 – svítící enchanty ve hrách
- Kreslení aury je v `js/zaklad/aura.js` (barvaEnchantu, auraEnchant pro čtverečky, auraNaBalrogovi pro vrstvu
  křídel / biče, auryVybaveni(sk) = nasazené věci s enchantem ≥ 4). Funkce kreslí do předaného kontextu.
- Moria (`moria/kresleni.js drawBalrog`), Khazad-dûm (`khazad/kresleni.js`, body přes síť `MP.pt` / `WM.ptT`)
  a Erebor (`auraDil`, `auraBic` – maskou jsou přímo díly kridlo_leve / kridlo_prave / bic).
- Jen vlastní Balrog hráče (ne síťová hra, v místní kooperaci jen hráč 1); vypnuto při nízké kvalitě (S.LQ).

## v28 – videa menu a výpravy
- `videa/spolecne/menu_top.mp4` nahrazeno verzí 1920×1080 (autor nahrál menu_4k.mp4 v HEVC → převedeno do H.264
  CRF 20, HEVC Firefox nepřehraje); `obrazky/spolecne/menu_top.jpg` = jeho první snímek.
- `videa/spolecne/dupkaj.mp4` (H.264 1280 px, z HEVC 21 MB → 3,4 MB): pustí se ve městě při kliknutí na
  „Vyslat výpravu“ (`videoUtoku` ve vypravy.js), zvuk 100 %, hudba města se ztiší (`S.mestoVideo`), klik / Esc přeskočí.

## v28 – nový Inventář: dovednostní body a trvalá vylepšení (BUILD 20261208-0070)
- Schopnosti (Oheň `dosah`, Bič `bic`, Křídla `dash`, Velikost `mensi`) se vylepšují 1 dovednostním bodem
  (úroveň − 1 − vložené stupně), RPC `schopnost`; `UPG[].bod` v `js/ucet/obchod.js`, `bodyVolne()`, `xpInfo()`.
- Trvalá (tokeny): Životy (základ 1, max 5), Poškození bossům (+4 %/stupeň), Kritický zásah (+2 %/stupeň),
  Obrana (+1 %/stupeň vykrytí zásahu), Rychlost, Přebíjecí doby. Pořadí v levém sloupci (6 míst), schopnosti ve
  spodní řadě od 2. místa. Poškození/Obrana platí v Morii a Khazad-dûmu (Erebor zatím ne), Životy jen v Morii.
- Server: viz `supabase/inventar_schopnosti.sql` (jednorázové vrácení tokenů, nový ceník).
- Úprava (BUILD 20261208-0080): všechna vylepšení (i trvalá) stojí 1 dovednostní bod, tokeny se za dřív utracená vrátily;
  XP = tokeny; Poškození +5 %/stupeň (max 25 %); pořadí Životy, Obrana, Poškození, Kritický zásah, Rychlost, Přebíjení;
  RPC `body_reset` (tlačítko Reset bodů, potvrzuje se druhým klikem). Ceník `ceny_obchodu` je prázdný a nepoužívá se.
