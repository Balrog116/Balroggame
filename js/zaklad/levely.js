/* Levely: výběr úrovně v kartách pod sebou (Hra → Levely); seznam karet je v registr-levelu.js. */
import { S } from './stav.js';
import { exOpen } from '../khazad/khazad.js';
import { startGame } from '../moria/prubeh.js';
import { KARTY, spustLevel } from './registr-levelu.js';
import { varuj } from './util.js';
import { fbtn, img } from './grafika.js';
import { cpos, txtStin } from './menu.js';
import { ereborOdemcen } from './mapa-sveta.js';
import { W, ctx, touch } from './platno.js';
import { playVideo } from './video.js';
import { ac } from './zvuk.js';

// karty z registru levelů (js/zaklad/registr-levelu.js); Khazad-dûm a Moria mají vlastní start a obrázek,
// akční levely se stáhnou až při spuštění (spustLevel)
const VLASTNI = {
  khazad: {
    obr: () => img.khaz,
    go: () => {
      S.coop = false;
      S.exPend = true;
      playVideo(
        'uvod_khazad',
        () => {
          S.state = 'title';
          exOpen();
        },
        true
      );
    }
  },
  moria: { obr: () => img.bgg, go: () => startGame(false) } // vlastní úvod: krátké video uvod_morie
};
const obrKarty = {}; // fotky akčních levelů se načtou až při prvním otevření Levelů
const VSECHNY = KARTY.map(r => ({
  jenTest: r.jenTest,
  n: r.n,
  d: r.d,
  zam: 'Nejdřív se přihlas',
  obr: () => obrKarty[r.id],
  jde: () => !r.prihlasit || ereborOdemcen(),
  go: () => spustLevel(r.id).catch(e => varuj('zaklad/levely', e)),
  ...VLASTNI[r.id]
}));
// zkušební kola vidí jen účet TEST
const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test'),
  LEVELY = () => VSECHNY.filter(l => !l.jenTest || jeTest());
S.lvlOpen = false;
S.lvlSel = 0;
let lvlMsg = '',
  lvlMsgT = 0;
// karty se vejdou mezi nadpis a Zpět: při víc levelech jsou nižší
const KROK = () => Math.min(150, 606 / Math.max(1, LEVELY().length)),
  KARTA = i => ({ x: W / 2 - 440, y: 96 + i * KROK(), w: 880, h: KROK() - 12 }),
  ZPET = () => ({ x: W / 2 - 110, y: 718, w: 220, h: 50 }),
  uvnitr = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

