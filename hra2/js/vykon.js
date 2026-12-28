/* Plynulost: omezení snímků na telefonu a automatická nízká kvalita. */
import { SET } from './nastaveni.js';
import { DOTYK, S } from './stav.js';

const o = { posl: 0, zamek30: 0, dlouhe: 0, n: 0 };
let pomalu = 0, // s, jak dlouho to nestíhá
  slaby = 0; // 1 = střední (jako telefon), 2 = nízká
// úsporné kreslení (rozlišení 1:1, méně kouře a skřetů)
export const nizka = () => SET.kvalita === 1 || (SET.kvalita === 0 && slaby > 1);
export const pulka = () => nizka() || !!S.vr || (SET.kvalita !== 2 && (DOTYK || slaby > 0));
export const rozliseni = () => Math.min(nizka() ? 1 : pulka() ? 1.5 : 2, devicePixelRatio || 1);
export function hlidejVykon(fps, dt) {
  pomalu = fps < 38 && !document.hidden ? pomalu + dt : Math.min(0, pomalu + dt);
  if (pomalu > 4 && slaby < 2) {
    slaby = DOTYK ? 2 : slaby + 1;
    pomalu = -4; // chvíli počkat, jestli to stačilo
  }
}
/* true = tenhle snímek přeskočit. Na 120Hz telefonu se nekreslí dvakrát; když se střídá 60 a 30 snímků/s (trhá to),
   zamkne se na 15 s na rovných 30. */
export function preskocSnimek(ted) {
  if (!DOTYK) return false;
  const zamek = o.zamek30 > ted,
    d = ted - o.posl;
  if (o.posl && d >= 0 && d < (zamek ? 26 : SET.kvalita === 2 ? 0 : 10)) return true;
  if (o.posl && !zamek && SET.kvalita !== 2 && d > 0 && d < 100) {
    o.dlouhe = o.dlouhe * 0.96 + (d > 24 ? 0.04 : 0);
    if (++o.n > 60 && o.dlouhe > 0.15 && o.dlouhe < 0.85) {
      o.zamek30 = ted + 15000;
      o.dlouhe = o.n = 0;
    }
  }
  o.posl = ted;
  return false;
}
