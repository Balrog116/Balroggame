/* Data Angmaru (bez logiky): jednání (malba, měřítko, chodníky, ohniště, vlny, mráz) a statistiky nepřátel.
   Pro ladění obtížnosti stačí tento soubor. Chodníky/ohniště/vlny může přepsat editor (klávesa O, účet TEST) –
   uložená data ze serveru mají přednost (angMapa v angmar.js), výchozí hodnoty jsou tady.
   vlny: [počet skřetů, trollů, vlků, přízraků] na jednu vlnu. */

/* ---- jednání: obrázek, měřítko, chodníky (x %, y % obrázku; [x0,x1,y] rovně, [x0,x1,y0,y1] schody/šikmina) ---- */
export const AKTY = [
  {
    n: 'I. Propast Čaroděje',
    sc: 2.3, // přiblíženo: svět je širší, kamera jezdí s Balrogem vodorovně i svisle
    dy: -1.124,
    pl: [
      [0, 100, 88],
      [0, 14, 73],
      [11, 24, 72],
      [22, 30, 88, 72],
      [20, 31, 72, 62],
      [29, 41, 62],
      [41, 48, 61, 53],
      [46, 52, 52],
      [52, 58, 52, 43],
      [58, 66, 43],
      [60, 66, 43, 35],
      [66, 77, 35],
      [74, 80, 35, 27],
      [80, 100, 25]
    ],
    braz: [[1.5, 74], [7, 74], [13, 72], [26, 66], [36, 61], [48, 52], [57, 43], [70, 35], [78, 27], [90, 25], [95, 25]],
    vlny: [[11, 5, 6, 3]], // jedna vlna
    mraz: 2.2
  },
  {
    n: 'II. Ledová jeskyně',
    sc: 2.0, // trochu oddáleno (podlaha zůstává na stejném místě obrazovky)
    dy: -0.84,
    pl: [
      [0, 100, 87],
      [0, 19, 83],
      [19, 26, 83, 66],
      [26, 36, 66],
      [36, 52, 54],
      [0, 20, 47],
      [20, 32, 37.5],
      [32, 36, 37.5, 30],
      [36, 43, 30],
      [52, 61, 46],
      [50, 61, 87, 62],
      [61, 68, 62],
      [68, 75, 62, 47],
      [61, 75, 41],
      [75, 100, 47]
    ],
    braz: [[2.5, 47], [11, 47], [5, 83], [15, 83], [30, 66], [41, 54], [57, 46], [66, 62], [69, 41], [86, 47], [96, 47]],
    vlny: [[8, 2, 2], [8, 3, 3, 1]], // dvě vlny
    mraz: 1.6
  },
  {
    n: 'III. Hradba Angmaru',
    sc: 2.6, // oddáleno (dřív 3,6); malba 1 má černé pruhy (kresba jen v řádcích 22,5–68,4 %): 2,6 je nejmenší měřítko, kdy pás s hradbou ještě vyplní celou obrazovku
    dy: -0.647,
    vrch: 22.5, // první řádek kresby (%): výš se kamera nedívá
    pl: [
      [0, 100, 59.5],
      [14, 17.5, 52],
      [17.5, 20, 52, 59.5],
      [26, 28, 59.5, 54.5],
      [28, 40, 54.5],
      [41, 49, 47.5],
      [58, 66, 50],
      [74, 80, 52]
    ],
    braz: [[4.5, 59], [13, 59], [25, 59], [68, 59], [77, 59], [97, 59]],
    vlny: [[5, 0], [7, 1], [6, 1, 3]], // tři vlny, pak boss
    mraz: 0.9
  }
];

/* nepřátelé: hp, rychlost v (šířky obrazovky / s), výška vys (výšky obrazovky), dosah, poškození dmg, body,
   obr (zástupná grafika), cd (s mezi útoky), chlad (zchlazení Balroga), filtr/pruhl (vzhled) */
// velikost Balroga v Angmaru (násobek výchozí); nepřátelé a dosahy se škálují stejně
export const MER = 0.8;
// rozsah ohniště (teplo i záře) oproti původnímu: o 70 % menší
export const OHNISTE = 0.3;
// dosah úskoku (Shift + směr) v Angmaru oproti ostatním levelům
export const SKOK = 0.3;
// rychlost chůze v Angmaru oproti ostatním levelům
export const RYCH = 0.5;
export const TYPY = {
  skret: { hp: 100, v: 0.2, vys: 0.22, dosah: 0.075, dmg: 8, body: 100, obr: 'goblin', cd: 1.1, ruka: 0.5 },
  troll: { hp: 700, v: 0.09, vys: 0.4, dosah: 0.15, dmg: 20, body: 450, obr: 'troll', cd: 1.9, ruka: 0.8, chlad: 10 },
  // ledový vlk: rychlý, kousne a zchladí (zatím zástupná grafika skřeta)
  vlk: { hp: 70, v: 0.42, vys: 0.16, dosah: 0.07, dmg: 6, body: 120, obr: 'goblin', cd: 0.9, ruka: 0.35, chlad: 8, filtr: 'hue-rotate(170deg) saturate(1.4)' },
  // přízrak z mohyl: pomalý, dotek silně zchladí (zatím zástupná grafika skurutů)
  privid: { hp: 260, v: 0.12, vys: 0.3, dosah: 0.09, dmg: 10, body: 300, obr: 'skurut', cd: 1.4, ruka: 0.6, chlad: 16, filtr: 'hue-rotate(190deg) brightness(.8)', pruhl: 0.7 },
  boss: { hp: 30000, v: 0.1, vys: 0.5, dosah: 0.2, dmg: 28, body: 15000, obr: 'troll', cd: 1.5, ruka: 0.75, chlad: 10, filtr: 'hue-rotate(230deg) brightness(.75) saturate(1.3)' }
};
for (const t of Object.values(TYPY)) {
  t.vys *= MER;
  t.dosah *= MER;
}
