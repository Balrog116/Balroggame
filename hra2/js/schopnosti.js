/* Schopnosti 5–7 (hodnoty: SKILLY v postava.js, zásahy: bojVir / bojTrhlina / bojMeteor v boj.js, kreslení: bic.js a zivly.js)
   5 Ohnivý vír: bič krouží kolem Balroga, vtahuje nepřátele a nakonec je rozmetá; dá se při něm běhat
   6 Trhlina: udeří mečem do země, ta před ním praskne a chrlí lávu; chvíli pak ještě pálí
   7 Plamen Udûnu: vznese se na křídlech, na nepřátele prší hořící kameny a pak se zřítí s výbuchem; ve vzduchu je nezranitelný */
import { bojMeteor, bojTrhlina, bojVir, bojZkaza, nejblizsi, terce } from './boj.js';
import { vMistnosti } from './boss.js';
import { HRDINA } from './hrdina.js';
import { SKILLY } from './postava.js';
import { G, nabij, text } from './souboj.js';
import { chomac, sloup, vybuch } from './zivly.js';
import { zvuk } from './zvuky.js';

export const VIR = { trva: 2.4, takt: 0.3 },
  TRHLINA = { uder: 0.42, konec: 0.8, rychlost: 34, trva: 4.6 },
  UDUN = { nahoru: 0.55, padat: 2.9, vyska: 4.6, meteor: 0.62 };
const nah = (a, b) => a + Math.random() * (b - a);

export const zanekPrazdny = () => ({ vir: null, trhlina: null, uder: null, udun: null, meteory: [] });
// je zrovna v půlce velké schopnosti (nejde sekat, šlehat ani skákat)
export const zaneprazdnen = k => !!(k.umi.uder || k.umi.udun);

export function schopnostiKrok(k, dt) {
  const p = k.pamet,
    U = k.umi;
  for (const co of ['vir', 'trhlina', 'udun']) {
    if (!(p[co] > 0) || G.cd[co] > 0 || zaneprazdnen(k) || U.vir || k.lano || k.priskok) continue;
    p[co] = 0;
    const H = HRDINA[co],
      s = SKILLY.find(q => q.id === co);
    if (!H.ma) {
      text(k.bTelo[0], k.bTelo[1] - 60, `${s.n}: naučíš se od úrovně ${s.od} (klávesa K)`, '#ffe680');
      continue;
    }
    if (k.svit.hori < 0.3) {
      text(k.bTelo[0], k.bTelo[1] - 60, 'Tvůj oheň uhasl. Vystoupej nahoru.', '#9fdcff');
      continue;
    }
    if (co !== 'vir' && (k.leti || k.nad)) {
      if (!k.nad) p[co] = 0.1; // dokončí se hned po dopadu
      else text(k.bTelo[0], k.bTelo[1] - 60, 'Nejdřív na pevnou zem', '#ffe680');
      continue;
    }
    nabij(co, H.dobijeni);
    k.sleh = null;
    ({ vir, trhlina, udun })[co](k, H);
  }
  if (U.vir) virKrok(k, U.vir, dt);
  if (U.uder) uderKrok(k, U.uder, dt);
  if (U.trhlina) trhlinaKrok(k, U.trhlina, dt);
  if (U.udun) udunKrok(k, U.udun, dt);
  meteoryKrok(k, dt);
}

/* ---- 5 ---- */
function vir(k, H) {
  k.umi.vir = { t: 0, takt: 0.12, uhel: k.uhel, dosah: H.dosah };
  k.mir = null;
  zvuk('vir');
}
function virKrok(k, v, dt) {
  v.t += dt;
  if ((v.takt -= dt) <= 0 && v.t < VIR.trva - 0.25) {
    v.takt += VIR.takt;
    bojVir(k, false);
  }
  k.otres = Math.max(k.otres, 0.22);
  if (Math.random() < dt * 34) {
    // jiskry a plameny odletují po kruhu
    const u = Math.random() * 6.283,
      r = v.dosah * nah(0.6, 1);
    chomac(k.x + Math.sin(u) * r, k.y + 0.4, k.z + Math.cos(u) * r, Math.cos(u) * 1.8, nah(0.8, 2.2), -Math.sin(u) * 1.8, 0.25, nah(0.5, 0.9), nah(0.35, 0.6), 0.5);
  }
  if (!v.konec && v.t >= VIR.trva - 0.22) {
    v.konec = true;
    bojVir(k, true);
    k.mava = 0;
    zvuk('prask_tezky', { vyska: 0.9, sila: 1.1 });
    for (let i = 0; i < 12; i++) {
      const u = i * 0.524;
      chomac(k.x + Math.sin(u) * 2, 0.5, k.z + Math.cos(u) * 2, Math.sin(u) * v.dosah * 0.8, 0.8, Math.cos(u) * v.dosah * 0.8, 0.4, 1.3, 0.6, 0.6);
    }
  }
  if (v.t >= VIR.trva) k.umi.vir = null;
}

