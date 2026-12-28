/* Kouzla bossů: každé má pózu (KOUZLIT v nepratele.js), dobíjení a co se stane. Boss si vybírá z T.kouzla (druhy.js), v půlce životů zesílí.
   Nebezpečí na zemi (b.hrozby) se nejdřív ukáže jako plnící se kruh, prstenec (b.prstence) jde přeskočit, střely (b.strely) uhnout.
   Strefování a zranění drží hrozbyKrok a strelyKrok, volá je boj.js. */
import { KOUZLIT } from './nepratele.js';
import { G, zranBalroga } from './souboj.js';
import { zvuk } from './zvuky.js';

const nah = (a, b) => a + Math.random() * (b - a);
const OHEN = [1, 0.36, 0.06],
  SVETLO = [0.75, 0.85, 1],
  LED = [0.35, 0.75, 1],
  ZELENA = [0.35, 1, 0.25],
  JED = [0.55, 0.9, 0.12],
  ZLATA = [1, 0.75, 0.25],
  HNEDA = [0.55, 0.38, 0.2];

const sila = k => 1 + 0.2 * (k.boj.kolo - 1);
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
const vMistnosti = (k, x, z) => k.boj.jeUvnitr(x, z);
// n míst kolem Balroga; první přímo pod ním
function kolem(k, n, rozptyl, f) {
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 6.283,
      r = i ? nah(2.5, rozptyl) : 0,
      x = k.x + k.vx * 0.5 + Math.sin(u) * r,
      z = k.z + k.vz * 0.5 + Math.cos(u) * r;
    if (!i || vMistnosti(k, x, z)) f(x, z, i);
  }
}
const vejir = (k, e, n, sirka, o) => {
  for (let i = 0; i < n; i++) strelNa(k, e, { ...o, uhel: n > 1 ? (i / (n - 1) - 0.5) * sirka : 0 });
};
const prstenec = (k, e, o = {}) => k.boj.prstence.push({ x: e.x, z: e.z, r: 1 + e.T.tl, v: 11, max: 24, dmg: 190, dal: false, b: OHEN, ...o });

