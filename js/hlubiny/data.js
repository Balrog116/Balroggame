/* Data levelu Hlubiny – Útěk z hlubin (bez logiky): úseky cesty, překážky, vlny nepřátel, zával, boss a vylepšení
   z truhel. Pro ladění obtížnosti stačí tento soubor.
   Jednotky: délky a polohy v násobcích VÝŠKY obrazovky (h) – stejný vzhled na širokém i úzkém displeji;
   výška nad podlahou (alt) = podíl h (skok Balroga je ~0,26). Polohy x jsou od začátku úseku. */

/* úseky: n = jméno (hláška), d = délka, zaval = rychlost závalu (h/s), spawn = s mezi nepřáteli, max = nejvíc
   živých naráz, mix = váhy typů [skřet, troll, skurut], zepredu = podíl nepřátel přicházejících zepředu.
   prek = překážky: ['lava', x, délka] · ['rimsa'|'most', x, délka, alt] · ['balvan', x] (spustí se, když
   k němu Balrog dojde – valí se proti němu) · ['mriz', x, životy] (zavřená brána, je třeba ji rozbít) ·
   ['truhla', x] (výběr vylepšení) */
export const USEKY = [
  {
    n: 'I. Spodní sluje',
    d: 20,
    zaval: 0.26,
    spawn: 1.5,
    max: 7,
    mix: [1, 0, 0],
    zepredu: 0.35,
    prek: [
      ['lava', 5.5, 1.1],
      ['rimsa', 8.5, 2.2, 0.2],
      ['truhla', 11.5],
      ['lava', 13.5, 1.6],
      ['balvan', 15.5],
      ['mriz', 19.2, 1100]
    ]
  },
  {
    n: 'II. Hořící most',
    d: 22,
    zaval: 0.3,
    spawn: 1.3,
    max: 8,
    mix: [5, 1, 1],
    zepredu: 0.4,
    prek: [
      ['truhla', 1.2],
      ['most', 4, 3.2, 0.22],
      ['lava', 4.2, 2.8],
      ['balvan', 9],
      ['rimsa', 11.5, 2, 0.18],
      ['lava', 14, 1.4],
      ['balvan', 16.5],
      ['mriz', 21.2, 1500]
    ]
  },
  {
    n: 'III. Trpasličí lešení',
    d: 24,
    zaval: 0.34,
    spawn: 1.15,
    max: 9,
    mix: [4, 1, 2],
    zepredu: 0.45,
    prek: [
      ['truhla', 1.2],
      ['rimsa', 3.5, 2, 0.2],
      ['lava', 6, 2.2],
      ['most', 9, 3, 0.22],
      ['lava', 9.2, 2.6],
      ['balvan', 13],
      ['truhla', 15],
      ['lava', 17, 1.2],
      ['balvan', 19],
      ['mriz', 23.2, 2000]
    ]
  },
  {
    n: 'IV. Lávové řeky',
    d: 24,
    zaval: 0.38,
    spawn: 1,
    max: 10,
    mix: [4, 2, 2],
    zepredu: 0.5,
    prek: [
      ['truhla', 1.2],
      ['lava', 3, 1.6],
      ['rimsa', 5.5, 1.8, 0.2],
      ['lava', 5.6, 1.6],
      ['balvan', 8],
      ['most', 11, 3.4, 0.22],
      ['lava', 11.2, 3],
      ['balvan', 16],
      ['balvan', 18],
      ['lava', 20, 1.3],
      ['mriz', 23.2, 2500]
    ]
  },
  // doupě lávového červa (boss): zával se zastaví, nepřátelé chodí jen občas
  {
    n: 'V. Doupě lávového červa',
    d: 14,
    zaval: 0,
    spawn: 4,
    max: 4,
    mix: [1, 0, 0],
    zepredu: 0.5,
    boss: true,
    prek: [['truhla', 1.2]]
  }
];

