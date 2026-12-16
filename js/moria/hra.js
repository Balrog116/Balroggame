/* Moria: stav běhu, vlny, zranění, zabíjení nepřátel, hlavní update. */
import { S } from '../zaklad/stav.js';
import { bump, fireKey, nearB } from './coop.js';
import { BC, BOSSW, wcfg } from './konfig.js';
import { shootArrow, shootBolt, spawn, spawnSkurut } from './nepratele.js';
import { ptsOf, startFlame, updateFlame } from './plamen.js';
import { updateProlog } from './prolog.js';
import { SHSZ, whipTick } from './schopnosti.js';
import { NET } from '../sit/sit.js';
import { dropyKrok, seberDropy } from '../ucet/predmety.js';
import { trailCol } from '../ucet/skiny.js';
import { submitScore } from '../ucet/zebricek.js';
import { eachAll, eachP, scl } from '../zaklad/hraci.js';
import { W } from '../zaklad/platno.js';
import { PV } from '../zaklad/pv.js';
import { clamp, cx, cy, hb, hit, pohniCastice, rnd, varuj } from '../zaklad/util.js';
import { inputDir } from '../zaklad/vstup.js';
import { syncAbilBtns } from '../zaklad/vstup-dotyk.js';
import { sfx } from '../zaklad/zvuk.js';
import { burst, hurt, killEnemy, loseCombo } from './zasahy.js';
import { CAS, endCfg, endF, ENDW, finishWave, nextWave } from './prubeh.js';
import './boss-zasah.js';

S.state = 'title';
S.stateT = 0;
S.wave = 1;
S.kills = 0;
S.lives = 3;
S.score = 0;
S.introT = 0;
S.invuln = 0;
S.dashT = 0;
S.dashCD = 0;
S.dashV = [0, 0];
S.fireCD = 0;
S.fireHeld = false;
S.shake = 0;
S.boomT = 0;
S.boom = { x: 0, y: 0 };
S.gainLife = false;
S.done = false;
S.doneT = 0;
S.bannerT = 0;
S.bannerW = 1;
S.trollSeen = false;
S.lastTap = null;
S.combo = 0;
S.pops = [];
S.FCD = 480;
export const mult = () => Math.min(11, 1 + Math.floor(S.combo / 5));
S.best = 0;
try {
  S.best = +localStorage.getItem('balrogBest') || 0;
} catch (e) {
  varuj('moria/hra', e);
}
S.flame = null;
S.animT = 0;
S.bvx = 0;
S.bvy = 0;
S.ghosts = [];
S.dying = [];
S.hitStop = 0;
S.hurtFlash = 0;
S.comboPulse = 0;
S.shownScore = 0;
S.balrog = undefined;
S.g = undefined;
S.enemies = [];
S.bolts = [];
S.fires = [];

