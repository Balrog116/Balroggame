/* Konfigurace: číslo verze (BUILD) a výchozí herní hodnoty (CFG), které může přepsat hodnoty.json. */

export const BUILD = '20261209-0230';
/* HODNOTY Z TABULKY (hodnoty.json) - vychozi = dnesni pravidla, hodnoty.json je prepise */
export const CFG = {
  fr: [222, 444],
  fw: [190, 304],
  khB: [179, 358],
  khF: [214, 428],
  coop: 75,
  khDur: 2,
  fireCd: [8, 6],
  rf: [6.25, 18.75, 25],
  missCd: 1.5,
  khWhipRef: 8,
  dashCd: 2,
  whipCd: 5,
  whipDurM: 2,
  whipDurK: 1.65,
  shrCd: [13, 9.75],
  shrDur: 3,
  shrSize: [90, 50],
  cdm: 5,
  speed: 5
};
export const LRP = (a, b, t) => a + (b - a) * t,
  CL = (v, a, b) => Math.max(a, Math.min(b, v)),
  CF5 = () => Math.max(0.05, 1 - (5 * CFG.cdm) / 100);
