/* Město – Tržiště (výměna surovin), Temná svatyně (zboží, svitky) a runy (enchanty města). */
import { BUILD } from '../config.js';
import { PREDMETY, blessedPocet, kupBlessed, kupPredmet, kupSvitky, svitky } from '../ucet/predmety.js';
import { SUROVINY, formatCislo } from './data.js';
import { M, el, enLvl, ikona, suroviny } from './jadro.js';
import { chyba, nacti, ukaz, vykresli } from './mesto.js';
const trhVolba = { z: 'zlato', na: 'drevo', kolik: 100 };
export function trhPanel() {
  const box = el('div', 'm-obchod'),
    tr = M.stav.trh,
    lvl = M.stav.budovy[(tr && tr.budova) || 'sin_podmanenych'] | 0;
  if (!tr) return box;
  const pop = +tr.poplatek || 2;
  box.appendChild(
    el(
      'div',
      'm-fronta-t',
      'Tržiště – směna surovin · poplatek ' +
        pop.toFixed(2).replace('.', ',') +
        ' : 1' +
        (lvl < 10 ? ' (na úrovni 10 bez poplatku)' : '')
    )
  );
  if (lvl < 1) {
    box.appendChild(el('p', 'm-popis', 'Nejdřív Tržiště postav – pak tu půjdou měnit suroviny.'));
    return box;
  }
  const sur = Object.keys(tr.hodnota),
    dostanu = () => Math.floor((trhVolba.kolik * tr.hodnota[trhVolba.z]) / tr.hodnota[trhVolba.na] / pop);
  const vyber = (klic, popis) => {
    const r = el('div', 'm-trh-r');
    r.appendChild(el('span', 'm-trh-p', popis));
    for (const s of sur) {
      const b = el('button', 'm-chip m-trh-s' + (trhVolba[klic] === s ? ' vyb' : ''));
      b.title = SUROVINY[s] + ' (hodnota ' + tr.hodnota[s] + ')';
      b.appendChild(ikona(s));
      b.onclick = () => {
        trhVolba[klic] = s;
        if (trhVolba.z === trhVolba.na) trhVolba[klic === 'z' ? 'na' : 'z'] = sur.find(x => x !== s);
        vykresli();
      };
      r.appendChild(b);
    }
    return r;
  };
  box.appendChild(vyber('z', 'Dám:'));
  box.appendChild(vyber('na', 'Dostanu:'));
  const p = el('div', 'm-pocet'),
    inp = el('input');
  inp.type = 'number';
  inp.min = '1';
  inp.value = String(trhVolba.kolik);
  const nahled = el('span', 'm-popis');
  const prepocet = () => {
    trhVolba.kolik = Math.max(1, Math.floor(+inp.value || 0));
    nahled.textContent =
      formatCislo(trhVolba.kolik) +
      ' ' +
      SUROVINY[trhVolba.z].toLowerCase() +
      ' → ' +
      formatCislo(dostanu()) +
      ' ' +
      SUROVINY[trhVolba.na].toLowerCase();
  };
  inp.oninput = prepocet;
  for (const d of [100, 1000]) {
    const b = el('button', 'm-tl', '+' + d);
    b.onclick = () => {
      inp.value = String((+inp.value || 0) + d);
      prepocet();
    };
    p.appendChild(b);
  }
  const vse = el('button', 'm-tl', 'vše');
  vse.onclick = () => {
    inp.value = String(Math.floor(suroviny()[trhVolba.z] || 0));
    prepocet();
  };
  p.prepend(inp);
  p.appendChild(vse);
  box.appendChild(p);
  prepocet();
  box.appendChild(nahled);
  const tl = el('button', 'm-tl m-stavet', '⚖ Směnit');
  tl.disabled = M.nacitam;
  tl.onclick = () => nacti('smena', trhVolba.z, { na: trhVolba.na, kolik: trhVolba.kolik });
  box.appendChild(tl);
  return box;
}

