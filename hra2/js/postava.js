/* Postava hráče: úroveň, zkušenosti, zlato, schopnosti, inventář. Z ní prepocitej() plní HRDINA (hrdina.js).
   Ukládá se v prohlížeči (hra2_postava_<nick>) a přes server.js i na server. */
import { HRDINA } from './hrdina.js';
import { cti, pis } from './nastaveni.js';
import { serverZmena } from './server.js';
import { def, ENCH_MAX, rizikoNa, silaVeci, SVITKY } from './predmety.js';
import { maPrsten, uroven as stavba, vyuctuj } from './rise.js';
import { S } from './stav.js';

export const MAX_UROVEN = 30;
export const xpNa = u => Math.round(120 * Math.pow(u, 1.5)); // kolik zkušeností chce úroveň u → u + 1

// Schopnosti (strom): vetev = sloupec stromu, po = předchozí schopnost (stupeň nejde výš než u ní); od = úroveň postavy, od které jde učit; každý další stupeň o 2 úrovně výš. h(l) = hodnoty stupně l do HRDINA[id], c = čísla do popisu
export const SKILLY = [
  { id: 'skok', vetev: 'Pohyb', kl: 'Mezerník', n: 'Skok', od: 1, zaklad: 1, h: l => ({ mavnuti: l }), p: 'Ve vzduchu můžeš vyskočit znovu. Drž směr a sám plachtíš: čím výš jsi, tím dál doletíš.', c: h => `${h.mavnuti}× ve vzduchu` },
  { id: 'dash', vetev: 'Pohyb', po: 'skok', kl: 'Shift', n: 'Posun', od: 1, zaklad: 1, h: l => ({ delka: 4.5 + 0.5 * l, dobijeni: 2.4 - 0.2 * l }), p: 'Rychle tě posune směrem, kterým běžíš.', c: h => `${cis(h.delka)} m · znovu za ${cis(h.dobijeni)} s` },
  { id: 'bic', vetev: 'Bič', kl: 'E', n: 'Bič', od: 1, zaklad: 1, h: l => ({ dmg: 50 + 10 * l, dosah: 5.4 + 0.2 * l }), p: 'Tři šlehy před sebe: zprava, zleva a nakonec těžké prásknutí rovně dopředu, které dosáhne dál. Pořád dokola slábne, střídej ho s jinými útoky.', c: h => `zranění ${h.dmg} · výseč 90° · ${cis(h.dosah)} m` },
  { id: 'pritah', vetev: 'Bič', po: 'bic', kl: 'Q', n: 'Přitažení', od: 1, zaklad: 1, h: l => ({ dosah: 8 + l, dobijeni: 5.5 - 0.5 * l }), p: 'Omotá bičem nepřítele před tebou a přitáhne ho k tobě.', c: h => `z ${cis(h.dosah)} m · znovu za ${cis(h.dobijeni)} s` },
  { id: 'priskok', vetev: 'Pohyb', po: 'dash', kl: '1', n: 'Přískok', od: 1, zaklad: 1, h: l => ({ dmg: 80 + 40 * l, dosah: 9.5 + 1.5 * l, dobijeni: 6.6 - 0.6 * l }), p: 'Skočí k označenému nepříteli.', c: h => `až ${cis(h.dosah)} m · zranění ${h.dmg} · znovu za ${cis(h.dobijeni)} s` },
  { id: 'mec', vetev: 'Meč a oheň', kl: '2', n: 'Meč', od: 1, zaklad: 1, h: l => ({ dmg: 210 + 50 * l, dosah: 4.6, dobijeni: 2.6 - 0.2 * l }), p: 'Tři rány po sobě, třetí srazí všechny kolem. Ve vzduchu se s mečem zřítíš na zem.', c: h => `zranění ${h.dmg} · znovu za ${cis(h.dobijeni)} s` },
  { id: 'ohen', vetev: 'Meč a oheň', po: 'mec', kl: '3', n: 'Oheň', od: 2, zaklad: 0, h: l => ({ ma: l > 0, delka: 5.5 + 0.5 * l, sire: 0.9 + 0.1 * l, dobijeni: 9 - l, dmg: 15 + 3 * l }), p: 'Chrlí oheň před sebe.', c: h => `${cis(h.delka)} m · znovu za ${cis(h.dobijeni)} s` },
  { id: 'vlna', vetev: 'Meč a oheň', po: 'ohen', kl: '4', n: 'Tlaková vlna', od: 5, zaklad: 0, h: l => ({ ma: l > 0, dmg: 180 + 40 * l, dosah: 7 + 0.5 * l }), p: 'Odhodí a zapálí všechny kolem. Nabíjí se tím, jak trefuješ nepřátele bičem a mečem.', c: h => `zranění ${h.dmg} · do ${cis(h.dosah)} m` },
  { id: 'vir', vetev: 'Plamen Udûnu', kl: '5', n: 'Ohnivý vír', od: 8, zaklad: 0, h: l => ({ ma: l > 0, dmg: 55 + 15 * l, dosah: 5.5 + 0.3 * l, dobijeni: 22 - 1.5 * l }), p: 'Roztočí bič kolem sebe. Vír nepřátele vtahuje, pálí a nakonec je rozmetá do stran. Můžeš při něm běhat.', c: h => `zranění ${8 * h.dmg} a výbuch ${2.5 * h.dmg} · ${cis(h.dosah)} m · znovu za ${cis(h.dobijeni)} s` },
  { id: 'trhlina', vetev: 'Plamen Udûnu', po: 'vir', kl: '6', n: 'Trhlina', od: 11, zaklad: 0, h: l => ({ ma: l > 0, dmg: 300 + 80 * l, delka: 14 + 1.2 * l, dobijeni: 17 - l }), p: 'Udeří mečem do země. Ta před ním praskne, láva vyhodí nepřátele do vzduchu a chvíli je pak ještě pálí.', c: h => `zranění ${h.dmg} · ${cis(h.delka)} m dopředu · znovu za ${cis(h.dobijeni)} s` },
  { id: 'udun', vetev: 'Plamen Udûnu', po: 'trhlina', kl: '7', n: 'Zkáza z nebes', od: 14, zaklad: 0, h: l => ({ ma: l > 0, dmg: 180 + 40 * l, kamenu: 10 + l, kamen: 2.6, dopad: 400 + 100 * l, dosah: 7 + 0.4 * l, dobijeni: 40 - 3 * l }), p: 'Vznese se na křídlech a na nepřátele prší hořící kameny. Pak se zřítí a všechno kolem vybuchne. Ve vzduchu ho nic nezraní.', c: h => `${h.kamenu} kamenů po ${h.dmg} · dopad ${h.dopad} · znovu za ${cis(h.dobijeni)} s` }
];
// Pasivky: platí pořád, hodnoty za stupeň jsou z Hry 1 (Inventář → Vlastnosti), Vysávání životů je nové
export const PASIVKY = [
  { id: 'zivot', n: 'Životy', c: l => `+${(1000 * l).toLocaleString('cs')} životů` },
  { id: 'obrana', n: 'Obrana', c: l => `${l} % šance vykrýt ránu · rány berou o ${4 * l} % méně` },
  { id: 'poskozeni', n: 'Poškození', c: l => `všechny útoky o ${5 * l} % silnější` },
  { id: 'kriticky', n: 'Kritický zásah', c: l => `${l} % šance na pětinásobný zásah` },
  { id: 'rychlost', n: 'Rychlost', c: l => `běh o ${5 * l} % rychlejší` },
  { id: 'dobijeni', n: 'Přebíjecí doby', c: l => `schopnosti se dobíjí o ${5 * l} % rychleji` },
  { id: 'vysavani', n: 'Vysávání životů', c: l => `${l} % ze zranění nepřátel se ti vrátí jako životy` }
];
const cis = x => String(Math.round(x * 10) / 10).replace('.', ',');
export const MAX_SKILL = 5;

