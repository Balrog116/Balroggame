/* Město – fronta staveb, boční panely (stavby, výcvik), detail budovy a karty budov. */
import { BUILD } from '../config.js';
import { POPIS, SUROVINY, formatCas, formatCislo, obrJednotky } from './data.js';
import { M, bodyBudovy, chipCena, def, el, jdef, produkce, suroviny, ted } from './jadro.js';
import { doInventare, nacti, vykresli } from './mesto.js';
import { enchantPanel, trhPanel, zboziPanel } from './obchody.js';
let zrusitId = null; // stavba čekající na potvrzení zrušení
// kdy (podle hodin hráče) nastane okamžik serveru: „dnes 14:32“, „zítra 03:10“, „12. 12. 08:05“
function kdy(iso) {
  const d = new Date(Date.parse(iso) - M.sOff),
    n = new Date(Date.now()),
    hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
    den = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(),
    rozdil = Math.round((den(d) - den(n)) / 86400000);
  return (rozdil <= 0 ? 'dnes' : rozdil === 1 ? 'zítra' : d.getDate() + '. ' + (d.getMonth() + 1) + '.') + ' ' + hm;
}
export function fronta() {
  const f = el('div', 'm-fronta');
  // fronta je defaultně sbalená (na telefonu je hned vidět město); klepnutí na nadpis ji rozbalí
  const hlav = el(
    'div',
    'm-fronta-t m-fr-hlava',
    (M.frontaOtv ? '▾ ' : '▸ ') + 'Fronta staveb (' + M.stav.fronta.length + '/' + M.stav.def.fronta + ')'
  );
  hlav.style.cursor = 'pointer';
  hlav.title = M.frontaOtv ? 'Skrýt frontu staveb' : 'Zobrazit frontu staveb';
  hlav.onclick = () => {
    M.frontaOtv = !M.frontaOtv;
    try {
      localStorage.setItem('balrog_fronta_otv', M.frontaOtv ? '1' : '0');
    } catch (e) {
      /* bez ukládání */
    }
    vykresli();
  };
  f.appendChild(hlav);
  if (!M.frontaOtv) return f;
  const cekaji = M.stav.fronta.filter(q => Date.parse(q.zacatek) > ted()),
    zk = M.stav.zkraceni || { ceny: [20000, 50000, 100000], podil: 0.2 };
  for (const q of M.stav.fronta) {
    const r = el('div', 'm-fronta-r m-fr-ext');
    r.dataset.konec = q.konec;
    r.dataset.zacatek = q.zacatek;
    const hl = el('div', 'm-fr-hl'),
      obr = el('span', 'm-fr-obr'),
      inf = el('div', 'm-fr-inf');
    obr.style.backgroundImage = 'url(obrazky/mesto/' + q.budova + '.webp?v=' + BUILD + ')';
    inf.appendChild(el('div', 'm-fronta-n', def(q.budova).nazev + ' → ' + q.uroven));
    inf.appendChild(el('span', 'm-cas'));
    inf.appendChild(el('div', 'm-kdy', 'Hotovo: ' + kdy(q.konec)));
    hl.append(obr, inf);
    r.appendChild(hl);
    const bar = el('span', 'm-bar');
    bar.appendChild(el('i'));
    r.appendChild(bar);
    const akce = el('div', 'm-fronta-akce');
    // zkrácení zbývajícího času o 20 % za temnou energii (3 stupně, každý dražší)
    const st = q.zkr | 0,
      zb = el('button', 'm-tl m-zkratit');
    if (st >= zk.ceny.length) {
      zb.textContent = '⚡ Zkráceno ' + st + '/' + zk.ceny.length;
      zb.disabled = true;
      zb.title = 'Víc už se zkrátit nedá';
    } else {
      zb.textContent = '⚡ −' + Math.round(zk.podil * 100) + ' % času · ' + formatCislo(zk.ceny[st]) + ' ✦';
      zb.dataset.zkrCena = zk.ceny[st];
      zb.title =
        'Zkrátí zbývající čas této stavby o ' +
        Math.round(zk.podil * 100) +
        ' % za ' +
        zk.ceny[st] +
        ' temné energie (zkrácení ' +
        (st + 1) +
        ' ze ' +
        zk.ceny.length +
        '; další stojí ' +
        (zk.ceny[st + 1] ? zk.ceny[st + 1] : 'nejde') +
        ')';
      zb.disabled = M.nacitam;
      zb.onclick = () => nacti('zkratit', q.id);
    }
    akce.appendChild(zb);
    // poslední minuta: stavbu jde rovnou dokončit (tlačítko ukazuje aktualizujCisla)
    const dok = el('button', 'm-tl m-dokoncit', '✔ Dokončit');
    dok.hidden = true;
    dok.disabled = M.nacitam;
    dok.onclick = () => nacti('dokoncit', q.id);
    akce.appendChild(dok);
    // čekající stavby jde přeřadit i před probíhající (ta se pozastaví a pak pokračuje)
    const i = cekaji.indexOf(q);
    if (i >= 0) {
      const celo = el('button', 'm-tl m-posun', '⏫'),
        nah = el('button', 'm-tl m-posun', '▲'),
        dol = el('button', 'm-tl m-posun', '▼');
      celo.title = 'Dát na první místo (rozestavěná stavba se pozastaví a pak pokračuje, kde skončila)';
      nah.title = 'Posunout dopředu';
      dol.title = 'Posunout dozadu';
      celo.disabled = M.nacitam;
      nah.disabled = M.nacitam;
      dol.disabled = M.nacitam || i === cekaji.length - 1;
      celo.onclick = () => nacti('posun', q.id, -99);
      nah.onclick = () => nacti('posun', q.id, -1);
      dol.onclick = () => nacti('posun', q.id, 1);
      akce.append(celo, nah, dol);
    }
    // zrušit stavbu (vrátí všechny suroviny); první klik se zeptá, druhý zruší
    const pozdejsi = M.stav.fronta.filter(x => x.budova === q.budova && x.uroven > q.uroven).length;
    const zr = el('button', 'm-tl m-zrusit', zrusitId === q.id ? 'Opravdu zrušit?' : '✖');
    zr.title = pozdejsi
      ? 'Zrušit stavbu i vyšší úrovně této budovy ve frontě (suroviny se vrátí)'
      : 'Zrušit stavbu (suroviny se vrátí)';
    zr.disabled = M.nacitam;
    zr.onclick = () => {
      if (zrusitId === q.id) {
        zrusitId = null;
        nacti('zrusit', q.id);
      } else {
        zrusitId = q.id;
        vykresli();
      }
    };
    akce.appendChild(zr);
    r.appendChild(akce);
    f.appendChild(r);
  }
  return f;
}

