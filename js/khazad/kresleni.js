/* Khazad-dûm: kreslení trpaslíků, bosse a celé scény. */
import { S } from '../zaklad/stav.js';
import { exLayers, exMesh, exMeshWhip, exPose } from './balrog-kresleni.js';
import { exDrawGh } from './boj.js';
import { exTel } from './durin.js';
import { EXZI } from './kamera.js';
import { ED, edWorld } from './editor.js';
import { exAs, exName, exPl } from './hraci.js';
import { exTeamHud } from './hud.js';
import { EXWC, exLk, exMult, exSc } from './khazad.js';
import { exDrawDep } from './loziska.js';
import { EXS, exDraw } from './mapa.js';
import { XBC, exDrawAr } from './strelci.js';
import { EX, exBV, EXC, EXCS, EXH0, EXW, IMW, exBF, exK } from './svet.js';
import { TWFALL, exDrawTw } from './vez.js';
import { EXKQ, exWN, exWd } from './vlny.js';
import { exDrawCart } from './voziky.js';
import { fireTxt } from '../moria/kresleni.js';
import { DCDV, SHRCD } from '../moria/schopnosti.js';
import { NET } from '../sit/sit.js';
import { dropZaKolo, kresliDropy } from '../ucet/predmety.js';
import { rekord } from '../zaklad/souhrn.js';
import { skin } from '../ucet/skiny.js';
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { di, fimg, img, logoTxt, popDraw, q8, scaled, txt } from '../zaklad/grafika.js';
import { asP, pcol } from '../zaklad/hraci.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';

