/* Říše: Balrog vládne z trůnu v Morii (podle „Stínů Středozemě“ z Hry 1, zjednodušené). Tady jsou jen pravidla a čísla, okno kreslí rise-okno.js.
   Všechno běží podle hodin i při zavřené hře: vyuctuj() dopočítá od posledního otevření těžbu, stavby, výcvik i výpravy v pořadí, jak se staly.
   Stav je v P.rise (postava.js ho ukládá). Zlato je Balrogův vlastní měšec P.zlato, ostatní suroviny leží ve skladu a mají strop. */
import { P, prepocitej, ulozPostavu } from './postava.js';

export const SUROVINY = [
  { id: 'zlato', n: 'Zlato', b: '#ffcf4a', cena: 1 },
  { id: 'zelezo', n: 'Železo', b: '#a9b4c2', cena: 1 },
  { id: 'drevo', n: 'Dřevo', b: '#a8743c', cena: 1.5 },
  { id: 'hlina', n: 'Hlína', b: '#c4643a', cena: 1.5 },
  { id: 'drahokamy', n: 'Drahokamy', b: '#4fd0b0', cena: 3 },
  { id: 'mithril', n: 'Mithril', b: '#d6ecff', cena: 12 },
  { id: 'energie', n: 'Temná energie', b: '#b264ff', cena: 5 }
];
const TEZBA = [0, 40, 70, 110, 160, 230, 320, 440, 600, 800, 1050]; // za hodinu podle úrovně; stavba to násobí
const DOBA = [60, 180, 600, 1800, 5400, 10800, 21600, 36000, 57600, 86400]; // s stavby na úroveň 1–10
export const MAX_STAVBA = 10,
  FRONTA = 2;

