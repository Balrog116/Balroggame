/* Svítící enchanty: barva podle úrovně (+4 … +10 oheň, +11 královsky modrá s blesky), aura předmětu
   v Inventáři a aura nasazených křídel / biče přímo na Balrogovi (náhled v Inventáři i ve hrách).
   Všechny funkce kreslí do předaného kontextu g (Erebor má vlastní plátno). */
import { ENCH_MAX, nasazenyEnchant } from '../ucet/predmety.js';
import { varuj } from './util.js';
import { img } from './grafika.js';

export function barvaEnchantu(en) {
  if (en >= ENCH_MAX) return { h: 226, s: 100, l: 34, a: 0.9, sila: 1.1, modra: true };
  const k = Math.max(0, Math.min(1, (en - 4) / 6));
  // +4 velmi jemný svit … +9 velmi ostrý, +10 velmi ostrý červený (+ žíly), +11 velmi ostrý modrý (+ blesky)
  return { h: 42 - 42 * k, s: 100, l: 70 - 24 * k, a: en >= 10 ? 0.7 : 0.12 + 0.1 * (en - 4), sila: 0.5 + 0.5 * k };
}
// záře a šlehající plameny kolem předmětu (vpredu = slabší vrstva přes obrázek)
// barva: vlastní barva plamenů místo barvy podle enchantu (např. světle modrý svitek)
export function auraEnchant(g, en, b, vpredu, barva) {
  const c = barva || barvaEnchantu(en),
    t = performance.now() / 1000,
    tp = t * 0.22, // plameny stoupají pomalu
    cx = b.x + b.w / 2,
    cy = b.y + b.h / 2,
    w = Math.min(b.w, b.h),
    hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')';
  g.save();
  // +11: tmavě královsky modrá (normální skládání, aby nezesvětlala), uvnitř světle modré blesky
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  if (!vpredu) {
    const gr = g.createRadialGradient(cx, cy, w * 0.05, cx, cy, w * 0.55);
    gr.addColorStop(0, hsl(c.l + 10, c.a * (c.modra ? 0.9 : 0.7) * (0.85 + 0.15 * Math.sin(t * 1.2))));
    gr.addColorStop(0.55, hsl(c.l, c.a * (c.modra ? 0.45 : 0.25)));
    gr.addColorStop(1, hsl(c.l, 0));
    g.fillStyle = gr;
    g.fillRect(b.x, b.y, b.w, b.h);
  }
  // plameny: měkké ohnivé chuchvalce stoupají od spodku a boků, zmenšují se a blednou
  const n = vpredu ? 6 : 24,
    vys = b.h * 0.75 * c.sila;
  for (let i = 0; i < n; i++) {
    const rych = 0.55 + ((i * 37) % 10) / 20,
      faze = (tp * rych + i / n + (vpredu ? 0.5 : 0)) % 1,
      strana = Math.sin(i * 7.31), // -1 … 1: kde kolem předmětu chuchvalec vzniká
      x0 = cx + strana * w * 0.38,
      x = x0 + Math.sin(t * 0.9 + i * 2.3) * w * 0.05 - strana * w * 0.12 * faze,
      y = b.y + b.h * (0.92 - 0.22 * Math.abs(strana)) - faze * vys,
      r = w * (vpredu ? 0.08 : 0.15) * (1 - faze * 0.65),
      al =
        Math.min(1, c.a * (vpredu ? 0.35 : c.modra ? 1.05 : 0.8)) *
        Math.sin(Math.PI * Math.min(1, faze * 1.3));
    if (al > 0.01) chuchvalec(g, x, y, r, faze, al, c);
  }
  if (c.modra)
    bleskyEnchant(
      g,
      t,
      vpredu ? 1 : 4,
      vpredu,
      nah => [b.x + b.w * (0.18 + 0.64 * nah(0)), b.y + b.h * (0.55 + 0.35 * nah(1))],
      b.h,
      w
    );
  g.restore();
}
// jeden jazyk plamene: měkký kruhový přechod protažený do výšky
// uh: směr protažení (výchozí svisle nahoru)
// Přechod se kreslí z předkresleného spritu (podle barvy a fáze zaokrouhlené na 1/24) – dřív se každý snímek tvořily
// desítky radiálních přechodů a řetězců barev, což na telefonu bralo nejvíc času. Průhlednost `al` jde do globalAlpha
// (všechny zastávky přechodu jsou jí úměrné, takže výsledek je stejný).
const CHS = new Map(),
  CHR = 64,
  CHN = 24;
