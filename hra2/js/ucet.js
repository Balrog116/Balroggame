/* Kdo hraje. Přihlášení (přezdívka + PIN) je společné s Hrou 1 a dělá se tam; Hra 2 si z něj čte jen přezdívku.
   Inventář, postup a vylepšení staré hry se tu nikdy nečtou. Než je Hra 2 hotová, pustí jen účet TEST. */
export function hrac() {
  try {
    const u = JSON.parse(localStorage.getItem('balrog_acct') || 'null');
    return u && u.nick && /^\d{4}$/.test(u.pin || '') ? { nick: String(u.nick) } : null;
  } catch (e) {
    return null;
  }
}
export const smiHrat = h => !!h && h.nick.toLowerCase() === 'test';
