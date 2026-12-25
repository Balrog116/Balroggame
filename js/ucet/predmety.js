/* Předměty Inventáře: vzácné dropy (bič, křídla), věci z Temné svatyně (Bič Masoštíp, Křídla padlého anděla),
   svitky enchantu a enchanty prstenů.
   Po zabití nepřítele v Morii nebo Khazad-dûmu s mizivou šancí (0,05 %) vypadne na zem bič nebo křídla;
   přejitím se seberou do Inventáře. Přihlášený hráč má vše na serveru (hraci.inventar), jinak jen v prohlížeči.
   Enchant (náhoda) losuje jen server: +1 až +3 bez rizika, pak roste šance, že věc rupne (zmizí). */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { ctx as ctxHlavni } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';
import { rpc } from './supabase.js';
import { saveAcct } from './ucet.js';

// typ = slot (nasadit jde jedna věc od každého typu); zk = o kolik se zkrátí přebíjení (+3 % za každý enchant)
export const PREDMETY = [
  {
    id: 'bic',
    typ: 'bic',
    n: 'Ohnivý bič',
    zk: 0.2,
    d: 'Vzácná kořist z boje. Bič se dobíjí rychleji.',
    src: 'obrazky/predmety/bic.webp'
  },
  {
    id: 'kridla',
    typ: 'kridla',
    n: 'Křídla stínu',
    zk: 0.2,
    d: 'Vzácná kořist z boje. Skok se dobíjí rychleji.',
    src: 'obrazky/predmety/kridla.webp'
  },
  {
    id: 'bic_masostip',
    typ: 'bic',
    n: 'Bič Masoštíp',
    zk: 0.3,
    cena: 100000,
    d: 'Legendární bič z Temné svatyně. Bič se dobíjí mnohem rychleji.',
    src: 'obrazky/predmety/bic.webp',
    f: 'hue-rotate(-35deg) saturate(1.8) brightness(.9)'
  },
  {
    id: 'kridla_andela',
    typ: 'kridla',
    n: 'Křídla padlého anděla',
    zk: 0.3,
    cena: 150000,
    d: 'Legendární křídla z Temné svatyně. Skok se dobíjí mnohem rychleji.',
    src: 'obrazky/predmety/kridla.webp',
    f: 'grayscale(.6) brightness(1.5) sepia(.3)'
  },
  {
    id: 'kridla_draci',
    typ: 'kridla',
    n: 'Dračí křídla',
    zk: 0.35,
    jenErebor: true, // nepadá z nepřátel ani se nekupuje: odměna za zabití draka v Ereboru
    d: 'Odměna za zabití draka v Ereboru. Skok se dobíjí nejrychleji ze všech křídel.',
    src: 'obrazky/predmety/kridla.webp',
    f: 'hue-rotate(-40deg) saturate(2.2) brightness(.8)'
  }
];
export const ENCH_MAX = 11,
  ENCH_BEZ = 3,
  // šance (%), že věc rupne při enchantu na +4 … +11 (stejné jako na serveru, inv_def)
  RIZIKO = [11, 14, 21, 31, 42, 56, 71, 88],
  rizikoNa = en => (en <= ENCH_BEZ ? 0 : RIZIKO[en - ENCH_BEZ - 1] || 100); // en = cílová úroveň
export const SANCE = 0.0005; // 0,05 % za zabitého nepřítele (bič a křídla)
export const SANCE_SVITEK = 0.005; // 0,5 % za zabitého nepřítele (svitek enchantu; padá i když už nějaké máš)
export const SANCE_BLESSED = 0.0001; // 0,01 % za zabitého nepřítele (Blessed Enchant)
const SANCE_TEST = 0.03; // účet TEST: 3 %, ať jde drop vyzkoušet
const SVITEK_DEF = { id: 'svitek', n: 'Svitek enchantu', src: 'obrazky/spolecne/Enchant.webp' },
  BLESSED_DEF = { id: 'blessed', n: 'Blessed Enchant', src: 'obrazky/spolecne/Enchant.webp' };
const obr = {};
export const predmetDef = id => PREDMETY.find(q => q.id === id);
const dropDef = id => (id === 'svitek' ? SVITEK_DEF : id === 'blessed' ? BLESSED_DEF : predmetDef(id));
export function predmetObr(id) {
  if (!obr[id]) {
    const p = dropDef(id);
    if (!p) return null;
    obr[id] = new Image();
    obr[id].src = p.src;
  }
  return obr[id];
}

