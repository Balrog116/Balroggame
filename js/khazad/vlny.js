/* Khazad-dûm: spawn trpaslíků a vlny. */
import { exNearest } from './cesty.js';
import { exBoss } from './durin.js';
import { exAs } from './hraci.js';
import { exPickDep } from './loziska.js';
import { EXS, exWalk } from './mapa.js';
import { EX, EXW, IMW } from './svet.js';
import { S } from '../zaklad/stav.js';
import { rnd } from '../zaklad/util.js';

export const EXSPF = 0.55,
  EXSPC = 1.6;
export function exPickH() {
  const n = EXS.length;
  if (!EX.sord || EX.sord.length !== n || EX.si >= n) {
    EX.sord = EXS.map((_, i) => i).sort(() => Math.random() - 0.5);
    EX.si = 0;
  }
  return EX.sord[EX.si++];
}
let SHF,
  PS,
  EPI_R = 0;
export function exSpawn(i) {
  const s = EXS[i],
    sc = EXW / IMW;
  const J = EXPH[EX.wave] ? 0.25 : 1;
  EPI_R = Math.random(); // epilog po Durinovi: 50 % se štítem, 40 % s kuší
  const EW = exEW();
  let x = s[0] * sc + rnd(-30, 30) * J,
    y = s[1] * sc + rnd(-10, 10) * J;
  if (!exWalk(x, y)) {
    const n = exNearest(x, y);
    if (n) {
      x = n[0];
      y = n[1];
    }
  }
  EX.dw.push({
    id: ++EX.did,
    sh: (SHF = EX.epi ? EPI_R < 0.5 : EW >= 3 && Math.random() < (PS = Math.min(0.4, 0.1 + 0.04 * EW))),
    xb: EX.epi ? !SHF && EPI_R < 0.9 : !SHF && EW >= 3 && Math.random() < PS * 0.8,
    xc: 0,
    xd: 0,
    sd: 0,
    stn: 0,
    x,
    y,
    hp: EW >= 8 ? 4 : 3,
    f: 1,
    ph: rnd(0, 6),
    a: 0,
    hit: 0,
    dead: false,
    ag: false,
    mn: false,
    dep: exPickDep(),
    dm: false,
    bat: false
  });
}
export function exSum(n) {
  // posily: n trpaslíků najednou, rovnoměrně ze všech spawnerů
  for (let i = 0; i < n; i++) exSpawn(i % EXS.length);
  EX.msg = { s: 'Durin volá posily!', t: 130 };
}
export const EXSEP = 255,
  EXSEPF = 8;
// min. odstup trpaslíků (svět. jednotky při k=1) a síla odpuzování
export const EXPH = { 1: [1, 5], 6: [6, 8], 9: [9, 10] },
  EXPN = w => {
    const q = EXPH[w];
    let n = 0;
    if (q) for (let i = q[0]; i <= q[1]; i++) n += 10 * i;
    return n;
  },
  EXW5 = 150;
// počet zabitých trpaslíků potřebný k dokončení vln 1..i (vlna i = 10·i zabitých); z toho se počítá vlna v horní liště
export const EXKQ = i => 5 * i * (i + 1);
export function exWd() {
  const k = EX.wk | 0;
  for (let i = 1; i < 10; i++) if (k < EXKQ(i)) return i;
  return 10;
}
export const exWN = w => (EXPH[w] ? 'Vlny ' + EXPH[w][0] + '–' + EXPH[w][1] : 'Vlna ' + w);
function exEW() {
  const q = EXPH[EX.wave];
  if (!q) return EX.wave;
  let k = EXPN(EX.wave) - EX.left;
  for (let i = q[0]; i <= q[1]; i++) {
    k -= 10 * i;
    if (k < 0) return i;
  }
  return q[1];
}
export function exWave(w) {
  EX.wave = w;
  EX.wst = 'intro';
  EX.wt = 170;
  EX.left = EXPH[w] ? EXPN(w) : w < 11 ? 10 * w : 0;
  EX.pq = [];
  EX.sp = 30;
  if (w > 1 && w <= 4)
    EX.spN = EXS.map((_, i) => i)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
  else EX.spN = EXS.map((_, i) => i);
  if (w === 11) {
    for (let i = 0; i < EX.np; i++)
      exAs(i, () => {
        if (!EX.out) {
          EX.hp = Math.max(EX.hp, 1, Math.min(5, 1 + ((S.UP && S.UP.zivot) | 0)));
          EX.inv = 0;
        }
      });
    exBoss();
  }
}
