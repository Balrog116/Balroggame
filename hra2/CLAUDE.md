# Balrog – Hra 2 (3D) – pokyny pro Clauda

Samostatná hra ve složce `hra2/`: vlastní stránka, kód, styly, zvuky, modely i verze. Čisté JS (ES moduly, bez buildu, bez knihoven),
WebGL2, GitHub Pages (`…/Balroggame/hra2/`). S uživatelem **česky, stručně a jednoduše**.

## Hranice
- Pracuj **jen v `hra2/`**. Hra 1 (kořen repozitáře: `js/`, `css/`, `docs/`, `supabase/`, `testy/`…) je hotová a už se nemění:
  nečti ji, neimportuj z ní a nekopíruj její zvyklosti. Její pokyny (BUILD, bot, registr levelů, skilly) tady neplatí.
- Jediná společná věc je přihlášení: `js/ucet.js` čte z localStorage `balrog_acct` (nick + PIN, jen čtení). Postup, inventář a předměty
  Hry 2 jsou vlastní a začínají od nuly. Vlastní klíče v localStorage začínají `hra2_`.
- Hraje každý přihlášený účet (`smiHrat` v `js/ucet.js`), nepřihlášený dostane odkaz na přihlášení ve Hře 1; účet TEST má vše na maximu. Volbu Hra 1 / Hra 2 kreslí Hra 1 (`js/zaklad/volba-hry.js`), odkaz zpět je `../index.html#volba`.
- Na server (databáze) nic bez souhlasu uživatele.

## Vydání
1. `node hra2/tools/verze.mjs` – nová verze (`js/verze.js`, importmapa a modulepreload v `index.html`; ty ručně neupravovat). Nutné i po přidání modulu.
2. `git fetch`, případně rebase (pushuje i jiná session), commit jen souborů z `hra2/`, push rovnou do `main` – když to uživatel chce.
- Velké pracovní soubory z `3d/` (`*.blend`, mezikroky `*.glb`, rendery, textury, videa, `3d/zvuky/nahravky/` = zdroj pro `zvuky.py`) jsou v `.gitignore`: jen na počítači uživatele.

## Kde co je (`js/`)
- `main.js` start, kdo smí hrát, systémové Zpět, service worker · `menu.js` hlavní menu a nastavení · `verze.js` BUILD
- `hra.js` svět: lokace (`LOKACE`, `vejdi(id, kolo)`: `mesto` = Moria, počáteční městečko; `sin` = Síně Morie, první dungeon), smyčka `krok`, pohyb a kamera, vstup z klávesnice, stavy (`priprav`, `doMenu`, `hraj`, `pauza`)
- `postava.js` co hráč má (úroveň, zlato, strom schopností `SKILLY`, pasivky `PASIVKY`, každé mají svůj bod za úroveň; věci; účet TEST má po načtení vše na maximu) a uložení (zatím localStorage `hra2_postava_<nick>`); `prepocitej()` z toho plní
  `hrdina.js` (`HRDINA` = hodnoty pro boj; `enchant` řídí barvu a sílu záře)
- `predmety.js` věci, svitky, šance dropů a enchantu (převzaté z Hry 1, bossové mají vlastní tabulku `BOSSOVE`) · `mapa.js` mapa Středozemě u teleportéru (místo se otevře přidáním `lok` = klíč z `LOKACE`) · `inventar.js` okno Výbava / Schopnosti (Aktivní, Pasivní) / Obchod a enchant (výsledek se nesmí prozradit před animací) · `ohnostroj.js` jiskry a ohňostroj enchantu z Hry 1
- `souboj.js` stav hráče `G` (životy, dobíjení, kombo, konec) · `boj.js` skřeti z děr, boss troll v poslední síni, cesta místnostmi (`mistnosti` a `diry` v `modely/mista/sin.json`), zásahy, kořist, těžší kolo · `nepratele.js` pózy a útoky nepřátel (tři druhy skřetů, každý tři útoky v tabulce `UTOKY`; troll čtyři v `TROLL`, klíčové pózy)
- **Výuka = první kolo** (`sachta`, Důl pod Morií): `vyuka.js` úvodní film (trpaslíci vykopou Balroga) a 23 kroků `KROKY`, na konci boss Durin (`durin_film`), první úroveň, věc a enchant. Hraje se s dočasnou postavou od úrovně 1
  (`zacniVyuku` / `skonciVyuku` v `postava.js`, vlastní postava se vrátí), nedá se prohrát, jde přeskočit v pauze a zopakovat z nápovědy. Hotovo = `P.hotovo.sachta`.