function exDI(d) {
  return d.xb && img.crossbow && img.crossbow.naturalWidth
    ? img.crossbow
    : d.sh && img.trps && img.trps.naturalWidth
      ? img.trps
      : img.trp;
}
function exDrawDy() {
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
function exDrawBm() {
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
function exCas(t) {
  const sec = Math.floor(t / 60);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function exDrawPops() {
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
function drawDwarf(h, f, t, hit, moving) {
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
function exDrawBoss() {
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
function exAxes(d, sx, sy, h, k) {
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
export function drawEx() {
  if (!EX.on) return;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, S.H);
  const bg = img.khaz,
    b3 = img.khaz3;
  ctx.save();
  if (EX.shk > 0) ctx.translate(rnd(-1, 1) * EX.shk * 0.7, rnd(-1, 1) * EX.shk * 0.7);
  ctx.scale(S.EXZ, S.EXZ);
  if (b3 && b3.naturalWidth === 3840) {
    ctx.drawImage(
      b3,
      1084 + (EX.cx * 1672) / EXW,
      609 + (EX.cy * 941) / EXH0,
      (S.VW * 1672) / EXW,
      (S.VH * 941) / EXH0,
      0,
      0,
      S.VW,
      S.VH
    );
  } else if (bg && bg.naturalWidth) {
    const q = bg.naturalWidth / EXW,
      x0 = Math.max(0, EX.cx),
      y0 = Math.max(0, EX.cy),
      x1 = Math.min(EXW, EX.cx + S.VW),
      y1 = Math.min(EXH0, EX.cy + S.VH);
    ctx.drawImage(bg, x0 * q, y0 * q, (x1 - x0) * q, (y1 - y0) * q, x0 - EX.cx, y0 - EX.cy, x1 - x0, y1 - y0);
    const E = 180;
    [
      [0, 0, E, 0, -EX.cx, 0, E, S.VH, EX.cx < 0],
      [EXW, 0, EXW - E, 0, EXW - EX.cx - E, 0, E, S.VH, EX.cx + S.VW > EXW],
      [0, 0, 0, E, 0, -EX.cy, S.VW, E, EX.cy < 0],
      [0, EXH0, 0, EXH0 - E, 0, EXH0 - EX.cy - E, S.VW, E, EX.cy + S.VH > EXH0]
    ].forEach(z => {
      if (!z[8]) return;
      const g = ctx.createLinearGradient(z[0] - EX.cx, z[1] - EX.cy, z[2] - EX.cx, z[3] - EX.cy);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(z[4], z[5], z[6], z[7]);
    });
  }
  if (ED.on) edWorld();
  else if (EX.dbg) {
    const s = EXW / IMW;
    ctx.save();
    ctx.translate(-EX.cx, -EX.cy);
    exDraw(ctx, EXW / IMW, 'rgba(0,255,0,.28)');
    ctx.fillStyle = '#f22';
    EXS.forEach(q => {
      ctx.beginPath();
      ctx.arc(q[0] * s, q[1] * s, 18, 0, 6.2832);
      ctx.fill();
    });
    ctx.restore();
  }
  exTel();
  exDrawDep();
  exDrawCart();
  exDrawGh();
  exDrawAr();
  const L = [];
  EX.dw.forEach(d => L.push({ y: d.y, d }));
  if (EX.bs && EX.bs.hp > 0) L.push({ y: EX.bs.y, B: 1 });
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (!p) continue;
    if (!p.out) L.push({ y: p.y, pi: i });
    else if (!p.gone && p.deadT > 0) L.push({ y: p.y, ci: i });
  }
  L.sort((a, b) => a.y - b.y);
  L.forEach(e => {
    if (e.B) exDrawBoss();
    else if (e.d) {
      const d = e.d,
        k = exK(d.y),
        sx = d.x - EX.cx,
        sy = d.y - EX.cy;
      if (sx < -300 || sx > S.VW + 300 || sy < -100 || sy > S.VH + 500) return;
      const h = 340 * k * (d.sh ? 1.08 : 1) * exBF(d.y);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, h * 0.3, h * 0.06, 0, 0, 6.2832);
      ctx.fill();
      const ph = EX.t * 0.25 + d.ph * 10,
        sg = d.f > 0 ? 1 : -1;
      let hop = 0,
        lean = 0,
        stx = 1,
        sty = 1;
      if (d.st === 'mine') {
        const c = ((d.mt || 0) % 30) / 30;
        lean =
          c < 0.55
            ? 0.05 - 0.23 * Math.sin((c / 0.55) * 1.5708)
            : c < 0.7
              ? -0.18
              : c < 0.85
                ? -0.18 + 0.48 * ((c - 0.7) / 0.15)
                : 0.3 - 0.25 * ((c - 0.85) / 0.15);
        sty = c < 0.55 ? 1 + 0.05 * c : 1;
      } else if (d.st === 'alert') {
        hop = -Math.sin((1 - d.al / 24) * 3.1416) * 16 * k;
      } else if (d.st === 'wind') {
        const q = 1 - d.at / 60;
        lean = -0.08 - 0.22 * q + Math.sin(EX.t * 1.2) * 0.02 * q;
        sty = 1 + 0.08 * q;
        hop = -q * 5 * k;
      } else if (d.st === 'strike') {
        lean = 0.38;
        sty = 0.94;
        stx = 1.08;
      } else if (d.st === 'xchg') {
        lean = -0.07;
        sty = 1.03;
        hop = -Math.sin(EX.t * 0.9) * 2 * k;
      } else {
        hop = -Math.abs(Math.sin(ph)) * 5 * k;
        lean = Math.sin(ph) * 0.05;
      }
      ctx.save();
      ctx.translate(sx, sy + hop);
      ctx.rotate(lean * sg);
      ctx.scale(stx, sty);
      const m = exDI(d);
      if (m && m.naturalWidth) {
        const w = (h * m.naturalWidth) / m.naturalHeight;
        if (d.sh || d.xb ? d.f < 0 : d.f > 0) ctx.scale(-1, 1);
        ctx.drawImage(
          scaled(
            d.hit > 0
              ? fimg(m, 'brightness(2.2)')
              : d.st === 'wind' && Math.floor(EX.t / 4) % 2
                ? fimg(m, 'sepia(1) saturate(5) hue-rotate(-35deg) brightness(1.1)')
                : m,
            q8(w * S.EXZ),
            q8(h * S.EXZ)
          ),
          -w / 2,
          -h,
          w,
          h
        );
      } else drawDwarf(h, d.f, EX.t + d.ph * 10, d.hit > 0, true);
      ctx.restore();
      exAxes(d, sx, sy, h, k);
      if (d.st === 'xchg') {
        const p = 1 - Math.max(0, d.xc || 0) / XBC,
          g = ctx.createRadialGradient(sx, sy - h * 0.78, 2, sx, sy - h * 0.78, (30 + 80 * p) * k * 1.6);
        g.addColorStop(0, 'rgba(255,230,200,' + (0.5 + 0.4 * p) + ')');
        g.addColorStop(0.35, 'rgba(255,50,30,' + (0.55 * p + 0.15) + ')');
        g.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy - h * 0.78, (30 + 80 * p) * k * 1.6, 0, 6.2832);
        ctx.fill();
        ctx.restore();
        txt('!', sx, sy - h - 6, Math.max(18, 40 * k), '#ff2a1a', 0, 1);
      } else if (d.st === 'wind') txt('!', sx, sy - h - 6, Math.max(18, 40 * k), '#ff3a2a', 0, 1);
      else if (d.st === 'alert') txt('!', sx, sy - h - 6, Math.max(16, 34 * k), '#ffd23a', 0, 1);
    } else if (e.ci != null)
      exAs(e.ci, () => {
        const k = exK(EX.y),
          sk = skin(),
          h = 600 * k * exBF(EX.y) * exBV(EX.y),
          w = h,
          sx = EX.x - EX.cx,
          sy = EX.y - EX.cy,
          f = Math.max(0, EX.deadT / 300);
        ctx.save();
        ctx.globalAlpha = 0.32 + 0.08 * Math.sin(EX.t * 0.25);
        ctx.translate(sx, sy);
        if (EX.face < 0) ctx.scale(-1, 1);
        di(fimg(img[sk.im], sk.flt), -w / 2, -h * 0.92, w, h);
        ctx.restore();
        ctx.save();
        ctx.lineWidth = 8 / S.EXZ;
        ctx.strokeStyle = f > 0.34 ? '#6cf' : '#f55';
        ctx.beginPath();
        ctx.arc(sx, sy - h * 0.45, w * 0.42, -Math.PI / 2, -Math.PI / 2 + 6.2832 * f);
        ctx.stroke();
        ctx.restore();
        txt((EX.deadT / 60).toFixed(1), sx, sy - h * 0.45 + 12 / S.EXZ, 36 / S.EXZ, '#fff', 'center', 1);
        txt('Postav se na něj a použij oheň = oživit', sx, sy - h * 1.02, 20 / S.EXZ, '#bfe9ff', 'center', 1);
      });
    else
      exAs(e.pi, () => {
        const k = exK(EX.y),
          sk = skin(),
          sc = exSc(),
          h = 600 * k * sc * exBF(EX.y) * exBV(EX.y),
          w = h,
          sx = EX.x - EX.cx,
          sy = EX.y - EX.cy,
          PO = exPose(k),
          bob = PO.by,
          lift =
            (EX.dT > 0 ? Math.sin((EX.dT / 16) * Math.PI) * 100 * k : 0) +
            (EX.fall > 0 ? Math.pow(EX.fall / TWFALL, 1.5) * 1400 * k : 0);
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, w * 0.34, h * 0.07, 0, 0, 6.2832);
        ctx.fill();
        ctx.save();
        if (EX.ghost > 0) ctx.globalAlpha = 0.5 + 0.15 * Math.sin(EX.t * 0.3);
        else if (EX.inv > 0 && Math.floor(EX.t / 4) % 2) ctx.globalAlpha = 0.45;
        ctx.translate(sx, sy - lift + bob);
        if (EX.face < 0) ctx.scale(-1, 1);
        ctx.translate(PO.ox * w, PO.oy * h);
        ctx.rotate(PO.rot);
        ctx.scale(PO.sx, PO.sy);
        const LY = exLayers(sk),
          bim = scaled(LY ? LY[0] : fimg(img[sk.im], sk.flt), q8(w * S.EXZ), q8(h * S.EXZ)),
          MP = exMesh(bim, w, h, PO, sk),
          // svítící enchanty nasazených křídel / biče (jen vlastní Balrog hráče s účtem)
          aury = S.LQ || NET.on || S.coop ? [] : auryVybaveni(sk),
          R = { x: -w / 2, y: -h * 0.92, w, h },
          tl = w / 430;
        // záře za Balrogem (bič se ve vrstvách švihá → jen plameny přes síť)
        for (const [en, vr, typ] of aury)
          if (!(LY && typ === 'bic')) auraNaBalrogovi(ctx, vr, R, en, false, { bic: typ === 'bic' });
        MP.draw();
        let WM = null;
        if (LY) {
          WM = exMeshWhip(scaled(LY[1], q8(w * S.EXZ), q8(h * S.EXZ)), w, h, PO, sk);
          WM.draw();
          // aktivní bič svítí ohněm: sytě oranžový prosvit a žhnutí celé vrstvy biče
          if (EX.wh > 0 && !S.LQ) {
            const pl = 0.5 + 0.2 * Math.sin(EX.t * 0.55);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = pl * 0.8; // jediné přikreslení bez shadowBlur (rozmazání každého trojúhelníku sítě hru zasekávalo)
            WM.draw();
            ctx.restore();
          }
          if (PO.wph >= 0 && PO.wph < 0.3 && !S.LQ) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55 * (1 - PO.wph / 0.3);
            WM.draw();
            ctx.restore();
          }
        }
        for (const [en, vr, typ] of aury) {
          const bic = WM && typ === 'bic';
          auraNaBalrogovi(ctx, vr, R, en, true, {
            pt: bic ? WM.ptT : MP.pt, // body vrstvy i s máváním křídel / švihem biče
            sil: bic ? () => {} : undefined, // nádech křídel celým obrázkem (síť by s průhledností dělala mřížku)
            bic: typ === 'bic',
            n: bic ? 26 : 30,
            tl
          });
        }
        if (sk.halo && sk.eyes && sk.mouth) {
          ctx.globalCompositeOperation = 'lighter';
          const t = EX.t,
            gl = (fx, fy, r, col, a) => {
              r *= w / 300;
              const q = MP.pt(fx, fy),
                x = q[0],
                y = q[1],
                gr = ctx.createRadialGradient(x, y, 0, x, y, r);
              gr.addColorStop(0, col.replace('A', a));
              gr.addColorStop(1, col.replace('A', 0));
              ctx.fillStyle = gr;
              ctx.beginPath();
              ctx.arc(x, y, r, 0, 6.28);
              ctx.fill();
            };
          gl(
            sk.halo[0],
            sk.halo[1],
            (70 + Math.sin(t * 0.21) * 8) * (1 + 0.5 * PO.fb),
            sk.c1,
            0.32 + Math.sin(t * 0.33) * 0.08 + 0.2 * PO.fb
          );
          const pe = 0.55 + Math.sin(t * 0.12) * 0.25;
          gl(sk.eyes[0][0], sk.eyes[0][1], 13, sk.c2, pe);
          gl(sk.eyes[1][0], sk.eyes[1][1], 13, sk.c2, pe);
          const rd =
            EX.fl > 0
              ? 1
              : EX.flC <= 0
                ? 0.35 + Math.sin(t * 0.15) * 0.15
                : 0.12 * (1 - EX.flC / (EX.flT || S.FCD));
          gl(sk.mouth[0], sk.mouth[1], 26 + (EX.fl > 0 ? 22 : 0), sk.c3, Math.min(1, Math.max(0, rd)));
          if (EX.hfl > 0) {
            ctx.globalAlpha = Math.min(1, EX.hfl / 14) * 0.7;
            MP.draw();
          }
        }
        ctx.restore();
        if (EX.np > 1) {
          ctx.save();
          ctx.strokeStyle = pcol(EX.cur);
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(sx, sy, w * 0.38, h * 0.09, 0, 0, 6.2832);
          ctx.stroke();
          ctx.restore();
          txt(exName(EX.cur), sx, sy - lift + bob - h * 0.97, 20 / S.EXZ, pcol(EX.cur), 0, 1);
        }
        EX.rings.forEach(r => {
          if (r.t < 0) return;
          const f = r.t / 22,
            R = 170 * (0.5 + 0.5 * k) * 2.1 * 1.5 * (0.15 + 0.85 * Math.sqrt(f)),
            ry = sy - 100 * k,
            al = (1 - f) * (r.w || 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = al * 0.45;
          ctx.strokeStyle = '#ff7a22';
          ctx.lineWidth = (22 * k + 8) * (1 - f * 0.5);
          ctx.beginPath();
          ctx.ellipse(sx, ry, R, R * 0.5, 0, 0, 6.2832);
          ctx.stroke();
          ctx.globalAlpha = Math.min(1, al * 1.1);
          ctx.strokeStyle = '#ffe69a';
          ctx.lineWidth = (7 * k + 2.5) * (1 - f * 0.6);
          ctx.beginPath();
          ctx.ellipse(sx, ry, R, R * 0.5, 0, 0, 6.2832);
          ctx.stroke();
          ctx.restore();
        });
      });
  });
  exDrawDy();
  exDrawBm();
  kresliDropy('khazad', d => {
    const k = exK(d.y);
    return [d.x - EX.cx, d.y - EX.cy - 50 * k, 170 * k + 30];
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  EX.pt.forEach((p, pi) => {
    if (S.LQ && pi & 1 && !p.fi) return;
    const a = Math.max(0, p.l / p.m);
    ctx.fillStyle = 'rgba(' + p.c + ',' + (p.fi ? Math.min(0.85, 0.3 + 0.7 * a) : a * 0.8).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(p.x - EX.cx, p.y - EX.cy, p.s * (p.fi ? 0.75 + 0.25 * a : 0.4 + 0.6 * a), 0, 6.2832);
    ctx.fill();
  });
  ctx.restore();
  ctx.restore();
  exDrawPops();
  const g = ctx.createRadialGradient(W / 2, S.H / 2, S.H * 0.45, W / 2, S.H / 2, S.H * 1.0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, S.H);
  const LM = EX.np > 1 && !NET.on;
  if (EX.np > 1) exTeamHud(LM);
  if (!LM) {
    txt(
      EX.out
        ? EX.gone
          ? 'Jsi mimo hru'
          : 'Padl jsi – kamarád tě může oživit (' + (EX.deadT / 60).toFixed(1) + ' s)'
        : '♥'.repeat(Math.max(0, Math.min(7, EX.hp))),
      16,
      36,
      EX.out ? 22 : 28,
      '#f33',
      'left',
      1
    );
    txt('Trpaslíci: ' + EX.sc + '   Skóre: ' + (EX.pts || 0), 16, 66, 22, '#ffd9a0', 'left', 1);
  }
  if (!LM && EX.cb > 0) {
    const m = exMult();
    if (m >= 11)
      fireTxt('Combo ' + EX.cb + '   ×' + m, 16, 98, 28 * (1 + (EX.cbp || 0) / 40), 1, EX.t, 'left', true);
    else
      txt(
        'Combo ' + EX.cb + '   ×' + m,
        16,
        96,
        24 * (1 + (EX.cbp || 0) / 40),
        m > 1 ? '#ffd23a' : '#fff',
        'left',
        1
      );
    ctx.fillStyle = '#0008';
    ctx.fillRect(16, 104, 170, 8);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(16, 104, 170 * (m >= 11 ? 1 : (EX.cb % 5) / 5), 8);
    const ct = Math.max(0, 1 - (EX.cbt || 0) / 300);
    ctx.fillStyle = ct < 0.3 ? '#ff4a3a' : '#ffd9a0';
    ctx.fillRect(16, 115, 170 * ct, 4);
  }
  {
    const bw = 460,
      bx = W / 2 - bw / 2,
      by = 14,
      p = Math.max(0, EX.mit / EXC.max),
      g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#2a6cff');
    g.addColorStop(1, '#8fe6ff');
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(bx - 3, by - 3, bw + 6, 30);
    ctx.fillStyle = p < 0.25 && Math.floor(EX.t / 10) % 2 ? '#ff4a3a' : g;
    ctx.fillRect(bx, by, bw * p, 24);
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 24);
    txt('MITHRIL  ' + Math.ceil(p * 100) + ' %', W / 2, by + 18, 17, '#fff', 0, 1);
    {
      // lišta vln jako v Morii: „Vlna N (zabito/potřeba)“ a ukazatel postupu; vlna 11 = Durin
      const wd = exWd(),
        need = 10 * wd,
        have = Math.max(0, Math.min(need, (EX.wk | 0) - EXKQ(wd - 1))),
        dur = EX.wave >= 11;
      if (EX.wdPrev == null) EX.wdPrev = wd;
      if (wd !== EX.wdPrev) {
        if (wd === 10 && EX.wdPrev < 10 && !dur) EX.bn = 170;
        EX.wdPrev = wd;
      }
      logoTxt(
        EX.epi
          ? 'Přežij!   ' + exCas(EX.epiT)
          : dur
            ? 'Vlna 11 – Durin'
            : 'Vlna ' + wd + '  (' + have + '/' + need + ')',
        W / 2,
        60,
        20,
        EX.epi || dur ? '#ff8a4a' : '#ffd9a0',
        0,
        1
      );
      if (!EX.epi && !dur) {
        const pw = 260,
          px = W / 2 - pw / 2;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(px, 68, pw, 12);
        ctx.fillStyle = '#ff7a00';
        ctx.fillRect(px, 68, pw * (have / need), 12);
      }
    }
    const b = EX.bs;
    if (b && b.hp > 0) {
      const w2 = 520,
        x2 = W / 2 - w2 / 2,
        y2 = 80;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(x2 - 3, y2 - 3, w2 + 6, 26);
      ctx.fillStyle = b.sh > 0 ? '#7fb8ff' : '#d93a2a';
      ctx.fillRect(x2, y2, (w2 * b.hp) / b.mx, 20);
      ctx.strokeStyle = '#e9c46a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x2, y2, w2, 20);
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.lineWidth = 2;
      for (let i = 1; i < b.mx; i++) {
        ctx.beginPath();
        ctx.moveTo(x2 + (w2 * i) / b.mx, y2);
        ctx.lineTo(x2 + (w2 * i) / b.mx, y2 + 20);
        ctx.stroke();
      }
      txt('DURIN – Král pod horou' + (b.sh > 0 ? '  (štít!)' : ''), W / 2, y2 + 16, 15, '#fff', 0, 1);
    }
    if (EX.bn > 0) {
      EX.bn--;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, EX.bn / 40, (170 - EX.bn) / 30));
      logoTxt('Vlna 10', W / 2, S.H * 0.34, 76, '#ffcf5a', 0, 1);
      ctx.restore();
    }
    if (EX.wst === 'intro' && EX.wave >= 11) {
      const a = Math.max(0, Math.min(1, EX.wt / 40, (170 - EX.wt) / 30));
      ctx.save();
      ctx.globalAlpha = a;
      logoTxt('Vlna 11 – Durin', W / 2, S.H * 0.34, 76, '#ffcf5a', 0, 1);
      logoTxt('Durin se objevil!', W / 2, S.H * 0.34 + 42, 26, '#fff', 0, 1);
      ctx.restore();
    } else if (EX.wst === 'break') {
      const a = Math.min(1, EX.wt / 30, (230 - EX.wt) / 30);
      ctx.save();
      ctx.globalAlpha = a;
      logoTxt(
        exWN(EX.wave) + ' zvládnuty   ♥ +1' + (EX.mitH ? '   ·   mithril +' + EX.mitH + ' %' : ''),
        W / 2,
        S.H * 0.34,
        40,
        '#9fe08a',
        0,
        1
      );
      ctx.restore();
    }
    if (EX.tut && EX.zi > EXZI) {
      const TL = [
          'Uprostřed stojí velký krystal mithrilu – má životy, braň ho!',
          'Po mapě jsou menší ložiska, i ta musíš bránit před trpaslíky.',
          'Odolej 10 vlnám trpaslíků.',
          'Pohyb: šipky / WASD, mezerník = oheň, po 10. vlně přijde král Durin VI.'
        ],
        el = EX.zt - EX.zi,
        al = Math.min(1, el / 30, (EX.zi - EXZI) / 30);
      ctx.save();
      ctx.globalAlpha = Math.max(0, al);
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(W / 2 - 400, S.H * 0.12, 800, 56 + TL.length * 38);
      logoTxt('Jak hrát', W / 2, S.H * 0.12 + 44, 38, '#ff8a4a', 0, 1);
      TL.forEach((t, i) => txt(t, W / 2, S.H * 0.12 + 88 + i * 38, 22, '#fff', 0, 1));
      ctx.restore();
    }
    if (EX.msg) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, EX.msg.t / 25);
      logoTxt(EX.msg.s, W / 2, S.H * 0.5, 46, '#ff8a4a', 0, 1);
      ctx.restore();
    }
    if (EX.epi && EX.ban > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, EX.ban / 40, (520 - EX.ban) / 30);
      logoTxt('Získal jsi Durinův prsten moci!', W / 2, S.H * 0.3, 54, '#ffd35a', 0, 1);
      logoTxt('Můžeš nyní obnovit Moriu.', W / 2, S.H * 0.3 + 44, 30, '#fff', 0, 1);
      logoTxt(
        'Trpaslíci ale jdou dál – vydrž, jak dlouho to půjde!',
        W / 2,
        S.H * 0.3 + 84,
        24,
        '#ffd9a0',
        0,
        1
      );
      ctx.restore();
    }
  }
  exDrawTw();
  const B = asP(EX.view | 0, () => [
    ['Oheň (Mezerník)', EX.fl > 0 ? EX.fl / S.KFD : -1, EX.flC, EX.flT || S.FCD, 0],
    ['Bič (E)', EX.wh > 0 ? EX.wh / S.EXWT : -1, EX.whC, EXWC(), exLk('bic')],
    ['Zmenšení (Q)', EX.sh > 0 ? EX.sh / S.SHR_T : -1, EX.shC, SHRCD(), exLk('mensi')],
    ['Skok (Shift)', EX.dT > 0 ? EX.dT / 16 : -1, EX.dC, DCDV(), exLk('dash')]
  ]);
  if (!touch && !(EX.np > 1 && !NET.on))
    B.forEach((b, i) => {
      const x = 16,
        y = S.H - 30 - i * 26,
        r = b[1] >= 0 ? b[1] : 1 - Math.max(0, Math.min(1, b[2] / b[3]));
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(x, y, 190, 20);
      ctx.fillStyle = b[4] ? '#444' : b[1] >= 0 ? '#ffd23a' : r >= 1 ? '#ff9a2e' : '#7a5530';
      ctx.fillRect(x, y, 190 * (b[4] ? 1 : r), 20);
      txt(
        b[0] + (b[4] ? ' – zamčeno (obchod)' : ''),
        x + 95,
        y + 16,
        b[4] ? 13 : 15,
        b[4] ? '#999' : b[1] >= 0 ? '#1a0d05' : '#fff'
      );
    });
  if (!touch && EX.np < 2)
    txt('WASD / šipky = pohyb   Esc = pauza', W - 16, S.H - 14, 16, '#bbb', 'right', 1);
  if (EX.dead || EX.win) {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(0, 0, W, S.H);
    if (EX.win) {
      logoTxt('Vítězství!', W / 2, S.H / 2 - 30, 70, '#ffd35a', 0, 1);
      txt(
        'Durin padl a mithril je zachráněn  (zbývá ' + Math.ceil((EX.mit / EXC.max) * 100) + ' %)',
        W / 2,
        S.H / 2 + 20,
        26,
        '#fff',
        0,
        1
      );
      txt(
        (EX.np > 1
          ? ''
          : 'Skóre: ' +
            (EX.pts || 0) +
            '   –   Rekord: ' +
            rekord('khazad', EX.pts || 0) +
            '   –   zabito trpaslíků: ' +
            EX.sc +
            '   –   ') +
          (touch ? 'Ťukni = zpět na mapu' : 'Enter / mezerník = znovu, Esc = zpět'),
        W / 2,
        S.H / 2 + 60,
        24,
        '#ffd9a0',
        0,
        1
      );
      txt(EX.tok || (S.acct ? '' : 'Přihlas se, ať se skóre uloží do žebříčku'), W / 2, S.H / 2 + 100, 24, '#ffd23a', 0, 1);
      txt('Drop: ' + dropZaKolo(), W / 2, S.H / 2 + 134, 24, '#ffd23a', 0, 1);
    } else {
      logoTxt(
        EX.why === 'mit' ? 'Mithril je vytěžen' : EX.np > 1 ? 'Padli jste' : 'Padl jsi',
        W / 2,
        S.H / 2 - 20,
        64,
        '#ff6a2e',
        0,
        1
      );
      txt(
        EX.np > 1
          ? EX.why === 'mit'
            ? 'Trpaslíci ložisko vyplenili'
            : EX.epi
              ? 'Po Durinovi jste vydrželi ' + exCas(EX.epiT)
              : 'Dosáhli jste vlny ' + EX.wave
          : (EX.why === 'mit'
              ? 'Trpaslíci ložisko vyplenili'
              : EX.epi
                ? 'Po Durinovi jsi vydržel ' + exCas(EX.epiT)
                : 'Dosáhl jsi vlny ' + EX.wave) +
              '   –   zabito: ' +
              EX.sc +
              '   –   skóre: ' +
              (EX.pts || 0) +
              '   –   rekord: ' +
              rekord('khazad', EX.pts || 0),
        W / 2,
        S.H / 2 + 26,
        26,
        '#fff',
        0,
        1
      );
      txt(
        EX.gst
          ? touch
            ? 'Ťukni = konec'
            : 'Esc = konec (hostitel může hrát znovu)'
          : touch
            ? 'Ťukni vlevo = znovu, vpravo = zpět na mapu'
            : 'Enter / mezerník = znovu, Esc = zpět',
        W / 2,
        S.H / 2 + 64,
        24,
        '#ffd9a0',
        0,
        1
      );
      txt(
        EX.tok || (S.acct ? '' : 'Přihlas se, ať se skóre uloží do žebříčku'),
        W / 2,
        S.H / 2 + 104,
        22,
        '#ffd23a',
        0,
        1
      );
      txt('Drop: ' + dropZaKolo(), W / 2, S.H / 2 + 138, 22, '#ffd23a', 0, 1);
    }
    if (EX.np > 1)
      for (let i = 0; i < EX.np; i++) {
        const p = exPl(i);
        txt(
          exName(i) + ':   skóre ' + (p.pts | 0) + '   ·   trpaslíci ' + (p.sc | 0),
          W / 2,
          S.H / 2 + 180 + i * 32,
          24,
          pcol(i),
          0,
          1
        );
      }
  }
  ctx.restore();
}
