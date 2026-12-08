/* Moria: konfigurace vln, stran spawnu, bosse a tipů. */

// ---- data ----
const SIDES = w => (w <= 2 ? ['L', 'R'] : ['L', 'R', 'T', 'B']);
const MSPAWN = 1.2;
// Moria: skřeti se spawnují 1,2× častěji; šance na trolla /1,2, aby trollů za minutu přicházelo stejně
export const wcfg = w => ({
  sides: SIDES(w),
  interval: Math.round(
    (Math.max(450, 720 - w * 30) * Math.min(1, 0.7 + (w - 1) * 0.1)) /
      Math.max(1, 1.5 - (w - 1) * 0.125) /
      MSPAWN
  ),
  count: 1 + Math.floor((w - 1) / 5),
  troll: w < 2 ? 0 : Math.min(0.1, 0.03 + (w - 2) * 0.012) / MSPAWN,
  thp: 1,
  target: w * 10,
  spd: 1 + w * 0.05
});
export const BC = { sides: ['L', 'T', 'R', 'B'], interval: 1500, count: 1, troll: 0.1, thp: 2, spd: 1.2 },
  BOSSW = 11;
export const HINT = {
  1: 'Skřeti jdou zleva i zprava. Zabij jich 10 dotykem nebo ohněm.',
  2: 'Přicházejí trollové! Dotyk stojí život – zabije je jen oheň (mezerník) nebo bič.',
  3: 'Nepřátelé teď útočí ze všech čtyř stran.',
  5: 'Skuruti střílejí šípy zpoza okraje. Dotkni se jich!',
  12: 'Nepřátel stále přibývá a zrychlují. Vydrž co nejdéle.'
};
