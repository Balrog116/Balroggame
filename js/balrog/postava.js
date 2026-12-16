/* Balrog jako postava: díly těla kolem kloubů, oheň na hlavě, síť biče (nebo natažený bič) a záře enchantů.
   Jediné místo, které Balroga kreslí – používají ho akční levely (Erebor, Angmar, …) i Inventář.
   ctx: plátno; P (poloha a póza): { ox, oy: kde stojí chodidla, k: měřítko, sx: zrcadlení (−1 doleva, ±1), sy: stlačení,
   nakl: náklon do chůze, t: čas (s), jde: chůze 0–1, dech, fo: chrlení ohně 0–1, wph: fáze švihu biče (−1 klid),
   lano: bič je natažený (kreslí ho lanoSit), kridloL, kridloP, rukaU, nohaL, nohaP, ocasU, hlavaU, hlavaY: úhly dílů }.
   Dopředu musí být nastavené KR (ctx, t, mapa, FJ, B) – viz kresliKlidne níže. */
import { KR, auraBic, auraDil, bicSit, bicTw, dil, lanoSit, ohenKresli, ohenZare, vKloubu, zareBic } from './kresba.js';
import { SPR_H, SPR_W } from './data.js';
import { nacti } from './obrazky.js';
import { DIAG } from '../zaklad/diag.js';

export function kresliPostavu(ctx, P) {
  if (DIAG.has('balrog')) return;
  const bezAury = DIAG.has('aura'),
    bezKridel = bezAury || DIAG.has('kridla'), // diagnostika: záře křídel / biče zvlášť
    bezBice = bezAury || DIAG.has('bic');
  const { t, dech, fo, wph, kridloL, kridloP, rukaU, nohaL, nohaP, ocasU, hlavaU, hlavaY } = P,
    bicP = { t: t * 60, wph };
  ctx.translate(P.ox, P.oy);
  ctx.rotate(P.nakl * 0.045); // náklon do chůze (kolem nohou)
  ctx.scale(P.k * P.sx, P.k * P.sy);
  ctx.translate(-SPR_W / 2, -SPR_H);
  // oheň na hlavě – kreslí se za hlavou i tělem (spodek plamene je schovaný, při pohybu nevznikne mezera)
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    const pl = 1 + 0.03 * Math.sin(P.t * 7.3) + 0.02 * Math.sin(P.t * 13.1) + fo * 0.2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 + 0.1 * Math.sin(P.t * 9);
    if (!DIAG.has('ohen')) ohenKresli(pl, fo, 0);
    // druhá vrstva s jiným fází – plameny se proplétají a nejsou jako gumová maska
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(P.t * 11);
    if (!DIAG.has('ohen')) ohenKresli(pl * 1.04, fo, 2.7);
  });
  ctx.restore();

  dil('ocas', ocasU);
  if (!bezKridel) auraDil('kridlo_prave', kridloP, false);
  dil('kridlo_prave', kridloP);
  if (!bezKridel) auraDil('kridlo_prave', kridloP, true);
  // záře levého křídla leží za tělem (tělo ji nesmí přes spoj překrýt)
  if (!bezKridel) vKloubu('kridlo_leve', kridloL + rukaU, () => auraDil('kridlo_leve', 0, false));
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', nohaL);
  dil('noha_prava', nohaP);
  // levé křídlo s rukou a bičem
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    dil('kridlo_leve', 0);
    if (!bezKridel) auraDil('kridlo_leve', 0, true);
    if (!P.lano) {
      if (!bezBice) zareBic(bicP);
      bicSit(bicP);
      if (!bezBice) auraBic(bicP);
    } else lanoSit(P.t);
    if (!P.lano && wph >= 0 && wph < 0.3) {
      // rozzáření biče na začátku švihu (jako ve hře)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * (1 - wph / 0.3);
      bicSit(bicP);
      ctx.restore();
    }
  });
  // hlava
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    dil('hlava', 0);
    if (!bezAury) ohenZare();
  });
  ctx.restore();
}
/* Klidná póza (stojí, dýchá pomalu): pro Inventář a další místa mimo hru. pb = { x, y, w, h } okno postavy, smer = zrcadlení,
   zpomal = koeficient času (0,3 = klid). Sama se postará o načtení obrázků a o nastavení KR. */
export function kresliKlidne(ctx, pb, smer = 1, zpomal = 0.3) {
  nacti();
  const t = (performance.now() / 1000) * zpomal,
    stary = { ctx: KR.ctx, t: KR.t, mapa: KR.mapa, FJ: KR.FJ, B: KR.B },
    ox = pb.x + pb.w / 2,
    oy = pb.y + pb.h * 0.97,
    k = pb.h / 1600,
    dech = Math.sin(t * 1.7);
  KR.ctx = ctx;
  KR.t = t;
  KR.FJ = 1;
  KR.B = { jde: 0, nakl: 0, lano: -1, lanoCil: null, lanoChyt: false };
  KR.mapa = [ox, oy, k, smer, 1];
  ctx.save();
  kresliPostavu(ctx, {
    ox,
    oy,
    k,
    sx: smer,
    sy: 1,
    nakl: 0,
    t,
    dech,
    fo: 0,
    wph: -1,
    lano: false,
    kridloL: -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3)),
    kridloP: 0.03 + 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3 + 0.3)),
    rukaU: bicTw(-1) * 0.06,
    nohaL: 0,
    nohaP: 0,
    ocasU: 0.05 * Math.sin(t * 1.1),
    hlavaU: 0.025 * Math.sin(t * 0.9),
    hlavaY: -3 * dech
  });
  ctx.restore();
  Object.assign(KR, stary);
}