export const P = {};
let klic = 'postava';
const nova = () => ({ uroven: 1, xp: 0, zlato: 0, body: 0, bodyP: 0, pasivky: Object.fromEntries(PASIVKY.map(s => [s.id, 0])), skilly: Object.fromEntries(SKILLY.map(s => [s.id, s.zaklad])), veci: [], nasazeno: {}, hotovo: {}, navic: 0, svitky: { svitek: 0, blessed: 0 } });
// u = postava ze serveru, jinak ta z prohlížeče
export function nactiPostavu(nick, u) {
  klic = 'postava_' + nick.toLowerCase();
  if (u) pis(klic, u);
  else u = cti(klic);
  const n = nova();
  for (const j in P) delete P[j];
  Object.assign(P, n, u);
  P.skilly = { ...n.skilly, ...P.skilly };
  // staré schopnosti 5–7 (aura, zastrašení, zmenšení): naučené stupně platí pro nové
  for (const [stara, nova_] of [['aura', 'vir'], ['strach', 'trhlina'], ['mala', 'udun']])
    if (stara in P.skilly) {
      P.skilly[nova_] = Math.max(P.skilly[nova_], P.skilly[stara]);
      delete P.skilly[stara];
    }
  P.pasivky = { ...n.pasivky, ...P.pasivky };
  P.hotovo = { ...P.hotovo };
  if (u && u.bodyP === undefined) P.bodyP = P.uroven - 1; // postava z doby před pasivkami
  P.veci = P.veci.filter(v => def(v.id));
  if (P.vyuka === undefined || P.hotovo.sin) P.vyuka = 99;
  P.test = nick.toLowerCase() === 'test';
  if (P.test) {
    // účet TEST má všechno na maximu
    P.uroven = MAX_UROVEN;
    P.xp = P.body = P.bodyP = 0;
    for (const s of SKILLY) P.skilly[s.id] = MAX_SKILL;
    for (const s of PASIVKY) P.pasivky[s.id] = MAX_SKILL;
  }
  prepocitej();
  vyuctuj(); // co se stalo v Říši, když se nehrálo (rise.js)
}
/* výuka (první kolo): nový hráč ji hraje se svou postavou a co získá, to má; kdo už má rozehráno, dostane na ni cvičnou */
let schovana = null;
const nahrad = u => {
  for (const j in P) delete P[j];
  Object.assign(P, u);
};
export function zacniVyuku() {
  if (schovana || (!P.test && P.uroven === 1 && !P.veci.length && !P.hotovo.sin)) return;
  schovana = structuredClone(P);
  nahrad({ ...nova(), vyuka: 0, test: P.test, cvicna: true });
  prepocitej();
}
export function skonciVyuku(preskocit) {
  const h = P.hotovo.sachta || (preskocit ? 1 : 0);
  if (schovana) nahrad(schovana);
  schovana = null;
  if (odlozena) {
    const u = odlozena;
    odlozena = null;
    nactiPostavu(klic.slice(8), u);
  }
  if (h) {
    if (!P.hotovo.sachta || !preskocit) P.vyuka = preskocit ? 99 : 0; // v Morii ještě pár rad
    P.hotovo.sachta = h;
  }
  prepocitej();
  uloz();
}
// co se ukládá
export const kUlozeni = () => {
  if (odlozena) return odlozena;
  const { test, cvicna, ...u } = schovana || P; // při cvičné výuce se ukládá skutečná postava
  return u;
};
// postava ze serveru přišla během výuky: vymění se, až výuka skončí
let odlozena = null;
export function prijmiPostavu(nick, u) {
  if (P.cvicna || S.vyuka) odlozena = u;
  else nactiPostavu(nick, u);
}
const uloz = () => {
  if (P.cvicna || !P.skilly || odlozena) return;
  P.kdy = Date.now(); // která z dvou stejně daleko došlých postav je novější (server.js)
  pis(klic, kUlozeni());
  serverZmena();
};
// výuka: kolikátý krok je na řadě (ukol.js)
export function ulozVyuku(i) {
  P.vyuka = i;
  uloz();
}
export const ulozPostavu = uloz;
const zmeneno = () => {
  prepocitej();
  uloz();
};

