/* Jak bossové kouzlí: boss si vybírá z T.kouzla (druhy.js), co umí, je v kouzla.js, zbroj a slabiny v povahy.js; v půlce životů zesílí.
   Nebezpečí na zemi (b.hrozby) se nejdřív ukáže jako plnící se kruh, prstenec (b.prstence) jde přeskočit, střely (b.strely) uhnout.
   Strefování a zranění drží hrozbyKrok a strelyKrok, volá je boj.js. */
import { KOUZLA } from './kouzla.js';
import { povahaKrok } from './povahy.js';
import { KOUZLIT } from './utoky.js';
import { G, zranBalroga } from './souboj.js';
import { zvuk } from './zvuky.js';

export const nah = (a, b) => a + Math.random() * (b - a);
export const OHEN = [1, 0.36, 0.06],
  VODA = [0.12, 0.5, 0.75],
  FIALOVA = [0.55, 0.2, 0.9],
  SVETLO = [0.75, 0.85, 1],
  LED = [0.35, 0.75, 1],
  RUNA = [0.45, 0.8, 1.2],
  ZELENA = [0.35, 1, 0.25],
  JED = [0.55, 0.9, 0.12],
  ZLATA = [1, 0.75, 0.25],
  HNEDA = [0.55, 0.38, 0.2];

export const sila = k => 1 + 0.2 * (k.boj.kolo - 1);
export function strel(b, o) {
  if (b.strely.length < 130) b.strely.push({ t: 0, zivot: 3, r: 0.3, dmg: 80, b: OHEN, smouha: 0.06, tiha: 0, ...o });
}
// střela z místa e (výška vys) na Balroga; odchylka = úhel do strany
export function strelNa(k, e, { v = 18, vys = e.T.vys * 0.72, uhel = 0, vpred = 0.8, ...o } = {}) {
  const u = Math.atan2(k.x - e.x, k.z - e.z) + uhel,
    x = e.x + Math.sin(u) * (vpred + e.T.tl),
    z = e.z + Math.cos(u) * (vpred + e.T.tl),
    d = Math.max(2, Math.hypot(k.x - x, k.z - z)),
    t = d / v,
    tiha = o.tiha || 0;
  strel(k.boj, { x, y: e.y + vys, z, vx: Math.sin(u) * v, vy: (k.y + 2 - e.y - vys) / t + (tiha * t) / 2, vz: Math.cos(u) * v, ...o });
}
export const hrozbaNa = (b, x, z, r, T, dmg, o = {}) => b.hrozby.push({ x, z, r, t: -(o.za || 0), T, dmg, b: [1, 0.1, 0.03], ...o });
export const vMistnosti = (k, x, z) => k.boj.jeUvnitr(x, z);
// n míst kolem Balroga; první přímo pod ním
export function kolem(k, n, rozptyl, f) {
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 6.283,
      r = i ? nah(2.5, rozptyl) : 0,
      x = k.x + k.vx * 0.5 + Math.sin(u) * r,
      z = k.z + k.vz * 0.5 + Math.cos(u) * r;
    if (!i || vMistnosti(k, x, z)) f(x, z, i);
  }
}
export const vejir = (k, e, n, sirka, o) => {
  for (let i = 0; i < n; i++) strelNa(k, e, { ...o, uhel: n > 1 ? (i / (n - 1) - 0.5) * sirka : 0 });
};
export const prstenec = (k, e, o = {}) => k.boj.prstence.push({ x: e.x, z: e.z, r: 1 + e.T.tl, v: 11, max: 24, dmg: 190, dal: false, b: OHEN, ...o });

