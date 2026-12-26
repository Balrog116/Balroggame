/* Vylepšení a nasazené vybavení přepočtené na boj: přebíjecí doby, dosahy a série.
   Společné pro akční levely (js/erebor/souboj.js je dál vyváží) i kolo Balrog 3D (js/balrog3d/level.js). */
import { CFG, CL } from '../config.js';
import { S } from '../zaklad/stav.js';
import { predmetCD } from './predmety.js';

// sjednocené přebíjecí doby: základ × Přebíjecí doby × nasazený předmět
export const cdE = (zakl, typ) =>
  zakl * Math.max(0.4, 1 - (CFG.cdm / 100) * ((S.UP && S.UP.ohen) | 0)) * predmetCD(typ);
// dosah úskoku 80–120 % a biče 80–120 % podle stupně
export const dosahSkoku = () => 0.8 + 0.1 * CL(((S.UP && S.UP.dash) | 0) - 1, 0, 4);
export const dosahBice = () => 0.8 + 0.1 * CL(((S.UP && S.UP.bic) | 0) - 1, 0, 4);
// počet mávnutí křídel (opakovaných skoků ve vzduchu) s nasazenými křídly: 1–5 podle stupně vylepšení Skok
export const letSerie = () => CL((S.UP && S.UP.dash) | 0, 1, 5);
// nasazený prsten Angmar (+10 % poškození, menší mráz), nebo null
export function prstenInfo() {
  const a = S.acct,
    p = a && a.inventar && a.inventar.prsteny && a.inventar.prsteny.angmar,
    test = a && String(a.nick || '').toLowerCase() === 'test';
  if (!a || !a.pin || a.prsten !== 'angmar' || (!p && !test) || (p && p.ztracen)) return null;
  return { en: (p && p.en) | 0 };
}
export const prstenPoskozeni = () => (prstenInfo() ? 1.1 : 1);
// série biče: 1–5 švihů podle stupně vylepšení Bič (nad 5 je to moc)
export const bicSerie = () => CL((S.UP && S.UP.bic) | 0, 1, 5);
