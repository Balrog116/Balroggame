/* Šetření baterie na telefonu: omezení počtu vykreslených snímků.
   - ve hře nejvýš ~60–90 snímků/s: na 120Hz displeji se každý druhý snímek přeskočí (logika počítá s dt,
     takže hra běží stejně rychle, jen se zbytečně nekreslí dvakrát tolik)
   - v menu a na mapách 30 snímků/s (animace ohně a pozadí stačí, telefon se nehřeje)
   Platí jen na dotykovém zařízení (počítač kreslí jako dřív). Nastavení → Kvalita „vysoká“ omezení ve hře vypne. */
import { SET } from './nastaveni.js';

const DOTYK = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const KVALITA = ['automatická', 'nízká', 'vysoká', 'střední']; // SET.gr: 0 auto, 1 nízká, 3 střední, 2 vysoká
export const KV_PORADI = [0, 1, 3, 2];
// vrátí true, když se má snímek přeskočit (stav drží volající v objektu o: { posl })
export function preskocSnimek(o, now, menu) {
  if (!DOTYK) return false;
  const min = menu ? 28 : SET.gr === 2 ? 0 : 10;
  if (o.posl && now - o.posl < min && now >= o.posl) return true;
  o.posl = now;
  return false;
}
export const jeDotyk = DOTYK;
