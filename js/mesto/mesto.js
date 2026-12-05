/* Město Khazad-dûm – obrazovka města (HTML vrstva nad herním plátnem).
 *
 * Zdroj pravdy je server (RPC mesto_stav / mesto_stavet). Klient jen zobrazuje: suroviny si mezi
 * dotazy sám dopočítává podle produkce za hodinu (strop = kapacita skladu) a odpočítává časovače.
 * Když časovač stavby doběhne, zeptá se serveru znovu. Čas se řídí hodinami serveru (posun S_OFF).
 *
 * Dva pohledy (přepínač vpravo nahoře): obraz města s klikatelnými budovami a karty budov pod sebou.
 */
import { S } from '../zaklad/stav.js';
import { BUILD } from '../config.js';
import { rpc } from '../ucet/supabase.js';
import { POPIS, POZICE, SUROVINY, formatCas, formatCislo, ikonaSvg } from './data.js';
import { worldOpen } from '../zaklad/mapa-sveta.js';

let koren = null, // kořenový prvek vrstvy
  stav = null, // poslední odpověď serveru
  sOff = 0, // posun hodin: čas serveru − čas klienta (ms)
  tik = 0,
  nacitam = false,
  zprava = '',
  zpravaT = 0,
  detail = null; // id budovy otevřené v detailu (pohled obraz)

const ULOZ_POHLED = 'balrog_mesto_pohled';
let pohled =
  localStorage.getItem(ULOZ_POHLED) || (matchMedia('(pointer:coarse)').matches ? 'karty' : 'obraz');
S.mestoOpen = false;

/* ---------- pomocníci DOM (žádné vkládání cizího HTML) ---------- */
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const ikonyPng = {};
function ikona(id) {
  const s = el('span', 'm-ik');
  if (ikonyPng[id]) {
    const i = el('img');
    i.src = ikonyPng[id];
    i.alt = '';
    s.appendChild(i);
  } else s.innerHTML = ikonaSvg(id); // jen naše statické SVG z data.js
  return s;
}
function zkusPng() {
  for (const id of Object.keys(SUROVINY)) {
    const i = new Image();
    i.onload = () => {
      ikonyPng[id] = i.src;
    };
    i.src = 'obrazky/mesto/ikony/' + id + '.png?v=' + BUILD;
  }
}

/* ---------- výpočty (stejné vzorce jako server) ---------- */
const ted = () => Date.now() + sOff;
function produkce(budovy) {
  const p = {};
  for (const b of stav.def.budovy) {
    const l = budovy[b.id] | 0;
    if (b.sur && l > 0) p[b.sur] = (p[b.sur] || 0) + b.prod[l - 1];
  }
  return p;
}
function suroviny() {
  // dopočet od posledního stavu serveru do teď (pozor: dokončené stavby mezitím řeší nový dotaz)
  const h = Math.max(0, (ted() - Date.parse(stav.cas)) / 3600000),
    p = produkce(stav.budovy),
    cap = +stav.kapacita,
    out = {};
  for (const s of stav.def.suroviny) {
    const c = +stav.suroviny[s] || 0;
    out[s] = Math.max(c, Math.min(cap, c + (p[s] || 0) * h));
  }
  return out;
}
const def = id => stav.def.budovy.find(b => b.id === id);

/* ---------- server ---------- */
async function nacti(akce, budova) {
  if (!S.acct || !S.acct.pin) {
    zprava = 'Pro město se musíš přihlásit (nick + PIN).';
    vykresli();
    return;
  }
  nacitam = true;
  try {
    const t0 = Date.now();
    const r =
      akce === 'stavet'
        ? await rpc('mesto_stavet', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_budova: budova })
        : await rpc('mesto_stav', { p_nick: S.acct.nick, p_pin: S.acct.pin });
    if (r && r.ok) {
      stav = r;
      sOff = Date.parse(r.cas) - (t0 + Date.now()) / 2;
      if (akce === 'stavet') ukaz('Stavba zařazena: ' + def(budova).nazev);
    } else ukaz(chyba(r && r.chyba, r && r.surovina));
  } catch (e) {
    ukaz('Nepodařilo se spojit se serverem. Zkus to znovu.');
  }
  nacitam = false;
  vykresli();
}
function chyba(c, s) {
  return (
    {
      pin_spatny: 'Přihlášení neplatí – přihlas se znovu.',
      bez_prstenu: 'Město odemkne Durinův prsten – poraz Durina v Khazad-dûmu.',
      fronta_plna: 'Fronta staveb je plná (max ' + ((stav && stav.def.fronta) || 2) + ').',
      max_uroven: 'Budova má nejvyšší úroveň.',
      malo_surovin: 'Nedostatek suroviny: ' + (SUROVINY[s] || s) + '.',
      neznama_budova: 'Neznámá budova.'
    }[c] || 'Něco se nepovedlo.'
  );
}
function ukaz(t) {
  zprava = t;
  zpravaT = Date.now() + 4000;
}

