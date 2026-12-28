/* Pohyby nepřátel: póza těla (běh, postoj, útoky, zásah, omráčení, pád) spočítaná tady a poslaná do sin.js.
   Tři druhy skřetů (tvary v 3d/nepratele/lide.py skret): 0 sekáč s mečem a štítem, 1 sekerník, 2 hrdlořez s dýkami. Útok = klíčové pózy
   [čas 0–1, hodnoty]; vynechané hodnoty jsou nula. Nový útok = řádek v UTOKY. */

// pořadí hodnot v póze; ruka P = pravá (se zbraní). Otočení dopředu a dolů je u rukou +, zvednutí −; do strany + je doleva
const JMENA = ['trup', 'toc', 'bok', 'hlava', 'rukaP', 'stranaP', 'rukaL', 'stranaL', 'loketP', 'loketL', 'stehnoP', 'stehnoL', 'kolenoP', 'kolenoL', 'vys', 'vpred', 'otocka'];
export const POZA = JMENA.length;
const OTOCKA = POZA - 1; // celé tělo dokola; plný kruh = zase dopředu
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
const SADY = { mec: UTOKY[0], obe: UTOKY[1], dyky: UTOKY[2], troll: TROLL, ent: TROLL, luk: LUK, kopi: KOPI, zver: ZVER, pavouk: PAVOUK, drak: DRAK, olifant: OLIFANT, strom: STROM, nic: [] };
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
const DUPNUTI = [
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

const hladce = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x));
const C = new Float32Array(POZA); // póza, ke které tělo míří
const dej = (i, x) => (C[i] += x);
// přimíchá klíčové pózy v čase t vahou w; do první pózy a z poslední se přechází z postoje
function klice(K, t, w) {
  let i = 0;
  while (i < K.length && K[i][0] < t) i++;
  const a = K[Math.max(0, i - 1)],
    b = K[Math.min(K.length - 1, i)],
    m = a === b ? 0 : (t - a[0]) / (b[0] - a[0]),
    s = m * m * (3 - 2 * m);
  for (let j = 0; j < POZA; j++) C[j] += (a[1][j] + (b[1][j] - a[1][j]) * s - C[j]) * (j === OTOCKA ? 1 : w);
}
function postoj(e, cas) {
  const f = e.faze,
    b = e.beh,
    st = 1 - b,
    dych = Math.sin(cas * 2.1 + e.x),
    post = e.T && e.T.postoj,
    typ = post === 'troll' ? -1 : e.typ;
  C.fill(0);
  if (POSTOJE[post]) return POSTOJE[post](e, cas, f, b, st, dych);
  // běh: nohy, protipohyb trupu, houpání
  const s = Math.sin(f),
    c = Math.cos(f);
  dej(10, -0.95 * s * b);
  dej(11, 0.95 * s * b);
  dej(12, (0.18 + 1.15 * Math.max(0, c)) * b);
  dej(13, (0.18 + 1.15 * Math.max(0, -c)) * b);
  dej(14, 0.07 * Math.abs(c) * b);
  dej(0, 0.05 * dych * st);
  dej(3, 0.08 * Math.sin(cas * 1.3 + e.z) - 0.12 * b);
  if (e.T && e.T.plast) {
    // dlouhé roucho: spíš pluje, než běží
    for (const i of [10, 11, 12, 13]) C[i] *= 0.45;
    dej(14, 0.03 * Math.sin(cas * 2 + e.x));
  }
  if (typ < 0) {
    // troll: těžká kolébavá chůze, ve stoje funí a pohupuje kyjem
    const h = Math.sin(cas * 1.4);
    dej(0, 0.28 * b + 0.12 * st);
    dej(1, 0.24 * s * b + 0.08 * h * st);
    dej(2, 0.12 * c * b + 0.05 * h * st);
    dej(3, -0.18);
    dej(4, 0.5 * s * b + 0.12 * h * st);
    dej(5, -0.18);
    dej(6, -0.55 * s * b - 0.1 * h * st);
    dej(7, 0.2);
    dej(10, 0.2 * st);
    dej(11, -0.25 * st);
    dej(12, 0.2 * st);
    dej(13, 0.35 * st);
    dej(14, -0.02 * st);
    if (e.hrozi > 0) {
      // zařve a bije se do prsou
      const w = Math.min(1, e.hrozi * 4) * st;
      dej(0, -0.35 * w);
      dej(3, 0.25 * w);
      dej(6, (-0.75 + 0.35 * Math.sin(cas * 16)) * w);
      dej(7, -0.9 * w);
      dej(9, -0.7 * w);
      dej(4, -0.9 * w);
      dej(5, -0.7 * w);
    }
    return;
  }
  dej(1, 0.2 * s * b);
  dej(2, 0.06 * c * b);
  if (e.klid) {
    // obchodník: stojí klidně, zbraně dole
    dej(4, 0.1 + 0.03 * dych);
    dej(6, 0.1 - 0.03 * dych);
    dej(8, 0.75);
    dej(9, 0.75);
    return;
  }
  // bojový postoj na místě: pokrčená kolena, přešlapuje
  const pre = Math.sin(cas * 3.2 + e.strana * 2 + e.x) * st;
  dej(10, (0.28 + 0.05 * pre) * st);
  dej(11, (-0.42 + 0.05 * pre) * st);
  dej(12, 0.28 * st);
  dej(13, 0.5 * st);
  dej(14, (-0.06 + 0.012 * pre) * st);
  dej(2, 0.05 * pre);
  if (typ === 0) {
    // štít před tělem, meč připravený u ramene
    dej(0, 0.3 * b + 0.14 * st);
    dej(1, -0.3 * st);
    dej(4, 0.5 * s * b + 0.35 * st + 0.06 * dych);
    dej(8, -0.75 * st - 0.35 * b);
    dej(6, -0.2 - 0.12 * s * b);
    dej(7, -0.35);
  } else if (typ === 1) {
    // sekera v obou rukách, při běhu přes prsa
    dej(0, 0.34 * b + 0.12 * st);
    dej(1, -0.35 * st);
    for (const i of [4, 6]) dej(i, 0.12 * s * b + 0.05 * dych - 0.12);
    for (const i of [8, 9]) dej(i, -0.35 * b - 0.12 * st);
  } else {
    // přikrčený, dýky roztažené do stran
    dej(0, 0.5 * b + 0.36 * st);
    dej(3, -0.35);
    dej(4, 0.35 * b * (1 + s) + 0.1 * st + 0.08 * pre);
    dej(5, -0.4);
    dej(6, 0.35 * b * (1 - s) + 0.1 * st - 0.08 * pre);
    dej(7, 0.4);
    dej(8, -0.2);
    dej(9, -0.2);
  }
  if (e.hrozi > 0) {
    // mezi ranami vyhrožuje: tluče do štítu, mává sekerou, šermuje dýkami
    const w = Math.min(1, e.hrozi * 4) * st,
      r = Math.sin(cas * 15);
    if (typ === 0) {
      dej(5, 1.0 * w);
      dej(4, (-0.75 + 0.3 * r) * w);
      dej(7, -0.35 * w);
    } else if (typ === 1) for (const i of [4, 6]) dej(i, (-1.5 + 0.2 * r) * w);
    else {
      dej(4, (-0.5 + 0.35 * r) * w);
      dej(6, (-0.5 - 0.35 * r) * w);
    }
    dej(3, -0.25 * w);
  }
}

