/* Erebor – souboj Balroga s drakem: rozhodování draka (AI), zásahy, životy, ohnivý měřič a ukazatele.
   Polohy postav: B.x a D.x v šířkách obrazovky, tělo a tlama v pixelech arény (erebor.js kreslí svět
   posunutý o kameru). Drak je ohnivzdorný – Balrogův oheň ho skoro nebolí; dračí oheň Balroga
   jen málo pálí a hlavně mu plní ohnivý měřič. Plný měřič = ohnivá vlna (F). */
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { sfx } from '../zaklad/zvuk.js';
const hrej = k => {
  try {
    sfx[k]();
  } catch (e) {}
};
import { CFG, CL } from '../config.js';
import { dropZaKolo, predmetCD } from '../ucet/predmety.js';
import { rekord } from '../zaklad/souhrn.js';
import { D, drakAkce, drakSrazit } from './drak.js';
import { rekni } from './hlasky.js';

export const ZIVOT_B = 100, // základ (staré jednotky); skutečné životy Balroga: srdíčko = 1000 (viz zBmax)
  ZIVOT_D = 50000,
  SRDCE = 1000,
  ZMENA = SRDCE / ZIVOT_B, // zranění Balroga se přepočítává ze starých jednotek
  ZMENA_D = 25; // poškození draka: jednotka ×25 (bič 4 → 100, kritický 500), drak má 50 000 životů
// maximum životů Balroga: 1 srdíčko ze začátku + srdíčka z vylepšení Životy (max 5 = 5000)
export const zBmax = () => (1 + (((S.UP && S.UP.zivot) | 0) || 0)) * SRDCE;
export const G = {
  rezim: 'hra', // 'hra' = souboj s AI drakem, 'ukazka' = volné ovládání obou postav
  zB: SRDCE,
  zBmax: SRDCE,
  zD: ZIVOT_D,
  zar: 0, // ohnivý měřič Balroga 0–100
  zarD: 0, // rozžhavení draka Balrogovým ohněm 0–100
  drakZhav: false, // drak je rozžhavený: další zásah bičem je jistý kritický
  nezr: 0, // krátká nezranitelnost Balroga po zásahu (s)
  bolest: 0, // rudý záblesk obrazovky
  lanoCd: 0, // nabíjení lana (s)
  lanoMax: 5,
  bicCd: 0, // nabíjení biče (E)
  bicMax: 5,
  skore: 0, // skóre souboje (poškození draka × kombo)
  bicKomboMax: 1,
  skoreOdeslano: false,
  bicNab: 5, // zásobník biče (E): zbývající švihy série; nejde přerušit, sám se dobíjí
  bicPauza: 0, // s od posledního švihu (dobíjení začne po chvilce)
  bicProg: 0, // rozpracovaný další švih (0–1)
  bicDobij: false, // zásobník se dobíjí: bič nejde použít, dokud se nedobije celý
  bicKombo: 0, // zásahy v kombu (přeruší ho útok draka nebo 5 s bez zásahu)
  bicT: 0, // s od posledního zásahu kombem
  ohenCd: 0, // nabíjení ohně (s), počítá se od spuštění (včetně 1,6 s plamene)
  ohenMax: 8,
  stit: 0, // ohnivý závoj: Balrog je po dobu plamene nehořlavý a dračí oheň ho nabíjí
  skokCd: 0, // nabíjení úskoku (s)
  skokMax: 1,
  konec: null, // null | 'vyhra' | 'prohra'
  konecT: 0,
  ai: {},
  texty: [],
  dropKridla: false, // za zabití draka dostal Dračí křídla
  tokMsg: '', // řádek Tokeny na závěrečné obrazovce
  mapa2: false, // pod 50 % životů draka se síň promění (druhá mapa)
  mapaBlesk: 0,
  rage: 0, // zuřivost draka 0–3 (pod 50 / 30 / 10 % životů)
  rekl: {}, // které jednorázové hlášky už v tomto souboji zazněly
  angmar: false, // běží level Angmar (jiné ukazatele a závěr)
  pravy: null // Angmar: pravý ukazatel místo životů draka {podil, barva, text}
};
export function soubojReset() {
  Object.assign(G, {
    zB: zBmax(),
    zBmax: zBmax(),
    zD: ZIVOT_D,
    zar: 0,
    zarD: 0,
    drakZhav: false,
    nezr: 0,
    bolest: 0,
    lanoCd: 0,
    ohenCd: 0,
    bicCd: 0,
    bicNab: bicSerie(),
    bicPauza: 0,
    bicProg: 0,
    bicDobij: false,
    bicKombo: 0,
    bicT: 0,
    skore: 0,
    bicKomboMax: 1,
    skoreOdeslano: false,
    stit: 0,
    lanoMax: 5,
    skokCd: 0,
    skokMax: 1,
    konec: null,
    konecT: 0,
    ai: {},
    texty: [],
    rage: 0,
    mapa2: false,
    mapaBlesk: 0,
    dropKridla: false,
    tokMsg: '',
    rekl: {}
  });
}
// úvod souboje: Balrog provokuje, drak odpoví
export function soubojUvod() {
  if (G.rezim !== 'hra' || G.angmar) return;
  rekni('b_melkor', 1);
  rekni('d_morgoth', 0.4);
}
function jednou(k, hlaska, pauza) {
  if (G.rekl[k]) return;
  G.rekl[k] = 1;
  rekni(hlaska, pauza);
}
const hra = () => G.rezim === 'hra' && !G.konec;
function text(x, y, s, barva = '#ffd23a') {
  G.texty.push({ x, y, s, barva, t: 0 });
}
function zranDraka(n, x, y, jistyKrit = false) {
  if (!hra() || D.smrt >= 0) return;
  n *= ZMENA_D;
  if (D.omr > 0) n *= 2; // omráčený drak dostane dvojnásob
  n *= 1 + ((S.UP && S.UP.poskozeni) | 0) * 0.05; // vylepšení Poškození platí i na draka
  // kritický zásah (jen na jednotlivé zásahy, ne na plynulé pálení): pětinásobné zranění
  if (n >= 1 && (jistyKrit || Math.random() < ((S.UP && S.UP.kriticky) | 0) * 0.01)) {
    n *= 5;
    if (x !== undefined) text(x, y - 34, 'KRITICKÝ ZÁSAH!', '#ff3a1a');
    hrej('critical');
  }
  G.zD = Math.max(0, G.zD - n);
  G.skore += n * Math.max(1, G.bicKombo) * 0.1; // kombo násobí skóre (průměrně ~14 000, max kolem 28 000)
  D.zasah = 0.2;
  if (x !== undefined) text(x, y, '−' + Math.round(n), D.omr > 0 ? '#ffe680' : '#ffb060');
  if (G.zD <= ZIVOT_D / 2) jednou('pulka', 'b_udun', 0.2); // drak na půlce života
  if (G.zD <= 0) {
    D.smrt = 0;
    G.konec = 'vyhra';
    jednou('konec', 'b_zlato', 0.8);
  }
}
export function zranBalroga(n, bTelo, nezr = 0.7) {
  if (!hra()) return;
  if (nezr && G.nezr > 0) return;
  // vylepšení Obrana: šance vykrýt jednotlivý zásah
  if (nezr && Math.random() < ((S.UP && S.UP.obrana) | 0) * 0.01) {
    G.nezr = nezr;
    text(bTelo[0], bTelo[1] - 40, 'Vykryto!', '#6cf');
    return;
  }
  n *= ZMENA;
  if (nezr) komboKonec('Kombo přerušeno', bTelo); // útok draka přeruší kombo
  G.zB = Math.max(0, G.zB - n);
  if (nezr) hrej('hit'); // zásah Balroga (jako v Morii)
  if (nezr) G.nezr = nezr;
  G.bolest = Math.max(G.bolest, Math.min(0.6, n / 25));
  if (n >= 1) text(bTelo[0], bTelo[1] - 40, '−' + Math.round(n), '#ff5a3a');
  if (G.zB <= 0) {
    G.konec = 'prohra';
    if (!G.angmar) jednou('konec', 'd_trpaslici', 0.6);
  }
}
// je bod (x, y) v elipse těla draka? (rozměry podle výšky obrazovky h)
function vDrakovi(x, y, h, rez = 1, pridej = 0) {
  if (!D.telo) return false;
  const kz = D.k ? (D.k * 720) / (0.5 * h) : 1, // drak v hloubce je menší
    rx = h * 0.26 * rez * kz + pridej,
    ry = h * 0.17 * rez * kz + pridej,
    a = (x - D.telo[0]) / rx,
    b = (y - D.telo[1]) / ry;
  if (a * a + b * b <= 1) return true;
  const [mx, my] = D.tlamaBod || [0, 0];
  return Math.hypot(x - mx, y - my) < h * 0.1 * rez * kz + pridej;
}

