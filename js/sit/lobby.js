/* Multiplayer: obrazovka online hry (hostování, tipy). */
import { S } from '../zaklad/stav.js';
import { MPB, TIPSK, exMapBtn } from '../khazad/hud.js';
import { NET, SLOTN, hostCols, hostStart, lobbyNames, netLeave, sendLobby } from './sit.js';
import { txt } from '../zaklad/grafika.js';
import { pcol } from '../zaklad/hraci.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';

const NCB = { x: W / 2 + 40, y: 590, w: 220, h: 60 },
  SCB = { x: W / 2 - 260, y: 590, w: 220, h: 60 };
export function netClick(e) {
  const [x, y] = cpos(e),
    inB = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (NET.host && NET.stage === 'wait' && inB(MPB)) {
    NET.map = NET.map === 'k' ? 'm' : 'k';
    sendLobby();
    return;
  }
  if (inB(NCB)) netLeave();
  else if (NET.host && inB(SCB)) hostStart();
}
const TIPS = [
  'Oživení: postav se na průhledného padlého kamaráda a použij oheň. Máš na to 5 sekund.',
  'Nepřátel je dvakrát víc než ve hře jednoho – kryjte si navzájem záda.',
  'Společný oheň: všichni živí dají oheň naráz – zmizí všichni nepřátelé (Gandalf ztratí život), pauza 30 s.',
  'Skok a zmenšení použij i na záchranu kamaráda, ne jen sám sebe.',
  'Skóre se počítá každému zvlášť, nahoře vlevo vidíš, kdo vede.'
];
function tipsBox(y) {
  txt('Tipy pro hru ve více lidech', W / 2, y, 26, '#ff9a2e', 0, 1);
  (NET.map === 'k' ? TIPSK : TIPS).forEach((t, i) => txt('• ' + t, W / 2, y + 36 + i * 30, 20, '#ffd9a0'));
}
export function drawNet() {
  const note = NET.note && NET.note.t > 0;
  if (!NET.stage && !note) return;
  if (NET.stage && NET.host) S.COL = hostCols();
  ctx.save();
  if (NET.stage) {
    ctx.fillStyle = 'rgba(6,3,2,.97)';
    ctx.fillRect(0, 0, W, S.H);
    const nm = NET.host ? lobbyNames() : NET.names;
    const list = () => {
      for (let i = 0; i < 4; i++) {
        const n = nm[i];
        txt(
          i + 1 + '. ' + (n ? n : '– volné místo –') + (n ? '   ' + SLOTN[S.COL[i]] : ''),
          W / 2,
          445 + i * 36,
          26,
          n ? pcol(i) : '#666'
        );
      }
    };
    if (NET.host) {
      txt('Hostování online – až 4 hráči', W / 2, 100, 48, '#ff9a2e', 0, 1);
      if (!NET.ready) txt('Připojuji k serveru…', W / 2, 330, 32, '#ffd9a0');
      else {
        txt(
          'Kamarádi zvolí „Více hráčů“ → „Připojit se“ a uvidí tvou hru v seznamu.',
          W / 2,
          160,
          24,
          '#fff'
        );
        tipsBox(200);
        txt('Hráči:', W / 2, 415, 24, '#9cf');
        list();
        if (NET.peers.length) {
          ctx.fillStyle = 'rgba(255,138,32,.92)';
          ctx.fillRect(SCB.x, SCB.y, SCB.w, SCB.h);
          ctx.strokeStyle = '#ffd23a';
          ctx.lineWidth = 2;
          ctx.strokeRect(SCB.x, SCB.y, SCB.w, SCB.h);
          txt('Spustit (Enter)', W / 2 - 150, SCB.y + 39, 26, '#1a0d05');
        } else
          txt(
            'Čekám na připojení' + '.'.repeat(1 + (Math.floor(S.animT / 20) % 3)),
            W / 2 - 150,
            SCB.y + 39,
            24,
            '#9cf'
          );
        exMapBtn(NET.map, true);
      }
    } else {
      txt('Připojování ke hře', W / 2, 120, 52, '#ff9a2e', 0, 1);
      if (NET.joined) {
        txt('Připojeno – čekám, až hostitel spustí hru…', W / 2, 170, 28, '#ffd9a0');
        tipsBox(210);
        txt('Hráči:', W / 2, 415, 24, '#9cf');
        list();
        exMapBtn(NET.map, false);
      } else txt('Hledám hru ' + NET.code + '…', W / 2, 330, 32, '#ffd9a0');
    }
    ctx.fillStyle = 'rgba(40,24,14,.9)';
    ctx.fillRect(NCB.x, NCB.y, NCB.w, NCB.h);
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(NCB.x, NCB.y, NCB.w, NCB.h);
    txt('Zrušit (Esc)', NCB.x + NCB.w / 2, NCB.y + 39, 26, '#ffd9a0');
  }
  if (note) {
    ctx.globalAlpha = Math.min(1, NET.note.t / 30);
    ctx.fillStyle = 'rgba(0,0,0,.75)';
    ctx.fillRect(W / 2 - 380, S.H - 150, 760, 50);
    txt(NET.note.s, W / 2, S.H - 116, 26, '#ffd23a');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
