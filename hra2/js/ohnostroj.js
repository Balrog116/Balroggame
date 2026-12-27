/* Jiskry, výbuch a ohňostroj při enchantu, převzaté z Hry 1 (js/ucet/enchant-okno.js). Kreslí na vlastní plátno přes okno enchantu;
   mezi enchanty nic neběží. enchantJiskri(stred, vzdalenost) → enchantVysledek(true / false). Souřadnice jsou v px obrazovky. */
import { DOTYK } from './stav.js';

export const PRIBLIZ = 1600, // ms: svitek a věc se přibližují, mezi nimi roste jiskřící koule
  NAPETI = 200; // ms: srážka a chvilka napětí, pak výsledek
const OHNOSTROJ = 3000,
  DVA_PI = Math.PI * 2;
export const platno = document.createElement('canvas');
platno.className = 'i2-ohnostroj';
const ctx = platno.getContext('2d'),
  n = Math.random;
let jiskry = [],
  paprsky = [],
  faze = '', // 'jede' | 'uspech' | 'rupl'
  t0 = 0,
  posl = 0,
  salva = 0,
  raf = 0,
  x = 0, // střed scény
  y = 0,
  sirka = 0; // od středu k věci na začátku

// zářící koule se kreslí z jednoho hotového obrázku (přechod v každém snímku by telefon brzdil)
const KOULE = document.createElement('canvas');
KOULE.width = KOULE.height = 128;
{
  const c = KOULE.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,244,200,.95)');
  g.addColorStop(0.6, 'rgba(255,200,90,.45)');
  g.addColorStop(1, 'rgba(255,150,40,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
}
function koule(r, a) {
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.drawImage(KOULE, x - r, y - r, r * 2, r * 2);
}
const zlata = () => `hsl(${38 + n() * 18},100%,${60 + n() * 30}%)`;
function jiskra(px, py, u, v, l, r, g, c, dalsi) {
  jiskry.push({ x: px, y: py, vx: Math.cos(u) * v, vy: Math.sin(u) * v, l, r, g, c, ...dalsi });
}
// klikatý výboj ze středu k okraji políčka
function vyboj(ex, ey, a) {
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i < 6; i++) ctx.lineTo(x + ((ex - x) * i) / 6 + (n() - 0.5) * 10, y + ((ey - y) * i) / 6 + (n() - 0.5) * 14);
  ctx.lineTo(ex, ey);
  ctx.strokeStyle = 'rgba(255,176,48,.45)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#fff2c0';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function spust(f) {
  faze = f;
  t0 = performance.now();
  if (raf) return;
  posl = t0;
  raf = requestAnimationFrame(ohen);
}
// stred = [x, y] mezi svitkem a věcí
export function enchantJiskri(stred, vzdalenost) {
  const d = DOTYK ? 1 : Math.min(1.5, devicePixelRatio || 1),
    w = innerWidth,
    h = innerHeight;
  platno.width = w * d;
  platno.height = h * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  [x, y] = stred;
  sirka = vzdalenost;
  jiskry = [];
  paprsky = [];
  spust('jede');
}
export function enchantVysledek(uspech, stred) {
  [x, y] = stred;
  if (uspech) {
    for (let i = 0; i < 46; i++) paprsky.push({ a: n() * DVA_PI, d: 120 + n() * 230, w: 1 + n() * 2.2 });
    for (let i = 0; i < 150; i++) jiskra(x, y, n() * DVA_PI, (1.5 + n() * 8) * 1.4, 60 + n() * 70, 1.6 + n() * 1.8, 0.02, zlata(), { tw: n() < 0.5 });
  } else for (let i = 0; i < 26; i++) jiskra(x + (n() - 0.5) * 60, y + (n() - 0.5) * 60, -Math.PI * n(), 1 + n() * 4, 50 + n() * 40, 1.5 + n() * 2.5, 0.18, `hsl(30,6%,${45 + n() * 30}%)`, { strep: true });
  salva = performance.now() + 500;
  spust(uspech ? 'uspech' : 'rupl');
}
export function enchantKonec() {
  cancelAnimationFrame(raf);
  raf = 0;
  faze = '';
  jiskry = [];
  ctx.clearRect(0, 0, platno.width, platno.height);
}

