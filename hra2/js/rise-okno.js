/* Karta Říše v okně postavy (inventar.js): Stavby, Vojsko, Výpravy a Moc (strach, prsteny, města, runy, směna). Pravidla a čísla jsou v rise.js.
   Obrázky obrazky/rise/*.webp dělá 3d/rise/obrazky.py z modelů hry. risKrok() běží jednou za vteřinu, dokud je karta otevřená: jen přepisuje odpočty. */
import { P } from './postava.js';
import * as R from './rise.js';
import { S } from './stav.js';
import { BUILD } from './verze.js';
import { zvuk } from './zvuky.js';

let karta = 'stavby',
  dil = 'Doly',
  zprava = '',
  vyber = {}, // na výpravu: jednotka → díl 0, 0.5, 1 (nic = všichni)
  smena = ['hlina', 'zelezo'];

const cislo = n => (n >= 100000 ? Math.floor(n / 1000).toLocaleString('cs') + ' tis.' : Math.floor(n).toLocaleString('cs')),
  obr = id => `<img src="obrazky/rise/${id}.webp?v=${BUILD}" alt="" draggable="false">`,
  ZDROJ = Object.fromEntries(R.STAVBY.filter(s => s.dela).map(s => [s.dela[0], s.id])), // surovina se ukazuje obrázkem svého dolu
  sur = id => R.SUROVINY.find(s => s.id === id),
  ted = () => Date.now() / 1000;
