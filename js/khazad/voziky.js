/* Khazad-dûm: důlní vozíky s prachem (výbuchy). */
import { S } from '../zaklad/stav.js';
import { exKill, exPop } from './boj.js';
import { exBossHit } from './durin.js';
import { exSfx } from './hraci.js';
import { EX, EXW, IMW, exK } from './svet.js';
import { NET } from '../sit/sit.js';
import { txt } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';

/* ---- Důlní vozíky = výbušné sudy: oheň je odpálí, zabijí trpaslíky v okruhu EXCR (obrázkové jednotky), Durinovi ubere EXCBOSS; dobíjejí se EXCT snímků ---- */
export const EXCART0 = [
    [455, 285],
    [170, 770],
    [1405, 700],
    [1626, 320],
    [1135, 841]
  ],
  EXCARTL = EXCART0.map(q => q.slice()),
  EXCR = 200,
  EXCT = 3600,
  EXCBOSS = 0.6;
export function exCartInit() {
  EX.ct = EXCARTL.map(q => ({ x: (q[0] * EXW) / IMW, y: (q[1] * EXW) / IMW, cd: 0 }));
  EX.xb = [];
}
export function exBlastFx(x, y) {
  const k = exK(y);
  (EX.xb || (EX.xb = [])).push({ x, y, t0: EX.t });
  EX.bm.push({ x, y: y - 120 * k, t: 46, k: 2.4 });
  EX.shk = Math.max(EX.shk || 0, 32);
  for (let j = 0; j < 90; j++) {
    const a = rnd(0, 6.28),
      v = rnd(3, 16);
    EX.pt.push({
      x,
      y: y - 70 * k,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.7 - 2,
      l: rnd(24, 50),
      m: 50,
      s: rnd(8, 18) * k + 4,
      c: ['255,255,255', '255,170,40', '255,90,20', '90,60,40'][j % 4]
    });
  }
}
export function exBlast(c) {
  c.cd = EXCT;
  const R = (EXCR * EXW) / IMW;
  let n = 0;
  EX.dw.forEach(d => {
    if (!d.dead && Math.hypot(d.x - c.x, (d.y - c.y) * 1.4) < R) {
      d.hit = 8;
      exKill(d);
      n++;
    }
  });
  const b = EX.bs;
  if (b && b.hp > 0 && Math.hypot(b.x - c.x, (b.y - c.y) * 1.4) < R * 1.15) exBossHit(EXCBOSS);
  exBlastFx(c.x, c.y);
  exSfx('boom');
  if (NET.on && NET.host && NET.ev.length < 85) NET.ev.push(['xb', Math.round(c.x), Math.round(c.y)]);
  if (n >= 3) exPop(c.x, c.y - 300 * exK(c.y), 'BUM!  ×' + n, '#ffd23a', 30);
}
export function exCartStep(dt) {
  if (EX.ct)
    EX.ct.forEach(c => {
      if (c.cd > 0) c.cd -= dt;
    });
}
export function exDrawCart() {
  if (!EX.ct) return;
  ctx.save();
  ctx.translate(-EX.cx, -EX.cy);
  const tt = EX.t,
    R = (EXCR * EXW) / IMW;
  EX.xb = (EX.xb || []).filter(b => tt - b.t0 < 34);
  EX.xb.forEach(b => {
    const a = (tt - b.t0) / 34,
      e = 1 - Math.pow(1 - a, 2.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 40 * (1 - a) + 4;
    ctx.strokeStyle = 'rgba(255,170,60,' + 0.85 * (1 - a) + ')';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, R * e, (R * e) / 1.4, 0, 0, 6.2832);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,140,' + 0.35 * (1 - a) + ')';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, R * e, (R * e) / 1.4, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  });
  EX.ct.forEach((c, i) => {
    const sx = c.x - EX.cx,
      sy = c.y - EX.cy;
    if (sx < -300 || sx > S.VW + 300 || sy < -300 || sy > S.VH + 300) return;
    const kk = exK(c.y),
      r = c.cd <= 0,
      pl = 0.7 + 0.3 * Math.sin(tt * 0.12 + i * 1.9);
    ctx.save();
    if (r) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(c.x, c.y - 50 * kk, 0, c.x, c.y - 50 * kk, 170 * kk);
      g.addColorStop(0, 'rgba(255,150,40,' + 0.5 * pl + ')');
      g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 50 * kk, 170 * kk, 0, 6.2832);
      ctx.fill();
      if (Math.random() < 0.1)
        EX.pt.push({
          x: c.x + rnd(-60, 60) * kk,
          y: c.y - rnd(20, 110) * kk,
          vx: rnd(-0.5, 0.5),
          vy: rnd(-2.5, -0.8),
          l: rnd(14, 24),
          m: 24,
          s: rnd(3, 6),
          c: '255,170,60'
        });
      if (Math.hypot(c.x - EX.x, (c.y - EX.y) * 1.4) < 480) {
        ctx.globalCompositeOperation = 'source-over';
        txt('Vozík – zapal ohněm', c.x, c.y - 190 * kk, 22 / S.EXZ, '#ffd9a0', 'center', 1);
      }
    } else {
      const f = 1 - c.cd / EXCT;
      ctx.lineWidth = 9 * kk + 2;
      ctx.strokeStyle = 'rgba(0,0,0,.5)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 20 * kk, 95 * kk, 48 * kk, 0, 0, 6.2832);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,170,60,.9)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 20 * kk, 95 * kk, 48 * kk, 0, -1.5708, -1.5708 + 6.2832 * f);
      ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
}
