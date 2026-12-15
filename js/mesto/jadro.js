/* Město – jádro: sdílený stav M, pomocníci DOM a výpočty (stejné vzorce jako server). Bez vazby na obrazovky. */
import { BUILD } from '../config.js';
import { JEDNOTKA_TOKENY, SUROVINY, formatCislo, ikonaSvg } from './data.js';
// sdílený stav města (čtou a mění ho všechny části: mesto.js, oznameni.js, stavby.js, …)
const ULOZ_POHLED = 'balrog_mesto_pohled';
export const M = {
  koren: null, // kořenový prvek vrstvy
  frontaOtv: (() => {
    try {
      return localStorage.getItem('balrog_fronta_otv') === '1'; // fronta staveb je defaultně skrytá
    } catch (e) {
      return false;
    }
  })(),
  stav: null, // poslední odpověď serveru
  sOff: 0, // posun hodin: čas serveru − čas klienta (ms)
  tik: 0,
  nacitam: false,
  zprava: '',
  zpravaT: 0,
  detail: null, // id budovy otevřené v detailu (pohled obraz)
  zalozka: 'mesto', // 'mesto' | 'armada' | 'stredozem' | 'oznameni' | 'zebricek' (spodní navigace)
  tutorialStrana: 0, // 0 = tutoriál zavřený, 1… = strana tutoriálu (jen poprvé vůbec)
  posunObrazu: null, // vodorovný posun obrazu města na telefonu na výšku
  pohled: localStorage.getItem(ULOZ_POHLED) || (matchMedia('(pointer:coarse)').matches ? 'karty' : 'obraz'),
  pozadavek: 0,
  oznameni: [] // { id, text, vyhra, do }
};
export const ulozPohled = p => localStorage.setItem(ULOZ_POHLED, p);
export const pocty = {}; // zvolený počet jednotek k výcviku

/* ---------- pomocníci DOM (žádné vkládání cizího HTML) ---------- */
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const ikonyPng = {};
export function ikona(id) {
  const s = el('span', 'm-ik');
  if (ikonyPng[id]) {
    const i = el('img');
    i.src = ikonyPng[id];
    i.alt = '';
    s.appendChild(i);
  } else s.innerHTML = ikonaSvg(id); // jen naše statické SVG z data.js
  return s;
}
export function zkusPng() {
  for (const id of Object.keys(SUROVINY)) {
    const i = new Image();
    i.onload = () => {
      ikonyPng[id] = i.src;
    };
    i.src = 'obrazky/mesto/ikony/' + id + '.png?v=' + BUILD;
  }
}

/* Cena: ikona + název suroviny + množství (hráč hned vidí, co a kolik stojí); chybějící surovina se podbarví */
export function chipCena(s, v) {
  const ch = el('span', 'm-chip');
  ch.dataset.sur = s;
  ch.title = SUROVINY[s] + ' – ' + v;
  ch.appendChild(ikona(s));
  ch.appendChild(el('span', 'm-ch-nazev', SUROVINY[s]));
  ch.appendChild(el('b', 'm-ch-v', formatCislo(v)));
  return ch;
}

/* ---------- výpočty (stejné vzorce jako server) ---------- */
export const ted = () => Date.now() + M.sOff;
// enchanty (runy za mithril): stupeň a násobek (1 + za × stupeň)
export const enDef = id => ((M.stav.enchanty_def && M.stav.enchanty_def.seznam) || []).find(e => e.id === id);
export const enLvl = id => (M.stav.enchanty || {})[id] | 0;
const enNas = id => 1 + ((enDef(id) || {}).za || 0) * enLvl(id);
// nasazený prsten: Durinův +10 % produkce surovin (počítá server: mesto_prsten_bonus); Prsten ohně (Morie) zkracuje přebíjení ohně
export const prstenBonus = () => +M.stav.prsten_bonus || 0;
export const PRSTEN_N = { khazad: 'Durinův prsten', moria: 'Gandalfův prsten' };
export function produkce(budovy) {
  const p = {},
    k = enNas('tezba') + prstenBonus();
  for (const b of M.stav.def.budovy) {
    const l = budovy[b.id] | 0;
    if (b.sur && l > 0) p[b.sur] = (p[b.sur] || 0) + b.prod[l - 1] * k;
  }
  for (const s in p) p[s] = Math.round(p[s] * 10) / 10;
  return p;
}
export function suroviny() {
  // dopočet od posledního stavu serveru do teď (pozor: dokončené stavby mezitím řeší nový dotaz)
  const h = Math.max(0, (ted() - Date.parse(M.stav.cas)) / 3600000),
    p = produkce(M.stav.budovy),
    cap = +M.stav.kapacita,
    out = {};
  for (const s of M.stav.def.suroviny) {
    const c = +M.stav.suroviny[s] || 0;
    out[s] = Math.max(c, Math.min(cap, c + (p[s] || 0) * h));
  }
  return out;
}
// temná energie (tokeny) hráče včetně toho, co svatyně od posledního dotazu navýšila (jako v horní liště)
export const tokenyTed = () => {
  const p = produkce(M.stav.budovy);
  return Math.floor(
    (+M.stav.tokeny || 0) +
      (+M.stav.suroviny.temna || 0) +
      (p.temna || 0) * Math.max(0, (ted() - Date.parse(M.stav.cas)) / 3600000)
  );
};
export const def = id => M.stav.def.budovy.find(b => b.id === id);
// body budovy na úrovni l (stejný výpočet jako server: podíl nákladů na celém městě × 33 000)
function naklad(b, l) {
  let s = 0;
  for (const v of Object.values(b.cena)) s += Math.round((v * Math.pow(M.stav.def.narust, l - 1)) / 5) * 5;
  return s;
}
export function bodyBudovy(b, lvl) {
  if (!M.stav.naklad_celkem) return 0;
  let s = 0;
  for (let l = 1; l <= lvl; l++) s += naklad(b, l);
  return ((M.stav.body_max || 33000) * s) / M.stav.naklad_celkem;
}
export const jdef = id => (M.stav.def.jednotky || []).find(j => j.id === id);
// armáda teď: stav serveru + jednotky, které mezitím dokončil výcvik (přibývají po jedné)
export function armada() {
  const a = { ...(M.stav.armada || {}) };
  for (const v of M.stav.vycvik || []) {
    const z = Date.parse(v.zacatek),
      hot = Math.max(0, Math.min(v.pocet, Math.floor((ted() - z) / 1000 / v.cas1)));
    if (hot > v.hotovo) a[v.jednotka] = (a[v.jednotka] || 0) + hot - v.hotovo;
  }
  return a;
}
export const cas1 = j => Math.max(1, Math.round(j.cas * Math.pow(0.92, (M.stav.budovy[j.budova] | 0) - 1)));
export const platba = {}; // zvolený způsob platby výcviku: 'suroviny' | 'tokeny'
export function maxPocet(j) {
  const s = suroviny();
  let m = M.stav.def.vycvik_max || 500;
  if (platba[j.id] === 'tokeny') return Math.max(0, Math.min(m, Math.floor(tokenyTed() / JEDNOTKA_TOKENY[j.id])));
  for (const [k, v] of Object.entries(j.cena)) m = Math.min(m, Math.floor((s[k] || 0) / v));
  return Math.max(0, m);
}