// Stavby: dela = [surovina, násobek těžby] · cena = za 1. úroveň, každá další 1,65× · doba = násobek DOBA · co(l) = co dává úroveň l · po = co musí stát dřív
export const STAVBY = [
  { id: 'zlaty', sk: 'Doly', n: 'Zlatý důl', dela: ['zlato', 0.4], cena: { drevo: 60, hlina: 60 }, doba: 0.7 },
  { id: 'zelezny', sk: 'Doly', n: 'Železný důl', dela: ['zelezo', 3], cena: { drevo: 70, hlina: 50 }, doba: 0.7 },
  { id: 'drevorubci', sk: 'Doly', n: 'Dřevorubecký tábor', dela: ['drevo', 4], cena: { zelezo: 40, hlina: 50 }, doba: 0.7 },
  { id: 'lom', sk: 'Doly', n: 'Hliněný lom', dela: ['hlina', 4], cena: { zelezo: 40, drevo: 50 }, doba: 0.7 },
  { id: 'drahy', sk: 'Doly', n: 'Drahokamový důl', dela: ['drahokamy', 1.4], cena: { drevo: 120, zelezo: 90 }, doba: 0.9, po: ['zelezny', 2] },
  { id: 'mithrilovy', sk: 'Doly', n: 'Mithrilové žíly', dela: ['mithril', 0.12], cena: { drevo: 200, zelezo: 180, drahokamy: 30 }, doba: 1.2, po: ['drahy', 2] },
  { id: 'svatyne', sk: 'Doly', n: 'Temná svatyně', dela: ['energie', 0.7], cena: { hlina: 160, drahokamy: 40 }, doba: 1.1, po: ['drahy', 1] },
  { id: 'sklad', sk: 'Síně', n: 'Sklad', cena: { drevo: 80, hlina: 80 }, doba: 0.8, co: l => `vejde se ${cislo(kapacita(l))} od každé suroviny` },
  { id: 'trun', sk: 'Síně', n: 'Trůnní síň', cena: { hlina: 200, zelezo: 150, drahokamy: 20 }, doba: 1.3, po: ['sklad', 2], co: l => `Balrog zraňuje o ${l} % víc` },
  { id: 'mucirna', sk: 'Síně', n: 'Mučírna', cena: { zelezo: 120, drevo: 90 }, doba: 1, co: l => `strach se drží o ${6 * l} výš` },
  { id: 'podmaneni', sk: 'Síně', n: 'Síň podmaněných', cena: { hlina: 150, drevo: 130 }, doba: 1, po: ['mucirna', 1], co: l => `vejde se ${100 * l} zajatců, směna ${cis(kurz(l))} : 1` },
  { id: 'kasarny', sk: 'Vojsko', n: 'Kasárny skřetů', cena: { drevo: 90, zelezo: 60 }, doba: 0.9, co: l => `výcvik o ${4 * l} % rychlejší` },
  { id: 'jeskyne', sk: 'Vojsko', n: 'Jeskynní kasárny', cena: { drevo: 220, zelezo: 220, hlina: 200 }, doba: 1.2, po: ['kasarny', 3], co: l => `výcvik o ${4 * l} % rychlejší` },
  { id: 'kovarna', sk: 'Vojsko', n: 'Kovárna', cena: { zelezo: 160, drevo: 80 }, doba: 1, po: ['zelezny', 2], co: l => `vojsko útočí o ${5 * l} % víc` },
  { id: 'zbrojnice', sk: 'Vojsko', n: 'Zbrojnice', cena: { zelezo: 200, hlina: 80 }, doba: 1, po: ['kovarna', 1], co: l => `ztráty o ${4 * l} % menší` },
  { id: 'valecna', sk: 'Vojsko', n: 'Válečná síň', cena: { hlina: 180, drevo: 160, zelezo: 120 }, doba: 1.1, po: ['kasarny', 2], co: l => `${vypravL(l)} ${vypravL(l) === 1 ? 'výprava' : 'výpravy'} zároveň` },
  { id: 'draci', sk: 'Vojsko', n: 'Dračí kovárna', cena: { zelezo: 900, drahokamy: 300, mithril: 40 }, doba: 1.5, mesto: 'erebor', co: l => `Balrog má o ${l} % víc životů` }
];
// Vojsko: kde = [stavba, úroveň]
export const JEDNOTKY = [
  { id: 'skret', n: 'Skřet', utok: 10, obrana: 8, rych: 5, nos: 20, cena: { zlato: 15, zelezo: 20 }, doba: 40, kde: ['kasarny', 1] },
  { id: 'horsky', n: 'Horský skřet', utok: 17, obrana: 17, rych: 5, nos: 25, cena: { zlato: 25, zelezo: 40, drevo: 15 }, doba: 75, kde: ['kasarny', 3] },
  { id: 'valecnik', n: 'Skřetí válečník', utok: 30, obrana: 25, rych: 6, nos: 30, cena: { zlato: 45, zelezo: 80, drevo: 30 }, doba: 130, kde: ['kasarny', 5] },
  { id: 'troll', n: 'Jeskynní troll', utok: 90, obrana: 120, rych: 3, nos: 120, cena: { zlato: 150, hlina: 220, zelezo: 120 }, doba: 420, kde: ['jeskyne', 1] },
  { id: 'bojovy', n: 'Bojový troll', utok: 160, obrana: 200, rych: 3, nos: 150, cena: { zlato: 260, zelezo: 420, hlina: 200 }, doba: 780, kde: ['jeskyne', 4] },
  { id: 'obr', n: 'Obr', utok: 340, obrana: 380, rych: 3, nos: 320, cena: { zlato: 600, hlina: 900, drevo: 700 }, doba: 1700, kde: ['jeskyne', 7] },
  { id: 'ohniva', n: 'Ohnivá bytost', utok: 130, obrana: 60, rych: 8, nos: 40, cena: { energie: 60, drahokamy: 30 }, doba: 480, kde: ['svatyne', 3] },
  { id: 'stin', n: 'Stínový válečník', utok: 230, obrana: 120, rych: 8, nos: 60, cena: { energie: 130, mithril: 6 }, doba: 900, kde: ['svatyne', 5] }
];
// Velitelé: koupí se jednou, na výpravu jde vždy nejlepší volný
export const VELITELE = [
  { id: 'nacelnik', n: 'Skřetí náčelník', sila: 0.1, od: 1, cena: { zlato: 400, zelezo: 300 } },
  { id: 'vudce', n: 'Trollí vůdce', sila: 0.2, od: 4, cena: { zlato: 1500, zelezo: 1500, drahokamy: 200 } },
  { id: 'general', n: 'Temný generál', sila: 0.35, od: 7, cena: { zlato: 5000, energie: 900, mithril: 120 } }
];
// Říše Středozemě k rabování: min = cesta tam pro rychlost 5 · korist při plné nosnosti v poměru · zajatci [rasa, kolik]
export const KRAJE = [
  { id: 'eriador', n: 'Eriador', o: 260, min: 12, slabost: 'slabá', korist: { drevo: 900, hlina: 700, zlato: 130 }, zajatci: ['lide', 12] },
  { id: 'arnor', n: 'Arnor', o: 520, min: 16, slabost: 'slabá', korist: { zelezo: 900, hlina: 900, zlato: 180 }, zajatci: ['lide', 16] },
  { id: 'rhovanion', n: 'Rhovanion', o: 1500, min: 25, slabost: 'střední', korist: { drevo: 2200, zelezo: 1500, drahokamy: 250, zlato: 350 }, zajatci: ['trpaslici', 14] },
  { id: 'rohan', n: 'Rohan', o: 2600, min: 30, slabost: 'střední', korist: { drevo: 2500, hlina: 2500, zlato: 500 }, zajatci: ['lide', 30] },
  { id: 'ithilien', n: 'Ithilien', o: 6000, min: 45, slabost: 'silná', korist: { drevo: 4000, drahokamy: 700, energie: 250, zlato: 850 }, zajatci: ['trolove', 10] },
  { id: 'lindon', n: 'Lindon', o: 12000, min: 60, slabost: 'velmi silná', korist: { drevo: 6000, drahokamy: 1600, mithril: 90, zlato: 1500 }, zajatci: ['lide', 45] },
  { id: 'mordor', n: 'Mordor', o: 16500, min: 70, slabost: 'velmi silná', korist: { zelezo: 9000, energie: 1500, zlato: 1750 }, zajatci: ['trolove', 26] },
  { id: 'gondor', n: 'Gondor', o: 27000, min: 80, slabost: 'nejsilnější', korist: { zelezo: 9000, hlina: 9000, drahokamy: 2500, mithril: 160, zlato: 3000 }, zajatci: ['lide', 90] }
];
const OBNOVA = 24 * 3600; // s, než se vyrabovaný kraj vzpamatuje
// Podmaněné rasy: pomáhají v dolech, jen když je strach aspoň mez (každá snese jiný)
export const RASY = [
  { id: 'lide', n: 'Lidé', mez: 30, dela: ['drevo', 'hlina', 'zlato'] },
  { id: 'trpaslici', n: 'Trpaslíci', mez: 42, dela: ['zelezo', 'drahokamy', 'mithril'] },
  { id: 'trolove', n: 'Trollové', mez: 55, dela: ['energie', 'zelezo'] }
];
// Hlavní města: dobýt je může jen sám Balrog (hotovo = klíč P.hotovo), udrží je jen prsteny moci; dávají surovinu za hodinu
export const MESTA = [
  { id: 'angmar', n: 'Angmar', hotovo: 'angmar', dava: ['energie', 60] },
  { id: 'roklinka', n: 'Roklinka', hotovo: 'roklinka', dava: ['hlina', 260] },
  { id: 'zelezny_pas', n: 'Železný pas', hotovo: 'orthank', dava: ['zelezo', 320] },
  { id: 'fangorn', n: 'Fangorn', hotovo: 'fangorn', dava: ['drevo', 380] },
  { id: 'erebor', n: 'Erebor', hotovo: 'erebor', dava: ['zlato', 90], navic: 'otevře Dračí kovárnu' },
  { id: 'pristavy', n: 'Šedé přístavy', hotovo: 'pristavy', dava: ['drevo', 420] },
  { id: 'minas_morgul', n: 'Minas Morgul', hotovo: 'minas_morgul_vez', dava: ['energie', 110] },
  { id: 'minas_tirith', n: 'Minas Tirith', hotovo: 'minas_tirith', dava: ['drahokamy', 130] },
  { id: 'barad_dur', n: 'Barad-dûr', hotovo: 'barad_dur', dava: ['energie', 220] }
];
// Prsteny moci: jeden za každého velkého nositele, platí pořád (nenasazují se). mest = kolik měst udrží
export const PRSTENY = [
  { id: 'durin', n: 'Durinův prsten', hotovo: 'sachta', mest: 2, f: 'hue-rotate(200deg)', odkud: 'Poraz Durina v dole pod Morií', co: 'Otevře Říši. Doly těží o 10 % víc.' },
  { id: 'narya', n: 'Narya, Prsten ohně', hotovo: 'schody', mest: 2, f: '', odkud: 'Svrhni Gandalfa Šedého z hory', co: 'Balrogův oheň a tlaková vlna zraňují o 15 % víc.' },
  { id: 'nazgul', n: 'Prsten Krále nazgúlů', hotovo: 'minas_morgul_vez', mest: 2, f: 'hue-rotate(120deg) saturate(1.4)', odkud: 'Poraz Krále nazgúlů ve Věži měsíce', co: 'Strach sám neklesá a vojsko útočí o 10 % víc.' },
  { id: 'jeden', n: 'Jeden prsten', hotovo: 'frodo', mest: 9, f: 'saturate(1.6) brightness(1.15)', odkud: 'Seber ho Frodovi na Hoře osudu', co: 'Balrog zraňuje o 10 % víc a má o 10 % víc životů. Udrží všechna města.' }
];
export const maPrsten = id => !!P.hotovo[PRSTENY.find(p => p.id === id).hotovo];
const RUNY_CENA = [60, 150, 300, 550, 900];
export const RUNY = [
  { id: 'hojnost', n: 'Runa hojnosti', co: l => `těžba o ${5 * l} % větší` },
  { id: 'zkaza', n: 'Runa zkázy', co: l => `vojsko útočí o ${5 * l} % víc` },
  { id: 'spech', n: 'Runa spěchu', co: l => `stavby o ${5 * l} % rychlejší` }
];

