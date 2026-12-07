/* Prolog: jen při prvním kliknutí na Morii na mapě světa po spuštění hry. Hned se pustí démonický hlas
   (zvuky/hudba/prolog.mp3) a objeví se text; ke konci nahrávky text zmizí a jakmile hlas dozní, z černé
   se rozsvítí mapa Morie. Samotný level Moria má vlastní úvod (video uvod_morie). */
import { S } from '../zaklad/stav.js';
import { goTitle } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';
import { ac, snd } from '../zaklad/zvuk.js';

export const PROLOG_TEXT =
  'Khazad-dûm probudilo při těžbě mithrilu Balroga a jeho stín proměnil slavné trpasličí království v Morii.';
const HLASITOST = 0.66, // hlasitost nahrávky prologu
  TEXT_NAJEZD = 400, // ms, za jak dlouho se text objeví
  TEXT_ODJEZD = 500, // ms před koncem nahrávky, kdy text začne mizet
  BEZ_HLASU = 7000, // ms čtení, když nahrávka nehraje (ztlumeno / nenačteno)
  ROZSVICENI_MAPY = 1500; // ms rozsvícení mapy z černé

S.proSeen = false; // prolog už v tomto spuštění hry proběhl
S.proFaze = ''; // cteni
S.proT0 = 0; // začátek aktuální fáze (performance.now)
S.proVoice = null;
S.proDone = null;
S.mapFadeT = 0;
S.launched = false; // hráč už klikl na úvodní obrazovce

function faze(f) {
  S.proFaze = f;
  S.proT0 = performance.now();
}
/* spustí prolog a po něm otevře mapu přes `pak` (např. worldOpen) */
export function prologPredMapou(pak) {
  ac();
  S.proSeen = true;
  S.state = 'prolog';
  S.proDone = pak;
  S.proVoice = null;
  faze('cteni');
  pustHlas();
}
function pustHlas() {
  const o = snd.prolog;
  if (!o || !o.ok || S.muted) return;
  S.proVoice = o.a;
  try {
    o.a.currentTime = 0;
  } catch (x) {
    /* ještě nenačteno */
  }
  o.a.volume = HLASITOST; // náběh z ticha a doznění (0,1 s) jsou přímo v souboru prolog.mp3
  o.a.play().catch(() => {
    S.proVoice = null;
  });
}
function zastavHlas() {
  if (S.proVoice) S.proVoice.pause();
  S.proVoice = null;
}
/* přeskočení (klik / mezerník / Esc / ovladač): rovnou na mapu */
export function preskocProlog() {
  // pojistka: stejný klik / klávesa, které prolog spustily, ho nesmí hned přeskočit
  if (S.state === 'prolog' && performance.now() - S.proT0 > 400) konec();
}
function konec() {
  zastavHlas();
  S.proFaze = '';
  const pak = S.proDone;
  S.proDone = null;
  goTitle();
  if (pak) pak();
  S.mapFadeT = performance.now();
}
/* kolik ms zbývá do konce čtení (nahrávky, nebo náhradního času bez zvuku) */
function zbyva() {
  const v = S.proVoice;
  if (v && v.duration > 0) return v.ended ? 0 : (v.duration - v.currentTime) * 1000;
  return BEZ_HLASU - (performance.now() - S.proT0);
}
/* časování – volá se každý snímek: jakmile nahrávka dohraje, hned na mapu */
export function updateProlog() {
  if (S.state !== 'prolog') return;
  const v = S.proVoice;
  // nahrávka se nespustila (např. blokované přehrávání) → čtení bez zvuku
  if (v && v.paused && !v.ended && performance.now() - S.proT0 > 1500) S.proVoice = null;
  if (zbyva() <= 0) konec();
}
/* průhlednost textu prologu: rychle se objeví, před koncem nahrávky zmizí */
export function prologText() {
  const t = performance.now() - S.proT0;
  return Math.max(0, Math.min(1, t / TEXT_NAJEZD, zbyva() / TEXT_ODJEZD));
}
/* černé překrytí mapy při jejím rozsvícení po prologu */
export function drawMapFade() {
  if (!S.mapFadeT) return;
  const a = 1 - (performance.now() - S.mapFadeT) / ROZSVICENI_MAPY;
  if (a <= 0) {
    S.mapFadeT = 0;
    return;
  }
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')';
  ctx.fillRect(0, 0, W, S.H);
  ctx.restore();
}
