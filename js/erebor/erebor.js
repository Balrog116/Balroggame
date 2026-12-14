/* Erebor – zatím jen ukázka (účet TEST): Balrog složený z HD vrstev (obrazky/erebor/balrog/, připravuje
   tools/erebor_vrstvy.py) a jeho animace. Vlastní plátno přes celou obrazovku a vlastní smyčka, aby se
   nemíchalo s hrou pod ním. Šipky = chůze, Shift = skok, mezerník = bič, F = oheň, W = mávnutí křídly, Esc = zpět na mapu. */
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { ac, sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { BUILD, CFG } from '../config.js';
import { DILY } from './dily.js';
import { auraEnchant, auraNaBalrogovi } from '../zaklad/aura.js';
import { applyUpg } from '../ucet/obchod.js';
import { loadBoard, submitErebor } from '../ucet/zebricek.js';
import { dejDraciKridla, dropLogReset, nasazenyEnchant, zapisDrop } from '../ucet/predmety.js';
import { EXTR1, exSwing, exWhipS } from '../khazad/balrog-kresleni.js';
import { D, drakAkce, drakKresli, drakNacti, drakObrazky, drakPriprav, drakReset } from './drak.js';
import { hlaskyNacti, hlaskyStop } from './hlasky.js';
import { A, angZavri, angBic, angHud, angKrok, angLano, angLanoCil, angPovrch, angPozadi, angReset, angSvet, angSvetKresli, angVlna } from '../angmar/angmar.js';
import {
  G,
  drakRizeni,
  hud,
  hudPanel,
  hudSvet,
  ohnivaVlna,
  soubojKrok,
  soubojReset,
  soubojUvod,
  zasahBicem,
  bicSerie,
  ZIVOT_D,
  cdE,
  dosahSkoku,
  zasahLanem
} from './souboj.js';

const SPR_W = 1610,
  SPR_H = 1586;
/* klouby v souřadnicích plátna vrstev (1610 × 1586) */
const KLOUB = {
  trup: [900, 1110], // dýchání – roztahuje se od pasu nahoru
  hlava: [830, 815], // krk
  ohen: [905, 585], // oheň sedí na temeni a plápolá nahoru
  kridlo_leve: [690, 610], // levé rameno (s rukou, která drží bič)
  kridlo_prave: [1045, 625],
  noha_leva: [765, 965],
  noha_prava: [955, 1015],
  ocas: [1000, 1115], // ocas vychází zpoza těla vpravo
  bic: [525, 1000] // ruka s bičem
};
const TLAMA = [830, 735];

S.ereborOpen = false;
const obr = {};
let lanoRuka = null,
  kridloLposl = 0, // poslední natočení levého křídla (s rukou a bičem) – pro jiskry ze špičky
  cv = null,
  ctx = null,
  pomoc = null,
  panel = null, // pruh se životy a měřiči nad hrou (jen dotyk na výšku)
  pctx = null,
  VW = 1, // šířka a výška herního plátna (CSS px)
  VH = 1,
  posl = 0,
  t = 0;
// stav Balroga
const OTOC = 0.2, // s, otočka
  BIC = 2, // s, bič: dva švihy po 1 s (jako v Morii a Khazad-dûmu); v Ereboru se spamuje jen druhý švih (B.bic 1 → 2)
  BIC_DAL = 1.55; // po lusknutí (B.bic ≥ 1,55) jde hned švihnout znovu
const B = {
  otoc: -1,
  novy: 1,
  x: 0.5,
  smer: 1,
  sx: 1,
  nakl: 0,
  krok: 0,
  jde: 0,
  bic: -1,
  ohen: -1,
  kridla: -1,
  skok: -1,
  otres: 0
};
const klavesy = {};
let aktivni = 'balrog', // koho ovládají klávesy: 'balrog' | 'drak'
  prepinac = null;
const castice = [];
/* natažený bič (Q): špička skutečného biče doletí na draka a připevní se (HOD), bič se postupně
   narovná do přímky (ROV), napnutý drží a přitahuje (DRZ), pak zmizí a znovu se objeví švihem
   s tlakovou vlnou od ruky – bič je vidět jen tam, kam už vlna doběhla (ODHAL) */
const LANO_HOD = 0.3,
  LANO_ROV = 0.35,
  LANO_DRZ = 0.35,
  LANO_ODHAL = 1,
  LANO_KONEC = LANO_HOD + LANO_ROV + LANO_DRZ + LANO_ODHAL;
let mSvet = null; // transformace světa (pro převod cíle lana do souřadnic vrstev)
/* aréna: SVET obrazovek široká, kamera (kam, v pixelech) jede za ovládanou postavou;
   pozadí z vrstev s parallaxou (síň vzadu se posouvá pomaleji, siluety vpředu rychleji) */
let SVET = 2;
const
  ZEM = 0.86, // výška podlahy (podíl výšky obrazovky)
  TELO_B = 0.25, // výška těla Balroga (hlava–chodidla) = polovina draka
  VYS_SKOK = 0.26, // výška skoku (podíl výšky obrazovky) – stačí na plošiny
  // hromady zlata, na které se dá vyskočit: výška vrstvy, o kolik je spodkem pod podlahou, posun vzoru
  ZL_V = 0.24,
  ZL_B = 0.05,
  ZL_POS = 0.3;
let kam = 0;
const vrstvy = {};
function nactiVrstvy() {
  for (const n of ['sin', 'zlato', 'podlaha', 'popredi', 'podstavec']) {
    if (vrstvy[n]) continue;
    const i = new Image();
    i.src = 'obrazky/erebor/pozadi/' + n + '.webp?v=' + BUILD;
    vrstvy[n] = i;
  }
  // druhá mapa (od poloviny životů draka): vrstvy jako v první + tři jiné překážky
  for (const n of ['sin', 'zlato', 'podlaha', 'popredi', 'pl1', 'pl2', 'pl3']) {
    if (vrstvy[n + '2']) continue;
    const i = new Image();
    i.src = 'obrazky/erebor/mapa2/' + n + '.webp?v=' + BUILD;
    vrstvy[n + '2'] = i;
  }
}
const hotovo = i => i && i.complete && i.naturalWidth;
// vrstva podle aktuální mapy (1: základní, 2: od poloviny životů draka)
const vr = n => vrstvy[G.mapa2 ? n + '2' : n];
/* načtení předem: všechny obrázky (díly Balroga i draka, vrstvy pozadí) se stáhnou a dekódují dřív, než
   kolo začne – jinak by se v první vteřině postupně objevovaly. Začíná už na mapě světa (ereborPredNacti);
   když hráč otevře Erebor dřív, ukáže se krátká obrazovka načítání. */
let pripraveno = false,
  priprava = null,
  nacitani = false,
  nacitaniT = 0;
const vsechnyObr = () => [...Object.values(obr), ...Object.values(vrstvy), ...drakObrazky()];
function priprav() {
  nacti();
  nactiVrstvy();
  drakNacti();
  if (priprava) return;
  priprava = Promise.all(
    vsechnyObr().map(i => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}))
  ).then(() => {
    drakPriprav(); // rudé kopie dílů pro nápřah útoků
    pripraveno = true;
  });
}
export function ereborPredNacti() {
  priprav();
  hlaskyNacti();
}
function kresliNacitani(w, h) {
  const im = vsechnyObr(),
    n = im.filter(i => i.complete).length,
    p = im.length ? n / im.length : 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb060';
  ctx.font = `bold ${Math.round(Math.min(48, w * 0.09))}px Georgia,serif`;
  ohFill(ctx, 'Erebor', w / 2, h * 0.42);
  const sw = Math.min(320, w * 0.6);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(w / 2 - sw / 2, h * 0.5, sw, 8);
  ctx.fillStyle = '#ff8a20';
  ctx.fillRect(w / 2 - sw / 2, h * 0.5, sw * p, 8);
  ctx.font = '16px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ohFill(ctx, 'Drak se probouzí…', w / 2, h * 0.5 + 34);
}
/* plošiny, na které se dá vyskočit (stojí kousek v pozadí: Balrog je na nich menší; když spadne,
   vrátí se dopředu na rovinu). x = střed (šířky obrazovky), s = šířka, v = výška horní plochy nad
   podlahou (podíl výšky obrazovky). Všechny tři jsou vytesané kamenné podstavce. */
const HL = 0.03, // o kolik výš (dál) stojí pata plošin než přední rovina
  PLOSINY = [
    // kamenný podstavec (obrázek 1066 × 442, horní deska kousek pod horním okrajem: v ≈ 0,374 · s)
    { x: 0.55, s: 0.24, v: 0.09 },
    { x: 1.02, s: 0.27, v: 0.101 },
    { x: 1.5, s: 0.3, v: 0.112 }
  ];
