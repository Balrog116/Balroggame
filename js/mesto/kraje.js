/* Kraje a města Středozemě na mapě světa (obrazky/spolecne/mapa.jpg, 1920×1080).
   Obrysy, popisy a města jsou jen pro zobrazení; síla obrany, zásoby a výsledek bitvy počítá server
   (mesto_kraje v supabase/mesto.sql). Úprava obrysu = změnit body [x, y] v pixelech mapy. */

export const KRAJE = {
  lindon: {
    popis: 'Poslední elfí říše na západě. Silná obrana, vzácné poklady.',
    stit: [520, 330],
    body: [
      [430, 210],
      [600, 190],
      [615, 300],
      [600, 440],
      [560, 470],
      [500, 430],
      [440, 340]
    ]
  },
  arnor: {
    popis: 'Trosky severního království. Železo a kámen ze zbořených pevností.',
    stit: [720, 160],
    body: [
      [600, 110],
      [780, 90],
      [860, 150],
      [845, 215],
      [760, 265],
      [720, 225],
      [600, 225],
      [600, 190]
    ]
  },
  kraj: {
    popis: 'Úrodný kraj hobitů. Skoro žádná obrana, ale ani velké bohatství.',
    stit: [680, 290],
    body: [
      [600, 225],
      [720, 225],
      [760, 265],
      [745, 345],
      [640, 360],
      [612, 300]
    ]
  },
  angmar: {
    popis: 'Sídlo starého zla. Železo z rozvalin a zbytky temné moci.',
    stit: [900, 130],
    body: [
      [780, 90],
      [880, 55],
      [985, 85],
      [990, 175],
      [905, 190],
      [860, 150]
    ]
  },
  eriador: {
    popis: 'Hůrka, Větrov a pusté kraje Eriadoru. Hraničáři jsou ostražití.',
    stit: [860, 300],
    body: [
      [760, 265],
      [845, 215],
      [905, 190],
      [990, 175],
      [990, 300],
      [955, 380],
      [880, 395],
      [800, 380],
      [745, 345]
    ]
  },
  dunland: {
    popis: 'Kopce Dunlanďanů. Divoké kmeny, dřevo a hlína.',
    stit: [830, 470],
    body: [
      [690, 385],
      [800, 380],
      [880, 395],
      [955, 420],
      [950, 500],
      [870, 540],
      [760, 560],
      [700, 500]
    ]
  },
  lorien: {
    popis: 'Zlatý les Galadriel. Elfové jsou mocní, ale jejich poklady vzácné.',
    stit: [1055, 440],
    body: [
      [1010, 395],
      [1100, 385],
      [1120, 470],
      [1050, 500],
      [995, 470]
    ]
  },
  rohan: {
    popis: 'Pláně Rohirů. Jezdci jsou rychlí a statečně brání své zlato.',
    stit: [1010, 555],
    body: [
      [880, 540],
      [950, 500],
      [995, 470],
      [1050, 500],
      [1120, 500],
      [1140, 580],
      [1060, 610],
      [950, 610],
      [880, 600]
    ]
  },
  belfalas: {
    popis: 'Pobřeží Belfalasu. Bohaté přístavy a kamenolomy.',
    stit: [860, 680],
    body: [
      [740, 600],
      [880, 600],
      [950, 610],
      [960, 700],
      [1020, 790],
      [960, 830],
      [900, 760],
      [800, 705],
      [700, 680]
    ]
  },
  gondor: {
    popis: 'Nejsilnější říše lidí. Obrovské bohatství – jen pro velkou armádu.',
    stit: [1080, 690],
    body: [
      [950, 610],
      [1060, 610],
      [1140, 580],
      [1195, 615],
      [1195, 760],
      [1120, 800],
      [1020, 790],
      [960, 700]
    ]
  },
  ithilien: {
    popis: 'Lesy Ithilienu. Gondorští hraničáři střeží úrodnou zem.',
    stit: [1228, 700],
    body: [
      [1195, 615],
      [1250, 590],
      [1265, 800],
      [1180, 810],
      [1195, 760]
    ]
  },
  hnede: {
    popis: 'Pusté pláně za Anduinou. Pár tábořišť, hlína a železo z rozvalin.',
    stit: [1230, 505],
    body: [
      [1120, 470],
      [1200, 440],
      [1300, 420],
      [1300, 480],
      [1390, 555],
      [1250, 580],
      [1195, 615],
      [1140, 580],
      [1120, 500]
    ]
  },
  hvozd: {
    popis: 'Hvozd plný pavouků a lesních elfů. Nekonečné zásoby dřeva.',
    stit: [1200, 300],
    body: [
      [1100, 150],
      [1280, 160],
      [1320, 300],
      [1300, 420],
      [1200, 440],
      [1110, 400],
      [1080, 250]
    ]
  },
  erebor: {
    popis: 'Osamělá hora a Dol. Dračí poklad – zlato, drahokamy, mithril.',
    stit: [1350, 200],
    body: [
      [1280, 100],
      [1410, 110],
      [1425, 250],
      [1330, 300],
      [1280, 160]
    ]
  },
  zelezne: {
    popis: 'Železné hory trpaslíků. Nejvíc železa ve Středozemi – i trocha mithrilu.',
    stit: [1570, 205],
    body: [
      [1425, 140],
      [1720, 150],
      [1700, 255],
      [1450, 262],
      [1425, 250]
    ]
  },
  rhun: {
    popis: 'Východní národy Rhûnu. Zlato a železo z obchodních cest.',
    stit: [1600, 420],
    body: [
      [1330, 300],
      [1425, 250],
      [1450, 262],
      [1700, 255],
      [1880, 280],
      [1880, 560],
      [1700, 565],
      [1390, 555],
      [1300, 480],
      [1300, 420]
    ]
  },
  harad: {
    popis: 'Žhavý jih. Bohaté zlato a drahokamy, ale dlouhá cesta.',
    stit: [1260, 920],
    body: [
      [1020, 790],
      [1120, 800],
      [1265, 800],
      [1500, 820],
      [1500, 1000],
      [1300, 1040],
      [1100, 1040],
      [1040, 900]
    ]
  },
  khand: {
    popis: 'Vozatajové z Khandu. Zlato a drahokamy, daleko na jihovýchodě.',
    stit: [1690, 870],
    body: [
      [1500, 780],
      [1880, 700],
      [1880, 1000],
      [1500, 1000]
    ]
  },
  anduin: {
    popis: 'Údolí Velké řeky – osady Beorningů a dřevo z lesů.',
    stit: [1040, 230],
    body: [
      [985, 85],
      [1100, 100],
      [1100, 150],
      [1080, 250],
      [1110, 395],
      [1010, 395],
      [990, 300],
      [990, 175]
    ]
  }
};

