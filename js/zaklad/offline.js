/* Service worker (sw.js: offline a rychlejší druhé spuštění) a nabídka „Nainstalovat hru“ (Android/Chrome:
   událost beforeinstallprompt; ukáže se malé tlačítko na úvodní obrazovce, dokud hráč hru nenainstaluje). */
import { BUILD } from '../config.js';
import { S } from './stav.js';
import { varuj } from './util.js';

const N = typeof navigator !== 'undefined' ? navigator : {};
if (N.serviceWorker && typeof location !== 'undefined' && /^https:|^http:\/\/localhost/.test(location.href)) {
  N.serviceWorker
    .register('./sw.js')
    .then(() => N.serviceWorker.ready)
    .then(r => r.active && r.active.postMessage({ build: BUILD })) // smaže moduly starších verzí
    .catch(e => varuj('zaklad/offline', e));
}

let vyzva = null,
  tl = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  vyzva = e;
  if (!tl) {
    tl = document.createElement('button');
    tl.id = 'instaluj';
    tl.textContent = '⬇ Nainstalovat hru';
    tl.title = 'Přidat Balroga na plochu – spouští se přes celou obrazovku a funguje i bez signálu';
    tl.addEventListener('click', async () => {
      if (!vyzva) return;
      const v = vyzva;
      vyzva = null;
      tl.style.display = 'none';
      try {
        await v.prompt();
      } catch (x) {
        varuj('zaklad/offline', x);
      }
    });
    document.body.appendChild(tl);
  }
});
addEventListener('appinstalled', () => {
  vyzva = null;
  if (tl) tl.style.display = 'none';
});
// tlačítko jen na úvodní obrazovce (volá hlavní smyčka)
export function instalTik() {
  if (!tl) return;
  const ukaz = !!vyzva && S.state === 'title' && !S.menuSub && !S.ereborOpen && !S.mestoOpen && !S.ukolyOpen && !S.mapOpen;
  const d = ukaz ? 'block' : 'none';
  if (tl.style.display !== d) tl.style.display = d;
}
