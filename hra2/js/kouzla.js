/* Kouzla bossů podle Tolkienova světa. Každé má jen jeden boss (T.kouzla v druhy.js); jak se vedou, je v boss.js.
   cd = s dobíjení · dosah = [od, do] m · poza = klíč KOUZLIT (utoky.js) · hlaska = co se ukáže · rychle = kratší nápřah
   udelej(k, e, zlost) při vypuštění · prubeh(k, e, dt) po dobu poza.trva. Všechno se musí dát vidět předem a uhnout. */
import { sila, FIALOVA, hrozbaNa, kolem, LED, nah, OHEN, prstenec, preskoc, RUNA, strel, strelNa, SVETLO, tlama, vejir, vMistnosti, VODA, ZELENA, ZLATA, JED, HNEDA } from './boss.js';
import { G, text, zranBalroga } from './souboj.js';
import { dejStit } from './povahy.js';
import { zvuk } from './zvuky.js';

const naK = (k, e) => Math.atan2(k.x - e.x, k.z - e.z);
// řada kruhů od bosse směrem u: n kruhů po kroku m
const rada = (k, e, u, n, m, r, T, dmg, o = {}, za = 0.07, od = 1) => {
  for (let i = od; i < n + od; i++) hrozbaNa(k.boj, e.x + Math.sin(u) * i * m, e.z + Math.cos(u) * i * m, r, T, dmg, { ...o, za: (o.za || 0) + i * za });
};
// pás přes celé bojiště skrz Balroga ve směru u
const pas = (k, u, r, T, dmg, o = {}, delka = 9, za = 0.03) => {
  for (let i = -delka; i <= delka; i++) {
    const x = k.x + Math.sin(u) * i * r * 1.25,
      z = k.z + Math.cos(u) * i * r * 1.25;
    if (vMistnosti(k, x, z)) hrozbaNa(k.boj, x, z, r, T, dmg, { ...o, za: (o.za || 0) + (i + delka) * za });
  }
};
const slovo = (k, s, b = '#ffd24a') => text(k.bTelo[0], k.bTelo[1] - 80, s, b);
const pritahni = (k, e, v) => {
  const d = Math.hypot(e.x - k.x, e.z - k.z) || 1;
  k.odhozX = ((e.x - k.x) / d) * v;
  k.odhozZ = ((e.z - k.z) / d) * v;
};
const vypad = (k, e, T, dmg, o = {}) => (e.let = { t: 0, T, x: e.x, z: e.z, kx: k.x, kz: k.z, dmg, ...o });