/* ---- Balrogovy útoky ---- */
// lusknutí biče: bič opisuje kruh kolem Balroga (střed těla bTelo) – zasáhne, co je v jeho dosahu
// sjednocené přebíjecí doby: základ × Přebíjecí doby × nasazený předmět
export const cdE = (zakl, typ) => zakl * Math.max(0.4, 1 - (CFG.cdm / 100) * ((S.UP && S.UP.ohen) | 0)) * predmetCD(typ);
// dosah úskoku 80–120 % a biče 80–120 % podle stupně
export const dosahSkoku = () => 0.8 + 0.1 * CL(((S.UP && S.UP.dash) | 0) - 1, 0, 4);
export const dosahBice = () => 0.8 + 0.1 * CL(((S.UP && S.UP.bic) | 0) - 1, 0, 4);
// série biče: 1–5 švihů podle stupně vylepšení Bič (nad 5 je to moc)
export const bicSerie = () => CL((S.UP && S.UP.bic) | 0, 1, 5);
// kombo skončí: útok draka zasáhl Balroga, nebo 5 s bez zásahu draka (série biče se tím nijak neruší)
export function komboKonec(zprava = '', poz = D.telo) {
  if (G.bicKombo <= 0) return;
  if (zprava && poz && G.bicKombo > 1) text(poz[0], poz[1] - 60, zprava + ' (' + G.bicKombo + '×)', '#ffd24a');
  G.bicKombo = 0;
}
export function zasahBicem(bTelo, h) {
  const dr = h * 0.2 * dosahBice(), // zásah = překryv viditelného kruhu biče (~0,2 h) s drakem
    vObalu =
      D.obal && bTelo[0] > D.obal[0] - dr && bTelo[0] < D.obal[2] + dr && bTelo[1] > D.obal[1] - dr && bTelo[1] < D.obal[3] + dr;
  // bič zasáhne kdekoli na drakovi (křídla, nohy, ocas, hlava…), ne jen v těle a tlamě
  if (D.smrt < 0 && (!D.vol || D.z < 0.35) && (vObalu || vDrakovi(bTelo[0], bTelo[1], h, 1, h * 0.2 * dosahBice()))) {
    // rozžhavený drak (nabitý Balrogovým ohněm): zásah bičem je jistý kritický a rozžhavení končí
    const zhav = G.drakZhav;
    if (zhav) {
      G.drakZhav = false;
      G.zarD = 0;
    }
    G.bicKombo++;
    G.bicKomboMax = Math.max(G.bicKomboMax, G.bicKombo);
    G.bicT = 0;
    zranDraka(4, D.telo[0], D.telo[1] - h * 0.12, zhav);
    if (G.bicKombo >= 2) text(D.telo[0], D.telo[1] - h * 0.2, 'Kombo ' + G.bicKombo + '×', '#ffd24a');
    hrej('soulShot'); // zásah bičem
    return true;
  }
  return false;
}
// lano dolétlo k drakovi: ve vzduchu ho strhne k zemi, na zemi ho krátce omráčí
// naKameni: letícího draka jde stáhnout jen z kamene (ze země na něj Balrog nedosáhne)
export function zasahLanem(x, y, h, naKameni = true) {
  if (!hra() && G.rezim === 'hra') return false;
  if ((G.ai.imunita || 0) > 0) {
    // právě se zvedá ze země – vytrhne se (dej hráči vědět, ať si nemyslí, že lano nefunguje)
    if (D.vol && D.smrt < 0) text(x, y - 30, 'Vytrhl se!', '#ffd9a0');
    return false;
  }
  if (D.vol && D.z < 0.35) naKameni = true; // drak vpředu (chrlí oheň na Balroga): jde ho přitáhnout i ze země
  const nizko = D.vol && D.y < 0.15; // drak útočí u země – lano ho chytí a omráčí odkudkoli
  if (D.vol && D.z >= 0.35 && D.pad < 0 && D.smrt < 0) {
    // drak vzadu na pozadí: lano ho přitáhne do popředí k Balrogovi (tam ho jde zbičovat E) – odkudkoli, i ze země
    D.omr = Math.max(D.omr, 2.6);
    D.ohen = D.kous = D.drap = D.ocas = D.strm = -1;
    D.mir = null;
    G.ai.zona = null;
    G.ai.pritah = 1;
    zranDraka(6, x, y);
    text(x, y - 50, 'Přitažen!', '#ffe680');
    return true;
  }
  if (D.vol && !nizko && D.pad < 0 && !naKameni) {
    // letícího draka strhnout k zemi jde jen z kamene
    text(x, y - 30, 'Jen z kamene!', '#ffd9a0');
    return false;
  }
  if (!nizko && drakSrazit()) {
    zranDraka(10, x, y);
    text(x, y - 50, 'Stržen!', '#ffe680');
    jednou('strzen', 'b_angband', 0.5); // poprvé stržený drak – Balrog se vysměje
    return true;
  }
  if (D.smrt < 0) {
    // lano nikdy nemine: drak u země / ležící: omotá ho, omráčí a přeruší útok
    D.omr = Math.max(D.omr, 1.4);
    D.ohen = D.kous = D.drap = D.ocas = D.strm = -1;
    D.mir = null;
    G.ai.zona = null;
    zranDraka(6, x, y);
    text(x, y - 50, 'Omráčen!', '#ffe680');
    return true;
  }
  return false;
}
// ohnivá vlna z plného měřiče
export function ohnivaVlna(bTelo, h) {
  if (!D.telo || D.smrt >= 0) return;
  if (Math.hypot(D.telo[0] - bTelo[0], D.telo[1] - bTelo[1]) < h * 0.85) {
    zranDraka(30, D.telo[0], D.telo[1] - h * 0.1);
    D.omr = Math.max(D.omr, 1);
    D.ohen = D.kous = -1;
  }
}

