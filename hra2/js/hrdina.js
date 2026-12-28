/* Balrogovy hodnoty ve Hře 2: jediné místo, odkud je bere pohyb, souboj, oheň i ukazatele.
   Čísla sem dosazuje prepocitej() v postava.js podle úrovně, schopností a nasazených věcí. */
export const HRDINA = {
  zivoty: 2000,
  rychlost: 6.2, // m/s
  poskozeni: 1, // násobek všech zásahů
  kriticky: 0, // šance na pětinásobný zásah
  vykryti: 0, // šance vykrýt ránu
  odolnost: 0, // o kolik méně životů rány berou
  vysavani: 0, // kolik ze zranění nepřátel se vrátí jako životy
  zlato: 1, // násobek zlata z nepřátel
  skok: { mavnuti: 1 }, // kolikrát jde ve vzduchu znovu vyskočit
  dash: { delka: 5, dobijeni: 2.2 }, // m, s
  bic: { dmg: 60, dosah: 5.6 },
  pritah: { dosah: 9, dobijeni: 5 },
  mec: { dmg: 260, dosah: 4.6, dobijeni: 2.4 },
  priskok: { dmg: 120, dosah: 11, dobijeni: 6 },
  ohen: { ma: false, delka: 6, sire: 1, dobijeni: 8, dmg: 18 },
  vlna: { ma: false, dmg: 220, dosah: 7.5 }, // nabíjí ji ohnivý ukazatel (G.zar), ne čas
  vir: { ma: false, dmg: 70, dosah: 5.8, dobijeni: 20 }, // zraňuje kolem třikrát za sekundu, na konci dvojnásob (schopnosti.js)
  trhlina: { ma: false, dmg: 380, delka: 15, dobijeni: 15 },
  udun: { ma: false, dmg: 220, kamenu: 11, kamen: 2.6, dopad: 500, dosah: 7.5, dobijeni: 36 },
  enchant: { kridla: 0, bic: 0, mec: 0, rohy: 0 } // barevný kouř od +4 do +11 (zare.js)
};
