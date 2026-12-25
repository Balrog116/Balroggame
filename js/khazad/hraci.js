/* Khazad-dûm: stav hráčů, přepínání kontextu, vstupy, oživování, kolize. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { exHurt, exPop } from './boj.js';
import { exNearest } from './cesty.js';
import { exShake } from './kamera.js';
import { exInput, exSubmit } from './khazad.js';
import { exWalk } from './mapa.js';
import { EX, EXC, EXCS, EXH0, EXW, exK } from './svet.js';
import { NET } from '../sit/sit.js';
import { LOC, PL, asP } from '../zaklad/hraci.js';
import { rnd, varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';

const EXPF = [
  'fall',
  'tw',
  'twc',
  'twt',
  'tox',
  'toy',
  'x',
  'y',
  'face',
  'dT',
  'dC',
  'fl',
  'flC',
  'flT',
  'fon',
  'fh',
  'fa',
  'fdir',
  'wh',
  'whC',
  'whK',
  'whId',
  'fid',
  'sh',
  'shC',
  'hp',
  'inv',
  'sc',
  'cb',
  'pts',
  'sx',
  'sy',
  'stomp',
  'prev',
  'out',
  'subd',
  'subW',
  'ptsSub',
  'sidP',
  'tok',
  'rings',
  'slg',
  'frv',
  'tx',
  'ty',
  'deadT',
  'gone',
  'ghost',
  'bumpT',
  'kx',
  'ky',
  'hfl',
  'stn',
  'cbp',
  'cbt',
  'apx',
  'apy',
  'av',
  'aph',
  'alx',
  'adT',
  'asg'
];
export function exSaveP(i) {
  const p = EX.P[i];
  if (!p) return;
  for (const f of EXPF) p[f] = EX[f];
}
export function exLoadP(i) {
  const p = EX.P[i];
  if (!p) return;
  for (const f of EXPF) EX[f] = p[f];
  EX.cur = i;
}
// spustí fn v kontextu hráče i (Khazad pole v EX + účet/vylepšení/barva přes asP)
export function exAs(i, fn) {
  if (!EX.P[i]) return fn();
  if (i === EX.cur) return i === S.curP ? fn() : asP(i, fn);
  const c = EX.cur;
  exSaveP(c);
  exLoadP(i);
  try {
    return asP(i, fn);
  } finally {
    exSaveP(i);
    exLoadP(c);
  }
}
export const exPl = i => (i === EX.cur ? EX : EX.P[i]);
export function exTgt(x, y) {
  let bi = -1,
    bd = 1e18;
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (!p || p.out) continue;
    const q = Math.hypot(p.x - x, (p.y - y) * 1.4);
    if (q < bd) {
      bd = q;
      bi = i;
    }
  }
  return bi < 0 ? EX.cur : bi;
}
export function exName(i) {
  const a = i === S.curP ? S.acct : PL[i] && PL[i].acct;
  return (a && a.nick) || (NET.on && NET.names && NET.names[i]) || 'Hráč ' + (i + 1);
}
// počet srdíček na začátku: 1 + vylepšení Životy daného hráče (max 5)
function zivotyHrace(i) {
  const u = (S.coop && i !== S.curP && PL[i] && PL[i].UP) || S.UP;
  return Math.max(1, Math.min(5, 1 + ((u && u.zivot) | 0)));
}
export function exNewP(i) {
  const n = EX.np,
    ox = (i - (n - 1) / 2) * 240;
  let x = EXW * 0.5 + 60 + ox,
    y = EXH0 * 0.6;
  const q = exNearest(x, y);
  if (q) {
    x = q[0];
    y = q[1];
  }
  return {
    x,
    y,
    face: 1,
    dT: 0,
    dC: 0,
    fl: 0,
    flC: 0,
    flT: S.FCD,
    fon: 0,
    fh: 0,
    fa: 0,
    fdir: [1, 0],
    wh: 0,
    whC: 0,
    whK: 0,
    whId: 0,
    sh: 0,
    shC: 0,
    hp: zivotyHrace(i),
    inv: 0,
    sc: 0,
    cb: 0,
    pts: 0,
    sx: 0,
    sy: 0,
    stomp: 0,
    prev: {},
    out: false,
    subd: false,
    subW: false,
    ptsSub: 0,
    sidP: null,
    tok: '',
    rings: [],
    slg: 1,
    frv: 200,
    tx: null,
    ty: null,
    deadT: 0,
    gone: false,
    ghost: 0,
    bumpT: 0,
    kx: 0,
    ky: 0,
    hfl: 0,
    stn: 0,
    cbp: 0,
    cbt: 0
  };
}
export function exSubmitAll(won, partial) {
  for (let i = 0; i < EX.np; i++) exAs(i, () => exSubmit(won, partial));
}
export function exChkOut() {
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (p && !p.out) return;
  }
  if (EX.dead) return;
  EX.dead = true;
  EX.why = 'hp';
  exSubmitAll(!!EX.epi);
}
// po zvládnutí fáze vln se obnoví 30 % chybějícího mithrilu
export function exMitHeal() {
  const add = (EXC.max - EX.mit) * 0.3;
  EX.mit = Math.min(EXC.max, EX.mit + add);
  EX.mitH = Math.round((add / EXC.max) * 100);
  EX.msg = { s: 'Mithril obnoven  +' + EX.mitH + ' %', t: 150 };
  try {
    sfx.level && sfx.level();
  } catch (e) {
    varuj('khazad/hraci', e);
  }
  if (NET.on && NET.host) NET.ev.push(['s', 'level']);
}
export function exRevive() {
  if (!pr('zivotNavic')) return; // denní výzva s jediným životem
  for (let i = 0; i < EX.np; i++)
    exAs(i, () => {
      if (!EX.out) EX.hp = Math.min(7, 1 + EX.hp); // bonusové životy až 2 nad maximem z vylepšení
    });
}
export function exSfx(n) {
  try {
    sfx[n] && sfx[n]();
  } catch (e) {
    varuj('khazad/hraci', e);
  }
  if (NET.on && NET.host) NET.ev.push(['s', n]);
}
// vstup hráče i: sám / lokální více hráčů (klávesnice k1,k2 nebo ovladač) / online host (vzdálení hráči)
export function exInputP(i) {
  if (!S.coop) return exInput();
  if (NET.on) {
    if (!NET.host || i === 0) return exInput();
    const r = NET.rin[i] || {},
      q = NET.rk[i] || {};
    NET.rk[i] = {};
    const o = {
      dx: +r.dx || 0,
      dy: +r.dy || 0,
      fire: !!r.f,
      dash: !!q.d,
      whip: !!q.e,
      shr: !!q.q,
      tw: !!q.t,
      ts: q.p | 0
    };
    const l = Math.hypot(o.dx, o.dy);
    if (l > 1) {
      o.dx /= l;
      o.dy /= l;
    }
    return o;
  }
  const d = LOC.dev[i],
    k = S.keys,
    o = { dx: 0, dy: 0 };
  if (d === 'k1') {
    o.dx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    o.dy = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);
    o.fire = !!k.Space;
    o.dash = !!k.ShiftLeft;
    o.whip = !!k.KeyE;
    o.shr = !!k.KeyQ;
  } else if (d === 'k2') {
    o.dx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
    o.dy = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    o.fire = !!(k.Enter || k.NumpadEnter);
    o.dash = !!k.ShiftRight;
    o.whip = !!k.Period;
    o.shr = !!k.Comma;
  } else {
    const q = LOC.pin[i];
    if (q) {
      o.dx = q.x;
      o.dy = q.y;
      o.fire = !!q.f;
      o.dash = !!q.dash;
      o.whip = !!q.sq;
      o.shr = !!q.tri;
    }
  }
  const l = Math.hypot(o.dx, o.dy);
  if (l > 1) {
    o.dx /= l;
    o.dy /= l;
  }
  return o;
}
// oživení kamaráda: stůj u padlého a použij oheň (do 5 s), jako v Morii
export function exRevTry() {
  const k = exK(EX.y),
    me = EX.cur,
    x = EX.x,
    y = EX.y;
  let j = -1;
  for (let i = 0; i < EX.np; i++) {
    if (i === me) continue;
    const p = exPl(i);
    if (p.out && !p.gone && p.deadT > 0 && Math.hypot(p.x - x, (p.y - y) * 1.6) < 300 * k * EXCS + 60) {
      j = i;
      break;
    }
  }
  if (j < 0) return false;
  exAs(j, () => {
    EX.out = false;
    EX.deadT = 0;
    EX.gone = false;
    EX.hp = 1;
    EX.inv = 180;
    EX.ghost = 180;
    EX.cb = 0;
    EX.fl = 0;
    const kk = exK(EX.y);
    for (let i = 0; i < 40; i++) {
      const a = rnd(0, 6.28),
        s = rnd(2, 10);
      EX.pt.push({
        x: EX.x,
        y: EX.y - 250 * kk,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        l: rnd(25, 45),
        m: 45,
        s: rnd(6, 12),
        c: ['255,255,255', '102,204,255', '255,210,58'][i % 3]
      });
    }
    exPop(EX.x, EX.y - 600 * kk, 'Oživen!', '#9f9', 36);
  });
  exSfx('level');
  return true;
}
// náraz Balrogů do sebe: odstrčí je, oba ztratí život (oživený má chvíli vypnuté hitboxy)
export function exBump(dt) {
  if (EX.np < 2) return;
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (p.bumpT > 0) p.bumpT -= dt;
  }
  for (let i = 0; i < EX.np; i++)
    for (let j = i + 1; j < EX.np; j++) {
      const a = exPl(i),
        b = exPl(j);
      if (a.out || b.out || a.ghost > 0 || b.ghost > 0 || a.dT > 0 || b.dT > 0) continue;
      const k = exK((a.y + b.y) / 2),
        RR = 150 * k + 20;
      let dx = b.x - a.x,
        dy = (b.y - a.y) * 1.6,
        d = Math.hypot(dx, dy);
      if (d >= RR) continue;
      if (d < 1) {
        dx = 1;
        dy = 0;
        d = 1;
      }
      const nx = dx / d,
        ny = dy / d / 1.6,
        pen = (RR - d) / 2,
        mv = (q, sg) => {
          const x = q.x + nx * pen * sg,
            y = q.y + ny * pen * sg;
          if (exWalk(x, y)) {
            q.x = x;
            q.y = y;
          }
        };
      mv(a, -1);
      mv(b, 1);
      if (a.bumpT <= 0 && b.bumpT <= 0) {
        a.bumpT = b.bumpT = 22;
        const kk = 26 * k;
        a.kx = -nx * kk;
        a.ky = -ny * kk;
        b.kx = nx * kk;
        b.ky = ny * kk;
        const mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2 - 250 * k;
        for (let q = 0; q < 16; q++) {
          const t = rnd(0, 6.28),
            s2 = rnd(2, 8);
          EX.pt.push({
            x: mx,
            y: my,
            vx: Math.cos(t) * s2,
            vy: Math.sin(t) * s2,
            l: rnd(18, 34),
            m: 34,
            s: rnd(6, 10),
            c: ['255,255,255', '255,210,58', '255,122,0'][q % 3]
          });
        }
        exShake(7, i);
        exShake(7, j);
        exAs(i, exHurt);
        exAs(j, exHurt);
      }
    }
}
