/* Moria – zásahy: částice výbuchu, zranění Balroga, kombo, kritické zásahy, zabití nepřítele. */
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { endAll } from './coop.js';
import { ptsOf } from './plamen.js';
import { NET } from '../sit/sit.js';
import { zkusDrop } from '../ucet/predmety.js';
import { img } from '../zaklad/grafika.js';
import { anyOther } from '../zaklad/hraci.js';
import { W } from '../zaklad/platno.js';
import { clamp, cx, cy, rnd } from '../zaklad/util.js';
import { playVideo } from '../zaklad/video.js';
import { sfx } from '../zaklad/zvuk.js';
import { mult } from './hra.js';
import { saveBest } from './prubeh.js';
import { vibruj } from '../zaklad/telefon.js';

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
  vibruj(S.lives > 0 ? 90 : [120, 60, 220]);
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
export function loseCombo(x, y) {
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
