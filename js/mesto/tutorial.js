/* Město – tutoriál při úplně prvním otevření města. */
import { rpc } from '../ucet/supabase.js';
import { S } from '../zaklad/stav.js';
import { M, el } from './jadro.js';
import { vykresli } from './mesto.js';
/* ---------- tutoriál: jen při úplně prvním otevření města (uloženo na serveru) ---------- */
const TUTORIAL = [
  [
    'Vítej v Khazad-dûmu',
    'Balrog se probudil a Morie je jeho. Tohle je tvoje město – obnov ho, vybuduj armádu a podmaň si Středozem.'
  ],
  [
    'Suroviny',
    'Nahoře vidíš suroviny a kolik jich těžíš za hodinu. Doly těží, i když máš hru zavřenou. Plný sklad těžbu zastaví – vylepšuj Sklad surovin.'
  ],
  [
    'Stavby',
    'Klikni na budovu a dej Obnovit / Vylepšit. Stavby jdou do fronty a staví se jedna po druhé. Čekající stavby přeřadíš šipkami ▲▼; když zbývá poslední minuta, stavbu rovnou dokončíš.'
  ],
  [
    'Armáda',
    'V kasárnách cvičíš skřety a trolly (záložka Armáda). Kovárna zvyšuje útok, Zbrojnice snižuje ztráty.'
  ],
  [
    'Středozem',
    'V záložce Středozem posíláš armádu rabovat kraje. Po bitvě ti přijde oznámení o útoku – výhra přinese kořist, prohra jen ztráty.'
  ],
  [
    'Tržiště a runy',
    'Na Tržišti vyměníš suroviny (zpočátku 2 : 1, dostavěné 1 : 1). V Mithrilových žilách kupuješ za mithril runy – trvalá vylepšení města pro těžbu, útok a rychlost staveb. V Temné svatyni kupuješ za tokeny bič, křídla a svitky enchantu; vylepšení Balroga najdeš v Inventáři (odkaz v Trůnní síni).'
  ]
];
export function tutorialVrstva() {
  const n = M.tutorialStrana,
    [nadpis, text] = TUTORIAL[n - 1],
    poz = el('div', 'm-detail m-tut');
  const k = el('div', 'm-panel m-tut-k');
  k.appendChild(el('div', 'm-fronta-t', 'Jak hrát · ' + n + ' / ' + TUTORIAL.length));
  k.appendChild(el('h3', null, nadpis));
  k.appendChild(el('p', 'm-popis', text));
  const tl = el('div', 'm-pocet');
  const konec = () => {
    M.tutorialStrana = 0;
    if (M.stav) M.stav.tutorial = true;
    vykresli();
    if (S.acct && S.acct.pin)
      rpc('mesto_tutorial_videl', { p_nick: S.acct.nick, p_pin: S.acct.pin }).catch(() => {});
  };
  if (n > 1) {
    const z = el('button', 'm-tl', '◀ Zpět');
    z.onclick = () => {
      M.tutorialStrana--;
      vykresli();
    };
    tl.appendChild(z);
  }
  const d = el('button', 'm-tl m-stavet', n < TUTORIAL.length ? 'Další ▶' : 'Hrát!');
  d.onclick = () => {
    if (n < TUTORIAL.length) {
      M.tutorialStrana++;
      vykresli();
    } else konec();
  };
  tl.appendChild(d);
  if (n < TUTORIAL.length) {
    const p = el('button', 'm-tl', 'Přeskočit');
    p.onclick = konec;
    tl.appendChild(p);
  }
  k.appendChild(tl);
  poz.appendChild(k);
  return poz;
}

