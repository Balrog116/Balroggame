# Architektura hry Balrog

Hra je čistý JavaScript (ES moduly) bez build kroku. GitHub Pages ji spouští přímo:
`index.html` → `js/main.js` → všechny moduly. Nic se nekompiluje ani nebalí.

## Složky

```
index.html            kostra stránky (HTML prvky, odkaz na CSS, importmapa, načtení js/main.js)
css/hra.css           vzhled stránky (plátno, tlačítka, dialogy)
js/
  main.js             vstupní bod – importuje systémy v pevném pořadí a spustí hru
  config.js           BUILD (číslo verze) a výchozí herní hodnoty CFG (přepisuje je hodnoty.json)
  zaklad/             jádro: stav, plátno, grafika, zvuk, hudba, video, vstup, menu, pauza, mapa světa, smyčka
  ucet/               Supabase, účet (nick + PIN), žebříček, obchod, skiny
  sit/                online multiplayer, seznam her, lokální coop
  moria/              úroveň Moria (vlny skřetů, Gandalf)
  khazad/             úroveň Khazad-dûm (trpaslíci, ložiska, vozíky, věž, Durin, editor mapy)
  zaklad/registr-levelu.js  JEDEN seznam levelů (karty Levelů, mapa světa, záložky žebříčku, bot); akční levely,
                      engine i město se stahují až při vstupu (dynamický import), ne při startu stránky
  erebor/             engine akčních levelů: engine.js (otevření/zavření, stav, háčky), snimek.js (smyčka,
                      pohyb, kamera, kreslení), akce.js (bič, oheň, skok, lano), ovladani.js (tlačítka, dotyk), js/balrog/ (společná postava Balroga: postava.js, kresba.js, data.js, dily.js, obrazky.js), castice.js (částice, záře),
                      souboj.js (životy, nabíjení, skóre), hud.js (ukazatele), level-zaklad.js / level-sablona.js
                      + level Erebor: level-erebor.js, drak.js (kreslení), drak-ai.js (AI), drak-data.js (útoky)
  angmar/             level Angmar na tomtéž enginu (level-angmar.js = háčky, angmar.js = svět a vlny,
                      zasahy.js, kresba.js, mapa-akty.js = data pro editor,
                      data.js = akty, chodníky, vlny a statistiky nepřátel, editor.js = editor TEST)
  mesto/              strategická část: mesto.js (otevření, server, vykreslení) + jadro.js (sdílený stav M,
                      výpočty), stavby.js, obchody.js, armada.js, oznameni.js, tutorial.js, zebricek.js,
                      vypravy.js, data.js, kraje.js – viz níže
obrazky/              spolecne/ balrog/ moria/ khazad/          (viz obrazky/CO_SEM_PATRI.txt)
                      web/ = automaticky vytvořené menší WebP verze (tools/obrazky.js), neupravovat ručně
zvuky/                hudba/ efekty/                             (viz zvuky/CO_SEM_PATRI.txt)
videa/                moria/ khazad/                            (viz videa/CO_SEM_PATRI.txt)
hodnoty.json          herní hodnoty pro ladění bez zásahu do kódu (generuje tools/tabulka_na_json.py z tabulka/)
supabase/             SQL skripty databáze (tabulky, RPC funkce)
testy/                automatické deterministické testy (viz testy/README.md)
tools/                novy_build.py (verze + importmapa), rozdel_bic.py, tabulka_na_json.py, obrazky.js (WebP)
docs/                 ARCHITEKTURA.md (tento soubor), POZNAMKY_VYVOJAR.md (aktuální stav), archiv/ (stará historie), NAVOD.txt
```

Ikony (`ikona-*.png`, `ikonka-funko*`) a `manifest.webmanifest` zůstávají v kořeni – prohlížeče a
nainstalovaná aplikace je hledají tam.

## Jak spolu systémy mluví

* **Importy/exporty.** Každý modul exportuje jen to, co potřebují jiné moduly. Hlavička modulu
  (řádky `import { … } from '…'`) je tak přesný seznam, na čem modul závisí – to je jeho rozhraní.
* **Sdílený stav `S`** (`js/zaklad/stav.js`). Proměnné, které čte a mění víc systémů (např. `S.state`,
  `S.paused`, `S.acct`, `S.coop`), jsou vlastnosti jednoho objektu místo globálních proměnných.
  V `stav.js` je přehled, který modul kterou vlastnost zakládá.
* **Stav úrovně Khazad-dûm `EX`** (`js/khazad/svet.js`). Objekt s trpaslíky (`EX.dw`), ložisky (`EX.dep`),
  vozíky (`EX.ct`), šípy (`EX.ar`), kamerou, vlnou atd.
