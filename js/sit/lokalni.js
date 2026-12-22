/* Lokální kooperace na jednom zařízení (gamepady, klávesnice). */
import { S } from '../zaklad/stav.js';
import { MPB, exMapBtn } from '../khazad/hud.js';
import { exOpen } from '../khazad/khazad.js';
import { reviveKey } from '../moria/coop.js';
import { startGame } from '../moria/prubeh.js';
import { doDash, doShrink, doWhip } from '../moria/schopnosti.js';
import { NET } from './sit.js';
import { askNick } from '../ucet/ucet.js';
import { txt } from '../zaklad/grafika.js';
import { LOC, PL, asP, assignCols, pcol } from '../zaklad/hraci.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';

// ---- místní hra pro 2–4 (klávesnice + ovladače) ----
const locDevs = () => (LOC.kb ? ['k1', 'k2'] : []).concat(LOC.pads.map(i => 'p' + i)).slice(0, 4);
export function locOpen() {
  for (let i = 1; i < 4; i++) if (PL[i].acct && PL[i].acct.guest) PL[i].acct = null;
  LOC.stage = 'lobby';
  LOC.pads = [];
  LOC.kb = true;
  LOC.old = {};
}
export function locToggleKb() {
  LOC.kb = !LOC.kb;
  LOC.pads = LOC.pads.slice(0, 4 - (LOC.kb ? 2 : 0));
}
export function locStart() {
  const d = locDevs();
  if (LOC.stage !== 'lobby' || d.length < 2) return;
  LOC.dev = d;
  LOC.stage = '';
  S.NP = d.length;
  S.coop = true;
  S.COL = assignCols(d.map((_, i) => (i === 0 ? S.mSkin : null)));
  for (let i = 1; i < S.NP; i++)
    if (!PL[i].acct) PL[i].acct = { nick: 'Hráč ' + (i + 1), pin: '', tokeny: 0, vylepseni: {}, guest: true };
  if (LOC.map === 'k') {
    S.state = 'title';
    S.launched = true;
    S.mapOpen = false;
    exOpen();
  } else startGame(true);
}
function padRead(idx) {
  const L = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = L[idx];
  if (!gp || !gp.connected) return null;
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  let x = gp.axes[0] || 0,
    y = gp.axes[1] || 0;
  const m = Math.hypot(x, y);
  if (m < 0.22) {
    x = y = 0;
  } else {
    const k = (m - 0.22) / 0.78 / m;
    x *= k;
    y *= k;
  }
  if (b(14)) x = -1;
  if (b(15)) x = 1;
  if (b(12)) y = -1;
  if (b(13)) y = 1;
  let any = false;
  for (let i = 0; i < gp.buttons.length; i++) if (i !== 9 && b(i)) any = true;
  return { x, y, f: b(1) || b(7), dash: b(0) || b(5) || b(4) || b(6), tri: b(3), sq: b(2), start: b(9), any };
}
export function locPoll() {
  if (LOC.stage) {
    const L = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of L) {
      if (!gp || !gp.connected) continue;
      const q = padRead(gp.index),
        o = LOC.old[gp.index] || {};
      if (!LOC.pads.includes(gp.index)) {
        if (q.any && !o.any && LOC.pads.length < 4 - (LOC.kb ? 2 : 0)) LOC.pads.push(gp.index);
      } else if (q.start && !o.start) locStart();
      LOC.old[gp.index] = q;
    }
    return;
  }
  if (!S.coop || NET.on) return;
  LOC.dev.forEach((d, i) => {
    if (!d || d[0] !== 'p') return;
    const idx = +d.slice(1),
      q = padRead(idx);
    if (!q) {
      LOC.pin[i] = null;
      return;
    }
    const o = LOC.old[idx] || {};
    LOC.pin[i] = q;
    if (S.state === 'play' && !S.paused) {
      if (q.dash && !o.dash) asP(i, () => doDash());
      if (q.tri && !o.tri) asP(i, () => doShrink());
      if (q.sq && !o.sq && !reviveKey(i, 'w')) asP(i, () => doWhip());
      if (q.f && !o.f) reviveKey(i, 'f');
    }
    LOC.old[idx] = q;
  });
}
export function locKey(e) {
  const a = LOC.dev.indexOf('k1'),
    b = LOC.dev.indexOf('k2'),
    c = e.code;
  if (a >= 0) {
    if (c === 'ShiftLeft') asP(a, () => doDash());
    if (!e.repeat) {
      if (c === 'KeyQ') asP(a, () => doShrink());
      if (c === 'KeyE' && !reviveKey(a, 'w')) asP(a, () => doWhip());
      if (c === 'Space') reviveKey(a, 'f');
    }
  }
  if (b >= 0) {
    if (c === 'ShiftRight') asP(b, () => doDash());
    if (!e.repeat) {
      if (c === 'Comma') asP(b, () => doShrink());
      if (c === 'Period' && !reviveKey(b, 'w')) asP(b, () => doWhip());
      if (c === 'Enter' || c === 'NumpadEnter') reviveKey(b, 'f');
    }
  }
}
const LKB = { x: W / 2 - 300, y: 150, w: 600, h: 44 },
  LST = { x: W / 2 - 260, y: 590, w: 220, h: 60 },
  LCN = { x: W / 2 + 40, y: 590, w: 220, h: 60 },
  LROW = i => ({ x: W / 2 - 300, y: 215 + i * 78, w: 600, h: 64 });
