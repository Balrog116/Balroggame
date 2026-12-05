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
import { UPG, buyUpg, upCost, upLvl } from '../ucet/obchod.js';
import { POPIS, POZICE, SUROVINY, formatCas, formatCislo, ikonaSvg, obrJednotky } from './data.js';
import { worldOpen } from '../zaklad/mapa-sveta.js';
import { aktualizujVypravy, stredozemPohled, vypravaDobehla, vypravyVen } from './vypravy.js';

// pomocníci pro záložku Středozem (vypravy.js)
const pom = () => ({ stav, el, ikona, ted, armada, nacti, vykresli, obrJ });

let koren = null, // kořenový prvek vrstvy
  stav = null, // poslední odpověď serveru
  sOff = 0, // posun hodin: čas serveru − čas klienta (ms)
  tik = 0,
  nacitam = false,
  zprava = '',
  zpravaT = 0,
  detail = null, // id budovy otevřené v detailu (pohled obraz)
  zalozka = 'mesto'; // 'mesto' | 'armada' (spodní navigace)
const pocty = {}; // zvolený počet jednotek k výcviku
let posunObrazu = null; // vodorovný posun obrazu města na telefonu na výšku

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
// body budovy na úrovni l (stejný výpočet jako server: podíl nákladů na celém městě × 33 000)
function naklad(b, l) {
  let s = 0;
  for (const v of Object.values(b.cena)) s += Math.round((v * Math.pow(stav.def.narust, l - 1)) / 5) * 5;
  return s;
}
function bodyBudovy(b, lvl) {
  if (!stav.naklad_celkem) return 0;
  let s = 0;
  for (let l = 1; l <= lvl; l++) s += naklad(b, l);
  return ((stav.body_max || 33000) * s) / stav.naklad_celkem;
}
const jdef = id => (stav.def.jednotky || []).find(j => j.id === id);
// armáda teď: stav serveru + jednotky, které mezitím dokončil výcvik (přibývají po jedné)
function armada() {
  const a = { ...(stav.armada || {}) };
  for (const v of stav.vycvik || []) {
    const z = Date.parse(v.zacatek),
      hot = Math.max(0, Math.min(v.pocet, Math.floor((ted() - z) / 1000 / v.cas1)));
    if (hot > v.hotovo) a[v.jednotka] = (a[v.jednotka] || 0) + hot - v.hotovo;
  }
  return a;
}
const cas1 = j => Math.max(1, Math.round(j.cas * Math.pow(0.92, (stav.budovy[j.budova] | 0) - 1)));
function maxPocet(j) {
  const s = suroviny();
  let m = stav.def.vycvik_max || 500;
  for (const [k, v] of Object.entries(j.cena)) m = Math.min(m, Math.floor((s[k] || 0) / v));
  return Math.max(0, m);
}