* **Kontext hráče.** Ve více hráčích se data hráče „nahrají“ do aktivních proměnných a funkce běží
  jakoby pro jednoho hráče: `asP(i, fn)` v Morii (`zaklad/hraci.js`), `exAs(i, fn)` v Khazad-dûmu
  (`khazad/hraci.js`, seznam polí hráče je `EXPF`).
* **Moduly bez globálních proměnných.** Nic se neukládá do `window`. Moduly běží ve striktním režimu.

## Herní smyčka

`zaklad/smycka.js` → `loop()` každý snímek:
1. vstupy (`pollPad`, `locPoll`),
2. simulace podle situace: klient online `guestStep`, Khazad-dûm `exStep` (`khazad/krok.js`),
   Moria `update` (`moria/hra.js`; start a vlny `moria/prubeh.js`, zásahy `moria/zasahy.js`), v pauze nic,
3. síť `netTick` (host posílá snímky stavu),
4. kreslení: Moria `draw` (`moria/kresleni.js`, postavy `moria/kresleni-postavy.js`), překryvné obrazovky (pauza, žebříček, obchod,
   nastavení, skiny, mapa světa), Khazad-dûm `drawEx` (`khazad/kresleni.js`, HUD `khazad/hud.js`), editor, síťové obrazovky.

Úroveň se vybírá na mapě světa (`zaklad/mapa-sveta.js`, pole `MAPS` – každé místo má funkci `go()`):
Moria startuje `startGame()` (`moria/prubeh.js`), Khazad-dûm `exOpen()` (`khazad/khazad.js`).

## Jak přidat…

### Novou úroveň
**Akční level (doporučeno):** zkopírovat `js/erebor/level-sablona.js` (postup v hlavičce) + jeden řádek
v `js/zaklad/registr-levelu.js` + řádek v tabulce `levely` na serveru. Následující postup je pro úroveň
s vlastní smyčkou (jako Khazad-dûm):

1. Vytvoř složku `js/<uroven>/` s moduly podle vzoru Khazad-dûmu: stav úrovně (jako `svet.js`),
   `otevri/zavri` + krok simulace (jako `khazad.js` + `krok.js`), kreslení (jako `kresleni.js`).
2. V `zaklad/smycka.js` přidej větev simulace a kreslení (podle vzoru `EX.on` → `exStep` / `drawEx`).
3. Na mapu světa (`MAPS` v `zaklad/mapa-sveta.js`) přidej místo s funkcí `go()`, která úroveň otevře.
4. Importuj hlavní modul úrovně v `js/main.js`.
5. Obrázky dej do `obrazky/<uroven>/` a zapiš je do tabulky `OBR` v `zaklad/grafika.js`.
6. `python3 tools/novy_build.py` (zapíše nové moduly do importmapy).

### Nového nepřítele v Khazad-dûmu
* **Vznik:** `exSpawn` v `khazad/vlny.js` – trpaslík je objekt v `EX.dw`; druh určují příznaky
  (`sh` = štítonoš, `xb` = střelec). Přidej nový příznak a šanci výskytu podle vlny.
* **Chování:** krok trpaslíků je v `exStep` (`khazad/krok.js`); speciální chování dej do vlastního
  modulu (vzor: `khazad/strelci.js` – funkce `exXb` volaná z kroku trpaslíka).
* **Vzhled:** výběr obrázku `exDI` a kreslení `drawDwarf` v `khazad/kresleni-postavy.js`.
* **Síť:** pokud má nový stav, který musí vidět klient, přidej ho do snímku v `khazad/sit.js`
  (`exSendSnap` / `exApply`).

### Nového nepřítele v Morii
* vznik `spawn` (`moria/nepratele.js`), chování v `update` (`moria/hra.js`), kreslení `drawEnemy`
  (`moria/kresleni-postavy.js`), body `ptsOf`/`tier` (`moria/plamen.js`), síť `pk`/`unpk` (`sit/moria-sit.js`).

### Novou schopnost
* Moria: `moria/schopnosti.js` (vzor bič/zmenšení/skok), klávesa v `zaklad/vstup.js` (dotyk `zaklad/vstup-dotyk.js`).
* Khazad-dûm: `exPStep` v `khazad/balrog.js` (vstup přes `exInputP` v `khazad/hraci.js`), stav hráče
  přidej do `EXPF`, ať se ukládá pro každého hráče zvlášť.

## Město Khazad-dûm (strategická část „Stíny Středozemě“)

