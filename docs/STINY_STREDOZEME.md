# Balrog – Stíny Středozemě (navazující strategická hra)

Stav: **návrh, zatím se neprogramuje.** Domluva (5. 12. 2026): nejdřív o hře mluvíme, pak se staví
po malých částech. První krok: **město Khazad-dûm – obrazovka města, suroviny, těžba, vojáci.**

## Co se přidá do současné hry (až padne pokyn)
- Po zabití **Durina** v Khazad-dûmu hráč získá **Durinův trpasličí prsten moci**.
- Po zabití **Gandalfa** v Morii získá **prsten Maiar / elfí prsten** – lepší. (Kánon: Gandalf nosil Naryu,
  elfí Prsten ohně – tematicky ideální pro Balroga.)
- Prsteny: buffy pro Balroga (vymyslí uživatel později) a hlavně **odemknou novou strategickou hru**.
- Další prsteny později: Král Nazgûlů, Sauronův Jeden prsten (od Froda), další se vymyslí.
  Prsten moci je potřeba k trvalému ovládnutí měst na mapě.

## Můj technický rozbor (poznámky pro mě)

### Čas při zavřené hře – zdroj pravdy je SERVER
- Hodiny telefonu nejdou věřit (posunutím času by šlo podvádět) → veškeré časy počítá Supabase (`now()`).
- **Líné vyúčtování:** v DB je uložený stav + časová značka posledního vyúčtování. Kdykoli hráč hru otevře nebo
  něco udělá, RPC funkce v jedné transakci (zámek řádku hráče) spočítá uplynulý čas a dopočítá:
  produkci (strop = kapacita skladu), dokončené stavby a výcvik **v chronologickém pořadí po úsecích**
  (když se důl vylepší uprostřed intervalu, od té chvíle se těží novou rychlostí). Pak posune značku.
  → žádné dvojité započítání, funguje i po dnech zavření, nic nemusí běžet na pozadí.
- Klient jen zobrazuje a sám si odpočítává (interpolace z dat ze serveru); po dokončení časovače se znovu zeptá.
- Zápisy stejně jako dnes: RPC se SECURITY DEFINER a ověřením nicku + PINu (později možná token relace).

### Data a vyvážení
- Definice budov/jednotek (cena, čas, produkce po úrovních) v tabulce v DB (čte server i klient) a zdroj
  pro ladění jako CSV v `tabulka/` (stejně jako dnešní hodnoty.json). Jedna pravda pro server i zobrazení.
- Tabulky: `mesto` (hráč, suroviny, poslední vyúčtování), `mesto_budovy` (úroveň), `mesto_fronta` (stavby,
  výcvik s časem dokončení), `armada` (jednotky), později `vypravy` (přesuny armád), `lokace`.
- Každé město bude mít vlastní suroviny/bonusy (Moria: drahokamy+mithril, Fangorn dřevo, Železný pas železo,
  Erebor zlato, Mordor temná energie) → město je řádek s typem, ne jediný globální stav (připraveno na víc měst).

### Struktura kódu (navazuje na refaktoring)
- `js/mesto/` – obrazovka města, budovy, fronta, suroviny (UI), `js/armada/`, později `js/strategie/` (mapa,
  výpravy, souboje). Logika pravidel na serveru (`supabase/`), klient = zobrazení + volání RPC.
- Obrazovky města jsou hlavně seznamy, karty, tlačítka a časovače → zvážit HTML/CSS vrstvu nad plátnem místo
  kreslení na canvas (lepší posouvání a dotyk na mobilu, čitelný text). Rozhodnout s uživatelem.
- Spodní navigace na mobilu (Město / Mapa / Armáda), suroviny stále nahoře.

