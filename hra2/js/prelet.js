/* Přílet: při prvním vstupu do nového místa kamera krátce ukáže, co je na něm k vidění (město, věž, trůn, most), a pak skončí za Balrogem.
   Záběr = [odkud oko, kam kouká, kam oko dojede, kam bude koukat, s]; souřadnice jsou z mapy místa (3d/mista/mapy.py).
   Svět mezitím stojí; přeskočí se klávesou, ťuknutím nebo tlačítkem ovladače. Ve VR se nepouští (cizí pohyb kamery dělá nevolno). */
import { P } from './postava.js';
const ZABERY = {
  mesto: [
    [[0, 11, 6], [0, 6, 69], [0, 5, 26], [0, 9, 69], 3.4],
    [[44, 8, 8], [66, 3, 30], [48, 5, 16], [66, 3, 28], 2.4],
    [[0, 4, 14], [0, 5, -20], [0, 7, 9], [0, 8, -20], 2.6]
  ],
  temny_hvozd: [
    [[6, 3, 6], [-8, 9, 40], [2, 5, 16], [-6, 11, 46], 2.8],
    [[-22, 9, 222], [0, 4, 262], [-10, 6, 226], [0, 3, 262], 2.8]
  ],
  hora_osudu: [
    [[-26, 6, -26], [-6, 22, 60], [-22, 12, -14], [-8, 30, 80], 3]
  ],
  most: [
    [[5, 2.6, 3], [0, 5.2, -8], [1, 4.2, 4.5], [0, 5.4, -8], 2.6],
    [[-31, 9, 224], [4, -2, 252], [-20, 6, 226], [3, 1, 256], 3]
  ],
  angmar: [
    [[-14, 7, 150], [-20, 46, 400], [-20, 16, 178], [-20, 48, 400], 3.2],
    [[39, 3.4, 111], [46, 2.6, 122], [41, 2.8, 114], [45, 2.4, 121], 2.6]
  ],
  roklinka: [
    [[74, 6, 128], [70, 14, 200], [76, 13, 140], [68, 20, 214], 3.2],
    [[-36, 5, 154], [-51, 1.5, 164], [-41, 3.4, 157], [-51, 1.8, 165], 2.6]
  ],
  zelezny_pas: [
    [[70, 9, 62], [86, -1, 92], [84, 13, 60], [84, 0, 96], 2.6],
    [[10, 4, 252], [12, 26, 306], [12, 12, 262], [12, 36, 306], 3.2]
  ],
  fangorn: [
    [[12, 3, 150], [23, 6, 160], [14, 5, 154], [23, 8.5, 160], 3],
    [[2, 7, 226], [0, 5, 262], [5, 5, 232], [0, 4, 262], 2.6]
  ],
  erebor: [
    [[0, 3, 62], [0, 7, 98], [0, 7, 76], [0, 11, 98], 2.6],
    [[-34, 16, 276], [6, 2, 314], [-20, 12, 280], [4, 4, 316], 3.2]
  ],
  cirith_ungol: [
    [[4, 2.6, 0], [-12, 10, 16], [6, 4, 8], [-12, 15, 16], 2.6],
    [[98, 7, 190], [82, 24, 128], [95, 4, 184], [80, 34, 128], 3.2]
  ],
  minas_morgul: [
    [[8, 7, 92], [0, 40, 440], [0, 24, 134], [0, 66, 440], 4],
    [[0, 4, 304], [0, 18, 358], [0, 9, 318], [0, 32, 358], 3]
  ],
  minas_tirith: [
    [[-6, 4, 0], [-8, 40, 480], [-4, 18, 26], [-8, 60, 480], 3.4],
    [[24, 6, 49], [9.5, 3.6, 38], [17, 3.6, 50], [9.5, 4.4, 40], 2.6]
  ],
  mordor: [
    [[-4, 4, 6], [0, 18, 53], [0, 12, 14], [0, 24, 56], 2.8],
    [[6, 5, 226], [0, 30, 414], [0, 16, 244], [0, 62, 414], 3.4]
  ]
};
const videno = new Set(); // každé místo jen jednou za spuštění

export function zacniPrelet(id) {
  if (!ZABERY[id] || videno.has(id) || (id === 'mesto' && P.vyuka)) return null;
  videno.add(id);
  return { Z: ZABERY[id], i: 0, t: 0, oko: [0, 0, 0], cil: [0, 0, 0], tma: 1 };
}
// posune přílet; false = skončil. Mezi záběry obraz krátce ztmavne (tma 0–1)
export function preletKrok(p, dt) {
  p.t += dt;
  if (p.t >= p.Z[p.i][4]) {
    p.t = 0;
    if (++p.i >= p.Z.length) return false;
  }
  const [a, b, c, d, T] = p.Z[p.i],
    u = p.t / T,
    s = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
  for (let i = 0; i < 3; i++) {
    p.oko[i] = a[i] + (c[i] - a[i]) * s;
    p.cil[i] = b[i] + (d[i] - b[i]) * s;
  }
  p.tma = Math.max(0, 1 - p.t / 0.35, 1 - (T - p.t) / 0.3);
  return true;
}
