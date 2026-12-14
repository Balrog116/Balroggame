# Návrhy vylepšení – telefon a celé rozhraní (12/2026)

Vzniklo z průchodu mobilním rozhraním (CSS `css/hra.css`, `css/mesto.css`, dotyk `js/zaklad/vstup-dotyk.js`,
akční levely `js/erebor/ovladani.js`, plátno `js/zaklad/platno.js`). Seřazeno podle přínosu; ✅ = hotovo.

## 0. Opraveno hned
- ✅ **Joystick a tlačítka schopností v menu.** Dřív je ukazovala třída `body.inplay`, která platí i v pauze,
  na konci kola, při načítání akčního levelu, nad žebříčkem a po celou dobu otevřeného Ereboru/Angmaru/Hlubin.
  Nově je řídí samostatná třída `body.ovl` (`js/zaklad/smycka.js`): jen když se opravdu hraje – Moria `play`,
  Khazad-dûm mimo smrt/výhru, akční level mimo konec kola, načítání a nabídku levelu (nový háček `menu()`,
  Hlubiny jím schovají ovládání nad kartami truhly) – a není otevřené žádné okno (žebříček, inventář, obchod,
  mapa, Levely, nastavení, nápověda, skiny, přihlášení, město). `inplay` dál řídí rozložení stránky a ⏸.

## 1. Ovládání ve hře (největší dopad)
1. ✅ **Plovoucí joystick** – střed joysticku tam, kam palec poprvé sáhne v levé polovině obrazovky (teď pevné místo
   vlevo dole; na výšku dokonce pod herním rámečkem). Méně „minutí“ a pohodlnější hra jednou rukou.
2. ✅ (část) **Joystick vlevo/vpravo** pro leváky v Nastavení. Zbývá: mrtvá zóna a citlivost.
3. ✅ (část) **Velikost tlačítek** 80–140 % v Nastavení. Zbývá: průhlednost a rozložení tlačítek tažením.
4. **Popisky schopností** – při prvním hraní krátká bublina u každého tlačítka (🔥 oheň, ➰ bič, 💨 úskok, 🪢 lano);
   emoji se na některých Androidech kreslí jinak → nahradit vlastními ikonami (SVG/WebP) se stejným stylem.
5. ✅ **Haptika** (`navigator.vibrate`) – krátké cvrnknutí při zásahu, delší při zranění a smrti bosse; vypínatelné.
6. **Nabíjené útoky podržením** – ukázat kolem tlačítka i stav „drž pro silnější“ (prstenec už existuje, chybí legenda).
7. **Gesto skoku** – v akčních levelech švih joystickem nahoru = skok (teď jen tlačítko 💨), méně prstů naráz.
8. ✅ (větší ⏸) **Pauza dvěma prsty / tlačítko ⏸ větší** – ⏸ má na telefonu ~28 px, doporučené minimum je 44×44 px.
9. ✅ **Ochrana proti omylu** (pauza „Pokračovat / Odejít na mapu“, sama i při zamknutí telefonu): ⏸ v akčním levelu hned vrací na mapu – přidat potvrzení „Opravdu odejít? Kolo se
   nezapočítá“ nebo skutečnou pauzu jako v Morii.
10. ✅ **Wake Lock** (`navigator.wakeLock.request('screen')`) během hry – displej nezhasne při dlouhém souboji s bossem.

## 2. Rozložení obrazovky
1. **Na výšku je herní obraz malý** (16:9 rámeček nahoře, pod ním prázdno s ovladači). Varianty:
   a) doporučit otočení (jemná hláška „Pro nejlepší zážitek otoč telefon“ při prvním spuštění levelu),
   b) v Morii/Khazadu na výšku přiblížit kameru (výřez 4:3) a ovladače dát přes spodní část obrazu.
2. ✅ (část) **Široké telefony na šířku**: v Morii a Khazad-dûmu se obraz 16:9 přisune k okraji a joystick je v uvolněném
   pásu vedle hry. Zbývá: skutečně širší výřez světa (hra počítá s pevnými 1422×800).
3. **Výřez a zaoblené rohy**: `env(safe-area-inset-*)` se používá jen u části prvků – projít i HUD kreslený
   na plátně (životy, skóre, ukazatele vlevo nahoře mohou zajet pod výřez kamery na šířku).
4. **Prohlížečové lišty**: použít `visualViewport` / `100dvh` všude místo `100vh` (teď jen na jednom místě),
   ať se hra po schování lišty Safari správně zvětší.
5. **Zámek orientace** při instalované aplikaci (`screen.orientation.lock('landscape')` po startu akčního levelu,
   jen v PWA/celé obrazovce, jinak prohlížeč odmítne).

## 3. Menu, mapy, okna
1. ✅ (část: Levely, žebříček, obchod, skiny, nastavení zvětšené o 45 %) **Velikost písma** – plátno 1422×800 se na telefonu na výšku zmenší asi na 27 %; 18–20px texty na plátně
   (popisky na mapě světa, popisy předmětů v inventáři, řádky žebříčku) mají na displeji ~5–6 px.
   Pro dotyk zvětšit písmo okenních textů (koeficient podle `touch`) nebo kreslit okna do čtverce bez zmenšení.
2. **Velikost klikacích ploch** – položky menu, karty v Levelech a křížky zavření mít aspoň 44 px skutečné výšky
   (po zmenšení plátna). Křížek ✕ dát do pravého horního rohu každého okna a zvětšit.
3. **Tah prstem** – posouvání seznamů (žebříček, inventář, obchod, Levely) tahem s setrvačností; mapy světa
   ovládat štípnutím (zoom) a tažením.