### Otevřené otázky (k probrání)
- Vztah ke stávajícím **tokenům** a obchodu: oddělená ekonomika, nebo akční levely dávají suroviny do města?
- **Mithril:** vlastní budova (doporučuji – jen v Morii, odemyká ji Durinův prsten?) vs. součást drahokamového dolu.
- **Tempo:** jak dlouhé stavby (Divoké kmeny: minuty na začátku, hodiny/dny později)?
- **Vzhled města:** jeden velký obrázek Morie s klikatelnými budovami (styl Divokých kmenů), nebo karty budov?
- Jak se prsten **získá** technicky (uložit do účtu `hraci` na serveru při výhře – ověřit jako u skóre).
- Multiplayer (útoky na jiné hráče) později – server-autoritativní návrh to umožní.

### Odpovědi uživatele (5. 12. 2026)
- **Tokeny:** zatím samostatná surovina města (vedle zlata, drahokamů…); jak je dál využít, se rozhodne později.
- **Mithril:** vlastní budova (jen v Morii), odemyká ji Durinův prsten. Drahokamy zvlášť.
- **Tempo:** úroveň 1–2 pár minut, další desítky minut, od úrovně ~5 hodiny, poslední úrovně desítky hodin
  a velké množství surovin.
- **Vzhled:** OBĚ verze na PC i mobilu, přepínání jedním tlačítkem – obrázek města přes celou obrazovku
  s klikatelnými budovami (výchozí na PC) a karty budov pod sebou (výchozí na mobilu).
- **UI města:** HTML/CSS vrstva (ne canvas) – souhlas („asi ano“).
- **Grafika:** obrázek města pošle uživatel. Ikony surovin: nakreslím SVG (ihned použitelné), uživatel je
  může kdykoli nahradit vlastními PNG pod stejným jménem (tabulka jako OBR). Klikací zóny budov v obrázku
  města nastavovat editorem (jako editor mapy Khazad-dûmu, jen pro TEST).

### Stav vývoje
- **Krok 1 hotový (BUILD 20261205-3200):** prsteny (zprávy po výhře; vlastnictví = `dokoncil_khazad` / `dokoncil`
  na serveru), server města (`supabase/mesto.sql`: suroviny, produkce, sklad, fronta 2 staveb, 16 budov × 10 úrovní),
  obrazovka města (obraz + karty, spodní navigace, časovače). Armáda zatím jen tlačítko „brzy“.
- **Krok 2 hotový (BUILD 20261205-3300):** výcvik jednotek – Skřet (Kasárny skřetů), Jeskynní troll (Jeskynní kasárny),
  obrázky z Morie; záložka Armáda (přehled, statistiky, výcvik s volbou počtu, odpočet po kusech, i při zavřené hře).
- **Další:** víc jednotek (skurut, horský skřet, bojový troll…), výpravy na mapě a rabování, souboje; buffy prstenů.

- Krok 3 HOTOVO (BUILD 20261205-3440): záložka Středozem – 9 říší (Mlžné hory = domovská s Khazad-dûmem, Lindon,
  Arnor, Eriador, Rhovanion, Rohan, Gondor, Ithilien, Mordor), hranice bez mezer, výpravy skřetů a trollů, bitva a kořist
  na serveru, obnova 24 h, hlášení. Každý hráč má říše zvlášť. Hlavní města (boss, útočí jen Balrog – souboj se navrhne
  u každého zvlášť): Šedé přístavy, Angmar, Roklinka, Erebor, Železný pas, Minas Tirith, Minas Morgul, Barad-dûr.
  Doplňková kola: Cirith Ungol (u Minas Morgul), Starý hvozd (tajné – Tom Bombadil). Města jsou i na mapě světa.

- Krok 4 HOTOVO (BUILD 20261205-4410, `supabase/mesto_rozsireni.sql`): Síň podmaněných je nově **Tržiště** (směna
  surovin, hodnoty zlato 1, železo 1, dřevo 1,5, hlína 1,5, drahokamy 3, mithril 12; poplatek 2 : 1 na úrovni 1 → 1 : 1
  na úrovni 10), **enchanty za mithril** v Mithrilových žilách (Runa hojnosti +5 % těžby, Runa zkázy +5 % útoku,
  Runa spěchu −5 % doby staveb za stupeň, max 5, ceny 60/150/300/550/900), **dokončení stavby** v poslední minutě,
  **přeřazení čekajících staveb** (▲▼, úrovně téže budovy se nepřehazují), **oznámení o útoku** (výsledek bitvy
  výpravy, i po návratu do hry) a **tutoriál** jen při úplně prvním otevření (`mesto.tutorial` na serveru).