/* ---- AI draka: chvíli krouží vzadu na pozadí, pak přiletí a provede sérii útoků za sebou
   (např. drápy → ocas → kousnutí), mezi nimi se jen krátce přemístí, a zase na chvíli odletí.
   Každý útok má nápřah (~0,5 s) a na zemi se ukáže rudá značka, kam dopadne – hráč musí uskočit
   (ocasu se dá i přeskočit). Vepředu ho jde chytit lanem (Q) – spadne na zem a chvíli leží.
   Polohu (D.x, D.y, D.z) řídí přímo AI; vrací směr, kterým se má drak dívat (−1/1). ---- */
const hladk = x => x * x * (3 - 2 * x);
function presun(ai, x1, y1, z1, T) {
  ai.od = [D.x, D.y, D.z];
  ai.k = [x1, y1, z1];
  ai.T = T;
  ai.u = 0;
}
function pohyb(ai, dt, oblouk = 0) {
  ai.u = Math.min(ai.T, ai.u + dt);
  const p = hladk(ai.u / ai.T);
  D.x = ai.od[0] + (ai.k[0] - ai.od[0]) * p;
  D.y = ai.od[1] + (ai.k[1] - ai.od[1]) * p + Math.sin(p * Math.PI) * oblouk;
  D.z = ai.od[2] + (ai.k[2] - ai.od[2]) * p;
  return ai.u >= ai.T;
}
/* útoky: odstup od Balroga (podíl h), zda se drak dívá k Balrogovi (ocas: zády), výška letu,
   délka animace, poloměr zasažené oblasti, do jaké výšky nohou zasahuje (přeskočit), poškození */
const UTOKY = {
  drap: { odstup: 0.3, cela: true, y: 0.01, T: 1.15, r: 0.28, vys: 9, dmg: 12, hod: 0.04 },
  ocas: { odstup: 0.44, cela: false, y: 0.03, T: 1.2, r: 0.32, vys: 0.12, dmg: 15, hod: 0.07 },
  kous: { odstup: 0.27, cela: true, y: 0, T: 1, r: 0.24, vys: 0.25, dmg: 14, hod: 0.05 },
  // střemhlavý nálet shora: zavisí vysoko nad Balrogem, 0,6 s se napřahuje (celý zrudne), pak se
  // vrhne dolů a dopadne na místo, kde Balrog stál; po dopadu chvíli zůstane dole (dá se trefit)
  strmhlav: { odstup: 0, cela: true, y: 0.62, T: 1.35, r: 0.3, vys: 0.14, dmg: 18, hod: 0.08 },
  ohen: { odstup: 0.6, cela: true, y: 0.3, T: 2.05 }
};
const KOMBA = [
  ['drap', 'ocas'],
  ['drap', 'kous'],
  ['ohen', 'drap'],
  ['kous', 'ocas'],
  ['drap', 'ocas', 'kous'],
  ['ocas', 'drap'],
  ['strmhlav', 'drap'],
  ['ocas', 'strmhlav'],
  ['strmhlav', 'ocas', 'kous']
];
const STRM_N = 0.6, // nápřah nad Balrogem
  STRM_D = 0.85; // dopad
