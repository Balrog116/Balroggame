/* Souboj Hry 2: Balrogovy životy, ohnivý měřič, nabíjení schopností, kombo, skóre a hlášky.
   Hodnoty bere z hrdina.js. Skřeti a vlny jsou v boj.js, vzhled ukazatelů v rozhrani.js. */
import { HRDINA } from './hrdina.js';
import { vibruj } from './nastaveni.js';
import { zvuk } from './zvuky.js';

export const G = {};
export function soubojReset() {
  Object.assign(G, {
    zB: HRDINA.zivoty,
    zBmax: HRDINA.zivoty,
    zar: 0, // ohnivý měřič 0–100, plný = ohnivá vlna
    nezr: 0, // s nezranitelnosti
    bolest: 0, // rudý záblesk
    lanoCd: 0,
    lanoMax: HRDINA.lano.dobijeni,
    bicNab: HRDINA.bic.serie, // zbývající švihy
    bicPauza: 0, // s od posledního švihu
    bicProg: 0, // rozpracovaný další švih 0–1
    bicDobij: false, // dobíjí se celá zásoba, bič nejde použít
    bicKombo: 0,
    bicKomboMax: 1,
    bicT: 0, // s od posledního zásahu kombem
    ohenCd: 0,
    ohenMax: HRDINA.ohen.dobijeni,
    stit: 0, // s, jak dlouho ještě chrlí
    skokCd: 0,
    skokMax: HRDINA.skok.dobijeni,
    letNab: HRDINA.kridla.mavnuti,
    skore: 0,
    zabito: 0,
    konec: null, // null | 'vyhra' | 'prohra'
    konecT: 0,
    texty: [], // čísla zásahů { x, y, s, barva, t }
    pravy: null // stav vlny pro ukazatele
  });
}
soubojReset();
export const text = (x, y, s, barva = '#ffd23a') => G.texty.push({ x, y, s, barva, t: 0 });
function komboKonec(zprava, [x, y]) {
  if (G.bicKombo > 1) text(x, y - 60, zprava + ' (' + G.bicKombo + '×)', '#ffd24a');
  G.bicKombo = 0;
}
// rána do Balroga; kde = střed těla na obrazovce
export function zranBalroga(n, kde) {
  if (G.konec || G.nezr > 0) return;
  G.nezr = 0.7;
  if (Math.random() < HRDINA.vykryti) return text(kde[0], kde[1] - 40, 'Vykryto!', '#6cf');
  n *= 1 - HRDINA.odolnost;
  komboKonec('Kombo přerušeno', kde);
  G.zB = Math.max(0, G.zB - n);
  zvuk('zraneni');
  vibruj(G.zB > 0 ? 70 : [120, 60, 220]);
  G.bolest = Math.max(G.bolest, Math.min(0.6, n / 250));
  text(kde[0], kde[1] - 40, '−' + Math.round(n), '#ff5a3a');
  if (G.zB <= 0) G.konec = 'prohra';
}
export function soubojKrok(dt, naZemi, kde) {
  for (const c of ['nezr', 'lanoCd', 'skokCd', 'ohenCd', 'stit']) G[c] = Math.max(0, G[c] - dt);
  G.bolest = Math.max(0, G.bolest - dt * 1.5);
  if (naZemi) G.letNab = HRDINA.kridla.mavnuti;
  // vyčerpaná zásoba biče (nebo načatá po chvilce klidu) se dobije celá
  const max = HRDINA.bic.serie;
  if (!G.bicDobij && (G.bicNab <= 0 || (G.bicNab < max && (G.bicPauza += dt) > 1.2))) G.bicDobij = true;
  if (G.bicDobij && (G.bicProg += (dt * max) / HRDINA.bic.dobijeni) >= 1) {
    G.bicProg = 0;
    if (++G.bicNab >= max) G.bicDobij = false;
  }
  if (G.bicKombo > 0 && (G.bicT += dt) > 5) komboKonec('Kombo vypršelo', kde);
  if (G.konec) G.konecT += dt;
  for (const t of G.texty) {
    t.t += dt;
    t.y -= 40 * dt;
  }
  G.texty = G.texty.filter(t => t.t < 1.2);
}