export const KOUZLA = {
  // ---- Jeskynní troll: rozběhne se rovně (kdo ho pustí do zdi, má ho na zemi) a švihne řetězem ----
  rozbeh: { cd: 11, dosah: [6, 32], poza: 'rev', hlaska: 'Rozběhl se! Uhni', udelej(k, e) {
    const u = naK(k, e);
    let l = 2,
      zed = false;
    for (; l < Math.hypot(k.x - e.x, k.z - e.z) + 12; l += 0.5) if (!vMistnosti(k, e.x + Math.sin(u) * (l + 1.2), e.z + Math.cos(u) * (l + 1.2))) { zed = true; break; }
    vypad(k, e, l / 15, 330, { kx: e.x + Math.sin(u) * l, kz: e.z + Math.cos(u) * l, presne: true, konec(q, f) {
      if (!zed) return;
      f.zlom = 1;
      q.otres = 1;
      q.boj.hlaska(q, f, 'Narazil do zdi!');
    } });
  } },
  retez: { cd: 8, dosah: [3, 15], poza: 'obe', hlaska: 'Švihá řetězem!', udelej: (k, e) => rada(k, e, naK(k, e), 7, 2.1, 1.5, 0.5, 130, { b: [1, 0.55, 0.15], trefi: q => (pritahni(q, e, 26), slovo(q, 'Chytil tě řetězem!')) }, 0.02) },

  // ---- Durin: runy, úder do hory, sekera, která se vrací ----
  runy: { cd: 8, dosah: [0, 20], poza: 'obe', hlaska: 'Runy Khazad-dûmu!', udelej(k, e, z) {
    const n = z ? 6 : 4;
    for (let j = 0; j < n; j++) rada(k, e, naK(k, e) + (j / n) * 6.283, 6, 2.5, 1.5, 1.15, 150, { b: RUNA, blesk: true }, 0.05);
  } },
  kladivo: { cd: 10, dosah: [0, 14], poza: 'obe', hlaska: 'Hora se třese! Vyskoč!', udelej: (k, e) => (prstenec(k, e, { v: 8.5, dmg: 150, b: ZLATA }), hrozbaNa(k.boj, e.x, e.z, 3.4, 0.1, 150, { otres: true })) },
  sekera: { cd: 7, dosah: [5, 22], poza: 'ruka', hlaska: 'Durinova sekera!', udelej: (k, e) => strelNa(k, e, { v: 17, vys: 1.8, r: 0.75, dmg: 160, b: [1.1, 1, 0.8], zivot: 4, zpet: e, obrat: 0.95, v0: 17 }) },

  // ---- Gandalf Šedý na mostě: blesky, hořící šišky, Tajný oheň, „Neprojdeš!“ ----
  blesk: { cd: 7, dosah: [0, 26], poza: 'hul', udelej: (k, e, z) => kolem(k, z ? 7 : 4, 8, (x, za, i) => hrozbaNa(k.boj, x, za, 2.4, 1.05, 170, { za: i * 0.16, b: SVETLO, blesk: true })) },
  sisky: { cd: 6, dosah: [6, 28], poza: 'ruka', hlaska: 'Hořící šišky!', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 7 : 4); i++) strelNa(k, e, { uhel: nah(-0.35, 0.35), v: nah(11, 16), tiha: 17, dmg: 120, r: 0.32, b: i % 2 ? [0.5, 0.75, 1.6] : [0.4, 1.4, 0.4], dopad: 2.2, ohen: true, za: i * 0.12 });
  } },
  tajny_ohen: { cd: 21, dosah: [0, 40], poza: 'hul', hlaska: 'Jsem služebník Tajného ohně!', udelej: (k, e) => dejStit(e, 0.08, [1.1, 1.2, 1.5], { mec: 2.4, mec3: 3, zriceni: 2.4, bic: 0.5 }, 'Štít světla') },
  // tlaková vlna odhodí Balroga
  odraz: { cd: 14, dosah: [0, 9], poza: 'obe', hlaska: 'Neprojdeš!', udelej(k, e) {
    const d = Math.hypot(k.x - e.x, k.z - e.z) || 1;
    k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 9 };
    k.otres = 0.9;
    zvuk('vlna_ohne', { ...e, vyska: 1.3, sila: 1.4 });
    if (d < 9.5 && k.y < 3) hrozbaNa(k.boj, k.x, k.z, 2, 0.01, 150, { trefi: q => pritahni(q, e, -26) });
  } },
  // ---- v pádu ----
  slunecni_kruh: { cd: 7, dosah: [0, 40], poza: 'hul', udelej: (k, e, z) => {
    const n = z ? 18 : 12;
    for (let i = 0; i < n; i++) strel(k.boj, { x: e.x, y: 2.6, z: e.z, vx: Math.sin((i / n) * 6.283) * 11, vy: 0, vz: Math.cos((i / n) * 6.283) * 11, r: 0.45, dmg: 110, b: SVETLO });
  } },
  vypad: { cd: 5, dosah: [5, 16], poza: 'ruka', rychle: true, udelej: (k, e) => (vypad(k, e, 0.34, 230), zvuk('kridla', { ...e, vyska: 1.5 })) },
  glamdring: { cd: 6, dosah: [2, 18], poza: 'ruka', hlaska: 'Glamdring!', udelej: (k, e, z) => {
    for (const o of z ? [0.78, -0.78, 0] : [0.78, -0.78]) for (let i = -4; i < 5; i++) {
      const u = naK(k, e);
      strel(k.boj, { x: e.x + Math.sin(u) * 1.5 + Math.cos(u) * i * 0.5, y: 2.4 + i * Math.sin(o) * 0.55, z: e.z + Math.cos(u) * 1.5 - Math.sin(u) * i * 0.5, vx: Math.sin(u) * 17, vy: 0, vz: Math.cos(u) * 17, r: 0.36, dmg: 120, b: [0.5, 0.9, 1.6], zivot: 1.5, za: Math.abs(o) < 0.1 ? 0.35 : o < 0 ? 0.18 : 0 });
    }
  } },
  // ---- v jezeře: blesk do vody se rozběhne po hladině, pára tryská pod nohama ----
  blesk_do_vody: { cd: 7, dosah: [0, 30], poza: 'hul', hlaska: 'Blesk do vody! Vyskoč', udelej: (k, e, z) => kolem(k, z ? 3 : 2, 9, (x, za, i) => hrozbaNa(k.boj, x, za, 1.8, 1, 150, { za: i * 0.7, b: SVETLO, blesk: true, pak: (q, h) => prstenec(q, e, { x: h.x, z: h.z, r: 0.6, v: 9, max: 15, dmg: 130, b: [0.5, 0.9, 1.6] }) })) },
  para: { cd: 9, dosah: [0, 40], poza: 'obe', hlaska: 'Voda vře! Nezastavuj se', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 9 : 6); i++) hrozbaNa(k.boj, k.x, k.z, 2.1, 0.62, 130, { za: 0.1 + i * 0.36, sleduj: true, b: [0.75, 0.9, 1], blesk: true });
  } },
  clona: { cd: 12, dosah: [0, 14], poza: 'hul', hlaska: 'Zmizel v páře', rychle: true, udelej: (k, e) => (preskoc(k, e, 9), dejStit(e, 0.04, [0.5, 0.8, 1], { mec: 2, mec3: 2.5 }, 'Vodní clona')) },
  // ---- na vrcholu ----
  bourka: { cd: 9, dosah: [0, 34], poza: 'hul', hlaska: 'Bouře nad Zirakzigilem!', udelej: (k, e, z) => kolem(k, z ? 13 : 8, 11, (x, za, i) => hrozbaNa(k.boj, x, za, 2.6, 1.1, 180, { za: i * 0.2, b: SVETLO, blesk: true })) },
  lavina: { cd: 12, dosah: [0, 40], poza: 'obe', hlaska: 'Lavina! Najdi mezeru', udelej(k, e) {
    const u = naK(k, e),
      mez = Math.round(nah(-3, 3));
    for (let i = -7; i < 8; i++) {
      if (Math.abs(i - mez) < 2) continue;
      const x = k.x - Math.sin(u) * 13 + Math.cos(u) * i * 1.9,
        z = k.z - Math.cos(u) * 13 - Math.sin(u) * i * 1.9;
      strel(k.boj, { x, y: 1, z, vx: Math.sin(u) * 9.5, vy: 0, vz: Math.cos(u) * 9.5, r: 0.95, dmg: 170, b: [0.75, 0.88, 1.05], zivot: 3.2, smouha: 0.03, volne: true });
    }
  } },
  posledni_sily: { cd: 13, dosah: [0, 12], poza: 'obe', hlaska: 'Poslední síly!', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 3 : 2); i++) prstenec(k, e, { r: 1 - i * 7, v: 11, dmg: 170, b: SVETLO });
  } },

  // ---- Gandalf Bílý: zlomí zbraň, úsvit, orlové ----
  zlomeni: { cd: 15, dosah: [4, 30], poza: 'hul', hlaska: 'Tvá zbraň je zlomena!', udelej: (k, e) => vejir(k, e, 3, 0.5, { v: 14, dmg: 90, r: 0.7, b: SVETLO, trefi: q => ((q.bezMece = 6), slovo(q, 'Meč na chvíli zlomen!', '#cfe4ff')) }) },
  usvit: { cd: 10, dosah: [0, 26], poza: 'hul', hlaska: 'Pohleď k východu!', udelej(k, e, z) {
    const u = naK(k, e),
      s = Math.random() < 0.5 ? 1 : -1;
    for (let j = 0; j < 6; j++) rada(k, e, u + s * (j - 2.5) * 0.3, 7, 2.7, 1.65, 0.8, 170, { za: j * (z ? 0.16 : 0.22), b: ZLATA, blesk: true }, 0.01);
  } },
  orli: { cd: 16, dosah: [0, 60], poza: 'obe', hlaska: 'Orli letí!', udelej(k, e, z) {
    for (let i = 0; i < (z ? 4 : 3); i++) {
      const u = nah(0, 6.283),
        T = 1.15 + i * 0.75;
      pas(k, u, 2.3, T, 200, { b: [0.75, 0.55, 0.3] }, 7, 0.02);
      for (let j = -4; j < 5; j++) strel(k.boj, { x: k.x - Math.sin(u) * 22 + Math.cos(u) * j * 0.8, y: 1.8 + Math.abs(j) * 0.45, z: k.z - Math.cos(u) * 22 - Math.sin(u) * j * 0.8, vx: Math.sin(u) * 26, vy: 0, vz: Math.cos(u) * 26, r: 0.62, dmg: 0, b: [0.34, 0.2, 0.09], zivot: 1.9, smouha: 0.05, za: T - 0.7, volne: true });
    }
    zvuk('skret_rev', { ...e, vyska: 2.3, sila: 2 });
  } },
  stinovlas: { cd: 9, dosah: [8, 34], poza: 'ruka', rychle: true, hlaska: 'Jako Stínovlas!', udelej: (k, e) => {
    vypad(k, e, 0.45, 210, { prubeh: (q, f) => q.boj.takt(f, 0.05) && hrozbaNa(q.boj, f.x, f.z, 1.5, 0.7, 90, { b: SVETLO, blesk: true }) });
  } },

  // ---- Šmak ----
  dech: { cd: 9, dosah: [3, 24], poza: 'dech', hlaska: 'Dračí oheň!', prubeh(k, e) {
    if (!k.boj.takt(e, 0.045)) return;
    const u = e.uhel + e.poza[1] * 0.75 + nah(-0.1, 0.1),
      { vys, vpred } = tlama(e);
    strel(k.boj, { x: e.x + Math.sin(u) * vpred, y: vys, z: e.z + Math.cos(u) * vpred, vx: Math.sin(u) * 21, vy: -vys * 0.9, vz: Math.cos(u) * 21, r: nah(0.6, 1.1), dmg: 95, b: OHEN, zivot: 1.05, ohen: Math.random() < 0.16 });
  } },
  nalet: { cd: 17, dosah: [0, 45], poza: 'rev', rychle: true, hlaska: 'Vzlétá!', udelej: (k, e) => ((e.vzduch = { t: 0, u: naK(k, e), x: e.x, z: e.z }), zvuk('kridla', { ...e, vyska: 0.5, sila: 2.5 })) },
  poklad: { cd: 12, dosah: [0, 40], poza: 'obe', hlaska: 'Můj poklad!', udelej: (k, e, z) => {
    prstenec(k, e, { b: ZLATA, dmg: 190, v: 10 });
    for (let i = 0; i < (z ? 26 : 16); i++) {
      const u = nah(0, 6.283),
        r = nah(3, 15);
      strel(k.boj, { x: e.x, y: 3, z: e.z, vx: (Math.sin(u) * r) / 1.3, vy: 12, vz: (Math.cos(u) * r) / 1.3, tiha: 21, r: nah(0.18, 0.34), dmg: 90, b: [2, 1.35, 0.3], smouha: 0.03 });
    }
  } },
  draci_rec: { cd: 15, dosah: [6, 30], poza: 'dech', hlaska: 'Pojď blíž… ucítím tě', prubeh(k, e, dt) {
    // dračí řeč táhne k jeho čelistem, úskok ji přeruší
    if (G.nezr > 0) return;
    const d = Math.hypot(e.x - k.x, e.z - k.z) || 1;
    if (d > e.T.tl + 2) (k.x += ((e.x - k.x) / d) * 7.5 * dt), (k.z += ((e.z - k.z) / d) * 7.5 * dt);
    if (k.boj.takt(e, 0.06)) strel(k.boj, { x: k.x + nah(-1, 1), y: nah(0.5, 4), z: k.z + nah(-1, 1), vx: (e.x - k.x) / d * 9, vy: 0.5, vz: (e.z - k.z) / d * 9, r: 0.14, dmg: 0, b: [2, 1.2, 0.2], zivot: 0.5 });
  } },

  // ---- Angmar: led a mohyly ----
  ledove_ostny: { cd: 6, dosah: [3, 28], poza: 'ruka', udelej: (k, e, z) => {
    for (const o of z ? [-0.35, 0, 0.35] : [0]) rada(k, e, naK(k, e) + o, 10, 2.3, 1.7, 0.65, 150, { b: LED, blesk: true }, 0.09);
  } },
  snehova_boure: { cd: 12, dosah: [0, 30], poza: 'obe', hlaska: 'Vánice z Forodwaithu!', udelej: (k, e, z) => kolem(k, z ? 14 : 9, 13, (x, za, i) => hrozbaNa(k.boj, x, za, 2.6, 1.2, 120, { za: i * 0.22, b: LED, blesk: true, zpomal: 1.5 })) },
  mohyly: { cd: 24, dosah: [0, 40], poza: 'obe', hlaska: 'Mohyly se otevírají!', udelej: (k, e, z) => k.boj.privolej(k, 'duch', z ? 6 : 4, e) },
  ledova_klec: { cd: 13, dosah: [0, 34], poza: 'ruka', hlaska: 'Ledová klec! Vyběhni mezerou', udelej(k) {
    const u0 = nah(0, 6.283),
      [x, z] = [k.x, k.z];
    for (let i = 0; i < 9; i++) hrozbaNa(k.boj, x + Math.sin(u0 + i * 0.6) * 5.2, z + Math.cos(u0 + i * 0.6) * 5.2, 1.7, 0.9, 150, { b: LED, blesk: true, zpomal: 1.2 });
    hrozbaNa(k.boj, x, z, 5, 2, 230, { b: [0.5, 0.9, 1.4], blesk: true });
  } },

  // ---- Glorfindel: Přemožitel Balrogů z Gondolinu ----
  zlaty_postoj: { cd: 10, dosah: [0, 14], poza: 'ruka', rychle: true, hlaska: 'Zlatý postoj: neútoč!', udelej: (k, e) => (e.postoj = 1.9) },
  asfaloth: { cd: 12, dosah: [0, 40], poza: 'ruka', hlaska: 'Asfaloth! Běž z cesty', udelej(k, e, z) {
    for (let i = 0; i < (z ? 2 : 1); i++) {
      const u = naK(k, e) + i * 1.57;
      pas(k, u, 2.2, 1 + i * 0.6, 230, { b: ZLATA, blesk: true }, 8, 0.05);
    }
  } },
  slunce: { cd: 11, dosah: [0, 26], poza: 'obe', hlaska: 'Světlo Vysokých elfů!', udelej: (k, e, z) => {
    const n = z ? 16 : 10;
    for (let i = 0; i < n; i++) strel(k.boj, { x: e.x, y: 2, z: e.z, vx: Math.sin((i / n) * 6.283) * 12, vy: 0, vz: Math.cos((i / n) * 6.283) * 12, r: 0.5, dmg: 130, b: ZLATA });
    kolem(k, 3, 6, (x, za) => hrozbaNa(k.boj, x, za, 3, 1.1, 190, { b: ZLATA, blesk: true }));
  } },
  pad_gondolinu: { cd: 16, dosah: [6, 20], poza: 'rev', rychle: true, hlaska: 'Za Gondolin!', udelej(k, e) {
    vypad(k, e, 0.8, 0, { vys: 6 });
    hrozbaNa(k.boj, k.x, k.z, 4.4, 0.8, 260, { otres: true, b: ZLATA });
  } },

  // ---- Uglúk: nálože, lektvar, beran ----
  nalozi: { cd: 8, dosah: [5, 30], poza: 'ruka', hlaska: 'Oheň z Orthanku! Pryč od náloží', udelej: (k, e, z) => {
    for (let i = 0; i < (z ? 4 : 3); i++) strelNa(k, e, { uhel: (i - (z ? 1.5 : 1)) * 0.3, v: 13, tiha: 15, dmg: 0, r: 0.55, b: [0.5, 0.1, 0.02], poDopadu: s => hrozbaNa(k.boj, s.x, s.z, 3.9, 1.15, 260, { otres: true, ohen: true, b: OHEN }) });
  } },
  skuruti: { cd: 26, dosah: [0, 40], poza: 'obe', hlaska: 'Bojující Uruk-hai, ke mně!', udelej: (k, e, z) => k.boj.privolej(k, 'uruk', z ? 5 : 3, e) },
  lektvar: { cd: 20, dosah: [0, 40], poza: 'rev', rychle: true, hlaska: 'Pije skřetí lektvar! Mlať do něj', udelej: (k, e) => (e.pije = { t: 2.8, vydrzi: e.hpMax * 0.022 }) },
  beran: { cd: 9, dosah: [5, 20], poza: 'ruka', rychle: true, hlaska: 'Trojitý výpad!', udelej(k, e, z) {
    let n = z ? 4 : 3;
    const dal = (q, f) => {
      if (--n < 1 || q.boj.hotovo) return;
      hrozbaNa(q.boj, f.x, f.z, 1.6, 0.3, 0, { klam: true });
      vypad(q, f, 0.42, 190, { konec: dal });
    };
    vypad(k, e, 0.42, 190, { konec: dal });
  } },

  // ---- Saruman: hlas, oheň Orthanku, vrány, kameny věže ----
  hlas: { cd: 13, dosah: [0, 40], poza: 'hul', hlaska: 'Poslouchej můj hlas…', udelej: (k, e) => {
    for (let i = 0; i < 2; i++) prstenec(k, e, { r: 1 - i * 8, v: 10, max: 30, dmg: 60, b: FIALOVA, trefi: q => ((q.obracene = 3.5), slovo(q, 'Hlas tě mate: směry jsou naopak!', '#d9b0ff')) });
  } },
  ohen_orthanku: { cd: 5.5, dosah: [3, 30], poza: 'ruka', udelej: (k, e, z) => vejir(k, e, z ? 9 : 5, 1, { v: 17, dmg: 130, r: 0.5, b: OHEN }) },
  vrany: { cd: 11, dosah: [0, 40], poza: 'hul', hlaska: 'Crebain z Vrchoviny!', udelej(k, e, z) {
    const u = naK(k, e) + nah(-0.8, 0.8);
    for (let i = 0; i < (z ? 34 : 22); i++) {
      const b = nah(-6, 6);
      strel(k.boj, { x: k.x - Math.sin(u) * 20 + Math.cos(u) * b, y: nah(1.2, 3.4), z: k.z - Math.cos(u) * 20 - Math.sin(u) * b, vx: Math.sin(u) * 14, vy: 0, vz: Math.cos(u) * 14, r: 0.26, dmg: 55, b: [0.05, 0.03, 0.09], zivot: 2.8, za: i * 0.09, vlni: nah(0, 6), volne: true });
    }
    zvuk('skret_rev', { ...e, vyska: 2.6, sila: 1.4 });
  } },
  kameny: { cd: 9, dosah: [0, 30], poza: 'hul', hlaska: 'Orthank padá!', udelej: (k, e, z) => kolem(k, z ? 6 : 4, 7, (x, za, i) => {
    hrozbaNa(k.boj, x, za, 2.8, 1.25, 190, { za: i * 0.3, otres: true });
    strel(k.boj, { x, y: 22, z: za, vx: 0, vy: -17.6, vz: 0, r: 0.5, dmg: 0, b: [0.42, 0.13, 0.03], zivot: 1.25, za: i * 0.3 });
  }) },

  // ---- Stromovous: kořeny, huorni, balvany, protržená přehrada ----
  koreny: { cd: 7, dosah: [3, 24], poza: 'obe', udelej(k, e, z) {
    for (let j = 0; j < (z ? 3 : 2); j++) rada(k, e, naK(k, e) + (j - (z ? 1 : 0.5)) * 0.4, 9, 2.5, 1.9, 0.75, 170, { b: [0.35, 0.75, 0.12], zpomal: 1 }, 0.1);
  } },
  huorni: { cd: 28, dosah: [0, 40], poza: 'rev', hlaska: 'Les se probouzí!', udelej: (k, e, z) => k.boj.privolej(k, 'huorn', z ? 4 : 3, e) },
  balvan: { cd: 6, dosah: [8, 34], poza: 'ruka', udelej: (k, e, z) => vejir(k, e, z ? 3 : 1, 0.6, { v: 17, tiha: 14, dmg: 250, r: 1.0, b: HNEDA, dopad: 3 }) },
  prehrada: { cd: 15, dosah: [0, 40], poza: 'obe', hlaska: 'Protrhněte hráz! Skákej', udelej(k, e, z) {
    const u = naK(k, e);
    for (let i = 0; i < (z ? 3 : 2); i++) prstenec(k, e, { x: k.x - Math.sin(u) * 38, z: k.z - Math.cos(u) * 38, r: 22 - i * 13, v: 13, max: 60, dmg: 180, b: VODA, trefi: q => pritahni(q, e, -18) });
  } },

  // ---- Odula: jed, vajíčka, skok, sítě, Nesvětlo ----
  jed: { cd: 5, dosah: [4, 24], poza: 'rev', rychle: true, udelej: (k, e, z) => vejir(k, e, z ? 9 : 5, 1.1, { v: 15, dmg: 120, r: 0.4, b: JED, louze: 2 }) },
  site: { cd: 9, dosah: [0, 28], poza: 'rev', udelej: (k, e, z) => kolem(k, z ? 6 : 4, 9, (x, za, i) => hrozbaNa(k.boj, x, za, 3, 1, 60, { za: i * 0.15, b: [0.75, 0.75, 0.7], zpomal: 2.2 })) },
  pavouci: { cd: 24, dosah: [0, 40], poza: 'rev', hlaska: 'Vajíčka praskají!', udelej: (k, e, z) => k.boj.privolej(k, 'pavouk', z ? 9 : 6, e) },
  skok: { cd: 8, dosah: [7, 22], poza: 'rev', rychle: true, udelej(k, e) {
    vypad(k, e, 0.9, 0, { vys: 7 });
    hrozbaNa(k.boj, k.x, k.z, 6, 0.9, 300, { otres: true });
  } },
  nesvetlo: { cd: 20, dosah: [0, 40], poza: 'rev', hlaska: 'Nesvětlo! Rozsviť ohněm (3)', udelej: k => ((k.tma = 1), (k.tmaT = 7)) },

  // ---- Nazgúl na okřídlené stvůře ----
  strmhlav: { cd: 15, dosah: [0, 45], poza: 'rev', rychle: true, hlaska: 'Vzlétá! Uteč z pruhu', udelej: (k, e) => ((e.vzduch = { t: 0, u: naK(k, e), x: e.x, z: e.z }), zvuk('kridla', { ...e, vyska: 0.5, sila: 2.5 })) },
  skrek: { cd: 12, dosah: [0, 26], poza: 'rev', hlaska: 'Skřek nazgúla!', udelej(k, e, z) {
    zvuk('skret_rev', { ...e, vyska: 2.1, sila: 3 });
    for (let i = 0; i < (z ? 3 : 2); i++) prstenec(k, e, { r: 1 - i * 6, v: 13, dmg: 150, b: ZELENA });
  } },
  uchop: { cd: 13, dosah: [6, 24], poza: 'rev', rychle: true, hlaska: 'Chce tě chytit do pařátů!', udelej(k, e) {
    vypad(k, e, 0.75, 0, { vys: 3 });
    hrozbaNa(k.boj, k.x, k.z, 3.4, 0.75, 170, { b: ZELENA, trefi: q => ((q.y = Math.max(q.y, 0.4)), (q.vy = 19), (q.skoku = 9), slovo(q, 'Vynesl tě do výšky!')) });
  } },
  zelene_koule: { cd: 5, dosah: [4, 30], poza: 'dech', prubeh: (k, e) => k.boj.takt(e, 0.17) && strelNa(k, e, { ...tlama(e), v: 16, uhel: nah(-0.3, 0.3), dmg: 110, r: 0.55, b: ZELENA, louze: 2 }) },

  // ---- Král nazgúlů: palcát, Černý dech, morgulská rána ----
  palcat: { cd: 7, dosah: [0, 12], poza: 'obe', hlaska: 'Palcát!', udelej(k, e, z) {
    const u = naK(k, e);
    for (let j = 0; j < (z ? 3 : 2); j++) hrozbaNa(k.boj, e.x + Math.sin(u + j * 2.09) * 4, e.z + Math.cos(u + j * 2.09) * 4, 4.2, 0.35 + j * 0.42, 300, { otres: true, b: [0.7, 0.9, 0.7] });
  } },
  cerny_dech: { cd: 13, dosah: [0, 24], poza: 'dech', hlaska: 'Černý dech! Nestůj v něm', prubeh(k, e) {
    if (!k.boj.takt(e, 0.14)) return;
    const u = e.uhel + e.poza[1] * 0.6,
      r = nah(3, 13);
    hrozbaNa(k.boj, e.x + Math.sin(u) * r, e.z + Math.cos(u) * r, 2.2, 0.9, 80, { b: [0.12, 0.3, 0.14], zpomal: 1.6 });
    strel(k.boj, { x: e.x, y: 3.4, z: e.z, vx: Math.sin(u) * 11, vy: -2, vz: Math.cos(u) * 11, r: 0.9, dmg: 0, b: [0.03, 0.09, 0.04], zivot: 1.1 });
  } },
  morgulska_rana: { cd: 8, dosah: [2, 18], poza: 'ruka', udelej: (k, e, z) => {
    for (const o of z ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35]) rada(k, e, naK(k, e) + o, 6, 2.4, 1.6, 0.6, 130, { b: ZELENA, blesk: true, trefi: q => ((q.krvaci = 6), slovo(q, 'Morgulská rána! Zabíjej a bojuj, ať se zahojí', '#8dff7a')) });
  } },
  zmizeni: { cd: 10, dosah: [7, 40], poza: 'ruka', rychle: true, udelej: (k, e) => preskoc(k, e, 3.6) },
  zmizeni_maly: { cd: 9, dosah: [8, 26], poza: 'ruka', rychle: true, udelej: (k, e) => preskoc(k, e, 3) },

  // ---- Khamûl, Stín východu ----
  tma: { cd: 19, dosah: [0, 60], poza: 'obe', hlaska: 'Světlo hasne! Spal tmu ohněm (3)', udelej: k => ((k.tma = 1), (k.tmaT = 8)) },
  cich: { cd: 7, dosah: [4, 60], poza: 'ruka', rychle: true, hlaska: 'Cítí tě… za zády!', udelej(k, e) {
    preskoc(k, e, 5);
    hrozbaNa(k.boj, k.x, k.z, 3.4, 0.75, 230, { b: FIALOVA, blesk: true });
  } },
  stiny: { cd: 26, dosah: [0, 60], poza: 'obe', hlaska: 'Stíny východu!', udelej: (k, e, z) => k.boj.privolej(k, 'nazgul', z ? 2 : 1, e) },
  sipy_rhunu: { cd: 7, dosah: [4, 40], poza: 'hul', hlaska: 'Šípy z Rhûnu!', udelej: (k, e, z) => {
    const u = naK(k, e);
    for (let i = 0; i < (z ? 4 : 3); i++) pas(k, u + 1.57 + i * 0.5, 1.4, 0.85, 120, { za: i * 0.55, b: FIALOVA, blesk: true }, 7, 0.02);
  } },

  // ---- Aragorn: Andúril, mrtví, athelas, králův roh ----
  anduril: { cd: 6, dosah: [3, 24], poza: 'ruka', hlaska: 'Andúril!', udelej(k, e, z) {
    for (const o of z ? [-0.3, 0, 0.3] : [0]) {
      const u = naK(k, e) + o;
      for (let i = -3; i < 4; i++) strel(k.boj, { x: e.x + Math.sin(u) * 2 + Math.cos(u) * i * 0.6, y: 1.7 + Math.abs(i) * 0.35, z: e.z + Math.cos(u) * 2 - Math.sin(u) * i * 0.6, vx: Math.sin(u) * 19, vy: 0, vz: Math.cos(u) * 19, r: 0.5, dmg: 140, b: OHEN, zivot: 1.6 });
    }
  } },
  mrtvi: { cd: 26, dosah: [0, 40], poza: 'obe', hlaska: 'Splňte přísahu! Mrtví z Šeré Brázdy', udelej: (k, e, z) => k.boj.privolej(k, 'duch', z ? 7 : 5, e) },
  athelas: { cd: 24, dosah: [0, 40], poza: 'ruka', hlaska: 'Athelas ho léčí: zašlap ho!', udelej(k) {
    for (let i = 0; i < 3; i++) {
      const [x, z] = k.boj.misto(k, 5, 13);
      k.boj.znaky.push({ x, z, r: 1.6, b: [0.35, 1.2, 0.35], n: 'Athelas', t: 14, athelas: true, vezmi: q => slovo(q, 'Zašlapáno!', '#b4ff9a') });
    }
  } },
  za_froda: { cd: 9, dosah: [6, 22], poza: 'rev', rychle: true, hlaska: 'Za Froda!', udelej: (k, e) => (vypad(k, e, 0.5, 240, { konec: (q, f) => prstenec(q, f, { dmg: 160, b: ZLATA, max: 13 }) }), zvuk('skret_rev', { ...e, vyska: 0.9, sila: 2 })) },

  // ---- Ústa Sauronova: lži, posměch, trollové, sloupy tmy ----
  lzi: { cd: 8, dosah: [0, 40], poza: 'ruka', hlaska: 'Lže! Bledé kruhy jsou klam', udelej: (k, e, z) => kolem(k, z ? 14 : 10, 9, (x, za, i) => hrozbaNa(k.boj, x, za, 2.7, 1.35, 230, { za: i * 0.05, ...(i % 2 ? { klam: true, b: [0.45, 0.42, 0.5] } : { blesk: true, b: [1, 0.08, 0.02] }) })) },
  posmech: { cd: 12, dosah: [0, 22], poza: 'rev', hlaska: 'Ubohý stvůro z jámy!', udelej: (k, e) => prstenec(k, e, { v: 12, dmg: 90, b: [0.8, 0.1, 0.1], trefi: q => ((G.styl = 0), (G.zar = 0), slovo(q, 'Posměch ti vzal zuřivost!', '#ff8a7a')) }) },
  trolli: { cd: 38, dosah: [0, 60], poza: 'obe', hlaska: 'Přiveďte trolla!', udelej: (k, e) => k.boj.privolej(k, 'troll_zbroj', 1, e) },
  klec_tmy: { cd: 11, dosah: [0, 40], poza: 'obe', hlaska: 'Kruh se svírá!', udelej(k, e, z) {
    const u0 = nah(0, 6.283),
      [x, q] = [k.x, k.z];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) hrozbaNa(k.boj, x + Math.sin(u0 + i * 0.6) * (10 - j * 2.6), q + Math.cos(u0 + i * 0.6) * (10 - j * 2.6), 1.6, 0.7, 170, { za: j * (z ? 0.34 : 0.45), b: FIALOVA, blesk: true });
  } },

  // ---- Sauron: Oko, Jeden prsten, Hora osudu, nazgúlové, palcát ----
  rozmach: { cd: 6, dosah: [0, 13], poza: 'obe', udelej(k, e, z) {
    hrozbaNa(k.boj, e.x + Math.sin(e.uhel) * 3, e.z + Math.cos(e.uhel) * 3, 7, 0.3, 340, { otres: true, trefi: q => pritahni(q, e, -30) });
    if (z) prstenec(k, e, { dmg: 220 });
  } },
  oko: { cd: 13, dosah: [0, 60], poza: 'dech', hlaska: 'Oko tě hledá! Přeběhni paprsek', prubeh(k, e) {
    if (!k.boj.takt(e, 0.1)) return;
    e.okoU = e.okoT > k.cas - 0.6 ? e.okoU + e.okoS * 0.135 : naK(k, e) - (e.okoS = Math.random() < 0.5 ? 1 : -1) * 1.1;
    e.okoT = k.cas;
    rada(k, e, e.okoU, 8, 2.6, 1.2, 0.45, 160, { b: [1.3, 0.45, 0.05], blesk: true }, 0);
  } },
  prsten: { cd: 21, dosah: [0, 60], poza: 'ruka', hlaska: 'Nasadil Prsten! Sleduj stopy ohně', udelej: (k, e) => ((e.neviditelny = 6), k.boj.oblaky.push({ x: e.x, z: e.z, t: 0 })) },
  ohnive_sloupy: { cd: 8, dosah: [0, 40], poza: 'ruka', hlaska: 'Hora osudu se hněvá!', udelej: (k, e, z) => kolem(k, z ? 12 : 8, 12, (x, za, i) => hrozbaNa(k.boj, x, za, 2.7, 1.1, 210, { za: i * 0.17, b: OHEN, blesk: true, ohen: true })) },
  nazgulove: { cd: 34, dosah: [0, 60], poza: 'obe', hlaska: 'Nazgúlové, ke mně!', udelej: (k, e, z) => k.boj.privolej(k, 'nazgul', z ? 3 : 2, e) },

  // ---- Boromir: Velký roh Gondoru, náraz štítem, svírající se hradba štítů, šepot Prstenu (povahy.js: pak se nekryje) ----
  roh_gondoru: { cd: 25, dosah: [0, 60], poza: 'obe', hlaska: 'Velký roh Gondoru!', udelej(k, e, z) {
    zvuk('skret_rev', { ...e, vyska: 0.5, sila: 3 });
    prstenec(k, e, { v: 15, max: 20, dmg: 70, b: ZLATA });
    k.boj.privolej(k, 'gondor', z ? 5 : 3, e);
  } },
  naraz_stitem: { cd: 7, dosah: [4, 17], poza: 'ruka', rychle: true, hlaska: 'Náraz štítem!', udelej: (k, e) => vypad(k, e, 0.45, 190, { konec: (q, f) => hrozbaNa(q.boj, f.x + Math.sin(f.uhel) * 2, f.z + Math.cos(f.uhel) * 2, 3, 0.05, 80, { otres: true, trefi: p => pritahni(p, f, -26) }) }) },
  hradba_stitu: { cd: 12, dosah: [0, 40], poza: 'obe', hlaska: 'Hradba štítů se svírá! Najdi mezeru', udelej(k, e, z) {
    const u = naK(k, e);
    for (const s of [-1, 1]) {
      const mez = Math.round(nah(-3, 3));
      for (let i = -6; i < 7; i++) {
        if (Math.abs(i - mez) < 2) continue;
        const x = k.x + Math.sin(u) * s * 13 + Math.cos(u) * i * 1.7,
          y = k.z + Math.cos(u) * s * 13 - Math.sin(u) * i * 1.7;
        strel(k.boj, { x, y: 1.3, z: y, vx: -Math.sin(u) * s * 8.5, vy: 0, vz: -Math.cos(u) * s * 8.5, r: 0.7, dmg: 130, b: [0.75, 0.68, 0.5], zivot: 2.6, smouha: 0.02, volne: true, za: s > 0 && !z ? 0.9 : 0 });
      }
    }
  } },
  sepot_prstenu: { cd: 21, dosah: [0, 40], poza: 'rev', hlaska: 'Prsten mu šeptá… Teď se nekryje!', udelej: (k, e) => (e.silenstvi = 6.5) },

  // ---- Círdan: příliv, bílá loď, harpuna, zvony Přístavů ----
  priliv: { cd: 17, dosah: [0, 60], poza: 'obe', hlaska: 'Příliv! Stoupni si na bílé místo', udelej(k, e, z) {
    const sucho = [];
    for (let i = 0; i < (z ? 2 : 3); i++) sucho.push(k.boj.misto(k, 3 + i, 9));
    for (const [x, q] of sucho) hrozbaNa(k.boj, x, q, 2.6, 3.4, 0, { klam: true, b: [1.1, 1.1, 1] });
    for (let i = 0; i < 3; i++) hrozbaNa(k.boj, k.x, k.z, 17, 2.4, 0, { za: i * 0.42, b: VODA, trefi: q => {
      if (sucho.some(([x, y]) => Math.hypot(q.x - x, q.z - y) < 2.9)) return;
      zranBalroga(170 * sila(q), q.bTelo);
      q.zpomalen = Math.max(q.zpomalen, 0.8);
    } });
  } },
  bila_lod: { cd: 11, dosah: [0, 60], poza: 'ruka', hlaska: 'Bílá loď! Z cesty, a přeskoč vlnu', udelej(k, e, z) {
    for (let n = 0; n < (z ? 2 : 1); n++) {
      const u = naK(k, e) + nah(-0.5, 0.5) + n * 1.4,
        s = Math.sin(u),
        c = Math.cos(u),
        [x, q] = [k.x, k.z];
      pas(k, u, 2.5, 1.2 + n * 1.3, 230, { b: SVETLO }, 7, 0.05);
      for (let i = -3; i < 4; i++) strel(k.boj, { x: x - s * 20 + c * i * 0.55, y: 1 + (3 - Math.abs(i)) * 0.9, z: q - c * 20 - s * i * 0.55, vx: s * 19, vy: 0, vz: c * 19, r: 0.75, dmg: 0, b: [1.1, 1.15, 1.25], zivot: 2.2, za: 0.55 + n * 1.3, volne: true, smouha: 0.09 });
      // brázda se rozběhne na obě strany
      for (let i = -5; i < 6; i++) for (const b of [-1, 1]) strel(k.boj, { x: x + s * i * 2.2, y: 0.5, z: q + c * i * 2.2, vx: c * b * 8, vy: 0, vz: -s * b * 8, r: 0.5, dmg: 95, b: VODA, zivot: 1.7, za: 1.55 + n * 1.3 + i * 0.05, volne: true });
    }
  } },
  harpuna: { cd: 8, dosah: [6, 26], poza: 'ruka', hlaska: 'Harpuna!', udelej: (k, e) => strelNa(k, e, { v: 25, r: 0.4, dmg: 110, b: [0.8, 0.95, 1.2], zivot: 1.6, smouha: 0.1, trefi: q => (pritahni(q, e, 34), (q.zpomalen = Math.max(q.zpomalen, 1)), slovo(q, 'Harpuna tě táhne k němu!', '#9fdcff')) }) },
  zvony: { cd: 14, dosah: [0, 30], poza: 'obe', hlaska: 'Zvony Přístavů! Skákej do rytmu', udelej(k, e, z) {
    for (const r of z ? [1, -7, -10, -17, -20] : [1, -8, -11]) prstenec(k, e, { r, v: 10, max: 22, dmg: 130, b: [0.6, 0.95, 1.1] });
  } },

  // ---- Tom Bombadil: písnička, žluté boty, Stařík Vrbák, Mohyloví duchové ----
  pisen: { cd: 6, dosah: [0, 40], poza: 'dech', hlaska: 'Hola hou, hola hej!', prubeh(k, e) {
    if (!k.boj.takt(e, 0.07, 'pisen')) return;
    e.nota = (e.nota || 0) + 0.52;
    for (const s of [0, Math.PI]) strel(k.boj, { x: e.x + Math.sin(e.nota + s), y: 2, z: e.z + Math.cos(e.nota + s), vx: Math.sin(e.nota + s) * 9, vy: 0, vz: Math.cos(e.nota + s) * 9, r: 0.42, dmg: 90, b: Math.sin(e.nota) > 0 ? ZLATA : [0.3, 0.7, 1.4], zivot: 2.6, vlni: e.nota });
  } },
  zlute_boty: { cd: 9, dosah: [3, 26], poza: 'ruka', rychle: true, hlaska: 'Tančí ve žlutých botách!', udelej(k, e, z) {
    let n = z ? 5 : 3;
    const dal = (q, f) => {
      hrozbaNa(q.boj, f.x, f.z, 3.2, 0.04, 150, { otres: true, b: ZLATA });
      if (--n < 1 || q.boj.hotovo) return;
      hrozbaNa(q.boj, q.x, q.z, 3.2, 0.62, 0, { klam: true, b: ZLATA });
      vypad(q, f, 0.62, 0, { vys: 3, presne: true, konec: dal });
    };
    hrozbaNa(k.boj, k.x, k.z, 3.2, 0.62, 0, { klam: true, b: ZLATA });
    vypad(k, e, 0.62, 0, { vys: 3, presne: true, konec: dal });
  } },
  vrbak: { cd: 12, dosah: [0, 60], poza: 'hul', hlaska: 'Staříku Vrbáku, chyť ho!', udelej(k, e, z) {
    const u0 = nah(0, 6.283),
      [x, q] = [k.x, k.z];
    for (let i = 0; i < (z ? 26 : 18); i++) {
      const u = u0 + i * 0.62,
        r = 0.6 + i * 0.42;
      if (vMistnosti(k, x + Math.sin(u) * r, q + Math.cos(u) * r)) hrozbaNa(k.boj, x + Math.sin(u) * r, q + Math.cos(u) * r, 1.7, 0.8, 120, { za: i * 0.09, b: [0.35, 0.7, 0.15], zpomal: 2 });
    }
  } },
  mohylove_duchy: { cd: 30, dosah: [0, 60], poza: 'hul', hlaska: 'Ven z mohyly, studení duchové!', udelej: (k, e, z) => k.boj.privolej(k, 'duch', z ? 4 : 3, e) },

  // ---- Dáin: dupot, katapulty ze štol, kanci, garda ----
  zelezna_noha: { cd: 8, dosah: [0, 18], poza: 'obe', hlaska: 'Železná noha!', udelej(k, e, z) {
    for (let j = 0; j < (z ? 4 : 3); j++) for (let i = -j - 1; i <= j + 1; i++) {
      const u = naK(k, e) + (i * 0.62) / (1 + j * 0.35),
        r = 3 + j * 3.4;
      hrozbaNa(k.boj, e.x + Math.sin(u) * r, e.z + Math.cos(u) * r, 1.9, 0.55, 150, { za: j * 0.42, otres: !i, b: ZLATA });
    }
  } },
  katapulty: { cd: 13, dosah: [0, 60], poza: 'rev', hlaska: 'Katapulty, pal!', udelej: (k, e, z) => kolem(k, z ? 7 : 5, 9, (x, za, i) => {
    const T = 1.5 + i * 0.22,
      u = i * 2.1;
    hrozbaNa(k.boj, x, za, 2.7, T, 180, { otres: true, ohen: true, b: OHEN });
    strel(k.boj, { x: x + Math.sin(u) * 24, y: 3, z: za + Math.cos(u) * 24, vx: (-Math.sin(u) * 24) / T, vy: (-3 + 7 * T * T) / T, vz: (-Math.cos(u) * 24) / T, tiha: 14, r: 0.8, dmg: 0, b: [1.2, 0.4, 0.06], zivot: T, volne: true, smouha: 0.05 });
  }) },
  kanci: { cd: 15, dosah: [0, 60], poza: 'rev', hlaska: 'Váleční kanci! Přeleť je', udelej(k, e, z) {
    const u = naK(k, e) + (Math.random() < 0.5 ? 1.57 : -1.57),
      s = Math.sin(u),
      c = Math.cos(u);
    for (let r = 0; r < (z ? 3 : 2); r++) {
      zvuk('skret_rev', { ...e, vyska: 0.55, sila: 1.5 });
      for (let i = -5; i < 6; i++) {
        if ((i + r + 9) % 3 === 0) continue; // mezery, kterými se dá proklouznout
        for (let d = 0; d < 3; d++) strel(k.boj, { x: k.x - s * (17 + d * 0.8) + c * i * 2, y: 1.1 - d * 0.15, z: k.z - c * (17 + d * 0.8) - s * i * 2, vx: s * 13, vy: 0, vz: c * 13, r: 0.62 - d * 0.1, dmg: d ? 0 : 150, b: [0.32, 0.2, 0.11], zivot: 2.7, za: 0.7 + r * 1.2, volne: true, smouha: 0.02 });
      }
    }
  } },
  garda: { cd: 30, dosah: [0, 60], poza: 'rev', hlaska: 'Železné pahorky, ke mně!', udelej: (k, e, z) => k.boj.privolej(k, 'trpaslik_tezky', z ? 3 : 2, e) }
};