const cislo = n => Math.round(n).toLocaleString('cs'),
  cis = x => String(Math.round(x * 100) / 100).replace('.', ',');
const ted = () => Date.now() / 1000;
const kapacita = l => Math.round((1000 * Math.pow(Math.max(1, l), 1.8)) / 100) * 100;
export const kurz = l => 2 - Math.max(0, l - 1) / 9; // směna 2 : 1 až 1 : 1
const vypravL = l => 1 + Math.floor(l / 3);
export const otevrena = () => maPrsten('durin') || (P.test && !P.cvicna);

function nova() {
  return {
    cas: ted(),
    sur: { zelezo: 400, drevo: 500, hlina: 500, drahokamy: 0, mithril: 0, energie: 0 },
    st: { sklad: 1 },
    stavi: [], // fronta { id, od, do }
    arm: {},
    cvici: [], // { id, ks, od, kus } kus = s na jednoho
    velitele: [],
    vypravy: [], // { kam, arm, bitva, domu, r (náhoda), v: velitel, vysledek }
    kraje: {}, // kdy se kraj vzpamatuje
    zajatci: {},
    strach: 50,
    zastraseno: 0,
    mesta: [],
    runy: {},
    zpravy: [], // posledních pár hlášení { t, n, x }
    novych: 0
  };
}
export function stav() {
  if (!P.rise) P.rise = nova();
  return P.rise;
}
export const uroven = id => (P.rise && P.rise.st[id]) || 0;
export const strop = () => kapacita(uroven('sklad'));
export const mam = id => (id === 'zlato' ? P.zlato : stav().sur[id] || 0);
const pridej = (id, n) => {
  if (id === 'zlato') P.zlato += n;
  else stav().sur[id] = Math.max(0, Math.min(Math.max(strop(), mam(id)), mam(id) + n));
};
export const staci = cena => Object.entries(cena).every(([id, n]) => mam(id) >= n);
const zaplat = cena => Object.entries(cena).forEach(([id, n]) => (id === 'zlato' ? (P.zlato -= n) : (stav().sur[id] -= n)));

