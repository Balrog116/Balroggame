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
