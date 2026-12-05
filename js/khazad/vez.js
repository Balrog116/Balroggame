/* Khazad-dûm: věž – přehled mapy, teleport k ložisku, dopad. */
import { S } from '../zaklad/stav.js';
import { exDust } from './balrog-kresleni.js';
import { exKill, exPop, exStompArea } from './boj.js';
import { exNearest } from './cesty.js';
import { ED } from './editor.js';
import { exPl, exSfx } from './hraci.js';
import { exShake } from './kamera.js';
import { EXDN } from './loziska.js';
import { EX, EXW, IMW, exK } from './svet.js';
import { NET, netKey } from '../sit/sit.js';
import { txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx, cv } from '../zaklad/platno.js';
import { rnd, varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';

/* teleport z věže (klávesa T): hráč se přesune na věž, kamera ukáže celou mapu, hra běží dál; klik/1–9 = skok k ložisku */
export const TWFALL = 26,
  EXTWZ = [641, 1285],
  exTwZone = (x, y) => Math.hypot(x - (EXTWZ[0] * EXW) / IMW, (y - (EXTWZ[1] * EXW) / IMW) * 1.4) < 330,
  EXTWL = [-323, 757],
  TWMAX = 1200,
  TWCD = 480,
  TW = { sel: 0, mx: -1, my: -1, pts: [] };
function exTwDo(i) {
  const T = EX.dep && EX.dep[i];
  if (!T) return;
  const n = exNearest(T.x, T.y + 70) || [T.x, T.y];
  exDust(EX.x, EX.y, exK(EX.y), 12);
  EX.x = n[0];
  EX.y = n[1];
  EX.tw = 0;
  EX.twc = TWCD;
  EX.inv = Math.max(EX.inv, 70);
  EX.dT = 0;
  EX.face = 1;
  EX.fall = TWFALL;
  exSfx('dash');
}
export function exFallStep(dt) {
  if (!(EX.fall > 0)) return false;
  EX.fall -= dt;
  EX.inv = Math.max(EX.inv, 14);
  EX.fl = 0;
  EX.fon = 0;
  if (EX.fall <= 0) {
    EX.fall = 0;
    exLand();
  }
  return true;
}
/* dopad z věže: tlaková vlna s 2× větším dosahem než běžný dopad po skoku, zabije i štítonoše */
export function exLand() {
  const k = exK(EX.y),
    [a, b] = exStompArea(),
    rx = a * 2,
    ry = b * 2;
  let n = 0;
  EX.dw.forEach(d => {
    if (d.dead) return;
    const u = (d.x - EX.x) / rx,
      v = (d.y - EX.y) / ry;
    if (u * u + v * v <= 1) {
      d.sh = false;
      d.hit = 8;
      exKill(d);
      n++;
    }
  });
  EX.sl.push({ x: EX.x, y: EX.y, t: 0, R: rx, q: rx / ry });
  for (let i = 0; i < 46; i++) {
    const t = (i / 46) * 6.2832;
    EX.pt.push({
      x: EX.x + Math.cos(t) * rx * 0.25,
      y: EX.y + Math.sin(t) * ry * 0.25,
      vx: Math.cos(t) * rnd(5, 12),
      vy: Math.sin(t) * rnd(2, 5),
      l: 26,
      m: 26,
      s: rnd(12, 22) * k,
      c: n ? '255,170,60' : '170,150,120'
    });
  }
  exDust(EX.x, EX.y, k, 26);
  exShake(20, EX.cur);
  try {
    sfx.stomp ? sfx.stomp() : sfx.boom && sfx.boom();
  } catch (e) {
    varuj('khazad/vez', e);
  }
  if (n >= 3) exPop(EX.x, EX.y - 420 * k, 'DOPAD  ×' + n, '#ffd23a', 32);
  if (NET.on && NET.host) NET.ev.push(['xs', Math.round(EX.x), Math.round(EX.y), n ? 1 : 0]);
}
export function exTwStep(I, pv, dt) {
  const t = !!I.tw,
    e = t && !pv.tw;
  pv.tw = t;
  if (!EX.tw) {
    if (e && !EX.dead && !EX.out && EX.dT <= 0 && !(EX.np > 1 && !NET.on) && exTwZone(EX.x, EX.y)) {
      if (EX.twc > 0) {
        exPop(EX.x, EX.y - 300 * exK(EX.y), 'Teleport za ' + Math.ceil(EX.twc / 60) + ' s', '#9cf', 24);
        return false;
      }
      EX.tw = 1;
      EX.twt = TWMAX;
      EX.tox = EX.x;
      EX.toy = EX.y;
      EX.fl = 0;
      exDust(EX.x, EX.y, exK(EX.y), 16);
      EX.x = (EXTWL[0] * EXW) / IMW;
      EX.y = (EXTWL[1] * EXW) / IMW;
      EX.face = 1;
      exSfx('dash');
    }
    return false;
  }
  EX.inv = Math.max(EX.inv, 8);
  EX.fl = 0;
  EX.fon = 0;
  const sel = I.ts | 0;
  if (sel > 0 && sel <= (EX.dep || []).length) {
    exTwDo(sel - 1);
  } else if (e) {
    EX.x = EX.tox;
    EX.y = EX.toy;
    EX.tw = 0;
    EX.inv = Math.max(EX.inv, 30);
    exDust(EX.x, EX.y, exK(EX.y), 16);
    exSfx('dash');
  }
  return true;
}
export function exDrawTw() {
  const p = exPl(EX.view | 0) || EX;
  TW.pts = [];
  if (S.paused) return;
  if (!p.tw) {
    if (!p.out && !p.dead && !(EX.np > 1 && !NET.on) && exTwZone(p.x, p.y)) {
      const zx = ((EXTWZ[0] * EXW) / IMW - EX.cx) * S.EXZ,
        zy = ((EXTWZ[1] * EXW) / IMW - EX.cy) * S.EXZ,
        pu = 0.5 + 0.5 * Math.sin(EX.t * 0.12),
        rr = 330 * S.EXZ;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(zx, zy, rr * 0.1, zx, zy, rr);
      g.addColorStop(0, 'rgba(120,200,255,' + (0.25 + 0.2 * pu) + ')');
      g.addColorStop(1, 'rgba(60,120,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(zx, zy, rr, rr / 1.4, 0, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = 'rgba(170,225,255,' + (0.55 + 0.4 * pu) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(zx, zy, rr * 0.8, (rr * 0.8) / 1.4, 0, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.textAlign = 'center';
      txt(
        p.twc > 0 ? 'Věž za ' + Math.ceil(p.twc / 60) + ' s' : 'T',
        zx,
        zy + (14 * S.EXZ) / 0.56,
        Math.round((70 * S.EXZ) / 0.56),
        p.twc > 0 ? '#9aa' : '#e6f6ff',
        0,
        1
      );
      if (!(p.twc > 0))
        txt('věž', zx, zy + (58 * S.EXZ) / 0.56, Math.round((30 * S.EXZ) / 0.56), '#bfe6ff', 0, 1);
      ctx.restore();
    }
    return;
  }
  ctx.save();
  ctx.textAlign = 'center';
  (EX.dep || []).forEach((T, i) => {
    const sx = (T.x - EX.cx) * S.EXZ,
      sy = (T.y - EX.cy) * S.EXZ - 70 * exK(T.y) * S.EXZ * 1.4;
    let n = 0;
    EX.dw.forEach(d => {
      if (Math.hypot(d.x - T.x, (d.y - T.y) * 1.4) < EXDN) n++;
    });
    const hv = Math.hypot(TW.mx - sx, TW.my - sy) < 18,
      r = hv ? 17 : 14;
    TW.pts.push({ i, x: sx, y: sy, r });
    ctx.fillStyle = T.st === 'mined' ? '#555' : T.st === 'fort' ? '#ff8a1f' : '#2a7bd8';
    ctx.strokeStyle = hv ? '#fff' : '#e9f4ff';
    ctx.lineWidth = hv ? 3 : 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    txt(String(i + 1), sx, sy + 6, 17, '#fff', 0, 1);
    if (n > 0) txt('×' + n, sx, sy + r + 13, 12, '#ff6a4a', 0, 1);
  });
  txt('VĚŽ  –  klikni na ložisko nebo stiskni číslo  ·  T = zpět', W / 2, 104, 26, '#bfe6ff', 0, 1);
  ctx.restore();
}
export function twClick(e) {
  const p = exPl(EX.view | 0) || EX;
  if (!p.tw) return false;
  const [px, py] = cpos(e);
  for (const q of TW.pts)
    if (Math.hypot(px - q.x, py - q.y) < q.r + 10) {
      if (NET.on && !NET.host) netKey('p', [q.i, 0]);
      else TW.sel = q.i + 1;
      return true;
    }
  return true;
}
cv.addEventListener('pointermove', e => {
  const [px, py] = cpos(e);
  TW.mx = px;
  TW.my = py;
});
window.addEventListener('keydown', e => {
  if (!EX.on || ED.on || e.repeat || S.paused) return;
  if (e.target && ['nick', 'pin'].includes(e.target.id)) return;
  const g = NET.on && !NET.host,
    p = exPl(g ? NET.me : EX.view | 0) || EX;
  if (g) {
    if (e.code === 'KeyT' && (p.tw || exTwZone(p.x, p.y))) netKey('t');
    else if (/^Digit[1-9]$/.test(e.code) && p.tw) netKey('p', [+e.code[5] - 1, 0]);
    return;
  }
  if (/^Digit[1-9]$/.test(e.code) && p.tw) TW.sel = +e.code[5];
});
