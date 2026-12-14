/* Město – záložka Žebříček: Stíny Středozemě (body všech měst hráče). */
import { rpc } from '../ucet/supabase.js';
import { S } from '../zaklad/stav.js';
import { M, el } from './jadro.js';
import { vykresli } from './mesto.js';
/* ---------- záložka Žebříček: Stíny Středozemě (body všech měst hráče) ---------- */
let zeb = null,
  zebMsg = '',
  zebT = 0;
export async function nactiZebricek() {
  if (zeb && Date.now() - zebT < 30000) return;
  zebMsg = 'Načítám žebříček…';
  try {
    zeb = await rpc('mesto_zebricek', {});
    zebT = Date.now();
    zebMsg = zeb.length ? '' : 'Zatím tu nikdo není.';
  } catch (e) {
    zebMsg = 'Žebříček se nepodařilo načíst.';
  }
  if (S.mestoOpen && M.zalozka === 'zebricek') vykresli();
}
export function zebricekPohled() {
  const p = el('div', 'm-panel m-zeb');
  p.appendChild(el('h3', null, 'Žebříček – Stíny Středozemě'));
  p.appendChild(
    el(
      'p',
      'm-popis',
      'Body za postavené budovy ve všech městech. Plně dostavěný Khazad-dûm = 33 000 bodů; ' +
        'každé další podmaněné město body přidá.'
    )
  );
  if (zebMsg) p.appendChild(el('p', 'm-ef', zebMsg));
  if (zeb && zeb.length) {
    const t = el('table', 'm-zeb-t');
    const h = el('tr');
    for (const x of ['#', 'Hráč', 'Města', 'Body']) h.appendChild(el('th', null, x));
    t.appendChild(h);
    const ja = S.acct && String(S.acct.nick).toLowerCase();
    zeb.forEach((r, i) => {
      const tr = el('tr', String(r.nick).toLowerCase() === ja ? 'ja' : '');
      tr.appendChild(el('td', null, String(i + 1)));
      tr.appendChild(el('td', null, String(r.nick)));
      tr.appendChild(el('td', null, String(r.mest)));
      tr.appendChild(el('td', null, Number(r.body).toLocaleString('cs-CZ')));
      t.appendChild(tr);
    });
    p.appendChild(t);
  }
  return p;
}