### Navržené pořadí (podle bodu 14 promptu), první etapa rozdělená na malé kroky
1. DB: tabulka `mesto` + RPC „vyúčtuj a vrať stav“ (suroviny, produkce, sklad), prsten Durina jako odemčení.
2. Obrazovka města: suroviny nahoře, seznam budov s úrovní a produkcí, živé počítadlo.
3. Vylepšení budov: cena, čas, fronta, dokončení serverem.
4. Sklad a kapacita (zastavení produkce, „za jak dlouho přeteče“).
5. Kasárny + výcvik vojáků (jen výcvik a přehled armády, bez soubojů).
Pak: armáda → mapa (rozšířit stávající mapu světa) → výpravy/rabování → souboje → Balrog (úroveň, strom) → rasy a strach.

---

## Původní zadání od uživatele (beze změn)

Napadlo mě přidat další rozšíření hry a navázat tak dokonale na to stávající.
Do aktuální verze se přidá jen toto, když v khazad dum zabiješ krále durina získáš jeho trpasličí prsten moci. Když zabiješ Gandalfa získáš nový, další prsten, prsten Maiar - lepší.
Prsteny budou mít nějaké další buffy co budou přidávat hráči na balrogovi, to vymyslím ještě později, co ale hlavně přidají je možnost hrát úplně novou hru napojenou na naši hru.

Pošlu ti prompt co jsem zatím vytvořil, zatím ještě neprogramuj, pořádně si ho prostuduj, a zapiš do poznámek vývojáře pro tebe samotného, budeme se teď chvíli o téhle hře jenom bavit a pak teprve začneš postupně po malých částech programovat, začal bych úplně jednoduše městem khazad dům, obrazovka města, suroviny, těžba, vojácí. - to by byl první následný krok.


—-------


GAME DEVELOPMENT PROMPT – BALROG: SHADOW OF MIDDLE-EARTH
Balrog - Stíny Středozemě

1. ZÁKLADNÍ KONCEPT HRY

Vytvářím vlastní fantasy strategickou hru zasazenou do světa Středozemě. Hráč hraje za Balroga, kterého probudili trpaslíci v hlubinách Khazad-dûm (Morii). - Máme

Balrog po svém probuzení ovládne Morii a jeho cílem je postupně obnovit toto podzemní království, vybudovat mocnou armádu, podmanit si okolní území a nakonec dobýt celou Středozem.

Hra kombinuje principy několika žánrů:

* Heroes of Might and Magic III – fantasy svět, dobývání lokací, armády, jednotky a hradní budovy
* Divoké kmeny – ekonomika založená na produkci surovin v reálném čase, stavění budov s časovači a dlouhodobý rozvoj.
* Vlastní herní mechaniky – rozvoj Balroga, podmaňování různých ras, temná energie, strach a postupné ovládnutí Středozemě.

Hra musí být primárně optimalizovaná pro mobilní telefony, ale musí být plně použitelná také na počítači.

Půjde i o multiplayerovou hru. Její napojení na více hráčů spolu vymyslíme později, ale už si podle toho můžeš nachystat struktury složek a architekturu na githubu.


2. ZÁKLADNÍ PRINCIP HERNÍHO ČASU

Velmi důležitá vlastnost celé hry:

Čas plyne nepřetržitě, i když hráč hru zavře.

Hráč se například přihlásí ráno, využije vyprodukované suroviny - zadá několik staveb, zahájí výcvik jednotek a odejde. Po několika hodinách se vrátí a všechny procesy odpovídajícím způsobem pokročily nebo dokončily.

Všechny časové procesy musí fungovat nezávisle na tom, zda je hra právě otevřená.

To se týká zejména:

