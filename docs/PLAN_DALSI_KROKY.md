# Plán dalších kroků: optimalizace, architektura, budoucí levely

Sepsáno 14. 12. 2026 po rozdělení Ereboru na engine + levely. Pořadí v každé části = doporučená priorita.

## Co už je hotové (základ, na kterém plán stojí)
- **Bot** `testy/bot/` projde celou hru v Node a hlídá chyby; snímky jsou deterministické (stejný kód = stejné
  pixely), takže refaktoring jde ověřit porovnáním snímků před a po.
- **Engine akčních levelů** `js/erebor/engine.js` + levely jako objekty háčků (`level-erebor.js`,
  `js/angmar/level-angmar.js`), výchozí háčky `level-zaklad.js`, **šablona** `level-sablona.js`,
  obecné `otevriLevel(…)`. Bot má scénář `sablona`, takže šablona se s enginem nerozbije.
- **`CLAUDE.md`** v kořeni: pravidla a mapa projektu, kterou si každá session načte sama.

## Stav 14. 12. 2026 (odpoledne) – hotovo z tohoto plánu
- A2 rozdělení: `engine.js` 1691 → ~1020 ř. (+ `ovladani.js`, `balrog-kresba.js`, `castice.js`), `souboj.js` → +
  `drak-ai.js`, `drak-data.js`; `mesto.js` 1628 → 8 souborů do 470 ř.; `inventar.js` → + `enchant-okno.js`.
  Potom i zbytek: `engine.js` → + `akce.js`, `snimek.js` (stav zapisovaný z více souborů v objektu `ES`),
  `souboj.js` → + `hud.js`, `vstup.js` → + `vstup-dotyk.js`, `angmar.js` → + `zasahy.js`, `kresba.js`,
  `mapa-akty.js`, `moria/hra.js` → + `prubeh.js`, `zasahy.js`, `boss-zasah.js`, `moria/kresleni.js` → +
  `kresleni-postavy.js`, `khazad/kresleni.js` → + `kresleni-postavy.js`, `hud.js`, `khazad.js` → + `krok.js`,
  `inventar.js` → + `inventar-kresba.js`. Žádný soubor v `js/` nemá přes 570 ř.
- A3 `POZNAMKY_VYVOJAR.md` zkráceno, historie v `docs/archiv/`. A4 data: `js/angmar/data.js`, `js/erebor/drak-data.js`.
- A5 bot: `--zaklad` / `--porovnej` (pixelové porovnání snímků). B1 lazy loading, B2 částice, B3 záře,
  B5 WebP (sharp v `tools/`), B6 uvolnění paměti. C1 registr levelů, C2 RPC `ulozit_level`.

## A. Menší spotřeba paměti (kontextu) Clauda

Claude „platí“ za každý přečtený řádek. Velký soubor = velká část paměti pryč, ještě než začne práce.
Největší soubory dnes: `engine.js` 62 kB (~20 tis. tokenů), `mesto.js` 61 kB, `inventar.js` 37 kB,
`souboj.js` 34 kB, `khazad/kresleni.js` 33 kB, `angmar.js` 32 kB; v docs `POZNAMKY_VYVOJAR.md` 98 kB.

1. **Mapa v `CLAUDE.md`** (hotovo) – udržovat krátkou (každá session ji čte celou). Nová složka/level = 1 řádek.
2. **Soubory do ~500 řádků, jeden soubor = jedna věc.** Claude pak čte jen tu část, kterou mění:
   - `engine.js` → `balrog-kresleni.js` (díly, bič, oheň na hlavě, ovinutí), `castice.js` (částice, světlo),
     `dotyk.js` (tlačítka na mobilu), `engine.js` (smyčka, pohyb, kamera, háčky) ~500 ř.
   - `souboj.js` → `souboj.js` (Balrog: životy, nabíjení, skóre, HUD) + `drak-ai.js` (AI a zásahy draka – patří Ereboru).
   - `mesto.js` → obrazovky / akce na serveru / kreslení budov; `inventar.js` → mřížka / detail / dovednosti.
3. **`POZNAMKY_VYVOJAR.md` zkrátit**: starší historii přesunout do `docs/archiv/`, nechat aktuální přehled
   do ~10 kB. Část je zastaralá (např. „hra je jeden soubor index.html“) a mate.