// výška plochy pod nohama v bodě x pro někoho ve výšce alt (plošina se počítá, jen když je pod ním)
// mapa 2: tři různé překážky (sutiny, zlatý kvádr, rozbitý sloup); hw = podíl šířky, po kterém se dá stát,
// v = výška horní plochy (z poměru stran obrázku a polohy plochy), im = vrstva
const PLOSINY2 = [
  { x: 0.55, s: 0.45, v: 0.09, hw: 0.5, im: 'pl1' },
  { x: 1.02, s: 0.26, v: 0.182, hw: 0.8, im: 'pl2' },
  { x: 1.5, s: 0.14, v: 0.204, hw: 0.5, im: 'pl3' }
];
const plosiny = () => (G.mapa2 ? PLOSINY2 : PLOSINY);
function povrch(x, alt, w, h) {
  if (A.on) return angPovrch(x, alt, w, h);
  let g = 0;
  for (const p of plosiny()) {
    const top = p.v + HL;
    if (Math.abs(x - p.x) * w <= (p.s * h * (p.hw || 0.9)) / 2 && top <= alt + 0.025) g = Math.max(g, top);
  }
  return g;
}
function kresliPlosiny(w, h) {
  if (A.on) return;
  const zem = h * ZEM;
  for (const p of plosiny()) {
    const cx = p.x * w,
      sw = p.s * h,
      pata = zem - HL * h;
    ctx.save();
    // stín na podlaze
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    ctx.ellipse(cx, pata + h * 0.01, sw * 0.65, h * 0.018, 0, 0, Math.PI * 2);
    ctx.fill();
    const im = p.im ? vrstvy[p.im + '2'] : vrstvy.podstavec;
    if (hotovo(im)) {
      const vy = (sw * im.naturalHeight) / im.naturalWidth;
      ctx.drawImage(im, cx - sw / 2, pata - vy, sw, vy);
    }
    ctx.restore();
  }
}
// vodorovně opakovaná vrstva výšky vy, spodkem na y; posun = kolik pixelů ujela (parallaxa)
function pas(im, vy, y, posun, zrcadlit = false) {
  const sw = (im.naturalWidth * vy) / im.naturalHeight,
    w = VW;
  let n = Math.floor(posun / sw);
  for (let x = n * sw - posun; x < w; x += sw, n++) {
    if (zrcadlit && n % 2) {
      // každá druhá kopie zrcadlově – okraje na sebe navazují bez švu
      ctx.save();
      ctx.translate(x + sw, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(im, -1, y - vy, sw + 1, vy);
      ctx.restore();
    } else ctx.drawImage(im, x, y - vy, sw + 1, vy);
  }
}

function nacti() {
  [...Object.keys(DILY), 'bic_rovny'].forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/balrog/' + n + '.webp?v=' + BUILD;
    obr[n] = i;
  });
}
function el(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}
const jenTest = []; // tlačítka ukázky animací – jen pro účet TEST
function postav() {
  if (DOTYK) return postavDotyk();
  cv = el(
    'canvas',
    'position:fixed;inset:0;width:100vw;height:100vh;z-index:1000;background:#000;touch-action:none'
  );
  ctx = cv.getContext('2d');
  document.body.appendChild(cv);
  // tlačítka (hlavně pro dotyk)
  pomoc = el(
    'div',
    'position:fixed;left:0;right:0;bottom:10px;z-index:1001;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;' +
      'font:16px Georgia,serif;user-select:none'
  );
  const tl = (text, dolu, nahoru) => {
    const b = tlacitko(text, dolu, nahoru);
    b.style.padding = '10px 14px';
    pomoc.appendChild(b);
  };
  tl(
    '◀',
    () => (klavesy.ArrowLeft = 1),
    () => (klavesy.ArrowLeft = 0)
  );
  tl(
    '▶',
    () => (klavesy.ArrowRight = 1),
    () => (klavesy.ArrowRight = 0)
  );
  tl('Ovládáš: Balrog', prepni);
  prepinac = pomoc.lastChild;
  jenTest.push(prepinac);
  tl('Bič / Kousnutí', bic);
  tl('Oheň', ohen);
  tl('Lano', lano);
  tl('Křídla', kridla);
  jenTest.push(pomoc.lastChild);
  tl('Skok / Vzlet', skok);
  tl('Znovu', novaHra);
  tl('Souboj / ukázka', rezim);
  jenTest.push(pomoc.lastChild);
  tl('Zpět na mapu', ereborClose);
  document.body.appendChild(pomoc);
}
function tlacitko(text, dolu, nahoru) {
  const b = el(
    'button',
    'font:inherit;color:#ffd9a0;background:#3a1a08cc;border:1px solid #8a4a14;border-radius:10px;' +
      'touch-action:none;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent',
    text
  );
  b.onpointerdown = e => {
    e.preventDefault();
    if (b.setPointerCapture) b.setPointerCapture(e.pointerId);
    dolu();
  };
  if (nahoru) b.onpointerup = b.onpointerleave = b.onpointercancel = nahoru;
  b.oncontextmenu = e => e.preventDefault();
  return b;
}
/* telefon / tablet: stejné rozhraní jako v předchozích levelech – hra v rámečku stránky (#wrap,
   na výšku čtverec 1:1), joystick a kulatá tlačítka schopností (#joy, #btns ze vstup.js), nad hrou
   pruh se životy. Tlačítka: 🔥 oheň, ➰ bič, 💨 skok, a místo zmenšení postavy natažený bič (lano). */
const DOTYK = matchMedia('(pointer:coarse)').matches,
  TLAC = { bF: () => ohen(), bE: () => bic(), bD: () => skok(), bQ: () => lano() };
let puvodni = null; // vzhled tlačítek mimo Erebor (vrací se při zavření)
function postavDotyk() {
  cv = el('canvas');
  cv.className = 'erebor-c';
  ctx = cv.getContext('2d');
  panel = el('canvas');
  panel.id = 'ereborPanel';
  pctx = panel.getContext('2d');
  pomoc = el('div', 'display:none');
  // tlačítka schopností: v Ereboru dělají Erebor akce (zachytí se dřív než jejich obvyklá obsluha)
  addEventListener(
    'pointerdown',
    e => {
      if (!S.ereborOpen) return;
      const b = e.target && e.target.closest && e.target.closest('#bF,#bE,#bD,#bQ');
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ac();
      TLAC[b.id]();
    },
    true
  );
  // ⏸ vrací na mapu (místo pauzy), ťuknutí na hru po konci souboje = znovu
  const zpet = e => {
    if (!S.ereborOpen || !e.target || !e.target.closest || !e.target.closest('#pause')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click') ereborClose();
  };
  addEventListener('pointerdown', zpet, true);
  addEventListener('click', zpet, true);
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (G.konec && G.konecT > 1) novaHra();
  });
}
function dotykZapni(on) {
  const wrap = document.getElementById('wrap'),
    c = document.getElementById('c'),
    tl = Object.keys(TLAC)
      .map(id => document.getElementById(id))
      .filter(Boolean);
  document.body.classList.toggle('erebor', on);
  if (c) c.style.display = on ? 'none' : '';
  if (on) {
    if (wrap) {
      wrap.insertBefore(cv, wrap.firstChild);
      wrap.appendChild(panel);
    }
    puvodni = tl.map(b => [b, b.style.display, b.style.getPropertyValue('--r'), b.className, b.textContent]);
    for (const b of tl) {
      b.style.display = '';
      b.classList.remove('act');
    }
    const q = document.getElementById('bQ');
    if (q) q.textContent = '🪢';
  } else if (puvodni) {
    for (const [b, d, rr, cl, tx] of puvodni) {
      b.style.display = d;
      b.style.setProperty('--r', rr);
      b.className = cl;
      b.textContent = tx;
    }
    puvodni = null;
  }
}
// kroužek kolem tlačítka = nabití (stejně jako v předchozích levelech)
function dotykTlacitka() {
  const n = (id, r, act) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.style.setProperty('--r', Math.round(Math.max(0, Math.min(1, r)) * 50) / 50);
    b.classList.toggle('act', act);
  };
  n('bF', G.stit > 0 ? 1 : 1 - G.ohenCd / (G.ohenMax || 8), G.stit > 0 || G.zar >= 100);
  n('bE', (G.bicNab + G.bicProg) / bicSerie(), B.bic >= 0 || !G.bicDobij);
  n('bD', B.skok >= 0 ? 0 : 1, B.skok >= 0);
  n('bQ', 1 - G.lanoCd / (G.lanoMax || 5), B.lano >= 0);
}
export function ereborOpen() {
  A.on = false;
  G.angmar = false;
  G.pravy = null;
  otevri();
}
// Angmar: stejný engine a ovládání, jiný svět (js/angmar/angmar.js)
export function angmarOpen() {
  otevri();
  A.on = true;
  G.angmar = true;
  if (!nacitani) novaHra();
}
function otevri() {
  ac();
  ereborPredNacti();
  if (!cv) postav();
  cv.style.display = '';
  pomoc.style.display = jeTest() ? '' : 'none'; // dolní tlačítka jen v ukázce (TEST)
  if (DOTYK) dotykZapni(true);
  for (const b of jenTest) if (b && b.style) b.style.display = jeTest() ? '' : 'none';
  if (!jeTest()) G.rezim = 'hra';
  S.ereborOpen = true;
  nacitani = !pripraveno; // souboj (a úvodní hlášky) začne, až je všechno načtené
  nacitaniT = 0;
  if (!nacitani) novaHra();
  posl = 0;
  // rychlé zavření a znovuotevření: stará smyčka ještě čeká na snímek – zrušit ji, ať neběží dvě najednou
  cancelAnimationFrame(rafE);
  rafE = requestAnimationFrame(smycka);
}
let rafE = 0;
function novaHra() {
  aktivni = 'balrog';
  drakReset(1.55);
  if (A.on) Object.assign(D, { smrt: 9, telo: null, obal: null, tlamaBod: null, x: -9, vol: false });
  try {
    applyUpg(); // vylepšení účtu (Životy, Poškození, Obrana…) platí i tady
  } catch (e) {
    varuj('erebor/erebor', e);
  }
  soubojReset();
  dropLogReset();
  hlaskyStop();
  if (A.on) angReset();
  soubojUvod();
  kam = 0;
  if (prepinac) prepinac.textContent = G.rezim === 'hra' ? 'Režim: souboj' : 'Ovládáš: Balrog';
  Object.assign(B, {
    x: 0.3,
    smer: 1,
    sx: 1,
    nakl: 0,
    otoc: -1,
    novy: 1,
    krok: 0,
    jde: 0,
    bic: -1,
    ohen: -1,
    kridla: -1,
    skok: -1,
    otres: 0,
    zak: 0,
    pada: false,
    vz: 0,
    padOd: 0,
    lano: -1,
    uskok: 0,
    altPred: 0,
    lanoCil: null,
    lanoChyt: false,
    vlnaNova: false,
    hl: 0
  });
  castice.length = 0;
}
export function ereborClose() {
  if (A.on) angZavri();
  S.ereborOpen = false;
  hlaskyStop();
  if (cv) cv.style.display = pomoc.style.display = 'none';
  if (DOTYK && cv) dotykZapni(false);
  Object.keys(klavesy).forEach(k => (klavesy[k] = 0));
}
/* ---- akce ---- */
function prepni() {
  if (G.rezim === 'hra') return;
  aktivni = aktivni === 'balrog' ? 'drak' : 'balrog';
  if (prepinac) prepinac.textContent = aktivni === 'balrog' ? 'Ovládáš: Balrog' : 'Ovládáš: Drak';
}
// P: přepnutí souboj ↔ volná ukázka animací
// ukázka animací (volné ovládání obou postav) jen pro účet TEST
const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
function rezim() {
  if (G.rezim === 'hra' && !jeTest()) return;
  G.rezim = G.rezim === 'hra' ? 'ukazka' : 'hra';
  novaHra();
}
const muze = () => !(G.rezim === 'hra' && G.konec === 'prohra');
function zvuk(k) {
  try {
    sfx[k]();
  } catch (e) {
    varuj('erebor/zvuk', e);
  }
}
let bicTrefa = false; // už tento švih zasáhl draka
function bic() {
  if (aktivni === 'drak') return drakAkce('kous') && zvuk('troll');
  // bič (E) se dá spamovat: série švihů (5 + stupně vylepšení), další švih po lusknutí předchozího
  // po přitažení lanem (Q) jde hned švihnout E: přeruší se dojezd lana (jinak by se E ztratilo)
  if (B.lano >= LANO_HOD + LANO_ROV && (B.lanoChyt || G.rezim === 'hra')) B.lano = -1;
  if ((B.bic >= 0 && B.bic < BIC_DAL) || B.lano >= 0 || !muze()) return;
  if (G.rezim === 'hra') {
    if (G.bicNab <= 0 || G.bicDobij) return; // zásobník se dobíjí: bič nejde použít, dokud se nedobije celý
    G.bicNab--;
    G.bicPauza = 0;
  }
  B.bic = 1; // jen druhý (krátký) švih
  bicTrefa = false;
  zvuk('whipKratky');
}
function ohen() {
  if (aktivni === 'drak') return drakAkce('ohen') && setTimeout(() => zvuk('fire'), 450);
  if ((B.ohen >= 0 && B.ohen < 0.6) || !muze()) return;
  if (G.rezim === 'hra') {
    if (G.ohenCd > 0) return; // oheň se nabíjí jako ve všech kolech
    G.ohenMax = 1.6 + (S.FCD || 480) / 60; // pauza po skončení plamene
    G.ohenCd = G.ohenMax;
    G.stit = 1.6; // ohnivý závoj po dobu plamene
  }
  // oheň míří na draka: Balrog se k němu otočí
  if (D.telo && D.smrt < 0 && B.otoc < 0) {
    const sm = Math.sign(D.x - B.x) || B.smer;
    if (sm !== B.smer) {
      B.otoc = 0;
      B.novy = sm;
    }
  }
  if (G.rezim === 'hra' && G.zar >= 100) {
    // plný ohnivý měřič: ohnivá vlna
    G.zar = 0;
    B.vlnaNova = true;
  } else B.ohen = 0;
  try {
    sfx.fire();
  } catch (e) {
    varuj('erebor/ohen', e);
  }
}
/* skok (Shift / 💨): bez směru rovně nahoru (na kámen), se směrem (A/D, joystick) rychlý úskok do strany –
   skok a výpad zároveň, s máchnutím křídel; i při úskoku se dá doskočit na kámen */