// ---- inventář: { veci: [{u, id, en}], nasazeno: {bic, kridla}, svitky, prsteny: {moria: {en, ztracen}} } ----
let mistni = { veci: [], nasazeno: {} };
try {
  const j = JSON.parse(localStorage.getItem('balrog_inventar') || 'null');
  if (j && Array.isArray(j.veci)) mistni = j;
  else {
    // starší uložení v prohlížeči (seznam id)
    const ma = String(localStorage.getItem('balrog_predmety') || '')
        .split(',')
        .filter(predmetDef),
      nas = String(localStorage.getItem('balrog_nasazene') || '').split(',');
    mistni.veci = ma.map((id, i) => ({ u: 'm' + i, id, en: 0 }));
    for (const v of mistni.veci) if (nas.includes(v.id)) mistni.nasazeno[predmetDef(v.id).typ] = v.u;
  }
} catch (e) {
  varuj('ucet/predmety', e);
}
const naServeru = () => !!(S.acct && S.acct.pin && S.acct.inventar && typeof S.acct.inventar === 'object');
export const inv = () => (naServeru() ? S.acct.inventar : mistni);
export const veci = () => (inv().veci || []).filter(v => predmetDef(v.id));
export const mamPredmety = () => veci().map(v => v.id);
export const svitky = () => inv().svitky | 0;
export const blessedPocet = () => inv().blessed | 0; // Blessed Enchant: 100 % úspěch (kupuje se ve městě)
export const jeNasazena = v => (inv().nasazeno || {})[predmetDef(v.id).typ] === v.u;
// prsten: enchant a zda rupl (dokud znovu nezabiješ bosse)
export const prstenInfo = id => (inv().prsteny || {})[id] || { en: 0, ztracen: false };
// enchant nasazené věci daného typu ('bic' / 'kridla'), 0 když není nasazená
export function nasazenyEnchant(typ) {
  const u = (inv().nasazeno || {})[typ],
    v = u && veci().find(x => x.u === u);
  return v ? v.en | 0 : 0;
}
// má nasazená křídla? (opakované mávnutí ve vzduchu)
export function maKridla() {
  if (S.vyzva) return true; // denní výzva: všichni mají stejnou výbavu
  const u = (inv().nasazeno || {}).kridla;
  return !!(u && veci().find(x => x.u === u));
}
// násobek přebíjecí doby podle nasazené věci daného typu ('bic' / 'kridla')
export function predmetCD(typ) {
  if (S.vyzva) return pr('cd');
  const u = (inv().nasazeno || {})[typ],
    v = u && veci().find(x => x.u === u);
  if (!v) return 1;
  return Math.max(0.4, 1 - predmetDef(v.id).zk - 0.03 * (v.en | 0));
}
// násobek přebíjecí doby ohně od nasazeného Prstenu ohně (Narya, prsten Morie): −20 % a −3 % za každý enchant, ve všech levelech
export function prstenOhenCD() {
  if (S.vyzva) return pr('cd');
  let id = '';
  try {
    id =
      S.acct && S.acct.pin && typeof S.acct.prsten === 'string'
        ? S.acct.prsten
        : localStorage.getItem('balrog_prsten') || '';
  } catch (e) {
    id = '';
  }
  if (id !== 'moria') return 1;
  const test = S.acct && String(S.acct.nick || '').toLowerCase() === 'test',
    p = (inv().prsteny || {}).moria || {};
  if (!(test || (S.acct && S.acct.dokoncil)) || p.ztracen) return 1;
  return Math.max(0.4, 1 - 0.2 - 0.03 * (p.en | 0));
}
function ulozMistne() {
  try {
    localStorage.setItem('balrog_inventar', JSON.stringify(mistni));
  } catch (e) {
    varuj('ucet/predmety', e);
  }
}
export function prevezmi(r) {
  if (!r || !r.ok || !S.acct) return false;
  if (r.inventar) S.acct.inventar = r.inventar;
  if (r.tokeny != null) S.acct.tokeny = +r.tokeny || 0;
  if (typeof r.prsten === 'string') S.acct.prsten = r.prsten;
  saveAcct();
  return true;
}
// odměna za zabití draka (host bez účtu: jen v prohlížeči; přihlášený ji dostane od serveru ve výsledku skóre)
export function dejDraciKridla() {
  if (mamPredmety().includes('kridla_draci')) return false;
  ziskej('kridla_draci');
  return true;
}
function ziskej(id) {
  if (id === 'svitek' || id === 'blessed') {
    const klic = id === 'svitek' ? 'svitky' : 'blessed';
    if (!naServeru()) {
      mistni[klic] = (mistni[klic] | 0) + 1;
      ulozMistne();
      return;
    }
    const pred = S.acct.inventar;
    S.acct.inventar = { ...pred, [klic]: (pred[klic] | 0) + 1 };
    rpc(id === 'svitek' ? 'pridej_svitek' : 'pridej_blessed', { p_nick: S.acct.nick, p_pin: S.acct.pin })
      .then(r => {
        // server odmítl (moc rychle za sebou): vrátit stav, jaký má server
        if (!prevezmi(r) && S.acct) S.acct.inventar = r && r.inventar ? r.inventar : pred;
      })
      .catch(e => varuj('ucet/predmety', e));
    return;
  }
  if (!naServeru()) {
    mistni.veci.push({ u: 'm' + Date.now(), id, en: 0 });
    ulozMistne();
    return;
  }
  // hned ukázat, server pak pošle platný stav (s jeho uid)
  S.acct.inventar = { ...S.acct.inventar, veci: [...veci(), { u: 'n' + Date.now(), id, en: 0 }] };
  rpc('pridej_predmet', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_predmet: id })
    .then(prevezmi)
    .catch(e => varuj('ucet/predmety', e));
}
// nasadit / sundat věc v Inventáři
export function prepniPredmet(v) {
  const typ = predmetDef(v.id).typ,
    uid = jeNasazena(v) ? '' : v.u;
  if (uid) sfx.soulCast();
  if (!naServeru()) {
    if (uid) mistni.nasazeno[typ] = uid;
    else delete mistni.nasazeno[typ];
    ulozMistne();
    return;
  }
  const pred = S.acct.inventar;
  const nas = { ...(pred.nasazeno || {}) };
  if (uid) nas[typ] = uid;
  else delete nas[typ];
  S.acct.inventar = { ...pred, nasazeno: nas };
  rpc('inv_nasadit', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_typ: typ, p_uid: uid })
    .then(r => {
      if (!prevezmi(r) && S.acct) {
        S.acct.inventar = pred;
        S.shopMsg = 'Předmět se nepodařilo uložit.';
      }
    })
    .catch(e => varuj('ucet/predmety', e));
}
// enchant (jen přihlášený): cil = uid věci nebo 'prsten:moria'; vrátí odpověď serveru {vysledek, en} nebo {chyba}
export async function enchantuj(cil, blessed = false) {
  if (!S.acct || !S.acct.pin) return { ok: false, chyba: 'prihlaseni' };
  try {
    // výsledek se do účtu zapíše až po animaci (prevezmi), ať ho mřížka neprozradí dřív
    const r = await rpc('inv_enchant', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_cil: cil, p_blessed: !!blessed });
    return r || { ok: false };
  } catch (e) {
    varuj('ucet/predmety', e);
    return { ok: false, chyba: 'spojeni' };
  }
}
// nákupy v Temné svatyni (město): věci i svitky za tokeny (temnou energii)
export async function kupPredmet(id) {
  const r = await rpc('inv_koupit', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_id: id });
  prevezmi(r);
  return r;
}
export async function kupBlessed(pocet) {
  const r = await rpc('inv_blessed', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_pocet: pocet });
  prevezmi(r);
  return r;
}
export async function kupSvitky(pocet) {
  const r = await rpc('inv_svitky', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_pocet: pocet });
  prevezmi(r);
  return r;
}