* Produkce surovin.
* Výstavby budov.
* Vylepšování budov.
* Výcviku jednotek.
* Přesunu armád.
* Průzkumu lokací.
* Dobývání území.
* Speciálních herních událostí.

Používej časové značky (timestamps) a výpočty podle skutečně uplynulého času. Nespoléhej na JavaScriptové intervaly, které běží pouze během otevřené hry.

Při opětovném otevření hry musí systém vypočítat, kolik času skutečně uplynulo, a podle toho aktualizovat všechny procesy na daném herním účtu.

Zajisti také správné ukládání a načítání herního stavu.

3. PRVNÍ HLAVNÍ ZÁKLADNA – KHAZAD-DÛM

Po poražení Důrina VI. se hráč stává vládcem Morie.

Khazad-dûm je jeho hlavní základna, která se postupně obnovuje a rozšiřuje.

Na začátku je Moria zpustošená, částečně zničená a její infrastruktura nefunguje.

Hráč musí postupně:

* Obnovovat staré trpasličí stavby.
* Budovat nové budovy.
* Otevírat a rozšiřovat doly.
* Získávat suroviny.
* Podmaňovat skřety a další obyvatele.
* Budovat armádu.
* Rozšiřovat své území.

Město musí mít vlastní vizuální rozhraní, ve kterém hráč vidí jednotlivé budovy, jejich úrovně, produkci, cenu dalšího vylepšení a čas potřebný k dokončení.

Moria musí působit jako rozsáhlé podzemní trpasličí město s temnou atmosférou, obrovskými kamennými sály, mosty, kovárnami, doly, lávou a ohnivými prvky. - k tomu ti pošlu ještě obrázky

4. EKONOMICKÝ SYSTÉM A SUROVINY

Hra bude mít několik základních surovin:

1. Zlato – základní měna, stavby, obchod a výcvik.
2. Železo – výroba zbraní, zbrojí a vojenského vybavení.
3. Dřevo – stavební materiál a opevnění.
4. Hlína – základní stavební materiál.
5. Drahokamy – vzácná surovina pro magii, speciální jednotky a pokročilé budovy.
6. Mithrill - Ten půjde těžit pouze v Morii, v dalších budoucích městech těžba nebude možná.
7. Temná energie – speciální surovina spojená s mocí Balroga.

Každá surovina bude mít vlastní produkční budovu.

Produkce surovin

Produkce bude záviset na úrovni budovy.

Příklad drahokamového dolu:

Úroveň	Produkce za hodinu
1	10
2	20
3	35
4	55
5	80
6	115
7	160
8	220
9	300
10	400

Jde o výchozí příklad ekonomiky. Stejný princip použij také pro ostatní suroviny, ale nastav pro ně vlastní produkční hodnoty. Každé město bude mít své vlastní suroviny ve kterých bude vynikat, například Moria - Vysoká výnosnost drahokamů, ale méně dřeva a hlíny, Fangorn bude mít zase nejvíce dřeva, Železný pas zase železa, Hora se šmakem zase zlato, Mordor zase temnou energii a tak dále…

Produkce musí být automatická.

Hráč musí mít možnost vidět:

* Aktuální množství suroviny.
* Produkci za hodinu.
* Produkci za minutu.
* Maximální kapacitu skladu. - Za jak dlouho se sklad naplní a “Přeteče”
* Aktuální úroveň produkční budovy.
* Náklady na další vylepšení.
* Čas potřebný k vylepšení.

Produkce nesmí být závislá na otevřené hře.

Sklady

Přidej systém skladování surovin.

Sklad bude mít omezenou kapacitu a jeho vylepšováním se bude zvyšovat maximální množství uložitelných surovin.

Pokud sklad dosáhne maxima, produkce dané suroviny se zastaví, dokud hráč neuvolní místo.

5. SYSTÉM BUDOV

Každá budova bude mít vlastní úroveň, cenu vylepšení, dobu výstavby a funkci.

Navrhni následující základní budovy:

Ekonomické budovy

