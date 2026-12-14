/* Moria: stav běhu, vlny, zranění, zabíjení nepřátel, hlavní update. */
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { bump, endAll, fireKey, nearB } from './coop.js';
import { BC, BOSSW, wcfg } from './konfig.js';
import { shootArrow, shootBolt, spawn, spawnSkurut } from './nepratele.js';
import { ptsOf, startFlame, updateFlame } from './plamen.js';
import { updateProlog } from './prolog.js';
import { SHSZ, whipTick } from './schopnosti.js';
import { NET, netAfterInit } from '../sit/sit.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropyKrok, dropyReset, seberDropy, zkusDrop } from '../ucet/predmety.js';
import { trailCol } from '../ucet/skiny.js';
import { submitScore } from '../ucet/zebricek.js';
import { img } from '../zaklad/grafika.js';
import { PL, anyOther, eachAll, eachP, scl } from '../zaklad/hraci.js';
import { W } from '../zaklad/platno.js';
import { clamp, cx, cy, hb, hit, rnd, varuj } from '../zaklad/util.js';
import { playVideo } from '../zaklad/video.js';
import { inputDir, syncAbilBtns } from '../zaklad/vstup.js';
import { ac, sfx } from '../zaklad/zvuk.js';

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
let skT = 0;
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
S.parts = [];
let spawnT = 0;
S.keys = {};
S.target = null;
S.down = false;
export function saveBest() {
  if (S.score > S.best) {
    S.best = S.score;
    try {
      localStorage.setItem('balrogBest', S.best);
    } catch (e) {
      varuj('moria/hra', e);
    }
  }
}
// odchod z rozehraného kola (pauza → menu, opuštění online hry): každý hráč uloží skóre, pokud ještě neuložil
export function ulozRozehrane() {
  eachAll(() => {
    if (!S.subd && S.score > 0) {
      saveBest();
      S.subd = true;
      submitScore(false);
    }
  });
}
// ---- Nekonečný boj po porážce Gandalfa ----
export const ENDW = 12;
S.ENDL = false;
S.endT = 0;
// start: skřeti 1,5× častěji než ve vlně 10, trollové a skuruti 3× častěji; trollů postupně přibývá, nepřátelé zrychlují (max +30 %)
// zrychlování nekonečného boje: +150 % za minutu a navíc se zrychluje čím dál víc (1 min = 3,75×, 2 min = 5×… 3 min = 8,75×)
export const endF = () => {
  const m = S.endT / 60000;
  return 1 + 1.5 * m + 0.25 * m * m;
};
function endCfg() {
  const b = wcfg(10),
    f = endF(),
    m = S.endT / 60000;
  return {
    sides: ['L', 'R', 'T', 'B'],
    interval: b.interval / 1.5 / f,
    count: b.count,
    troll: Math.min(0.55, ((b.troll * 3) / 1.5) * (1 + 0.35 * m)),
    thp: b.thp,
    target: Infinity,
    spd: b.spd * (1 + 0.06 * Math.min(5, m))
  };
}
export function contEndless() {
  if (S.state !== 'win' || (NET.on && !NET.host)) return;
  S.ENDL = true;
  S.endT = 0;
  S.boardOpen = false;
  S.boardPending = false;
  eachAll(() => {
    S.subd = false;
    S.tokMsg = '';
  });
  S.g = null;
  if (NET.host && NET.joined) {
    NET.ended = false;
    NET.ev.push(['cont']);
  }
  startWave(ENDW, false);
}
export function startGame(co) {
  S.ENDL = false;
  S.endT = 0;
  initRun(co);
  if (NET.host && NET.joined) netAfterInit();
  // testovací účet TEST: po úvodním videu začne Morie rovnou nekonečným bojem (Gandalf už poražen)
  if (!S.coop && !NET.on && S.acct && String(S.acct.nick || '').toLowerCase() === 'test') {
    playVideo(
      'uvod_morie',
      () => {
        S.ENDL = true;
        S.endT = 0;
        S.g = null;
        startWave(ENDW, false);
      },
      true
    );
    return;
  }
  playVideo('uvod_morie', () => startWave(1), true);
}
export function initRun(co) {
  ac();
  dropyReset();
  S.teamCD = 0;
  S.tfT = 0;
  S.TF = [0, 0, 0, 0];
  if (co === true || co === false) S.coop = co;
  if (S.coop && !NET.on && !PL[1].acct) S.coop = false;
  S.pops = [];
  S.newSkin = false;
  eachAll(() => {
    S.tokMsg = '';
    S.out = false;
    S.subd = false;
    S.deadT = 0;
    S.gone = false;
    S.kS = S.kT = S.kK = 0;
    S.score = 0;
    S.shownScore = 0;
    S.combo = 0;
    S.dashCD = 0;
    S.dashV = [0, 0];
    S.bvx = S.bvy = 0;
    S.hurtFlash = 0;
    S.comboPulse = 0;
    S.flame = null;
    if (S.curP) S.balrog = null;
    applyUpg();
    S.lives = 1 + S.UP.zivot; // základ 1 život, trvalé vylepšení Životy přidá až 4 další
  });
}
export function startWave(w, keep) {
  S.wave = w;
  S.state = 'play';
  S.kills = 0;
  S.enemies = keep ? S.enemies.filter(e => e.sk) : [];
  S.bolts = [];
  S.fires = [];
  S.done = false;
  S.doneT = 0;
  skT = 2500;
  S.bannerW = w;
  S.trollSeen = false;
  S.introT = 0;
  if (keep && S.balrog) {
    S.bannerT = w === BOSSW ? 200 : 0;
    spawnT = 500;
  } else {
    S.bannerT = 210;
    spawnT = 3900;
  }
  eachAll(() => {
    if (!keep || !S.balrog) {
      S.flame = null;
      S.invuln = 60;
      S.dashT = 0;
      S.fireCD = 0;
      S.shrinkT = S.shrinkCD = S.whipT = S.whipCD = 0;
      S.balrog = {
        x: startPos()[0],
        y: startPos()[1],
        w: 300 * scl(),
        h: 300 * scl(),
        speed: 6.5 * (S.coop ? 0.8 : 1) * (1 + (CFG.speed / 100) * S.UP.rychlost)
      };
    }
  });
  S.g =
    w === BOSSW
      ? {
          x: W - 250,
          y: S.H / 2 - 75 * scl(),
          w: 150 * scl(),
          h: 150 * scl(),
          hp: 8,
          max: 8,
          inv: 0,
          sh: 0, // štít (snímky): blokuje zásahy, jako Durinův štít v Khazad-dûm
          shc: 420, // odpočet do dalšího vyvolání štítu
          shF: 0, // záblesk štítu po odraženém zásahu
          shootT: 2000
        }
      : null;
}
function startPos() {
  if (!S.coop) return [60, S.H / 2 - 150];
  const h = 300 * scl(),
    r = S.curP & 1 ? S.H - 40 - h : 40;
  return [60 + (S.curP >> 1) * (h + 30), r];
}
function nextWave() {
  S.gainLife = false;
  const w = S.wave + 1;
  if (w === BOSSW) playVideo('boss', () => startWave(w, true), true);
  else startWave(w, true);
}
function finishWave() {
  S.done = true;
  S.doneT = 0;
  S.bannerW = S.wave + 1;
  S.bannerT = 210;
  S.bolts = [];
  S.enemies.forEach(e => {
    if (!e.sk) {
      e.vx *= 1.4;
      e.vy *= 1.4;
    }
  });
  S.gainLife = false;
  eachP(() => {
    if ([3, 6, 9].includes(S.wave) && S.lives < 1 + S.UP.zivot + 2) {
      S.lives++;
      S.gainLife = true;
    }
  });
  sfx.level();
}
export function burst(x, y, n, cols, sp) {
  if (S.LQ) n = Math.ceil(n / 2);
  if (NET.host && NET.joined && NET.ev.length < 90)
    NET.ev.push(['b', Math.round(x), Math.round(y), n, cols, sp]);
  for (let i = 0; i < n && S.parts.length < 480; i++) {
    const a = rnd(0, 6.28),
      s = rnd(1, sp);
    S.parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      l: rnd(25, 50),
      m: 50,
      c: cols[i % cols.length],
      s: rnd(3, 7)
    });
  }
}
export function hurt() {
  if (S.invuln > 0 || S.dashT > 0) return false;
  // Obrana: šance vykrýt zásah a o život nepřijít
  if (Math.random() < S.UP.obrana * 0.01) {
    S.invuln = 60;
    S.shake = 10;
    S.pops.push({ x: cx(S.balrog), y: Math.max(110, S.balrog.y), t: 70, s: 'Vykryto!', c: '#6cf', z: 28 });
    burst(cx(S.balrog), cy(S.balrog), 18, ['#9cd8ff', '#fff'], 6);
    return true;
  }
  S.lives--;
  S.hurtFlash = 14;
  loseCombo(cx(S.balrog), S.balrog.y);
  S.invuln = 100;
  S.shake = 22;
  sfx.hit();
  S.boom = { x: cx(S.balrog) - 90, y: cy(S.balrog) - 90 };
  S.boomT = 40;
  burst(cx(S.balrog), cy(S.balrog), 30, ['#fff', '#ff6a00', '#c00'], 7);
  if (S.lives <= 0) {
    saveBest();
    S.out = true;
    if (S.coop && anyOther()) {
      S.deadT = 300;
      S.gone = false;
      S.pops.push({ x: cx(S.balrog), y: Math.max(110, S.balrog.y), t: 90, s: 'Padl!', c: '#6cf', z: 26 });
    } else {
      endAll(false);
      const konec = () => {
        S.state = 'over';
        S.stateT = 0;
        sfx.lose();
      };
      // po poražení Gandalfa (nekonečná vlna) už se ukázka nepouští
      if (S.ENDL) konec();
      else playVideo('youshallnotpass', konec);
    }
  }
  return true;
}
S.spawnClk = 0;
S.spawnLog = [];
function loseCombo(x, y) {
  if (S.combo >= 3) {
    S.pops.push({
      x: Math.max(90, Math.min(W - 90, x)),
      y: Math.max(100, Math.min(S.H - 60, y)),
      t: 90,
      s: 'Combo ztraceno!',
      c: '#ff5a4a',
      z: 30
    });
    sfx.comboLost();
  }
  S.combo = 0;
}
// Zkrácení dobití ohně za zabití: poměrná část dobití (skřet 6 %, troll 19 %, skurut 25 %), combo bonus max ×1.75, s každým stupněm vylepšení ohně slábne (na max stupni na polovinu)
function refundFire(e, m) {
  const pct = (e.troll ? CFG.rf[1] : e.sk ? CFG.rf[2] : CFG.rf[0]) / 100;
  return S.FCD * pct * (1 + (Math.min(m, 4) - 1) * 0.25) * (1 - 0.1 * S.UP.ohen);
}
// critical hit: šance 1 % za stupeň vylepšení (max 5 %), kolem zabitého vybuchne oblast o poloměru biče a zabije další nepřátele v ní (bez řetězení)
let critBusy = false;
function critRoll(e) {
  if (critBusy || (NET.on && !NET.host) || Math.random() >= S.UP.kriticky * 0.01) return;
  critBusy = true;
  try {
    critVybuch(e);
  } finally {
    critBusy = false;
  }
}
function critVybuch(e) {
  const R = 150 * (S.balrog.w / 300),
    x = cx(e),
    y = cy(e);
  sfx.critical();
  S.pops.push({ x, y: y - 46, t: 60, s: 'KRITICKÝ ZÁSAH!', c: '#ff3a1a', z: 28 });
  burst(x, y, 40, ['#ff3a1a', '#ffd23a', '#fff'], 8);
  for (const o of S.enemies.slice()) {
    if (o === e) continue;
    const dx = cx(o) - x,
      dy = cy(o) - y;
    if (dx * dx + dy * dy <= (R + Math.max(o.w, o.h) * 0.3) ** 2) {
      burst(cx(o), cy(o), o.troll ? 20 : 8, ['#ff3a1a', '#ffd23a'], 5);
      killEnemy(o, ptsOf(o));
    }
  }
}
export function killEnemy(e, pts) {
  if (e.troll) S.kT++;
  else if (e.sk) S.kK++;
  else S.kS++;
  const m = mult();
  S.score += pts * m;
  S.kills++;
  S.pops.push({
    x: cx(e),
    y: cy(e) - 20,
    t: 60,
    s: '+' + pts * m,
    c: m > 1 ? '#ffd23a' : '#fff',
    z: 24 + Math.min(18, (m - 1) * 1.8)
  });
  S.comboT = 0;
  S.combo += e.troll ? 2 : e.sk ? 3 : 1;
  if (mult() > m) {
    sfx.comboUp();
    S.pops.push({ x: cx(S.balrog), y: S.balrog.y, t: 90, s: 'Combo ×' + mult() + '!', c: '#ff9a2e', z: 34 });
  }
  // zkrácení za zabití nikdy nesníží pauzu pod 1,5 s (po skončení ohně)
  if (!S.flame && S.fireCD > 0) S.fireCD = Math.max(Math.min(S.fireCD, 90), S.fireCD - refundFire(e, m));
  if (!(NET.on && !NET.host)) zkusDrop('moria', clamp(cx(e), 170, W - 170), clamp(cy(e), 170, S.H - 170)); // u okraje se posune, ať jde sebrat
  S.dying.push({
    im: e.sk ? img.skurut : e.troll ? img.troll : img.goblin,
    x: e.x,
    y: e.y,
    w: e.w,
    h: e.h,
    fl: e.sk ? cx(S.balrog) < cx(e) : e.vx > 0,
    t: 0,
    dur: e.troll ? 55 : 34,
    vx: (e.vx || 0) * 0.35 + rnd(-1.2, 1.2),
    vy: -rnd(2, 4),
    rot: rnd(-0.25, 0.25) * (e.troll ? 0.5 : 1)
  });
  if (S.dying.length > 60) S.dying.splice(0, S.dying.length - 60);
  if (S.pops.length > 60) S.pops.splice(0, S.pops.length - 60);
  if (NET.host && NET.joined) {
    const d = S.dying[S.dying.length - 1];
    NET.ev.push([
      'd',
      e.sk ? 2 : e.troll ? 1 : 0,
      Math.round(d.x),
      Math.round(d.y),
      d.w,
      d.h,
      d.fl ? 1 : 0,
      d.dur,
      +d.vx.toFixed(2),
      +d.vy.toFixed(2),
      +d.rot.toFixed(2)
    ]);
  }
  S.KF++;
  if (S.KF > 2) S.hitStop = 0;
  else if (!S.ENDL && S.enemies.length < 30) {
    if (e.troll) S.hitStop = Math.max(S.hitStop, 5);
    else if (e.sk) S.hitStop = Math.max(S.hitStop, 4);
  }
  S.comboPulse = 14;
  e.troll ? sfx.troll() : sfx.eat();
  critRoll(e);
  burst(cx(e), cy(e), e.troll ? 30 : 16, ['#ff7a00', '#ffd23a', '#fff'], 6);
  if (!S.LQ)
    for (let i = 0; i < (e.troll ? 8 : 4) && S.parts.length < 480; i++)
      S.parts.push({
        x: cx(e) + rnd(-20, 20),
        y: cy(e) + rnd(-10, 10),
        vx: rnd(-0.8, 0.8),
        vy: -rnd(1.5, 3.5),
        l: rnd(35, 60),
        m: 60,
        c: i % 2 ? '#ff9a2e' : '#ffd23a',
        s: rnd(3, 6),
        gr: 1
      });
  S.enemies.splice(S.enemies.indexOf(e), 1);
}