4. ✅ **Zpět systémovým gestem** – tlačítko/gesto Zpět na Androidu (`popstate` + `history.pushState` při otevření
   okna) má zavřít okno nebo vrátit menu o úroveň, ne odejít ze stránky.
5. **Dlouhé podržení = nápověda** – na předmětu v inventáři/obchodě, na místě na mapě (náhrada za `hover` z PC).
6. **Přihlašovací okno** – na telefonu po otevření klávesnice se okno posune; použít `visualViewport.resize`
   a okno držet nad klávesnicí. PIN: `autocomplete="one-time-code"` nevhodné, ale `enterkeyhint="go"` ano.
7. **Žebříček** – zvýraznit vlastní řádek a skočit na něj; přepínání záložek levelů tahem doleva/doprava.
8. **Levely (karty)** – při více než 5 levelech už se karty zmenšují (`KROK()`), lepší posuvný seznam s velkými
   kartami a obrázkem; zamčené karty s ikonou zámku a podmínkou odemčení.
9. **Město (HTML vrstva)** – na úzkém displeji spodní lišta s 4–5 hlavními sekcemi místo více řad tlačítek;
   čísla surovin zkrátit (12,3k); fronty staveb jako vysouvací panel.

## 4. HUD a čitelnost ve hře
1. **Životy a nabití** větší a s číslem; na výšku je panel ukazatelů v pruhu nad hrou – dát mu kontrastní pozadí.
2. **Hlášky uprostřed obrazovky** („Rozbij bránu!“, vlny) – krátce, větším písmem, ne přes ovladače.
3. **Ukazatel směru k cíli** (šipka u okraje) pro nepřátele/bosse mimo obraz.
4. **Zpomalené zranění** – červený okraj obrazovky (Hlubiny ho mají) přidat i do ostatních levelů jako jednotný
   signál zásahu.
5. **Režim pro barvoslepé** – lávu/oheň/jed odlišit i tvarem nebo vzorem, ne jen barvou.

## 5. Výkon a baterie na telefonu
1. ✅ (auto/úsporná/plná; pevné rozlišení hlavního plátna zůstává) **Kvalita grafiky** v Nastavení (auto/nízká/vysoká): méně částic, nižší rozlišení plátna (`cv.width` je pevně
   1920×1080 – na slabém telefonu stačí 1280×720), vypnout záře/rozmazání.
2. **Omezit snímkovou frekvenci v menu** (30 fps nebo kreslit jen při změně) – hlavní smyčka běží i v menu naplno.
3. ✅ **Pauza při skrytí** – Moria a Khazad pauzují, nově i akční levely a vypnout jejich `requestAnimationFrame`.
4. ✅ **Service worker** (`sw.js`, `js/zaklad/offline.js`; tlačítko „⬇ Nainstalovat hru“ na úvodní obrazovce) (offline cache obrázků, zvuků a modulů) – rychlé druhé spuštění, hra i bez signálu
   (bez žebříčku). Ke stávajícímu `manifest.webmanifest` chybí; s ním jde i instalace „Přidat na plochu“ na Androidu
   s vlastní výzvou (`beforeinstallprompt`).
6. **Postupné načítání zvuku** – hudbu levelu stahovat až při vstupu (jako moduly), na mobilních datech úspora.

## 6. Zvuk
1. Oddělené hlasitosti **hudba / efekty / hlasy** (teď jen zvuk zapnout/vypnout).
2. Na iOS se zvuk odemyká až prvním dotykem – ukázat jemnou ikonu 🔇 „Ťukni pro zvuk“, dokud není odemčený.

## 7. Přístupnost a texty
1. `aria-label` u HTML tlačítek (⏸, ⛶, 🔊, schopnosti) – čtečky teď čtou jen emoji.
2. `prefers-reduced-motion` – omezit třesení kamery a blesky.
3. Sjednotit češtinu v UI (např. „Žebříček Moria“ vs. „Žebříček Ereboru“ → 2. pád všude: „Žebříček Morie“).

## 8. Hratelnost a obsah (mimo telefon)
1. **Denní výzva** – jeden level s náhodnou úpravou a vlastním žebříčkem dne.
2. **Úspěchy (achievementy)** s ikonami v inventáři; za první průchod levelu token.
3. **Rychlý restart** po smrti – jasné velké tlačítko „Znovu“ na konci kola ve všech levelech (ne jen ťuknutí kamkoli).
4. **Tutoriál** – první minuta Morie jako řízený výcvik (pohyb, oheň, bič) s hláškami Gandalfa.
5. **Hlubiny** – druhá a třetí část (podle obrázků), checkpoint před červem, aby smrt u bosse nevracela úplně na začátek.
6. **Sdílení výsledku** (`navigator.share`) – obrázek z konce kola se skóre a odkazem.
7. **Statistiky hráče** – odehraná kola, nejlepší kombo, zabití podle nepřátel (data už se počítají při skóre).

## 9. Doporučené pořadí (kroky 1–5 hotové v buildu 20261214-1610)
1. Plovoucí joystick + větší ⏸ + potvrzení odchodu (1.1, 1.8, 1.9).
2. Písmo a klikací plochy v oknech (3.1, 3.2) a systémové Zpět (3.4).
3. Wake Lock, haptika, kvalita grafiky (1.10, 1.5, 5.1).
4. Service worker a instalace (5.5).
5. Celá obrazovka na šířku i pro Morii/Khazad (2.2) a nastavení ovládání (1.2, 1.3).
