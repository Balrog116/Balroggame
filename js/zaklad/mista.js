/* Polohy míst na mapách – jediné místo pravdy pro mapu světa (Hrát), mapu Mlžných hor a strategickou mapu
   Středozem ve městě. Hodnota = [x, y, popisek?]; x a y jsou zlomky šířky a výšky obrázku mapy (0–1),
   popisek = strana štítku na mapě světa: 'r' vpravo (výchozí), 'l' vlevo, 'u' nad, 'd' pod.
   Úpravy z editoru (účet TEST, klávesa G na mapě) se ukládají do databáze (mapa_mista) a mají přednost. */
import { rpc } from '../ucet/supabase.js';
import { KRAJE } from '../mesto/kraje.js';

const P = (x, y, lp) => [x / 1920, y / 1080, lp]; // mapa Středozemě (obrazky/spolecne/mapa.jpg 3840 × 2160; souřadnice v prostoru 1920 × 1080)
const M = (x, y, lp) => [x / 1365, y / 768, lp]; // mapa Mlžných hor (1365 × 768)

export const MISTA0 = {
  // mapa světa
  mlzne_hory: P(1011, 270),
  fangorn: P(1076, 398),
  mithlond: P(548, 300, 'l'),
  angmar: P(891, 125),
  roklinka: P(906, 426, 'l'),
  erebor: P(1287, 225),
  zelezny_pas: P(976, 501),
  minas_tirith: P(1111, 691, 'l'),
  minas_morgul: P(1217, 631),
  barad_dur: P(1492, 671),
  cirith_ungol: P(1302, 576, 'u'),
  stary_hvozd: P(720, 315, 'd'),
  // jen strategická mapa Středozem: tvoje město
  khazad: P(986, 400),
  // mapa Mlžných hor
  lvl_khazad: M(300, 250),
  mesto_khazad: M(690, 360),
  lvl_moria: M(1000, 390),
  lvl_hlubiny: M(640, 610)
};
export const MISTA = {}; // úpravy z databáze / editoru

export const misto = id => MISTA[id] || MISTA0[id] || [0.5, 0.5];

const platne = v =>
  Array.isArray(v) &&
  v.length >= 2 &&
  v.length <= 3 &&
  v.slice(0, 2).every(n => typeof n === 'number' && n >= 0 && n <= 1) &&
  (v[2] == null || ['l', 'r', 'u', 'd'].includes(v[2]));

export async function nactiMista() {
  try {
    const r = await rpc('nacti_mista', {});
    if (r && typeof r === 'object' && !Array.isArray(r))
      for (const [k, v] of Object.entries(r)) if (MISTA0[k] && platne(v)) MISTA[k] = v;
  } catch (e) {
    // bez sítě zůstanou výchozí polohy
  }
}
/* Hranice říší: výchozí obrysy v js/mesto/kraje.js, úpravy z editoru (režim Hranice) v databázi (mapa_mista.kraje).
   Body jsou v pixelech mapy 1920 × 1080; sousední říše sdílejí stejné body. */
export const KRAJE_UPR = {};
export const obrys = id => KRAJE_UPR[id] || (KRAJE[id] && KRAJE[id].body) || [];
export async function nactiKraje() {
  try {
    const r = await rpc('nacti_kraje', {});
    if (r && typeof r === 'object' && !Array.isArray(r))
      for (const [k, v] of Object.entries(r))
        if (
          KRAJE[k] &&
          Array.isArray(v) &&
          v.length >= 3 &&
          v.every(b => Array.isArray(b) && b.length === 2 && b.every(n => typeof n === 'number'))
        )
          KRAJE_UPR[k] = v;
  } catch (e) {
    // bez sítě zůstanou výchozí hranice
  }
}
nactiMista();
nactiKraje();