export const nasazena = typ => P.veci.find(v => v.u === P.nasazeno[typ]) || null;
export const jeNasazena = v => P.nasazeno[def(v.id).typ] === v.u;
export function prepocitej() {
  const u = P.uroven - 1,
    q = P.pasivky,
    H = HRDINA;
  H.zivoty = 2000 + 120 * u + 1000 * q.zivot;
  H.poskozeni = (1 + 0.05 * u) * (1 + 0.05 * q.poskozeni);
  H.vykryti = 0.01 * q.obrana;
  H.odolnost = 0.04 * q.obrana;
  H.kriticky = 0.01 * q.kriticky;
  H.vysavani = 0.01 * q.vysavani;
  H.rychlost = 6.2 * (1 + 0.05 * q.rychlost);
  H.zlato = 1;
  for (const s of SKILLY) Object.assign(H[s.id], s.h(P.skilly[s.id]));
  for (const typ of ['mec', 'bic', 'kridla', 'rohy', 'prsten']) {
    const v = nasazena(typ);
    if (typ !== 'prsten') H.enchant[typ] = v ? v.en : 0;
    if (!v) continue;
    const s = silaVeci(def(v.id), v.en),
      kratsi = 1 - Math.min(0.6, s);
    if (typ === 'mec') H.mec.dmg *= 1 + s;
    else if (typ === 'bic') {
      H.bic.dmg *= 1 + s;
      H.pritah.dobijeni *= kratsi;
    } else if (typ === 'kridla') {
      H.dash.dobijeni *= kratsi;
      H.priskok.dobijeni *= kratsi;
    } else if (typ === 'rohy') {
      H.priskok.dmg *= 1 + s;
      H.odolnost += Math.min(0.2, s / 4);
    } else if (v.id === 'prsten_ohne') H.ohen.dobijeni *= kratsi;
    else if (v.id === 'prsten_khazad') H.zlato += s;
    else H.poskozeni *= 1 + s;
  }
  if (P.hotovo.stary_hvozd) H.rychlost *= 1.08; // pero Toma Bombadila
  // prsteny moci a stavby Říše (rise.js)
  if (maPrsten('narya')) (H.ohen.dmg *= 1.15), (H.vlna.dmg *= 1.15);
  H.poskozeni *= (1 + 0.01 * stavba('trun')) * (maPrsten('jeden') ? 1.1 : 1);
  H.zivoty = Math.round(H.zivoty * (1 + 0.01 * stavba('draci')) * (maPrsten('jeden') ? 1.1 : 1));
  for (const co of ['dash', 'pritah', 'priskok', 'mec', 'ohen', 'vir', 'trhlina', 'udun']) H[co].dobijeni *= 1 - 0.05 * q.dobijeni;
}

