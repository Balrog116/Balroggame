/* Nastavení Hry 2 a čtení / zápis uložených dat (jen v tomhle prohlížeči, klíče začínají hra2_). Se starou hrou nic nesdílí. */
import { S, varuj } from './stav.js';

// kvalita: 0 automatická, 1 nízká, 2 vysoká · levak: joystick vpravo · tlacitka: velikost dotykových tlačítek v % · vrPosun: jak moc jsou půlky obrazu ve VR u sebe (%) · mapka: minimapa a šipka k cíli · titulky: text k hláškám · zaZady: kamera drží za Balrogem (klávesa Z)
export const SET = { hudba: 50, efekty: 80, hlasy: 100, titulky: 1, mapka: 1, ticho: 0, kvalita: 0, vibrace: 1, levak: 0, tlacitka: 100, zaZady: 0, fps: 0, vrPosun: 0 };
export const cti = k => {
  try {
    return JSON.parse(localStorage.getItem('hra2_' + k));
  } catch (e) {
    return null;
  }
};
export const pis = (k, h) => {
  try {
    localStorage.setItem('hra2_' + k, JSON.stringify(h));
  } catch (e) {
    varuj('nastaveni', e);
  }
};
Object.assign(SET, cti('nastaveni'));
export function pouzijNastaveni() {
  document.body.classList.toggle('lev', !!SET.levak);
  document.body.style.setProperty('--tl', SET.tlacitka / 100);
}
export function ulozNastaveni() {
  pis('nastaveni', SET);
  pouzijNastaveni();
}
const zatres = v => {
  const p = S.vibrator && S.vibrator.playEffect && S.vibrator.playEffect('dual-rumble', { duration: Array.isArray(v) ? 380 : v * 2, strongMagnitude: 0.8, weakMagnitude: 0.6 });
  if (p && p.catch) p.catch(() => {});
};
export const vibruj = v => SET.vibrace && (S.pad ? zatres(v) : vibrujTelefon(v));
const vibrujTelefon = v => navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive) && navigator.vibrate(v);
