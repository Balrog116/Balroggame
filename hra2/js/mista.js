/* Nová místa Středozemě: jména částí, nepřátelé, boss, vzhled a zvláštnost místa. Mapy (modely/mista/<id>.json) staví 3d/mista/.
   Hra je stahuje až při první cestě (nactiMisto v hra.js). Lokace: n jméno · siny jména částí · nepratele tabulka { druh: počet } pro každou část ·
   sila násobek životů (a podle něj i síly ran, boj.js) · uroven základ úrovně · vitez hláška po bossovi · vzhled viz misto.js · krok(k, dt) co místo dělá Balrogovi. */
import { DRUHY } from './druhy.js';
import { vTekutine } from './boj.js';
import { frodoKrok, frodoUkol } from './frodo.js';
import { konecKrok } from './konec.js';
import { P, ulozPostavu } from './postava.js';
import { G, text } from './souboj.js';
import { zilyKrok, zilyOdmena, zilyUkol } from './zily.js';

const sm = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const vzhled = o => ({ venku: true, ohen: [1, 0.42, 0.14], hloubka: [0.02, 0.015, 0.02], zareN: o.smerN, ...o });
const napis = (k, s, barva) => text(k.bTelo[0], k.bTelo[1] - 70, s, barva);
// jednou za s sekund (čas místa)
const kazdych = (k, jmeno, s, dt) => {
  const q = (k.hodiny ||= {});
  if ((q[jmeno] = (q[jmeno] ?? s) - dt) > 0) return false;
  q[jmeno] = s;
  return true;
};
// ubírá životy bez nezranitelnosti a přerušení komba (mlha, mráz); nikdy nezabije
const ubirej = (n, dt) => {
  G.zB = Math.max(Math.min(G.zB, G.zBmax * 0.12), G.zB - n * dt);
  G.klid = 0;
};
const uOhne = (k, r) => k.D.ohne.some(o => Math.hypot(o[0] - k.x, o[1] - k.z) < r) || k.boj.pozary.some(o => Math.hypot(o.x - k.x, o.z - k.z) < r);

// Balrogova základna: velké trpasličí síně (mapa 3d/mista/cesta.py, moria)
export const MORIA = vzhled({ venku: false, stmav: -300, klic: [0.74, 0.58, 0.50], smerN: sm(-0.35, 0.8, 0.45), okoli: [0.22, 0.17, 0.17], mlha: [0.026, 0.013, 0.010], dal: 78, zare: [0.40, 0.13, 0.03], zareN: sm(0, -0.2, 1), nebe: [0.006, 0.004, 0.004], zem: { typ: 0, a: [0.070, 0.062, 0.064], b: [0.105, 0.088, 0.082], cesta: [0.19, 0.12, 0.065] }, tekut: [1.1, 0.18, 0.016], lava: true, opar: [0.16, 0.10, 0.08, 0.24], pocasi: { n: 110, vitr: [0.1, 0.6, 0.1], vel: 0.035, barva: [1.7, 0.7, 0.18, 0.8] } });

// Síně Morie, první dungeon: temnější a chladnější než základna, světlo jen od ohnišť (mapa 3d/mista/cesta.py, sin_)
export const SINE = { ...MORIA, klic: [0.56, 0.47, 0.46], okoli: [0.19, 0.155, 0.17], mlha: [0.017, 0.010, 0.010], dal: 58, zare: [0.13, 0.04, 0.012], opar: [0.13, 0.095, 0.085, 0.28] };

