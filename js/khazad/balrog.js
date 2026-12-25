/* Khazad-dûm: ovládání Balroga (pohyb, oheň, bič, skok). */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { exWaves } from './balrog-kresleni.js';
import { exGhost, exKill, exPop, exStomp, exStompKill } from './boj.js';
import { exNearest, exSlide, exWalkS } from './cesty.js';
import { exBossHit } from './durin.js';
import { exInputP, exRevTry, exSfx } from './hraci.js';
import { EXWC, EXWP, exLk, exLoseCombo, exSc } from './khazad.js';
import { exDepFort } from './loziska.js';
import { EX, exBV, exBF, exK } from './svet.js';
import { exFallStep, exTwStep } from './vez.js';
import { exBlast } from './voziky.js';
import { DCDV, FWM, MISS, SHRCD, dashR, exFR, whipRF } from '../moria/schopnosti.js';
import { seberDropy } from '../ucet/predmety.js';
import { skin } from '../ucet/skiny.js';
import { NET } from '../sit/sit.js';
import { rnd } from '../zaklad/util.js';

export function exFlameFx() {
  const k = exK(EX.y),
    FR = EX.frv || 200,
    ax = Math.cos(EX.fa || 0),
    ay = Math.sin(EX.fa || 0),
    mh = 600 * k * exSc() * exBF(EX.y) * exBV(EX.y),
    mo = skin().mouth || [0.51, 0.475],
    ox = EX.x + (mo[0] - 0.5) * mh * EX.face,
    oy = EX.y - mh * 0.92 + mo[1] * mh + Math.sin(EX.t * 0.1) * 8 * k;
  for (let i = 0; i < 10; i++) {
    const a = Math.atan2(ay, ax) + rnd(-0.17, 0.17) * FWM(),
      l = rnd(13, 18),
      v = (FR * rnd(0.8, 1.05)) / l;
    EX.pt.push({
      fi: 1,
      x: ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      l,
      m: l,
      s: rnd(14, 26) * (0.4 + 0.6 * k) * (0.7 + 0.3 * FWM()),
      c: Math.random() < 0.5 ? '255,150,30' : '255,220,80'
    });
  }
}
export function exPStep(dt) {
  if (EX.stomp) {
    EX.stomp = 0;
    exStomp();
  }
  if (EX.out) {
    EX.rings.forEach(r => (r.t += dt));
    EX.rings = EX.rings.filter(r => r.t < 22);
    return;
  }
  const I = exInputP(EX.cur),
    pv = EX.prev,
    k = exK(EX.y);
  ['dC', 'flC', 'whC', 'shC', 'inv', 'ghost', 'hfl', 'cbp', 'twc'].forEach(n => {
    if (EX[n] > 0) EX[n] -= dt;
  });
  if (EX.cb > 0 && EX.wst === 'run' && EX.dw.length) {
    EX.cbt = (EX.cbt || 0) + dt;
    if (EX.cbt >= 300) exLoseCombo();
  }
  if (EX.fl > 0) EX.fl -= dt;
  if (EX.wh > 0) EX.wh -= dt;
  if (EX.sh > 0) EX.sh -= dt;
  if (EX.fl <= 0 && EX.fon) {
    EX.fon = 0;
    EX.flT = EX.fh ? S.FCD : MISS();
    EX.flC = EX.flT;
  }
  const dx = I.dx,
    dy = I.dy;
  if (exFallStep(dt)) return;
  if (exTwStep(I, pv, dt)) return;
  if (I.dash && !pv.da && EX.dC <= 0 && !exLk('dash') && (dx || dy)) {
    EX.dT = 16;
    EX.dC = DCDV();
    EX.sx = EX.x;
    EX.sy = EX.y;
    exSfx('dash');
  }
  if (I.shr && !pv.sr && EX.sh <= 0 && EX.shC <= 0 && !exLk('mensi')) {
    EX.sh = S.SHR_T;
    EX.shC = SHRCD();
    exSfx('level');
  }
  const FR = exFR(k);
  EX.frv = Math.round(FR);
  if (I.fire && !pv.fi && EX.np > 1) exRevTry();
  if (I.fire && !pv.fi && EX.fl <= 0 && EX.flC <= 0 && pr('ohen')) {
    EX.fl = S.KFD;
    EX.fh = 0;
    EX.fon = 1;
    EX.fid = (EX.fid | 0) + 1;
    EX.fa = EX.face > 0 ? 0 : Math.PI;
    EX.fa = exFireBest(FR, k, EX.fa);
    exSfx('fire');
    exDepFort();
  }
  if (I.whip && !pv.wp && EX.whC <= 0 && EX.wh <= 0 && !exLk('bic')) {
    EX.wh = S.EXWT;
    EX.whK = EXWP;
    EX.whC = EXWC();
    EX.whId++;
    exWhipOne(k);
    exWaves();
    exSfx('whip');
  }
  pv.da = I.dash;
  pv.fi = I.fire;
  pv.wp = I.whip;
  pv.sr = I.shr;
  // vzácný předmět na zemi: sebere ho jen hráč u tohoto zařízení
  if (!NET.on || EX.cur === NET.me) {
    const q = seberDropy('khazad', EX.x, EX.y, 150 * k + 40);
    if (q) {
      exPop(EX.x, EX.y - 640 * k, 'Získáno: ' + q.n + '!', '#ffd23a', 36);
      exSfx('level');
    }
  }
  let sp = (3 + 8.5 * k) * 1.25 * 1.2 * (1 + 0.05 * ((S.UP && S.UP.rychlost) | 0)); // vylepšení Rychlost
  if (EX.dT > 0) {
    EX.dT -= dt;
    sp *= 1.9 * 1.2 * dashR(); // skok o 20 % delší
    if (EX.dT <= 0) EX.stomp = 1;
  }
  const mx = dx * sp * dt + (EX.kx || 0) * dt,
    my = dy * sp * dt + (EX.ky || 0) * dt;
  if (EX.kx || EX.ky) {
    const dm = Math.pow(0.85, dt);
    EX.kx *= dm;
    EX.ky *= dm;
    if (Math.abs(EX.kx) + Math.abs(EX.ky) < 0.2) EX.kx = EX.ky = 0;
  }
  {
    const px0 = EX.x,
      py0 = EX.y;
    if (!exWalkS(EX.x, EX.y)) {
      const n = exNearest(EX.x, EX.y);
      if (n && Math.hypot(n[0] - EX.x, n[1] - EX.y) < 120) {
        EX.x = n[0];
        EX.y = n[1];
      }
    }
    const ns = Math.max(1, Math.ceil(Math.hypot(mx, my) / 4));
    for (let i = 0; i < ns; i++) {
      const mv = exSlide(EX.x, EX.y, mx / ns, my / ns),
        nx = EX.x + mv[0],
        ny = EX.y + mv[1];
      if (exWalkS(nx, ny) || !exWalkS(EX.x, EX.y)) {
        EX.x = nx;
        EX.y = ny;
      }
    }
    if (Math.hypot(EX.x - px0, EX.y - py0) > 150) {
      console.warn(
        'EX skok pozice',
        Math.round(px0),
        Math.round(py0),
        '->',
        Math.round(EX.x),
        Math.round(EX.y),
        'dt',
        dt
      );
      EX.msg = {
        s:
          'Skok pozice ' +
          Math.round(px0) +
          ',' +
          Math.round(py0) +
          ' → ' +
          Math.round(EX.x) +
          ',' +
          Math.round(EX.y),
        t: 240
      };
    }
  }
  if (EX.dT > 0) {
    exGhost();
    if (EX.dT < 9) EX.stn = (EX.stn | 0) + exStompKill();
  }
  if (Math.abs(dx) > 0.15) EX.face = dx > 0 ? 1 : -1;
  // plamen
  if (EX.fl > 0) {
    exDepFort(0, true);
    const bb = EX.bs;
    // míří na největší shluk nepřátel, který plamen zasáhne najednou
    {
      const best = exFireBest(FR, k, EX.fa);
      let df = best - EX.fa;
      while (df > Math.PI) df -= 6.2832;
      while (df < -Math.PI) df += 6.2832;
      EX.fa += df * Math.min(1, 0.12 * dt);
    }
    const ax = Math.cos(EX.fa),
      ay = Math.sin(EX.fa);
    if (Math.abs(ax) > 0.1) EX.face = ax > 0 ? 1 : -1;
    EX.fdir = [ax, ay];
    const mh = 600 * k * exSc() * exBF(EX.y) * exBV(EX.y),
      mo = skin().mouth || [0.51, 0.475],
      ox = EX.x + (mo[0] - 0.5) * mh * EX.face,
      oy = EX.y - mh * 0.92 + mo[1] * mh + Math.sin(EX.t * 0.1) * 8 * k,
      fw = 0.55 + 0.45 * k;
    for (let i = 0; i < 10; i++) {
      const a = Math.atan2(ay, ax) + rnd(-0.17, 0.17) * FWM(),
        l = rnd(13, 18),
        v = (FR * rnd(0.8, 1.05)) / l;
      EX.pt.push({
        fi: 1,
        x: ox,
        y: oy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        l,
        m: l,
        s: rnd(14, 26) * (0.4 + 0.6 * k) * (0.7 + 0.3 * FWM()),
        c: Math.random() < 0.5 ? '255,150,30' : '255,220,80'
      });
    }
    const cone = (x, y, w) => fireCone(ox, oy, ax, ay, FR, fw, x, y, w);
    EX.dw.forEach(d => {
      if (d.dead) return;
      const kk = exK(d.y);
      if (cone(d.x, d.y - 136 * kk, 230 * kk * DWH)) {
        EX.fh++;
        if (d.sh || d.sbk === EX.fid) {
          if (d.fk !== EX.fid) {
            d.fk = EX.fid;
            d.fx = 0;
          }
          d.fx += dt;
          d.hit = 3;
          if (Math.random() < 0.6)
            EX.pt.push({
              x: d.x + d.f * 60 * kk,
              y: d.y - 170 * kk + rnd(-60, 60) * kk,
              vx: rnd(-3, 3),
              vy: rnd(-3, 1),
              l: 12,
              m: 12,
              s: 6,
              c: '255,170,60'
            });
          if (d.fx >= S.KFD * 0.66) {
            d.hit = 8;
            exKill(d);
          } else if (d.sh && d.fx >= 15) {
            d.sh = false;
            d.sbk = EX.fid;
            d.stn = 28;
            for (let i = 0; i < 14; i++)
              EX.pt.push({
                x: d.x + d.f * 60 * kk,
                y: d.y - 170 * kk,
                vx: rnd(-6, 6),
                vy: rnd(-7, 0),
                l: rnd(16, 28),
                m: 28,
                s: rnd(5, 10),
                c: '210,200,170'
              });
          }
        } else {
          d.hit = 8;
          exKill(d);
        }
      }
    });
    if (bb && bb.hp > 0) {
      const kb = exK(bb.y);
      if (cone(bb.x, bb.y - 300 * kb, 360 * kb)) {
        EX.fh++;
        exBossHit(0.0125 * dt);
      }
    }
    EX.ct &&
      EX.ct.forEach(c => {
        if (c.cd <= 0 && cone(c.x, c.y - 70 * exK(c.y), 240 * exK(c.y))) exBlast(c);
      });
    // oheň roztaví letící šípy
    (EX.ar || []).forEach(a => {
      if (a.l < 999 && cone(a.x, a.y, 70)) {
        a.l = 999;
        for (let i = 0; i < 8; i++)
          EX.pt.push({
            x: a.x,
            y: a.y,
            vx: rnd(-4, 4),
            vy: rnd(-5, 1),
            l: rnd(14, 24),
            m: 24,
            s: rnd(5, 10),
            c: Math.random() < 0.5 ? '255,150,30' : '255,220,80'
          });
      }
    });
  }
  if (EX.wh > 0) {
    EX.whK -= dt;
    if (EX.whK <= 0) {
      EX.whK = EXWP;
      exWhipOne(k);
      exWaves();
    }
    const R = 170 * (0.5 + 0.5 * k) * 1.7 * 1.5;
    {
      const b = EX.bs;
      if (b && b.hp > 0 && b.wid !== EX.whId && Math.hypot(b.x - EX.x, (b.y - EX.y) * 1.8) < R * 1.4 * whipRF()) {
        b.wid = EX.whId;
        exBossHit(0.3);
      }
    }
  }
  EX.rings.forEach(r => (r.t += dt));
  EX.rings = EX.rings.filter(r => r.t < 22);
}
// hitbox trpaslíků je o 20 % větší než jejich vzhled (lépe se trefují schopnosti, vizuál se nemění)
const DWH = 1.2;
/* Kužel plamene: zasáhne bod (x, y) s poloměrem w? (ox, oy = ústa, ax/ay = směr, FR = dosah, fw = šířka) */
function fireCone(ox, oy, ax, ay, FR, fw, x, y, w) {
  const rx = x - ox,
    ry = y - oy,
    s2 = rx * ax + ry * ay,
    pp = Math.abs(-rx * ay + ry * ax);
  if (s2 < -w * 0.3 || s2 > FR + w * 0.4) return false;
  return pp <= (22 + Math.max(0, s2) * 0.22) * fw * FWM() + w * 0.38;
}
/* Nejlepší směr plamene = ten, který zasáhne nejvíc nepřátel najednou (Durin má přednost před davem, ostatní se počítají za 1).
   Zkouší pravidelné směry i směry přímo na jednotlivé nepřátele; při shodě vyhrává směr bližší stávajícímu. */