// odkud drak chrlí
export function tlama(e) {
  const [vpred, vys] = e.T.usta || [1, e.T.vys * 0.7];
  return { vpred, vys: vys + e.y };
}
// zmizí v kouři a objeví se Balrogovi za zády
export function preskoc(k, e, dal) {
  const b = k.boj;
  b.oblaky.push({ x: e.x, z: e.z, t: 0 });
  for (const o of [Math.PI, 2.2, -2.2, 0]) {
    const u = k.uhel + o,
      x = k.x + Math.sin(u) * (dal + e.T.tl),
      z = k.z + Math.cos(u) * (dal + e.T.tl);
    if (!vMistnosti(k, x, z)) continue;
    e.x = x;
    e.z = z;
    e.uhel = Math.atan2(k.x - x, k.z - z);
    b.oblaky.push({ x, z, t: 0 });
    break;
  }
  e.cd = 0.25;
  zvuk('obmotani', { ...e, vyska: 0.6 });
}

// vybere a vede kouzlo; vrací true, když boss právě dělá něco, při čem se sám nehýbe
export function bossKrok(k, e, d, dt, videt) {
  const b = k.boj,
    zlost = e.hp < e.hpMax / 2;
  if (e.T.boss) povahaKrok(k, e, dt, d);
  if (zlost && !e.zesilil && e.T.boss) {
    e.zesilil = true;
    b.hlaska(k, e, 'Zuří!');
    zvuk('skret_rev', { ...e, vyska: e.T.hlas * 0.9, sila: 2.5 });
    k.otres = Math.max(k.otres, 0.6);
  }
  if (e.let) {
    // výpad nebo skok na místo, kde Balrog stál
    const l = e.let;
    l.t = Math.min(l.T, l.t + dt);
    const u = l.t / l.T,
      dx = l.kx - l.x,
      dz = l.kz - l.z,
      D = Math.hypot(dx, dz) || 1,
      kus = l.presne ? 1 : l.vys ? Math.max(0, D - 1) / D : (D + 2.5) / D;
    e.x = l.x + dx * u * kus;
    e.z = l.z + dz * u * kus;
    e.y = (l.vys || 0) * 4 * u * (1 - u);
    e.uhel = Math.atan2(dx, dz);
    if (l.dmg && d < 2.6 + e.T.tl && k.y < 2) {
      zranBalroga(l.dmg * sila(k), k.bTelo);
      l.dmg = 0;
    }
    if (l.prubeh) l.prubeh(k, e, dt);
    if (u >= 1) {
      e.y = 0;
      e.let = null;
      if (l.konec) l.konec(k, e);
    }
    return true;
  }
  if (e.vzduch) return nalet(k, e, dt, zlost);
  for (const j in e.kouzla) e.kouzla[j] -= dt;
  const K = e.kouzli;
  if (K) {
    const P = KOUZLIT[K.poza];
    if (P.trva && e.utok > P.trva[0] && e.utok < P.trva[1] && K.prubeh) K.prubeh(k, e, dt);
    if (!e.vypustil && e.utok >= P.vypust) {
      e.vypustil = true;
      if (K.udelej) K.udelej(k, e, zlost);
      zvuk(K.prubeh ? 'ohen' : 'vlna_ohne', { ...e, vyska: K.prubeh ? 0.7 : 1.25, sila: 1 });
    }
    if (e.utok < 0) e.kouzli = null;
    return false;
  }
  if (e.utok >= 0 || e.stun > 0 || G.konec || (e.kouzliCd -= dt) > 0 || !videt) return false;
  const L = e.T.kouzla.filter(j => e.kouzla[j] <= 0 && d >= KOUZLA[j].dosah[0] && d - e.T.tl <= KOUZLA[j].dosah[1]);
  if (!L.length) return false;
  const j = L[Math.floor(Math.random() * L.length)],
    q = KOUZLA[j];
  e.kouzla[j] = q.cd * (zlost ? 0.72 : 1) * nah(0.85, 1.2);
  e.kouzliCd = (e.T.boss ? (zlost ? 1.5 : 2.4) : 4) * nah(0.8, 1.2);
  e.kouzli = q;
  e.vypustil = false;
  const P = KOUZLIT[q.poza];
  e.druhUtoku = q.rychle ? RYCHLE[q.poza] : P;
  e.utok = e.ran = e.svihu = 0;
  if (q.hlaska) b.hlaska(k, e, q.hlaska);
  zvuk('skret_rev', { ...e, vyska: e.T.hlas, sila: 1.6 });
  return false;
}
const RYCHLE = Object.fromEntries(Object.entries(KOUZLIT).map(([j, P]) => [j, { ...P, cas: P.cas * 0.62 }]));
export const novaKouzla = T => Object.fromEntries((T.kouzla || []).map((j, i) => [j, 1.5 + i * 2]));

