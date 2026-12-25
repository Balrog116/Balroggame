/* Denní výzva – zvláštní pravidla kola. S.vyzva = výzva, která se právě hraje (posílá ji server, js/ukoly/vyzva.js),
   nebo null (běžná hra – všechny hodnoty jsou neutrální a hra se chová jako vždy).
   Levely se ptají přes pr('…'); nové pravidlo = řádek v PRAVIDLA + text a výzva v ukoly_def (supabase/ukoly.sql). */
import { S } from '../zaklad/stav.js';

S.vyzva = null;
const NIC = {
  ohen: 1, // 0 = Balrog nemá oheň
  pocet: 1, // kolikrát víc nepřátel přichází
  rychlost: 1, // rychlost nepřátel
  zivotNavic: 1, // 0 = jediný život, v průběhu kola žádný další
  tma: 0, // 1 = vidět je jen okolí Balroga
  cd: 1, // násobek dobíjení ohně, biče a skoku
  zraneni: 1 // násobek zranění od nepřátel (akční levely)
};
const PRAVIDLA = {
  bez_ohne: { ohen: 0 },
  horda: { pocet: 2 },
  zbesili: { rychlost: 1.4 },
  jeden_zivot: { zivotNavic: 0 },
  tma: { tma: 1 },
  tezky_dech: { cd: 1.8 },
  drtive: { zraneni: 2 }
};
export const pr = k => {
  const p = S.vyzva && PRAVIDLA[S.vyzva.pravidlo];
  return p && k in p ? p[k] : NIC[k];
};
// ve výzvě hraje každý se svým vylepšením a předměty; upraví se jen to, co mění samo pravidlo
export function silaVyzvy(up) {
  if (!pr('zivotNavic')) up.zivot = 0;
  if (!pr('ohen')) up.bic = Math.max(1, up.bic); // bez ohně by hráč bez biče neměl čím útočit
  return up;
}

/* ---- Temnota ---- */
const TMA_A = 0.965;
let okno = null;
function oknoTmy() {
  if (okno) return okno;
  okno = document.createElement('canvas');
  okno.width = okno.height = 256;
  const x = okno.getContext('2d'),
    g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(0,0,0,.08)');
  g.addColorStop(0.8, 'rgba(0,0,0,.7)');
  g.addColorStop(1, 'rgba(0,0,0,' + TMA_A + ')');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return okno;
}
// ztmaví obdélník x0,y0–x1,y1 kromě kruhu o poloměru r kolem bodu x,y (předkreslený obrázek, žádný přechod každý snímek)
export function kresliTmu(ctx, x, y, r, x0, y0, x1, y1) {
  const l = Math.round(x - r),
    t = Math.round(y - r),
    d = Math.round(r * 2);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,' + TMA_A + ')';
  // okraje o P dál pod obrázek: při zvětšení plátna by na hranici prosvítala tenká linka
  const P = Math.ceil(r * 0.012);
  if (t > y0) ctx.fillRect(x0, y0, x1 - x0, t + P - y0);
  if (y1 > t + d) ctx.fillRect(x0, t + d - P, x1 - x0, y1 - t - d + P);
  if (l > x0) ctx.fillRect(x0, t, l + P - x0, d);
  if (x1 > l + d) ctx.fillRect(l + d - P, t, x1 - l - d + P, d);
  ctx.drawImage(oknoTmy(), l, t, d, d);
  ctx.restore();
}
