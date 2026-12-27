/* Nastavení a rekord Hry 2 (jen v tomhle prohlížeči, klíče začínají hra2_). Se starou hrou nic nesdílí. */
import { varuj } from './stav.js';

// kvalita: 0 automatická, 1 nízká, 2 vysoká · levak: joystick vpravo · tlacitka: velikost dotykových tlačítek v %
export const SET = { hudba: 50, efekty: 80, ticho: 0, kvalita: 0, vibrace: 1, levak: 0, tlacitka: 100, fps: 0 };
const cti = k => {
  try {
    return JSON.parse(localStorage.getItem('hra2_' + k));
  } catch (e) {
    return null;
  }
};
const pis = (k, h) => {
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
// nejlepší skóre lokace; se skóre 0 jen přečte
export function rekord(lokace, skore) {
  const r = cti('rekordy') || {},
    nej = Math.max(r[lokace] || 0, Math.round(skore) || 0);
  if (nej > (r[lokace] || 0)) pis('rekordy', { ...r, [lokace]: nej });
  return nej;
}
export const vibruj = v => SET.vibrace && navigator.vibrate && navigator.vibrate(v);
