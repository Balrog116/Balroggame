/* Multiplayer v Morii: snímky stavu (host) a jejich aplikace (host/klient). */
import { S } from '../zaklad/stav.js';
import { exGuestStep, exSendSnap } from '../khazad/sit.js';
import { EX } from '../khazad/svet.js';
import { endAll, fireKey } from '../moria/coop.js';
import { updateParts } from '../moria/hra.js';
import { ENDW, initRun } from '../moria/prubeh.js';
import { burst } from '../moria/zasahy.js';
import { BOSSW } from '../moria/konfig.js';
import { stepDying } from '../moria/kresleni-postavy.js';
import { flameOrigin } from '../moria/plamen.js';
import { FWM } from '../moria/schopnosti.js';
import { NET, netFail, netGuestGone, netLost, netSend, sendHello, sendLobby } from './sit.js';
import { skin, trailCol } from '../ucet/skiny.js';
import { submitScore } from '../ucet/zebricek.js';
import { img } from '../zaklad/grafika.js';
import { PL, asP, eachAll } from '../zaklad/hraci.js';
import { fitFS } from '../zaklad/obrazovka.js';
import { W } from '../zaklad/platno.js';
import { clamp, cx, cy, rnd, varuj } from '../zaklad/util.js';
import { endVideo, playVideo } from '../zaklad/video.js';
import { inputDir } from '../zaklad/vstup.js';
import { syncAbilBtns } from '../zaklad/vstup-dotyk.js';
import { sfx } from '../zaklad/zvuk.js';

