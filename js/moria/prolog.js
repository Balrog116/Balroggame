/* Prolog: při prvním „Hrát“ po spuštění hry. Obrazovka se pomalu rozední, démonický hlas přečte
   větu (zvuky/hudba/prolog.mp3), pak se pomalu ztmaví a z černé se plynule rozsvítí mapa Středozemě. */
import { S } from '../zaklad/stav.js';
import { goTitle } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';
import { ac, snd } from '../zaklad/zvuk.js';

export const PROLOG_TEXT =
  'Khazad-dûm probudilo při těžbě mithrilu Balroga a jeho stín proměnil slavné trpasličí království v Morii.';
const SVITANI = 2000, // ms rozednění
  PRED_HLASEM = 400, // ms po rozednění, než začne hlas
  BEZ_HLASU = 7000, // ms čtení, když nahrávka nehraje (ztlumeno / nenačteno)
  PO_HLASU = 900, // ms ticha po dočtení
  STMIVANI = 1800, // ms ztmavnutí
  ROZSVICENI_MAPY = 1500; // ms rozsvícení mapy z černé

S.proSeen = false; // prolog už v tomto spuštění hry proběhl
S.proFaze = ''; // svitani | cteni | stmivani
S.proT0 = 0; // začátek aktuální fáze (performance.now)
S.proVoice = null;
S.proDone = null;
S.mapFadeT = 0;
S.proKonecT = 0;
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
  faze('svitani');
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
  o.a.volume = 1;
  o.a.play().catch(() => {
    S.proVoice = null;
  });
}
function zastavHlas() {
  if (S.proVoice) S.proVoice.pause();
  S.proVoice = null;
}
/* přeskočení (klik / mezerník / Esc / ovladač): rovnou ztmavnout */
export function preskocProlog() {
  if (S.state !== 'prolog' || S.proFaze === 'stmivani') return;
  zastavHlas();
  faze('stmivani');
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
/* časování fází – volá se každý snímek */
export function updateProlog() {
  if (S.state !== 'prolog') return;
  const t = performance.now() - S.proT0;
  if (S.proFaze === 'svitani' && t >= SVITANI + PRED_HLASEM) {
    faze('cteni');
    pustHlas();
  } else if (S.proFaze === 'cteni') {
    const v = S.proVoice,
      hotovo = v ? v.ended || (v.paused && t > 1500) : t > BEZ_HLASU;
    if (hotovo) {
      if (!S.proKonecT) S.proKonecT = performance.now();
      if (performance.now() - S.proKonecT > PO_HLASU) {
        S.proKonecT = 0;
        zastavHlas();
        faze('stmivani');
      }
    }
  } else if (S.proFaze === 'stmivani' && t >= STMIVANI) konec();
}
/* tma přes prolog: 1 = černá, 0 = plně vidět */
export function prologTma() {
  const t = performance.now() - S.proT0;
  if (S.proFaze === 'svitani') return Math.max(0, 1 - t / SVITANI);
  if (S.proFaze === 'stmivani') return Math.min(1, t / STMIVANI);
  return 0;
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