// cd = s dobíjení, dosah = [od, do] m, poza = klíč KOUZLIT, udelej(k, e, zlost) při vypuštění, prubeh(k, e, dt) po dobu poza.trva
const KOUZLA = {
  blesk: { cd: 7, dosah: [0, 26], poza: 'hul', udelej: (k, e, z) => kolem(k, z ? 7 : 4, 8, (x, za, i) => hrozbaNa(k.boj, x, za, 2.4, 1.05, 170, { za: i * 0.16, b: SVETLO, blesk: true })) },
  vejir_svetla: { cd: 5.5, dosah: [4, 28], poza: 'hul', udelej: (k, e, z) => vejir(k, e, z ? 9 : 6, 1.15, { v: 15, dmg: 110, r: 0.42, b: SVETLO }) },
  prstenec: { cd: 11, dosah: [0, 14], poza: 'obe', udelej: (k, e, z) => (prstenec(k, e, { b: SVETLO }), z && prstenec(k, e, { r: -5, b: SVETLO })) },
  // „Neprojdeš!“ – tlaková vlna odhodí Balroga
  odraz: {
    cd: 14, dosah: [0, 9], poza: 'obe', hlaska: 'Neprojdeš!',
    udelej(k, e) {
      const d = Math.hypot(k.x - e.x, k.z - e.z) || 1;
      k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 9 };
      k.otres = 0.9;
      zvuk('vlna_ohne', { ...e, vyska: 1.3, sila: 1.4 });
      if (d < 9.5 && k.y < 3) {
        k.odhozX = ((k.x - e.x) / d) * 26;
        k.odhozZ = ((k.z - e.z) / d) * 26;
        zranBalroga(150 * sila(k), k.bTelo);
      }
    }
  },
  slunecni_kruh: { cd: 7, dosah: [0, 40], poza: 'hul', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 18 : 12); i++) {
      const u = (i / (z ? 18 : 12)) * 6.283;
      strel(k.boj, { x: e.x, y: 2.6, z: e.z, vx: Math.sin(u) * 11, vy: 0, vz: Math.cos(u) * 11, r: 0.45, dmg: 110, b: SVETLO });
    }
  } },
  bourka: { cd: 9, dosah: [0, 34], poza: 'hul', udelej: (k, e, z) => kolem(k, z ? 13 : 8, 11, (x, za, i) => hrozbaNa(k.boj, x, za, 2.6, 1.1, 180, { za: i * 0.2, b: SVETLO, blesk: true })) },
  dupnuti: { cd: 9, dosah: [0, 11], poza: 'obe', udelej: (k, e) => hrozbaNa(k.boj, e.x, e.z, 8.5, 0.55, 360, { otres: true }) },

  // Angmar
  ledove_ostny: { cd: 6, dosah: [3, 28], poza: 'ruka', udelej(k, e, z) { // řada ostnů běží po zemi k Balrogovi
    for (const o of z ? [-0.35, 0, 0.35] : [0]) {
      const u = Math.atan2(k.x - e.x, k.z - e.z) + o;
      for (let i = 1; i < 11; i++) hrozbaNa(k.boj, e.x + Math.sin(u) * i * 2.3, e.z + Math.cos(u) * i * 2.3, 1.7, 0.65, 150, { za: i * 0.09, b: LED, blesk: true });
    }
  } },
  snehova_boure: { cd: 12, dosah: [0, 30], poza: 'obe', hlaska: 'Vánice!', udelej: (k, e, z) => kolem(k, z ? 14 : 9, 13, (x, za, i) => hrozbaNa(k.boj, x, za, 2.6, 1.2, 140, { za: i * 0.22, b: LED, blesk: true })) },
  duchove: { cd: 24, dosah: [0, 40], poza: 'obe', hlaska: 'Mrtví vstávají!', udelej: (k, e, z) => k.boj.privolej(k, 'duch', z ? 6 : 4, e) },
  zmizeni: { cd: 10, dosah: [7, 40], poza: 'ruka', rychle: true, udelej: (k, e) => preskoc(k, e, 3.6) },
  zmizeni_maly: { cd: 9, dosah: [8, 26], poza: 'ruka', rychle: true, udelej: (k, e) => preskoc(k, e, 3) },

  // Roklinka
  vypad: { cd: 5, dosah: [5, 16], poza: 'ruka', rychle: true, udelej: (k, e) => ((e.let = { t: 0, T: 0.34, x: e.x, z: e.z, kx: k.x, kz: k.z, dmg: 230 }), zvuk('kridla', { ...e, vyska: 1.5 })) },
  slunce: { cd: 11, dosah: [0, 26], poza: 'obe', hlaska: 'Světlo Vysokých elfů!', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 16 : 10); i++) {
      const u = (i / (z ? 16 : 10)) * 6.283;
      strel(k.boj, { x: e.x, y: 2, z: e.z, vx: Math.sin(u) * 12, vy: 0, vz: Math.cos(u) * 12, r: 0.5, dmg: 130, b: ZLATA });
    }
    kolem(k, 3, 6, (x, za) => hrozbaNa(k.boj, x, za, 3, 1.1, 190, { b: ZLATA, blesk: true }));
  } },

  // Železný pas
  prstenec_ohne: { cd: 11, dosah: [0, 14], poza: 'obe', udelej: (k, e, z) => (prstenec(k, e, { dmg: 210 }), z && prstenec(k, e, { r: -5, dmg: 210 })) },
  vejir_ohne: { cd: 5.5, dosah: [3, 30], poza: 'ruka', udelej: (k, e, z) => vejir(k, e, z ? 9 : 5, 1, { v: 17, dmg: 130, r: 0.5, b: OHEN }) },
  skuruti: { cd: 26, dosah: [0, 40], poza: 'obe', hlaska: 'Do boje, skurut-hai!', udelej: (k, e, z) => k.boj.privolej(k, z ? 'uruk_kopi' : 'uruk', z ? 6 : 4, e) },
  kameny: { cd: 8, dosah: [0, 30], poza: 'hul', udelej: (k, e, z) => kolem(k, z ? 6 : 4, 7, (x, za, i) => {
    hrozbaNa(k.boj, x, za, 2.8, 1.25, 190, { za: i * 0.3, otres: true });
    strel(k.boj, { x, y: 22, z: za, vx: 0, vy: -17.6, vz: 0, r: 0.5, dmg: 0, b: [0.42, 0.13, 0.03], zivot: 1.25, za: i * 0.3 });
  }) },

  // Fangorn
  koreny: { cd: 7, dosah: [3, 24], poza: 'obe', udelej(k, e, z) {
    for (let j = 0; j < (z ? 3 : 2); j++) {
      const u = Math.atan2(k.x - e.x, k.z - e.z) + (j - (z ? 1 : 0.5)) * 0.4;
      for (let i = 1; i < 10; i++) hrozbaNa(k.boj, e.x + Math.sin(u + Math.sin(i) * 0.1) * i * 2.5, e.z + Math.cos(u + Math.sin(i) * 0.1) * i * 2.5, 1.9, 0.75, 170, { za: i * 0.1, b: [0.35, 0.75, 0.12], otres: i === 9 });
    }
  } },
  huorni: { cd: 28, dosah: [0, 40], poza: 'rev', hlaska: 'Les se probouzí!', udelej: (k, e, z) => k.boj.privolej(k, 'huorn', z ? 4 : 3, e) },
  balvan: { cd: 6, dosah: [8, 34], poza: 'ruka', udelej: (k, e, z) => vejir(k, e, z ? 3 : 1, 0.6, { v: 17, tiha: 14, dmg: 250, r: 1.0, b: HNEDA, dopad: 3 }) },

  // Cirith Ungol
  jed: { cd: 5, dosah: [4, 24], poza: 'rev', rychle: true, udelej: (k, e, z) => vejir(k, e, z ? 9 : 5, 1.1, { v: 15, dmg: 120, r: 0.4, b: JED, louze: 2 }) },
  site: { cd: 9, dosah: [0, 28], poza: 'rev', udelej: (k, e, z) => kolem(k, z ? 6 : 4, 9, (x, za, i) => hrozbaNa(k.boj, x, za, 3, 1, 60, { za: i * 0.15, b: [0.75, 0.75, 0.7], zpomal: 2.2 })) },
  pavouci: { cd: 24, dosah: [0, 40], poza: 'rev', hlaska: 'Vajíčka praskají!', udelej: (k, e, z) => k.boj.privolej(k, 'pavouk', z ? 9 : 6, e) },
  skok: { cd: 8, dosah: [7, 22], poza: 'rev', rychle: true, udelej(k, e) {
    e.let = { t: 0, T: 0.9, x: e.x, z: e.z, kx: k.x, kz: k.z, dmg: 0, vys: 7, dopad: 6 };
    hrozbaNa(k.boj, k.x, k.z, 6, 0.9, 300, { otres: true });
  } },

  // Minas Morgul
  morgulsky_mec: { cd: 6, dosah: [2, 18], poza: 'ruka', udelej(k, e, z) { // tři seky po zemi do vějíře
    for (const o of z ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35]) {
      const u = Math.atan2(k.x - e.x, k.z - e.z) + o;
      for (let i = 1; i < 7; i++) hrozbaNa(k.boj, e.x + Math.sin(u) * i * 2.4, e.z + Math.cos(u) * i * 2.4, 1.6, 0.6, 170, { za: i * 0.07, b: ZELENA, blesk: true });
    }
  } },
  skrek: { cd: 12, dosah: [0, 26], poza: 'rev', hlaska: 'Skřek nazgúla!', udelej(k, e, z) {
    zvuk('skret_rev', { ...e, vyska: 2.1, sila: 3 });
    for (let i = 0; i < (z ? 3 : 2); i++) prstenec(k, e, { r: 1 - i * 6, v: 13, dmg: 170, b: ZELENA });
  } },
  zelene_koule: { cd: 5, dosah: [4, 30], poza: 'dech', prubeh: (k, e) => k.boj.takt(e, 0.17) && strelNa(k, e, { ...tlama(e), v: 16, uhel: nah(-0.3, 0.3), dmg: 110, r: 0.55, b: ZELENA, louze: 2 }) },

  // Erebor a křídla
  dech: { cd: 9, dosah: [3, 24], poza: 'dech', hlaska: 'Dračí oheň!', prubeh(k, e) {
    if (!k.boj.takt(e, 0.045)) return;
    const u = e.uhel + e.poza[1] * 0.75 + nah(-0.1, 0.1),
      { vys, vpred } = tlama(e);
    strel(k.boj, { x: e.x + Math.sin(u) * vpred, y: vys, z: e.z + Math.cos(u) * vpred, vx: Math.sin(u) * 21, vy: -vys * 0.9, vz: Math.cos(u) * 21, r: nah(0.6, 1.1), dmg: 95, b: OHEN, zivot: 1.05, ohen: Math.random() < 0.16 });
  } },
  nalet: { cd: 17, dosah: [0, 45], poza: 'rev', rychle: true, hlaska: 'Vzlétá!', udelej: (k, e) => ((e.vzduch = { t: 0, u: Math.atan2(k.x - e.x, k.z - e.z), x: e.x, z: e.z }), zvuk('kridla', { ...e, vyska: 0.5, sila: 2.5 })) },
  ohnive_koule: { cd: 7, dosah: [8, 40], poza: 'rev', rychle: true, udelej: (k, e, z) => vejir(k, e, z ? 5 : 3, 0.7, { ...tlama(e), v: 19, dmg: 210, r: 1.0, b: OHEN, dopad: 3, ohen: true }) },

  // Minas Tirith a Mordor
  ohnivy_sek: { cd: 6, dosah: [3, 24], poza: 'ruka', udelej(k, e, z) {
    for (const o of z ? [-0.3, 0, 0.3] : [0]) {
      const u = Math.atan2(k.x - e.x, k.z - e.z) + o;
      for (let i = -3; i < 4; i++) strel(k.boj, { x: e.x + Math.sin(u) * 2 + Math.cos(u) * i * 0.6, y: 1.7 + Math.abs(i) * 0.35, z: e.z + Math.cos(u) * 2 - Math.sin(u) * i * 0.6, vx: Math.sin(u) * 19, vy: 0, vz: Math.cos(u) * 19, r: 0.5, dmg: 140, b: OHEN, zivot: 1.6 });
    }
  } },
  mrtvi: { cd: 26, dosah: [0, 40], poza: 'obe', hlaska: 'Mrtví z Šeré Brázdy!', udelej: (k, e, z) => k.boj.privolej(k, 'duch', z ? 7 : 5, e) },
  rozmach: { cd: 6, dosah: [0, 13], poza: 'obe', udelej(k, e, z) {
    hrozbaNa(k.boj, e.x + Math.sin(e.uhel) * 3, e.z + Math.cos(e.uhel) * 3, 7, 0.3, 380, { otres: true });
    if (z) prstenec(k, e, { dmg: 220 });
  } },
  ohnive_sloupy: { cd: 8, dosah: [0, 40], poza: 'ruka', hlaska: 'Hora osudu se hněvá!', udelej: (k, e, z) => kolem(k, z ? 12 : 8, 12, (x, za, i) => hrozbaNa(k.boj, x, za, 2.7, 1.1, 210, { za: i * 0.17, b: OHEN, blesk: true, ohen: true })) },
  trolli: { cd: 38, dosah: [0, 60], poza: 'obe', hlaska: 'Přiveďte trolla!', udelej: (k, e) => k.boj.privolej(k, 'troll_zbroj', 1, e) },
  nazgulove: { cd: 34, dosah: [0, 60], poza: 'obe', hlaska: 'Nazgúlové, ke mně!', udelej: (k, e, z) => k.boj.privolej(k, 'nazgul', z ? 3 : 2, e) }
};
// odkud drak chrlí
function tlama(e) {
  const [vpred, vys] = e.T.usta || [1, e.T.vys * 0.7];
  return { vpred, vys: vys + e.y };
}
// zmizí v kouři a objeví se Balrogovi za zády
function preskoc(k, e, dal) {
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
      kus = l.vys ? Math.max(0, D - 1) / D : (D + 2.5) / D;
    e.x = l.x + dx * u * kus;
    e.z = l.z + dz * u * kus;
    e.y = (l.vys || 0) * 4 * u * (1 - u);
    e.uhel = Math.atan2(dx, dz);
    if (l.dmg && d < 2.6 + e.T.tl && k.y < 2) {
      zranBalroga(l.dmg * sila(k), k.bTelo);
      l.dmg = 0;
    }
    if (u >= 1) {
      e.y = 0;
      e.let = null;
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
      e.vzduch = null;
      hrozbaNa(b, e.x, e.z, 7.5, 0.05, 240, { otres: true });
    }
  }
  return true;
}