// ---- dropy na zemi ----
// hra: 'moria' (souřadnice plátna) nebo 'khazad' (souřadnice světa)
let dropy = [];
// otočení / změna velikosti okna uprostřed kola: dropy na zemi se přepočítají do nového měřítka světa
export function dropyMeritko(r) {
  for (const d of dropy) {
    d.x *= r;
    d.y *= r;
  }
}
export function dropyReset() {
  dropy = [];
  dropLog = {};
}
// co hráč za poslední kolo získal (pro závěrečnou obrazovku): jméno → počet kusů
let dropLog = {};
export const zapisDrop = n => {
  if (n) dropLog[n] = (dropLog[n] | 0) + 1;
};
export const dropZaKolo = () => {
  const r = Object.entries(dropLog).map(([n, c]) => c + '× ' + n);
  return r.length ? r.join(', ') : '—';
};
export const dropLogReset = () => {
  dropLog = {};
};
export function zkusDrop(hra, x, y) {
  const jeTest = S.acct && String(S.acct.nick || '').toLowerCase() === 'test';
  const nova = [];
  // svitek enchantu a Blessed Enchant: padají vždy (i když už nějaké v inventáři jsou)
  if (Math.random() < (jeTest ? SANCE_TEST : SANCE_SVITEK)) nova.push('svitek');
  if (Math.random() < (jeTest ? SANCE_TEST / 3 : SANCE_BLESSED)) nova.push('blessed');
  nova.forEach((id, i) => {
    predmetObr(id);
    dropy.push({ hra, id, x: x + i * 40, y, t: 0 });
  });
  if (nova.length) sfx.dropPadl();
  if (Math.random() >= (jeTest ? SANCE_TEST : SANCE)) return;
  // padá jen to, co hráč ještě nemá (a co zrovna neleží na zemi)
  const moz = PREDMETY.filter(
    p => !p.cena && !p.jenErebor && !mamPredmety().includes(p.id) && !dropy.some(d => d.id === p.id)
  );
  if (!moz.length) return;
  const p = moz[Math.floor(Math.random() * moz.length)];
  predmetObr(p.id);
  dropy.push({ hra, id: p.id, x, y, t: 0 });
  sfx.dropPadl();
}
// sebere předměty v dosahu r; vrátí sebraný předmět (pro hlášku) nebo null
export function seberDropy(hra, x, y, r) {
  let vzal = null;
  dropy = dropy.filter(d => {
    if (d.hra !== hra || Math.hypot(d.x - x, d.y - y) > r) return true;
    ziskej(d.id);
    vzal = dropDef(d.id);
    zapisDrop(vzal.n);
    sfx.dropSebran();
    return false;
  });
  return vzal;
}
export function dropyKrok(dt) {
  dropy.forEach(d => (d.t += dt));
}
// vykreslí dropy dané hry; poz(d) → [sx, sy, velikost] na obrazovce
export function kresliDropy(hra, poz, ctx = ctxHlavni) {
  dropy.forEach(d => {
    if (d.hra !== hra) return;
    const m = predmetObr(d.id),
      [sx, sy, s0] = poz(d),
      s = d.id === 'svitek' || d.id === 'blessed' ? s0 * 0.8 : s0, // svitky o 20 % menší
      bob = Math.sin(d.t * 0.08) * s * 0.08;
    ctx.save();
    // zlatá záře pod předmětem a světelný sloup nahoru, ať je na zemi zdálky vidět
    const puls = 0.5 + 0.5 * Math.sin(d.t * 0.12);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, s * 1.5);
    const modra = d.id === 'blessed'; // Blessed Enchant svítí tmavě modře
    g.addColorStop(0, (modra ? 'rgba(90,130,255,' : 'rgba(255,225,110,') + (0.75 + 0.2 * puls).toFixed(2) + ')');
    g.addColorStop(0.4, (modra ? 'rgba(30,60,220,' : 'rgba(255,170,40,') + (0.35 + 0.15 * puls).toFixed(2) + ')');
    g.addColorStop(1, modra ? 'rgba(10,20,160,0)' : 'rgba(255,120,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s * 1.5, 0, 6.2832);
    ctx.fill();
    const sl = ctx.createLinearGradient(0, sy - s * 2.6, 0, sy);
    sl.addColorStop(0, 'rgba(255,210,90,0)');
    sl.addColorStop(1, (modra ? 'rgba(90,130,255,' : 'rgba(255,210,90,') + (0.3 + 0.15 * puls).toFixed(2) + ')');
    ctx.fillStyle = sl;
    ctx.fillRect(sx - s * 0.22, sy - s * 2.6, s * 0.44, s * 2.6);
    ctx.globalCompositeOperation = 'source-over';
    if (m && m.naturalWidth) {
      const h = (s * m.naturalHeight) / m.naturalWidth;
      ctx.drawImage(m, sx - s / 2, sy - h / 2 + bob, s, h);
    }
    ctx.restore();
  });
}
