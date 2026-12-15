/* Telefon: displej nezhasne během hry (Wake Lock), krátké vibrace (navigator.vibrate) a vzhled dotykového
   ovládání podle Nastavení (joystick vpravo pro leváky, velikost tlačítek). */
import { SET } from './nastaveni.js';

const N = typeof navigator !== 'undefined' ? navigator : {};
let zamek = null,
  chciZamek = false;
async function zamkni() {
  if (!chciZamek || zamek || !N.wakeLock || document.hidden) return;
  try {
    zamek = await N.wakeLock.request('screen');
    zamek.addEventListener('release', () => (zamek = null));
    if (!chciZamek) pust();
  } catch (e) {
    zamek = null; // prohlížeč odmítl (úsporný režim baterie apod.) – nevadí
  }
}
function pust() {
  const z = zamek;
  zamek = null;
  if (z) z.release().catch(() => {});
}
// volá hlavní smyčka při začátku / konci hraní (body.ovl)
export function drzDisplej(on) {
  chciZamek = on;
  if (on) zamkni();
  else pust();
}
// po návratu do aplikace se zámek obnoví (prohlížeč ho při skrytí uvolní sám)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) zamkni();
});
// krátká vibrace telefonu (ms nebo vzor); vypíná ji Nastavení → Vibrace
let poslVib = 0;
export function vibruj(v) {
  if (!SET.rum || !N.vibrate) return;
  const t = performance.now();
  if (t - poslVib < 120) return; // ne záplavu při sérii zásahů
  poslVib = t;
  try {
    N.vibrate(v);
  } catch (e) {
    /* nepodporováno */
  }
}
export function telefonVzhled() {
  const b = document.body;
  if (!b) return;
  b.classList.toggle('lev', !!SET.lev);
  b.style.setProperty('--tl', String((SET.tl || 100) / 100));
}
telefonVzhled();

/* Dvojité rychlé klepnutí (na tlačítko schopnosti) ani štípnutí nesmí přiblížit stránku (iOS Safari to jinak dělá i přes viewport) */
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
let poslTouch = 0;
document.addEventListener(
  'touchend',
  e => {
    const t = e.target,
      pole = t && t.closest && t.closest('input, textarea, select, #pause, #mute, #fs, canvas'); // tato tlačítka a plátno reagují na klepnutí hned po předchozím dotyku (jinak by druhé rychlé klepnutí „nešlo“)
    const n = Date.now();
    if (!pole && n - poslTouch < 400 && e.cancelable) e.preventDefault();
    poslTouch = n;
  },
  { passive: false }
);

// otevřená klávesnice (zadávání nicku a PINu): visualViewport se zmenší → body.klav posune okno přihlášení nahoru,
// aby pole i tlačítko Přihlásit zůstaly nad klávesnicí (css/hra.css)
const VV = typeof window !== 'undefined' ? window.visualViewport : null;
if (VV && VV.addEventListener) {
  const klav = () => document.body && document.body.classList.toggle('klav', VV.height < innerHeight * 0.78);
  VV.addEventListener('resize', klav);
  VV.addEventListener('scroll', klav);
}