// ---- logika ----
export function updateParts(dt) {
  for (let i = S.parts.length - 1; i >= 0; i--) {
    const p = S.parts[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.l -= dt;
    if (p.l <= 0) S.parts.splice(i, 1);
  }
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
  if (!S.done && (spawnT -= dt * 16.667) <= 0) {
    spawn(c);
    spawnT = c.interval / (S.coop ? 2 : 1);
  }
  if (!S.done && S.wave >= 2 && S.wave < BOSSW && !S.trollSeen && S.kills >= Math.floor(c.target * 0.7))
    spawn({ sides: c.sides, count: 1, troll: 1, thp: 1, spd: c.spd });
  if (!S.done && S.wave >= 5 && (S.wave < BOSSW || S.wave === ENDW) && (skT -= dt * 16.667) <= 0) {
    skT = S.wave === ENDW ? 1500 / endF() : Math.max(3500, 7000 - (S.wave - 5) * 500);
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
// zásah do štítu: jen jiskry a záblesk, žádné poškození
export function gOdraz() {
  if (!S.g || S.g.shF > 0) return;
  S.g.shF = 14;
  burst(cx(S.g), cy(S.g), 10, ['#9cd8ff', '#fff'], 5);
}
export function hitBoss(touch) {
  if (S.g.sh > 0) return gOdraz();
  S.g.hp -= 1 + S.UP.poskozeni * 0.05; // vylepšení Poškození: bossové dostávají až o 25 % víc
  S.g.inv = 90;
  S.g.sh = 90 + 60; // po přemístění má ještě chvíli štít (1 s navíc po bliknutí)
  S.g.shc = Math.max(S.g.shc, 360);
  S.shake = 18;
  S.hitStop = Math.max(S.hitStop, 8);
  sfx.boom();
  S.boom = { x: cx(S.g) - 90, y: cy(S.g) - 90 };
  S.boomT = 45;
  burst(cx(S.g), cy(S.g), 40, ['#fff', '#6cf', '#ffd23a'], 8);
  S.bolts = [];
  if (S.g.hp <= 0) {
    S.score += 100 * mult();
    saveBest();
    endAll(true);
    sfx.win();
    S.state = 'win';
    S.stateT = 0;
    return;
  }
  const cs = [
    [0, 0],
    [W - S.g.w, 0],
    [0, S.H - S.g.h],
    [W - S.g.w, S.H - S.g.h]
  ];
  let bd = -1;
  cs.forEach(q => {
    const dd = Math.hypot(q[0] + S.g.w / 2 - cx(S.balrog), q[1] + S.g.h / 2 - cy(S.balrog));
    if (dd > bd) {
      bd = dd;
      S.g.x = q[0];
      S.g.y = q[1];
    }
  });
}
