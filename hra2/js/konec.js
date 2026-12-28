/* Dva konce příběhu: po Sauronovi se v Barad-dûru otevře okno s volbou. Bez Jednoho prstenu (frodo.js) jde vybrat jen trůn a ukáže se nápověda, kde Prsten je.
   P.titul = jak se Balrog od té chvíle jmenuje (rozhrani.js), P.hotovo.konec_pan / konec_ohen = který konec hráč viděl, konec_ohen odemkne bílou podobu. */
import { P, prepocitej, ulozPostavu } from './postava.js';
import { znak } from './rozhrani.js';
import { maPrsten } from './rise.js';
import { S } from './stav.js';
import { zvuk } from './zvuky.js';

export const JMENO = 'Nárendur'; // pravé jméno Balroga: „služebník ohně“ (vymyšlené pro tuhle hru)
const KONCE = {
  trun: { titul: '', h: 'Temná věž má nového pána', v: ['Oko zhaslo a jeho trůn zůstal prázdný.', 'Skřeti, lidé i trollové poklekli před ohněm z Morie.', 'Něco ale chybí. Prsten, který Oko tak dlouho hledalo, tu není.'] },
  pan: { titul: 'Pán Prstenů', hotovo: 'konec_pan', h: 'Nový Pán Prstenů', v: ['Prsten se rozžhavil a sevřel tvůj dráp, jako by na tebe čekal.', 'Devět jezdců se sklonilo. Vojska Mordoru zvedla prapory s hořícími rohy.', 'Nad Barad-dûrem se znovu rozhořelo Oko. Tentokrát je tvoje.', 'Středozem má nového pána.'] },
  ohen: { titul: JMENO, hotovo: 'konec_ohen', h: 'Služebník ohně', v: ['Zlato se rozteklo v ohni, ze kterého vzešlo.', 'A v tom ohni zaznělo jméno. Tvoje. Starší než Moria i než tma.', `Než tě Morgoth zlákal do stínu, sloužil jsi světlu a říkali ti ${JMENO}.`, 'Stín z tebe spadl. Zůstal jen oheň, čistý jako na počátku světa.'] }
};
let okno = null,
  hotovoCb = () => {};

export function konecKrok(k, dt) {
  if (!k.boj.hotovo || k.konecByl || S.vr === 'xr') return;
  if ((k.konecT = (k.konecT || 0) + dt) < 10) return;
  k.konecByl = true;
  hotovoCb = () => k.vybaveno();
  otevriKonec();
}
function postav() {
  okno = document.createElement('div');
  okno.className = 'k4';
  okno.hidden = true;
  document.getElementById('hra').append(okno);
  okno.addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    zvuk('klik');
    if (b.dataset.k === 'zavri') zavriKonec();
    else pribeh(b.dataset.k);
  });
  addEventListener(
    'keydown',
    e => {
      if (S.okno !== 'konec' || /^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Enter', 'Space'].includes(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape' && !e.repeat) zavriKonec();
    },
    true
  );
}
export function otevriKonec() {
  if (!okno) postav();
  S.okno = 'konec';
  const ma = maPrsten('jeden');
  okno.innerHTML = `<div class="k4-okno"><div class="b3-znak">${znak('znak-ohen')}</div><h1>${ma ? 'Prsten ti leží v dlani' : 'Sauron padl'}</h1>
    <p>${ma ? 'Hora osudu hučí pod věží. Co s ním uděláš?' : 'Trůn Temné věže je prázdný.'}</p><div class="k4-volby">${
      ma
        ? '<button data-k="pan"><b>Nasadit Prsten</b><span>Vládnout všemu, co má stín.</span></button><button data-k="ohen"><b>Hodit Prsten do ohně</b><span>Oheň si něco pamatuje. Něco o tobě.</span></button>'
        : '<button data-k="trun"><b>Usednout na trůn</b><span>Středozem ti leží u nohou.</span></button><button disabled><b>Druhý konec</b><span>Chybí ti Jeden prsten. Půlčík, který ho nese, se plíží v ohni Hory osudu.</span></button>'
    }</div></div>`;
  okno.hidden = false;
  zvuk('portal');
}
function pribeh(id) {
  const K = KONCE[id];
  if (K.hotovo) {
    P.hotovo[K.hotovo] = 1;
    P.titul = K.titul;
    P.modry = id === 'ohen' ? 2 : P.modry === 2 ? 0 : P.modry;
    prepocitej();
    ulozPostavu();
    hotovoCb();
    document.querySelector('[data-titul]').textContent = P.titul;
  }
  const jiny = id === 'pan' ? 'ohen' : 'pan';
  okno.innerHTML = `<div class="k4-okno k4-pribeh k4-${id}"><h1>${K.h}</h1>${K.v.map((v, i) => `<p style="animation-delay:${0.6 + i * 2.1}s">${v}</p>`).join('')}
    <div class="k4-volby" style="animation-delay:${0.8 + K.v.length * 2.1}s"><button data-k="zavri"><b>${K.titul ? 'Jsem ' + K.titul : 'Pokračovat'}</b><span>${
      K.titul ? (P.hotovo['konec_' + jiny] ? 'Oba konce už znáš.' : 'Jiný konec uvidíš, když Saurona porazíš znovu.') : 'Najdi půlčíka na Hoře osudu a vrať se.'
    }</span></button></div></div>`;
  zvuk(id === 'ohen' ? 'vlna_hotova' : 'vyhra');
}
export function zavriKonec() {
  S.okno = '';
  okno.hidden = true;
}