export function drakNaLet() {
  // začátek souboje: drak krouží vzadu
  Object.assign(D, { vol: true, y: 0.45, z: 0.85, mir: null, ocas: -1, drap: -1 });
  G.ai = { stav: 'kruh', t: 2.2, vx: -0.25, smer: -1 };
}
// kam se má drak postavit pro útok (D.x), ze které strany a kam se dívat
function cilUtoku(ai, B, w, h, svet) {
  const U = UTOKY[ai.utok],
    hk = h / w,
    d = U.odstup * hk,
    min = 0.25,
    max = svet - 0.25;
  let strana = ai.strana || Math.sign(D.x - B.x) || 1;
  // u kraje arény se postaví z druhé strany
  if (B.x + strana * d < min || B.x + strana * d > max) strana = -strana;
  ai.strana = strana;
  ai.smerU = U.cela ? -strana : strana; // ocas: zády k Balrogovi
  return Math.max(min, Math.min(max, B.x + strana * d));
}
function zacniNalet(ai, B, w, h, svet, T) {
  const U = UTOKY[ai.utok],
    y = ai.utok === 'kous' ? Math.max(0, B.alt - 0.12) : ai.utok === 'ohen' ? U.y + B.zak : U.y;
  presun(ai, cilUtoku(ai, B, w, h, svet), y, 0, T);
  ai.stav = 'nalet';
}
// zuřivost draka: 1 = pod 50 % životů, 2 = pod 30 %, 3 = pod 10 % (rychlejší a delší série útoků, kratší pauzy)
const RAGE_NALET = [1, 0.8, 0.62, 0.45],
  RAGE_DALSI = [0.55, 0.4, 0.3, 0.22];
