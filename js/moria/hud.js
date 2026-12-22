/* Moria: HUD (životy, skóre, schopnosti) pro jednoho i více hráčů. */
import { S } from '../zaklad/stav.js';
import { drawBars } from './coop.js';
import { mult } from './hra.js';
import { ENDW, endF } from './prubeh.js';
import { BOSSW, wcfg } from './konfig.js';
import { fireTxt } from './kresleni.js';
import { txt } from '../zaklad/grafika.js';
import { eachAll, pcol } from '../zaklad/hraci.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { PV, pvHud } from '../zaklad/pv.js';

export function hud() {
  if (PV.on && !S.coop) return hudPv();
  if (PV.on) {
    // místní více hráčů na výšku: původní ukazatele do pruhu nad mapou
    ctx.save();
    ctx.translate(0, -S.oy);
    hudC();
    ctx.restore();
    return;
  }
  if (S.coop) hudC();
  else hud1();
}
// telefon na výšku: ukazatele v pruhu nad mapou
function hudPv() {
  const m = mult(),
    boss = S.wave === BOSSW,
    ENDm = S.wave === ENDW,
    t = wcfg(Math.min(S.wave, BOSSW - 1)).target,
    rows = [
      [
        { s: 'Skóre ' + Math.round(S.shownScore), col: '#fff' },
        { s: '♥'.repeat(Math.max(0, S.lives)) || '✖', col: '#f33' },
        { s: 'Rekord ' + Math.max(S.best, S.score), col: '#bbb' }
      ],
      [
        {
          s: boss
            ? 'Vlna ' + BOSSW + ' – Gandalf'
            : ENDm
              ? 'Nekonečný boj  ' + Math.floor(S.endT / 60000) + ':' + String(Math.floor(S.endT / 1000) % 60).padStart(2, '0')
              : 'Vlna ' + S.wave + '  (' + Math.min(S.kills, t) + '/' + t + ')',
          col: ENDm ? '#ff8a4a' : '#ffd9a0',
          bar: boss && S.g ? S.g.hp / S.g.max : ENDm ? Math.min(1, (endF() - 1) / 8) : Math.min(1, S.kills / t),
          barCol: boss ? '#8cf' : '#ff7a00'
        }
      ]
    ];
  if (S.combo > 0)
    rows.push([
      { s: 'Combo ' + S.combo + '   ×' + m, col: m > 1 ? '#ffd23a' : '#fff', bar: m >= 11 ? 1 : (S.combo % 5) / 5, barCol: '#ff9a2e' }
    ]);
  pvHud(rows);
}
const SBY = [0, 0, 0, 0];
function hudC() {
  const boss = S.wave === BOSSW,
    E = [];
  let tot = 0;
  eachAll(() => {
    tot += S.kS + S.kT + S.kK;
    E.push({
      i: S.curP,
      n: (S.acct && S.acct.nick) || 'Hráč ' + (S.curP + 1),
      sc: Math.round(S.shownScore),
      col: pcol(S.curP),
      out: S.out,
      m: mult()
    });
  });
  E.sort((a, b) => b.sc - a.sc || a.i - b.i);
  const F = 22,
    L = e => e.n + '  ' + e.sc + (e.m > 1 ? '  ×' + e.m : '');
  ctx.font = 'bold ' + F + 'px Georgia,serif';
  const lw = Math.max(ctx.measureText('Skóre').width, ...E.map(e => ctx.measureText(L(e)).width));
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.fillRect(6, 6, Math.ceil(lw) + 24, 38 + E.length * 26);
  txt('Skóre', 16, 32, F, '#fff', 'left', 1);
  E.forEach((e, k) => {
    const ty = 60 + k * 26;
    if (!SBY[e.i]) SBY[e.i] = ty;
    SBY[e.i] += (ty - SBY[e.i]) * 0.18;
    ctx.save();
    ctx.globalAlpha = e.out ? 0.5 : 1;
    txt(L(e), 16, SBY[e.i], F, e.col, 'left', 1);
    ctx.restore();
  });
  if (S.tfT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, (S.tfT / 70) * 0.5);
    ctx.fillStyle = '#ff8a20';
    ctx.fillRect(0, 0, W, S.H);
    ctx.globalAlpha = Math.min(1, S.tfT / 30);
    txt('SPOLEČNÝ OHEŇ!', W / 2, S.H / 2 - 40, 72, '#fff', 0, 1);
    ctx.restore();
    S.tfT--;
  }
  const t1 = boss ? 'Vlna ' + BOSSW + ' – Gandalf' : S.wave === ENDW ? 'Nekonečný boj' : 'Vlna ' + S.wave,
    t2 = 'Zabito: ' + tot;
  ctx.font = 'bold ' + F + 'px Georgia,serif';
  const rw = Math.ceil(Math.max(ctx.measureText(t1).width, ctx.measureText(t2).width)) + 20;
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.fillRect(W - rw, 50, rw, boss ? 84 : 62);
  txt(t1, W - 10, 76, F, '#ffd9a0', 'right', 1);
  txt(t2, W - 10, 102, F, '#ffd9a0', 'right', 1);
  {
    const R = 24,
      ix = W - 10 - R - 2,
      iy = 50 + (boss ? 84 : 62) + R + 10,
      pr = S.teamCD > 0 ? 1 - S.teamCD / 1800 : 1,
      rdy = S.teamCD <= 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath();
    ctx.arc(ix, iy, R + 5, 0, 6.2832);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.arc(ix, iy, R, 0, 6.2832);
    ctx.stroke();
    if (rdy) {
      ctx.shadowColor = '#ffb02e';
      ctx.shadowBlur = 10 + 6 * Math.sin(S.animT * 0.15);
    }
    ctx.strokeStyle = rdy ? '#ffd23a' : '#ff8a20';
    ctx.beginPath();
    ctx.arc(ix, iy, R, -Math.PI / 2, -Math.PI / 2 + 6.2832 * pr);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = rdy ? 1 : 0.45;
    ctx.font = '28px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔥', ix, iy + 10);
    ctx.restore();
  }
  if (boss && S.g) {
    const bw = rw - 20,
      bx = W - 10 - bw;
    ctx.fillStyle = '#0008';
    ctx.fillRect(bx, 138, bw, 8);
    ctx.fillStyle = '#8cf';
    ctx.fillRect(bx, 138, bw * Math.max(0, S.g.hp / S.g.max), 8);
  }
  eachAll(hudP);
}
function hudP() {
  const s = (S.curP & 1) === 1,
    by = S.H - 34 - (S.curP >> 1) * 24,
    hx = s ? W - 12 - 456 - 6 : 12 + 456 + 6;
  txt(
    S.out
      ? '✖' + (S.deadT > 0 && !S.gone ? ' ' + (S.deadT / 60).toFixed(1) + ' s' : '')
      : '♥'.repeat(Math.max(0, S.lives)),
    hx,
    by + 16,
    20,
    S.out ? '#6cf' : '#f33',
    s ? 'right' : 'left',
    1
  );
  if (S.out) return;
  drawBars();
}
function hud1() {
  if (S.combo > 0) {
    const m = mult(),
      pr = m >= 11 ? 1 : (S.combo % 5) / 5;
    if (m >= 11)
      fireTxt(
        'Combo ' + S.combo + '   ×' + m,
        16,
        86,
        30 + Math.max(0, S.comboPulse) * 0.7,
        1,
        S.animT,
        'left',
        true
      );
    else
      txt(
        'Combo ' + S.combo + '   ×' + m,
        16,
        84,
        26 + Math.max(0, S.comboPulse) * 0.7,
        m > 1 ? '#ffd23a' : '#fff',
        'left',
        1
      );
    ctx.fillStyle = '#0008';
    ctx.fillRect(16, 92, 170, 8);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(16, 92, 170 * pr, 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(0, 0, W, 50);
  txt('Skóre: ' + Math.round(S.shownScore), 16, 34, 26, '#fff', 'left');
  txt('♥'.repeat(S.lives), 190, 36, 28, '#f33', 'left');
  txt('Rekord: ' + Math.max(S.best, S.score), W - 130, 34, 22, '#bbb', 'right');
  const boss = S.wave === BOSSW,
    ENDm = S.wave === ENDW,
    t = wcfg(Math.min(S.wave, BOSSW - 1)).target;
  txt(
    boss
      ? 'Vlna ' + BOSSW + ' – Gandalf'
      : ENDm
        ? 'Nekonečný boj  ·  ' +
          Math.floor(S.endT / 60000) +
          ':' +
          String(Math.floor(S.endT / 1000) % 60).padStart(2, '0')
        : 'Vlna ' + S.wave + '  (' + Math.min(S.kills, t) + '/' + t + ')',
    W / 2,
    22,
    20,
    ENDm ? '#ff8a4a' : '#ffd9a0'
  );
  const bw = 260,
    bx = W / 2 - bw / 2;
  ctx.fillStyle = '#0008';
  ctx.fillRect(bx, 30, bw, 12);
  ctx.fillStyle = boss ? '#8cf' : '#ff7a00';
  ctx.fillRect(
    bx,
    30,
    bw * (boss && S.g ? S.g.hp / S.g.max : ENDm ? Math.min(1, (endF() - 1) / 8) : Math.min(1, S.kills / t)),
    12
  );
  if (!touch) drawBars();
}

// VR: kompaktní zvětšené ukazatele pro pruh nad mapou (vr.js → vrHud; pruh 1422 × 160)
export function hudVr() {
  const boss = S.wave === BOSSW,
    ENDm = S.wave === ENDW,
    t = wcfg(Math.min(S.wave, BOSSW - 1)).target,
    cx = W / 2;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(cx - 520, 6, 1040, 148);
  txt('Skóre: ' + Math.round(S.shownScore), cx - 30, 56, 50, '#fff', 'right', 1);
  txt('♥'.repeat(Math.max(0, S.lives)) || '✖', cx + 30, 58, 50, '#f33', 'left', 1);
  txt('Rekord: ' + Math.max(S.best, S.score), cx + 500, 50, 30, '#bbb', 'right', 1);
  txt(
    boss
      ? 'Vlna ' + BOSSW + ' – Gandalf'
      : ENDm
        ? 'Nekonečný boj  ·  ' + Math.floor(S.endT / 60000) + ':' + String(Math.floor(S.endT / 1000) % 60).padStart(2, '0')
        : 'Vlna ' + S.wave + '  (' + Math.min(S.kills, t) + '/' + t + ')',
    cx,
    112,
    34,
    ENDm ? '#ff8a4a' : '#ffd9a0',
    'center',
    1
  );
  const bw = 420,
    bx = cx - bw / 2,
    pr = boss && S.g ? S.g.hp / S.g.max : ENDm ? Math.min(1, (endF() - 1) / 8) : Math.min(1, S.kills / t);
  ctx.fillStyle = '#0008';
  ctx.fillRect(bx, 126, bw, 14);
  ctx.fillStyle = boss ? '#8cf' : '#ff7a00';
  ctx.fillRect(bx, 126, bw * pr, 14);
  if (S.combo > 0) {
    const m = mult();
    txt('Combo ' + S.combo + '  ×' + m, cx - 500, 112, 32, m > 1 ? '#ffd23a' : '#fff', 'left', 1);
  }
}
