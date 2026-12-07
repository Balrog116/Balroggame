/* Svítící enchanty: barva podle úrovně (+4 … +10 oheň, +11 královsky modrá s blesky), aura předmětu
   v Inventáři a aura nasazených křídel / biče přímo na Balrogovi (náhled v Inventáři i ve hrách).
   Všechny funkce kreslí do předaného kontextu g (Erebor má vlastní plátno). */
import { ENCH_MAX, nasazenyEnchant } from '../ucet/predmety.js';
import { varuj } from './util.js';
import { img } from './grafika.js';

export function barvaEnchantu(en) {
  if (en >= ENCH_MAX) return { h: 226, s: 100, l: 34, a: 0.9, sila: 1.1, modra: true };
  const k = Math.max(0, Math.min(1, (en - 4) / 6));
  return { h: 42 - 42 * k, s: 100, l: 70 - 18 * k, a: 0.22 + 0.33 * k, sila: 0.5 + 0.5 * k };
}
// záře a šlehající plameny kolem předmětu (vpredu = slabší vrstva přes obrázek)
export function auraEnchant(g, en, b, vpredu) {
  const c = barvaEnchantu(en),
    t = performance.now() / 1000,
    tp = t * 0.22, // plameny stoupají pomalu
    cx = b.x + b.w / 2,
    cy = b.y + b.h / 2,
    w = Math.min(b.w, b.h),
    hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')';
  g.save();
  // +11: tmavě královsky modrá (normální skládání, aby nezesvětlala), uvnitř světle modré blesky
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  if (!vpredu) {
    const gr = g.createRadialGradient(cx, cy, w * 0.05, cx, cy, w * 0.55);
    gr.addColorStop(0, hsl(c.l + 10, c.a * (c.modra ? 0.9 : 0.7) * (0.85 + 0.15 * Math.sin(t * 1.2))));
    gr.addColorStop(0.55, hsl(c.l, c.a * (c.modra ? 0.45 : 0.25)));
    gr.addColorStop(1, hsl(c.l, 0));
    g.fillStyle = gr;
    g.fillRect(b.x, b.y, b.w, b.h);
  }
  // plameny: měkké ohnivé chuchvalce stoupají od spodku a boků, zmenšují se a blednou
  const n = vpredu ? 6 : 24,
    vys = b.h * 0.75 * c.sila;
  for (let i = 0; i < n; i++) {
    const rych = 0.55 + ((i * 37) % 10) / 20,
      faze = (tp * rych + i / n + (vpredu ? 0.5 : 0)) % 1,
      strana = Math.sin(i * 7.31), // -1 … 1: kde kolem předmětu chuchvalec vzniká
      x0 = cx + strana * w * 0.38,
      x = x0 + Math.sin(t * 0.9 + i * 2.3) * w * 0.05 - strana * w * 0.12 * faze,
      y = b.y + b.h * (0.92 - 0.22 * Math.abs(strana)) - faze * vys,
      r = w * (vpredu ? 0.08 : 0.15) * (1 - faze * 0.65),
      al =
        Math.min(1, c.a * (vpredu ? 0.35 : c.modra ? 1.05 : 0.8)) *
        Math.sin(Math.PI * Math.min(1, faze * 1.3));
    if (al > 0.01) chuchvalec(g, x, y, r, faze, al, c);
  }
  if (c.modra)
    bleskyEnchant(
      g,
      t,
      vpredu ? 1 : 4,
      vpredu,
      nah => [b.x + b.w * (0.18 + 0.64 * nah(0)), b.y + b.h * (0.55 + 0.35 * nah(1))],
      b.h,
      w
    );
  g.restore();
}
// jeden jazyk plamene: měkký kruhový přechod protažený do výšky
export function chuchvalec(g, x, y, r, faze, al, c) {
  const hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')',
    gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, hsl(c.l + 20 * (1 - faze), al));
  gr.addColorStop(0.5, hsl(c.l + (c.modra ? 6 : 0), al * (c.modra ? 0.8 : 0.5)));
  gr.addColorStop(1, hsl(c.l - 10, 0));
  g.fillStyle = gr;
  g.save();
  g.translate(x, y);
  g.scale(0.75, 1.9);
  g.translate(-x, -y);
  g.beginPath();
  g.arc(x, y, r, 0, 6.2832);
  g.fill();
  g.restore();
}
// světle modré blesky v tmavě modré záři (+11): klikaté pramínky stoupají šikmo vzhůru,
// každý blesk pomalu vzplane a zhasne (cyklus ~5 s, stejně klidně jako plameny); tvar se mění,
// jen když je zhasnutý, a během svícení se lehce vlní
export function bleskyEnchant(g, t, n, vpredu, start, delka, w, tloustka = 1) {
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const faze = t * 1.56 + i * 1.7 + (vpredu ? 3 : 0),
      krok = Math.floor(faze / 6.2832),
      nah = k => {
        const s = Math.sin((krok + 1) * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
        return s - Math.floor(s);
      },
      al = Math.max(0, Math.sin(faze)) * (vpredu ? 0.5 : 0.9);
    if (al < 0.05) continue;
    let [x, y] = start(nah);
    const sklon = (nah(2) - 0.5) * 0.9,
      body = [[x, y]];
    for (let k = 0; k < 5; k++) {
      y -= delka * (0.05 + 0.04 * nah(k + 3));
      x += w * (sklon * 0.08 + (nah(k + 9) - 0.5) * 0.12 + Math.sin(t * 1.95 + k * 1.9 + i) * 0.012);
      body.push([x, y]);
    }
    for (const [sirka, barva] of [
      [7, 'hsla(222,100%,50%,' + al * 0.22 + ')'],
      [3, 'hsla(212,100%,65%,' + al * 0.35 + ')'],
      [1.1, 'hsla(200,100%,88%,' + al * 0.9 + ')']
    ]) {
      g.strokeStyle = barva;
      g.lineWidth = sirka * tloustka;
      g.beginPath();
      body.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    }
  }
}
// ---- záře enchantu přímo z nasazených křídel / biče na náhledu Balroga ----
// maska = vrstva křídel (<obrázek>_kridla, tools/kridla_maska.py) nebo biče (<obrázek>_bic)
const MASKY = new Map();
function maska(m) {
  if (!m || !m.naturalWidth) return null;
  let o = MASKY.get(m);
  if (o !== undefined) return o;
  const W = 240,
    H = Math.round((W * m.naturalHeight) / m.naturalWidth),
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.drawImage(m, 0, 0, W, H);
  o = null;
  try {
    const d = x.getImageData(0, 0, W, H).data,
      a = (i, y) => (i < 0 || y < 0 || i >= W || y >= H ? 0 : d[(y * W + i) * 4 + 3]),
      body = [],
      okraj = []; // plameny šlehají z obrysu, blesky i zevnitř
    for (let y = 0; y < H; y += 2)
      for (let i = 0; i < W; i += 2) {
        if (a(i, y) <= 140) continue;
        const bd = [(i + 0.5) / W, (y + 0.5) / H];
        body.push(bd);
        if (a(i - 3, y) < 60 || a(i + 3, y) < 60 || a(i, y - 3) < 60 || a(i, y + 3) < 60) okraj.push(bd);
      }
    if (okraj.length) o = { body, okraj, barvy: new Map() };
  } catch (e) {
    varuj('zaklad/aura', e); // např. hra spuštěná ze souboru (file://) – obrázek nejde číst
  }
  MASKY.set(m, o);
  return o;
}
// obarvená silueta vrstvy (ostrá) a z ní rozmazaná záře – předkreslí se jednou pro každou barvu
function siluety(m, o, c) {
  const k = c.h + '|' + c.l;
  let s = o.barvy.get(k);
  if (s) return s;
  const W = 256,
    H = Math.round((W * m.naturalHeight) / m.naturalWidth),
    P = 28,
    barva = 'hsl(' + c.h + ',' + c.s + '%,' + (c.l + 8) + '%)',
    ostra = document.createElement('canvas'),
    zare = document.createElement('canvas');
  ostra.width = W;
  ostra.height = H;
  let x = ostra.getContext('2d');
  x.drawImage(m, 0, 0, W, H);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = barva;
  x.fillRect(0, 0, W, H);
  zare.width = W + 2 * P;
  zare.height = H + 2 * P;
  x = zare.getContext('2d');
  // kreslí se jen stín (obrázek sám je mimo plátno) → měkká záře kolem siluety
  x.shadowColor = barva;
  x.shadowBlur = 14;
  x.shadowOffsetX = 10000;
  x.drawImage(ostra, P - 10000, P);
  x.drawImage(ostra, P - 10000, P);
  s = { ostra, zare, P };
  o.barvy.set(k, s);
  return s;
}
/* aura vrstvy (křídla / bič) v místních souřadnicích, kde vrstva zabírá obdélník pb {x, y, w, h}.
   opt.pt(u, v) → [x, y]: poloha bodu vrstvy, když je vrstva deformovaná (síť ve hře); jinak obdélník
   opt.sil(platno, alfa): nakreslí obarvenou siluetu přes vrstvu (např. stejnou sítí); jinak do obdélníku
   opt.n: počet plamenů, opt.tl: tloušťka blesků (podle velikosti postavy),
   opt.mer: měřítko plamenů a blesků vůči šířce vrstvy (vrstva jen s jedním dílem, např. křídlo v Ereboru) */
