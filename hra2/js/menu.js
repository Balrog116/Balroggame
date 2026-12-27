/* Hlavní menu Hry 2 a okno nastavení (nastavení se otevírá i z pauzy). Za menu stojí živý Balrog (hra.js, S.menu). */
import { SET, ulozNastaveni } from './nastaveni.js';
import { IKONY } from './rozhrani.js';
import { celaObrazovka, DOTYK, prepniObrazovku, S } from './stav.js';
import { zvuk } from './zvuky.js';
import { srovnejPohled, vypniVR, zjistiVR } from './vr.js';

const POLOZKY = [
  ['hrat', 'hrat', 'Hrát'],
  ['nastaveni', 'nastaveni', 'Nastavení'],
  ['jina', 'odejit', 'Zpět na výběr her']
];
// [klíč v SET, název, druh, volby]
const VOLBY = [
  ['hudba', 'Hudba', 'pruh', [0, 100, 5]],
  ['efekty', 'Zvuky', 'pruh', [0, 100, 5]],
  ['kvalita', 'Kvalita obrazu', 'vyber', ['Automatická', 'Nízká', 'Vysoká']],
  ['zaZady', 'Kamera za Balrogem' + (DOTYK ? '' : ' (Z)'), 'prepinac'],
  ...(DOTYK
    ? [
        ['tlacitka', 'Velikost tlačítek', 'pruh', [70, 130, 5]],
        ['levak', 'Joystick vpravo', 'prepinac']
      ]
    : []),
  ['vibrace', 'Vibrace', 'prepinac'],
  ...(DOTYK ? [['vrPosun', 'VR: půlky obrazu k sobě', 'pruh', [-20, 20, 2]]] : []),
  ['fps', 'Ukazovat snímky za sekundu', 'prepinac']
];
let menu, okno;

const VEN = '../index.html#volba'; // výběr mezi Hrou 1 a Hrou 2
export function postavMenu(obal, { nick, hraj, vr }) {
  menu = document.createElement('div');
  menu.className = 'm2';
  menu.hidden = true;
  menu.innerHTML = `<div class="m2-nabidka"><h1>Balrog</h1><p class="m2-pod">Hra 2</p>
    ${POLOZKY.map(([id, ik, t], i) => `<button data-m="${id}"${i ? '' : ' class="je"'}>${IKONY[ik]}<span>${t}</span></button>`).join('')}
    <p class="m2-kdo">Hraje <b></b></p></div>`;
  menu.querySelector('b').textContent = nick;
  okno = document.createElement('div');
  okno.className = 'm2-okno';
  okno.hidden = true;
  okno.innerHTML = `<div class="m2-karta" role="dialog" aria-label="Nastavení"><h2>Nastavení</h2>${VOLBY.map(radek).join('')}
    <label class="m2-radek"><span>Celá obrazovka</span><input type="checkbox" data-cela></label>
    <button data-vr type="button"><span>VR brýle</span><em>zapnout</em></button><p class="m2-vrp" hidden></p>
    <button data-zavri class="je"><span>Hotovo</span></button></div>`;
  obal.append(menu, okno);
  const akce = {
    hrat() {
      menu.hidden = true;
      hraj();
    },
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
    if (p.type === 'range') p.nextElementSibling.textContent = p.value + ' %';
    ulozNastaveni();
  });
  okno.addEventListener('change', e => {
    if ('cela' in e.target.dataset) prepniObrazovku();
    zvuk('klik');
  });
  const vrB = okno.querySelector('[data-vr]'),
    vrP = okno.querySelector('.m2-vrp');
  zjistiVR();
  vrB.addEventListener('click', async () => {
    zvuk('klik');
    const h = await vr();
    vrB.lastChild.textContent = S.vr ? 'vypnout' : 'zapnout';
    vrP.hidden = !h;
    vrP.textContent = h;
    if (S.vr) zavriNastaveni();
  });
  // na telefonu v brýlích: křížek a srovnání pohledu mezi půlkami obrazu
  const listy = document.createElement('div');
  listy.id = 'vrlista';
  listy.innerHTML = '<button aria-label="Srovnat pohled">◎</button><button aria-label="Vypnout VR">×</button><p>Otoč telefon na šířku a vlož ho do brýlí</p>';
  document.body.append(listy);
  listy.children[0].addEventListener('click', srovnejPohled);
  listy.children[1].addEventListener('click', vypniVR);
  okno.addEventListener('click', e => (e.target === okno || e.target.closest('[data-zavri]')) && zavriNastaveni());
  addEventListener('keydown', e => {
    if (S.nastaveni) {
      if (e.code !== 'Escape') return;
      zavriNastaveni();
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
function radek([k, nazev, druh, v]) {
  const h = SET[k];
  return `<label class="m2-radek"><span>${nazev}</span>${
    druh === 'pruh'
      ? `<input type="range" data-k="${k}" min="${v[0]}" max="${v[1]}" step="${v[2]}" value="${h}"><output>${h} %</output>`
      : druh === 'vyber'
        ? `<select data-k="${k}">${v.map((t, i) => `<option value="${i}"${i === h ? ' selected' : ''}>${t}</option>`).join('')}</select>`
        : `<input type="checkbox" data-k="${k}"${h ? ' checked' : ''}>`
  }</label>`;
}
function oznac(b) {
  menu.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('je', x === b));
}
export const ukazMenu = () => (menu.hidden = false);
export function otevriNastaveni() {
  S.nastaveni = true;
  okno.querySelector('[data-k=zaZady]').checked = !!SET.zaZady; // mění se i klávesou Z
  okno.querySelector('[data-vr] em').textContent = S.vr ? 'vypnout' : 'zapnout';
  okno.querySelector('[data-cela]').checked = celaObrazovka();
  okno.hidden = false;
}
export function zavriNastaveni() {
  S.nastaveni = false;
  okno.hidden = true;
}
