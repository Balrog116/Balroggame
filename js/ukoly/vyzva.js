/* Úkoly a denní výzva – spojení se serverem a hlášky (toasty) nad hrou.
   Po každém uloženém kole (js/ucet/zebricek.js) se zavolá poKole(): zapíše výsledek denní výzvy a zeptá se serveru,
   co se kolem splnilo (server odměny rovnou vyplatí). Okno Úkoly a výzvy je v okno.js (stahuje se až při otevření). */
import { S } from '../zaklad/stav.js';
import { rpc } from '../ucet/supabase.js';
import { prevezmi } from '../ucet/predmety.js';
import { varuj } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';

S.ukolyOpen = false;
export const UK = { stav: null, nick: '', pri: null }; // poslední stav ze serveru, pri = co zavolat po jeho změně (otevřené okno)
export const cislo = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
export const ukolyOtevri = () => import('./okno.js').then(m => m.ukolyOpen()).catch(e => varuj('ukoly', e));

/* ---- hlášky ---- */
let koren = null,
  bezi = false;
const fronta = [];
export function hlaska(nadpis, text, { t = 4500, druh = '' } = {}) {
  fronta.push({ nadpis, text, t, druh });
  if (!bezi) dalsi();
}
function dalsi() {
  const h = fronta.shift();
  bezi = !!h;
  if (!h) return;
  if (S.state === 'video') {
    // během videa počkat, ať hláška nezapadne
    fronta.unshift(h);
    setTimeout(dalsi, 400);
    return;
  }
  if (!koren) {
    koren = document.createElement('div');
    koren.id = 'ukolhlaska';
    koren.setAttribute('role', 'status');
    document.body.appendChild(koren);
  }
  koren.textContent = '';
  for (const [tag, s] of [
    ['b', h.nadpis],
    ['span', h.text]
  ]) {
    const e = document.createElement(tag);
    e.textContent = s;
    koren.appendChild(e);
  }
  koren.className = 'je ' + h.druh;
  setTimeout(() => {
    koren.className = '';
    setTimeout(dalsi, 350);
  }, h.t);
}
export function odmena(o) {
  const l = [];
  if (+o.tok) l.push('+' + cislo(o.tok) + ' tokenů');
  if (+o.sv) l.push('+' + o.sv + '× svitek enchantu');
  if (+o.blessed) l.push('+' + o.blessed + '× Blessed Enchant');
  return l.join(' · ');
}
const DRUH = {
  den: 'Denní úkol splněn',
  tyden: 'Týdenní úkol splněn',
  vyzva: 'Denní výzva splněna',
  blessed: 'Celý týden bez vynechání!',
  uspech: 'Úspěch'
};
function ukazNove(nove) {
  if (!nove || !nove.length) return;
  try {
    sfx.level();
  } catch (e) {
    varuj('ukoly/zvuk', e);
  }
  // poprvé (nebo po delší době) se jich splní hodně najednou → jeden souhrn místo dlouhé řady
  const uspechy = nove.filter(n => n.druh === 'uspech'),
    souhrn = uspechy.length > 2;
  for (const n of nove) {
    if (souhrn && n.druh === 'uspech') continue;
    hlaska(
      DRUH[n.druh] + (n.druh === 'uspech' ? ': ' + n.n : ''),
      (n.druh === 'uspech' ? '' : n.n + ' · ') + odmena(n) + (n.t ? ' · titul ' + n.t : ''),
      { druh: n.druh }
    );
  }
  if (souhrn) {
    const s = uspechy.reduce((a, n) => ({ tok: a.tok + +n.tok, sv: a.sv + +n.sv }), { tok: 0, sv: 0 });
    hlaska('Získané úspěchy: ' + uspechy.length, odmena(s), { druh: 'uspech', t: 6000 });
  }
}

/* ---- server ---- */
// stav úkolů; server při tom vyplatí odměny za vše nově splněné. Vrací true, když se povedlo.
export async function nactiUkoly() {
  const a = S.acct;
  if (!a || !a.pin) return false;
  try {
    const r = await rpc('ukoly_stav', { p_nick: a.nick, p_pin: a.pin });
    if (!r || !r.ok || S.acct !== a) return false;
    prevezmi(r);
    UK.stav = r;
    UK.nick = a.nick;
    ukazNove(r.nove);
    if (UK.pri) UK.pri();
    return true;
  } catch (e) {
    varuj('ukoly/stav', e);
    return false;
  }
}
// po uložení kola: vyzva = S.vyzva z chvíle odeslání, id = řádek skóre (když ho server vrátil)
export async function poKole(a, mapa, vyzva, id) {
  if (!a || !a.pin || a !== S.acct) return; // spoluhráč u jednoho počítače: jen hlavní účet
  if (vyzva && vyzva.level === mapa) {
    try {
      const r = await rpc('vyzva_zapsat', {
        p_nick: a.nick,
        p_pin: a.pin,
        p_den: vyzva.den,
        p_id: id || null
      });
      if (r && r.ok)
        hlaska(
          'Denní výzva: skóre ' + cislo(r.skore),
          r.splneno ? 'Cíl splněn!' : cilTxt(vyzva) + ' – zatím ' + cislo(r.cil) + ' z ' + cislo(vyzva.cil),
          { druh: 'vyzva' }
        );
      else hlaska('Denní výzva', 'Výsledek se nepodařilo zapsat.', { druh: 'vyzva' });
    } catch (e) {
      varuj('ukoly/zapis', e);
      hlaska('Denní výzva', 'Výsledek se nepodařilo zapsat (spojení).', { druh: 'vyzva' });
    }
  }
  await nactiUkoly();
}
export const cilTxt = v =>
  v.m === 'vlna'
    ? 'Dojdi do vlny ' + v.cil
    : v.m === 'zabito'
      ? 'Zabij ' + cislo(v.cil) + ' nepřátel'
      : 'Získej skóre ' + cislo(v.cil);

/* ---- tituly do žebříčků ---- */
let tituly = {},
  titulyT = 0;
export const titul = nick => tituly[nick] || '';
export async function nactiTituly(hned = false) {
  if (!hned && Date.now() - titulyT < 300000) return;
  titulyT = Date.now();
  try {
    tituly = (await rpc('tituly', {})) || {};
  } catch (e) {
    varuj('ukoly/tituly', e);
  }
}
