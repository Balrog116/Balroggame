/* Mapy levelů upravené editorem (účet TEST): uložené na serveru (tabulka level_mapy, supabase/level_mapy.sql),
   mají přednost před výchozími daty v kódu. Obsah dat určuje level sám (Angmar: chodníky, ohniště, vlny). */
import { S } from '../zaklad/stav.js';
import { varuj } from '../zaklad/util.js';
import { rpc } from '../ucet/supabase.js';

// data levelu ze serveru, nebo null (žádné úpravy / bez sítě)
export async function nactiMapu(level) {
  try {
    const r = await rpc('nacti_mapu_levelu', { p_level: level });
    return r && typeof r === 'object' ? r : null;
  } catch (e) {
    varuj('erebor/level-mapy', e);
    return null;
  }
}
// uložení (jen TEST): vrací { ok, chyba? }
export async function ulozMapu(level, data) {
  if (!S.acct || !S.acct.pin) return { ok: false, chyba: 'Chybí přihlášení' };
  try {
    const r = await rpc('uloz_mapu_levelu', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_level: level, p_data: data });
    return r && r.ok ? { ok: true } : { ok: false, chyba: (r && r.chyba) || 'chyba' };
  } catch (e) {
    return { ok: false, chyba: 'síť nebo databáze' };
  }
}
// čísla z cizích dat: konečné číslo v rozsahu, jinak null
export const cislo = (v, min, max) => {
  const n = +v;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
