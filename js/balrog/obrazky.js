/* Obrázky dílů Balroga (obrazky/erebor/balrog/) – jedno sdílené načtení pro všechny levely i Inventář. */
import { BUILD } from '../config.js';
import { DILY } from './dily.js';

export const obr = {};
export function nacti() {
  [...Object.keys(DILY), 'bic_rovny'].forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/balrog/' + n + '.webp?v=' + BUILD;
    obr[n] = i;
  });
}
