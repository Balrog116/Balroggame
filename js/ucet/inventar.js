/* Inventář: Balrog s místy na prsten, bič a křídla, výběr vzhledu šipkami, staty a mřížka předmětů (prsteny za vyhrané hry).
   Souřadnice rozložení jsou v pixelech obrázku pozadí (1672 × 941) a přepočítávají se na plátno. */
import { otocBalroga } from './inventar-balrog.js';
import { nacti as nactiBalroga } from '../balrog/obrazky.js';
import { PRSTEN } from '../balrog/data.js';
import { S } from '../zaklad/stav.js';
import { cpos } from '../zaklad/menu.js';
import { W, touch, vOff } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';
import { UPG, buyUpg, resetBody, xpInfo } from './obchod.js';
import { blessedPocet, jeNasazena, predmetDef, prepniPredmet, prstenInfo, svitky, veci } from './predmety.js';
import { rpc } from './supabase.js';
import { saveAcct } from './ucet.js';
import { VZHLEDY, vzhledIdx, vzhledNastav } from './skiny.js';
import {
  E,
  enchantKlik,
  enchantOtevri,
  enchantStart,
  enchantVyber,
  enchantZavri,
  enchantZrus
} from './enchant-okno.js';
import './inventar-kresba.js';

const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
// prsteny za vítězství; druhý se odliší přebarvením stejně jako oheň Balrogů ve hře více hráčů
export const PRSTENY = [
  {
    id: 'moria',
    n: 'Prsten ohně',
    d: ['Narya, Gandalfův Prsten ohně za vítězství', 'v Morii. Nasaď ho Balrogovi do ruky.'],
    zk: 0.2, // nasazený: o kolik se zkrátí přebíjení ohně ve všech levelech (+3 % za každý enchant)
    f: '',
    ma: () => jeTest() || !!(S.acct && S.acct.dokoncil)
  },
  {
    id: 'khazad',
    n: 'Prsten Khazad-dûmu',
    d: ['Durinův prsten moci za vítězství', 'v Khazad-dûmu.'],
    sur: 10,
    f: 'hue-rotate(200deg)',
    ma: () => jeTest() || !!(S.acct && S.acct.dokoncilK)
  },
  {
    id: 'angmar',
    n: 'Prsten Angmaru',
    d: ['Prsten zmrzlého Čaroděje z Angmaru', 'za jeho porážku.'],
    mraz: 0.5, // v Angmaru mráz roste o 50 % pomaleji (−3 % za každý enchant) a Balrog dává o 10 % větší poškození
    f: 'hue-rotate(120deg) saturate(1.4)',
    ma: () =>
      jeTest() || !!(S.acct && S.acct.inventar && S.acct.inventar.prsteny && S.acct.inventar.prsteny.angmar)
  }
];
export const SL = 6,
  RA = 4; // mřížka inventáře: 6 sloupců × 4 řádky
S.invOpen = false;
S.invSel = 0;
S.invSkin = 0;
let mistni = ''; // nepřihlášený hráč: prsten jen v tomto prohlížeči
try {
  mistni = localStorage.getItem('balrog_prsten') || '';
} catch (e) {
  varuj('ucet/inventar', e);
}
// přihlášený hráč má prsten uložený na serveru (S.acct.prsten z přihlášení)
const naServeru = () => !!(S.acct && S.acct.pin);
export const nasazenyId = () => (naServeru() && typeof S.acct.prsten === 'string' ? S.acct.prsten : mistni);
// mřížka: prsteny (pokud nerupnuly), věci (bič, křídla…), na konci svitky enchantu
export const vlastni = () => {
  const L = PRSTENY.filter(p => p.ma() && !prstenInfo(p.id).ztracen).map(p => ({
    ...p,
    druh: 'prsten',
    en: prstenInfo(p.id).en | 0,
    cil: 'prsten:' + p.id
  }));
  for (const v of veci()) L.push({ ...predmetDef(v.id), druh: 'vec', u: v.u, en: v.en | 0, cil: v.u, v });
  if (svitky() > 0) L.push({ druh: 'svitek', id: 'svitek', n: 'Svitek enchantu', pocet: svitky() });
  if (blessedPocet() > 0)
    L.push({ druh: 'svitek', id: 'blessed', blessed: true, n: 'Blessed Enchant', pocet: blessedPocet() });
  return L;
};
export const jeNasazen = q =>
  q.druh === 'vec' ? jeNasazena(q.v) : q.druh === 'prsten' ? q.id === nasazenyId() : false;