function exFireBest(FR, k, cur) {
  const mh = 600 * k * exSc() * exBF(EX.y) * exBV(EX.y),
    mo = skin().mouth || [0.51, 0.475],
    ox = EX.x + (mo[0] - 0.5) * mh * EX.face,
    oy = EX.y - mh * 0.92 + mo[1] * mh,
    fw = 0.55 + 0.45 * k,
    T = [];
  EX.dw.forEach(d => {
    if (d.dead) return;
    const kk = exK(d.y);
    T.push([d.x, d.y - 136 * kk, 230 * kk * DWH, 1]);
  });
  const bb = EX.bs;
  if (bb && bb.hp > 0) {
    const kb = exK(bb.y);
    T.push([bb.x, bb.y - 300 * kb, 360 * kb, 1000]); // Durin má přednost před davem
  }
  if (EX.ct)
    EX.ct.forEach(c => {
      if (c.cd > 0) return;
      const kc = exK(c.y);
      T.push([c.x, c.y - 70 * kc, 240 * kc, 1]);
    });
  const R = FR * 1.35,
    C = [];
  for (let i = 0; i < 48; i++) C.push((i / 48) * 6.2832 - Math.PI);
  T.forEach(t => {
    if (Math.hypot(t[0] - ox, (t[1] - oy) * 1.2) < R) C.push(Math.atan2(t[1] - oy, t[0] - ox));
  });
  let best = cur,
    bs = 0;
  C.forEach(a => {
    const ax = Math.cos(a),
      ay = Math.sin(a);
    let n = 0;
    for (const t of T) if (fireCone(ox, oy, ax, ay, FR, fw, t[0], t[1], t[2])) n += t[3];
    if (!n) return;
    let df = Math.abs(a - cur);
    if (df > Math.PI) df = 6.2832 - df;
    const sc = n - df * 0.05;
    if (sc > bs) {
      bs = sc;
      best = a;
    }
  });
  return best;
}

