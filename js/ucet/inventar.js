/* Inventář: Balrog s místy na prsten, bič a křídla, výběr vzhledu šipkami, staty a mřížka předmětů (prsteny za vyhrané hry).
   Souřadnice rozložení jsou v pixelech obrázku pozadí (1672 × 941) a přepočítávají se na plátno. */
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { di, fbtn, fimg, img, txt } from '../zaklad/grafika.js';
import { ohnivyText } from '../zaklad/pismo.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { auraEnchant, auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { sfx } from '../zaklad/zvuk.js';
import { UPG, bodyVolne, buyUpg, resetBody, upCost, upLvl, xpInfo } from './obchod.js';
import {
  ENCH_MAX,
  blessedPocet,
  jeNasazena,
  predmetDef,
  predmetObr,
  prepniPredmet,
  prstenInfo,
  svitky,
  veci
} from './predmety.js';
import { rpc } from './supabase.js';
import { saveAcct } from './ucet.js';
import { SKINS, VZHLEDY, vzhledIdx, vzhledNastav, vzhledOdemcen } from './skiny.js';
import {
  E,
  enchantKlik,
  enchantOtevri,
  enchantStart,
  enchantVyber,
  enchantZavri,
  enchantZrus,
  kresliEnchant,
  svitek
} from './enchant-okno.js';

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
const SL = 6,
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
const TRVALE = [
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
  POSTAVA = () => R(400, 128, 430, 430),
  SIPKA_L = () => R(318, 556, 70, 56),
  SIPKA_P = () => R(842, 556, 70, 56),
  ZPET = () => R(1150, 790, 210, 58),
  RESET = () => R(975, 790, 160, 58),
  uvnitr = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

let resetArm = false;
export function invOpen() {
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
  const [x, y] = cpos(e);
  if (E) {
    if (enchantKlik(x, y)) return;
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
  const [x, y] = cpos(e);
  for (let i = 0; i < SL * RA; i++) if (uvnitr(bunka(i), x, y)) vyber(i);
  for (let k = 0; k < VYL.length; k++) if (uvnitr(vylBox(k), x, y)) vyber(100 + k);
}

// svitek enchantu hoří ve čtverečku světle modrými plameny
const SVITEK_BARVA = { h: 200, s: 100, l: 62, a: 0.5, sila: 0.85 };
// barva záře enchantu: +4 světlý jemný oheň → +10 ostře červená; +11 královsky modrá
export function kresliVec(p, b, zar) {
  const m =
    p.druh === 'svitek' ? svitek() : p.druh === 'vec' ? fimg(predmetObr(p.id), p.f) : fimg(img.prsten, p.f);
  if (!m || !m.naturalWidth) return;
  const s = Math.min(b.w, b.h) * 0.8,
    h = (s * m.naturalHeight) / m.naturalWidth;
  ctx.save();
  if (zar) {
    const g = ctx.createRadialGradient(
      b.x + b.w / 2,
      b.y + b.h / 2,
      2,
      b.x + b.w / 2,
      b.y + b.h / 2,
      b.w * 0.6
    );
    g.addColorStop(
      0,
      p.blessed
        ? 'rgba(30,60,220,.6)'
        : (p.druh === 'prsten' && p.f) || p.druh === 'svitek'
          ? 'rgba(90,170,255,.45)'
          : p.druh === 'prsten'
            ? 'rgba(255,190,60,.45)'
            : 'rgba(255,110,30,.45)'
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  if (p.blessed) auraEnchant(ctx, ENCH_MAX, b, false);
  else if (p.druh === 'svitek') auraEnchant(ctx, 0, b, false, SVITEK_BARVA);
  else if (p.en >= 4) auraEnchant(ctx, p.en, b, false);
  ctx.drawImage(m, b.x + (b.w - s) / 2, b.y + (b.h - h) / 2, s, h);
  if (p.blessed) auraEnchant(ctx, ENCH_MAX, b, true);
  else if (p.druh === 'svitek') auraEnchant(ctx, 0, b, true, SVITEK_BARVA);
  else if (p.en >= 4) auraEnchant(ctx, p.en, b, true);
  // úroveň enchantu / počet svitků v rohu
  if (p.en > 0)
    txt(
      '+' + p.en,
      b.x + b.w - 6,
      b.y + 20,
      17,
      p.en >= ENCH_MAX ? '#7fa6ff' : p.en > 3 ? '#ff7a3a' : '#ffd23a',
      'right',
      1
    );
  if (p.druh === 'svitek' && p.pocet) txt('×' + p.pocet, b.x + b.w - 6, b.y + 20, 16, '#fff', 'right', 1);
  ctx.restore();
}
// rozdělí text na řádky do n znaků
function zalom(t, n) {
  const r = [];
  let l = '';
  t.split(' ').forEach(w => {
    if ((l + ' ' + w).trim().length > n) {
      r.push(l);
      l = w;
    } else l = (l + ' ' + w).trim();
  });
  if (l) r.push(l);
  return r.slice(0, 3);
}
export function ram(b, sel, barva) {
  ctx.save();
  ctx.strokeStyle = barva || (sel ? '#ffd23a' : 'rgba(255,140,40,.55)');
  ctx.lineWidth = sel ? 3 : 2;
  if (sel) {
    ctx.shadowColor = '#ff9a2e';
    ctx.shadowBlur = 14;
  }
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}
function plaketa(i, vlevo, vpravo, xp) {
  // tři plakety pod postavou (staty)
  const b = R(345, 624 + i * 38, 530, 30),
    y = b.y + b.h / 2 + 7;
  txt(vlevo, b.x + 14, y, 19, '#ffd9a0', 'left');
  if (xp) {
    const bx = b.x + 150,
      bw = b.w - 165,
      by = b.y + 7,
      bh = b.h - 14;
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(bx, by, bw, bh);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#ff5a00');
    g.addColorStop(1, '#ffd23a');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, (xp.xp - xp.od) / (xp.do - xp.od))), bh);
    txt(xp.xp + ' / ' + xp.do + ' zabití', bx + bw / 2, by + bh - 1, 13, '#fff');
  } else txt(vpravo, b.x + b.w - 14, y, 19, '#fff', 'right');
}
export function drawInv() {
  if (!S.invOpen || S.navrhOpen) return;
  ctx.save();
  ctx.fillStyle = '#080404';
  ctx.fillRect(0, 0, W, S.H);
  di(img.inventar, 0, 0, W, (W * 941) / 1672);
  // nadpis vpravo nahoře
  const k = K();
  txt('Inventář', 1257 * k, 160 * k, 34, '#ff9a2e', 0, 1);
  txt(
    S.acct && S.acct.pin ? 'Tokeny: ' + S.acct.tokeny : 'Nepřihlášen – nákup jen s účtem',
    1257 * k,
    197 * k,
    18,
    '#ffd9a0'
  );
  if (S.acct) txt('Hráč: ' + S.acct.nick, 130 * k, 160 * k, 18, '#ffd9a0', 'left');

  // ---- Balrog a vybraný vzhled ----
  const v = VZHLEDY[S.invSkin],
    sk = SKINS[v.s],
    zam = !vzhledOdemcen(S.invSkin),
    pb = POSTAVA();
  let m = fimg(img[sk.im], sk.flt);
  if (zam) m = fimg(img[sk.im], 'grayscale(1) brightness(.4)');
  // enchant +4 a víc: záře, plameny (a u +11 blesky) přímo z nasazených křídel a biče
  const aury = zam ? [] : auryVybaveni(sk);
  for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, false, { bic: typ === 'bic' });
  di(m, pb.x, pb.y, pb.w, pb.h);
  for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, true, { bic: typ === 'bic' });
  // místo na prsten u ruky
  const sl = SLOT(),
    p = prstenNasazeny();
  ctx.fillStyle = 'rgba(10,5,3,.78)';
  ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
  ram(sl, !!p);
  if (p) kresliVec({ ...p, druh: 'prsten', en: prstenInfo(p.id).en | 0 }, sl, true);
  else txt('prsten', sl.x + sl.w / 2, sl.y + sl.h / 2 + 6, 15, 'rgba(255,217,160,.5)');
  for (const sv of SLOTY_VECI) {
    const b = sv.b(),
      q = nasazenaVec(sv.typ);
    ctx.fillStyle = 'rgba(10,5,3,.78)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ram(b, !!q);
    if (q) kresliVec(q, b, true);
    else txt(sv.n, b.x + b.w / 2, b.y + b.h / 2 + 6, 15, 'rgba(255,217,160,.5)');
  }
  // šipky a název vzhledu
  [SIPKA_L(), SIPKA_P()].forEach((b, i) => {
    ctx.fillStyle = 'rgba(10,5,3,.7)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ram(b, false);
    txt(i ? '▶' : '◀', b.x + b.w / 2, b.y + b.h / 2 + 10, 28, '#ffd23a');
  });
  const ny = SIPKA_L().y + 26;
  txt(v.n, 615 * k, ny, 24, zam ? '#999' : '#fff', 0, 1);
  txt(
    (zam ? '🔒 Zamčeno – ' + v.zam : 'Nasazeno') + (touch ? '' : '   ·   Q / E'),
    615 * k,
    ny + 22,
    15,
    zam ? '#c99' : '#9f9'
  );

  // ---- staty ----
  const xp = xpInfo(),
    ziv = 1 + upLvl('zivot'),
    cd = upLvl('ohen') * CFG.cdm;
  plaketa(0, 'Úroveň ' + xp.lvl, '', xp);
  plaketa(1, 'Dovednostní body', String(bodyVolne()));
  plaketa(
    2,
    '',
    '❤️ ' +
      ziv +
      '  🛡️ ' +
      upLvl('obrana') +
      '%  ⚔️ +' +
      upLvl('poskozeni') * 5 +
      '%  💥 ' +
      upLvl('kriticky') +
      '%  👣 +' +
      CFG.speed * upLvl('rychlost') +
      '%  ⏳ −' +
      cd +
      '%'
  );

  // ---- vylepšení: trvalá vlevo nahoře, schopnosti dole ----
  VYL.forEach((v, j) => {
    const b = vylBox(j),
      u = upg(v),
      l = upLvl(v.id),
      sel = S.invSel === 100 + j;
    ctx.fillStyle = sel ? 'rgba(255,120,20,.16)' : 'rgba(10,5,3,.35)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.save();
    ctx.globalAlpha = l ? 1 : 0.55;
    ctx.font =
      Math.round(b.h * 0.36) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(v.ik, b.x + b.w / 2, b.y + b.h * 0.47);
    ctx.restore();
    ohnivyText(ctx, v.n, b.x + b.w / 2, b.y + b.h * 0.72, b.w > 125 ? 15 : 14);
    // stupně jako tečky
    const zk = v.id === 'zivot' ? 1 : 0, // první život má každý hráč od začátku
      mx = (u ? u.mx : 5) + zk,
      d = Math.min(14, (b.w - 16) / mx);
    for (let q = 0; q < mx; q++) {
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2 + (q - (mx - 1) / 2) * d, b.y + b.h - 9, 4, 0, 6.2832);
      ctx.fillStyle = q < l + zk ? '#ffd23a' : 'rgba(255,255,255,.2)';
      ctx.fill();
    }
    if (sel) ram(b, true);
  });

  // ---- mřížka inventáře ----
  const mam = vlastni();
  for (let i = 0; i < SL * RA; i++) {
    const b = bunka(i),
      q = mam[i];
    if (q) kresliVec(q, b, jeNasazen(q));
    if (q && jeNasazen(q))
      txt(q.druh === 'vec' ? 'nasazeno' : 'nasazen', b.x + b.w / 2, b.y + b.h - 4, 12, '#9f9');
    if (i === S.invSel) ram(b, true);
  }
  // ---- detail vybraného předmětu / vylepšení ----
  const nb = R(975, 622, 132, 140),
    tx = 1140 * k,
    ty = 660 * k;
  if (S.invSel >= 100) {
    const v = VYL[S.invSel - 100],
      u = upg(v),
      l = upLvl(v.id),
      max = u && l >= u.mx,
      c = u ? upCost(u, l) : 0;
    ctx.save();
    ctx.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(v.ik, nb.x + nb.w / 2, nb.y + nb.h / 2 + 22);
    ctx.restore();
    txt(
      v.n + '  ·  ' + (l + (v.id === 'zivot' ? 1 : 0)) + '/' + ((u ? u.mx : 5) + (v.id === 'zivot' ? 1 : 0)),
      tx,
      ty,
      22,
      0,
      'left',
      1
    );
    zalom(u ? u.d : '', 34).forEach((r, j) => txt(r, tx, ty + 34 + j * 20, 15, 0, 'left'));
    txt(
      S.shopMsg ||
        (max
          ? 'Maximum'
          : (u && u.bod ? '1 bod (máš ' + bodyVolne() + ')' : 'Cena ' + c + ' tok.') +
            '  ·  ' +
            (touch ? 'ťukni znovu – ' : 'Enter / klik znovu – ') +
            (u && u.bod ? 'vylepšit' : 'koupit')),
      tx,
      ty + 86,
      15,
      0,
      'left'
    );
  } else {
    const q = mam[S.invSel];
    if (q) {
      kresliVec(q, nb, true);
      txt(
        q.n + (q.en ? '  +' + q.en : q.druh === 'svitek' ? '  ×' + q.pocet : ''),
        tx,
        ty,
        22,
        '#ff9a2e',
        'left',
        1
      );
      const radky = q.blessed
        ? ['Klikni a vylepši prsten, bič nebo křídla.', '100% úspěch – věc nikdy nerupne.']
        : q.druh === 'svitek'
          ? ['Klikni a vylepši prsten, bič nebo křídla.', 'Do +3 bez rizika, pak může věc rupnout.']
          : q.druh === 'vec'
            ? [
                ...zalom(q.d, 40),
                'Přebíjení −' +
                  Math.round((q.zk + 0.03 * q.en) * 100) +
                  ' %' +
                  (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
              ].slice(0, 3)
            : [
                ...q.d,
                q.mraz
                  ? 'Angmar: mráz −' + Math.round((q.mraz + 0.03 * q.en) * 100) + ' %, poškození +10 %'
                  : q.zk
                    ? 'Oheň: přebíjení −' +
                      Math.round((q.zk + 0.03 * q.en) * 100) +
                      ' %' +
                      (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
                    : 'Ve městě +' +
                      (q.sur + 3 * q.en) +
                      ' % surovin' +
                      (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
              ];
      radky.forEach((r, j) => txt(r, tx, 700 * k + j * 22, 16, '#ffd9a0', 'left'));
      txt(
        S.shopMsg ||
          (q.druh === 'svitek'
            ? 'Klik – otevřít enchantování'
            : jeNasazen(q)
              ? touch
                ? 'Ťukni znovu – sundat'
                : 'Enter / klik – sundat'
              : touch
                ? 'Ťukni – nasadit'
                : 'Enter / klik – nasadit'),
        tx,
        700 * k + radky.length * 22 + 8,
        15,
        '#9f9',
        'left'
      );
    } else if (!mam.length)
      txt('Zatím žádné předměty – vyhraj Morii nebo Khazad-dûm', 1257 * k, 700 * k, 16, '#bbb');
    else txt('Prázdné místo', tx, 700 * k, 18, '#888', 'left');
  }

  const zb = ZPET();
  fbtn(zb, false);
  fbtn(RESET(), resetArm);
  txt(
    resetArm ? 'Potvrdit?' : 'Reset bodů',
    RESET().x + RESET().w / 2,
    RESET().y + RESET().h / 2 + 8,
    21,
    '#ffd9a0'
  );
  txt('Zpět' + (touch ? '' : ' (Esc)'), zb.x + zb.w / 2, zb.y + zb.h / 2 + 9, 24, '#ffd9a0');
  kresliEnchant();
  ctx.restore();
}
