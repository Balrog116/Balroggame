/* Khazad-dûm: ložiska mithrilu, ohnivé bariéry, těžba. */
import { S } from '../zaklad/stav.js';
import { exPop } from './boj.js';
import { OX, OY, exDes } from './cesty.js';
import { exSfx } from './hraci.js';
import { exMask } from './mapa.js';
import { EX, EXC, EXW, GH, GL, GW, GW0, IMW, exK } from './svet.js';
import { img, txt } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';

/* ---- Boční ložiska mithrilu (Khazad-dûm): Balrog je ohněm opevní (10 životů bariéry), trpaslíci ji rozbíjejí, po průlomu 3 zůstanou těžit ---- */
export const EXDEP0 = [
    [743, 147],
    [1341, 1270],
    [1247, 518],
    [1066, 220],
    [470, 664],
    [474, 497],
    [623, 836]
  ],
  EXDEPL = EXDEP0.map(q => q.slice()),
  EXDRB = 75,
  EXDHP = 10,
  EXDREW = 0.03;
S.EXDF = [];
export function exDepInit() {
  S.EXDF = [];
  EX.dep = EXDEPL.map(q => {
    const x = (q[0] * EXW) / IMW,
      y = (q[1] * EXW) / IMW;
    return { x, y, st: 'free', hp: 0, t: 0 };
  });
}
export function exDepF(i) {
  if (S.EXDF[i]) return S.EXDF[i];
  const M = exMask(),
    T = EX.dep[i],
    D = new Int16Array(GW * GH).fill(-1),
    q = [],
    sc = IMW / GW0,
    tx = (T.x * IMW) / EXW,
    ty = (T.y * IMW) / EXW;
  for (let pass = 0; pass < 2 && !q.length; pass++)
    for (let j = 0; j < GH; j++)
      for (let ii = 0; ii < GW; ii++) {
        if (!M[j * GW + ii]) continue;
        const dx = (ii - GL + 0.5) * sc - tx,
          dy = ((j + 0.5) * sc - ty) * 1.5,
          r = Math.hypot(dx, dy);
        if (pass ? r < EXDRB * 0.5 : r <= EXDRB && r >= EXDRB - 16) {
          D[j * GW + ii] = 0;
          q.push(j * GW + ii);
        }
      }
  for (let h = 0; h < q.length; h++) {
    const c = q[h],
      cx = c % GW,
      cy = (c - cx) / GW,
      d = D[c] + 1;
    for (let k = 0; k < 8; k++) {
      const nx = cx + OX[k],
        ny = cy + OY[k];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (D[n] < 0 && M[n]) {
        D[n] = d;
        q.push(n);
      }
    }
  }
  return (S.EXDF[i] = D);
}
export const EXDN = 900;
export function exPickDep() {
  return -1;
}
function exDepRel(d) {
  d.dxi = d.dep;
  d.dep = -1;
  d.dm = false;
  d.bat = false;
}
export function exDepNotice(d) {
  if (!EX.dep || d.dep >= 0) return false;
  let bi = -1,
    bd = EXDN;
  EX.dep.forEach((T, i) => {
    if (T.st === 'mined' || d.dxi === i) return;
    const q = Math.hypot(T.x - d.x, (T.y - d.y) * 1.4);
    if (q < bd) {
      bd = q;
      bi = i;
    }
  });
  if (bi < 0) return false;
  d.dep = bi;
  return true;
}
function exDepSpark(T, n, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283;
    EX.pt.push({
      x: T.x + Math.cos(a) * rnd(0, 150),
      y: T.y + Math.sin(a) * rnd(0, 75) - 20,
      vx: rnd(-1.5, 1.5),
      vy: rnd(-5, -1),
      l: rnd(14, 26),
      m: 26,
      s: rnd(4, 9),
      c: col || '255,170,50'
    });
  }
}
// force = bič: opevní i ložisko, které trpaslíci už rozbili a těží ho (těžaři se odeženou)
export function exDepFort(rg, quiet, force) {
  if (!EX.dep || EX.dead || EX.win) return;
  let bi = -1,
    bd = rg || 420;
  EX.dep.forEach((T, i) => {
    if (T.st === 'mined' && !force) return;
    const q = Math.hypot(T.x - EX.x, (T.y - EX.y) * 1.4);
    if (q < bd) {
      bd = q;
      bi = i;
    }
  });
  if (bi < 0) return;
  const T = EX.dep[bi];
  if (T.st === 'fort' && T.hp >= EXDHP) return;
  if (T.st === 'mined')
    EX.dw.forEach(d => {
      if (!d.dead && d.dep === bi) {
        d.dep = -1;
        d.dm = false;
        d.mn = false;
        d.bat = false;
      }
    });
  T.st = 'fort';
  T.hp = EXDHP;
  exDepSpark(T, 40);
  exPop(T.x, T.y - 260, 'Ložisko opevněno', '#ffb347', 26);
  if (!quiet) exSfx('krystal');
}
export function exDepHit(d) {
  const T = EX.dep && EX.dep[d.dep];
  if (!T || T.st !== 'fort') return;
  T.hp--;
  exDepSpark(T, 10, '255,120,30');
  if (T.hp <= 0) exDepBreak(d.dep);
}
function exDepBreak(i) {
  const T = EX.dep[i];
  T.st = 'mined';
  T.hp = 0;
  const L = EX.dw
    .filter(d => !d.dead && d.dep === i)
    .sort((a, b) => Math.hypot(a.x - T.x, a.y - T.y) - Math.hypot(b.x - T.x, b.y - T.y));
  L.forEach((d, j) => {
    if (j < 3) {
      d.dm = true;
      d.bat = false;
    } else exDepRel(d);
  });
  exDepSpark(T, 50, '255,60,30');
  exPop(T.x, T.y - 260, 'Ložisko dobyto! Trpaslíci těží', '#ff5a3a', 28);
}
export function exDepTick(d, v, dt) {
  const T = EX.dep && EX.dep[d.dep];
  if (!T) {
    exDepRel(d);
    return false;
  }
  if (d.dm) {
    if (T.st !== 'mined') {
      exDepRel(d);
      return false;
    }
    d.mn = true;
    d.f = T.x > d.x ? 1 : -1;
    EX.mit -= EXC.rate * dt;
    const p0 = ((d.mt || 0) % 30) / 30;
    d.mt = (d.mt || 0) + dt;
    if (p0 < 0.85 && (d.mt % 30) / 30 >= 0.85) {
      const kk = exK(d.y);
      for (let i = 0; i < 4; i++)
        EX.pt.push({
          x: d.x + d.f * 38 * kk,
          y: d.y - 32 * kk,
          vx: rnd(-2, 2) + d.f,
          vy: rnd(-4, -1),
          l: rnd(14, 24),
          m: 24,
          s: rnd(3, 7),
          c: '120,200,255'
        });
    }
    return true;
  }
  const r = exDes(d, exDepF(d.dep), v);
  d.mn = false;
  if (r < 0) {
    exDepRel(d);
    return false;
  }
  if (r !== 0) return true;
  if (T.st === 'fort') {
    d.f = T.x > d.x ? 1 : -1;
    if (!(d.cd > 0) && !(d.at > 0)) {
      d.bat = true;
      d.at = 60;
    }
    return true;
  }
  if (EX.dw.filter(e => !e.dead && e.dm && e.dep === d.dep).length < 3) {
    T.st = 'mined';
    d.dm = true;
    return true;
  }
  exDepRel(d);
  return false;
}
export function exDepStep(dt) {
  if (!EX.dep) return;
  EX.dep.forEach((T, i) => {
    T.t += dt;
    if (T.st === 'fort') {
      EX.mit = Math.min(EXC.max, EX.mit + EXDREW * dt);
      if (Math.random() < 0.08 * dt)
        EX.pt.push({
          x: T.x + rnd(-150, 150),
          y: T.y + rnd(-60, 40),
          vx: rnd(-0.5, 0.5),
          vy: rnd(-3, -1),
          l: rnd(18, 30),
          m: 30,
          s: rnd(3, 6),
          c: '140,220,255'
        });
    } else if (T.st === 'mined' && !EX.dw.some(e => !e.dead && e.dm && e.dep === i)) {
      T.st = 'free';
      exPop(T.x, T.y - 260, 'Ložisko je volné', '#9fe08a', 24);
    }
  });
}
/* krystal s jemně průhledným spodkem (pár pixelů), aby nezačínal hned ostrou hranou; vytvoří se jednou */
let krystalMasked = null,
  krystalZdroj = null;
