/* Inventář: Balrog s místem na prsten, výběr vzhledu šipkami, staty a mřížka předmětů (prsteny za vyhrané hry).
   Souřadnice rozložení jsou v pixelech obrázku pozadí (1672 × 941) a přepočítávají se na plátno. */
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { di, fbtn, fimg, img, txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { UPG, upCost, upLvl } from './obchod.js';
import { SKINS, VZHLEDY, vzhledIdx, vzhledNastav, vzhledOdemcen } from './skiny.js';

const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
// prsteny za vítězství; druhý se odliší přebarvením stejně jako oheň Balrogů ve hře více hráčů
export const PRSTENY = [
  {
    id: 'moria',
    n: 'Prsten Morie',
    d: ['Zlatý prsten za vítězství v Morii.', 'Nasaď ho Balrogovi do ruky.'],
    f: '',
    ma: () => jeTest() || !!(S.acct && S.acct.dokoncil)
  },
  {
    id: 'khazad',
    n: 'Prsten Khazad-dûmu',
    d: ['Durinův prsten moci za vítězství', 'v Khazad-dûmu.'],
    f: 'hue-rotate(200deg)',
    ma: () => jeTest() || !!(S.acct && S.acct.dokoncilK)
  }
];
const SL = 6,
  RA = 4; // mřížka inventáře: 6 sloupců × 4 řádky
S.invOpen = false;
S.invSel = 0;
S.invSkin = 0;
let nasazeny = '';
try {
  nasazeny = localStorage.getItem('balrog_prsten') || '';
} catch (e) {
  varuj('ucet/inventar', e);
}
const vlastni = () => PRSTENY.filter(p => p.ma());
export const prstenNasazeny = () => {
  const p = PRSTENY.find(q => q.id === nasazeny);
  return p && p.ma() ? p : null;
};
function ulozPrsten(id) {
  nasazeny = id;
  try {
    localStorage.setItem('balrog_prsten', id);
  } catch (e) {
    varuj('ucet/inventar', e);
  }
}

// ---- úroveň a XP: XP = všechny získané tokeny (současné + utracené za vylepšení) ----
const prah = l => 500 * l * (l - 1); // úroveň 2 od 1000 XP, 3 od 3000, 4 od 6000, 5 od 10 000…
export function xpInfo() {
  let xp = S.acct ? S.acct.tokeny | 0 : 0;
  UPG.forEach(u => {
    for (let l = 0; l < upLvl(u.id); l++) xp += upCost(u, l);
  });
  let lvl = 1;
  while (xp >= prah(lvl + 1)) lvl++;
  return { xp, lvl, od: prah(lvl), do: prah(lvl + 1) };
}

// ---- rozložení ----
const K = () => W / 1672,
  R = (x, y, w, h) => {
    const k = K();
    return { x: x * k, y: y * k, w: w * k, h: h * k };
  },
  bunka = i => R(975 + (i % SL) * 94.2 + 4, 210 + Math.floor(i / SL) * 91.3 + 4, 86, 83),
  SLOT = () => R(318, 340, 92, 92), // místo na prsten v úrovni Balrogovy ruky
  POSTAVA = () => R(400, 128, 430, 430),
  SIPKA_L = () => R(318, 556, 70, 56),
  SIPKA_P = () => R(842, 556, 70, 56),
  ZPET = () => R(1150, 790, 210, 58),
  uvnitr = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export function invOpen() {
  S.invOpen = true;
  S.invSel = 0;
  S.invSkin = vzhledIdx();
}
export function invClose() {
  S.invOpen = false;
  // zůstal vybraný zamčený vzhled → zpět na ten nastavený
  S.invSkin = vzhledIdx();
}
export function invSkinKrok(d) {
  S.invSkin = (S.invSkin + d + VZHLEDY.length) % VZHLEDY.length;
  vzhledNastav(S.invSkin);
}
// nasadit / sundat předmět z mřížky
export function invPouzij(i) {
  const p = vlastni()[i];
  if (!p) return;
  ulozPrsten(nasazeny === p.id ? '' : p.id);
}
export function invPosun(dx, dy) {
  const n = SL * RA;
  if (dx) S.invSel = (S.invSel + dx + n) % n;
  if (dy) S.invSel = (S.invSel + dy * SL + n) % n;
}
export function invKey(c) {
  if (c === 'Escape' || c === 'KeyB') invClose();
  else if (c === 'ArrowLeft' || c === 'KeyA') invPosun(-1, 0);
  else if (c === 'ArrowRight' || c === 'KeyD') invPosun(1, 0);
  else if (c === 'ArrowUp' || c === 'KeyW') invPosun(0, -1);
  else if (c === 'ArrowDown' || c === 'KeyS') invPosun(0, 1);
  else if (c === 'Enter' || c === 'Space') invPouzij(S.invSel);
  else if (c === 'KeyQ' || c === 'Comma') invSkinKrok(-1);
  else if (c === 'KeyE' || c === 'Period') invSkinKrok(1);
}
export function invClick(e) {
  const [x, y] = cpos(e);
  if (uvnitr(ZPET(), x, y)) return invClose();
  if (uvnitr(SIPKA_L(), x, y)) return invSkinKrok(-1);
  if (uvnitr(SIPKA_P(), x, y)) return invSkinKrok(1);
  if (uvnitr(SLOT(), x, y)) return ulozPrsten('');
  for (let i = 0; i < SL * RA; i++)
    if (uvnitr(bunka(i), x, y)) {
      if (S.invSel === i || touch) invPouzij(i);
      S.invSel = i;
      return;
    }
}
export function invHover(e) {
  const [x, y] = cpos(e);
  for (let i = 0; i < SL * RA; i++) if (uvnitr(bunka(i), x, y)) S.invSel = i;
}

function kresliPrsten(p, b, zar) {
  const m = fimg(img.prsten, p.f);
  if (!m || !m.naturalWidth) return;
  const s = Math.min(b.w, b.h) * 0.8,
    h = (s * m.naturalHeight) / m.naturalWidth;
  ctx.save();
  if (zar) {
    const g = ctx.createRadialGradient(
      b.x + b.w / 2,
      b.y + b.h / 2,
      2,
      b.x + b.w / 2,
      b.y + b.h / 2,
      b.w * 0.6
    );
    g.addColorStop(0, p.f ? 'rgba(90,170,255,.45)' : 'rgba(255,190,60,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  ctx.drawImage(m, b.x + (b.w - s) / 2, b.y + (b.h - h) / 2, s, h);
  ctx.restore();
}
function ram(b, sel, barva) {
  ctx.save();
  ctx.strokeStyle = barva || (sel ? '#ffd23a' : 'rgba(255,140,40,.55)');
  ctx.lineWidth = sel ? 3 : 2;
  if (sel) {
    ctx.shadowColor = '#ff9a2e';
    ctx.shadowBlur = 14;
  }
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}
function plaketa(i, vlevo, vpravo, xp) {
  // tři plakety pod postavou (staty)
  const b = R(345, 624 + i * 38, 530, 30),
    y = b.y + b.h / 2 + 7;
  txt(vlevo, b.x + 14, y, 19, '#ffd9a0', 'left');
  if (xp) {
    const bx = b.x + 150,
      bw = b.w - 165,
      by = b.y + 7,
      bh = b.h - 14;
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(bx, by, bw, bh);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#ff5a00');
    g.addColorStop(1, '#ffd23a');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, (xp.xp - xp.od) / (xp.do - xp.od))), bh);
    txt(xp.xp + ' / ' + xp.do + ' XP', bx + bw / 2, by + bh - 1, 13, '#fff');
  } else txt(vpravo, b.x + b.w - 14, y, 19, '#fff', 'right');
}
export function drawInv() {
  if (!S.invOpen) return;
  ctx.save();
  ctx.fillStyle = '#080404';
  ctx.fillRect(0, 0, W, S.H);
  di(img.inventar, 0, 0, W, (W * 941) / 1672);
  // nadpis vpravo nahoře
  const k = K();
  txt('Inventář', 1257 * k, 160 * k, 34, '#ff9a2e', 0, 1);
  txt('Prsteny za vítězné hry', 1257 * k, 197 * k, 18, '#ffd9a0');
  if (S.acct) txt('Hráč: ' + S.acct.nick, 130 * k, 160 * k, 18, '#ffd9a0', 'left');

  // ---- Balrog a vybraný vzhled ----
  const v = VZHLEDY[S.invSkin],
    sk = SKINS[v.s],
    zam = !vzhledOdemcen(S.invSkin),
    pb = POSTAVA();
  let m = fimg(img[sk.im], sk.flt);
  if (zam) m = fimg(img[sk.im], 'grayscale(1) brightness(.4)');
  di(m, pb.x, pb.y, pb.w, pb.h);
  // místo na prsten u ruky
  const sl = SLOT(),
    p = prstenNasazeny();
  ctx.fillStyle = 'rgba(10,5,3,.78)';
  ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
  ram(sl, !!p);
  if (p) kresliPrsten(p, sl, true);
  else txt('prsten', sl.x + sl.w / 2, sl.y + sl.h / 2 + 6, 15, 'rgba(255,217,160,.5)');
  // šipky a název vzhledu
  [SIPKA_L(), SIPKA_P()].forEach((b, i) => {
    ctx.fillStyle = 'rgba(10,5,3,.7)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ram(b, false);
    txt(i ? '▶' : '◀', b.x + b.w / 2, b.y + b.h / 2 + 10, 28, '#ffd23a');
  });
  const ny = SIPKA_L().y + 26;
  txt(v.n, 615 * k, ny, 24, zam ? '#999' : '#fff', 0, 1);
  txt(
    (zam ? '🔒 Zamčeno – ' + v.zam : 'Nasazeno') + (touch ? '' : '   ·   Q / E'),
    615 * k,
    ny + 22,
    15,
    zam ? '#c99' : '#9f9'
  );

  // ---- staty ----
  const xp = xpInfo(),
    ziv = 3 + upLvl('zivot'),
    cd = upLvl('ohen') * CFG.cdm;
  plaketa(0, 'Úroveň ' + xp.lvl, '', xp);
  plaketa(1, 'Maximum životů', '♥ ' + ziv);
  plaketa(2, 'Zkrácení přebíjecích dob', cd ? '−' + cd + ' %' : '0 %');

  // ---- mřížka inventáře ----
  const mam = vlastni();
  for (let i = 0; i < SL * RA; i++) {
    const b = bunka(i),
      q = mam[i];
    if (q) kresliPrsten(q, b, q.id === nasazeny);
    if (q && q.id === nasazeny) txt('nasazen', b.x + b.w / 2, b.y + b.h - 4, 12, '#9f9');
    if (i === S.invSel) ram(b, true);
  }
  // ---- detail vybraného předmětu ----
  const q = mam[S.invSel],
    nb = R(975, 622, 132, 140);
  if (q) {
    kresliPrsten(q, nb, true);
    txt(q.n, 1140 * k, 660 * k, 22, '#ff9a2e', 'left', 1);
    q.d.forEach((r, j) => txt(r, 1140 * k, 700 * k + j * 22, 16, '#ffd9a0', 'left'));
    txt(
      q.id === nasazeny
        ? touch
          ? 'Ťukni znovu – sundat'
          : 'Enter / klik – sundat'
        : touch
          ? 'Ťukni – nasadit'
          : 'Enter / klik – nasadit',
      1140 * k,
      700 * k + q.d.length * 22 + 8,
      15,
      '#9f9',
      'left'
    );
  } else if (!mam.length)
    txt('Zatím žádné předměty – vyhraj Morii nebo Khazad-dûm', 1257 * k, 700 * k, 16, '#bbb');
  else txt('Prázdné místo', 1140 * k, 700 * k, 18, '#888', 'left');

  const zb = ZPET();
  fbtn(zb, false);
  txt('Zpět' + (touch ? '' : ' (Esc)'), zb.x + zb.w / 2, zb.y + zb.h / 2 + 9, 24, '#ffd9a0');
  ctx.restore();
}
