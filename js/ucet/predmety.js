/* Vzácné předměty: po zabití nepřítele v Morii nebo Khazad-dûmu s mizivou šancí (0,05 %) vypadne
   na zem bič nebo křídla. Přejitím se seberou do Inventáře, kde jdou nasadit.
   Přihlášený hráč je má uložené na serveru (hraci.predmety / hraci.nasazene), jinak jen v prohlížeči. */
import { S } from '../zaklad/stav.js';
import { ctx } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { rpc } from './supabase.js';
import { saveAcct } from './ucet.js';

export const PREDMETY = [
  {
    id: 'bic',
    n: 'Ohnivý bič',
    d: ['Vzácná kořist z boje.', 'Nasazený: bič se dobíjí o 20 % rychleji.'],
    src: 'obrazky/predmety/bic.webp'
  },
  {
    id: 'kridla',
    n: 'Křídla stínu',
    d: ['Vzácná kořist z boje.', 'Nasazená: skok se dobíjí o 20 % rychleji.'],
    src: 'obrazky/predmety/kridla.webp'
  }
];
export const SANCE = 0.0005; // 0,05 % za zabitého nepřítele
const SANCE_TEST = 0.03; // účet TEST: 3 %, ať jde drop vyzkoušet
const obr = {};
export function predmetObr(id) {
  if (!obr[id]) {
    const p = PREDMETY.find(q => q.id === id);
    if (!p) return null;
    obr[id] = new Image();
    obr[id].src = p.src;
  }
  return obr[id];
}

// ---- vlastnictví a nasazení ----
const seznam = s =>
  String(s || '')
    .split(',')
    .filter(id => PREDMETY.some(p => p.id === id));
let mistniMa = [],
  mistniNas = [];
try {
  mistniMa = seznam(localStorage.getItem('balrog_predmety'));
  mistniNas = seznam(localStorage.getItem('balrog_nasazene'));
} catch (e) {
  varuj('ucet/predmety', e);
}
const naServeru = () => !!(S.acct && S.acct.pin && typeof S.acct.predmety === 'string');
export const mamPredmety = () => (naServeru() ? seznam(S.acct.predmety) : mistniMa);
const nasazeneIds = () =>
  (naServeru() ? seznam(S.acct.nasazene) : mistniNas).filter(id => mamPredmety().includes(id));
export const predmetNasazen = id => nasazeneIds().includes(id);
// násobek přebíjecí doby: nasazený předmět ji zkrátí o 20 %
export const predmetCD = id => (predmetNasazen(id) ? 0.8 : 1);

function ulozMistne() {
  try {
    localStorage.setItem('balrog_predmety', mistniMa.join(','));
    localStorage.setItem('balrog_nasazene', mistniNas.join(','));
  } catch (e) {
    varuj('ucet/predmety', e);
  }
}
function ziskej(id) {
  if (!mistniMa.includes(id)) mistniMa.push(id);
  ulozMistne();
  if (!naServeru()) return;
  const a = seznam(S.acct.predmety);
  if (!a.includes(id)) a.push(id);
  S.acct.predmety = a.join(',');
  saveAcct();
  rpc('pridej_predmet', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_predmet: id })
    .then(r => {
      if (r && r.ok && typeof r.predmety === 'string' && S.acct) {
        S.acct.predmety = r.predmety;
        saveAcct();
      }
    })
    .catch(e => varuj('ucet/predmety', e));
}
// nasadit / sundat předmět v Inventáři
export function prepniPredmet(id) {
  if (!mamPredmety().includes(id)) return;
  const n = nasazeneIds(),
    nove = n.includes(id) ? n.filter(q => q !== id) : n.concat(id);
  mistniNas = nove;
  ulozMistne();
  if (!naServeru()) return;
  const pred = S.acct.nasazene;
  S.acct.nasazene = nove.join(',');
  saveAcct();
  rpc('nastav_predmety', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_nasazene: S.acct.nasazene })
    .then(r => {
      if (r && r.ok) return;
      if (S.acct) {
        S.acct.nasazene = pred;
        saveAcct();
      }
      S.shopMsg = 'Předmět se nepodařilo uložit.';
    })
    .catch(e => varuj('ucet/predmety', e));
}

// ---- dropy na zemi ----
// hra: 'moria' (souřadnice plátna) nebo 'khazad' (souřadnice světa)
let dropy = [];
export function dropyReset() {
  dropy = [];
}
export function zkusDrop(hra, x, y) {
  const jeTest = S.acct && String(S.acct.nick || '').toLowerCase() === 'test';
  if (Math.random() >= (jeTest ? SANCE_TEST : SANCE)) return;
  // padá jen to, co hráč ještě nemá (a co zrovna neleží na zemi)
  const moz = PREDMETY.filter(p => !mamPredmety().includes(p.id) && !dropy.some(d => d.id === p.id));
  if (!moz.length) return;
  const p = moz[Math.floor(Math.random() * moz.length)];
  predmetObr(p.id);
  dropy.push({ hra, id: p.id, x, y, t: 0 });
}
// sebere předměty v dosahu r; vrátí sebraný předmět (pro hlášku) nebo null
export function seberDropy(hra, x, y, r) {
  let vzal = null;
  dropy = dropy.filter(d => {
    if (d.hra !== hra || Math.hypot(d.x - x, d.y - y) > r) return true;
    ziskej(d.id);
    vzal = PREDMETY.find(p => p.id === d.id);
    return false;
  });
  return vzal;
}
export function dropyKrok(dt) {
  dropy.forEach(d => (d.t += dt));
}
// vykreslí dropy dané hry; poz(d) → [sx, sy, velikost] na obrazovce
export function kresliDropy(hra, poz) {
  dropy.forEach(d => {
    if (d.hra !== hra) return;
    const m = predmetObr(d.id),
      [sx, sy, s] = poz(d),
      bob = Math.sin(d.t * 0.08) * s * 0.08;
    ctx.save();
    // zlatá záře pod předmětem, ať je na zemi vidět
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, s * 0.9);
    g.addColorStop(0, 'rgba(255,210,80,' + (0.5 + 0.2 * Math.sin(d.t * 0.12)).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255,140,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s * 0.9, 0, 6.2832);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (m && m.naturalWidth) {
      const h = (s * m.naturalHeight) / m.naturalWidth;
      ctx.drawImage(m, sx - s / 2, sy - h / 2 + bob, s, h);
    }
    ctx.restore();
  });
}
