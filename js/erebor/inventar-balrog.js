/* Balrog z Erebor/Angmar (díly těla kolem kloubů, síť biče, oheň na hlavě, záře enchantů) pro Inventář.
   Stejné volání jako ve smyčce levelu (snimek.js), jen ve stojící póze. Načítá se až při otevření inventáře. */
import { KR, auraBic, auraDil, bicSit, bicTw, dil, ohenKresli, vKloubu, zareBic } from './balrog-kresba.js';
import { SPR_H, SPR_W, nacti } from './engine.js';

// v inventáři je klid: všechno se hýbe jen zlomkem rychlosti jako ve hře
const ZPOMAL = 0.3;
export const pripravBalroga = nacti; // předem načíst obrázky dílů (volá se, i když se zrovna kreslí jiný vzhled)
export function kresliEreborBalroga(ctx, pb, smer) {
  nacti(); // obrázky dílů (po odchodu z levelu se zahazují)
  const t = (performance.now() / 1000) * ZPOMAL,
    k = pb.h / 2500,
    ox = pb.x + pb.w / 2,
    oy = pb.y + pb.h * 0.9,
    dech = Math.sin(t * 1.7),
    kridloL = -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3)),
    kridloP = 0.03 + 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3 + 0.3)),
    rukaU = bicTw(-1) * 0.06,
    ocasU = 0.05 * Math.sin(t * 1.1),
    hlavaU = 0.025 * Math.sin(t * 0.9),
    hlavaY = -3 * dech,
    bicP = { t: t * 60, wph: -1 },
    stary = { ctx: KR.ctx, t: KR.t, mapa: KR.mapa, FJ: KR.FJ };
  KR.ctx = ctx;
  KR.t = t;
  KR.FJ = 1;
  KR.mapa = [ox, oy, k, smer, 1];
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(k * smer, k);
  ctx.translate(-SPR_W / 2, -SPR_H);
  // oheň na hlavě
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    const pl = 1 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 13.1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 + 0.1 * Math.sin(t * 9);
    ohenKresli(pl, 0, 0);
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(t * 11);
    ohenKresli(pl * 1.04, 0, 2.7);
  });
  ctx.restore();
  dil('ocas', ocasU);
  auraDil('kridlo_prave', kridloP, false);
  dil('kridlo_prave', kridloP);
  auraDil('kridlo_prave', kridloP, true);
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', 0);
  dil('noha_prava', 0);
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    auraDil('kridlo_leve', 0, false);
    dil('kridlo_leve', 0);
    auraDil('kridlo_leve', 0, true);
    zareBic(bicP);
    bicSit(bicP);
    auraBic(bicP);
  });
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => dil('hlava', 0));
  ctx.restore();
  ctx.restore();
  Object.assign(KR, stary);
}
