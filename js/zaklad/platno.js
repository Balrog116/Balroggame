/* Plátno (canvas): rozměry, 2D kontext, detekce dotykového zařízení. */
import { S } from './stav.js';

export const W = 1422,
  RS = 1.35;
S.H = 800;
// měřítko vykreslení plátna (pixely na jednotku hry); na telefonu na výšku nižší – plátno nemá víc pixelů než displej (smycka.js)
export let RC = RS;
export const setRC = v => {
  RC = v;
};
export const cv = document.getElementById('c'),
  ctx = cv.getContext('2d');
cv.width = 1920;
cv.height = 1080;
export const touch = matchMedia('(pointer:coarse)').matches;

/* Telefon na výšku: menu a mapy běží na čtvercovém plátně 1:1 (S.sqUI). Pozadí vyplní celý čtverec,
   prvky menu a okna navržené pro 16:9 (výška 800) se kreslí do pásu uprostřed – virt() posune kreslení
   a vOff() opraví souřadnice kliknutí. Mapy si čtverec řeší samy (posouvání do stran). */
S.sqUI = false;
S.vo = 0; // posun pásu 16:9 během virt() (aby šlo ztmavit celé plátno: fillRect(0, -S.vo, W, S.H + 2 * S.vo))
export const vOff = () => (S.sqUI && !S.mapOpen ? (S.H - 800) / 2 : S.oy ? ((S.CH || S.H) - 800) / 2 : 0); // S.oy: hra na výšku (zaklad/pv.js)
S.vk = 1; // zvětšení úvodní obrazovky a menu na čtvercovém plátně (nastavuje smycka.js; okna mají 1)
export function virt(fn, k = 1) {
  const off = vOff();
  if (!off) return fn();
  const H0 = S.H;
  ctx.save();
  ctx.translate(0, off);
  if (k !== 1) {
    // zvětšit kolem středu pásu
    ctx.translate(W / 2, 400);
    ctx.scale(k, k);
    ctx.translate(-W / 2, -400);
  }
  S.H = 800;
  S.vo = off;
  try {
    fn();
  } finally {
    S.H = H0;
    S.vo = 0;
    ctx.restore();
  }
}

// svislá souřadnice kliknutí / dotyku na plátně (bez pruhu ukazatelů nad mapou na telefonu na výšku, S.oy)
export function cvY(e) {
  const r = cv.getBoundingClientRect(),
    oy = S.oy || 0;
  return ((e.clientY - r.top) * ((S.CH || S.H) + oy)) / r.height - oy;
}
