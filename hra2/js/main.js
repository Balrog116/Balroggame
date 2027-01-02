/* Start Hry 2: kdo hraje, načtení světa, hlavní menu a systémové Zpět. */
import './dotyk.js';
import { doMenu, hraj, pauza, znovuVyuku, priprav, smyckaXR, svet, vejdi } from './hra.js';
import { postavOkna, zavriOkno } from './inventar.js';
import { zavriKonec } from './konec.js';
import { postavMapu, zavriMapu } from './mapa.js';
import { otevriNapovedu, otevriNastaveni, postavMenu, ukazMenu, zavriNastaveni } from './menu.js';
import { pouzijNastaveni } from './nastaveni.js';
import { kUlozeni, nactiPostavu, prijmiPostavu } from './postava.js';
import { serverStart } from './server.js';
import { G } from './souboj.js';
import { S, varuj } from './stav.js';
import { hrac, smiHrat } from './ucet.js';
import { BUILD } from './verze.js';
import { prepniVR } from './vr.js';
import { ac, zvukyZapni } from './zvuky.js';

const obal = document.getElementById('hra'),
  kdo = hrac();
pouzijNastaveni();
if (!smiHrat(kdo)) {
  const d = document.createElement('div');
  d.className = 'm2-okno';
  d.innerHTML = `<div class="m2-karta"><h2>Nejdřív se přihlas</h2><p>Přihlášení je v první hře. Hra 2 pak použije stejný účet.</p><a class="je" href="../index.html">Přihlásit se</a></div>`;
  obal.appendChild(d);
} else {
  nactiPostavu(kdo.nick);
  postavOkna(obal, () => svet().vybaveno());
  postavMapu(obal, vejdi);
  postavMenu(obal, { nick: kdo.nick, hraj: start, vyuka: () => (drzZpet(), znovuVyuku()), vr: () => prepniVR(svet(), smyckaXR) });
  priprav(obal, { menu: ukazMenu, nastaveni: otevriNastaveni, napoveda: otevriNapovedu })
    .then(zvukyZapni)
    .then(() =>
      serverStart(kdo.nick, kUlozeni, data => {
        prijmiPostavu(kdo.nick, data);
        svet().vybaveno();
        if (S.menu) ukazMenu();
      })
    )
    .catch(e => {
      varuj('main', e);
      svet().hud.nacitani(0, /WebGL/.test(e.message) ? e.message : 'Hru se nepodařilo načíst. Zkus to znovu.');
    });
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, ac, true); // zvuk smí začít až po kliknutí
}

// systémové Zpět: ve hře pauza, v nastavení zavře okno, jinak odejde
let zaznam = false;
function drzZpet() {
  if (zaznam) return;
  zaznam = true;
  history.pushState({ hra2: 1 }, '');
}
function start() {
  drzZpet();
  hraj();
}
addEventListener('popstate', () => {
  zaznam = false;
  if (S.nastaveni) zavriNastaveni();
  else if (S.menu) return;
  else if (S.okno === 'mapa') zavriMapu();
  else if (S.okno === 'konec') zavriKonec();
  else if (S.okno) zavriOkno();
  else if (G.konec) return doMenu();
  else if (!S.pauza) pauza();
  if (!S.menu) drzZpet();
});

if (navigator.serviceWorker && location.protocol === 'https:')
  navigator.serviceWorker
    .register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(r => r.active && r.active.postMessage({ build: BUILD })) // smaže soubory starších verzí
    .catch(e => varuj('main', e));
console.log('Balrog – Hra 2, verze ' + BUILD);