const ragePodle = () => (G.zD <= ZIVOT_D * 0.1 ? 3 : G.zD <= ZIVOT_D * 0.3 ? 2 : G.zD <= ZIVOT_D * 0.5 ? 1 : 0);
function seriePro(rage) {
  const k = KOMBA[Math.floor(Math.random() * KOMBA.length)].slice(),
    nah = a => a[Math.floor(Math.random() * a.length)];
  if (rage >= 1) k.push(nah(['drap', 'ocas']));
  if (rage >= 2) k.push(nah(['kous', 'strmhlav']));
  if (rage >= 3) k.push(nah(['ohen', 'strmhlav', 'drap']));
  return k;
}
// po omráčení (přitažení / stržení lanem) drak hned zaútočí: nápřah z blízka, bez odletu
function odveta(ai, B, w, h, svet) {
  ai.kombo = seriePro(Math.max(1, G.rage || 0)); // po omráčení vždy aspoň rozzuřená série
  ai.krok = 0;
  ai.strana = 0;
  ai.utok = ai.kombo[0];
  ai.imunita = 3; // další lano ho hned nechytí (ať se omráčení nezřetězí donekonečna)
  D.vol = true;
  zacniNalet(ai, B, w, h, svet, 0.35);
}
export function drakRizeni(dt, B, w, h, svet) {
  const ai = G.ai;
  if (!hra() || D.smrt >= 0) return D.smer;
  if (!ai.stav) drakNaLet();
  const rage = ragePodle(),
    kBal = (B.x - D.x) * w; // + = Balrog vpravo
  if (rage > (G.rage || 0) && D.telo) {
    // práh 50 / 30 / 10 % životů: drak zuří
    text(D.telo[0], D.telo[1] - h * 0.2, rage === 3 ? 'DRAK ZUŘÍ NAPLNO!' : 'DRAK ZUŘÍ!', '#ff3a1a');
    hrej('drakOhen');
  }
  G.rage = rage;
  // přitažený lanem z pozadí: přiletí před Balroga a tam leží omráčený (dá se zbičovat)
  if (ai.pritah) {
    const hk = h / w;
    if (ai.pritah === 1) {
      ai.pritah = 2;
      const strana = Math.sign(D.x - B.x) || 1;
      ai.strana = strana;
      ai.smer = -strana;
      presun(ai, Math.max(0.25, Math.min(svet - 0.25, B.x + strana * 0.3 * hk)), 0.1, 0, 0.6);
    }
    ai.zona = null;
    if (pohyb(ai, dt)) {
      ai.pritah = 0;
      ai.stav = 'odveta'; // po omráčení hned agresivně zaútočí
      ai.t = 0;
    }
    return ai.smer;
  }
  // omráčený u země (lanem): visí na místě a jen klesá, útok se nedokončí; pak pokračuje dál
  if (D.omr > 0 && D.vol && D.pad < 0) {
    D.y = Math.max(0, D.y - dt * 0.3);
    ai.zona = null;
    if (ai.stav === 'utok') ai.t = Math.min(ai.t, 0.01);
    return ai.smer || D.smer;
  }
  ai.t -= dt;
  ai.imunita = Math.max(0, (ai.imunita || 0) - dt);
  if (ai.zona) ai.zona.t += dt;
  switch (ai.stav) {
    case 'kruh': {
      // krátce krouží vzadu, mírně se vlní
      D.x += ai.vx * dt;
      if (D.x < 0.25 || D.x > svet - 0.25) ai.vx = -ai.vx;
      D.x = Math.max(0.2, Math.min(svet - 0.2, D.x));
      D.y += (0.42 + 0.08 * Math.sin(ai.t * 1.7) - D.y) * Math.min(1, dt * 2);
      D.z += (0.85 - D.z) * Math.min(1, dt * 1.5);
      ai.smer = Math.sign(ai.vx);
      if (ai.t <= 0) {
        // vybere sérii útoků; rozzuřený přidá ještě jeden
        ai.kombo = seriePro(rage);
        ai.krok = 0;
        ai.strana = 0;
        ai.utok = ai.kombo[0];
        zacniNalet(ai, B, w, h, svet, RAGE_NALET[rage]);
      }
      break;
    }
    case 'nalet': {
      // přilétá a cestou se navádí na Balroga (dokud nezačne nápřah)
      ai.k[0] = cilUtoku(ai, B, w, h, svet);
      if (ai.utok === 'kous') ai.k[1] = Math.max(0, B.alt - 0.12);
      const hotovo = pohyb(ai, dt, ai.krok ? 0.03 : 0.12);
      ai.smer = ai.u > ai.T * 0.5 ? ai.smerU : Math.sign(ai.k[0] - ai.od[0]) || ai.smerU;
      if (hotovo) {
        ai.smer = ai.smerU;
        drakAkce(ai.utok);
        const U = UTOKY[ai.utok];
        ai.t = U.T;
        ai.stav = 'utok';
        // místo, kam útok dopadne (svět v šířkách obrazovky); u náletu se určí až při nápřahu
        if (U.r && ai.utok !== 'strmhlav')
          ai.zona = {
            x: D.x - ai.strana * U.odstup * (h / w), // před tlamou / drápy, u ocasu za zády
            r: U.r,
            t: 0,
            utok: ai.utok
          };
        ai.mirOd = 0.2;
      }
      break;
    }
    case 'utok': {
      if (ai.utok === 'ohen') {
        // plamen nejdřív míří nad Balroga a pak se táhne po zemi přes něj
        const tb = D.tlamaBod || [D.x * w, 0],
          bx = B.x * w,
          by = o.zem - (B.zak + 0.12) * h,
          cil = Math.atan2(by - tb[1], Math.abs(bx - tb[0])),
          p = Math.max(0, Math.min(1, (UTOKY.ohen.T - ai.t - 0.45) / 1.2));
        D.mir = Math.max(0.05, Math.min(1.25, cil - 0.35 + p * 0.75));
      }
      if (ai.utok === 'strmhlav') {
        const e = UTOKY.strmhlav.T - ai.t, // čas od začátku útoku
          y0 = UTOKY.strmhlav.y;
        if (e < STRM_N) {
          // visí nad Balrogem a sleduje ho; těsně před vrhem si cíl zamkne
          if (e < STRM_N - 0.12) ai.cx = B.x;
          D.x += (ai.cx - D.x) * Math.min(1, dt * 4);
          D.y = y0 + 0.03 * Math.sin(e * 9);
          ai.smer = Math.sign(kBal) || ai.smer;
        } else if (e < STRM_D) {
          if (!ai.zona) {
            ai.zona = { x: ai.cx, r: UTOKY.strmhlav.r, t: 0, utok: 'strmhlav' };
            ai.vrhOd = [D.x, D.y];
          }
          const p = (e - STRM_N) / (STRM_D - STRM_N);
          D.x = ai.vrhOd[0] + (ai.cx - ai.vrhOd[0]) * p;
          D.y = ai.vrhOd[1] * (1 - p * p); // zrychluje k zemi
        } else {
          if (!ai.dopadl) {
            ai.dopadl = true;
            D.y = 0;
            D.udalosti.push('strmhlav');
          }
          D.y = Math.min(0.1, D.y + dt * 0.15);
        }
      }
      if (ai.t <= 0) {
        D.mir = null;
        ai.zona = null;
        ai.dopadl = false;
        ai.krok++;
        if (ai.krok < ai.kombo.length) {
          // hned další útok – rychlé přemístění
          ai.utok = ai.kombo[ai.krok];
          if (ai.utok !== 'ocas' && Math.random() < 0.5) ai.strana = -ai.strana; // přeletí na druhou stranu
          zacniNalet(ai, B, w, h, svet, RAGE_DALSI[rage]);
        } else {
          // po sérii na chvíli odletí
          ai.stav = 'odlet';
          const pryc = D.x < svet / 2 ? svet - 0.4 : 0.4;
          presun(ai, pryc, 0.45, 0.85, 1.1);
        }
      }
      break;
    }
    case 'odlet': {
      ai.smer = Math.sign(ai.k[0] - ai.od[0]) || ai.smer;
      if (pohyb(ai, dt, 0.1)) {
        ai.stav = 'kruh';
        ai.vx = 0.25 * (Math.sign(ai.k[0] - ai.od[0]) || 1);
        ai.t = [0.9, 0.5, 0.3, 0.1][rage] + Math.random() * [1, 0.6, 0.4, 0.2][rage];
      }
      break;
    }
    case 'odveta': {
      odveta(ai, B, w, h, svet); // (běží až po skončení omráčení)
      break;
    }
    case 'lezi': {
      // po stržení leží na zemi; až se probere, vzlétne zpátky na pozadí
      if (D.omr <= 0 && D.pad < 0) {
        D.y = 0;
        odveta(ai, B, w, h, svet); // probere se a hned zaútočí (neodletí)
      }
      break;
    }
  }
  // drak stržený lanem padá (řeší drak.js); po dopadu leží
  if (D.pad >= 0 || (!D.vol && ai.stav !== 'lezi')) {
    ai.stav = 'lezi';
    ai.zona = null;
    D.mir = null;
  }
  if (D.omr > 0) ai.zona = null; // omráčený útok nedokončí
  return ai.smer || Math.sign(kBal) || D.smer;
}
const o = { zem: 0, w: 1, h: 1, dotyk: matchMedia('(pointer:coarse)').matches }; // rozměry a výška podlahy (px) – nastavuje soubojKrok

