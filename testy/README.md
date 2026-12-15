# Testy

Deterministické testy hry: seedovaná náhoda, virtuální čas, snímky se krokují ručně.

* `python3 testy/porovnej.py <složka>` – spustí scénáře dvakrát na stejné verzi (kontrola determinismu).
* `python3 testy/porovnej.py <stará složka> <nová složka>` – porovná dvě verze: stav hry i vykreslený obraz
  musí být v každém kontrolním bodě shodné. Hodí se při úpravách, které nemají měnit chování (refaktoring).
* Scénáře: `ui` (menu, obchod, nápověda, nastavení, editor, pauza), `coop_moria`, `coop_khazad`
  (lokální hra dvou hráčů), `moria`, `khazad`, `khazad_vez`.
  Jen vybraný: `python3 testy/porovnej.py A B moria`.

Starou verzi pro porovnání získáš např. `git worktree add /tmp/stara main`.

Testy přistupují ke hře přes adaptér `T` (harness.py): `T.EX`, `T.startGame(false)`, zápis `T.state='title'`
funguje jen pro proměnné ve sdíleném stavu `S` (js/zaklad/stav.js).

## Online multiplayer

`python3 testy/online.py [složka]` – hostitel a klient ve dvou stránkách, Supabase Realtime nahrazený falešným
serverem (BroadcastChannel). Ověří připojení kódem, Morii i Khazad-dûm, synchronizaci stavu a vstupy klienta.
Běží v reálném čase (není deterministický).

## Město

`python3 testy/mesto.py [složka]` – obrazovka města na PC i mobilu (odpovědi serveru z `testy/data/mesto_stav.json`):
otevření z mapy, oba pohledy, detail budovy, chybová zpráva, Esc, hra pod městem nereaguje. Snímky do /tmp/mesto_*.png.

## Soubory hry

`node testy/soubory.js` – ověří, že každý obrázek (tabulka OBR) a každé video (`playVideo`) existuje ve správné
podsložce. Chybějící zvukové efekty jen vypíše (hra je nahradí syntetickým zvukem).

## Bot – celá hra bez prohlížeče

`node --expose-gc testy/bot/bot.mjs [scénář …] [--rychle]` – hra běží v Node (náhrada prohlížeče
`testy/bot/prostredi.mjs`: plátna přes @napi-rs/canvas, virtuální čas, seedovaná náhoda, bez sítě a zvuku).
Bot projde úvod, Morii (pauza, smrt), testovací Morii (nekonečné vlny), Khazad-dûm, Erebor, Angmar, mapu světa
a inventář, náhodně mačká klávesy a hlídá chyby: `console.error`, varování, výjimky ve smyčce i nezachycené
Promise. Po každém scénáři uloží snímek do `testy/vystup/<scénář>.png`. Při chybě skončí kódem 1.

* Poprvé: `cd testy/bot && npm install`
* Před pushem stačí `--rychle` (asi 5 minut), bez něj je průchod delší a důkladnější.
* Jen vybrané: `node --expose-gc testy/bot/bot.mjs erebor angmar --rychle`
* **Ověření úpravy bez čtení kódu:** před změnou `… --rychle --zaklad` (snímky se uloží jako základ do
  `testy/vystup/zaklad-<scénáře>-rychle/`), po změně `… --rychle --porovnej` → u každého snímku „shodné“, nebo
  počet odlišných pixelů. Základ platí jen pro stejné scénáře ve stejném pořadí. Refaktoring má dát 0 rozdílů.
* **Telefon na výšku:** `--vyska` (390×844, devicePixelRatio 3, dotyk; základ se ukládá do `zaklad-…-vyska/`).
  Scénář `okna` klepne prstem na tlačítka oken (Levely, obchod, nastavení, inventář, skiny) a na „Pokračovat“
  v pauze Morie a Khazad-dûmu podle toho, kam se tlačítko opravdu nakreslilo – ověří, že zásah sedí s kreslením.
* **Výkon:** po běhu tabulka času snímku od nejpomalejšího (`testy/vystup/casy*.json`, s `--porovnej` i změna proti
  základu). Plátno bota kreslí odloženě, takže se měří JavaScript; `--raster` vynutí vykreslení každého snímku a
  měří i vyplňování pixelů (pomalejší běh). Čísla jsou z procesoru počítače – na telefonu je JavaScript
  několikrát pomalejší a kreslí GPU, takže slouží k porovnání před/po a k pořadí levelů, ne jako fps telefonu.
* Scénáře jsou funkce v `SCENARE` (bot.mjs); nový level = nový scénář. Když hra čeká na Promise
  (např. dekódování obrázků), scénář musí `await cekej()` – smyčka bota jinak běží synchronně.
* Emoji se ve snímcích zobrazují jako čtverečky (Node nemá emoji písmo) – to není chyba hry.