/* Města – každé hlídá boss; zaútočit může jen hráč s Balrogem (souboje se připravují).
   Dobyté město půjde stavět a jeho body se přičtou do žebříčku Stíny Středozemě. */
export const MESTA = [
  { id: 'mithlond', nazev: 'Šedé přístavy', x: 548, y: 300, kraj: 'lindon' },
  { id: 'annuminas', nazev: 'Annúminas', x: 712, y: 195, kraj: 'arnor' },
  { id: 'roklinka', nazev: 'Roklinka', x: 905, y: 300, kraj: 'eriador' },
  { id: 'caras', nazev: 'Caras Galadhon', x: 1065, y: 450, kraj: 'lorien' },
  { id: 'edoras', nazev: 'Edoras', x: 985, y: 560, kraj: 'rohan' },
  { id: 'helmuv', nazev: 'Helmův žleb', x: 935, y: 545, kraj: 'rohan' },
  { id: 'minas_tirith', nazev: 'Minas Tirith', x: 1168, y: 650, kraj: 'gondor' },
  { id: 'dol_amroth', nazev: 'Dol Amroth', x: 940, y: 760, kraj: 'belfalas' },
  { id: 'erebor_m', nazev: 'Erebor', x: 1275, y: 225, kraj: 'erebor' },
  { id: 'umbar', nazev: 'Umbar', x: 1080, y: 1035, kraj: 'harad' }
];
