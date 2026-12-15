/* Rozhraní her na telefonu na výšku (společné pro Moriu, Khazad-dûm; akční levely mají vlastní panel nad hrou):
   nahoře pruh s ukazateli (skóre, životy, vlny, časomíry), pod ním mapa hry v poměru 3:4, dole joystick a schopnosti (DOM, css/hra.css: body.pv).
   Plátno má výšku mapa + pruh; hra se kreslí posunutá o pruh dolů (smycka.js), ukazatele se kreslí do pruhu (pvHud). */
import { S } from './stav.js';
import { W, ctx } from './platno.js';

export const PV = {
  on: false,
  strip: 240,
  mapH: Math.round((W * 4) / 3), // výška plátna s mapou: poměr 3:4
  k: W / 600, // přiblížení hry: okno ukazuje jen 600 jednotek šířky světa (3:4 při výšce 800), kamera sleduje Balroga
  rc: 0.85, // měřítko plátna (px na jednotku): displej telefonu má jen ~1100 px na šířku, víc by jen zpomalovalo
  cam: 0 // Moria: levý okraj okna ve světě
};
export const pvK = () => (PV.on ? PV.k : 1);
// je úsek světa x0–x1 mimo výřez kamery na výšku? (jen když je kamera nastavená – PV.kamOn; okraj 60 jednotek)
PV.kamOn = false;
export const pvMimo = (x0, x1) => PV.kamOn && (x1 < PV.cam - 60 || x0 > PV.cam + W / PV.k + 60);
S.CH = 800; // výška plátna bez pruhu (mimo pv = S.H)
S.oy = 0; // výška pruhu nad mapou v jednotkách plátna (0 mimo pv)
const FONT = 'bold 46px Georgia,serif';
/* rows: pole řádků, řádek = pole buněk { s: text, col, bar: 0–1, barCol }. Buňky se rozloží přes šířku (vpravo zůstane místo na ⏸). */
export function pvHud(rows) {
  ctx.save();
  ctx.translate(0, -S.oy);
  const g = ctx.createLinearGradient(0, 0, 0, PV.strip);
  g.addColorStop(0, '#1a0d06');
  g.addColorStop(1, '#0a0503');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, PV.strip);
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(0, PV.strip - 4, W, 4);
  const x0 = 24,
    x1 = W - 190,
    rh = (PV.strip - 20) / Math.max(rows.length, 3);
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const cw = (x1 - x0) / r.length,
      cy = 12 + rh * i + rh / 2;
    r.forEach((c, k) => {
      if (!c) return;
      const cx = x0 + cw * k + cw / 2;
      ctx.fillStyle = c.col || '#ffd9a0';
      ctx.fillText(c.s, cx, c.bar === undefined ? cy : cy - 12, cw - 8);
      if (c.bar !== undefined) {
        const bw = cw - 30;
        ctx.fillStyle = 'rgba(0,0,0,.65)';
        ctx.fillRect(cx - bw / 2, cy + 22, bw, 18);
        ctx.fillStyle = c.barCol || '#ff7a00';
        ctx.fillRect(cx - bw / 2, cy + 22, bw * Math.max(0, Math.min(1, c.bar)), 18);
      }
    });
  });
  ctx.restore();
}