/* boční panel vlevo: stavby */
export function bocniStavby() {
  const p = el('div', 'm-bok');
  if (M.stav.fronta.length) p.appendChild(fronta());
  else {
    const f = el('div', 'm-fronta');
    f.appendChild(el('div', 'm-fronta-t', 'Fronta staveb (0/' + M.stav.def.fronta + ')'));
    f.appendChild(el('div', 'm-popis', 'Nic se nestaví. Klikni na budovu na mapě (číslo v kolečku je její úroveň) a dej Obnovit nebo Vylepšit.'));
    p.appendChild(f);
  }
  return p;
}
/* boční panel vpravo: výcvik vojáků a armáda doma */
export function bocniVycvik() {
  const p = el('div', 'm-bok'),
    f = el('div', 'm-fronta'),
    vy = M.stav.vycvik || [];
  f.appendChild(el('div', 'm-fronta-t', 'Výcvik vojáků (' + vy.length + ')'));
  if (!vy.length) f.appendChild(el('div', 'm-popis', 'Nikdo se necvičí. Vojáky cvičíš v záložce Armáda.'));
  for (const v of vy) {
    const r = el('div', 'm-fronta-r m-fr-ext');
    r.dataset.vycvik = v.id;
    const hl = el('div', 'm-fr-hl'),
      obr = el('span', 'm-fr-obr'),
      inf = el('div', 'm-fr-inf');
    obr.style.backgroundImage = 'url(' + obrJednotky(v.jednotka) + '?v=' + BUILD + ')';
    inf.appendChild(el('div', 'm-fronta-n m-vyc-n', jdef(v.jednotka).nazev));
    inf.appendChild(el('span', 'm-cas'));
    inf.appendChild(el('div', 'm-kdy', 'Hotovo: ' + kdy(v.konec)));
    hl.append(obr, inf);
    r.appendChild(hl);
    const bar = el('span', 'm-bar');
    bar.appendChild(el('i'));
    r.appendChild(bar);
    f.appendChild(r);
  }
  const tl = el('button', 'm-tl m-na-vycvik', '⚔ Rekrutovat');
  tl.onclick = () => {
    M.zalozka = 'armada';
    M.detail = null;
    vykresli();
  };
  f.appendChild(tl);
  p.appendChild(f);
  const a = el('div', 'm-fronta');
  a.appendChild(el('div', 'm-fronta-t', 'Armáda doma'));
  for (const j of M.stav.def.jednotky || []) {
    const r = el('div', 'm-fronta-r');
    r.appendChild(el('span', 'm-fronta-n', j.nazev));
    const n = el('span', 'm-cas');
    n.dataset.armada = j.id;
    r.appendChild(n);
    a.appendChild(r);
  }
  p.appendChild(a);
  return p;
}

