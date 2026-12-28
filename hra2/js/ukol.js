/* Kam má hráč jít a co udělat: příběh po místech, výuka na začátku a krátké rady. Vrací k.ukol { n, t, cil: [x, z], bod: [x, z], dal }
   (cil = kam nakonec, bod = kam teď, cesta vede místnostmi). Kreslí to rozhrani.js, mapka.js a šipka ve světě (znacky). */
import { P, ulozVyuku } from './postava.js';
import { MISTA } from './mista.js';
import { G } from './souboj.js';
import { DOTYK, S } from './stav.js';

// pořadí příběhu: [místo, poslední pokračování, které ho uzavře]
export const PRIBEH = [
  ['sin', 'sin'], ['most', 'schody'], ['angmar', 'angmar'], ['roklinka', 'roklinka'], ['zelezny_pas', 'orthank'], ['fangorn', 'temny_hvozd'],
  ['erebor', 'erebor'], ['cirith_ungol', 'cirith_ungol'], ['minas_morgul', 'minas_morgul_vez'], ['minas_tirith', 'minas_tirith'], ['mordor', 'barad_dur']
];
export const dobyto = () => PRIBEH.filter(p => P.hotovo[p[1]]).length;
export const dalsiMisto = () => PRIBEH.find(p => !P.hotovo[p[1]]);

const klav = (a, b, pad) => (S.pad ? pad : DOTYK ? b : a);
// kroky výuky: [nadpis, text, splněno(k, pamet)]
const VYUKA = [
  ['Rozejdi se', () => klav('Drž W A S D nebo šipky.', 'Táhni palcem v levém dolním rohu.', 'Levá páčka.'), (k, m) => (m.a = (m.a || 0) + Math.hypot(k.vx, k.vz) / 60) > 5],
  ['Rozhlédni se', () => klav('Drž tlačítko myši a táhni.', 'Táhni prstem po obrazu.', 'Pravá páčka.'), (k, m) => ((m.b ??= k.kamUhel), Math.abs(k.kamUhel - m.b) > 0.7)],
  ['Vyskoč a plachti', () => klav('Mezerník. Ve vzduchu znovu a drž směr.', 'Tlačítko se šipkou nahoru, ve vzduchu znovu.', 'A, ve vzduchu znovu.'), k => k.leti],
  ['Uskoč', () => klav('Shift a směr.', 'Tlačítko se šipkami do strany.', 'B a směr.'), () => G.cd.dash > 0],
  ['Práskni bičem', () => klav('Drž E.', 'Drž velké tlačítko s bičem.', 'Drž X.'), (k, m) => (m.c = (m.c || 0) + (k.bic >= 0 ? 1 : 0)) > 25],
  ['Sekni třikrát mečem', () => klav('Klávesa 2 třikrát po sobě.', 'Třikrát tlačítko s mečem.', 'Třikrát Y.'), k => k.mec >= 0 && k.mecTed === 2],
  ['Podívej se na výbavu', () => klav('I = výbava, K = schopnosti.', 'Ťukni na brašnu nahoře.', 'Tlačítko Back.'), () => !!S.okno],
  ['Jdi do boje', () => 'Projdi bránou do Hlubších síní. Ukáže ti ji zlatá šipka.', () => false]
];
let pamet = {};
export const vyukaBezi = k => k.lokace === 'mesto' && P.vyuka < VYUKA.length;
export function preskocVyuku() {
  ulozVyuku(99);
}
export function znovuVyuku() {
  pamet = {};
  ulozVyuku(0);
}

// sousední místnosti a kudy se mezi nimi chodí
const GRAF = new WeakMap();
function graf(M) {
  let g = GRAF.get(M);
  if (g) return g;
  g = M.map(() => []);
  for (let i = 0; i < M.length; i++)
    for (let j = i + 1; j < M.length; j++) {
      const a = M[i],
        b = M[j],
        x0 = Math.max(a[0], b[0]),
        z0 = Math.max(a[1], b[1]),
        x1 = Math.min(a[2], b[2]),
        z1 = Math.min(a[3], b[3]);
      if (x1 - x0 < 1 || z1 - z0 < 1) continue;
      const p = [(x0 + x1) / 2, (z0 + z1) / 2];
      g[i].push([j, p]);
      g[j].push([i, p]);
    }
  GRAF.set(M, g);
  return g;
}
const vMistnosti = (M, x, z) => {
  let n = -1,
    nd = 1e9;
  M.forEach(([a, b, c, d], i) => {
    const q = Math.max(a - x, 0, x - c) + Math.max(b - z, 0, z - d);
    if (q < nd) [n, nd] = [i, q];
  });
  return n;
};
const cesta = { M: null, z: -1, na: -1, body: [] };
function kudy(D, x, z, cil) {
  const M = D.mistnosti;
  if (!M) return cil;
  const a = vMistnosti(M, x, z),
    c = vMistnosti(M, cil[0], cil[1]);
  if (cesta.M !== M || cesta.z !== a || cesta.na !== c) {
    Object.assign(cesta, { M, z: a, na: c, body: [] });
    const g = graf(M),
      pred = { [a]: null },
      f = [a];
    while (f.length && !(c in pred)) {
      const i = f.shift();
      for (const [j, p] of g[i]) if (!(j in pred)) (pred[j] = [i, p]), f.push(j);
    }
    for (let i = c; pred[i]; i = pred[i][0]) cesta.body.unshift(pred[i][1]);
  }
  // průchody, u kterých už stojí, přeskočí
  while (cesta.body.length && Math.hypot(cesta.body[0][0] - x, cesta.body[0][1] - z) < 5) cesta.body.shift();
  return cesta.body[0] || cil;
}