// poražený boss: kde a nejvyšší kolo (úkoly, otevřené portály)
export function dokonceno(lok, kolo = 1) {
  P.hotovo[lok] = Math.max(P.hotovo[lok] || 0, kolo);
  uloz();
}
// zkušenosti a zlato za zabití; vrátí, o kolik úrovní postava povýšila
export function odmena(xp, zlato) {
  P.zlato += Math.round(zlato * HRDINA.zlato);
  let o = 0;
  if (P.uroven < MAX_UROVEN) P.xp += xp;
  while (P.uroven < MAX_UROVEN && P.xp >= xpNa(P.uroven)) {
    P.xp -= xpNa(P.uroven);
    P.uroven++;
    P.body++;
    P.bodyP++;
    o++;
  }
  if (P.uroven >= MAX_UROVEN) P.xp = 0;
  zmeneno();
  return o;
}
// proč nejde schopnost učit ('' = jde)
export const chybiSkill = s => {
  const l = P.skilly[s.id],
    treba = s.od + 2 * (l - s.zaklad);
  if (l >= MAX_SKILL) return 'Nejvyšší stupeň';
  if (s.po && P.skilly[s.po] <= l) return 'Nejdřív ' + SKILLY.find(q => q.id === s.po).n;
  return P.uroven < treba ? `Od úrovně ${treba}` : P.body < 1 ? 'Chybí bod' : '';
};
export function naucSkill(s) {
  if (chybiSkill(s)) return false;
  P.body--;
  P.skilly[s.id]++;
  zmeneno();
  return true;
}
export const chybiPasivka = s => (P.pasivky[s.id] >= MAX_SKILL ? 'Nejvyšší stupeň' : P.bodyP < 1 ? 'Chybí bod' : '');
export function naucPasivku(s) {
  if (chybiPasivka(s)) return false;
  P.bodyP--;
  P.pasivky[s.id]++;
  zmeneno();
  return true;
}
export function ziskej(id, ks = 1) {
  if (SVITKY.some(s => s.id === id)) P.svitky[id] += ks;
  else P.veci.push({ u: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), id, en: 0 });
  uloz();
}
// Srdce ohně: život navíc, Balrog po smrti rovnou vstane (nejvýš tři)
export const NAVIC = { max: 3, cena: 3000 };
export function kupNavic() {
  if (P.navic >= NAVIC.max || P.zlato < NAVIC.cena) return false;
  P.zlato -= NAVIC.cena;
  P.navic++;
  uloz();
  return true;
}
export function ozij() {
  if (P.cvicna || !(P.navic > 0)) return false;
  P.navic--;
  uloz();
  return true;
}
// podoba (P.modry): 0 ohnivý, 1 modrý (po svržení Gandalfa Šedého), 2 bílý (druhý konec, konec.js)
export const smiModry = () => !!P.hotovo.schody;
export const smiBily = () => !!P.hotovo.konec_ohen;
export const podoba = () => (P.modry === 2 ? (smiBily() ? 2 : 0) : P.modry && smiModry() ? 1 : 0);
export function obarvi(n) {
  P.modry = n;
  uloz();
}
export function prepniVec(v) {
  const typ = def(v.id).typ;
  if (jeNasazena(v)) delete P.nasazeno[typ];
  else P.nasazeno[typ] = v.u;
  zmeneno();
}
export function kup(id) {
  const d = def(id);
  if (!d.cena || P.zlato < d.cena) return false;
  P.zlato -= d.cena;
  ziskej(id);
  return true;
}
// enchant: hned rozhodne a uloží (zavřené okno výsledek nezmění); vrátí 'uspech' | 'rupl' | '' (nejde)
export function enchantuj(v, svitek) {
  if (!P.veci.includes(v) || P.svitky[svitek] < 1 || v.en >= ENCH_MAX) return '';
  P.svitky[svitek]--;
  const rupl = svitek !== 'blessed' && Math.random() * 100 < rizikoNa(v.en + 1);
  if (rupl) {
    if (jeNasazena(v)) delete P.nasazeno[def(v.id).typ];
    P.veci = P.veci.filter(x => x !== v);
  } else v.en++;
  zmeneno();
  return rupl ? 'rupl' : 'uspech';
}