// přelet: vznese se, třikrát proletí nad Balrogem a pálí zem pod sebou, pak dosedne
function nalet(k, e, dt, zlost) {
  const v = e.vzduch,
    b = k.boj;
  v.t += dt;
  const VZLET = 1.2,
    PRULET = 1.9,
    prujezdu = zlost ? 3 : 2,
    konec = VZLET + PRULET * prujezdu;
  if (v.t < VZLET) {
    e.y = 7 * Math.pow(v.t / VZLET, 1.5);
    e.uhel += Math.atan2(Math.sin(v.u - e.uhel), Math.cos(v.u - e.uhel)) * Math.min(1, dt * 3);
  } else if (v.t < konec) {
    const i = Math.floor((v.t - VZLET) / PRULET);
    if (v.i !== i) {
      v.i = i;
      v.u = Math.atan2(k.x - e.x, k.z - e.z);
      v.kx = k.x + Math.sin(v.u) * 13;
      v.kz = k.z + Math.cos(v.u) * 13;
      v.x = e.x;
      v.z = e.z;
      for (let j = 0; j < 9; j++) {
        const s = 1 - j / 5.5,
          x = k.x + Math.sin(v.u) * s * 11,
          z = k.z + Math.cos(v.u) * s * 11;
        if (vMistnosti(k, x, z)) hrozbaNa(b, x, z, 2.9, 0.55 + (8 - j) * 0.1, 190, { b: e.T.id === 'smak' ? OHEN : ZELENA, blesk: true, ohen: e.T.id === 'smak' });
      }
      zvuk('kridla', { ...e, vyska: 0.55, sila: 2.5 });
    }
    const u = Math.min(1, ((v.t - VZLET) / PRULET - i) * 1.25),
      s = u * u * (3 - 2 * u);
    e.x = v.x + (v.kx - v.x) * s;
    e.z = v.z + (v.kz - v.z) * s;
    e.y = 6.2 - 2 * Math.sin(Math.PI * u);
    e.uhel += Math.atan2(Math.sin(v.u - e.uhel), Math.cos(v.u - e.uhel)) * Math.min(1, dt * 5);
  } else {
    e.y = Math.max(0, e.y - dt * 7);
    if (e.y <= 0) {
      // dosedne a chvíli vydechuje: šance na ránu

      e.vzduch = null;
      hrozbaNa(b, e.x, e.z, 7.5, 0.05, 240, { otres: true });
    }
  }
  return true;
}

