/* Drobné matematické a kolizní pomocné funkce. */

export const rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hb = (o, s) => ({
  x: o.x + (o.w * (1 - s)) / 2,
  y: o.y + (o.h * (1 - s)) / 2,
  w: o.w * s,
  h: o.h * s
});
export const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const cx = o => o.x + o.w / 2,
  cy = o => o.y + o.h / 2;

// Chyba, kterou hra přečká (zvuk, vibrace, úložiště, síť …): vypíše varování do konzole místo tichého zahození.
// Stejné hlášení ze stejného místa jen jednou, aby chyba opakovaná každý snímek konzoli nezahltila.
const varovano = new Set();
export function varuj(kde, e) {
  const k = kde + ': ' + ((e && e.message) || e);
  if (varovano.has(k)) return;
  varovano.add(k);
  console.warn('[' + kde + ']', e);
}