// postoje těl, která nejsou člověk ani skřet
const POSTOJE = {
  nic() {},
  // lučištník a kopiník stojí jako lidé, jen jinak drží zbraň
  luk(e, cas, f, b, st, dych) {
    nohy(f, b, st, e, cas);
    dej(0, 0.2 * b + 0.05 * st);
    dej(1, -0.35 * st);
    dej(4, 0.45 * Math.sin(f) * b + 0.3 * st + 0.04 * dych);
    dej(8, -0.3);
    dej(6, 0.15 - 0.15 * Math.sin(f) * b);
    dej(9, 0.25);
  },
  kopi(e, cas, f, b, st, dych) {
    nohy(f, b, st, e, cas);
    dej(0, 0.28 * b + 0.12 * st);
    dej(1, -0.4 * st);
    dej(4, 0.2 + 0.05 * dych);
    dej(8, -0.25);
    dej(6, -0.15);
    dej(7, -0.3);
    if (e.hrozi > 0) dej(4, (-0.25 + 0.2 * Math.sin(cas * 12)) * Math.min(1, e.hrozi * 4) * st);
  },
  zver(e, cas, f, b, st, dych) {
    const v = [0, 0.7, 3.3, 4.0]; // cval: přední pár, zadní pár
    dej(4, -0.85 * Math.sin(f + v[0]) * b);
    dej(6, -0.85 * Math.sin(f + v[1]) * b);
    dej(8, (0.15 + 0.95 * Math.max(0, Math.cos(f + v[0]))) * b);
    dej(9, (0.15 + 0.95 * Math.max(0, Math.cos(f + v[1]))) * b);
    dej(10, -0.8 * Math.sin(f + v[2]) * b);
    dej(11, -0.8 * Math.sin(f + v[3]) * b);
    dej(12, (0.1 + 0.8 * Math.max(0, Math.cos(f + v[2]))) * b);
    dej(13, (0.1 + 0.8 * Math.max(0, Math.cos(f + v[3]))) * b);
    dej(0, 0.13 * Math.sin(f + 1) * b + 0.02 * dych * st);
    dej(14, 0.07 * Math.sin(f + 2.2) * b);
    dej(3, 0.12 * b - 0.1 * Math.sin(f + 1) * b + (0.1 + 0.07 * Math.sin(cas * 1.7 + e.z)) * st);
    dej(1, 0.12 * Math.sin(cas * 0.9 + e.x) * st);
    if (e.hrozi > 0) dej(3, -0.35 * Math.min(1, e.hrozi * 4) * st);
  },
  olifant(e, cas, f, b, st, dych) {
    for (const [i, j, p] of [[4, 8, 0], [6, 9, Math.PI], [10, 12, Math.PI + 0.6], [11, 13, 0.6]]) {
      dej(i, -0.38 * Math.sin(f + p) * b);
      dej(j, 0.45 * Math.max(0, Math.cos(f + p)) * b);
    }
    dej(2, 0.05 * Math.sin(f) * b);
    dej(3, 0.1 * Math.sin(cas * 1.1 + e.x) + 0.05 * dych);
    dej(1, 0.1 * Math.sin(cas * 0.7) * st);
  },
  pavouk(e, cas, f, b, st, dych) {
    const g = f * 1.6;
    dej(5, 0.32 * Math.sin(g) * b);
    dej(7, 0.32 * Math.sin(g + 2.6) * b);
    dej(4, -0.18 * Math.max(0, Math.cos(g)) * b);
    dej(6, -0.18 * Math.max(0, Math.cos(g + 2.6)) * b);
    dej(10, 0.3 * Math.sin(g + 1.6) * b);
    dej(11, 0.3 * Math.sin(g + 4.4) * b);
    dej(14, 0.02 * Math.sin(cas * 2.3 + e.x) + 0.02 * Math.abs(Math.sin(g)) * b);
    dej(3, 0.06 * Math.sin(cas * 5 + e.z) * st);
    if (e.hrozi > 0) {
      const w = Math.min(1, e.hrozi * 4) * st;
      dej(0, -0.25 * w);
      dej(4, (-0.7 + 0.15 * Math.sin(cas * 14)) * w);
      dej(6, (-0.7 - 0.15 * Math.sin(cas * 14)) * w);
    }
  },
  // drak na zemi drží křídla napůl složená, ve vzduchu (e.y) mává
  drak(e, cas, f, b, st, dych) {
    const l = Math.min(1, e.y / 2),
      m = Math.sin(cas * 5.2);
    dej(10, -0.55 * Math.sin(f) * b * (1 - l) + 0.7 * l);
    dej(11, 0.55 * Math.sin(f) * b * (1 - l) + 0.7 * l);
    dej(12, (0.55 * Math.max(0, Math.cos(f)) * b) * (1 - l) + 0.5 * l);
    dej(13, (0.55 * Math.max(0, -Math.cos(f)) * b) * (1 - l) + 0.5 * l);
    dej(14, 0.03 * Math.abs(Math.cos(f)) * b);
    for (const [r, o] of [[4, 8], [6, 9]]) {
      dej(r, (0.42 + 0.05 * dych) * (1 - l) + 0.75 * m * l);
      dej(o, -0.55 * (1 - l) + 0.35 * Math.sin(cas * 5.2 - 0.9) * l);
    }
    dej(3, 0.1 * Math.sin(cas * 1.2) * st + 0.12 * b);
    dej(1, 0.14 * Math.sin(cas * 0.8) * st + 0.08 * Math.sin(f) * b);
    dej(0, 0.03 * dych);
    if (e.hrozi > 0) dej(3, -0.45 * Math.min(1, e.hrozi * 4) * st);
  },
  truhla(e) {
    dej(3, e.viko || 0); // víko se otevírá dozadu
  },
  strom(e, cas, f, b, st, dych) {
    dej(10, -0.3 * Math.sin(f) * b);
    dej(11, 0.3 * Math.sin(f) * b);
    dej(0, 0.12 * b + 0.04 * dych);
    dej(2, 0.09 * Math.sin(f) * b + 0.05 * Math.sin(cas * 0.9 + e.x) * st);
    dej(4, 0.15 * Math.sin(cas * 1.1 + e.z));
    dej(6, 0.15 * Math.sin(cas * 1.3 + e.x));
  }
};
// nohy a houpání člověka v běhu, na místě pokrčený postoj
function nohy(f, b, st, e, cas) {
  const s = Math.sin(f),
    c = Math.cos(f),
    pre = Math.sin(cas * 3 + e.x) * st;
  dej(10, -0.9 * s * b + 0.25 * st);
  dej(11, 0.9 * s * b - 0.35 * st);
  dej(12, (0.18 + 1.1 * Math.max(0, c)) * b + 0.2 * st);
  dej(13, (0.18 + 1.1 * Math.max(0, -c)) * b + 0.4 * st);
  dej(14, 0.07 * Math.abs(c) * b + (-0.05 + 0.01 * pre) * st);
  dej(1, 0.18 * s * b);
  dej(3, 0.07 * Math.sin(cas * 1.3 + e.z) - 0.1 * b);
}