function krystalMek() {
  const im = img.krystal;
  if (!im || !im.naturalWidth) return null;
  if (krystalZdroj !== im) {
    krystalZdroj = im;
    const c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const o = c.getContext('2d');
    o.drawImage(im, 0, 0);
    const f = Math.max(10, Math.round(c.height * 0.07)); // výška průhledného pásu
    o.globalCompositeOperation = 'destination-in';
    const g = o.createLinearGradient(0, c.height - f, 0, c.height);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0.05)');
    o.fillStyle = g;
    o.fillRect(0, 0, c.width, c.height - f);
    o.fillRect(0, c.height - f, c.width, f);
    krystalMasked = c;
  }
  return krystalMasked;
}
export function exDrawDep() {
  if (!EX.dep) return;
  const rx = (EXDRB * EXW) / IMW;
  ctx.save();
  ctx.translate(-EX.cx, -EX.cy);
  const tt = EX.t;
  EX.dep.forEach((T, i) => {
    const sx = T.x - EX.cx,
      sy = T.y - EX.cy;
    if (sx < -rx * 1.6 || sx > S.VW + rx * 1.6 || sy < -400 || sy > S.VH + 300) return;
    const ry = rx * 0.5,
      kk = exK(T.y) * 1.5,
      st = T.st,
      pl = 0.75 + 0.25 * Math.sin(tt * 0.07 + i * 2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cc = st === 'mined' ? '255,70,40' : '110,200,255',
      g = ctx.createRadialGradient(T.x, T.y, 0, T.x, T.y, rx * 0.9);
    g.addColorStop(0, 'rgba(' + cc + ',' + 0.5 * pl + ')');
    g.addColorStop(1, 'rgba(' + cc + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(T.x, T.y, rx * 0.9, ry * 0.9, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    {
      const im = krystalMek();
      if (im && im.width) {
        const w = 380 * exK(T.y),
          h = (w * im.height) / im.width;
        ctx.drawImage(im, T.x - w / 2, T.y + 14 * kk - h, w, h);
      }
    }
    if (st === 'fort') {
      const N = 26,
        f = T.hp / EXDHP;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < N; j++) {
        const a = (j / N) * 6.2832,
          x = T.x + Math.cos(a) * rx,
          y = T.y + Math.sin(a) * ry,
          fl = 0.7 + 0.3 * Math.sin(tt * 0.35 + j * 1.7),
          h = (70 + 40 * fl) * kk * (0.5 + 0.5 * f),
          gr = ctx.createRadialGradient(x, y - h * 0.4, 0, x, y - h * 0.4, h);
        gr.addColorStop(0, 'rgba(255,230,120,' + (0.85 * f + 0.1) + ')');
        gr.addColorStop(0.5, 'rgba(255,120,30,' + (0.55 * f + 0.1) + ')');
        gr.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(x, y - h * 0.4, h, 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
      for (let j = 0; j < EXDHP; j++) {
        const x = T.x + (j - (EXDHP - 1) / 2) * 20 * kk * 1.3,
          y = T.y + ry + 34 * kk;
        ctx.fillStyle = j < T.hp ? '#ffb347' : 'rgba(0,0,0,.45)';
        ctx.fillRect(x - 7 * kk, y, 14 * kk, 10 * kk);
      }
    } else if (st === 'free') {
      const near = EX.cur === EX.cur && Math.hypot(T.x - EX.x, (T.y - EX.y) * 1.4) < 420;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,200,90,' + (0.25 + 0.15 * pl) + ')';
      ctx.lineWidth = 5 * kk;
      ctx.setLineDash([22 * kk, 18 * kk]);
      ctx.beginPath();
      ctx.ellipse(T.x, T.y, rx, ry, 0, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
      if (near) txt('Oheň / bič = ohnivá bariéra', T.x, T.y - 170 * kk, 22 / S.EXZ, '#ffe08a', 'center', 1);
    } else if (st === 'mined') txt('trpaslíci těží', T.x, T.y - 170 * kk, 22 / S.EXZ, '#ff8a6a', 'center', 1);
  });
  ctx.restore();
}