// ---- logika ----
export function updateParts(dt) {
  pohniCastice(S.parts, dt);
}
export function update(dt) {
  syncAbilBtns();
  S.stateT += dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);
  updateProlog();
  if (
    S.state === 'title' ||
    S.state === 'over' ||
    S.state === 'win' ||
    S.state === 'video' ||
    S.state === 'prolog'
  ) {
    if (S.state === 'win' && Math.random() < 0.08 * dt)
      burst(rnd(100, W - 100), rnd(80, 400), 30, ['#ffd35a', '#ff6a00', '#fff', '#6cf'], 6);
    updateParts(dt);
    return;
  }
  eachP(() => {
    if (S.balrog.kx || S.balrog.ky) {
      S.balrog.x = clamp(S.balrog.x + S.balrog.kx * dt, 0, W - S.balrog.w);
      S.balrog.y = clamp(S.balrog.y + S.balrog.ky * dt, 0, S.H - S.balrog.h);
      const f = Math.pow(0.85, dt);
      S.balrog.kx *= f;
      S.balrog.ky *= f;
      if (Math.hypot(S.balrog.kx, S.balrog.ky) < 0.3) S.balrog.kx = S.balrog.ky = 0;
    }
    const px = S.balrog.x,
      py = S.balrog.y;
    if (S.dashT > 0) {
      S.dashT -= dt;
      S.ghosts.push({ x: S.balrog.x, y: S.balrog.y, t: 16, o: S.curP });
      S.balrog.x = clamp(S.balrog.x + S.dashV[0] * dt, 0, W - S.balrog.w);
      S.balrog.y = clamp(S.balrog.y + S.dashV[1] * dt, 0, S.H - S.balrog.h);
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
    } else {
      const d = inputDir();
      S.balrog.x = clamp(S.balrog.x + d[0] * S.balrog.speed * dt, 0, W - S.balrog.w);
      S.balrog.y = clamp(S.balrog.y + d[1] * S.balrog.speed * dt, 0, S.H - S.balrog.h);
    }
    S.bvx += ((S.balrog.x - px) / dt - S.bvx) * 0.2;
    S.bvy += ((S.balrog.y - py) / dt - S.bvy) * 0.2;
    if (S.dashCD > 0) S.dashCD -= dt;
    if (S.shrinkT > 0) S.shrinkT -= dt;
    if (S.shrinkCD > 0) S.shrinkCD -= dt;
    if (S.whipCD > 0) S.whipCD -= dt;
    {
      const tg = S.shrinkT > 0 ? Math.round(300 * scl() * SHSZ()) : Math.round(300 * scl());
      if (Math.abs(S.balrog.w - tg) > 0.4) {
        const nw = S.balrog.w + (tg - S.balrog.w) * Math.min(1, 0.22 * dt);
        S.balrog.x += (S.balrog.w - nw) / 2;
        S.balrog.y += (S.balrog.h - nw) / 2;
        S.balrog.w = S.balrog.h = nw;
      } else if (S.balrog.w !== tg) {
        S.balrog.x += (S.balrog.w - tg) / 2;
        S.balrog.y += (S.balrog.h - tg) / 2;
        S.balrog.w = S.balrog.h = tg;
      }
      S.balrog.x = clamp(S.balrog.x, 0, W - S.balrog.w);
      S.balrog.y = clamp(S.balrog.y, 0, S.H - S.balrog.h);
    }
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
  });
  // vzácný předmět na zemi: přejitím se sebere (v síťové hře jen vlastním Balrogem)
  dropyKrok(dt);
  eachP(() => {
    if (!S.balrog || S.out || (NET.on && S.curP !== NET.me)) return;
    const q = seberDropy('moria', cx(S.balrog), cy(S.balrog), S.balrog.w * 0.42);
    if (q) {
      S.pops.push({
        x: cx(S.balrog),
        y: Math.max(110, S.balrog.y),
        t: 120,
        s: 'Získáno: ' + q.n + '!',
        c: '#ffd23a',
        z: 34
      });
      sfx.level();
    }
  });
  if (S.teamCD > 0) S.teamCD -= dt;
  bump(dt);
  eachAll(() => {
    if (!S.out && S.combo > 0 && S.balrog && S.enemies.length) {
      S.comboT += dt;
      if (S.comboT >= 300) {
        S.comboT = 0;
        loseCombo(cx(S.balrog), S.balrog.y);
      }
    }
  });
  eachAll(() => {
    if (S.out && !S.gone && S.deadT > 0) {
      S.deadT -= dt;
      if (S.deadT <= 0) {
        S.deadT = 0;
        S.gone = true;
        S.subd = true;
        submitScore(false);
      }
    }
  });
  updateParts(dt);
  if (S.boomT > 0) S.boomT -= dt;
  for (let i = S.pops.length - 1; i >= 0; i--) {
    const q = S.pops[i];
    q.t -= dt;
    q.y -= 0.7 * dt;
    if (q.t <= 0) S.pops.splice(i, 1);
  }
  if (S.bannerT > 0) {
    S.bannerT -= dt;
    const sp = S.bannerW === BOSSW ? 330 : 170;
    // telefon na výšku: nápis vlny je uprostřed okna s kamerou, ohnivé jiskry musí vznikat tamtéž (ve světě)
    const pk = PV.on ? PV.k : 1,
      cxB = PV.on ? PV.cam + W / pk / 2 : W / 2,
      yOff = PV.on ? (PV.mapH - 800) / 2 : 0,
      spB = Math.min(sp, W / pk / 2 - 20);
    for (let k = 0; k < 3; k++)
      S.parts.push({
        x: cxB + rnd(-spB, spB),
        y: (rnd(255, 340) + yOff) / pk,
        vx: rnd(-0.6, 0.6),
        vy: rnd(-3.5, -1),
        l: rnd(25, 45),
        m: 45,
        c: Math.random() < 0.5 ? '#ff7a00' : '#ffd23a',
        s: rnd(4, 9)
      });
  }
  if (
    eachP(() => {
      if (S.invuln > 0) S.invuln -= dt;
      S.fireCD = Math.max(0, S.fireCD - dt);
      if (!S.flame && S.fireCD <= 0 && fireKey()) startFlame();
      updateFlame(dt);
      if (S.state !== 'play') return true;
      if (S.whipT > 0) {
        S.whipT -= dt;
        whipTick(dt);
      }
      if (S.state !== 'play') return true;
    })
  )
    return;
  if (S.state !== 'play') return;
  const c = S.wave === BOSSW ? BC : S.wave === ENDW ? endCfg() : wcfg(S.wave);
  if (S.wave === ENDW) S.endT += dt * 16.667;
  S.spawnClk += dt * 16.667;
  if (!S.done && (CAS.spawn -= dt * 16.667) <= 0) {
    spawn(c);
    CAS.spawn = c.interval / (S.coop ? 2 : 1);
  }
  if (!S.done && S.wave >= 2 && S.wave < BOSSW && !S.trollSeen && S.kills >= Math.floor(c.target * 0.7))
    spawn({ sides: c.sides, count: 1, troll: 1, thp: 1, spd: c.spd });
  if (!S.done && S.wave >= 5 && (S.wave < BOSSW || S.wave === ENDW) && (CAS.sk -= dt * 16.667) <= 0) {
    CAS.sk = S.wave === ENDW ? 1500 / endF() : Math.max(3500, 7000 - (S.wave - 5) * 500);
    spawnSkurut();
  }
  for (let i = S.enemies.length - 1; i >= 0; i--) {
    const e = S.enemies[i];
    if (!e) continue;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.troll) {
      const s = Math.sin(S.animT * 0.1 + (e.ph || 0));
      if (e.ps > 0 && s <= 0 && e.x + e.w > 0 && e.x < W && e.y + e.h > 0 && e.y < S.H)
        S.shake = Math.max(S.shake, 3);
      e.ps = s;
    }
    if (e.sk && (e.sT -= dt * 16.667) <= 0) {
      shootArrow(e);
      e.sT = 3000;
    }
    if (
      (e.vx > 0 && e.x > W) ||
      (e.vx < 0 && e.x + e.w < 0) ||
      (e.vy > 0 && e.y > S.H) ||
      (e.vy < 0 && e.y + e.h < 0)
    ) {
      if (!e.troll && !e.sk)
        eachP(() => {
          loseCombo(e.x, e.y);
        });
      S.enemies.splice(i, 1);
      continue;
    }
    if (
      eachP(() => {
        if (S.enemies.indexOf(e) < 0) return;
        if (hit(hb(S.balrog, 0.58), hb(e, 0.8))) {
          if (!e.troll) {
            if (!e.sk) sfx.soulShot();
            killEnemy(e, ptsOf(e));
          } else if (S.whipT > 0) {
            // aktivní bič trolla zabije, i když se dotkl hitboxu dřív, než ho zasáhla maska biče (typicky zespodu / ve stejném snímku)
            burst(cx(e), cy(e), 20, ['#ffd23a', '#fff'], 5);
            killEnemy(e, ptsOf(e));
          } else if (S.invuln <= 0 && S.dashT <= 0) {
            hurt();
            S.kills++;
            const k = S.enemies.indexOf(e);
            if (k >= 0) S.enemies.splice(k, 1);
            if (S.state !== 'play') return true;
          }
        }
      })
    )
      return;
  }
  for (let i = S.bolts.length - 1; i >= 0; i--) {
    const s = S.bolts[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < -80 || s.x > W + 80 || s.y < -80 || s.y > S.H + 80) {
      S.bolts.splice(i, 1);
      continue;
    }
    if (
      eachP(() => {
        const k = S.bolts.indexOf(s);
        if (k < 0) return;
        if (
          hit(hb(S.balrog, 0.58), { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }) &&
          S.invuln <= 0 &&
          S.dashT <= 0
        ) {
          S.bolts.splice(k, 1);
          hurt();
          if (S.state !== 'play') return true;
        }
      })
    )
      return;
  }
  if (S.g) {
    if (S.g.inv > 0) S.g.inv -= dt;
    if (S.g.sh > 0) S.g.sh -= dt;
    if (S.g.shF > 0) S.g.shF -= dt;
    // občas si Gandalf vyvolá štít (~3 s), pak zase 7–11 s bez něj
    if (S.g.inv <= 0 && S.g.sh <= 0 && (S.g.shc -= dt) <= 0) {
      S.g.sh = 180;
      S.g.shc = 420 + Math.random() * 240;
      S.pops.push({ x: cx(S.g), y: S.g.y - 10, t: 60, s: 'Štít!', c: '#9cd8ff' });
    }
    const tb = nearB(cx(S.g), cy(S.g)),
      ax = cx(S.g) - cx(tb),
      ay = cy(S.g) - cy(tb),
      d = Math.hypot(ax, ay) || 1;
    let vx = ax / d + ((W / 2 - cx(S.g)) / W) * 0.7,
      vy = ay / d + ((S.H / 2 - cy(S.g)) / S.H) * 0.7;
    const vl = Math.hypot(vx, vy) || 1;
    S.g.x = clamp(S.g.x + (vx / vl) * 3.2 * dt, 0, W - S.g.w);
    S.g.y = clamp(S.g.y + (vy / vl) * 3.2 * dt, 0, S.H - S.g.h);
    if (S.g.inv <= 0 && (S.g.shootT -= dt * 16.667) <= 0) {
      shootBolt();
      S.g.shootT = 1700;
    }
    if (
      S.g.inv <= 0 &&
      eachP(() => {
        // dotykem Gandalfa zabít nejde (jen plamenem nebo bičem) – naopak on zraní Balroga a ubere život
        if (S.g && S.g.inv <= 0 && hit(hb(S.balrog, 0.7), hb(S.g, 0.9))) {
          if (S.invuln > 0 || S.dashT > 0) return;
          burst(cx(S.balrog), cy(S.balrog), 16, ['#9cd8ff', '#fff'], 6);
          hurt();
          return S.state !== 'play';
        }
      })
    )
      return;
  } else if (!S.done && S.kills >= c.target) finishWave();
  if (S.done && !S.g) {
    S.doneT += dt;
    if (S.enemies.length === 0) {
      if (S.bannerT <= 0) nextWave();
    } else if (S.doneT > 360) {
      S.enemies.forEach(e => burst(cx(e), cy(e), 8, ['#888', '#ccc'], 4));
      S.enemies = [];
    }
  }
}
