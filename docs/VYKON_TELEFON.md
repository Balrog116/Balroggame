# Výkon a baterie na telefonu (12/2026)

Cíl: běžný středně výkonný telefon (Android i iPhone) ≥ 50 fps, bez škubání, bez zbytečného hřátí a vybíjení.
Herní pravidla, obtížnost ani vzhled se nemění – jen rychlost, spolehlivost a pohodlí.

## Jak měřit
- `node --expose-gc testy/bot/bot.mjs <scénáře> --rychle [--vyska] [--raster] --zaklad` před změnou,
  stejný příkaz s `--porovnej` po ní → pixelové porovnání snímků + tabulka času snímku s rozdílem proti základu.
- Plátno bota (`@napi-rs/canvas`) kreslí **odloženě**: bez `--raster` se měří JavaScript (logika + příkazy kreslení),
  s `--raster` i vyplňování pixelů (Skia na procesoru). Telefon kreslí GPU a JavaScript má několikrát pomalejší –
  čísla slouží k pořadí a porovnání před/po, ne jako fps telefonu.
- Ve hře: Nastavení → Zobrazit FPS (ukazuje i úsporný režim a čas startu do první obrazovky).

## Naměřeno (bot, 15. 12. 2026, před → po)
Průměrný čas snímku v ms (95. percentil v závorce), scénáře `uvodmenu moria khazad erebor angmar hlubiny mapa inventar`.

| scénář | na šířku, JS | na výšku (`--vyska`), JS | na výšku + raster (`--vyska --raster`) |
|---|---|---|---|
| khazad | 5,64 → 4,22 (−25 %) | 6,13 → 4,18 (−32 %) | 80,2 → 59,8 (−25 %; p95 147 → 100) |
| angmar | 6,19 → 4,58 (−26 %) | 3,93 → 2,81 (−28 %) | 28,6 → 20,4 (−29 %; p95 89 → 44) |
| erebor | 5,75 → 4,53 (−21 %) | 3,26 → 2,89 (−12 %) | 51,3 → 47,6 (−7 %) |
| hlubiny | 5,09 → 4,06 (−20 %) | 2,88 → 2,46 (−14 %) | 41,1 → 36,7 (−11 %) |
| inventar | 4,32 → 3,14 (−27 %) | 3,02 → 1,52 (−50 %)* | 118 → 56 (−52 %)* |
| mapa | 1,56 → 1,27 (−19 %) | 0,96 → 0,54 (−43 %)* | 120 → 55 (−55 %)* |
| moria | 0,98 → 0,82 (−16 %) | 0,72 → 0,61 (−16 %) | 90,5 → 76,3 (−16 %) |
| uvodmenu | 0,66 → 0,52 (−21 %) | 1,03 → 0,65 (−37 %)* | 103 → 51 (−50 %)* |

\* V menu na dotykovém zařízení se kreslí jen každý druhý snímek (30 fps), takže průměr na snímek klesá hlavně
proto, že se polovina snímků nekreslí – to je úspora baterie, ne rychlejší kreslení.
Raster = Skia na procesoru počítače; absolutní čísla nejsou fps telefonu (ten kreslí GPU), jen poměr před/po.

Vzhled: pixelové porovnání se základem – na šířku i na výšku (s vypnutým omezovačem snímků, aby snímek zachytil
stejný okamžik) se liší jen záře aury a filtrované obrázky, nejvýš o 15/255 v jasu (okem nerozlišitelné);
Moria a konec Morie shodné. S omezovačem se snímky na výšku liší víc, protože zachytí jiný okamžik animace.

## Co se udělalo
### Plátno a vykreslování
- **Rozlišení podle displeje** (`zaklad/smycka.js` `syncAR`): na telefonu nemá hlavní plátno víc pixelů, než kolik jich
  ukáže displej (šířka plátna na stránce × devicePixelRatio). Telefony s dpr 2 na výšku: až o ~60 % méně pixelů,
  obraz stejně ostrý.
- **Adaptivní úsporný režim** (`S.LQ`, `perfTick`): když průměr snímku 1,5 s přesahuje ~22 ms, na telefonu se hlavní plátno
  zmenší o 20 % v každém směru (−36 % pixelů) a ubere se drahých efektů (částice, aury, síť Balroga); zpět se vrátí
  po 6 s plných 60 fps (< 17,5 ms), po 3 zapnutích zůstane (každé přepnutí mění rozlišení plátna = škubnutí).
  Ukazatel FPS ho píše jako „nižší kvalita (auto)“ (nejde o úsporný režim baterie iOS). Akční levely v úsporném režimu kreslí v rozlišení 1× a mají poloviční limit částic.
- **Nastavení → Kvalita**: automatická / nízká / střední / vysoká (`zaklad/snimky.js`). Nízká = úsporný režim
  natrvalo, střední = plné efekty, telefon s omezeným rozlišením, vysoká = plné rozlišení i fps.