function skok() {
  if (aktivni === 'drak') return drakAkce('let');
  if (B.skok >= 0 || B.pada || !muze()) return;
  const sm =
    (klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3 ? 1 : 0) -
    (klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3 ? 1 : 0);
  if (sm && G.skokCd > 0) return; // úskok se nabíjí
  B.skok = 0;
  B.uskok = sm * dosahSkoku();
  if (sm) {
    G.skokMax = cdE(CFG.dashCd, 'kridla');
    G.skokCd = G.skokMax;
    B.smer = sm; // úskok hned po směru, bez otáčení
    B.otoc = -1;
    if (G.rezim === 'hra') G.nezr = Math.max(G.nezr, 0.3); // krátce nezranitelný – dá se proskočit útokem
  }
}
// lano (E): bič natažený do délky, chytí draka – z letu ho strhne k zemi, na zemi ho omráčí
let lanoBuf = 0; // stisknuté Q během švihu bičem se krátce pamatuje a provede se po jeho dojezdu
function lano() {
  if (aktivni === 'drak') return;
  if (B.lano >= 0 || !muze()) return;
  if (B.bic >= 0) {
    lanoBuf = 0.4;
    return;
  }
  lanoBuf = 0;
  if (G.rezim === 'hra' && G.lanoCd > 0) return;
  B.lano = 0;
  B.lanoCil = null;
  B.lanoChyt = false;
  G.lanoMax = cdE(CFG.whipCd, 'bic');
  G.lanoCd = G.lanoMax;
  zvuk('whip');
}
function kridla() {
  if (aktivni === 'drak') return drakAkce('kridla');
  if (B.kridla >= 0 && B.kridla < 0.9) return;
  B.kridla = 0;
}
addEventListener(
  'keydown',
  e => {
    if (!S.ereborOpen) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    klavesy[e.code] = 1;
    if (e.repeat) return;
    // stejné klávesy jako v ostatních kolech: WSAD chůze, mezerník oheň, E bič, Q natažený bič, Shift skok
    if (e.code === 'Escape') ereborClose();
    else if (e.code === 'Space') ohen();
    else if (e.code === 'KeyE') bic();
    else if (e.code === 'KeyQ') lano();
    else if (e.code === 'KeyF') kridla();
    else if (e.code === 'KeyP') rezim();
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') skok();
    else if (e.code === 'Tab' || e.code === 'Digit1' || e.code === 'Digit2') {
      if (e.code === 'Tab' || (e.code === 'Digit1') !== (aktivni === 'balrog')) prepni();
    }
  },
  true
);
addEventListener(
  'keyup',
  e => {
    if (!S.ereborOpen) return;
    e.stopImmediatePropagation();
    klavesy[e.code] = 0;
  },
  true
);

/* ---- pomocné křivky ---- */
const hlad = x => x * x * (3 - 2 * x);
/* skok (Shift): v podřepu se rozmáchne křídly nahoru (0–0,28 s), máchnutím dolů se odrazí (0,28–0,42 s),
   ve vzduchu křídla zase pomalu zvedne (plachtí), dopad 0,95 s a dopérování do 1,2 s.
   kr = poloha křídel: 1 rozmáchnutá nahoru, −1 máchnutá dolů */
const SKOK = 1.2,
  ROZMACH = 0.28,
  ODRAZ = 0.42,
  DOPAD = 0.95;
function skokStav(f) {
  if (f < 0) return { drep: 0, vyska: 0, let: 0, kr: 0 };
  const o = x => hlad(Math.max(0, Math.min(1, x)));
  if (f < ROZMACH) return { drep: o(f / ROZMACH), vyska: 0, let: 0, kr: o(f / ROZMACH) };
  if (f < DOPAD) {
    const p = Math.max(0, (f - 0.3) / (DOPAD - 0.3)),
      v = Math.sin(p * Math.PI),
      dolu = o((f - ROZMACH) / (ODRAZ - ROZMACH));
    return {
      drep: 1 - dolu,
      vyska: v,
      let: v,
      kr: f < ODRAZ ? 1 - 2 * dolu : mezi(-1, 0.25, o((f - ODRAZ) / 0.35))
    };
  }
  const p = (f - DOPAD) / (SKOK - DOPAD);
  return { drep: Math.sin(p * Math.PI) * (1 - p * 0.3), vyska: 0, let: 0, kr: 0.25 * (1 - p) };
}
const mezi = (a, b, x) => a + (b - a) * x;
/* ---- bič: stejný švih jako v Morii a Khazad-dûmu (js/khazad/balrog-kresleni.js) ----
   Obrázek biče se kreslí jako deformovaná síť; každý bod sítě má „vzdálenost od ruky“ s (0 ruka … 1 špička)
   podle trasy EXTR1 a exSwing(s, P) mu dá natočení a roztažení kolem středu – po biči tak běží vlna
   od ruky ke špičce, na špičce lusknutí a pak doznívání. Dva švihy za sebou (fáze wph 0 → 1, každý 1 s). */
const BIC_N = DOTYK ? 20 : 30, // síť biče (na telefonu hrubší – méně kreslení, na malém obrazu stejné)
  BIC_C = [0.5, 0.52];
let bicS = null,
  bicKryti = null;
function bicPokryti(im, n = BIC_N) {
  // které buňky sítě obsahují něco z obrázku (prázdné se nekreslí)
  const R = 64,
    c = document.createElement('canvas');
  c.width = c.height = R;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0, R, R);
  const d = x.getImageData(0, 0, R, R).data,
    k = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x0 = Math.max(0, Math.floor((i * R) / n) - 1),
        x1 = Math.min(R, Math.ceil(((i + 1) * R) / n) + 1),
        y0 = Math.max(0, Math.floor((j * R) / n) - 1),
        y1 = Math.min(R, Math.ceil(((j + 1) * R) / n) + 1);
      for (let yy = y0; yy < y1 && !k[j * n + i]; yy++)
        for (let xx = x0; xx < x1; xx++)
          if (d[(yy * R + xx) * 4 + 3] > 6) {
            k[j * n + i] = 1;
            break;
          }
    }
  return k;
}
// bod biče (u, v v poměrech obrázku) po švihu → souřadnice plátna vrstev
function bicBod(u, v, s, P) {
  const d = DILY.bic,
    sw = exSwing(s, P),
    c = Math.cos(sw[0]),
    sn = Math.sin(sw[0]),
    dx = (u - BIC_C[0]) * sw[1],
    dy = (v - BIC_C[1]) * sw[1];
  return [d[0] + (BIC_C[0] + dx * c - dy * sn) * d[2], d[1] + (BIC_C[1] + dx * sn + dy * c) * d[3]];
}
function bicSit(P, lano = null) {
  const im = obr.bic;
  if (!im || !im.complete || !im.naturalWidth) return;
  const n = BIC_N;
  if (!bicS) bicS = exWhipS(n, EXTR1);
  if (!bicKryti)
    try {
      bicKryti = bicPokryti(im);
    } catch (e) {
      bicKryti = new Uint8Array(n * n).fill(1);
    }
  const V = new Float32Array((n + 1) * (n + 1) * 2);
  // lano: rovná poloha (od ruky k cíli T) a míra narovnání každého bodu
  let rov = null;
  if (lano && lano.T) {
    if (!bicOds) bicOds = spoctiOdsazeni(n);
    const P0 = bicOds.P0,
      dx = lano.T[0] - P0[0],
      dy = lano.T[1] - P0[1],
      Ls = Math.hypot(dx, dy) || 1;
    rov = { P0, ux: dx / Ls, uy: dy / Ls, Ls };
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const id = j * (n + 1) + i,
        sv = bicS[id],
        q = bicBod(i / n, j / n, sv, P);
      if (rov) {
        // špička se připne první (a1·s³), pak se narovná celý bič (a2)
        const b = Math.max(lano.a1 * sv * sv * sv, lano.a2),
          d = bicOds.d[id],
          rx = rov.P0[0] + rov.ux * sv * rov.Ls - rov.uy * d,
          ry = rov.P0[1] + rov.uy * sv * rov.Ls + rov.ux * d;
        q[0] += (rx - q[0]) * b;
        q[1] += (ry - q[1]) * b;
      }
      V[id * 2] = q[0];
      V[id * 2 + 1] = q[1];
    }
  let bunka = null;
  const s4 = (i, j) => {
    const a = j * (n + 1) + i;
    return [bicS[a], bicS[a + 1], bicS[a + n + 1], bicS[a + n + 2]];
  };
  if (rov && (lano.a1 > 0.02 || lano.a2 > 0.02))
    // buňky, kde se bič kříží sám se sebou (rohy z různých míst biče), by se při narovnání roztrhly
    bunka = (i, j) => {
      const q = s4(i, j);
      return Math.max(...q) - Math.min(...q) > 0.12 ? 0 : (lano.alfa ?? 1);
    };
  else if (lano && lano.celo !== undefined)
    // odhalování: vidět jen část biče, kam už doběhla tlaková vlna
    bunka = (i, j) => {
      const q = s4(i, j),
        sp = (q[0] + q[1] + q[2] + q[3]) / 4;
      return Math.max(0, Math.min(1, (lano.celo - sp) / 0.05));
    };
  sit(im, n, bicKryti, V, bunka);
}
/* pro každý bod sítě biče: kolmá vzdálenost od trasy biče (souřadnice vrstev) – aby měl narovnaný bič
   stejnou tloušťku a tvar */
