/* Data souboje s drakem (Erebor) bez logiky: útoky, série útoků (komba) a zuřivost.
   Pro ladění obtížnosti draka stačí tento soubor; logika je v drak-ai.js. */

/* útoky: odstup od Balroga (podíl h), zda se drak dívá k Balrogovi (ocas: zády), výška letu,
   délka animace, poloměr zasažené oblasti, do jaké výšky nohou zasahuje (přeskočit), poškození */
export const UTOKY = {
  drap: { odstup: 0.3, cela: true, y: 0.01, T: 1.15, r: 0.28, vys: 9, dmg: 12, hod: 0.04 },
  ocas: { odstup: 0.44, cela: false, y: 0.03, T: 1.2, r: 0.32, vys: 0.12, dmg: 15, hod: 0.07 },
  kous: { odstup: 0.27, cela: true, y: 0, T: 1, r: 0.24, vys: 0.25, dmg: 14, hod: 0.05 },
  // střemhlavý nálet shora: zavisí vysoko nad Balrogem, 0,6 s se napřahuje (celý zrudne), pak se
  // vrhne dolů a dopadne na místo, kde Balrog stál; po dopadu chvíli zůstane dole (dá se trefit)
  strmhlav: { odstup: 0, cela: true, y: 0.62, T: 1.35, r: 0.3, vys: 0.14, dmg: 18, hod: 0.08 },
  ohen: { odstup: 0.6, cela: true, y: 0.3, T: 2.05 }
};
export const KOMBA = [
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
export const STRM_N = 0.6, // nápřah nad Balrogem
  STRM_D = 0.85; // dopad
// zuřivost draka: 1 = pod 50 % životů, 2 = pod 30 %, 3 = pod 10 % (rychlejší a delší série útoků, kratší pauzy)
export const RAGE_NALET = [1, 0.8, 0.62, 0.45],
  RAGE_DALSI = [0.55, 0.4, 0.3, 0.22];
