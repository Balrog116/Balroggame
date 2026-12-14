/* ŠABLONA NOVÉHO LEVELU na enginu akčních levelů (js/erebor/engine.js). Hra tento soubor nenačítá.

   Jak založit nový level (např. „Mordor“):
   1. zkopírovat tento soubor do js/mordor/level-mordor.js, přejmenovat SABLONA → MORDOR, doplnit id a nazev;
   2. obrázky do obrazky/Mordor/ (pozadí ve WebP, nepřátelé s průhledností), načítat v nacti() – až při vstupu;
   3. otevření: jeden řádek v js/zaklad/registr-levelu.js – { id: 'mordor', n, d, karta, zebricek: true,
      prihlasit: true, obrazek, modul: () => import('../mordor/level-mordor.js') }; level exportovat i jako
      `export default MORDOR`. Karta v Levelech, záložka žebříčku i stažení až při vstupu jsou pak hotové;
      místo na mapě světa (js/zaklad/mapa-sveta.js) volá spustLevel('mordor');
   4. skóre: na serveru řádek do tabulky levely (insert into public.levely values ('mordor', 'Mordor')),
      v levelu submitLevel('mordor', skore, vyhra, kombo) z js/ucet/zebricek.js (společné RPC ulozit_level);
      zvláštní odměna (předmět) = vlastní funkce na serveru, na kterou ulozit_level předá (vzor ulozit_angmar);
   5. bot: scénář v testy/bot/bot.mjs (vzor angmar: await R.spustLevel('mordor')) – před pushem
      `node --expose-gc testy/bot/bot.mjs --rychle --porovnej`;
   6. editor (volitelné): háček editor jako v js/angmar/editor.js, data ukládat přes js/erebor/level-mapy.js
      (nactiMapu / ulozMapu – tabulka level_mapy je společná pro všechny levely);
   6b. data (vlny, nepřátelé, plošiny) do js/mordor/data.js (vzor js/angmar/data.js), ať se ladí bez čtení logiky;
      paměť: v háčku uvolni() zahodit obrázky levelu (engine ho volá po odchodu);
   7. až toho bude víc než ~600 řádků, logiku levelu rozdělit: svet.js (aréna, povrch, kreslení),
      nepratele.js (typy, AI, zásahy), vlny.js (data vln) – level-mordor.js je pak jen propojuje.

   Háčky, které tu nejsou, doplní výchozí (js/erebor/level-zaklad.js): plochá aréna, drak mimo hru, kamera
   za Balrogem. Úplný seznam háčků s parametry je v hlavičce engine.js. */
import { G } from './souboj.js';
import { level } from './level-zaklad.js';

const ZEM = 0.86; // čára podlahy enginu (podíl výšky obrazovky)
// nepřátelé levelu: { x (px světa), zivot, … } – AI a kreslení podle vlastního návrhu
let nepratele = [];

export const SABLONA = level({
  id: 'sablona',
  nazev: 'Šablona',
  nacitani: 'Načítám…',
  nacti() {
    // obrázky levelu: const i = new Image(); i.src = 'obrazky/…/….webp?v=' + BUILD;
  },
  // obrázky, na které obrazovka načítání počká (jen to, co je vidět hned na začátku)
  obrazky: () => [],
  otevri() {
    // souboj bez draka: pravý ukazatel místo životů draka bere z G.pravy ({ podil, barva, text })
    G.angmar = true;
    G.pravy = null;
  },
  reset() {
    nepratele = [];
  },
  zavri() {
    // odchod uprostřed hry (Esc): případně uložit dosažené skóre
  },
  // šířka arény v obrazovkách
  svet: () => 3,
  // výška plochy pod nohama v bodě x (šířky obrazovky) pro někoho ve výšce alt; 0 = podlaha
  povrch: () => 0,
  pozadi({ ctx, w, h }) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a0608');
    g.addColorStop(1, '#2a1008');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  },
  // svět v souřadnicích arény (posunutý kamerou), kreslí se pod Balrogem
  svetKresli({ ctx, h }) {
    ctx.fillStyle = '#3a2010';
    ctx.fillRect(0, h * ZEM, 9999, h * (1 - ZEM));
    for (const n of nepratele) {
      ctx.fillStyle = '#a33';
      ctx.fillRect(n.x - 20, h * ZEM - 80, 40, 80);
    }
  },
  // zásah bičem: bod = špička biče (px světa); vrátit true, když něco trefil
  bic: () => false,
  // natažený bič (Q): chytil něco v bodě (x, y)?
  lano: () => false,
  // ohnivá vlna z plného měřiče (střed v bTelo)
  vlna() {},
  // logika levelu po kroku souboje: vlny, AI nepřátel, konec kola (G.konec = 'vyhra' | 'prohra'), skóre (G.skore)
  krok() {}
});