let bicOds = null;
function spoctiOdsazeni(n) {
  const [x0, y0, W, H] = DILY.bic,
    tr = EXTR1.map(q => [x0 + q[0] * W, y0 + q[1] * H]),
    cum = [0];
  for (let i = 1; i < tr.length; i++)
    cum.push(cum[i - 1] + Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]));
  const L = cum[cum.length - 1],
    SP = [];
  for (let k = 1; k < tr.length; k++) {
    const p = tr[k - 1],
      q = tr[k],
      l = cum[k] - cum[k - 1],
      tx = (q[0] - p[0]) / (l || 1),
      ty = (q[1] - p[1]) / (l || 1);
    for (let m = 0; m < 12; m++) {
      const f = m / 12;
      SP.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, (cum[k - 1] + l * f) / L, tx, ty]);
    }
  }
  const d = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const id = j * (n + 1) + i,
        vx = x0 + (i / n) * W,
        vy = y0 + (j / n) * H,
        sv = bicS[id];
      let nej = null,
        nc = Infinity;
      for (const q of SP) {
        const ds = (q[2] - sv) * L,
          c = (vx - q[0]) ** 2 + (vy - q[1]) ** 2 + ds * ds * 0.5;
        if (c < nc) {
          nc = c;
          nej = q;
        }
      }
      d[id] = Math.max(-110, Math.min(110, (vx - nej[0]) * -nej[4] + (vy - nej[1]) * nej[3]));
    }
  return { d, P0: tr[0] };
}
/* vykreslení obrázku deformovaného sítí: V = vrcholy (n+1)×(n+1) v souřadnicích plátna vrstev */
function sit(im, n, kryti, V, bunka) {
  const W0 = im.naturalWidth,
    H0 = im.naturalHeight,
    sw = W0 / n,
    sh = H0 / n,
    ex = 1.6,
    [src, q] = male(im);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (!kryti[j * n + i]) continue;
      const al = bunka ? bunka(i, j) : 1;
      if (al <= 0.003) continue;
      const a = (j * (n + 1) + i) * 2,
        b = a + 2,
        c = a + (n + 1) * 2,
        X0 = i * sw,
        Y0 = j * sh,
        ax = (V[b] - V[a]) / sw,
        ay = (V[b + 1] - V[a + 1]) / sw,
        cx = (V[c] - V[a]) / sh,
        cy = (V[c + 1] - V[a + 1]) / sh;
      ctx.save();
      if (al < 1) ctx.globalAlpha *= al;
      ctx.transform(ax, ay, cx, cy, V[a] - ax * X0 - cx * Y0, V[a + 1] - ay * X0 - cy * Y0);
      ctx.drawImage(
        src,
        (X0 - ex) * q,
        (Y0 - ex) * q,
        (sw + 2 * ex) * q,
        (sh + 2 * ex) * q,
        X0 - ex,
        Y0 - ex,
        sw + 2 * ex,
        sh + 2 * ex
      );
      ctx.restore();
    }
}
/* ---- oheň na hlavě: obrázek se překreslí po tenkých vodorovných proužcích do pomocného plátna –
   každý proužek se posune do strany a natáhne, spodek drží na temeni, špičky se kroutí a šlehají.
   Proužky na sebe přesně navazují (celé pixely), takže nevzniká žádná viditelná mřížka. ---- */
let ohenPl = null;
function ohenVrstva(fo, faze) {
  const im = male(obr.ohen)[0],
    Wi = im.width || im.naturalWidth,
    Hi = im.height || im.naturalHeight,
    padX = Math.round(Wi * 0.25),
    padY = Math.round(Hi * 0.5);
  if (!ohenPl) ohenPl = document.createElement('canvas');
  if (ohenPl.width !== Wi + 2 * padX || ohenPl.height !== Hi + padY) {
    ohenPl.width = Wi + 2 * padX;
    ohenPl.height = Hi + padY;
  }
  const o = ohenPl.getContext('2d'),
    tt = t + faze,
    vitr = -B.jde * 0.1 - B.nakl * 0.02, // při chůzi plameny vlají dozadu
    n = Math.ceil(Hi / 3),
    hs = Hi / n,
    hf = v => Math.pow(1 - v, 1.5), // nahoře se hýbe nejvíc, u kořene nic
    Y = new Array(n + 1);
  for (let j = 0; j <= n; j++) {
    const v = j / n,
      nat = 0.05 * (0.5 + 0.5 * Math.sin(tt * 6.1)) + 0.02 * Math.sin(tt * 11.7 - v * 4) + fo * 0.25; // natažení nahoru
    Y[j] = Math.round(padY + v * Hi - hf(v) * Hi * nat);
  }
  o.clearRect(0, 0, ohenPl.width, ohenPl.height);
  for (let j = 0; j < n; j++) {
    const y0 = Math.max(Y[j], j ? Y[j - 1] : 0),
      y1 = Y[j + 1];
    if (y1 <= y0) continue;
    const v = (j + 0.5) / n,
      f = hf(v),
      dx =
        f *
        Wi *
        (0.05 * Math.sin(tt * 4.7 + v * 8) +
          0.03 * Math.sin(tt * 7.9 - v * 13) +
          0.015 * Math.sin(tt * 13.3 + v * 21) +
          vitr),
      ws = 1 + f * (0.08 * Math.sin(tt * 6.3 + v * 10) + 0.04 * Math.sin(tt * 9.1 - v * 17));
    o.drawImage(im, 0, j * hs, Wi, hs, padX + (Wi * (1 - ws)) / 2 + dx, y0, Wi * ws, y1 - y0);
  }
  return [ohenPl, padX, padY];
}
function ohenKresli(pl, fo, faze) {
  const im = obr.ohen;
  if (!im || !im.complete || !im.naturalWidth) return;
  const [pc, padX, padY] = ohenVrstva(fo, faze),
    [x0, y0, W, H] = DILY.ohen,
    [kx, ky] = KLOUB.ohen,
    mx = W / (male(im)[0].width || im.naturalWidth),
    my = H / (male(im)[0].height || im.naturalHeight);
  ctx.save();
  ctx.translate(kx, ky);
  ctx.scale(pl, pl);
  ctx.translate(-kx, -ky);
  ctx.drawImage(pc, x0 - padX * mx, y0 - padY * my, pc.width * mx, pc.height * my);
  ctx.restore();
}

/* bič během nataženého biče (kreslí se v souřadnicích vrstev uvnitř kloubu levé ruky) */
function lanoSit(tt) {
  const f = B.lano,
    klid = { t: tt * 60, wph: -1 };
  if (f >= LANO_HOD + LANO_ROV + LANO_DRZ) {
    // znovu se objeví švihem: tlaková vlna od ruky, bič vidět jen za ní
    const wph = Math.min(1, (f - LANO_HOD - LANO_ROV - LANO_DRZ) / LANO_ODHAL),
      cs = Math.min(1, Math.max(0, wph / 0.42)),
      cel = cs * cs * (3 - 2 * cs) * 1.3;
    bicSit({ t: tt * 60, wph }, { celo: cel });
    return;
  }
  if (!B.lanoCil || !mSvet || !ctx.getTransform) return;
  // cíl ze světa do souřadnic vrstev (inverze aktuální transformace)
  const m0 = ctx.getTransform();
  if (!m0.invertSelf) return;
  const inv = m0.invertSelf(),
    sx = B.lanoCil[0],
    sy2 = B.lanoCil[1],
    dx = mSvet.a * sx + mSvet.c * sy2 + mSvet.e,
    dy = mSvet.b * sx + mSvet.d * sy2 + mSvet.f,
    T = [inv.a * dx + inv.c * dy + inv.e, inv.b * dx + inv.d * dy + inv.f];
  let a1, a2;
  if (f < LANO_HOD) {
    a1 = hlad(f / LANO_HOD);
    a2 = 0;
  } else if (B.lanoChyt) {
    a1 = 1;
    a2 = hlad(Math.min(1, (f - LANO_HOD) / LANO_ROV));
  } else {
    a1 = 1 - hlad(Math.min(1, (f - LANO_HOD) / LANO_ROV)); // minul: bič se stáhne zpátky
    a2 = 0;
  }
  if (f >= LANO_HOD + LANO_ROV && B.lanoChyt) return; // napnutý – kreslí se rovným pruhem ve světě
  bicSit(klid, { T, a1, a2, alfa: 1 - Math.max(0, (a2 - 0.7) / 0.3) });
}
/* natočení ruky při švihu (jako P.tw v exPose): nápřah, švih, návrat */
function bicTw(ph) {
  if (ph < 0) return 0;
  if (ph < 0.18) return -1 + 2.4 * Math.pow(ph / 0.18, 1.6);
  if (ph < 0.55) return 1.4 * Math.cos(((ph - 0.18) / 0.37) * 1.57);
  return -0.5 * hlad(Math.min(1, (ph - 0.55) / 0.45));
}

/* ---- částice (jiskry a plameny) ---- */
/* typ: 0 = jiskra/uhlík, 1 = plamen (z bílé přes žlutou a oranžovou do rudé, pak dým), 2 = dým */
function castice_(x, y, vx, vy, r, zivot, typ, zdroj = '') {
  if (castice.length > (DOTYK ? 550 : 1500)) return;
  castice.push({ x, y, vx, vy, r, t: 0, d: zivot, b: typ, s: Math.random() * 20, z: zdroj });
}
// předkreslené měkké kotouče: barvy plamene podle stáří + tmavý dým
const PALETA = [
  [0, 255, 250, 228],
  [0.15, 255, 226, 125],
  [0.35, 255, 150, 40],
  [0.6, 228, 70, 14],
  [1, 110, 18, 4]
];
let skvrny = null,
  dymSkvrna = null;