export const nasazenaVec = typ => vlastni().find(q => q.druh === 'vec' && q.typ === typ && jeNasazena(q.v));
export const prstenNasazeny = () => {
  const p = PRSTENY.find(q => q.id === nasazenyId());
  return p && p.ma() && !prstenInfo(p.id).ztracen ? p : null;
};
PRSTEN.en = () => {
  const p = prstenNasazeny();
  return p ? prstenInfo(p.id).en | 0 : 0;
}; // barva ohně nad hlavou Balroga podle enchantu prstenu
export function ulozPrsten(id) {
  if (id) sfx.soulCast();
  mistni = id;
  try {
    localStorage.setItem('balrog_prsten', id);
  } catch (e) {
    varuj('ucet/inventar', e);
  }
  if (!naServeru()) return;
  const pred = S.acct.prsten;
  S.acct.prsten = id;
  saveAcct();
  rpc('nastav_prsten', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_prsten: id })
    .then(r => {
      if (r && r.ok) return;
      // server prsten nepřijal → vrátit
      if (S.acct) {
        S.acct.prsten = pred;
        saveAcct();
      }
      S.shopMsg = 'Prsten se nepodařilo uložit.';
    })
    .catch(e => varuj('ucet/inventar', e));
}

/* ---- vylepšení (dřív Obchod): trvalá v levém sloupci, schopnosti ve spodní řadě ---- */
export const TRVALE = [
    { id: 'zivot', n: 'Životy', ik: '❤️' },
    { id: 'obrana', n: 'Obrana', ik: '🛡️' },
    { id: 'poskozeni', n: 'Poškození', ik: '⚔️' },
    { id: 'kriticky', n: 'Kritický zásah', ik: '💥' },
    { id: 'rychlost', n: 'Rychlost', ik: '👣' },
    { id: 'ohen', n: 'Přebíjecí doby', ik: '⏳' }
  ],
  SCHOPNOSTI = [
    { id: 'dosah', n: 'Oheň', ik: '🔥' },
    { id: 'bic', n: 'Bič', ik: '➰' },
    { id: 'dash', n: 'Křídla', ik: '🪽' },
    { id: 'mensi', n: 'Velikost', ik: '🤏' }
  ],
  VYL = [...TRVALE, ...SCHOPNOSTI], // výběr: S.invSel 100 + index (0–5 trvalá, 6–9 schopnosti)
  upg = v => UPG.find(u => u.id === v.id),
  // levý sloupec má 6 míst: 5 nad spodní řadou + první (levé) místo spodní řady
  SLOUPEC_Y = [170, 300, 411, 523, 629, 752],
  SLOUPEC_H = [118, 100, 100, 100, 100, 104],
  RADA_X = [129, 288, 441, 594, 744],
  RADA_W = [151, 138, 137, 137, 140],
  vylBox = k =>
    k < TRVALE.length
      ? R(129 + 6, SLOUPEC_Y[k] + 6, (k === 5 ? RADA_W[0] : 132) - 12, SLOUPEC_H[k] - 12)
      : R(RADA_X[k - TRVALE.length + 1] + 6, 752 + 6, RADA_W[k - TRVALE.length + 1] - 12, 104 - 12);
export function invKup(k) {
  const v = VYL[k];
  if (!v) return;
  const i = UPG.indexOf(upg(v));
  if (i >= 0) buyUpg(i);
}

export { xpInfo };