- **Dveře v Morii**: místa Morie (`sin`, `most`, `brana`, `sachta`, `zily`) nejsou na mapě Středozemě, každé má vlastní jiný vchod v hlavní síni (`LOKACE.mesto.mista` v `hra.js`, díly v `cesta.py moria`); zpátky se hráč objeví u stejných dveří (`dvereZ`).
- **Bonus** (`brana`, Západní brána Morie): `hlidac.js` pravidla Hlídače ve vodě (useknout chapadla → vynoří se hlava → znovu s chapadlem navíc), `chapadla.js` pohyb a kreslení ohebných chapadel.
- **Pohyby a boj**: `utoky.js` útoky a pózy všech nepřátel (`SADY` podle zbraně, `KOUZLIT` pózy kouzel) · `kouzla.js` kouzla bossů, **každé patří jen jednomu bossovi** · `povahy.js` zbroj, slabina a zvláštnost každého bosse (text pod jeho jménem) · `jiskry.js` jiskry při zásahu.
  Nový boss = řádek v `druhy.js`, vlastní kouzla, vlastní povaha.
- **Příběh** (`pribeh.js` scény a přechody): Síně → Most → Propast pod mostem (boj v pádu) → Podzemní jezero (Balrog uhasne) → Nekonečné schodiště a vrchol (Balrog svrhne Gandalfa Šedého)
  → Angmar → Roklinka → Amon Hen → Železný pas → Orthank (Saruman nahoře) → Fangorn → Temný hvozd (Gandalf Bílý, naposledy) → Erebor → Šedé přístavy → Cirith Ungol → Minas Morgul → věž krále nazgúlů → Minas Tirith → Mordor → Hora osudu → Barad-dûr (Sauron).
  Pokračování mají v `mista.js` `rodic`, předchozí místo `dalsi` / `dvere` / `dal` / `scena`. Pořadí pro ukazatel je `PRIBEH` v `ukol.js`.
- `ukol.js` kam jít a co udělat + výuka v Morii (`VYUKA`) · `mapka.js` minimapa · `napoveda.js` kapitoly nápovědy · `prelet.js` přílet kamery · `ovladac.js` ovladač (Xbox / PS) · `vr.js` brýle na telefon i WebXR, `obtisk.js` překreslí HTML ukazatele na desku ve VR
- `hlasky.js` co kdo říká (titulek vždy, hlas když je id v `MA`) · hudba a ruchy míst: `zvuky/hudba/<místo>.mp3`, `zvuky/okoli/<ruch>.mp3` (`ruch` v `mista.js`), stahují se až při vstupu
- `vyska.js` výška podlahy (věže s patry a schody) · `hriva.js` ohnivá hříva Balroga (jazyky podle ohně na ikonce od uživatele, nízká a klidná, stoupá rovně vzhůru a nesmí se kývat do stran)
- **Obtížnost**: v `mista.js` `sila` (místo), `bossHp` / `bossRany` (boss); `srovnej` v `boj.js` přidá nepřátelům, když je hráč na místo moc silný. Cíl: boss 45–90 s, hráč bez vyhýbání padne asi jednou.
- **Deset nových míst** (Most Khazad-dûm, Angmar, Roklinka, Železný pas, Fangorn, Erebor, Cirith Ungol, Minas Morgul, Minas Tirith, Mordor):
  `mista.js` tabulka `MISTA` (části, nepřátelé, boss, `sila` = životy i síla ran, barvy a počasí, zvláštnost místa v `krok`) · `misto.js` kreslení (země, obloha, počasí, listí, střely; kreslí se jen čtverce v záběru, dál než `ZBLIZKA` zjednodušené tvary) ·
  `druhy.js` tabulka nepřátel a bossů · `boss.js` kdy boss kouzlí, varovné kruhy, střely. Po každé stavbě mapy pustit `3d/mista/truhly.py <id>` (stavba truhly smaže). Mapa = `modely/mista/<id>.json`, nepřítel = `modely/nep/<jméno>.json`; obojí se dělá skriptem, ručně neupravovat
