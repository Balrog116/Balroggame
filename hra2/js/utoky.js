/* Útoky nepřátel jako tabulky klíčových póz; jak se z nich stane plynulý pohyb (váha, dokmit, reakce na ránu), řeší nepratele.js.
   Každý druh bojuje po svém: SADY. Útok = klíčové pózy [čas 0–1, hodnoty], vynechané hodnoty jsou nula. Nový útok = řádek v sadě.
   Skřeti jsou tři: 0 sekáč s mečem a štítem, 1 sekerník, 2 hrdlořez s dýkami. */

// pořadí hodnot v póze; ruka P = pravá (se zbraní). Otočení dopředu a dolů je u rukou +, zvednutí −; do strany + je doleva
const JMENA = ['trup', 'toc', 'bok', 'hlava', 'rukaP', 'stranaP', 'rukaL', 'stranaL', 'loketP', 'loketL', 'stehnoP', 'stehnoL', 'kolenoP', 'kolenoL', 'vys', 'vpred', 'otocka'];
export const POZA = JMENA.length;
export const OTOCKA = POZA - 1; // celé tělo dokola; plný kruh = zase dopředu
const poza = o => Float32Array.from(JMENA, j => o[j] || 0);
const oba = (ruka, loket, o) => ({ rukaP: ruka, rukaL: ruka, loketP: loket, loketL: loket, ...o }); // obě ruce drží jednu zbraň
const VYPAD = { stehnoP: 0.45, kolenoP: 0.35, stehnoL: -0.7, kolenoL: 0.55, vys: -0.09 }; // levá noha vpředu
const VYPAD_P = { stehnoL: 0.45, kolenoL: 0.35, stehnoP: -0.7, kolenoP: 0.55, vys: -0.09 };

