# Balrog – Hra 2 (3D) – pokyny pro Clauda

Samostatná hra ve složce `hra2/`: vlastní stránka, kód, styly, zvuky, modely i verze. Čisté JS (ES moduly, bez buildu, bez knihoven),
WebGL2, GitHub Pages (`…/Balroggame/hra2/`). S uživatelem **česky, stručně a jednoduše**.

## Hranice
- Pracuj **jen v `hra2/`**. Hra 1 (kořen repozitáře: `js/`, `css/`, `docs/`, `supabase/`, `testy/`…) je hotová a už se nemění:
  nečti ji, neimportuj z ní a nekopíruj její zvyklosti. Její pokyny (BUILD, bot, registr levelů, skilly) tady neplatí.
- Jediná společná věc je přihlášení: `js/ucet.js` čte z localStorage `balrog_acct` (nick + PIN, jen čtení). Postup, inventář a předměty
  Hry 2 jsou vlastní a začínají od nuly. Vlastní klíče v localStorage začínají `hra2_`.
- Zatím hraje jen účet TEST (`smiHrat` v `js/ucet.js`). Volbu Hra 1 / Hra 2 kreslí Hra 1 (`js/zaklad/volba-hry.js`), odkaz zpět je `../index.html#volba`.
- Na server (databáze) nic bez souhlasu uživatele.

## Vydání
1. `node hra2/tools/verze.mjs` – nová verze (`js/verze.js`, importmapa a modulepreload v `index.html`; ty ručně neupravovat). Nutné i po přidání modulu.
2. `git fetch`, případně rebase (pushuje i jiná session), commit jen souborů z `hra2/`, push rovnou do `main` – když to uživatel chce.
- Velké pracovní soubory z `3d/` (`*.blend`, mezikroky `*.glb`, rendery, textury, videa, `3d/zvuky/nahravky/` = zdroj pro `zvuky.py`) jsou v `.gitignore`: jen na počítači uživatele.

## Kde co je (`js/`)
- `main.js` start, kdo smí hrát, systémové Zpět, service worker · `menu.js` hlavní menu a nastavení · `verze.js` BUILD
- `hra.js` svět: načtení, smyčka `krok`, pohyb a kamera, vstup z klávesnice, stavy (`priprav`, `doMenu`, `hraj`, `pauza`)
- `hrdina.js` **všechny hodnoty Balroga** (`HRDINA`): sem se napojí budoucí inventář a postup; `enchant` řídí barvu a sílu záře
- `souboj.js` stav hráče `G` (životy, dobíjení, kombo, skóre, konec) · `boj.js` skřeti, vlny, zásahy
- `rozhrani.js` ukazatele ve hře, okna pauzy a konce · `dotyk.js` joystick · `zvuky.js` zvuky a hudba
- `stav.js` drobný sdílený stav `S` · `nastaveni.js` `SET`, rekord, vibrace · `vykon.js` rozlišení podle rychlosti telefonu · `ucet.js`
- kreslení: `model.js` (GLB + pohyby), `sin.js` (místnost, skřeti, světlo), `plamen.js`, `mlha.js` (volný kouř a mlha u země), `zavoj.js` (kouřová skořepina na těle), `zare.js`
- `css/hra.css` vše o vzhledu · `modely/`, `zvuky/`, `obrazky/` hotová data
- `3d/` skripty pro Blender 5.3 (postava `balrog.py` → `pohyby.py` → `ohen.py` → `hra.py` = export do `modely/`; `sin/sin.py`; `zvuky/zvuky.py`).
  Spuštění je v hlavičce každého, z kořene `hra2/`.

## Co uživatel chce
- Ovládání: WASD/šipky, **mezerník = oheň**, **skok jen Shift** (podruhé let), E = bič, Q = přitažení, Esc = pauza; na telefonu joystick a 4 tlačítka.
- Balrog je mohutný temný démon: skoro černá kůže s žhnoucími žilami, schovaný v husté černé mlze (asi 66 %, prosvítají jen oči, žíly a oheň; mlha u země vepředu krátká, pod křídly malá, vzadu se protáhne jen za běhu), ne „hračka“ ani „kámen“.
- **Musí běžet plynule na telefonu**: rozhraní je HTML/CSS nebo přímé kreslení, žádné rozmazávání ani tvorba objektů v každém snímku.
- Telefon na výšku i na šířku je stejně důležitý jako počítač.

## Kam to směřuje (nedělat, dokud se to s uživatelem nenavrhne)
RPG: chození po mapě Středozemě, NPC s questy, lokace na farmení, vlastní inventář a předměty. Dnešní síň v Morii s 5 vlnami je první lokace.

## Zkoušení
- Místní server: `node tools/mistni-server.cjs --bez-prohlizece` z kořene repozitáře → `http://localhost:8137/hra2/`.
- Neměnit uložené přihlášení uživatele. Zkoušet na `http://127.0.0.1:8137/hra2/` (oddělené uložení): tam lze nastavit `balrog_acct` na `{"nick":"test","pin":"0000"}`.
  Otevírat s ním jen stránku `hra2/`; Hra 1 by vymyšlený PIN ověřovala na ostrém serveru a přihlášení smazala.
- Zakrytá stránka zastaví `requestAnimationFrame`: podstrč vlastní a krokuj ručně; `svet()` a `krok` jsou exportované z `hra.js`, `G` ze `souboj.js`.
- Projít: menu, nastavení, hra, pauza, konec, zpět do menu; počítač, 375×812 a 740×360; konzole bez chyb.