/* ---------- otevření / zavření ---------- */
export function mestoOpen() {
  if (!koren) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'css/mesto.css?v=' + BUILD;
    document.head.appendChild(l);
    koren = el('div');
    koren.id = 'mesto';
    document.body.appendChild(koren);
    zkusPng();
  }
  S.mestoOpen = true;
  koren.hidden = false;
  detail = null;
  zprava = '';
  vykresli();
  nacti('stav');
  clearInterval(tik);
  tik = setInterval(obnov, 1000);
}
export function mestoClose() {
  S.mestoOpen = false;
  clearInterval(tik);
  if (koren) koren.hidden = true;
}
// klávesy nesmí ovládat hru pod městem; Esc zavře detail, pak město
addEventListener(
  'keydown',
  e => {
    if (!S.mestoOpen) return;
    e.stopImmediatePropagation();
    if (e.code !== 'Escape' || e.repeat) return;
    if (detail) {
      detail = null;
      vykresli();
    } else mestoClose();
  },
  true
);

/* každou sekundu: počítadla, časovače; doběhlá stavba → nový dotaz na server */
function obnov() {
  if (!S.mestoOpen || !stav) return;
  if (!nacitam && stav.fronta.some(f => Date.parse(f.konec) <= ted())) {
    nacti('stav');
    return;
  }
  if (zprava && zpravaT && Date.now() > zpravaT) {
    zprava = '';
    zpravaT = 0;
    vykresli();
    return;
  }
  aktualizujCisla();
}

/* ---------- vykreslení ---------- */
function vykresli() {
  if (!koren) return;
  koren.replaceChildren();
  // horní lišta: název, suroviny, přepínač pohledu, zavřít (na mobilu suroviny pod nimi, na PC v jednom řádku)
  const horni = el('div', 'm-horni');
  horni.appendChild(el('span', 'm-nazev', 'Khazad-dûm'));
  horni.appendChild(el('div', 'm-suroviny'));
  const prep = el('button', 'm-tl m-prepinac', pohled === 'obraz' ? '▦ Karty' : '▣ Obraz města');
  prep.onclick = () => {
    pohled = pohled === 'obraz' ? 'karty' : 'obraz';
    localStorage.setItem(ULOZ_POHLED, pohled);
    detail = null;
    vykresli();
  };
  const zavri = el('button', 'm-tl m-zavri', '✕');
  zavri.title = 'Zavřít město (Esc)';
  zavri.onclick = mestoClose;
  horni.append(prep, zavri);
  koren.appendChild(horni);

  const obsah = el('div', 'm-obsah');
  koren.appendChild(obsah);
  if (!stav) {
    obsah.appendChild(el('div', 'm-info', zprava || 'Načítám město…'));
  } else {
    if (stav.fronta.length) obsah.appendChild(fronta());
    if (pohled === 'obraz') obsah.appendChild(obraz());
    else {
      const g = el('div', 'm-karty');
      for (const b of stav.def.budovy) g.appendChild(karta(b));
      obsah.appendChild(g);
    }
  }
  if (zprava && stav) koren.appendChild(el('div', 'm-zprava', zprava));
  if (detail && stav) {
    const pozadi = el('div', 'm-detail');
    pozadi.onclick = e => {
      if (e.target === pozadi) {
        detail = null;
        vykresli();
      }
    };
    pozadi.appendChild(karta(def(detail), true));
    koren.appendChild(pozadi);
  }
  koren.appendChild(navigace());
  aktualizujCisla();
}

