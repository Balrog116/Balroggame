/* Rozhraní Hry 2: životy, zkušenosti, ohnivý měřič, vlna, označený nepřítel, zlato a kombo, schopnosti, nápisy, pauza, konec a načítání.
   HTML vrstva nad 3D obrazem (vzhled css/hra.css); čísla zásahů, kořist a popisky ve světě kreslí cisla() a znacky() na plátno.
   Do stránky se zapisuje jen to, co se změnilo. Na dotyku se schopnosti kreslí do tlačítek #btns, na počítači do lišty dole.
   Hlavní menu a nastavení jsou v menu.js, inventář v inventar.js. */
import { HRDINA } from './hrdina.js';
import { SET } from './nastaveni.js';
import { CHRLI } from './plamen.js';
import { P, SKILLY, xpNa } from './postava.js';
import { def, obrazek as obrVeci } from './predmety.js';
import { G } from './souboj.js';
import { celaObrazovka, DOTYK, S } from './stav.js';
import { BUILD } from './verze.js';
import { zvuk } from './zvuky.js';

export const pauzaPolozky = () => [
  'Pokračovat',
  'Zvuk: ' + (SET.ticho ? 'vypnutý' : 'zapnutý'),
  'Celá obrazovka: ' + (celaObrazovka() ? 'zapnutá' : 'vypnutá'),
  'Nastavení',
  S.potvrd ? 'Opravdu? Potvrď' : 'Zpět do menu'
];
const svg = (v, w = 48) => `<svg viewBox="0 0 ${w} ${w}" aria-hidden="true">${v}</svg>`,
  dvakrat = p => p + `<g transform="matrix(-1 0 0 1 48 0)">${p}</g>`; // souměrný obrázek z poloviny