- **Bič (E)** `bic.js` (tvar, časy `SLEHY`, dráha `uhelSlehu` = kreslení i zásah) + `slehni` / `slehKrok` v `hra.js` + `bojSleh` v `boj.js`: tři šlehy ve výseči 90° před Balrogem (zprava, zleva, těžké prásknutí rovně a dál). Zraní, až když bič přes nepřítele přejde.
- **Meč (2)** `pozaMece` v `hra.js` (nápřah, sek, dojezd; `minulaPoza` = další rána plynule navazuje, výpad nohou, hlava hledí na nepřítele), časy `SEK`, `MEC`, `MEC3`, otočka `toci` (v zásahu je čepel zase vpředu) + `stopa.js`: ohnivý srp po dráze skutečné čepele a žhavý zářez v zemi (`zarez`). Strany se střídají: zleva nahoře doprava dolů, pak zprava nahoře doleva dolů, pak dokola.
- **Schopnosti 5–7** `schopnosti.js`: ohnivý vír (`vir`), trhlina v zemi (`trhlina`), zkáza z nebes (`udun`); zásahy `bojVir` / `bojTrhlina` / `bojMeteor` / `bojZkaza`, chomáče ohně a puklina `zivly.js`. Ikonky `obrazky/schopnosti/` jsou výřezy ze záběrů ze hry.
- **Boj** (`souboj.js` `uder`, `boj.js`): střídání útoků zvyšuje zuřivost `G.styl`, samotný bič slábne; meč má tři rány, ve vzduchu zřícení; úskok těsně před ranou = zpomalení a odveta;
  velcí nepřátelé mají pruh zlomu; naráz útočí nejvýš `NAJEDNOU`. Nikdy to nesmí být jen držení jedné klávesy.
- **Truhly** ve slepých uličkách: `3d/mista/truhly.py` je najde a zapíše do mapy (`truhly`), obsah `losujTruhlu` v `predmety.js`.
- **Kamera** nesmí vyjet ze zdí (`volnoZa` v `hra.js`), kolem map je krajina (`teren` v `misto.js`) a na obzoru hřebeny (`F_NEBE`): nikde nesmí být vidět prázdno. Do věží se chodí dveřmi.
- **Říše** (správa základny, okno na trůnu nebo R): `rise.js` pravidla (suroviny, stavby, vojsko, výpravy, strach, města, `PRSTENY` moci, runy) · `rise-okno.js` okno · obrázky `obrazky/rise/` dělá `3d/rise/obrazky.py` (rendery modelů ze hry).
- **Podoba Balroga** `P.modry`: 0 ohnivý, 1 modrý (svržený Gandalf Šedý), 2 bílý (druhý konec); barvu mění `barva-ohne.js`. Srdce ohně (životy navíc `navic`) jsou v `postava.js` / `hra.js`.
- **Místa podle „bible“ Hry 1** (`pribeh.html`, `docs/STINY_STREDOZEME.md`), mapy `3d/mista/dalsi.py`: `amon_hen` (Boromir, stopky do odplutí lodí), `pristavy` (Círdan; nemá rád stejný útok dvakrát), tajný `stary_hvozd` (Tom Bombadil: zranitelný, jen když shoří lekníny; neumírá, dá pero = rychlost +8 %; otevře ho dobytí přístavů),
  `zily` (`zily.js`: obrana tří ložisek v deseti vlnách, boss Dáin; pátý vchod v síni Morie).
- **Konec příběhu**: `frodo.js` hon na neviditelného Froda na Hoře osudu (Jeden prsten = `P.hotovo.frodo`) · `konec.js` volba po Sauronovi: Pán Prstenů, nebo pravé jméno `JMENO` (Nárendur, prozatímní) a bílá podoba; jméno u životů = `P.titul`.
- `server.js` ukládání na server (zapnuté od 2. 1. 2027; běží jen na webu a localhostu, ne na 127.0.0.1; shodu dvou zařízení řeší `jeDal`)
- `rozhrani.js` ukazatele ve hře, okna pauzy a konce · `dotyk.js` joystick · `zvuky.js` zvuky a hudba (`hudba_moria` klidná do Morie, `hudba` dramatická do síní a menu)
- `stav.js` drobný sdílený stav `S` · `nastaveni.js` `SET`, rekord, vibrace · `vykon.js` rozlišení podle rychlosti telefonu · `ucet.js`
- kreslení: `model.js` (GLB + pohyby), `sin.js` (místa, nepřátelé, světlo, kruhy na zemi), `plamen.js`, `mlha.js` (volný kouř a mlha u země), `zavoj.js` (kouřová skořepina na těle), `zare.js`, `stopa.js` (ohnivý srp za čepelí, zářez v zemi); nasazené rohy kreslí `model.js` přes ty původní (`V_ROHY` / `F_ROHY`); křídla při posunu za letu přilehnou k tělu (`skrci`), při plachtění mávají kolmo ke směru letu (`mavni` v `model.js`, `MAVANI` v `hra.js`)
- **Vzhled povrchů a světla** (cíl: realisticky, nikdy hračkově): `povrch.js` textury kamene, země, dřeva, kovu, kůže… na všem (materiál = číslo u dílu; váhy stran se musí normovat), `stiny.js` stínová mapa,
  `obraz.js` zastínění koutů, záře a barvy, `trava.js` živá tráva kolem Balroga, `poradi.js` rychlejší pořadí trojúhelníků. Textury počítá `3d/textury/povrchy.py [jméno]`, do `modely/povrch/` je uloží `uloz.py` (Blender).
