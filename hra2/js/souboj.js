/* Souboj Hry 2: Balrogovy životy, ohnivý měřič, nabíjení schopností, kombo a hlášky.
   Hodnoty bere z hrdina.js. Skřeti a vlny jsou v boj.js, vzhled ukazatelů v rozhrani.js. */
import { HRDINA } from './hrdina.js';
import { vibruj } from './nastaveni.js';
import { zvuk } from './zvuky.js';

export const G = {};
export function soubojReset() {
  G.prohra = null; // [nadpis, text] vlastní prohry místa (zily.js)
  Object.assign(G, {
    zB: HRDINA.zivoty,
    zBmax: HRDINA.zivoty,
    zar: 0, // ohnivý měřič 0–100, plný = jde tlaková vlna (4)
    nezr: 0, // s nezranitelnosti
    bolest: 0, // rudý záblesk
    cd: { dash: 0, pritah: 0, priskok: 0, mec: 0, ohen: 0, aura: 0, strach: 0, mala: 0 }, // s do dalšího použití
    cdMax: { dash: 1, pritah: 1, priskok: 1, mec: 1, ohen: 1, aura: 1, strach: 1, mala: 1 },
    aura: 0, // s, jak dlouho ještě trvá temná aura (5), strach velkých (6) a zmenšení (7)
    strach: 0,
    mala: 0,
    klid: 0, // s bez zranění, pak se životy samy doplňují
    bicKombo: 0,
    bicKomboMax: 1,
    bicT: 0, // s od posledního zásahu kombem
    styl: 0, // 0–5 zuřivost: roste střídáním útoků, každý stupeň +8 % zranění
    posledni: [], // poslední dva druhy zásahů
    rada: 0, // kolikrát po sobě stejný útok
    odveta: 0, // s po dokonalém úskoku, kdy je další rána dvojnásobná
    stit: 0, // s, jak dlouho ještě chrlí
    letNab: HRDINA.skok.mavnuti, // zbývající výskoky ve vzduchu
    xp: 0, // získáno v téhle výpravě
    zlato: 0,
    uroven: 0,
    zabito: 0,
    nesmrtelny: false, // výuka: nejde prohrát
    vysato: 0, // vysáté životy, které se ještě neukázaly jako číslo
    vysatoT: 0,
    konec: null, // null | 'prohra'
    konecT: 0,
    texty: [], // čísla zásahů { x, y, s, barva, t }
    pravy: null // postup síněmi pro ukazatele, null = ve městě
  });
}
soubojReset();
export const nabij = (co, s) => (G.cd[co] = G.cdMax[co] = s);
// po změně úrovně nebo výbavy: nové maximum životů, zranění zůstane stejně velké
export function noveZivoty(plne) {
  const chybi = plne ? 0 : G.zBmax - G.zB;
  G.zBmax = HRDINA.zivoty;
  G.zB = Math.max(1, G.zBmax - chybi);
}
export const text = (x, y, s, barva = '#ffd23a') => G.texty.push({ x, y, s, barva, t: 0 });
// pasivka Vysávání životů: část zranění se vrátí jako životy
export function vysaj(zraneni) {
  if (!HRDINA.vysavani || G.konec) return;
  const n = Math.min(zraneni * HRDINA.vysavani, G.zBmax - G.zB);
  G.zB += n;
  G.vysato += n;
}
function komboKonec(zprava, [x, y]) {
  if (G.bicKombo > 1) text(x, y - 60, zprava + ' (' + G.bicKombo + '×)', '#ffd24a');
  G.bicKombo = G.styl = G.rada = 0;
  G.posledni = [];
}
// zásah schopností co: střídání útoků zvyšuje zuřivost, samotný bič pořád dokola slábne. Vrátí násobek zranění.
export function uder(co) {
  const L = G.posledni;
  if (L[0] === co) {
    if (++G.rada > 4 && G.rada % 4 === 0) G.styl = Math.max(0, G.styl - 1);
  } else {
    G.rada = 0;
    if (L[1] !== co) G.styl = Math.min(5, G.styl + 1);
    G.posledni = [co, L[0]];
  }
  const n = (1 + 0.08 * G.styl) * (co === 'bic' ? Math.max(0.55, 1 - 0.1 * Math.max(0, G.rada - 2)) : 1) * (G.odveta > 0 ? 2 : 1);
  G.odveta = 0;
  return n;
}
// rána do Balroga; kde = střed těla na obrazovce
export function zranBalroga(n, kde) {
  if (G.konec || G.nezr > 0) return;
  G.nezr = 0.7;
  G.klid = 0;
  if (Math.random() < HRDINA.vykryti) return text(kde[0], kde[1] - 40, 'Vykryto!', '#6cf');
  if (G.mala > 0 && Math.random() < 0.5) return text(kde[0], kde[1] - 40, 'Vedle!', '#cdb4ff');
  n *= (1 - HRDINA.odolnost) * (G.rany || 1) * (G.aura > 0 ? 0.8 : 1) * (G.strach > 0 ? 0.67 : 1);
  komboKonec('Kombo přerušeno', kde);
  G.zB = Math.max(0, G.zB - n);
  zvuk('zraneni');
  vibruj(G.zB > 0 ? 70 : [120, 60, 220]);
  G.bolest = Math.max(G.bolest, Math.min(0.6, n / 250));
  text(kde[0], kde[1] - 40, '−' + Math.round(n), '#ff5a3a');
  if (G.zB <= 0 && G.nesmrtelny) {
    G.zB = G.zBmax * 0.6;
    text(kde[0], kde[1] - 90, 'Oheň tě znovu zvedl!', '#ffb060');
  } else if (G.zB <= 0) G.konec = 'prohra';
}
export function soubojKrok(dt, naZemi, kde) {
  G.nezr = Math.max(0, G.nezr - dt);
  G.stit = Math.max(0, G.stit - dt);
  G.odveta = Math.max(0, G.odveta - dt);
  for (const c of ['aura', 'strach', 'mala']) G[c] = Math.max(0, G[c] - dt);
  for (const c in G.cd) G.cd[c] = Math.max(0, G.cd[c] - dt);
  G.bolest = Math.max(0, G.bolest - dt * 1.5);
  if (naZemi) G.letNab = HRDINA.skok.mavnuti;
  if ((G.klid += dt) > 5 && !G.konec) G.zB = Math.min(G.zBmax, G.zB + G.zBmax * 0.02 * dt);
  if ((G.vysatoT += dt) > 0.7 && G.vysato >= 1) {
    text(kde[0] + 50, kde[1] - 20, '+' + Math.round(G.vysato), '#e0455f');
    G.vysato = G.vysatoT = 0;
  }
  if (G.bicKombo > 0 && (G.bicT += dt) > 5) komboKonec('Kombo vypršelo', kde);
  if (G.konec) G.konecT += dt;
  for (const t of G.texty) {
    t.t += dt;
    t.y -= 40 * dt;
  }
  G.texty = G.texty.filter(t => t.t < 1.2);
}
