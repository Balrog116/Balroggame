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
import { invOpen } from '../ucet/inventar.js';
import { PREDMETY, blessedPocet, kupBlessed, kupPredmet, kupSvitky, svitky } from '../ucet/predmety.js';
import { JEDNOTKA_TOKENY, POPIS, POZICE, SUROVINY, formatCas, formatCislo, ikonaSvg, obrJednotky } from './data.js';
import { goTitle } from '../zaklad/menu.js';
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
  zalozka = 'mesto', // 'mesto' | 'armada' | 'stredozem' | 'oznameni' | 'zebricek' (spodní navigace)
  tutorialStrana = 0; // 0 = tutoriál zavřený, 1… = strana tutoriálu (jen poprvé vůbec)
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

/* Cena: ikona + název suroviny + množství (hráč hned vidí, co a kolik stojí); chybějící surovina se podbarví */
function chipCena(s, v) {
  const ch = el('span', 'm-chip');
  ch.dataset.sur = s;
  ch.title = SUROVINY[s] + ' – ' + v;
  ch.appendChild(ikona(s));
  ch.appendChild(el('span', 'm-ch-nazev', SUROVINY[s]));
  ch.appendChild(el('b', 'm-ch-v', formatCislo(v)));
  return ch;
}

/* ---------- výpočty (stejné vzorce jako server) ---------- */
const ted = () => Date.now() + sOff;
// enchanty (runy za mithril): stupeň a násobek (1 + za × stupeň)
const enDef = id => ((stav.enchanty_def && stav.enchanty_def.seznam) || []).find(e => e.id === id);
const enLvl = id => (stav.enchanty || {})[id] | 0;
const enNas = id => 1 + ((enDef(id) || {}).za || 0) * enLvl(id);
// nasazený prsten: Durinův +10 % produkce surovin (počítá server: mesto_prsten_bonus); Prsten ohně (Morie) zkracuje přebíjení ohně
const prstenBonus = () => +stav.prsten_bonus || 0;
const PRSTEN_N = { khazad: 'Durinův prsten', moria: 'Gandalfův prsten' };
function produkce(budovy) {
  const p = {},
    k = enNas('tezba') + prstenBonus();
  for (const b of stav.def.budovy) {
    const l = budovy[b.id] | 0;
    if (b.sur && l > 0) p[b.sur] = (p[b.sur] || 0) + b.prod[l - 1] * k;
  }
  for (const s in p) p[s] = Math.round(p[s] * 10) / 10;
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
// temná energie (tokeny) hráče včetně toho, co svatyně od posledního dotazu navýšila (jako v horní liště)
const tokenyTed = () => {
  const p = produkce(stav.budovy);
  return Math.floor(
    (+stav.tokeny || 0) +
      (+stav.suroviny.temna || 0) +
      (p.temna || 0) * Math.max(0, (ted() - Date.parse(stav.cas)) / 3600000)
  );
};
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
const platba = {}; // zvolený způsob platby výcviku: 'suroviny' | 'tokeny'
function maxPocet(j) {
  const s = suroviny();
  let m = stav.def.vycvik_max || 500;
  if (platba[j.id] === 'tokeny') return Math.max(0, Math.min(m, Math.floor(tokenyTed() / JEDNOTKA_TOKENY[j.id])));
  for (const [k, v] of Object.entries(j.cena)) m = Math.min(m, Math.floor((s[k] || 0) / v));
  return Math.max(0, m);
}

/* ---------- server ---------- */
let pozadavek = 0;
async function nacti(akce, budova, pocet, extra) {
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
          ? await rpc('mesto_cvicit', { ...a, p_jednotka: budova, p_pocet: pocet, p_platba: extra || 'suroviny' })
          : akce === 'vyslat'
            ? await rpc('mesto_vyslat', { ...a, p_kraj: budova, p_jednotky: pocet })
            : akce === 'dokoncit'
              ? await rpc('mesto_dokoncit', { ...a, p_id: budova })
              : akce === 'zrusit'
                ? await rpc('mesto_zrusit', { ...a, p_id: budova })
                : akce === 'zkratit'
                  ? await rpc('mesto_zkratit', { ...a, p_id: budova })
                  : akce === 'posun'
                    ? await rpc('mesto_fronta_posun', { ...a, p_id: budova, p_smer: pocet })
                  : akce === 'enchant'
                    ? await rpc('mesto_enchant', { ...a, p_id: budova })
                    : akce === 'smena'
                      ? await rpc('mesto_smena', { ...a, p_z: budova, p_na: pocet.na, p_kolik: pocet.kolik })
                      : await rpc('mesto_stav', a);
    /* starší odpověď (např. běžná obnova těsně před kliknutím na stavbu) nesmí přepsat novější stav ani lištu surovin */
    if (poradi !== pozadavek) return;
    if (r && r.ok) {
      hlidejUtoky(stav, r);
      stav = r;
      if (S.acct && r.tokeny != null) S.acct.tokeny = +r.tokeny || 0; // obchod a město sdílejí tokeny
      sOff = Date.parse(r.cas) - (t0 + Date.now()) / 2;
      if (akce === 'stavet') ukaz('Stavba zařazena: ' + def(budova).nazev);
      if (akce === 'cvicit') ukaz('Výcvik zahájen: ' + pocet + '× ' + jdef(budova).nazev);
      if (akce === 'vyslat')
        ukaz('Výprava vyrazila: ' + ((r.kraje.seznam.find(k => k.id === budova) || {}).nazev || budova));
      if (akce === 'dokoncit') ukaz('Stavba dokončena.');
      if (akce === 'zrusit') ukaz('Stavba zrušena, suroviny se vrátily.');
      if (akce === 'zkratit') ukaz('Stavba zkrácena o 20 % zbývajícího času.');
      if (akce === 'posun') ukaz('Pořadí staveb změněno.');
      if (akce === 'enchant') ukaz('Runa posílena: ' + (enDef(budova) || {}).nazev);
      if (akce === 'smena') ukaz('Směna hotová.');
      if (akce === 'stav' && r.tutorial === false && !tutorialStrana) tutorialStrana = 1;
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
      malo_tokenu: 'Nemáš dost temné energie (tokenů).',
      malo_surovin: 'Nedostatek suroviny: ' + (SUROVINY[s] || s) + '.',
      neznama_budova: 'Neznámá budova.',
      vycvik_plny:
        'Fronta výcviku v této budově je plná (max ' + ((stav && stav.def.vycvik_fronta) || 2) + ').',
      bez_budovy: 'Nejdřív obnov kasárny pro tuto jednotku.',
      spatny_pocet: 'Neplatný počet jednotek.',
      neznama_jednotka: 'Neznámá jednotka.',
      malo_jednotek: 'Tolik jednotek doma nemáš.',
      vypravy_plne: 'Všechny výpravy jsou venku (max ' + ((stav && stav.vypravy_max) || 2) + ').',
      neznamy_kraj: 'Neznámý kraj.',
      moc_casu: 'Dokončit jde stavba, které zbývá nejvýš minuta.',
      jeste_neza: 'Stavba ještě nezačala.',
      neni_ve_fronte: 'Stavba už ve frontě není.',
      nelze_presunout: 'Tuhle stavbu nejde posunout (probíhající stavba se nepřesouvá, jen čekající).',
      max_zkraceni: 'Tuhle stavbu už jde zkrátit jen třikrát – další zkrácení není.',
      stejna_budova: 'Úrovně stejné budovy musí jít po sobě.',
      neznamy_enchant: 'Neznámá runa.',
      bez_trhu: 'Nejdřív postav Tržiště.',
      bez_svatyne: 'Nejdřív obnov Temnou svatyni.',
      spatna_smena: 'Vyber dvě různé suroviny.',
      malo_na_smenu: 'Za tolik nic nedostaneš – dej víc.',
      sklad_plny: 'Sklad na ' + (SUROVINY[s] || s) + ' je plný.'
    }[c] || 'Něco se nepovedlo.'
  );
}
function ukaz(t) {
  zprava = t;
  zpravaT = Date.now() + 4000;
}