export const MISTA = {
  // první kolo = výuka: trpaslíci vykopou Balroga a na konci čeká Durin (vyuka.js, mapa 3d/mista/cesta.py sachta)
  sachta: {
    n: 'Důl pod Morií', vyuka: true, kus: 0,
    ruch: 'dilny', boss: 'durin_film', bossHp: 0.32, bossRany: 0.55, sila: 0.8, uroven: 1, vitez: 'Moria patří tobě',
    siny: ['Jáma', 'Zlomený most', 'Mithrilový důl', 'Durinova síň'],
    nepratele: [{}, {}, {}, {}],
    hori: k => (k.film && k.film.t < 9.6 ? 0 : 1),
    druhy2: ['havir', 'trpaslik', 'trpaslik_tezky', 'trpaslik_kuse', 'zaval'],
    vzhled: { ...MORIA, dal: 62, klic: [0.62, 0.50, 0.46], okoli: [0.20, 0.155, 0.155], mlha: [0.022, 0.012, 0.010] }
  },
  // bonus: ven Durinovými dveřmi k jezeru, ve kterém číhá Hlídač (hlidac.js, mapa 3d/mista/cesta.py brana)
  brana: {
    n: 'Západní brána', kus: 0,
    ruch: 'voda', hudba: 'jezero', boss: 'hlidac', bossHp: 1.25, bossRany: 1.3, sila: 1, uroven: 3, vitez: 'Jezero je mrtvé', padlo: 'Hlídač se potopil navždy',
    siny: ['Durinovy dveře', 'Stará cesta z Cesmínie', 'Černé jezero'],
    nepratele: [{ vrrk: 3 }, { vrrk: 6, skret: 6 }, {}],
    druhy2: ['chapadlo'],
    vzhled: vzhled({ klic: [0.40, 0.52, 0.74], smerN: sm(-0.45, 0.62, 0.62), okoli: [0.105, 0.135, 0.19], mlha: [0.022, 0.032, 0.046], dal: 58, zare: [0.30, 0.40, 0.55], zareN: sm(-0.35, 0.42, 1), nebe: [0.010, 0.016, 0.032], mraky: 0.75, dalkaMlha: 0.4, zem: { typ: 3, a: [0.062, 0.064, 0.066], b: [0.098, 0.098, 0.098], cesta: [0.115, 0.108, 0.098] }, tekut: [0.004, 0.011, 0.013], opar: [0.12, 0.15, 0.19, 0.36], pocasi: { n: 130, vitr: [0.5, -0.3, 0.3], vel: 0.03, barva: [0.4, 0.5, 0.6, 0.35] } })
  },
  most: {
    n: 'Most Khazad-dûm',
    ruch: 'lava', boss: 'gandalf', bossHp: 1, bossRany: 0.7, sila: 1.1, uroven: 4, vitez: 'Čaroděj spadl do stínu',
    siny: ['Západní brána', 'Síň předků', 'Zatopené doly', 'Trpasličí kovárny', 'Mazarbulova komnata', 'Druhá síň', 'Durinův most'],
    nepratele: [
      { skret: 10 },
      { skret: 9, trpaslik: 6 },
      { skret: 14, trpaslik: 3 },
      { trpaslik: 12, trpaslik_tezky: 2 },
      { trpaslik: 9, trpaslik_tezky: 3 },
      { skret: 14, trpaslik: 6, trpaslik_tezky: 3 },
      { trpaslik: 6, trpaslik_tezky: 2 }
    ],
    vzhled: vzhled({ venku: false, stmav: -14, klic: [0.52, 0.46, 0.54], smerN: sm(-0.4, 0.75, 0.5), okoli: [0.17, 0.145, 0.17], mlha: [0.014, 0.010, 0.013], dal: 52, zare: [0.25, 0.07, 0.015], zareN: sm(0, -0.4, 1), nebe: [0.004, 0.003, 0.005], zem: { typ: 0, a: [0.075, 0.068, 0.07], b: [0.11, 0.095, 0.085], cesta: [0.15, 0.12, 0.09] }, tekut: [0.012, 0.03, 0.035], hloubka: [0.10, 0.022, 0.006], opar: [0.10, 0.085, 0.09, 0.32], pocasi: { n: 70, vitr: [0.1, 0.5, 0.1], vel: 0.035, barva: [1.6, 0.6, 0.15, 0.7] } })
  },
  angmar: {
    n: 'Angmar',
    ruch: 'vitr', boss: 'angmar', bossHp: 1, bossRany: 0.85, sila: 1.2, uroven: 6, vitez: 'Černokněžný král uprchl do Minas Morgul',
    siny: ['Zmrzlá stezka', 'Tábor vrrků', 'Ledové jezero', 'Mohylové pole', 'Brána Karn Dûmu', 'Nádvoří mrtvých', 'Trůn Černokněžníka'],
    nepratele: [
      { vrrk: 8, skret: 4 },
      { vrrk: 9, skret: 10 },
      { vrrk: 8, duch: 5 },
      { duch: 14 },
      { skret: 14, vrrk: 6 },
      { duch: 12, skret: 8 },
      { duch: 6 }
    ],
    vzhled: vzhled({ klic: [0.34, 0.45, 0.66], smerN: sm(-0.5, 0.62, 0.6), okoli: [0.13, 0.17, 0.25], mlha: [0.060, 0.082, 0.120], dal: 44, zare: [0.22, 0.45, 0.42], zareN: sm(0.2, 0.35, 1), nebe: [0.012, 0.02, 0.04], mraky: 0.5, zem: { typ: 1, a: [0.42, 0.48, 0.58], b: [0.60, 0.66, 0.74], cesta: [0.24, 0.25, 0.28] }, tekut: [0.10, 0.20, 0.27], hloubka: [0.10, 0.14, 0.2], pokryv: [0.62, 0.68, 0.76, 0.52], opar: [0.15, 0.18, 0.23, 0.24], pocasi: { n: 420, vitr: [-5.5, -2.6, -2.2], vel: 0.055, barva: [0.55, 0.62, 0.72, 0.7] } }),
    // mráz: ohnivý ukazatel vyhasíná, u ohně se drží; občas přijde poryv
    krok(k, dt) {
      const u = uOhne(k, 7);
      if (u) G.zar = Math.min(100, G.zar + 4 * dt);
      else G.zar = Math.max(0, G.zar - 1.6 * dt);
      if (kazdych(k, 'poryv', 17, dt) && !u && k.boj.sin >= 0) {
        k.zpomalen = Math.max(k.zpomalen, 1.8);
        napis(k, 'Poryv mrazu! Zahřej se u ohně', '#a8d8ff');
      }
    }
  },
  roklinka: {
    n: 'Roklinka',
    ruch: 'les', boss: 'glorfindel', bossHp: 1, bossRany: 0.55, sila: 1.3, uroven: 8, vitez: 'Poslední domácký dům hoří',
    siny: ['Brod Bruinen', 'Borová stezka', 'Zahrady', 'Vodopády', 'Síň ohně', 'Elrondovo nádvoří'],
    nepratele: [
      { elf_mec: 6, elf_luk: 4 },
      { elf_luk: 8, elf_mec: 6 },
      { elf_mec: 12, elf_luk: 5 },
      { elf_luk: 9, elf_mec: 8 },
      { elf_mec: 14, elf_luk: 4 },
      { elf_mec: 6, elf_luk: 4 }
    ],
    vzhled: vzhled({ klic: [0.62, 0.78, 1.15], smerN: sm(0.45, 0.7, 0.55), okoli: [0.17, 0.205, 0.31], ohen: [1, 0.62, 0.26], mlha: [0.045, 0.062, 0.10], dal: 60, zare: [0.55, 0.65, 0.9], zareN: sm(0.45, 0.42, 0.8), nebe: [0.010, 0.016, 0.04], hvezdy: 1.2, mesic: 2.2, mraky: 0.25, zem: { typ: 2, a: [0.055, 0.085, 0.045], b: [0.105, 0.085, 0.045], cesta: [0.36, 0.35, 0.34] }, tekut: [0.03, 0.08, 0.13], hloubka: [0.06, 0.10, 0.15], opar: [0.30, 0.38, 0.5, 0.20], pocasi: { n: 110, vitr: [0.8, -1.0, 0.3], vel: 0.09, toc: 1, barva: [0.62, 0.30, 0.08, 0.95] } })
  },
  zelezny_pas: {
    n: 'Železný pas',
    ruch: 'dilny', boss: 'ugluk', bossHp: 1.3, bossRany: 0.6, sila: 1.45, uroven: 10, vitez: 'Cesta do Orthanku je volná', dalsi: 'orthank', dvere: 'Vejít do Orthanku',
    siny: ['Brána Železného pasu', 'Vykácené pole', 'Jámy', 'Kovárny', 'Líheň skurut-hai', 'Zbrojnice', 'Pod Orthankem'],
    nepratele: [
      { uruk: 8, vrrk_jezdec: 1 },
      { vrrk_jezdec: 5, uruk: 6 },
      { uruk: 10, uruk_kopi: 6 },
      { uruk: 12, uruk_kopi: 4 },
      { uruk: 16, vrrk: 4 },
      { uruk_kopi: 10, uruk: 6, vrrk_jezdec: 2 },
      { uruk: 6, uruk_kopi: 4 }
    ],
    vzhled: vzhled({ klic: [0.62, 0.60, 0.70], smerN: sm(-0.45, 0.65, 0.6), okoli: [0.22, 0.20, 0.22], mlha: [0.036, 0.029, 0.027], dal: 56, zare: [0.55, 0.19, 0.05], zareN: sm(0.1, 0.12, 1), nebe: [0.03, 0.028, 0.035], mraky: 1, blesky: true, zem: { typ: 3, a: [0.085, 0.072, 0.062], b: [0.13, 0.11, 0.095], cesta: [0.17, 0.15, 0.135] }, tekut: [1.0, 0.15, 0.015], lava: true, hloubka: [0.22, 0.06, 0.012], opar: [0.20, 0.16, 0.13, 0.30], pocasi: { n: 170, vitr: [1.2, 0.7, 0.6], vel: 0.04, barva: [1.4, 0.5, 0.12, 0.8] } })
  },
  fangorn: {
    n: 'Fangorn',
    ruch: 'les', boss: 'stromovous', bossHp: 1, bossRany: 0.7, sila: 1.55, uroven: 12, vitez: 'Prastarý les je popel',
    siny: ['Okraj lesa', 'Stará stezka', 'Entí koupel', 'Temný háj', 'Kamenný kruh', 'Studánkov'],
    nepratele: [
      { huorn: 6 },
      { huorn: 9, ent: 1 },
      { huorn: 8, ent: 2 },
      { huorn: 12, ent: 2 },
      { huorn: 7, ent: 4 },
      { huorn: 5, ent: 1 }
    ],
    vzhled: vzhled({ klic: [0.85, 1.0, 0.72], smerN: sm(0.4, 0.8, 0.45), okoli: [0.26, 0.32, 0.24], mlha: [0.045, 0.062, 0.042], dal: 42, zare: [0.30, 0.42, 0.20], zareN: sm(0.3, 0.45, 1), nebe: [0.03, 0.045, 0.03], zem: { typ: 2, a: [0.045, 0.062, 0.025], b: [0.105, 0.068, 0.032], cesta: [0.13, 0.095, 0.06] }, tekut: [0.02, 0.05, 0.035], pokryv: [0.055, 0.095, 0.03, 0.62], opar: [0.20, 0.27, 0.19, 0.34], pocasi: { n: 120, vitr: [0.5, -0.8, 0.4], vel: 0.08, toc: 1, barva: [0.30, 0.26, 0.07, 0.95] } }),
    krok(k) {
      if (!k.hodiny) {
        k.hodiny = {};
        napis(k, 'Stromy hoří: zapal je ohněm (3)', '#ffb060');
      }
    }
  },
  erebor: {
    n: 'Erebor',
    ruch: 'lava', boss: 'smak', bossHp: 0.85, bossRany: 0.65, sila: 1.75, uroven: 15, vitez: 'Poslední velký drak padl',
    siny: ['Přední brána', 'Síň králů', 'Lávové hutě', 'Královské doly', 'Trůnní síň Thrórova', 'Strážnice pokladu', 'Šmakův poklad'],
    nepratele: [
      { trpaslik_tezky: 5, trpaslik: 6 },
      { trpaslik_tezky: 6, trpaslik: 10 },
      { trpaslik_tezky: 8, trpaslik: 8 },
      { trpaslik: 18, trpaslik_tezky: 3 },
      { trpaslik_tezky: 10, trpaslik: 6 },
      { trpaslik_tezky: 12 },
      { trpaslik_tezky: 3 }
    ],
    vzhled: vzhled({ venku: false, klic: [0.72, 0.60, 0.48], smerN: sm(-0.35, 0.78, 0.5), okoli: [0.23, 0.185, 0.145], ohen: [1, 0.46, 0.13], mlha: [0.016, 0.011, 0.007], dal: 58, zare: [0.34, 0.13, 0.025], zareN: sm(0, -0.2, 1), nebe: [0.006, 0.004, 0.003], zem: { typ: 0, a: [0.055, 0.075, 0.062], b: [0.09, 0.10, 0.082], cesta: [0.26, 0.17, 0.06] }, tekut: [1.0, 0.17, 0.018], lava: true, hloubka: [0.28, 0.07, 0.012], opar: [0.24, 0.13, 0.05, 0.24], pocasi: { n: 120, vitr: [0.1, 0.7, 0.1], vel: 0.035, barva: [1.7, 0.75, 0.18, 0.8] } }),
    // láva Balrogovi neubližuje, naopak ho dobíjí
    krok(k, dt) {
      if (k.y > 1.5 || !vTekutine(k.D, k.x, k.z)) return;
      G.zar = Math.min(100, G.zar + 22 * dt);
      G.zB = Math.min(G.zBmax, G.zB + G.zBmax * 0.03 * dt);
      if (kazdych(k, 'lava', 6, dt)) napis(k, 'Láva tě sílí', '#ffb060');
    }
  },
  cirith_ungol: {
    n: 'Cirith Ungol',
    ruch: 'duchove', boss: 'odula', bossHp: 1.5, bossRany: 0.7, sila: 1.9, uroven: 18, vitez: 'Tma v tunelu utichla',
    siny: ['Nekonečné schody', 'Ústí tunelu', 'Pavoučí chodby', 'Líheň', 'Skřetí věž', 'Síň kostí', 'Odulino doupě'],
    nepratele: [
      { skret: 10 },
      { pavouk: 10 },
      { pavouk: 16 },
      { pavouk: 14 },
      { skret: 20 },
      { pavouk: 14, skret: 6 },
      { pavouk: 6 }
    ],
    vzhled: vzhled({ venku: false, klic: [0.62, 0.72, 0.92], smerN: sm(-0.3, 0.85, 0.4), okoli: [0.22, 0.26, 0.33], mlha: [0.012, 0.015, 0.021], dal: 34, zare: [0.10, 0.14, 0.2], zareN: sm(0, 0.2, 1), nebe: [0.004, 0.005, 0.009], zem: { typ: 3, a: [0.055, 0.056, 0.062], b: [0.085, 0.082, 0.085], cesta: [0.10, 0.095, 0.095] }, tekut: [0.05, 0.10, 0.02], opar: [0.13, 0.15, 0.18, 0.40], pocasi: { n: 60, vitr: [0.1, -0.15, 0.1], vel: 0.03, barva: [0.5, 0.55, 0.6, 0.5] } }),
    // pavučiny brzdí, dokud neshoří
    krok(k, dt) {
      if (!k.boj.nep.some(e => e.T.id === 'sit' && e.hp > 0 && Math.hypot(e.x - k.x, e.z - k.z) < 2.6)) return;
      k.zpomalen = Math.max(k.zpomalen, 0.35);
      if (kazdych(k, 'sit', 5, dt)) napis(k, 'Pavučina! Spal ji ohněm (3)', '#dfe6ee');
    }
  },
  minas_morgul: {
    n: 'Minas Morgul',
    ruch: 'duchove', boss: 'okridlenec', bossHp: 1.2, bossRany: 0.93, sila: 2.05, uroven: 21, vitez: 'Věž měsíce se otevřela', dalsi: 'minas_morgul_vez', dvere: 'Vejít do věže',
    siny: ['Morgulské údolí', 'Louka mrtvých květů', 'Bílý most', 'Brána s tesáky', 'Dolní město', 'Pod Věží měsíce'],
    nepratele: [
      { skret: 14 },
      { skret: 10, duch: 8 },
      { nazgul: 2, duch: 8 },
      { nazgul: 2, skret: 14 },
      { nazgul: 3, duch: 12 },
      { nazgul: 2, duch: 4 }
    ],
    vzhled: vzhled({ dalkaMlha: 0.17, klic: [0.62, 0.95, 0.80], smerN: sm(0.3, 0.7, 0.65), okoli: [0.20, 0.31, 0.26], ohen: [0.42, 1, 0.42], mlha: [0.030, 0.066, 0.050], dal: 50, zare: [0.30, 0.75, 0.45], zareN: sm(0, 0.25, 1), nebe: [0.010, 0.018, 0.020], mraky: 0.9, plamen: [[0.45, 1, 0.35], [0.05, 0.5, 0.12]], zem: { typ: 3, a: [0.045, 0.055, 0.052], b: [0.075, 0.085, 0.078], cesta: [0.22, 0.25, 0.235] }, tekut: [0.04, 0.16, 0.08], hloubka: [0.03, 0.11, 0.065], opar: [0.14, 0.42, 0.20, 0.42], pocasi: { n: 90, vitr: [0.3, 0.25, 0.2], vel: 0.04, barva: [0.3, 1.1, 0.45, 0.6] } }),
    // zelená mlha ubírá životy
    krok(k, dt) {
      const v = (k.D.mlhy || []).some(m => Math.hypot(m[0] - k.x, m[1] - k.z) < m[2]);
      if (!v || k.y > 3.5) return;
      ubirej(G.zBmax * 0.035, dt);
      if (kazdych(k, 'mlha', 3, dt)) napis(k, 'Jedovatá mlha!', '#8dff7a');
    }
  },
  minas_tirith: {
    n: 'Minas Tirith',
    ruch: 'valka', boss: 'aragorn', bossHp: 1.4, bossRany: 0.76, sila: 2.25, uroven: 24, vitez: 'Bílé město padlo',
    siny: ['Pelennor', 'První patro', 'Druhé patro', 'Třetí patro', 'Domy uzdravování', 'Citadela', 'Nádvoří Bílého stromu'],
    nepratele: [
      { gondor: 10, gondor_kopi: 6 },
      { gondor: 14, elf_luk: 3 },
      { gondor_kopi: 10, gondor: 8 },
      { gondor: 10, gondor_kopi: 4, legolas: 1 },
      { gondor: 10, gondor_kopi: 6, gimli: 1 },
      { gondor_kopi: 14, gondor: 8 },
      { gondor_kopi: 6 }
    ],
    vzhled: vzhled({ dalkaMlha: 0.2, klic: [0.95, 0.62, 0.42], smerN: sm(-0.55, 0.42, 0.5), okoli: [0.20, 0.21, 0.28], mlha: [0.105, 0.075, 0.070], dal: 78, zare: [1.0, 0.36, 0.11], zareN: sm(-0.5, 0.16, 0.8), nebe: [0.030, 0.034, 0.062], mraky: 0.9, zem: { typ: 0, a: [0.155, 0.150, 0.150], b: [0.225, 0.212, 0.200], cesta: [0.31, 0.295, 0.27] }, tekut: [0.05, 0.09, 0.13], hloubka: [0.25, 0.2, 0.18], opar: [0.17, 0.13, 0.12, 0.24], pocasi: { n: 130, vitr: [1.4, -0.3, 0.5], vel: 0.045, barva: [0.32, 0.29, 0.28, 0.85] } })
  },
  mordor: {
    n: 'Mordor',
    ruch: 'valka', boss: 'usta_saurona', bossHp: 1.9, bossRany: 0.77, sila: 2.5, uroven: 28, vitez: 'Barad-dûr otevřel brány', dalsi: 'barad_dur', dvere: 'Vejít do Barad-dûru',
    siny: ['Černá brána', 'Pláň Gorgoroth', 'Haradský tábor', 'Popelavé hřbety', 'Lávová pole', 'Most k Barad-dûru', 'Úpatí Temné věže'],
    nepratele: [
      { uruk: 10, troll_zbroj: 2 },
      { haradsky: 12, olifant: 1 },
      { haradsky: 18, olifant: 1 },
      { uruk: 12, uruk_kopi: 6, vrrk_jezdec: 3 },
      { troll_zbroj: 4, uruk: 10 },
      { troll_zbroj: 2, uruk_kopi: 12, nazgul: 1 },
      { uruk: 8 }
    ],
    vzhled: vzhled({ klic: [0.85, 0.52, 0.38], smerN: sm(0.35, 0.6, 0.7), okoli: [0.25, 0.18, 0.17], mlha: [0.062, 0.026, 0.017], dal: 66, zare: [1.5, 0.45, 0.10], zareN: sm(0.35, 0.10, 1), nebe: [0.035, 0.018, 0.018], mraky: 1, blesky: true, zem: { typ: 3, a: [0.062, 0.050, 0.047], b: [0.105, 0.082, 0.072], cesta: [0.12, 0.10, 0.09] }, tekut: [1.1, 0.14, 0.012], lava: true, hloubka: [0.32, 0.07, 0.01], opar: [0.20, 0.11, 0.08, 0.30], pocasi: { n: 260, vitr: [1.6, -0.5, 0.7], vel: 0.05, barva: [0.30, 0.24, 0.23, 0.85] } }),
    krok(k, dt) {
      if (k.y > 1.5 || !vTekutine(k.D, k.x, k.z)) return;
      G.zar = Math.min(100, G.zar + 22 * dt);
      G.zB = Math.min(G.zBmax, G.zB + G.zBmax * 0.03 * dt);
      if (kazdych(k, 'lava', 6, dt)) napis(k, 'Láva tě sílí', '#ffb060');
    }
  }
};
// Věže a další pokračování míst: vchází se do nich dveřmi (dalsi) po bossovi předchozí části, vzhled mají po něm; stavi je 3d/mista/veze.py
const TMA_HOR = { ...MISTA.most.vzhled };
MISTA.most.vitez = 'Most praskl';
Object.assign(MISTA.most, { scena: 'most', dal: 'pad', siny: MISTA.most.siny });
// tvary mezi dvěma vzhledy podle výšky (schodiště: dole tma hory, nahoře sníh a blesky)
const mich = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mich(v, b[i], t)) : typeof a === 'number' ? a + (b - a) * t : t < 0.5 ? a : b);
const DOLE = { klic: [0.50, 0.46, 0.54], okoli: [0.16, 0.14, 0.17], mlha: [0.014, 0.010, 0.013], dal: 52, zare: [0.25, 0.07, 0.015], nebe: [0.004, 0.003, 0.005], mraky: 0, opar: [0.10, 0.085, 0.09, 0.30] },
  NAHORE = { klic: [0.80, 0.90, 1.12], okoli: [0.24, 0.29, 0.38], mlha: [0.10, 0.125, 0.165], dal: 88, zare: [0.55, 0.65, 0.85], nebe: [0.022, 0.032, 0.058], mraky: 1, opar: [0.34, 0.40, 0.50, 0.26] };