- **Plynulost**: `vykon.js` má tři stupně (plná → střední jako telefon → nízká) a sám ubírá, když to nestíhá. Místa i nepřátelé mají tři podoby podle vzdálenosti (`JEMNE`, `ZBLIZKA`, `DALKA` v `misto.js`, `DETAIL` v `sin.js`); brzdí hlavně počet trojúhelníků.
- `server/postava.sql` uložení na server (nasazeno; každá změna jen se souhlasem uživatele, nový druh věci nebo schopnost přidat i do kontrol v `hra2_uloz`, jinak se postava neuloží)
- `css/hra.css` rozložení a chování rozhraní · `css/kov.css` kovaný vzhled přes něj (železo, bronz, žhavá láva; obrázky `obrazky/rozhrani/` dělá `3d/rozhrani/rozhrani.py`; ukazatel = `.b3-mira` s výškou `--v`, rám okna = `--roh`); `obtisk.js` umí tyhle rámy překreslit i do VR · `modely/`, `zvuky/`, `obrazky/` hotová data
- `3d/` skripty pro Blender 5.3 (`balrog/rohy_ikona.py` = obrázek rohů do inventáře; postava `balrog.py` → `pohyby.py` → `ohen.py` → `hra.py` = export do `modely/`; `sin/sin.py` = staré hranaté síně, už se nepoužívají (dnes `mista/mapy.py sin_`); `sin/skreti.py` = staří skřeti, dnes `nepratele/lide.py` `skret(typ)`; `sin/troll.py` = troll (podrobné tělo, vrásky a stíny přenesené do textur `troll_barva` a `troll_normala`, jemné zrno `troll_kuze`); `sin/mesto.py` = stará malá Moria, dnes je z `mista/mapy.py moria`; `zvuky/zvuky.py`, `hlasy.py` + `hlasy_data.py` = hlasy postav, `hudba_mist.py [místo]` = hudba a ruchy míst).
  Nová místa: `3d/mista/znama.py` = známá místa z filmů, `veze.py` = věže s patry, `cesta.py` = propast, jezero, schody, Hora osudu, Temný hvozd, Moria (`moria`) a Síně Morie (`sin_`), `3d/mista/mapy.py <id>` = mapy (funkce na každé místo; hlásí, kam se nedá dojít), `knihovna.py` = díly (`@dil`), `dilna.py` = tvary a skládání, `nahled.py` = obrázek dílů; stačí Python z Blenderu.
  **Zvolený styl (platí pro všechno): realistický + temný**, podle Durina „film“. Postavy staví `3d/nepratele/postavy.py [jméno]` (Blender): lidi, elfy, trpaslíky a skřety má v sobě,
  zvířata bere ze `zver.py`; `realne.py` dá každému dílu malovaný materiál z `latky.py`. Ze `lide.py` se berou jen barvy a stavebnice, samostatně už nespouštět (vyrobí starý vzhled).
  Hlídače a jeho chapadlo dělá `3d/nepratele/hlidac.py [hlidac|chapadlo]` (Blender).
  Díly map přepisuje `3d/mista/realne_dily.py` (stromy, bažina, domy, sochy, teleportér…); listí, rákos, břečťan a pavučiny jsou karty (`Dil.karta`, obrázky `3d/textury/karty.py`; u břečťanu a lišejníku je rovný konec nahoře karty).
  `Dil.mat(číslo)` vynutí povrch, `PATA` = drobnosti u stěn, `BREH` = co roste u vody. V `mista.js` `mokro` = kaluže, `okrehek` = zelená hladina.
  `platno.py` = dílna pro postavy s vlastní malovanou texturou (pláty, prameny vousů, rytiny, runy; ve hře `textura` v JSON, větev `uHladka>2.5` v `sin.js`), `durin.py film` = boss Durin (boss výuky).
  Spuštění je v hlavičce každého, z kořene `hra2/`.