export const IKONY = {
  ohen: svg(
    '<path d="M25 3c1 7 11 12 13 23 2 11-5 19-14 19S9 38 10 28c0-6 4-9 5-14 3 2 5 5 5 8 4-5 6-11 5-19z"/><path class="tma" d="M25 24c0 5 6 7 6 13 0 4-3 7-7 7s-7-3-7-7c0-3 2-4 2-7 2 1 3 2 3 4 2-3 3-6 3-10z"/>'
  ),
  bic: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round"><path stroke-width="6" d="M7 42l9-10"/><path stroke-width="3.6" d="M16 32C24 23 31 33 38 28c6-5 3-17-7-18-11-1-15 9-8 12 5 2 9-3 6-6"/><path stroke-width="2" d="M29 16c-3-3-9-3-14-10"/></g><path d="M17 1l-1 7-8-3 5-1z"/>'
  ),
  pritah: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round"><rect x="3" y="33.500" width="13" height="7.500" rx="3.700" stroke-width="3" transform="rotate(-45 9.500 37)"/><rect x="11.500" y="25" width="13" height="7.500" rx="3.700" stroke-width="3" transform="rotate(-45 18 28.700)"/><path stroke-width="4.600" d="M23 24l9-9c5-5 13 1 9 8-3 5-10 5-13 3"/></g><path d="M24 18l9 9-11 5z"/>'
  ),
  skok: svg('<path d="M24 3l16 17h-9v9H17v-9H8z"/><path d="M17 33h14v4H17zM19 41h10v3.500H19z" opacity=".65"/>'),
  dash: svg('<path d="M20 9l17 15-17 15v-9H12V18h8z"/><path d="M2 15h9v4H2zM5 22h5v4H5zM2 29h9v4H2z" opacity=".65"/>'),
  mec: svg('<path d="M42 4l-2 12-20 18-6-6L32 7z"/><path class="tma" d="M37 9L19 28l1.500 1.500z"/><path d="M8 22l18 18-4 2-4-4-7 8-6-6 8-7-4-4z"/>'),
  priskok: svg('<path d="M4 38C8 18 20 9 33 13l1-8 11 14-14 8 1-7C22 18 14 24 11 38z"/><path d="M30 34h16l-4 6H34z" opacity=".65"/>'),
  prsten: svg('<path fill-rule="evenodd" d="M24 15a15 15 0 1 0 .1 0zm0 6a9 9 0 1 1-.1 0z"/><path d="M17 5h14l4 6-11 8-11-8z"/>'),
  brasna: svg('<path d="M16 3l5 4h6l5-4-3 10H19z"/><path d="M18 16h12c10 6 14 14 13 21-1 6-6 8-19 8S6 43 5 37c-1-7 3-15 13-21z"/><path class="tma" d="M24 22l7 9-7 9-7-9z"/>'),
  skilly: svg('<path d="M24 3l6 14 15 1-12 10 4 15-13-8-13 8 4-15L3 18l15-1z"/>'),
  zivot: svg('<path d="M24 42C10 31 4 24 4 16 4 9 9 5 14 5c4 0 8 2 10 7 2-5 6-7 10-7 5 0 10 4 10 11 0 8-6 15-20 26z"/>'),
  obrana: svg('<path d="M24 3l17 6v13c0 11-7 18-17 23C14 40 7 33 7 22V9z"/><path class="tma" d="M24 9v30c7-4 11-9 11-17v-9z"/>'),
  poskozeni: svg('<path d="M6 4l22 19-5 5L4 6zM42 4L20 23l5 5L44 6z"/><path d="M13 27l8 8-3 3-3-2-6 8-5-5 8-6-2-3zM35 27l-8 8 3 3 3-2 6 8 5-5-8-6 2-3z"/>'),
  kriticky: svg('<path d="M24 2l5 12 12-6-5 12 11 5-12 4 6 12-12-5-5 11-5-11-12 5 6-12L1 25l12-5L8 8l11 6z"/>'),
  rychlost: svg('<path d="M18 5h13l-1 19 13 7c3 2 3 7 2 11H15c-1-9 3-14 3-20z"/><path d="M2 14h12v4H2zM5 23h9v4H5zM2 32h9v4H2z" opacity=".65"/>'),
  dobijeni: svg('<path d="M10 3h28v5h-3c0 8-3 12-8 16 5 4 8 8 8 16h3v5H10v-5h3c0-8 3-12 8-16-5-4-8-8-8-16h-3z"/><path class="tma" d="M17 12h14c-1 4-4 7-7 9-3-2-6-5-7-9z"/>'),
  vysavani: svg('<path d="M4 6c13 6 27 6 40 0-1 8-4 12-8 14l-3 14-5-12h-8l-5 12-3-14C8 18 5 14 4 6z"/><path d="M24 29c4 6 6 8 6 11a6 6 0 0 1-12 0c0-3 2-5 6-11z" opacity=".75"/>'),
  zlato: svg('<circle cx="24" cy="24" r="19"/><circle class="tma" cx="24" cy="24" r="13.500"/><path d="M24 14l7 10-7 10-7-10z"/>'),
  kridla: svg(dvakrat('<path d="M23 15C20 8 11 5 1 8c5 5 6 11 5 20 4-4 8-3 10 3 2-4 4-3 7 4z"/>') + '<path d="M24 11l3 5-1 24-2 4-2-4-1-24z"/>'),
  lebka: svg('<path d="M24 5C13 5 7 12 7 21c0 6 3 9 6 11v7h5v-4h3v4h6v-4h3v4h5v-7c3-2 6-5 6-11C41 12 35 5 24 5z"/><path class="tma" d="M13 20l8 3c0 5-7 6-8 2zM35 20l-8 3c0 5 7 6 8 2zM24 27l2 5h-4z"/>'),
  // hlava s rohy obkreslená z modelu (3d/balrog/balrog.py: hlava, rohy) v pohledu zepředu: rohy jdou tlusté rovnou do stran, ohnou se
  // dolů a špičkou míří pod bradu; tmavé čárky jsou články rohu. Neměnit od oka, jen podle modelu
  znak: svg(
    dvakrat(
      '<path opacity=".82" d="M20.500 14.300L17.500 12.800 14.900 11.800 11.900 11.500 10.800 12.200 8.800 10.900 9.200 13 7.700 13.100 6.800 14.100 3.900 13.500 5.400 15.500 4.200 15.900 3.700 17.400.900 17.700 3 19.200 2.100 20.300 2.300 21.600 0 23.300 2.500 23.700 2.400 25 3.100 26.300 1.900 28.300 4.100 27.700 4.500 29 5.700 29.900 5.500 32.300 7.200 31.200 9.300 32.300 9.800 34.400 10.900 33.200 13.200 33.800 14.600 34.700 16.200 37.500 16.300 34 15 31.200 12 29.400 9.700 27.400 8.500 25.400 8.100 23 8.800 21.500 10.300 20.300 12 19.800 14 19.800 17.500 20.500z"/>' +
        '<path fill="none" stroke="#1b0c07" stroke-width=".7" stroke-opacity=".7" d="M12.700 14Q12.300 17 13.200 19.800M8.700 15.500Q9.200 18.200 10.700 20.200M5.700 18.800Q7 20.500 9.100 21.200M4.500 23.200Q6.200 23.500 8.100 22.800M5.500 27.300Q7.300 26.800 8.500 25.300M8.200 30.300Q9.500 29.300 9.900 27.600"/>'
    ) +
      dvakrat(
        '<path stroke="#1b0c07" stroke-width="1.100" stroke-linejoin="round" d="M24.300 12.400L23 13.600H20.400L20.500 15 17.300 15.200 15.500 16.300 15.700 17.800 18.200 19.600 18 21 18.900 22.600 19 25.600 19.500 28.200 20.200 30.200 20.300 32.400 22.700 33.700H24.300z"/>'
      ) +
      dvakrat('<path d="M24.300 12.400L23 13.600H20.400L20.500 15 17.300 15.200 15.500 16.300 15.700 17.800 18.200 19.600 18 21 18.900 22.600 19 25.600 19.500 28.200 20.200 30.200 20.300 32.400 22.700 33.700H24.300z"/>') +
      dvakrat(
        '<path class="tma" d="M16.200 17.800L18.400 19.700 23.300 22.400 24 21.600 24 22.900 22 22.600 18.300 21.100zM20 25.600H24.100V31.800H22.300L21.500 30.300 21 32 20.600 29.600z"/><path d="M20.900 25.400l.5 2.200.6-2.200zM22.600 25.400l.4 1.500.5-1.500z"/>'
      ) +
      dvakrat('<path class="zar" d="M18.300 19.500L22.300 21.800 21.500 22.600 19 21.600zM23.400 23l.300 1.700-1.100-.3zM24.050 27.400L22.700 29.300 24.050 31.400z"/>')
  ),
  hrat: svg('<path d="M12 6l28 18-28 18z"/>'),
  zvuk: svg('<path d="M5 18h9l11-9v30l-11-9H5z"/><path fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" d="M31 17c4 4 4 10 0 14M36 11c8 7 8 19 0 26"/>'),
  cela: svg('<path fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" d="M7 17V7h10M31 7h10v10M41 31v10H31M17 41H7V31"/>'),
  nastaveni: svg('<path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M6 13h16M34 13h8M6 35h8M26 35h16"/><circle cx="28" cy="13" r="6"/><circle cx="20" cy="35" r="6"/>'),
  odejit: svg('<path fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" d="M20 7H8v34h12M19 24h22M32 14l10 10-10 10"/>'),
  znovu: svg('<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M38 16a17 17 0 1 0 3 11"/><path d="M42 5v15H27z"/>')
};
// tlačítka schopností: id jako v postava.js, bt = dotykové tlačítko; čísla mají na liště volná místa pro další
const ZAKLAD = [['pritah', 'bQ', 'Q'], ['bic', 'bE', 'E'], ['dash', 'bF', 'Shift'], ['skok', 'bD', 'Mezerník']],
  CISLA = [['priskok', 'b1', '1'], ['mec', 'b2', '2'], ['ohen', 'b3', '3']],
  SCHOPNOSTI = [...ZAKLAD, ...CISLA].map(([id, bt, kl]) => ({ id, bt, kl, jm: SKILLY.find(s => s.id === id).n })),
  VOLNA = 8; // kolik čísel lišta ukazuje
