/* Khazad-dûm: zranění, zabíjení, skóre, dupnutí, efekty. */
import { S } from '../zaklad/stav.js';
import { exChkOut, exPl, exSfx } from './hraci.js';
import { exShake } from './kamera.js';
import { exLoseCombo, exMult, exSc } from './khazad.js';
import { exNearest, exWalkS } from './cesty.js';
import { EX, exBV, exBF, exK } from './svet.js';
import { NET } from '../sit/sit.js';
import { zkusDrop } from '../ucet/predmety.js';
import { skin } from '../ucet/skiny.js';
import { di, fimg, img } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { rnd, varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';
import { vibruj } from '../zaklad/telefon.js';

export function exHurt() {
  if (EX.inv > 0 || EX.dead || EX.out || EX.dT > 0) return;
  // Obrana: šance vykrýt zásah a o život nepřijít
  if (Math.random() < S.UP.obrana * 0.01) {
    EX.inv = 60;
    exPop(EX.x, EX.y - 560 * exK(EX.y), 'Vykryto!', '#6cf', 26);
    return;
  }
  exLoseCombo();
  EX.hp--;
  vibruj(EX.hp > 0 ? 90 : [120, 60, 220]);
  EX.inv = 80;
  EX.hfl = 14;
  exSfx('hit');
  exHurtFx(EX.cur, EX.x, EX.y);
  if (NET.on && NET.host) NET.ev.push(['xh', EX.cur, Math.round(EX.x), Math.round(EX.y)]);
  if (EX.hp <= 0) {
    EX.out = true;
    EX.fl = 0;
    EX.wh = 0;
    EX.dT = 0;
    EX.cb = 0;
    let o = false;
    for (let i = 0; i < EX.np; i++) if (i !== EX.cur && !exPl(i).out) o = true;
    if (o) {
      EX.deadT = 300;
      EX.gone = false;
      exPop(EX.x, EX.y - 560 * exK(EX.y), 'Padl!', '#6cf', 30);
    } else {
      EX.gone = true;
      EX.deadT = 0;
    }
    exChkOut();
  }
}
export function exHurtFx(i, x, y) {
  const k = exK(y);
  exShake(22, i);
  EX.bm.push({ x, y: y - 300 * k, t: 40, k });
  for (let j = 0; j < 30; j++) {
    const a = rnd(0, 6.28),
      s = rnd(2, 9);
    EX.pt.push({
      x,
      y: y - 260 * k,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      l: rnd(20, 40),
      m: 40,
      s: rnd(6, 12) * k + 3,
      c: ['255,255,255', '255,106,0', '204,0,0'][j % 3]
    });
  }
}
export function exPop(x, y, s, c, z) {
  EX.pp.push({ x, y, t: (z || 24) >= 30 ? 90 : 60, s, c, z: z || 24 });
  if (EX.pp.length > 60) EX.pp.splice(0, EX.pp.length - 60);
  if (NET.on && NET.host && NET.ev.length < 85)
    NET.ev.push(['xp', Math.round(x), Math.round(y), s, c, z || 24]);
}
export function exDie(x, y, f, sh) {
  const kk = exK(y),
    g = 2.6 * kk;
  if (EX.dy.length > 60) EX.dy.splice(0, EX.dy.length - 59);
  EX.dy.push({
    x,
    y,
    oy: 0,
    f,
    sh: !!sh,
    t: 0,
    dur: 34,
    vx: rnd(-1.2, 1.2) * g,
    vy: -rnd(2, 4) * g,
    g: 0.25 * g,
    rot: rnd(-0.25, 0.25)
  });
  for (let i = 0; i < (S.LQ ? 5 : 12); i++) {
    const a = rnd(0, 6.28),
      s = rnd(1, 6);
    EX.pt.push({
      x,
      y: y - 150 * kk,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      l: rnd(25, 45),
      m: 45,
      s: rnd(4, 8) * Math.max(0.6, kk) + 2,
      c: ['255,122,0', '255,210,58', '255,255,255'][i % 3]
    });
  }
}
export function exFxStep(dt) {
  if (EX.pt.length > 1000) EX.pt.splice(0, EX.pt.length - 1000);
  for (const d of EX.dy) {
    d.t += dt;
    d.x += d.vx * dt;
    d.oy += d.vy * dt;
    d.vy += d.g * dt;
  }
  EX.dy = EX.dy.filter(d => d.t < d.dur);
  for (const q of EX.pp) {
    q.t -= dt;
    q.y -= (0.7 * dt) / S.EXZ;
  }
  EX.pp = EX.pp.filter(q => q.t > 0);
  for (const q of EX.gh) q.t -= dt;
  EX.gh = EX.gh.filter(q => q.t > 0);
  for (const b of EX.bm) b.t -= dt;
  EX.bm = EX.bm.filter(b => b.t > 0);
  if (EX.shk > 0) EX.shk = Math.max(0, EX.shk - dt);
}
export function exGhost() {
  const sk = skin(),
    k = exK(EX.y);
  EX.gh.push({
    x: EX.x,
    y: EX.y,
    t: 16,
    f: EX.face,
    im: fimg(img[sk.im], sk.flt),
    h: 600 * k * exSc() * exBF(EX.y) * exBV(EX.y),
    lift: Math.sin((Math.max(0, EX.dT) / 16) * Math.PI) * 100 * k
  });
}
export function exDrawGh() {
  EX.gh.forEach(q => {
    const w = q.h;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (q.t / 16) * 0.35;
    ctx.translate(q.x - EX.cx, q.y - EX.cy - q.lift);
    if (q.f < 0) ctx.scale(-1, 1);
    di(q.im, -w / 2, -w * 0.92, w, w);
    ctx.restore();
  });
}
// kritický zásah (vylepšení Kritický zásah, 2 % za stupeň): kolem zabitého trpaslíka vybuchne oblast a zabije další (bez řetězení)
let critBusy = false;
function exCrit(d, kk) {
  if (critBusy || (NET.on && !NET.host) || Math.random() >= ((S.UP && S.UP.kriticky) | 0) * 0.01) return;
  critBusy = true;
  try {
    exPop(d.x, d.y - 460 * kk, 'KRITICKÝ ZÁSAH!', '#ff3a1a', 30);
    for (const o of EX.dw)
      if (!o.dead && o !== d && Math.hypot(o.x - d.x, (o.y - d.y) * 1.8) < 280 * kk) exKill(o);
  } finally {
    critBusy = false;
  }
}
export function exKill(d) {
  d.dead = true;
  EX.sc++;
  EX.wk = (EX.wk | 0) + 1; // společný počet zabitých pro lištu vln
  const kk = exK(d.y),
    m0 = exMult();
  EX.cb = (EX.cb || 0) + 1;
  EX.cbt = 0;
  EX.pts = (EX.pts || 0) + m0;
  EX.cbp = 14;
  exPop(d.x, d.y - 380 * kk, '+' + m0, m0 > 1 ? '#ffd23a' : '#fff', Math.min(38, 32 + (m0 - 1) * 0.6));
  if (exMult() > m0) {
    try {
      sfx.comboUp && sfx.comboUp();
    } catch (e) {
      varuj('khazad/boj', e);
    }
    exPop(EX.x, EX.y - 640 * exK(EX.y), 'Combo ×' + exMult() + '!', '#ff9a2e', 34);
  }
  exDie(d.x, d.y, d.f, d.sh);
  exCrit(d, kk);
  if (!(NET.on && !NET.host)) {
    // drop mimo průchozí místo (zeď, okraj) se posune na nejbližší průchozí bod, ať jde sebrat
    let dx = d.x,
      dy = d.y;
    if (!exWalkS(dx, dy)) {
      const n = exNearest(dx, dy);
      if (n) [dx, dy] = n;
    }
    zkusDrop('khazad', dx, dy);
  }
  try {
    sfx.eat && sfx.eat();
  } catch (e) {
    varuj('khazad/boj', e);
  }
  if (NET.on && NET.host) NET.ev.push(['xk', Math.round(d.x), Math.round(d.y), d.f, d.sh ? 1 : 0]);
}
export function exStompArea() {
  const k = exK(EX.y),
    h = 600 * k * exSc() * exBF(EX.y);
  return [h * 0.42 + 30 * k, h * 0.16 + 26 * k];
}
export function exStompKill() {
  const [rx, ry] = exStompArea();
  let n = 0;
  EX.dw.forEach(d => {
    if (d.dead) return;
    const kd = exK(d.y),
      a = (d.x - EX.x) / (rx + 17 * kd), // hitbox trpaslíka o 20 % větší
      b = (d.y - EX.y) / (ry + 8 * kd);
    if (a * a + b * b <= 1) {
      if (d.sh) {
        d.sh = false;
        d.hit = 6;
        d.stn = 28;
        const kk = exK(d.y);
        for (let i = 0; i < 14; i++)
          EX.pt.push({
            x: d.x,
            y: d.y - 170 * kk,
            vx: rnd(-6, 6),
            vy: rnd(-7, 0),
            l: rnd(16, 28),
            m: 28,
            s: rnd(5, 10),
            c: '210,200,170'
          });
      } else {
        d.hit = 8;
        exKill(d);
        n++;
      }
    }
  });
  return n;
}
export function exStomp() {
  const k = exK(EX.y),
    [rx, ry] = exStompArea();
  let n = exStompKill() + (EX.stn | 0);
  EX.stn = 0;
  if (n) exShake(9, EX.cur);
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * 6.2832;
    EX.pt.push({
      x: EX.x + Math.cos(t) * rx * 0.5,
      y: EX.y + Math.sin(t) * ry * 0.5,
      vx: Math.cos(t) * rnd(3, 8),
      vy: Math.sin(t) * rnd(1, 3),
      l: 20,
      m: 20,
      s: rnd(10, 18) * k,
      c: n ? '255,170,60' : '150,130,110'
    });
  }
  try {
    sfx.stomp ? sfx.stomp() : sfx.boom && sfx.boom();
  } catch (e) {
    varuj('khazad/boj', e);
  }
  if (NET.on && NET.host) NET.ev.push(['xs', Math.round(EX.x), Math.round(EX.y), n ? 1 : 0]);
}
