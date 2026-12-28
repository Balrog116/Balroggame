/* Jiskry od zásahů: pevný počet kousků, nic se za hry nevytváří. Létají, padají, od země se odrazí a kreslí se spolu se střelami (misto.js strely). */
import { nizka } from './vykon.js';

const POCET = 72,
  L = Array.from({ length: POCET }, () => ({ x: 0, y: -9, z: 0, dx: 0, dy: 0, dz: 0, r: 0, b: [0, 0, 0], vx: 0, vy: 0, vz: 0, t: 0, T: 1, z0: 0, barva: null }));
let dalsi = 0;
// n jisker z bodu; bokem = kam letí víc (−1 vlevo, 1 vpravo od Balroga)
export function jiskry(k, x, y, z, n, barva, bokem = 0, sila = 1) {
  if (nizka()) n = Math.ceil(n / 2);
  const u0 = Math.atan2(x - k.x, z - k.z) + bokem;
  for (let i = 0; i < n; i++) {
    const s = L[(dalsi = (dalsi + 1) % POCET)],
      u = u0 + (Math.random() - 0.5) * 2.4,
      v = (3 + Math.random() * 7) * sila;
    s.x = x;
    s.y = y + (Math.random() - 0.5) * 0.5;
    s.z = z;
    s.vx = Math.sin(u) * v;
    s.vz = Math.cos(u) * v;
    s.vy = (1 + Math.random() * 6) * sila;
    s.t = s.T = 0.25 + Math.random() * 0.4;
    s.z0 = 0.05 + Math.random() * 0.06;
    s.barva = barva;
  }
}
// posune jiskry a živé přidá do seznamu ke kreslení
export function jiskryKrok(dt, kam) {
  for (const s of L) {
    if (s.t <= 0) continue;
    s.t -= dt;
    s.vy -= 20 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    if (s.y < 0.05 && s.vy < 0) (s.y = 0.05), (s.vy *= -0.4), (s.vx *= 0.6), (s.vz *= 0.6);
    const q = Math.max(0, s.t / s.T);
    s.dx = -s.vx * 0.035;
    s.dy = -s.vy * 0.035;
    s.dz = -s.vz * 0.035;
    s.r = s.z0 * (0.4 + 0.6 * q);
    for (let i = 0; i < 3; i++) s.b[i] = s.barva[i] * q * 1.6;
    if (s.t > 0) kam.push(s);
  }
}
