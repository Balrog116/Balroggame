/* Herní ovladač (Xbox, PlayStation a podobné): levá páčka běh, pravá kamera, tlačítka schopnosti; v oknech křížek nebo levá páčka vybírá, A potvrdí, B jde zpět.
   Volá se jednou za snímek ze smyčky (hra.js). Popisky tlačítek jsou v rozhrani.js (PAD), vzhled css/hra.css (body.pad).
   Okna o ovladači nic nevědí: vybírá se mezi tlačítky, která jsou na obrazovce, podle toho, kde leží. */
import { S } from './stav.js';
import { G } from './souboj.js';
import { ac, zvuk } from './zvuky.js';

const MRTVE = 0.2, // jak moc musí být páčka vychýlená
  DRZENI = [0.36, 0.13], // s, za jak dlouho se výběr při držení začne opakovat a jak rychle
  AKCE = { 0: 'skok', 1: 'dash', 2: 'bic', 3: 'mec', 4: 'pritah', 5: 'priskok', 6: 'vlna', 7: 'ohen' };
// které okno je nahoře
const OKNA = [
  ['.m2-napoveda:not([hidden])', () => S.nastaveni],
  ['.m2-okno', () => S.nastaveni],
  ['.m2', () => S.menu],
  ['.b3-pauza', () => S.pauza],
  ['.k4', () => S.okno === 'konec'],
  ['.m3', () => S.okno === 'mapa'],
  ['.i2-kov', () => S.okno && S.okno !== 'mapa'],
  ['.i2', () => S.okno && S.okno !== 'mapa'],
  ['.b3-konec', () => G.konec && G.konecT > 1]
];
export function horniOkno() {
  for (const [css, je] of OKNA) {
    const e = je() && document.querySelector(css);
    if (e && !e.hidden) return e;
  }
  return null;
}
const klic = e => e.tagName + JSON.stringify(e.dataset),
  stred = e => {
    const r = e.getBoundingClientRect();
    return [(r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width];
  },
  volitelne = o => [...o.querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(e => e.offsetWidth);
let vybrane = null, // prvek pod výběrem
  vKlic = '',
  vMisto = [0, 0],
  vOkne = null;

export function vyberPrvek(e, tise) {
  if (vybrane && vybrane !== e) vybrane.classList.remove('ov');
  vybrane = e;
  if (!e) return;
  e.classList.add('ov');
  vKlic = klic(e);
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  vMisto = stred(e);
  if (!tise) zvuk('klik', { sila: 0.4 });
}
// okno se mohlo překreslit: najdi stejné tlačítko, jinak nejbližší
function drzVyber(o) {
  if (vOkne === o && vybrane && vybrane.isConnected && vybrane.offsetWidth && !vybrane.disabled) return;
  const L = volitelne(o),
    jine = vOkne !== o;
  vOkne = o;
  if (!L.length) return vyberPrvek(null);
  const blizko = () => L.reduce((a, b) => (Math.hypot(stred(a)[0] - vMisto[0], stred(a)[1] - vMisto[1]) <= Math.hypot(stred(b)[0] - vMisto[0], stred(b)[1] - vMisto[1]) ? a : b));
  vyberPrvek((!jine && L.find(e => klic(e) === vKlic)) || (jine ? o.querySelector('.m3-misto.je,.i2-telo button:not(:disabled),.i2-kov .hl:not(:disabled)') || L.find(e => e.classList.contains('je')) || L[0] : blizko()), true);
}
function posun(o, dx, dy) {
  if (!vybrane) return;
  if (dx && vybrane.type === 'range') {
    vybrane.value = +vybrane.value + dx * +vybrane.step;
    return vybrane.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const [x, y] = stred(vybrane);
  let nej = null,
    b = 1e9;
  for (const e of volitelne(o)) {
    if (e === vybrane) continue;
    const [ex, ey] = stred(e),
      podel = (ex - x) * dx + (ey - y) * dy,
      stranou = Math.abs((ex - x) * dy) + Math.abs((ey - y) * dx),
      h = podel + stranou * 2.4;
    if (podel > 4 && h < b) {
      b = h;
      nej = e;
    }
  }
  if (nej) vyberPrvek(nej);
}
export function potvrd() {
  const e = vybrane;
  if (!e || !e.isConnected) return;
  if (e.tagName === 'SELECT') {
    e.selectedIndex = (e.selectedIndex + 1) % e.length;
    for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true }));
    return;
  }
  if (e.type === 'range') return;
  e.click();
  // na mapě se po výběru místa skočí rovnou na „Přenést se“
  const jdi = e.classList.contains('m3-misto') && document.querySelector('.m3-karta [data-a^=jdi]');
  if (jdi) vyberPrvek(jdi, true);
}
const klavesa = code => dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Escape' ? 'Escape' : '', cancelable: true }));
function karta(o, o1) {
  const L = [...o.querySelectorAll('nav button')],
    i = L.findIndex(b => b.classList.contains('je'));
  if (i < 0) return;
  L[(i + o1 + L.length) % L.length].click();
}