export function auraNaBalrogovi(g, m, pb, en, vpredu, opt = {}) {
  const o = maska(m);
  if (!o) return;
  const c = barvaEnchantu(en),
    s = siluety(m, o, c),
    t = performance.now() / 1000,
    tp = t * 0.22,
    pt = opt.pt || ((u, v) => [pb.x + u * pb.w, pb.y + v * pb.h]),
    mer = opt.mer || 1,
    sx = pb.w / s.ostra.width,
    sy = pb.h / s.ostra.height,
    bod = (i, cyklus) =>
      o.okraj[Math.floor(Math.abs(Math.sin(i * 91.17 + cyklus * 12.9898) * 43758.5453)) % o.okraj.length];
  g.save();
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  if (!vpredu) {
    g.globalAlpha = Math.min(1, c.a * (c.modra ? 1 : 0.9)) * (0.8 + 0.2 * Math.sin(t * 1.2));
    g.drawImage(s.zare, pb.x - s.P * sx, pb.y - s.P * sy, s.zare.width * sx, s.zare.height * sy);
    g.restore();
    return;
  }
  // nádech barvy přímo na křídlech / biči (normální skládání – i světlý bič se zbarví, nejen zesvětlí)
  g.globalCompositeOperation = 'source-over';
  const alfa = c.modra ? c.a * 0.22 : 0.12 + 0.35 * c.a;
  if (opt.sil) opt.sil(s.ostra, alfa);
  else {
    g.globalAlpha = alfa;
    g.drawImage(s.ostra, pb.x, pb.y, pb.w, pb.h);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  // plameny vyrůstají z náhodných míst obrysu, každý jazyk po dohoření vznikne jinde; různě velké
  const n = opt.n || 52;
  for (let i = 0; i < n; i++) {
    const rych = 0.55 + ((i * 37) % 10) / 20,
      ph = tp * rych * 2.1 + i / n,
      cyklus = Math.floor(ph),
      faze = ph - cyklus,
      [px, py] = bod(i, cyklus),
      vel = 0.75 + 1.5 * Math.pow(((i * 53) % 17) / 16, 2.5), // většina malých, pár velkých jazyků
      [bx, by] = pt(px, py),
      x = bx + Math.sin(t * 0.9 + i * 2.3) * pb.w * mer * 0.006,
      y = by - faze * pb.w * mer * 0.08 * c.sila * (0.7 + 0.3 * vel),
      r = pb.w * mer * 0.024 * vel * (1 - faze * 0.6),
      al = Math.min(1, c.a * (c.modra ? 1.05 : 1.2)) * Math.sin(Math.PI * Math.min(1, faze * 1.3));
    if (al > 0.01) chuchvalec(g, x, y, r, faze, al, c);
  }
  if (c.modra)
    bleskyEnchant(
      g,
      t,
      6,
      false,
      nah => {
        const [px, py] = o.body[Math.floor(nah(0) * o.body.length)];
        return pt(px, py);
      },
      pb.w * mer * 0.45,
      pb.w * mer * 0.45,
      opt.tl || 1
    );
  g.restore();
}

/* nasazená křídla a bič s enchantem +4 a víc pro vzhled sk: [[en, vrstva křídel / biče, 'kridla' | 'bic'], …] */
export function auryVybaveni(sk) {
  const L = [];
  for (const [typ, vr] of [
    ['kridla', '_kridla'],
    ['bic', '_bic']
  ]) {
    const en = nasazenyEnchant(typ);
    if (en >= 4 && sk && img[sk.im + vr]) L.push([en, img[sk.im + vr], typ]);
  }
  return L;
}
