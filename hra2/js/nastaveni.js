/* Nastavení Hry 2 a čtení / zápis uložených dat (jen v tomhle prohlížeči, klíče začínají hra2_). Se starou hrou nic nesdílí. */
import { varuj } from './stav.js';

// kvalita: 0 automatická, 1 nízká, 2 vysoká · levak: joystick vpravo · tlacitka: velikost dotykových tlačítek v % · zaZady: kamera drží za Balrogem (klávesa Z)
export const SET = { hudba: 50, efekty: 80, ticho: 0, kvalita: 0, vibrace: 1, levak: 0, tlacitka: 100, zaZady: 0, fps: 0 };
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
export const vibruj = v => SET.vibrace && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive) && navigator.vibrate(v);
