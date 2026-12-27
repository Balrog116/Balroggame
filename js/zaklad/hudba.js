/* Hudba: výběr skladby podle situace ve hře a její přehrávání. */
import { S } from './stav.js';
import { EX } from '../khazad/svet.js';
import { BOSSW } from '../moria/konfig.js';
import { musOff, musVol } from './nastaveni.js';
import { ARP, BASS, nactiZvuk, playBuf, snd, stopSrc, tone } from './zvuk.js';

S.curM = null;
// hudba v menu (Lothlórien) hraje na poloviční hlasitost oproti nastavení hudby
// při videu ve městě (vyslání výpravy) se hudba ztiší, ať je slyšet zvuk videa
const trackVol = u =>
  musVol() * (u === 'hudba_menu' ? 0.5 : u === 'hudba_mesto' ? 0.7 : 1) * (S.mestoVideo ? 0.15 : 1);
S.fpsV = 60;
function wantMusic() {
  if (S.balrog3d) return 'hudba_balrog3d';
  if (S.ereborOpen) return 'hudba_erebor'; // Erebor (zatím jen účet TEST)
  if (S.mestoOpen || S.mestoInv) return 'hudba_mesto'; // město (Stíny Středozemě): Lineage II – Giran; i v Inventáři otevřeném z města
  return EX.on && S.state !== 'video'
    ? 'hudba_khazad'
    : S.state === 'title' && S.launched
      ? 'hudba_menu' // Lothlórien: po prokliknutí úvodu hraje ve smyčce, dokud hráč nevybere úroveň
      : S.state === 'play' || S.state === 'clear'
        ? S.wave === BOSSW
          ? 'hudba_boss'
          : 'hudba'
        : null;
}
function pickTrack() {
  // stáhnout hudbu dopředu: Khazad-dûm už při výběru na mapě (stahuje se během úvodního videa),
  // souboj s Gandalfem dvě vlny předem
  if (S.exPend) nactiZvuk('hudba_khazad');
  if ((S.state === 'play' || S.state === 'clear') && S.wave >= BOSSW - 2) nactiZvuk('hudba_boss');
  const w = wantMusic();
  if (!w) return null;
  nactiZvuk(w);
  if (w !== 'hudba' && w !== 'hudba_erebor' && w !== 'hudba_mesto' && w !== 'hudba_balrog3d') nactiZvuk('hudba');
  if (snd[w].ok) return w;
  if ((w === 'hudba_boss' || w === 'hudba_khazad') && snd.hudba.ok) return 'hudba';
  return null;
}
S.paused = false;
S.psel = 0;
S.pc = false;
// hra na pozadí (minimalizovaná, přepnutá aplikace, zamčený telefon): zvuk nehraje a neplýtvá baterií
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (S.AC && S.AC.state === 'running') S.AC.suspend().catch(() => {});
    if (S.curM && !snd[S.curM].buf) snd[S.curM].a.pause();
  } else if (S.AC) S.AC.resume().catch(() => {}); // přehrávač skladby se obnoví níže (interval)
});
setInterval(() => {
  if (document.hidden) return; // v pauze hudba hraje dál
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
      a.volume = trackVol(use);
      if (!musOff()) a.play().catch(() => {});
    }
  } else if (use && !snd[use].buf) {
    const a = snd[use].a;
    a.volume = trackVol(use);
    if (musOff() && !a.paused) a.pause();
    else if (!musOff() && a.paused) a.play().catch(() => {});
  }
  if (use && snd[use].buf) {
    // skladba se právě dodekódovala, zatímco hrála přes přehrávač – přehrávač vypnout, ať nehraje dvakrát
    if (!snd[use].a.paused) snd[use].a.pause();
    if (musOff()) stopSrc();
    else if (!S.mSrc) S.mSrc = playBuf(snd[use].buf, trackVol(use), true);
    else if (S.mSrc._gn) S.mSrc._gn.gain.value = trackVol(use);
    if (S.mSrc && use === 'hudba_balrog3d') S.mSrc.playbackRate.value = S.hudbaTempo || 1; // poslední vlna žene rychleji
  }
  if (!use && (S.state === 'play' || S.state === 'clear') && !musOff() && S.AC) {
    const b = BASS[S.mstep % 8];
    tone(b, 0.22, 'triangle', 0.06);
    if (S.mstep % 2) tone(ARP[(S.mstep >> 1) % 4] * (S.mstep % 16 > 7 ? 1.5 : 1), 0.18, 'sine', 0.025);
    S.mstep++;
  }
}, 240);
