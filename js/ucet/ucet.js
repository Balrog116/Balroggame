/* Účet hráče: přihlášení nickem a PINem, tokeny, obnovení účtu. */
import { S } from '../zaklad/stav.js';
import { rpc } from './supabase.js';
import { PL } from '../zaklad/hraci.js';
import { grab } from '../zaklad/vstup.js';
import { varuj } from '../zaklad/util.js';

S.nick = '';
S.boardOpen = false;
S.board = null;
S.boardMsg = '';
S.nickOpen = false;
S.boardMap = null;
S.boardDirect = false;
S.bsel = 0;
S.boardFor = '';
// první je strategie Stíny Středozemě (body za všechna města), pak úrovně a hlavní města z mapy světa
export const BLOCS = [
  { id: 'urovne', n: 'Úrovně hráčů' },
  { id: 'stiny', n: 'Stíny Středozemě' },
  { id: 'khazad', n: 'Khazad-dûm' },
  { id: 'moria', n: 'Moria' },
  { n: 'Šedé přístavy' },
  { id: 'angmar', n: 'Angmar' },
  { n: 'Roklinka' },
  { id: 'erebor', n: 'Erebor' },
  { n: 'Železný pas' },
  { n: 'Minas Tirith' },
  { n: 'Minas Morgul' },
  { n: 'Barad-dûr' }
];
try {
  S.nick = localStorage.getItem('balrog_nick') || '';
} catch (e) {
  varuj('ucet/ucet', e);
}
const nb = document.getElementById('nickbox'),
  ni = document.getElementById('nick'),
  pi = document.getElementById('pin'),
  ne = document.getElementById('nickerr'),
  okb = document.getElementById('nickok');
S.acct = null;
S.tokMsg = '';
S.helpOpen = false;
S.msel = 0;
let failOnce = false;
try {
  S.acct = JSON.parse(localStorage.getItem('balrog_acct') || 'null');
  if (S.acct && !(S.acct.nick && /^\d{4}$/.test(S.acct.pin || ''))) S.acct = null;
} catch (e) {
  S.acct = null;
}
if (S.acct) S.nick = S.acct.nick;
export function saveAcct() {
  try {
    if (S.acct && S.acct.pin) localStorage.setItem('balrog_acct', JSON.stringify(S.acct));
    else localStorage.removeItem('balrog_acct');
  } catch (e) {
    varuj('ucet/ucet', e);
  }
}
export function cleanNick(s) {
  return String(s || '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, 16);
}
export function askNick(cb, who) {
  const w = who | 0;
  S.nickOpen = true;
  failOnce = false;
  nb.style.display = 'flex';
  nb.firstChild.textContent = w ? 'Přihlášení – hráč ' + (w + 1) : 'Přihlášení hráče';
  ni.value = w ? '' : S.nick;
  pi.value = '';
  ne.textContent = '';
  setTimeout(() => ((w ? '' : S.nick) ? pi : ni).focus(), 50);
  const close = () => {
    nb.style.display = 'none';
    S.nickOpen = false;
    ni.blur();
    pi.blur();
    grab();
  };
  const ok = async () => {
    const v = cleanNick(ni.value),
      p = pi.value.trim();
    if (!v) {
      ni.focus();
      return;
    }
    if (!/^\d{4}$/.test(p)) {
      ne.textContent = 'PIN musí mít přesně 4 číslice.';
      pi.focus();
      return;
    }
    if (w && S.acct && v.toLowerCase() === String(S.acct.nick).toLowerCase()) {
      ne.textContent = 'Hráč 2 musí mít jiný účet než hráč 1.';
      return;
    }
    okb.disabled = true;
    ne.style.color = '#ffd9a0';
    ne.textContent = 'Přihlašuji…';
    let res = null;
    try {
      res = await rpc('prihlas', { p_nick: v, p_pin: p });
    } catch (e) {
      res = null;
    }
    okb.disabled = false;
    ne.style.color = '';
    if (res && res.ok) {
      const na = {
        nick: res.nick,
        pin: p,
        tokeny: +res.tokeny || 0,
        zabito: +res.zabito || 0, // zabití nepřátelé ze všech kol (z nich je úroveň)
        vylepseni: res.vylepseni || {},
        dokoncil: !!res.dokoncil,
        dokoncilK: !!res.dokoncil_khazad,
        prsten: res.prsten || '', // nasazený prsten (Inventář), uložený na serveru
        predmety: res.predmety || '', // vzácné předměty z dropů (čárkami oddělená id)
        nasazene: res.nasazene || '', // nasazené předměty
        inventar: res.inventar && typeof res.inventar === 'object' ? res.inventar : {} // věci, enchanty, svitky
      };
      if (w) PL[w].acct = na;
      else {
        S.acct = na;
        S.nick = S.acct.nick;
        saveAcct();
      }
      if (res.novy) {
        ne.style.color = '#9f9';
        ne.textContent = 'Nový účet vytvořen. PIN si zapamatuj!';
        setTimeout(() => {
          ne.style.color = '';
          close();
          if (cb) cb();
        }, 1600);
      } else {
        close();
        if (cb) cb();
      }
    } else if (res && res.chyba === 'pin_spatny') {
      ne.textContent = 'Špatný PIN! Tento nick už existuje s jiným PINem.';
      pi.value = '';
      pi.focus();
    } else if (res && res.chyba) {
      ne.textContent = 'Nick nebo PIN nejsou v pořádku.';
    } else if (failOnce) {
      const na = { nick: v, pin: '', tokeny: 0, offline: true };
      if (w) PL[w].acct = na;
      else {
        S.acct = na;
        S.nick = v;
      }
      close();
      if (cb) cb();
    } else {
      failOnce = true;
      ne.textContent = 'Nepodařilo se připojit. Stiskni Přihlásit znovu pro hru bez ukládání.';
    }
  };
  okb.onclick = ok;
  document.getElementById('nickx').onclick = () => {
    close();
  };
  // odhlášení: jen v hlavním přihlašovacím okně, když je někdo přihlášený
  const od = document.getElementById('nickodhl');
  if (od) {
    od.style.display = !w && S.acct ? '' : 'none';
    od.onclick = () => {
      odhlasit();
      close();
    };
  }
  ni.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      pi.focus();
    }
    if (e.key === 'Escape') {
      close();
    }
  };
  pi.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      ok();
    }
    if (e.key === 'Escape') {
      close();
    }
  };
}
async function refreshAcct() {
  if (!S.acct || !S.acct.pin) return;
  try {
    const r = await rpc('prihlas', { p_nick: S.acct.nick, p_pin: S.acct.pin });
    if (r && r.ok) {
      S.acct.tokeny = +r.tokeny || 0;
      S.acct.zabito = Math.max(S.acct.zabito | 0, +r.zabito || 0);
      S.acct.vylepseni = r.vylepseni || {};
      S.acct.dokoncil = !!r.dokoncil;
      S.acct.dokoncilK = !!r.dokoncil_khazad;
      if (typeof r.prsten === 'string') S.acct.prsten = r.prsten;
      if (typeof r.predmety === 'string') S.acct.predmety = r.predmety;
      if (typeof r.nasazene === 'string') S.acct.nasazene = r.nasazene;
      if (r.inventar && typeof r.inventar === 'object') S.acct.inventar = r.inventar;
      saveAcct();
    } else if (r && r.chyba === 'pin_spatny') {
      S.acct = null;
      saveAcct();
    }
  } catch (e) {
    varuj('ucet/ucet', e);
  }
}
refreshAcct();
// odhlášení (účet vlevo nahoře v menu)
export function odhlasit() {
  S.acct = null;
  saveAcct();
}