function chSprite(c, fq) {
  const k = c.h + ',' + c.s + ',' + c.l + ',' + (c.modra ? 1 : 0) + ',' + fq;
  let sp = CHS.get(k);
  if (sp) return sp;
  if (CHS.size > 600) CHS.clear();
  sp = document.createElement('canvas');
  sp.width = sp.height = 2 * CHR;
  const x = sp.getContext('2d'),
    faze = fq / (CHN - 1),
    hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')',
    gr = x.createRadialGradient(CHR, CHR, 0, CHR, CHR, CHR);
  gr.addColorStop(0, hsl(c.l + 20 * (1 - faze), 1));
  gr.addColorStop(0.5, hsl(c.l + (c.modra ? 6 : 0), c.modra ? 0.8 : 0.5));
  gr.addColorStop(1, hsl(c.l - 10, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 2 * CHR, 2 * CHR);
  CHS.set(k, sp);
  return sp;
}
export function chuchvalec(g, x, y, r, faze, al, c, uh) {
  if (!(r > 0)) return;
  const sp = chSprite(c, Math.round(Math.max(0, Math.min(1, faze)) * (CHN - 1))),
    pa = g.globalAlpha;
  g.save();
  g.globalAlpha = pa * Math.min(1, al);
  g.translate(x, y);
  if (uh !== undefined) g.rotate(uh - Math.PI / 2);
  g.scale(0.75, 1.9);
  g.drawImage(sp, -r, -r, 2 * r, 2 * r);
  g.restore();
}
// světle modré blesky v tmavě modré záři (+11): klikaté pramínky stoupají šikmo vzhůru,
// každý blesk pomalu vzplane a zhasne (cyklus ~5 s, stejně klidně jako plameny); tvar se mění,
// jen když je zhasnutý, a během svícení se lehce vlní
// mapa(u, v) → [x, y]: blesk se počítá v souřadnicích vrstvy a teprve pak převede (i přes síť);
// uvnitr(u, v): blesk smí být nejvýš z poloviny mimo vrstvu – jinak se zkusí jiný tvar (až 6×), pak se vynechá
// tvar(nh): vlastní body blesku (místo stoupání šikmo vzhůru), např. podél biče
export function bleskyEnchant(
  g,
  t,
  n,
  vpredu,
  start,
  delka,
  w,
  tloustka = 1,
  mapa = null,
  uvnitr = null,
  tvar = null
) {
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const faze = t * 1.56 + i * 1.7 + (vpredu ? 3 : 0),
      krok = Math.floor(faze / 6.2832),
      nah = k => {
        const s = Math.sin((krok + 1) * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
        return s - Math.floor(s);
      },
      al = Math.max(0, Math.sin(faze)) * (vpredu ? 0.5 : 0.9);
    if (al < 0.05) continue;
    let body = null;
    for (let pokus = 0; pokus < (uvnitr ? 6 : 1) && !body; pokus++) {
      const nh = k => nah(k + pokus * 17);
      let B;
      if (tvar) B = tvar(nh, i);
      else {
        let [x, y] = start(nh);
        const sklon = (nh(2) - 0.5) * 0.9;
        B = [[x, y]];
        for (let k = 0; k < 5; k++) {
          y -= delka * (0.05 + 0.04 * nh(k + 3));
          x += w * (sklon * 0.08 + (nh(k + 9) - 0.5) * 0.12 + Math.sin(t * 1.95 + k * 1.9 + i) * 0.012);
          B.push([x, y]);
        }
      }
      if (!uvnitr || B.filter(([u, v]) => uvnitr(u, v)).length >= B.length / 2) body = B;
    }
    if (!body) continue;
    if (mapa) body = body.map(([u, v]) => mapa(u, v));
    for (const [sirka, barva] of [
      [7, 'hsla(222,100%,50%,' + al * 0.22 + ')'],
      [3, 'hsla(212,100%,65%,' + al * 0.35 + ')'],
      [1.1, 'hsla(200,100%,88%,' + al * 0.9 + ')']
    ]) {
      g.strokeStyle = barva;
      g.lineWidth = sirka * tloustka;
      g.beginPath();
      body.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    }
  }
}
// ---- záře enchantu přímo z nasazených křídel / biče na náhledu Balroga ----
// maska = vrstva křídel (<obrázek>_kridla, tools/kridla_maska.py) nebo biče (<obrázek>_bic)
const MASKY = new Map();
function maska(m) {
  if (!m || !m.naturalWidth) return null;
  let o = MASKY.get(m);
  if (o !== undefined) return o;
  const W = 240,
    H = Math.round((W * m.naturalHeight) / m.naturalWidth),
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.drawImage(m, 0, 0, W, H);
  o = null;
  try {
    const d = x.getImageData(0, 0, W, H).data,
      a = (i, y) => (i < 0 || y < 0 || i >= W || y >= H ? 0 : d[(y * W + i) * 4 + 3]),
      body = [],
      okraj = [], // plameny šlehají z obrysu, blesky i zevnitř
      SM = new Float32Array(W * (H + 1)).fill(NaN); // směr vrstvy v každém pixelu (NaN = mimo)
    for (let y = 0; y < H; y += 2)
      for (let i = 0; i < W; i += 2) {
        if (a(i, y) <= 140) continue;
        // směr vrstvy v bodě (u biče podél biče): tenzor struktury z gradientu průhlednosti okolí
        let jxx = 0,
          jyy = 0,
          jxy = 0;
        for (let yy = y - 3; yy <= y + 3; yy++)
          for (let ii = i - 3; ii <= i + 3; ii++) {
            const gx = a(ii + 1, yy) - a(ii - 1, yy),
              gy = a(ii, yy + 1) - a(ii, yy - 1);
            jxx += gx * gx;
            jyy += gy * gy;
            jxy += gx * gy;
          }
        const bd = [(i + 0.5) / W, (y + 0.5) / H, 0.5 * Math.atan2(2 * jxy, jxx - jyy) + Math.PI / 2];
        body.push(bd);
        SM[y * W + i] = SM[y * W + i + 1] = SM[(y + 1) * W + i] = SM[(y + 1) * W + i + 1] = bd[2];
        if (a(i - 3, y) < 60 || a(i + 3, y) < 60 || a(i, y - 3) < 60 || a(i, y + 3) < 60) okraj.push(bd);
      }
    const A = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) A[k] = d[k * 4 + 3];
    if (okraj.length) o = { body, okraj, barvy: new Map(), W, H, A, SM };
  } catch (e) {
    varuj('zaklad/aura', e); // např. hra spuštěná ze souboru (file://) – obrázek nejde číst
  }
  MASKY.set(m, o);
  return o;
}
// obarvená silueta vrstvy (ostrá) a z ní rozmazaná záře – předkreslí se jednou pro každou barvu
function siluety(m, o, c) {
  const k = c.h + '|' + c.l;
  let s = o.barvy.get(k);
  if (s) return s;
  const W = 256,
    H = Math.round((W * m.naturalHeight) / m.naturalWidth),
    P = 28,
    barva = 'hsl(' + c.h + ',' + c.s + '%,' + (c.l + (c.modra ? 8 : 4)) + '%)',
    ostra = document.createElement('canvas'),
    zare = document.createElement('canvas');
  ostra.width = W;
  ostra.height = H;
  let x = ostra.getContext('2d');
  x.drawImage(m, 0, 0, W, H);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = barva;
  x.fillRect(0, 0, W, H);
  zare.width = W + 2 * P;
  zare.height = H + 2 * P;
  x = zare.getContext('2d');
  // kreslí se jen stín (obrázek sám je mimo plátno) → měkká záře kolem siluety
  x.shadowColor = barva;
  x.shadowBlur = 14;
  x.shadowOffsetX = 10000;
  x.drawImage(ostra, P - 10000, P);
  x.drawImage(ostra, P - 10000, P);
  s = { ostra, zare, P };
  o.barvy.set(k, s);
  return s;
}
// záře kolem vrstvy v rozměrech obrázku (halo uvnitř obdélníku obrázku) – pro bič ve hře, kde se kreslí deformovanou sítí
export function zareVrstvy(m, en) {
  const o = maska(m);
  if (!o) return null;
  const c = barvaEnchantu(en),
    s = siluety(m, o, c);
  if (!s.zareV) {
    const g = document.createElement('canvas');
    g.width = s.ostra.width;
    g.height = s.ostra.height;
    const x = g.getContext('2d');
    // měkké halo: silueta několikrát posunutá do kruhů (bez stínů – funguje všude a tvar se nemění)
    x.globalAlpha = 0.1;
    for (const r of [2, 4, 6, 8])
      for (let k = 0; k < 18; k++) x.drawImage(s.ostra, Math.cos((k * Math.PI) / 9) * r, Math.sin((k * Math.PI) / 9) * r);
    g.naturalWidth = g.width; // sít na biči čte rozměry jako u obrázku
    g.naturalHeight = g.height;
    s.zareV = g;
  }
  return { g: s.zareV, c };
}
/* aura vrstvy (křídla / bič) v místních souřadnicích, kde vrstva zabírá obdélník pb {x, y, w, h}.
   opt.pt(u, v) → [x, y]: poloha bodu vrstvy, když je vrstva deformovaná (síť ve hře); jinak obdélník
   opt.sil(platno, alfa): nakreslí obarvenou siluetu přes vrstvu (např. stejnou sítí); jinak do obdélníku
   opt.n: počet plamenů, opt.tl: tloušťka blesků (podle velikosti postavy),
   opt.mer: měřítko plamenů a blesků vůči šířce vrstvy (vrstva jen s jedním dílem, např. křídlo v Ereboru),
   opt.bic: vrstva je bič – silnější záře a plameny leží podél biče (ne stoupají kolmo nahoru) */
