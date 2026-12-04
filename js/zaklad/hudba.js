/* Hudba: výběr skladby podle situace ve hře a její přehrávání. */
import { S } from './stav.js';
import { EX } from '../khazad/svet.js';
import { BOSSW } from '../moria/konfig.js';
import { musOff, musVol } from './nastaveni.js';
import { ARP, BASS, playBuf, snd, stopSrc, tone } from './zvuk.js';

S.curM = null;
S.fpsV = 60;
function wantMusic() {
  return EX.on && S.state !== 'video'
    ? 'hudba_khazad'
    : S.state === 'title'
      ? 'hudba_menu'
      : S.state === 'play' || S.state === 'clear'
        ? S.wave === BOSSW
          ? 'hudba_boss'
          : 'hudba'
        : null;
}
function pickTrack() {
  const w = wantMusic();
  if (!w) return null;
  if (snd[w].ok) return w;
  if ((w === 'hudba_boss' || w === 'hudba_khazad') && snd.hudba.ok) return 'hudba';
  return null;
}
S.paused = false;
S.psel = 0;
S.pc = false;
setInterval(() => {
  if (S.paused) return;
  const use = pickTrack();
  if (use !== S.curM) {
    if (S.curM) {
      stopSrc();
      snd[S.curM].a.pause();
    }
    S.curM = use;
    if (use && !snd[use].buf) {
      const a = snd[use].a;
      a.currentTime = 0;
      a.loop = true;
      a.volume = musVol();
      if (!musOff()) a.play().catch(() => {});
    }
  } else if (use && !snd[use].buf) {
    const a = snd[use].a;
    a.volume = musVol();
    if (musOff() && !a.paused) a.pause();
    else if (!musOff() && a.paused) a.play().catch(() => {});
  }
  if (use && snd[use].buf) {
    if (musOff()) stopSrc();
    else if (!S.mSrc) S.mSrc = playBuf(snd[use].buf, musVol(), true);
  }
  if (!use && (S.state === 'play' || S.state === 'clear') && !musOff() && S.AC) {
    const b = BASS[S.mstep % 8];
    tone(b, 0.22, 'triangle', 0.06);
    if (S.mstep % 2) tone(ARP[(S.mstep >> 1) % 4] * (S.mstep % 16 > 7 ? 1.5 : 1), 0.18, 'sine', 0.025);
    S.mstep++;
  }
}, 240);
