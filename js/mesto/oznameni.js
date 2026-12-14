/* Město – oznámení o útocích výprav (vrstva při otevření) a záložka Oznámení. */
import { S } from '../zaklad/stav.js';
import { formatCislo } from './data.js';
import { M, chipCena, el } from './jadro.js';
import { vykresli } from './mesto.js';
/* ---------- oznámení o útoku: výsledek bitvy výpravy (i když se stala, když byla hra zavřená) ---------- */
const klicVidel = () => 'balrog_hlaseni_' + ((S.acct && S.acct.nick) || '').toLowerCase();
export function hlidejUtoky(stary, novy) {
  let videl = null;
  try {
    videl = JSON.parse(localStorage.getItem(klicVidel()) || 'null');
  } catch (e) {
    videl = null;
  }
  const prvni = !Array.isArray(videl),
    v = new Set(prvni ? [] : videl),
    nove = [];
  for (const x of novy.vypravy || []) {
    if (x.stav === 'tam' || !x.vysledek || v.has(x.id)) continue;
    v.add(x.id);
    nove.push(x);
  }
  // návrat domů (kořist je ve skladu)
  if (stary)
    for (const x of novy.vypravy || []) {
      const p = (stary.vypravy || []).find(y => y.id === x.id);
      if (p && p.stav === 'zpet' && x.stav === 'hotovo' && x.vysledek && x.vysledek.vyhra)
        M.oznameni.push({
          id: 'n' + x.id,
          text: '🏠 Výprava z ' + krajNazev(novy, x.kraj) + ' je doma i s kořistí.',
          vyhra: true,
          do: Date.now() + 8000
        });
    }
  try {
    localStorage.setItem(klicVidel(), JSON.stringify([...v].slice(-60)));
  } catch (e) {
    /* soukromý režim */
  }
  // nejnovější tři (u úplně prvního otevření jen ty, které se staly za posledních 24 h)
  for (const x of nove.slice(0, 3)) {
    if (prvni && Date.now() - Date.parse(x.prichod) > 86400000) continue;
    const r = x.vysledek,
      zt = Object.values(r.ztraty || {}).reduce((a, b) => a + b, 0),
      ko = Object.values(r.korist || {}).reduce((a, b) => a + b, 0);
    M.oznameni.push({
      id: x.id,
      text:
        '⚔ Útok na ' +
        krajNazev(novy, x.kraj) +
        ': ' +
        (r.vyhra ? 'VÍTĚZSTVÍ' : 'PORÁŽKA') +
        ' · padlo ' +
        zt +
        (r.vyhra ? ' · kořist ' + formatCislo(ko) : ''),
      vyhra: !!r.vyhra,
      do: Date.now() + 10000
    });
  }
}
const krajNazev = (st, id) => ((st.kraje && st.kraje.seznam.find(k => k.id === id)) || {}).nazev || id;
export function oznameniVrstva() {
  const box = el('div', 'm-utoky');
  for (const o of M.oznameni) {
    const b = el('button', 'm-utok ' + (o.vyhra ? 'vyhra' : 'prohra'), o.text);
    b.title = 'Zobrazit oznámení';
    b.onclick = () => {
      M.oznameni = M.oznameni.filter(x => x !== o);
      M.zalozka = 'oznameni';
      oznamCteno();
      M.detail = null;
      vykresli();
    };
    box.appendChild(b);
  }
  return box;
}

/* ---------- záložka Oznámení: výsledky útoků výprav (padlí, kořist), nejnovější nahoře ---------- */
const klicCteno = () => 'balrog_oznameni_cteno_' + ((S.acct && S.acct.nick) || '').toLowerCase();
const hlaseni = () =>
  ((M.stav && M.stav.vypravy) || [])
    .filter(v => v.vysledek && v.stav !== 'tam')
    .sort((a, b) => Date.parse(b.prichod) - Date.parse(a.prichod));
function cteno() {
  try {
    return new Set(JSON.parse(localStorage.getItem(klicCteno()) || '[]'));
  } catch (e) {
    return new Set();
  }
}
export const neprectena = () => {
  const c = cteno();
  return hlaseni().filter(v => !c.has(v.id)).length;
};
export function oznamCteno() {
  try {
    const c = cteno();
    for (const v of hlaseni()) c.add(v.id);
    localStorage.setItem(klicCteno(), JSON.stringify([...c].slice(-100)));
  } catch (e) {
    /* soukromý režim */
  }
}
export function oznameniPohled() {
  const p = el('div', 'm-panel m-oznameni');
  p.appendChild(el('h3', null, 'Oznámení'));
  const L = hlaseni(),
    J = M.stav.def.jednotky || [],
    soucet = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0),
    vycet = o =>
      J.filter(j => (o || {})[j.id] > 0)
        .map(j => o[j.id] + '× ' + j.nazev)
        .join(', ');
  if (!L.length)
    p.appendChild(el('p', 'm-ef', 'Zatím žádná oznámení. Pošli armádu na výpravu v záložce Středozem.'));
  for (const v of L) {
    const x = v.vysledek,
      r = el('div', 'm-sz-v hlaseni ' + (x.vyhra ? 'vyhra' : 'prohra')),
      kdy = new Date(v.prichod);
    r.appendChild(
      el(
        'b',
        null,
        (x.vyhra ? '⚔ Vítězství' : '✖ Porážka') + ' – útok tvých skřetů na ' + krajNazev(M.stav, v.kraj)
      )
    );
    if (!isNaN(kdy))
      r.appendChild(
        el(
          'span',
          'm-popis',
          kdy.toLocaleString('cs-CZ', {
            day: 'numeric',
            month: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        )
      );
    const zt = soucet(x.ztraty),
      kdo = vycet(x.ztraty);
    r.appendChild(el('span', 'm-popis', '💀 Padlo: ' + (zt ? zt + (kdo ? ' (' + kdo + ')' : '') : 'nikdo')));
    if (x.vyhra) {
      const c = el('div', 'm-cena');
      c.appendChild(el('span', 'm-popis', v.stav === 'zpet' ? 'Nesou domů:' : 'Přinesli:'));
      const e = Object.entries(x.korist || {}).filter(([, n]) => n > 0);
      if (!e.length) c.appendChild(el('span', 'm-popis', 'nic'));
      for (const [s, n] of e) {
        const ch = chipCena(s, n);
        ch.removeAttribute('data-sur');
        ch.querySelector('.m-ch-v').textContent = '+' + formatCislo(n);
        c.appendChild(ch);
      }
      r.appendChild(c);
    }
    p.appendChild(r);
  }
  return p;
}

