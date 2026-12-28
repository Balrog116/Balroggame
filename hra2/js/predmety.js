/* Předměty, dropy a enchanty Hry 2. Věci, šance a pravidla enchantu jsou převzaté z Hry 1 (js/ucet/predmety.js), přibyl meč.
   Enchant: +1 až +3 bez rizika, od +4 roste šance, že věc rupne (zmizí). Blessed svitek vyjde vždy.
   Tady jsou jen pravidla; co hráč má, drží postava.js. */

// typ = místo na těle (nasadit jde jedna věc od každého); sila = účinek (+3 % za každý enchant); cena = prodává obchod;
// boss = padá jen z bosse (šance v BOSSOVE)
export const PREDMETY = [
  { id: 'mec', typ: 'mec', n: 'Plamenný meč', sila: 0.2, cena: 1200, d: 'Meč z podzemních kováren.' },
  { id: 'bic', typ: 'bic', n: 'Ohnivý bič', sila: 0.2, cena: 1500, d: 'Vzácná kořist z boje.' },
  { id: 'kridla', typ: 'kridla', n: 'Křídla stínu', sila: 0.2, cena: 1500, d: 'Vzácná kořist z boje.' },
  { id: 'rohy', typ: 'rohy', n: 'Rohy podsvětí', sila: 0.2, cena: 1500, d: 'Rozžhavené rohy, vzácná kořist z boje.' },
  { id: 'bic_masostip', typ: 'bic', n: 'Bič Masoštíp', sila: 0.3, cena: 12000, src: 'bic', f: 'hue-rotate(-35deg) saturate(1.8) brightness(.9)', d: 'Legendární bič.' },
  { id: 'kridla_andela', typ: 'kridla', n: 'Křídla padlého anděla', sila: 0.3, cena: 15000, src: 'kridla', f: 'grayscale(.6) brightness(1.5) sepia(.3)', d: 'Legendární křídla.' },
  { id: 'kridla_draci', typ: 'kridla', n: 'Dračí křídla', sila: 0.35, boss: true, src: 'kridla', f: 'hue-rotate(-40deg) saturate(2.2) brightness(.8)', d: 'Padají z draka v Ereboru.' },
  { id: 'prsten_ohne', typ: 'prsten', n: 'Prsten ohně', sila: 0.2, boss: true, src: 'prsten', d: 'Narya. Padá z trolla v Morii.' },
  { id: 'prsten_khazad', typ: 'prsten', n: 'Prsten Khazad-dûmu', sila: 0.1, boss: true, src: 'prsten', f: 'hue-rotate(200deg)', d: 'Durinův prsten moci. Padá z trolla v Morii.' },
  { id: 'prsten_angmar', typ: 'prsten', n: 'Prsten Angmaru', sila: 0.1, boss: true, src: 'prsten', f: 'hue-rotate(120deg) saturate(1.4)', d: 'Prsten zmrzlého Čaroděje. Padá z bosse v Angmaru.' }
];
export const SVITKY = [
  { id: 'svitek', n: 'Svitek enchantu', cena: 200, d: 'Vylepší věc o +1. Do +3 bez rizika, pak může věc rupnout.' },
  { id: 'blessed', n: 'Blessed Enchant', cena: 5000, f: 'hue-rotate(190deg) saturate(1.6)', d: 'Vylepší věc o +1 a nikdy nerupne.' }
];
export const TYPY = { mec: 'Meč', bic: 'Bič', kridla: 'Křídla', rohy: 'Rohy', prsten: 'Prsten' };
export const def = id => PREDMETY.find(p => p.id === id) || SVITKY.find(p => p.id === id);
export const obrazek = d => 'obrazky/predmety/' + (d.src || (SVITKY.includes(d) ? 'svitek' : d.id)) + '.webp';

export const ENCH_MAX = 11;
const ENCH_BEZ = 3,
  RIZIKO = [11, 14, 21, 31, 42, 56, 71, 88]; // šance (%), že věc rupne při enchantu na +4 … +11
export const rizikoNa = en => (en <= ENCH_BEZ ? 0 : RIZIKO[en - ENCH_BEZ - 1] || 100); // en = cílová úroveň
export const silaVeci = (d, en) => d.sila + 0.03 * en;
const proc = x => Math.round(x * 100) + ' %';
export function ucinek(d, en) {
  const s = silaVeci(d, en);
  if (d.typ === 'mec') return `Meč zraňuje o ${proc(s)} víc`;
  if (d.typ === 'bic') return `Bič zraňuje o ${proc(s)} víc, přitažení se dobíjí o ${proc(Math.min(0.6, s))} rychleji`;
  if (d.typ === 'kridla') return `Posun a přískok se dobíjí o ${proc(Math.min(0.6, s))} rychleji`;
  if (d.typ === 'rohy') return `Přískok nabodne o ${proc(s)} víc, rány berou o ${proc(Math.min(0.2, s / 4))} méně životů`;
  if (d.id === 'prsten_ohne') return `Oheň se dobíjí o ${proc(Math.min(0.6, s))} rychleji`;
  if (d.id === 'prsten_khazad') return `O ${proc(s)} víc zlata`;
  return `Všechny útoky o ${proc(s)} silnější`;
}

// ---- dropy ----
const SANCE = 0.0005, // za zabitého nepřítele (věc)
  SANCE_SVITEK = 0.005,
  SANCE_BLESSED = 0.0001; // 0,01 %; účet TEST má šance stejné jako všichni
