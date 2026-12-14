# Angmar – poznámky (zatím jen nápady, neimplementováno)

## Co už máme
- Mapa: 3 panoramata v `obrazky/Angmar/` (2172×724):
  1. povrch – zřícená pevnost, černé pruhy nahoře/dole (letterbox),
  2. ledová jeskyně o více patrech (schody, mosty, vodopády),
  3. hlubší ledová propast.
  Na obrázcích jsou vidět ohniště/mísy s ohněm.
- Angmar existuje ve městě (`js/mesto/kraje.js`, `mista.js`, `mapa-sveta.js`) a v žebříčku
  jako placeholder v `BLOCS` (`js/ucet/ucet.js`).

## Hlavní myšlenka: oheň vs. led
- Balrog v mraze chladne (zpomalení / ztráta ohně), ohniště ho dobíjejí a zahřívají.
- Ledové plochy zpomalují, oheň led taje.

## Nepřátelé
- ledoví vlci,
- Rhudaurští horalé s kušemi a oštěpy na horních patrech,
- mohylové přízraky (zmrazují Balroga),
- ledoví trollové (ledový krunýř se musí nejdřív roztavit ohněm),
- Nazgûl na zmrzlém okřídleném tvoru (střemhlavý útok, minibos),
- boss Čaroděj z Angmaru (morgulská čepel zpomaluje/děsí; fáze mráz/žár).

## Struktura
- 3 dějství = 3 obrázky.
- Engine jako Erebor (boční pohled, bič/oheň/skok, plošiny) + vlny nepřátel + boss.
- Odemkne se po zabití draka.
- Odměna: např. prsten / koruna Čaroděje z Angmaru.

## Otevřené otázky
- Styl: Moria-like vs. Erebor-like vs. kombinace (doporučená kombinace).
- Dodá se vlastní grafika nepřátel / vrstvy?
- Je nápad se zimou a ohništi OK?

## Implementace (build 20261214-0900) – hratelná rozpracovaná verze

- Engine: Angmar běží na sdíleném enginu akčních levelů (`js/erebor/engine.js`), takže chůze, skok, bič, lano, oheň a vylepšení z Inventáře jsou **totéž**. Vstup do levelu `angmarOpen()`. Engine volá háčky objektu levelu: `js/angmar/level-angmar.js` je propojí s funkcemi `ang*` v `js/angmar/angmar.js` (Erebor má svůj `js/erebor/level-erebor.js`). Seznam háčků je v hlavičce `engine.js`; nový háček = doplnit ho do obou levelů. Příznaky `A.on` a `G.angmar` nastavuje `ANGMAR.otevri()`.
- Mapa chodníků: tři malby `obrazky/Angmar/Angmar N.webp`; chodníky/schody jsou seznam úseček v % obrázku (`AKTY[].pl`, `[x0,x1,y]` nebo `[x0,x1,y0,y1]`), `pov()` je převádí na výšku pod nohama. Ladění: `A.debug = true` nakreslí úseky.
- Hra: 3 jednání (4/5/3 vlny), po vlnách brána vpravo, ve 3. jednání boss, po něm nekonečný režim. Nepřátelé zatím jen skřet a troll (ledový krunýř se taví ohněm); vlk, přízrak a Černokněžník (boss je zatím troll s filtrem) čekají na grafiku – typy jsou v `TYPY`.
- Mráz (`A.mraz`) zpomaluje **jen přebíjení** (oheň, bič, lano, úskok), u ohnišť a při chrlení ohně klesá.
- Skóre: body za zabití × kombo, bonusy za vlny a „bez zásahu“; tokeny = skóre (max 50 000). Server: `ulozit_angmar` (tabulka `skore`, mapa `angmar`), `supabase/angmar.sql`. Odměna za bosse: **Prsten Angmaru** (`inventar.prsteny.angmar`, enchantovatelný, v Angmaru mráz −50 % a +10 % poškození).
- Zvuky: `zvuky/efekty/angmar_vlk.mp3`, `angmar_vitr.mp3`, `angmar_boss.mp3`.
- Otevřeno všem přihlášeným, s upozorněním „ještě není hotovo“.

### Doplňky (build 20261214-1200)
- Vlk a přízrak jsou ve hře (`TYPY.vlk`, `TYPY.privid`) se zástupnou grafikou; vlastní obrázky stačí vložit do `obrazky/Angmar/nepratele/` (`vlk.webp`, `privid.webp`, `carodej.webp`, volitelně `skret.webp`, `troll.webp`, postava čelem doleva) – načtou se samy.
- Zaseknutý nepřítel (hráč je na jiném patře) se po ~5 s objeví u hráče, vlna tedy nikdy neuvízne.
- Odchod uprostřed hry (Esc) uloží dosažené skóre (tokeny jen za přírůstek od posledního odeslání).
- Mučírna (město): kořist z výprav +4 % za úroveň (`supabase/mesto_mucirna.sql`).
- Zvuky: `angmar_brana`, `angmar_led`, `angmar_mraz`, `drak_ohen` (nový zvuk draka schytávajícího oheň).

## Editor chodníků, ohnišť a vln (účet TEST)
- Ve hře klávesa **O** (jen přihlášený TEST, na počítači). Hra se zastaví (nepřátelé stojí), Balrog chodí a skáče,
  takže chodníky jdou hned vyzkoušet.
- **1 chodníky**: táhni myší = nový úsek (rovný, nebo šikmý/schody podle výšky konců), klik = výběr, táhni úsek
  nebo žlutý konec = posun, Delete = smazat. **2 ohniště**: klik = nové, táhni = posun, kruh = dosah tepla.
  **3 vlny**: ↑↓ vlna, ←→ typ nepřítele, + − počet, N = kopie vlny, Delete = smazat vlnu.
- **[ ]** předchozí/další jednání · **Z** zpět · **U** uložit (platí pro všechny hráče) · **R** výchozí data z kódu ·
  **H** skrýt nápovědu · **O / Esc** konec.
- Uložení: tabulka `level_mapy` (`supabase/level_mapy.sql`, RPC `uloz_mapu_levelu` jen pro TEST, `nacti_mapu_levelu`).
  Hra si úpravy stáhne při prvním vstupu do Angmaru a mají přednost před `AKTY` v `angmar.js` (kontrola v `angMapa`).
  Kód: `js/angmar/editor.js`; engine volá háček `editor` levelu (lze použít i pro další levely).
