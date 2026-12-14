/* Město Khazad-dûm – záložka „Středozem“: mapa krajů, vysílání výprav (rabování) a hlášení.
   Výsledek bitvy, kořist i zásoby krajů počítá server (mesto_vyslat, mesto_vyprava_bitva v supabase/mesto.sql);
   klient jen ukazuje odhad podle stejných vzorců. Dostává pomocníky z mesto.js (h = { stav, el, ikona, ... }). */

import { BUILD } from '../config.js';
import { S } from '../zaklad/stav.js';
import { KRAJE, MESTA } from './kraje.js';
import { SUROVINY, formatCas, formatCislo } from './data.js';
import { misto, obrys } from '../zaklad/mista.js';

// poloha místa v pixelech mapy 1920 × 1080 (společný zdroj s mapou světa, upravuje se editorem na klávese G)
const xy = id => {
  const [x, y] = misto(id);
  return [Math.round(x * 1920), Math.round(y * 1080)];
};

const SVG = 'http://www.w3.org/2000/svg';
let vybrany = null; // { typ: 'kraj' | 'mesto', id }
const vyber = {}; // počty jednotek k vyslání
let posun = null; // vodorovný posun mapy na telefonu

function svg(tag, attr) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attr || {})) e.setAttribute(k, v);
  return e;
}

/* ---------- výpočty (stejné jako server) ---------- */
const kd = h => h.stav.kraje;
const krajDef = (h, id) => kd(h).seznam.find(k => k.id === id);
// zásoba kraje teď: stav serveru + obnova od té doby (lineárně za obnova_h hodin)
export function zasobaTed(h, id) {
  const k = krajDef(h, id),
    z = (h.stav.kraje_zasoba || {})[id] || k.zasoba,
    hod = Math.max(0, (h.ted() - Date.parse(h.stav.cas)) / 3600000),
    out = {};
  for (const [s, max] of Object.entries(k.zasoba))
    out[s] = Math.min(max, (+z[s] || 0) + (max * hod) / kd(h).obnova_h);
  return out;
}
function sila(h, jed) {
  let s = 0;
  for (const j of h.stav.def.jednotky) s += (jed[j.id] || 0) * j.utok;
  return s * (1 + kd(h).kovarna_utok * (h.stav.budovy.kovarna | 0));
}
function nosnost(h, jed) {
  let s = 0;
  for (const j of h.stav.def.jednotky) s += (jed[j.id] || 0) * j.nosnost;
  return s * (1 + 0.04 * (h.stav.budovy.mucirna | 0)); // Mučírna
}
function cesta(h, id, jed) {
  const k = krajDef(h, id);
  let r = 0;
  for (const j of h.stav.def.jednotky) if ((jed[j.id] || 0) > 0) r = Math.max(r, j.rychlost);
  // doba cesty kraje je dána pro nejpomalejší jednotku (rychlost 22, troll); rychlejší jednotky úměrně dřív
  return Math.max(kd(h).min_cesta, Math.round((k.cesta * (r || 22)) / 22));
}
function odhad(r) {
  if (r >= 2) return ['Drtivá převaha', 'dobre'];
  if (r >= 1.2) return ['Převaha', 'dobre'];
  if (r >= 0.95) return ['Vyrovnaný boj', 'riziko'];
  if (r > 0) return ['Porážka – obránci jsou silnější', 'spatne'];
  return ['', ''];
}
const aktivni = h => (h.stav.vypravy || []).filter(v => v.stav !== 'hotovo');

