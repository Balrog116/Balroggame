/* Říše (kraje) a hlavní města Středozemě na mapě světa (obrazky/spolecne/mapa.jpg, 1920×1080).
   Obrysy, popisy a města jsou jen pro zobrazení; síla obrany, zásoby a výsledek bitvy počítá server
   (mesto_kraje v supabase/mesto.sql). Úprava obrysu = změnit body [x, y] v pixelech mapy. */

export const KRAJE = {
  lindon: {
    popis: 'Poslední elfí říše na západě za Modrými horami. Silná obrana, vzácné poklady.',
    stit: [500, 235],
    body: [
      [615, 72],
      [560, 78],
      [495, 120],
      [452, 190],
      [438, 270],
      [450, 350],
      [490, 415],
      [550, 452],
      [620, 465],
      [668, 458],
      [650, 420],
      [605, 385],
      [575, 330],
      [565, 255],
      [578, 180],
      [605, 120]
    ]
  },
  arnor: {
    popis: 'Trosky severního království a temný Angmar. Železo a kámen ze zbořených pevností.',
    stit: [800, 190],
    body: [
      [600, 150],
      [680, 150],
      [690, 60],
      [760, 40],
      [830, 70],
      [900, 110],
      [960, 160],
      [995, 230],
      [990, 310],
      [965, 390],
      [900, 370],
      [830, 335],
      [750, 300],
      [680, 265],
      [600, 262],
      [592, 200]
    ]
  },
  eriador: {
    popis: 'Kraj hobitů, Hůrka a pusté kraje až po Dunland. Slabá obrana – ideální na první výpravy.',
    stit: [800, 450],
    body: [
      [600, 275],
      [680, 268],
      [750, 305],
      [830, 345],
      [900, 380],
      [942, 410],
      [945, 470],
      [890, 530],
      [820, 590],
      [765, 640],
      [760, 575],
      [730, 530],
      [690, 470],
      [660, 430],
      [625, 370]
    ]
  },
  rhovanion: {
    popis: 'Temný hvozd, Osamělá hora a Hnědé pláně. Nekonečné zásoby dřeva.',
    stit: [1260, 320],
    body: [
      [1000, 140],
      [1240, 150],
      [1390, 170],
      [1425, 250],
      [1440, 330],
      [1510, 390],
      [1555, 470],
      [1500, 560],
      [1380, 550],
      [1280, 535],
      [1210, 500],
      [1120, 430],
      [1045, 355],
      [1025, 250]
    ]
  },
  rohan: {
    popis: 'Pláně Rohirů. Jezdci jsou rychlí a statečně brání své zlato.',
    stit: [1120, 590],
    body: [
      [1040, 350],
      [1120, 430],
      [1210, 500],
      [1262, 535],
      [1250, 585],
      [1200, 625],
      [1100, 635],
      [1000, 600],
      [932, 545],
      [950, 465],
      [1000, 400]
    ]
  },
  gondor: {
    popis: 'Nejsilnější říše lidí. Obrovské bohatství – jen pro velkou armádu.',
    stit: [990, 700],
    body: [
      [805, 600],
      [940, 565],
      [1000, 605],
      [1100, 637],
      [1195, 625],
      [1175, 700],
      [1135, 750],
      [1050, 762],
      [960, 742],
      [905, 690],
      [820, 692],
      [798, 645]
    ]
  },
  ithilien: {
    popis: 'Lesy Ithilienu na hranici Mordoru. Gondorští hraničáři střeží úrodnou zem.',
    stit: [1212, 735],
    body: [
      [1205, 605],
      [1245, 570],
      [1258, 650],
      [1250, 745],
      [1195, 765],
      [1135, 752],
      [1178, 690]
    ]
  },
  mordor: {
    popis: 'Říše Saurona. Železo z kovářských dílen a temná moc – i pro Balroga nebezpečné.',
    stit: [1460, 700],
    body: [
      [1270, 565],
      [1430, 570],
      [1645, 580],
      [1645, 780],
      [1480, 810],
      [1300, 812],
      [1268, 700]
    ]
  }
};

/* Hlavní města – každá říše má jedno, hlídá ho boss; zaútočit může jen hráč s Balrogem (souboje se připravují).
   Dobyté město půjde stavět a jeho body se přičtou do žebříčku Stíny Středozemě. Obrázek: obrazky/mesto/mesta/<id>.webp */
export const MESTA = [
  {
    id: 'mithlond',
    nazev: 'Šedé přístavy',
    x: 548,
    y: 300,
    kraj: 'lindon',
    popis: 'Přístav elfů, odkud lodě odplouvají na Západ.'
  },
  {
    id: 'angmar',
    nazev: 'Angmar',
    x: 890,
    y: 125,
    kraj: 'arnor',
    popis: 'Pevnost Čarodějného krále v ledových horách severu.'
  },
  {
    id: 'roklinka',
    nazev: 'Roklinka',
    x: 905,
    y: 425,
    kraj: 'eriador',
    popis: 'Skryté údolí Elronda mezi vodopády.'
  },
  {
    id: 'erebor',
    nazev: 'Erebor',
    x: 1275,
    y: 225,
    kraj: 'rhovanion',
    popis: 'Trpasličí království v Osamělé hoře.'
  },
  {
    id: 'zelezny_pas',
    nazev: 'Železný pas',
    x: 975,
    y: 500,
    kraj: 'rohan',
    popis: 'Sarumanova pevnost s věží Orthanc.'
  },
  {
    id: 'minas_tirith',
    nazev: 'Minas Tirith',
    x: 1135,
    y: 660,
    kraj: 'gondor',
    popis: 'Bílé město Gondoru, strážce Západu.'
  },
  {
    id: 'minas_morgul',
    nazev: 'Minas Morgul',
    x: 1232,
    y: 612,
    kraj: 'ithilien',
    popis: 'Město přízraků v údolí Morgul.'
  },
  {
    id: 'barad_dur',
    nazev: 'Barad-dûr',
    x: 1440,
    y: 615,
    kraj: 'mordor',
    popis: 'Temná věž Saurona v srdci Mordoru.'
  }
];