4. **Data odděleně od kódu**: vlny, chodníky, statistiky nepřátel jako data (`js/<level>/data.js` nebo JSON
   v `hodnoty.json`). Ladění obtížnosti pak nevyžaduje číst logiku; přirozeně navazuje na editor (bod 2 z dřívějška).
5. **Bot jako ověření místo čtení**: po úpravě stačí spustit jeden scénář (`… bot.mjs erebor --rychle`) a podívat
   se na snímek – není potřeba procházet související kód. Každý nový level = nový scénář.
6. **Přejmenovat matoucí názvy**: `G.angmar` ve skutečnosti znamená „level bez draka“ → `G.bezDraka`;
   složka `js/erebor/` obsahuje sdílený engine → časem `js/akce/` (engine, souboj, základ, šablona) a `js/erebor/` jen Erebor.

## B. Optimalizace hry (výkon, načítání, paměť v prohlížeči)

1. **Levely načítat až při vstupu** (`import()` místo statického importu). Dnes `index.html` přednačítá všech
   81 modulů včetně Ereboru, Angmaru a města, i když hráč jde jen do Morie. Dynamický import u
   `ereborOpen/angmarOpen/otevriLevel` a města zkrátí start hry (hlavně na mobilu). `novy_build.py` už počítá
   jen staticky dosažitelné moduly, takže preload se zmenší sám.
2. **Částice bez `splice`** (engine, Moria): mazání přesunem posledního prvku na místo mazaného, nebo pevný
   „pool“ objektů – méně práce pro garbage collector, plynulejší snímky při velkém ohni.
3. **Gradienty a záře ukládat**: `createRadialGradient` se volá v každém snímku (záře pod Balrogem, světlo ohně).
   Předkreslit do malého plátna jednou a pak jen `drawImage` se škálováním.
4. **Statické vrstvy předkreslit**: pozadí, které se nehýbe (Angmar malba, Moria aréna), do jednoho plátna
   v rozlišení obrazovky – jedno `drawImage` místo několika vrstev a gradientů.
5. **Obrázky**: `tools/obrazky.js` hlásí, že chybí knihovna `sharp` → WebP verze se negenerují a hra stahuje
   originály. Doinstalovat (`npm i sharp` v `tools/`) a přegenerovat; u velkých maleb (Angmar) mít i
   menší verzi pro mobil.
6. **Uvolňování při odchodu z levelu**: obrázky a předkreslená plátna levelu zahodit v `zavri()` (dnes zůstávají
   v paměti do obnovení stránky) – na mobilu po několika levelech pomůže proti pádům záložky.
7. **Zvuky**: ověřit, kolik WebAudio bufferů se dekóduje hned na startu; zvuky levelů dekódovat až při vstupu.

## C. Struktura budoucích levelů (připraveno + další kroky)

Připraveno: `js/erebor/level-sablona.js` (postup krok za krokem v hlavičce), `level({ … })` s výchozími háčky,
`otevriLevel(…)`, scénář bota. Další kroky, aby přidání levelu bylo „jeden soubor + jeden řádek“:
1. **Jeden registr levelů** (`js/zaklad/registr-levelu.js`): `{ id, nazev, popis, obrazek, odemceno(), otevri,
   zebricek }`. Z něj by četly karty v `levely.js`, mapa světa, záložky žebříčku (`BLOCS`) i bot. Dnes se nový
   level musí ručně dopsat na 4–5 místech.
2. **Jedno RPC pro skóre akčních levelů**: `ulozit_level(p_level text, …)` místo `ulozit_erebor`,
   `ulozit_angmar`, … – na klientu už je společná `submitLevel` v `zebricek.js`.
3. **Sdílení nepřátel**: Angmar má vlastní systém nepřátel (skřet, troll, vlk, přízrak, boss). Vytáhnout ho do
   `js/akce/nepratele.js` (typy jako data + AI + zásahy bičem/lanem/ohněm) – další levely ho jen nakonfigurují.
4. **Editor levelu** (dřívější bod 2): chodníky, plošiny a vlny klikáním přímo v enginu, uložení jako data levelu.

## D. Průzkum: co hráče v prohlížeči baví (prosinec 2026)

Shrnutí z veřejných přehledů (jsou to redakční žebříčky, ne přesná čísla hráčů):
- **Clicker/idle (incremental)**: stále vede Cookie Clicker, dále Clicker Heroes, Antimatter Dimensions,
  Universal Paperclips (hra s koncem), Kittens Game, Melvor Idle. Táhne pocit růstu, offline postup a „prestiž“
  (restart za trvalý bonus).
