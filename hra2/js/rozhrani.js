/* Rozhraní Hry 2: životy, ohnivý měřič, vlna, skóre a kombo, schopnosti, nápisy, pauza, konec a načítání.
   HTML vrstva nad 3D obrazem (vzhled css/hra.css); čísla zásahů ve světě kreslí cisla() na plátno.
   Do stránky se zapisuje jen to, co se změnilo. Na dotyku se schopnosti kreslí do tlačítek #btns, na počítači do lišty dole.
   Hlavní menu a nastavení jsou v menu.js. */
import { HRDINA } from './hrdina.js';
import { rekord, SET } from './nastaveni.js';
import { CHRLI } from './plamen.js';
import { G } from './souboj.js';
import { celaObrazovka, DOTYK, S } from './stav.js';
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
  lano: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round"><rect x="3" y="33.500" width="13" height="7.500" rx="3.700" stroke-width="3" transform="rotate(-45 9.500 37)"/><rect x="11.500" y="25" width="13" height="7.500" rx="3.700" stroke-width="3" transform="rotate(-45 18 28.700)"/><path stroke-width="4.600" d="M23 24l9-9c5-5 13 1 9 8-3 5-10 5-13 3"/></g><path d="M24 18l9 9-11 5z"/>'
  ),
  skok: svg('<path d="M24 3l16 17h-9v9H17v-9H8z"/><path d="M17 33h14v4H17zM19 41h10v3.500H19z" opacity=".65"/>'),
  kridla: svg(dvakrat('<path d="M23 15C20 8 11 5 1 8c5 5 6 11 5 20 4-4 8-3 10 3 2-4 4-3 7 4z"/>') + '<path d="M24 11l3 5-1 24-2 4-2-4-1-24z"/>'),
  lebka: svg('<path d="M24 5C13 5 7 12 7 21c0 6 3 9 6 11v7h5v-4h3v4h6v-4h3v4h5v-7c3-2 6-5 6-11C41 12 35 5 24 5z"/><path class="tma" d="M13 20l8 3c0 5-7 6-8 2zM35 20l-8 3c0 5 7 6 8 2zM24 27l2 5h-4z"/>'),
  // rohy jako na hlavě modelu: z čela nahoru, širokým obloukem ven a špičkou dovnitř pod bradu (ne beraní spirála)
  znak: svg(
    dvakrat(
      '<path d="M22 14C19 7 12 4 7 8 0 14 2 31 16 43 11 34 8 25 10 18c1-4 5-4 8 0z"/><path d="M7 9.500L6.500 3.500 12 6zM3.700 15L.5 9.500l5.500.5z"/><path d="M24 15l-6 4-2 5 2 6 2 2 0 7 2-3 2 1z"/>'
    ) + '<path class="zar" d="M17.500 21l5.500 3.500-1 2-4-1.500zM30.500 21L25 24.500l1 2 4-1.500zM22 31l1 2.500h2l1-2.500z"/>'
  ),
  hrat: svg('<path d="M12 6l28 18-28 18z"/>'),
  zvuk: svg('<path d="M5 18h9l11-9v30l-11-9H5z"/><path fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" d="M31 17c4 4 4 10 0 14M36 11c8 7 8 19 0 26"/>'),
  cela: svg('<path fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" d="M7 17V7h10M31 7h10v10M41 31v10H31M17 41H7V31"/>'),
  nastaveni: svg('<path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M6 13h16M34 13h8M6 35h8M26 35h16"/><circle cx="28" cy="13" r="6"/><circle cx="20" cy="35" r="6"/>'),
  odejit: svg('<path fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" d="M20 7H8v34h12M19 24h22M32 14l10 10-10 10"/>'),
  znovu: svg('<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M38 16a17 17 0 1 0 3 11"/><path d="M42 5v15H27z"/>')
};
const SCHOPNOSTI = [
  { id: 'ohen', bt: 'bF', kl: 'Mezerník', jm: 'Oheň' },
  { id: 'bic', bt: 'bE', kl: 'E', jm: 'Bič' },
  { id: 'lano', bt: 'bQ', kl: 'Q', jm: 'Přitažení' },
  { id: 'skok', bt: 'bD', kl: 'Shift', jm: 'Skok' }
];
const VNITREK = i => `<i class="b3-kruh"></i><span class="b3-ik">${IKONY[i]}</span><b class="b3-cd"></b><span class="b3-poc"></span>`;

