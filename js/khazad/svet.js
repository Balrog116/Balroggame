/* Khazad-dûm: rozměry světa, centrální stav EX, perspektiva. */
import { pvK } from '../zaklad/pv.js';
import { S } from '../zaklad/stav.js';
import { W } from '../zaklad/platno.js';

export const EXW = 4600,
  EXH0 = 2588,
  GW0 = 418,
  GL = 64,
  GR = 56,
  GW = GW0 + GL + GR,
  GH = 335,
  IMW = 1672,
  EXH = (GH * EXH0) / 235,
  CW = EXW / GW0,
  CH = EXH0 / 235,
  EXX0 = -GL * CW,
  EXX1 = EXW + GR * CW;
// GL/GR = sloupce navíc vlevo/vpravo („uši“ do stran), GH=335 = 100 řádků navíc dole// GH=335: původních 235 řádků + 100 řádků dole (do popředí)
export const EXC = { x: 840, y: 440, rx: 250, ry: 92, max: 3000, rate: 0.02 },
  EXCD = { f: 8, w: 300, q: 360, d: 45 };
export const EX = {
  P: [],
  np: 1,
  cur: 0,
  view: 0,
  z: 0.56,
  did: 0,
  on: false,
  x: 0,
  y: 0,
  face: 1,
  dT: 0,
  dC: 0,
  cx: 0,
  cy: 0,
  t: 0,
  dw: [],
  pt: [],
  fl: 0,
  flC: 0,
  wh: 0,
  whC: 0,
  sh: 0,
  shC: 0,
  hp: 5,
  inv: 0,
  sc: 0,
  sp: 0,
  dead: false,
  dbg: false,
  flow: null,
  flowT: 0,
  prev: {},
  sx: 0,
  sy: 0,
  fdir: [1, 0],
  rings: [],
  wave: 1,
  wst: 'intro',
  wt: 0,
  left: 0,
  spN: [],
  mit: 1000,
  bs: null,
  whId: 0,
  sl: [],
  msg: null,
  win: false,
  why: ''
};
export const EXZ0 = 0.56,
  EXOV = 300,
  exZy = y => EXZ0 * pvK() * (1 - 0.2 * Math.max(0, Math.min(1, (y / EXH0 - 0.4) / 0.5)));
S.EXZ = EXZ0;
S.VW = W / S.EXZ;
S.VH = S.H / S.EXZ;
export const EXCS = 1.2;
// vizuální velikost Balroga (hitboxy se nemění): 1,5×, v předních 20 % hřiště (blízko obrazovky) plynule menší (až 1,2×)
export const exBV = y => {
  const t = Math.max(0, Math.min(1, (y / EXH - 0.8) / 0.2));
  return 1.5 - 0.3 * t * t * (3 - 2 * t);
};
// velikost postav v Khazad-dûm
export const exBF = y => EXCS * (1 + 0.3 * Math.max(0, Math.min(1.6, (y / EXH0 - 0.3) / 0.7)));
export const exK = y => 0.28 + 0.4 * Math.max(0, Math.min(1.5, y / EXH0));