* **Server je zdroj pravdy** (`supabase/mesto.sql`): tabulky `mesto` (suroviny, úrovně budov, čas posledního
  vyúčtování) a `mesto_fronta` (stavby s časem dokončení). Definice ekonomiky (ceny, časy, produkce, kapacita
  skladu) jsou ve funkci `mesto_def()` – jediné místo pro vyvážení. Veřejné RPC: `mesto_stav(nick, pin)` a
  `mesto_stavet(nick, pin, budova)`. Každé volání nejdřív „vyúčtuje“ uplynulý čas (`mesto_vyuctuj`): produkce
  po úsecích mezi dokončenými stavbami, strop = kapacita skladu, zamčený řádek → nic se nezapočítá dvakrát,
  funguje i po dnech zavřené hry. Přístup: Durinův prsten (`hraci.dokoncil_khazad`) nebo účet `test`.
* **Klient** (`js/mesto/`): `mesto.js` je HTML vrstva nad plátnem (ne canvas – lepší posouvání a text na mobilu),
  `data.js` názvy surovin, SVG ikony, popisy a pozice budov v obrázku města (`POZICE`, v %). Klient mezi dotazy
  jen dopočítává zobrazení a odpočítává časovače; po doběhnutí stavby se zeptá serveru. Pohledy „Obraz města“
  (výchozí na PC) a „Karty“ (výchozí na mobilu), volba se pamatuje. Vstup: mapa světa → Mlžné hory →
  „Město Khazad-dûm“. Při otevřeném městě se klávesy do hry nepouštějí.
* **Obrázky:** `obrazky/mesto/<id budovy>.webp`, pozadí `mesto_pozadi.webp`. Vlastní ikony surovin lze dát do
  `obrazky/mesto/ikony/<surovina>.png` (zlato, zelezo, drevo, hlina, drahokamy, mithril, temna, tokeny) –
  mají přednost před SVG.
* **Nová budova:** přidej ji do `mesto_def()` (SQL, nasadit migrací), obrázek do `obrazky/mesto/`, popis a
  pozici do `js/mesto/data.js`.
* **Armáda a výcvik:** jednotky v `mesto_def()->'jednotky'` (cena a čas za kus, statistiky, budova, minimální úroveň).
  Tabulka `mesto_vycvik` = dávky výcviku (jednotky přibývají po jedné, každá `cas1` s; čas ×0,92 za úroveň kasáren nad 1),
  vycvičené počty v `mesto.armada`. RPC `mesto_cvicit(nick, pin, jednotka, pocet)`, fronta max 2 dávky na budovu.
  Klient: záložka Armáda (`armadaPohled` v mesto.js), obrázky jednotek `obrJednotky` v data.js (postavy z Morie).
  **Nová jednotka:** přidej ji do `mesto_def()` a obrázek do `OBR_JEDNOTEK` v data.js.
* **Body a žebříček:** `mesto_body(budovy)` = podíl nákladů postavených úrovní × 33 000; RPC `mesto_zebricek()` sčítá
  body všech měst hráče (záložka Žebříček ve městě, lokace „Stíny Středozemě“ v hlavním žebříčku).
* **Kraje a výpravy (rabování):** definice krajů (střed na mapě, obrana, zásoby) v `mesto_kraje()`; každý hráč má
  své kraje – zásoby v `mesto_kraj` (bez řádku = plný, obnova za 24 h). Výpravy v `mesto_vyprava` (tam → bitva při
  příchodu `mesto_vyprava_bitva` → zpet → hotovo s hlášením, drží se posledních 15). RPC `mesto_vyslat(nick, pin, kraj,
  {"skret": n, ...})`. Cesta = vzdálenost od Morie / 100 × rychlost nejpomalejší jednotky (min). Kovárna +5 % útoku,
  Zbrojnice −4 % ztrát, Válečná síň +1 výprava za 2 úrovně. Klient: `js/mesto/vypravy.js` (záložka Středozem – mapa
  `obrazky/spolecne/mapa.jpg` s SVG obrysy), obrysy, popisy a hlavní města (zamčená, boss; obrázky `obrazky/mesto/mesta/<id>.webp`) v `js/mesto/kraje.js`.
* Test: `python3 testy/mesto.py` (odpovědi serveru podstrčené z `testy/data/mesto_stav.json`).

## Načítání a výkon

* **Obrázky:** hra načítá WebP z `obrazky/web/` (o ~58 % menší), když existuje a sedí otisk zdroje
  (`js/zaklad/obrazky-web.js`); jinak původní PNG/JPG. WebP vytváří `tools/obrazky.js` automaticky při
  `novy_build.py` – převádí jen změněné obrázky, kvalitu volí tak, aby věrnost barev byla ≥ 34 dB, průhlednost
  zůstává přesná. Herní smyčka startuje, až jsou načtené všechny obrázky (hra tak nikdy nekreslí bez nich).
* **Hudba:** menu a prolog se stahují hned; hudba úrovní (`ODLOZENE` v `zaklad/zvuk.js`) až když je potřeba –
  Khazad-dûm už při výběru na mapě (stáhne se během úvodního videa), boss dvě vlny předem.
