/* Sdílený stav Hry 2 a drobné pomocné funkce. */
export const DOTYK = matchMedia('(pointer: coarse)').matches;
export const S = {
  menu: true, // hlavní menu (Balrog se jen ukazuje), false = hraje se
  pauza: false,
  vyber: 0, // vybraná položka pauzy
  potvrd: false, // odchod do menu čeká na druhé potvrzení
  nastaveni: false, // otevřené okno nastavení
  okno: '', // otevřené okno postavy: 'vybava' | 'skilly' | 'rise' | 'obchod' (inventar.js) | 'mapa' (mapa.js)
  joyX: 0, // joystick −1 až 1
  joyY: 0,
  pad: false, // hraje se na ovladači (ovladac.js)
  padX: 0,
  padY: 0,
  vr: '', // '' | 'telefon' | 'xr' (vr.js)
  hlava: 0, // o kolik je hlava ve VR otočená proti kameře (rad)
  tempo: 1 // rychlost hudby
};
export function nastavPauzu(on) {
  S.pauza = on;
  S.vyber = 0;
  S.potvrd = false;
}
export const celaObrazovka = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export function prepniObrazovku() {
  const e = document.documentElement,
    p = celaObrazovka() ? document.exitFullscreen || document.webkitExitFullscreen : e.requestFullscreen || e.webkitRequestFullscreen;
  if (!p) return; // iPhone to neumí
  const r = p.call(celaObrazovka() ? document : e);
  if (r && r.catch) r.catch(x => varuj('stav', x));
}
// chyba, kterou hra přečká: jednou do konzole
const varovano = new Set();
export function varuj(kde, e) {
  const k = kde + ': ' + ((e && e.message) || e);
  if (varovano.has(k)) return;
  varovano.add(k);
  console.warn('[' + kde + ']', e);
}
