/* Moria: kooperace – týmový oheň, oživování, kolize hráčů, ukazatele. */
import { S } from '../zaklad/stav.js';
import { hitBoss } from './boss-zasah.js';
import { burst, hurt, killEnemy } from './zasahy.js';
import { ptsOf } from './plamen.js';
import { DCDV, SHRCD, whipCDV } from './schopnosti.js';
import { NET } from '../sit/sit.js';
import { skin } from '../ucet/skiny.js';
import { loadBoard, submitScore } from '../ucet/zebricek.js';
import { di, fimg, img, txt } from '../zaklad/grafika.js';
import { LOC, PL, asP, eachAll, np, pcol, scl } from '../zaklad/hraci.js';
import { W, ctx } from '../zaklad/platno.js';
import { clamp, cx, cy, hb, hit, varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';

S.TF = [0, 0, 0, 0];
S.teamCD = 0;
S.tfT = 0;
function teamFire(i) {
  const now = performance.now();
  if (!asP(i, () => !S.out && !S.flame && S.fireCD <= 0)) return false;
  S.TF[i] = now;
  if (S.teamCD > 0 || S.introT > 0 || S.state !== 'play') return false;
  const al = [];
  for (let k = 0; k < np(); k++) if (!asP(k, () => S.out || S.gone)) al.push(k);
  if (al.length < 2 || !al.every(k => now - S.TF[k] < 500)) return false;
  teamBlast(al);
  return true;
}
function teamBlast(al) {
  S.teamCD = 1800;
  S.tfT = 70;
  const L = S.enemies.slice();
  L.forEach((e, j) => asP(al[j % al.length], () => killEnemy(e, ptsOf(e))));
  S.bolts = [];
  if (S.g && S.g.hp > 0 && !(S.g.inv > 0) && !(S.g.sh > 0)) asP(al[0], () => hitBoss(false));
  if (S.state === 'play')
    al.forEach(k =>
      asP(k, () => {
        S.flame = null;
        S.fireCD = S.FCD;
      })
    );
  S.shake = Math.max(S.shake, 22);
  sfx.boom();
  sfx.level();
  if (NET.host && NET.joined) NET.ev.push(['tf']);
}
export function reviveKey(i, kind) {
  if (!S.coop || S.state !== 'play' || S.paused || (NET.on && !NET.host)) return false;
  let done = false;
  if (kind !== 'f') return false;
  if (teamFire(i)) return true;
  asP(i, () => {
    if (S.out) return;
    if (S.flame || S.fireCD > 0) return;
    let j = -1;
    for (let k = 0; k < np(); k++) {
      if (k === i) continue;
      const q = PL[k];
      if (q.out && !q.gone && q.deadT > 0 && q.balrog && hit(hb(S.balrog, 0.62), hb(q.balrog, 0.7))) {
        j = k;
        break;
      }
    }
    if (j < 0) return;
    asP(j, () => {
      S.out = false;
      S.deadT = 0;
      S.gone = false;
      S.lives = 1;
      S.invuln = 180;
      S.balrog.ghost = 180;
      S.combo = 0;
      S.flame = null;
      S.hurtFlash = 0;
      burst(cx(S.balrog), cy(S.balrog), 40, ['#fff', '#6cf', '#ffd23a'], 8);
      S.pops.push({ x: cx(S.balrog), y: Math.max(110, S.balrog.y), t: 100, s: 'Oživen!', c: '#9f9', z: 36 });
    });
    S.fireCD = S.FCD;
    S.flame = null;
    sfx.level();
    done = true;
  });
  return done;
}
export function drawCorpse() {
  if (!S.coop || !S.out || S.gone || !(S.deadT > 0) || !S.balrog) return;
  const b = S.balrog,
    sk = skin(),
    x = cx(b),
    y = cy(b),
    f = Math.max(0, S.deadT / 300);
  ctx.save();
  ctx.globalAlpha = 0.32 + 0.08 * Math.sin(S.animT * 0.25);
  di(fimg(img[sk.im], sk.flt), b.x, b.y, b.w, b.h);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  ctx.lineWidth = 8;
  ctx.strokeStyle = f > 0.34 ? '#6cf' : '#f55';
  ctx.beginPath();
  ctx.arc(x, y, b.w * 0.42, -Math.PI / 2, -Math.PI / 2 + 6.2832 * f);
  ctx.stroke();
  ctx.restore();
  txt((S.deadT / 60).toFixed(1), x, y + 12, 36, '#fff', 'center', 1);
  txt('Postav se na něj a použij oheň = oživit', x, Math.max(112, b.y - 6), 20, '#bfe9ff', 'center', 1);
}
export function bump(dt) {
  if (!S.coop) return;
  const n = np(),
    G = i =>
      i === S.curP
        ? { o: S.out, b: S.balrog, d: S.dashT }
        : { o: PL[i].out, b: PL[i].balrog, d: PL[i].dashT };
  for (let i = 0; i < n; i++) {
    const A = G(i);
    if (!A.o && A.b) {
      A.b.bumpT = (A.b.bumpT || 0) - dt;
      if (A.b.ghost > 0) A.b.ghost -= dt;
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const A = G(i),
        B = G(j);
      if (A.o || B.o || !A.b || !B.b) continue;
      const a = A.b,
        b = B.b;
      if (a.ghost > 0 || b.ghost > 0) continue;
      let dx = cx(b) - cx(a),
        dy = cy(b) - cy(a),
        d = Math.hypot(dx, dy);
      if (d >= 100 * scl() || A.d > 0 || B.d > 0) continue;
      if (d < 1) {
        dx = 1;
        dy = 0;
        d = 1;
      }
      const nx = dx / d,
        ny = dy / d,
        pen = (100 * scl() - d) / 2;
      a.x = clamp(a.x - nx * pen, 0, W - a.w);
      a.y = clamp(a.y - ny * pen, 0, S.H - a.h);
      b.x = clamp(b.x + nx * pen, 0, W - b.w);
      b.y = clamp(b.y + ny * pen, 0, S.H - b.h);
      if (a.bumpT <= 0 && b.bumpT <= 0) {
        a.bumpT = b.bumpT = 22;
        const k = 13;
        a.kx = -nx * k;
        a.ky = -ny * k;
        b.kx = nx * k;
        b.ky = ny * k;
        burst((cx(a) + cx(b)) / 2, (cy(a) + cy(b)) / 2, 16, ['#fff', '#ffd23a', '#ff7a00'], 6);
        S.shake = Math.max(S.shake, 7);
        S.hitStop = Math.max(S.hitStop, 3);
        sfx.hit();
        asP(i, hurt);
        asP(j, hurt);
      }
    }
}
export function drawBars() {
  if (S.state === 'over' || S.state === 'win') return; // po konci kola je na místě lišty tlačítko Menu
  const dv = S.coop && !NET.on ? LOC.dev[S.curP] : null,
    LB =
      dv === 'k2'
        ? ['Enter – oheň', '. – bič', 'R-Shift – skok', ', – zmenšení']
        : dv && dv[0] === 'p'
          ? ['A – oheň', '□ – bič', 'B – skok', '△ – zmenšení']
          : dv === 'k1'
            ? ['Mezerník – oheň', 'E – bič', 'Shift – skok', 'Q – zmenšení']
            : null,
    s = S.coop && (S.curP & 1) === 1,
    BW = S.coop ? 108 : 150,
    GAP = S.coop ? 6 : 14,
    by = S.H - 34 - (S.coop ? (S.curP >> 1) * 24 : 0);
  const A = [
    [
      1,
      S.flame ? 1 - S.flame.t / S.flame.dur : 1 - S.fireCD / S.FCD,
      !!S.flame,
      '#ff8a20',
      LB ? LB[0] : 'Mezerník – oheň'
    ],
    [
      S.UP.bic,
      S.whipT > 0 ? S.whipT / S.WHIP_T : 1 - S.whipCD / whipCDV(),
      S.whipT > 0,
      '#ffd23a',
      LB ? LB[1] : (S.padRef ? '□' : 'E') + ' – bič'
    ],
    [
      S.UP.dash,
      1 - Math.max(0, S.dashCD) / Math.max(1, DCDV()),
      S.dashT > 0,
      '#4cc8ff',
      LB ? LB[2] : (S.padRef ? 'B' : 'Shift') + ' – skok'
    ],
    [
      S.UP.mensi,
      S.shrinkT > 0 ? S.shrinkT / S.SHR_T : 1 - S.shrinkCD / SHRCD(),
      S.shrinkT > 0,
      '#b56cff',
      LB ? LB[3] : (S.padRef ? '△' : 'Q') + ' – zmenšení'
    ]
  ];
  if (S.coop) {
    const pc = pcol(S.curP);
    A.forEach(q => (q[3] = pc));
  }
  A.forEach((q, i) => {
    if (q[0] < 1) return;
    const x = s ? W - 12 - BW - i * (BW + GAP) : 12 + i * (BW + GAP),
      f = Math.max(0, Math.min(1, q[1])),
      ready = f >= 0.999 && !q[2];
    ctx.fillStyle = '#000a';
    ctx.fillRect(x, by, BW, 18);
    ctx.globalAlpha = ready ? 1 : 0.55;
    ctx.fillStyle = q[3];
    ctx.fillRect(x, by, BW * f, 18);
    ctx.globalAlpha = 1;
    if (ready || q[2]) {
      ctx.strokeStyle = q[3];
      ctx.lineWidth = 2;
      ctx.strokeRect(x, by, BW, 18);
    }
    ctx.save();
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 4;
    txt(q[4], x + BW / 2, by + 14, S.coop ? 12 : 14, '#fff');
    ctx.restore();
  });
}
export function nearB(x, y) {
  let b = null,
    bd = 1e9;
  for (let i = 0; i < np(); i++) {
    const o = i === S.curP ? { out: S.out, balrog: S.balrog } : PL[i];
    if (o.out || !o.balrog) continue;
    const d = Math.hypot(cx(o.balrog) - x, cy(o.balrog) - y);
    if (d < bd) {
      bd = d;
      b = o.balrog;
    }
  }
  return b || S.balrog;
}
export function setTok(me, m) {
  if (me === S.curP) S.tokMsg = m;
  else PL[me].tokMsg = m;
}
export function fireKey() {
  if (NET.on)
    return NET.host && S.curP >= 1 ? !!NET.rin[S.curP].f : !!(S.keys.Space || S.fireHeld || S.padHeldFire);
  if (S.coop) {
    const d = LOC.dev[S.curP];
    return d === 'k1'
      ? !!S.keys.Space
      : d === 'k2'
        ? !!(S.keys.Enter || S.keys.NumpadEnter)
        : !!(LOC.pin[S.curP] && LOC.pin[S.curP].f);
  }
  return S.coop && S.curP === 1
    ? S.keys.Enter || S.keys.NumpadEnter
    : S.keys.Space || S.fireHeld || S.padHeldFire;
}
export function p2do(fn) {
  if (S.coop && PL[1].acct) asP(1, fn);
}
export async function endAll(won) {
  if (NET.host && NET.joined) NET.ev.push(['e', won ? 1 : 0]);
  S.boardPending = false;
  const ps = [];
  eachAll(() => {
    if (!S.subd) {
      S.subd = true;
      ps.push(submitScore(won));
    }
  });
  try {
    await Promise.all(ps);
  } catch (e) {
    varuj('moria/coop', e);
  }
  await loadBoard();
  S.boardPending = true;
}
export function coopLines() {
  const r = ['Dostali jste se do vlny ' + S.wave];
  eachAll(() => {
    r.push(
      ((S.acct && S.acct.nick) || 'Hráč ' + (S.curP + 1)) +
        ': ' +
        S.score +
        (S.tokMsg ? '   (' + S.tokMsg + ')' : '')
    );
  });
  return r;
}
export function drawTag() {
  if (!S.coop || !S.balrog) return;
  const b = S.balrog,
    c = pcol(S.curP),
    n = (S.acct && S.acct.nick) || 'Hráč ' + (S.curP + 1),
    x = cx(b),
    y = Math.max(100, b.y + 24);
  ctx.save();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 22);
  ctx.lineTo(x + 9, y - 22);
  ctx.lineTo(x, y - 8);
  ctx.fill();
  ctx.restore();
  txt(n, x, y - 28, 20, c, 'center', 1);
}
