/* Město – záložka Armáda: přehled jednotek a výcvik v kasárnách. */
import { BUILD } from '../config.js';
import { JEDNOTKA_TOKENY, formatCas, formatCislo, obrJednotky } from './data.js';
import { M, armada, cas1, chipCena, def, el, jdef, maxPocet, platba, pocty } from './jadro.js';
import { aktualizujCisla, nacti, pom, vykresli } from './mesto.js';
import { vypravyVen } from './vypravy.js';
/* ---------- záložka Armáda: přehled jednotek a výcvik v kasárnách ---------- */
export function obrJ(j) {
  const i = el('img', 'm-j-obr');
  i.alt = j.nazev;
  i.src = obrJednotky(j.id) + '?v=' + BUILD;
  i.onerror = () => {
    if (!i.dataset.z) {
      i.dataset.z = 1;
      i.src = 'obrazky/moria/' + j.id + '.png?v=' + BUILD;
    }
  };
  return i;
}
function staty(j) {
  const p = el('div', 'm-staty');
  for (const [ik, nm, v, tip] of [
    ['⚔', 'útok', j.utok, 'Útok – síla na výpravách'],
    ['🛡', 'obrana', j.obrana, 'Obrana jednotky'],
    ['❤', 'životy', j.zivoty, 'Životy jednotky'],
    ['🐾', 'min/pole', j.rychlost, 'Rychlost: minut na jedno pole cesty (méně = rychlejší)'],
    ['🎒', 'nosnost', j.nosnost, 'Kolik kořisti jedna jednotka unese']
  ]) {
    const s = el('span', null, ik + ' ' + v + ' ' + nm);
    s.title = tip;
    p.appendChild(s);
  }
  return p;
}
export function armadaPohled() {
  const box = el('div', 'm-armada');
  const J = M.stav.def.jednotky || [];
  // přehled armády
  const sum = el('div', 'm-panel');
  sum.appendChild(el('h3', null, 'Tvoje armáda'));
  const g = el('div', 'm-arm-g');
  const a = armada();
  for (const j of J) {
    const c = el('div', 'm-arm-j');
    c.appendChild(obrJ(j));
    const t = el('div');
    t.appendChild(el('b', null, j.nazev));
    const n = el('span', 'm-arm-pocet');
    n.dataset.armada = j.id;
    n.textContent = formatCislo(a[j.id] || 0);
    t.appendChild(n);
    c.appendChild(t);
    g.appendChild(c);
  }
  sum.appendChild(g);
  let ut = 0,
    ob = 0,
    nos = 0;
  for (const j of J) {
    ut += (a[j.id] || 0) * j.utok;
    ob += (a[j.id] || 0) * j.obrana;
    nos += (a[j.id] || 0) * j.nosnost;
  }
  sum.appendChild(
    el(
      'p',
      'm-ef',
      'Celkem: ⚔ ' + formatCislo(ut) + '  ·  🛡 ' + formatCislo(ob) + '  ·  🎒 ' + formatCislo(nos)
    )
  );
  const ven = vypravyVen(pom()),
    venT = J.filter(j => ven[j.id] > 0)
      .map(j => ven[j.id] + '× ' + j.nazev)
      .join(', ');
  if (venT) sum.appendChild(el('p', 'm-ef', 'Na výpravách: ' + venT));
  sum.appendChild(
    el(
      'p',
      'm-popis',
      'Jak na to: 1) obnov kasárny ve městě, 2) níže zvol počet jednotek a dej Cvičit (cvičí se i při zavřené hře), 3) hotovou armádu pošli rabovat do krajů v záložce Středozem.'
    )
  );
  box.appendChild(sum);
  // kasárny
  const budovy = [...new Set(J.map(j => j.budova))];
  for (const bid of budovy) {
    const b = def(bid),
      lvl = M.stav.budovy[bid] | 0;
    const p = el('div', 'm-panel');
    const h = el('div', 'm-panel-h');
    h.appendChild(el('h3', null, b.nazev));
    h.appendChild(el('span', 'm-uroven-t', lvl ? 'Úroveň ' + lvl : 'Trosky'));
    p.appendChild(h);
    const fr = (M.stav.vycvik || []).filter(v => v.budova === bid);
    for (const v of fr) {
      const r = el('div', 'm-fronta-r');
      r.dataset.vycvik = v.id;
      r.appendChild(el('span', 'm-fronta-n m-vyc-n', jdef(v.jednotka).nazev));
      r.appendChild(el('span', 'm-cas'));
      const bar = el('span', 'm-bar');
      bar.appendChild(el('i'));
      r.appendChild(bar);
      p.appendChild(r);
    }
    for (const j of J.filter(j => j.budova === bid)) p.appendChild(formular(j, lvl, fr.length));
    box.appendChild(p);
  }
  return box;
}
function formular(j, lvl, nFronta) {
  const f = el('div', 'm-jed');
  f.appendChild(obrJ(j));
  const t = el('div', 'm-jed-t');
  t.appendChild(el('b', null, j.nazev));
  t.appendChild(el('p', 'm-popis', j.popis || ''));
  t.appendChild(staty(j));
  if (lvl < j.min) {
    t.appendChild(el('p', 'm-ef', 'Nejdřív obnov ' + def(j.budova).nazev.toLowerCase() + ' ve městě.'));
    f.appendChild(t);
    return f;
  }
  const cena = el('div', 'm-cena');
  cena.dataset.cena = JSON.stringify(j.cena);
  // způsob platby: suroviny, nebo temná energie (tokeny)
  const tokCena = JEDNOTKA_TOKENY[j.id],
    platitTok = !!tokCena && platba[j.id] === 'tokeny';
  if (tokCena) {
    const pl = el('div', 'm-platba');
    pl.appendChild(el('span', 'm-ef', 'Platit:'));
    for (const [id, text] of [
      ['suroviny', 'Surovinami'],
      ['tokeny', '⚡ Temnou energií (' + formatCislo(tokCena) + ' / kus)']
    ]) {
      const b = el('button', 'm-tl m-platba-tl' + ((platitTok ? 'tokeny' : 'suroviny') === id ? ' akt' : ''), text);
      b.onclick = () => {
        platba[j.id] = id;
        vykresli();
      };
      pl.appendChild(b);
    }
    t.appendChild(pl);
  }
  t.appendChild(el('p', 'm-ef', 'Cena (za zvolený počet):'));
  if (platitTok) cena.appendChild(chipCena('tokeny', tokCena));
  else for (const [s, v] of Object.entries(j.cena)) cena.appendChild(chipCena(s, v));
  const casCh = el('span', 'm-chip m-cas-stavby');
  casCh.title = 'Doba výcviku';
  cena.appendChild(casCh);
  t.appendChild(cena);
  t.appendChild(el('p', 'm-chybi'));
  // výběr počtu
  const r = el('div', 'm-pocet');
  const vstup = el('input');
  vstup.type = 'number';
  vstup.min = '1';
  vstup.max = String(M.stav.def.vycvik_max || 500);
  vstup.inputMode = 'numeric';
  vstup.value = String(pocty[j.id] || 1);
  const tl = el('button', 'm-tl m-stavet');
  const nastav = n => {
    n = Math.max(1, Math.min(M.stav.def.vycvik_max || 500, n | 0));
    pocty[j.id] = n;
    vstup.value = String(n);
    tl.textContent = 'Cvičit ' + n + '× · ' + formatCas(cas1(j) * n);
    // náklady a čas se přepočítají na zvolený počet (dostupnost surovin se hlídá podle celkové ceny)
    const celkem = {};
    for (const [k, v] of Object.entries(platitTok ? { tokeny: tokCena } : j.cena)) {
      celkem[k] = v * n;
      const sp = cena.querySelector('[data-sur="' + k + '"] .m-ch-v');
      if (sp) sp.textContent = formatCislo(v * n);
    }
    cena.dataset.cena = JSON.stringify(celkem);
    casCh.textContent =
      '⏳ ' +
      (n > 1
        ? formatCas(cas1(j) * n) + ' (' + formatCas(cas1(j)) + ' / kus)'
        : formatCas(cas1(j)) + ' / kus');
    if (cena.isConnected) aktualizujCisla();
  };
  vstup.oninput = () => nastav(+vstup.value || 1);
  const minus = el('button', 'm-tl', '−');
  minus.onclick = () => nastav((pocty[j.id] || 1) - 1);
  const plus = el('button', 'm-tl', '+');
  plus.onclick = () => nastav((pocty[j.id] || 1) + 1);
  const deset = el('button', 'm-tl', '10');
  deset.onclick = () => nastav(10);
  const mx = el('button', 'm-tl');
  mx.dataset.maxj = j.id;
  mx.textContent = 'max ' + maxPocet(j);
  mx.onclick = () => nastav(maxPocet(j) || 1);
  r.append(minus, vstup, plus, deset, mx);
  t.appendChild(r);
  nastav(pocty[j.id] || 1);
  tl.disabled = M.nacitam || nFronta >= (M.stav.def.vycvik_fronta || 2);
  if (nFronta >= (M.stav.def.vycvik_fronta || 2)) {
    tl.textContent = 'Fronta výcviku je plná (počkej, až se něco dokončí)';
    tl.dataset.zamek = '1';
  }
  tl.onclick = () => nacti('cvicit', j.id, pocty[j.id] || 1, platitTok ? 'tokeny' : 'suroviny');
  t.appendChild(tl);
  f.appendChild(t);
  return f;
}