/* Vzácné zboží v Temné svatyni: legendární věci a svitky enchantu za temnou energii / tokeny (vše jde do Inventáře) */
let svitkuKoupit = 1;
export function zboziPanel() {
  const box = el('div', 'm-obchod'),
    tok = +M.stav.tokeny || 0,
    CENA_SVITKU = 5000; // tokenů za svitek (stejně jako server, inv_def)
  box.appendChild(
    el(
      'div',
      'm-fronta-t',
      'Vzácné zboží · ' + formatCislo(tok) + ' tokenů · v inventáři ' + svitky() + ' svitků'
    )
  );
  const koupe = async (f, hlaska) => {
    M.nacitam = true;
    vykresli();
    let r = null;
    try {
      r = await f();
    } catch (e) {
      r = null;
    }
    M.nacitam = false;
    if (r && r.ok) ukaz(hlaska);
    else
      ukaz(
        { malo_tokenu: 'Nemáš dost tokenů.', bez_svatyne: 'Nejdřív obnov Temnou svatyni.' }[r && r.chyba] ||
          chyba(r && r.chyba, r && r.surovina)
      );
    await nacti('stav');
  };
  for (const p of PREDMETY.filter(q => q.cena)) {
    const r = el('div', 'm-ob-r m-en-r');
    const i = el('img', 'm-en-obr');
    i.src = p.src + '?v=' + BUILD;
    i.alt = '';
    if (p.f) i.style.filter = p.f;
    r.appendChild(i);
    const t = el('div', 'm-ob-t');
    t.appendChild(el('b', null, p.n));
    t.appendChild(el('small', null, p.d + ' Přebíjení −' + Math.round(p.zk * 100) + ' %, jde enchantovat.'));
    r.appendChild(t);
    const b = el('button', 'm-tl m-stavet', formatCislo(p.cena) + ' ⚡');
    b.disabled = M.nacitam || tok < p.cena;
    b.onclick = () => koupe(() => kupPredmet(p.id), 'Koupeno: ' + p.n + ' – najdeš ho v Inventáři.');
    r.appendChild(b);
    box.appendChild(r);
  }
  const r = el('div', 'm-ob-r m-en-r');
  const i = el('img', 'm-en-obr');
  i.src = 'obrazky/spolecne/Enchant.webp?v=' + BUILD;
  i.alt = '';
  r.appendChild(i);
  const t = el('div', 'm-ob-t');
  t.appendChild(el('b', null, 'Svitek enchantu'));
  t.appendChild(
    el(
      'small',
      null,
      'Vylepší prsten, bič nebo křídla o +1 (max +11). Do +3 bez rizika, pak může věc rupnout.'
    )
  );
  const p = el('div', 'm-pocet'),
    inp = el('input');
  inp.type = 'number';
  inp.min = '1';
  inp.max = '100';
  inp.value = String(svitkuKoupit);
  inp.oninput = () => {
    svitkuKoupit = Math.max(1, Math.min(100, Math.floor(+inp.value || 1)));
    b.textContent = formatCislo(svitkuKoupit * CENA_SVITKU) + ' ⚡';
    b.disabled = M.nacitam || tok < svitkuKoupit * CENA_SVITKU;
  };
  p.appendChild(inp);
  r.appendChild(t);
  // počet kusů hned před cenou
  p.classList.add('m-pocet-cena');
  r.appendChild(p);
  const b = el('button', 'm-tl m-stavet', formatCislo(svitkuKoupit * CENA_SVITKU) + ' ⚡');
  b.disabled = M.nacitam || tok < svitkuKoupit * CENA_SVITKU;
  b.onclick = () =>
    koupe(() => kupSvitky(svitkuKoupit), 'Koupeno ' + svitkuKoupit + '× svitek enchantu – je v Inventáři.');
  r.appendChild(b);
  box.appendChild(r);
  // Blessed Enchant: 100 % úspěch, nikdy nerupne
  const CENA_BLESSED = 1000000; // stejně jako server, inv_def
  const rb = el('div', 'm-ob-r m-en-r m-blessed');
  const ib = el('img', 'm-en-obr m-blessed-obr');
  ib.src = 'obrazky/spolecne/Enchant.webp?v=' + BUILD;
  ib.alt = '';
  rb.appendChild(ib);
  const tb = el('div', 'm-ob-t');
  tb.appendChild(el('b', null, 'Blessed Enchant · máš ' + blessedPocet() + '×'));
  tb.appendChild(
    el('small', null, 'Vylepší prsten, bič nebo křídla o +1 se 100% úspěchem – věc nikdy nerupne (max +11).')
  );
  rb.appendChild(tb);
  const bb = el('button', 'm-tl m-stavet', formatCislo(CENA_BLESSED) + ' ⚡');
  bb.disabled = M.nacitam || tok < CENA_BLESSED;
  bb.onclick = () => koupe(() => kupBlessed(1), 'Koupen Blessed Enchant – je v Inventáři.');
  rb.appendChild(bb);
  box.appendChild(rb);
  return box;
}

/* Enchanty (runy) za mithril – trvalé bonusy města */
// jednoduchá grafika runy: kámen s vyrytým znakem (zatím bez vlastního obrázku)
const RUNY_ZNAK = {
  tezba: 'M12 3 L19 12 L12 21 L5 12 Z M12 7 L12 17', // krystal – hojnost
  utok: 'M12 3 L12 21 M7 8 L12 3 L17 8 M8 16 L16 16', // čepel – zkáza
  stavba: 'M6 4 L18 4 L6 20 L18 20 Z' // přesýpací hodiny – spěch
};
function runa(id, stupen) {
  const d = el('div', 'm-runa' + (stupen ? ' aktivni' : ''));
  d.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (RUNY_ZNAK[id] || RUNY_ZNAK.tezba) +
    '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  return d;
}
export function enchantPanel() {
  const box = el('div', 'm-obchod'),
    d = M.stav.enchanty_def;
  if (!d) return box;
  const mit = Math.floor(suroviny().mithril || 0);
  box.appendChild(el('div', 'm-fronta-t', 'Runy za mithril · máš ' + formatCislo(mit) + ' mithrilu'));
  for (const e of d.seznam) {
    const l = enLvl(e.id),
      max = l >= d.max,
      c = d.cena[l],
      r = el('div', 'm-ob-r m-en-r');
    r.appendChild(runa(e.id, l));
    const t = el('div', 'm-ob-t');
    t.appendChild(el('b', null, e.nazev + '  ·  +' + Math.round(e.za * 100 * l) + ' %'));
    t.appendChild(el('small', null, e.popis));
    const tec = el('span', 'm-ob-tec');
    for (let k = 0; k < d.max; k++) tec.appendChild(el('i', k < l ? 'ano' : ''));
    t.appendChild(tec);
    r.appendChild(t);
    const b = el('button', 'm-tl m-stavet', max ? 'MAX' : formatCislo(c) + ' mithrilu');
    b.disabled = M.nacitam || max || mit < c;
    b.onclick = () => nacti('enchant', e.id);
    r.appendChild(b);
    box.appendChild(r);
  }
  return box;
}

/* Trůnní síň → Inventář: město se skryje, po zavření Inventáře se vrátí (hudba města mezitím hraje dál) */
