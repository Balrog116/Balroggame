/* Kontrola nové verze hry a automatické načtení. */
import { S } from './stav.js';
import { BUILD } from '../config.js';
import { EX } from '../khazad/svet.js';
import { varuj } from './util.js';

let updPending = '';
async function checkUpdate() {
  try {
    const r = await fetch('index.html?c=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    // číslo verze je v index.html v <meta name="build" content="..."> (zapisuje ho tools/novy_build.py)
    const m = (await r.text()).match(/<meta name="build" content="([^"]+)"/);
    if (m && m[1] !== BUILD) updPending = m[1];
  } catch (e) {
    varuj('zaklad/aktualizace', e);
  }
}
function applyUpdate() {
  if (!updPending || !((!EX.on && !S.mapOpen && ['title', 'over', 'win'].includes(S.state)) || S.paused))
    return;
  try {
    if (sessionStorage.getItem('updTry') === updPending) return;
    sessionStorage.setItem('updTry', updPending);
  } catch (e) {
    varuj('zaklad/aktualizace', e);
  }
  location.replace(location.pathname + '?v=' + updPending);
}
setTimeout(checkUpdate, 1500);
setInterval(checkUpdate, 300000);
setInterval(applyUpdate, 2000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkUpdate();
});
window.addEventListener('pageshow', () => checkUpdate());