/* ---------- oznámení o útoku: výsledek bitvy výpravy (i když se stala, když byla hra zavřená) ---------- */
let oznameni = []; // { id, text, vyhra, do }
const klicVidel = () => 'balrog_hlaseni_' + ((S.acct && S.acct.nick) || '').toLowerCase();
function hlidejUtoky(stary, novy) {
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
        oznameni.push({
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
    oznameni.push({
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
function oznameniVrstva() {
  const box = el('div', 'm-utoky');
  for (const o of oznameni) {
    const b = el('button', 'm-utok ' + (o.vyhra ? 'vyhra' : 'prohra'), o.text);
    b.title = 'Zobrazit oznámení';
    b.onclick = () => {
      oznameni = oznameni.filter(x => x !== o);
      zalozka = 'oznameni';
      oznamCteno();
      detail = null;
      vykresli();
    };
    box.appendChild(b);
  }
  return box;
}

/* ---------- záložka Oznámení: výsledky útoků výprav (padlí, kořist), nejnovější nahoře ---------- */
const klicCteno = () => 'balrog_oznameni_cteno_' + ((S.acct && S.acct.nick) || '').toLowerCase();
const hlaseni = () =>
  ((stav && stav.vypravy) || [])
    .filter(v => v.vysledek && v.stav !== 'tam')
    .sort((a, b) => Date.parse(b.prichod) - Date.parse(a.prichod));
function cteno() {
  try {
    return new Set(JSON.parse(localStorage.getItem(klicCteno()) || '[]'));
  } catch (e) {
    return new Set();
  }
}
const neprectena = () => {
  const c = cteno();
  return hlaseni().filter(v => !c.has(v.id)).length;
};
function oznamCteno() {
  try {
    const c = cteno();
    for (const v of hlaseni()) c.add(v.id);
    localStorage.setItem(klicCteno(), JSON.stringify([...c].slice(-100)));
  } catch (e) {
    /* soukromý režim */
  }
}
function oznameniPohled() {
  const p = el('div', 'm-panel m-oznameni');
  p.appendChild(el('h3', null, 'Oznámení'));
  const L = hlaseni(),
    J = stav.def.jednotky || [],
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
        (x.vyhra ? '⚔ Vítězství' : '✖ Porážka') + ' – útok tvých skřetů na ' + krajNazev(stav, v.kraj)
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
function tutorialVrstva() {
  const n = tutorialStrana,
    [nadpis, text] = TUTORIAL[n - 1],
    poz = el('div', 'm-detail m-tut');
  const k = el('div', 'm-panel m-tut-k');
  k.appendChild(el('div', 'm-fronta-t', 'Jak hrát · ' + n + ' / ' + TUTORIAL.length));
  k.appendChild(el('h3', null, nadpis));
  k.appendChild(el('p', 'm-popis', text));
  const tl = el('div', 'm-pocet');
  const konec = () => {
    tutorialStrana = 0;
    if (stav) stav.tutorial = true;
    vykresli();
    if (S.acct && S.acct.pin)
      rpc('mesto_tutorial_videl', { p_nick: S.acct.nick, p_pin: S.acct.pin }).catch(() => {});
  };
  if (n > 1) {
    const z = el('button', 'm-tl', '◀ Zpět');
    z.onclick = () => {
      tutorialStrana--;
      vykresli();
    };
    tl.appendChild(z);
  }
  const d = el('button', 'm-tl m-stavet', n < TUTORIAL.length ? 'Další ▶' : 'Hrát!');
  d.onclick = () => {
    if (n < TUTORIAL.length) {
      tutorialStrana++;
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
    if (S.mestoVideo) {
      // video výpravy: Esc / mezerník / Enter ho přeskočí
      e.preventDefault();
      if (!e.repeat && ['Escape', 'Space', 'Enter'].includes(e.code)) S.mestoVideoStop();
      return;
    }
    if (e.code !== 'Escape' || e.repeat) return;
    if (tutorialStrana) return; // tutoriál se zavírá tlačítkem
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
  if (oznameni.some(o => Date.now() > o.do)) {
    oznameni = oznameni.filter(o => Date.now() <= o.do);
    vykresli();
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
  else if (zalozka === 'oznameni') obsah.appendChild(oznameniPohled());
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
  if (oznameni.length) koren.appendChild(oznameniVrstva());
  if (tutorialStrana && stav) koren.appendChild(tutorialVrstva());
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
      'Oznámení',
      () => {
        zalozka = 'oznameni';
        detail = null;
        oznamCteno();
        vykresli();
      },
      zalozka === 'oznameni',
      neprectena()
    ],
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
      'Menu',
      () => {
        // zpět do menu Hra (Levely, Mapa, Stíny Středozemě, …)
        mestoClose();
        goTitle();
        S.menuSub = 1;
      },
      false
    ]
  ];
  for (const [t, f, akt, pocet] of polozky) {
    const b = el('button', 'm-nav-tl' + (akt ? ' akt' : ''), t);
    if (pocet) b.appendChild(el('span', 'm-nav-pocet', String(pocet)));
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
      v = tok ? tokenyTed() : s[id];
    if (!tok && v >= cap) c.classList.add('plny');
    c.title =
      SUROVINY[id] +
      ' – ' +
      pr +
      '/h' +
      (tok ? '' : ', sklad ' + cap) +
      (prstenBonus() > 0
        ? ', ' + (PRSTEN_N[stav.prsten] || 'prsten') + ' +' + Math.round(prstenBonus() * 100) + ' %'
        : '');
    c.appendChild(ikona(id));
    const t = el('span', 'm-sur-t');
    t.appendChild(el('b', null, formatCislo(v)));
    t.appendChild(el('small', 'm-sur-n', tok ? 'Energie' : SUROVINY[id]));
    t.appendChild(el('small', null, (pr ? '+' + pr + '/h' : '—') + (!tok && v >= cap ? ' · plný' : '')));
    c.appendChild(t);
    box.appendChild(c);
  }
  // zkrácení stavby jde koupit jen s dost temné energie
  for (const b of koren.querySelectorAll('[data-zkr-cena]'))
    b.disabled = nacitam || tokenyTed() < +b.dataset.zkrCena;
  // časovače fronty
  for (const e of koren.querySelectorAll('[data-konec]')) {
    const k = Date.parse(e.dataset.konec),
      z = Date.parse(e.dataset.zacatek);
    const zbyva = (k - ted()) / 1000;
    const tx = e.querySelector('.m-cas');
    if (tx)
      tx.textContent =
        ted() < z ? 'čeká · ' + formatCas((k - z) / 1000) : zbyva > 0 ? formatCas(zbyva) : 'hotovo…';
    const dok = e.querySelector('.m-dokoncit');
    if (dok) dok.hidden = !(ted() >= z && zbyva > 0 && zbyva <= 60);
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
  // dostupnost tlačítek podle aktuálních surovin (u platby temnou energií podle tokenů)
  s.tokeny = tokenyTed();
  const prod = produkce(stav.budovy),
    kap = +stav.kapacita;
  for (const e of koren.querySelectorAll('[data-cena]')) {
    const c = JSON.parse(e.dataset.cena);
    const chybi = [];
    let cekej = 0, // za jak dlouho (hodiny) se nasbírají všechny chybějící suroviny
      nikdy = false;
    for (const [k, v] of Object.entries(c)) {
      const chip = e.querySelector('[data-sur="' + k + '"]');
      if (chip) chip.classList.toggle('malo', s[k] < v);
      if (s[k] < v) {
        chybi.push(SUROVINY[k] + ' ' + formatCislo(Math.ceil(v - s[k])));
        if (k === 'tokeny') continue; // temná energie se nesbírá sama
        if (v > kap || !(prod[k] > 0)) nikdy = true;
        else cekej = Math.max(cekej, (v - s[k]) / prod[k]);
      }
    }
    // co přesně chybí, za jak dlouho se to obnoví a proč je tlačítko zašedlé
    let txt = chybi.length ? 'Chybí: ' + chybi.join(', ') : '';
    if (chybi.length)
      txt += nikdy ? ' · vylepši Sklad surovin / doly' : cekej > 0 ? ' · obnoví se za ' + formatCas(cekej * 3600) : '';
    const ch = e.parentElement && e.parentElement.querySelector('.m-chybi');
    if (ch && ch.textContent !== txt) ch.textContent = txt;
    const bt = e.parentElement && e.parentElement.querySelector('.m-stavet');
    if (bt && !bt.dataset.zamek) {
      bt.disabled = nacitam || chybi.length > 0;
      bt.title = txt;
    }
  }
}

let zrusitId = null; // stavba čekající na potvrzení zrušení
// kdy (podle hodin hráče) nastane okamžik serveru: „dnes 14:32“, „zítra 03:10“, „12. 12. 08:05“
function kdy(iso) {
  const d = new Date(Date.parse(iso) - sOff),
    n = new Date(Date.now()),
    hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
    den = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(),
    rozdil = Math.round((den(d) - den(n)) / 86400000);
  return (rozdil <= 0 ? 'dnes' : rozdil === 1 ? 'zítra' : d.getDate() + '. ' + (d.getMonth() + 1) + '.') + ' ' + hm;
}
function fronta() {
  const f = el('div', 'm-fronta');
  f.appendChild(
    el('div', 'm-fronta-t', 'Fronta staveb (' + stav.fronta.length + '/' + stav.def.fronta + ')')
  );
  const cekaji = stav.fronta.filter(q => Date.parse(q.zacatek) > ted()),
    zk = stav.zkraceni || { ceny: [20000, 50000, 100000], podil: 0.2 };
  for (const q of stav.fronta) {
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
      zb.disabled = nacitam;
      zb.onclick = () => nacti('zkratit', q.id);
    }
    akce.appendChild(zb);
    // poslední minuta: stavbu jde rovnou dokončit (tlačítko ukazuje aktualizujCisla)
    const dok = el('button', 'm-tl m-dokoncit', '✔ Dokončit');
    dok.hidden = true;
    dok.disabled = nacitam;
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
      celo.disabled = nacitam;
      nah.disabled = nacitam;
      dol.disabled = nacitam || i === cekaji.length - 1;
      celo.onclick = () => nacti('posun', q.id, -99);
      nah.onclick = () => nacti('posun', q.id, -1);
      dol.onclick = () => nacti('posun', q.id, 1);
      akce.append(celo, nah, dol);
    }
    // zrušit stavbu (vrátí všechny suroviny); první klik se zeptá, druhý zruší
    const pozdejsi = stav.fronta.filter(x => x.budova === q.budova && x.uroven > q.uroven).length;
    const zr = el('button', 'm-tl m-zrusit', zrusitId === q.id ? 'Opravdu zrušit?' : '✖');
    zr.title = pozdejsi
      ? 'Zrušit stavbu i vyšší úrovně této budovy ve frontě (suroviny se vrátí)'
      : 'Zrušit stavbu (suroviny se vrátí)';
    zr.disabled = nacitam;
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
function bocniStavby() {
  const p = el('div', 'm-bok');
  if (stav.fronta.length) p.appendChild(fronta());
  else {
    const f = el('div', 'm-fronta');
    f.appendChild(el('div', 'm-fronta-t', 'Fronta staveb (0/' + stav.def.fronta + ')'));
    f.appendChild(el('div', 'm-popis', 'Nic se nestaví. Klikni na budovu na mapě (číslo v kolečku je její úroveň) a dej Obnovit nebo Vylepšit.'));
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
  if (b.id === 'mucirna')
    return 'Kořist z výprav: +' + 4 * lvl + ' %' + (lvl < stav.def.max ? '  →  +' + 4 * (lvl + 1) + ' %' : '');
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
  if (b.id === 'sin_podmanenych') {
    const pop = l => (2 - (Math.min(10, Math.max(1, l)) - 1) / 9).toFixed(2).replace('.', ',');
    return (
      'Směna: ' +
      (lvl ? 'poplatek ' + pop(lvl) + ' : 1' : 'po postavení 2,00 : 1') +
      (lvl < stav.def.max ? '  →  ' + pop(lvl + 1) + ' : 1' : '')
    );
  }
  if (b.id === 'trunni_sin') {
    const bon = l => Math.round((50 * (Math.min(10, Math.max(1, l)) - 1)) / 9);
    return (
      'Stavby ostatních budov: −' +
      bon(lvl) +
      ' % času (na úrovni 10 −50 %)' +
      (lvl < stav.def.max ? '  →  −' + bon(lvl + 1) + ' %' : '')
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
  const bt = Math.round(bodyBudovy(b, lvl)),
    bd = lvl < stav.def.max ? Math.round(bodyBudovy(b, lvl + 1)) - bt : 0;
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
    tl.disabled = nacitam;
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

/* Tržiště: směna surovin; kurz = hodnota(z) / hodnota(na) / poplatek (úroveň 1 → 2:1, úroveň 10 → 1:1) */
const trhVolba = { z: 'zlato', na: 'drevo', kolik: 100 };
function trhPanel() {
  const box = el('div', 'm-obchod'),
    tr = stav.trh,
    lvl = stav.budovy[(tr && tr.budova) || 'sin_podmanenych'] | 0;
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
  tl.disabled = nacitam;
  tl.onclick = () => nacti('smena', trhVolba.z, { na: trhVolba.na, kolik: trhVolba.kolik });
  box.appendChild(tl);
  return box;
}

/* Vzácné zboží v Temné svatyni: legendární věci a svitky enchantu za temnou energii / tokeny (vše jde do Inventáře) */
let svitkuKoupit = 1;
function zboziPanel() {
  const box = el('div', 'm-obchod'),
    tok = +stav.tokeny || 0,
    CENA_SVITKU = 5000; // tokenů za svitek (stejně jako server, inv_def)
  box.appendChild(
    el(
      'div',
      'm-fronta-t',
      'Vzácné zboží · ' + formatCislo(tok) + ' tokenů · v inventáři ' + svitky() + ' svitků'
    )
  );
  const koupe = async (f, hlaska) => {
    nacitam = true;
    vykresli();
    let r = null;
    try {
      r = await f();
    } catch (e) {
      r = null;
    }
    nacitam = false;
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
    b.disabled = nacitam || tok < p.cena;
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
    b.disabled = nacitam || tok < svitkuKoupit * CENA_SVITKU;
  };
  p.appendChild(inp);
  r.appendChild(t);
  // počet kusů hned před cenou
  p.classList.add('m-pocet-cena');
  r.appendChild(p);
  const b = el('button', 'm-tl m-stavet', formatCislo(svitkuKoupit * CENA_SVITKU) + ' ⚡');
  b.disabled = nacitam || tok < svitkuKoupit * CENA_SVITKU;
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
  bb.disabled = nacitam || tok < CENA_BLESSED;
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
function enchantPanel() {
  const box = el('div', 'm-obchod'),
    d = stav.enchanty_def;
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
    b.disabled = nacitam || max || mit < c;
    b.onclick = () => nacti('enchant', e.id);
    r.appendChild(b);
    box.appendChild(r);
  }
  return box;
}

/* Trůnní síň → Inventář: město se skryje, po zavření Inventáře se vrátí (hudba města mezitím hraje dál) */
function doInventare() {
  mestoClose();
  S.mestoInv = true;
  S.invZpet = () => {
    S.mestoInv = false;
    mestoOpen();
  };
  invOpen();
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
  tl.disabled = nacitam || nFronta >= (stav.def.vycvik_fronta || 2);
  if (nFronta >= (stav.def.vycvik_fronta || 2)) {
    tl.textContent = 'Fronta výcviku je plná (počkej, až se něco dokončí)';
    tl.dataset.zamek = '1';
  }
  tl.onclick = () => nacti('cvicit', j.id, pocty[j.id] || 1, platitTok ? 'tokeny' : 'suroviny');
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
