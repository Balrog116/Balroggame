/* Úvodní obrazovka „klikni a začni“: tmavý první snímek videa menu_top, Balrog zahalený kouřem a ohněm;
   po kliknutí se přehraje video (zvuk 50 %) a plynule se prolne do statického menu
   (přihlášenému hráči do volby Hra 1 / Hra 2, volba-hry.js). */
import { S } from './stav.js';
import { LOGO_POS, goTitle } from './menu.js';
import { img } from './grafika.js';
import { W, ctx, cv } from './platno.js';
import { playVideo, vid } from './video.js';
import { ac } from './zvuk.js';
import { barvaEnchantu, chuchvalec } from './aura.js';
import { potvrdVolbu, volbaHned, volbaHry, vybira } from './volba-hry.js';

const HLASITOST = 0.5,
  PRECHOD = 1.1, // s před koncem videa, kdy se začne prolínat do menu (video na konci tmavne do černé, prolnutí má skončit dřív)
  LOGO_ZMIZENI = 0.7, // s, za jak dlouho logo BALROG zmizí (začne až s rozsvícením videa)
  VYNORENI = 1.4; // s, za jak dlouho se video rozsvítí přes zahalený první snímek

S.uvodBezi = false; // video úvodu se načítá nebo hraje
S.menuFadeT = 0; // čas začátku prolnutí menu z černé (po přeskočení videa)

/* ---- zahalení Balroga na prvním snímku (pixely obrázku 1280 × 720) ----
   Hlavu s rohem, oči a obě ruce překryje pomalu se převalující tmavý kouř a přes něj šlehají
   plameny – dokud hráč neklikne, nemá být poznat, kdo se ve tmě skrývá. */
// kouř: [x, y, poloměr x, poloměr y, krytí]
const KOUR = [
  [480, 190, 230, 170, 0.9], // hlava a roh
  [520, 172, 70, 50, 0.97], // oči (svítící body)
  [470, 405, 135, 105, 0.85], // levá ruka (pěst)
  [770, 515, 170, 130, 0.85], // pravá ruka
  [620, 380, 120, 90, 0.6] // mezi hlavou a rukama
];
// plameny vznikají hlavně ve spodní části zahalených míst a stoupají přes ně: [x, y, šíře]
const OHEN = [
  [430, 300, 150],
  [560, 280, 120],
  [470, 470, 120],
  [640, 430, 110],
  [770, 590, 170],
  [380, 220, 90],
  [600, 200, 90]
];
const jiskry = [];
function novaJiskra() {
  const z = OHEN[(Math.random() * OHEN.length) | 0];
  return {
    x: z[0] + (Math.random() - 0.5) * z[2],
    y: z[1] + (Math.random() - 0.3) * 40,
    vx: (Math.random() - 0.5) * 0.3,
    vy: -0.35 - Math.random() * 0.55,
    r: 22 + Math.random() * 34,
    t: 0,
    d: 150 + Math.random() * 170 // délka života ve snímcích (pomalé)
  };
}
for (let i = 0; i < 60; i++) {
  const j = novaJiskra();
  j.t = Math.random() * j.d;
  jiskry.push(j);
}
let posl = 0;
// měkká elipsa (radiální přechod roztažený do elipsy)
function elipsa(ctx, x, y, rx, ry, stops) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx / ry, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(-ry, -ry, 2 * ry, 2 * ry);
  ctx.restore();
}
/* kreslí kouř a oheň přes první snímek; ox, oy, sw, sh = výřez obrázku, který pokrývá plátno */
export function drawUvodOhen(ox, oy, sw, sh, g = ctx) {
  // souřadnice výše jsou v pixelech obrázku 1280 × 720 – snímek může mít jiné rozlišení (1920 × 1080)
  const k = (img.menuTop && img.menuTop.naturalWidth) / 1280 || 1,
    now = performance.now(),
    dt = posl ? Math.min(3, (now - posl) / 16.667) : 1,
    sx = (W / sw) * k,
    sy = (S.H / sh) * k,
    t = now / 1000;
  posl = now;
  const X = x => (x - ox / k) * sx,
    Y = y => (y - oy / k) * sy;
  g.save();
  // 1) tmavý kouř, pomalu se převaluje
  KOUR.forEach(([x, y, rx, ry, a], i) => {
    const dx = Math.sin(t * 0.35 + i * 2.1) * 10,
      dy = Math.cos(t * 0.28 + i * 1.3) * 7,
      k = a * (0.94 + 0.06 * Math.sin(t * 0.5 + i));
    elipsa(g, X(x + dx), Y(y + dy), rx * sx, ry * sy, [
      [0, 'rgba(6,2,1,' + k.toFixed(3) + ')'],
      [0.6, 'rgba(6,2,1,' + (k * 0.85).toFixed(3) + ')'],
      [1, 'rgba(6,2,1,0)']
    ]);
  });
  // 2) oheň přes kouř: dýchající žár a stoupající plameny
  g.globalCompositeOperation = 'lighter';
  OHEN.forEach((z, i) => {
    const a = 0.09 + 0.06 * Math.sin(t * 0.8 + i * 1.7) + 0.03 * Math.sin(t * 2.1 + i);
    elipsa(g, X(z[0]), Y(z[1]), z[2] * sx, z[2] * 0.7 * sy, [
      [0, 'rgba(255,140,30,' + a.toFixed(3) + ')'],
      [1, 'rgba(255,60,0,0)']
    ]);
  });
  jiskry.forEach((j, i) => {
    j.t += dt;
    if (j.t >= j.d) jiskry[i] = j = novaJiskra();
    j.x += j.vx * dt + Math.sin((j.t + i * 40) * 0.03) * 0.2 * dt;
    j.y += j.vy * dt;
    const p = j.t / j.d,
      a = Math.sin(p * Math.PI) * 0.3,
      r = j.r * (1 - p * 0.55) * sx;
    // plamen = protáhlá kapka (vyšší než širší)
    elipsa(g, X(j.x), Y(j.y), r * 0.7, r * 1.3, [
      [0, 'rgba(255,225,130,' + a.toFixed(3) + ')'],
      [0.35, 'rgba(255,130,25,' + (a * 0.65).toFixed(3) + ')'],
      [1, 'rgba(200,40,0,0)']
    ]);
  });
  // 3) jemné plameny enchantu +10: pár klidných rudých jazyků pomalu stoupá od spodku a rukou
  const c = barvaEnchantu(10),
    tp = t * 0.16;
  PLAMENY.forEach(([x, y, sir, vys], i) => {
    for (let m = 0; m < 3; m++) {
      const rych = 0.6 + (((i * 3 + m) * 37) % 10) / 25,
        f = (tp * rych + m / 3 + i * 0.21) % 1,
        px = x + Math.sin((f + i) * 5 + m * 2) * sir * 0.5,
        py = y - f * vys,
        r = (20 + ((i * 7 + m * 5) % 13)) * (1 - f * 0.6) * sx,
        al = Math.sin(f * Math.PI) * 0.3;
      chuchvalec(g, X(px), Y(py), r, f, al, c);
    }
  });
  g.restore();
}
// místa, odkud stoupají plameny enchantu: [x, y, šíře, výška stoupání] (pixely 1280 × 720)
const PLAMENY = [
  [90, 735, 120, 230],
  [300, 740, 140, 260],
  [470, 520, 100, 170],
  [770, 640, 130, 200],
  [1000, 740, 140, 240],
  [1200, 735, 120, 220]
];

