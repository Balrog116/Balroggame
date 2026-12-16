/* Šetření baterie na telefonu: omezení počtu vykreslených snímků.
   - ve hře nejvýš ~60–90 snímků/s: na 120Hz displeji se každý druhý snímek přeskočí (logika počítá s dt,
     takže hra běží stejně rychle, jen se zbytečně nekreslí dvakrát tolik)
   - v menu a na mapách 30 snímků/s (animace ohně a pozadí stačí, telefon se nehřeje)
   - ve hře, když telefon 60 nestíhá (střídá 30 a 60): na 15 s rovných 30 snímků/s – pravidelně, bez trhání
   Platí jen na dotykovém zařízení (počítač kreslí jako dřív). Nastavení → Kvalita „vysoká“ omezení ve hře vypne. */
import { SET } from './nastaveni.js';

const DOTYK = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const KVALITA = ['automatická', 'nízká', 'vysoká', 'střední']; // SET.gr: 0 auto, 1 nízká, 3 střední, 2 vysoká
export const KV_PORADI = [0, 1, 3, 2];
// vrátí true, když se má snímek přeskočit (stav drží volající v objektu o: { posl })
export function preskocSnimek(o, now, menu) {
  if (!DOTYK) return false;
  const zamek = !menu && o.zamek30 > now, // telefon nestíhá 60: stabilních 30 snímků/s
    min = menu || zamek ? 26 : SET.gr === 2 ? 0 : 10;
  if (o.posl && now - o.posl < min && now >= o.posl) return true;
  // Nepravidelné střídání 60 a 30 snímků/s (snímek těsně nad 16,7 ms) vypadá jako trhání a problikávání pohybu.
  // Když se dlouhé a krátké mezery míchají, zamknout na 15 s na rovných 30 (plynulé), pak zkusit 60 znovu.
  if (!menu && o.posl && !zamek && SET.gr !== 2) {
    const d = now - o.posl;
    if (d > 0 && d < 100) {
      o.dlouhe = (o.dlouhe === undefined ? 0 : o.dlouhe) * 0.96 + (d > 24 ? 0.04 : 0);
      o.n = (o.n | 0) + 1;
      if (o.n > 60 && o.dlouhe > 0.15 && o.dlouhe < 0.85) {
        o.zamek30 = now + 15000;
        o.dlouhe = 0;
        o.n = 0;
      }
    }
  }
  o.posl = now;
  return false;
}
// je smyčka právě zamčená na 30 snímků/s (pro ukazatel FPS)
export const zamek30 = (o, now) => o.zamek30 > now;
export const jeDotyk = DOTYK;