/* zával za Balrogem: začíná ZAVAL_START za ním; kdo je v něm, dostává ZAVAL_DMG (staré jednotky/s) */
export const ZAVAL_START = 4;
export const ZAVAL_DMG = 9;
// láva na zemi: zranění Balroga a nepřátel za sekundu (staré jednotky Balroga / životy nepřátel)
export const LAVA_DMG = 5;
export const LAVA_DMG_E = 80;
// valící se balvan: poloměr (h), rychlost (h/s), životy, zranění Balroga a nepřátel
export const BALVAN = { r: 0.13, v: 0.75, hp: 450, dmg: 16, dmgE: 600 };

/* nepřátelé: hp, v (výšky obrazovky / s), vys (výška postavy, h), dosah (h), dmg (staré jednotky), body,
   obr (obrázek ze společné grafiky), cd (s mezi útoky), ruka (s trvání úderu), filtr (přebarvení) */
export const TYPY = {
  skret: { hp: 100, v: 0.42, vys: 0.2, dosah: 0.075, dmg: 7, body: 100, obr: 'goblin', cd: 1.1, ruka: 0.5, filtr: 'sepia(.6) hue-rotate(-20deg) saturate(1.6) brightness(.85)' },
  troll: { hp: 650, v: 0.2, vys: 0.38, dosah: 0.15, dmg: 18, body: 450, obr: 'troll', cd: 1.9, ruka: 0.8, filtr: 'sepia(.5) hue-rotate(-25deg) saturate(1.8) brightness(.8)' },
  skurut: { hp: 220, v: 0.32, vys: 0.27, dosah: 0.09, dmg: 10, body: 220, obr: 'skurut', cd: 1.3, ruka: 0.6, filtr: 'sepia(.4) saturate(1.5) brightness(.9)' }
};
export const TYPY_PORADI = ['skret', 'troll', 'skurut'];

/* lávový červ (boss): životy, zranění kousnutím a dopadem lávy, časy fází (s) */
export const CERV = {
  hp: 9000,
  body: 6000,
  vys: 0.62, // výška nad zemí, když je venku
  kous: 22, // zranění kousnutím (staré jednotky)
  vyvrh: 26, // zranění při vynoření přímo pod Balrogem
  plivanec: 12, // zranění lávovou koulí
  venku: [5, 3.6], // jak dlouho zůstane venku (fáze 1 / fáze 2 pod 50 %)
  pod: [2.2, 1.6], // jak dlouho je pod zemí, než se vynoří
  varovani: 0.9 // praskliny v zemi před vynořením
};

/* vylepšení z truhly: vybírá se 1 ze 3 (klávesy 1–3, kliknutí / ťuknutí). Platí do konce kola. */
export const VYLEPSENI = [
  { id: 'bic', n: 'Žhavý bič', p: 'Bič zraňuje o 35 % víc', ikona: '➰' },
  { id: 'ohen', n: 'Spalující plamen', p: 'Oheň zraňuje o 50 % víc', ikona: '🔥' },
  { id: 'kuze', n: 'Kamenná kůže', p: 'O 20 % menší zranění', ikona: '🪨' },
  { id: 'zivot', n: 'Uzdravení', p: 'Doplní polovinu životů', ikona: '❤', opak: true },
  { id: 'nabij', n: 'Rychlé nabíjení', p: 'Schopnosti se nabíjejí o 25 % rychleji', ikona: '⚡' },
  { id: 'aura', n: 'Ohnivá aura', p: 'Nepřátelé u Balroga hoří', ikona: '☀' },
  { id: 'lava', n: 'Dítě lávy', p: 'Láva nezraňuje, ale léčí', ikona: '🌋' },
  { id: 'zar', n: 'Plamenná vlna', p: 'Hned plný ohnivý měřič (vlna)', ikona: '💥', opak: true }
];

// skóre: za každou výšku obrazovky uběhnuté cesty, za otevřenou bránu, za vítězství
export const BODY_CESTA = 20;
export const BODY_BRANA = 400;
export const BODY_VYHRA = 3000;
