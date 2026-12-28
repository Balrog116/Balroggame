/* Hlavní menu Hry 2, okno nastavení (i z pauzy) a okno nápovědy. Za menu stojí živý Balrog (hra.js, S.menu). */
import { NAPOVEDA } from './napoveda.js';
import { SET, ulozNastaveni } from './nastaveni.js';
import { P } from './postava.js';
import { IKONY } from './rozhrani.js';
import { celaObrazovka, DOTYK, prepniObrazovku, S } from './stav.js';
import { dalsiMisto, dobyto, PRIBEH, znovuVyuku } from './ukol.js';
import { MISTA } from './mista.js';
import { zvuk } from './zvuky.js';
import { srovnejPohled, vypniVR, zjistiVR } from './vr.js';

const POLOZKY = [
  ['hrat', 'hrat', 'Hrát'],
  ['napoveda', 'skilly', 'Jak se hraje'],
  ['nastaveni', 'nastaveni', 'Nastavení'],
  ['jina', 'odejit', 'Výběr her']
];
// karty nastavení: [název, ikona, [[klíč v SET, název, druh, volby, vysvětlení]]]
const KARTY = [
  ['Zvuk', 'zvuk', [
    ['hudba', 'Hudba', 'pruh', [0, 100, 5]],
    ['efekty', 'Zvuky', 'pruh', [0, 100, 5]],
    ['hlasy', 'Hlasy postav', 'pruh', [0, 100, 5]],
    ['titulky', 'Titulky', 'prepinac', 0, 'Text k tomu, co postavy říkají']
  ]],
  ['Obraz', 'nastaveni', [
    ['kvalita', 'Kvalita obrazu', 'vyber', ['Automatická', 'Nízká', 'Vysoká'], 'Automatická se přizpůsobí rychlosti zařízení'],
    ['mapka', 'Minimapa a ukazatel cesty', 'prepinac'],
    ['cela', 'Celá obrazovka', 'cela'],
    ['fps', 'Snímky za sekundu', 'prepinac']
  ]],
  ['Ovládání', 'hrat', [
    ['zaZady', 'Kamera drží za Balrogem' + (DOTYK ? '' : ' (Z)'), 'prepinac'],
    ...(DOTYK ? [['tlacitka', 'Velikost tlačítek', 'pruh', [70, 130, 5]], ['levak', 'Joystick vpravo', 'prepinac', 0, 'Pro leváky']] : []),
    ['vibrace', 'Vibrace', 'prepinac', 0, 'Telefon i ovladač']
  ]],
  ['VR brýle', 'cela', [...(DOTYK ? [['vrPosun', 'Půlky obrazu k sobě', 'pruh', [-20, 20, 2]]] : []), ['', '', 'vr']]]
];
let menu, okno, rada, vrZpet;
let karta = 0,
  kapitola = 0;

const VEN = '../index.html#volba'; // výběr mezi Hrou 1 a Hrou 2
export function postavMenu(obal, { nick, hraj, vr }) {
  menu = document.createElement('div');
  menu.className = 'm2';
  menu.hidden = true;
  menu.innerHTML = `<div class="m2-nabidka"><header><h1>Balrog</h1><p class="m2-pod">Stín Středozemě</p></header>
    <nav>${POLOZKY.map(([id, ik, t], i) => `<button data-m="${id}"${i ? '' : ' class="je"'}>${IKONY[ik]}<span>${t}</span></button>`).join('')}</nav>
    <div class="m2-postup"></div></div>`;
  okno = document.createElement('div');
  okno.className = 'm2-okno';
  okno.hidden = true;
  rada = document.createElement('div');
  rada.className = 'm2-okno m2-napoveda';
  rada.hidden = true;
  obal.append(menu, okno, rada);
  menu.nick = nick;
  const akce = {
    hrat() {
      menu.hidden = true;
      hraj();
    },
    napoveda: otevriNapovedu,
    nastaveni: otevriNastaveni,
    jina: () => (location.href = VEN)
  };
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    zvuk('klik');
    akce[b.dataset.m]();
  });
  menu.addEventListener('pointerover', e => e.target.closest('[data-m]') && oznac(e.target.closest('[data-m]')));
  okno.addEventListener('input', e => {
    const p = e.target,
      k = p.dataset.k;
    if (!k) return;
    SET[k] = p.type === 'checkbox' ? +p.checked : +p.value;
    if (k === 'hudba' || k === 'efekty') SET.ticho = 0;
    if (p.type === 'range') napln(p);
    ulozNastaveni();
  });
  okno.addEventListener('change', e => {
    if ('cela' in e.target.dataset) prepniObrazovku();
    zvuk('klik');
  });
  zjistiVR();
  vrZpet = async () => {
    zvuk('klik');
    const h = await vr();
    kresliNastaveni();
    const p = okno.querySelector('.m2-vrp');
    if (p && h) p.textContent = h;
    if (S.vr) zavriNastaveni();
  };
  // na telefonu v brýlích: křížek a srovnání pohledu mezi půlkami obrazu
  const listy = document.createElement('div');
  listy.id = 'vrlista';
  listy.innerHTML = '<button aria-label="Srovnat pohled">◎</button><button aria-label="Vypnout VR">×</button><p>Otoč telefon na šířku a vlož ho do brýlí</p>';
  document.body.append(listy);
  listy.children[0].addEventListener('click', srovnejPohled);
  listy.children[1].addEventListener('click', vypniVR);
  okno.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === okno || (b && 'zavri' in b.dataset)) return zavriNastaveni();
    if (!b) return;
    if ('vr' in b.dataset) return vrZpet();
    if (b.dataset.karta) {
      karta = +b.dataset.karta;
      zvuk('klik', { sila: 0.6 });
      kresliNastaveni();
    }
  });
  rada.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === rada || (b && 'zavri' in b.dataset)) return zavriNastaveni();
    if (!b) return;
    zvuk('klik', { sila: 0.6 });
    if ('vyuka' in b.dataset) {
      znovuVyuku();
      b.querySelector('span').textContent = 'Začne hned v Morii';
      b.disabled = true;
    } else if (b.dataset.karta) {
      kapitola = +b.dataset.karta;
      kresliNapovedu();
    }
  });
  addEventListener('keydown', e => {
    if (S.nastaveni) {
      const o = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
      if (o && !/^(INPUT|SELECT)$/.test((document.activeElement || {}).tagName)) {
        const L = [...(rada.hidden ? okno : rada).querySelectorAll('nav button')];
        L[(L.findIndex(b => b.classList.contains('je')) + o + L.length) % L.length].click();
      } else if (e.code === 'Escape') zavriNastaveni();
      else return;
    } else if (!menu.hidden && S.menu) {
      const b = [...menu.querySelectorAll('[data-m]')],
        i = b.findIndex(x => x.classList.contains('je')),
        o = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code];
      if (o) {
        oznac(b[(i + o + b.length) % b.length]);
        zvuk('klik', { sila: 0.5 });
      } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) b[i].click();
      else return;
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation(); // stejný stisk už nesmí vzít hra
  });
}
const hlava = (nadpis, L, je) => `<header><h2>${nadpis}</h2><button class="m2-x" data-zavri aria-label="Zavřít">×</button></header>
  <nav>${L.map(([n, ik], i) => `<button data-karta="${i}"${i === je ? ' class="je"' : ''}>${IKONY[ik] || ''}<span>${n}</span></button>`).join('')}</nav>`;