* Důl na zlato.
* Železný důl.
* Drahokamový důl. Ten nějak propojit s tím Mithrillem nebo dát vlastní budovu?
* Dřevorubecký tábor.
* Hliněný lom.
* Sklad surovin.

Vojenské budovy

* Kasárny skřetů – výcvik základní pěchoty.
* Jeskynní kasárny – výcvik silnějších jednotek.
* Zbrojnice – vylepšování vojenské výzbroje.
* Kovárna – výroba zbraní a vybavení.
* Válečná síň – správa armády a velitelů.

Speciální budovy

* Temná svatyně – produkce temné energie.
* Trůnní síň – rozvoj moci a schopností Balroga.
* Mučírna – získávání informací a podmaňování zajatců.
* Dračí kovárna – pokročilá výroba vybavení. Ta by zase mohla být v Osamělé hoře Ereboru.
* Síň podmaněných – správa jednotlivých ras a jejich pracovní síly.

Každá budova by měla mít například 10 úrovní.

S rostoucí úrovní:

* Roste produkce nebo efektivita.
* Rostou náklady na další vylepšení.
* Roste doba výstavby.
* Mohou se odemykat nové možnosti.

Nastav rozumnou ekonomickou progresi tak, aby hráč nemohl během krátké doby vybudovat všechno.

Výstavba

Hráč zadá vylepšení budovy, zaplatí suroviny a začne odpočet.

Po uplynutí času se budova automaticky vylepší.

Navrhni frontu stavebních prací, aby hráč mohl plánovat více kroků rozvoje.

6. ARMÁDA A JEDNOTKY

Hráč postupně vytváří armádu složenou z bytostí, které Balrog ovládl.

Jednotky rozděl do kategorií.

Základní pěchota

* Skřeti.
* Horští skřeti.
* Skřetí válečníci.

Těžké jednotky

* Jeskynní trollové.
* Bojoví trollové.
* Obři.

Speciální jednotky

* Ohnivé bytosti.
* Temní démoni.
* Stínoví válečníci.

Velitelé

* Skřetí náčelníci.
* Mocní trollí vůdci.
* Temní generálové.

Legendární jednotky

* Další mocné bytosti, které bude možné získat v pokročilých fázích hry.

Každá jednotka musí mít:

* Název.
* Obrázek nebo ikonu.
* Útočnou sílu.
* Obrannou sílu.
* Počet životů.
* Rychlost.
* Kapacitu nebo nosnost kořisti.
* Pořizovací cenu.
* Čas výcviku.
* Případné speciální schopnosti.

Jednotky se budou vyrábět ve vojenských budovách.

Výcvik musí fungovat v reálném čase i při zavřené hře.

7. PODMANĚNÉ RASY A SYSTÉM STRACHU

Balrog není obyčejný král. Je to mocná démonická bytost, která si ostatní podmaňuje svou silou a strachem.

Vytvoř systém správy podmaněných ras.

Na začátku může Balrog ovládat především skřety a postupně získávat další osady.

Jednotlivé rasy mohou mít různé vlastnosti:

* Skřeti – levná pracovní síla a základní armáda.
* Trpaslíci – kvalitní řemeslníci a horníci.
* Trollové – těžká vojenská síla.
* Lidé – pracovní síla a případně pomocné jednotky.
* Další fantasy bytosti – speciální schopnosti.

Přidej ukazatel STRACHU.

Strach bude vyjadřovat míru podřízenosti obyvatel Balrogovi.

Vysoký strach:

* Zvyšuje poslušnost.
* Umožňuje efektivnější využití pracovní síly.
* Omezuje riziko povstání.

Nízký strach:

* Zvyšuje riziko odporu.
* Může způsobovat útěky.
* Může vést k povstáním.

Různé rasy musí mít rozdílnou toleranci vůči strachu a podrobení.

8. DOBÝVÁNÍ SVĚTA A STRATEGICKÁ MAPA

Mimo hlavní základnu bude existovat rozsáhlá mapa Středozemě. - tu už máme

