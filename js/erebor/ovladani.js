/* Ovládání akčních levelů: plátno a tlačítka (PC: lišta dole, ukázka animací jen TEST), na dotyku kulatá
   tlačítka schopností a joystick ze vstup.js (#joy, #btns) + pruh se životy nad hrou. Engine předá akce
   (postavUI({ ohen, bic, … })) a dostane zpět plátna a prvky. Klávesnici obsluhuje engine. */
import { DOTYK } from '../balrog/data.js';
import { S } from '../zaklad/stav.js';
import { ac } from '../zaklad/zvuk.js';
import { G, bicSerie } from './souboj.js';

function el(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}
export function postavUI(A) {
  if (DOTYK) return postavDotyk(A);
  const jenTest = [];
  const cv = el(
    'canvas',
    'position:fixed;inset:0;width:100vw;height:100vh;z-index:1000;background:#000;touch-action:none'
  );
  const ctx = cv.getContext('2d');
  document.body.appendChild(cv);
  // myš pro editor levelu: souřadnice světa = obrazovka + posun kamery
  for (const typ of ['pointerdown', 'pointermove', 'pointerup']) cv.addEventListener(typ, e => A.mys(typ, e));
  // tlačítka (hlavně pro dotyk)
  const pomoc = el(
    'div',
    'position:fixed;left:0;right:0;bottom:10px;z-index:1001;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;' +
      'font:16px Georgia,serif;user-select:none'
  );
  const tl = (text, dolu, nahoru) => {
    const b = tlacitko(text, dolu, nahoru);
    b.style.padding = '10px 14px';
    pomoc.appendChild(b);
  };
  tl(
    '◀',
    () => (A.klavesy.ArrowLeft = 1),
    () => (A.klavesy.ArrowLeft = 0)
  );
  tl(
    '▶',
    () => (A.klavesy.ArrowRight = 1),
    () => (A.klavesy.ArrowRight = 0)
  );
  tl('Ovládáš: Balrog', A.prepni);
  const prepinac = pomoc.lastChild;
  jenTest.push(prepinac);
  tl('Bič / Kousnutí', A.bic);
  tl('Oheň', A.ohen);
  tl('Lano', A.lano);
  tl('Křídla', A.kridla);
  jenTest.push(pomoc.lastChild);
  tl('Skok / Vzlet', A.skok);
  tl('Znovu', A.novaHra);
  tl('Souboj / ukázka', A.rezim);
  jenTest.push(pomoc.lastChild);
  tl('Zpět na mapu', A.zavri);
  document.body.appendChild(pomoc);
  return { cv, ctx, pomoc, prepinac, panel: null, pctx: null, jenTest };
}
function tlacitko(text, dolu, nahoru) {
  const b = el(
    'button',
    'font:inherit;color:#ffd9a0;background:#3a1a08cc;border:1px solid #8a4a14;border-radius:10px;' +
      'touch-action:none;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent',
    text
  );
  b.onpointerdown = e => {
    e.preventDefault();
    if (b.setPointerCapture) b.setPointerCapture(e.pointerId);
    dolu();
  };
  if (nahoru) b.onpointerup = b.onpointerleave = b.onpointercancel = nahoru;
  b.oncontextmenu = e => e.preventDefault();
  return b;
}
/* telefon / tablet: stejné rozhraní jako v předchozích levelech – hra v rámečku stránky (#wrap,
   na výšku čtverec 1:1), joystick a kulatá tlačítka schopností (#joy, #btns ze vstup.js), nad hrou
   pruh se životy. Tlačítka: 🔥 oheň, ➰ bič, 💨 skok, a místo zmenšení postavy natažený bič (lano). */
export { DOTYK };
const TLAC = ['bF', 'bE', 'bD', 'bQ'];
let puvodni = null; // vzhled tlačítek mimo Erebor (vrací se při zavření)
function postavDotyk(A) {
  const akce = { bF: A.ohen, bE: A.bic, bD: A.skok, bQ: A.lano };
  const cv = el('canvas');
  cv.className = 'erebor-c';
  const ctx = cv.getContext('2d');
  const panel = el('canvas');
  panel.id = 'ereborPanel';
  const pctx = panel.getContext('2d');
  const pomoc = el('div', 'display:none');
  // tlačítka schopností: v Ereboru dělají Erebor akce (zachytí se dřív než jejich obvyklá obsluha)
  addEventListener(
    'pointerdown',
    e => {
      if (!S.ereborOpen || S.balrog3d) return; // kolo Balrog 3D si tlačítka bere samo (js/balrog3d/level.js)
      const b = e.target && e.target.closest && e.target.closest('#bF,#bE,#bD,#bQ');
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ac();
      akce[b.id]();
    },
    true
  );
  // ⏸ vrací na mapu (místo pauzy), ťuknutí na hru po konci souboje = znovu
  const zpet = e => {
    if (!S.ereborOpen || S.balrog3d || !e.target || !e.target.closest || !e.target.closest('#pause')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click') A.pauza();
  };
  addEventListener('pointerdown', zpet, true);
  addEventListener('click', zpet, true);
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (A.klik(e)) return;
    if (G.konec && G.konecT > 1) A.novaHra();
  });
  return { cv, ctx, pomoc, prepinac: null, panel, pctx, jenTest: [] };
}
export function dotykZapni(on, cv, panel) {
  const wrap = document.getElementById('wrap'),
    c = document.getElementById('c'),
    tl = TLAC.map(id => document.getElementById(id)).filter(Boolean);
  document.body.classList.toggle('erebor', on);
  if (c) c.style.display = on ? 'none' : '';
  if (on) {
    if (wrap) {
      wrap.insertBefore(cv, wrap.firstChild);
      wrap.appendChild(panel);
    }
    puvodni = tl.map(b => [b, b.style.display, b.style.getPropertyValue('--r'), b.className, b.textContent]);
    for (const b of tl) {
      b.style.display = '';
      b.classList.remove('act');
    }
    const q = document.getElementById('bQ');
    if (q) q.textContent = '🪢';
  } else if (puvodni) {
    for (const [b, d, rr, cl, tx] of puvodni) {
      b.style.display = d;
      b.style.setProperty('--r', rr);
      b.className = cl;
      b.textContent = tx;
    }
    puvodni = null;
  }
}
// kroužek kolem tlačítka = nabití (stejně jako v předchozích levelech)
export function dotykTlacitka(B) {
  const n = (id, r, act) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.style.setProperty('--r', Math.round(Math.max(0, Math.min(1, r)) * 50) / 50);
    b.classList.toggle('act', act);
  };
  n('bF', G.stit > 0 ? 1 : 1 - G.ohenCd / (G.ohenMax || 8), G.stit > 0 || G.zar >= 100);
  n('bE', (G.bicNab + G.bicProg) / bicSerie(), B.bic >= 0 || !G.bicDobij);
  n('bD', B.skok >= 0 ? 0 : 1, B.skok >= 0);
  n('bQ', 1 - G.lanoCd / (G.lanoMax || 5), B.lano >= 0);
}