/* ---------- pohled ---------- */
export function stredozemPohled(h) {
  const { el } = h;
  const box = el('div', 'm-sz');
  const levy = el('div', 'm-sz-mapa-w');
  // obal s posouváním (na telefonu na výšku je mapa ve čtverci a posouvá se do stran)
  const sc = el('div', 'm-sz-scroll');
  sc.appendChild(mapa(h));
  sc.addEventListener('scroll', () => (posun = sc.scrollLeft), { passive: true });
  requestAnimationFrame(() => {
    if (sc.scrollWidth > sc.clientWidth + 2)
      sc.scrollLeft = posun != null ? posun : (985 / 1920) * sc.scrollWidth - sc.clientWidth / 2;
  });
  levy.appendChild(sc);
  levy.appendChild(
    el(
      'p',
      'm-popis m-sz-legenda',
      'Barva kraje podle síly tvé armády doma: zelená = snadný, žlutá = vyrovnaný, červená = silnější než ty.'
    )
  );
  box.appendChild(levy);
  const pravy = el('div', 'm-sz-panel');
  if (vybrany && vybrany.typ === 'kraj') pravy.appendChild(krajPanel(h, vybrany.id));
  else if (vybrany && vybrany.typ === 'mesto') pravy.appendChild(mestoPanel(h, vybrany.id));
  else {
    const p = el('div', 'm-panel');
    p.appendChild(el('h3', null, 'Středozem'));
    p.appendChild(
      el(
        'p',
        'm-popis',
        'Vyber kraj na mapě a pošli do něj skřety a trolly. Ve vítězné bitvě uloupí suroviny, kolik unesou; ' +
          'vyrabovaný kraj se obnoví za ' +
          kd(h).obnova_h +
          ' hodin. Města hlídají mocní strážci – zaútočit na ně může jen Balrog.'
      )
    );
    pravy.appendChild(p);
  }
  pravy.appendChild(vypravyPanel(h));
  box.appendChild(pravy);
  return box;
}

