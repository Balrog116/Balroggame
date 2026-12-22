/* Uživatelské nastavení (hlasitost, vibrace, otřesy, FPS) uložené v localStorage. */
import { S } from './stav.js';
import { varuj } from './util.js';

// gr: grafika 0 auto / 1 nízká / 2 vysoká · lev: joystick vpravo (pro leváky) · tl: velikost dotykových tlačítek v %
export const SET = { mus: 2, sfx: 2, rum: 1, shk: 1, fps: 0, mv: -1, gr: 0, lev: 0, tl: 100, vrh: 1, vrq: 1 };
try {
  Object.assign(SET, JSON.parse(localStorage.getItem('balrog_set') || '{}'));
} catch (e) {
  varuj('zaklad/nastaveni', e);
}
// celková hlasitost hudby 0–100 % (posuvník); u starého nastavení se převezme z dřívější úrovně
if (!(SET.mv >= 0 && SET.mv <= 100)) SET.mv = [0, 25, 50, 80][SET.mus | 0] ?? 50;
export const saveSet = () => {
    try {
      localStorage.setItem('balrog_set', JSON.stringify(SET));
    } catch (e) {
      varuj('zaklad/nastaveni', e);
    }
  },
  LVN = ['vypnuto', 'nízká', 'střední', 'vysoká'],
  musVol = () => Math.max(0, Math.min(1, SET.mv / 100)),
  SFXV = () => [0, 0.4, 0.8, 1][SET.sfx | 0] || 0,
  musOff = () => S.muted || musVol() <= 0;
