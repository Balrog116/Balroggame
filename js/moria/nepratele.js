/* Moria: spawn nepřátel, skurut a šípy. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { nearB } from './coop.js';
import { ENDW } from './prubeh.js';
import { img } from '../zaklad/grafika.js';
import { scl } from '../zaklad/hraci.js';
import { W } from '../zaklad/platno.js';
import { cx, cy, rnd } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';

// pozice podél okraje: většinou uprostřed (1/4–3/4), rohy vzácně a nikdy v protilehlých rozích během 3 s
function edgeU(side) {
  let u = Math.random() < (S.wave <= 5 ? 0.62 : 0.8) ? rnd(0.25, 0.75) : rnd(0.06, 0.94);
  if (u < 0.25 || u > 0.75) {
    const qx = side === 'L' ? 0 : side === 'R' ? 1 : u < 0.5 ? 0 : 1,
      qy = side === 'T' ? 0 : side === 'B' ? 1 : u < 0.5 ? 0 : 1,
      q = qx * 2 + qy;
    S.spawnLog = S.spawnLog.filter(o => S.spawnClk - o.t < 3000);
    if (S.spawnLog.some(o => o.q === 3 - q)) u = rnd(0.25, 0.75);
    else S.spawnLog.push({ q, t: S.spawnClk });
  }
  return u;
}
export function spawn(c) {
  if (S.enemies.length > (S.wave === ENDW ? 230 : 170)) return;
  for (let i = 0; i < c.count * pr('pocet'); i++) {
    const s = c.sides[Math.floor(Math.random() * c.sides.length)],
      t = Math.random() < c.troll,
      z = (t ? 240 : 100) * scl(),
      zw = (t ? 175 : 100) * scl(),
      sp = (t ? rnd(1.3, 1.8) : rnd(2.5, 5)) * c.spd * (S.coop ? 0.8 : 1) * pr('rychlost');
    const e = { w: zw, h: z, troll: t, hp: t ? c.thp : 1, vx: 0, vy: 0, ph: rnd(0, 6.28) };
    if (t) S.trollSeen = true;
    if (s === 'L') {
      e.x = -zw;
      e.y = 50 + edgeU(s) * (S.H - z - 50);
      e.vx = sp;
    } else if (s === 'R') {
      e.x = W;
      e.y = 50 + edgeU(s) * (S.H - z - 50);
      e.vx = -sp;
    } else if (s === 'T') {
      e.x = edgeU(s) * (W - zw);
      e.y = -z;
      e.vy = sp;
    } else {
      e.x = edgeU(s) * (W - zw);
      e.y = S.H;
      e.vy = -sp;
    }
    S.enemies.push(e);
  }
}
export function shootArrow(e) {
  const tb = nearB(cx(e), cy(e)),
    a = Math.atan2(cy(tb) - cy(e), cx(tb) - cx(e));
  S.bolts.push({ x: cx(e), y: cy(e), vx: Math.cos(a) * 7.5, vy: Math.sin(a) * 7.5, r: 9, k: 'a' });
  sfx.arrow();
}
export function spawnSkurut() {
  if (S.enemies.filter(e => e.sk).length >= 1 + Math.floor((S.wave - 5) / 2)) return;
  const asp =
      img.skurut && img.skurut.naturalWidth ? img.skurut.naturalWidth / img.skurut.naturalHeight : 0.7,
    h = 150 * scl(),
    w = Math.round(h * asp);
  let e;
  for (let k = 0; k < 6; k++) {
    const s = 'LRTB'[Math.floor(Math.random() * 4)];
    e = { w, h, sk: true, hp: 1, vx: 0, vy: 0, sT: 1500, ph: rnd(0, 6.28) };
    if (s === 'L') {
      e.x = 0;
      e.y = rnd(60, S.H - h - 10);
    } else if (s === 'R') {
      e.x = W - w;
      e.y = rnd(60, S.H - h - 10);
    } else if (s === 'T') {
      e.x = rnd(10, W - w - 10);
      e.y = 52;
    } else {
      e.x = rnd(10, W - w - 10);
      e.y = S.H - h;
    }
    const tb = nearB(cx(e), cy(e));
    if (Math.hypot(cx(e) - cx(tb), cy(e) - cy(tb)) > 320) break;
  }
  S.enemies.push(e);
}
export function shootBolt() {
  const tb = nearB(cx(S.g), cy(S.g)),
    a0 = Math.atan2(cy(tb) - cy(S.g), cx(tb) - cx(S.g));
  [-0.28, 0, 0.28].forEach(d =>
    S.bolts.push({ x: cx(S.g), y: cy(S.g), vx: Math.cos(a0 + d) * 6, vy: Math.sin(a0 + d) * 6, r: 16 })
  );
  sfx.shoot();
}
