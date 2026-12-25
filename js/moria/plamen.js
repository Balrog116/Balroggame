/* Moria: ohnivý dech – míření a zásahy. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { gOdraz, hitBoss } from './boss-zasah.js';
import { burst, killEnemy } from './zasahy.js';
import { FWM, MISS } from './schopnosti.js';
import { skin } from '../ucet/skiny.js';
import { cx, cy, rnd } from '../zaklad/util.js';
import { rumble } from '../zaklad/vstup.js';
import { SFX_SOUBORY, sfx, snd } from '../zaklad/zvuk.js';

export function flameOrigin() {
  const m = skin().mouth;
  return [S.balrog.x + S.balrog.w * m[0], S.balrog.y + S.balrog.h * m[1]];
}
export function startFlame() {
  if (!pr('ohen')) return; // denní výzva bez ohně
  const o = snd[SFX_SOUBORY.fire];
  let dur = 120;
  const du = o && (o.buf ? o.buf.duration : o.a.duration);
  if (o && o.ok && isFinite(du) && du > 0.3) dur = Math.round(Math.min(4.5, Math.max(1, du)) * 60);
  S.flame = { t: 0, dur, ang: 0, hits: 0, init: false };
  sfx.fire();
  rumble((dur / 60) * 1000);
}
export const tier = e => (e === S.g ? 100 : e.arrow ? 50 : e.sk ? 10 : e.troll ? 5 : 1),
  ptsOf = e => (e.sk ? 10 : e.troll ? 5 : 1);
function flameTarget(ox, oy) {
  const R = S.FL + 120;
  let t = null,
    bt = 0,
    bd = 1e9;
  const arr = [];
  S.bolts.forEach(s => {
    if (s.k !== 'a' || Math.hypot(s.x - ox, s.y - oy) > 340) return;
    if ((cx(S.balrog) - s.x) * s.vx + (cy(S.balrog) - s.y) * s.vy > 0)
      arr.push({ x: s.x, y: s.y, w: 0, h: 0, arrow: true });
  });
  (S.g ? S.enemies.concat([S.g]) : S.enemies).concat(arr).forEach(e => {
    const d = Math.hypot(cx(e) - ox, cy(e) - oy);
    if (d > R) return;
    const ti = tier(e);
    if (ti > bt || (ti === bt && d < bd)) {
      t = e;
      bt = ti;
      bd = d;
    }
  });
  return t;
}
export function updateFlame(dt) {
  if (!S.flame) return;
  S.flame.t += dt;
  const [ox, oy] = flameOrigin(),
    tg = flameTarget(ox, oy);
  if (tg) {
    const ta = Math.atan2(cy(tg) - oy, cx(tg) - ox);
    if (!S.flame.init) {
      S.flame.ang = ta;
      S.flame.init = true;
    } else {
      let d = ta - S.flame.ang;
      while (d > Math.PI) d -= 6.2832;
      while (d < -Math.PI) d += 6.2832;
      S.flame.ang += d * Math.min(1, 0.12 * dt);
    }
  }
  const a = S.flame.ang,
    cs = Math.cos(a),
    sn = Math.sin(a);
  for (let k = 0; k < 8; k++) {
    const aa = a + rnd(-0.22, 0.22) * FWM(),
      sp = (rnd(9, 15) * S.FL) / 330;
    S.parts.push({
      x: ox + (rnd(-3, 3) * S.balrog.w) / 300,
      y: oy + (rnd(-3, 3) * S.balrog.w) / 300,
      vx: cs * 0 + Math.cos(aa) * sp,
      vy: Math.sin(aa) * sp,
      l: rnd(18, 26),
      m: 26,
      c: skin().pal.fl[k % 4],
      s: rnd(14, 26),
      gr: 1
    });
  }
  S.shake = Math.max(S.shake, 2);
  const inCone = o => {
    const rx = cx(o) - ox,
      ry = cy(o) - oy,
      s = rx * cs + ry * sn,
      pp = Math.abs(-rx * sn + ry * cs);
    if (s < -o.w * 0.3 || s > S.FL + o.w * 0.4) return false;
    return pp <= (22 + Math.max(0, s) * 0.22) * FWM() + o.w * 0.38;
  };
  for (const e of S.enemies.slice()) {
    if (inCone(e)) {
      S.flame.hits++;
      burst(cx(e), cy(e), e.troll ? 20 : 8, ['#ff7a00', '#ffd23a'], 5);
      killEnemy(e, ptsOf(e));
    }
  }
  for (let i = S.bolts.length - 1; i >= 0; i--) {
    const s = S.bolts[i];
    if (s.k === 'a' && inCone({ x: s.x - 15, y: s.y - 15, w: 30, h: 30 })) {
      S.flame.hits++;
      burst(s.x, s.y, 12, ['#ff7a00', '#ffd23a', '#fff'], 4);
      S.bolts.splice(i, 1);
    }
  }
  if (S.g && S.g.inv <= 0 && S.g.sh > 0 && inCone(S.g)) gOdraz();
  else if (S.g && S.g.inv <= 0 && inCone(S.g)) {
    S.flame.hits++;
    hitBoss();
    if (S.state !== 'play') return;
  }
  if (S.flame && S.flame.t >= S.flame.dur) {
    S.fireCD = S.flame.hits ? S.FCD : MISS();
    S.flame = null;
  }
}