Mapa bude rozdělena na jednotlivé lokace, které může hráč objevovat, napadat, rabovat a postupně ovládat.

Příklady lokací:

Erebor
Minas Morgul
Mordor
Cilith Ungol
Gondor
Rohan
Dol Guldur
Roklinka
Eriador
Arnor
Angmar - pevnost


Každá lokace bude mít:

* Název.
* Typ.
* Obtížnost.
* Obránce.
* Možnou kořist.
* Dobu potřebnou k dosažení.
* Informaci, zda je objevená, neobsazená, nepřátelská nebo ovládaná hráčem.

Vysílání armád

Hráč si vybere armádu a odešle ji na vybranou lokaci.

Armáda bude mít:

* Čas odchodu.
* Dobu cesty.
* Čas bitvy.
* Čas návratu.

Po dokončení mise se armáda vrátí s kořistí.

Pohyb armád musí pokračovat i při zavřené hře.

Rabování

Některé lokace bude možné opakovaně rabovat. Především nedobyté země jako Arnor, Gondor, atd

Jiné bude možné dobýt a trvale ovládnout. To budou města, Minas Tirith, Minas Morgul, atd..
K ovládnutí celého města budeš potřebovat další prsten moci - ten získáš jedině tak že budeš hrát za balroga další levely a porážet další bossy, zatím máme prsteny ve hře 2 to je Durinův trpasličí a Gandalfův Maiar (teda správně spíš asi elfí, gandalf měl jeden ze tří elfích prstenů) Za balroga budeš moci získat další prsteny a to od krále nazghůlů, od Froda získáš ten nejlepší Sauronův, a další když tak ještě vymyslíme.

Ovládnuté lokace mohou poskytovat:

* Pravidelný přísun surovin.
* Nové jednotky.
* Pracovní sílu.
* Speciální bonusy.
* Přístup k dalším oblastem mapy.

9. SOUBOJE

Souboje musí být strategickou součástí hry.

Navrhni systém, ve kterém se střetnou jednotky vyslané hráčem s obránci lokace.

Každá jednotka musí mít jasně definované statistiky a vliv na výsledek bitvy.

Souboje mohou probíhat automaticky, ale hráč musí před odesláním armády znát alespoň odhad obtížnosti.

Po bitvě zobraz:

* Vítězství nebo porážku.
* Ztráty obou stran.
* Získanou kořist.
* Zkušenosti.
* Případné nové zajatce.
* Další dostupné možnosti.

10. ROZVOJ BALROGA

Balrog musí být hlavní a unikátní postavou celé hry.

Vytvoř systém jeho postupného rozvoje. - ten už máme v našem Obchodě, ale ještě na tom bude potřeba zapracovat.

Balrog může získávat Tokeny za hraní levelů.
Přidáme Balrogovi ještě úroveň postavy.

Příklady nových schopností:

* Ohnivá exploze.
* Temná aura.
* Zastrašování.
* Zvýšení útočné síly.

Balrog musí mít vlastní statistiky, úroveň, zkušenosti a strom schopností. - tohle budeme stavět na našich základech

11. HERNÍ ROZHRANÍ A MOBILNÍ OVLÁDÁNÍ

Hra závislá na čase musí být navržena primárně pro mobilní telefony.

Preferuji přehledné rozhraní s jednoduchým ovládáním jedním prstem.

Navrhni tři hlavní obrazovky: (K tomu ti můžu poslat obrázky)

A. Město – Khazad-dûm

* Přehled všech budov.
* Aktuální suroviny.
* Produkce za hodinu.
* Probíhající stavby.
* Výcvik jednotek.
* Přehled podmaněných ras.

B. Strategická mapa - máme, jen přidáme ty další lokace co jsem vyjmenoval, není nutnost hned, ale časem

* Mapa Středozemě.
* Jednotlivé lokace.
* Nepřátelská území.
* Vlastní území.
* Přesuny armád.
* Průzkum a dobývání.

C. Armáda

