/* Pauza a její menu. */
import { S } from './stav.js';
import { exClose } from '../khazad/khazad.js';
import { EX } from '../khazad/svet.js';
import { saveBest } from '../moria/hra.js';
import { NET } from '../sit/sit.js';
import { openBoard, submitScore } from '../ucet/zebricek.js';
import { txt } from './grafika.js';
import { eachAll } from './hraci.js';
import { goTitle } from './menu.js';
import { toggleFS } from './obrazovka.js';
import { W, ctx, cv, touch } from './platno.js';
import { vid } from './video.js';
import { setMute, snd } from './zvuk.js';
import { varuj } from './util.js';

const PZPET = () =>
  EX.on
    ? S.pc
      ? 'Opravdu? Potvrď'
      : 'Zpět do menu'
    : S.pc
      ? 'Opravdu? Potvrď (skóre se uloží)'
      : 'Zpět do menu';
// v pauze je navíc přímo žebříček tohoto kola – Moria nebo Khazad-dûm (před „Zpět…“)
export const pItems = () => [
  () => 'Pokračovat',
  () => 'Zvuk: ' + (S.muted ? 'vypnutý' : 'zapnutý'),
  () => 'Celá obrazovka: ' + (document.body.classList.contains('fs') ? 'zapnutá' : 'vypnutá'),
  () => 'Žebříček ' + (EX.on ? 'Khazad-dûm' : 'Moria'),
  PZPET
];
export function setPause(on) {
  if (NET.on) return;
  if (on === S.paused) return;
  if (on && S.state !== 'play' && !EX.on) return;
  S.paused = on;
  S.psel = 0;
  S.pc = false;
  document.body.classList.toggle('paused', on);
  if (on) {
    if (S.AC && S.AC.state === 'running') S.AC.suspend().catch(() => {});
    if (S.curM && !snd[S.curM].buf) snd[S.curM].a.pause();
    if (S.proVoice) S.proVoice.pause();
  } else {
    if (S.AC) S.AC.resume().catch(() => {});
    S.down = false;
    S.target = null;
    S.fireHeld = false;
  }
}
export function pauseAct(i) {
  const zpet = pItems().length - 1;
  if (i !== zpet) S.pc = false;
  if (i === 3) {
    openBoard(EX.on ? 'khazad' : 'moria');
    return;
  }
  if (i === 0) setPause(false);
  else if (i === 1) {
    setMute(!S.muted);
    if (vid) vid.muted = S.muted;
  } else if (i === 2) toggleFS();
  else if (!S.pc) S.pc = true;
  else if (EX.on) {
    S.pc = false;
    setPause(false);
    exClose();
    // ukončení kola z pauzy → menu Hra (Levely, Mapa, …), ne mapa světa
    goTitle();
    S.menuSub = 1;
  } else {
    S.pc = false;
    setPause(false);
    try {
      eachAll(() => {
        if (!S.subd && S.score > 0) {
          saveBest();
          S.subd = true;
          submitScore(false);
        }
      });
    } catch (e) {
      varuj('zaklad/pauza', e);
    }
    S.flame = null;
    S.fireHeld = false;
    goTitle();
  }
}
const PBOX = i => ({ x: W / 2 - 230, y: 268 + i * 76, w: 460, h: 60 });
export function drawMenuBtn() {
  if ((S.state === 'over' || S.state === 'win') && !S.boardOpen) {
    ctx.save();
    ctx.fillStyle = 'rgba(40,24,14,.9)';
    ctx.fillRect(20, S.H - 80, 180, 50);
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, S.H - 80, 180, 50);
    txt('Menu', 110, S.H - 46, 26, '#ffd9a0');
    ctx.restore();
  }
}
export function drawPause() {
  if (!S.paused) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,.72)';
  ctx.fillRect(0, 0, W, S.H);
  txt('Pozastaveno', W / 2, 230, 60, '#ff9a2e', 0, 1);
  pItems().forEach((f, i) => {
    const b = PBOX(i),
      s = i === S.psel;
    ctx.fillStyle = s ? 'rgba(255,138,32,.9)' : 'rgba(40,24,14,.9)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = s ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    txt(f(), W / 2, b.y + b.h / 2 + 10, 30, s ? '#1a0d05' : '#ffd9a0');
  });
  txt(
    touch ? 'Ťukni na volbu' : 'Esc / P = pokračovat   ↑↓ + Enter = výběr',
    W / 2,
    268 + pItems().length * 76 + 18,
    22,
    '#bbb'
  );
  ctx.restore();
}
export function pauseClick(e) {
  const r = cv.getBoundingClientRect(),
    x = ((e.clientX - r.left) * W) / r.width,
    y = ((e.clientY - r.top) * S.H) / r.height;
  for (let i = 0; i < pItems().length; i++) {
    const b = PBOX(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      S.psel = i;
      pauseAct(i);
      return;
    }
  }
}
document.getElementById('pause').onclick = e => {
  e.stopPropagation();
  e.currentTarget.blur();
  setPause(true);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (S.state === 'play' || (EX.on && !EX.dead && !EX.win))) setPause(true);
});
