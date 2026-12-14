/* Level Hlubiny (Útěk z hlubin) na enginu akčních levelů (js/erebor/engine.js): propojí háčky enginu s funkcemi
   v hlubiny.js (trať, zával, nepřátelé, truhly), boj.js (zásahy), cerv.js (boss) a kresba.js (kreslení).
   Druhý režim „Pád do hlubin“ přibude, až bude grafika (docs/PROMPTY_HLUBINY.md). */
import { level } from '../erebor/level-zaklad.js';
import { G } from '../erebor/souboj.js';
import { H, hlKrok, hlNacti, hlObrazky, hlPovrch, hlReset, hlSvet, hlUvolni, hlVyber, hlZavri } from './hlubiny.js';
import { hlBic, hlLano, hlLanoCil, hlVlna } from './boj.js';
import { hlHud, hlPopredi, hlPozadi, hlSvetKresli } from './kresba.js';

export const HLUBINY = level({
  id: 'hlubiny',
  nazev: 'Hlubiny',
  nazev2: 'Hlubin', // 2. pád: „Žebříček Hlubin“
  vyhra: 'Unikl jsi z hlubin!',
  nacitani: 'Země se otřásá…',
  nacti: hlNacti, // obrázky se stahují až při vstupu
  obrazky: hlObrazky,
  otevri() {
    H.on = true;
    G.angmar = true; // bez draka: pravý ukazatel bere z G.pravy
  },
  reset: hlReset,
  zavri() {
    hlZavri();
    H.on = false;
  },
  uvolni: hlUvolni,
  svet: hlSvet,
  povrch: hlPovrch,
  pozadi: o => hlPozadi(o.ctx, o.w, o.h, o.kam),
  svetKresli: o => hlSvetKresli(o.ctx, o.w, o.h, o.dt, o.t, o.zem, o.kam),
  popredi: o => hlPopredi(o.ctx, o.w, o.h, o.kam),
  lanoCil: (ruka, dosah, B) => hlLanoCil(ruka, dosah, B) || [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5],
  lano: hlLano,
  bic: hlBic,
  vlna: hlVlna,
  krok: hlKrok,
  hud: hlHud,
  // truhla: výběr vylepšení klávesami 1–3 (dokud je nabídka otevřená, klávesy do hry nejdou)
  klavesa(e) {
    if (!H.volba) return false;
    const i = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (i != null) hlVyber(i);
    return e.code !== 'Escape' && !/^(Key[AD]|Arrow)/.test(e.code);
  },
  menu: () => !!(H.volba && H.karty),
  klik(x, y) {
    if (!H.volba || !H.karty) return false;
    H.karty.forEach(([kx, ky, kw, kh], i) => {
      if (x >= kx && x <= kx + kw && y >= ky && y <= ky + kh) hlVyber(i);
    });
    return true;
  }
});

export default HLUBINY;