const VNITREK = i => `<i class="b3-kruh"></i><span class="b3-ik">${IKONY[i]}</span><b class="b3-cd"></b><span class="b3-poc"></span>`;

export function noveRozhrani(obal, { volba, znovu, odejit, pouzij, okno }) {
  const r = document.createElement('div');
  r.className = 'b3' + (DOTYK ? ' b3-dotyk' : '');
  const slot = a => `<div class="b3-slot" title="${a.jm}"><div class="b3-tl" data-s="${a.id}">${VNITREK(a.id)}</div><kbd>${a.kl}</kbd></div>`;
  r.innerHTML = `
  <div class="b3-slabost"></div><div class="b3-bolest"></div>
  <div class="b3-hra">
    <section class="b3-hrac"><div class="b3-znak">${IKONY.znak}<b class="b3-ur" data-uroven></b></div><div class="b3-pruhy">
      <div class="b3-radek"><span>Balrog</span><span class="b3-cislo"><b data-zivot></b> / <i data-max></i></span></div>
      <div class="b3-zivot"><i data-duch></i><i data-plny></i><span data-dilky></span></div>
      <div class="b3-xp"><i data-xp></i></div><div class="b3-hnev"><i data-hnev></i></div><div class="b3-pripraveno">Ohnivá vlna připravena</div></div></section>
    <section class="b3-vlna"><div class="b3-vt" data-vlna></div><div class="b3-pul" data-puly></div>
      <div class="b3-zbyva">${IKONY.lebka}<b data-zbyva></b></div></section>
    <section class="b3-cil" hidden><div><b data-ciln></b><span data-cilu></span></div><div class="b3-zivot"><i data-cilz></i></div></section>
    <section class="b3-skore"><button class="b3-brasna" aria-label="Inventář">${IKONY.brasna}<em data-body hidden></em>${DOTYK ? '' : '<kbd>I</kbd>'}</button>
      <span class="b3-zlato">${IKONY.zlato}<b data-zlato></b></span><div class="b3-kombo"><b data-kombo></b><span>kombo</span><i data-kombot></i></div></section>
    <button class="b3-pouzij" hidden>${DOTYK ? '' : '<kbd>F</kbd>'}<span data-pouzij></span></button>
    ${DOTYK ? '' : `<section class="b3-akce">${SCHOPNOSTI.slice(0, 4).map(slot).join('')}<hr>${SCHOPNOSTI.slice(4).map(slot).join('')}${Array.from({ length: VOLNA - CISLA.length }, (_, i) => `<div class="b3-slot b3-volny"><div class="b3-tl"></div><kbd>${CISLA.length + 1 + i}</kbd></div>`).join('')}</section>`}
    <div class="b3-titul"><small></small><b></b></div>
  </div>
  <div class="b3-okno b3-pauza" hidden></div><div class="b3-okno b3-konec" hidden></div>
  <div class="b3-nacti"><div class="b3-znak">${IKONY.znak}</div><h2>Balrog</h2><div class="b3-nactip"><i></i></div><p>Probouzím Balroga…</p></div>
  <div class="b3-fps" hidden></div>`;
  obal.appendChild(r);
  const q = s => r.querySelector(s),
    d = s => r.querySelector('[data-' + s + ']'),
    e = Object.fromEntries(['zivot', 'max', 'duch', 'plny', 'dilky', 'hnev', 'vlna', 'puly', 'zbyva', 'zlato', 'kombo', 'kombot', 'uroven', 'xp', 'ciln', 'cilu', 'cilz', 'body', 'pouzij'].map(s => [s, d(s)])),
    bolest = q('.b3-bolest'),
    slabost = q('.b3-slabost'),
    hra = q('.b3-hra'),
    oknoP = q('.b3-pauza'),
    oknoK = q('.b3-konec'),
    titul = q('.b3-titul'),
    vlnaE = q('.b3-vlna'),
    cilE = q('.b3-cil'),
    pouzijE = q('.b3-pouzij'),
    fps = q('.b3-fps');
  const tlac = SCHOPNOSTI.map(a => {
    const b = DOTYK ? document.getElementById(a.bt) : q(`[data-s="${a.id}"]`);
    if (DOTYK) b.innerHTML = VNITREK(a.id);
    b.setAttribute('aria-label', a.jm);
    return { b, kruh: b.querySelector('.b3-kruh'), ik: b.querySelector('.b3-ik'), cd: b.querySelector('.b3-cd'), poc: b.querySelector('.b3-poc'), v: {} };
  });

  // zápis jen při změně
  const pam = new Map();
  const zmena = (klic, h) => pam.get(klic) !== h && (pam.set(klic, h), true),
    pis = (klic, h) => zmena(klic, h) && (e[klic].textContent = h),
    sirka = (klic, p) => {
      const h = Math.round(Math.max(0, Math.min(1, p)) * 500) / 500;
      if (zmena(klic, h)) e[klic].style.transform = `scaleX(${h})`;
    },
    znova = (prvek, jm) => {
      prvek.classList.remove(jm);
      void prvek.offsetWidth; // animace začne znovu
      prvek.classList.add(jm);
    };
  let duch = 1,
    zlatoV = P.zlato,
    kombo = 0,
    zar = false,
    nadpis = null,
    minuly = 0;

  function schopnost(i, { dil, jde, cd = 0, pocet = 0, max = 0, zvlast = false, ikona }) {
    const t = tlac[i],
      v = t.v,
      p = Math.round(Math.max(0, Math.min(1, dil)) * 60) / 60;
    if (v.p !== p) t.kruh.style.setProperty('--p', (v.p = p));
    if (v.jde !== jde) {
      if (jde && v.jde === false) znova(t.b, 'b3-hotovo');
      t.b.classList.toggle('b3-ceka', !(v.jde = jde));
    }
    const c = cd > 0.05 ? (cd < 1 ? cd.toFixed(1).replace('.', ',') : String(Math.ceil(cd))) : '';
    if (v.c !== c) t.cd.textContent = v.c = c;
    const n = max > 1 ? pocet + '/' + max : '';
    if (v.n !== n) {
      v.n = n;
      t.poc.innerHTML = max > 1 ? Array.from({ length: max }, (_, j) => `<i${j < pocet ? ' class="je"' : ''}></i>`).join('') : '';
    }
    if (v.z !== zvlast) t.b.classList.toggle('b3-zvlast', (v.z = zvlast));
    if (ikona && v.i !== ikona) t.ik.innerHTML = IKONY[(v.i = ikona)];
  }
  function pauza() {
    const klic = S.pauza ? [1, S.potvrd, SET.ticho, celaObrazovka()].join() : '';
    if (zmena('pauza', klic)) {
      oknoP.hidden = !klic;
      hra.classList.toggle('b3-pryc', !!klic);
      if (klic) {
        const ik = ['hrat', 'zvuk', 'cela', 'nastaveni', 'odejit'];
        oknoP.innerHTML = `<div class="b3-karta"><h2>Pauza</h2>${pauzaPolozky()
          .map((p, i) => {
            const [a, b] = p.split(': ');
            return `<button data-i="${i}">${IKONY[ik[i]]}<span>${a}</span>${b ? `<em>${b}</em>` : ''}</button>`;
          })
          .join('')}${DOTYK ? '' : '<p class="b3-rada"><kbd>↑</kbd><kbd>↓</kbd> výběr <kbd>Enter</kbd> potvrdit <kbd>Esc</kbd> zpět do hry</p>'}</div>`;
      }
      pam.delete('vyber');
    }
    if (klic && zmena('vyber', S.vyber)) oknoP.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('je', +b.dataset.i === S.vyber));
  }
  function konec() {
    const je = !!G.konec && G.konecT > 0.9;
    if (!zmena('konec', je)) return;
    oknoK.hidden = !je;
    hra.classList.toggle('b3-pryc', je);
    if (!je) return;
    const udaj = (n, h) => `<div><span>${n}</span><b>${h}</b></div>`;
    oknoK.innerHTML = `<div class="b3-zaver"><div class="b3-znak">${IKONY.znak}</div><h1>Balrog padl</h1>
      <p>O nic jsi nepřišel. Věci, zlato i zkušenosti ti zůstávají.</p>
      <div class="b3-udaje">${udaj('Zkušenosti', '+' + G.xp.toLocaleString('cs'))}${udaj('Zlato', '+' + G.zlato.toLocaleString('cs'))}${udaj('Zabití nepřátelé', G.zabito)}${udaj('Nejvyšší kombo', '×' + G.bicKomboMax)}</div>
      <div class="b3-volby"><button data-znovu class="je">${IKONY.znovu}<span>Vstát ve městě</span>${DOTYK ? '' : '<kbd>Enter</kbd>'}</button><button data-odejit>${IKONY.odejit}<span>Do menu</span>${DOTYK ? '' : '<kbd>Esc</kbd>'}</button></div></div>`;
  }
  r.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button');
    if (!b) return;
    ev.stopPropagation();
    if (b === pouzijE) return pouzij();
    if (b.classList.contains('b3-brasna')) return okno('vybava');
    if (b.dataset.i !== undefined) {
      S.vyber = +b.dataset.i;
      volba(S.vyber);
    } else if ('znovu' in b.dataset) znovu();
    else if ('odejit' in b.dataset) odejit();
    zvuk('klik');
  });
  r.addEventListener('pointermove', ev => {
    const b = ev.pointerType === 'mouse' && ev.target.closest && ev.target.closest('[data-i]');
    if (!b || S.vyber === +b.dataset.i) return;
    S.vyber = +b.dataset.i;
    zvuk('klik', { sila: 0.5 });
  });

  return {
    nacitani(p, chyba) {
      q('.b3-nactip i').style.transform = `scaleX(${p})`;
      if (chyba) {
        q('.b3-nacti').classList.add('b3-chyba');
        q('.b3-nacti').hidden = false;
        q('.b3-nacti p').textContent = chyba;
      }
    },
    nacteno() {
      q('.b3-nacti').hidden = true;
    },
    ukaz(je) {
      r.classList.toggle('b3-vmenu', !je);
    },
    nova() {
      duch = 1;
      kombo = 0;
      zlatoV = P.zlato;
      nadpis = null;
      titul.classList.remove('b3-jede');
      pauza();
      konec();
    },
    // jednou za snímek; vrací 0–1, jak vážné je zranění
    krok(k, dt) {
      const max = G.zBmax || 1,
        podil = G.zB / max;
      pis('zivot', String(Math.ceil(G.zB)));
      if (zmena('max', max)) {
        e.max.textContent = max;
        e.dilky.style.setProperty('--n', max / 250);
      }
      sirka('plny', podil);
      // ubrané životy chvíli zůstanou světlé a pak dojedou
      if (podil >= duch) duch = podil;
      else if (G.nezr < 0.35) duch = Math.max(podil, duch - dt * 0.55);
      sirka('duch', duch);
      const slab = podil < 0.3 && !G.konec ? 1 - podil / 0.3 : 0;
      if (zmena('slabost', Math.round(slab * 10))) {
        slabost.style.setProperty('--s', slab.toFixed(2));
        r.classList.toggle('b3-slaby', slab > 0);
      }
      const b = Math.round(Math.min(1, G.bolest * 1.7) * 20) / 20;
      if (zmena('bolest', b)) bolest.style.opacity = b;
      sirka('hnev', G.zar / 100);
      if (zar !== G.zar >= 100) {
        zar = !zar;
        r.classList.toggle('b3-zar', zar);
        if (zar && !G.konec) zvuk('nabito');
      }
      pis('uroven', String(P.uroven));
      sirka('xp', P.xp / xpNa(P.uroven));
      if (zmena('umiOhen', HRDINA.ohen.ma)) r.classList.toggle('b3-bezohne', !HRDINA.ohen.ma);
      const bodu = P.body + P.bodyP;
      if (zmena('bodu', bodu)) {
        e.body.hidden = !bodu;
        e.body.textContent = bodu;
      }
      const p = k.boj.klid ? null : G.pravy;
      if (zmena('mesto', !p)) vlnaE.hidden = !p;
      if (p) {
        const s = Math.max(0, p.sin),
          dil = p.siny.map(q => (q.celkem ? q.zabito / q.celkem : 1).toFixed(3));
        pis('vlna', (p.kolo > 1 ? `Kolo ${p.kolo} · ` : '') + (s === p.siny.length - 1 ? 'Boss' : `Síň ${s + 1} / ${p.siny.length}`));
        pis('zbyva', String(p.zbyva));
        if (zmena('puly', s + '/' + dil)) e.puly.innerHTML = dil.map((d, i) => `<i style="--d:${d}"${i === s ? ' class="je"' : ''}></i>`).join('');
      }
      // označený nepřítel, jinak boss
      const c = k.oznac || k.boj.nep.find(x => x.T.boss && x.hp > 0);
      if (zmena('cil', c || null)) {
        cilE.hidden = !c;
        if (c) {
          pis('ciln', c.T.n);
          pis('cilu', 'úroveň ' + c.uroven);
          cilE.classList.toggle('b3-boss', !!c.T.boss);
        }
      }
      if (c) sirka('cilz', c.hp / c.hpMax);
      const m = k.misto && !G.konec ? k.misto.akce : '';
      if (zmena('misto', m)) {
        pouzijE.hidden = !m;
        e.pouzij.textContent = m;
      }
      zlatoV += (P.zlato - zlatoV) * Math.min(1, dt * 9); // zlato se dotočí
      if (Math.abs(P.zlato - zlatoV) < 1) zlatoV = P.zlato;
      pis('zlato', Math.round(zlatoV).toLocaleString('cs'));
      const kb = e.kombo.parentNode;
      if (kombo !== G.bicKombo) {
        if (G.bicKombo > 1) {
          e.kombo.textContent = '×' + G.bicKombo;
          znova(kb, 'b3-buch');
        }
        kb.classList.toggle('je', G.bicKombo > 1);
        kombo = G.bicKombo;
      }
      if (kombo > 1) sirka('kombot', 1 - G.bicT / 5);

      const cd = co => ({ dil: 1 - G.cd[co] / G.cdMax[co], jde: G.cd[co] <= 0, cd: G.cd[co] }),
        vzduch = k.leti || k.skok >= 0,
        mavnuti = HRDINA.skok.mavnuti;
      schopnost(0, cd('pritah'));
      schopnost(1, { dil: 1, jde: true });
      schopnost(2, cd('dash'));
      schopnost(3, vzduch ? { dil: G.letNab / mavnuti, jde: G.letNab > 0, pocet: G.letNab, max: mavnuti, ikona: 'kridla' } : { dil: 1, jde: true, ikona: 'skok' });
      schopnost(4, cd('priskok'));
      schopnost(5, cd('mec'));
      schopnost(6, HRDINA.ohen.ma ? { ...cd('ohen'), ...(G.stit > 0 ? { dil: G.stit / CHRLI, cd: 0 } : {}), zvlast: G.zar >= 100 } : { dil: 0, jde: false });

      const bj = k.boj;
      if (bj.napis && nadpis !== bj.napis) {
        nadpis = bj.napis;
        [titul.firstChild.textContent, titul.lastChild.textContent] = nadpis;
        znova(titul, 'b3-jede');
      }
      pauza();
      konec();
      if (zmena('okno', !!S.okno)) r.classList.toggle('b3-voknu', !!S.okno);
      const f = SET.fps ? Math.round(k.fps) + ' FPS' : '';
      if (performance.now() - minuly > 300 && zmena('fps', f)) {
        minuly = performance.now();
        fps.hidden = !f;
        fps.textContent = f;
      }
      return slab;
    }
  };
}

