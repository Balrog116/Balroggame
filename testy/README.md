# Testy

Deterministické testy hry: seedovaná náhoda, virtuální čas, snímky se krokují ručně.

* `python3 testy/porovnej.py <složka>` – spustí scénáře dvakrát na stejné verzi (kontrola determinismu).
* `python3 testy/porovnej.py <stará složka> <nová složka>` – porovná dvě verze: stav hry i vykreslený obraz
  musí být v každém kontrolním bodě shodné. Hodí se při úpravách, které nemají měnit chování (refaktoring).
* Scénáře: `ui` (menu, obchod, nápověda, nastavení, editor, pauza), `moria`, `khazad`, `khazad_vez`.
  Jen vybraný: `python3 testy/porovnej.py A B moria`.

Starou verzi pro porovnání získáš např. `git worktree add /tmp/stara main`.

Testy přistupují ke hře přes adaptér `T` (harness.py): `T.EX`, `T.startGame(false)`, zápis `T.state='title'`
funguje jen pro proměnné ve sdíleném stavu `S` (js/zaklad/stav.js).