function mapa(h) {
  const { el } = h;
  const m = el('div', 'm-sz-mapa');
  const im = el('img');
  im.src = 'obrazky/spolecne/mapa.jpg?v=' + BUILD;
  im.alt = 'Mapa Středozemě';
  im.draggable = false;
  m.appendChild(im);
  const s = svg('svg', { viewBox: '0 0 1920 1080', class: 'm-sz-svg' });
  const doma = h.armada(),
    silaDoma = sila(h, doma);
  const naCeste = new Set(aktivni(h).map(v => v.kraj));
  for (const k of kd(h).seznam) {
    const t = KRAJE[k.id];
    if (!t) continue;
    const r = silaDoma / k.obrana;
    const g = svg('g', {
      class:
        'm-kraj ' +
        (r >= 1.2 ? 'snadny' : r >= 0.95 ? 'vyrovnany' : 'tezky') +
        (vybrany && vybrany.typ === 'kraj' && vybrany.id === k.id ? ' vyb' : ''),
      tabindex: '0',
      role: 'button'
    });
    g.dataset.kraj = k.id;
    const t1 = svg('title');
    t1.textContent = k.nazev + ' – obrana ' + k.obrana;
    g.appendChild(t1);
    g.appendChild(
      svg('polygon', {
        points: obrys(k.id)
          .map(b => b.join(','))
          .join(' ')
      })
    );
    const nap = svg('text', { x: t.stit[0], y: t.stit[1], class: 'm-kraj-n' });
    nap.textContent = (naCeste.has(k.id) ? '⚔ ' : '') + k.nazev;
    g.appendChild(nap);
    const ob = svg('text', { x: t.stit[0], y: t.stit[1] + 30, class: 'm-kraj-o' });
    ob.textContent = '🛡 ' + formatCislo(k.obrana);
    g.appendChild(ob);
    const vyberKraj = () => {
      vybrany = { typ: 'kraj', id: k.id };
      h.vykresli();
    };
    g.addEventListener('click', vyberKraj);
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') vyberKraj();
    });
    s.appendChild(g);
  }
  // Khazad-dûm (tvoje město)
  // Khazad-dûm (tvoje město): kulatý náhled hlavního obrázku města
  const [mx, my] = xy('khazad'),
    RK = 30;
  const mor = svg('g', { class: 'm-sz-moria' });
  const ck = svg('clipPath', { id: 'm-mc-khazad' });
  ck.appendChild(svg('circle', { cx: mx, cy: my, r: RK }));
  mor.appendChild(ck);
  mor.appendChild(svg('circle', { cx: mx, cy: my, r: RK + 4 }));
  mor.appendChild(
    svg('image', {
      href: 'obrazky/mesto/mesto_pozadi.webp?v=' + BUILD,
      x: mx - RK,
      y: my - RK,
      width: 2 * RK,
      height: 2 * RK,
      preserveAspectRatio: 'xMidYMid slice',
      'clip-path': 'url(#m-mc-khazad)'
    })
  );
  const mt = svg('text', { x: mx, y: my - RK - 10 });
  mt.textContent = 'Khazad-dûm';
  mor.appendChild(mt);
  s.appendChild(mor);
  // města (zamčená – boss)
  for (const c of MESTA) {
    const g = svg('g', {
      class: 'm-sz-mesto' + (vybrany && vybrany.typ === 'mesto' && vybrany.id === c.id ? ' vyb' : ''),
      tabindex: '0',
      role: 'button'
    });
    g.dataset.mesto = c.id;
    const [cx, cy] = xy(c.id);
    const R = 26,
      clip = svg('clipPath', { id: 'm-mc-' + c.id });
    clip.appendChild(svg('circle', { cx: cx, cy: cy, r: R }));
    g.appendChild(clip);
    g.appendChild(svg('circle', { cx: cx, cy: cy, r: R + 3, class: 'm-sz-mesto-r' }));
    g.appendChild(
      svg('image', {
        href: 'obrazky/mesto/mesta/' + c.id + '.webp?v=' + BUILD,
        x: cx - R,
        y: cy - R,
        width: 2 * R,
        height: 2 * R,
        preserveAspectRatio: 'xMidYMid slice',
        'clip-path': 'url(#m-mc-' + c.id + ')'
      })
    );
    const z = svg('text', { x: cx + R - 2, y: cy + R + 2, class: 'm-sz-zamek' });
    z.textContent = '🔒';
    g.appendChild(z);
    const n = svg('text', { x: cx, y: cy + R + 30, class: 'm-sz-mesto-n' });
    n.textContent = c.nazev;
    g.appendChild(n);
    const vyberMesto = e => {
      e.stopPropagation();
      vybrany = { typ: 'mesto', id: c.id };
      h.vykresli();
    };
    g.addEventListener('click', vyberMesto);
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') vyberMesto(e);
    });
    s.appendChild(g);
  }
  m.appendChild(s);
  return m;
}