/* ---- těžba a strach ---- */
export const zajatcu = () => Object.values(stav().zajatci).reduce((a, n) => a + n, 0);
export const pracuji = r => stav().strach >= r.mez;
const poddani = id => RASY.reduce((a, r) => a + (r.dela.includes(id) && pracuji(r) ? Math.min(0.5, (stav().zajatci[r.id] || 0) / 400) : 0), 0);
export const vykonStrachu = () => 0.7 + 0.6 * (stav().strach / 100);
export function zaHodinu(id) {
  const R = stav(),
    s = STAVBY.find(q => q.dela && q.dela[0] === id),
    mesta = MESTA.filter(m => R.mesta.includes(m.id) && m.dava[0] === id).reduce((a, m) => a + m.dava[1], 0);
  return (TEZBA[uroven(s.id)] * s.dela[1] * (1 + poddani(id)) + mesta) * vykonStrachu() * (1 + 0.05 * (R.runy.hojnost || 0)) * (maPrsten('durin') ? 1.1 : 1);
}
// kam strach sám směřuje
export const cilStrachu = () => Math.min(100, 20 + 6 * uroven('mucirna') + 2 * MESTA.filter(m => P.hotovo[m.hotovo]).length);
function ubehni(s) {
  const R = stav(),
    h = s / 3600;
  for (const { id } of SUROVINY) pridej(id, id === 'zlato' ? Math.min(zaHodinu(id) * h, strop()) : zaHodinu(id) * h);
  const cil = cilStrachu();
  if (R.strach < cil) R.strach = Math.min(cil, R.strach + 4 * h);
  else if (!maPrsten('nazgul')) R.strach = Math.max(cil, R.strach - 1.5 * h);
  // kdo se nebojí, utíká
  for (const r of RASY) if (R.zajatci[r.id] && !pracuji(r)) R.zajatci[r.id] = Math.max(0, R.zajatci[r.id] * Math.pow(0.97, h));
}

