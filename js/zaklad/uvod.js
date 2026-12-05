/* Úvodní obrazovka „klikni a začni“: tmavý první snímek videa menu_top s pomalou animací ohně;
   po kliknutí se přehraje video (zvuk 50 %) a plynule se prolne do statického menu. */
import { S } from './stav.js';
import { goTitle } from './menu.js';
import { W, ctx } from './platno.js';
import { playVideo, vid } from './video.js';
import { ac } from './zvuk.js';

const HLASITOST = 0.5,
  PRECHOD = 0.7; // s před koncem videa, kdy se začne prolínat do menu (poslední snímek videa je černý)

S.uvodBezi = false; // video úvodu se načítá nebo hraje
S.menuFadeT = 0; // čas začátku prolnutí menu z černé (po přeskočení videa)

/* ---- oheň: místa plamene v prvním snímku (pixely obrázku 1280 × 720) ---- */
const OHEN = [
  [470, 220, 70],
  [520, 290, 60],
  [600, 390, 70],
  [670, 440, 80],
  [760, 480, 70],
  [850, 520, 55],
  [560, 470, 50]
];
const jiskry = [];
function novaJiskra() {
  const z = OHEN[(Math.random() * OHEN.length) | 0];
  return {
    x: z[0] + (Math.random() - 0.5) * z[2] * 1.4,
    y: z[1] + (Math.random() - 0.5) * z[2] * 0.8,
    vx: (Math.random() - 0.5) * 0.25,
    vy: -0.25 - Math.random() * 0.45,
    r: 10 + Math.random() * 22,
    t: 0,
    d: 140 + Math.random() * 160 // délka života ve snímcích (pomalé)
  };
}
for (let i = 0; i < 46; i++) {
  const j = novaJiskra();
  j.t = Math.random() * j.d;
  jiskry.push(j);
}
let posl = 0;
/* kreslí oheň přes první snímek; m = převod z obrázku na plátno (stejný výřez jako pozadí) */
export function drawUvodOhen(ox, oy, sw, sh) {
  const now = performance.now(),
    dt = posl ? Math.min(3, (now - posl) / 16.667) : 1,
    sx = W / sw,
    sy = S.H / sh,
    t = now / 1000;
  posl = now;
  const X = x => (x - ox) * sx,
    Y = y => (y - oy) * sy;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // pomalu dýchající žár pod plamenem
  OHEN.forEach((z, i) => {
    const a = 0.1 + 0.07 * Math.sin(t * 0.9 + i * 1.7) + 0.04 * Math.sin(t * 2.3 + i),
      r = z[2] * 1.6 * sx,
      g = ctx.createRadialGradient(X(z[0]), Y(z[1]), 0, X(z[0]), Y(z[1]), r);
    g.addColorStop(0, 'rgba(255,150,40,' + a.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(X(z[0]) - r, Y(z[1]) - r, 2 * r, 2 * r);
  });
  // plaménky a jiskry pomalu stoupají a mizí
  jiskry.forEach((j, i) => {
    j.t += dt;
    if (j.t >= j.d) jiskry[i] = j = novaJiskra();
    j.x += j.vx * dt + Math.sin((j.t + i * 40) * 0.03) * 0.15 * dt;
    j.y += j.vy * dt;
    const p = j.t / j.d,
      a = Math.sin(p * Math.PI) * 0.22,
      r = j.r * (1 - p * 0.6) * sx,
      g = ctx.createRadialGradient(X(j.x), Y(j.y), 0, X(j.x), Y(j.y), r);
    g.addColorStop(0, 'rgba(255,220,120,' + a.toFixed(3) + ')');
    g.addColorStop(0.4, 'rgba(255,120,20,' + (a * 0.6).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(200,40,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(X(j.x) - r, Y(j.y) - r, 2 * r, 2 * r);
  });
  ctx.restore();
}

/* ---- spuštění úvodu (klik / klávesa / ovladač na úvodní obrazovce) ---- */
export function launchIntro() {
  if (S.launched) return;
  ac();
  S.launched = true;
  S.uvodBezi = true;
  let prechod = false;
  playVideo(
    'menu_top',
    () => {
      S.uvodBezi = false;
      vid.style.transition = vid.style.opacity = '';
      if (!prechod) {
        // přeskočeno nebo video chybí: menu se rozsvítí z černé
        goTitle();
        S.menuFadeT = performance.now();
      }
    },
    false,
    HLASITOST
  );
  // kousek před koncem: pod videem už je menu a video se rozplyne
  vid.ontimeupdate = () => {
    if (prechod || !vid.duration || vid.currentTime < vid.duration - PRECHOD) return;
    prechod = true;
    S.uvodBezi = false;
    goTitle();
    vid.style.transition = 'opacity ' + PRECHOD + 's linear';
    vid.style.opacity = '0';
  };
}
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