const PRIDAVKY = {
  pad: {
    n: 'Propast pod mostem', rodic: 'most', ruch: 'vitr', boss: 'gandalf_pad', bossHp: 1.2, bossRany: 0.75, sila: 1.1, uroven: 5, vitez: 'Voda!', padlo: 'Dole se leskne hladina', scena: 'pad', dal: 'jezero',
    siny: ['Volný pád'], nepratele: [{}],
    vzhled: { ...TMA_HOR, pad: 46, klic: [0.62, 0.46, 0.44], okoli: [0.20, 0.14, 0.15], mlha: [0.030, 0.012, 0.010], dal: 60, stmav: -300, pocasi: { n: 420, vitr: [0, 24, 0], vel: 0.05, barva: [1.7, 0.7, 0.2, 0.9] } },
    krok(k) {
      const c = Math.cos(k.kamUhel), s = Math.sin(k.kamUhel);
      for (const e of k.boj.nep)
        if (e.hp > 0) {
          e.y = 1 + 0.5 * Math.sin(k.cas * 1.7);
          e.pad = 0.10 + 0.06 * Math.sin(k.cas * 2.3);
          // vítr ho odnáší do strany, ať se neschová za Balrogovými křídly
          const b = (e.x - k.x) * c - (e.z - k.z) * s;
          if (Math.abs(b) < 3.4) { const o = (b < 0 ? -1 : 1) * 0.07; e.x += c * o; e.z -= s * o; }
        }
    }
  },
  jezero: {
    n: 'Podzemní jezero', rodic: 'most', ruch: 'voda', boss: 'gandalf_jezero', bossHp: 1.2, bossRany: 0.85, sila: 1.15, uroven: 6, vitez: 'Čaroděj prchá na schody', padlo: 'Za ním!', dalsi: 'schody', dvere: 'Vystoupat Nekonečným schodištěm',
    siny: ['Bezedné jezero', 'Kořeny hor', 'Brána Nekonečného schodiště'],
    nepratele: [{ bezejmenny: 6 }, { bezejmenny: 16 }, { bezejmenny: 10 }],
    hori: () => 0,
    vzhled: { ...TMA_HOR, klic: [0.40, 0.56, 0.72], okoli: [0.11, 0.17, 0.22], ohen: [0.35, 0.75, 1], mlha: [0.008, 0.018, 0.026], dal: 48, zare: [0.03, 0.10, 0.16], plamen: [[0.35, 0.8, 1], [0.05, 0.2, 0.5]], tekut: [0.010, 0.045, 0.062], opar: [0.08, 0.16, 0.21, 0.40], pocasi: { n: 70, vitr: [0.1, -0.5, 0.1], vel: 0.03, barva: [0.35, 0.8, 1.1, 0.6] } },
    krok(k) {
      if (!k.hodiny) {
        k.hodiny = {};
        k.boj.oblaky.push(...Array.from({ length: 7 }, (_, i) => ({ x: k.x + Math.sin(i) * 3, z: k.z + Math.cos(i) * 3, t: -0.3 * i })));
        napis(k, 'Voda uhasila tvůj oheň!', '#9fdcff');
      }
    }
  },
  schody: {
    n: 'Nekonečné schodiště', rodic: 'most', ruch: 'vitr', boss: 'gandalf_vrchol', bossHp: 1, bossRany: 0.7, sila: 1.2, uroven: 7, vitez: 'Svrhni ho z hory!', padlo: 'Poslední rána', scena: 'vrchol',
    siny: ['Nejhlubší sklepení', 'Nekonečné schodiště', 'Durinova věž', 'Vrchol Zirakzigilu'],
    nepratele: [{ bezejmenny: 8 }, { skret: 18, bezejmenny: 6 }, { skret: 16 }, {}],
    hori: k => Math.min(1, 0.12 + k.boj.vys / 34),
    vzhled: { ...TMA_HOR, ...structuredClone(DOLE), venku: true, dno: -14, hloubka: [0.006, 0.006, 0.009], blesky: true, dalkaMlha: 0.2, pokryv: [0.75, 0.82, 0.95, 9], pocasi: { n: 380, vitr: [5, -2.4, 3], vel: 0.055, barva: [0.8, 0.88, 1, 0] } },
    krok(k) {
      const t = Math.max(0, Math.min(1, (k.boj.vys - 38) / 18)),
        W = k.D.vzhled;
      for (const j in DOLE) W[j] = mich(DOLE[j], NAHORE[j], t);
      [0.8, 0.88, 1, 0.9].forEach((v, i) => (W.pocasi.barva[i] = v * t));
      W.pokryv[3] = t > 0.6 ? 0.55 : 9;
      if (t > 0.9 && !k.hodiny) {
        k.hodiny = {};
        napis(k, 'Oheň zase hoří naplno!', '#ffb060');
      }
    }
  },
  temny_hvozd: {
    n: 'Temný hvozd', rodic: 'fangorn', ruch: 'les', boss: 'gandalf_bily', bossHp: 0.85, bossRany: 0.62, sila: 1.7, uroven: 14, vitez: 'Bílý plášť zčernal. Navěky.', podminka: 'schody',
    siny: ['Elfí stezka', 'Začarovaná řeka', 'Pavoučí hnízdo', 'Síně lesních elfů', 'Stíny Nekromanta', 'Dol Guldur'],
    nepratele: [{ pavouk: 8 }, { pavouk: 12, elf_luk: 4 }, { pavouk: 20 }, { elf_mec: 10, elf_luk: 8 }, { duch: 10, pavouk: 8 }, { duch: 6 }],
    vzhled: vzhled({ klic: [0.46, 0.66, 0.70], smerN: sm(0.4, 0.8, 0.45), okoli: [0.15, 0.20, 0.21], ohen: [0.9, 0.6, 0.28], mlha: [0.016, 0.028, 0.030], dal: 38, zare: [0.10, 0.18, 0.18], zareN: sm(0.3, 0.45, 1), nebe: [0.010, 0.017, 0.020], mesic: 1, zem: { typ: 2, a: [0.026, 0.036, 0.024], b: [0.055, 0.045, 0.032], cesta: [0.10, 0.085, 0.065] }, tekut: [0.006, 0.014, 0.018], pokryv: [0.028, 0.050, 0.030, 0.62], opar: [0.10, 0.16, 0.16, 0.44], pocasi: { n: 110, vitr: [0.3, 0.1, 0.2], vel: 0.045, barva: [0.5, 1.2, 0.6, 0.7] } }),
    krok(k) {
      if (k.hodiny) return;
      k.hodiny = {};
      napis(k, 'Nesejdi ze stezky…', '#a8e0c0');
    }
  }
};
Object.assign(MISTA, PRIDAVKY);
Object.assign(MISTA.fangorn, { dalsi: 'temny_hvozd', dvere: 'Do Temného hvozdu', podminka2: 'schody' });
Object.assign(MISTA.mordor, { dalsi: 'hora_osudu', dvere: 'Vystoupat na Horu osudu', vitez: 'Cesta k ohni je volná' });
const po = (rodic, L) => ({ rodic, ...L, vzhled: { ...MISTA[rodic].vzhled, dalkaMlha: 0.16, dno: -14, ...L.vzhled } });
Object.assign(MISTA, {
  minas_morgul_vez: po('minas_morgul', {
    n: 'Věž měsíce',
    ruch: 'duchove', boss: 'kral_nazgulu', bossHp: 1.1, bossRany: 0.83, sila: 2.1, uroven: 23, vitez: 'Žádný živý muž. Ale démon ano.',
    siny: ['Síň chrličů', 'Dolní schody', 'Horní schody', 'Trůn Krále nazgúlů'],
    nepratele: [{ duch: 8 }, { duch: 12, skret: 10, nazgul: 1 }, { nazgul: 3, duch: 6 }, { duch: 4 }],
    vzhled: { dal: 74, zem: { typ: 0, a: [0.085, 0.105, 0.096], b: [0.13, 0.155, 0.142], cesta: [0.22, 0.25, 0.235] } }
  }),
  orthank: po('zelezny_pas', {
    n: 'Orthank',
    ruch: 'dilny', boss: 'saruman', bossHp: 1.05, bossRany: 0.9, sila: 1.5, uroven: 12, vitez: 'Mnohobarevný čaroděj dohrál',
    siny: ['Vstupní síň', 'Černé schody', 'Knihovna a vyhlídky', 'Střecha čtyř rohů'],
    nepratele: [{ uruk: 8 }, { uruk: 12, uruk_kopi: 8 }, { uruk_kopi: 12, uruk: 6 }, { uruk: 4 }],
    vzhled: { dal: 78, lava: false, dno: -20, zem: { typ: 0, a: [0.040, 0.040, 0.047], b: [0.065, 0.064, 0.074], cesta: [0.09, 0.09, 0.10] } }
  }),
  hora_osudu: po('mordor', {
    n: 'Hora osudu',
    ruch: 'lava', boss: 'khamul', bossHp: 1.8, bossRany: 0.82, sila: 2.5, uroven: 29, vitez: 'Oheň hory tě uznal za pána', dalsi: 'barad_dur', dvere: 'Přeletět do Barad-dûru',
    siny: ['Úpatí hory', 'Sauronova cesta', 'Horní serpentiny', 'Sammath Naur'],
    nepratele: [{ uruk: 10, troll_zbroj: 1 }, { uruk: 10, uruk_kopi: 6 }, { uruk_kopi: 10, troll_zbroj: 2 }, { nazgul: 2 }],
    vzhled: { dal: 86, dno: -12, tekut: [1.25, 0.20, 0.016], mlha: [0.075, 0.026, 0.014] },
    druhy2: ['frodo'],
    krok(k, dt) {
      MISTA.mordor.krok(k, dt);
      frodoKrok(k, dt);
    },
    ukol: frodoUkol
  }),
  barad_dur: po('mordor', {
    n: 'Barad-dûr',
    ruch: 'lava', boss: 'sauron', bossHp: 1.5, bossRany: 0.87, sila: 2.6, uroven: 30, vitez: 'Nový Temný pán: ty', krok: konecKrok,
    siny: ['Železná síň', 'Schody z ohně', 'Horní bašty', 'Pod Okem'],
    nepratele: [{ uruk: 10, troll_zbroj: 1 }, { uruk: 10, uruk_kopi: 8, haradsky: 6 }, { troll_zbroj: 2, uruk_kopi: 8, nazgul: 1 }, { uruk: 4 }],
    vzhled: { dal: 92, dno: -18, zem: { typ: 0, a: [0.050, 0.042, 0.042], b: [0.082, 0.066, 0.062], cesta: [0.12, 0.10, 0.09] } }
  })
});
// místa z „bible“ Hry 1 (mapy 3d/mista/dalsi.py): Amon Hen, Šedé přístavy, tajný Starý hvozd a obrana mithrilu
const LOV = 210; // s, než Společenstvo odrazí lodě
Object.assign(MISTA, {
  amon_hen: {
    n: 'Amon Hen',
    ruch: 'les', hudba: 'roklinka', boss: 'boromir', bossHp: 1, bossRany: 0.6, sila: 1.38, uroven: 9, vitez: 'Společenstvo se rozpadlo',
    siny: ['Břeh Anduiny', 'Parth Galen', 'Lesní svah', 'Staré schody', 'Stolec Vidění'],
    nepratele: [{ vrrk: 9 }, { vrrk: 8, vrrk_jezdec: 2, skret: 4 }, { uruk: 8, vrrk: 6, vrrk_jezdec: 2 }, { uruk: 10, elf_luk: 4, vrrk_jezdec: 2 }, { gondor: 6, elf_luk: 3 }],
    vzhled: { ...MISTA.roklinka.vzhled, klic: [0.98, 0.80, 0.62], smerN: sm(-0.6, 0.42, 0.5), okoli: [0.20, 0.19, 0.22], mlha: [0.075, 0.058, 0.048], dal: 62, zare: [0.95, 0.42, 0.14], zareN: sm(-0.6, 0.14, 0.7), nebe: [0.035, 0.032, 0.05], hvezdy: 0.2, mesic: 0, mraky: 0.75, zem: { typ: 2, a: [0.055, 0.066, 0.030], b: [0.105, 0.080, 0.042], cesta: [0.22, 0.20, 0.17] }, opar: [0.40, 0.30, 0.22, 0.18] },
    krok(k, dt) {
      if (!k.hodiny) {
        k.hodiny = {};
        k.lovT = LOV;
        napis(k, 'Vrrci mají stopu: dožeň Společenstvo!', '#ffe0a0');
      }
      if (k.boj.boss) {
        if (k.lovT > 0) {
          G.zlato += 600;
          P.zlato += 600;
          ulozPostavu();
          napis(k, 'Dohnal jsi je včas: +600 zlata', '#ffd23a');
        }
        k.lovT = 0;
      } else if (k.lovT > 0 && (k.lovT -= dt) <= 0) napis(k, 'Lodě odrazily. Boromir ale zůstal.', '#c8d8e8');
    },
    lov: k => (k.lovT > 0 ? `Lodě odrazí za ${Math.floor(k.lovT / 60)}:${String(Math.floor(k.lovT % 60)).padStart(2, '0')}. ` : '')
  },
  pristavy: {
    n: 'Šedé přístavy',
    ruch: 'voda', hudba: 'schody', boss: 'cirdan', bossHp: 1.4, bossRany: 0.72, sila: 1.84, uroven: 17, vitez: 'Žádná loď už neodpluje', padlo: 'Lodníci šeptají o Starém hvozdu…',
    siny: ['Cesta z Věžových vrchů', 'Mithlond', 'Přístavní čtvrť', 'Loděnice', 'Záliv Lhûn'],
    nepratele: [{ elf_luk: 5, elf_mec: 5 }, { elf_mec: 12, elf_luk: 5 }, { elf_mec: 14, elf_luk: 8 }, { elf_mec: 14, elf_luk: 7 }, { elf_mec: 8, elf_luk: 6 }],
    vzhled: { ...MISTA.roklinka.vzhled, klic: [0.70, 0.80, 1.02], smerN: sm(0.35, 0.55, 0.75), okoli: [0.20, 0.225, 0.30], mlha: [0.060, 0.074, 0.100], dal: 72, zare: [0.75, 0.62, 0.55], zareN: sm(0.1, 0.13, 1), nebe: [0.022, 0.030, 0.055], hvezdy: 0.7, mesic: 1.6, mraky: 0.5, zem: { typ: 0, a: [0.105, 0.112, 0.125], b: [0.16, 0.165, 0.175], cesta: [0.30, 0.31, 0.33] }, tekut: [0.020, 0.055, 0.085], hloubka: [0.035, 0.065, 0.095], opar: [0.34, 0.40, 0.50, 0.24], pocasi: { n: 90, vitr: [1.2, -0.5, -0.5], vel: 0.05, barva: [0.7, 0.8, 1, 0.5] }, teren: [4, 40] },
    krok(k) {
      if (k.hodiny) return;
      k.hodiny = {};
      napis(k, 'Poslední elfové čekají na loď na Západ', '#cfe6ff');
    }
  },
  stary_hvozd: {
    n: 'Starý hvozd',
    ruch: 'les', hudba: 'fangorn', boss: 'bombadil', bossHp: 1, bossRany: 0.72, sila: 1.95, uroven: 19, vitez: 'Tom se směje a tančí dál', padlo: 'Dostal jsi pero: běháš o 8 % rychleji', scena: 'tom', podminka: 'pristavy',
    siny: ['Vysoká mez', 'Paseka ohňů', 'Mohylové vrchy', 'Opletnice', 'Dům Toma Bombadila'],
    nepratele: [{ huorn: 5, pavouk: 4 }, { huorn: 9, pavouk: 5 }, { duch: 14 }, { huorn: 12, pavouk: 6 }, { huorn: 3 }],
    druhy2: ['leknin', 'duch'],
    lekniny: [[30, 190], [66, 188], [40, 212], [60, 178], [36, 178]],
    vzhled: { ...MISTA.fangorn.vzhled, klic: [1.02, 0.92, 0.62], smerN: sm(0.5, 0.55, 0.5), okoli: [0.23, 0.26, 0.19], mlha: [0.050, 0.056, 0.036], dal: 44, zare: [0.62, 0.50, 0.22], zareN: sm(0.5, 0.3, 0.7), zem: { typ: 2, a: [0.045, 0.066, 0.024], b: [0.100, 0.076, 0.034], cesta: [0.15, 0.115, 0.07] } },
    krok(k, dt) {
      if (!k.hodiny) {
        k.hodiny = {};
        k.D.lekniny = MISTA.stary_hvozd.lekniny;
        napis(k, 'Stromy tu poslouchají. A někdo si zpívá…', '#d8f0a0');
      }
      // mohyly studí: zahřeje jen oheň
      if (k.boj.sin === 2 && !k.boj.hotovo && !(k.ohen >= 0) && !uOhne(k, 6)) {
        ubirej(G.zBmax * 0.012, dt);
        if (kazdych(k, 'mohyly', 9, dt)) napis(k, 'Chlad mohyl! Drž se u ohně', '#a8d8f0');
      }
    }
  },
  zily: {
    n: 'Mithrilové žíly', kus: 0, znovu: true, // po prohře rovnou znovu sem
    ruch: 'dilny', hudba: 'most', boss: 'dain', bossHp: 1.3, bossRany: 0.6, sila: 1.35, uroven: 9, vitez: 'Mithril zůstal Balrogovi',
    siny: ['Mithrilové žíly'],
    nepratele: [{}],
    druhy2: ['havir', 'trpaslik', 'trpaslik_kuse', 'trpaslik_tezky', 'zila', 'prach'],
    vzhled: { ...MORIA, dal: 74, klic: [0.52, 0.56, 0.68], okoli: [0.17, 0.18, 0.215], mlha: [0.014, 0.015, 0.021], zare: [0.10, 0.12, 0.17], opar: [0.12, 0.13, 0.16, 0.22] },
    krok(k, dt) {
      zilyKrok(k, dt);
      if (k.boj.hotovo) zilyOdmena(k);
    },
    ukol: zilyUkol
  }
});
// koho je potřeba stáhnout: tabulka místa, boss, jeho posily a věci na mapě
const POSILY = { boromir: ['gondor'], dain: ['trpaslik_tezky'], khamul: ['duch', 'nazgul'], gandalf_vrchol: [], kral_nazgulu: ['duch'], ugluk: ['uruk'], usta_saurona: ['troll_zbroj'], angmar: ['duch'], saruman: ['uruk', 'uruk_kopi'], stromovous: ['huorn'], odula: ['pavouk', 'kokon', 'sit'], aragorn: ['duch', 'vrata'], sauron: ['nazgul', 'vrata'] };
for (const id in MISTA) {
  const L = MISTA[id];
  L.dil ||= L.rodic; // pokračování jiného místa
  L.druhy = [...new Set([...L.nepratele.flatMap(Object.keys), L.boss, ...(POSILY[L.boss] || []), ...(L.druhy2 || []), 'vrata'])].filter(j => DRUHY[j].model || DRUHY[j].sTrollem);
  L.start = [0, 0, 0];
  L.mista = [];
  L.lide = [];
}
// po stažení mapy: start, portály a vzhled
export function poskladej(L, D) {
  const id = Object.keys(MISTA).find(j => MISTA[j] === L),
    [x, z, u] = D.start;
  D.vzhled = L.vzhled;
  // začíná o pár kroků dál od zdi, ať má kamera za zády místo
  const kus = L.vzhled.pad ? 0 : (L.kus ?? 7);
  L.start = [x + Math.sin(u) * kus, z + Math.cos(u) * kus, u];
  L.mista = [
    ...(L.vyuka ? [] : [{ x: x - Math.sin(u) * 5, z: z - Math.cos(u) * 5, r: 3.6, vys: 6.4, n: 'Moria', akce: 'Zpátky do Morie', jdi: 'mesto' }]),
    { x: D.vychod[0], z: D.vychod[1], r: 4.5, vys: 6.4, n: 'Moria', akce: 'Zpátky do Morie', jdi: 'mesto', po: true },
    L.vyuka
      ? null
      : L.dalsi
      ? { x: D.vychod[2], z: D.vychod[3], r: 4.5, vys: 6.4, n: MISTA[L.dalsi].n, akce: L.dvere, jdi: L.dalsi, stejne: true, podminka: L.podminka2, po: true }
      : { x: D.vychod[2], z: D.vychod[3], r: 4.5, vys: 6.4, n: 'Znovu a těžší', akce: 'Znovu (těžší kolo)', jdi: L.rodic || id, dal: true, po: true }
  ].filter(Boolean);
}

// vlhko (louže a lesklý kámen, 0–1) a okřehek na bažinách [barva, kolik ho je], viz F a F_ZEM v misto.js
for (const [id, mokro, okrehek] of [['most', 0.4], ['jezero', 0.85], ['brana', 0.8], ['schody', 0.4], ['angmar', 0.12], ['roklinka', 0.3, [0.06, 0.085, 0.03, 0.25]], ['zelezny_pas', 0.55], ['orthank', 0.25], ['fangorn', 0.5, [0.075, 0.105, 0.030, 0.8]],
  ['temny_hvozd', 0.6, [0.050, 0.070, 0.028, 0.75]], ['cirith_ungol', 0.6], ['minas_morgul', 0.55, [0.055, 0.105, 0.055, 0.5]], ['minas_morgul_vez', 0.35], ['minas_tirith', 0.42], ['amon_hen', 0.3], ['pristavy', 0.6], ['stary_hvozd', 0.45, [0.070, 0.105, 0.032, 0.6]], ['zily', 0.4]])
  if (MISTA[id]) Object.assign(MISTA[id].vzhled, { mokro }, okrehek && { okrehek });
MORIA.mokro = 0.22;
SINE.mokro = 0.4;