function navigace() {
  const n = el('nav', 'm-nav');
  const polozky = [
    ['Město', () => {}, true],
    ['Armáda', () => ukaz('Armáda přijde v dalším kroku.') || vykresli(), false],
    [
      'Mapa světa',
      () => {
        mestoClose();
        worldOpen();
        S.mapLvl = 1;
      },
      false
    ]
  ];
  for (const [t, f, akt] of polozky) {
    const b = el('button', 'm-nav-tl' + (akt ? ' akt' : ''), t);
    b.onclick = f;
    n.appendChild(b);
  }
  return n;
}

function aktualizujCisla() {
  if (!stav || !koren) return;
  const box = koren.querySelector('.m-suroviny');
  if (!box) return;
  const s = suroviny(),
    p = produkce(stav.budovy),
    cap = +stav.kapacita;
  box.replaceChildren();
  for (const id of [...stav.def.suroviny, 'tokeny']) {
    const c = el('div', 'm-sur');
    const v = id === 'tokeny' ? +stav.tokeny || 0 : s[id];
    if (id !== 'tokeny' && v >= cap) c.classList.add('plny');
    c.title = SUROVINY[id] + (id === 'tokeny' ? '' : ' – ' + (p[id] || 0) + '/h, sklad ' + cap);
    c.appendChild(ikona(id));
    const t = el('span', 'm-sur-t');
    t.appendChild(el('b', null, formatCislo(v)));
    if (id !== 'tokeny')
      t.appendChild(el('small', null, (p[id] ? '+' + p[id] + '/h' : '—') + (v >= cap ? ' · plný' : '')));
    c.appendChild(t);
    box.appendChild(c);
  }
  // časovače fronty
  for (const e of koren.querySelectorAll('[data-konec]')) {
    const k = Date.parse(e.dataset.konec),
      z = Date.parse(e.dataset.zacatek);
    const zbyva = (k - ted()) / 1000;
    const tx = e.querySelector('.m-cas');
    if (tx)
      tx.textContent =
        ted() < z ? 'čeká · ' + formatCas((k - z) / 1000) : zbyva > 0 ? formatCas(zbyva) : 'hotovo…';
    const bar = e.querySelector('.m-bar i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, ((ted() - z) / (k - z)) * 100)) + '%';
  }
  // dostupnost tlačítek podle aktuálních surovin
  for (const e of koren.querySelectorAll('[data-cena]')) {
    const c = JSON.parse(e.dataset.cena);
    for (const [k, v] of Object.entries(c)) {
      const chip = e.querySelector('[data-sur="' + k + '"]');
      if (chip) chip.classList.toggle('malo', s[k] < v);
    }
  }
}

function fronta() {
  const f = el('div', 'm-fronta');
  f.appendChild(
    el('div', 'm-fronta-t', 'Probíhající stavby (' + stav.fronta.length + '/' + stav.def.fronta + ')')
  );
  for (const q of stav.fronta) {
    const r = el('div', 'm-fronta-r');
    r.dataset.konec = q.konec;
    r.dataset.zacatek = q.zacatek;
    r.appendChild(el('span', 'm-fronta-n', def(q.budova).nazev + ' → ' + q.uroven));
    r.appendChild(el('span', 'm-cas'));
    const bar = el('span', 'm-bar');
    bar.appendChild(el('i'));
    r.appendChild(bar);
    f.appendChild(r);
  }
  return f;
}

function info(b, lvl) {
  if (b.sur) {
    const ted = lvl > 0 ? b.prod[lvl - 1] : 0,
      dal = lvl < stav.def.max ? b.prod[lvl] : null;
    return (
      'Těžba: ' + ted + ' ' + SUROVINY[b.sur].toLowerCase() + '/h' + (dal != null ? '  →  ' + dal + '/h' : '')
    );
  }
  if (b.id === 'sklad') {
    const ted = stav.def.sklad[Math.max(1, lvl) - 1],
      dal = lvl < stav.def.max ? stav.def.sklad[lvl] : null;
    return 'Kapacita: ' + ted + (dal != null ? '  →  ' + dal : '') + plnyZa();
  }
  return '';
}
function plnyZa() {
  // za jak dlouho se zaplní první surovina
  const s = suroviny(),
    p = produkce(stav.budovy),
    cap = +stav.kapacita;
  let min = Infinity,
    kt = '';
  for (const k of stav.def.suroviny)
    if (p[k] > 0 && s[k] < cap) {
      const h = (cap - s[k]) / p[k];
      if (h < min) {
        min = h;
        kt = k;
      }
    }
  const plne = stav.def.suroviny.filter(k => s[k] >= cap && p[k] > 0);
  if (plne.length) return '  ·  Plné: ' + plne.map(k => SUROVINY[k].toLowerCase()).join(', ');
  return min < Infinity ? '  ·  Přeteče ' + SUROVINY[kt].toLowerCase() + ' za ' + formatCas(min * 3600) : '';
}

function karta(b, velka) {
  const lvl = stav.budovy[b.id] | 0,
    vf = stav.fronta.filter(f => f.budova === b.id).length,
    c = stav.ceny[b.id];
  const k = el('div', 'm-karta' + (velka ? ' velka' : '') + (lvl === 0 ? ' trosky' : ''));
  const obr = el('div', 'm-karta-obr');
  obr.style.backgroundImage = 'url(obrazky/mesto/' + b.id + '.webp?v=' + BUILD + ')';
  obr.appendChild(el('span', 'm-uroven', lvl === 0 ? 'Trosky' : 'Úroveň ' + lvl + '/' + stav.def.max));
  if (vf) obr.appendChild(el('span', 'm-staví', '⚒ staví se'));
  k.appendChild(obr);
  const t = el('div', 'm-karta-t');
  t.appendChild(el('h3', null, b.nazev));
  t.appendChild(el('p', 'm-popis', POPIS[b.id] || ''));
  const i = info(b, lvl);
  if (i) t.appendChild(el('p', 'm-ef', i));
  if (c) {
    const cena = el('div', 'm-cena');
    cena.dataset.cena = JSON.stringify(c.cena);
    for (const [s, v] of Object.entries(c.cena)) {
      const ch = el('span', 'm-chip');
      ch.dataset.sur = s;
      ch.title = SUROVINY[s];
      ch.appendChild(ikona(s));
      ch.appendChild(el('span', null, formatCislo(v)));
      cena.appendChild(ch);
    }
    const cas = el('span', 'm-chip m-cas-stavby', '⏳ ' + formatCas(c.cas));
    cena.appendChild(cas);
    t.appendChild(cena);
    const tl = el(
      'button',
      'm-tl m-stavet',
      (c.uroven === 1 ? 'Obnovit' : 'Vylepšit na ' + c.uroven) + (vf ? ' (další ve frontě)' : '')
    );
    tl.disabled = nacitam;
    tl.onclick = () => nacti('stavet', b.id);
    t.appendChild(tl);
  } else t.appendChild(el('p', 'm-max', 'Nejvyšší úroveň'));
  k.appendChild(t);
  return k;
}

function obraz() {
  const o = el('div', 'm-obraz' + (stav.fronta.length ? ' s-frontou' : ''));
  const url = 'url(obrazky/mesto/mesto_pozadi.webp?v=' + BUILD + ')';
  const zadni = el('div', 'm-obraz-pozadi'); // rozmazaná kopie přes celou obrazovku (vyplní boky na širokém displeji)
  zadni.style.backgroundImage = url;
  o.appendChild(zadni);
  const plocha = el('div', 'm-plocha');
  plocha.style.backgroundImage = url;
  for (const b of stav.def.budovy) {
    const p = POZICE[b.id];
    if (!p) continue;
    const lvl = stav.budovy[b.id] | 0;
    const h = el('button', 'm-hot' + (lvl === 0 ? ' trosky' : ''));
    h.style.left = p[0] + '%';
    h.style.top = p[1] + '%';
    h.appendChild(el('b', null, lvl === 0 ? '·' : String(lvl)));
    h.appendChild(el('span', null, b.nazev));
    if (stav.fronta.some(f => f.budova === b.id)) h.classList.add('stavi');
    h.onclick = () => {
      detail = b.id;
      vykresli();
    };
    plocha.appendChild(h);
  }
  o.style.setProperty('--n', String(stav.fronta.length + 1));
  o.appendChild(plocha);
  return o;
}