const byl = []; // která tlačítka byla stisknutá minule
let smerT = 0,
  smerK = '',
  zpetMysi = 0;
export function pouzivaOvladac(je) {
  if (S.pad === je) return;
  S.pad = je;
  document.body.classList.toggle('pad', je);
  if (!je) vyberPrvek(null);
  vOkne = null;
}
for (const t of ['pointerdown', 'keydown', 'mousemove'])
  addEventListener(
    t,
    e => {
      if (!e.isTrusted || !S.pad) return;
      if (t === 'mousemove' && (zpetMysi += Math.abs(e.movementX) + Math.abs(e.movementY)) < 60) return;
      zpetMysi = 0;
      pouzivaOvladac(false);
    },
    true
  );
// zdroj navíc: ovladače VR brýlí (vr.js) ve stejném tvaru { tl: [stisk…], osy: [lx, ly, px, py] }
let navic = null;
export const vrOvladac = p => (navic = p);
function cti() {
  if (navic) return navic;
  const L = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of L)
    if (p && p.connected && p.buttons.length > 9) {
      document.body.classList.toggle('ps', /054c|playstation|dualsense|dualshock|^wireless controller/i.test(p.id));
      S.vibrator = p.vibrationActuator;
      return { tl: p.buttons.map(b => b.pressed || b.value > 0.4), osy: p.axes };
    }
  return null;
}
const packa = (x = 0, y = 0) => {
  const d = Math.hypot(x, y);
  if (d < MRTVE) return [0, 0];
  const s = Math.min(1, (d - MRTVE) / (0.95 - MRTVE)) / d;
  return [x * s, y * s];
};
/* H = co umí hra: stisk(k, co), pouzij, pauza, oznac, zaZady, okno, konecPreletu */
export function ovladacKrok(k, dt, H) {
  const p = cti();
  if (!p) {
    S.padX = S.padY = 0;
    return;
  }
  const [lx, ly] = packa(p.osy[0], p.osy[1]),
    [px, py] = packa(p.osy[2], p.osy[3]),
    novy = i => p.tl[i] && !byl[i],
    neco = lx || ly || px || py || p.tl.some(Boolean);
  if (neco) {
    pouzivaOvladac(true);
    ac();
  }
  const o = horniOkno(),
    hraje = !o && !S.menu && !G.konec && !k.prelet;
  S.padX = hraje ? lx : 0;
  S.padY = hraje ? ly : 0;
  if (k.prelet) {
    if (p.tl.some((_, i) => novy(i))) H.konecPreletu();
  } else if (hraje) {
    for (const i in AKCE) if (novy(i)) H.stisk(k, AKCE[i]);
    if (novy(12)) H.pouzij();
    else if (novy(13)) H.zaZady(k);
    else if (novy(11)) H.oznac(k);
    else if (novy(15)) H.stisk(k, 'vir');
    else if (novy(14)) H.stisk(k, 'trhlina');
    else if (novy(10)) H.stisk(k, 'udun');
    else if (novy(8)) H.okno('vybava');
    else if (novy(9)) H.pauza();
    H.kamera(k, px, py, dt);
  } else if (S.pad && o) {
    drzVyber(o);
    const dx = p.tl[14] ? -1 : p.tl[15] ? 1 : Math.abs(lx) > 0.5 && Math.abs(lx) > Math.abs(ly) ? Math.sign(lx) : 0,
      dy = dx ? 0 : p.tl[12] ? -1 : p.tl[13] ? 1 : Math.abs(ly) > 0.5 ? Math.sign(ly) : 0,
      s = dx || dy ? dx + ',' + dy : '';
    if (s !== smerK) smerT = -DRZENI[0];
    if (s && (s !== smerK || (smerT += dt) > 0)) {
      if (smerT > 0) smerT = -DRZENI[1];
      posun(o, dx, dy);
    }
    smerK = s;
    // pravá páčka posouvá dlouhý seznam nebo mapu
    const t = (px || py) && o.querySelector('.m3-vyrez,.i2-telo,.m2-telo');
    if (t) t.scrollBy(px * dt * 900, py * dt * 900);
    if (novy(0)) potvrd();
    else if (novy(1) || (novy(9) && S.pauza)) S.menu && !S.nastaveni ? 0 : klavesa('Escape');
    else if (novy(8) && S.okno) klavesa('Escape');
    else if (novy(4)) karta(o, -1);
    else if (novy(5)) karta(o, 1);
    if (!horniOkno()) k.kl = {};
  }
  // držení: skok = plachtění, bič švihá pořád
  if (hraje || byl[0]) k.kl.Space = hraje && !!p.tl[0];
  if ((hraje && p.tl[2]) || byl[2]) k.kl.KeyE = hraje && !!p.tl[2]; // jen když se mění páčkou, ať jde vedle něj držet i klávesa
  for (let i = 0; i < p.tl.length; i++) byl[i] = p.tl[i];
}