function spocitej(k, L) {
  const { boj: b, D } = k;
  if (k.scena) return null;
  if (k.lokace === 'mesto') {
    if (vyukaBezi(k)) {
      const i = P.vyuka || 0,
        [n, t] = VYUKA[i];
      return { n, t: t(), vyuka: `${i + 1} / ${VYUKA.length}`, cil: i === VYUKA.length - 1 ? [0, 69] : null };
    }
    const d = dalsiMisto();
    if (!d) return { n: 'Středozem je tvoje', t: 'Vrať se kamkoli do těžšího kola a sbírej lepší věci.', cil: [0, 39.5] };
    if (d[0] === 'sin') return { n: 'Hlubší síně', t: 'Projdi bránou, vyčisti síně a poraz trolla.', cil: [0, 69] };
    return { n: MISTA[d[0]].n, t: `Teleportérem se přenes na místo ${MISTA[d[0]].n}${P.uroven < MISTA[d[0]].uroven - 2 ? ` (doporučená úroveň ${MISTA[d[0]].uroven})` : ''}.`, cil: [0, 39.5] };
  }
  if (b.hotovo) {
    if (L.dal) return null;
    const lze = L.mista.filter(m => m.jdi && (!m.podminka || P.hotovo[m.podminka])),
      m = lze.find(q => q.jdi === L.dalsi) || lze.find(q => q.jdi === 'mesto' && q.po) || lze[0];
    return { n: m.jdi === 'mesto' ? 'Vítězství' : 'Cesta pokračuje', t: m.jdi === 'mesto' ? 'Portálem zpátky do Morie. Vedle čeká těžší kolo.' : `${L.dvere || 'Portálem dál'}.`, cil: [m.x, m.z] };
  }
  const boss = b.nep.find(e => e.T.boss && e.hp > 0);
  if (boss) return { n: 'Poraz bosse', t: `${boss.T.n}. Uhýbej z kruhů na zemi.`, cil: [boss.x, boss.z], boss: true };
  const s = Math.max(0, b.sin),
    posl = b.siny.length - 1;
  if (s >= posl) {
    const m = D.boss || (D.mistnosti && D.mistnosti[posl * 2]),
      c = m.length > 2 ? [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2] : m;
    return { n: L.siny[posl], t: 'Tady čeká boss.', cil: c, boss: true };
  }
  const stred = m => [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2],
    dal = D.saly && D.saly[s + 1];
  let c = stred(D.mistnosti[dal ? dal[0] : (s + 1) * 2]);
  // stojí ve dveřích: ukázat už dovnitř, ne pod nohy
  if (dal && dal.length > 1 && Math.hypot(c[0] - k.x, c[1] - k.z) < 8) c = stred(D.mistnosti[dal[1]]);
  const
    q = b.siny[s],
    zb = q.celkem - q.zabito;
  return { n: L.siny[s], t: `Probij se dál: ${L.siny[s + 1]}.${zb > 0 ? ` Tady ještě ${zb} ${zb === 1 ? 'nepřítel' : zb < 5 ? 'nepřátelé' : 'nepřátel'}.` : ''}`, cil: c };
}

let cd = 0;
export function ukolKrok(k, L, dt) {
  if (k.lokace === 'mesto' && vyukaBezi(k)) {
    const i = P.vyuka || 0;
    if (VYUKA[i][2](k, pamet)) {
      ulozVyuku(i + 1);
      cd = 0;
      return true; // krok výuky splněn
    }
  }
  if (k.lokace !== 'mesto' && P.vyuka === VYUKA.length - 1) ulozVyuku(99);
  if ((cd -= dt) > 0) return false;
  cd = 0.2;
  const u = spocitej(k, L);
  if (u && u.cil) {
    u.dal = Math.round(Math.hypot(u.cil[0] - k.x, u.cil[1] - k.z));
    u.bod = kudy(k.D, k.x, k.z, u.cil);
  }
  k.ukol = u;
  return false;
}