function krajPanel(h, id) {
  const { el, ikona } = h;
  const k = krajDef(h, id),
    t = KRAJE[id] || {};
  const p = el('div', 'm-panel m-sz-kraj');
  const hl = el('div', 'm-panel-h');
  hl.appendChild(el('h3', null, k.nazev));
  hl.appendChild(el('span', 'm-uroven-t', '🛡 Obrana ' + formatCislo(k.obrana)));
  p.appendChild(hl);
  if (t.popis) p.appendChild(el('p', 'm-popis', t.popis));
  const hm = MESTA.find(m => m.kraj === id);
  if (hm) {
    const b = el('button', 'm-tl m-sz-hm', '🏰 Hlavní město: ' + hm.nazev + ' 🔒');
    b.onclick = () => {
      vybrany = { typ: 'mesto', id: hm.id };
      h.vykresli();
    };
    p.appendChild(b);
  } else if (id === 'mlzne') p.appendChild(el('p', 'm-ef', '🏰 Hlavní město: Khazad-dûm – tvoje sídlo.'));
  // zásoba
  const zas = el('div', 'm-cena m-sz-zasoba');
  const z = zasobaTed(h, id);
  for (const [s, max] of Object.entries(k.zasoba)) {
    const ch = el('span', 'm-chip');
    ch.title = SUROVINY[s] + ' – v kraji / maximum';
    ch.appendChild(ikona(s));
    ch.appendChild(el('span', 'm-ch-nazev', SUROVINY[s]));
    ch.appendChild(el('b', 'm-ch-v', formatCislo(Math.floor(z[s])) + ' / ' + formatCislo(max)));
    zas.appendChild(ch);
  }
  p.appendChild(el('p', 'm-ef', 'K uloupení:'));
  p.appendChild(zas);
  // výběr jednotek
  const doma = h.armada();
  const J = h.stav.def.jednotky;
  const souhrn = el('div', 'm-sz-souhrn');
  const tl = el('button', 'm-tl m-stavet m-vyslat', 'Vyslat výpravu');
  const prepocti = () => {
    const jed = {};
    for (const j of J) jed[j.id] = Math.min(vyber[j.id] || 0, doma[j.id] || 0);
    const s = sila(h, jed),
      n = Object.values(jed).reduce((a, b) => a + b, 0);
    const [o, cls] = odhad(s / k.obrana);
    souhrn.replaceChildren();
    if (!n) {
      souhrn.appendChild(el('p', 'm-ef', 'Zvol, kolik jednotek pošleš (pole vlevo, nebo „Vše“).'));
    } else {
      const c = cesta(h, id, jed);
      souhrn.appendChild(
        el('p', 'm-ef', '⚔ Síla ' + formatCislo(Math.round(s)) + '  vs  🛡 ' + formatCislo(k.obrana))
      );
      souhrn.appendChild(el('p', 'm-sz-odhad ' + cls, o + ' (štěstí ±10 %)'));
      souhrn.appendChild(
        el(
          'p',
          'm-ef',
          '🎒 Unesou ' +
            formatCislo(nosnost(h, jed)) +
            '  ·  ⏳ tam ' +
            formatCas(c) +
            ', zpět ' +
            formatCas(c)
        )
      );
    }
    const plno = aktivni(h).length >= (h.stav.vypravy_max || 2);
    tl.disabled = !n || plno;
    tl.textContent = plno
      ? 'Všechny výpravy jsou venku (max ' + (h.stav.vypravy_max || 2) + ')'
      : 'Vyslat výpravu';
  };
  for (const j of J) {
    const r = el('div', 'm-sz-jed');
    const im = h.obrJ(j);
    r.appendChild(im);
    const tx = el('div', 'm-sz-jed-t');
    tx.appendChild(el('b', null, j.nazev));
    tx.appendChild(
      el(
        'span',
        'm-popis',
        'doma ' + formatCislo(doma[j.id] || 0) + '  ·  ⚔ útok ' + j.utok + '  ·  🎒 nosnost ' + j.nosnost
      )
    );
    r.appendChild(tx);
    const inp = el('input');
    inp.type = 'number';
    inp.min = '0';
    inp.max = String(doma[j.id] || 0);
    inp.inputMode = 'numeric';
    inp.dataset.jednotka = j.id;
    inp.value = String(Math.min(vyber[j.id] || 0, doma[j.id] || 0));
    inp.oninput = () => {
      vyber[j.id] = Math.max(0, Math.min(doma[j.id] || 0, parseInt(inp.value, 10) || 0));
      prepocti();
    };
    const mx = el('button', 'm-tl m-max', 'Vše');
    mx.onclick = () => {
      vyber[j.id] = doma[j.id] || 0;
      inp.value = String(vyber[j.id]);
      prepocti();
    };
    const pc = el('div', 'm-pocet');
    pc.append(inp, mx);
    r.appendChild(pc);
    p.appendChild(r);
  }
  p.appendChild(souhrn);
  tl.onclick = () => {
    const jed = {};
    for (const j of J) if ((vyber[j.id] || 0) > 0) jed[j.id] = Math.min(vyber[j.id], doma[j.id] || 0);
    for (const j of J) vyber[j.id] = 0;
    if (Object.values(jed).some(n => n > 0)) videoUtoku(); // armáda vyráží (pustí se hned po kliknutí – se zvukem)
    h.nacti('vyslat', id, jed);
  };
  p.appendChild(tl);
  prepocti();
  return p;
}

