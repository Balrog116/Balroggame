/* Inventář: Balrog s místy na prsten, bič a křídla, výběr vzhledu šipkami, staty a mřížka předmětů (prsteny za vyhrané hry).
   Souřadnice rozložení jsou v pixelech obrázku pozadí (1672 × 941) a přepočítávají se na plátno. */
import { S } from '../zaklad/stav.js';
import { BUILD, CFG } from '../config.js';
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
  enchantuj,
  jeNasazena,
  predmetDef,
  predmetObr,
  prepniPredmet,
  prevezmi,
  prstenInfo,
  rizikoNa,
  svitky,
  veci
} from './predmety.js';
import { rpc } from './supabase.js';
import { saveAcct } from './ucet.js';
import { SKINS, VZHLEDY, vzhledIdx, vzhledNastav, vzhledOdemcen } from './skiny.js';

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
let svitekObr = null;
const svitek = () => {
  if (!svitekObr) {
    svitekObr = new Image();
    svitekObr.src = 'obrazky/spolecne/Enchant.webp?v=' + BUILD;
  }
  return svitekObr;
};

/* ---- okno enchantu: svitek vlevo, předmět vpravo, Start → čtverečky se srazí → výsledek ---- */
let E = null; // { cil, faze: 'vyber' | 'anim' | 'hotovo', t0, odp, vys, mizi, tv }
// průběh: čtverečky se 1,6 s přibližují (mezi nimi jiskří koule), po překrytí 0,2 s napětí, pak výsledek
const PRIBLIZ = 1600,
  NAPETI = 200,
  jiskry = [];
let paprsky = []; // zlaté paprsky výbuchu při úspěchu
let ohnostrojDo = 0,
  posledniT = 0,
  dalsiSalva = 0;
const OKNO = () => R(292, 136, 636, 476),
  ZAVRIT_E = () => R(880, 146, 38, 38),
  START = () => R(510, 552, 200, 56),
  CTV = 132,
  ctverec = (cx, cy) => R(cx - CTV / 2, cy - CTV / 2, CTV, CTV),
  E_Y = 300,
  E_L = 460,
  E_P = 760,
  E_S = 610;