export function locClick(e) {
  const [x, y] = cpos(e),
    inB = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (inB(MPB)) {
    LOC.map = LOC.map === 'k' ? 'm' : 'k';
    return;
  }
  if (inB(LCN)) LOC.stage = '';
  else if (inB(LST)) locStart();
  else if (inB(LKB)) locToggleKb();
  else for (let i = 1; i < 4; i++) if (inB(LROW(i))) askNick(null, i);
}
export function drawLoc() {
  if (!LOC.stage) return;
  const d = locDevs();
  S.COL = assignCols(d.map((_, i) => (i === 0 ? S.mSkin : null)));
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,.97)';
  ctx.fillRect(0, 0, W, S.H);
  txt('Místní hra – až 4 hráči', W / 2, 100, 50, '#ff9a2e', 0, 1);
  ctx.fillStyle = 'rgba(40,24,14,.9)';
  ctx.fillRect(LKB.x, LKB.y, LKB.w, LKB.h);
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(LKB.x, LKB.y, LKB.w, LKB.h);
  txt(
    'K – klávesnice (2 hráči): ' + (LOC.kb ? 'ZAPNUTO' : 'vypnuto'),
    W / 2,
    LKB.y + 30,
    24,
    LOC.kb ? '#9f9' : '#ffd9a0'
  );
  for (let i = 0; i < 4; i++) {
    const b = LROW(i),
      dv = d[i],
      a = i === 0 ? S.acct : PL[i].acct,
      nm = (a && a.nick) || 'Hráč ' + (i + 1);
    ctx.fillStyle = dv ? 'rgba(60,36,20,.95)' : 'rgba(25,15,10,.9)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = dv ? pcol(i) : '#444';
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    if (dv) {
      txt(i + 1 + '. ' + nm, b.x + 16, b.y + 28, 26, pcol(i), 'left', 1);
      txt(
        dv === 'k1'
          ? 'Klávesnice – WASD, mezerník, Shift/Q/E'
          : dv === 'k2'
            ? 'Klávesnice – šipky, Enter, pravý Shift / , / .'
            : 'Ovladač ' + (+dv.slice(1) + 1),
        b.x + 16,
        b.y + 54,
        19,
        '#ffd9a0',
        'left'
      );
      if (i > 0)
        txt(
          a && a.pin ? 'přihlášen' : 'host – klikni = přihlásit',
          b.x + b.w - 14,
          b.y + 54,
          17,
          '#9cf',
          'right'
        );
    } else txt(i + 1 + '. – stiskni libovolné tlačítko na ovladači –', W / 2, b.y + 40, 22, '#777');
  }
  if (d.length >= 2) {
    ctx.fillStyle = 'rgba(255,138,32,.92)';
    ctx.fillRect(LST.x, LST.y, LST.w, LST.h);
    ctx.strokeStyle = '#ffd23a';
    ctx.strokeRect(LST.x, LST.y, LST.w, LST.h);
    txt('Spustit (Enter)', LST.x + LST.w / 2, LST.y + 39, 26, '#1a0d05');
  } else txt('Potřeba aspoň 2 hráči', LST.x + LST.w / 2, LST.y + 39, 22, '#9cf');
  ctx.fillStyle = 'rgba(40,24,14,.9)';
  ctx.fillRect(LCN.x, LCN.y, LCN.w, LCN.h);
  ctx.strokeStyle = '#8a5a2a';
  ctx.strokeRect(LCN.x, LCN.y, LCN.w, LCN.h);
  txt('Zpět (Esc)', LCN.x + LCN.w / 2, LCN.y + 39, 26, '#ffd9a0');
  exMapBtn(LOC.map, true);
  txt('Start na ovladači = spustit', W / 2, S.H - 30, 18, '#888');
  ctx.restore();
}
