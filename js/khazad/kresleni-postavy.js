/* Khazad-dûm – kreslení trpaslíků, Durina (bosse), seker a vyskakujících čísel. */
import { S } from '../zaklad/stav.js';
import { EX, exBF, EXC, EXCS, exK, EXW, IMW } from './svet.js';
import { fimg, img, popDraw, q8, scaled, txt } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';

export function exDI(d) {
  return d.xb && img.crossbow && img.crossbow.naturalWidth
    ? img.crossbow
    : d.sh && img.trps && img.trps.naturalWidth
      ? img.trps
      : img.trp;
}
export function exDrawDy() {
  EX.dy.forEach(d => {
    const k = exK(d.y),
      q = d.t / d.dur,
      m = exDI(d);
    if (!m || !m.naturalWidth) return;
    const h = 340 * k * (d.sh ? 1.08 : 1) * exBF(d.y),
      w = (h * m.naturalWidth) / m.naturalHeight;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - q * q);
    ctx.translate(d.x - EX.cx, d.y + d.oy - EX.cy - h / 2);
    ctx.rotate(d.rot * d.t * 0.25);
    const sc = 1 - q * 0.4;
    ctx.scale((d.sh ? d.f < 0 : d.f > 0) ? -sc : sc, sc);
    ctx.drawImage(scaled(m, q8(w * S.EXZ), q8(h * S.EXZ)), -w / 2, -h / 2, w, h);
    if (q < 0.6 && !S.LQ) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - q / 0.6) * 0.55;
      ctx.drawImage(scaled(m, q8(w * S.EXZ), q8(h * S.EXZ)), -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  });
}
export function exDrawBm() {
  const m = img.boom;
  if (!m || !m.naturalWidth) return;
  EX.bm.forEach(b => {
    const s = 420 * b.k,
      hh = s * (m.naturalHeight / m.naturalWidth || 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.t / 20);
    ctx.drawImage(m, b.x - EX.cx - s / 2, b.y - EX.cy - hh / 2, s, hh);
    ctx.restore();
  });
}
export function exCas(t) {
  const sec = Math.floor(t / 60);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
export function exDrawPops() {
  EX.pp.forEach(q =>
    popDraw(
      q.s,
      (q.x - EX.cx) * S.EXZ,
      (q.y - EX.cy) * S.EXZ,
      (q.z || 24) * (q.s && q.s[0] === '+' ? 1.35 : 1),
      q.c,
      Math.min(1, q.t / 30),
      q.t,
      EX.t + q.x * 0.03,
      0.4
    )
  );
  ctx.globalAlpha = 1;
}
export function drawDwarf(h, f, t, hit, moving) {
  const w = h * 0.5,
    sw = moving ? Math.sin(t * 0.35) * h * 0.06 : 0;
  ctx.save();
  if (f < 0) ctx.scale(-1, 1);
  ctx.fillStyle = hit ? '#fff' : '#2b2018';
  ctx.fillRect(-w * 0.42 + sw, -h * 0.22, w * 0.34, h * 0.22);
  ctx.fillRect(w * 0.08 - sw, -h * 0.22, w * 0.34, h * 0.22);
  ctx.fillStyle = hit ? '#fff' : '#46678a';
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.2);
  ctx.lineTo(-w * 0.38, -h * 0.58);
  ctx.lineTo(w * 0.38, -h * 0.58);
  ctx.lineTo(w * 0.5, -h * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hit ? '#fff' : '#6b4a22';
  ctx.fillRect(-w * 0.5, -h * 0.34, w, h * 0.06);
  ctx.fillStyle = hit ? '#fff' : '#c98b2d';
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -h * 0.55);
  ctx.lineTo(w * 0.32, -h * 0.55);
  ctx.lineTo(0, -h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hit ? '#fff' : '#e2b58f';
  ctx.beginPath();
  ctx.arc(0, -h * 0.66, h * 0.12, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = hit ? '#fff' : '#7d8794';
  ctx.beginPath();
  ctx.arc(0, -h * 0.7, h * 0.13, Math.PI, 6.2832);
  ctx.fill();
  ctx.fillRect(-h * 0.13, -h * 0.71, h * 0.26, h * 0.03);
  ctx.strokeStyle = '#4a3318';
  ctx.lineWidth = Math.max(1, h * 0.035);
  ctx.beginPath();
  ctx.moveTo(w * 0.4, -h * 0.3);
  ctx.lineTo(w * 0.78, -h * 0.78);
  ctx.stroke();
  ctx.fillStyle = hit ? '#fff' : '#b9c2cc';
  ctx.beginPath();
  ctx.moveTo(w * 0.7, -h * 0.8);
  ctx.lineTo(w * 1.02, -h * 0.72);
  ctx.lineTo(w * 0.82, -h * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
export function exDrawBoss() {
  const b = EX.bs,
    k = exK(b.y),
    sx = b.x - EX.cx,
    sy = b.y - EX.cy,
    h = 640 * k * EXCS,
    m = img.durin;
  if (sx < -600 || sx > S.VW + 600 || sy < -100 || sy > S.VH + 800) return;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath();
  ctx.ellipse(sx, sy, h * 0.3, h * 0.065, 0, 0, 6.2832);
  ctx.fill();
  ctx.save();
  ctx.translate(sx, sy + (b.st === 'charge' ? 0 : Math.abs(Math.sin(EX.t * 0.2)) * -5 * k));
  ctx.rotate(
    (b.st === 'charge' ? 0.1 * b.face : 0) +
      (b.st === 'swing' || b.st === 'slam' ? Math.sin(EX.t * 0.6) * 0.03 : 0)
  );

  if (m && m.naturalWidth) {
    const w = (h * m.naturalWidth) / m.naturalHeight;
    ctx.drawImage(
      b.hit > 0 ? fimg(m, 'brightness(2.2)') : b.stun > 0 ? fimg(m, 'saturate(.4) brightness(.8)') : m,
      -w / 2,
      -h,
      w,
      h
    );
  } else drawDwarf(h, b.face, EX.t, b.hit > 0, true);
  ctx.restore();
  if (b.sh > 0) {
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.15 * Math.sin(EX.t * 0.4) + (b.fl > 0 ? 0.25 : 0);
    ctx.fillStyle = '#6cf';
    ctx.beginPath();
    ctx.ellipse(sx, sy - h * 0.5, h * 0.4, h * 0.56, 0, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = '#cde';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  if (b.stun > 0) {
    txt('✦ ✦ ✦', sx, sy - h - 6, Math.max(14, 28 * k), '#ffe27a', 0, 1);
  }
  if (b.st === 'wind' || b.st === 'slam' || b.st === 'swing')
    txt('!', sx, sy - h - 8, Math.max(22, 54 * k), '#ff3a2a', 0, 1);
}
function exAxeBig(x, y, a, L, p, k) {
  const sz = Math.max(34, 128 * k),
    hw = Math.max(9, 24 * k),
    pl = 0.6 + 0.4 * Math.sin(EX.t * 0.7);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.lineCap = 'round';
  const g = ctx.createRadialGradient(L, 0, 0, L, 0, sz * 2.4);
  g.addColorStop(0, 'rgba(255,40,20,' + Math.min(1, (0.55 + 0.45 * p) * pl) + ')');
  g.addColorStop(1, 'rgba(255,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(L, 0, sz * 2.4, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = '#1e0503';
  ctx.lineWidth = hw * 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L, 0);
  ctx.stroke();
  ctx.strokeStyle = '#c4240f';
  ctx.lineWidth = hw;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L, 0);
  ctx.stroke();
  ctx.shadowColor = '#ff2000';
  ctx.shadowBlur = 18 + 14 * pl;
  ctx.fillStyle = Math.floor(EX.t / 5) % 2 ? '#ff1a0a' : '#ff5a2a';
  ctx.strokeStyle = '#fff0d0';
  ctx.lineWidth = Math.max(2, 4 * k);
  ctx.beginPath();
  ctx.moveTo(L - sz * 0.3, -sz * 1.1);
  ctx.quadraticCurveTo(L + sz * 1.6, 0, L - sz * 0.3, sz * 1.1);
  ctx.quadraticCurveTo(L + sz * 0.55, 0, L - sz * 0.3, -sz * 1.1);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L + sz * 0.1, -sz * 0.55);
  ctx.quadraticCurveTo(L - sz * 0.9, 0, L + sz * 0.1, sz * 0.55);
  ctx.quadraticCurveTo(L - sz * 0.35, 0, L + sz * 0.1, -sz * 0.55);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
function exAxe(x, y, a, L, al, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.lineCap = 'round';
  const sz = Math.max(16, 56 * k),
    hw = Math.max(5, 13 * k);
  ctx.globalAlpha = al * 0.4;
  ctx.strokeStyle = '#ff3a1a';
  ctx.lineWidth = hw * 2.4;
  ctx.beginPath();
  ctx.moveTo(L * 0.15, 0);
  ctx.lineTo(L, 0);
  ctx.stroke();
  ctx.globalAlpha = al;
  ctx.strokeStyle = '#7a1710';
  ctx.lineWidth = hw;
  ctx.beginPath();
  ctx.moveTo(L * 0.15, 0);
  ctx.lineTo(L, 0);
  ctx.stroke();
  ctx.fillStyle = '#ff2f1a';
  ctx.strokeStyle = '#ffc2b0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(L - sz * 0.25, -sz);
  ctx.quadraticCurveTo(L + sz * 1.4, 0, L - sz * 0.25, sz);
  ctx.quadraticCurveTo(L + sz * 0.5, 0, L - sz * 0.25, -sz);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
export function exAxes(d, sx, sy, h, k) {
  const dcx = sx,
    dcy = sy - h * 0.5;
  if (d.st === 'wind') {
    const p = 1 - d.at / 60,
      Lm = (260 * k + 30) * 0.8;
    exAxeBig(dcx, dcy, (d.aa || 0) - 0.9 - 1.1 * (1 - p), Lm * (0.75 + 0.25 * p), p, k);
  } else if (d.st === 'strike') {
    const q = 1 - d.sk / 10,
      Lm = (260 * k + 30) * 0.8,
      a0 = (d.aa || 0) - 0.9,
      a1 = a0 + 1.8 * q;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.6 * (d.sk / 10);
    ctx.strokeStyle = '#ff3a1a';
    ctx.lineWidth = Math.max(6, 22 * k);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(dcx, dcy, Lm, a0, a1);
    ctx.stroke();
    ctx.restore();
    exAxe(dcx, dcy, a1, Lm, 1, k);
  } else if (d.st === 'mine') {
    const c = ((d.mt || 0) % 30) / 30;
    if (c > 0.3 && c < 0.95) {
      const q = (c - 0.3) / 0.65,
        TD = d.dm && EX.dep && EX.dep[d.dep],
        mx = TD ? TD.x : (EXC.x * EXW) / IMW,
        my = TD ? TD.y : (EXC.y * EXW) / IMW,
        a0 = Math.atan2(my - (d.y - h * 0.5), mx - d.x);
      exAxe(dcx, dcy, a0 - 0.8 + 1.5 * q, 110 * k + 40, 0.55 + 0.35 * Math.sin(q * 3.14), k);
    }
  }
}