/* ---- logo BALROG nad videem: po kliknutí hned plynule zmizí ---- */
let logoVrstva = null;
function ukazLogoNadVidem() {
  const logo = img.logoBalrog;
  if (!logo || !logo.naturalWidth || !LOGO_POS.m) return;
  if (!logoVrstva) {
    logoVrstva = document.createElement('canvas');
    logoVrstva.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;z-index:6;pointer-events:none;border-radius:6px;background:transparent'; // pravidlo „canvas { background:#000 }“ z hra.css by jinak celou obrazovku po kliknutí zčernalo
    vid.after(logoVrstva);
  }
  logoVrstva.width = cv.width;
  logoVrstva.height = cv.height;
  const o = logoVrstva.getContext('2d');
  o.setTransform(LOGO_POS.m);
  o.drawImage(logo, LOGO_POS.x, LOGO_POS.y, LOGO_POS.w, LOGO_POS.h);
  logoVrstva.style.transition = '';
  logoVrstva.style.opacity = '1';
  logoVrstva.style.display = 'block';
}
/* Kouř a plameny úvodu nad videem: video se po kliknutí rozjede rovnou z prvního snímku (naplno), kouř a oheň
   (nakreslené stejně jako na úvodní obrazovce) se pomalu rozplynou přes něj. */
let fxVrstva = null,
  fxBezi = false;
function ukazOhenNadVidem() {
  const fx = S.uvodFx;
  if (!fx) return;
  if (!fxVrstva) {
    fxVrstva = document.createElement('canvas');
    fxVrstva.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;border-radius:6px;background:transparent';
    vid.after(fxVrstva);
  }
  fxVrstva.width = cv.width;
  fxVrstva.height = cv.height;
  const o = fxVrstva.getContext('2d');
  fxVrstva.style.transition = '';
  fxVrstva.style.opacity = '1';
  fxVrstva.style.display = 'block';
  fxBezi = true;
  const kresli = () => {
    if (!fxBezi) return;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, fxVrstva.width, fxVrstva.height);
    o.setTransform(fx.m);
    drawUvodOhen(...fx.a, o);
    requestAnimationFrame(kresli);
  };
  kresli();
  void fxVrstva.offsetWidth;
  fxVrstva.style.transition = 'opacity ' + VYNORENI + 's ease-in-out';
  fxVrstva.style.opacity = '0';
  setTimeout(schovejOhen, VYNORENI * 1000 + 80);
}
function schovejOhen() {
  fxBezi = false;
  if (fxVrstva) fxVrstva.style.display = 'none';
}
function schovejLogo(plynule) {
  if (!logoVrstva) return;
  const v = logoVrstva;
  if (!plynule) {
    v.style.display = 'none';
    return;
  }
  void v.offsetWidth; // ať prohlížeč přechod opravdu spustí od plné viditelnosti
  v.style.transition = 'opacity ' + LOGO_ZMIZENI + 's linear';
  v.style.opacity = '0';
  setTimeout(
    () => {
      if (v.style.opacity === '0') v.style.display = 'none';
    },
    LOGO_ZMIZENI * 1000 + 50
  );
}