## Co uživatel chce
- Propasti nikdy neblokují ani nezabíjejí: dá se přes ně přejít (Balrog se nad nimi sám vznáší) i přeletět.
- Ovládání: WASD/šipky, mezerník = skok (víckrát podle stupně; se směrem letu se ve vzduchu sám položí a plachtí), Shift = posun, E = bič (tři šlehy před sebe ve výseči 90°, skoro bez dobíjení), Q = přitažení (bič nepřítele omotá, Balrog cukne rukou dozadu, přitáhne ho a pustí; časy `LANO` v `hra.js`),
  1 = přískok k označenému (Tab / klik), 2 = meč (rány se střídají: zleva nahoře doprava dolů, pak zprava nahoře doleva dolů; úhly `ZLEVA` / `ZPRAVA` v `hra.js`), 3 = oheň (jen chrlení), 4 = tlaková vlna (nemá dobíjení, nabíjí ji ohnivý ukazatel `G.zar` ze zásahů), 5 = ohnivý vír kolem sebe, 6 = trhlina, 7 = zkáza z nebes, F = použít, I = inventář, K = schopnosti, Z = kamera drží za Balrogem (i v Nastavení; podle písmene `e.key`, na české klávesnici je Z na místě Y; do stran pak zatáčí obloukem), Esc = pauza;
  na telefonu joystick a tlačítka.
- Balrog je mohutný temný démon: skoro černá kůže s žhnoucími žilami, schovaný v husté černé mlze (asi 66 %, prosvítají jen oči, žíly a oheň; mlha u země vepředu krátká, pod křídly malá, vzadu se protáhne jen za běhu), ne „hračka“ ani „kámen“. Tři nové návrhy vzhledu (prosinec 2026) odmítl: dnešní vzhled zůstává.
- Šance dropů jsou přesně jako v Hře 1 (blessed 0,01 %), účet TEST nemá žádné zvýšené. Zásah bičem je nejčastější zvuk: krátký, měkký, jeden za švih.
- Rohy: tlusté rovnou do stran, ohnuté dolů, špička pod bradu, žádný beran. Ikonky hlavy jsou obrázky, které uživatel dodal hotové (`obrazky/znak*.webp`); kreslené ikonky třikrát odmítl, nekreslit vlastní.
- Nepřátelé nesmí vypadat hranatě jako Minecraft ani jako pro děti: hladké tvary, děsiví, kůže s texturou (troll podle jeskynního trolla z filmového Pána prstenů: holá kulatá hlava nízko před hrbem, malá očka, tupé zuby, dlouhé ruce, břicho, obojek, palcát; žádné kly, bodliny ani lebky). Řev při vstupu jen tam, kde se bojuje (ne v Morii).
- **Musí běžet plynule na telefonu**: rozhraní je HTML/CSS nebo přímé kreslení, žádné rozmazávání ani tvorba objektů v každém snímku.
- Telefon na výšku i na šířku je stejně důležitý jako počítač.

## Kam to směřuje (nedělat, dokud se to s uživatelem nenavrhne)
Malé online RPG pro pár kamarádů, všichni Balrogové, všechno jednoduché. Povolání nebudou. Později: online, další místa na mapě Středozemě, NPC s questy, další nepřátelé.

## Zkoušení
- Místní server: `node tools/mistni-server.cjs --bez-prohlizece` z kořene repozitáře → `http://localhost:8137/hra2/`.
- Neměnit uložené přihlášení uživatele. Zkoušet na `http://127.0.0.1:8137/hra2/` (oddělené uložení): tam lze nastavit `balrog_acct` na `{"nick":"test","pin":"0000"}`.
  Otevírat s ním jen stránku `hra2/`; Hra 1 by vymyšlený PIN ověřovala na ostrém serveru a přihlášení smazala.
- Zakrytá stránka zastaví `requestAnimationFrame`: podstrč vlastní a krokuj ručně; `svet()` a `krok` jsou exportované z `hra.js`, `G` ze `souboj.js`.
- Projít: menu, nastavení, hra, pauza, konec, zpět do menu; počítač, 375×812 a 740×360; konzole bez chyb.