/* ---- dopočítání času ---- */
// co se stalo od minula, v pořadí; vrátí true, když se něco dokončilo
export function vyuctuj() {
  if (!otevrena()) return false;
  const R = stav(),
    t = ted();
  if (t < R.cas) R.cas = t; // hodiny zařízení se vrátily
  let neco = false;
  for (let n = 0; n < 5000; n++) {
    let kdy = t,
      udelej = null;
    const zkus = (T, f) => {
      if (T <= kdy) (kdy = T), (udelej = f);
    };
    const s = R.stavi[0],
      c = R.cvici[0];
    if (s) zkus(s.do, () => dostav(R));
    if (c) zkus(c.od + c.kus, () => vycvic(R, c, t));
    for (const v of R.vypravy) {
      if (!v.vysledek) zkus(v.bitva, () => bitva(R, v));
      else zkus(v.domu, () => navrat(R, v));
    }
    ubehni(Math.max(0, kdy - R.cas));
    R.cas = Math.max(R.cas, kdy);
    if (!udelej) break;
    udelej();
    neco = true;
  }
  if (neco) prepocitej();
  ulozPostavu();
  return neco;
}
const hlaseni = (R, n, x) => {
  R.zpravy.unshift({ t: R.cas, n, x });
  R.zpravy.length = Math.min(R.zpravy.length, 8);
  R.novych++;
};
function dostav(R) {
  const s = R.stavi.shift();
  R.st[s.id] = (R.st[s.id] || 0) + 1;
  hlaseni(R, 'Stavba hotová', `${STAVBY.find(q => q.id === s.id).n}, úroveň ${R.st[s.id]}`);
}
function vycvic(R, c) {
  R.arm[c.id] = (R.arm[c.id] || 0) + 1;
  c.od += c.kus;
  if (--c.ks < 1) {
    R.cvici.shift();
    if (R.cvici[0]) R.cvici[0].od = c.od;
  }
}

