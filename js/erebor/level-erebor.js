/* Level Erebor na enginu (js/erebor/engine.js): síň pod Osamělou horou (vrstvy pozadí s parallaxou, kamenné
   plošiny, druhá mapa od poloviny životů draka), drak (js/erebor/drak.js, AI a zásahy v souboj.js) a uložení
   skóre do žebříčku Ereboru. Engine volá háčky objektu EREBOR (popis háčků je v hlavičce engine.js). */
import { BUILD } from '../config.js';
import { S } from '../zaklad/stav.js';
import { varuj } from '../zaklad/util.js';
import { auraEnchant } from '../zaklad/aura.js';
import { loadBoard, submitErebor } from '../ucet/zebricek.js';
import { dejDraciKridla, zapisDrop } from '../ucet/predmety.js';
import {
  D,
  drakAkce,
  drakKresli,
  drakNacti,
  drakObrazky,
  drakPriprav,
  drakReset,
  drakUvolni
} from './drak.js';
import { level } from './level-zaklad.js';
import { G, ZIVOT_D, ohnivaVlna, zasahBicem, zasahLanem } from './souboj.js';
import { drakRizeni } from './drak-ai.js';

// kontext kreslení aktuálního snímku (nastaví ho engine přes háčky)
let ctx = null,
  t = 0,
  sirka = 1;
const ZEM = 0.86, // stejná čára podlahy jako v enginu
  // hromady zlata, na které se dá vyskočit: výška vrstvy, o kolik je spodkem pod podlahou, posun vzoru
  ZL_V = 0.24,
  ZL_B = 0.05,
  ZL_POS = 0.3;