let predtim = 0;
// spočítá pózu všem; volá se jednou za snímek před kreslením
export function pozy(nep, cas) {
  const dt = Math.max(0, Math.min(0.1, cas - predtim));
  predtim = cas;
  for (const e of nep) {
    const nova = !e.poza,
      P = e.poza || (e.poza = new Float32Array(POZA));
    postoj(e, cas);
    const utoci = e.utok >= 0 && e.druhUtoku;
    if (utoci) klice(e.druhUtoku.klice, e.utok, Math.min(hladce(0, 0.2, e.utok), 1 - hladce(0.82, 1, e.utok)));
    else if (e.dup >= 0) klice(DUPNUTI, e.sek / 0.62, hladce(0, 0.3, e.sek));
    if (e.leze > 0) {
      // skok z díry: ruce nahoru, nohy skrčené
      dej(4, -1.3);
      dej(6, e.typ === 1 ? -1.3 : -1.0);
      for (const i of [10, 11]) dej(i, -0.6);
      for (const i of [12, 13]) dej(i, 0.8);
    }
    if (e.stun > 0 && e.hp > 0) {
      dej(0, 0.15);
      dej(2, 0.2 * Math.sin(cas * 8 + e.x));
      dej(3, 0.35);
      dej(4, 0.3);
      dej(6, 0.3);
    }
    if (e.hit > 0) {
      const h = Math.min(1, e.hit / 0.15) * (e.T.boss || e.T.velky || e.T.mini ? 0.3 : 1) * (e.T.stat ? 0.04 : POSTOJE[e.T.postoj] ? 0.5 : 1);
      dej(0, -0.6 * h);
      dej(1, 0.6 * e.strana * h);
      dej(3, -0.4 * h);
    }
    if (e.pad > 0 && POSTOJE[e.T.postoj]) {
      // zvíře se svalí na bok, nohy povolí
      const q = e.pad;
      for (let j = 0; j < POZA; j++) C[j] *= 1 - q;
      if (!e.T.stat) for (const [i, u] of [[4, -0.4], [6, -0.7], [8, 0.6], [9, 0.8], [10, 0.4], [11, 0.7], [12, 0.5], [13, 0.8], [3, 0.3]]) dej(i, u * q * (e.T.kridla && i < 10 && i !== 3 ? -0.5 : 1));
    } else if (e.pad > 0) {
      // padá na záda: rozhodí ruce a pokrčí jednu nohu
      const q = e.pad;
      for (let j = 0; j < POZA; j++) C[j] *= 1 - q;
      dej(1, 0.35 * e.strana * q);
      dej(3, -0.3 * q);
      dej(4, -1.1 * q);
      dej(5, -0.9 * q);
      dej(6, -0.8 * q);
      dej(7, 0.9 * q);
      dej(e.strana > 0 ? 10 : 11, -0.7 * q);
      dej(e.strana > 0 ? 12 : 13, 1.0 * q);
    }
    const m = nova ? 1 : Math.min(1, dt * (utoci || e.hit > 0 ? 32 : 13));
    const o = C[OTOCKA] - P[OTOCKA];
    C[OTOCKA] = P[OTOCKA] + Math.atan2(Math.sin(o), Math.cos(o)); // nejkratší cestou
    for (let j = 0; j < POZA; j++) P[j] += (C[j] - P[j]) * m;
  }
}