/* ---- stavby ---- */
export const cilUroven = id => uroven(id) + stav().stavi.filter(s => s.id === id).length;
export function cenaStavby(s) {
  const n = cilUroven(s.id);
  return Object.fromEntries(Object.entries(s.cena).map(([id, c]) => [id, Math.round((c * Math.pow(1.65, n)) / 5) * 5]));
}
export const dobaStavby = s => DOBA[Math.min(9, cilUroven(s.id))] * s.doba * (1 - 0.05 * (stav().runy.spech || 0));
// proč nejde stavět ('' = jde)
export function chybiStavba(s) {
  const R = stav();
  if (cilUroven(s.id) >= MAX_STAVBA) return 'Nejvyšší úroveň';
  if (s.mesto && !R.mesta.includes(s.mesto)) return 'Ovládni ' + MESTA.find(m => m.id === s.mesto).n;
  if (s.po && uroven(s.po[0]) < s.po[1]) return `${STAVBY.find(q => q.id === s.po[0]).n} ${s.po[1]}`;
  if (R.stavi.length >= FRONTA) return 'Fronta plná';
  const c = cenaStavby(s);
  if (Object.entries(c).some(([id, n]) => id !== 'zlato' && n > strop())) return 'Zvětši sklad';
  return staci(c) ? '' : 'Chybí suroviny';
}
export function postav(id) {
  const s = STAVBY.find(q => q.id === id),
    R = stav();
  if (chybiStavba(s)) return false;
  const od = R.stavi.length ? R.stavi[R.stavi.length - 1].do : ted(),
    doba = dobaStavby(s);
  zaplat(cenaStavby(s));
  R.stavi.push({ id, od, do: od + doba });
  ulozPostavu();
  return true;
}
export const chybiRuna = r => {
  const l = stav().runy[r.id] || 0;
  return l >= 5 ? 'Nejvyšší stupeň' : uroven('mithrilovy') < 1 ? 'Mithrilové žíly 1' : mam('mithril') < RUNY_CENA[l] ? 'Chybí mithril' : '';
};
export const cenaRuny = r => ({ mithril: RUNY_CENA[Math.min(4, stav().runy[r.id] || 0)] });
export function vytesej(id) {
  const r = RUNY.find(q => q.id === id);
  if (chybiRuna(r)) return false;
  zaplat(cenaRuny(r));
  stav().runy[id] = (stav().runy[id] || 0) + 1;
  ulozPostavu();
  return true;
}
// směna v Síni podmaněných: dá n kusů a, dostane b podle hodnoty a kurzu
export const smenaZa = (a, b, n) => Math.floor((n * SUROVINY.find(s => s.id === a).cena) / SUROVINY.find(s => s.id === b).cena / kurz(uroven('podmaneni')));
export function smen(a, b, n) {
  n = Math.min(n, Math.floor(mam(a)));
  const z = smenaZa(a, b, n);
  if (a === b || z < 1 || uroven('podmaneni') < 1 || (b !== 'zlato' && mam(b) + z > strop())) return 0;
  zaplat({ [a]: n });
  pridej(b, z);
  ulozPostavu();
  return z;
}