function info(b, lvl) {
  if (b.sur) {
    const ted = lvl > 0 ? b.prod[lvl - 1] : 0,
      dal = lvl < M.stav.def.max ? b.prod[lvl] : null;
    return (
      'Těžba: ' + ted + ' ' + SUROVINY[b.sur].toLowerCase() + '/h' + (dal != null ? '  →  ' + dal + '/h' : '')
    );
  }
  const kr = M.stav.kraje;
  if (b.id === 'kasarny_skreti' || b.id === 'kasarny_jeskynni') {
    const sk = b.id === 'kasarny_skreti',
      nx = M.stav.ceny[b.id] && M.stav.ceny[b.id].uroven;
    return (
      'Výcvik o ' +
      Math.round((1 - Math.pow(0.92, Math.max(0, lvl - 1))) * 100) +
      ' % rychlejší (−8 % za úroveň)' +
      (nx ? '  ·  Odměna za další úroveň: +' + nx * (sk ? 10 : 3) + (sk ? ' skřetů' : ' trollů') : '')
    );
  }
  if (b.id === 'mucirna')
    return 'Kořist z výprav: +' + 4 * lvl + ' %' + (lvl < M.stav.def.max ? '  →  +' + 4 * (lvl + 1) + ' %' : '');
  if (kr && b.id === 'kovarna')
    return (
      'Útok armády: +' +
      Math.round(kr.kovarna_utok * 100 * lvl) +
      ' %' +
      (lvl < M.stav.def.max ? '  →  +' + Math.round(kr.kovarna_utok * 100 * (lvl + 1)) + ' %' : '')
    );
  if (kr && b.id === 'zbrojnice')
    return (
      'Ztráty v bitvách: −' +
      Math.round(kr.zbrojnice_ztraty * 100 * lvl) +
      ' %' +
      (lvl < M.stav.def.max ? '  →  −' + Math.round(kr.zbrojnice_ztraty * 100 * (lvl + 1)) + ' %' : '')
    );
  if (kr && b.id === 'valecna_sin')
    return (
      'Souběžné výpravy: ' +
      (kr.vypravy_zaklad + Math.floor(lvl / 2)) +
      (lvl < M.stav.def.max ? '  →  ' + (kr.vypravy_zaklad + Math.floor((lvl + 1) / 2)) : '')
    );
  if (b.id === 'sin_podmanenych') {
    const pop = l => (2 - (Math.min(10, Math.max(1, l)) - 1) / 9).toFixed(2).replace('.', ',');
    return (
      'Směna: ' +
      (lvl ? 'poplatek ' + pop(lvl) + ' : 1' : 'po postavení 2,00 : 1') +
      (lvl < M.stav.def.max ? '  →  ' + pop(lvl + 1) + ' : 1' : '')
    );
  }
  if (b.id === 'trunni_sin') {
    const bon = l => {
      l = Math.min(20, Math.max(1, l));
      return Math.round(l <= 10 ? (50 * (l - 1)) / 9 : 50 + (30 * (l - 10)) / 10);
    };
    return (
      'Stavby ostatních budov: −' +
      bon(lvl) +
      ' % času (na úrovni 10 −50 %, na 20 −80 %)' +
      (lvl < M.stav.def.max ? '  →  −' + bon(lvl + 1) + ' %' : '')
    );
  }
  if (b.id === 'sklad') {
    const ted = M.stav.def.sklad[Math.max(1, lvl) - 1],
      dal = lvl < M.stav.def.max ? M.stav.def.sklad[lvl] : null;
    return 'Kapacita: ' + ted + (dal != null ? '  →  ' + dal : '') + plnyZa();
  }
  return '';
}
function plnyZa() {
  // za jak dlouho se zaplní první surovina
  const s = suroviny(),
    p = produkce(M.stav.budovy),
    cap = +M.stav.kapacita;
  let min = Infinity,
    kt = '';
  for (const k of M.stav.def.suroviny)
    if (p[k] > 0 && s[k] < cap) {
      const h = (cap - s[k]) / p[k];
      if (h < min) {
        min = h;
        kt = k;
      }
    }
  const plne = M.stav.def.suroviny.filter(k => s[k] >= cap && p[k] > 0);
  if (plne.length) return '  ·  Plné: ' + plne.map(k => SUROVINY[k].toLowerCase()).join(', ');
  return min < Infinity ? '  ·  Přeteče ' + SUROVINY[kt].toLowerCase() + ' za ' + formatCas(min * 3600) : '';
}