// boss má vlastní, mnohem větší šance: svitku = kolik svitků padne vždy, veci = šance na každou věc zvlášť
const BOSSOVE = {
  durin_film: { svitku: 2, blessed: 0, veci: { mec: 1 } }, // první kolo: první věc a svitky na vyzkoušení enchantu
  troll: { svitku: 2, blessed: 0.1, veci: { mec: 0.12, bic: 0.12, kridla: 0.12, rohy: 0.12, prsten_ohne: 0.1, prsten_khazad: 0.05 } },
  // nová místa: čím těžší boss, tím víc svitků a větší naděje na legendární věc
  mini: { svitku: 1, blessed: 0.03, veci: { mec: 0.05, bic: 0.05, kridla: 0.05, rohy: 0.05 } },
  hlidac: { svitku: 3, blessed: 0.12, veci: { bic: 0.2, kridla: 0.12, rohy: 0.12, prsten_khazad: 0.12 } },
  gandalf: { svitku: 3, blessed: 0.12, veci: { mec: 0.15, bic: 0.12, rohy: 0.12, prsten_ohne: 0.2 } },
  angmar: { svitku: 3, blessed: 0.14, veci: { mec: 0.12, kridla: 0.12, prsten_angmar: 0.2 } },
  kral_nazgulu: { svitku: 6, blessed: 0.24, veci: { prsten_angmar: 0.2, kridla: 0.18, kridla_andela: 0.06 } },
  gandalf_vrchol: { svitku: 4, blessed: 0.16, veci: { mec: 0.15, bic: 0.12, rohy: 0.12, prsten_ohne: 0.25 } },
  gandalf_bily: { svitku: 6, blessed: 0.22, veci: { mec: 0.18, prsten_ohne: 0.2, kridla_andela: 0.08 } },
  boromir: { svitku: 3, blessed: 0.13, veci: { mec: 0.15, rohy: 0.12, bic: 0.1 } },
  cirdan: { svitku: 5, blessed: 0.18, veci: { kridla: 0.15, prsten_ohne: 0.12, kridla_andela: 0.05 } },
  bombadil: { svitku: 6, blessed: 0.22, veci: { prsten_khazad: 0.12, kridla_andela: 0.06, bic_masostip: 0.05 } },
  dain: { svitku: 4, blessed: 0.15, veci: { mec: 0.15, rohy: 0.15, prsten_khazad: 0.1 } },
  khamul: { svitku: 5, blessed: 0.24, veci: { kridla: 0.18, prsten_angmar: 0.12, bic_masostip: 0.06 } },
  ugluk: { svitku: 3, blessed: 0.13, veci: { mec: 0.12, bic: 0.12, rohy: 0.12 } },
  usta_saurona: { svitku: 5, blessed: 0.22, veci: { mec: 0.2, rohy: 0.15, prsten_khazad: 0.1 } },
  glorfindel: { svitku: 3, blessed: 0.14, veci: { mec: 0.15, bic: 0.12, kridla: 0.12, kridla_andela: 0.03 } },
  saruman: { svitku: 4, blessed: 0.15, veci: { bic: 0.15, rohy: 0.15, prsten_ohne: 0.1, bic_masostip: 0.03 } },
  stromovous: { svitku: 4, blessed: 0.16, veci: { mec: 0.12, bic: 0.12, rohy: 0.12, kridla_andela: 0.03 } },
  smak: { svitku: 6, blessed: 0.22, veci: { kridla_draci: 0.15, prsten_khazad: 0.15, mec: 0.12, bic_masostip: 0.04 } },
  odula: { svitku: 4, blessed: 0.17, veci: { kridla: 0.15, bic: 0.15, bic_masostip: 0.04 } },
  okridlenec: { svitku: 5, blessed: 0.2, veci: { kridla: 0.18, prsten_angmar: 0.1, kridla_andela: 0.05 } },
  aragorn: { svitku: 5, blessed: 0.22, veci: { mec: 0.25, rohy: 0.15, bic_masostip: 0.05, kridla_andela: 0.05 } },
  sauron: { svitku: 8, blessed: 0.35, veci: { mec: 0.25, bic_masostip: 0.1, kridla_andela: 0.1, prsten_ohne: 0.25, prsten_angmar: 0.2, prsten_khazad: 0.2 } }
};
// truhla ve slepé uličce: zlato vždy (podle úrovně místa), s malou šancí i svitek nebo věc
export function losujTruhlu(uroven, ma) {
  const n = Math.random,
    veci = [];
  if (n() < 0.15) veci.push('svitek');
  if (n() < 0.01) veci.push('blessed');
  if (n() < 0.03) {
    const m = PREDMETY.filter(p => !p.boss && p.sila < 0.3 && !ma.includes(p.id));
    if (m.length) veci.push(m[Math.floor(n() * m.length)].id);
  }
  return { zlato: Math.round((60 + 14 * uroven) * (0.75 + n() * 0.5)), veci };
}
// co z nepřítele vypadne; boss = jeho druh, nebo nic; ma = id věcí, které už hráč má nebo leží na zemi (ty podruhé nepadají)
export function losujDrop({ boss, stat, ma }) {
  if (stat) return []; // brána, pavučina
  const n = Math.random,
    ven = [],
    vec = L => {
      const m = L.filter(p => !ma.includes(p.id));
      if (m.length) ven.push(m[Math.floor(n() * m.length)].id);
    };
  if (boss) {
    const B = BOSSOVE[boss] || BOSSOVE.gandalf;
    for (let i = 0; i < B.svitku; i++) ven.push('svitek');
    if (n() < B.blessed) ven.push('blessed');
    for (const id in B.veci) if (n() < B.veci[id] && !ma.includes(id)) ven.push(id);
    return ven;
  }
  if (n() < SANCE_SVITEK) ven.push('svitek');
  if (n() < SANCE_BLESSED) ven.push('blessed');
  if (n() < SANCE) vec(PREDMETY.filter(p => !p.boss && p.sila < 0.3));
  return ven;
}