- **Omezení snímků** (`zaklad/snimky.js`, jen dotyk): ve hře se na 120Hz displeji nekreslí každý druhý snímek
  (logika jede podle času `dt`, hra neběží rychleji ani pomaleji), v menu a na mapách 30 snímků/s.
  Pod městem (Stíny Středozemě – neprůhledná HTML vrstva) se plátno nekreslí vůbec.
- **ctx.filter** (každý snímek u každého nepřítele v Hlubinách a Angmaru, brány, balvany, červ, karty v menu) →
  obrázky s filtrem spočítané jednou (`fimg`). ctx.filter je na telefonu velmi drahý a starší Safari ho neumí.
- **Síť Balroga** (Khazad-dûm, Moria, akční levely – stovky `drawImage` za snímek): místo `save/transform/restore`
  u každé buňky se matice násobí v JS a nastaví přímo.
- **Aura očarovaných předmětů** (`zaklad/aura.js`): plamínky z předkreslených spritů místo desítek radiálních
  přechodů a řetězců barev za snímek.
- **Ohnivé písmo** (`zaklad/pismo.js`): přechod se vytvoří jednou pro velikost písma.
- **Vynechání neviditelného**: Moria na výšku nekreslí nepřátele a částice mimo výřez kamery, Khazad-dûm částice
  mimo obraz; barvy částic z mezipaměti.

### Ovládání a rozhraní
- Bot `--vyska` + scénář `okna`: skutečná klepnutí prstem na tlačítka oken a pauz podle toho, kam se nakreslila.
- Opraveno: okno **Skiny** na telefonu na výšku – tlačítko Zpět bylo mimo obrazovku a zásah počítal se špatnou výškou.
- Otevřená klávesnice při zadávání nicku a PINu posune okno přihlášení nahoru (`visualViewport`, `body.klav`).

### Baterie, síť, stabilita
- Kontrola nové verze (`aktualizace.js`) ani obnova města nic nestahují, když je stránka na pozadí.
- Service worker: obrázky a zvuky mladší než den se berou z cache bez sítě (dřív se při každém spuštění všechny
  znovu stahovaly na pozadí).

## Co se bez telefonu ověřit nedá
- Skutečné fps, teplota a spotřeba – bot měří procesor počítače, ne GPU telefonu.
- Chování omezovače snímků na 90/120Hz displejích, Wake Lock, vibrace, klávesnice a gesto Zpět v konkrétním prohlížeči.
- Limity paměti plátna v iOS Safari (velké obrázky, mnoho mezipamětí) – kód je drží malé, ale nezměřeno.

## Další možné kroky
- Mapa světa a menu: oheň úvodní obrazovky (radiální přechody) předkreslit do spritů.
- Khazad-dûm: méně alokací za snímek (pole objektů pro řazení postav, síť Balroga).
- Měření na skutečném telefonu přes Nastavení → Zobrazit FPS v každém levelu.

## Lehká záře enchantů na telefonu (16. 12. 2026)
iPhone 13 Pro: Inventář bez enchantů 60 fps, se svítícím bičem a křídly 26 (Erebor 22). Na telefonu proto
`lehkaZare()` (`js/balrog/kresba.js`; Kvalita „vysoká“ ji vypne): halo biče v menším pomocném plátně z 12 kopií
místo 56 (`zareSit(…, lehka)`), plamínků na křídlech 10 místo 22 na díl, na biči 12 místo 26. Vzhled okem stejný,
halo biče o něco užší. Měření na zařízení: `?diag=bic`, `?diag=kridla`, `?diag=aura`, `?diag=ohen`, `?diag=text`, `?diag=nic`.
Prémiový skin (nehybný obrázek) se stejnými zářemi běží na iPhonu 60 fps → drahé je kreslení animované postavy, ne záře.
Oheň na hlavě: každá ze dvou vrstev má vlastní pomocné plátno (telefon: druhá vrstva znovu použije obrázek první;
síť záře biče 12 dílků; postava s +10 na telefonu 734 → 551 kreslicích volání) (dřív jedno společné – Safari musel uprostřed snímku
čekat na GPU), na telefonu v polovičním rozlišení se stejným počtem proužků.
Halo biče na telefonu: pomocné plátno ZOC 1/2 a HAL 1/2 z něj (dřív 0,35 × 0,25 = ~9 % obrazovky → jas záře při pohybu skákal
po velkých pixelech). Záznam obrazovky z iPhonu: záře nebliká, ale snímky se nepravidelně střídají 60/30 (snímek těsně nad 16,7 ms) –
pohyb pak „problikává“. `preskocSnimek` (`zaklad/snimky.js`) to pozná (míchají se krátké a dlouhé mezery) a zamkne
hru na 15 s na rovných 30 snímků/s; ukazatel FPS píše „stálých 30“. Kvalita „vysoká“ zámek vypne.
