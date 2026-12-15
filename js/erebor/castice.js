/* Částice akčních levelů (jiskry, plameny, dým) a světlo ohně: pole castice, přidání, pohyb a kreslení.
   Kreslí se z předkreslených měkkých kotoučů (skvrny) a záře z předkreslených sprajtů – v každém snímku
   jen drawImage, žádné gradienty. Dohořelé částice se vyřazují jedním průchodem bez splice. */
import { S } from '../zaklad/stav.js';

const DOTYK = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
export const castice = [];
/* typ: 0 = jiskra/uhlík, 1 = plamen (z bílé přes žlutou a oranžovou do rudé, pak dým), 2 = dým */
export function castice_(x, y, vx, vy, r, zivot, typ, zdroj = '') {
  // telefon méně částic, v úsporném režimu (pomalé snímky / Kvalita: nízká) ještě o polovinu méně
  if (castice.length > (DOTYK ? (S.LQ ? 280 : 550) : 1500)) return;
  castice.push({ x, y, vx, vy, r, t: 0, d: zivot, b: typ, s: Math.random() * 20, z: zdroj });
}
// předkreslené měkké kotouče: barvy plamene podle stáří + tmavý dým
const PALETA = [
  [0, 255, 250, 228],
  [0.15, 255, 226, 125],
  [0.35, 255, 150, 40],
  [0.6, 228, 70, 14],
  [1, 110, 18, 4]
];
let skvrny = null,
  dymSkvrna = null;