/* Plynulé přechody průhlednosti videa přes Web Animations (běží na GPU, nezasekne je práce hlavního vlákna)
   a nespoléhají na to, že prohlížeč stihne zapsat výchozí stav před změnou (jinak video vyskočí rovnou naplno). */
function zrusAnimace() {
  const a = vid.getAnimations ? vid.getAnimations() : null;
  if (a && a.forEach) a.forEach(x => x.cancel());
}
function prechodVidea(od, ke, s, easing) {
  const jeA = typeof vid.animate === 'function';
  zrusAnimace();
  vid.style.transition = '';
  if (!jeA) {
    vid.style.opacity = String(od);
    void vid.offsetWidth;
    vid.style.transition = 'opacity ' + s + 's ' + easing;
    vid.style.opacity = String(ke);
    return;
  }
  vid.style.opacity = String(ke); // po skončení animace zůstane konečná hodnota
  vid.animate([{ opacity: od }, { opacity: ke }], { duration: s * 1000, easing, fill: 'backwards' });
}
// po volbě Hry 1: menu se rozsvítí z černé
function doHry1() {
  ac();
  S.launched = true;
  goTitle();
  S.menuFadeT = performance.now();
}
/* ---- spuštění úvodu (klik / klávesa / ovladač na úvodní obrazovce) ---- */
export function launchIntro() {
  if (S.launched || potvrdVolbu()) return;
  ac();
  S.launched = true;
  S.uvodBezi = true;
  let prechod = false;
  // logo hned po kliknutí plynule zmizí (za LOGO_ZMIZENI); před playVideo – kdyby video hned selhalo,
  // done() logo schová úplně
  ukazLogoNadVidem();
  let logoPryc = false;
  const zhasniLogo = () => {
    if (logoPryc) return;
    logoPryc = true;
    schovejLogo(true);
  };
  setTimeout(zhasniLogo, 2500); // kdyby se video dlouho nerozjelo
  playVideo(
    'menu_top',
    () => {
      S.uvodBezi = false;
      zrusAnimace();
      vid.style.transition = vid.style.opacity = '';
      schovejLogo(false);
      schovejOhen();
      if (volbaHry(doHry1)) {
        S.launched = false; // čeká se na volbu: klávesy a ovladač jdou do potvrdVolbu()
        goTitle();
      } else if (!prechod) {
        // přeskočeno nebo video chybí: menu se rozsvítí z černé
        goTitle();
        S.menuFadeT = performance.now();
      }
    },
    false,
    HLASITOST,
    true // úvod trvá ~2 s – nepřeskakuje se
  );
  // ořez 5 % (třída se sundá až při dalším videu, ať obraz na konci neskočí zpět)
  vid.classList.add('uvod');
  // Balrog se vynoří ze tmy: video se rozsvítí přes zahalený první snímek
  vid.style.opacity = '0';
  vid.addEventListener(
    'playing',
    () => {
      if (prechod) return;
      zhasniLogo(); // logo i plameny pod videem mizí současně s rozsvícením videa
      ukazOhenNadVidem(); // video naplno hned (první snímek se rozjede), kouř a oheň se rozplynou přes něj
      zrusAnimace();
      vid.style.transition = '';
      vid.style.opacity = '1';
    },
    { once: true }
  );
  // kousek před koncem: pod videem už je menu a video se rozplyne (před volbou her dohraje celé)
  vid.ontimeupdate = () => {
    if (prechod || vybira() || !vid.duration || vid.currentTime < vid.duration - PRECHOD) return;
    prechod = true;
    S.uvodBezi = false;
    goTitle();
    const ted = parseFloat(getComputedStyle(vid).opacity);
    prechodVidea(isNaN(ted) ? 1 : ted, 0, PRECHOD, 'ease-in-out');
  };
}
volbaHned(doHry1);
// černé překrytí menu při rozsvícení z černé (1 s)
export function drawMenuFade() {
  if (!S.menuFadeT) return;
  const a = 1 - (performance.now() - S.menuFadeT) / 1000;
  if (a <= 0) {
    S.menuFadeT = 0;
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')';
  ctx.fillRect(0, 0, W, S.H);
}
