/* Khazad-dûm: maska průchodnosti, spawny, načtení mapy z databáze. */
import { S } from '../zaklad/stav.js';
import { ED } from './editor.js';
import { EXDEPL } from './loziska.js';
import { CH, CW, EX, GH, GL, GW, GW0, IMW } from './svet.js';
import { EXCARTL } from './voziky.js';
import { SB_URL, sbHead } from '../ucet/supabase.js';
import { varuj } from '../zaklad/util.js';

// ---- Khazad-dûm: velká mapa s perspektivou, trpaslíci, souboj ----
export const EXMS =
    'BM|BM|BM|BM|BM|BM|BM|BM|BM|BM|BM|7A,1,4B|77,7,48|76,9,47|75,B,46|75,C,45|74,D,45|4R,4,29,D,45|4P,9,26,D,45|4O,D,23,D,45|4N,I,1Z,D,45|4M,N,1V,D,45|4M,Q,1S,D,45|4M,T,1P,C,46|4M,W,1M,C,46|S,1,3T,Z,1I,D,46|P,7,3R,11,1E,E,46|O,9,3Q,14,1A,G,45|N,B,3Q,16,16,H,45|M,C,3R,17,13,I,45|M,D,3R,19,Z,J,45|M,D,3R,1C,V,K,45|L,E,3R,1E,S,L,45|M,D,3Q,1I,P,L,45|M,D,3L,1P,M,L,46|M,D,3E,1Y,J,M,46|M,D,3B,23,F,O,3Q,1,F|M,E,2Q,6,C,27,5,W,3N,7,C|N,D,2N,3T,3M,9,B|N,D,2K,3X,3K,B,A|N,E,26,2B,7,1U,3I,C,9|N,E,1U,2A,N,1V,3D,D,9|N,F,1M,2E,S,1X,39,D,9|O,E,1E,2L,V,1Z,35,D,9|O,F,Z,2X,10,1Z,32,D,9|O,F,U,31,13,20,2Z,D,9|P,F,M,38,15,20,2X,D,9|P,G,6,27,6,1A,17,20,2V,C,A|Q,2C,T,14,18,21,2R,D,A|Q,23,1A,X,18,22,2P,C,B|Q,1V,1L,V,18,V,4,15,2L,D,B|R,1N,1U,U,17,U,9,13,2I,E,B|R,1C,28,R,17,T,E,11,2F,F,B|S,1A,2B,Q,16,S,J,10,2B,F,C|S,17,2G,P,15,R,O,Y,28,G,C|S,14,2K,O,14,R,U,W,24,G,D|S,12,2N,O,12,R,X,W,21,H,D|R,13,2O,N,10,S,11,W,1X,H,E|P,15,2P,N,Y,R,15,W,1U,I,E|M,19,2O,N,W,R,1A,W,1P,K,E|I,1F,2N,N,U,R,1D,X,1L,L,E|F,1K,2M,M,T,R,1H,X,1G,N,E|C,1P,2K,M,R,S,1K,X,16,V,E|9,1V,2I,L,Q,T,1N,X,Z,Z,E|8,21,2D,M,O,U,1Q,Y,R,13,E|7,26,29,M,N,V,1T,Z,K,16,E|6,2A,26,M,M,W,1W,13,B,18,E|5,2D,24,M,K,Y,1Y,2J,F|4,2H,21,N,9,19,1Z,2G,G|4,2K,1Y,26,20,2C,I|4,12,5,1J,1S,27,22,28,J|3,11,9,1L,1N,29,23,25,K|3,Z,C,1O,1I,2B,25,21,L|3,X,G,1W,17,2D,27,1Y,L|3,V,K,1Z,11,2F,29,1V,L|3,S,S,1X,X,2H,2B,1S,L|3,P,Z,1X,S,Z,J,11,2C,1R,K|4,M,15,1V,P,U,V,W,2B,1T,I|5,H,1C,1T,N,S,13,S,2A,1U,H|7,B,1K,1R,J,S,18,R,26,1Y,F|26,1Q,8,X,1G,N,21,23,E|29,2Q,1K,M,1X,28,C|2D,2L,1N,L,1S,2E,A|2H,2F,1Q,L,1O,2I,9|2K,2B,1S,L,1J,2O,7|2O,25,1V,L,1E,2T,6|2R,20,1Y,M,18,2Z,4|2V,1U,21,T,S,38,3|2Z,1P,24,T,G,3J,2|33,1J,27,U,7,3Q,2|36,1F,29,4Q,2|3A,19,2D,4N,3|3D,15,2H,4K,3|3H,10,2L,4H,3|3L,V,2O,4F,3|3N,S,2S,4B,4|3P,P,2V,49,4|3Q,N,2Y,47,4|3Q,M,30,46,4|3Q,M,32,31,6,X,4|3Q,L,34,2Y,9,Z,1|3Q,L,35,2T,E,Z|3Q,L,36,2L,M,Y|3P,L,38,2F,T,W|3P,L,39,29,10,U|3P,L,39,24,17,S|3P,L,3A,1Y,1E,Q|3P,K,3B,1T,1L,O|3Q,J,3B,1O,1S,M|3Q,J,3C,1J,1Y,K|3R,H,3D,1E,23,K|3R,H,3C,1A,29,J|3R,G,3D,15,2E,J|3S,E,3E,10,2K,I|3S,E,3D,X,2O,I|3S,E,3D,O,2X,I|3T,D,3C,I,35,H|3T,E,3A,I,36,H|3T,F,38,J,36,H|3S,H,36,K,36,H|3S,I,34,M,35,H|3Q,M,30,Q,32,I|3O,Q,2X,T,2Z,J|3L,U,2U,X,2W,K|3J,Y,2Q,11,2U,K|3G,14,2L,16,2S,J|3E,18,2G,1B,2Q,J|3B,1E,2A,1H,2N,J|38,1J,25,1N,2L,I|35,1P,1Y,1U,2I,I|32,1Z,1M,22,2F,I|2Z,28,1A,2B,2D,H|2X,2J,S,2N,2A,H|2U,63,28,H|2O,4S,3,1H,26,G|2L,4U,8,1G,23,G|2I,1U,6,2W,C,1F,21,G|2F,1V,C,2Q,H,1E,1Z,G|15,4,12,1X,I,2J,O,1C,1X,G|13,9,X,1X,O,2E,T,1A,1V,G|12,C,S,1Y,U,2A,X,18,1S,H|11,F,N,1Z,10,26,10,18,1P,H|10,H,J,20,16,22,13,16,1N,I|10,I,E,22,1C,1Z,14,15,1L,J|10,K,9,23,1H,1W,16,15,1I,K|10,M,4,24,1N,1T,16,16,1G,K|10,2S,1T,1Q,17,16,1D,L|10,2Q,1Z,1N,17,18,18,N|11,2N,25,D,D,U,17,1A,14,O|11,2L,2Z,S,18,1B,10,Q|11,2J,33,R,18,1D,V,S|12,2G,36,R,19,1E,Q,U|12,2F,39,Q,1F,1C,J,W|13,2C,3C,Q,1H,1K,5,Z|13,2A,3G,O,1J,2M|14,27,3J,O,1L,2J|14,26,3L,O,1M,2H|15,24,3O,N,1O,2E|K,6,F,22,3R,N,1O,2D|J,8,E,1Z,3V,N,1P,2B|I,A,D,1V,40,N,1P,2A|H,C,C,1S,44,N,1Q,28|H,D,A,1P,49,N,1R,26|H,E,8,1N,4D,N,1T,23|G,H,4,1M,4G,O,1V,1Z,1|H,23,4K,O,1X,1V,2|H,22,4M,O,1Y,1S,3|H,21,4O,O,20,1O,4|H,20,4P,Q,21,1K,5|I,1Y,4R,Q,23,1G,6|I,1Y,4S,Q,24,1C,8|J,1W,4U,Q,24,1A,9|J,1U,4X,Q,23,19,A|J,1T,4Y,R,22,18,B|K,1R,50,S,21,16,C|K,1P,53,S,20,15,D|L,1N,55,T,1Y,15,D|L,1N,56,U,1W,15,D|M,1M,57,V,1T,16,D|O,1K,58,V,1S,16,D|P,1J,59,W,1Q,16,D|Q,1J,59,X,1N,17,D|R,1J,58,Z,1K,18,D|S,1J,58,Z,1I,19,D|S,1L,57,10,1F,1A,D|T,1L,57,11,O,7,H,1A,E|T,1N,56,12,K,B,E,1B,E|U,1O,55,13,G,G,B,1B,E|U,1Q,54,13,D,K,8,1B,F|V,1R,53,14,8,Q,3,1D,F|V,1T,52,3H,F|V,1V,51,3F,G|W,1W,51,3D,G|W,1Y,50,3B,H|W,21,4Z,39,H|X,22,4Y,37,I|X,25,4X,34,J|Y,26,4W,33,J|Y,29,4U,31,K|Z,2A,4U,2Z,K|10,2B,4T,2X,L|11,2C,4T,2U,M|12,2E,4R,2T,M|13,2F,4R,2Q,N|14,2I,4O,2P,N|16,2J,4M,2O,N|17,2K,4M,2N,M|18,2M,39,7,14,2S,G|1A,2N,35,B,12,2U,D|1B,2P,31,E,10,2V,C|1D,2P,2Y,H,Y,2W,B|1E,2Q,2V,L,U,2Y,A|1F,2R,2T,N,S,2Y,A|1H,2R,2Q,P,Q,2Z,A|1I,2S,2O,R,N,31,9|1K,2S,2L,T,L,32,9|1M,2S,2J,V,I,32,A|1P,2S,2F,X,G,33,A|1T,2Q,2D,Y,E,34,A|1W,2Q,29,10,B,35,B|1Z,2P,26,13,5,38,C|23,2O,20,4H,E|26,2P,1R,4I,I|29,2R,1F,4N,K|2D,2R,12,4W,K|2H,8L,K|2L,8H,K|2Q,8D,J|2V,88,J|2Z,84,J|33,80,J|37,7W,J|3B,7S,J|3D,7Q,J|3F,7N,K',
  EXS = [
    [112, 128],
    [690, 95],
    [1050, 72],
    [1610, 172],
    [1605, 860],
    [92, 658],
    [1787, 402],
    [1771, 520],
    [589, 1336],
    [1554, 1274],
    [1664, 659],
    [119, 859]
  ];