/* ---- jeden krok souboje: události draka, oheň, časovače ---- */
export function soubojKrok(dt, o_) {
  const { B, w, h, castice, bTelo } = o_;
  o.zem = o_.zem;
  o.w = w;
  o.h = h;
  G.nezr = Math.max(0, G.nezr - dt);
  G.bolest = Math.max(0, G.bolest - dt * 1.5);
  G.lanoCd = Math.max(0, G.lanoCd - dt);
  G.skokCd = Math.max(0, G.skokCd - dt);
  G.ohenCd = Math.max(0, G.ohenCd - dt);
  G.bicCd = Math.max(0, G.bicCd - dt);
  // zásobník biče: vyčerpaná série (nebo nedočerpaná po chvilce) se dobíjí, během dobíjení bič nejde použít
  const bmax = bicSerie();
  if (G.bicNab > bmax) G.bicNab = bmax;
  if (!G.bicDobij) {
    if (G.bicNab <= 0) G.bicDobij = true;
    else if (G.bicNab < bmax && (G.bicPauza += dt) > 1.2) G.bicDobij = true;
  }
  if (G.bicDobij) {
    G.bicProg += dt / ((cdE(CFG.whipCd, 'bic') * 1.5) / bmax);
    if (G.bicProg >= 1) {
      G.bicProg = 0;
      G.bicNab++;
    }
    if (G.bicNab >= bmax) {
      G.bicNab = bmax;
      G.bicDobij = false;
      G.bicProg = 0;
    }
  }
  if (G.bicKombo > 0 && (G.bicT += dt) > 5) komboKonec('Kombo vypršelo');
  G.stit = Math.max(0, G.stit - dt);
  if (G.konec) G.konecT += dt;
  for (const tx of G.texty) {
    tx.t += dt;
    tx.y -= 40 * dt;
  }
  G.texty = G.texty.filter(tx => tx.t < 1.2);
  // události draka
  const ud = D.udalosti || [];
  while (ud.length) {
    const u = ud.shift();
    const dxp = (B.x - D.x) * w;
    const z = G.ai.zona;
    if (u === 'strmhlav') {
      // dopad náletu: otřes a prach
      for (let i = 0; i < 40 && castice.length < 1500; i++)
        castice.push({
          x: D.x * w + (Math.random() - 0.5) * h * 0.5,
          y: o.zem - h * 0.01,
          vx: (Math.random() - 0.5) * 600,
          vy: -Math.random() * 260,
          r: 2 + Math.random() * 3,
          t: 0,
          d: 0.4 + Math.random() * 0.5,
          b: 0,
          s: Math.random() * 20,
          z: ''
        });
      B.otres = Math.max(B.otres || 0, 0.8);
    }
    if ((u === 'drap' || u === 'ocas' || u === 'kous' || u === 'strmhlav') && z && z.utok === u) {
      // zásah podle značky na zemi: Balrog v ní a nevyskočil dost vysoko
      const U = UTOKY[u];
      if (Math.abs(B.x - z.x) * w < (z.r + 0.05) * h && (B.alt || 0) < U.vys) {
        if (G.nezr > 0 && B.uskok && B.skok >= 0) {
          // správný úskok: Balrog byl v zóně, ale uhnul – nabije se super oheň
          G.zar = 100;
          text(bTelo[0], bTelo[1] - 60, 'Dokonalý úskok!', '#ffd24a');
          hrej('soulShot');
        }
        zranBalroga(U.dmg, bTelo);
        B.x += (Math.sign(B.x - D.x) || 1) * U.hod; // odhodí ho od draka
        B.otres = Math.max(B.otres || 0, 0.6);
      }
      G.ai.zona = null;
    } else if (u === 'dopad') {
      if (Math.abs(dxp) < h * 0.32) {
        zranBalroga(20, bTelo);
        B.x += Math.sign(dxp || 1) * 0.06;
      }
    }
  }
  if (!hra()) return;
  // oheň: dračí pálí Balroga (málo) a plní mu měřič, Balrogův drakovi skoro neublíží
  const rx = h * 0.1,
    ry = h * 0.15,
    k60 = dt * 60;
  let vB = 0,
    vD = 0;
  for (const c of castice) {
    if (c.b !== 1 || c.t / c.d > (c.z === 'd' ? 0.85 : 0.75)) continue;
    if (c.z === 'd') {
      const a = (c.x - bTelo[0]) / rx,
        b = (c.y - bTelo[1]) / ry;
      if (a * a + b * b <= 1) vB++;
    } else if (c.z === 'b' && vDrakovi(c.x, c.y, h)) vD++;
  }
  if (vB) {
    // ohnivý závoj (Oheň): dračí plamen Balroga nepálí a nabíjí měřič třikrát rychleji
    if (G.stit <= 0) zranBalroga(vB * 0.0025 * k60, bTelo, 0);
    G.zar = Math.min(100, G.zar + vB * 0.006 * k60 * (G.stit > 0 ? 3 : 1));
  }
  G.drakOhenT = Math.max(0, (G.drakOhenT || 0) - dt);
  if (vD) {
    if (G.drakOhenT <= 0 && D.smrt < 0) {
      hrej('drakOhen'); // drak řve, když schytává oheň
      G.drakOhenT = 0.9;
    }
    // oheň nic nebere, jen rozžhavuje: je třeba ho aktivně trefovat 2 celé vteřiny (dohromady, lišta se mezi plameny nevrací)
    if (!G.drakZhav) {
      G.zarD = Math.min(100, G.zarD + dt * 50);
      if (G.zarD >= 100) G.drakZhav = true;
    }
    G.drakOhenMez = 1.2;
  } else if (!G.drakZhav && G.zarD > 0) {
    // bez ohně lišta chladne, ale hodně pomalu (po 1,2 s, jen 5 bodů za vteřinu), aby šla doplňovat
    G.drakOhenMez = Math.max(0, (G.drakOhenMez || 0) - dt);
    if (G.drakOhenMez <= 0) G.zarD = Math.max(0, G.zarD - dt * 5);
  }
}