export function karta(b, velka) {
  const lvl = M.stav.budovy[b.id] | 0,
    vf = M.stav.fronta.filter(f => f.budova === b.id).length,
    c = M.stav.ceny[b.id];
  const k = el('div', 'm-karta' + (velka ? ' velka' : '') + (lvl === 0 ? ' trosky' : ''));
  const obr = el('div', 'm-karta-obr');
  obr.style.backgroundImage = 'url(obrazky/mesto/' + b.id + '.webp?v=' + BUILD + ')';
  obr.appendChild(el('span', 'm-uroven', lvl === 0 ? 'Trosky' : 'Úroveň ' + lvl + '/' + M.stav.def.max));
  if (vf) obr.appendChild(el('span', 'm-staví', '⚒ staví se'));
  k.appendChild(obr);
  const t = el('div', 'm-karta-t');
  t.appendChild(el('h3', null, b.nazev));
  t.appendChild(el('p', 'm-popis', POPIS[b.id] || ''));
  const i = info(b, lvl);
  if (i) t.appendChild(el('p', 'm-ef', i));
  const bt = Math.round(bodyBudovy(b, lvl)),
    bd = lvl < M.stav.def.max ? Math.round(bodyBudovy(b, lvl + 1)) - bt : 0;
  t.appendChild(
    el('p', 'm-ef m-body-b', '🏆 ' + bt + ' b.' + (bd ? '  ·  další úroveň +' + bd + ' b.' : ''))
  );
  if (c) {
    const cena = el('div', 'm-cena');
    cena.dataset.cena = JSON.stringify(c.cena);
    for (const [s, v] of Object.entries(c.cena)) cena.appendChild(chipCena(s, v));
    const cas = el('span', 'm-chip m-cas-stavby', '⏳ ' + formatCas(c.cas));
    cas.title = 'Doba stavby';
    cena.appendChild(cas);
    t.appendChild(cena);
    t.appendChild(el('p', 'm-chybi'));
    const tl = el(
      'button',
      'm-tl m-stavet',
      (c.uroven === 1 ? 'Obnovit budovu' : 'Vylepšit na úroveň ' + c.uroven) + (vf ? ' (další ve frontě)' : '')
    );
    tl.disabled = M.nacitam;
    tl.onclick = () => nacti('stavet', b.id);
    t.appendChild(tl);
  } else t.appendChild(el('p', 'm-max', 'Nejvyšší úroveň'));
  if (b.id === 'trunni_sin') {
    // vylepšení Balroga se kupují v Inventáři – odkaz tam (hudba města hraje dál)
    const ob = el('button', 'm-tl m-na-vycvik', '🎒 Inventář – vylepšení a vybavení Balroga');
    ob.onclick = doInventare;
    t.appendChild(ob);
  }
  // Tržiště (směna surovin), vzácné zboží (Temná svatyně) a enchanty za mithril (Mithrilové žíly):
  // v detailu panel, na kartě tlačítko
  for (const [id, popisek, panel] of [
    ['sin_podmanenych', '⚖ Směna surovin', trhPanel],
    ['temna_svatyne', '✦ Vzácné zboží – bič, křídla, svitky', zboziPanel],
    ['dul_mithril', '✦ Runy za mithril', enchantPanel]
  ]) {
    if (b.id !== id) continue;
    if (velka) t.appendChild(panel());
    else {
      const ob = el('button', 'm-tl m-na-vycvik', popisek);
      ob.onclick = () => {
        M.detail = b.id;
        vykresli();
      };
      t.appendChild(ob);
    }
  }
  if ((M.stav.def.jednotky || []).some(j => j.budova === b.id)) {
    const v = el('button', 'm-tl m-na-vycvik', lvl > 0 ? '⚔ Výcvik jednotek' : '⚔ Výcvik (po obnovení)');
    v.disabled = lvl === 0;
    v.onclick = () => {
      M.zalozka = 'armada';
      M.detail = null;
      vykresli();
    };
    t.appendChild(v);
  }
  k.appendChild(t);
  return k;
}

/* Tržiště: směna surovin; kurz = hodnota(z) / hodnota(na) / poplatek (úroveň 1 → 2:1, úroveň 10 → 1:1) */