// ---- rozložení ----
export const K = () => W / 1672,
  R = (x, y, w, h) => {
    const k = K();
    return { x: x * k, y: y * k, w: w * k, h: h * k };
  },
  bunka = i => R(975 + (i % SL) * 94.2 + 4, 210 + Math.floor(i / SL) * 91.3 + 4, 86, 83),
  SLOT = () => R(318, 340, 92, 92), // místo na prsten v úrovni Balrogovy ruky
  // místa na nasazený bič (druhá ruka) a křídla (u ramen)
  SLOTY_VECI = [
    { typ: 'kridla', n: 'křídla', b: () => R(318, 228, 92, 92) },
    { typ: 'bic', n: 'bič', b: () => R(822, 340, 92, 92) }
  ],
  POSTAVA = () => R(410, 152, 410, 410), // níž a o kousek menší: horní oblouk biče nenaráží do rámu (nohy zůstávají nad názvem)
  SIPKA_L = () => R(318, 556, 70, 56),
  SIPKA_P = () => R(842, 556, 70, 56),
  ZPET = () => R(1372, 790, 172, 58),
  RESET = () => R(975, 790, 160, 58),
  uvnitr = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/* Telefon na výšku: inventář se rozdělí na dvě půlky (vlevo postava a dovednosti, vpravo předměty) a půlky se naskládají
   pod sebe – postava nahoře, předměty dole. Vrací null (na šířku) nebo rozměry půlek v souřadnicích kreslení (virt). */
export const DEL = 945, // kde se okno dělí (návrh 1672 × 941)
  OKR = 118; // šířka pruhu rámu, který se doplní k půlce, aby měla rám i na druhé straně
export function rozloz() {
  const vo = S.vo || vOff(); // během kreslení (virt) je S.H = 800, posun je v S.vo
  if (!S.sqUI || !vo) return null;
  const k = K(),
    CH = S.CH || S.H + 2 * vo,
    wA = DEL + OKR, // horní půlka: vlevo okno + vpravo pruh rámu
    wB = 1672 - DEL + OKR, // dolní půlka: vlevo pruh rámu + vpravo okno
    u = Math.min(W / wA, CH / 1500), // pixelů plátna na jednotku návrhu
    top = -vo + (CH - 1560 * u) / 2;
  return { k, u, f: u / k, xA: (W - wA * u) / 2, xB: (W - wB * u) / 2, yA: top, yB: top + 780 * u, y0: 95 * k, h: 780 * k, xsB: (DEL - OKR) * k };
}
// souřadnice klepnutí z plátna do souřadnic návrhu (na výšku se půlky skládají pod sebe)
export function naNavrh(x, y) {
  const r = rozloz();
  if (!r) return [x, y];
  if (y < r.yB) return [(x - r.xA) / r.f, (y - r.yA) / r.f + r.y0];
  return [(x - r.xB) / r.f + r.xsB, (y - r.yB) / r.f + r.y0];
}

