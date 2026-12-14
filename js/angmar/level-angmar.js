/* Level Angmar na enginu (js/erebor/engine.js): propojí háčky enginu s funkcemi v angmar.js
   (svět, chodníky, nepřátelé, mráz, boss, skóre). Popis háčků je v hlavičce engine.js. */
import { D, drakReset } from '../erebor/drak.js';
import { G } from '../erebor/souboj.js';
import {
  A,
  angBic,
  angHud,
  angKrok,
  angLano,
  angLanoCil,
  angNacti,
  angObrazky,
  angPovrch,
  angPozadi,
  angReset,
  angSvet,
  angSvetKresli,
  angVlna,
  angZavri
} from './angmar.js';

export const ANGMAR = {
  id: 'angmar',
  nazev: 'Angmar',
  nacitani: 'Ledový vítr burácí…',
  nacti: angNacti, // malby a nepřátelé se stahují až při vstupu do Angmaru
  obrazky: angObrazky,
  poNacteni() {},
  otevri() {
    A.on = true;
    G.angmar = true;
  },
  predReset() {
    // drak tu není: drží se mimo hru (souboj.js s ním počítá jako s mrtvým)
    drakReset(1.55);
    Object.assign(D, { smrt: 9, telo: null, obal: null, tlamaBod: null, x: -9, vol: false });
  },
  reset: angReset,
  zavri() {
    angZavri(); // odchod uprostřed hry: uloží dosažené skóre
    A.on = false;
  },
  svet: angSvet,
  povrch: angPovrch,
  rizeni: () => 0,
  kamera: (B, aktivni, hraje) => (hraje ? B.x : aktivni === 'balrog' ? B.x : D.x) - 0.5,
  cil: () => null,
  pozadi: o => angPozadi(o.ctx, o.w, o.h, o.kam),
  svetKresli: o => angSvetKresli(o.ctx, o.w, o.h, o.dt, o.t, o.zem, o.kam),
  lanoCil: (ruka, dosah, B) => angLanoCil(ruka, dosah, B) || [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5],
  krk: () => null,
  lano: angLano,
  bic: angBic,
  vlna: angVlna,
  krok: (dt, o) => angKrok(dt, { B: o.B, w: o.w, h: o.h, castice: o.castice, bTelo: o.bTelo, zem: o.zem, kam: o.kam }),
  popredi() {},
  hud: (ctx, w, h) => angHud(ctx, w, h),
  ukazka: null
};