function skvrna(r, g, b, stred = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},${stred})`);
  gr.addColorStop(0.45, `rgba(${r},${g},${b},${stred * 0.45})`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}
function pripravSkvrny() {
  skvrny = [];
  for (let i = 0; i < 32; i++) {
    const q = i / 31;
    let k = 1;
    while (k < PALETA.length - 1 && PALETA[k][0] < q) k++;
    const A = PALETA[k - 1],
      Bp = PALETA[k],
      f = (q - A[0]) / (Bp[0] - A[0] || 1);
    skvrny.push(skvrna(...[1, 2, 3].map(j => Math.round(A[j] + (Bp[j] - A[j]) * f))));
  }
  dymSkvrna = skvrna(28, 22, 20, 0.9);
}
// rozšíření konce proudu: 0 v první půlce, plynule do 1 na konci
const kon = q => (q < 0.5 ? 0 : (x => x * x * (3 - 2 * x))((q - 0.5) / 0.5));
// mihotání světla ohně
export const mihot = (tt, f = 0) =>
  0.8 + 0.12 * Math.sin(tt * 17 + f) + 0.08 * Math.sin(tt * 31 + 1 + f) + 0.05 * Math.sin(tt * 7.7 + f);
// záře = předkreslený kotouč pro každou barvu (jednou), v každém snímku jen drawImage s průhledností
const zareSprity = new Map();
export function zareSprite(rgb, stopy = [1, 0.35, 0]) {
  const klic = rgb + stopy;
  let c = zareSprity.get(klic);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, `rgba(${rgb},${stopy[0]})`);
  g.addColorStop(0.5, `rgba(${rgb},${stopy[1]})`);
  g.addColorStop(1, `rgba(${rgb},${stopy[2]})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  zareSprity.set(klic, c);
  return c;
}
export function zare(ctx, x, y, r, a, rgb = '255,120,30') {
  if (a <= 0.003 || r <= 0) return;
  const pa = ctx.globalAlpha;
  ctx.globalAlpha = pa * Math.min(1, a);
  ctx.drawImage(zareSprite(rgb), x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = pa;
}
function kresliSkvrnu(ctx, im, x, y, r, natah, uhel, a) {
  ctx.globalAlpha = Math.min(1, a);
  ctx.translate(x, y);
  ctx.rotate(uhel);
  ctx.drawImage(im, -r * natah, -r, 2 * r * natah, 2 * r);
  ctx.rotate(-uhel);
  ctx.translate(-x, -y);
}
// bod z plátna vrstev → obrazovka (podle aktuální polohy Balroga, bez natočení dílů)

// pohyb všech částic o dt (t = čas pro turbulenci); vrací těžiště plamenů (vážené) pro světlo ohně
export function krokCastic(dt, t) {
  let sw = 0,
    sx = 0,
    sy2 = 0,
    mw = 0,
    mx2 = 0,
    my2 = 0;
  // dohořelé částice se vyřadí jedním průchodem (živé se posunou dopředu, pořadí kreslení zůstává) – bez splice
  let zive = 0;
  for (let i = 0; i < castice.length; i++) {
    const c = castice[i];
    c.t += dt;
    if (c.t >= c.d) continue;
    castice[zive++] = c;
    const p = c.t / c.d;
    if (c.b === 1) {
      const odpor = Math.exp(-dt * 1.6),
        tu = (40 + 320 * p) * dt;
      c.vx = c.vx * odpor + Math.sin(c.y * 0.013 + t * 4 + c.s) * tu;
      c.vy = c.vy * odpor + Math.cos(c.x * 0.011 + t * 3.3 + c.s) * tu - 260 * p * dt;
      const q = Math.min(1, p / 0.72),
        wq = (1 - q) * c.r;
      sw += wq;
      sx += c.x * wq;
      sy2 += c.y * wq;
      if (p < 0.12) {
        mw += c.r;
        mx2 += c.x * c.r;
        my2 += c.y * c.r;
      }
    } else if (c.b === 2) {
      const odpor = Math.exp(-dt * 1.2);
      c.vx = c.vx * odpor + Math.sin(c.y * 0.02 + t * 2 + c.s) * 40 * dt;
      c.vy = c.vy * odpor - 25 * dt;
    } else {
      c.vy += 30 * dt;
      c.vx += Math.sin(c.y * 0.03 + t * 5 + c.s) * 60 * dt;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
  castice.length = zive;
  return { sw, sx, sy2, mw, mx2, my2 };
}
// kreslení: nejdřív dým (normálně, zakrývá), pak plameny a jiskry (sčítáním světla)
export function kresliCastice(ctx) {
  if (!skvrny) pripravSkvrny();
  ctx.save();
  for (const c of castice) {
    if (c.b === 0) continue;
    const p = c.t / c.d;
    if (c.b === 1) {
      if (p < 0.4) continue;
      const a = 0.32 * Math.sin(((p - 0.4) / 0.6) * Math.PI);
      kresliSkvrnu(ctx, dymSkvrna, c.x, c.y - 10 * p, c.r * (1.2 + 2.6 * p) * (1 + 0.2 * kon(p)), 1, 0, a);
    } else kresliSkvrnu(ctx, dymSkvrna, c.x, c.y, c.r * (1 + 2 * p), 1, 0, 0.28 * Math.sin(p * Math.PI));
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const c of castice) {
    if (c.b === 2) continue;
    const p = c.t / c.d,
      rych = Math.hypot(c.vx, c.vy),
      uhel = Math.atan2(c.vy, c.vx);
    if (c.b === 1) {
      const q = Math.min(1, p / 0.72);
      if (q >= 1) continue;
      const a = (q < 0.06 ? q / 0.06 : 1) * Math.pow(1 - q, 1.2) * 0.6,
        natah = 1 + Math.min(1.8, rych / 320) * (1 - q);
      kresliSkvrnu(
        ctx,
        skvrny[Math.floor(q * 31)],
        c.x,
        c.y,
        c.r * (0.45 + 2.4 * q) * (1 + 0.2 * kon(q)),
        natah,
        uhel,
        a
      );
    } else {
      const natah = 1 + Math.min(2, rych / 200);
      kresliSkvrnu(
        ctx,
        skvrny[Math.floor(p * 18)],
        c.x,
        c.y,
        c.r * 1.6 * (1 - p * 0.5),
        natah,
        uhel,
        (1 - p) * 0.9
      );
    }
  }
  ctx.restore();
}
