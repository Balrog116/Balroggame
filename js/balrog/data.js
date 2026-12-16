/* Společná data Balroga (všechny levely, Inventář): rozměr vrstev, klouby, délky fází natažení biče, pomocná křivka. */
export const DOTYK = matchMedia('(pointer:coarse)').matches;
export const hlad = x => x * x * (3 - 2 * x);
export const SPR_W = 1610,
  SPR_H = 1586;
/* klouby v souřadnicích plátna vrstev (1610 × 1586) */
export const KLOUB = {
  trup: [900, 1110], // dýchání – roztahuje se od pasu nahoru
  hlava: [830, 815], // krk
  ohen: [905, 585], // oheň sedí na temeni a plápolá nahoru
  kridlo_leve: [690, 610], // levé rameno (s rukou, která drží bič)
  kridlo_prave: [1045, 625],
  noha_leva: [765, 965],
  noha_prava: [955, 1015],
  ocas: [1000, 1115], // ocas vychází zpoza těla vpravo
  bic: [525, 1000] // ruka s bičem
};
export const TLAMA = [830, 735];
/* natažený bič (Q): špička skutečného biče doletí na draka a připevní se (HOD), bič se postupně
   narovná do přímky (ROV), napnutý drží a přitahuje (DRZ), pak zmizí a znovu se objeví švihem
   s tlakovou vlnou od ruky – bič je vidět jen tam, kam už vlna doběhla (ODHAL) */
export const LANO_HOD = 0.3,
  LANO_ROV = 0.35,
  LANO_DRZ = 0.35,
  LANO_ODHAL = 1,
  LANO_KONEC = LANO_HOD + LANO_ROV + LANO_DRZ + LANO_ODHAL;

// enchant nasazeného prstenu (barva ohně nad hlavou); nastavuje ho Inventář (js/ucet/inventar.js)
export const PRSTEN = { en: () => 0 };
