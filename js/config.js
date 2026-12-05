/* Konfigurace: číslo verze (BUILD) a výchozí herní hodnoty (CFG), které může přepsat hodnoty.json. */

export const BUILD = '20261205-3610';
/* HODNOTY Z TABULKY (hodnoty.json) - vychozi = dnesni pravidla, hodnoty.json je prepise */
export const CFG = {
  fr: [222, 444],
  fw: [190, 304],
  khB: [179, 358],
  khF: [214, 428],
  coop: 75,
  khDur: 2,
  fireCd: [8, 4.8],
  rf: [6.25, 18.75, 25],
  missCd: 1.17,
  khWhipRef: 8,
  dashCd: [1.17, 0.42],
  whipM: [14, 3.6],
  whipDurM: 2,
  whipK: [3.65, 2.37],
  whipDurK: 1.65,
  shrCd: [13, 9],
  shrDur: 3,
  shrSize: [90, 50],
  cdm: 8,
  speed: 5,
  prices: {
    zivot: [1000, 2500, 5000],
    rychlost: [1000, 1500, 2500, 3500, 5000],
    ohen: [1000, 1500, 2500, 3500, 5000],
    dosah: [1000, 1500, 2500, 3500, 5000],
    bic: [1000, 1500, 2500, 3500, 5000],
    dash: [1000, 1500, 2500, 3500, 5000],
    mensi: [2000, 3000, 5000, 7000, 10000]
  }
};
export const LRP = (a, b, t) => a + (b - a) * t,
  CL = (v, a, b) => Math.max(a, Math.min(b, v)),
  CF5 = () => Math.max(0.05, 1 - (5 * CFG.cdm) / 100);
