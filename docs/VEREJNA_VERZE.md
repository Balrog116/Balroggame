# Co opravit, kdyby se hra měla zveřejnit

Hra je **soukromá** (autor + asi 5 kamarádů). V tomhle režimu nic z níže uvedeného neřešíme. Seznam slouží pro
případ, že by se hra někdy otevírala veřejnosti (odkaz pro kohokoli, obchod s aplikacemi, reklama, peníze).
Nejde o právní radu – před zveřejněním je dobré to probrat s někým, kdo se v autorském právu vyzná.

## 1. Autorská práva – obsah (nejdůležitější)
- **Obrázky:** část jsou záběry z filmů Pána prstenů a cizí malby a ilustrace (např. Roklinka s podpisem
  autora, Železný pas s vodoznakem, Minas Tirith, Šedé přístavy a Minas Morgul jako filmové záběry).
  Projít celou složku `obrazky/`:
  - `mesto/` – budovy, pozadí a obrázky hlavních měst v `mesta/`;
  - `moria/`, `khazad/`, `balrog/`, `spolecne/`;
  - **mapa Středozemě** `spolecne/mapa.jpg`;
  - ikony aplikace (`ikona-*.png`, `ikonka-funko-*`).

  Nahradit je vlastními nebo vygenerovanými obrázky s jasnou licencí. Vygenerované obrázky nesmí napodobovat
  konkrétní filmové záběry ani cizí díla.
- **Videa** (`videa/`): úvodní a příběhová videa – pokud obsahují cokoli z filmů, ze hry nebo cizí tvorby, nahradit je.
- **Hudba a zvuky** (`zvuky/hudba`, `zvuky/efekty`): filmová soundtracková hudba (Howard Shore apod.) a zvuky
  vystřižené z filmů jsou chráněné. Nahradit je vlastními nebo hudbou s licencí, která povoluje použití ve hře
  (Creative Commons s ověřenými podmínkami, zakoupené knihovny). U každé položky si poznamenat zdroj a licenci.
- **Texty:** citáty z knih nebo filmů (hlášky postav, popisy, `pribeh.html`) přepsat vlastními slovy.
- **Písma:** ověřit licenci, pokud se přidá vlastní font. Teď se používá systémová Georgia.

## 2. Ochranné známky a svět Tolkiena
- Názvy a postavy ze Středozemě (Balrog, Khazad-dûm, Moria, Gandalf, Narya, Durin, Mordor, Barad-dûr, Minas Tirith,
  Roklinka …) a samotný svět patří k právům Tolkien Estate a Middle-earth Enterprises. Fanouškovské hry bývají
  tolerované jen jako nekomerční. **Zveřejnění, a hlavně jakékoli peníze (reklama, platby, tokeny za peníze),
  je výrazné riziko.**
- Možnosti:
  - zůstat čistě nekomerční fan projekt s upozorněním „neoficiální, bez vztahu k držitelům práv“;
  - nebo přejmenovat svět, postavy i místa na vlastní (vlastní démon místo Balroga, vlastní trpasličí město …).
- Název hry „Balrog – Durinova zhouba“ by se v tom druhém případě musel změnit taky.

## 3. Účty, bezpečnost a podvádění
- **Přihlášení:** nick a čtyřmístný PIN je pro kamarády v pořádku, veřejně je slabý (jde uhodnout). Pro
  veřejnost by to chtělo skutečné účty (e-mail nebo Supabase Auth), omezení pokusů o přihlášení a obnovu hesla.
- **Zkratky pro účet „test“** (`js/moria/hra.js`, `js/khazad/editor.js`, `mesto_overeni` v `supabase/mesto.sql`
  a odemčení města v `js/zaklad/mapa-sveta.js`): před zveřejněním odstranit, nebo převést na skutečnou
  roli správce na serveru.
- **Skóre a žebříček:** skóre posílá klient (`ulozit_skore`). Server ho jen ořízne na rozumný rozsah, takže
  zručný hráč si může poslat vymyšlené skóre. Město a výpravy počítá server, ty podvádět nejdou. Pro veřejnost
  přidat serverové kontroly skóre (délka hry, vlna, rozumné maximum) a omezit počet volání.
- **Omezení počtu volání RPC** (proti zahlcení databáze) a kontrola, že bezplatné limity Supabase stačí na víc hráčů.
- Projít bezpečnostní upozornění Supabase (Advisors) a práva tabulek (RLS – zatím je vše za RPC funkcemi).

## 4. Soukromí a zákony (GDPR)
- Ukládá se přezdívka, hash PINu, skóre a stav města. Pro veřejnost doplnit:
  - zásady ochrany osobních údajů (co se ukládá, proč a jak dlouho);
  - možnost smazat účet;
  - kontakt na provozovatele.
- `localStorage` slouží jen k funkčnímu nastavení (bez reklamy a sledování), cookie lišta tedy není potřeba.
  Kdyby přibyla analytika nebo reklama, lišta potřeba bude.
- Pokud by hru hrály děti pod 15 let, platí pro jejich osobní údaje přísnější pravidla.

## 5. Ostatní
- Licence knihoven, pokud nějaké přibudou. Teď je hra bez cizích knihoven a nástroje (prettier, eslint, sharp)
  slouží jen k vývoji.
- Doplnit stránku „O hře / autoři / zdroje“ se seznamem zdrojů obrázků, hudby a zvuků a jejich licencí.
- Hosting: GitHub Pages je pro veřejnou hru v pořádku. Je ale dobré mít zálohu databáze Supabase.