function mestoPanel(h, id) {
  const { el } = h;
  const c = MESTA.find(m => m.id === id);
  const p = el('div', 'm-panel m-sz-mesto-p');
  const hl = el('div', 'm-panel-h');
  hl.appendChild(el('h3', null, c.nazev));
  hl.appendChild(el('span', 'm-uroven-t', '🔒 Zamčené'));
  p.appendChild(hl);
  const im = el('img', 'm-sz-mesto-obr');
  im.src = 'obrazky/mesto/mesta/' + c.id + '.webp?v=' + BUILD;
  im.alt = c.nazev;
  p.appendChild(im);
  const k = krajDef(h, c.kraj);
  if (k) p.appendChild(el('p', 'm-ef', 'Hlavní město říše ' + k.nazev + '. ' + (c.popis || '')));
  p.appendChild(
    el(
      'p',
      'm-popis',
      'Město hlídá mocný strážce. Zaútočit na něj může jen Balrog – kdo strážce porazí, ' +
        'získá město ke stavění a jeho body se přičtou do žebříčku Stíny Středozemě.'
    )
  );
  p.appendChild(el('p', 'm-ef', '⚒ Souboj se strážcem se připravuje.'));
  return p;
}

function vypravyPanel(h) {
  const { el, ikona } = h;
  const p = el('div', 'm-panel m-sz-vypravy');
  const akt = aktivni(h);
  p.appendChild(el('h3', null, 'Výpravy (' + akt.length + '/' + (h.stav.vypravy_max || 2) + ')'));
  const nazev = id => (krajDef(h, id) || { nazev: id }).nazev;
  const jednotky = o =>
    h.stav.def.jednotky
      .filter(j => (o || {})[j.id] > 0)
      .map(j => o[j.id] + '× ' + j.nazev)
      .join(', ');
  if (!akt.length) p.appendChild(el('p', 'm-ef', 'Žádná armáda není venku.'));
  for (const v of akt.slice().sort((a, b) => Date.parse(a.navrat) - Date.parse(b.navrat))) {
    const r = el('div', 'm-sz-v');
    const tam = v.stav === 'tam';
    r.appendChild(el('b', null, (tam ? '➜ ' : '⟲ ') + nazev(v.kraj)));
    r.appendChild(el('span', 'm-popis', jednotky(tam ? v.jednotky : v.vysledek && v.vysledek.prezili)));
    const cas = el('span', 'm-sz-cas');
    cas.dataset.odpocet = tam ? v.prichod : v.navrat;
    cas.dataset.text = tam ? 'bitva za ' : 'doma za ';
    r.appendChild(cas);
    if (!tam && v.vysledek) r.appendChild(korist(h, v.vysledek.korist));
    p.appendChild(r);
  }
  const hot = (h.stav.vypravy || []).filter(v => v.stav === 'hotovo');
  if (hot.length) {
    p.appendChild(el('h4', null, 'Hlášení'));
    for (const v of hot) {
      const x = v.vysledek || {};
      const r = el('div', 'm-sz-v hlaseni ' + (x.vyhra ? 'vyhra' : 'prohra'));
      r.appendChild(el('b', null, (x.vyhra ? '✔ Vítězství – ' : '✖ Porážka – ') + nazev(v.kraj)));
      r.appendChild(
        el('span', 'm-popis', '⚔ ' + formatCislo(x.sila || 0) + ' vs 🛡 ' + formatCislo(x.obrana || 0))
      );
      const zt = jednotky(x.ztraty);
      r.appendChild(el('span', 'm-popis', 'Padli: ' + (zt || 'nikdo')));
      if (x.vyhra) r.appendChild(korist(h, x.korist));
      p.appendChild(r);
    }
  }
  return p;

  function korist(h2, k) {
    const c = el('div', 'm-cena');
    const e = Object.entries(k || {}).filter(([, n]) => n > 0);
    if (!e.length) c.appendChild(el('span', 'm-popis', 'bez kořisti'));
    for (const [s, n] of e) {
      const ch = el('span', 'm-chip');
      ch.title = SUROVINY[s];
      ch.appendChild(ikona(s));
      ch.appendChild(el('span', null, '+' + formatCislo(n)));
      c.appendChild(ch);
    }
    return c;
  }
}