const snapIv = () => (S.NP <= 2 ? 33 : S.NP === 3 ? 40 : 50);
export function netTick(dt) {
  const now = performance.now();
  if (NET.ws && NET.ready && now - NET.hb > 25000) {
    NET.hb = now;
    try {
      NET.ws.send(
        JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++NET.ref) })
      );
    } catch (e) {
      varuj('sit/moria-sit', e);
    }
  }
  if (NET.note && NET.note.t > 0) NET.note.t -= dt;
  if (NET.host) {
    if (NET.stage === 'wait' && NET.peers.length && now - NET.snapAt > 2000) {
      NET.snapAt = now;
      sendLobby();
    }
    if (NET.stage === '' && NET.peers.length) {
      const act = NET.peers.some(p => !p.lost);
      if (!act) NET.ev.length = 0;
      else if (now - NET.snapAt > snapIv()) {
        NET.snapAt = now;
        if (EX.on) exSendSnap();
        else netSendSnap();
      }
    }
    NET.peers.slice().forEach(p => {
      if (p.lost) return;
      if (now - p.lastIn > 1500) NET.rin[p.slot] = { dx: 0, dy: 0, f: 0 };
      if (now - p.lastRx > 7000) {
        if (NET.stage === 'wait') {
          NET.peers = NET.peers.filter(q => q !== p);
          PL[p.slot].acct = null;
          NET.joined = NET.peers.length > 0;
          sendLobby();
        } else netGuestGone(p, p.nick + ' se odpojil.');
      }
    });
  } else {
    if (NET.stage === 'join' && !NET.joined && NET.ready && now - NET.helloAt > 1000) {
      if (++NET.tries > 6) {
        netFail('Hra s kódem ' + NET.code + ' nebyla nalezena.');
        return;
      }
      NET.helloAt = now;
      sendHello();
    }
    if (NET.joined) {
      const me = NET.me;
      let dx = 0,
        dy = 0,
        f = 0;
      if (EX.on && NET.gI) {
        if (!EX.out && !EX.dead && !EX.win && !S.paused) {
          dx = Math.round(NET.gI.dx * 100) / 100;
          dy = Math.round(NET.gI.dy * 100) / 100;
          f = NET.gI.fire ? 1 : 0;
        }
      } else if (PL[me].balrog && S.state === 'play') {
        const d = asP(me, inputDir);
        dx = Math.round(d[0] * 100) / 100;
        dy = Math.round(d[1] * 100) / 100;
        f = asP(me, fireKey) ? 1 : 0;
      }
      if (
        now - NET.inAt > (S.NP <= 2 ? 33 : 50) &&
        (dx !== NET.sx || dy !== NET.sy || f !== NET.sf || now - NET.inAt > 250)
      ) {
        NET.inAt = now;
        NET.sx = dx;
        NET.sy = dy;
        NET.sf = f;
        netSend({ t: 'i', id: NET.id, dx, dy, f });
      }
      if (now - NET.lastRx > 7000) netLost('Spojení s hostitelem bylo ztraceno.');
    }
  }
}
function pk() {
  const b = S.balrog;
  return {
    b: b ? [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h), b.speed] : 0,
    lv: S.lives,
    sc: S.score,
    cb: S.combo,
    UP: S.UP,
    FCD: S.FCD,
    FL: S.FL,
    fl: S.flame ? { t: Math.round(S.flame.t), dur: S.flame.dur, ang: +S.flame.ang.toFixed(2) } : 0,
    fc: Math.round(S.fireCD),
    dT: Math.round(S.dashT),
    dC: Math.round(S.dashCD),
    iv: Math.round(S.invuln),
    sT: Math.round(S.shrinkT),
    sC: Math.round(S.shrinkCD),
    wT: Math.round(S.whipT),
    wC: Math.round(S.whipCD),
    hf: Math.round(S.hurtFlash),
    o: S.out ? 1 : 0,
    dd: Math.round(S.deadT),
    gn: S.gone ? 1 : 0,
    kS: S.kS,
    kT: S.kT,
    kK: S.kK,
    bx: +S.bvx.toFixed(1),
    by: +S.bvy.toFixed(1)
  };
}
function netSendSnap() {
  const P = [];
  for (let i = 0; i < S.NP; i++) P.push(asP(i, pk));
  netSend({
    t: 's',
    st: S.state,
    w: S.wave,
    k: S.kills,
    dn: S.done ? 1 : 0,
    dt: Math.round(S.doneT),
    gl: S.gainLife ? 1 : 0,
    bT: Math.round(S.bannerT),
    bW: S.bannerW,
    bm: Math.round(S.boomT),
    bo: S.boom,
    sh: Math.round(S.shake),
    P,
    E: S.enemies.map(e => [
      Math.round(e.x),
      Math.round(e.y),
      e.w,
      e.h,
      +e.vx.toFixed(2),
      +e.vy.toFixed(2),
      +(e.ph || 0).toFixed(2),
      e.troll ? 1 : e.sk ? 2 : 0,
      Math.round(e.sT || 0)
    ]),
    B: S.bolts.map(b => [
      Math.round(b.x),
      Math.round(b.y),
      +b.vx.toFixed(2),
      +b.vy.toFixed(2),
      b.r,
      b.k === 'a' ? 1 : 0
    ]),
    G: S.g
      ? [
          Math.round(S.g.x),
          Math.round(S.g.y),
          S.g.w,
          S.g.h,
          S.g.hp,
          S.g.max,
          Math.round(S.g.inv),
          Math.round(S.g.sh || 0),
          Math.round(S.g.shF || 0)
        ]
      : 0,
    Q: S.pops.map(q => [Math.round(q.x), Math.round(q.y), Math.round(q.t), q.s, q.c, q.z || 0]),
    ev: NET.ev.splice(0, 90)
  });
}
function unpk(p) {
  if (!p || !p.b) {
    S.balrog = null;
  } else {
    const a = p.b;
    if (!S.balrog) {
      S.balrog = { x: a[0], y: a[1], w: a[2], h: a[3], speed: a[4], tx: a[0], ty: a[1] };
    } else {
      S.balrog.w = a[2];
      S.balrog.h = a[3];
      S.balrog.speed = a[4];
      S.balrog.tx = a[0];
      S.balrog.ty = a[1];
    }
  }
  if (!p) return;
  S.lives = p.lv;
  S.score = p.sc;
  S.combo = p.cb;
  S.UP = p.UP || S.UP;
  S.FCD = p.FCD;
  S.FL = p.FL;
  S.flame = p.fl ? { t: p.fl.t, dur: p.fl.dur, ang: p.fl.ang, hits: 0, init: true } : null;
  S.fireCD = p.fc;
  S.dashT = p.dT;
  S.dashCD = p.dC;
  S.invuln = p.iv;
  S.shrinkT = p.sT;
  S.shrinkCD = p.sC;
  S.whipT = p.wT;
  S.whipCD = p.wC;
  S.hurtFlash = p.hf;
  S.out = !!p.o;
  S.deadT = p.dd;
  S.gone = !!p.gn;
  S.kS = p.kS;
  S.kT = p.kT;
  S.kK = p.kK;
  S.bvx = p.bx;
  S.bvy = p.by;
}
function guestInit(n, names, cols, w) {
  if (w >= 1000 && w <= 2000) {
    NET.W = w;
    fitFS();
  }
  if (Array.isArray(cols)) S.COL = cols;
  NET.started = true;
  NET.ended = false;
  NET.stage = '';
  S.boardOpen = false;
  S.boardPending = false;
  S.NP = Math.max(2, Math.min(4, n | 0 || 2));
  S.coop = true;
  for (let i = 1; i < S.NP; i++) {
    if (i !== NET.me)
      PL[i].acct = {
        nick: (names && names[i]) || 'Hráč ' + (i + 1),
        pin: '',
        tokeny: 0,
        vylepseni: {},
        offline: true,
        remote: true
      };
  }
  if (names && names[0] && NET.me !== 0) S.acct.nick = names[0];
  initRun(true);
  S.dying = [];
  S.ghosts = [];
}
function guestEnd(won) {
  if (NET.ended) return;
  NET.ended = true;
  endAll(won);
}
export function netApply(m) {
  const go = m.ev && m.ev.find(e => e[0] === 'go');
  if (go) guestInit(go[1], go[2], go[3], go[4]);
  if (!NET.started) return;
  if (m.st !== S.state) S.stateT = 0;
  if (S.state === 'video' && m.st !== 'video' && S.vDone) {
    S.state = m.st;
    endVideo();
  }
  S.state = m.st;
  S.wave = m.w;
  S.kills = m.k;
  S.done = !!m.dn;
  S.doneT = m.dt;
  S.gainLife = !!m.gl;
  S.bannerT = m.bT;
  S.bannerW = m.bW;
  S.boomT = m.bm;
  S.boom = m.bo || S.boom;
  if (m.sh > S.shake) S.shake = m.sh;
  S.enemies = m.E.map(a => ({
    x: a[0],
    y: a[1],
    w: a[2],
    h: a[3],
    vx: a[4],
    vy: a[5],
    ph: a[6],
    troll: a[7] === 1,
    sk: a[7] === 2,
    sT: a[8],
    hp: 1
  }));
  S.bolts = m.B.map(a => ({ x: a[0], y: a[1], vx: a[2], vy: a[3], r: a[4], k: a[5] ? 'a' : undefined }));
  S.g = m.G
    ? {
        x: m.G[0],
        y: m.G[1],
        w: m.G[2],
        h: m.G[3],
        hp: m.G[4],
        max: m.G[5],
        inv: m.G[6],
        sh: m.G[7] || 0,
        shF: m.G[8] || 0,
        shootT: 0
      }
    : null;
  S.pops = m.Q.map(a => ({ x: a[0], y: a[1], t: a[2], s: a[3], c: a[4], z: a[5] || undefined }));
  m.P.forEach((p, i) => {
    if (i < S.NP) asP(i, () => unpk(p));
  });
  for (const e of m.ev || []) {
    const k = e[0];
    if (k === 's') {
      const f = sfx[e[1]];
      if (f) f();
    } else if (k === 'b') burst(e[1], e[2], e[3], e[4], e[5]);
    else if (k === 'tf') {
      S.teamCD = 1800;
      S.tfT = 70;
      S.shake = Math.max(S.shake, 22);
    } else if (k === 'd') {
      S.dying.push({
        im: e[1] === 2 ? img.skurut : e[1] === 1 ? img.troll : img.goblin,
        x: e[2],
        y: e[3],
        w: e[4],
        h: e[5],
        fl: !!e[6],
        t: 0,
        dur: e[7],
        vx: e[8],
        vy: e[9],
        rot: e[10]
      });
    } else if (k === 'v') {
      playVideo(e[1], () => {}, false);
    } else if (k === 'e') guestEnd(!!e[1]);
    else if (k === 'cont') {
      NET.ended = false;
      S.ENDL = true;
      S.endT = 0;
      S.boardOpen = false;
      eachAll(() => {
        S.subd = false;
        S.tokMsg = '';
      });
    }
  }
}
export function guestStep(dt) {
  if (EX.on) {
    S.animT += dt;
    exGuestStep(dt);
    return;
  }
  S.animT += dt;
  S.stateT += dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);
  if (!NET.started) {
    updateParts(dt);
    return;
  }
  if (S.state === 'win' && Math.random() < 0.08 * dt)
    burst(rnd(100, W - 100), rnd(80, 400), 30, ['#ffd35a', '#ff6a00', '#fff', '#6cf'], 6);
  if (S.state === 'play') {
    if (S.wave === ENDW) S.endT += dt * 16.667;
    if (S.teamCD > 0) S.teamCD -= dt;
    S.enemies.forEach(e => {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.sk) e.sT -= dt * 16.667;
    });
    S.bolts.forEach(b => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    });
    if (S.bannerT > 0) {
      S.bannerT -= dt;
      const sp = S.bannerW === BOSSW ? 330 : 170;
      for (let k = 0; k < 3; k++)
        S.parts.push({
          x: W / 2 + rnd(-sp, sp),
          y: rnd(255, 340),
          vx: rnd(-0.6, 0.6),
          vy: rnd(-3.5, -1),
          l: rnd(25, 45),
          m: 45,
          c: Math.random() < 0.5 ? '#ff7a00' : '#ffd23a',
          s: rnd(4, 9)
        });
    }
    if (S.boomT > 0) S.boomT -= dt;
    for (let i = S.pops.length - 1; i >= 0; i--) {
      const q = S.pops[i];
      q.t -= dt;
      q.y -= 0.7 * dt;
      if (q.t <= 0) S.pops.splice(i, 1);
    }
    eachAll(() => {
      if (!S.balrog) return;
      if (S.dashT > 0) {
        S.dashT -= dt;
        S.ghosts.push({ x: S.balrog.x, y: S.balrog.y, t: 16, o: S.curP });
        S.parts.push({
          x: cx(S.balrog),
          y: cy(S.balrog) + rnd(-60, 60),
          vx: 0,
          vy: 0,
          l: 14,
          m: 14,
          c: '#9cf',
          s: 14
        });
      }
      if (S.dashCD > 0) S.dashCD -= dt;
      if (S.shrinkT > 0) S.shrinkT -= dt;
      if (S.shrinkCD > 0) S.shrinkCD -= dt;
      if (S.whipT > 0) S.whipT -= dt;
      if (S.whipCD > 0) S.whipCD -= dt;
      if (S.invuln > 0) S.invuln -= dt;
      if (S.fireCD > 0 && !S.flame) S.fireCD -= dt;
      if (S.balrog.tx !== undefined) {
        if (S.curP === NET.me && !S.out && S.dashT > 0) {
          S.balrog.x = clamp(S.balrog.x + S.dashV[0] * dt, 0, W - S.balrog.w);
          S.balrog.y = clamp(S.balrog.y + S.dashV[1] * dt, 0, S.H - S.balrog.h);
        } else if (S.curP === NET.me && !S.out) {
          const d = inputDir();
          S.balrog.x = clamp(S.balrog.x + d[0] * S.balrog.speed * dt, 0, W - S.balrog.w);
          S.balrog.y = clamp(S.balrog.y + d[1] * S.balrog.speed * dt, 0, S.H - S.balrog.h);
          const k = Math.min(1, 0.04 * dt);
          S.balrog.x += (S.balrog.tx - S.balrog.x) * k;
          S.balrog.y += (S.balrog.ty - S.balrog.y) * k;
        } else {
          const k = Math.min(1, 0.3 * dt);
          S.balrog.x += (S.balrog.tx - S.balrog.x) * k;
          S.balrog.y += (S.balrog.ty - S.balrog.y) * k;
        }
        if (Math.hypot(S.balrog.tx - S.balrog.x, S.balrog.ty - S.balrog.y) > 160) {
          S.balrog.x = S.balrog.tx;
          S.balrog.y = S.balrog.ty;
        }
      }
      if (!S.out) {
        for (let i = 0; i < 2; i++)
          S.parts.push({
            x: S.balrog.x + (rnd(30, 110) * S.balrog.w) / 300,
            y: S.balrog.y + (rnd(80, 230) * S.balrog.w) / 300,
            vx: rnd(-1.5, -0.3),
            vy: rnd(-2, -0.5),
            l: rnd(15, 30),
            m: 30,
            c: trailCol(),
            s: rnd(4, 9)
          });
      }
      if (S.flame && S.parts.length < 600) {
        S.flame.t += dt;
        const [ox, oy] = flameOrigin(),
          a = S.flame.ang;
        for (let k = 0; k < 8; k++) {
          const aa = a + rnd(-0.22, 0.22) * FWM(),
            sp = (rnd(9, 15) * S.FL) / 330;
          S.parts.push({
            x: ox + (rnd(-3, 3) * S.balrog.w) / 300,
            y: oy + (rnd(-3, 3) * S.balrog.w) / 300,
            vx: Math.cos(aa) * sp,
            vy: Math.sin(aa) * sp,
            l: rnd(18, 26),
            m: 26,
            c: skin().pal.fl[k % 4],
            s: rnd(14, 26),
            gr: 1
          });
        }
      }
      if (S.curP === NET.me && S.out && S.gone && !S.subd) {
        S.subd = true;
        submitScore(false);
      }
    });
    asP(NET.me, syncAbilBtns);
  }
  updateParts(dt);
  stepDying(dt);
}