function exWhipOne(k) {
  const R = 170 * (0.5 + 0.5 * k) * 2.5 * 1.5,
    L = [];
  exDepFort(Math.max(420, R * 1.1), false, true);
  EX.dw.forEach(d => {
    if (d.dead) return;
    const q = Math.hypot(d.x - EX.x, (d.y - EX.y) * 1.8);
    if (q < R + 17 * exK(d.y)) L.push([q, d]); // hitbox trpaslíka o 20 % větší
  });
  L.sort((a, b) => a[0] - b[0]);
  let n = 0;
  // bič nemá limit zabitých; trpaslíkovi se štítem jen shodí štít (zabije ho až další úder biče)
  L.forEach(([q, d]) => {
    if (d.wsh === EX.whId) return;
    if (d.sh) {
      d.sh = false;
      d.wsh = EX.whId;
      d.hit = 6;
      d.stn = 28;
      const kk = exK(d.y);
      for (let i = 0; i < 16; i++)
        EX.pt.push({
          x: d.x + d.f * 60 * kk,
          y: d.y - 170 * kk + rnd(-60, 60) * kk,
          vx: rnd(-5, 5),
          vy: rnd(-6, 0),
          l: rnd(16, 28),
          m: 28,
          s: rnd(5, 9),
          c: '210,200,170'
        });
    } else {
      exKill(d);
      n++;
    }
  });
  if (n && EX.flC > 0) EX.flC = Math.max(Math.min(EX.flC, 90), EX.flC - ((n * CFG.khWhipRef) / 100) * (EX.flT || S.FCD)); // min. 1,5 s pauzy
}
