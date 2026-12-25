/* Kontrola nové verze hry a automatické načtení.
   Nová verze se načte jen mimo hru: na titulní obrazovce nebo po prohře (ne na obrazovce Vítězství – tam hráč pokračuje do nekonečného boje). Nikdy uprostřed kola
   (Moria, Khazad-dûm, Erebor), ani v pauze (pauza se zapíná sama i při přepnutí okna) a ani v síťové hře. */
import { S } from './stav.js';
import { BUILD } from '../config.js';
import { EX } from '../khazad/svet.js';
import { NET } from '../sit/sit.js';
import { LOC } from './hraci.js';
import { varuj } from './util.js';

let updPending = '';
async function checkUpdate() {
  if (document.hidden) return; // na pozadí nic nestahovat (baterie, data); po návratu se zkontroluje hned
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
// rozehrané kolo (nebo pauza v něm, Erebor, síťová hra) – nenačítat
const veHre = () => S.state === 'play' || S.paused || EX.on || S.ereborOpen || NET.on;
// otevřené okno nad menu (město, inventář, obchod, zadávání jména a PINu …) – nenačítat, hráč by přišel o rozdělanou věc
const otevreneOkno = () =>
  S.mapOpen ||
  S.mestoOpen ||
  S.ukolyOpen ||
  S.mestoInv ||
  S.mestoVideo ||
  S.invOpen ||
  S.navrhOpen ||
  S.shopOpen ||
  S.skinOpen ||
  S.setOpen ||
  S.lvlOpen ||
  S.nickOpen ||
  S.boardOpen ||
  S.helpOpen ||
  S.uvodBezi ||
  LOC.stage ||
  NET.stage;
function applyUpdate() {
  if (!updPending || veHre() || otevreneOkno() || !['title', 'over'].includes(S.state)) return;
  try {
    if (sessionStorage.getItem('updTry') === updPending) return;
    sessionStorage.setItem('updTry', updPending);
  } catch (e) {
    varuj('zaklad/aktualizace', e);
  }
  location.replace(location.pathname + '?v=' + updPending);
}
setTimeout(checkUpdate, 1500);
setInterval(checkUpdate, 60000); // každou minutu (index.html je malý)
setInterval(applyUpdate, 2000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkUpdate();
});
window.addEventListener('pageshow', () => checkUpdate());