function skvrna(r, g, b, stred = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},${stred})`);
  gr.addColorStop(0.45, `rgba(${r},${g},${b},${stred * 0.45})`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}
function pripravSkvrny() {
  skvrny = [];
  for (let i = 0; i < 32; i++) {
    const q = i / 31;
    let k = 1;
    while (k < PALETA.length - 1 && PALETA[k][0] < q) k++;
    const A = PALETA[k - 1],
      Bp = PALETA[k],
      f = (q - A[0]) / (Bp[0] - A[0] || 1);
    skvrny.push(skvrna(...[1, 2, 3].map(j => Math.round(A[j] + (Bp[j] - A[j]) * f))));
  }
  dymSkvrna = skvrna(28, 22, 20, 0.9);
}
// rozšíření konce proudu: 0 v první půlce, plynule do 1 na konci
const kon = q => (q < 0.5 ? 0 : (x => x * x * (3 - 2 * x))((q - 0.5) / 0.5));
// mihotání světla ohně
const mihot = (tt, f = 0) =>
  0.8 + 0.12 * Math.sin(tt * 17 + f) + 0.08 * Math.sin(tt * 31 + 1 + f) + 0.05 * Math.sin(tt * 7.7 + f);
function zare(x, y, r, a, rgb = '255,120,30') {
  if (a <= 0.003 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`);
  g.addColorStop(0.5, `rgba(${rgb},${(a * 0.35).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function kresliSkvrnu(im, x, y, r, natah, uhel, a) {
  ctx.globalAlpha = Math.min(1, a);
  ctx.translate(x, y);
  ctx.rotate(uhel);
  ctx.drawImage(im, -r * natah, -r, 2 * r * natah, 2 * r);
  ctx.rotate(-uhel);
  ctx.translate(-x, -y);
}
// bod z plátna vrstev → obrazovka (podle aktuální polohy Balroga, bez natočení dílů)
let mapa = null;
function naObr(px, py) {
  const [ox, oy, k, sx, sy] = mapa;
  return [ox + (px - SPR_W / 2) * k * sx, oy + (py - SPR_H) * k * sy];
}

/* ---- kreslení dílu kolem kloubu ---- */
/* telefon: obrázky Balroga se kreslí z předem zmenšených kopií (na velikost, v jaké jsou na displeji) –
   kreslení z velkých předloh do malého obrazu je na mobilu pomalé, vzhled zůstává stejný */
let FJ = 1; // poměr zmenšení předloh (1 = originál), nastavuje snimek()
const MALE = new Map();
function male(im, f = FJ) {
  if (f >= 0.9 || !im || !im.naturalWidth) return [im, 1];
  f = Math.max(0.15, Math.round(f * 20) / 20);
  const c = MALE.get(im);
  if (c && c.f === f) return [c.c, c.q];
  const cc = document.createElement('canvas');
  cc.width = Math.max(1, Math.round(im.naturalWidth * f));
  cc.height = Math.max(1, Math.round(im.naturalHeight * f));
  const x = cc.getContext('2d');
  if (!x) return [im, 1];
  x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0, cc.width, cc.height);
  const q = cc.width / im.naturalWidth;
  MALE.set(im, { c: cc, f, q });
  return [cc, q];
}
function dil(n, uhel, sx = 1, sy = 1, dx = 0, dy = 0) {
  const i = obr[n],
    d = DILY[n],
    [kx, ky] = KLOUB[n];
  if (!i || !i.complete || !i.naturalWidth) return;
  ctx.save();
  ctx.translate(kx + dx, ky + dy);
  ctx.rotate(uhel);
  ctx.scale(sx, sy);
  ctx.translate(-kx, -ky);
  ctx.drawImage(male(i)[0], d[0], d[1], d[2], d[3]);
  ctx.restore();
}
/* svítící enchant nasazených křídel (vrstva dílu = maska) – stejná poloha jako dil(n, uhel) */
function auraDil(n, uhel, vpredu) {
  const en = nasazenyEnchant('kridla'),
    i = obr[n],
    d = DILY[n],
    [kx, ky] = KLOUB[n];
  if (en < 4 || !i || !i.complete || !i.naturalWidth) return;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(uhel);
  ctx.translate(-kx, -ky);
  auraNaBalrogovi(ctx, i, { x: d[0], y: d[1], w: d[2], h: d[3] }, en, vpredu, {
    n: Math.round((22 * d[2]) / 520),
    tl: SPR_W / 430,
    mer: SPR_W / d[2]
  });
  ctx.restore();
}
/* plameny (a u +11 blesky) ze švihajícího biče – body přes stejnou síť jako bicSit */
function auraBic(P) {
  const en = nasazenyEnchant('bic'),
    im = obr.bic;
  if (en < 4 || !bicS || !im || !im.complete || !im.naturalWidth) return;
  const n = BIC_N;
  auraNaBalrogovi(ctx, im, { x: 0, y: 0, w: SPR_W, h: SPR_H }, en, true, {
    pt: (u, v) => bicBod(u, v, bicS[Math.round(v * n) * (n + 1) + Math.round(u * n)], P),
    sil: () => {},
    bic: true,
    n: 26,
    tl: SPR_W / 430
  });
}
function vKloubu(n, uhel, fn) {
  const [kx, ky] = KLOUB[n];
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(uhel);
  ctx.translate(-kx, -ky);
  fn();
  ctx.restore();
}

/* ---- pozadí: síň pod Osamělou horou, hromady zlata ---- */
function pozadi(w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#07060a');
  g.addColorStop(0.6, '#1a1208');
  g.addColorStop(1, '#2b1d08');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // sloupy trpasličí síně
  for (let i = 0; i < 7; i++) {
    const x = ((i + 0.5) / 7) * w,
      sw = w * 0.045;
    const gs = ctx.createLinearGradient(x - sw, 0, x + sw, 0);
    gs.addColorStop(0, 'rgba(0,0,0,0)');
    gs.addColorStop(0.5, 'rgba(70,58,40,.35)');
    gs.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gs;
    ctx.fillRect(x - sw, 0, 2 * sw, h * 0.85);
  }
  // hromady zlata
  const hromada = (cx, sirka, vyska) => {
    const gz = ctx.createRadialGradient(cx, h, 0, cx, h, sirka);
    gz.addColorStop(0, 'rgba(255,200,80,.55)');
    gz.addColorStop(0.5, 'rgba(190,130,30,.35)');
    gz.addColorStop(1, 'rgba(90,60,10,0)');
    ctx.fillStyle = gz;
    ctx.beginPath();
    ctx.ellipse(cx, h, sirka, vyska, 0, Math.PI, 0);
    ctx.fill();
  };
  hromada(w * 0.15, w * 0.3, h * 0.22);
  hromada(w * 0.85, w * 0.32, h * 0.26);
  hromada(w * 0.5, w * 0.45, h * 0.14);
  // třpyt zlata
  for (let i = 0; i < 40; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * w,
      y = h - (Math.sin(i * 37.3) * 0.5 + 0.5) * h * 0.18,
      a = Math.max(0, Math.sin(t * 2 + i * 1.7)) * 0.8;
    ctx.fillStyle = 'rgba(255,240,170,' + a.toFixed(2) + ')';
    ctx.fillRect(x, y, 2, 2);
  }
}

/* ---- jeden snímek ---- */
/* lano: rovný bič (obrazky/erebor/balrog/bic_rovny.webp, připravuje tools/bic_rovny.py) natažený
   od ruky k cíli po kouscích; dokud není napnutý, vlní se */
function kresliLano(hx, hy, cx, cy, k, alfa) {
  const im = obr.bic_rovny;
  if (!hotovo(im) || alfa <= 0.01) return;
  const L = Math.hypot(cx - hx, cy - hy),
    th = im.naturalHeight * k;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(cy - hy, cx - hx));
  // úsek u rukojeti je v obrázku tenký a průsvitný – přímka se kreslí z jednolité části biče
  const s0 = Math.round(im.naturalWidth * 0.16),
    sw = im.naturalWidth - s0,
    H0 = im.naturalHeight;
  ctx.globalAlpha = alfa;
  ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(t * 23));
  ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
  ctx.restore();
}
/* konec nataženého biče dvakrát obtočený kolem dračího krku: smyčky kolmo na krk (od těla k hlavě),
   zadní půlky smyček jsou za krkem (tmavší), přední přes něj. Kreslí se pruhem rovného biče po kouscích.
   P = bod, kde bič na krk dosedl (začátek smyček), prog = jak daleko je obtočený (0–1). */
// geometrie smyček kolem dračího krku (ve světě): střed první smyčky (u hlavy), osa krku u, kolmice n
function smyckyGeo() {
  if (!D.telo) return null;
  const [o1, o2] = D.krkOsa || [D.telo, D.tlamaBod || D.telo],
    ax = o2[0] - o1[0],
    ay = o2[1] - o1[1],
    al = Math.hypot(ax, ay) || 1,
    ux = ax / al, // osa krku (k hlavě)
    uy = ay / al;
  let nx = -uy, // kolmo na krk, nahoru
    ny = ux;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const kd = D.k || 0.5,
    R = 150 * kd, // poloměr smyčky (tloušťka krku i s ostny)
    rozestup = 70 * kd, // posun smyček podél krku (od hlavy k tělu)
    [kx, ky] = D.krk || D.telo;
  return { cx: kx + ux * rozestup * 0.5, cy: ky + uy * rozestup * 0.5, ux, uy, nx, ny, R, rozestup };
}
// kam se připne přímka biče: horní okraj první smyčky
function smyckyZacatek() {
  const g = smyckyGeo();
  return g ? [g.cx + g.nx * g.R, g.cy + g.ny * g.R] : null;
}
function kresliOvinuti(k, prog, alfa) {
  const im = obr.bic_rovny,
    g = smyckyGeo();
  if (!hotovo(im) || !g || alfa <= 0.01 || prog <= 0) return;
  const { cx, cy, ux, uy, nx, ny, R, rozestup } = g,
    sirka = 0.38, // smyčka v perspektivě: jak moc se rozevře podél krku
    otacek = 2,
    N = Math.ceil(56 * otacek * prog),
    th = im.naturalHeight * k * 1.6,
    sw = im.naturalWidth,
    // od horního okraje přes přední stranu dolů, za krkem (neviditelně) zpět nahoru; každá další smyčka blíž k tělu
    bod = th_ => {
      const d = (th_ / (Math.PI * 2)) * rozestup,
        c = Math.cos(th_),
        sn = Math.sin(th_);
      return [cx + nx * R * c - ux * (R * sirka * sn + d), cy + ny * R * c - uy * (R * sirka * sn + d), sn];
    };
  const usek = (a, b, i, vzadu) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) return;
    ctx.save();
    ctx.translate(a[0], a[1]);
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    ctx.globalAlpha = alfa * (vzadu ? 0.55 : 1);
    const sx = sw * (0.4 + 0.3 * (i / N)), // prostřední, ještě silná část biče (ke konci tenčí)
      sl = Math.max(2, sw * 0.006);
    ctx.drawImage(im, sx, 0, sl, im.naturalHeight, 0, -th / 2, L + 1, th);
    if (!vzadu) {
      // rozžhavení jako u napnutého biče
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(t * 23));
      ctx.drawImage(im, sx, 0, sl, im.naturalHeight, 0, -th / 2, L + 1, th);
    }
    ctx.restore();
  };
  const tmax = Math.PI * 2 * otacek * prog,
    body = [];
  for (let i = 0; i <= N; i++) body.push(bod((tmax * i) / N));
  // jen přední části – co je za krkem, z našeho pohledu vidět není
  for (let i = 0; i < N; i++) if (body[i][2] + body[i + 1][2] > -0.1) usek(body[i], body[i + 1], i, false);
}
const zasB = (b, h) => (A.on ? angBic(b, h) : zasahBicem(b, h));
function smycka(now) {
  if (!S.ereborOpen) return;
  rafE = requestAnimationFrame(smycka);
  try {
    snimek(now);
  } catch (e) {
    varuj('erebor/snimek', e);
  }
}
function snimek(now) {
  const dt = posl ? Math.min(0.05, (now - posl) / 1000) : 1 / 60;
  posl = now;
  t += dt;
  const dpr = Math.min(DOTYK ? 1.5 : 2, devicePixelRatio || 1); // na telefonu menší rozlišení – plynulejší
  if (DOTYK) {
    VW = cv.clientWidth || innerWidth;
    VH = cv.clientHeight || VW;
    if (G.rezim !== 'hra') G.rezim = 'hra'; // na dotyku jen souboj
    dotykTlacitka();
  } else {
    VW = innerWidth;
    VH = innerHeight;
  }
  const w = VW,
    h = VH;
  SVET = A.on ? angSvet(w, h) : 2;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // telefon: předlohy Balroga zmenšit na ~1,6× velikosti na displeji (ostré, ale lehké na kreslení)
  FJ = DOTYK ? Math.min(1, ((h * TELO_B) / 964) * dpr * 1.6) : 1;
  if (nacitani) {
    nacitaniT += dt;
    if (!pripraveno && nacitaniT < 12) return kresliNacitani(w, h);
    nacitani = false;
    novaHra();
  }

  // pohyb
  const vlevo = klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3, // joystick na dotyku
    vpravo = klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3,
    smer = (vpravo ? 1 : 0) - (vlevo ? 1 : 0);
  const hraje = G.rezim === 'hra';
  if (hraje) aktivni = 'balrog';
  const smerB = aktivni === 'balrog' && muze() ? smer : 0,
    smerD = hraje ? (A.on ? 0 : drakRizeni(dt, B, w, h, SVET)) : aktivni === 'drak' ? smer : 0;
  B.jde += ((smerB ? 1 : 0) - B.jde) * Math.min(1, dt * 6);
  /* otočení (0,2 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne; během otáčení stojí na místě */
  if (smerB && smerB !== B.smer && B.otoc < 0) {
    B.otoc = 0;
    B.novy = smerB;
  }
  const kroku = smerB * dt * 0.36 * (1 + 0.05 * ((S.UP && S.UP.rychlost) | 0)); // 3× rychlejší než dřív; vylepšení Rychlost
  const vSkoku = B.skok >= 0;
  if (B.otoc >= 0) {
    B.otoc += dt;
    if (B.otoc >= OTOC / 2) B.smer = B.novy;
    if (B.otoc >= OTOC) B.otoc = -1;
    if (vSkoku) B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + kroku)); // ve vzduchu se dá řídit i při otáčení
  } else if (smerB)
    // ve skoku se dá řídit vždy; při úskoku do strany jen napůl (úskok sám nese dopředu)
    B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + (B.uskok && vSkoku ? kroku * 0.5 : kroku)));
  // úskok: rychlý výpad do strany během skoku (~0,55 výšky obrazovky), nejrychleji při odrazu
  if (B.uskok && B.skok >= 0.2 && B.skok < DOPAD) {
    const f = (B.skok - 0.2) / (DOPAD - 0.2),
      v = (1.5 + 1.2 * Math.cos(f * Math.PI)) * (h / w); // šířky obrazovky za s
    B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + B.uskok * v * dt));
    if (Math.random() < dt * 40) {
      const [bx, by] = mapa ? [mapa[0], mapa[1] - h * 0.12] : [B.x * w, h * 0.7];
      castice_(bx - B.uskok * h * 0.05, by, -B.uskok * 120, -30, 5 + Math.random() * 5, 0.5, 0, 'b');
    }
  }
  if (B.skok < 0 && !B.pada) B.uskok = 0;
  B.sx = B.smer * (1 - (2 / 3) * (B.otoc >= 0 ? 1 - Math.abs(1 - (2 * B.otoc) / OTOC) : 0));
  // náklon do chůze (B.nakl: −1 doleva … 1 doprava, plynule)
  B.nakl += ((B.uskok && B.skok >= 0 ? B.uskok * 2.6 : B.smer * B.jde) - B.nakl) * Math.min(1, dt * 8);
  B.krok += dt * 11 * B.jde; // rychlejší kroky k rychlejší chůzi
  if (B.bic >= 0 && (B.bic += dt * 1.5) > BIC) B.bic = -1; // švih 1,5× rychleji, ať jde spamovat
  if (B.ohen >= 0 && (B.ohen += dt) > 1.6) B.ohen = -1;
  if (B.kridla >= 0 && (B.kridla += dt) > 1.4) B.kridla = -1;
  const predSkokem = B.skok;
  if (B.skok >= 0 && (B.skok += dt * 2) > SKOK) B.skok = -1; // skok běží 2× rychleji
  B.otres = Math.max(0, B.otres - dt * 3);
  // svislý pohyb: výskok na plošinu, seskok, pád z hrany (B.zak = výška pod nohama, podíl h)
  const veSkoku = B.skok >= ODRAZ && B.skok < DOPAD,
    altNyni = B.zak + (veSkoku ? skokStav(B.skok).vyska * VYS_SKOK : 0),
    // plošina se počítá i když nohy mezi snímky proletěly přes její horní desku (pomalý telefon)
    g = povrch(B.x, Math.max(altNyni, veSkoku ? B.altPred || 0 : 0), w, h);
  B.altPred = altNyni;
  B.alt = altNyni; // výška nohou nad podlahou – souboj podle ní pozná přeskočení útoku
  let dopadl = predSkokem >= 0 && predSkokem < DOPAD && B.skok >= DOPAD;
  if (veSkoku) {
    const alt = altNyni;
    if (B.skok > (ODRAZ + DOPAD) / 2 && alt <= g && g > B.zak) {
      B.zak = g; // doskočil na plošinu
      B.skok = DOPAD;
      dopadl = true;
    }
  } else if (dopadl && g < B.zak - 0.02) {
    // seskočil z plošiny: místo dopadu padá dál
    dopadl = false;
    B.skok = -1;
    B.pada = true;
    B.vz = -1.6;
    B.padOd = B.zak;
  }
  if (B.pada) {
    B.vz -= 12 * dt; // pád odpovídá 2× rychlejšímu skoku
    B.zak += B.vz * dt;
    if (B.zak <= g) {
      B.zak = g;
      B.pada = false;
      if (B.padOd - g > 0.05) {
        B.skok = DOPAD; // dopérování
        dopadl = true;
      }
    }
  } else if (!veSkoku) {
    if (g < B.zak - 0.02) {
      B.pada = true; // sešel z hrany
      B.vz = 0;
      B.padOd = B.zak;
    } else B.zak = g;
  }
  if (lanoBuf > 0) {
    lanoBuf -= dt;
    if (B.bic < 0 && B.lano < 0) lano();
  }
  if (B.lano >= 0) {
    const pred = B.lano;
    B.lano += dt;
    // minul: bič se vrátí a konec; chycený: po přitažení se bič znovu objeví švihem (zvuk švihu)
    if (!B.lanoChyt && B.lano >= LANO_HOD + LANO_ROV && pred >= LANO_HOD) B.lano = -1;
    else if (pred < LANO_HOD + LANO_ROV + LANO_DRZ && B.lano >= LANO_HOD + LANO_ROV + LANO_DRZ) zvuk('whip');
    if (B.lano >= LANO_KONEC) B.lano = -1;
  }
  // na plošině stojí kousek v pozadí (menší), na rovině vepředu
  B.hl += ((B.zak > 0.01 && !B.pada ? 1 : 0) - B.hl) * Math.min(1, dt * 6);

  // otřes obrazovky při prásknutí bičem
  const ot = B.otres * 10;
  ctx.save();
  if (ot) ctx.translate((Math.random() - 0.5) * ot, (Math.random() - 0.5) * ot);
  // kamera za ovládanou postavou
  let cx = (aktivni === 'balrog' ? B.x : D.x) - 0.5;
  if (hraje && A.on) cx = B.x - 0.5;
  else if (hraje) {
    // v souboji drží v záběru oba, Balrog ale nesmí utéct z obrazovky
    cx = D.vol && D.z > 0.4 ? B.x - 0.5 : (B.x + D.x) / 2 - 0.5;
    cx = Math.max(B.x - 0.85, Math.min(B.x - 0.15, cx));
  }
  const cil = Math.max(0, Math.min(SVET - 1, cx)) * w;
  kam += (cil - kam) * Math.min(1, dt * 4);
  const zem = h * ZEM;
  let drakNakreslen = false;
  const drakVzadu = D.vol && D.z > 0.45,
    kresliDraka = () => {
      drakNakreslen = true;
      if (A.on) return;
      B.otres = Math.max(
        B.otres,
        drakKresli({ ctx, w, h, t, dt, smer: smerD, castice: castice_, zem, svet: SVET, kam })
      );
      // rozžhavený drak: ohnivá animace jako u předmětů +10, dokud ho Balrog nepraští bičem
      if (G.drakZhav && D.telo && D.smrt < 0)
        auraEnchant(ctx, 10, { x: D.telo[0] - h * 0.45, y: D.telo[1] - h * 0.42, w: h * 0.9, h: h * 0.84 }, false, {
          h: 4,
          s: 100,
          l: 52,
          a: 0.7,
          sila: 1
        });
    };
  if (A.on) angPozadi(ctx, w, h, kam);
  else if (hotovo(vr('sin')) && hotovo(vr('zlato')) && hotovo(vr('podlaha'))) {
    // síň vzadu: přes celou výšku, posun 0,25×
    pas(vr('sin'), h, h, kam * 0.25);
    // ztmavení horní části síně, ať vyniknou postavy a světlo ohně
    const gt = ctx.createLinearGradient(0, 0, 0, h);
    gt.addColorStop(0, 'rgba(0,0,0,.55)');
    gt.addColorStop(0.55, 'rgba(0,0,0,.15)');
    gt.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = gt;
    ctx.fillRect(0, 0, w, h);
    // hromady zlata: vzdálené (posun 0,5×, ztmavené) a bližší (jen kulisa, nechodí se po nich)
    ctx.globalAlpha = 0.55;
    pas(vr('zlato'), h * 0.3, zem - h * 0.03, kam * 0.5 + w * 0.15, true);
    ctx.globalAlpha = 1;
    // drak daleko vzadu letí za bližšími hromadami
    if (drakVzadu) {
      ctx.save();
      ctx.translate(-kam, 0);
      kresliDraka();
      ctx.restore();
    }
    pas(vr('zlato'), h * ZL_V, zem + ZL_B * h, kam + ZL_POS * w, true);
    // podlaha: jede se světem; nahoře zlatý okraj, na kterém postavy stojí
    pas(vr('podlaha'), h * 0.2, zem + h * 0.17, kam);
  } else pozadi(w, h);
  ctx.save();
  ctx.translate(-kam, 0); // svět (postavy, částice, světlo) v souřadnicích arény
  mSvet = ctx.getTransform ? ctx.getTransform() : null;
  kresliPlosiny(w, h);
  if (A.on) angSvetKresli(ctx, w, h, dt, t, zem, kam);
  // drak vepředu (za Balrogem)
  if (!drakNakreslen) kresliDraka();

  // Balrog
  const k = ((h * TELO_B) / 964) * (1 - 0.15 * B.hl), // tělo na vrstvách: hlava (y 568) až chodidla (~1532)
    dech = Math.sin(t * 1.7),
    sk = B.pada ? { drep: 0, vyska: 0, let: 1, kr: 0.5 } : skokStav(B.skok),
    hup = Math.abs(Math.sin(B.krok)) * B.jde * (1 - sk.let),
    ox = w * B.x,
    oy = zem - B.zak * h - hup * h * 0.007 - sk.vyska * VYS_SKOK * h,
    sy = 1 - 0.07 * sk.drep; // přikrčení / pružení při dopadu
  mapa = [ox, oy, k, B.sx, sy];
  // natažený bič: ruka, cíl (krk draka), zásah ve chvíli, kdy špička doletí
  lanoRuka = null;
  if (B.lano >= 0) {
    const [kx, ky] = KLOUB.kridlo_leve,
      u = kridloLposl,
      [rx, ry] = [529 - kx, 977 - ky],
      ruka = naObr(kx + rx * Math.cos(u) - ry * Math.sin(u), ky + rx * Math.sin(u) + ry * Math.cos(u)),
      dosah = (hotovo(obr.bic_rovny) ? obr.bic_rovny.naturalWidth : 4850) * k;
    lanoRuka = ruka;
    const cilD = () => {
      if (A.on) return angLanoCil(ruka, dosah, B) || [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5];
      if (!D.telo) return [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5];
      const z0 = smyckyZacatek(); // bič míří na krk – připne se k horní části první smyčky
      if (z0) return z0;
      const tb = D.tlamaBod || D.telo;
      return [(D.telo[0] + tb[0]) / 2, (D.telo[1] + tb[1]) / 2];
    };
    if (!B.lanoCil) {
      let [cx, cy] = cilD();
      const d = Math.hypot(cx - ruka[0], cy - ruka[1]);
      if (d > dosah) {
        cx = ruka[0] + ((cx - ruka[0]) / d) * dosah;
        cy = ruka[1] + ((cy - ruka[1]) / d) * dosah;
      }
      B.lanoCil = [cx, cy];
    }
    if (B.lano >= LANO_HOD && B.lano - dt < LANO_HOD) {
      B.lanoChyt = (A.on ? angLano : zasahLanem)(B.lanoCil[0], B.lanoCil[1], h, B.zak > 0.01 || G.rezim !== 'hra');
      if (B.lanoChyt) B.otres = Math.max(B.otres, 0.5);
    }
    if (B.lanoChyt) B.lanoCil = cilD(); // drží draka a jede s ním
  }
  // záře pod Balrogem
  const gz = ctx.createRadialGradient(ox, oy, 0, ox, oy, h * 0.35);
  gz.addColorStop(0, 'rgba(255,90,10,.35)');
  gz.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = gz;
  ctx.fillRect(kam, 0, w, h);

  ctx.save();
  // zásah: krátké blikání; prohra: Balrog pohasne
  if (G.nezr > 0 && hraje) ctx.globalAlpha = Math.floor(t * 20) % 2 ? 0.55 : 1;
  if (hraje && G.konec === 'prohra') ctx.globalAlpha = Math.max(0.25, 1 - G.konecT * 0.5);
  ctx.translate(ox, oy);
  ctx.rotate(B.nakl * 0.045); // náklon do chůze (kolem nohou)
  ctx.scale(k * B.sx, k * sy);
  ctx.translate(-SPR_W / 2, -SPR_H);

  // úhly dílů
  const fk =
      (B.kridla >= 0 ? Math.sin((B.kridla / 1.4) * Math.PI * 2) * Math.sin((B.kridla / 1.4) * Math.PI) : 0) +
      -sk.kr * 1.3, // skok: kladné kr = křídla nahoru nad hlavu (úhel opačně než rozmáchnutí do stran)
    kridloL = -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3)) - fk * 0.28 - hup * 0.03 + B.jde * 0.05,
    kridloP = 0.03 + 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3 + 0.3)) + fk * 0.28 + hup * 0.03 + B.jde * 0.05,
    wph =
      B.bic >= 0
        ? B.bic % 1
        : B.lano >= LANO_HOD + LANO_ROV + LANO_DRZ
          ? Math.min(1, (B.lano - LANO_HOD - LANO_ROV - LANO_DRZ) / LANO_ODHAL)
          : -1, // fáze švihu biče (0 → 1), −1 = klid
    bicP = { t: t * 60, wph },
    rukaU = bicTw(wph) * 0.06, // ruka s křídlem se při švihu napřáhne a švihne
    nohaL = Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) - sk.let * 0.18,
    nohaP = -Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) + sk.let * 0.18,
    ocasU = 0.05 * Math.sin(t * 1.1) + Math.sin(B.krok * 0.5) * 0.05 * B.jde,
    fo = B.ohen >= 0 ? Math.sin(Math.min(1, B.ohen / 1.6) * Math.PI) : 0,
    // při chrlení ohně hlava míří tlamou po směru a trochu přejíždí plamenem
    hlavaU =
      0.025 * Math.sin(t * 0.9) * (1 - fo) +
      B.jde * 0.07 * (1 - fo) + // hlava po směru chůze (obrázek je zrcadlený, kladný úhel = dopředu)
      fo * (0.15 + 0.05 * Math.sin(B.ohen * 5)),
    hlavaY = -3 * dech + fo * 10 + sk.drep * 8;
  // oheň na hlavě – kreslí se za hlavou i tělem (spodek plamene je schovaný, při pohybu nevznikne mezera)
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    const pl = 1 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 13.1) + fo * 0.2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 + 0.1 * Math.sin(t * 9);
    ohenKresli(pl, fo, 0);
    // druhá vrstva s jiným fází – plameny se proplétají a nejsou jako gumová maska
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(t * 11);
    ohenKresli(pl * 1.04, fo, 2.7);
  });
  ctx.restore();

  dil('ocas', ocasU);
  auraDil('kridlo_prave', kridloP, false);
  dil('kridlo_prave', kridloP);
  auraDil('kridlo_prave', kridloP, true);
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', nohaL);
  dil('noha_prava', nohaP);
  // levé křídlo s rukou a bičem
  kridloLposl = kridloL + rukaU;
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    auraDil('kridlo_leve', 0, false);
    dil('kridlo_leve', 0);
    auraDil('kridlo_leve', 0, true);
    if (B.lano < 0) {
      bicSit(bicP);
      auraBic(bicP);
    } else lanoSit(t);
    if (B.lano < 0 && wph >= 0 && wph < 0.3) {
      // rozzáření biče na začátku švihu (jako ve hře)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * (1 - wph / 0.3);
      bicSit(bicP);
      ctx.restore();
    }
  });
  // hlava
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    dil('hlava', 0);
  });
  ctx.restore();
  ctx.restore(); // konec Balroga
  const bTelo = naObr(900, 820);

  // natažený bič: napnutý úsek kreslený rovným pruhem (během narovnání se do něj prolne síť biče)
  if (B.lano >= LANO_HOD && B.lanoChyt && B.lano < LANO_HOD + LANO_ROV + LANO_DRZ && lanoRuka) {
    const a2 = hlad(Math.min(1, (B.lano - LANO_HOD) / LANO_ROV));
    kresliLano(lanoRuka[0], lanoRuka[1], B.lanoCil[0], B.lanoCil[1], k, Math.max(0, (a2 - 0.7) / 0.3));
  }
  // konec biče se dvakrát obtočí kolem dračího krku (hned po zachycení, drží až do konce přitažení)
  if (B.lano >= LANO_HOD && B.lanoChyt && B.lano < LANO_HOD + LANO_ROV + LANO_DRZ && B.lanoCil) {
    const f = B.lano - LANO_HOD,
      konec = LANO_ROV + LANO_DRZ;
    kresliOvinuti(k, hlad(Math.min(1, f / 0.28)), Math.min(1, (konec - f) / 0.12));
  }
  // ohnivá vlna z plného měřiče
  if (B.vlnaNova) {
    B.vlnaNova = false;
    B.otres = Math.max(B.otres, 0.9);
    zvuk('fire');
    for (let i = 0; i < 160; i++) {
      const a = Math.PI + Math.random() * Math.PI, // horní půlkruh
        v = 500 + Math.random() * 500;
      castice_(
        bTelo[0],
        bTelo[1],
        Math.cos(a) * v,
        Math.sin(a) * v * 0.5,
        8 + Math.random() * 10,
        0.8 + Math.random() * 0.4,
        1,
        'v'
      );
    }
    if (A.on) angVlna(bTelo, h);
    else ohnivaVlna(bTelo, h);
  }
  soubojKrok(dt, { B, w, h, castice, bTelo, zem });
  if (A.on) angKrok(dt, { B, w, h, castice, bTelo, zem, kam });
  if (G.rezim === 'hra' && !G.mapa2 && !G.konec && G.zD <= ZIVOT_D * 0.5) {
    // drak pod polovinou životů: síň se promění (druhá mapa)
    G.mapa2 = true;
    G.mapaBlesk = 1;
    B.otres = Math.max(B.otres, 1);
  }
  if (G.konec && G.rezim === 'hra' && !G.skoreOdeslano && !A.on) {
    // konec souboje: skóre do žebříčku Ereboru
    G.skoreOdeslano = true;
    S.board = null;
    S.boardFor = 'erebor';
    S.boardMsg = 'Načítám žebříček…';
    // za zabití draka: Dračí křídla do Inventáře (host jen v prohlížeči, přihlášený od serveru)
    if (G.konec === 'vyhra' && !(S.acct && S.acct.pin) && dejDraciKridla()) {
      G.dropKridla = true;
      zapisDrop('Dračí křídla');
    }
    G.tokMsg = S.acct && S.acct.pin ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají';
    submitErebor(G.skore, G.konec === 'vyhra', G.bicKomboMax)
      .catch(e => {
        varuj('erebor/skore', e);
        return false;
      })
      .then(r => {
        if (r === 'predmet') {
          G.dropKridla = true;
          zapisDrop('Dračí křídla');
        }
        if (r && S.acct)
          G.tokMsg = 'Tokeny: +' + Math.min(50000, Math.round(G.skore)) + '  (celkem ' + (S.acct.tokeny | 0) + ')';
        else if (S.acct && S.acct.pin) G.tokMsg = 'Tokeny: skóre se nepodařilo uložit';
        return loadBoard('erebor'); // po konci kola se ukáže žebříček Ereboru
      });
  }

  // částice: žhavé uhlíky z ohně na hlavě
  const hlavaBod = naObr(KLOUB.ohen[0], KLOUB.ohen[1] - 160);
  if (Math.random() < dt * 30)
    castice_(
      hlavaBod[0] + (Math.random() - 0.5) * 120 * k,
      hlavaBod[1],
      (Math.random() - 0.5) * 30,
      -60 - Math.random() * 80,
      2 + Math.random() * 3,
      1 + Math.random(),
      0
    );
  // chrlení ohně z tlamy
  if (fo > 0.15) {
    // tlama natočená s hlavou kolem krku; plamen letí tam, kam hlava míří
    const [kx, ky] = KLOUB.hlava,
      c = Math.cos(hlavaU),
      sn = Math.sin(hlavaU),
      mx = TLAMA[0] - kx,
      my = TLAMA[1] - ky,
      [tx, ty] = naObr(kx + mx * c - my * sn, ky + mx * sn + my * c + hlavaY),
      smer = 0.6 - hlavaU * 2.6, // úhel letu pod vodorovnou
      cil = G.rezim === 'hra' && D.telo && D.smrt < 0 && Math.sign(D.x - B.x) === B.smer ? D.telo : null;
    // úzký proud: hodně malých částic s malým rozptylem, rozšíří se až cestou (růst + turbulence)
    for (let i = 0; i < 14; i++) {
      // automatické míření: plamen letí k drakovi (pokud žije), jinak rovně po směru hlavy
      let ux = B.smer * Math.cos(smer),
        uy = Math.sin(smer);
      if (cil) {
        const dx = cil[0] - tx,
          dy = cil[1] - ty,
          dl = Math.hypot(dx, dy) || 1;
        ux = dx / dl;
        uy = dy / dl;
      }
      const ua = Math.atan2(uy, ux) + (Math.random() - 0.5) * 0.14,
        v = (520 + Math.random() * 300) * fo,
        vx = Math.cos(ua) * v,
        vy = Math.sin(ua) * v,
        o = Math.random() * dt; // rozprostřít po dráze snímku, ať proud nemá mezery
      castice_(tx + vx * o, ty + vy * o, vx, vy, 6 + Math.random() * 8, 0.85 + Math.random() * 0.4, 1, 'b');
    }
  }
  // dopad po skoku: otřes a jiskry od nohou
  if (dopadl) {
    B.otres = Math.max(B.otres, 0.6);
    const [nx, ny] = naObr(SPR_W / 2, SPR_H - 40);
    for (let i = 0; i < 30; i++)
      castice_(
        nx + (Math.random() - 0.5) * 300 * k,
        ny,
        (Math.random() - 0.5) * 400,
        -Math.random() * 160,
        2 + Math.random() * 3,
        0.4 + Math.random() * 0.5,
        0
      );
  }
  // lusknutí na špičce (fáze 0,4 každého švihu): jiskry a lehký otřes
  // bič zasáhne i když drak přijde do dosahu chvíli po lusknutí (po přitažení lanem se hýbe/zvedá)
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && B.bic % 1 < 0.75 && !bicTrefa && (B.bic % 1) - dt * 1.5 >= 0.4)
    bicTrefa = zasB(naObr(900, 820), h);
  if (B.bic < 0 || B.bic % 1 < 0.3) bicTrefa = false;
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && (B.bic % 1) - dt * 1.5 < 0.4) {
    B.otres = Math.max(B.otres, 0.5);
    const kon = EXTR1[EXTR1.length - 1],
      [px, py] = bicBod(kon[0], kon[1], 1, { t: t * 60, wph: B.bic % 1 }),
      // bič je v kloubu levého křídla: přepočet přes jeho natočení
      [kx, ky] = KLOUB.kridlo_leve,
      u = kridloLposl,
      [bx, by] = naObr(
        kx + (px - kx) * Math.cos(u) - (py - ky) * Math.sin(u),
        ky + (px - kx) * Math.sin(u) + (py - ky) * Math.cos(u)
      );
    const trefa = (bicTrefa = zasB(naObr(900, 820), h));
    for (let i = 0; i < (trefa ? 60 : 30); i++) {
      const a = Math.random() * Math.PI * 2,
        r = 80 + Math.random() * 260;
      castice_(
        bx,
        by,
        Math.cos(a) * r,
        Math.sin(a) * r - 80,
        2 + Math.random() * 4,
        0.4 + Math.random() * 0.5,
        0
      );
    }
  }
  // částice: pohyb (odpor, vztlak, turbulence) + těžiště plamenů pro světlo
  let sw = 0,
    sx = 0,
    sy2 = 0,
    mw = 0,
    mx2 = 0,
    my2 = 0;
  for (let i = castice.length - 1; i >= 0; i--) {
    const c = castice[i];
    c.t += dt;
    if (c.t >= c.d) {
      castice.splice(i, 1);
      continue;
    }
    const p = c.t / c.d;
    if (c.b === 1) {
      const odpor = Math.exp(-dt * 1.6),
        tu = (40 + 320 * p) * dt;
      c.vx = c.vx * odpor + Math.sin(c.y * 0.013 + t * 4 + c.s) * tu;
      c.vy = c.vy * odpor + Math.cos(c.x * 0.011 + t * 3.3 + c.s) * tu - 260 * p * dt;
      const q = Math.min(1, p / 0.72),
        wq = (1 - q) * c.r;
      sw += wq;
      sx += c.x * wq;
      sy2 += c.y * wq;
      if (p < 0.12) {
        mw += c.r;
        mx2 += c.x * c.r;
        my2 += c.y * c.r;
      }
    } else if (c.b === 2) {
      const odpor = Math.exp(-dt * 1.2);
      c.vx = c.vx * odpor + Math.sin(c.y * 0.02 + t * 2 + c.s) * 40 * dt;
      c.vy = c.vy * odpor - 25 * dt;
    } else {
      c.vy += 30 * dt;
      c.vx += Math.sin(c.y * 0.03 + t * 5 + c.s) * 60 * dt;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }

  // (4) mihotavé světlo ohně na tělech a na zemi
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fl = mihot(t);
  zare(hlavaBod[0], hlavaBod[1] + 60 * k, 620 * k, 0.1 * fl);
  if (sw > 0) {
    const cx = sx / sw,
      cy = sy2 / sw,
      sila = Math.min(1, sw / 900),
      blizko = Math.max(0, Math.min(1, 1 - (zem - cy) / (h * 0.7)));
    zare(cx, cy, w * 0.32, 0.22 * sila * mihot(t, 2));
    // odlesk na zemi pod proudem
    ctx.save();
    ctx.translate(cx, zem);
    ctx.scale(1, 0.16);
    zare(0, 0, w * 0.28, 0.45 * sila * blizko * mihot(t, 4), '255,110,20');
    ctx.restore();
  }
  if (mw > 0) {
    const sila = Math.min(1, mw / 120);
    zare(mx2 / mw, my2 / mw, 260 * k + 40, 0.35 * sila * mihot(t, 1), '255,200,110');
  }
  ctx.restore();

  // (3) částice: nejdřív dým (normálně, zakrývá), pak plameny a jiskry (sčítáním světla)
  if (!skvrny) pripravSkvrny();
  ctx.save();
  for (const c of castice) {
    if (c.b === 0) continue;
    const p = c.t / c.d;
    if (c.b === 1) {
      if (p < 0.4) continue;
      const a = 0.32 * Math.sin(((p - 0.4) / 0.6) * Math.PI);
      kresliSkvrnu(dymSkvrna, c.x, c.y - 10 * p, c.r * (1.2 + 2.6 * p) * (1 + 0.2 * kon(p)), 1, 0, a);
    } else kresliSkvrnu(dymSkvrna, c.x, c.y, c.r * (1 + 2 * p), 1, 0, 0.28 * Math.sin(p * Math.PI));
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const c of castice) {
    if (c.b === 2) continue;
    const p = c.t / c.d,
      rych = Math.hypot(c.vx, c.vy),
      uhel = Math.atan2(c.vy, c.vx);
    if (c.b === 1) {
      const q = Math.min(1, p / 0.72);
      if (q >= 1) continue;
      const a = (q < 0.06 ? q / 0.06 : 1) * Math.pow(1 - q, 1.2) * 0.6,
        natah = 1 + Math.min(1.8, rych / 320) * (1 - q);
      kresliSkvrnu(
        skvrny[Math.floor(q * 31)],
        c.x,
        c.y,
        c.r * (0.45 + 2.4 * q) * (1 + 0.2 * kon(q)),
        natah,
        uhel,
        a
      );
    } else {
      const natah = 1 + Math.min(2, rych / 200);
      kresliSkvrnu(
        skvrny[Math.floor(p * 18)],
        c.x,
        c.y,
        c.r * 1.6 * (1 - p * 0.5),
        natah,
        uhel,
        (1 - p) * 0.9
      );
    }
  }
  ctx.restore();
  hudSvet(ctx);
  ctx.restore(); // svět
  // siluety v popředí jen na krajích arény (levá polovina obrázku na začátku, pravá na konci), posun 1,2×
  const pp = vr('popredi');
  if (hotovo(pp) && !A.on) {
    const vy = h * 0.5,
      sw = (pp.naturalWidth * vy) / pp.naturalHeight,
      pw = pp.naturalWidth / 2,
      x0 = -kam * 1.2 - sw * 0.12,
      x1 = SVET * w - kam * 1.2 - sw * 0.5 + sw * 0.12 + (SVET - 1) * w * 0.2;
    ctx.drawImage(pp, 0, 0, pw, pp.naturalHeight, x0, h - vy, sw / 2, vy);
    ctx.drawImage(pp, pw, 0, pw, pp.naturalHeight, x1, h - vy, sw / 2, vy);
  }
  if (G.mapaBlesk > 0) {
    // proměna síně: ohnivý záblesk, který rychle slábne
    ctx.fillStyle = 'rgba(255,160,50,' + Math.min(0.75, G.mapaBlesk * 0.75).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    G.mapaBlesk = Math.max(0, G.mapaBlesk - dt * 1.1);
  }
  ctx.restore(); // otřes

  const pruhNad = DOTYK && panel.clientHeight > 0; // na výšku: ukazatele v pruhu nad hrou
  if (A.on) angHud(ctx, w, h);
  hud(ctx, w, h, DOTYK); // na dotyku jen jeden pruh ukazatelů (nad hrou / v horním okraji), ne velké pruhy
  if (DOTYK) {
    if (!pruhNad) {
      // na šířku: jen tenký pruh se životy přímo v horním okraji hry
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(0, 0, w, 34);
      hudPanel(ctx, w, 34, true);
      ctx.restore();
      return;
    }
    const pw = panel.clientWidth || w,
      ph = panel.clientHeight || 40;
    if (panel.width !== Math.round(pw * dpr) || panel.height !== Math.round(ph * dpr)) {
      panel.width = Math.round(pw * dpr);
      panel.height = Math.round(ph * dpr);
    }
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudPanel(pctx, pw, ph);
    return;
  }
  // v souboji žádné popisky; text jen v ukázce animací (TEST)
  if (G.rezim === 'hra') return;
  ctx.fillStyle = '#ffb060';
  ctx.font = 'bold 28px Georgia,serif';
  ctx.textAlign = 'center';
  ohFill(ctx, G.rezim === 'hra' ? 'Erebor – souboj s drakem' : 'Erebor – ukázka animací', w / 2, 40);
  ctx.font = '15px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ohFill(
    ctx,
    G.rezim === 'hra'
      ? 'A/D – chůze · Shift – skok · E – bič · Q – natažený bič (z kamene) · Mezerník – oheň · ' +
          (jeTest() ? 'P – ukázka · ' : '') +
          'Esc – mapa'
      : 'Tab – přepnout Balrog/drak · A/D – chůze · Shift – skok/vzlet · E – bič/kousnutí · Mezerník – oheň · ' +
          'Q – natažený bič · F – křídla · P – souboj · Esc – mapa',
    w / 2,
    66
  );
  if (G.rezim !== 'hra') {
    ctx.fillStyle = '#ffd23a';
    ohFill(ctx, 'Ovládáš: ' + (aktivni === 'balrog' ? 'BALROGA' : 'DRAKA') + '   (jen účet TEST)', w / 2, 88);
  }
}
