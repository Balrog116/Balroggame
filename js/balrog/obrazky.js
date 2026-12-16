/* Obrázky dílů Balroga (obrazky/erebor/balrog/) – jedno sdílené načtení pro všechny levely i Inventář.
   nacti(): začne stahovat (jednou) a hned dekódovat mimo hlavní vlákno (decode), aby první snímek s Balrogem
   nečekal na rozbalení obrázků; nactiPozdeji(): totéž, až je menu nečinné (Inventář a levely ho pak ukážou hned). */
import { BUILD } from '../config.js';
import { DILY } from './dily.js';

export const obr = {};
export function nacti() {
  [...Object.keys(DILY), 'bic_rovny'].forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/balrog/' + n + '.webp?v=' + BUILD;
    if (i.decode) i.decode().catch(() => {}); // chyba se projeví i při kreslení (obrázek se prostě nenakreslí)
    obr[n] = i;
  });
}
// předběžné načtení po startu, když je prohlížeč nečinný; ne při úsporném režimu dat (Data Saver)
export function nactiPozdeji() {
  if (typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData) return;
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(nacti, { timeout: 10000 });
  else setTimeout(nacti, 3000);
}
