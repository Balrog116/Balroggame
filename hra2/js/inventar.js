/* Okno postavy ve Hře 2: Výbava (nasazené věci, batoh, enchant), Schopnosti (aktivní = strom, pasivní) a Obchod. Otevírá se klávesou I (schopnosti K, obchod u obchodníka),
   na dotyku tlačítkem s brašnou. Hra zatím stojí a kamera ukazuje Balroga zepředu (hra.js, S.okno). Vzhled css/hra.css (.i2).
   Pravidla věcí jsou v predmety.js, co hráč má v postava.js. */
import { HRDINA } from './hrdina.js';
import { chybiPasivka, chybiSkill, enchantuj, jeNasazena, kup, kupNavic, NAVIC, obarvi, smiModry, MAX_SKILL, MAX_UROVEN, nasazena, podoba, smiBily, naucPasivku, naucSkill, P, PASIVKY, prepniVec, SKILLY, xpNa } from './postava.js';
import { def, ENCH_MAX, obrazek, PREDMETY, rizikoNa, SVITKY, TYPY, ucinek } from './predmety.js';
import { enchantJiskri, enchantKonec, enchantVysledek, NAPETI, platno, PRIBLIZ } from './ohnostroj.js';
import { IKONY } from './rozhrani.js';
import { noveZivoty } from './souboj.js';
import { otevriRisi, rise, RISE_AKCE, riseJde, riseNova, risKrok } from './rise-okno.js';
import { DOTYK, S } from './stav.js';
import { BUILD } from './verze.js';
import { zvuk } from './zvuky.js';

const MIST = 20; // políček v batohu (věcí se vejde i víc, přibudou řady)
let okno,
  zmena = () => {}, // po změně výbavy (nová záře)
  vybrano = null, // věc nebo svitek ukázaný dole
  kov = null, // okno enchantu { v, d, svitek, faze: 'vyber' | 'jede' | 'uspech' | 'rupl' }
  strom = true, // ve Schopnostech: aktivní (strom), nebo pasivní
  skill = 'bic', // schopnost ukázaná pod stromem
  zprava = '';

const cislo = n => Math.round(n).toLocaleString('cs'),
  img = d => `<img src="${obrazek(d)}?v=${BUILD}" alt=""${d.f ? ` style="filter:${d.f}"` : ''} draggable="false">`,
  zar = en => (en >= 4 ? ` data-zar="${en >= 11 ? 11 : en >= 10 ? 10 : en >= 7 ? 7 : 4}"` : ''),
  nazev = v => def(v.id).n + (v.en ? ' +' + v.en : ''),
  zlato = c => `<span class="i2-zlato">${IKONY.zlato}${cislo(c)}</span>`;

export function postavOkna(obal, poZmene) {
  zmena = () => {
    noveZivoty();
    poZmene();
  };
  okno = document.createElement('div');
  okno.className = 'i2' + (DOTYK ? ' i2-dotyk' : '');
  okno.hidden = true;
  obal.appendChild(okno);
  okno.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const [co, arg] = b.dataset.a.split(':');
    AKCE[co](arg);
    if (RISE_AKCE[co]) zmena();
    if (co !== 'zavri') kresli();
  });
  setInterval(() => S.okno === 'rise' && !document.hidden && risKrok(okno) && kresli(), 1000); // odpočty v Říši
  addEventListener(
    'keydown',
    e => {
      if (!S.okno || S.okno === 'mapa' || S.okno === 'konec' || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;
      const c = e.code;
      if (c === 'Tab' || c === 'Enter' || c === 'Space') return; // ovládání tlačítek klávesnicí
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || kov?.faze === 'jede') return;
      if (c === 'Escape' && kov) AKCE.zavriKov();
      else if (c === 'Escape' || (c === 'KeyF' && S.okno === 'obchod') || (c === 'KeyI' && S.okno === 'vybava') || (c === 'KeyK' && S.okno === 'skilly') || (c === 'KeyR' && S.okno === 'rise')) return zavriOkno();
      else if (c === 'KeyI') AKCE.karta('vybava');
      else if (c === 'KeyK') AKCE.karta('skilly');
      else if (c === 'KeyR' && riseJde()) AKCE.karta('rise');
      else return;
      kresli();
    },
    true
  );
}
export function otevriOkno(co) {
  S.okno = co;
  if (co === 'rise') otevriRisi();
  kov = null;
  zprava = '';
  vybrano = null;
  okno.hidden = false;
  okno.dataset.karta = '';
  zvuk('klik');
  kresli();
}
export function zavriOkno() {
  S.okno = '';
  kov = null;
  enchantKonec();
  okno.hidden = true;
  zvuk('klik');
}

