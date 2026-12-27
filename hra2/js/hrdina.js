/* Balrogovy hodnoty ve Hře 2: jediné místo, odkud je bere pohyb, souboj, oheň i ukazatele.
   Zatím pevné; nový inventář a postup sem později jen dosadí svoje čísla. */
export const HRDINA = {
  zivoty: 2000,
  rychlost: 6.2, // m/s
  poskozeni: 1, // násobek všech zásahů
  kriticky: 0.05, // šance na pětinásobný zásah
  vykryti: 0.05, // šance vykrýt ránu
  odolnost: 0.08, // o kolik méně životů rány berou
  bic: { serie: 3, dosah: 1, dobijeni: 7.5 }, // švihů v zásobě, násobek dosahu, s na celou zásobu
  lano: { dobijeni: 5 }, // natažený bič (Q)
  skok: { dobijeni: 2, dosah: 1 },
  kridla: { ma: true, mavnuti: 3 }, // kolikrát mávne v jednom skoku
  ohen: { delka: 6, sire: 1, dobijeni: 8 }, // m, násobek šířky, s po dohoření
  enchant: { kridla: 0, bic: 0 } // barevný kouř od +4 do +11 (zare.js)
};
