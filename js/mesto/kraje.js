/* Říše (kraje) a hlavní města Středozemě na mapě světa (obrazky/spolecne/mapa.jpg 3840 × 2160; souřadnice v prostoru 1920 × 1080).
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
      [437, 270],
      [450, 350],
      [490, 415],
      [550, 453],
      [620, 466],
      [670, 461],
      [655, 426],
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
      [760, 39],
      [831, 65],
      [901, 60],
      [986, 70],
      [991, 170],
      [996, 250],
      [976, 330],
      [956, 400],
      [901, 370],
      [831, 335],
      [750, 300],
      [680, 265],
      [568, 255],
      [580, 180],
      [605, 120]
    ]
  },
  eriador: {
    popis: 'Kraj hobitů, Hůrka a pusté kraje až po Dunland. Slabá obrana – ideální na první výpravy.',
    stit: [780, 451],
    body: [
      [568, 255],
      [680, 265],
      [750, 300],
      [831, 335],
      [901, 370],
      [956, 400],
      [946, 471],
      [961, 496],
      [931, 546],
      [901, 576],
      [841, 593],
      [800, 606],
      [765, 641],
      [760, 576],
      [730, 531],
      [690, 471],
      [670, 461],
      [655, 426],
      [610, 385],
      [578, 330]
    ]
  },
  mlzne: {
    popis:
      'Tvoje hory. Divoké skřetí kmeny z Gundabadu a Skřetího města se Balrogovi ještě nepoddaly – železo, hlína, drahokamy.',
    stit: [1013, 215],
    body: [
      [986, 70],
      [1041, 70],
      [1036, 170],
      [1041, 260],
      [1046, 350],
      [1021, 420],
      [986, 471],
      [961, 496],
      [946, 471],
      [956, 400],
      [976, 330],
      [996, 250],
      [991, 170]
    ]
  },
  rhovanion: {
    popis: 'Temný hvozd, Osamělá hora a Hnědé pláně. Nekonečné zásoby dřeva.',
    stit: [1262, 320],
    body: [
      [1041, 70],
      [1242, 145],
      [1392, 170],
      [1427, 250],
      [1442, 330],
      [1512, 390],
      [1557, 471],
      [1502, 563],
      [1382, 553],
      [1264, 541],
      [1212, 501],
      [1121, 436],
      [1021, 420],
      [1046, 350],
      [1041, 260],
      [1036, 170]
    ]
  },
  rohan: {
    popis: 'Pláně Rohirů. Jezdci jsou rychlí a statečně brání své zlato.',
    stit: [1111, 586],
    body: [
      [961, 496],
      [986, 471],
      [1021, 420],
      [1121, 436],
      [1212, 501],
      [1264, 541],
      [1252, 586],
      [1207, 616],
      [1101, 637],
      [1001, 603],
      [936, 571],
      [901, 576],
      [931, 546]
    ]
  },
  gondor: {
    popis: 'Nejsilnější říše lidí. Obrovské bohatství – jen pro velkou armádu.',
    stit: [991, 701],
    body: [
      [901, 576],
      [936, 571],
      [1001, 603],
      [1101, 637],
      [1207, 616],
      [1179, 691],
      [1136, 753],
      [1051, 763],
      [961, 743],
      [906, 691],
      [820, 693],
      [780, 663],
      [765, 641],
      [800, 606],
      [841, 593]
    ]
  },
  ithilien: {
    popis: 'Lesy Ithilienu na hranici Mordoru. Gondorští hraničáři střeží úrodnou zem.',
    stit: [1220, 731],
    body: [
      [1207, 616],
      [1252, 586],
      [1264, 541],
      [1270, 621],
      [1267, 701],
      [1264, 771],
      [1196, 771],
      [1136, 753],
      [1179, 691]
    ]
  },
  mordor: {
    popis: 'Říše Saurona. Železo z kovářských dílen a temná moc – i pro Balroga nebezpečné.',
    stit: [1462, 701],
    body: [
      [1264, 541],
      [1382, 553],
      [1502, 563],
      [1648, 581],
      [1648, 781],
      [1482, 812],
      [1302, 814],
      [1264, 771],
      [1267, 701],
      [1270, 621]
    ]
  }
};

/* Hlavní města – každá říše má jedno, hlídá ho boss; zaútočit může jen hráč s Balrogem (souboje se připravují).
   Dobyté město půjde stavět a jeho body se přičtou do žebříčku Stíny Středozemě. Obrázek: obrazky/mesto/mesta/<id>.webp.
   Poloha na mapě je v js/zaklad/mista.js (stejná pro mapu světa i Středozem). */
export const MESTA = [
  {
    id: 'mithlond',
    nazev: 'Šedé přístavy',
    kraj: 'lindon',
    popis: 'Přístav elfů, odkud lodě odplouvají na Západ.'
  },
  {
    id: 'angmar',
    nazev: 'Angmar',
    kraj: 'arnor',
    popis: 'Pevnost Čarodějného krále v ledových horách severu.'
  },
  {
    id: 'roklinka',
    nazev: 'Roklinka',
    kraj: 'eriador',
    popis: 'Skryté údolí Elronda mezi vodopády.'
  },
  {
    id: 'erebor',
    nazev: 'Erebor',
    kraj: 'rhovanion',
    popis: 'Trpasličí království v Osamělé hoře.'
  },
  {
    id: 'zelezny_pas',
    nazev: 'Železný pas',
    kraj: 'rohan',
    popis: 'Sarumanova pevnost s věží Orthanc.'
  },
  {
    id: 'minas_tirith',
    nazev: 'Minas Tirith',
    kraj: 'gondor',
    popis: 'Bílé město Gondoru, strážce Západu.'
  },
  {
    id: 'minas_morgul',
    nazev: 'Minas Morgul',
    kraj: 'ithilien',
    popis: 'Město přízraků v údolí Morgul.'
  },
  {
    id: 'barad_dur',
    nazev: 'Barad-dûr',
    kraj: 'mordor',
    popis: 'Temná věž Saurona v srdci Mordoru.'
  }
];