export function exDraw(x, s, col) {
  const M = exMask(),
    cw = (IMW / GW0) * s;
  x.fillStyle = col;
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++)
      if (M[j * GW + i]) x.fillRect((((i - GL) * IMW) / GW0) * s, ((j * IMW) / GW0) * s, cw + 0.6, cw + 0.6);
}
S.EXM = null;
export function exMask() {
  if (S.EXM) return S.EXM;
  S.EXM = new Uint8Array(GW * GH);
  EXMS.split('|').forEach((row, j) => {
    let i = 0,
      v = 0;
    row.split(',').forEach(t => {
      const n = parseInt(t, 36);
      if (v) S.EXM.fill(1, j * GW + GL + i, j * GW + GL + i + n);
      i += n;
      v ^= 1;
    });
  });
  return S.EXM;
}
export const exWalk = (wx, wy) => {
  const ix = Math.floor(wx / CW) + GL,
    iy = Math.floor(wy / CH);
  return ix >= 0 && iy >= 0 && ix < GW && iy < GH && exMask()[iy * GW + ix] === 1;
};
/* ---- Editor mapy Khazad-dûm: jen účet TEST, klávesa G (zelená = přidat trasu, červená = smazat; spawnery) ---- */
export const EXS0 = EXS.map(q => q.slice());
export function exMaskEnc() {
  const M = exMask(),
    rows = [];
  for (let j = 0; j < GH; j++) {
    const r = [];
    let v = 0,
      n = 0;
    for (let i = 0; i < GW; i++) {
      const c = M[j * GW + i];
      if (c === v) n++;
      else {
        r.push(n.toString(36).toUpperCase());
        v = c;
        n = 1;
      }
    }
    r.push(n.toString(36).toUpperCase());
    rows.push(r.join(','));
  }
  return 'W' + GW + ':' + rows.join('|');
}
export function exMaskSet(str) {
  str = String(str);
  let off = GL;
  const hm = /^W(\d+):/.exec(str);
  if (hm) {
    off = 0;
    str = str.slice(hm[0].length);
  }
  const M = new Uint8Array(GW * GH);
  str.split('|').forEach((row, j) => {
    if (j >= GH) return;
    let i = 0,
      v = 0;
    row.split(',').forEach(t => {
      const n = parseInt(t, 36) || 0;
      if (v && off + i < GW) M.fill(1, j * GW + off + i, j * GW + Math.min(GW, off + i + n));
      i += n;
      v ^= 1;
    });
  });
  S.EXM = M;
  S.EXSM = null;
}
export function exFlowReset() {
  S.EXFC = -1;
  S.EXFM = null;
  EX.flow = null;
  S.EXDF = [];
}
export async function loadMapaK() {
  try {
    const r = await fetch(SB_URL + '/rest/v1/khazad_mapa?select=maska,spawn,dep,cart&id=eq.1', {
      headers: sbHead(),
      cache: 'no-store'
    });
    if (!r.ok) return;
    const a = await r.json();
    if (!a || !a[0] || !a[0].maska) return;
    exMaskSet(a[0].maska);
    if (Array.isArray(a[0].spawn) && a[0].spawn.length) {
      EXS.length = 0;
      a[0].spawn.forEach(q => EXS.push([+q[0], +q[1]]));
    }
    if (Array.isArray(a[0].dep)) {
      EXDEPL.length = 0;
      a[0].dep.forEach(q => EXDEPL.push([+q[0], +q[1]]));
    }
    if (Array.isArray(a[0].cart)) {
      EXCARTL.length = 0;
      a[0].cart.forEach(q => EXCARTL.push([+q[0], +q[1]]));
    }
    exFlowReset();
    ED.ovD = true;
  } catch (e) {
    varuj('khazad/mapa', e);
  }
}