export function enchantOtevri(blessed = false) {
  if (!S.acct || !S.acct.pin) {
    S.shopMsg = 'Enchantovat jde jen s přihlášeným účtem.';
    return;
  }
  E = { cil: null, faze: 'vyber', blessed: !!blessed };
  S.shopMsg = '';
}
function enchantZavri() {
  if (E && E.faze === 'anim') return;
  E = null;
}
function enchantVyber(q) {
  if (!E || E.faze === 'anim' || !q) return;
  if (q.druh === 'svitek') {
    E.blessed = !!q.blessed; // přepnutí mezi obyčejným svitkem a Blessed Enchantem
    return;
  }
  if (q.en >= ENCH_MAX) {
    S.shopMsg = q.n + ' už má maximum +' + ENCH_MAX + '.';
    return;
  }
  E.cil = q;
  E.faze = 'vyber';
  E.mizi = null;
  S.shopMsg = '';
}
function enchantStart() {
  if (!E || E.faze === 'anim') return;
  if (E.faze === 'hotovo') {
    // znovu na tentýž předmět (pokud přežil)
    const q = E.cil && vlastni().find(x => x.cil === E.cil.cil);
    E.cil = q || null;
    E.faze = 'vyber';
    E.mizi = null;
    E.praskliny = null;
    if (!q) return;
  }
  if (!E.cil) {
    S.shopMsg = 'Nejdřív klikni na předmět v inventáři.';
    return;
  }
  if ((E.blessed ? blessedPocet() : svitky()) < 1) {
    S.shopMsg = E.blessed
      ? 'Došly Blessed Enchanty – kup další v Temné svatyni ve městě.'
      : 'Došly svitky – kup další v Temné svatyni ve městě.';
    return;
  }
  E.faze = 'anim';
  E.t0 = performance.now();
  E.odp = null;
  sfx.enchJiskry();
  const cil = E.cil.cil;
  enchantuj(cil, E.blessed).then(r => {
    if (E) E.odp = r;
  });
}
// po dojetí animace a příchodu odpovědi: zapsat výsledek a spustit ohňostroj / zmizení
function enchantVyhodnot() {
  const r = E.odp;
  if (!r.ok) {
    E.faze = 'vyber';
    S.shopMsg =
      {
        bez_svitku: 'Nemáš svitek enchantu.',
        nevlastni: 'Tenhle předmět už nemáš.',
        max_enchant: 'Předmět už má maximum.',
        pin_spatny: 'Přihlášení neplatí – přihlas se znovu.'
      }[r.chyba] || 'Enchant se nepovedl (spojení).';
    return;
  }
  prevezmi(r);
  E.faze = 'hotovo';
  E.vys = r.vysledek;
  E.tv = performance.now();
  const b = ctverec(E_S, E_Y),
    cx = b.x + b.w / 2,
    cy = b.y + b.h / 2;
  if (r.vysledek === 'uspech') {
    E.cil = { ...E.cil, en: r.en };
    ohnostrojDo = E.tv + 3000;
    dalsiSalva = E.tv + 500;
    vybuch(cx, cy);
    sfx.enchOk();
  } else {
    E.mizi = E.cil;
    E.cil = null;
    E.praskliny = null;
    strepy(cx, cy, b.w);
    sfx.enchRup();
  }
}
// úspěch: záblesk, zlaté paprsky do všech stran a velký mrak jisker (jako ohňostroj)
function vybuch(x, y) {
  const k = K();
  paprsky = [];
  for (let i = 0; i < 46; i++)
    paprsky.push({
      a: Math.random() * 6.2832,
      d: (120 + Math.random() * 230) * k,
      w: 1 + Math.random() * 2.2
    });
  for (let i = 0; i < 150; i++) {
    const a = Math.random() * 6.2832,
      v = (1.5 + Math.random() * 8) * k * 1.4;
    jiskry.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      l: 60 + Math.random() * 70,
      m: 130,
      g: 0.02,
      r: 1.6 + Math.random() * 1.8,
      tw: Math.random() < 0.5,
      c: 'hsl(' + (38 + Math.random() * 18) + ',100%,' + (60 + Math.random() * 30) + '%)'
    });
  }
}
// rupnutí: šedé střepy padají dolů
function strepy(x, y, w) {
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI * Math.random(),
      v = 1 + Math.random() * 4;
    jiskry.push({
      x: x + (Math.random() - 0.5) * w * 0.5,
      y: y + (Math.random() - 0.5) * w * 0.5,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      l: 50 + Math.random() * 40,
      m: 90,
      g: 0.18,
      r: 1.5 + Math.random() * 2.5,
      c: 'hsl(30,6%,' + (45 + Math.random() * 30) + '%)',
      ctverec: true
    });
  }
}
// jiskřička vylétající z koule mezi čtverečky
function jiskrKoule(x, y, sila) {
  const a = Math.random() * 6.2832,
    v = (1 + Math.random() * 3.5) * (0.6 + sila);
  jiskry.push({
    x,
    y,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v - 0.4,
    l: 14 + Math.random() * 22,
    m: 36,
    g: 0.05,
    r: 1 + Math.random() * 1.4,
    c: Math.random() < 0.5 ? '#fff6d8' : 'hsl(' + (40 + Math.random() * 15) + ',100%,70%)'
  });
}
// zářící koule (mezi čtverečky / při srážce)
function koule(x, y, r, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,244,200,.95)');
  g.addColorStop(0.6, 'rgba(255,200,90,.45)');
  g.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.2832);
  ctx.fill();
  ctx.restore();
}
// klikatý výboj (blesk) z bodu do bodu
function vyboj(x1, y1, x2, y2, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#fff2c0';
  ctx.shadowColor = '#ffb030';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const n = 6;
  for (let i = 1; i < n; i++) {
    const f = i / n;
    ctx.lineTo(
      x1 + (x2 - x1) * f + (Math.random() - 0.5) * 10,
      y1 + (y2 - y1) * f + (Math.random() - 0.5) * 14
    );
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}
function salva(x, y) {
  const h = 34 + Math.random() * 22; // zlaté salvy jako ve videu
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.2832 + Math.random() * 0.2,
      v = 2 + Math.random() * 3.5;
    jiskry.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      l: 50 + Math.random() * 30,
      m: 80,
      c: 'hsl(' + ((h + Math.random() * 12) | 0) + ',100%,' + ((58 + Math.random() * 32) | 0) + '%)',
      tw: Math.random() < 0.4
    });
  }
}
function kresliEnchant() {
  if (!E) return;
  const t = performance.now(),
    dt = Math.min(3, (t - (posledniT || t)) / 16.67);
  posledniT = t;
  const o = OKNO();
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.93)';
  ctx.fillRect(o.x, o.y, o.w, o.h);
  ram(o, true);
  ctx.beginPath();
  ctx.rect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
  ctx.clip(); // jiskry a paprsky zůstanou uvnitř okna
  txt('Enchantování', o.x + o.w / 2, o.y + 40, 28, 0, 0, 1);
  txt(
    E.blessed ? 'Blessed Enchantů: ' + blessedPocet() : 'Svitků: ' + svitky(),
    o.x + o.w / 2,
    o.y + 66,
    16,
    E.blessed ? '#7fa6ff' : 0
  );
  const z = ZAVRIT_E();
  if (E.faze !== 'anim') {
    ctx.fillStyle = 'rgba(40,16,6,.9)';
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ram(z, false);
    txt('✕', z.x + z.w / 2, z.y + z.h / 2 + 8, 20, 0);
  }
  // pozice čtverečků: při animaci se po vodorovné ose pomalu sjedou do středu (zrychlující se pohyb)
  const el = E.faze === 'anim' ? t - E.t0 : 0;
  let p = 0;
  if (E.faze === 'anim') {
    p = Math.min(1, el / PRIBLIZ);
    p = p * p * (3 - 2 * p);
    // po překrytí chvilka napětí; výsledek až s odpovědí serveru
    if (el >= PRIBLIZ + NAPETI && E.odp) enchantVyhodnot();
  } else if (E.faze === 'hotovo') p = 1;
  const lx = E_L + (E_S - E_L) * p,
    px = E_P + (E_S - E_P) * p,
    bL = ctverec(lx, E_Y),
    bP = ctverec(px, E_Y),
    sx = bP.x + bP.w / 2,
    sy = bP.y + bP.h / 2,
    stred = ctverec(E_S, E_Y);
  const kx = stred.x + stred.w / 2,
    ky = stred.y + stred.h / 2;
  // svitek (po dokončení je spotřebovaný; při srážce se rozplyne ve světle)
  if (E.faze !== 'hotovo') {
    ctx.save();
    if (E.faze === 'anim' && el > PRIBLIZ) ctx.globalAlpha = Math.max(0, 1 - (el - PRIBLIZ) / NAPETI);
    ctx.fillStyle = 'rgba(30,12,4,.9)';
    ctx.fillRect(bL.x, bL.y, bL.w, bL.h);
    ram(bL, false);
    kresliVec({ druh: 'svitek', blessed: E.blessed }, bL, true);
    ctx.restore();
  }
  // předmět
  ctx.fillStyle = 'rgba(30,12,4,.9)';
  ctx.fillRect(bP.x, bP.y, bP.w, bP.h);
  ram(bP, E.faze === 'hotovo' && E.vys === 'uspech', E.faze === 'hotovo' && E.vys === 'rupl' ? '#777' : null);
  if (E.cil) kresliVec(E.cil, bP, true);
  else if (E.mizi) {
    // rupnutý předmět zešedne, praskne a zmizí
    const f = Math.min(1, (t - E.tv) / 1500);
    ctx.save();
    ctx.globalAlpha = 1 - f;
    kresliVec({ ...E.mizi, en: 0, f: 'grayscale(1) brightness(.6)' }, bP, false);
    ctx.strokeStyle = 'rgba(20,20,20,.9)';
    ctx.lineWidth = 2;
    if (!E.praskliny) {
      E.praskliny = [];
      for (let i = 0; i < 4; i++) {
        const c = [[0.5, 0.5]];
        let a = Math.random() * 6.2832;
        for (let j = 0; j < 4; j++) {
          a += (Math.random() - 0.5) * 1.2;
          const l = c[c.length - 1];
          c.push([l[0] + Math.cos(a) * 0.12, l[1] + Math.sin(a) * 0.12]);
        }
        E.praskliny.push(c);
      }
    }
    for (const c of E.praskliny) {
      ctx.beginPath();
      c.forEach(([u, v], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, bP.x + u * bP.w, bP.y + v * bP.h));
      ctx.stroke();
    }
    ctx.restore();
  } else txt('?', sx, sy + 14, 40, '#7a5a3a');
  // ---- jiskření mezi čtverečky, srážka a napětí ----
  if (E.faze === 'anim') {
    const k = K();
    if (el < PRIBLIZ) {
      // koule ve středu mezery roste; z ní létají jiskry a k rámečkům přeskakují výboje
      const q = Math.min(1, el / PRIBLIZ),
        r = (8 + 46 * q * q) * k * (0.85 + 0.3 * Math.random());
      koule(kx, ky, r * 1.8, 0.35 + 0.5 * q);
      koule(kx, ky, r * 0.7, 0.9);
      const n = Math.random() < 0.3 + q ? 1 + Math.floor(q * 4) : 0;
      for (let i = 0; i < n; i++) jiskrKoule(kx, ky, q);
      if (Math.random() < 0.25 + 0.6 * q) {
        const doL = Math.random() < 0.5,
          b = doL ? bL : bP,
          ex = doL ? b.x + b.w : b.x;
        vyboj(kx, ky, ex, b.y + Math.random() * b.h, 0.5 + 0.5 * q);
      }
    } else {
      // srážka: oslnivý záblesk, který se během napětí stáhne do pulzujícího jádra
      const f = Math.min(1, (el - PRIBLIZ) / NAPETI),
        puls = 0.85 + 0.15 * Math.sin(t * 0.04);
      koule(kx, ky, (150 - 80 * f) * k * puls, 1 - 0.4 * f);
      koule(kx, ky, 40 * k * puls, 1);
      if (Math.random() < 0.6) jiskrKoule(kx, ky, 0.6);
    }
  }
  // zlaté paprsky výbuchu (krátce po úspěchu)
  if (E.faze === 'hotovo' && E.vys === 'uspech') {
    const f = (t - E.tv) / 700;
    if (f < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      koule(kx, ky, 110 * K() * (1 - f * 0.5), 1 - f);
      ctx.lineCap = 'round';
      for (const q of paprsky) {
        const d = q.d * Math.min(1, f * 2.2),
          d0 = q.d * Math.max(0, f * 1.6 - 0.5);
        ctx.globalAlpha = (1 - f) * 0.9;
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = q.w * K() * 1.5;
        ctx.beginPath();
        ctx.moveTo(kx + Math.cos(q.a) * d0, ky + Math.sin(q.a) * d0);
        ctx.lineTo(kx + Math.cos(q.a) * d, ky + Math.sin(q.a) * d);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // ohňostroj 3 s ze čtverečku (dohasínající salvy)
  if (t < ohnostrojDo && t >= dalsiSalva) {
    salva(sx + (Math.random() - 0.5) * 160, sy + (Math.random() - 0.5) * 110);
    dalsiSalva = t + 240;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = jiskry.length - 1; i >= 0; i--) {
    const j = jiskry[i];
    j.x += j.vx * dt;
    j.y += j.vy * dt;
    j.vy += (j.g != null ? j.g : 0.06) * dt;
    j.vx *= 0.975;
    j.vy *= 0.985;
    j.l -= dt;
    if (j.l <= 0) {
      jiskry.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.min(1, j.l / 30) * (j.tw ? 0.55 + 0.45 * Math.sin(t * 0.03 + i) : 1);
    ctx.fillStyle = j.c;
    if (j.ctverec) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillRect(j.x - j.r, j.y - j.r, j.r * 2, j.r * 2);
      ctx.globalCompositeOperation = 'lighter';
    } else {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r || 2.4, 0, 6.2832);
      ctx.fill();
    }
  }
  ctx.restore();
  // popis pod čtverečky
  const ty = o.y + 330 * K();
  if (E.faze === 'hotovo')
    E.vys === 'uspech'
      ? txt('Enchant prošel! ' + E.cil.n + ' +' + E.cil.en, o.x + o.w / 2, ty, 22, 0, 0, 1)
      : txt('Rupnul! ' + E.mizi.n + ' zmizel z inventáře.', o.x + o.w / 2, ty, 22, '#bbb', 0, 1);
  else if (E.cil) {
    const r = E.blessed ? 0 : rizikoNa(E.cil.en + 1);
    txt(E.cil.n + '  +' + E.cil.en + '  →  +' + (E.cil.en + 1), o.x + o.w / 2, ty, 20, 0, 0, 1);
    txt(
      E.blessed ? 'Blessed: 100 % úspěch, věc nerupne' : r ? 'Šance, že rupne: ' + r + ' %' : 'Bez rizika (do +3)',
      o.x + o.w / 2,
      ty + 26,
      16,
      r ? '#ff7a5a' : '#9f9'
    );
  } else txt('Klikni na prsten, bič nebo křídla v inventáři', o.x + o.w / 2, ty, 17, 0);
  if (S.shopMsg) txt(S.shopMsg, o.x + o.w / 2, ty + 50, 15, '#ffd23a');
  if (E.faze !== 'anim') {
    const s = START(),
      jde =
        E.faze === 'hotovo'
          ? E.vys === 'uspech' && E.cil.en < ENCH_MAX && (E.blessed ? blessedPocet() : svitky()) > 0
          : !!E.cil && (E.blessed ? blessedPocet() : svitky()) > 0;
    ctx.save();
    ctx.globalAlpha = jde ? 1 : 0.45;
    fbtn(s, false);
    txt(E.faze === 'hotovo' ? 'Znovu' : 'START', s.x + s.w / 2, s.y + s.h / 2 + 9, 24, 0);
    ctx.restore();
  }
  ctx.restore();
}
function enchantKlik(x, y) {
  if (E.faze !== 'anim' && uvnitr(ZAVRIT_E(), x, y)) return (enchantZavri(), true);
  if (uvnitr(START(), x, y)) return (enchantStart(), true);
  if (E.faze === 'vyber' && uvnitr(ctverec(E_P, E_Y), x, y)) return ((E.cil = null), true);
  return uvnitr(OKNO(), x, y);
}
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
const K = () => W / 1672,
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
  E = null;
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
function ram(b, sel, barva) {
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
    '❤️ ' + ziv + '  🛡️ ' + upLvl('obrana') + '%  ⚔️ +' + upLvl('poskozeni') * 5 + '%  💥 ' + upLvl('kriticky') + '%  👣 +' + CFG.speed * upLvl('rychlost') + '%  ⏳ −' + cd + '%'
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
    txt(v.n + '  ·  ' + (l + (v.id === 'zivot' ? 1 : 0)) + '/' + ((u ? u.mx : 5) + (v.id === 'zivot' ? 1 : 0)), tx, ty, 22, 0, 'left', 1);
    zalom(u ? u.d : '', 34).forEach((r, j) => txt(r, tx, ty + 34 + j * 20, 15, 0, 'left'));
    txt(
      S.shopMsg ||
        (max
          ? 'Maximum'
          : (u && u.bod
              ? '1 bod (máš ' + bodyVolne() + ')'
              : 'Cena ' + c + ' tok.') +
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
      const radky =
        q.blessed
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
  txt(resetArm ? 'Potvrdit?' : 'Reset bodů', RESET().x + RESET().w / 2, RESET().y + RESET().h / 2 + 8, 21, '#ffd9a0');
  txt('Zpět' + (touch ? '' : ' (Esc)'), zb.x + zb.w / 2, zb.y + zb.h / 2 + 9, 24, '#ffd9a0');
  kresliEnchant();
  ctx.restore();
}
