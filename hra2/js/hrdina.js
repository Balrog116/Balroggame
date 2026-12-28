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
  bic: { dmg: 60, dosah: 3.7 },
  pritah: { dosah: 9, dobijeni: 5 },
  mec: { dmg: 260, dosah: 4.6, dobijeni: 2.4 },
  priskok: { dmg: 120, dosah: 11, dobijeni: 6 },
  ohen: { ma: false, delka: 6, sire: 1, dobijeni: 8, dmg: 18 },
  vlna: { ma: false, dmg: 220, dosah: 7.5 }, // nabíjí ji ohnivý ukazatel (G.zar), ne čas
  aura: { ma: false, dmg: 40, dosah: 5.3, trva: 6, dobijeni: 24 }, // zraňuje kolem dvakrát za sekundu
  strach: { ma: false, dosah: 11, trva: 3, dobijeni: 22 },
  mala: { ma: false, trva: 6, dobijeni: 28 },
  enchant: { kridla: 0, bic: 0, mec: 0, rohy: 0 } // barevný kouř od +4 do +11 (zare.js)
};