/* ---- 6 ---- */
function trhlina(k) {
  const e = nejblizsi(k, HRDINA.trhlina.delka, 0);
  if (e) k.mir = Math.atan2(e.x - k.x, e.z - k.z);
  k.umi.uder = { t: 0, bil: false };
  k.mec = 0;
  k.mecTed = 0;
  k.mecRada = 0;
  k.mecBil = true; // samotný meč nezraňuje
  zvuk('kridla', { vyska: 0.75 });
}
function uderKrok(k, u, dt) {
  u.t += dt;
  k.vx = k.vz = 0;
  // čepel se zdvihne nad hlavu, podrží a dopadne přesně při prasknutí
  k.mec = u.t < TRHLINA.uder - 0.14 ? Math.min(0.19, u.t * 0.8) : 0.19 + (u.t - TRHLINA.uder + 0.14) * 1.05;
  if (!u.bil && u.t >= TRHLINA.uder) {
    u.bil = true;
    const uhel = k.mir ?? k.uhel;
    let d = 3;
    while (d < HRDINA.trhlina.delka && vMistnosti(k, k.x + Math.sin(uhel) * (d + 1.5), k.z + Math.cos(uhel) * (d + 1.5))) d += 0.5;
    k.umi.trhlina = { x: k.x, z: k.z, uhel, delka: d, t: 0, trva: TRHLINA.trva, kam: 0, takt: 0.5, sloup: 0 };
    k.otres = 1;
    k.stop = Math.max(k.stop, 0.06);
    zvuk('trhlina');
    zvuk('dopad', { vyska: 0.6, sila: 1.5 });
    vybuch(k.x + Math.sin(uhel) * 1.6, 0, k.z + Math.cos(uhel) * 1.6, 1.8, 10);
  }
  if (u.t >= TRHLINA.konec) {
    k.umi.uder = null;
    k.mec = -1;
  }
}
function trhlinaKrok(k, t, dt) {
  t.t += dt;
  const pred = t.kam;
  t.kam = Math.min(t.delka, t.kam + TRHLINA.rychlost * dt);
  if (t.kam > pred) {
    bojTrhlina(k, t, pred, t.kam, true);
    for (; t.sloup < t.kam; t.sloup += 1.5) {
      const a = 1.6 + t.sloup;
      sloup(t.x + Math.sin(t.uhel) * a, t.z + Math.cos(t.uhel) * a, nah(2.6, 4.2));
    }
    k.otres = Math.max(k.otres, 0.6);
  } else if (t.t < t.trva - 1.2) {
    if ((t.takt -= dt) <= 0) {
      t.takt = 0.5;
      bojTrhlina(k, t, 0, t.delka, false);
    }
    if (Math.random() < dt * 5) {
      const a = nah(1.6, 0.8 + t.delka);
      sloup(t.x + Math.sin(t.uhel) * a, t.z + Math.cos(t.uhel) * a, nah(1, 2.1));
    }
  }
  if (t.t >= t.trva) k.umi.trhlina = null;
}