* **Videa:** stahují se až při přehrání; jsou uložená s `faststart` (přehrávání začne hned, ne až po stažení).
  Nové video před nahráním: `ffmpeg -i vstup.mp4 -c copy -movflags +faststart videa/<úroveň>/jmeno.mp4`.
* **Kreslení:** Balrog v Khazad-dûmu se kreslí jako deformovaná síť dílků (animace) – nejdražší část snímku.
  Při nízkém FPS se hra sama přepne do úsporného režimu (`S.LQ`, `zaklad/smycka.js`), kde se kreslí bez sítě.
* Při spuštění hra stáhne ~8,7 MB (dřív 22,6 MB). Erebor, Angmar a město se nestahují při startu
  (`registr-levelu.js`, `import()`); Erebor se začne stahovat už na mapě světa (`predNactiLevel`).
* **Postava Balroga** (`js/balrog/` + enchanty v `zaklad/aura.js`; akční levely a Inventář): 10 WebP dílů (~0,9 MB)
  se po startu menu v klidu stáhnou a hned dekódují (`nactiPozdeji`, `Image.decode()`), Inventář i levely je pak
  mají bez čekání. Ve snímku se nic neměnného nepočítá znovu: síť biče jednou za pózu (sdílí ji záře, bič
  i rozzáření), váhy záře křídel u spoje; záře biče (`zareSit`) skládá měkké halo
  v malém plátně a na obraz ho kreslí jedním obrázkem (dřív 56 kopií přes celou plochu biče); záře křídel se předkreslí
  jednou (`zareKridla`) a pulzuje jen průhledností. Postava s enchantem +10: GPU kreslí ~2,7 M pixelů za snímek místo
  ~28 M, drawImage 1243 místo 1821 (měřeno na plátně 520 × 520).
  Dál: oheň na hlavě kreslí proužky po 6 px (dřív 3 px), záře ohně je předkreslený sprite (`zareOhne`) místo gradientu
  každý snímek a záře biče jde přes hrubší síť (`bicSitHruba`, 20 dílků, telefon 14). Volání kreslení za snímek:
  bez enchantu 797 → 621, +10/+11 1246 → 907. Změny kreslení postavy ověřovat pixelově botem (`--zaklad`/`--porovnej`,
  scénáře `erebor angmar inventar bic bic_hra`) i s enchanty – bot běžně nekreslí záři biče ani oheň prstenu: dočasně nastavit enchant
  biče, křídel a prstenu (`PRSTEN.en` v `js/balrog/data.js`) na +4, +9, +10, +11 a porovnat (necommitovat).
* **Paměť:** po odchodu z akčního levelu engine volá háček `uvolni()` – level zahodí obrázky, engine díly
  Balroga, zmenšené kopie a pomocná plátna, plátno se zmenší na 1 × 1 (mobil po několika levelech nepadá).
* **Částice a záře:** dohořelé částice se vyřazují jedním průchodem bez `splice` (`pohniCastice` v `util.js`,
  `castice.js`), záře jsou předkreslené sprajty (`zareSprite`) místo gradientu v každém snímku.

## Verze a cache

Po každé změně: `python3 tools/novy_build.py` – nastaví `BUILD` v `js/config.js`, `<meta name="build">`
v `index.html` a obnoví importmapu (ke každému modulu `?v=BUILD`). Prohlížeče hráčů si pak stáhnou
nové soubory a `zaklad/aktualizace.js` jim hru sám obnoví, když je ve hře nová verze.

## Kontrola kódu

* Formát: `node …/prettier/bin/prettier.cjs --write "js/**/*.js"` (nastavení `.prettierrc.json`).
* Chyby: `node …/eslint/bin/eslint.js js` (nastavení `eslint.config.mjs`; hlídá chybějící importy,
  zápis do importů, nepoužívaný kód).
* Testy: `python3 testy/porovnej.py <stará verze> <nová verze>` porovná stav hry i obraz snímek po snímku;
  `node testy/soubory.js` ověří, že existují všechny obrázky a videa, které hra načítá.

## Bezpečnost (Supabase)

* Tabulky mají RLS. Anonymní role smí jen číst `khazad_mapa` a viditelná skóre (`skore`).
* Veškeré zápisy jdou přes RPC funkce (SECURITY DEFINER), které ověřují nick + PIN (bcrypt):
  `prihlas`, `zacit_hru`, `ulozit_skore`, `navysit_skore`, `koupit`, `uloz_mapu_khazad`.
* Editor mapy: server pustí uložení jen účtu `test` se správným PINem.
* Klíč v `js/ucet/supabase.js` je veřejný („publishable“) – je určený k tomu, aby byl v kódu.
* Hra nikde nevkládá HTML (`innerHTML`), nepoužívá `eval`; jména hráčů se jen kreslí na plátno.
