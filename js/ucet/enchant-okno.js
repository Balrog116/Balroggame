/* Inventář – okno enchantu: svitek vlevo, předmět vpravo, Start → animace (koule, výboje) → úspěch (výbuch,
   paprsky, salvy) nebo rupnutí (střepy). Kreslí se nad Inventářem (drawInv), klik / klávesy řídí inventar.js. */
import { S } from '../zaklad/stav.js';
import { BUILD } from '../config.js';
import { fbtn, txt } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { sfx } from '../zaklad/zvuk.js';
import { ENCH_MAX, blessedPocet, enchantuj, prevezmi, rizikoNa, svitky } from './predmety.js';

import { K, R, uvnitr, vlastni } from './inventar.js';
import { kresliVec, ram } from './inventar-kresba.js';

let svitekObr = null;
export const svitek = () => {
  if (!svitekObr) {
    svitekObr = new Image();
    svitekObr.src = 'obrazky/spolecne/Enchant.webp?v=' + BUILD;
  }
  return svitekObr;
};

/* ---- okno enchantu: svitek vlevo, předmět vpravo, Start → čtverečky se srazí → výsledek ---- */
export let E = null; // { cil, faze: 'vyber' | 'anim' | 'hotovo', t0, odp, vys, mizi, tv }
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
export function enchantZavri() {
  if (E && E.faze === 'anim') return;
  E = null;
}
export function enchantVyber(q) {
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
export function enchantStart() {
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
export function kresliEnchant() {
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
      E.blessed
        ? 'Blessed: 100 % úspěch, věc nerupne'
        : r
          ? 'Šance, že rupne: ' + r + ' %'
          : 'Bez rizika (do +3)',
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
export function enchantKlik(x, y) {
  if (E.faze !== 'anim' && uvnitr(ZAVRIT_E(), x, y)) return (enchantZavri(), true);
  if (uvnitr(START(), x, y)) return (enchantStart(), true);
  if (E.faze === 'vyber' && uvnitr(ctverec(E_P, E_Y), x, y)) return ((E.cil = null), true);
  return uvnitr(OKNO(), x, y);
}
export const enchantZrus = () => (E = null);