// spuštění levelu podle id (denní výzva)
export function hrajLevel(id) {
  const i = KARTY.findIndex(r => r.id === id);
  if (i >= 0) VSECHNY[i].go();
}
export function levelyOpen() {
  for (const r of KARTY)
    if ((!r.jenTest || jeTest()) && r.obrazek && !obrKarty[r.id]) {
      obrKarty[r.id] = new Image();
      obrKarty[r.id].src = r.obrazek;
    }
  S.lvlOpen = true;
  S.lvlSel = 0;
  lvlMsg = '';
}
export function levelyClose() {
  S.lvlOpen = false;
}
export function levelySpust(i) {
  const l = LEVELY()[i];
  if (!l) return;
  ac();
  if (!l.jde()) {
    lvlMsg = l.zam;
    lvlMsgT = performance.now();
    return;
  }
  S.lvlOpen = false;
  l.go();
}
export function levelyKey(c) {
  if (c === 'Escape' || c === 'KeyB' || c === 'Backspace') levelyClose();
  else if (c === 'ArrowUp' || c === 'KeyW') S.lvlSel = (S.lvlSel + LEVELY().length - 1) % LEVELY().length;
  else if (c === 'ArrowDown' || c === 'KeyS') S.lvlSel = (S.lvlSel + 1) % LEVELY().length;
  else if (c === 'Enter' || c === 'Space') levelySpust(S.lvlSel);
}
export function levelyClick(e) {
  const [x, y] = cpos(e);
  if (uvnitr(ZPET(), x, y)) return levelyClose();
  LEVELY().forEach((l, i) => {
    if (uvnitr(KARTA(i), x, y)) {
      S.lvlSel = i;
      levelySpust(i);
    }
  });
}
export function levelyHover(e) {
  const [x, y] = cpos(e);
  LEVELY().forEach((l, i) => {
    if (uvnitr(KARTA(i), x, y)) S.lvlSel = i;
  });
}
// obrázek vyplní kartu (oříznutí na střed, jako object-fit: cover)
function cover(m, b) {
  if (!m || !m.naturalWidth) return;
  const a = b.w / b.h;
  let sw = m.naturalWidth,
    sh = sw / a;
  if (sh > m.naturalHeight) {
    sh = m.naturalHeight;
    sw = sh * a;
  }
  ctx.drawImage(m, (m.naturalWidth - sw) / 2, (m.naturalHeight - sh) / 2, sw, sh, b.x, b.y, b.w, b.h);
}
function kulaty(b, r) {
  ctx.beginPath();
  ctx.moveTo(b.x + r, b.y);
  ctx.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
  ctx.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
  ctx.arcTo(b.x, b.y + b.h, b.x, b.y, r);
  ctx.arcTo(b.x, b.y, b.x + b.w, b.y, r);
  ctx.closePath();
}
export function drawLevely() {
  if (!S.lvlOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,.94)';
  ctx.fillRect(0, 0, W, S.H);
  txtStin('Levely', W / 2, 76, 50, '#ff9a2e', 0, 1);
  LEVELY().forEach((l, i) => {
    const b = KARTA(i),
      sel = i === S.lvlSel,
      jde = l.jde();
    ctx.save();
    kulaty(b, 14);
    ctx.fillStyle = '#140904';
    ctx.fill();
    ctx.clip();
    cover(l.obr(), b);
    // tmavý přechod zleva pro čitelnost textu; zamčený level ztmavený
    const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.82)');
    g.addColorStop(0.55, 'rgba(0,0,0,.25)');
    g.addColorStop(1, 'rgba(0,0,0,.05)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    if (!jde) {
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    if (!sel) {
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();
    // rámeček karty
    ctx.save();
    kulaty(b, 14);
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = sel ? '#ffd23a' : 'rgba(255,140,40,.55)';
    if (sel) {
      ctx.shadowColor = '#ff8a20';
      ctx.shadowBlur = 22;
    }
    ctx.stroke();
    ctx.restore();
    const f = b.h / 138; // nižší karta = menší písmo
    txtStin(i + 1 + '. ' + l.n, b.x + 36, b.y + 52 * f, Math.round(38 * f), jde ? '#ffd58a' : '#aaa', 'left', 1);
    txtStin(l.d, b.x + 38, b.y + 86 * f, Math.round(19 * Math.max(0.85, f)), jde ? '#ffe9c8' : '#999', 'left');
    txtStin(
      jde ? (sel ? 'Hrát ▶' : '') : '🔒 ' + l.zam,
      b.x + 38,
      b.y + 120 * f,
      Math.round((jde ? 24 : 18) * f),
      jde ? '#fff' : '#d99',
      'left',
      jde ? 1 : 0
    );
  });
  const zt = performance.now() - lvlMsgT;
  if (lvlMsg && zt < 3000) {
    ctx.globalAlpha = Math.min(1, (3000 - zt) / 500);
    txtStin(lvlMsg, W / 2, 704, 22, '#ffd23a');
    ctx.globalAlpha = 1;
  }
  const z = ZPET();
  fbtn(z, false);
  txtStin('Zpět' + (touch ? '' : ' (Esc)'), W / 2, z.y + z.h / 2 + 9, 24, '#ffd9a0');
  ctx.restore();
}