export function noveRozhrani(obal, { volba, znovu, odejit, lokace }) {
  const r = document.createElement('div');
  r.className = 'b3' + (DOTYK ? ' b3-dotyk' : '');
  r.innerHTML = `
  <div class="b3-slabost"></div><div class="b3-bolest"></div>
  <div class="b3-hra">
    <section class="b3-hrac"><div class="b3-znak">${IKONY.znak}</div><div class="b3-pruhy">
      <div class="b3-radek"><span>Balrog</span><span class="b3-cislo"><b data-zivot></b> / <i data-max></i></span></div>
      <div class="b3-zivot"><i data-duch></i><i data-plny></i><span data-dilky></span></div>
      <div class="b3-hnev"><i data-hnev></i></div><div class="b3-pripraveno">Ohnivá vlna připravena</div></div></section>
    <section class="b3-vlna"><div class="b3-vt">Vlna <b data-vlna></b></div><div class="b3-pul" data-puly></div>
      <div class="b3-zbyva">${IKONY.lebka}<b data-zbyva></b></div></section>
    <section class="b3-skore"><span>Skóre</span><b data-skore>0</b><div class="b3-kombo"><b data-kombo></b><span>kombo</span><i data-kombot></i></div></section>
    ${DOTYK ? '' : `<section class="b3-akce">${SCHOPNOSTI.map(a => `<div class="b3-slot"><div class="b3-tl" data-s="${a.id}">${VNITREK(a.id)}</div><kbd>${a.kl}</kbd><small>${a.jm}</small></div>`).join('')}</section>`}
    <div class="b3-titul"><small></small><b></b></div>
  </div>
  <div class="b3-okno b3-pauza" hidden></div><div class="b3-okno b3-konec" hidden></div>
  <div class="b3-nacti"><div class="b3-znak">${IKONY.znak}</div><h2>Balrog</h2><div class="b3-nactip"><i></i></div><p>Probouzím Balroga…</p></div>
  <div class="b3-fps" hidden></div>`;
  obal.appendChild(r);
  const q = s => r.querySelector(s),
    d = s => r.querySelector('[data-' + s + ']'),
    e = Object.fromEntries(['zivot', 'max', 'duch', 'plny', 'dilky', 'hnev', 'vlna', 'puly', 'zbyva', 'skore', 'kombo', 'kombot'].map(s => [s, d(s)])),
    bolest = q('.b3-bolest'),
    slabost = q('.b3-slabost'),
    hra = q('.b3-hra'),
    oknoP = q('.b3-pauza'),
    oknoK = q('.b3-konec'),
    titul = q('.b3-titul'),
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
    skoreV = 0,
    kombo = 0,
    zar = false,
    nadpis = '',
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
  function konec(b) {
    const je = !!G.konec && G.konecT > 0.9;
    if (!zmena('konec', je)) return;
    oknoK.hidden = !je;
    hra.classList.toggle('b3-pryc', je);
    if (!je) return;
    const skore = Math.round(G.skore),
      pred = rekord(lokace.id, 0),
      nej = rekord(lokace.id, skore),
      vyhra = G.konec === 'vyhra',
      udaj = (n, h) => `<div><span>${n}</span><b>${h}</b></div>`;
    oknoK.classList.toggle('b3-vyhra', vyhra);
    oknoK.innerHTML = `<div class="b3-zaver"><div class="b3-znak">${IKONY.znak}</div><h1>${vyhra ? lokace.vyhra : 'Balrog padl'}</h1>
      <div class="b3-velke"><span>Skóre</span><b>${skore.toLocaleString('cs')}</b>${skore > pred ? '<em>Nový rekord</em>' : ''}</div>
      <div class="b3-udaje">${udaj('Rekord', nej.toLocaleString('cs'))}${udaj('Nejvyšší kombo', '×' + G.bicKomboMax)}${udaj('Vlna', b.vlna + ' / ' + G.pravy.vln)}${udaj('Zabití skřeti', G.zabito)}</div>
      <div class="b3-volby"><button data-znovu class="je">${IKONY.znovu}<span>Hrát znovu</span>${DOTYK ? '' : '<kbd>Enter</kbd>'}</button><button data-odejit>${IKONY.odejit}<span>Do menu</span>${DOTYK ? '' : '<kbd>Esc</kbd>'}</button></div></div>`;
  }
  r.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button');
    if (!b) return;
    ev.stopPropagation();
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
      kombo = skoreV = 0;
      nadpis = '';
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
      const p = G.pravy;
      if (p) {
        pis('vlna', p.vlna ? p.vlna + ' / ' + p.vln : '–');
        pis('zbyva', String(p.zbyva));
        if (zmena('puly', p.vlna + '/' + p.podil)) {
          e.puly.innerHTML = Array.from({ length: p.vln }, (_, i) => `<i style="--d:${i + 1 < p.vlna ? 1 : i + 1 === p.vlna ? (1 - p.podil).toFixed(3) : 0}"${i + 1 === p.vlna ? ' class="je"' : ''}></i>`).join('');
        }
      }
      skoreV += (G.skore - skoreV) * Math.min(1, dt * 9); // skóre se dotočí
      if (Math.abs(G.skore - skoreV) < 1) skoreV = G.skore;
      pis('skore', Math.round(skoreV).toLocaleString('cs'));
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

      const bmax = HRDINA.bic.serie,
        naZemi = k.skok < 0,
        kr = k.kridla && (k.leti || k.skok >= 0);
      schopnost(0, {
        dil: G.stit > 0 ? G.stit / CHRLI : 1 - G.ohenCd / G.ohenMax,
        jde: G.ohenCd <= 0,
        cd: G.stit > 0 ? 0 : G.ohenCd,
        zvlast: G.zar >= 100
      });
      schopnost(1, { dil: (G.bicNab + G.bicProg) / bmax, jde: G.bicNab > 0 && !G.bicDobij, pocet: G.bicNab, max: bmax });
      schopnost(2, { dil: 1 - G.lanoCd / G.lanoMax, jde: G.lanoCd <= 0, cd: G.lanoCd });
      schopnost(
        3,
        kr
          ? { dil: G.letNab / HRDINA.kridla.mavnuti, jde: G.letNab > 0, pocet: G.letNab, max: HRDINA.kridla.mavnuti, ikona: 'kridla' }
          : { dil: 1 - G.skokCd / G.skokMax, jde: G.skokCd <= 0 && naZemi, cd: G.skokCd, ikona: 'skok' }
      );

      const bj = k.boj;
      if (bj.napisT <= 0) nadpis = '';
      else if (nadpis !== bj.napis) {
        nadpis = bj.napis;
        const posl = bj.vlna === G.pravy?.vln;
        titul.firstChild.textContent = posl ? 'Přichází' : 'Skřeti útočí';
        titul.lastChild.textContent = posl ? 'Poslední vlna' : 'Vlna ' + bj.vlna;
        znova(titul, 'b3-jede');
      }
      pauza();
      konec(bj);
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