function ohen() {
  const t = performance.now(),
    dt = Math.min(3, (t - posl) / 16.67),
    el = t - t0;
  posl = t;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, platno.width, platno.height);
  ctx.globalCompositeOperation = 'lighter';
  if (faze === 'jede') {
    if (el < PRIBLIZ) {
      const q = el / PRIBLIZ,
        r = (8 + 46 * q * q) * (0.85 + 0.3 * n());
      koule(r * 1.8, 0.35 + 0.5 * q);
      koule(r * 0.7, 0.9);
      if (n() < 0.3 + q) for (let i = 1 + Math.floor(q * 4); i > 0; i--) jiskra(x, y, n() * DVA_PI, (1 + n() * 3.5) * (0.6 + q), 14 + n() * 22, 1 + n() * 1.4, 0.05, n() < 0.5 ? '#fff6d8' : zlata());
      if (n() < 0.25 + 0.6 * q) vyboj(x + (n() < 0.5 ? -1 : 1) * Math.max(8, sirka * (1 - q * q * (3 - 2 * q)) - 49), y + (n() - 0.5) * 90, 0.5 + 0.5 * q);
    } else {
      // srážka: oslnivý záblesk se stáhne do pulzujícího jádra
      const f = Math.min(1, (el - PRIBLIZ) / NAPETI);
      koule(150 - 80 * f, 1 - 0.4 * f);
      koule(40, 1);
    }
  } else if (faze === 'uspech') {
    const f = el / 700;
    if (f < 1) {
      koule(110 * (1 - f * 0.5), 1 - f);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffe08a';
      ctx.globalAlpha = (1 - f) * 0.9;
      for (const p of paprsky) {
        const a = p.d * Math.max(0, f * 1.6 - 0.5),
          b = p.d * Math.min(1, f * 2.2),
          c = Math.cos(p.a),
          s = Math.sin(p.a);
        ctx.lineWidth = p.w * 1.5;
        ctx.beginPath();
        ctx.moveTo(x + c * a, y + s * a);
        ctx.lineTo(x + c * b, y + s * b);
        ctx.stroke();
      }
    }
    if (el < OHNOSTROJ && t >= salva) {
      // zlatá salva kousek od věci
      const px = x + (n() - 0.5) * 260,
        py = y + (n() - 0.5) * 170,
        h = 34 + n() * 22;
      for (let i = 0; i < 28; i++) jiskra(px, py, (i / 28) * DVA_PI + n() * 0.2, 2 + n() * 3.5, 50 + n() * 30, 2.4, 0.06, `hsl(${h + n() * 12},100%,${58 + n() * 32}%)`, { tw: n() < 0.4 });
      salva = t + 240;
    }
  }
  for (let i = jiskry.length - 1; i >= 0; i--) {
    const j = jiskry[i];
    j.x += j.vx * dt;
    j.y += j.vy * dt;
    j.vy += j.g * dt;
    j.vx *= 0.975;
    j.vy *= 0.985;
    if ((j.l -= dt) <= 0) {
      jiskry.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.min(1, j.l / 30) * (j.tw ? 0.55 + 0.45 * Math.sin(t * 0.03 + i) : 1);
    ctx.fillStyle = j.c;
    if (j.strep) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillRect(j.x - j.r, j.y - j.r, j.r * 2, j.r * 2);
      ctx.globalCompositeOperation = 'lighter';
    } else {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r, 0, DVA_PI);
      ctx.fill();
    }
  }
  if (faze === 'jede' || jiskry.length || el < 700 || (faze === 'uspech' && el < OHNOSTROJ)) raf = requestAnimationFrame(ohen);
  else enchantKonec();
}