/* ---- čísla zásahů a hlášky ve světě ---- */
const PISMO = 'Bahnschrift,"Avenir Next Condensed","Roboto Condensed","Segoe UI",system-ui,sans-serif',
  OBR = new Map(); // text s obrysem se vykreslí jednou do obrázku (na telefonu je písmo s obrysem drahé)
function obrazek(s, barva, vel, dpr) {
  const klic = s + barva + vel + dpr;
  let o = OBR.get(klic);
  if (o) return o;
  if (OBR.size > 240) OBR.clear();
  const c = document.createElement('canvas'),
    g = c.getContext('2d'),
    font = `800 ${vel}px ${PISMO}`;
  g.font = font;
  const w = g.measureText(s).width + vel * 0.6,
    h = vel * 1.5;
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  g.scale(dpr, dpr);
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = vel * 0.2;
  g.strokeStyle = 'rgba(12,3,2,.85)';
  g.strokeText(s, w / 2, h / 2);
  const p = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
  p.addColorStop(0, '#fff6e2');
  p.addColorStop(0.55, barva);
  g.fillStyle = p;
  g.fillText(s, w / 2, h / 2);
  OBR.set(klic, (o = { c, w, h }));
  return o;
}
export function cisla(ctx, dpr, sirka) {
  const m = sirka < 600 ? 0.8 : 1;
  for (const t of G.texty) {
    const cislo = t.s[0] === '−',
      krit = t.s.startsWith('KRIT'),
      o = obrazek(krit ? 'Kritický zásah' : t.s, t.barva, Math.round((krit ? 34 : cislo ? 27 : 23) * m), dpr),
      skok = t.t < 0.14 ? 1.7 - (t.t / 0.14) * 0.7 : 1,
      w = o.w * skok,
      h = o.h * skok;
    ctx.globalAlpha = Math.min(1, (1.2 - t.t) * 2.2);
    ctx.drawImage(o.c, t.x - w / 2, t.y - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
}
// kořist na zemi a popisky míst (brána, obchod)
const VECI = {};
function vecObr(id) {
  if (!VECI[id]) {
    VECI[id] = new Image();
    VECI[id].src = obrVeci(def(id)) + '?v=' + BUILD;
  }
  return VECI[id];
}
let zareVeci = null; // zlatá a modrá záře, nakreslí se jednou
function zare(modra) {
  if (!zareVeci)
    zareVeci = ['255,190,70', '80,120,255'].map(b => {
      const c = document.createElement('canvas'),
        g = c.getContext('2d');
      c.width = c.height = 128;
      const p = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      p.addColorStop(0, `rgba(${b},.85)`);
      p.addColorStop(0.4, `rgba(${b},.35)`);
      p.addColorStop(1, `rgba(${b},0)`);
      g.fillStyle = p;
      g.fillRect(0, 0, 128, 128);
      return c;
    });
  return zareVeci[+modra];
}
export function znacky(ctx, dpr, k, mista) {
  const vidi = (x, z) => (x - k.x) * Math.sin(k.kamUhel) + (z - k.z) * Math.cos(k.kamUhel) > -4; // ne to, co je za zády u kamery
  for (const m of mista) {
    if (!vidi(m.x, m.z) || Math.hypot(m.x - k.x, m.z - k.z) > 26) continue;
    const [x, y] = k.naObraz(m.x, m.vys, m.z);
    if (y < 95) continue; // nahoře jsou ukazatele
    const o = obrazek(m.n, '#ffc46b', k.sirka < 600 ? 17 : 21, dpr);
    ctx.drawImage(o.c, x - o.w / 2, y - o.h / 2, o.w, o.h);
  }
  for (const d of k.boj.dropy) {
    if (!vidi(d.x, d.z)) continue;
    const vys = 0.9 + 0.15 * Math.sin(d.t * 3) + Math.max(0, 0.4 - d.t) * 4,
      [x, y] = k.naObraz(d.x, vys, d.z),
      s = Math.abs(k.naObraz(d.x, vys + 1.5, d.z)[1] - y),
      i = vecObr(d.id),
      zs = s * (2.1 + 0.25 * Math.sin(d.t * 5));
    ctx.drawImage(zare(d.id === 'blessed'), x - zs / 2, y - zs / 2, zs, zs);
    if (i.naturalWidth) {
      const h = (s * i.naturalHeight) / i.naturalWidth;
      ctx.drawImage(i, x - s / 2, y - h / 2, s, h);
    }
  }
}
