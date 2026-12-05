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
