/* Příběh: co se stane po bossovi, když místo přímo pokračuje (L.scena), a jak silně Balrog hoří (jezero ho uhasí).
   most  Gandalf spadne z Durinova mostu a Balrog skočí za ním · pad  dopadnou do podzemního jezera · vrchol  Gandalf Šedý se zřítí ze Zirakzigilu.
   tom  Tom Bombadil se jen zasměje a odtančí.
   L = záznam místa z mista.js: scena, dal (kam se samo přejde). Hra.js volá pribehKrok po boji a čte k.scena. */
import { hlas } from './boj.js';
import { G } from './souboj.js';
import { zvuk } from './zvuky.js';

const DELKA = { most: 3.7, pad: 2.0, vrchol: 6, tom: 5.2 };
// ztmavení mezi dvěma místy (vlastní vrstva přes obraz)
let clona = null,
  clonaV = 0;
function zatmi(v) {
  v = Math.round(v * 25) / 25;
  if (v === clonaV) return;
  clonaV = v;
  if (!clona) {
    clona = document.createElement('div');
    clona.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;z-index:40;opacity:0';
    document.body.append(clona);
  }
  clona.style.opacity = v;
}
let svetla = 0; // po přechodu se obraz zase rozsvítí
export function pribehKrok(k, L, dt, vejdi) {
  if (!k.scena) zatmi((svetla = Math.max(0, svetla - dt * 1.6)));
  const b = k.boj,
    s = k.scena;
  // oheň na těle: hasne ve vodě, na schodech se s výškou vrací
  const cil = L.hori ? L.hori(k) : 1;
  k.svit.hori += (cil - k.svit.hori) * Math.min(1, dt * (cil < k.svit.hori ? 2.2 : 0.8));
  if (!s) {
    if (L.scena && b.hotovo && !k.scenaByla) {
      const e = b.nep.find(q => q.T.boss);
      if (!e) return;
      k.scenaByla = true;
      const d = Math.hypot(e.x, e.z) || 1;
      k.scena = { t: 0, co: L.scena, e, x: e.x, z: e.z, sx: L.scena === 'most' ? (e.x < 2 ? -1 : 1) : e.x / d, sz: L.scena === 'most' ? 0 : e.z / d, r: d, tma: 0 };
      e.scena = true;
      e.ox = e.oz = 0;
    }
    return;
  }
  s.t += dt;
  const { e, t } = s;
  G.nezr = Math.max(G.nezr, 1);
  if (s.co === 'most') {
    // most pod čarodějem praskne; Balrog se vrhne za ním
    e.pad = Math.min(0.62, t * 0.5);
    if (t > 0.35 && !s.a) {
      s.a = true;
      k.otres = 1;
      zvuk('dopad', { vyska: 0.45, sila: 2.5 });
    }
    const u = Math.max(0, t - 0.5);
    e.x = s.x + s.sx * Math.min(6.5, u * 6);
    e.y = -9 * u * u;
    e.uhel += dt * u * 1.4;
    if (t > 1.5) {
      if (!k.pada) {
        k.pada = true;
        zvuk('rev', { vyska: 0.9 });
        zvuk('kridla', { vyska: 0.7, sila: 2 });
      }
      k.x += (s.x + s.sx * 7.5 - k.x) * Math.min(1, dt * 3.4);
      k.z += (s.z - k.z) * Math.min(1, dt * 3);
      k.uhel = Math.atan2(s.sx, 0.2);
      const p = t - 1.5;
      k.y = 5.5 * p - 7 * p * p; // nejdřív vyskočí přes okraj
    }
  } else if (s.co === 'tom') {
    // dvakrát poskočí, zatočí se a zmizí v kouři; nikdo ho neporazí doopravdy
    e.pad = 0;
    e.beh = 0.6;
    e.faze += dt * 9;
    e.uhel += dt * (t < 3 ? 5 : 9);
    e.y = Math.abs(Math.sin(t * 3.4)) * 1.3;
    if (b.takt(e, 0.06, 'noty')) b.strel({ x: e.x + Math.sin(t * 9), y: 1 + (t % 1) * 2.4, z: e.z + Math.cos(t * 9), vx: Math.sin(t * 9) * 2, vy: 1.8, vz: Math.cos(t * 9) * 2, r: 0.2, dmg: 0, b: Math.sin(t * 20) > 0 ? [1.6, 1.1, 0.25] : [0.3, 0.7, 1.5], zivot: 1.1 });
    if (t > 4.4 && !s.a) {
      s.a = true;
      e.y = -50;
      e.skryt = true;
      for (let i = 0; i < 4; i++) b.oblaky.push({ x: s.x + Math.sin(i * 1.6), z: s.z + Math.cos(i * 1.6), t: -0.05 * i });
      zvuk('obmotani', { vyska: 1.6 });
    }
    if (s.a) e.y = -50;
  } else if (s.co === 'pad') {
    e.pad = Math.min(0.7, t * 0.6);
    e.y = 1 - 5 * t * t;
    if (t > 1.2 && !s.a) {
      s.a = true;
      k.otres = 1;
      zvuk('dopad', { vyska: 0.4, sila: 3 });
      zvuk('vlna_ohne', { vyska: 0.5, sila: 2 });
    }
  } else {
    // poslední rána: letí přes okraj a mizí ve sněhu pod horou
    e.pad = Math.min(0.85, t * 1.4);
    const u = Math.max(0, t - 0.25);
    s.r += dt * (u ? 15 * Math.exp(-u * 0.35) : 0);
    e.x = s.sx * s.r;
    e.z = s.sz * s.r;
    e.y = u < 0.9 ? 2.4 * Math.sin((u / 0.9) * 1.57) : 2.4 - 11 * (u - 0.9) ** 2;
    k.uhel += Math.atan2(Math.sin(Math.atan2(e.x - k.x, e.z - k.z) - k.uhel), Math.cos(Math.atan2(e.x - k.x, e.z - k.z) - k.uhel)) * Math.min(1, dt * 5);
    if (t > 3 && !s.a) {
      s.a = true;
      zvuk('rev');
      k.mava = 0;
      k.otres = 0.8;
      hlas(b, 'Gandalf Šedý padl', 'Vrchol patří tobě');
    }
  }
  const T = DELKA[s.co];
  s.tma = L.dal ? Math.max(0, Math.min(1, 1 - (T - t) / 0.7)) : 0;
  if (L.dal) zatmi(s.tma);
  if (t < T) return;
  k.pada = false;
  e.y = -50;
  e.scena = false;
  k.scena = null;
  if (L.dal) svetla = 1;
  if (L.dal) vejdi(L.dal, b.kolo);
}