export function doba(s) {
  s = Math.max(0, Math.ceil(s));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${m} min` : m ? `${m} min${m < 10 && s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
}
const odpocet = t => `<b class="r2-cas" data-do="${t}">${doba(t - ted())}</b>`,
  cena = c => `<span class="r2-cena">${Object.entries(c).map(([id, n]) => `<i class="${R.mam(id) >= n ? '' : 'malo'}" title="${sur(id).n}">${obr(ZDROJ[id])}${cislo(n)}</i>`).join('')}</span>`,
  tl = (a, t, proc) => `<button data-a="${a}"${proc ? ' disabled' : ' class="hl"'}>${proc || t}</button>`,
  radek = (id, n, popis, tlacitko, trida = '') => `<div class="r2-vec ${trida}"><span class="r2-obr">${obr(id)}</span><div><h4>${n}</h4>${popis}</div>${tlacitko ? `<div class="r2-tl">${tlacitko}</div>` : ''}</div>`;

export function rise() {
  R.vyuctuj();
  const T = R.stav(),
    rada = R.radaRise(),
    hotovo = T.novych;
  if (karta === 'vypravy') T.novych = 0;
  const K = [['stavby', 'Stavby'], ['armada', 'Vojsko'], ['vypravy', 'Výpravy', hotovo], ['prsteny', 'Moc']];
  return `<div class="r2-sur">${R.SUROVINY.map(s => {
    const n = R.mam(s.id),
      plno = s.id !== 'zlato' && n >= R.strop(),
      h = R.zaHodinu(s.id);
    return `<div class="${plno ? 'plno' : ''}" title="${s.n}">${obr(ZDROJ[s.id])}<b>${cislo(n)}</b><small>${plno ? 'plný sklad' : h ? '+' + cislo(h) + ' / h' : s.n}</small></div>`;
  }).join('')}</div>
  <div class="i2-pod r2-pod">${K.map(([id, n, e]) => `<button data-a="rKarta:${id}"${karta === id ? ' class="je"' : ''}>${n}${e ? `<em>${e}</em>` : ''}</button>`).join('')}</div>
  ${zprava || rada ? `<p class="i2-body r2-rada">${zprava || rada[1]}</p>` : ''}
  ${{ stavby, armada, vypravy, prsteny }[karta](T)}${P.test ? '<div class="i2-tl"><button data-a="rHned">TEST: dokončit všechno hned a naplnit sklad</button></div>' : ''}`;
}
function stavby(T) {
  const fronta = T.stavi.map((s, i) => `<div>${obr(s.id)}<span>${R.STAVBY.find(q => q.id === s.id).n}</span>${i ? '<small>čeká</small>' : odpocet(s.do)}</div>`).join('');
  return `${fronta ? `<div class="r2-fronta">${fronta}</div>` : ''}
    <div class="r2-dily">${[...new Set(R.STAVBY.map(s => s.sk))].map(d => `<button data-a="rDil:${d}"${dil === d ? ' class="je"' : ''}>${d}</button>`).join('')}</div>
    <div class="r2-mriz">${R.STAVBY.filter(s => s.sk === dil).map(s => {
      const l = R.uroven(s.id),
        proc = R.chybiStavba(s),
        co = s.dela ? (l ? `Těží ${cislo(R.zaHodinu(s.dela[0]))} za hodinu` : `Těží ${sur(s.dela[0]).n.toLowerCase()}`) : (l ? '' : 'Na 1. úrovni ') + s.co(Math.max(1, l));
      return radek(s.id, `${s.n} <small>${l || ''}</small>`, `<p>${co}</p>${R.cilUroven(s.id) < R.MAX_STAVBA ? `${cena(R.cenaStavby(s))}<small class="r2-doba">${doba(R.dobaStavby(s))}</small>` : ''}`, tl('rPostav:' + s.id, l ? 'Vylepšit' : 'Postavit', proc), l ? '' : 'neni');
    }).join('')}</div>`;
}
function armada(T) {
  const fronta = T.cvici.map((c, i) => `<div>${obr(c.id)}<span>${R.JEDNOTKY.find(q => q.id === c.id).n} ${c.ks}×</span>${i ? '<small>čeká</small>' : odpocet(c.od + c.kus * c.ks)}</div>`).join('');
  return `${fronta ? `<div class="r2-fronta">${fronta}</div>` : ''}
    <div class="r2-mriz">${R.JEDNOTKY.map(j => {
      const n = T.arm[j.id] || 0,
        proc = R.chybiJednotka(j),
        max = R.nejvic(j);
      return radek(j.id, `${j.n} <small>${n ? n + '×' : ''}</small>`, `<p>Útok ${j.utok}, obrana ${j.obrana}, unese ${j.nos}</p>${cena(j.cena)}<small class="r2-doba">${doba(j.doba * (1 - 0.04 * R.uroven(j.kde[0])))}</small>`,
        proc ? tl('', '', proc) : [1, 10, max].filter((x, i, A) => x <= max && A.indexOf(x) === i).map(x => `<button class="hl" data-a="rCvic:${j.id}/${x}">${x === max && x > 10 ? 'Vše (' + x + ')' : '+' + x}</button>`).join(''), n ? '' : 'neni');
    }).join('')}</div>
    <h3>Velitelé</h3><div class="r2-mriz">${R.VELITELE.map(v => radek(v.id, v.n, `<p>Výprava s ním útočí o ${v.sila * 100} % víc.</p>${T.velitele.includes(v.id) ? '' : cena(v.cena)}`, tl('rNajmi:' + v.id, 'Povolat', R.chybiVelitel(v)), T.velitele.includes(v.id) ? '' : 'neni')).join('')}</div>`;
}
const vybrane = T => Object.fromEntries(R.JEDNOTKY.filter(j => T.arm[j.id] > 0).map(j => [j.id, Math.floor(T.arm[j.id] * (vyber[j.id] ?? 1))]).filter(q => q[1]));
function vypravy(T) {
  const A = vybrane(T),
    doma = R.JEDNOTKY.filter(j => T.arm[j.id] > 0),
    plno = T.vypravy.length >= R.vyprav();
  return `${T.vypravy.length ? `<div class="r2-fronta">${T.vypravy.map(v => `<div>${obr(Object.keys(v.arm)[0])}<span>${R.KRAJE.find(k => k.id === v.kam).n}: ${v.vysledek ? 'cesta domů' : 'táhnou na nepřítele'}</span>${odpocet(v.vysledek ? v.domu : v.bitva)}</div>`).join('')}</div>` : ''}
    <h3>Kdo potáhne</h3>${doma.length ? `<div class="r2-vojsko">${doma.map(j => `<div>${obr(j.id)}<b>${A[j.id] || 0}</b><span>${[[0, '0'], [0.5, '½'], [1, 'vše']].map(([d, t]) => `<button data-a="rDej:${j.id}/${d}"${(vyber[j.id] ?? 1) === d ? ' class="je"' : ''}>${t}</button>`).join('')}</span></div>`).join('')}</div><p class="i2-body">Síla útoku: <b>${cislo(R.utokVojska(A))}</b></p>` : '<p class="i2-body">Doma nemáš žádné vojáky. Vycvič je na kartě Vojsko.</p>'}
    <h3>Kam</h3><div class="r2-mriz">${R.KRAJE.map(k => {
      const o = R.odhad(k, A),
        ceka = R.cekaKraj(k),
        tam = T.vypravy.some(v => v.kam === k.id),
        proc = tam ? 'Vojsko je na cestě' : ceka ? 'Vyrabováno' : !R.vojaku(A) ? 'Nemáš vojsko' : plno ? 'Víc výprav neuneseš' : '',
        r = R.RASY.find(q => q.id === k.zajatci[0]);
      return `<div class="r2-vec r2-kraj${ceka ? ' neni' : ''}"><div><h4>${k.n} <small>${k.slabost}, obrana ${cislo(k.o)}</small></h4>${cena2(k.korist)}<p>${ceka ? `Vzpamatuje se za ${odpocet(T.kraje[k.id])}` : R.vojaku(A) ? `<b class="${o.r >= 1.2 ? 'i2-ok' : 'i2-zle'}">${o.slovo}</b>, cesta tam ${doba(o.cesta)}` : `Zajatci: ${r.n.toLowerCase()}`}</p></div><div class="r2-tl">${tl('rPosli:' + k.id, 'Vyrazit', proc)}</div></div>`;
    }).join('')}</div>
    ${T.zpravy.length ? `<h3>Zprávy</h3>${T.zpravy.map(z => `<p class="r2-zprava"><b>${z.n}</b> ${z.x} <small>před ${doba(ted() - z.t)}</small></p>`).join('')}` : ''}`;
}
const cena2 = c => `<span class="r2-cena">${Object.entries(c).map(([id, n]) => `<i title="${sur(id).n}">${obr(ZDROJ[id])}${cislo(n)}</i>`).join('')}</span>`;
function prsteny(T) {
  const s = Math.round(T.strach),
    ceka = R.cekaZastraseni(),
    ma = R.MESTA.filter(m => T.mesta.includes(m.id)).length,
    zaj = R.RASY.filter(r => T.zajatci[r.id] >= 1);
  return `<h3>Strach</h3><div class="r2-strach"><i style="width:${s}%"></i><b>${s} / 100</b></div>
    <p class="i2-body">Kdo se bojí, ten dře: těžba ${Math.round(R.vykonStrachu() * 100)} %. Strach sám míří k ${R.cilStrachu()}, zvedají ho poražení bossové, výhry a Mučírna.${zaj.length ? ' Zajatci: ' + zaj.map(r => `${r.n.toLowerCase()} ${Math.floor(T.zajatci[r.id])} (${R.pracuji(r) ? 'pracují' : `<span class="i2-zle">utíkají, chtějí strach ${r.mez}</span>`})`).join(', ') + '.' : ''}</p>
    <div class="i2-tl">${tl('rZastras', 'Zastrašit poddané (+20)', ceka ? 'Znovu za ' + doba(ceka) : '')}</div>
    <h3>Prsteny moci</h3><div class="r2-mriz">${R.PRSTENY.map(p => {
      const je = !!P.hotovo[p.hotovo];
      return `<div class="r2-vec${je ? ' r2-prsten' : ' neni'}"><span class="r2-obr"><img src="obrazky/predmety/prsten.webp?v=${BUILD}" alt=""${p.f ? ` style="filter:${p.f}"` : ''}></span><div><h4>${p.n}</h4><p>${p.co}</p>${je ? `<p class="i2-ok">Máš ho. Udrží ${p.mest === 9 ? 'všechna města' : p.mest + ' města'}.</p>` : `<p class="i2-dal">${p.odkud}</p>`}</div></div>`;
    }).join('')}</div>
    <h3>Dobytá města <small>${ma} / ${R.udrzi()}</small></h3><p class="i2-body">Město dobude jen Balrog sám. Trvale ho udrží jen prsten moci.</p><div class="r2-mriz">${R.MESTA.map(m => {
      const je = T.mesta.includes(m.id),
        proc = je ? '' : !P.hotovo[m.hotovo] ? 'Ještě nedobyté' : ma >= R.udrzi() ? 'Chybí prsten' : '';
      return `<div class="r2-vec${je ? ' r2-prsten' : ' neni'}"><span class="r2-obr">${obr(ZDROJ[m.dava[0]])}</span><div><h4>${m.n}</h4><p>${sur(m.dava[0]).n} +${m.dava[1]} za hodinu${m.navic ? ', ' + m.navic : ''}</p></div><div class="r2-tl">${je ? `<button data-a="rMesto:${m.id}">Opustit</button>` : tl('rMesto:' + m.id, 'Ovládnout', proc)}</div></div>`;
    }).join('')}</div>
    <h3>Runy z mithrilu</h3><div class="r2-mriz">${R.RUNY.map(r => {
      const l = T.runy[r.id] || 0;
      return radek('mithrilovy', `${r.n} <small>${l || ''}</small>`, `<p>${l ? '' : 'Na 1. stupni '}${r.co(Math.max(1, l))}</p>${l < 5 ? cena(R.cenaRuny(r)) : ''}`, tl('rRuna:' + r.id, 'Vytesat', R.chybiRuna(r)), l ? '' : 'neni');
    }).join('')}</div>
    ${R.uroven('podmaneni') ? `<h3>Směna</h3><p class="i2-body">Dáš ${sur(smena[0]).n.toLowerCase()}, dostaneš ${sur(smena[1]).n.toLowerCase()}. Kurz ${String(Math.round(R.kurz(R.uroven('podmaneni')) * 100) / 100).replace('.', ',')} : 1 podle hodnoty.</p>
      ${[0, 1].map(i => `<div class="r2-dily r2-smena">${R.SUROVINY.map(q => `<button data-a="rSur:${i}/${q.id}"${smena[i] === q.id ? ' class="je"' : ''}>${obr(ZDROJ[q.id])}</button>`).join('')}</div>`).join('')}
      <div class="i2-tl">${[100, 1000].map(n => `<button data-a="rSmen:${n}"${smena[0] !== smena[1] && R.mam(smena[0]) >= n && R.smenaZa(...smena, n) ? ' class="hl"' : ' disabled'}>${n} za ${smena[0] === smena[1] ? '–' : cislo(R.smenaZa(...smena, n))}</button>`).join('')}</div>` : ''}`;
}

// tlačítka; po každém se okno překreslí (inventar.js). Vrací true, když se změnily hodnoty hrdiny
const hra = (ok, z = 'nabito') => (zvuk(ok ? z : 'klik'), ok),
  pul = a => a.split('/');
export const RISE_AKCE = {
  rKarta: k => ((karta = k), (zprava = ''), zvuk('klik')),
  rDil: d => ((dil = d), zvuk('klik')),
  rPostav: id => hra(R.postav(id), 'koupe'),
  rCvic: a => hra(R.cvic(pul(a)[0], +pul(a)[1]), 'koupe'),
  rNajmi: id => hra(R.najmi(id)),
  rDej: a => ((vyber[pul(a)[0]] = +pul(a)[1]), zvuk('klik')),
  rPosli: id => hra(R.posli(id, vybrane(R.stav())), 'skret_rev'),
  rZastras: () => hra(R.zastras(), 'rev'),
  rMesto: id => hra(R.ovladni(id)),
  rRuna: id => hra(R.vytesej(id)),
  rSur: a => ((smena[+pul(a)[0]] = pul(a)[1]), zvuk('klik')),
  rSmen: n => hra(R.smen(smena[0], smena[1], +n), 'koupe'),
  rHned: () => (R.hned(), zvuk('nabito'))
};
let krokT = 0;
// true = něco doběhlo, okno se má překreslit
export function risKrok(okno) {
  let hotovo = ++krokT % 15 === 0;
  for (const e of okno.querySelectorAll('[data-do]')) {
    const z = e.dataset.do - ted();
    if (z <= 0) hotovo = true;
    else e.textContent = doba(z);
  }
  return hotovo;
}
export const riseNova = () => (R.otevrena() && !S.vyuka ? R.stav().novych : 0);
export const riseJde = () => R.otevrena() && !S.vyuka;
export function otevriRisi(k) {
  karta = k || (R.stav().novych ? 'vypravy' : karta);
  zprava = '';
}