* Přehled jednotek.
* Výcvik.
* Vylepšování.
* Velitelé.
* Statistiky.
* Správa vyslaných armád.

Na mobilu použij vhodné spodní navigační menu.

Důležité informace, například množství surovin a probíhající časovače, musí být snadno dostupné.

Časovače zobrazuj například ve formátu:

* 2 h 35 min.
* 45 min.
* 12 min.

Pokud se hráč vrátí do hry, musí okamžitě vidět aktuální stav všech procesů.

12. VIZUÁLNÍ STYL

Celá hra musí mít temnou fantasy atmosféru.

Inspirace:

* Khazad-dûm z filmového Pána prstenů.
* Monumentální trpasličí architektura.
* Obrovské podzemní sály.
* Magma, oheň a temnota.
* Starobylé kamenné stavby.
* Skřetí tábory.
* Ponurá atmosféra Středozemě.

Používej kvalitní ilustrace, ikony a textury.

Každá budova by měla mít vlastní vizuální podobu.

Vizuální úrovně budov by měly odpovídat jejich skutečnému vylepšení.

13. TECHNICKÉ POŽADAVKY

Nejprve prozkoumej současný projekt, jeho technologický stack, architekturu, existující komponenty a systém ukládání dat.

Nemaž ani nepřepisuj funkční části bez důvodu.

Pokud již existují některé z popsaných funkcí, zachovej je a rozšiřuj.

Všechny herní systémy musí být navrženy modulárně.

Důležité technické požadavky:

* Přesné počítání času i při zavřené hře.
* Bezpečné ukládání herního stavu.
* Automatické ukládání.
* Správné načítání po opětovném otevření.
* Přehledná struktura kódu.
* Oddělení ekonomiky, budov, armády, mapy a soubojů.
* Optimalizace pro mobilní zařízení.
* Responzivní rozhraní.
* Žádné zbytečně náročné animace.
* Ochrana proti duplicitnímu započítání produkce.

Při návrhu časového systému počítej s tím, že hra může být zavřená několik dní.

Ošetři také situaci, kdy hráč dosáhne maximální kapacity skladu.

14. ZPŮSOB IMPLEMENTACE

Nechci, abys pouze vytvořil statický návrh obrazovek.

Chci skutečně funkční herní systémy.

Postupuj po jednotlivých modulech.

Doporučené pořadí:

1. Základní ekonomika a produkce surovin.
2. Budovy a jejich vylepšování.
3. Časovače a systém offline produkce.
4. Sklady a kapacita.
5. Výcvik jednotek.
6. Správa armády.
7. Strategická mapa.
8. Vysílání armád a rabování.
9. Soubojový systém.
10. Rozvoj Balroga.
11. Podmaněné rasy a strach.
12. Grafické vylepšení a další herní obsah.

Po každém implementovaném modulu:

* Ověř funkčnost.
* Oprav případné chyby.
* Zachovej kompatibilitu s předchozími moduly.
* Stručně popiš, co bylo vytvořeno a jak to otestovat.

Pokud je rozsah příliš velký na jednu implementaci, rozděl práci do etap. Nikdy kvůli rychlosti nevynechávej důležité technické základy.

15. HLAVNÍ FILOZOFIE HRY

Hra musí hráči poskytovat dlouhodobý pocit postupného růstu moci.

Na začátku má pouze probuzeného Balroga a zpustošenou Morii.

Postupně:

* Obnovuje město.
* Těží suroviny.
* Buduje armádu.
* Podmaňuje další obyvatele.
* Dobývá okolní lokace.
* Rozšiřuje své území.
* Získává stále mocnější jednotky.
* Stává se největší hrozbou celé Středozemě.

Hráč by měl mít vždy nějaký dlouhodobý cíl a zároveň několik menších úkolů, na kterých může pracovat při každém otevření hry.

Cílem je vytvořit kombinaci budovatelské strategie, ekonomické simulace a fantasy dobývací hry, která je zábavná při krátkém hraní na telefonu, ale zároveň nabízí velkou strategickou hloubku.