export function hrozbyKrok(k, dt) {
  const b = k.boj;
  b.hrozby = b.hrozby.filter(h => {
    if ((h.t += dt) < h.T) return true;
    if (Math.hypot(k.x - h.x, k.z - h.z) < h.r + 0.4 && k.y < 1.3) {
      zranBalroga(h.dmg * sila(k), k.bTelo);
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
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    if (s.smouha) [s.dx, s.dy, s.dz] = s.vx || s.vz || s.vy < -1 ? [s.vx * s.smouha, s.vy * s.smouha, s.vz * s.smouha] : [0, s.dy || 0, 0];
    if (s.dmg) {
      const vy = s.y - k.y;
      if (vy > -0.6 && vy < 4.6 + s.r && Math.hypot(s.x - k.x, s.z - k.z) < 0.85 + s.r) {
        zranBalroga(s.dmg * sila(k), k.bTelo);
        return false;
      }
    }
    if (s.y < 0.05 && s.dmg) {
      if (s.dopad) hrozbaNa(b, s.x, s.z, s.dopad, 0.02, s.dmg * 0.7, { otres: true });
      if (s.ohen && b.pozary.length < 30) b.pozary.push({ x: s.x, z: s.z, r: 0.8, t: 3 });
      if (s.louze) hrozbaNa(b, s.x, s.z, s.louze, 0.7, 60, { b: s.b });
      return false;
    }
    if (s.t > s.zivot) return false;
    return s.vx || s.vz ? vMistnosti(k, s.x, s.z) || !s.dmg : true;
  });
}
