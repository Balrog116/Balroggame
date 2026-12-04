/* Khazad-dûm: trpaslíci s kuší a jejich šípy. */
import { exHurt } from './boj.js';
import { exAs, exSfx } from './hraci.js';
import { exSc } from './khazad.js';
import { EX, exK } from './svet.js';
import { NET } from '../sit/sit.js';
import { ctx } from '../zaklad/platno.js';

export const XBC = 30,
  XBCD = 150;
export function exXb(d, dd, ar, R, dt) {
  if (d.xc > 0) {
    d.mn = false;
    d.f = EX.x > d.x ? 1 : -1;
    d.xc -= dt;
    if (d.xc <= 0) {
      d.xc = 0;
      d.xd = XBCD;
      const kk = exK(d.y),
        k = exK(EX.y),
        sx = d.x + d.f * 34 * kk,
        sy = d.y - 250 * kk,
        tx = EX.x,
        ty = EX.y - 230 * k * exSc(),
        a = Math.atan2(ty - sy, tx - sx);
      (EX.ar = EX.ar || []).push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * XBV,
        vy: Math.sin(a) * XBV,
        gy: d.y,
        l: 0
      });
      exSfx('arrow');
    }
    return true;
  }
  if (d.ag && !(d.xd > 0) && !(d.at > 0) && dd < ar * 1.15 && dd > R * 0.6 && EX.dT <= 0 && !EX.out) {
    d.xc = XBC;
    d.mn = false;
    return true;
  }
  return false;
}
const XBV = 12;
export function exArStep(dt) {
  const A = EX.ar;
  if (!A || !A.length) return;
  if (NET.on && !NET.host) return;
  for (const a of A) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.l += dt;
    for (let i = 0; i < EX.np && a.l < 999; i++)
      exAs(i, () => {
        if (EX.out || EX.dead || EX.dT > 0) return;
        const k = exK(EX.y),
          sc = exSc();
        if (Math.hypot(a.x - EX.x, (a.y - (EX.y - 200 * k * sc)) * 1.1) < 70 * k * sc + 22) {
          a.l = 999;
          exHurt();
        }
      });
  }
  EX.ar = A.filter(a => a.l < 80);
}
export function exDrawAr() {
  const A = EX.ar;
  if (!A || !A.length) return;
  ctx.save();
  ctx.translate(-EX.cx, -EX.cy);
  for (const a of A) {
    const k = exK(a.gy),
      L = 150 * k + 30;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(a.vy, a.vx));
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(-L * 1.6, 0, L * 0.5, 0);
    g.addColorStop(0, 'rgba(255,40,20,0)');
    g.addColorStop(1, 'rgba(255,60,30,.55)');
    ctx.fillStyle = g;
    ctx.fillRect(-L * 1.6, -6 * k - 2, L * 2.1, 12 * k + 4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#5a2a14';
    ctx.fillRect(-L * 0.5, -3 * k - 1, L, 6 * k + 2);
    ctx.fillStyle = '#ff2a1a';
    ctx.beginPath();
    ctx.moveTo(L * 0.72, 0);
    ctx.lineTo(L * 0.4, -13 * k - 3);
    ctx.lineTo(L * 0.4, 13 * k + 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.62, 0);
    ctx.lineTo(-L * 0.42, -11 * k - 3);
    ctx.lineTo(-L * 0.3, 0);
    ctx.lineTo(-L * 0.42, 11 * k + 3);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
