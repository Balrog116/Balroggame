/* Uživatelské nastavení (hlasitost, vibrace, otřesy, FPS) uložené v localStorage. */
import { S } from './stav.js';
import { varuj } from './util.js';

export const SET = { mus: 2, sfx: 2, rum: 1, shk: 1, fps: 0 };
try {
  Object.assign(SET, JSON.parse(localStorage.getItem('balrog_set') || '{}'));
} catch (e) {
  varuj('zaklad/nastaveni', e);
}
export const saveSet = () => {
    try {
      localStorage.setItem('balrog_set', JSON.stringify(SET));
    } catch (e) {
      varuj('zaklad/nastaveni', e);
    }
  },
  LVN = ['vypnuto', 'nízká', 'střední', 'vysoká'],
  musVol = () => [0, 0.25, 0.5, 0.8][SET.mus | 0] || 0,
  SFXV = () => [0, 0.4, 0.8, 1][SET.sfx | 0] || 0,
  musOff = () => S.muted || musVol() <= 0;