// sek = s celý útok (násobek T.sek), rany = kdy to zasáhne, dmg = násobek na každou ránu,
// dal = z jaké dálky smí začít s rozběhem, skok = kdy se při něm žene dopředu [od, do]
const utok = (jmeno, sek, rany, dmg, klice, dalsi = {}) => ({ jmeno, sek, rany, dmg, klice: klice.map(([t, o]) => [t, poza(o)]), ...dalsi });
const UTOKY = [
  [
    utok('shora', 1, [0.6], 1, [
      [0.4, { trup: -0.3, toc: -0.35, rukaP: -2.2, loketP: -0.35, rukaL: -0.5, loketL: 0.1, stehnoP: 0.2, stehnoL: -0.3, kolenoL: 0.3 }],
      [0.5, { trup: -0.36, toc: -0.4, rukaP: -2.4, loketP: -0.5, rukaL: -0.5, stehnoP: 0.2, stehnoL: -0.5, kolenoL: 0.7, vys: 0.03 }],
      [0.62, { trup: 0.55, toc: 0.45, rukaP: -0.5, loketP: 0.3, rukaL: 0.5, vpred: 0.3, ...VYPAD }],
      [0.78, { trup: 0.6, toc: 0.5, rukaP: -0.3, loketP: 0.35, rukaL: 0.5, vpred: 0.3, ...VYPAD }]
    ]),
    utok('křížem', 1.15, [0.42, 0.74], 0.55, [
      [0.3, { trup: 0.05, toc: -1, bok: -0.12, rukaP: -0.9, stranaP: -0.9, loketP: 0.5, rukaL: -0.5, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.3 }],
      [0.44, { trup: 0.25, toc: 0.85, bok: 0.1, rukaP: -0.85, stranaP: 0.75, loketP: 0.85, rukaL: 0.4, vpred: 0.2, ...VYPAD }],
      [0.6, { trup: 0.15, toc: 1.05, rukaP: -1.2, stranaP: 1.1, loketP: 0.6, rukaL: 0.5, vpred: 0.22, ...VYPAD }],
      [0.76, { trup: 0.28, toc: -0.75, bok: -0.1, rukaP: -0.8, stranaP: -0.8, loketP: 0.9, rukaL: -0.4, vpred: 0.38, ...VYPAD_P }],
      [0.86, { trup: 0.2, toc: -0.9, rukaP: -0.7, stranaP: -0.9, loketP: 0.8, rukaL: -0.4, vpred: 0.35, ...VYPAD_P }]
    ]),
    utok(
      'štítem',
      0.95,
      [0.58],
      0.8,
      [
        [0.35, { trup: 0.3, toc: 0.65, rukaL: 0.45, loketL: -0.7, rukaP: 0.4, loketP: 0.3, stehnoP: -0.4, kolenoP: 0.6, stehnoL: 0.2, vys: -0.07 }],
        [0.58, { trup: 0.35, toc: -0.8, rukaL: -1.15, stranaL: -0.3, loketL: 1.0, rukaP: 0.7, loketP: 0.2, vpred: 0.4, vys: 0.05, stehnoL: -0.8, kolenoL: 0.6, stehnoP: 0.6, kolenoP: 0.3 }],
        [0.76, { trup: 0.2, toc: -0.7, rukaL: -1.05, loketL: 0.9, rukaP: 0.7, vpred: 0.35, ...VYPAD }]
      ],
      { dal: 4.2, skok: [0.3, 0.56] }
    )
  ],
  [
    utok('drtivá shora', 1.3, [0.62], 1.15, [
      [0.42, oba(-2.3, -0.45, { trup: -0.42, hlava: 0.3, stehnoP: 0.3, kolenoP: 0.2, stehnoL: -0.35, kolenoL: 0.4 })],
      [0.53, oba(-2.6, -0.6, { trup: -0.5, hlava: 0.35, vys: 0.28, stehnoP: -0.4, kolenoP: 0.9, stehnoL: -0.6, kolenoL: 1.0 })],
      [0.64, oba(-0.35, 0.3, { trup: 0.65, hlava: -0.4, vpred: 0.35, ...VYPAD, vys: -0.14 })],
      [0.82, oba(-0.25, 0.32, { trup: 0.7, hlava: -0.4, vpred: 0.35, ...VYPAD, vys: -0.14 })]
    ]),
    utok('kolem sebe', 1.35, [0.6], 1, [
      [0.42, oba(-0.6, 1.1, { trup: 0.1, toc: -1.5, bok: -0.15, hlava: 0.1, stehnoP: 0.35, kolenoP: 0.2, stehnoL: -0.35, kolenoL: 0.35, vys: -0.06 })],
      [0.5, oba(-0.6, 1.15, { trup: 0.1, toc: -1.65, bok: -0.18, stehnoP: 0.35, stehnoL: -0.35, kolenoL: 0.35, vys: -0.08 })],
      [0.68, oba(-0.75, 1.25, { trup: 0.22, toc: 1.3, bok: 0.15, vpred: 0.2, ...VYPAD })],
      [0.84, oba(-0.7, 1.1, { trup: 0.2, toc: 1.6, bok: 0.12, vpred: 0.2, ...VYPAD })]
    ]),
    utok('zespoda', 1.15, [0.58], 0.9, [
      [0.4, oba(0.75, 0.75, { trup: 0.55, toc: -0.8, bok: -0.2, hlava: -0.35, stehnoP: -0.2, kolenoP: 0.7, stehnoL: -0.6, kolenoL: 0.8, vys: -0.17 })],
      [0.6, oba(-1.25, 0.35, { trup: -0.2, toc: 0.7, bok: 0.15, vpred: 0.35, vys: 0.16, stehnoP: 0.5, kolenoP: 0.5, stehnoL: -0.2, kolenoL: 0.1 })],
      [0.76, oba(-1.6, 0.1, { trup: -0.3, toc: 0.85, vpred: 0.3, stehnoP: 0.35, stehnoL: -0.25 })]
    ])
  ],
  [
    utok('bodání', 1.05, [0.36, 0.54, 0.74], 0.45, [
      [0.24, { trup: 0.35, toc: -0.7, rukaP: 0.8, loketP: -0.75, rukaL: -0.6, loketL: 0.4, vys: -0.06, stehnoL: -0.4, kolenoL: 0.5 }],
      [0.37, { trup: 0.4, toc: 0.7, rukaP: -1.35, loketP: 0.75, rukaL: 0.8, loketL: -0.75, vpred: 0.3, ...VYPAD }],
      [0.55, { trup: 0.4, toc: -0.75, rukaP: 0.8, loketP: -0.75, rukaL: -1.35, loketL: 0.75, vpred: 0.35, ...VYPAD_P }],
      [0.75, { trup: 0.5, toc: 0.75, rukaP: -1.45, loketP: 0.75, rukaL: 0.8, loketL: -0.7, vpred: 0.5, ...VYPAD }],
      [0.84, { trup: 0.45, toc: 0.7, rukaP: -1.1, loketP: 1.0, rukaL: 0.7, loketL: -0.7, vpred: 0.45, ...VYPAD }]
    ]),
    utok('otočka', 1.05, [0.52, 0.68], 0.55, [
      [0.3, { trup: 0.3, toc: -0.8, rukaP: -0.5, stranaP: -0.5, loketP: 0.4, rukaL: -0.6, stranaL: -0.6, loketL: 0.4, vys: -0.12, stehnoP: -0.3, kolenoP: 0.7, stehnoL: -0.3, kolenoL: 0.7 }],
      [0.52, { trup: 0.15, rukaP: -1, stranaP: -1.3, loketP: 1, rukaL: -1, stranaL: 1.3, loketL: 1, vys: 0.16, vpred: 0.2, otocka: 3.4, stehnoP: 0.3, kolenoP: 0.9, stehnoL: -0.2 }],
      [0.72, { trup: 0.3, toc: 0.4, rukaP: -1, stranaP: -1, loketP: 1, rukaL: -1, stranaL: 1, loketL: 1, vpred: 0.3, otocka: 6.283, ...VYPAD }],
      [0.84, { trup: 0.3, toc: 0.3, rukaP: -0.8, stranaP: -0.7, loketP: 0.8, rukaL: -0.8, stranaL: 0.7, loketL: 0.8, vpred: 0.2, otocka: 6.283, ...VYPAD }]
    ]),
    utok(
      'skok',
      1.1,
      [0.6],
      1.1,
      [
        [0.26, { trup: 0.6, hlava: -0.5, rukaP: 0.9, loketP: -0.3, rukaL: 0.9, loketL: -0.3, vys: -0.2, stehnoP: -0.8, kolenoP: 1.4, stehnoL: -0.8, kolenoL: 1.4 }],
        [0.45, { trup: -0.15, hlava: 0.2, rukaP: -2.4, stranaP: -0.25, loketP: -0.3, rukaL: -2.4, stranaL: 0.25, loketL: -0.3, vys: 0.75, stehnoP: 0.3, kolenoP: 1.2, stehnoL: -0.7, kolenoL: 1.0 }],
        [0.62, { trup: 0.7, hlava: -0.4, rukaP: -0.1, loketP: 0.6, rukaL: -0.1, loketL: 0.6, vys: 0.05, vpred: 0.35, stehnoP: -0.5, kolenoP: 0.7, stehnoL: -0.7, kolenoL: 0.8 }],
        [0.8, { trup: 0.6, hlava: -0.4, rukaP: 0.2, loketP: 0.5, rukaL: 0.2, loketL: 0.5, vys: -0.15, vpred: 0.3, stehnoP: -0.5, kolenoP: 1.0, stehnoL: -0.7, kolenoL: 1.0 }]
      ],
      { dal: 5, skok: [0.28, 0.58] }
    )
  ]
];
const ROZKROK = { stehnoP: 0.35, kolenoP: 0.3, stehnoL: -0.55, kolenoL: 0.5, vys: -0.05 };
const TROLL = [
  utok('kyjem shora', 1.05, [0.62], 1.1, [
    [0.42, { trup: -0.35, toc: -0.35, hlava: 0.25, rukaP: -2.3, stranaP: 0.2, loketP: -0.4, rukaL: -0.7, stranaL: 0.3, stehnoP: 0.2, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.52, { trup: -0.42, toc: -0.4, hlava: 0.3, rukaP: -2.5, stranaP: 0.2, loketP: -0.5, rukaL: -0.8, stranaL: 0.3, stehnoP: 0.2, stehnoL: -0.4, kolenoL: 0.4 }],
    [0.64, { trup: 0.55, toc: 0.3, hlava: -0.4, rukaP: -0.35, loketP: 0.6, rukaL: 0.6, vpred: 0.12, ...ROZKROK }],
    [0.84, { trup: 0.6, toc: 0.3, hlava: -0.4, rukaP: -0.25, loketP: 0.6, rukaL: 0.6, vpred: 0.12, ...ROZKROK }]
  ]),
  utok('rozmach', 1.15, [0.58], 0.9, [
    [0.4, { trup: 0.15, toc: -1.25, bok: -0.18, hlava: 0.1, rukaP: -0.9, stranaP: -0.9, loketP: 0.7, rukaL: -0.6, stranaL: -0.3, stehnoP: 0.35, stehnoL: -0.35, kolenoL: 0.35, vys: -0.04 }],
    [0.5, { trup: 0.15, toc: -1.4, bok: -0.2, rukaP: -0.9, stranaP: -1, loketP: 0.75, rukaL: -0.6, stranaL: -0.3, stehnoP: 0.35, stehnoL: -0.35, kolenoL: 0.35, vys: -0.05 }],
    [0.66, { trup: 0.25, toc: 1.1, bok: 0.16, rukaP: -0.95, stranaP: 0.7, loketP: 0.95, rukaL: 0.7, stranaL: 0.6, vpred: 0.1, ...ROZKROK }],
    [0.84, { trup: 0.2, toc: 1.4, bok: 0.12, rukaP: -0.8, stranaP: 0.9, loketP: 0.8, rukaL: 0.7, stranaL: 0.5, vpred: 0.1, ...ROZKROK }]
  ]),
  utok('pěstí a kyjem', 1.3, [0.4, 0.74], 0.65, [
    [0.27, { trup: -0.1, toc: 0.8, rukaL: -1.9, loketL: -0.7, rukaP: 0.4, stehnoP: -0.4, kolenoP: 0.4, stehnoL: 0.3 }],
    [0.42, { trup: 0.5, toc: -0.7, hlava: -0.3, rukaL: -0.9, loketL: 0.7, rukaP: 0.5, loketP: -0.3, vpred: 0.1, ...ROZKROK }],
    [0.6, { trup: -0.25, toc: -0.8, rukaP: -2.1, stranaP: -0.4, loketP: -0.3, rukaL: 0.4, vpred: 0.12, stehnoP: 0.2, stehnoL: -0.2, kolenoL: 0.2 }],
    [0.76, { trup: 0.5, toc: 0.7, hlava: -0.35, rukaP: -0.5, stranaP: 0.4, loketP: 0.7, rukaL: 0.6, vpred: 0.18, stehnoL: 0.35, kolenoL: 0.3, stehnoP: -0.55, kolenoP: 0.5, vys: -0.05 }],
    [0.86, { trup: 0.5, toc: 0.75, hlava: -0.35, rukaP: -0.4, stranaP: 0.4, loketP: 0.6, rukaL: 0.6, vpred: 0.15, stehnoL: 0.35, kolenoL: 0.3, stehnoP: -0.55, kolenoP: 0.5, vys: -0.05 }]
  ]),
  // rozběhne se s hlavou dolů a nabere Balroga ramenem
  utok(
    'rozběh',
    1.25,
    [0.66],
    1.1,
    [
      [0.3, { trup: 0.6, hlava: -0.55, toc: 0.3, rukaP: 0.8, loketP: 0.2, rukaL: -0.3, loketL: -0.5, stehnoP: 0.5, kolenoP: 0.5, stehnoL: -0.5, kolenoL: 0.7, vys: -0.08 }],
      [0.42, { trup: 0.7, hlava: -0.6, toc: -0.3, rukaP: 0.9, loketP: 0.2, rukaL: -0.6, loketL: -0.6, stehnoP: -0.8, kolenoP: 0.8, stehnoL: 0.6, kolenoL: 0.4 }],
      [0.54, { trup: 0.7, hlava: -0.6, toc: -0.5, rukaP: 0.9, loketP: 0.2, rukaL: -0.7, loketL: -0.7, stehnoP: 0.6, kolenoP: 0.4, stehnoL: -0.8, kolenoL: 0.8 }],
      [0.67, { trup: 0.35, hlava: -0.3, toc: -0.95, rukaP: 0.8, rukaL: -1.1, loketL: -0.5, vpred: 0.25, ...ROZKROK }],
      [0.84, { trup: 0.3, hlava: -0.2, toc: -0.8, rukaP: 0.5, rukaL: -0.8, loketL: -0.3, vpred: 0.15, ...ROZKROK }]
    ],
    { dal: 12, skok: [0.3, 0.64], jenDalka: true }
  )
];
// ---- nová místa ----
const LUK = [
  utok('výstřel', 1, [0.62], 1, [
    [0.25, { toc: -0.55, rukaL: -0.45, loketL: 0.15, stranaL: -0.25, rukaP: -0.5, stranaP: 0.5, loketP: 0.1, stehnoP: 0.25, stehnoL: -0.25, kolenoL: 0.2 }],
    [0.55, { toc: -0.75, rukaL: -0.6, loketL: 0.3, stranaL: -0.45, rukaP: -0.7, stranaP: -0.35, loketP: -0.5, hlava: 0.05, stehnoP: 0.3, stehnoL: -0.35, kolenoL: 0.3 }],
    [0.64, { toc: -0.7, rukaL: -0.55, loketL: 0.3, stranaL: -0.45, rukaP: -0.5, stranaP: -0.8, loketP: -0.3, stehnoP: 0.3, stehnoL: -0.35, kolenoL: 0.3 }]
  ], { strela: true }),
  utok('nožem', 0.8, [0.5], 0.8, [
    [0.3, { trup: -0.1, toc: -0.8, rukaP: -1.3, stranaP: -0.6, loketP: -0.2 }],
    [0.52, { trup: 0.35, toc: 0.7, rukaP: -0.7, stranaP: 0.6, loketP: 0.6, vpred: 0.2, ...VYPAD }]
  ], { zblizka: true })
];
const KOPI = [
  utok('bodnutí', 0.95, [0.52], 1, [
    [0.34, { trup: 0.05, toc: -0.8, rukaP: 0.6, loketP: -0.5, rukaL: -0.4, stehnoP: 0.35, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.53, { trup: 0.4, toc: 0.6, rukaP: -0.7, loketP: 0.65, rukaL: 0.3, vpred: 0.5, ...VYPAD }],
    [0.7, { trup: 0.35, toc: 0.5, rukaP: -0.6, loketP: 0.6, vpred: 0.45, ...VYPAD }]
  ]),
  utok('dvojité bodnutí', 1.25, [0.4, 0.72], 0.65, [
    [0.26, { toc: -0.7, rukaP: 0.5, loketP: -0.5, rukaL: -0.4 }],
    [0.42, { trup: 0.3, toc: 0.5, rukaP: -0.7, loketP: 0.6, vpred: 0.3, ...VYPAD }],
    [0.58, { toc: -0.6, rukaP: 0.4, loketP: -0.5, vpred: 0.2 }],
    [0.74, { trup: 0.45, toc: 0.7, rukaP: -0.9, loketP: 0.75, vpred: 0.55, ...VYPAD_P }]
  ]),
  utok('výpad', 1, [0.6], 1.2, [
    [0.3, { trup: 0.35, toc: -0.4, rukaP: 0.3, loketP: -0.3 }],
    [0.6, { trup: 0.5, toc: 0.6, rukaP: -0.8, loketP: 0.75, vpred: 0.5, ...VYPAD }]
  ], { dal: 6.5, skok: [0.3, 0.6] })
];
// čtvernožec: ruce = přední nohy
const ZVER = [
  utok('kousnutí', 0.9, [0.5], 1, [
    [0.3, { trup: -0.12, hlava: -0.45, rukaP: 0.15, rukaL: 0.15, stehnoP: -0.2, stehnoL: -0.2, vpred: -0.15 }],
    [0.5, { trup: 0.1, hlava: 0.4, rukaP: -0.35, rukaL: 0.25, vpred: 0.35, stehnoP: 0.4, stehnoL: 0.3 }],
    [0.68, { trup: 0.05, hlava: 0.15, toc: 0.35, vpred: 0.3, stehnoP: 0.3, stehnoL: 0.2 }]
  ]),
  utok('tlapou', 1, [0.55], 0.9, [
    [0.35, { trup: -0.45, hlava: 0.2, rukaP: -1.2, loketP: 0.5, rukaL: -0.3, stehnoP: 0.3, stehnoL: 0.3 }],
    [0.56, { trup: 0.1, hlava: 0.1, toc: 0.4, rukaP: -0.5, loketP: -0.2, vpred: 0.3 }],
    [0.72, { trup: 0.05, toc: 0.3, rukaP: 0.1, vpred: 0.2 }]
  ]),
  utok('skok', 1.05, [0.62], 1.25, [
    [0.26, { trup: 0.12, hlava: -0.2, rukaP: 0.3, rukaL: 0.3, loketP: 0.5, loketL: 0.5, stehnoP: -0.6, stehnoL: -0.6, kolenoP: 0.8, kolenoL: 0.8, vys: -0.16 }],
    [0.45, { trup: -0.35, hlava: 0.1, rukaP: -1.0, rukaL: -0.9, loketP: 0.3, loketL: 0.3, stehnoP: 0.7, stehnoL: 0.7, vys: 0.55 }],
    [0.64, { trup: 0.2, hlava: 0.35, rukaP: -0.5, rukaL: -0.4, vys: 0.05, vpred: 0.3, stehnoP: -0.4, stehnoL: -0.4 }]
  ], { dal: 7.5, skok: [0.26, 0.6] })
];
const PAVOUK = [
  utok('kusadla', 0.9, [0.5], 1, [
    [0.32, { trup: -0.3, hlava: -0.25, rukaP: -0.7, rukaL: -0.7, vys: 0.05, vpred: -0.15 }],
    [0.52, { trup: 0.22, hlava: 0.25, rukaP: 0.1, rukaL: 0.1, vpred: 0.4, vys: -0.06 }]
  ]),
  utok('nohama', 1.1, [0.42, 0.72], 0.6, [
    [0.28, { trup: -0.25, rukaP: -1.1, loketP: -0.4, toc: 0.2 }],
    [0.44, { trup: 0.1, rukaP: 0.1, loketP: 0.1, rukaL: -1.0, loketL: -0.4, vpred: 0.2 }],
    [0.74, { trup: 0.1, rukaL: 0.1, rukaP: -0.2, vpred: 0.3, toc: -0.2 }]
  ]),
  utok('skok', 1, [0.6], 1.2, [
    [0.26, { vys: -0.22, trup: 0.1, stehnoP: -0.2, stehnoL: 0.2 }],
    [0.44, { vys: 0.7, trup: -0.35, rukaP: -0.8, rukaL: -0.8 }],
    [0.62, { vys: 0, trup: 0.2, hlava: 0.2, vpred: 0.3 }]
  ], { dal: 8, skok: [0.26, 0.58] })
];
const DRAK = [
  utok('kousnutí', 0.95, [0.52], 1.1, [
    [0.34, { trup: -0.14, hlava: -0.5, rukaP: 0.35, rukaL: 0.35, vpred: -0.15 }],
    [0.52, { trup: 0.16, hlava: 0.55, rukaP: 0.1, rukaL: 0.1, vpred: 0.35 }],
    [0.7, { trup: 0.12, hlava: 0.3, toc: 0.3, vpred: 0.3 }]
  ]),
  utok('křídlem', 1.15, [0.55], 0.85, [
    [0.38, { toc: -0.7, trup: -0.1, hlava: -0.1, rukaP: 0.75, stranaP: -0.5, loketP: 0.25 }],
    [0.56, { toc: 0.7, trup: 0.1, rukaP: -0.45, stranaP: 0.6, loketP: -0.35, vpred: 0.15 }],
    [0.74, { toc: 0.8, rukaP: -0.35, stranaP: 0.5 }]
  ]),
  utok('ocasem', 1.4, [0.55, 0.75], 0.7, [
    [0.25, { toc: -0.5, trup: 0.1, hlava: 0.1, rukaP: 0.5, rukaL: 0.5, vys: -0.05 }],
    [0.55, { otocka: 3.3, vys: 0.05, rukaP: 0.3, rukaL: 0.3 }],
    [0.8, { otocka: 6.283, rukaP: 0.2, rukaL: 0.2 }]
  ])
];
const OLIFANT = [
  utok('kly', 1, [0.55], 1, [
    [0.36, { trup: 0.05, toc: -0.5, hlava: 0.35 }],
    [0.56, { trup: -0.08, toc: 0.5, hlava: -0.45, vpred: 0.15 }],
    [0.74, { toc: 0.6, hlava: -0.3 }]
  ]),
  utok('dupnutí', 1.15, [0.62], 1.15, [
    [0.4, { trup: -0.42, hlava: -0.2, rukaP: -0.8, rukaL: -0.7, loketP: 0.8, loketL: 0.8 }],
    [0.52, { trup: -0.48, hlava: -0.25, rukaP: -0.9, rukaL: -0.8, loketP: 0.9, loketL: 0.9 }],
    [0.63, { trup: 0.06, hlava: 0.2 }]
  ]),
  utok('rozběh', 1.5, [0.7], 1.3, [
    [0.25, { hlava: 0.4, rukaP: -0.4, stehnoP: 0.4, stehnoL: -0.4, rukaL: 0.4 }],
    [0.4, { hlava: 0.45, rukaP: 0.4, stehnoP: -0.4, stehnoL: 0.4, rukaL: -0.4 }],
    [0.55, { hlava: 0.45, rukaP: -0.4, stehnoP: 0.4, stehnoL: -0.4, rukaL: 0.4 }],
    [0.72, { hlava: -0.45, vpred: 0.15 }]
  ], { dal: 20, skok: [0.2, 0.68], jenDalka: true })
];
const STROM = [
  utok('větví', 1, [0.6], 1, [
    [0.4, { trup: -0.2, toc: -0.5, rukaP: -1.6, loketP: -0.4, rukaL: -0.4 }],
    [0.62, { trup: 0.35, toc: 0.5, rukaP: 0.2, loketP: 0.3 }]
  ]),
  utok('oběma', 1.2, [0.6], 1.3, [
    [0.42, { trup: -0.3, rukaP: -1.7, rukaL: -1.7, loketP: -0.4, loketL: -0.4 }],
    [0.62, { trup: 0.45, rukaP: 0.25, rukaL: 0.25, loketP: 0.3, loketL: 0.3 }]
  ])
];
// ---- jak bojují jednotlivé národy ----
const DREP = { stehnoP: -0.7, kolenoP: 1.3, stehnoL: -0.7, kolenoL: 1.3, vys: -0.19 };
const TOC = { stehnoP: 0.3, kolenoP: 0.8, stehnoL: -0.25, kolenoL: 0.2 };
// trpaslík se štítem: nízko, za štítem, seká pod kolena a naráží
const TRP = [
  utok('přes štít', 1.05, [0.6], 1.05, [
    [0.28, { trup: 0.3, toc: 0.5, rukaL: -0.8, stranaL: -0.3, loketL: 0.4, rukaP: -1.1, stranaP: -0.4, loketP: -0.6, ...DREP, vys: -0.12 }],
    [0.48, { trup: -0.28, toc: -0.6, bok: -0.12, rukaP: -2.5, stranaP: -0.25, loketP: -0.5, rukaL: -0.4, stehnoP: 0.3, stehnoL: -0.7, kolenoL: 0.9, vys: 0.07 }],
    [0.61, { trup: 0.72, toc: 0.55, hlava: -0.4, rukaP: -0.1, loketP: 0.35, rukaL: 0.7, vpred: 0.35, ...VYPAD, vys: -0.15 }],
    [0.8, { trup: 0.62, toc: 0.5, hlava: -0.35, rukaP: 0.05, loketP: 0.3, rukaL: 0.6, vpred: 0.33, ...VYPAD, vys: -0.13 }]
  ]),
  utok('štítem a sekerou', 1.35, [0.34, 0.7], 0.62, [
    [0.22, { trup: 0.25, toc: 0.7, rukaL: 0.3, loketL: -0.7, rukaP: 0.3, loketP: 0.1, ...DREP, vys: -0.1 }],
    [0.35, { trup: 0.35, toc: -0.85, rukaL: -1.25, stranaL: -0.3, loketL: 1.0, rukaP: 0.8, vpred: 0.35, ...VYPAD }],
    [0.54, { trup: -0.15, toc: -1.1, rukaP: -1.9, stranaP: -0.9, loketP: -0.2, rukaL: -0.6, loketL: 0.4, vpred: 0.35, stehnoP: 0.3, stehnoL: -0.35, kolenoL: 0.4 }],
    [0.71, { trup: 0.55, toc: 1.0, bok: 0.15, rukaP: -0.4, stranaP: 0.8, loketP: 0.5, rukaL: 0.7, vpred: 0.6, ...VYPAD_P }],
    [0.84, { trup: 0.45, toc: 1.15, bok: 0.12, rukaP: -0.2, stranaP: 0.9, loketP: 0.4, rukaL: 0.6, vpred: 0.5, ...VYPAD_P }]
  ]),
  utok('pod kolena', 1.1, [0.58], 0.9, [
    [0.4, { trup: 0.55, toc: -1.25, bok: -0.22, hlava: -0.4, rukaP: -0.35, stranaP: -1.1, loketP: 0.3, rukaL: -0.6, stranaL: -0.3, ...DREP }],
    [0.6, { trup: 0.62, toc: 1.1, bok: 0.18, hlava: -0.4, rukaP: -0.45, stranaP: 0.8, loketP: 0.6, rukaL: 0.5, vpred: 0.3, ...DREP }],
    [0.78, { trup: 0.5, toc: 1.4, bok: 0.15, hlava: -0.35, rukaP: -0.3, stranaP: 1.0, loketP: 0.5, rukaL: 0.5, vpred: 0.25, ...DREP, vys: -0.15 }]
  ]),
  utok('beran', 1.15, [0.6], 1.05, [
    [0.24, { trup: 0.45, toc: 0.5, hlava: -0.35, rukaL: -0.8, stranaL: -0.35, loketL: 0.3, rukaP: 0.6, loketP: 0.2, stehnoP: 0.6, kolenoP: 0.4, stehnoL: -0.6, kolenoL: 0.8, vys: -0.1 }],
    [0.42, { trup: 0.55, toc: 0.3, hlava: -0.45, rukaL: -0.9, stranaL: -0.35, loketL: 0.4, rukaP: 0.7, stehnoP: -0.8, kolenoP: 0.8, stehnoL: 0.6, kolenoL: 0.4, vys: -0.08 }],
    [0.6, { trup: 0.5, toc: -0.5, hlava: -0.3, rukaL: -1.25, stranaL: -0.2, loketL: 0.9, rukaP: 0.9, vpred: 0.4, ...VYPAD }],
    [0.78, { trup: 0.35, toc: -0.4, rukaL: -1.0, loketL: 0.7, rukaP: 0.6, vpred: 0.3, ...VYPAD }]
  ], { dal: 7, skok: [0.24, 0.58] })
];
// velká trpasličí sekera (gardisté, Gimli, Durin): celé tělo jde s čepelí
const TRP_OBE = [
  utok('drtivá shora', 1.25, [0.6], 1.2, [
    [0.24, oba(0.2, 0.1, { trup: 0.35, toc: -0.5, hlava: -0.2, ...DREP, vys: -0.13 })],
    [0.46, oba(-2.6, -0.6, { trup: -0.5, toc: -0.2, hlava: 0.35, vys: 0.22, stehnoP: 0.1, kolenoP: 0.7, stehnoL: -0.8, kolenoL: 1.1 })],
    [0.61, oba(-0.1, 0.35, { trup: 0.85, hlava: -0.5, vpred: 0.4, ...DREP, vys: -0.18 })],
    [0.84, oba(0.0, 0.35, { trup: 0.78, hlava: -0.45, vpred: 0.38, ...DREP, vys: -0.16 })]
  ]),
  utok('vír', 1.7, [0.36, 0.54, 0.72], 0.6, [
    [0.22, oba(-0.6, 1.1, { trup: 0.15, toc: -1.5, bok: -0.15, ...DREP, vys: -0.1 })],
    [0.36, oba(-0.75, 1.2, { trup: 0.2, toc: 0.2, bok: 0.1, vpred: 0.1, otocka: 2.2, ...TOC })],
    [0.72, oba(-0.8, 1.25, { trup: 0.15, toc: 0.4, bok: 0.12, vys: 0.05, vpred: 0.15, otocka: 11.0, ...TOC })],
    [0.8, oba(-0.6, 1.0, { trup: 0.35, toc: 1.2, bok: 0.15, vpred: 0.2, otocka: 12.566, ...VYPAD })],
    [0.9, oba(-0.4, 0.8, { trup: 0.4, toc: 1.3, bok: 0.15, vpred: 0.2, otocka: 12.566, ...VYPAD })]
  ], { dal: 6.5, skok: [0.26, 0.7] }),
  utok('zespoda a shora', 1.45, [0.34, 0.7], 0.68, [
    [0.2, oba(0.75, 0.75, { trup: 0.55, toc: -0.9, bok: -0.2, hlava: -0.35, ...DREP })],
    [0.35, oba(-1.4, 0.3, { trup: -0.25, toc: 0.7, bok: 0.15, vpred: 0.3, vys: 0.14, stehnoP: 0.5, kolenoP: 0.5, stehnoL: -0.2 })],
    [0.52, oba(-2.6, -0.5, { trup: -0.45, toc: 0.3, hlava: 0.3, vpred: 0.35, vys: 0.12, stehnoP: 0.4, kolenoP: 0.4, stehnoL: -0.5, kolenoL: 0.7 })],
    [0.71, oba(-0.1, 0.35, { trup: 0.8, hlava: -0.45, vpred: 0.6, ...VYPAD, vys: -0.17 })],
    [0.86, oba(-0.05, 0.3, { trup: 0.7, hlava: -0.4, vpred: 0.55, ...VYPAD, vys: -0.15 })]
  ]),
  utok('topůrkem', 0.8, [0.5], 0.6, [
    [0.28, oba(-0.7, 0.5, { trup: -0.1, toc: -0.9, stehnoP: 0.3, stehnoL: -0.4, kolenoL: 0.5, vys: -0.06 })],
    [0.5, oba(-1.2, 0.5, { trup: 0.35, toc: 0.8, hlava: -0.2, vpred: 0.45, ...VYPAD })],
    [0.7, oba(-1.0, 0.5, { trup: 0.3, toc: 0.7, vpred: 0.4, ...VYPAD })]
  ])
];
// horník s krumpáčem: těžce se rozmáchne, krumpáč se zasekne a chvíli ho páčí
const KRUMP = [
  utok('krumpáčem', 1.45, [0.5], 1, [
    [0.22, oba(-1.3, 0.2, { trup: -0.1, toc: -0.4, stehnoP: 0.25, stehnoL: -0.35, kolenoL: 0.4 })],
    [0.4, oba(-2.7, -0.5, { trup: -0.55, toc: -0.25, hlava: 0.4, vys: 0.1, stehnoP: 0.35, kolenoP: 0.2, stehnoL: -0.6, kolenoL: 0.9 })],
    [0.51, oba(-0.05, 0.3, { trup: 0.95, hlava: -0.5, vpred: 0.35, ...VYPAD, vys: -0.17 })],
    [0.66, oba(-0.1, 0.4, { trup: 0.85, toc: 0.25, bok: 0.12, hlava: -0.5, vpred: 0.35, ...VYPAD, vys: -0.15 })],
    [0.78, oba(0.1, 0.1, { trup: 0.95, toc: -0.25, bok: -0.12, hlava: -0.4, vpred: 0.25, ...VYPAD, vys: -0.18 })]
  ]),
  utok('bokem', 1.25, [0.56], 0.9, [
    [0.42, oba(-0.7, 1.0, { trup: 0.1, toc: -1.6, bok: -0.18, stehnoP: 0.35, kolenoP: 0.3, stehnoL: -0.35, kolenoL: 0.4, vys: -0.07 })],
    [0.58, oba(-0.85, 1.2, { trup: 0.3, toc: 1.2, bok: 0.2, vpred: 0.25, ...VYPAD })],
    [0.76, oba(-0.7, 0.9, { trup: 0.35, toc: 1.8, bok: 0.22, vpred: 0.25, ...VYPAD })]
  ]),
  utok('šťouchnutí', 0.8, [0.5], 0.55, [
    [0.3, oba(0.1, -0.5, { trup: 0.05, toc: -0.6, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.4 })],
    [0.5, oba(-0.9, 0.7, { trup: 0.45, toc: 0.3, hlava: -0.2, vpred: 0.5, ...VYPAD })],
    [0.68, oba(-0.8, 0.6, { trup: 0.4, toc: 0.25, vpred: 0.45, ...VYPAD })]
  ])
];
// kuše: zalícit, vystřelit, sehnout se a znovu natáhnout
const KUSE = [
  utok('kuše', 1.7, [0.46], 1, [
    [0.2, { trup: 0.02, toc: -0.5, rukaP: -0.75, stranaP: 0.1, loketP: 0.45, rukaL: -1.1, stranaL: -0.7, loketL: 0.55, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.44, { trup: 0.06, toc: -0.45, hlava: 0.14, rukaP: -0.95, stranaP: 0.12, loketP: 0.6, rukaL: -1.2, stranaL: -0.75, loketL: 0.6, stehnoP: 0.35, stehnoL: -0.4, kolenoL: 0.4, vys: -0.04 }],
    [0.5, { trup: -0.16, toc: -0.6, rukaP: -1.35, stranaP: 0.1, loketP: 0.45, rukaL: -1.1, stranaL: -0.7, loketL: 0.5, vpred: -0.1, stehnoP: 0.35, stehnoL: -0.35, kolenoL: 0.3 }],
    [0.68, { trup: 0.75, hlava: 0.2, rukaP: 0.1, loketP: -0.2, rukaL: -0.1, stranaL: -0.5, loketL: 0.1, ...DREP, vys: -0.12 }],
    [0.84, { trup: 0.4, hlava: 0.2, rukaP: 0.0, loketP: 0.0, rukaL: -0.7, stranaL: -0.5, loketL: -0.5, ...DREP, vys: -0.08 }]
  ], { strela: true }),
  utok('pažbou', 0.85, [0.5], 0.7, [
    [0.3, { trup: -0.1, toc: -0.9, rukaP: -1.0, stranaP: -0.6, loketP: -0.3, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.51, { trup: 0.4, toc: 0.9, rukaP: -0.9, stranaP: 0.7, loketP: 0.5, vpred: 0.3, ...VYPAD }],
    [0.7, { trup: 0.35, toc: 1.0, rukaP: -0.7, stranaP: 0.7, loketP: 0.4, vpred: 0.25, ...VYPAD }]
  ], { zblizka: true })
];
// elf: lehké plynulé seky, které na sebe navazují, a dlouhý výpad
const ELF = [
  utok('tři seky', 1.55, [0.3, 0.52, 0.78], 0.48, [
    [0.2, { toc: -0.9, bok: -0.1, rukaP: -1.5, stranaP: -0.8, loketP: 0.1, rukaL: 0.3, stranaL: 0.5, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.31, { trup: 0.25, toc: 0.8, bok: 0.1, rukaP: -0.7, stranaP: 0.8, loketP: 0.8, rukaL: 0.4, stranaL: 0.6, vpred: 0.25, ...VYPAD }],
    [0.42, { trup: 0.1, toc: 1.1, rukaP: -1.3, stranaP: 1.0, loketP: 0.4, rukaL: 0.4, stranaL: 0.7, vpred: 0.3, ...VYPAD }],
    [0.53, { trup: 0.15, toc: -0.8, bok: -0.1, rukaP: -1.0, stranaP: -0.9, loketP: 0.8, rukaL: -0.3, stranaL: 0.5, vpred: 0.45, ...VYPAD_P }],
    [0.66, { trup: -0.1, toc: -0.4, rukaP: -2.3, stranaP: -0.3, loketP: -0.3, rukaL: 0.2, stranaL: 0.6, vys: 0.12, vpred: 0.45, otocka: 3.4, ...TOC }],
    [0.79, { trup: 0.5, toc: 0.5, rukaP: -0.4, loketP: 0.4, rukaL: 0.5, stranaL: 0.6, vpred: 0.6, otocka: 6.283, ...VYPAD }],
    [0.9, { trup: 0.4, toc: 0.4, rukaP: -0.3, loketP: 0.4, rukaL: 0.4, stranaL: 0.6, vpred: 0.5, otocka: 6.283, ...VYPAD }]
  ]),
  utok('výpad', 0.95, [0.56], 1.1, [
    [0.32, { trup: -0.05, toc: -1.0, rukaP: 0.3, stranaP: -0.2, loketP: -0.8, rukaL: -1.1, stranaL: 0.1, loketL: 0.5, stehnoP: 0.45, kolenoP: 0.5, stehnoL: -0.3, kolenoL: 0.3, vys: -0.06 }],
    [0.57, { trup: 0.4, toc: 0.7, rukaP: -1.2, loketP: 1.0, rukaL: 0.8, stranaL: 0.4, vpred: 0.6, stehnoP: 0.75, kolenoP: 0.1, stehnoL: -1.0, kolenoL: 0.9, vys: -0.13 }],
    [0.74, { trup: 0.35, toc: 0.6, rukaP: -1.15, loketP: 0.95, rukaL: 0.7, stranaL: 0.4, vpred: 0.55, stehnoP: 0.7, kolenoP: 0.1, stehnoL: -0.95, kolenoL: 0.85, vys: -0.12 }]
  ], { dal: 7.5, skok: [0.3, 0.56] }),
  utok('s otočkou', 1.15, [0.6], 1, [
    [0.3, { trup: 0.15, toc: 0.8, rukaP: -0.6, stranaP: 0.6, loketP: 0.5, rukaL: 0.3, stranaL: 0.4, ...DREP, vys: -0.1 }],
    [0.46, { trup: 0, toc: -0.3, rukaP: -1.0, stranaP: -0.9, loketP: 0.6, stranaL: 0.9, vys: 0.2, otocka: -3.4, ...TOC }],
    [0.61, { trup: 0.3, toc: -0.9, bok: -0.1, rukaP: -0.9, stranaP: -1.0, loketP: 0.9, stranaL: 0.6, vpred: 0.35, otocka: -6.283, ...VYPAD_P }],
    [0.8, { trup: 0.25, toc: -1.1, rukaP: -0.7, stranaP: -1.1, loketP: 0.8, stranaL: 0.5, vpred: 0.3, otocka: -6.283, ...VYPAD_P }]
  ])
];
// Gondor: cvičení vojáci, bodnou zpoza štítu a drží krok
const GON = [
  utok('zpoza štítu', 0.95, [0.54], 0.95, [
    [0.34, { trup: 0.12, toc: 0.4, rukaL: -1.0, stranaL: -0.35, loketL: 0.2, rukaP: 0.5, loketP: -0.8, stehnoP: 0.4, kolenoP: 0.4, stehnoL: -0.35, kolenoL: 0.4, vys: -0.07 }],
    [0.55, { trup: 0.35, toc: 0.75, rukaL: -0.6, stranaL: 0.2, rukaP: -1.1, loketP: 0.9, vpred: 0.45, ...VYPAD }],
    [0.72, { trup: 0.28, toc: 0.6, rukaL: -0.7, rukaP: -1.0, loketP: 0.8, vpred: 0.4, ...VYPAD }]
  ]),
  utok('štítem a mečem', 1.3, [0.34, 0.7], 0.6, [
    [0.22, { trup: 0.15, toc: 0.6, rukaL: 0.2, loketL: -0.6, rukaP: 0.3, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.4 }],
    [0.35, { trup: 0.3, toc: -0.8, rukaL: -1.2, stranaL: -0.3, loketL: 0.9, rukaP: -0.8, stranaP: -0.9, vpred: 0.3, ...VYPAD }],
    [0.52, { trup: -0.1, toc: -0.9, rukaP: -2.0, stranaP: -0.6, loketP: -0.2, rukaL: -0.7, loketL: 0.4, vpred: 0.3, stehnoP: 0.3, stehnoL: -0.4, kolenoL: 0.4 }],
    [0.71, { trup: 0.5, toc: 0.85, rukaP: -0.5, stranaP: 0.6, loketP: 0.5, rukaL: 0.5, vpred: 0.55, ...VYPAD }],
    [0.84, { trup: 0.4, toc: 0.95, rukaP: -0.3, stranaP: 0.7, loketP: 0.4, rukaL: 0.4, vpred: 0.5, ...VYPAD }]
  ]),
  UTOKY[0][0], UTOKY[0][2]
];
// skurut-hai: hrubá síla, dva seky a hlavička, nebo rozběh ramenem
const URUK = [
  utok('seky a hlavička', 1.6, [0.3, 0.52, 0.78], 0.55, [
    [0.2, { trup: -0.25, toc: -0.5, rukaP: -2.3, stranaP: -0.3, loketP: -0.3, rukaL: -0.4, stehnoP: 0.2, stehnoL: -0.4, kolenoL: 0.5 }],
    [0.31, { trup: 0.55, toc: 0.6, rukaP: -0.3, loketP: 0.4, rukaL: 0.4, vpred: 0.3, ...VYPAD }],
    [0.42, { trup: 0.1, toc: 1.2, rukaP: -1.2, stranaP: 1.1, loketP: 0.5, rukaL: 0.4, vpred: 0.35, ...VYPAD }],
    [0.53, { trup: 0.35, toc: -0.9, bok: -0.12, rukaP: -0.8, stranaP: -0.9, loketP: 0.8, rukaL: -0.4, vpred: 0.5, ...VYPAD_P }],
    [0.68, { trup: -0.4, toc: -0.1, hlava: -0.5, rukaP: 0.6, stranaP: -0.6, rukaL: 0.6, stranaL: 0.6, vpred: 0.35, stehnoP: 0.2, stehnoL: -0.4, kolenoL: 0.5 }],
    [0.79, { trup: 0.75, hlava: 0.55, rukaP: 0.8, stranaP: -0.4, rukaL: 0.8, stranaL: 0.4, vpred: 0.65, ...VYPAD }],
    [0.9, { trup: 0.55, hlava: 0.3, rukaP: 0.6, stranaP: -0.4, rukaL: 0.6, stranaL: 0.4, vpred: 0.55, ...VYPAD }]
  ]),
  utok('ramenem', 1.1, [0.6], 1.15, [
    [0.24, { trup: 0.5, toc: 0.4, hlava: -0.4, rukaL: -0.5, loketL: -0.7, rukaP: 0.5, stehnoP: 0.6, kolenoP: 0.4, stehnoL: -0.6, kolenoL: 0.8, vys: -0.08 }],
    [0.42, { trup: 0.6, toc: -0.2, hlava: -0.5, rukaL: -0.6, loketL: -0.8, rukaP: 0.7, stehnoP: -0.8, kolenoP: 0.8, stehnoL: 0.6, kolenoL: 0.4 }],
    [0.6, { trup: 0.35, toc: -1.0, bok: 0.12, rukaL: -0.9, loketL: -0.6, rukaP: 0.8, vpred: 0.45, ...VYPAD }],
    [0.78, { trup: 0.25, toc: -0.8, rukaL: -0.6, rukaP: 0.5, vpred: 0.3, ...VYPAD }]
  ], { dal: 8, skok: [0.24, 0.58] }),
  UTOKY[0][0], UTOKY[0][1]
];
// Haradský: zahnutá šavle v kruzích, pořád v pohybu
const HARAD = [
  utok('vějíř', 1.35, [0.32, 0.5, 0.72], 0.5, [
    [0.2, { trup: 0.2, toc: -1.0, rukaP: -1.0, stranaP: -1.0, loketP: 0.3, rukaL: -0.3, stranaL: 0.7, stehnoP: 0.3, stehnoL: -0.4, kolenoL: 0.5, vys: -0.07 }],
    [0.33, { trup: 0.2, toc: 0.8, rukaP: -1.0, stranaP: 0.8, loketP: 0.8, stranaL: 0.9, vpred: 0.2, otocka: 1.4, ...TOC }],
    [0.5, { trup: 0.15, toc: 0.3, rukaP: -1.1, stranaP: -0.8, loketP: 0.8, stranaL: 0.9, vys: 0.08, vpred: 0.3, otocka: 4.4, ...TOC }],
    [0.73, { trup: 0.45, toc: 0.7, rukaP: -0.5, stranaP: 0.3, loketP: 0.5, stranaL: 0.7, vpred: 0.5, otocka: 6.283, ...VYPAD }],
    [0.86, { trup: 0.35, toc: 0.8, rukaP: -0.3, stranaP: 0.4, loketP: 0.4, stranaL: 0.6, vpred: 0.4, otocka: 6.283, ...VYPAD }]
  ]),
  UTOKY[2][2], UTOKY[0][1]
];
// přízraky a černokněžní králové: pomalu zvednou čepel a jedním tahem kosí
const KOSI = [
  utok('kosení', 1.4, [0.46, 0.78], 0.65, [
    [0.32, { trup: -0.05, toc: -1.3, bok: -0.1, hlava: 0.1, rukaP: -1.3, stranaP: -1.0, loketP: 0.2, rukaL: -0.4, stranaL: 0.3, vys: 0.05 }],
    [0.48, { trup: 0.3, toc: 1.1, bok: 0.12, rukaP: -0.9, stranaP: 0.9, loketP: 0.9, rukaL: 0.4, stranaL: 0.6, vpred: 0.35, vys: -0.03 }],
    [0.62, { trup: 0.05, toc: 1.4, rukaP: -1.5, stranaP: 1.1, loketP: 0.3, rukaL: 0.3, stranaL: 0.6, vpred: 0.35, vys: 0.06 }],
    [0.79, { trup: 0.35, toc: -1.0, bok: -0.12, rukaP: -0.7, stranaP: -0.9, loketP: 0.9, rukaL: -0.6, stranaL: 0.3, vpred: 0.6, vys: -0.05 }],
    [0.9, { trup: 0.25, toc: -1.1, rukaP: -0.5, stranaP: -1.0, loketP: 0.7, rukaL: -0.5, vpred: 0.5 }]
  ]),
  utok('poprava', 1.35, [0.62], 1.25, [
    [0.34, { trup: -0.3, toc: -0.3, hlava: 0.3, rukaP: -2.6, stranaP: 0.1, loketP: -0.3, rukaL: -2.3, stranaL: -0.3, loketL: -0.4, vys: 0.12 }],
    [0.52, { trup: -0.42, toc: -0.3, hlava: 0.35, rukaP: -2.8, stranaP: 0.1, loketP: -0.4, rukaL: -2.5, stranaL: -0.3, loketL: -0.5, vys: 0.2 }],
    [0.63, { trup: 0.75, hlava: -0.4, rukaP: -0.2, loketP: 0.4, rukaL: -0.2, loketL: 0.3, vpred: 0.45, ...VYPAD, vys: -0.14 }],
    [0.84, { trup: 0.65, hlava: -0.35, rukaP: -0.1, loketP: 0.35, rukaL: -0.1, loketL: 0.3, vpred: 0.4, ...VYPAD, vys: -0.12 }]
  ]),
  utok('proplutí', 1.1, [0.58], 1.05, [
    [0.3, { trup: 0.2, toc: -1.1, hlava: -0.1, rukaP: 0.4, stranaP: -0.4, loketP: -0.7, rukaL: -1.0, stranaL: 0.1, loketL: 0.4, vys: 0.05 }],
    [0.58, { trup: 0.45, toc: 0.7, rukaP: -1.25, loketP: 1.0, rukaL: 0.8, stranaL: 0.5, vpred: 0.6, vys: 0.08 }],
    [0.76, { trup: 0.35, toc: 0.6, rukaP: -1.1, loketP: 0.9, rukaL: 0.6, stranaL: 0.5, vpred: 0.5 }]
  ], { dal: 9, skok: [0.28, 0.58] })
];
// šermíři (Aragorn, Glorfindel): meč i v obou rukou, těžší a delší kombinace než u vojáků
const SERMIR = [ELF[0], ELF[1], KOSI[1],
  utok('spodem a křížem', 1.35, [0.38, 0.72], 0.72, [
    [0.24, { trup: 0.4, toc: -1.0, bok: -0.18, hlava: -0.25, rukaP: 0.5, stranaP: -0.6, loketP: 0.1, rukaL: 0.2, ...DREP, vys: -0.12 }],
    [0.39, { trup: -0.2, toc: 0.8, bok: 0.12, rukaP: -1.9, stranaP: 0.6, loketP: 0.4, rukaL: 0.4, stranaL: 0.5, vpred: 0.3, vys: 0.08, stehnoP: 0.5, kolenoP: 0.4, stehnoL: -0.3 }],
    [0.56, { trup: -0.25, toc: 1.0, rukaP: -2.4, stranaP: 0.8, loketP: -0.2, rukaL: -1.6, stranaL: 0.1, vpred: 0.35, stehnoP: 0.4, stehnoL: -0.4, kolenoL: 0.4 }],
    [0.73, { trup: 0.55, toc: -0.8, bok: -0.12, rukaP: -0.5, stranaP: -0.8, loketP: 0.7, rukaL: -0.6, vpred: 0.6, ...VYPAD_P }],
    [0.86, { trup: 0.45, toc: -0.95, rukaP: -0.3, stranaP: -0.9, loketP: 0.6, rukaL: -0.4, vpred: 0.5, ...VYPAD_P }]
  ])
];
// čaroděj: hůl v levé ruce, meč v pravé; hůl odráží, meč sekne
const MAG = [
  utok('holí a mečem', 1.35, [0.36, 0.72], 0.7, [
    [0.22, { trup: -0.05, toc: 0.9, rukaL: -1.5, stranaL: 0.7, loketL: -0.2, rukaP: 0.3, stranaP: -0.4, stehnoP: 0.25, stehnoL: -0.25, kolenoL: 0.2 }],
    [0.37, { trup: 0.3, toc: -0.8, rukaL: -0.9, stranaL: -0.8, loketL: 0.6, rukaP: 0.4, stranaP: -0.7, vpred: 0.3, ...VYPAD }],
    [0.54, { trup: -0.2, toc: -0.9, rukaP: -2.3, stranaP: -0.4, loketP: -0.3, rukaL: -0.3, stranaL: 0.3, vpred: 0.3, stehnoP: 0.3, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.73, { trup: 0.5, toc: 0.8, rukaP: -0.5, stranaP: 0.6, loketP: 0.6, rukaL: 0.6, stranaL: 0.6, vpred: 0.55, ...VYPAD }],
    [0.86, { trup: 0.4, toc: 0.9, rukaP: -0.3, stranaP: 0.7, loketP: 0.5, rukaL: 0.5, stranaL: 0.6, vpred: 0.5, ...VYPAD }]
  ]),
  utok('otočka s mečem', 1.25, [0.6], 1.1, [
    [0.3, { trup: 0.1, toc: 0.8, rukaP: -0.7, stranaP: 0.7, loketP: 0.5, rukaL: -0.4, stranaL: 0.5, vys: -0.06, stehnoP: -0.3, kolenoP: 0.6, stehnoL: 0.2 }],
    [0.46, { toc: 0, rukaP: -1.0, stranaP: -0.8, loketP: 0.7, rukaL: -0.6, stranaL: 0.9, vys: 0.08, otocka: -3.6, ...TOC }],
    [0.61, { trup: 0.35, toc: -0.8, rukaP: -0.8, stranaP: -0.9, loketP: 0.9, rukaL: 0.3, stranaL: 0.7, vpred: 0.35, otocka: -6.283, ...VYPAD_P }],
    [0.8, { trup: 0.3, toc: -0.9, rukaP: -0.6, stranaP: -1.0, loketP: 0.7, rukaL: 0.3, stranaL: 0.6, vpred: 0.3, otocka: -6.283, ...VYPAD_P }]
  ]),
  UTOKY[0][0]
];
// Sauron: obrovské rozmachy palcátem
const KYJ = [TROLL[0], TROLL[1], KOSI[0],
  utok('dvojitý rozmach', 1.55, [0.42, 0.76], 0.75, [
    [0.3, { trup: 0.1, toc: -1.5, bok: -0.2, rukaP: -1.0, stranaP: -1.1, loketP: 0.5, rukaL: -0.6, stranaL: -0.2, stehnoP: 0.35, stehnoL: -0.35, kolenoL: 0.35 }],
    [0.44, { trup: 0.3, toc: 1.3, bok: 0.2, rukaP: -1.0, stranaP: 0.9, loketP: 1.0, rukaL: 0.6, stranaL: 0.6, vpred: 0.2, ...ROZKROK }],
    [0.6, { trup: -0.35, toc: 0.9, hlava: 0.25, rukaP: -2.6, stranaP: 0.6, loketP: -0.3, rukaL: 0.3, stranaL: 0.6, vpred: 0.2, stehnoP: 0.2, stehnoL: -0.3, kolenoL: 0.3 }],
    [0.77, { trup: 0.7, toc: -0.3, hlava: -0.4, rukaP: -0.2, stranaP: -0.2, loketP: 0.5, rukaL: 0.6, vpred: 0.35, ...ROZKROK, vys: -0.12 }],
    [0.9, { trup: 0.6, toc: -0.3, hlava: -0.35, rukaP: -0.1, loketP: 0.5, rukaL: 0.5, vpred: 0.3, ...ROZKROK, vys: -0.1 }]
  ])
];
// ent: dupe, smete rukou jako kmenem, oběma pěstmi do země
const ENT = [
  utok('dupnutí', 1.2, [0.62], 1.15, [
    [0.42, { trup: -0.25, bok: -0.15, rukaP: -0.6, stranaP: -0.5, rukaL: -0.6, stranaL: 0.5, stehnoP: -1.2, kolenoP: 1.1 }],
    [0.63, { trup: 0.3, bok: 0.05, rukaP: 0.4, stranaP: -0.4, rukaL: 0.4, stranaL: 0.4, stehnoP: -0.25, kolenoP: 0.3, stehnoL: 0.3, vys: -0.06, vpred: 0.12 }],
    [0.82, { trup: 0.3, rukaP: 0.3, rukaL: 0.3, stehnoP: -0.25, kolenoP: 0.3, stehnoL: 0.3, vys: -0.05, vpred: 0.1 }]
  ]),
  utok('pěstmi do země', 1.3, [0.62], 1.2, [
    [0.44, oba(-2.5, -0.4, { trup: -0.4, hlava: 0.3, stehnoP: 0.2, stehnoL: -0.3, kolenoL: 0.3 })],
    [0.63, oba(-0.3, 0.4, { trup: 0.8, hlava: -0.5, vpred: 0.15, ...ROZKROK, vys: -0.1 })],
    [0.84, oba(-0.2, 0.4, { trup: 0.75, hlava: -0.5, vpred: 0.15, ...ROZKROK, vys: -0.1 })]
  ]),
  TROLL[1], TROLL[2]
];
export const SADY = {
  mec: UTOKY[0], obe: UTOKY[1], dyky: UTOKY[2], troll: TROLL, ent: ENT, luk: LUK, kopi: KOPI, zver: ZVER, pavouk: PAVOUK, drak: DRAK, olifant: OLIFANT, strom: STROM, nic: [],
  trp: TRP, trp_obe: TRP_OBE, krump: KRUMP, kuse: KUSE, elf: ELF, gon: GON, uruk: URUK, harad: HARAD, kosi: KOSI, sermir: SERMIR, mag: MAG, kyj: KYJ
};
// ---- co tělo dělá, když neútočí (přimíchá se k postoji) ----
export const KRYT = {
  stit: poza({ trup: 0.32, toc: 0.45, hlava: -0.2, rukaL: -1.2, stranaL: -0.4, loketL: 0.15, rukaP: 0.3, stranaP: -0.3, loketP: -0.5, stehnoP: 0.3, kolenoP: 0.6, stehnoL: -0.6, kolenoL: 0.7, vys: -0.12 }),
  obe: poza(oba(-1.15, -0.35, { trup: 0.12, toc: 0.1, hlava: -0.15, stehnoP: 0.35, kolenoP: 0.5, stehnoL: -0.5, kolenoL: 0.6, vys: -0.09 }))
};
export const KLEK = poza({ trup: 0.5, bok: 0.08, hlava: 0.35, rukaP: 0.1, loketP: 0.3, rukaL: -0.2, loketL: -0.5, stehnoP: 0.1, kolenoP: 1.55, stehnoL: -1.35, kolenoL: 1.45, vys: -0.24 }); // zlomený: na jednom koleni
export const NA_KOLENOU = poza({ trup: 0.35, hlava: 0.5, rukaP: 0.25, rukaL: 0.25, loketP: 0.4, loketL: 0.4, stehnoP: 0.05, kolenoP: 1.6, stehnoL: -0.05, kolenoL: 1.6, vys: -0.25 });
export const VSTAVA = poza({ trup: 0.75, hlava: -0.3, rukaP: -0.2, rukaL: -0.5, loketL: 0.2, stehnoP: -0.2, kolenoP: 1.4, stehnoL: -1.2, kolenoL: 1.3, vys: -0.2 });
export const UHYB = poza({ trup: -0.15, hlava: -0.1, rukaP: -0.5, stranaP: -0.6, rukaL: -0.5, stranaL: 0.6, stehnoP: 0.5, kolenoP: 0.3, stehnoL: -0.7, kolenoL: 0.4, vys: 0.12 });
export const STRACH = poza({ trup: 0.45, hlava: 0.2, rukaP: -2.2, stranaP: 0.4, loketP: -0.9, rukaL: -2.2, stranaL: -0.4, loketL: -0.9 });
export const LET = poza({ trup: -0.25, hlava: -0.4, rukaP: -1.4, stranaP: -0.9, rukaL: -1.2, stranaL: 0.9, stehnoP: -0.9, kolenoP: 0.7, stehnoL: -0.3, kolenoL: 0.9 }); // vzduchem po silné ráně
// pózy kouzel (boss.js): útok bez ran, v čase vypust se kouzlo stane
const kouzlo = (cas, vypust, klice, dalsi) => ({ ...utok('kouzlo', 1, [], 0, klice), cas, vypust, ...dalsi });
export const KOUZLIT = {
  hul: kouzlo(1.25, 0.6, [
    [0.4, { trup: -0.15, rukaL: -1.7, loketL: -0.2, rukaP: 0.3, stranaP: -0.5, stehnoP: 0.2, stehnoL: -0.2, hlava: -0.1 }],
    [0.6, { trup: 0.25, rukaL: -0.5, loketL: 0.4, rukaP: 0.4, stranaP: -0.6, vpred: 0.15, ...VYPAD }],
    [0.85, { trup: 0.2, rukaL: -0.5, loketL: 0.4, rukaP: 0.3, stranaP: -0.5, ...VYPAD }]
  ]),
  ruka: kouzlo(1.25, 0.6, [
    [0.4, { trup: -0.2, toc: -0.4, rukaP: -1.9, loketP: -0.3, rukaL: 0.2, stranaL: 0.4 }],
    [0.6, { trup: 0.25, toc: 0.4, rukaP: -0.8, loketP: 0.6, rukaL: 0.4, stranaL: 0.5, vpred: 0.2, ...VYPAD }],
    [0.85, { trup: 0.2, toc: 0.3, rukaP: -0.8, loketP: 0.6, ...VYPAD }]
  ]),
  obe: kouzlo(1.6, 0.62, [
    [0.45, { trup: -0.35, hlava: -0.2, rukaP: -2.2, rukaL: -2.2, stranaP: -0.3, stranaL: 0.3, stehnoP: 0.2, stehnoL: -0.2 }],
    [0.62, { trup: 0.55, hlava: -0.2, rukaP: -0.3, rukaL: -0.3, vys: -0.12, stehnoP: -0.5, kolenoP: 0.7, stehnoL: -0.5, kolenoL: 0.7 }],
    [0.85, { trup: 0.5, rukaP: -0.3, rukaL: -0.3, vys: -0.12, stehnoP: -0.5, kolenoP: 0.7, stehnoL: -0.5, kolenoL: 0.7 }]
  ]),
  rev: kouzlo(1.7, 0.45, [
    [0.35, { trup: -0.3, hlava: -0.5, rukaP: 0.5, rukaL: 0.5 }],
    [0.8, { trup: -0.2, hlava: -0.45, rukaP: 0.45, rukaL: 0.45 }]
  ]),
  dech: kouzlo(2.6, 0.3, [
    [0.24, { trup: -0.15, hlava: -0.6, rukaP: 0.5, rukaL: 0.5 }],
    [0.34, { trup: 0.08, hlava: 0.28, toc: -0.5, rukaP: 0.3, rukaL: 0.3 }],
    [0.6, { trup: 0.08, hlava: 0.28, toc: 0.5, rukaP: 0.3, rukaL: 0.3 }],
    [0.85, { trup: 0.08, hlava: 0.28, toc: -0.3, rukaP: 0.3, rukaL: 0.3 }]
  ], { trva: [0.3, 0.86] })
};
export const DUPNUTI = [
  [0.5, poza({ trup: -0.25, rukaP: -2.1, rukaL: -2.1, stehnoP: -0.9, kolenoP: 0.9 })],
  [1, poza({ trup: -0.3, rukaP: -2.3, rukaL: -2.3, stehnoP: -1.1, kolenoP: 1 })]
];
// čím se druh liší v boji: rychlost, zranění a délka útoku (násobky hodnot z DRUHY v boj.js)
export const TYPY = [
  { v: 1, dmg: 1, sek: 1 },
  { v: 0.88, dmg: 1.2, sek: 1 },
  { v: 1.12, dmg: 0.85, sek: 0.95 }
];
export const nahodnyTyp = () => [0, 0, 0, 0, 1, 1, 1, 2, 2, 2][Math.floor(Math.random() * 10)];
// vybere útok; rozbeh = jen ten, který umí začít z dálky d. Neopakuje pořád ten samý
export function vyberUtok(e, d, rozbeh) {
  const L = (SADY[e.T.sada] || UTOKY[e.typ]).filter(u => (rozbeh ? u.dal > d : !u.jenDalka && (!e.T.strela || (d < 3.4) === !!u.zblizka))),
    jine = L.filter(u => u !== e.druhUtoku);
  return (jine.length ? jine : L)[Math.floor(Math.random() * (jine.length || L.length))];
}

