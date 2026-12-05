/* Říše (kraje) a hlavní města Středozemě na mapě světa (obrazky/spolecne/mapa.jpg, 1920×1080).
   Obrysy, popisy a města jsou jen pro zobrazení; síla obrany, zásoby a výsledek bitvy počítá server
   (mesto_kraje v supabase/mesto.sql). Úprava obrysu = změnit body [x, y] v pixelech mapy.
   Sousední říše sdílejí body hranic (bez mezer) – při úpravě posuň bod ve všech říších, kde je. */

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
      [670, 460],
      [655, 425],
      [610, 385],
      [578, 330],
      [568, 255],
      [580, 180],
      [605, 120]
    ]
  },
  arnor: {
    popis: 'Trosky severního království a temný Angmar. Železo a kámen ze zbořených pevností.',
    stit: [790, 170],
    body: [
      [615, 72],
      [690, 55],
      [760, 40],
      [830, 65],
      [900, 60],
      [985, 70],
      [990, 170],
      [995, 250],
      [975, 330],
      [955, 400],
      [900, 370],
      [830, 335],
      [750, 300],
      [680, 265],
      [568, 255],
      [580, 180],
      [605, 120]
    ]
  },
  eriador: {
    popis: 'Kraj hobitů, Hůrka a pusté kraje až po Dunland. Slabá obrana – ideální na první výpravy.',
    stit: [780, 450],
    body: [
      [568, 255],
      [680, 265],
      [750, 300],
      [830, 335],
      [900, 370],
      [955, 400],
      [945, 470],
      [960, 495],
      [930, 545],
      [900, 575],
      [840, 592],
      [800, 605],
      [765, 640],
      [760, 575],
      [730, 530],
      [690, 470],
      [670, 460],
      [655, 425],
      [610, 385],
      [578, 330]
    ]
  },
  mlzne: {
    popis:
      'Tvoje hory. Divoké skřetí kmeny z Gundabadu a Skřetího města se Balrogovi ještě nepoddaly – železo, hlína, drahokamy.',
    stit: [1012, 215],
    body: [
      [985, 70],
      [1040, 70],
      [1035, 170],
      [1040, 260],
      [1045, 350],
      [1020, 420],
      [985, 470],
      [960, 495],
      [945, 470],
      [955, 400],
      [975, 330],
      [995, 250],
      [990, 170]
    ]
  },
  rhovanion: {
    popis: 'Temný hvozd, Osamělá hora a Hnědé pláně. Nekonečné zásoby dřeva.',
    stit: [1260, 320],
    body: [
      [1040, 70],
      [1240, 145],
      [1390, 170],
      [1425, 250],
      [1440, 330],
      [1510, 390],
      [1555, 470],
      [1500, 562],
      [1380, 552],
      [1262, 540],
      [1210, 500],
      [1120, 435],
      [1020, 420],
      [1045, 350],
      [1040, 260],
      [1035, 170]
    ]
  },
  rohan: {
    popis: 'Pláně Rohirů. Jezdci jsou rychlí a statečně brání své zlato.',
    stit: [1110, 585],
    body: [
      [960, 495],
      [985, 470],
      [1020, 420],
      [1120, 435],
      [1210, 500],
      [1262, 540],
      [1250, 585],
      [1205, 615],
      [1100, 636],
      [1000, 602],
      [935, 570],
      [900, 575],
      [930, 545]
    ]
  },
  gondor: {
    popis: 'Nejsilnější říše lidí. Obrovské bohatství – jen pro velkou armádu.',
    stit: [990, 700],
    body: [
      [900, 575],
      [935, 570],
      [1000, 602],
      [1100, 636],
      [1205, 615],
      [1178, 690],
      [1135, 752],
      [1050, 762],
      [960, 742],
      [905, 690],
      [820, 692],
      [780, 662],
      [765, 640],
      [800, 605],
      [840, 592]
    ]
  },
  ithilien: {
    popis: 'Lesy Ithilienu na hranici Mordoru. Gondorští hraničáři střeží úrodnou zem.',
    stit: [1218, 730],
    body: [
      [1205, 615],
      [1250, 585],
      [1262, 540],
      [1268, 620],
      [1265, 700],
      [1262, 770],
      [1195, 770],
      [1135, 752],
      [1178, 690]
    ]
  },
  mordor: {
    popis: 'Říše Saurona. Železo z kovářských dílen a temná moc – i pro Balroga nebezpečné.',
    stit: [1460, 700],
    body: [
      [1262, 540],
      [1380, 552],
      [1500, 562],
      [1645, 580],
      [1645, 780],
      [1480, 810],
      [1300, 812],
      [1262, 770],
      [1265, 700],
      [1268, 620]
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
