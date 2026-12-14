/* Khazad-dûm: boss Durin. */
import { exHurt, exKill } from './boj.js';
import { exDes, exNearest } from './cesty.js';
import { exSubmitAll } from './hraci.js';
import { exSc } from './khazad.js';
import { EXS, exWalk } from './mapa.js';
import { EX, EXW, IMW, exK } from './svet.js';
import { exSum } from './vlny.js';
import { S } from '../zaklad/stav.js';
import { ctx } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';
import { vibruj } from '../zaklad/telefon.js';

export function exBoss() {
  let bi = 0,
    bd = -1;
  EXS.forEach((q, i) => {
    const d = Math.hypot((q[0] * EXW) / IMW - EX.x, (q[1] * EXW) / IMW - EX.y);
    if (d > bd) {
      bd = d;
      bi = i;
    }
  });
  const q = EXS[bi],
    n = exNearest((q[0] * EXW) / IMW, (q[1] * EXW) / IMW) || [EX.x, EX.y];
  EX.bs = {
    x: n[0],
    y: n[1],
    hp: 8,
    mx: 8,
    st: 'chase',
    t: 0,
    face: 1,
    hit: 0,
    sh: 0,
    shc: 200,
    stun: 0,
    cA: 80,
    cS: 260,
    cC: 330,
    dm: 0,
    rage: 0,
    s1: 0,
    s2: 0,
    fl: 0,
    wid: 0,
    hd: 0,
    lx: 0,
    ly: 0
  };
}
export function exBossHit(a) {
  const b = EX.bs;
  if (!b || b.hp <= 0 || EX.wst !== 'run') return;
  if (b.sh > 0) {
    b.fl = 8;
    if (Math.random() < 0.5)
      EX.pt.push({
        x: b.x + rnd(-40, 40),
        y: b.y - 90 * exK(b.y),
        vx: rnd(-2, 2),
        vy: rnd(-2, 0),
        l: 12,
        m: 12,
        s: 6,
        c: '150,200,255'
      });
    return;
  }
  if (b.stun > 0) a *= 2;
  b.hp -= a * (1 + S.UP.poskozeni * 0.05); // vylepšení Poškození: bossové dostávají až o 25 % víc
  b.hit = 6;
  b.dm += a;
  if (b.dm >= 1.6 && b.shc <= 0) {
    b.sh = 150;
    b.shc = 300;
    b.dm = 0;
  }
  if (!b.rage && b.hp <= 4) {
    b.rage = 1;
    EX.msg = { s: 'Durin zuří!', t: 120 };
  }
  if (!b.s1 && b.hp <= 5.5) {
    b.s1 = 1;
    exSum(110);
  }
  if (!b.s2 && b.hp <= 2.5) {
    b.s2 = 1;
    exSum(110);
  }
  if (b.hp <= 0) {
    b.hp = 0;
    EX.dw.forEach(exKill);
    for (let i = 0; i < 60; i++)
      EX.pt.push({
        x: b.x + rnd(-60, 60),
        y: b.y - rnd(20, 200) * exK(b.y),
        vx: rnd(-5, 5),
        vy: rnd(-7, -1),
        l: rnd(25, 50),
        m: 50,
        s: rnd(8, 18),
        c: Math.random() < 0.5 ? '255,150,30' : '160,210,255'
      });
    EX.win = true;
    vibruj([60, 40, 60, 40, 200]);
    exSubmitAll(true, true); // uloží skóre a prsten; hra pokračuje epilogem
    EX.wst = 'won';
  }
}
export function exBossStep(dt) {
  const b = EX.bs;
  if (!b || b.hp <= 0) return;
  const kb = exK(b.y);
  if (b.hit > 0) b.hit -= dt;
  if (b.fl > 0) b.fl -= dt;
  if (!exWalk(b.x, b.y)) {
    const n = exNearest(b.x, b.y);
    if (n) {
      b.x = n[0];
      b.y = n[1];
    }
  }
  ['cA', 'cS', 'cC', 'shc'].forEach(n => {
    if (b[n] > 0) b[n] -= dt * (b.rage ? 1.3 : 1);
  });
  if (b.sh > 0) b.sh -= dt;
  const pdx = EX.x - b.x,
    pdy = EX.y - b.y,
    pd = Math.hypot(pdx, pdy * 1.4);
  if (Math.abs(pdx) > 8) b.face = pdx > 0 ? 1 : -1;
  const sp = (3 + 8.5 * kb) * 0.8 * (b.rage ? 1.25 : 1) * (b.sh > 0 ? 0.6 : 1),
    rng = 210 * kb * (exSc() < 1 ? 0.8 : 1) + 90;
  if (b.stun > 0) {
    b.stun -= dt;
    return;
  }
  if (EX.wst !== 'run') return;
  if (b.st === 'chase') {
    if (pd > rng * 0.8) exDes(b, EX.flow, sp * dt);
    if (pd < rng && b.cA <= 0) {
      b.st = 'swing';
      b.t = 34;
    } else if (b.cS <= 0 && pd < 700 * kb + 120) {
      b.st = 'slam';
      b.t = 58;
    } else if (b.cC <= 0 && pd > 640 * kb && pd < 2000 * kb + 300) {
      b.st = 'wind';
      b.t = 42;
    }
  } else if (b.st === 'swing') {
    b.t -= dt;
    if (b.t <= 0) {
      if (pd < rng * 1.35 && EX.dT <= 0) exHurt();
      b.cA = 75;
      b.st = 'rec';
      b.t = 14;
      for (let i = 0; i < 8; i++)
        EX.pt.push({
          x: b.x + b.face * 60 * kb,
          y: b.y - 30 * kb,
          vx: rnd(-3, 3),
          vy: rnd(-3, 0),
          l: 12,
          m: 12,
          s: 7,
          c: '255,200,120'
        });
    }
  } else if (b.st === 'slam') {
    b.t -= dt;
    if (b.t <= 0) {
      const R = 450 * kb + 100;
      if (pd < R && EX.dT <= 0) exHurt();
      EX.sl.push({ x: b.x, y: b.y, t: 0, R });
      b.cS = (b.rage ? 220 : 340) + rnd(0, 120);
      b.st = 'rec';
      b.t = 26;
    }
  } else if (b.st === 'wind') {
    b.t -= dt;
    if (b.t > 14) {
      const l = Math.hypot(pdx, pdy) || 1;
      b.lx = pdx / l;
      b.ly = pdy / l;
    }
    if (b.t <= 0) {
      b.st = 'charge';
      b.t = 34;
      b.hd = 0;
    }
  } else if (b.st === 'charge') {
    b.t -= dt;
    exDes(b, EX.flow, sp * 2.7 * dt);
    if (!b.hd && Math.hypot(EX.x - b.x, EX.y - b.y) < rng * 0.9 && EX.dT <= 0) {
      b.hd = 1;
      exHurt();
    }
    if (Math.random() < 0.5)
      EX.pt.push({
        x: b.x + rnd(-20, 20),
        y: b.y - rnd(0, 40) * kb,
        vx: -b.face * rnd(1, 3),
        vy: rnd(-1, 0),
        l: 12,
        m: 12,
        s: 6,
        c: '200,170,120'
      });
    if (b.t <= 0) {
      b.st = 'rec';
      b.t = 30;
      b.stun = 50;
      b.cC = (b.rage ? 200 : 300) + rnd(0, 120);
    }
  } else if (b.st === 'rec') {
    b.t -= dt;
    if (b.t <= 0) b.st = 'chase';
  }
}
export function exTel() {
  const b = EX.bs;
  ctx.save();
  ctx.translate(-EX.cx, -EX.cy);
  if (b && b.hp > 0) {
    const kb = exK(b.y),
      rng = 210 * kb * (exSc() < 1 ? 0.8 : 1) + 90;
    if (b.st === 'slam') {
      const R = 450 * kb + 100,
        p = 1 - b.t / 58;
      ctx.fillStyle = 'rgba(255,60,30,' + (0.12 + 0.22 * p).toFixed(2) + ')';
      ctx.strokeStyle = 'rgba(255,90,50,.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, R, R / 1.4, 0, 0, 6.2832);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, R * p, (R * p) / 1.4, 0, 0, 6.2832);
      ctx.stroke();
    } else if (b.st === 'swing') {
      const R = rng * 1.35,
        p = 1 - b.t / 34;
      ctx.fillStyle = 'rgba(255,60,30,' + (0.1 + 0.25 * p).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, R, R / 1.4, 0, 0, 6.2832);
      ctx.fill();
    } else if (b.st === 'wind') {
      ctx.strokeStyle = 'rgba(255,70,40,.55)';
      ctx.lineWidth = Math.max(10, 50 * kb);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + b.lx * 1000 * kb, b.y + b.ly * 1000 * kb);
      ctx.stroke();
    }
  }
  EX.sl.forEach(r => {
    const p = r.t / 24;
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#ffb050';
    ctx.lineWidth = 10 * (1 - p) + 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.R * (0.3 + 0.7 * p), (r.R * (0.3 + 0.7 * p)) / (r.q || 1.4), 0, 0, 6.2832);
    ctx.stroke();
  });
  ctx.restore();
}
