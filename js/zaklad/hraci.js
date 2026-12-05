/* Hráči a kooperace: data hráčů, barvy, přepínání kontextu hráče (asP, eachP). */
import { S } from './stav.js';
import { varuj } from './util.js';

S.coop = false;
S.out = false;
S.subd = false;
S.curP = 0;
S.deadT = 0;
S.gone = false;
export const PL = [{}, {}, {}, {}];
S.comboT = 0;
// Morie: combo se ztratí po 5 s bez zabití
function savePl(p) {
  p.balrog = S.balrog;
  p.acct = S.acct;
  p.UP = S.UP;
  p.FCD = S.FCD;
  p.FL = S.FL;
  p.lives = S.lives;
  p.score = S.score;
  p.shownScore = S.shownScore;
  p.combo = S.combo;
  p.comboT = S.comboT;
  p.kS = S.kS;
  p.kT = S.kT;
  p.kK = S.kK;
  p.flame = S.flame;
  p.fireCD = S.fireCD;
  p.dashT = S.dashT;
  p.dashCD = S.dashCD;
  p.dashV = S.dashV;
  p.invuln = S.invuln;
  p.shrinkT = S.shrinkT;
  p.shrinkCD = S.shrinkCD;
  p.whipT = S.whipT;
  p.whipCD = S.whipCD;
  p.bvx = S.bvx;
  p.bvy = S.bvy;
  p.hurtFlash = S.hurtFlash;
  p.comboPulse = S.comboPulse;
  p.tokMsg = S.tokMsg;
  p.out = S.out;
  p.subd = S.subd;
  p.deadT = S.deadT;
  p.gone = S.gone;
}
function loadPl(p) {
  S.balrog = p.balrog;
  S.acct = p.acct;
  S.UP = p.UP;
  S.FCD = p.FCD;
  S.FL = p.FL;
  S.lives = p.lives;
  S.score = p.score;
  S.shownScore = p.shownScore;
  S.combo = p.combo;
  S.comboT = p.comboT || 0;
  S.kS = p.kS;
  S.kT = p.kT;
  S.kK = p.kK;
  S.flame = p.flame;
  S.fireCD = p.fireCD;
  S.dashT = p.dashT;
  S.dashCD = p.dashCD;
  S.dashV = p.dashV;
  S.invuln = p.invuln;
  S.shrinkT = p.shrinkT;
  S.shrinkCD = p.shrinkCD;
  S.whipT = p.whipT;
  S.whipCD = p.whipCD;
  S.bvx = p.bvx;
  S.bvy = p.bvy;
  S.hurtFlash = p.hurtFlash;
  S.comboPulse = p.comboPulse;
  S.tokMsg = p.tokMsg;
  S.out = p.out;
  S.subd = p.subd;
  S.deadT = p.deadT;
  S.gone = p.gone;
}
S.COL = [0, 1, 2, 3];
S.mSkin = 0;
try {
  S.mSkin = Math.max(0, Math.min(3, +localStorage.getItem('balrog_mskin') || 0));
} catch (e) {
  varuj('zaklad/hraci', e);
}
export function assignCols(pr) {
  const used = [],
    o = [0, 1, 2, 3];
  const pick = (i, want) => {
    let c = want != null && !used.includes(want) ? want : [0, 1, 2, 3].find(x => !used.includes(x));
    used.push(c);
    o[i] = c;
  };
  for (let i = 0; i < 4; i++) if (pr[i] !== undefined) pick(i, pr[i]);
  for (let i = 0; i < 4; i++) if (pr[i] === undefined) pick(i, null);
  return o;
}
export const LOC = { stage: '', kb: true, pads: [], dev: [], pin: [], old: {} };
S.NP = 2;
export const np = () => (S.coop ? S.NP : 1);
export const scl = () => (S.coop ? (S.NP > 2 ? 0.5 : 0.6) : 1);
export const pcol = i => ['#ffb02e', '#6cf', '#7f7', '#f66'][S.COL[i]] || '#fff';
export function asP(i, fn) {
  if (i === S.curP) return fn();
  const c = S.curP;
  savePl(PL[c]);
  loadPl(PL[i]);
  S.curP = i;
  try {
    return fn();
  } finally {
    savePl(PL[i]);
    loadPl(PL[c]);
    S.curP = c;
  }
}
function isOut(i) {
  return i === S.curP ? S.out : !!PL[i].out;
}
export function eachP(fn) {
  for (let i = 0; i < np(); i++) {
    if (isOut(i)) continue;
    if (asP(i, fn) === true) return true;
  }
  return false;
}
export function eachAll(fn) {
  for (let i = 0; i < np(); i++) asP(i, fn);
}
export function anyOther() {
  for (let i = 0; i < np(); i++) if (i !== S.curP && !isOut(i)) return true;
  return false;
}