/* ---- vojsko ---- */
export const chybiJednotka = j => (uroven(j.kde[0]) < j.kde[1] ? `${STAVBY.find(s => s.id === j.kde[0]).n} ${j.kde[1]}` : stav().cvici.length >= 4 ? 'Fronta plná' : staci(j.cena) ? '' : 'Chybí suroviny');
export const nejvic = j => Math.min(200, ...Object.entries(j.cena).map(([id, n]) => Math.floor(mam(id) / n)));
export function cvic(id, ks) {
  const j = JEDNOTKY.find(q => q.id === id),
    R = stav();
  ks = Math.min(ks, nejvic(j));
  if (chybiJednotka(j) || ks < 1) return 0;
  zaplat(Object.fromEntries(Object.entries(j.cena).map(([s, n]) => [s, n * ks])));
  R.cvici.push({ id, ks, od: ted(), kus: j.doba * (1 - 0.04 * uroven(j.kde[0])) });
  ulozPostavu();
  return ks;
}
export const chybiVelitel = v => (stav().velitele.includes(v.id) ? 'Slouží ti' : uroven('valecna') < v.od ? `Válečná síň ${v.od}` : staci(v.cena) ? '' : 'Chybí suroviny');
export function najmi(id) {
  const v = VELITELE.find(q => q.id === id);
  if (chybiVelitel(v)) return false;
  zaplat(v.cena);
  stav().velitele.push(id);
  ulozPostavu();
  return true;
}
const volnyVelitel = R => VELITELE.filter(v => R.velitele.includes(v.id) && !R.vypravy.some(q => q.v === v.id)).pop() || null;
const soucet = (A, co) => JEDNOTKY.reduce((a, j) => a + (A[j.id] || 0) * j[co], 0);
export const vojaku = A => Object.values(A).reduce((a, n) => a + n, 0);
export function utokVojska(A, v = volnyVelitel(stav())) {
  const R = stav();
  return soucet(A, 'utok') * (1 + 0.05 * uroven('kovarna')) * (1 + 0.05 * (R.runy.zkaza || 0)) * (maPrsten('nazgul') ? 1.1 : 1) * (1 + (v ? v.sila : 0));
}
/* ---- výpravy ---- */
export const vyprav = () => vypravL(uroven('valecna'));
export const cekaKraj = kr => Math.max(0, (stav().kraje[kr.id] || 0) - ted());
// odhad před odesláním: r = poměr sil, cesta (s tam), nosnost, slovo
export function odhad(kr, A) {
  const r = utokVojska(A) / kr.o,
    pomala = Math.min(...JEDNOTKY.filter(j => A[j.id] > 0).map(j => j.rych));
  return { r, cesta: (kr.min * 60 * 5) / (isFinite(pomala) ? pomala : 5), nos: soucet(A, 'nos'), slovo: r >= 1.8 ? 'Snadná kořist' : r >= 1.2 ? 'Nejspíš vyhraješ' : r >= 0.95 ? 'Vyrovnané' : 'Čeká je smrt' };
}
export function posli(kam, A) {
  const kr = KRAJE.find(q => q.id === kam),
    R = stav();
  A = Object.fromEntries(Object.entries(A).map(([id, n]) => [id, Math.min(n, R.arm[id] || 0)]).filter(q => q[1] > 0));
  if (!vojaku(A) || R.vypravy.length >= vyprav() || cekaKraj(kr) > 0 || R.vypravy.some(v => v.kam === kam)) return false;
  const v = volnyVelitel(R),
    { cesta } = odhad(kr, A);
  for (const id in A) R.arm[id] -= A[id];
  R.vypravy.push({ kam, arm: A, v: v ? v.id : null, utok: utokVojska(A, v) * (0.92 + Math.random() * 0.16), bitva: ted() + cesta, domu: ted() + 2 * cesta });
  ulozPostavu();
  return true;
}
function bitva(R, v) {
  const kr = KRAJE.find(q => q.id === v.kam),
    r = v.utok / kr.o,
    vyhra = r >= 1,
    odolnost = 1 - 0.04 * uroven('zbrojnice'),
    ztraty = Math.min(1, (vyhra ? 0.5 / Math.pow(r, 1.6) : 0.55 + 0.45 * (1 - r)) * odolnost);
  let padlo = 0;
  for (const id in v.arm) {
    const j = JEDNOTKY.find(q => q.id === id),
      p = Math.min(v.arm[id], Math.round(v.arm[id] * Math.min(1, (ztraty * 1.1 * j.utok) / (j.utok * 0.45 + j.obrana * 0.65))));
    v.arm[id] -= p;
    padlo += p;
  }
  v.vysledek = { vyhra, padlo, korist: {}, zajatci: 0 };
  if (!vyhra) return;
  R.kraje[v.kam] = v.bitva + OBNOVA;
  const celkem = Object.values(kr.korist).reduce((a, n) => a + n, 0),
    dil = Math.min(1, soucet(v.arm, 'nos') / celkem);
  for (const id in kr.korist) v.vysledek.korist[id] = Math.round(kr.korist[id] * dil);
  v.vysledek.zajatci = vojaku(v.arm) ? Math.min(kr.zajatci[1], Math.max(0, 100 * uroven('podmaneni') - zajatcu())) : 0;
}
function navrat(R, v) {
  const kr = KRAJE.find(q => q.id === v.kam),
    q = v.vysledek;
  R.vypravy = R.vypravy.filter(x => x !== v);
  for (const id in v.arm) R.arm[id] = (R.arm[id] || 0) + v.arm[id];
  for (const id in q.korist) pridej(id, q.korist[id]);
  if (q.zajatci) R.zajatci[kr.zajatci[0]] = Math.round((R.zajatci[kr.zajatci[0]] || 0) + q.zajatci);
  R.strach = Math.max(0, Math.min(100, R.strach + (q.vyhra ? 4 : -6)));
  const kor = Object.entries(q.korist).filter(x => x[1]).map(([id, n]) => `${cislo(n)} ${SUROVINY.find(s => s.id === id).n.toLowerCase()}`);
  hlaseni(R, `${kr.n}: ${q.vyhra ? 'vítězství' : 'porážka'}`, `Padlo ${q.padlo}, vrátilo se ${vojaku(v.arm)}.${kor.length ? ' Kořist: ' + kor.join(', ') + '.' : ''}${q.zajatci ? ` Zajatců: ${q.zajatci}.` : ''}`);
}
/* ---- strach a města ---- */
export const cekaZastraseni = () => Math.max(0, stav().zastraseno + 8 * 3600 - ted());
export function zastras() {
  const R = stav();
  if (cekaZastraseni()) return false;
  R.zastraseno = ted();
  R.strach = Math.min(100, R.strach + 20);
  ulozPostavu();
  return true;
}
export const udrzi = () => Math.min(MESTA.length, PRSTENY.reduce((a, p) => a + (P.hotovo[p.hotovo] ? p.mest : 0), 0));
export function ovladni(id) {
  const R = stav(),
    m = MESTA.find(q => q.id === id);
  if (R.mesta.includes(id)) R.mesta = R.mesta.filter(q => q !== id);
  else if (P.hotovo[m.hotovo] && R.mesta.length < udrzi()) R.mesta.push(id);
  else return false;
  prepocitej();
  ulozPostavu();
  return true;
}
// jen účet TEST: dokončí stavby, výcvik i výpravy hned a naplní sklad, ať jde všechno vyzkoušet
export function hned() {
  if (!P.test) return;
  const R = stav(),
    t = ted();
  for (const s of R.stavi) s.do = t - 1;
  for (const c of R.cvici) (c.od = t - 1), (c.kus = 0);
  for (const v of R.vypravy) (v.bitva = t - 2), (v.domu = t - 1);
  R.kraje = {};
  for (const s in R.sur) R.sur[s] = Math.max(R.sur[s], strop());
  R.zastraseno = 0;
  vyuctuj();
}
export const moc = () => STAVBY.reduce((a, s) => a + (uroven(s.id) * (uroven(s.id) + 1)) / 2, 0) * 10 + stav().mesta.length * 500;
// co udělat teď: jedna krátká rada
export function radaRise() {
  const R = stav();
  if (!uroven('drevorubci') || !uroven('lom') || !uroven('zelezny')) return ['stavby', 'Obnov doly: dřevorubce, lom a železný důl. Bez nich se nestaví.'];
  if (!uroven('kasarny')) return ['stavby', 'Postav Kasárny skřetů, ať máš koho poslat do boje.'];
  if (!vojaku(R.arm) && !R.cvici.length && !R.vypravy.length) return ['armada', 'Vycvič skřety. Na Eriador jich stačí kolem třiceti.'];
  if (!R.vypravy.length && utokVojska(R.arm) > KRAJE[0].o * 1.1) return ['vypravy', 'Vojsko je připravené. Pošli ho rabovat.'];
  if (MESTA.some(m => P.hotovo[m.hotovo] && !R.mesta.includes(m.id)) && R.mesta.length < udrzi()) return ['prsteny', 'Dobyl jsi město. Prsten moci ho udrží, ovládni ho.'];
  if (R.strach < 30) return ['prsteny', 'Poddaní se tě přestávají bát. Zastraš je, nebo postav Mučírnu.'];
  return null;
}
