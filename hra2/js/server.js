/* Uložení postavy na server, aby pokračovala na každém zařízení (tabulka a funkce: server/postava.sql).
   Vždy se ukládá i do prohlížeče, takže se dá hrát i bez signálu. Verze říká, ze kterého uložení na serveru postava vychází:
   když mezitím hrálo jiné zařízení, platí postava, která došla dál. PIN se čte jen ve chvíli odeslání a nikam se neukládá. */
import { cti, pis } from './nastaveni.js';
import { varuj } from './stav.js';

const URL_DB = 'https://uwgeroezmjgmvwkcynej.supabase.co/rest/v1/rpc/',
  KLIC = 'sb_publishable_IeJQ4cg_EsMtTEJUXJn2rQ_RTsGchrO', // veřejný klíč, stejný jako v Hře 1
  // zapnuto: až po nasazení server/postava.sql; kde: jen vydaná hra a localhost, ne zkušební 127.0.0.1 s vymyšleným PINem
  SITE = { zapnuto: false, kde: /^(balrog116\.github\.io|localhost)$/ },
  POCKEJ = 4000, // ms od změny do odeslání
  ROZESTUP = 20000; // ms mezi dvěma odesláními (říše se ukládá každou chvíli)

let nick = '',
  cteni = null, // vrátí postavu k uložení
  prevezmi = null, // nahradí postavu tou ze serveru
  casovac = 0,
  naposledy = 0,
  bezi = false,
  zase = false,
  hotovo = false; // už ví, co je na serveru
const stav = () => cti('server_' + nick.toLowerCase()) || { verze: 0, zmena: true };
const zapis = s => pis('server_' + nick.toLowerCase(), s);
const ucet = () => {
  try {
    const u = JSON.parse(localStorage.getItem('balrog_acct') || 'null');
    return u && u.nick === nick ? { p_nick: u.nick, p_pin: u.pin } : null;
  } catch (e) {
    return null;
  }
};
async function rpc(fce, data, naposled) {
  const u = ucet();
  if (!u) throw new Error('nepřihlášen');
  const r = await fetch(URL_DB + fce, { method: 'POST', keepalive: !!naposled, headers: { apikey: KLIC, Authorization: 'Bearer ' + KLIC, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...u, ...data }) });
  if (!r.ok) throw new Error('server ' + r.status);
  return r.json();
}
// která postava došla dál: dobytá místa, úroveň, zkušenosti
const dosla = p => (p ? Object.keys(p.hotovo || {}).length * 1e9 + p.uroven * 1e6 + p.xp : -1);
const jeDal = (a, b) => dosla(a) > dosla(b) || (dosla(a) === dosla(b) && (a.kdy || 0) > (b.kdy || 0)); // stejně daleko: platí novější

export async function serverStart(jmeno, dej, vezmi) {
  if (!SITE.zapnuto || !SITE.kde.test(location.hostname)) return;
  nick = jmeno;
  cteni = dej;
  prevezmi = vezmi;
  try {
    const { verze, data } = await rpc('hra2_nacti', {});
    srovnej(verze, data);
    hotovo = true;
    if (stav().zmena) odesli();
  } catch (e) {
    varuj('server', e); // hraje se dál z prohlížeče
  }
}
// na serveru je verze, ze které tahle postava nevychází
function srovnej(verze, data) {
  const s = stav();
  if (verze === s.verze) return;
  const moje = s.zmena && jeDal(cteni(), data);
  if (data && !moje) prevezmi(data);
  zapis({ verze, zmena: moje || !data });
}
export function serverZmena() {
  if (!nick) return;
  zapis({ ...stav(), zmena: true });
  naplanuj();
}
function naplanuj() {
  if (casovac) return;
  casovac = setTimeout(() => ((casovac = 0), odesli()), Math.max(POCKEJ, naposledy + ROZESTUP - Date.now()));
}
async function odesli(naposled) {
  if (!nick || !hotovo) return;
  if (bezi) return void (zase = true);
  bezi = true;
  naposledy = Date.now();
  const s = stav();
  zapis({ ...s, zmena: false });
  try {
    const o = await rpc('hra2_uloz', { p_verze: s.verze, p_data: cteni() }, naposled === true);
    if (o.ok) zapis({ verze: o.verze, zmena: stav().zmena });
    else {
      zapis({ ...s, zmena: true });
      srovnej(o.verze, o.data);
      zase = stav().zmena;
    }
  } catch (e) {
    zapis({ ...stav(), zmena: true });
    varuj('server', e);
  }
  bezi = false;
  if (zase) {
    zase = false;
    naplanuj();
  }
}
addEventListener('pagehide', () => nick && stav().zmena && odesli(true));
document.addEventListener('visibilitychange', () => document.hidden && nick && stav().zmena && odesli(true));
addEventListener('online', () => nick && (hotovo ? stav().zmena && odesli() : serverStart(nick, cteni, prevezmi)));
