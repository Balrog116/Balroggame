/* Moria – průběh hry: start, vlny, nekonečný boj, uložení rekordu a rozehrané hry. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { BOSSW, wcfg } from './konfig.js';
import { NET, netAfterInit } from '../sit/sit.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropyReset } from '../ucet/predmety.js';
import { submitScore } from '../ucet/zebricek.js';
import { eachAll, eachP, PL, scl } from '../zaklad/hraci.js';
import { W } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { playVideo } from '../zaklad/video.js';
import { ac, sfx } from '../zaklad/zvuk.js';

S.parts = [];
// odpočty do dalšího vyvolání nepřátel / skurutů (mění je i update v hra.js)
export const CAS = { spawn: 0, sk: 0 };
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
export function endCfg() {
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
  if (!S.coop && !NET.on && !S.vyzva && S.acct && String(S.acct.nick || '').toLowerCase() === 'test') {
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
  CAS.sk = 2500;
  S.bannerW = w;
  S.trollSeen = false;
  S.introT = 0;
  if (keep && S.balrog) {
    S.bannerT = w === BOSSW ? 200 : 0;
    CAS.spawn = 500;
  } else {
    S.bannerT = 210;
    CAS.spawn = 3900;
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
export function nextWave() {
  S.gainLife = false;
  const w = S.wave + 1;
  if (w === BOSSW) playVideo('boss', () => startWave(w, true), true);
  else startWave(w, true);
}
export function finishWave() {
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
    if (pr('zivotNavic') && [3, 6, 9].includes(S.wave) && S.lives < 1 + S.UP.zivot + 2) {
      S.lives++;
      S.gainLife = true;
    }
  });
  sfx.level();
}