/* každou sekundu: odpočty výprav */
export function aktualizujVypravy(h, koren) {
  for (const e of koren.querySelectorAll('[data-odpocet]'))
    e.textContent = e.dataset.text + formatCas(Math.max(0, (Date.parse(e.dataset.odpocet) - h.ted()) / 1000));
}
// je potřeba nový dotaz na server? (výprava dorazila do kraje nebo domů)
export function vypravaDobehla(h) {
  const t = h.ted();
  return (h.stav.vypravy || []).some(
    v => (v.stav === 'tam' && Date.parse(v.prichod) <= t) || (v.stav === 'zpet' && Date.parse(v.navrat) <= t)
  );
}
export function vypravyVen(h) {
  // jednotky, které jsou teď mimo město
  const o = {};
  for (const v of aktivni(h)) {
    const j = v.stav === 'tam' ? v.jednotky : (v.vysledek && v.vysledek.prezili) || {};
    for (const [k, n] of Object.entries(j)) o[k] = (o[k] || 0) + n;
  }
  return o;
}

/* krátké video při vyslání výpravy (videa/spolecne/dupkaj.mp4) přes celou obrazovku, zvuk na 100 %;
   hudba města se mezitím ztiší (S.mestoVideo, js/zaklad/hudba.js). Klik nebo Esc video přeskočí. */
let utokUrl = ''; // video stažené předem (blob), ať se při vyslání nesekne na stahování
function predNactiUtok() {
  if (utokUrl) return;
  fetch('videa/spolecne/dupkaj.mp4')
    .then(r => (r.ok ? r.blob() : Promise.reject(new Error('http'))))
    .then(b => (utokUrl = URL.createObjectURL(b)))
    .catch(() => {});
}
setTimeout(predNactiUtok, 6000);
function videoUtoku() {
  if (S.mestoVideo) return;
  predNactiUtok();
  const v = document.createElement('video');
  v.preload = 'auto';
  v.src = utokUrl || 'videa/spolecne/dupkaj.mp4';
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.volume = 1;
  v.muted = !!S.muted;
  v.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:2000;cursor:pointer';
  let hlidac = 0;
  const konec = () => {
    clearInterval(hlidac);
    if (!S.mestoVideo) return;
    S.mestoVideo = false;
    v.pause();
    v.remove();
  };
  // pojistka: video, které se zasekne (stahování, chyba přehrávače), se po pár sekundách samo zavře
  let posl = -1,
    stoji = 0;
  hlidac = setInterval(() => {
    if (v.currentTime === posl) stoji++;
    else stoji = 0;
    posl = v.currentTime;
    if (stoji >= 4 || (v.ended && S.mestoVideo)) konec();
  }, 1000);
  v.onended = konec;
  v.onerror = konec;
  v.onclick = konec;
  S.mestoVideoStop = konec; // klávesy (Esc / mezerník / Enter) obsluhuje město – mesto.js
  document.body.appendChild(v);
  S.mestoVideo = true;
  const p = v.play();
  if (p && p.catch)
    p.catch(() => {
      // prohlížeč nepustil zvuk → aspoň bez zvuku
      v.muted = true;
      const q = v.play();
      if (q && q.catch) q.catch(konec);
    });
}