/* ---- kreslení: vyskakující čísla ve světě a ukazatele na obrazovce ---- */
export function hudSvet(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia,serif';
  for (const tx of G.texty) {
    ctx.globalAlpha = Math.max(0, 1 - tx.t / 1.2);
    ohFill(ctx, tx.s, tx.x, tx.y);
  }
  ctx.restore();
}
function pruh(ctx, x, y, sirka, vyska, podil, barva, vpravo = false, popis = '') {
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - 2, y - 2, sirka + 4, vyska + 4);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(x, y, sirka, vyska);
  ctx.fillStyle = barva;
  const s = sirka * Math.max(0, Math.min(1, podil));
  ctx.fillRect(vpravo ? x + sirka - s : x, y, s, vyska);
  if (popis) {
    ctx.font = 'bold ' + Math.max(9, vyska - 3) + 'px Georgia,serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ohFill(ctx, popis, x + sirka / 2, y + vyska - 3);
  }
}
// bezPruhu: na dotyku jsou ukazatele v pruhu nad hrou (hudPanel), na hře zůstane jen záblesk a konec
export function hud(ctx, w, h, bezPruhu = false) {
  if (G.rezim !== 'hra') return;
  // rudý záblesk po zásahu
  if (G.bolest > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, 'rgba(160,0,0,0)');
    g.addColorStop(1, 'rgba(160,0,0,' + (G.bolest * 0.8).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (bezPruhu) return konecKresli(ctx, w, h);
  if (!G.konec && G.skore > 0) {
    // skóre a kombo uprostřed nahoře
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Georgia,serif';
    ctx.fillStyle = '#ffd9a0';
    ohFill(ctx, 'Skóre ' + Math.round(G.skore) + (G.bicKombo > 1 ? '  ·  Kombo ×' + G.bicKombo : ''), w / 2, 56);
  }
  // jen životy: Balrog vlevo nahoře, drak vpravo nahoře (úplně nahoře)
  const sw = Math.min(360, w * 0.36),
    y = 14;
  pruh(ctx, 20, y, sw, 16, G.zB / (G.zBmax || SRDCE), '#e0401a', false, Math.ceil(G.zB) + ' / ' + (G.zBmax || SRDCE));
  if (G.angmar) {
    const p = G.pravy;
    if (p) pruh(ctx, w - 20 - sw, y, sw, 16, p.podil, p.barva, true, p.text);
  } else pruh(ctx, w - 20 - sw, y, sw, 16, G.zD / ZIVOT_D, '#8a2be2', true, Math.ceil(G.zD) + ' / ' + ZIVOT_D);
  // rozžhavení draka pod jeho životy; plné = drak žhne, dokud ho nepraštíš bičem (jistý kritický zásah)
  if (!G.angmar) pruh(ctx, w - 20 - sw * 0.7, y + 24, sw * 0.7, 8, G.zarD / 100, G.drakZhav ? (Date.now() % 400 < 200 ? '#ff3a1a' : '#ff9a60') : '#d8431f', true);
  // ohnivý měřič (nabíjí ho dračí oheň) pod životy Balroga; plný = ohnivá vlna
  pruh(ctx, 20, y + 24, sw * 0.7, 8, G.zar / 100, G.zar >= 100 ? (Date.now() % 400 < 200 ? '#fff0a0' : '#ffb020') : '#ff8a20');
  ctx.textAlign = 'left';
  // lišta schopností vlevo dole (jako v Morii)
  const BW = 150,
    by = h - 34;
  [
    [G.stit > 0 ? G.stit / 1.6 : 1 - G.ohenCd / (G.ohenMax || 8), '#ff8a20', 'Mezerník – oheň', G.ohenCd <= 0 && G.stit <= 0],
    [
      (G.bicNab + G.bicProg) / bicSerie(),
      '#ffd23a',
      'E – bič ' + G.bicNab + '/' + bicSerie(),
      G.bicNab > 0 && !G.bicDobij
    ],
    [1 - G.lanoCd / (G.lanoMax || 5), '#ffb347', 'Q – přitažení', G.lanoCd <= 0],
    [1 - G.skokCd / (G.skokMax || 1), '#4cc8ff', 'Shift – skok', G.skokCd <= 0]
  ].forEach((q, i) => {
    const x = 12 + i * (BW + 14),
      f = Math.max(0, Math.min(1, q[0]));
    ctx.fillStyle = '#000a';
    ctx.fillRect(x, by, BW, 18);
    ctx.globalAlpha = q[3] ? 1 : 0.55;
    ctx.fillStyle = q[1];
    ctx.fillRect(x, by, BW * f, 18);
    ctx.globalAlpha = 1;
    if (q[3]) {
      ctx.strokeStyle = q[1];
      ctx.lineWidth = 2;
      ctx.strokeRect(x, by, BW, 18);
    }
    ctx.textAlign = 'center';
    ctx.font = '14px Georgia,serif';
    ctx.fillStyle = '#fff';
    ohFill(ctx, q[2], x + BW / 2, by + 14);
  });
  konecKresli(ctx, w, h);
}
// horní pruh nad hrou na telefonu: životy obou, ohnivý měřič a nabíjení lana
export function hudPanel(ctx, w, h, prekryv = false) {
  if (!prekryv) ctx.clearRect(0, 0, w, h);
  const m = 6,
    sw = (w - 3 * m) / 2,
    yb = h * 0.42,
    vb = Math.max(7, h * 0.2),
    lista = (x, podil, barva, vpravo) => {
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(x - 1, yb - 1, sw + 2, vb + 2);
      ctx.fillStyle = '#2a0d05';
      ctx.fillRect(x, yb, sw, vb);
      ctx.fillStyle = barva;
      const d = sw * Math.max(0, Math.min(1, podil));
      ctx.fillRect(vpravo ? x + sw - d : x, yb, d, vb);
    };
  lista(m, G.zB / (G.zBmax || SRDCE), '#e0401a', false);
  lista(w - m - sw, G.angmar ? (G.pravy ? G.pravy.podil : 0) : G.zD / ZIVOT_D, G.angmar && G.pravy ? G.pravy.barva : '#8a2be2', true);
  ctx.font = 'bold ' + Math.max(8, vb) + 'px Georgia,serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ohFill(ctx, Math.ceil(G.zB) + ' / ' + (G.zBmax || SRDCE), m + sw / 2, yb + vb - 1);
  ohFill(ctx, G.angmar ? (G.pravy ? G.pravy.text : '') : Math.ceil(G.zD) + ' / ' + ZIVOT_D, w - m - sw / 2, yb + vb - 1);
  if (!G.angmar) {
    ctx.fillStyle = '#2a0d05';
    ctx.fillRect(w - m - sw * 0.7, yb + vb + 4, sw * 0.7, Math.max(4, h * 0.11));
    ctx.fillStyle = G.drakZhav ? '#ff3a1a' : '#d8431f';
    const dz = (sw * 0.7 * G.zarD) / 100;
    ctx.fillRect(w - m - dz, yb + vb + 4, dz, Math.max(4, h * 0.11));
  }
  // ohnivý měřič pod životy Balroga
  const ym = yb + vb + 4,
    vm = Math.max(4, h * 0.11);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(m, ym, sw * 0.7, vm);
  ctx.fillStyle = G.zar >= 100 ? (Date.now() % 400 < 200 ? '#fff0a0' : '#ffb020') : '#ff8a20';
  ctx.fillRect(m, ym, (sw * 0.7 * Math.min(100, G.zar)) / 100, vm);
}
function konecKresli(ctx, w, h) {
  if (G.konec) {
    const a = Math.min(1, G.konecT / 1.5),
      fk = Math.min(1, w / 800);
    ctx.fillStyle = 'rgba(0,0,0,' + (a * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(64 * Math.max(0.55, fk))}px Georgia,serif`;
    ctx.fillStyle = G.konec === 'vyhra' ? '#ffd23a' : '#ff5a3a';
    ohFill(ctx, G.konec === 'vyhra' ? (G.angmar ? 'Angmar padl!' : 'Drak padl!') : 'Balrog padl…', w / 2, h * 0.42);
    ctx.font = `${Math.round(22 * Math.max(0.7, fk))}px Georgia,serif`;
    ctx.fillStyle = '#ffd9a0';
    const fy = Math.max(0.6, fk);
    ohFill(
      ctx,
      'Skóre: ' + Math.round(G.skore) + '  ·  Rekord: ' + rekord(G.angmar ? 'angmar' : 'erebor', G.skore) + '  ·  nejvyšší kombo ×' + G.bicKomboMax + (G.angmar && G.pravy && G.pravy.konecInfo ? '  ·  ' + G.pravy.konecInfo : ''),
      w / 2,
      h * 0.42 + 26 * fy
    );
    ctx.fillStyle = '#ffd23a';
    ohFill(ctx, G.tokMsg || 'Tokeny: …', w / 2, h * 0.42 + 50 * fy);
    ohFill(ctx, 'Drop: ' + dropZaKolo(), w / 2, h * 0.42 + 74 * fy);
    ctx.fillStyle = '#ffd9a0';
    ohFill(
      ctx,
      o.dotyk ? 'Ťukni – znovu · ⏸ – mapa' : 'Esc – mapa',
      w / 2,
      h * 0.42 + 98 * fy
    );
    // žebříček Ereboru pod nápisem (top 10; načte se po odeslání skóre)
    const y0 = h * 0.42 + 128 * Math.max(0.6, fk),
      lh = Math.max(18, Math.min(30, (h - y0 - 10) / 11)),
      f = Math.round(lh * 0.72),
      sx = Math.min(w - 20, 460 * Math.max(0.7, fk)),
      x0 = w / 2 - sx / 2;
    ctx.font = `bold ${f}px Georgia,serif`;
    ctx.fillStyle = '#ffb060';
    ctx.textAlign = 'center';
    const bid = G.angmar ? 'angmar' : 'erebor';
    ohFill(ctx, G.angmar ? 'Žebříček Angmaru' : 'Žebříček Ereboru', w / 2, y0);
    const rad = (S.boardFor === bid && S.board) || [];
    if (!rad.length) {
      ctx.font = `${f}px Georgia,serif`;
      ctx.fillStyle = '#ffd9a0';
      ohFill(ctx, (S.boardFor === bid && S.boardMsg) || '', w / 2, y0 + lh);
    }
    ctx.font = `${f}px Georgia,serif`;
    rad.slice(0, 10).forEach((r, i) => {
      const y = y0 + (i + 1) * lh,
        me = S.nick && String(r.nick).toLowerCase() === String(S.nick).toLowerCase();
      ctx.fillStyle = me ? '#ffd23a' : '#fff';
      ctx.textAlign = 'left';
      ohFill(ctx, i + 1 + '. ' + r.nick, x0, y);
      ctx.textAlign = 'right';
      ohFill(ctx, r.skore + (r.vlna ? '  ×' + r.vlna : ''), x0 + sx, y);
    });
    ctx.textAlign = 'center';
    ctx.globalAlpha = 1;
  }
}
