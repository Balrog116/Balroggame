/* Khazad-dûm: HUD týmu a tlačítko mapy. */
import { exName, exPl } from './hraci.js';
import { EX } from './svet.js';
import { txt } from '../zaklad/grafika.js';
import { pcol } from '../zaklad/hraci.js';
import { W, ctx } from '../zaklad/platno.js';

export function exTeamHud(LM) {
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i),
      y = LM ? 34 + i * 32 : 132 + i * 26,
      m = Math.min(11, 1 + Math.floor((p.cb | 0) / 5));
    txt(
      exName(i) +
        '   ' +
        (p.out
          ? p.gone
            ? 'mimo hru'
            : 'padl  ' + (p.deadT / 60).toFixed(1) + ' s'
          : '♥'.repeat(Math.max(0, Math.min(5, p.hp)))) +
        '   ' +
        (p.pts | 0) +
        (m > 1 ? '   ×' + m : ''),
      16,
      y,
      LM ? 22 : 18,
      pcol(i),
      'left',
      1
    );
  }
}
export const EXSTN = ['walk', 'mine', 'alert', 'wind', 'strike', 'xchg'],
  MPB = { x: W / 2 - 260, y: 672, w: 520, h: 46 },
  mapNm = m => (m === 'k' ? 'Khazad-dûm' : 'Moria');
export const TIPSK = [
  'Khazad-dûm: trpaslíci jdou vždy po nejbližším Balrogovi – rozdělte se po mapě.',
  'Kdo padne, vrátí se po skončení vlny se 3 životy.',
  'Hra končí, když padnou všichni nebo trpaslíci vytěží mithril.',
  'Každý hráč má svou kameru, svoje combo i svoje skóre.',
  'Skóre každého hráče se zapíše do žebříčku Khazad-dûm.'
];
export function exMapBtn(m, act) {
  const b = MPB;
  ctx.fillStyle = 'rgba(40,24,14,.92)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = act ? '#ffd23a' : '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  txt(
    'Mapa: ' + mapNm(m) + (act ? '     (M / klik = změnit)' : ''),
    W / 2,
    b.y + 31,
    24,
    m === 'k' ? '#9cf' : '#ffd9a0'
  );
}