const hotovo = i => i && i.complete && i.naturalWidth;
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
// vrstva podle aktuální mapy (1: základní, 2: od poloviny životů draka)
const vr = n => vrstvy[G.mapa2 ? n + '2' : n];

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
  let g = 0;
  for (const p of plosiny()) {
    const top = p.v + HL;
    if (Math.abs(x - p.x) * w <= (p.s * h * (p.hw || 0.9)) / 2 && top <= alt + 0.025) g = Math.max(g, top);
  }
  return g;
}
function kresliPlosiny(w, h) {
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
    w = sirka;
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

/* ---- háčky pro engine ---- */
let drakNakreslen = false;
// drak: daleko vzadu (letí) se kreslí mezi vrstvami pozadí, jinak ve světě před plošinami
function kresliDraka(o) {
  drakNakreslen = true;
  const { w, h, dt, zem, kam, B } = o;
  B.otres = Math.max(
    B.otres,
    drakKresli({ ctx, w, h, t, dt, smer: o.smerD, castice: o.castice_, zem, svet: o.SVET, kam })
  );
  // rozžhavený drak: ohnivá animace jako u předmětů +10, dokud ho Balrog nepraští bičem
  if (G.drakZhav && D.telo && D.smrt < 0)
    auraEnchant(
      ctx,
      10,
      { x: D.telo[0] - h * 0.45, y: D.telo[1] - h * 0.42, w: h * 0.9, h: h * 0.84 },
      false,
      {
        h: 4,
        s: 100,
        l: 52,
        a: 0.7,
        sila: 1
      }
    );
}
const nastav = o => {
  ctx = o.ctx;
  t = o.t;
  sirka = o.w;
};
export const EREBOR = level({
  id: 'erebor',
  nazev: 'Erebor',
  nazev2: 'Ereboru',
  vyhra: 'Drak padl!',
  nacitani: 'Drak se probouzí…',
  nacti() {
    nactiVrstvy();
    drakNacti();
  },
  obrazky: () => [...Object.values(vrstvy), ...drakObrazky()],
  poNacteni: () => drakPriprav(), // rudé kopie dílů pro nápřah útoků
  uvolni() {
    for (const k of Object.keys(vrstvy)) delete vrstvy[k];
    drakUvolni();
  },
  otevri() {
    G.angmar = false;
    G.pravy = null;
  },
  predReset: () => drakReset(1.55),
  svet: () => 2,
  povrch,
  // AI draka v souboji (vrací jeho směr chůze)
  rizeni: (dt, B, w, h, svet) => drakRizeni(dt, B, w, h, svet),
  // kamera: v souboji drží v záběru oba, Balrog ale nesmí utéct z obrazovky
  kamera(B, aktivni, hraje) {
    let cx = (aktivni === 'balrog' ? B.x : D.x) - 0.5;
    if (hraje) {
      cx = D.vol && D.z > 0.4 ? B.x - 0.5 : (B.x + D.x) / 2 - 0.5;
      cx = Math.max(B.x - 0.85, Math.min(B.x - 0.15, cx));
    }
    return cx;
  },
  // cíl ohně (Balrog se k němu otočí, plamen na něj míří)
  cil: () => (D.telo && D.smrt < 0 ? { x: D.x, bod: D.telo } : null),
  pozadi(o) {
    nastav(o);
    const { w, h, kam, zem } = o;
    drakNakreslen = false;
    if (hotovo(vr('sin')) && hotovo(vr('zlato')) && hotovo(vr('podlaha'))) {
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
      if (D.vol && D.z > 0.45) {
        ctx.save();
        ctx.translate(-kam, 0);
        kresliDraka(o);
        ctx.restore();
      }
      pas(vr('zlato'), h * ZL_V, zem + ZL_B * h, kam + ZL_POS * w, true);
      // podlaha: jede se světem; nahoře zlatý okraj, na kterém postavy stojí
      pas(vr('podlaha'), h * 0.2, zem + h * 0.17, kam);
    } else pozadi(w, h);
  },
  // svět (posunutý kamerou): plošiny, drak vepředu (za Balrogem)
  svetKresli(o) {
    nastav(o);
    kresliPlosiny(o.w, o.h);
    if (!drakNakreslen) kresliDraka(o);
  },
  // natažený bič míří na krk – připne se k horní části první smyčky
  lanoCil(ruka, dosah, B) {
    if (!D.telo) return [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5];
    const z0 = smyckyZacatek();
    if (z0) return z0;
    const tb = D.tlamaBod || D.telo;
    return [(D.telo[0] + tb[0]) / 2, (D.telo[1] + tb[1]) / 2];
  },
  krk: smyckyGeo,
  lano: zasahLanem,
  bic: zasahBicem,
  vlna: ohnivaVlna,
  krok(dt, o) {
    const { B } = o;
    if (G.rezim === 'hra' && !G.mapa2 && !G.konec && G.zD <= ZIVOT_D * 0.5) {
      // drak pod polovinou životů: síň se promění (druhá mapa)
      G.mapa2 = true;
      G.mapaBlesk = 1;
      B.otres = Math.max(B.otres, 1);
    }
    if (G.konec && G.rezim === 'hra' && !G.skoreOdeslano) ulozKolo();
  },
  // siluety v popředí a záblesk proměny síně (přes svět, pod ukazateli)
  popredi(o) {
    nastav(o);
    const { w, h, kam, dt, SVET } = o;
    // siluety v popředí jen na krajích arény (levá polovina obrázku na začátku, pravá na konci), posun 1,2×
    const pp = vr('popredi');
    if (hotovo(pp)) {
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
  },
  // ukázka animací (TEST): klávesy ovládají draka
  ukazka: { akce: drakAkce, x: () => D.x }
});
// konec souboje: skóre do žebříčku Ereboru
function ulozKolo() {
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
        G.tokMsg =
          'Tokeny: +' + Math.min(50000, Math.round(G.skore)) + '  (celkem ' + (S.acct.tokeny | 0) + ')';
      else if (S.acct && S.acct.pin) G.tokMsg = 'Tokeny: skóre se nepodařilo uložit';
      return loadBoard('erebor'); // po konci kola se ukáže žebříček Ereboru
    });
}

export default EREBOR;