// měkký světelný bod barvy enchantu (jednou pro barvu)
const ZSPR = new Map();
function zareSprite(c) {
  const k = c.h + ':' + c.s + ':' + c.l;
  let sp = ZSPR.get(k);
  if (sp) return sp;
  sp = document.createElement('canvas');
  sp.width = sp.height = 64;
  const x = sp.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32),
    hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')';
  gr.addColorStop(0, hsl(Math.min(60, c.l + 10), 0.95));
  gr.addColorStop(0.35, hsl(Math.min(52, c.l + 4), 0.55));
  gr.addColorStop(1, hsl(c.l, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  ZSPR.set(k, sp);
  return sp;
}
/* záře biče: tenký světelný pás přímo po stopě biče (žádné tečky) – barva enchantu, uprostřed jasné jádro, kolem měkký dosvit.
   pts = body stopy biče už převedené na obrazovku, tl = měřítko (šířka Balroga / 430) */
// trasa biče (hrubá, z dat hry) přichycená na skutečné pixely biče: střed okolních neprůhledných bodů vrstvy, pak vyhlazeno
/* záře biče: tmavě obarvená silueta samotné vrstvy biče (tj. přesně jeho tvar) se vykreslí stejnou sítí jako bič do
   pomocného plátna (neprůhledně → žádné švy mezi buňkami) a odtud se několikrát posunutá sečte do okolí ('lighter'). */
const SILU = new WeakMap();
export function siluetaBarvy(vr, c) {
  const kl = c.h + ':' + c.s + ':' + c.l;
  let z = SILU.get(vr);
  if (z && z.kl === kl) return z.can;
  const k = Math.min(1, 520 / (vr.naturalWidth || vr.width)),
    w = Math.max(1, Math.round((vr.naturalWidth || vr.width) * k)),
    h = Math.max(1, Math.round((vr.naturalHeight || vr.height) * k)),
    can = z ? z.can : document.createElement('canvas');
  can.width = w;
  can.height = h;
  const x = can.getContext('2d');
  x.drawImage(vr, 0, 0, w, h);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = 'hsl(' + c.h + ',100%,' + Math.min(50, c.l + 4) + '%)';
  x.fillRect(0, 0, w, h);
  can.naturalWidth = w; // sít čte rozměry jako u obrázku
  can.naturalHeight = h;
  can.complete = true;
  can.kl = kl; // barva (měkká silueta biče na telefonu se podle ní přepočítá)
  SILU.set(vr, { kl, can });
  return can;
}
/* Záře podle tvaru deformované vrstvy (bič): silueta se nakreslí sítí do pomocného plátna ZOC (poloviční rozlišení),
   do hlavního obrazu jde jednou ostře (jádro) a jednou jako měkké halo. Halo = silueta mnohokrát posunutá do kruhů
   a sečtená – skládá se v malém plátně HAL (čtvrtina ZOC), na obraz se pak kreslí jediným obrázkem
   (dřív 56 kopií přes celou plochu biče na hlavním plátně = nejdražší část celé postavy).
   Obě plátna jen rostou (rozměr obálky se při švihu mění každý snímek) a kreslí se z levého horního výřezu.
   box: [x0, y0, x1, y1] vrstvy v místních souřadnicích g; kresli(og): nakreslí siluetu sítí do pomocného plátna */
let ZOC = null,
  HAL = null;
const HAL_Q = 0.25,
  HAL_K = [5, 10, 16, 22].flatMap(r => Array.from({ length: 14 }, (_, k) => [r, (k * Math.PI) / 7 + r])),
  // telefon: 24 kopií ve čtyřech kroužcích, vnější slabší – okraj záře plynule mizí (ostrý okraj při pohybu problikával)
  HAL_L = [
    [4, 0.22],
    [8, 0.15],
    [13, 0.09],
    [19, 0.045]
  ].flatMap(([r, a]) => Array.from({ length: 6 }, (_, k) => [r, (k * Math.PI) / 3 + r, a]));
function vyrez(c, w, h) {
  if (c.width < w || c.height < h) {
    c.width = Math.max(c.width, w);
    c.height = Math.max(c.height, h);
  }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, c.width, c.height);
  return x;
}
export function zareSit(g, c, tl, box, lehka, kresli) {
  const pad = 30 * tl,
    x0 = box[0] - pad,
    y0 = box[1] - pad,
    lw = box[2] - box[0] + 2 * pad,
    lh = box[3] - box[1] + 2 * pad;
  if (!(lw > 1 && lh > 1)) return;
  const M = g.getTransform(),
    sc = 0.5 * (Math.hypot(M.a, M.b) || 1),
    // telefon (lehka): 12 kopií halo místo 56 a halo v jemnějším plátně (polovina ZOC) – v hrubém (dřív ~9 % obrazovky)
    // jas záře při pohybu biče skákal po velkých pixelech: místa se skokem rozsvěcovala a zhasínala
    hq = lehka ? 0.5 : HAL_Q,
    pw = Math.max(8, Math.min(900, Math.ceil(lw * sc))),
    ph = Math.max(8, Math.min(900, Math.ceil(lh * sc))),
    hw = Math.max(4, Math.ceil(pw * hq)),
    hh = Math.max(4, Math.ceil(ph * hq));
  if (!ZOC) {
    ZOC = document.createElement('canvas');
    HAL = document.createElement('canvas');
  }
  const og = vyrez(ZOC, pw, ph),
    kx = pw / lw,
    ky = ph / lh;
  og.setTransform(kx, 0, 0, ky, -x0 * kx, -y0 * ky);
  kresli(og);
  og.setTransform(1, 0, 0, 1, 0, 0);
  // halo v malém plátně: posunuté kopie siluety (posun r ve vrstvě → pixely HAL)
  const hx = vyrez(HAL, hw, hh),
    qx = hw / lw,
    qy = hh / lh;
  hx.globalCompositeOperation = 'lighter';
  hx.globalAlpha = 0.1;
  for (const [r, an, a] of lehka ? HAL_L : HAL_K) {
    const rr = r * tl;
    if (a) hx.globalAlpha = a;
    hx.drawImage(ZOC, 0, 0, pw, ph, Math.cos(an) * rr * qx, Math.sin(an) * rr * qy, hw, hh);
  }
  hx.globalAlpha = 1;
  hx.globalCompositeOperation = 'source-over';
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.imageSmoothingEnabled = true;
  const puls = Math.min(1, c.a + 0.1) * (0.85 + 0.15 * Math.sin((performance.now() / 1000) * 1.2));
  g.globalAlpha = 0.5 * puls;
  g.drawImage(ZOC, 0, 0, pw, ph, x0, y0, lw, lh);
  g.globalAlpha = puls;
  g.drawImage(HAL, 0, 0, hw, hh, x0, y0, lw, lh);
  g.restore();
}
// stálé body uvnitř vrstvy křídla (podle masky) – pro jemný vnitřní svit, plameny přes křídlo a žíly
function vnitrni(o) {
  if (o.vnitr) return o.vnitr;
  const v = [];
  for (let i = 0; i < 400 && v.length < 140; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1,
      r2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 24634.6345) % 1,
      x = Math.floor(r1 * o.W),
      y = Math.floor(r2 * o.H);
    if (o.A[y * o.W + x] > 120) v.push([x / o.W, y / o.H]);
  }
  return (o.vnitr = v);
}
// červené žíly uvnitř křídla (jako bílé blesky u biče, ale jen uvnitř křídla): krátké klikaté čáry, zablikají a jinde vzniknou znovu
function zilyKridla(g, t, o, pt, tl, n, bic) {
  const vn = bic ? o.body : vnitrni(o);
  if (!vn.length) return;
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const faze = t * 1.1 + i * 1.9,
      krok = Math.floor(faze / 6.2832),
      nh = k => {
        const q = Math.sin((krok + 1) * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
        return q - Math.floor(q);
      },
      al = Math.max(0, Math.sin(faze)) * 0.85;
    if (al < 0.05) continue;
    let [u, v, sm0] = vn[Math.floor(nh(0) * vn.length)],
      sm = bic ? sm0 + (nh(1) < 0.5 ? 0 : Math.PI) : nh(1) * 6.2832; // na biči žíla běží podél biče
    const B = [[u, v]];
    for (let k = 0; k < 8; k++) {
      sm += (nh(k + 4) - 0.5) * (bic ? 0.5 : 1.5);
      u += (Math.cos(sm) * (3 + 3 * nh(k + 12))) / o.W;
      v += (Math.sin(sm) * (3 + 3 * nh(k + 20))) / o.H;
      const x = Math.floor(u * o.W),
        y = Math.floor(v * o.H);
      if (x < 0 || y < 0 || x >= o.W || y >= o.H || o.A[y * o.W + x] < 60) break;
      B.push([u, v]);
    }
    if (B.length < 3) continue;
    const P = B.map(([a, b]) => pt(a, b));
    for (const [sirka, barva] of [
      [6, 'hsla(0,100%,42%,' + al * 0.25 + ')'],
      [2.4, 'hsla(2,100%,52%,' + al * 0.5 + ')'],
      [0.9, 'hsla(12,100%,72%,' + al * 0.9 + ')']
    ]) {
      g.strokeStyle = barva;
      g.lineWidth = sirka * tl;
      g.beginPath();
      P.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    }
  }
}
// silueta křídla, která se kolem spoje s tělem plynule vytrácí (kloub = [u, v] v obrázku křídla); R = poloměr dosvitu
function ostraBezSpoje(s, kloub) {
  const k = kloub[0].toFixed(3) + ',' + kloub[1].toFixed(3);
  s.F = s.F || new Map();
  let c = s.F.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = s.ostra.width;
  c.height = s.ostra.height;
  const x = c.getContext('2d'),
    cx = kloub[0] * c.width,
    cy = kloub[1] * c.height,
    R = c.width * 0.55,
    gr = x.createRadialGradient(cx, cy, 0, cx, cy, R);
  x.drawImage(s.ostra, 0, 0);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(0.35, 'rgba(0,0,0,.85)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = gr;
  x.fillRect(0, 0, c.width, c.height);
  s.F.set(k, c);
  return c;
}
// váhy fj (náběh barvy od spoje s tělem) pro stálé body záře křídla – nemění se, spočítají se jednou pro kloub
function vahySpoje(o, kloub, N, vn, fj) {
  const k = kloub[0] + ',' + kloub[1] + ',' + N;
  o.vahy = o.vahy || new Map();
  let F = o.vahy.get(k);
  if (F) return F;
  F = { ok: new Float64Array(N), vn: new Float64Array(vn.length) };
  for (let i = 0; i < N; i++) {
    const [px, py] = o.okraj[Math.floor((i * o.okraj.length) / N)];
    F.ok[i] = fj(px, py);
  }
  for (let i = 0; i < vn.length; i++) F.vn[i] = fj(vn[i][0], vn[i][1]);
  o.vahy.set(k, F);
  return F;
}
// předkreslená záře křídla (body podél obrysu + svit uvnitř) v souřadnicích obdélníku pb; jednou pro barvu a velikost
function zareKridla(o, c, pb, mer, kloub, fj) {
  const k = [c.h, c.l, c.a, pb.w, pb.h, mer, kloub || ''].join('|');
  o.zk = o.zk || new Map();
  let Z = o.zk.get(k);
  if (Z) return Z;
  if (o.zk.size > 8) o.zk.clear();
  const sp = zareSprite(c),
    ok = o.okraj,
    N = Math.min(ok.length, 150),
    r = pb.w * mer * 0.045,
    vn = vnitrni(o),
    F = kloub ? vahySpoje(o, kloub, N, vn, fj) : null,
    m = r * 1.7 + 2,
    q = Math.min(1, 360 / (pb.w + 2 * m)), // rozlišení předkreslení (záře je měkká)
    cv = document.createElement('canvas');
  cv.width = Math.ceil((pb.w + 2 * m) * q);
  cv.height = Math.ceil((pb.h + 2 * m) * q);
  const x = cv.getContext('2d'),
    zakl = Math.min(1, c.a * (c.modra ? 1 : 0.9)) * 0.6, // lehce průsvitné – za září je vidět
    bod = (u, v, rr) => {
      if (rr > 0.5) x.drawImage(sp, (m + u * pb.w - rr) * q, (m + v * pb.h - rr) * q, 2 * rr * q, 2 * rr * q);
    };
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = zakl;
  for (let i = 0; i < N; i++) {
    const [px, py] = ok[Math.floor((i * ok.length) / N)];
    bod(px, py, r * (F ? F.ok[i] : 1));
  }
  x.globalAlpha = zakl * 0.65; // jemný svit i uvnitř křídla
  for (let i = 0; i < vn.length; i++) bod(vn[i][0], vn[i][1], r * 1.7 * (F ? F.vn[i] : 1));
  Z = { c: cv, m };
  o.zk.set(k, Z);
  return Z;
}
export function auraNaBalrogovi(g, m, pb, en, vpredu, opt = {}) {
  const o = maska(m);
  if (!o) return;
  const c = barvaEnchantu(en),
    s = siluety(m, o, c),
    t = performance.now() / 1000,
    tp = t * 0.22,
    pt = opt.pt || ((u, v) => [pb.x + u * pb.w, pb.y + v * pb.h]),
    mer = opt.mer || 1,
    sx = pb.w / s.ostra.width,
    sy = pb.h / s.ostra.height,
    // váha 0 u spoje křídla s tělem → 1 dál (plynulý náběh barvy)
    fj = (u, v) => {
      if (!opt.kloub) return 1;
      const d = Math.hypot((u - opt.kloub[0]) * s.ostra.width, (v - opt.kloub[1]) * s.ostra.height) / (s.ostra.width * 0.55);
      return Math.min(1, d) * Math.min(1, d) * (3 - 2 * Math.min(1, d));
    },
    zdroj = opt.bic ? o.body : o.okraj,
    bod = (i, cyklus) =>
      zdroj[Math.floor(Math.abs(Math.sin(i * 91.17 + cyklus * 12.9898) * 43758.5453)) % zdroj.length];
  g.save();
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  if (!vpredu) {
    g.globalAlpha = Math.min(1, c.a * (c.modra ? 1 : 0.9)) * (0.8 + 0.2 * Math.sin(t * 1.2));
    if (!opt.bic) {
      // křídla: měkké světelné body těsně podél obrysu a jemný svit uvnitř – vůči křídlu se nehýbou, takže se
      // předkreslí jednou (zareKridla) a do obrazu jdou jedním obrázkem; pulzuje jen průhlednost
      const Z = zareKridla(o, c, pb, mer, opt.kloub, fj);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.8 + 0.2 * Math.sin(t * 1.2);
      g.drawImage(Z.c, pb.x - Z.m, pb.y - Z.m, pb.w + 2 * Z.m, pb.h + 2 * Z.m);
      g.restore();
      return;
    }
    // bič je tenký → záře dvakrát (silnější)
    for (let k = 2; k > 0; k--)
      g.drawImage(s.zare, pb.x - s.P * sx, pb.y - s.P * sy, s.zare.width * sx, s.zare.height * sy);
    g.restore();
    return;
  }
  // nádech barvy přímo na křídlech / biči (normální skládání – i světlý bič se zbarví, nejen zesvětlí)
  g.globalCompositeOperation = 'source-over';
  // jen jemný nádech (stejně u ohnivých i modrého enchantu) – o vzhledu rozhoduje záře kolem a plameny, ne plošný červený závoj
  const alfa = c.a * (opt.bic ? 0.4 : 0.3);
  if (opt.sil) opt.sil(s.ostra, alfa);
  else {
    g.globalAlpha = alfa;
    g.drawImage(opt.kloub ? ostraBezSpoje(s, opt.kloub) : s.ostra, pb.x, pb.y, pb.w, pb.h);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  // plameny vyrůstají z náhodných míst obrysu, každý jazyk po dohoření vznikne jinde; různě velké
  const n = opt.n || 52;
  for (let i = 0; i < n; i++) {
    const rych = 0.55 + ((i * 37) % 10) / 20,
      ph = tp * rych * 2.1 + i / n,
      cyklus = Math.floor(ph),
      faze = ph - cyklus,
      [px, py, sm] = !opt.bic && i % 2 ? [...vnitrni(o)[(i * 7 + cyklus * 13) % vnitrni(o).length], 0] : bod(i, cyklus),
      vel = 0.75 + 1.5 * Math.pow(((i * 53) % 17) / 16, 2.5), // většina malých, pár velkých jazyků
      [bx, by] = pt(px, py),
      r = pb.w * mer * 0.024 * vel * (1 - faze * 0.6),
      al = Math.min(1, c.a * (c.modra ? 1.05 : 1.2)) * Math.sin(Math.PI * Math.min(1, faze * 1.3)) * fj(px, py);
    if (al <= 0.01) continue;
    if (opt.bic) {
      // plamen leží podél biče a klouže po něm (směr přes deformaci sítě: dva blízké body)
      const k = 3,
        [qx, qy] = pt(px + (Math.cos(sm) * k) / o.W, py + (Math.sin(sm) * k) / o.H),
        uh = Math.atan2(qy - by, qx - bx),
        pos = (faze - 0.5) * pb.w * mer * 0.05 * (i % 2 ? 1 : -1);
      chuchvalec(
        g,
        bx + Math.cos(uh) * pos,
        by + Math.sin(uh) * pos,
        r * 0.8,
        faze,
        Math.min(1, al * 1.2),
        c,
        uh
      );
    } else {
      const x = bx + Math.sin(t * 0.9 + i * 2.3) * pb.w * mer * 0.006,
        y = by - faze * pb.w * mer * 0.08 * c.sila * (0.7 + 0.3 * vel);
      chuchvalec(g, x, y, r, faze, al, c);
    }
  }
  if (en === 10) zilyKridla(g, t, o, pt, opt.tl || 1, opt.bic ? 5 : 7, !!opt.bic); // červené žíly jen u +10
  if (c.modra)
    bleskyEnchant(
      g,
      t,
      6,
      false,
      nah => {
        const [px, py] = o.body[Math.floor(nah(0) * o.body.length)];
        return [px, py];
      },
      (pb.w * mer * 0.45) / pb.h,
      mer * 0.45,
      opt.tl || 1,
      pt,
      // křídla: blesk aspoň z poloviny na křídle; bič je tenký – tam bez omezení
      opt.bic
        ? null
        : (u, v) => {
            const x = Math.floor(u * o.W),
              y = Math.floor(v * o.H);
            return x >= 0 && y >= 0 && x < o.W && y < o.H && o.A[y * o.W + x] > 60;
          },
      // bič: blesk běží podél biče stejným směrem jako plameny (sleduje jeho ohyb)
      opt.bic
        ? nh => {
            let [u, v, sm] = o.body[Math.floor(nh(0) * o.body.length)];
            let dx = Math.cos(sm),
              dy = Math.sin(sm);
            if (nh(1) < 0.5) {
              dx = -dx;
              dy = -dy;
            }
            const B = [[u, v]];
            for (let k = 0; k < 6; k++) {
              const x = Math.floor(u * o.W),
                y = Math.floor(v * o.H),
                s2 = x >= 0 && y >= 0 && x < o.W && y < o.H ? o.SM[y * o.W + x] : NaN;
              if (!isNaN(s2)) {
                let ex = Math.cos(s2),
                  ey = Math.sin(s2);
                if (ex * dx + ey * dy < 0) {
                  ex = -ex;
                  ey = -ey;
                }
                dx = ex;
                dy = ey;
              }
              const kr = 4 + 3 * nh(k + 3), // délka úseku v pixelech masky
                bok = (nh(k + 9) - 0.5) * 3; // klikatění do strany
              u += (dx * kr - dy * bok) / o.W;
              v += (dy * kr + dx * bok) / o.H;
              B.push([u, v]);
            }
            return B;
          }
        : null
    );
  g.restore();
}

/* nasazená křídla a bič s enchantem +4 a víc pro vzhled sk: [[en, vrstva křídel / biče, 'kridla' | 'bic'], …] */
export function auryVybaveni(sk) {
  const L = [];
  for (const [typ, vr] of [
    ['kridla', '_kridla'],
    ['bic', '_bic']
  ]) {
    const en = nasazenyEnchant(typ);
    if (en >= 4 && sk && img[sk.im + vr]) L.push([en, img[sk.im + vr], typ]);
  }
  return L;
}