const stredSceny = () => {
  const r = okno.querySelector('.i2-scena').getBoundingClientRect();
  return [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
};
const vec = u => P.veci.find(v => v.u === u);
// rada výuky (vyuka.js, S.rada): text nahoře v okně a zvýrazněné tlačítko, které má hráč stisknout
export const obnovOkno = () => S.okno && S.okno !== 'mapa' && S.okno !== 'konec' && kov?.faze !== 'jede' && kresli();
function rada() {
  if (!S.rada) return;
  const b = document.createElement('p');
  b.className = 'i2-rada';
  b.innerHTML = `<b>${S.rada.n}</b> ${S.rada.t}`;
  (okno.querySelector('.i2-kovarna') || okno.querySelector('.i2-panel')).prepend(b);
  for (const s of S.rada.co) {
    const q = okno.querySelector(s);
    if (q && !q.disabled) return q.classList.add('i2-ted');
  }
}
const AKCE = {
  ...RISE_AKCE,
  podoba(m) {
    obarvi({ modry: 1, bily: 2 }[m] || 0);
    zvuk('nabito');
    zmena();
  },
  navic() {
    zprava = kupNavic() ? 'Srdce ohně je tvoje.' : 'Nemáš dost zlata.';
    zvuk(zprava[0] === 'S' ? 'koupe' : 'klik');
  },
  zavri: zavriOkno,
  karta(k) {
    S.okno = k;
    kov = null;
    zprava = '';
    zvuk('klik');
  },
  vyber(u) {
    zvuk('klik');
    vybrano = SVITKY.find(s => s.id === u) || vec(u) || null;
  },
  nasad(u) {
    const v = vec(u);
    if (!v) return;
    prepniVec(v);
    zvuk(jeNasazena(v) ? 'nabito' : 'klik');
    zmena();
  },
  // enchant: z věci (vybere se svitek, který hráč má) nebo ze svitku (věc se vybere v okně)
  kov(u) {
    const v = vec(u);
    kov = { v: v || null, d: v && def(v.id), svitek: SVITKY.some(s => s.id === u) ? u : P.svitky.svitek || !P.svitky.blessed ? 'svitek' : 'blessed', faze: 'vyber' };
    zvuk('klik');
  },
  zavriKov() {
    if (kov.faze === 'jede') return;
    kov = null;
    enchantKonec();
  },
  svitek(id) {
    kov.svitek = id;
    kov.faze = 'vyber';
    zvuk('klik');
  },
  doKovu(u) {
    Object.assign(kov, { v: vec(u), d: def(vec(u).id), faze: 'vyber' });
    zvuk('klik');
  },
  jinaVec() {
    Object.assign(kov, { v: null, d: null, faze: 'vyber' });
  },
  vylepsi() {
    if (kov.faze === 'jede') return;
    const q = kov,
      r = enchantuj(q.v, q.svitek);
    if (!r) return;
    q.faze = 'jede';
    q.en = r === 'uspech' ? q.v.en - 1 : q.v.en; // výsledek se ukáže až po srážce
    zvuk('enchant_jiskreni');
    // až po překreslení okna: rozměr se změní
    queueMicrotask(() => {
      const v = okno.querySelector('.i2-scena .i2-vec').getBoundingClientRect(),
        [x, y] = stredSceny();
      enchantJiskri([x, y], (v.left + v.right) / 2 - x);
    });
    setTimeout(() => {
      q.faze = r;
      if (r === 'rupl') {
        q.v = null;
        vybrano = null;
      }
      zvuk(r === 'uspech' ? 'enchant_uspech' : 'enchant_prasknuti');
      zmena();
      if (S.okno) kresli();
      enchantVysledek(r === 'uspech', stredSceny());
    }, PRIBLIZ + NAPETI);
  },
  nauc(id) {
    if (!naucSkill(SKILLY.find(s => s.id === id))) return;
    zvuk('nabito');
    zmena();
  },
  naucP(id) {
    if (!naucPasivku(PASIVKY.find(s => s.id === id))) return;
    zvuk('nabito');
    zmena();
  },
  strom(co) {
    strom = co === 'schopnosti';
    okno.querySelector('.i2-telo').scrollTop = 0;
    zvuk('klik');
  },
  skill(id) {
    skill = id;
    zvuk('klik');
  },
  kup(id) {
    zprava = kup(id) ? 'Koupeno: ' + def(id).n : 'Nemáš dost zlata.';
    zvuk(zprava[0] === 'K' ? 'koupe' : 'klik');
  }
};

function kresli() {
  if (kov?.faze === 'jede') {
    // enchant už je rozhodnutý a uložený: batoh vzadu zůstane, jak byl, ať výsledek neprozradí před animací
    okno.querySelector('.i2-kov').outerHTML = kovarna();
    return;
  }
  const posun = okno.querySelector('.i2-telo')?.scrollTop || 0,
    karta = okno.dataset.karta,
    karty = [['vybava', 'Výbava', 'brasna'], ['skilly', 'Schopnosti', 'skilly']];
  if (riseJde()) karty.push(['rise', 'Říše', 'koruna']);
  if (S.okno === 'obchod') karty.push(['obchod', 'Tržiště', 'zlato']);
  okno.dataset.karta = S.okno;
  okno.innerHTML = `<section class="i2-panel${karta ? '' : ' i2-nove'}" role="dialog" aria-label="Postava">
    <header><nav>${karty.map(([id, n, ik]) => `<button data-a="karta:${id}"${S.okno === id ? ' class="je"' : ''}>${IKONY[ik]}<span>${n}</span>${id === 'skilly' && P.body + P.bodyP ? `<em>${P.body + P.bodyP}</em>` : id === 'rise' && riseNova() ? `<em>${riseNova()}</em>` : ''}</button>`).join('')}</nav>
      ${zlato(P.zlato)}<button class="i2-x" data-a="zavri" aria-label="Zavřít">×</button></header>
    <div class="i2-telo i2-${S.okno}">${{ vybava, skilly, obchod, rise }[S.okno]()}</div></section>${kov ? kovarna() : ''}`;
  okno.append(platno);
  if (karta === S.okno) okno.querySelector('.i2-telo').scrollTop = posun;
  rada();
}
function policko(v, trida = '') {
  const d = def(v.id);
  return `<button class="i2-pole ${trida}${vybrano === v ? ' je' : ''}${jeNasazena(v) ? ' na' : ''}"${zar(v.en)} data-a="vyber:${v.u}" aria-label="${nazev(v)}">${img(d)}${v.en ? `<b>+${v.en}</b>` : ''}</button>`;
}
function vybava() {
  const sv = SVITKY.filter(s => P.svitky[s.id] > 0),
    volna = Math.max(0, MIST - P.veci.length - sv.length),
    H = HRDINA,
    udaj = (n, h) => `<div><span>${n}</span><b>${h}</b></div>`,
    proc = x => Math.round(x * 100) + ' %';
  return `<div class="i2-uroven"><b>Úroveň ${P.uroven}</b><i><u style="width:${Math.min(100, (P.xp / xpNa(P.uroven)) * 100)}%"></u></i><span>${cislo(P.xp)} / ${cislo(xpNa(P.uroven))}</span></div>
    <div class="i2-sloty">${Object.entries(TYPY)
      .map(([typ, n]) => {
        const v = nasazena(typ);
        return `<div>${v ? policko(v, 'i2-velke') : `<span class="i2-pole i2-velke i2-prazdne">${typ === 'rohy' ? img(def('rohy')) : IKONY[typ]}</span>`}<small>${n}</small></div>`;
      })
      .join('')}</div>
    <div class="i2-udaje">${udaj('Životy', cislo(H.zivoty))}${udaj('Bič', cislo(H.bic.dmg * H.poskozeni))}${udaj('Meč', cislo(H.mec.dmg * H.poskozeni))}${udaj('Kritický zásah', proc(H.kriticky))}${udaj('Obrana', proc(H.odolnost))}${udaj('Vysávání', proc(H.vysavani))}</div>
    <h3>Podoba</h3><div class="i2-pod"><button data-a="podoba:ohen"${podoba() ? '' : ' class="je"'}>Ohnivý</button><button data-a="podoba:modry"${smiModry() ? (podoba() === 1 ? ' class="je"' : '') : ' disabled'}>${smiModry() ? 'Modrý' : 'Modrý (svrhni Gandalfa Šedého)'}</button><button data-a="podoba:bily"${smiBily() ? (podoba() === 2 ? ' class="je"' : '') : ' disabled'}>${smiBily() ? 'Bílý' : 'Bílý (najdi své jméno)'}</button></div>${P.hotovo.stary_hvozd ? '<p class="i2-body">Pero Toma Bombadila: běháš o 8 % rychleji.</p>' : ''}
    <h3>Batoh</h3>
    <div class="i2-batoh">${P.veci.map(v => policko(v)).join('')}${sv.map(s => `<button class="i2-pole${vybrano === s ? ' je' : ''}" data-a="vyber:${s.id}" aria-label="${s.n}">${img(s)}<b>${P.svitky[s.id]}×</b></button>`).join('')}${'<span class="i2-pole"></span>'.repeat(volna)}</div>
    <div class="i2-popis">${popis()}</div>`;
}
function popis() {
  const q = vybrano;
  if (!q) return `<p>${P.veci.length || P.svitky.svitek || P.svitky.blessed ? 'Klikni na věc a uvidíš, co umí.' : 'Zatím nic nemáš. Věci a svitky padají z nepřátel v síni nebo je získáš na trpasličím tržišti v Morii.'}</p>`;
  if (!q.u) return `<h4>${q.n}</h4><p>${q.d}</p><div class="i2-tl"><button class="hl" data-a="kov:${q.id}">Vylepšit věc</button></div>`;
  const d = def(q.id),
    svitku = P.svitky.svitek + P.svitky.blessed;
  return `<h4>${nazev(q)}</h4><p>${ucinek(d, q.en)}. ${d.d}</p><div class="i2-tl"><button class="hl" data-a="nasad:${q.u}">${jeNasazena(q) ? 'Sundat' : 'Nasadit'}</button>
    <button data-a="kov:${q.u}"${svitku && q.en < ENCH_MAX ? '' : ' disabled'}>${q.en >= ENCH_MAX ? 'Nejvyšší enchant' : svitku ? 'Vylepšit' : 'Vylepšit (chybí svitek)'}</button></div>`;
}
const stupne = l => `<span class="i2-stupne">${Array.from({ length: MAX_SKILL }, (_, i) => `<i${i < l ? ' class="je"' : ''}></i>`).join('')}</span>`;
function skilly() {
  const n = strom ? P.body : P.bodyP,
    zalozka = (id, jm, b, je) => `<button data-a="strom:${id}"${je ? ' class="je"' : ''}>${jm}${b ? `<em>${b}</em>` : ''}</button>`;
  return `<div class="i2-pod">${zalozka('schopnosti', 'Aktivní', P.body, strom)}${zalozka('pasivky', 'Pasivní', P.bodyP, !strom)}</div>
    <p class="i2-body">${n ? `Volné body: <b>${n}</b>` : P.uroven < MAX_UROVEN ? 'Každá úroveň: 1 bod sem a 1 do ' + (strom ? 'pasivních.' : 'aktivních.') : ''}</p>${strom ? stromek() : pasivky()}`;
}
// tři větve; čára mezi schopnostmi svítí, když je ta předchozí naučená
function stromek() {
  const vetve = [...new Set(SKILLY.map(s => s.vetev))],
    rada = v => {
      const ven = [SKILLY.find(s => s.vetev === v && !s.po)];
      for (let d; (d = SKILLY.find(s => s.po === ven[ven.length - 1].id)); ) ven.push(d);
      return ven;
    },
    s = SKILLY.find(q => q.id === skill),
    l = P.skilly[s.id],
    proc = chybiSkill(s);
  return `<div class="i2-strom">${vetve
    .map(
      v =>
        `<div><h3>${v}</h3>${rada(v)
          .map(q => {
            const u = P.skilly[q.id];
            return `<button class="i2-uzel${q.po ? ' i2-po' : ''}${q === s ? ' je' : ''}${u ? '' : ' i2-neumi'}${chybiSkill(q) ? '' : ' i2-jde'}" data-a="skill:${q.id}"><span class="i2-ik">${IKONY[q.id]}</span><b>${q.n}</b>${stupne(u)}</button>`;
          })
          .join('')}</div>`
    )
    .join('')}</div>
    <div class="i2-popis"><h4>${s.n}${DOTYK ? '' : ` <kbd>${s.kl}</kbd>`}</h4><p>${DOTYK ? s.p.replace('mezerník', 'tlačítko') : s.p}<br><span class="i2-dal">${s.c(s.h(Math.max(1, l)))}${l && l < MAX_SKILL ? `<br>Další stupeň: ${s.c(s.h(l + 1))}` : ''}</span></p>
    <div class="i2-tl"><button data-a="nauc:${s.id}"${proc ? ' disabled' : ' class="hl"'}>${proc || (l ? 'Vylepšit' : 'Naučit')}</button></div></div>`;
}
function pasivky() {
  return PASIVKY.map(s => {
    const l = P.pasivky[s.id],
      proc = chybiPasivka(s);
    return `<div class="i2-skill${l ? '' : ' i2-neumi'}"><span class="i2-ik">${IKONY[s.id]}</span><div><h4>${s.n}</h4>${stupne(l)}
      <p class="i2-dal">${l ? s.c(l) : 'Na 1. stupni: ' + s.c(1)}${l && l < MAX_SKILL ? `<br>Další stupeň: ${s.c(l + 1)}` : ''}</p></div>
      <button data-a="naucP:${s.id}"${proc ? ' disabled' : ' class="hl"'}>${proc || (l ? 'Vylepšit' : 'Naučit')}</button></div>`;
  }).join('');
}
function obchod() {
  const zbozi = [...SVITKY, ...PREDMETY.filter(p => p.cena)];
  return `<p class="i2-body">${zprava || 'Trpaslíci utekli, výheň zůstala. Za zlato si tu vezmeš nebo ukováš, co chceš.'}</p>
    <div class="i2-skill"><span class="i2-pole"><img src="obrazky/znak-ohen.webp?v=${BUILD}" alt=""></span><div><h4>Srdce ohně <small>máš ${P.navic} ze ${NAVIC.max}</small></h4><p>Život navíc: když padneš, hned vstaneš s plnými životy.</p></div>
      <button data-a="navic"${P.navic >= NAVIC.max || P.zlato < NAVIC.cena ? ' disabled' : ' class="hl"'}>${zlato(NAVIC.cena)}</button></div>${zbozi
    .map(d => {
      const mam = d.typ ? P.veci.filter(v => v.id === d.id).length : P.svitky[d.id];
      return `<div class="i2-skill"><span class="i2-pole">${img(d)}</span><div><h4>${d.n}${mam ? ` <small>máš ${mam}×</small>` : ''}</h4><p>${d.typ ? ucinek(d, 0) + '.' : d.d}</p></div>
      <button data-a="kup:${d.id}"${P.zlato < d.cena ? ' disabled' : ' class="hl"'}>${zlato(d.cena)}</button></div>`;
    })
    .join('')}`;
}
// enchant: svitek vlevo, věc vpravo, srazí se a buď zazáří, nebo rupne
function kovarna() {
  const { v, d, svitek, faze } = kov,
    s = def(svitek),
    en = faze === 'jede' ? kov.en : v ? v.en : 0,
    max = v && en >= ENCH_MAX,
    risk = svitek === 'blessed' ? 0 : rizikoNa(en + 1);
  let dole;
  if (!d) {
    const L = P.veci.filter(x => x.en < ENCH_MAX);
    dole = `<p>${L.length ? 'Kterou věc chceš vylepšit?' : 'Nemáš věc, která by šla vylepšit.'}</p><div class="i2-batoh">${L.map(x => `<button class="i2-pole"${zar(x.en)} data-a="doKovu:${x.u}" aria-label="${nazev(x)}">${img(def(x.id))}${x.en ? `<b>+${x.en}</b>` : ''}</button>`).join('')}</div>`;
  } else if (faze === 'jede') dole = '<p>&nbsp;</p><div class="i2-tl"></div>';
  else if (faze === 'rupl') dole = `<h4 class="i2-zle">Věc rupla</h4><p>${d.n} je pryč.</p><div class="i2-tl"><button data-a="jinaVec">Jiná věc</button></div>`;
  else {
    const ma = P.svitky[svitek] > 0;
    dole = `<h4${faze === 'uspech' ? ' class="i2-ok"' : ''}>${faze === 'uspech' ? 'Povedlo se: ' : ''}${nazev(v)}</h4>
      <p>${max ? 'Víc už to nejde.' : `Na +${en + 1}: ${risk ? `<b class="i2-zle">${risk} % že věc rupne a zmizí</b>` : '<b class="i2-ok">bez rizika</b>'}`}</p>
      <div class="i2-tl"><button class="hl" data-a="vylepsi"${ma && !max ? '' : ' disabled'}>${ma || max ? 'Vylepšit' : 'Došly svitky'}</button><button data-a="jinaVec">Jiná věc</button></div>`;
  }
  return `<div class="i2-kov"><div class="i2-kovarna i2-${faze}"><button class="i2-x" data-a="zavriKov" aria-label="Zavřít">×</button><h2>Enchant</h2>
    <div class="i2-scena"><span class="i2-pole i2-svitek">${img(s)}</span><span class="i2-pole i2-vec"${zar(en)}>${d ? img(d) + (en && faze !== 'rupl' ? `<b>+${en}</b>` : '') : '?'}</span></div>
    <div class="i2-svitky">${SVITKY.map(x => `<button data-a="svitek:${x.id}"${x.id === svitek ? ' class="je"' : ''}${faze === 'jede' ? ' disabled' : ''}>${img(x)}<span>${x.n}</span><b>${P.svitky[x.id]}×</b></button>`).join('')}</div>${dole}</div></div>`;
}