function kresliNastaveni() {
  okno.innerHTML = `<div class="m2-karta" role="dialog" aria-label="Nastavení">${hlava('Nastavení', KARTY, karta)}
    <div class="m2-telo">${KARTY[karta][2].map(radek).join('')}</div><footer><button data-zavri class="je"><span>Hotovo</span></button></footer></div>`;
  okno.querySelectorAll('[type=range]').forEach(napln);
}
function kresliNapovedu() {
  rada.innerHTML = `<div class="m2-karta m2-siroka" role="dialog" aria-label="Jak se hraje">${hlava('Jak se hraje', NAPOVEDA.map(([ik, n]) => [n, ik]), kapitola)}
    <div class="m2-telo">${NAPOVEDA[kapitola][2]()}</div><footer><button data-vyuka><span>Zopakovat výuku</span></button><button data-zavri class="je"><span>Hotovo</span></button></footer></div>`;
}
function napln(p) {
  p.style.setProperty('--v', ((p.value - p.min) / (p.max - p.min)) * 100 + '%');
  p.nextElementSibling.textContent = p.value + ' %';
}
function radek([k, nazev, druh, v, vysvetleni]) {
  if (druh === 'vr')
    return `<p class="m2-text">Hra ve virtuální realitě: v brýlích s prohlížečem (Quest a podobné), nebo s telefonem vloženým do brýlí. Rozhlížíš se hlavou, hraje se ovladačem.</p>
      <button data-vr type="button" class="m2-velke"><span>${S.vr ? 'Vypnout VR' : 'Zapnout VR'}</span></button><p class="m2-vrp"></p>`;
  const h = SET[k];
  return `<label class="m2-radek"><span>${nazev}${vysvetleni ? `<small>${vysvetleni}</small>` : ''}</span>${
    druh === 'pruh'
      ? `<input type="range" data-k="${k}" min="${v[0]}" max="${v[1]}" step="${v[2]}" value="${h}"><output>${h} %</output>`
      : druh === 'vyber'
        ? `<select data-k="${k}">${v.map((t, i) => `<option value="${i}"${i === h ? ' selected' : ''}>${t}</option>`).join('')}</select>`
        : druh === 'cela'
          ? `<input type="checkbox" data-cela${celaObrazovka() ? ' checked' : ''}>`
          : `<input type="checkbox" data-k="${k}"${h ? ' checked' : ''}>`
  }</label>`;
}
function oznac(b) {
  menu.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('je', x === b));
}
export function ukazMenu() {
  menu.hidden = false;
  const d = dalsiMisto(),
    n = dobyto();
  menu.querySelector('[data-m=hrat] span').textContent = n || P.vyuka ? 'Pokračovat' : 'Hrát';
  menu.querySelector('.m2-postup').innerHTML = `<p><b></b> · úroveň ${P.uroven}</p><div class="m2-dily">${PRIBEH.map(p => `<i${P.hotovo[p[1]] ? ' class="je"' : ''}></i>`).join('')}</div>
    <p>Dobyto ${n} z ${PRIBEH.length} míst. ${d ? 'Další cíl: ' + (d[0] === 'sin' ? 'Hlubší síně Morie' : MISTA[d[0]].n) : 'Středozem je tvoje.'}</p>`;
  menu.querySelector('.m2-postup b').textContent = menu.nick;
}
export function otevriNastaveni() {
  S.nastaveni = true;
  document.body.classList.add('oknoN');
  kresliNastaveni();
  okno.hidden = false;
}
export function otevriNapovedu() {
  S.nastaveni = true;
  document.body.classList.add('oknoN');
  kresliNapovedu();
  rada.hidden = false;
}
export function zavriNastaveni() {
  S.nastaveni = false;
  document.body.classList.remove('oknoN');
  okno.hidden = rada.hidden = true;
}
