/* Khazad-dûm: síťová synchronizace (snímky, události, klient). */
import { S } from '../zaklad/stav.js';
import { exFlameFx } from './balrog.js';
import { exDie, exFxStep, exGhost, exHurtFx } from './boj.js';
import { exSlide, exWalkS } from './cesty.js';
import { exAs, exPl } from './hraci.js';
import { EXSTN } from './hud.js';
import { exCam } from './kamera.js';
import { exInput, exOpen, exSubmit } from './khazad.js';
import { EX, exK } from './svet.js';
import { exBlastFx } from './voziky.js';
import { NET, hostCols, lobbyNames, netSend } from '../sit/sit.js';
import { PL, asP } from '../zaklad/hraci.js';
import { fitFS } from '../zaklad/obrazovka.js';
import { W } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';
import { exSyncBtns } from '../zaklad/vstup-dotyk.js';
import { sfx } from '../zaklad/zvuk.js';

export function exNetGo() {
  S.COL = hostCols();
  NET.ev.length = 0;
  for (let i = 1; i < S.NP; i++) {
    const p = NET.peers.find(q => q.slot === i);
    if (!p || p.lost)
      exAs(i, () => {
        EX.out = true;
      });
  }
  NET.ev.push(['go', S.NP, lobbyNames(), S.COL, W]);
  NET.snapAt = 0;
}
export function exSendSnap() {
  const P = [];
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    P.push([
      Math.round(p.x),
      Math.round(p.y),
      p.face,
      Math.round(p.dT),
      Math.round(p.fl),
      +(p.fa || 0).toFixed(2),
      Math.round(p.wh),
      Math.round(p.sh),
      p.hp,
      Math.round(p.inv),
      p.out ? 1 : 0,
      p.cb | 0,
      p.pts | 0,
      p.sc | 0,
      Math.round(p.flC),
      Math.round(p.flT || 0),
      Math.round(p.whC),
      Math.round(p.shC),
      Math.round(p.dC),
      p.frv | 0,
      Math.round(p.deadT || 0),
      p.gone ? 1 : 0,
      Math.round(p.ghost || 0),
      Math.round(p.hfl || 0),
      Math.round(p.cbt || 0),
      p.tw | 0
    ]);
  }
  const b = EX.bs;
  let B = 0;
  if (b) {
    B = {};
    for (const k in b) {
      const v = b[k];
      if (k === 'tx' || k === 'ty') continue;
      B[k] = typeof v === 'number' ? Math.round(v * 100) / 100 : v;
    }
  }
  netSend({
    t: 'x',
    w: EX.wave,
    ws: EX.wst,
    wt: Math.round(EX.wt),
    lf: EX.left,
    mi: Math.round(EX.mit),
    dd: EX.dead ? 1 : 0,
    wn: EX.win ? 1 : 0,
    ep: EX.epi ? 1 : 0,
    wk: EX.wk | 0,
    why: EX.why,
    ms: EX.msg ? [EX.msg.s, Math.round(EX.msg.t)] : 0,
    P,
    D: EX.dw
      .filter(d => !d.dead)
      .map(d => [
        d.id,
        Math.round(d.x),
        Math.round(d.y),
        d.f,
        Math.max(0, EXSTN.indexOf(d.st)),
        d.sh ? 1 : 0,
        Math.round(d.hit || 0),
        Math.round(d.at || 0),
        Math.round(d.al || 0),
        +(d.ga || 0).toFixed(2),
        +(d.aa || 0).toFixed(2),
        Math.round(d.mt || 0),
        +(d.ph || 0).toFixed(2),
        Math.round(d.sk || 0),
        Math.round(d.xc || 0),
        d.xb ? 1 : 0
      ]),
    AR: (EX.ar || []).map(a => [
      Math.round(a.x),
      Math.round(a.y),
      +a.vx.toFixed(1),
      +a.vy.toFixed(1),
      Math.round(a.gy)
    ]),
    B,
    DP: (EX.dep || []).map(t => [t.st === 'free' ? 0 : t.st === 'fort' ? 1 : 2, t.hp]),
    CT: (EX.ct || []).map(c => Math.round(c.cd)),
    SL: EX.sl.map(r => [Math.round(r.x), Math.round(r.y), Math.round(r.t), Math.round(r.R)]),
    ev: NET.ev.splice(0, 90)
  });
}
function exGuestInit(n, names, cols, w) {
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
  if (Array.isArray(names)) NET.names = names;
  S.launched = true;
  S.state = 'title';
  S.mapOpen = false;
  S.paused = false;
  exOpen();
  NET.gpv = {};
}
export function exApply(m) {
  const go = m.ev && m.ev.find(e => e[0] === 'go');
  if (go) exGuestInit(go[1], go[2], go[3], go[4]);
  if (!EX.on || !EX.gst) return;
  const wasEnd = EX.dead || EX.win;
  EX.wave = m.w;
  EX.wst = m.ws;
  EX.wt = m.wt;
  EX.left = m.lf;
  EX.mit = m.mi;
  EX.dead = !!m.dd;
  EX.win = !!m.wn;
  if (m.ep && !EX.epi) EX.ban = 520;
  EX.epi = !!m.ep;
  EX.wk = m.wk | 0;
  EX.why = m.why || '';
  EX.msg = m.ms ? { s: m.ms[0], t: m.ms[1] } : null;
  if (m.CT && EX.ct)
    m.CT.forEach((v, i) => {
      if (EX.ct[i]) EX.ct[i].cd = v;
    });
  if (m.DP && EX.dep)
    m.DP.forEach((a, i) => {
      const t = EX.dep[i];
      if (t) {
        t.st = a[0] === 0 ? 'free' : a[0] === 1 ? 'fort' : 'mined';
        t.hp = a[1];
      }
    });
  (m.P || []).forEach((a, i) => {
    const p = exPl(i);
    if (!p) return;
    p.tx = a[0];
    p.ty = a[1];
    if (p.x == null || Math.hypot(a[0] - p.x, a[1] - p.y) > 420 || (i === EX.cur && p.out)) {
      p.x = a[0];
      p.y = a[1];
    }
    if (i !== EX.cur) p.face = a[2];
    p.dT = a[3];
    const w0 = p.wh > 0;
    p.fl = a[4];
    p.fa = a[5];
    p.wh = a[6];
    p.sh = a[7];
    p.hp = a[8];
    p.inv = a[9];
    p.out = !!a[10];
    p.cb = a[11];
    p.pts = a[12];
    p.sc = a[13];
    p.flC = a[14];
    p.flT = a[15];
    p.whC = a[16];
    p.shC = a[17];
    p.dC = a[18];
    p.frv = a[19];
    p.deadT = a[20] || 0;
    p.gone = !!a[21];
    p.ghost = a[22] || 0;
    p.hfl = a[23] || 0;
    p.cbt = a[24] || 0;
    p.tw = a[25] | 0;
    if (!w0 && p.wh > 0) (p.rings || (p.rings = [])).push({ t: 0 });
  });
  const old = new Map(EX.dw.map(d => [d.id, d]));
  EX.dw = (m.D || []).map(a => {
    let d = old.get(a[0]);
    if (!d) d = { id: a[0], x: a[1], y: a[2] };
    d.tx = a[1];
    d.ty = a[2];
    d.f = a[3];
    d.st = EXSTN[a[4]] || 'walk';
    d.sh = !!a[5];
    d.hit = a[6];
    d.at = a[7];
    d.al = a[8];
    d.ga = a[9];
    d.aa = a[10];
    d.mt = a[11];
    d.ph = a[12];
    d.sk = a[13];
    d.xc = a[14] || 0;
    d.xb = !!a[15];
    d.mn = d.st === 'mine';
    return d;
  });
  if (m.AR) EX.ar = m.AR.map(a => ({ x: a[0], y: a[1], vx: a[2], vy: a[3], gy: a[4], l: 99 }));
  if (m.B) {
    const o = EX.bs,
      nb = Object.assign({}, m.B);
    if (o && o.hp > 0) {
      nb.tx = nb.x;
      nb.ty = nb.y;
      nb.x = o.x;
      nb.y = o.y;
    }
    EX.bs = nb;
  } else EX.bs = null;
  EX.sl = (m.SL || []).map(a => ({ x: a[0], y: a[1], t: a[2], R: a[3] }));
  for (const e of m.ev || []) {
    const k = e[0];
    if (k === 's') {
      try {
        sfx[e[1]] && sfx[e[1]]();
      } catch (er) {}
    } else if (k === 'xk') {
      exDie(e[1], e[2], e[3] || 1, e[4]);
      try {
        sfx.eat && sfx.eat();
      } catch (er) {}
    } else if (k === 'xp')
      EX.pp.push({ x: e[1], y: e[2], t: e[5] >= 30 ? 90 : 60, s: e[3], c: e[4], z: e[5] });
    else if (k === 'xb') {
      exBlastFx(e[1], e[2]);
    } else if (k === 'xh') exHurtFx(e[1], e[2], e[3]);
    else if (k === 'xs') {
      const kk = exK(e[2]);
      for (let i = 0; i < 28; i++) {
        const t = (i / 28) * 6.2832;
        EX.pt.push({
          x: e[1] + Math.cos(t) * 60 * kk,
          y: e[2] + Math.sin(t) * 14 * kk,
          vx: Math.cos(t) * rnd(3, 8),
          vy: Math.sin(t) * rnd(1, 3),
          l: 20,
          m: 20,
          s: rnd(10, 18) * kk,
          c: e[3] ? '255,170,60' : '150,130,110'
        });
      }
    }
  }
  if (!wasEnd && (EX.dead || EX.win)) asP(NET.me, () => exSubmit(EX.win || EX.epi, EX.win));
  if (EX.out && EX.gone && !EX.subd) asP(NET.me, () => exSubmit(false));
}
export function exGuestStep(dt) {
  EX.t += dt;
  if (EX.ban > 0) EX.ban -= dt;
  exSyncBtns();
  const I = exInput(),
    g = NET.gpv || (NET.gpv = {});
  NET.gI = I;
  if (!EX.dead && !EX.win && !EX.out && !S.paused) {
    for (const [a, c] of [
      ['dash', 'd'],
      ['whip', 'e'],
      ['shr', 'q']
    ])
      if (I[a] && !g[a]) netSend({ t: 'xk', id: NET.id, k: c });
    const k = exK(EX.y);
    let sp = (3 + 8.5 * k) * 1.25;
    if (EX.dT > 0) sp *= 1.9;
    const mx = I.dx * sp * dt,
      my = I.dy * sp * dt,
      ns = Math.max(1, Math.ceil(Math.hypot(mx, my) / 4));
    for (let i = 0; i < ns; i++) {
      const mv = exSlide(EX.x, EX.y, mx / ns, my / ns),
        nx = EX.x + mv[0],
        ny = EX.y + mv[1];
      if (exWalkS(nx, ny) || !exWalkS(EX.x, EX.y)) {
        EX.x = nx;
        EX.y = ny;
      }
    }
    if (EX.fl > 0) EX.face = Math.cos(EX.fa || 0) > 0 ? 1 : -1;
    else if (Math.abs(I.dx) > 0.15) EX.face = I.dx > 0 ? 1 : -1;
  }
  g.dash = I.dash;
  g.whip = I.whip;
  g.shr = I.shr;
  if (EX.tx != null) {
    const c = Math.min(1, 0.06 * dt);
    EX.x += (EX.tx - EX.x) * c;
    EX.y += (EX.ty - EX.y) * c;
  }
  const lp = o => {
    if (o && o.tx != null) {
      const c = Math.min(1, 0.3 * dt);
      o.x += (o.tx - o.x) * c;
      o.y += (o.ty - o.y) * c;
    }
  };
  for (let i = 0; i < EX.np; i++) if (i !== EX.cur) lp(EX.P[i]);
  EX.dw.forEach(lp);
  lp(EX.bs);
  for (let i = 0; i < EX.np; i++)
    exAs(i, () => {
      if (EX.fl > 0 && !EX.out) exFlameFx();
      EX.rings.forEach(r => (r.t += dt));
      EX.rings = EX.rings.filter(r => r.t < 22);
    });
  for (let i = 0; i < EX.np; i++)
    exAs(i, () => {
      if (EX.dT > 0 && !EX.out) exGhost();
    });
  EX.sl.forEach(r => (r.t += dt));
  EX.pt.forEach(q => {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.l -= dt;
  });
  EX.pt = EX.pt.filter(q => q.l > 0);
  exFxStep(dt);
  if (EX.pt.length > 1500) EX.pt.splice(0, EX.pt.length - 1500);
  exCam(dt);
}
