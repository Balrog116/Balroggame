/* Erebor – zatím jen ukázka (účet TEST): Balrog složený z HD vrstev (obrazky/erebor/balrog/, připravuje
   tools/erebor_vrstvy.py) a jeho animace. Vlastní plátno přes celou obrazovku a vlastní smyčka, aby se
   nemíchalo s hrou pod ním. Šipky = chůze, Shift = skok, mezerník = bič, F = oheň, W = mávnutí křídly, Esc = zpět na mapu. */
import { S } from '../zaklad/stav.js';
import { ac, sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { BUILD } from '../config.js';
import { DILY } from './dily.js';
import { EXTR1, exSwing, exWhipS } from '../khazad/balrog-kresleni.js';
import { D, drakAkce, drakKresli, drakNacti, drakReset } from './drak.js';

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
let kridloLposl = 0, // poslední natočení levého křídla (s rukou a bičem) – pro jiskry ze špičky
  cv = null,
  ctx = null,
  pomoc = null,
  posl = 0,
  t = 0;
// stav Balroga
const OTOC = 0.2, // s, otočka
  BIC = 2; // s, bič: dva švihy po 1 s (jako v Morii a Khazad-dûmu)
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
/* aréna: SVET obrazovek široká, kamera (kam, v pixelech) jede za ovládanou postavou;
   pozadí z vrstev s parallaxou (síň vzadu se posouvá pomaleji, siluety vpředu rychleji) */
const SVET = 2,
  ZEM = 0.86; // výška podlahy (podíl výšky obrazovky)
let kam = 0;
const vrstvy = {};
function nactiVrstvy() {
  for (const n of ['sin', 'zlato', 'podlaha', 'popredi']) {
    if (vrstvy[n]) continue;
    const i = new Image();
    i.src = 'obrazky/erebor/pozadi/' + n + '.webp?v=' + BUILD;
    vrstvy[n] = i;
  }
}
const hotovo = i => i && i.complete && i.naturalWidth;
// vodorovně opakovaná vrstva výšky vy, spodkem na y; posun = kolik pixelů ujela (parallaxa)
function pas(im, vy, y, posun, zrcadlit = false) {
  const sw = (im.naturalWidth * vy) / im.naturalHeight,
    w = innerWidth;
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
  Object.keys(DILY).forEach(n => {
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
function postav() {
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
    const b = el(
      'button',
      'font:inherit;color:#ffd9a0;background:#3a1a08cc;border:1px solid #8a4a14;border-radius:8px;padding:10px 14px;' +
        'touch-action:none;cursor:pointer',
      text
    );
    b.onpointerdown = e => {
      e.preventDefault();
      dolu();
    };
    if (nahoru) b.onpointerup = b.onpointerleave = b.onpointercancel = nahoru;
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
  tl('Bič / Kousnutí', bic);
  tl('Oheň', ohen);
  tl('Křídla', kridla);
  tl('Skok / Vzlet', skok);
  tl('Zpět na mapu', ereborClose);
  document.body.appendChild(pomoc);
}
export function ereborOpen() {
  ac();
  nacti();
  nactiVrstvy();
  drakNacti();
  if (!cv) postav();
  cv.style.display = pomoc.style.display = '';
  S.ereborOpen = true;
  aktivni = 'balrog';
  drakReset(1.55);
  kam = 0;
  if (prepinac) prepinac.textContent = 'Ovládáš: Balrog';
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
    otres: 0
  });
  castice.length = 0;
  posl = 0;
  requestAnimationFrame(smycka);
}
export function ereborClose() {
  S.ereborOpen = false;
  if (cv) cv.style.display = pomoc.style.display = 'none';
  Object.keys(klavesy).forEach(k => (klavesy[k] = 0));
}
/* ---- akce ---- */
function prepni() {
  aktivni = aktivni === 'balrog' ? 'drak' : 'balrog';
  if (prepinac) prepinac.textContent = aktivni === 'balrog' ? 'Ovládáš: Balrog' : 'Ovládáš: Drak';
}
function zvuk(k) {
  try {
    sfx[k]();
  } catch (e) {
    varuj('erebor/zvuk', e);
  }
}
function bic() {
  if (aktivni === 'drak') return drakAkce('kous') && zvuk('troll');
  if (B.bic >= 0) return;
  B.bic = 0;
  zvuk('whip');
}
function ohen() {
  if (aktivni === 'drak') return drakAkce('ohen') && setTimeout(() => zvuk('fire'), 450);
  if (B.ohen >= 0 && B.ohen < 0.6) return;
  B.ohen = 0;
  try {
    sfx.fire();
  } catch (e) {
    varuj('erebor/ohen', e);
  }
}
function skok() {
  if (aktivni === 'drak') return drakAkce('let');
  if (B.skok >= 0) return;
  B.skok = 0;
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
    if (e.code === 'Escape') ereborClose();
    else if (e.code === 'Space') bic();
    else if (e.code === 'KeyF') ohen();
    else if (e.code === 'KeyW' || e.code === 'ArrowUp') kridla();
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
const BIC_N = 30,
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
function bicSit(P) {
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
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const q = bicBod(i / n, j / n, bicS[j * (n + 1) + i], P);
      V[(j * (n + 1) + i) * 2] = q[0];
      V[(j * (n + 1) + i) * 2 + 1] = q[1];
    }
  sit(im, n, bicKryti, V);
}
/* vykreslení obrázku deformovaného sítí: V = vrcholy (n+1)×(n+1) v souřadnicích plátna vrstev */
function sit(im, n, kryti, V) {
  const W0 = im.naturalWidth,
    H0 = im.naturalHeight,
    sw = W0 / n,
    sh = H0 / n,
    ex = 1.6;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (!kryti[j * n + i]) continue;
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
      ctx.transform(ax, ay, cx, cy, V[a] - ax * X0 - cx * Y0, V[a + 1] - ay * X0 - cy * Y0);
      ctx.drawImage(
        im,
        X0 - ex,
        Y0 - ex,
        sw + 2 * ex,
        sh + 2 * ex,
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
  const im = obr.ohen,
    Wi = im.naturalWidth,
    Hi = im.naturalHeight,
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
    mx = W / im.naturalWidth,
    my = H / im.naturalHeight;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.scale(pl, pl);
  ctx.translate(-kx, -ky);
  ctx.drawImage(pc, x0 - padX * mx, y0 - padY * my, pc.width * mx, pc.height * my);
  ctx.restore();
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
function castice_(x, y, vx, vy, r, zivot, typ) {
  if (castice.length > 1500) return;
  castice.push({ x, y, vx, vy, r, t: 0, d: zivot, b: typ, s: Math.random() * 20 });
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
  ctx.drawImage(i, d[0], d[1], d[2], d[3]);
  ctx.restore();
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
function smycka(now) {
  if (!S.ereborOpen) return;
  requestAnimationFrame(smycka);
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
  const dpr = Math.min(2, devicePixelRatio || 1),
    w = innerWidth,
    h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // pohyb
  const vlevo = klavesy.ArrowLeft || klavesy.KeyA,
    vpravo = klavesy.ArrowRight || klavesy.KeyD,
    smer = (vpravo ? 1 : 0) - (vlevo ? 1 : 0);
  const smerB = aktivni === 'balrog' ? smer : 0,
    smerD = aktivni === 'drak' ? smer : 0;
  B.jde += ((smerB ? 1 : 0) - B.jde) * Math.min(1, dt * 6);
  /* otočení (0,2 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne; během otáčení stojí na místě */
  if (smerB && smerB !== B.smer && B.otoc < 0) {
    B.otoc = 0;
    B.novy = smerB;
  }
  if (B.otoc >= 0) {
    B.otoc += dt;
    if (B.otoc >= OTOC / 2) B.smer = B.novy;
    if (B.otoc >= OTOC) B.otoc = -1;
  } else if (smerB) B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + smerB * dt * 0.12));
  B.sx = B.smer * (1 - (2 / 3) * (B.otoc >= 0 ? 1 - Math.abs(1 - (2 * B.otoc) / OTOC) : 0));
  // náklon do chůze (B.nakl: −1 doleva … 1 doprava, plynule)
  B.nakl += (B.smer * B.jde - B.nakl) * Math.min(1, dt * 5);
  B.krok += dt * 5.5 * B.jde;
  const predBic = B.bic;
  if (B.bic >= 0 && (B.bic += dt) > BIC) B.bic = -1;
  if (predBic >= 0 && predBic < 1 && B.bic >= 1) zvuk('whip'); // druhý švih
  if (B.ohen >= 0 && (B.ohen += dt) > 1.6) B.ohen = -1;
  if (B.kridla >= 0 && (B.kridla += dt) > 1.4) B.kridla = -1;
  const predSkokem = B.skok;
  if (B.skok >= 0 && (B.skok += dt) > SKOK) B.skok = -1;
  B.otres = Math.max(0, B.otres - dt * 3);

  // otřes obrazovky při prásknutí bičem
  const ot = B.otres * 10;
  ctx.save();
  if (ot) ctx.translate((Math.random() - 0.5) * ot, (Math.random() - 0.5) * ot);
  // kamera za ovládanou postavou
  const cil = Math.max(0, Math.min(SVET - 1, (aktivni === 'balrog' ? B.x : D.x) - 0.5)) * w;
  kam += (cil - kam) * Math.min(1, dt * 4);
  const zem = h * ZEM;
  if (hotovo(vrstvy.sin) && hotovo(vrstvy.zlato) && hotovo(vrstvy.podlaha)) {
    // síň vzadu: přes celou výšku, posun 0,25×
    pas(vrstvy.sin, h, h, kam * 0.25);
    // ztmavení horní části síně, ať vyniknou postavy a světlo ohně
    const gt = ctx.createLinearGradient(0, 0, 0, h);
    gt.addColorStop(0, 'rgba(0,0,0,.55)');
    gt.addColorStop(0.55, 'rgba(0,0,0,.15)');
    gt.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = gt;
    ctx.fillRect(0, 0, w, h);
    // hromady zlata: posun 0,6×, spodkem kousek pod podlahou
    pas(vrstvy.zlato, h * 0.38, zem + h * 0.02, kam * 0.6 + w * 0.15, true);
    // podlaha: jede se světem; nahoře zlatý okraj, na kterém postavy stojí
    pas(vrstvy.podlaha, h * 0.2, zem + h * 0.17, kam);
  } else pozadi(w, h);
  ctx.save();
  ctx.translate(-kam, 0); // svět (postavy, částice, světlo) v souřadnicích arény
  // drak (za Balrogem)
  B.otres = Math.max(
    B.otres,
    drakKresli({ ctx, w, h, t, dt, smer: smerD, castice: castice_, zem, svet: SVET })
  );

  // Balrog
  const k = Math.min(h * 0.66, w * 0.42) / SPR_H,
    dech = Math.sin(t * 1.7),
    sk = skokStav(B.skok),
    hup = Math.abs(Math.sin(B.krok)) * B.jde * (1 - sk.let),
    ox = w * B.x,
    oy = zem - hup * 14 - sk.vyska * h * 0.28,
    sy = 1 - 0.07 * sk.drep; // přikrčení / pružení při dopadu
  mapa = [ox, oy, k, B.sx, sy];
  // záře pod Balrogem
  const gz = ctx.createRadialGradient(ox, zem, 0, ox, zem, w * 0.3);
  gz.addColorStop(0, 'rgba(255,90,10,.35)');
  gz.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = gz;
  ctx.fillRect(kam, 0, w, h);

  ctx.save();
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
    wph = B.bic >= 0 ? B.bic % 1 : -1, // fáze švihu biče (0 → 1), −1 = klid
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
  dil('kridlo_prave', kridloP);
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', nohaL);
  dil('noha_prava', nohaP);
  // levé křídlo s rukou a bičem
  kridloLposl = kridloL + rukaU;
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    dil('kridlo_leve', 0);
    bicSit(bicP);
    if (wph >= 0 && wph < 0.3) {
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
      smer = 0.6 - hlavaU * 2.6; // úhel letu pod vodorovnou
    // úzký proud: hodně malých částic s malým rozptylem, rozšíří se až cestou (růst + turbulence)
    for (let i = 0; i < 14; i++) {
      const u = smer + (Math.random() - 0.5) * 0.14,
        v = (520 + Math.random() * 300) * fo,
        vx = B.smer * Math.cos(u) * v,
        vy = Math.sin(u) * v,
        o = Math.random() * dt; // rozprostřít po dráze snímku, ať proud nemá mezery
      castice_(tx + vx * o, ty + vy * o, vx, vy, 6 + Math.random() * 8, 0.85 + Math.random() * 0.4, 1);
    }
  }
  // dopad po skoku: otřes a jiskry od nohou
  if (predSkokem >= 0 && predSkokem < DOPAD && B.skok >= DOPAD) {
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
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && (B.bic % 1) - dt < 0.4) {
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
    for (let i = 0; i < 30; i++) {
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
  ctx.restore(); // svět
  // siluety v popředí jen na krajích arény (levá polovina obrázku na začátku, pravá na konci), posun 1,2×
  const pp = vrstvy.popredi;
  if (hotovo(pp)) {
    const vy = h * 0.5,
      sw = (pp.naturalWidth * vy) / pp.naturalHeight,
      pw = pp.naturalWidth / 2,
      x0 = -kam * 1.2 - sw * 0.12,
      x1 = SVET * w - kam * 1.2 - sw * 0.5 + sw * 0.12 + (SVET - 1) * w * 0.2;
    ctx.drawImage(pp, 0, 0, pw, pp.naturalHeight, x0, h - vy, sw / 2, vy);
    ctx.drawImage(pp, pw, 0, pw, pp.naturalHeight, x1, h - vy, sw / 2, vy);
  }
  ctx.restore(); // otřes

  // popisky
  ctx.fillStyle = '#ffb060';
  ctx.font = 'bold 28px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.fillText('Erebor – ukázka animací Balroga a draka', w / 2, 40);
  ctx.font = '15px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ctx.fillText(
    'Tab – přepnout Balrog/drak · Šipky – chůze · Shift – skok/vzlet · Mezerník – bič/kousnutí · F – oheň · ' +
      'W – křídla · Esc – mapa',
    w / 2,
    66
  );
  ctx.fillStyle = '#ffd23a';
  ctx.fillText(
    'Ovládáš: ' + (aktivni === 'balrog' ? 'BALROGA' : 'DRAKA') + '   (vidí jen účet TEST)',
    w / 2,
    88
  );
}