/* ---- 7 ---- */
function udun(k) {
  k.umi.udun = { t: 0, dalsi: 0.75, n: 0, kol: HRDINA.udun.kamenu, x: k.x, z: k.z, dolu: false, mav: 0.45 };
  k.leti = false;
  k.vy = 0;
  k.rve = 1.3;
  k.mava = 0;
  G.nezr = Math.max(G.nezr, UDUN.padat + 0.8);
  text(k.bTelo[0], k.bTelo[1] - 90, 'Plamen Udûnu!', '#ffb060');
  zvuk('rev', { vyska: 0.8, sila: 1.5 });
  zvuk('kridla', { vyska: 0.7, sila: 1.3 });
  vybuch(k.x, 0, k.z, 2.4, 12);
}
const hl = x => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
function udunKrok(k, u, dt) {
  u.t += dt;
  G.nezr = Math.max(G.nezr, 0.2);
  k.vx *= Math.exp(-dt * 6);
  k.vz *= Math.exp(-dt * 6);
  if (!u.dolu) {
    k.y = UDUN.vyska * hl(u.t / UDUN.nahoru) + 0.22 * Math.sin(u.t * 5.2) * hl(u.t - 0.4);
    k.skok = 23 / 30;
    k.leti = true;
    k.vy = 0;
    k.vrchol = 0;
    if ((u.mav -= dt) <= 0) {
      u.mav = 0.85;
      k.mava = 0;
      zvuk('kridla', { vyska: 0.8, sila: 0.8 });
    }
    if (Math.random() < dt * 22) chomac(k.x + nah(-1, 1), k.y + nah(0, 1.5), k.z + nah(-1, 1), nah(-0.6, 0.6), -nah(1.5, 3.5), nah(-0.6, 0.6), 0.25, 0.7, nah(0.4, 0.7), 0.7);
    u.dalsi -= dt;
    while (u.dalsi <= 0 && u.n < u.kol) {
      u.dalsi += (UDUN.padat - 0.75 - 0.35) / u.kol;
      hod(k, u.n++);
    }
    if (u.t >= UDUN.padat) {
      u.dolu = true;
      k.vy = -6;
      k.rve = 0;
    }
    return;
  }
  k.vy -= 90 * dt;
  k.y += k.vy * dt;
  if (k.y > 0) return;
  k.y = k.vy = 0;
  k.leti = false;
  k.skok = 25 / 30;
  k.umi.udun = null;
  k.stop = Math.max(k.stop, 0.13);
  k.otres = 1;
  bojZkaza(k);
  vybuch(k.x, 0, k.z, HRDINA.udun.dosah * 0.62, 24);
  for (let i = 0; i < 9; i++) sloup(k.x + Math.sin(i * 0.698) * HRDINA.udun.dosah * 0.72, k.z + Math.cos(i * 0.698) * HRDINA.udun.dosah * 0.72, nah(2.4, 3.8), 0.09);
  zvuk('vlna_ohne', { vyska: 0.7, sila: 1.5 });
  zvuk('dopad', { vyska: 0.5, sila: 2 });
}
// další kámen: střídavě na nepřátele (na jednoho nejvýš každý druhý) a kolem nich
function hod(k, i) {
  const L = terce(k, 17),
    e = L.length ? L[i % L.length] : null,
    presne = e && (L.length > 1 || i % 2 === 0),
    u = Math.random() * 6.283,
    r = presne ? 0.4 : e ? nah(2.5, 5) : nah(3, 10);
  let x = (e ? e.x : k.x) + Math.sin(u) * r,
    z = (e ? e.z : k.z) + Math.cos(u) * r;
  if (!vMistnosti(k, x, z)) (x = e ? e.x : k.x + Math.sin(k.uhel) * 5), (z = e ? e.z : k.z + Math.cos(k.uhel) * 5);
  k.umi.meteory.push({ x, z, sx: nah(-5, 5), sz: nah(-5, 5), t: 0, s: 0, y: 14, px: x, pz: z });
  if (i % 2 === 0) zvuk('meteor', { x, z, sila: 1.3 });
}
function meteoryKrok(k, dt) {
  const L = k.umi.meteory;
  for (let i = L.length - 1; i >= 0; i--) {
    const m = L[i];
    m.t += dt;
    const u = Math.min(1, m.t / UDUN.meteor);
    m.px = m.x + m.sx * (1 - u);
    m.pz = m.z + m.sz * (1 - u);
    m.y = 0.4 + 13.6 * (1 - u * (0.55 + 0.45 * u));
    if ((m.s -= dt) <= 0) {
      m.s = 0.03;
      chomac(m.px, m.y, m.pz, m.sx * 0.22, 1.6, m.sz * 0.22, 0.55, 0.95, 0.42, 0.7);
    }
    if (u < 1) continue;
    L.splice(i, 1);
    vybuch(m.x, 0, m.z, HRDINA.udun.kamen, 11);
    bojMeteor(k, m);
    if (i % 2) zvuk('dopad', { x: m.x, z: m.z, vyska: 0.8, sila: 1.1 });
  }
}
// co z toho patří do seznamu světel: žhavé jádro kamenů a varování, kam spadnou
export function schopnostiSvetla(k, strely, kruhy) {
  for (const m of k.umi.meteory) {
    m.r = 0.62;
    m.dx = -m.sx * 0.12;
    m.dy = -1.5;
    m.dz = -m.sz * 0.12;
    m.b ??= [1.1, 0.36, 0.07];
    strely.push({ x: m.px, y: m.y, z: m.pz, r: m.r, dx: m.dx, dy: m.dy, dz: m.dz, b: m.b });
    if (kruhy.length < 40) kruhy.push([m.x, m.z, HRDINA.udun.kamen * 0.8, 0, [0.5, 0.1, 0.015]]);
  }
}