export function hrozbyKrok(k, dt) {
  const b = k.boj;
  b.hrozby = b.hrozby.filter(h => {
    // jde za Balrogem, dokud se neukáže
    if (h.sleduj && h.t < 0) {
      h.x = k.x + k.vx * 0.25;
      h.z = k.z + k.vz * 0.25;
    }
    if ((h.t += dt) < h.T) return true;
    if (h.klam) return false; // jen strašilo
    if (h.pak) h.pak(k, h);
    if (Math.hypot(k.x - h.x, k.z - h.z) < h.r + 0.4 && k.y < 1.3) {
      const zije = G.nezr <= 0;
      if (h.dmg) zranBalroga(h.dmg * sila(k), k.bTelo);
      if (h.trefi && zije) h.trefi(k, h);
      if (h.zpomal) k.zpomalen = Math.max(k.zpomalen, h.zpomal);
    }
    if (h.blesk) for (let i = 0; i < 3; i++) strel(b, { x: h.x + nah(-0.3, 0.3), y: 0.4 + i * 2.6, z: h.z + nah(-0.3, 0.3), vx: 0, vy: -0.01, vz: 0, dy: -3, r: 0.75 - i * 0.12, dmg: 0, b: h.b, zivot: 0.28 });
    if (h.ohen && b.pozary.length < 30) b.pozary.push({ x: h.x, z: h.z, r: 0.9, t: 3.5 });
    if (h.otres) {
      k.otres = Math.max(k.otres, 0.7);
      zvuk('dopad', { ...h, vyska: 0.6, sila: 1.6 });
      k.vlna = { x: h.x, z: h.z, r: 0.5, v: 0, dosah: h.r };
    } else zvuk('zasah', { ...h, vyska: 0.7, sila: 0.8 });
    return false;
  });
  b.prstence = b.prstence.filter(p => {
    p.r += p.v * dt;
    const d = Math.hypot(k.x - p.x, k.z - p.z);
    if (!p.dal && p.r > 0 && Math.abs(d - p.r) < 0.9 && k.y < 0.9) {
      p.dal = true;
      if (p.trefi && G.nezr <= 0) p.trefi(k);
      zranBalroga(p.dmg * sila(k), k.bTelo);
    }
    return p.r < p.max;
  });
  for (const o of b.oblaky) o.t += dt;
  b.oblaky = b.oblaky.filter(o => o.t < 0.6);
  b.pozary = b.pozary.filter(o => (o.t -= dt) > 0);
}
export function strelyKrok(k, dt) {
  const b = k.boj;
  b.strely = b.strely.filter(s => {
    if (s.za > 0) return (s.za -= dt), true;
    s.t += dt;
    s.vy -= s.tiha * dt;
    // sekera se vrací k tomu, kdo ji hodil
    if (s.zpet && s.t > s.obrat) {
      const dx = s.zpet.x - s.x,
        dz = s.zpet.z - s.z,
        l = Math.hypot(dx, dz) || 1,
        v = s.v0;
      s.vx += ((dx / l) * v - s.vx) * Math.min(1, dt * 5);
      s.vz += ((dz / l) * v - s.vz) * Math.min(1, dt * 5);
      if (l < 1.6) return false;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    if (s.smouha) [s.dx, s.dy, s.dz] = s.vx || s.vz || s.vy < -1 ? [s.vx * s.smouha, s.vy * s.smouha, s.vz * s.smouha] : [0, s.dy || 0, 0];
    if (s.dmg) {
      const vy = s.y - k.y;
      if (vy > -0.6 && vy < 4.6 + s.r && Math.hypot(s.x - k.x, s.z - k.z) < 0.85 + s.r) {
        if (s.trefi && G.nezr <= 0) s.trefi(k);
        zranBalroga(s.dmg * sila(k), k.bTelo);
        return false;
      }
    }
    if (s.vlni !== undefined) s.y += Math.sin(s.t * 9 + s.vlni) * dt * 4;
    if (s.y < 0.05 && (s.dmg || s.poDopadu)) {
      if (s.poDopadu) s.poDopadu(s);
      if (s.dopad) hrozbaNa(b, s.x, s.z, s.dopad, 0.02, s.dmg * 0.7, { otres: true });
      if (s.ohen && b.pozary.length < 30) b.pozary.push({ x: s.x, z: s.z, r: 0.8, t: 3 });
      if (s.louze) hrozbaNa(b, s.x, s.z, s.louze, 0.7, 60, { b: s.b });
      return false;
    }
    if (s.t > s.zivot) return false;
    return s.vx || s.vz ? vMistnosti(k, s.x, s.z) || !s.dmg || s.volne : true;
  });
}