export let resetArm = false;
export function invOpen() {
  nactiBalroga(); // obrázky společné postavy Balroga
  resetArm = false;
  S.invOpen = true;
  S.invSel = 0;
  S.shopMsg = '';
  S.invSkin = vzhledIdx();
}
export function invClose() {
  S.invOpen = false;
  enchantZrus();
  // zůstal vybraný zamčený vzhled → zpět na ten nastavený
  S.invSkin = vzhledIdx();
  // otevřeno z města (Trůnní síň) → zpět do města
  const z = S.invZpet;
  S.invZpet = null;
  if (z) z();
}
export function invSkinKrok(d) {
  S.invSkin = (S.invSkin + d + VZHLEDY.length) % VZHLEDY.length;
  vzhledNastav(S.invSkin);
}
// nasadit / sundat prsten z mřížky, nebo koupit vybrané vylepšení
export function invPouzij(i) {
  if (i >= 100) return invKup(i - 100);
  const p = vlastni()[i];
  if (!p) return;
  if (E) return enchantVyber(p);
  if (p.druh === 'svitek') return enchantOtevri(!!p.blessed);
  if (p.druh === 'vec') return prepniPredmet(p.v);
  ulozPrsten(nasazenyId() === p.id ? '' : p.id);
}
function vyber(i) {
  if (i !== S.invSel) S.shopMsg = '';
  S.invSel = i;
}
// šipky: v mřížce, v levém sloupci (nahoru/dolů) a ve spodní řadě (doleva/doprava); Tab přepíná skupiny
export function invPosun(dx, dy) {
  const i = S.invSel;
  if (i >= 100 + TRVALE.length) {
    const k = i - 100 - TRVALE.length;
    if (dx < 0 && k === 0) return vyber(100 + TRVALE.length - 1);
    if (dx) vyber(100 + TRVALE.length + ((k + dx + SCHOPNOSTI.length) % SCHOPNOSTI.length));
    if (dy < 0) vyber(100 + TRVALE.length - 1);
    return;
  }
  if (i >= 100) {
    const k = i - 100;
    if (dy) {
      vyber(100 + ((k + dy + TRVALE.length) % TRVALE.length));
    }
    if (dx > 0) vyber(k === TRVALE.length - 1 ? 100 + TRVALE.length : 0);
    return;
  }
  const n = SL * RA;
  if (dx < 0 && i % SL === 0) return vyber(100);
  if (dx) vyber((i + dx + n) % n);
  if (dy) vyber((i + dy * SL + n) % n);
}
export function invSkupina() {
  const i = S.invSel;
  vyber(i < 100 ? 100 : i < 100 + TRVALE.length ? 100 + TRVALE.length : 0);
}
export function invKey(c) {
  if (E && (c === 'Escape' || c === 'KeyB')) return enchantZavri();
  if (
    E &&
    (c === 'Enter' || c === 'Space') &&
    (E.faze === 'hotovo' || (E.cil && (vlastni()[S.invSel] || {}).cil === E.cil.cil))
  )
    return enchantStart();
  if (c === 'Escape' || c === 'KeyB') invClose();
  else if (c === 'ArrowLeft' || c === 'KeyA') invPosun(-1, 0);
  else if (c === 'ArrowRight' || c === 'KeyD') invPosun(1, 0);
  else if (c === 'ArrowUp' || c === 'KeyW') invPosun(0, -1);
  else if (c === 'ArrowDown' || c === 'KeyS') invPosun(0, 1);
  else if (c === 'Enter' || c === 'Space') invPouzij(S.invSel);
  else if (c === 'Tab') invSkupina();
  else if (c === 'KeyQ' || c === 'Comma') invSkinKrok(-1);
  else if (c === 'KeyE' || c === 'Period') invSkinKrok(1);
}
export function invClick(e) {
  const [x0, y0] = cpos(e),
    [x, y] = naNavrh(x0, y0);
  if (E) {
    if (enchantKlik(x0, y0)) return;
    // otevřené okno: klik na předmět v mřížce ho vloží do prázdného čtverečku
    for (let i = 0; i < SL * RA; i++)
      if (uvnitr(bunka(i), x, y)) {
        vyber(i);
        return invPouzij(i);
      }
    return;
  }
  if (uvnitr(ZPET(), x, y)) return invClose();
  if (uvnitr(RESET(), x, y)) {
    // reset bodů se potvrzuje druhým klikem
    if (resetArm) {
      resetArm = false;
      return resetBody();
    }
    resetArm = true;
    S.shopMsg = 'Klikni znovu: vrátí se všechny dovednostní body.';
    return;
  }
  resetArm = false;
  if (uvnitr(POSTAVA(), x, y)) return otocBalroga();
  if (uvnitr(SIPKA_L(), x, y)) return invSkinKrok(-1);
  if (uvnitr(SIPKA_P(), x, y)) return invSkinKrok(1);
  if (uvnitr(SLOT(), x, y)) return ulozPrsten('');
  // klik na nasazený bič / křídla je sundá
  for (const sv of SLOTY_VECI)
    if (uvnitr(sv.b(), x, y)) {
      const q = nasazenaVec(sv.typ);
      if (q) prepniPredmet(q.v);
      return;
    }
  for (let i = 0; i < SL * RA; i++)
    if (uvnitr(bunka(i), x, y)) {
      // svitek otevře okno enchantu hned, ostatní věci se nasadí druhým klikem
      if (S.invSel === i || touch || (vlastni()[i] && vlastni()[i].druh === 'svitek')) invPouzij(i);
      vyber(i);
      return;
    }
  // vylepšení: první klik vybere, druhý koupí (ať se tokeny neutratí omylem)
  for (let k = 0; k < VYL.length; k++)
    if (uvnitr(vylBox(k), x, y)) {
      if (S.invSel === 100 + k) invKup(k);
      else vyber(100 + k);
      return;
    }
}
export function invHover(e) {
  if (E) return;
  const [x, y] = naNavrh(...cpos(e));
  for (let i = 0; i < SL * RA; i++) if (uvnitr(bunka(i), x, y)) vyber(i);
  for (let k = 0; k < VYL.length; k++) if (uvnitr(vylBox(k), x, y)) vyber(100 + k);
}
