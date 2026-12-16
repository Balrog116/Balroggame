/* Level Angmar na enginu (js/erebor/engine.js): propojí háčky enginu s funkcemi v angmar.js
   (svět, chodníky, nepřátelé, mráz, boss, skóre). Popis háčků je v hlavičce engine.js; co tu chybí
   (drak mimo hru, kamera za Balrogem, žádný cíl ohně…), doplní výchozí háčky z js/erebor/level-zaklad.js. */
import { level } from '../erebor/level-zaklad.js';
import { G } from '../erebor/souboj.js';
import {
  A,
  akt,
  sirkaSvetaPx,
  angKameraY,
  angMeritko,
  angKrok,
  angNacti,
  angObrazky,
  angPovrch,
  angPropad,
  angReset,
  angSvet,
  angUvolni,
  angZavri
} from './angmar.js';
import { angBic, angDopad, angKrk, angLano, angLanoCil, angVlna } from './zasahy.js';
import { angHud, angNahled, angPozadi, angSvetKresli } from './kresba.js';
import { ANG_EDITOR } from './editor.js';
import { MER, RYCH, SKOK } from './data.js';

export const ANGMAR = level({
  id: 'angmar',
  nazev: 'Angmar',
  telo: MER,
  skok: SKOK,
  rychlost: RYCH, // chůze
  nazev2: 'Angmaru',
  vyhra: 'Angmar padl!',
  nacitani: 'Ledový vítr burácí…',
  nacti: angNacti, // malby a nepřátelé se stahují až při vstupu do Angmaru
  obrazky: angObrazky,
  otevri() {
    A.on = true;
    G.angmar = true;
  },
  reset: angReset,
  zavri() {
    angZavri(); // odchod uprostřed hry: uloží dosažené skóre
    A.on = false;
  },
  uvolni: angUvolni,
  svet: angSvet,
  povrch: angPovrch,
  propad: angPropad,
  dopad: angDopad,
  uvodRam: (w, h) => ({ x: 0, y: akt().dy * h, w: sirkaSvetaPx(h), h: akt().sc * h }),
  nahled: angNahled,
  kameraY: (B, h) => (ANG_EDITOR.on() ? 0 : angKameraY(B, h)),
  pozadi: o => angPozadi(o.ctx, o.w, o.h, o.kam, o.kamY),
  svetKresli: o => angSvetKresli(o.ctx, o.w, o.h, o.dt, o.t, o.zem, o.kam),
  lanoCil: (ruka, dosah, B) =>
    angLanoCil(ruka, dosah, B) || [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5],
  lano: angLano,
  zmenaMeritka: angMeritko,
  krk: angKrk, // smyčka biče kolem trupu chyceného nepřítele
  bic: angBic,
  vlna: angVlna,
  krok: (dt, o) =>
    angKrok(dt, { B: o.B, w: o.w, h: o.h, castice: o.castice, bTelo: o.bTelo, zem: o.zem, kam: o.kam }),
  hud: (ctx, w, h) => angHud(ctx, w, h),
  editor: ANG_EDITOR // chodníky, ohniště a vlny (klávesa O, účet TEST)
});

export default ANGMAR;