- **Portály Poki / CrazyGames**: mezi nejhranějšími jsou krátké dovednostní hry na jedno tlačítko
  (Drift Boss, Stickman Hook), nekonečné běhačky (Subway Surfers), „zlomyslné“ plošinovky (Level Devil),
  manažerské (Monkey Mart) a rychlý online multiplayer (Shell Shockers, Smash Karts).
- **Survivor-like („bullet heaven“, Vampire Survivors a následovníci)**: krátké běhy 10–20 minut, trvalý
  postup i z prohraného běhu, výběr vylepšení během hry, odměny s „otevíráním truhly“, rychle rostoucí obtížnost.

Zdroje: [itechguides – 20 Best Browser Idle Games 2026](https://www.itechguides.com/20-best-browser-idle-games-in-2026-from-cookie-clickers-to-deep-incrementals/),
[Idle Distiller – Best Incremental Games 2026](https://www.idledistiller.com/best/incremental-games/),
[Popcorn Games – Best Clicker Games 2026](https://blog.popcorngames.io/best-clicker-games/),
[Poki – populární hry](https://poki.com/en/crazy-games), [CIO Fame – Best Poki Games 2026](https://www.ciofame.com/best-poki-games/),
[GamingProMax – CrazyGames vs Poki 2026](https://gamingpromax.com/crazygames-vs-poki-which-platform-has-better-free-games-2026/),
[Epic Games – Vampire Survivors a žánr](https://store.epicgames.com/news/vampire-survivors-built-genre-autoshooter-bullet-heaven),
[GamesRadar – survivor-like žánr](https://www.gamesradar.com/games/action/vampire-survivors-kicked-off-a-game-development-gold-rush-but-has-a-legitimately-new-genre-emerged-between-the-cash-ins).

## E. Tipy na budoucí kola (mechaniky ověřených žánrů, vlastní obsah ze světa Balroga)

Seřazeno podle poměru „zábava / práce“ s tím, co už hra umí:
1. **Most přes propast (dovednostní, jedno tlačítko)** – Balrog se natahovacím bičem (Q, už existuje) houpe
   přes propasti a sloupy, nesmí spadnout; každý pokus 30–90 s, žebříček vzdálenosti. Typ Stickman Hook /
   Drift Boss = mezi nejhranějšími na portálech. Engine má lano i skok → nejmenší práce.
2. **Útěk z hlubin (survivor-like)** – nekonečné hordy skřetů, Balrog útočí sám, každou minutu volba ze 3
   vylepšení (oheň, bič, křídla, aura), běh ~10–15 min, z každého běhu tokeny do Inventáře. Využije vlny Morie,
   předměty/dropy a enchanty; nejsilnější „ještě jedno kolo“ efekt.
3. **Balrogova výheň (idle/clicker)** – klikáním a pak automaticky kuje žhavé zbraně, výheň vyrábí i když je
   hra zavřená (čas počítá server – jako Město), „prestiž“ = znovuzrození v plameni za trvalý bonus.
   Napojit na Město a Inventář. Idle hry jsou na webu dlouhodobě nejoblíbenější žánr.
4. **Denní výzva** – každý den jeden pevně daný běh (seed dne) v existujícím levelu, stejný pro všechny,
   vlastní denní žebříček. Engine je deterministický (ověřeno botem) → technicky levné, hráči se vracejí.
5. **Pád ze Zirakzigilu (nekonečný běh/pád)** – Balrog padá hlubinou, uhýbá skalám a chytá žhavé uhlíky;
   krátké hry na mobil (typ Subway Surfers, svisle).
6. **Pasti trpaslíků (zlomyslná plošinovka)** – krátké místnosti, kde se podlaha propadá a stěny posouvají
   (typ Level Devil); hodně smrtí, rychlý restart, sdílení „kolikrát jsi umřel“.
7. **Souboj Balrogů (online aréna)** – dva hráči proti sobě na enginu akčních levelů; síť (`js/sit/`) už je.
   Nejvíc práce, ale online hry táhnou na CrazyGames nejvíc.

Doporučení: nejdřív **1 (Most přes propast)** jako první level ze šablony – malý, otestuje šablonu a registr
levelů; pak **4 (Denní výzva)** nad stávajícími levely; pak **2 (survivor-like)** jako velký level.
Pozor na autorská práva: brát jen mechaniky žánru, ne jména, grafiku ani hudbu konkrétních her.