/* ---------- server ---------- */
let pozadavek = 0;
async function nacti(akce, budova, pocet) {
  if (!S.acct || !S.acct.pin) {
    zprava = 'Pro město se musíš přihlásit (nick + PIN).';
    vykresli();
    return;
  }
  nacitam = true;
  const poradi = ++pozadavek;
  try {
    const t0 = Date.now();
    const a = { p_nick: S.acct.nick, p_pin: S.acct.pin };
    const r =
      akce === 'stavet'
        ? await rpc('mesto_stavet', { ...a, p_budova: budova })
        : akce === 'cvicit'
          ? await rpc('mesto_cvicit', { ...a, p_jednotka: budova, p_pocet: pocet })
          : akce === 'vyslat'
            ? await rpc('mesto_vyslat', { ...a, p_kraj: budova, p_jednotky: pocet })
            : await rpc('mesto_stav', a);
    /* starší odpověď (např. běžná obnova těsně před kliknutím na stavbu) nesmí přepsat novější stav ani lištu surovin */
    if (poradi !== pozadavek) return;
    if (r && r.ok) {
      stav = r;
      if (S.acct && r.tokeny != null) S.acct.tokeny = +r.tokeny || 0; // obchod a město sdílejí tokeny
      sOff = Date.parse(r.cas) - (t0 + Date.now()) / 2;
      if (akce === 'stavet') ukaz('Stavba zařazena: ' + def(budova).nazev);
      if (akce === 'cvicit') ukaz('Výcvik zahájen: ' + pocet + '× ' + jdef(budova).nazev);
      if (akce === 'vyslat')
        ukaz('Výprava vyrazila: ' + ((r.kraje.seznam.find(k => k.id === budova) || {}).nazev || budova));
    } else ukaz(chyba(r && r.chyba, r && r.surovina));
  } catch (e) {
    if (poradi !== pozadavek) return;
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
      neznama_budova: 'Neznámá budova.',
      vycvik_plny:
        'Fronta výcviku v této budově je plná (max ' + ((stav && stav.def.vycvik_fronta) || 2) + ').',
      bez_budovy: 'Nejdřív obnov kasárny pro tuto jednotku.',
      spatny_pocet: 'Neplatný počet jednotek.',
      neznama_jednotka: 'Neznámá jednotka.',
      malo_jednotek: 'Tolik jednotek doma nemáš.',
      vypravy_plne: 'Všechny výpravy jsou venku (max ' + ((stav && stav.vypravy_max) || 2) + ').',
      neznamy_kraj: 'Neznámý kraj.'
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
  if (
    !nacitam &&
    ([...stav.fronta, ...(stav.vycvik || [])].some(f => Date.parse(f.konec) <= ted()) ||
      vypravaDobehla(pom()))
  ) {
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
  if (stav && stav.body != null) {
    const b = el('span', 'm-body', '🏆 ' + formatCislo(stav.body) + ' b.');
    b.title = 'Body města (plně dostavěné: ' + (stav.body_max || 33000) + ')';
    horni.appendChild(b);
  }
  horni.appendChild(el('div', 'm-suroviny'));
  const prep = el('button', 'm-tl m-prepinac', pohled === 'obraz' ? '▦ Karty' : '▣ Obraz města');
  if (zalozka !== 'mesto') prep.hidden = true;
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
  } else if (zalozka === 'armada') obsah.appendChild(armadaPohled());
  else if (zalozka === 'zebricek') obsah.appendChild(zebricekPohled());
  else if (zalozka === 'stredozem') obsah.appendChild(stredozemPohled(pom()));
  else {
    const siroky =
      pohled === 'obraz' && matchMedia('(min-width: 900px) and (orientation: landscape)').matches;
    if (stav.fronta.length && !siroky) obsah.appendChild(fronta());
    if (siroky) {
      /* PC: mapa přes celou výšku mezi horní a dolní lištou, vlevo stavby, vpravo výcvik vojáků */
      obsah.classList.add('s-obrazem', 's-siroky');
      obsah.style.backgroundImage = 'url(obrazky/mesto/mesto_pozadi_rozmazane.webp?v=' + BUILD + ')';
      const st = el('div', 'm-stred');
      st.appendChild(obraz());
      obsah.append(bocniStavby(), st, bocniVycvik());
    } else if (pohled === 'obraz') {
      // rozmazaná kopie obrázku města vyplní boky na širokém displeji
      obsah.classList.add('s-obrazem');
      obsah.style.backgroundImage = 'url(obrazky/mesto/mesto_pozadi_rozmazane.webp?v=' + BUILD + ')';
      obsah.appendChild(obraz());
    } else {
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
  const prepni = z => () => {
    zalozka = z;
    detail = null;
    vykresli();
  };
  const polozky = [
    ['Město', prepni('mesto'), zalozka === 'mesto'],
    ['Armáda', prepni('armada'), zalozka === 'armada'],
    ['Středozem', prepni('stredozem'), zalozka === 'stredozem'],
    [
      'Žebříček',
      () => {
        zalozka = 'zebricek';
        detail = null;
        nactiZebricek();
        vykresli();
      },
      zalozka === 'zebricek'
    ],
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
  aktualizujVypravy(pom(), koren);
  const box = koren.querySelector('.m-suroviny');
  if (!box) return;
  const s = suroviny(),
    p = produkce(stav.budovy),
    cap = +stav.kapacita;
  box.replaceChildren();
  for (const id of [...stav.def.suroviny, 'tokeny']) {
    const c = el('div', 'm-sur');
    /* temná energie = tokeny hráče; svatyně je přičítá průběžně (bez omezení skladem) */
    const tok = id === 'tokeny',
      pr = tok ? p.temna || 0 : p[id] || 0,
      v = tok
        ? Math.floor(
            (+stav.tokeny || 0) +
              (+stav.suroviny.temna || 0) +
              (p.temna || 0) * Math.max(0, (ted() - Date.parse(stav.cas)) / 3600000)
          )
        : s[id];
    if (!tok && v >= cap) c.classList.add('plny');
    c.title = SUROVINY[id] + ' – ' + pr + '/h' + (tok ? '' : ', sklad ' + cap);
    c.appendChild(ikona(id));
    const t = el('span', 'm-sur-t');
    t.appendChild(el('b', null, formatCislo(v)));
    t.appendChild(el('small', null, (pr ? '+' + pr + '/h' : '—') + (!tok && v >= cap ? ' · plný' : '')));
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
  // armáda a výcvik
  const a = armada();
  for (const e of koren.querySelectorAll('[data-armada]'))
    e.textContent = formatCislo(a[e.dataset.armada] || 0);
  for (const e of koren.querySelectorAll('[data-vycvik]')) {
    const v = (stav.vycvik || []).find(x => String(x.id) === e.dataset.vycvik);
    if (!v) continue;
    const z = Date.parse(v.zacatek),
      k = Date.parse(v.konec),
      t = (ted() - z) / 1000,
      hot = Math.max(0, Math.min(v.pocet, Math.floor(t / v.cas1)));
    const tx = e.querySelector('.m-cas');
    if (tx)
      tx.textContent =
        t < 0
          ? 'čeká · ' + formatCas((k - z) / 1000)
          : hot >= v.pocet
            ? 'hotovo…'
            : 'další za ' + formatCas(v.cas1 - (t % v.cas1)) + ' · vše za ' + formatCas((k - ted()) / 1000);
    const n = e.querySelector('.m-vyc-n');
    if (n) n.textContent = jdef(v.jednotka).nazev + ' ' + hot + '/' + v.pocet;
    const bar = e.querySelector('.m-bar i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, (t / (v.cas1 * v.pocet)) * 100)) + '%';
  }
  for (const e of koren.querySelectorAll('[data-maxj]'))
    e.textContent = 'max ' + maxPocet(jdef(e.dataset.maxj));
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

/* boční panel vlevo: stavby */
function bocniStavby() {
  const p = el('div', 'm-bok');
  if (stav.fronta.length) p.appendChild(fronta());
  else {
    const f = el('div', 'm-fronta');
    f.appendChild(el('div', 'm-fronta-t', 'Stavby (0/' + stav.def.fronta + ')'));
    f.appendChild(el('div', 'm-popis', 'Nic se nestaví. Klikni na budovu na mapě.'));
    p.appendChild(f);
  }
  return p;
}
/* boční panel vpravo: výcvik vojáků a armáda doma */
function bocniVycvik() {
  const p = el('div', 'm-bok'),
    f = el('div', 'm-fronta'),
    vy = stav.vycvik || [];
  f.appendChild(el('div', 'm-fronta-t', 'Výcvik vojáků (' + vy.length + ')'));
  if (!vy.length) f.appendChild(el('div', 'm-popis', 'Nikdo se necvičí.'));
  for (const v of vy) {
    const r = el('div', 'm-fronta-r');
    r.dataset.vycvik = v.id;
    r.appendChild(el('span', 'm-fronta-n m-vyc-n', jdef(v.jednotka).nazev));
    r.appendChild(el('span', 'm-cas'));
    const bar = el('span', 'm-bar');
    bar.appendChild(el('i'));
    r.appendChild(bar);
    f.appendChild(r);
  }
  const tl = el('button', 'm-tl m-na-vycvik', '⚔ Rekrutovat');
  tl.onclick = () => {
    zalozka = 'armada';
    detail = null;
    vykresli();
  };
  f.appendChild(tl);
  p.appendChild(f);
  const a = el('div', 'm-fronta');
  a.appendChild(el('div', 'm-fronta-t', 'Armáda doma'));
  for (const j of stav.def.jednotky || []) {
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
      dal = lvl < stav.def.max ? b.prod[lvl] : null;
    return (
      'Těžba: ' + ted + ' ' + SUROVINY[b.sur].toLowerCase() + '/h' + (dal != null ? '  →  ' + dal + '/h' : '')
    );
  }
  const kr = stav.kraje;
  if (b.id === 'kasarny_skreti' || b.id === 'kasarny_jeskynni') {
    const sk = b.id === 'kasarny_skreti',
      nx = stav.ceny[b.id] && stav.ceny[b.id].uroven;
    return (
      'Výcvik o ' +
      Math.round((1 - Math.pow(0.92, Math.max(0, lvl - 1))) * 100) +
      ' % rychlejší (−8 % za úroveň)' +
      (nx ? '  ·  Odměna za další úroveň: +' + nx * (sk ? 10 : 3) + (sk ? ' skřetů' : ' trollů') : '')
    );
  }
  if (kr && b.id === 'kovarna')
    return (
      'Útok armády: +' +
      Math.round(kr.kovarna_utok * 100 * lvl) +
      ' %' +
      (lvl < stav.def.max ? '  →  +' + Math.round(kr.kovarna_utok * 100 * (lvl + 1)) + ' %' : '')
    );
  if (kr && b.id === 'zbrojnice')
    return (
      'Ztráty v bitvách: −' +
      Math.round(kr.zbrojnice_ztraty * 100 * lvl) +
      ' %' +
      (lvl < stav.def.max ? '  →  −' + Math.round(kr.zbrojnice_ztraty * 100 * (lvl + 1)) + ' %' : '')
    );
  if (kr && b.id === 'valecna_sin')
    return (
      'Souběžné výpravy: ' +
      (kr.vypravy_zaklad + Math.floor(lvl / 2)) +
      (lvl < stav.def.max ? '  →  ' + (kr.vypravy_zaklad + Math.floor((lvl + 1) / 2)) : '')
    );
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
  const bt = Math.round(bodyBudovy(b, lvl)),
    bd = lvl < stav.def.max ? Math.round(bodyBudovy(b, lvl + 1)) - bt : 0;
  t.appendChild(
    el('p', 'm-ef m-body-b', '🏆 ' + bt + ' b.' + (bd ? '  ·  další úroveň +' + bd + ' b.' : ''))
  );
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
  if (b.id === 'trunni_sin') {
    if (velka) t.appendChild(obchodPanel());
    else {
      const ob = el('button', 'm-tl m-na-vycvik', '🛒 Obchod s vylepšeními');
      ob.onclick = () => {
        detail = b.id;
        vykresli();
      };
      t.appendChild(ob);
    }
  }
  if ((stav.def.jednotky || []).some(j => j.budova === b.id)) {
    const v = el('button', 'm-tl m-na-vycvik', lvl > 0 ? '⚔ Výcvik jednotek' : '⚔ Výcvik (po obnovení)');
    v.disabled = lvl === 0;
    v.onclick = () => {
      zalozka = 'armada';
      detail = null;
      vykresli();
    };
    t.appendChild(v);
  }
  k.appendChild(t);
  return k;
}

/* Obchod s vylepšeními Balroga (stejný jako v menu) – součást Trůnní síně, platí se temnou energií (tokeny) */
function obchodPanel() {
  const box = el('div', 'm-obchod'),
    tok = +stav.tokeny || 0;
  box.appendChild(
    el('div', 'm-fronta-t', 'Obchod – vylepšení Balroga · ' + formatCislo(tok) + ' temné energie')
  );
  UPG.forEach((u, i) => {
    const l = upLvl(u.id),
      max = l >= u.mx,
      c = upCost(u, l),
      r = el('div', 'm-ob-r');
    const t = el('div', 'm-ob-t');
    t.appendChild(el('b', null, u.n));
    t.appendChild(el('small', null, u.d));
    const tec = el('span', 'm-ob-tec');
    for (let k = 0; k < u.mx; k++) tec.appendChild(el('i', k < l ? 'ano' : ''));
    t.appendChild(tec);
    r.appendChild(t);
    const b = el('button', 'm-tl m-stavet', max ? 'MAX' : formatCislo(c) + ' ⚡');
    b.disabled = nacitam || max || tok < c;
    b.onclick = async () => {
      nacitam = true;
      b.disabled = true;
      await buyUpg(i);
      nacitam = false;
      ukaz(S.shopMsg);
      await nacti('stav');
    };
    r.appendChild(b);
    box.appendChild(r);
  });
  return box;
}

function obraz() {
  const o = el('div', 'm-obraz' + (stav.fronta.length ? ' s-frontou' : ''));
  const url = 'url(obrazky/mesto/mesto_pozadi.webp?v=' + BUILD + ')';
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
  // telefon na výšku: čtverec s posouváním – pamatovat posun, poprvé vycentrovat
  o.addEventListener('scroll', () => (posunObrazu = o.scrollLeft), { passive: true });
  requestAnimationFrame(() => {
    if (o.scrollWidth > o.clientWidth + 2)
      o.scrollLeft = posunObrazu != null ? posunObrazu : (o.scrollWidth - o.clientWidth) / 2;
  });
  return o;
}

/* ---------- záložka Armáda: přehled jednotek a výcvik v kasárnách ---------- */
function obrJ(j) {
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
  for (const [ik, nm, v] of [
    ['⚔', 'Útok', j.utok],
    ['🛡', 'Obrana', j.obrana],
    ['❤', 'Životy', j.zivoty],
    ['🐾', 'Rychlost (min/pole)', j.rychlost],
    ['🎒', 'Nosnost kořisti', j.nosnost]
  ]) {
    const s = el('span', null, ik + ' ' + v);
    s.title = nm;
    p.appendChild(s);
  }
  return p;
}
function armadaPohled() {
  const box = el('div', 'm-armada');
  const J = stav.def.jednotky || [];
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
  sum.appendChild(el('p', 'm-popis', 'Na rabování do krajů pošleš armádu v záložce Středozem.'));
  box.appendChild(sum);
  // kasárny
  const budovy = [...new Set(J.map(j => j.budova))];
  for (const bid of budovy) {
    const b = def(bid),
      lvl = stav.budovy[bid] | 0;
    const p = el('div', 'm-panel');
    const h = el('div', 'm-panel-h');
    h.appendChild(el('h3', null, b.nazev));
    h.appendChild(el('span', 'm-uroven-t', lvl ? 'Úroveň ' + lvl : 'Trosky'));
    p.appendChild(h);
    const fr = (stav.vycvik || []).filter(v => v.budova === bid);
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
  for (const [s, v] of Object.entries(j.cena)) {
    const ch = el('span', 'm-chip');
    ch.dataset.sur = s;
    ch.title = SUROVINY[s] + ' – ' + v + ' za 1 kus';
    ch.appendChild(ikona(s));
    ch.appendChild(el('span', null, String(v)));
    cena.appendChild(ch);
  }
  const casCh = el('span', 'm-chip m-cas-stavby');
  cena.appendChild(casCh);
  t.appendChild(cena);
  // výběr počtu
  const r = el('div', 'm-pocet');
  const vstup = el('input');
  vstup.type = 'number';
  vstup.min = '1';
  vstup.max = String(stav.def.vycvik_max || 500);
  vstup.inputMode = 'numeric';
  vstup.value = String(pocty[j.id] || 1);
  const tl = el('button', 'm-tl m-stavet');
  const nastav = n => {
    n = Math.max(1, Math.min(stav.def.vycvik_max || 500, n | 0));
    pocty[j.id] = n;
    vstup.value = String(n);
    tl.textContent = 'Cvičit ' + n + '× · ' + formatCas(cas1(j) * n);
    // náklady a čas se přepočítají na zvolený počet (dostupnost surovin se hlídá podle celkové ceny)
    const celkem = {};
    for (const [k, v] of Object.entries(j.cena)) {
      celkem[k] = v * n;
      const sp = cena.querySelector('[data-sur="' + k + '"] span');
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
  tl.disabled = nacitam || nFronta >= (stav.def.vycvik_fronta || 2);
  if (nFronta >= (stav.def.vycvik_fronta || 2)) tl.textContent = 'Fronta výcviku je plná';
  tl.onclick = () => nacti('cvicit', j.id, pocty[j.id] || 1);
  t.appendChild(tl);
  f.appendChild(t);
  return f;
}

/* ---------- záložka Žebříček: Stíny Středozemě (body všech měst hráče) ---------- */
let zeb = null,
  zebMsg = '',
  zebT = 0;
async function nactiZebricek() {
  if (zeb && Date.now() - zebT < 30000) return;
  zebMsg = 'Načítám žebříček…';
  try {
    zeb = await rpc('mesto_zebricek', {});
    zebT = Date.now();
    zebMsg = zeb.length ? '' : 'Zatím tu nikdo není.';
  } catch (e) {
    zebMsg = 'Žebříček se nepodařilo načíst.';
  }
  if (S.mestoOpen && zalozka === 'zebricek') vykresli();
}
function zebricekPohled() {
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
