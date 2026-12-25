/* Systémové „Zpět“ (gesto / tlačítko na Androidu, tlačítko prohlížeče): místo odchodu ze stránky zavře okno nebo
   vrátí o úroveň – stejně jako Esc. Mimo kořenové menu drží v historii jeden záznam (pushState); po „Zpět“ pošle
   Esc a záznam se při dalším snímku vrátí. Ve hře „Zpět“ jen zapauzuje (z pauzy už neodchází – na to je tlačítko). */
import { S } from './stav.js';
import { EX } from '../khazad/svet.js';
import { LOC } from './hraci.js';
import { NET } from '../sit/sit.js';
import { LB } from '../sit/seznam-her.js';

const H = typeof window.history !== 'undefined' && window.history.pushState ? window.history : null;
let zaznam = false;
const vKoreni = () =>
  S.state === 'title' &&
  !S.menuSub &&
  !S.ereborOpen &&
  !S.mestoOpen &&
  !S.ukolyOpen &&
  !EX.on &&
  !LOC.stage &&
  !NET.stage &&
  !LB.open &&
  !S.nickOpen &&
  !(S.boardOpen || S.helpOpen || S.setOpen || S.invOpen || S.shopOpen || S.skinOpen || S.mapOpen || S.lvlOpen);
function esc() {
  for (const typ of ['keydown', 'keyup'])
    document.dispatchEvent(new window.KeyboardEvent(typ, { code: 'Escape', key: 'Escape', bubbles: true }));
}
function zpet() {
  zaznam = false;
  if (vKoreni()) return;
  if (S.nickOpen) {
    const x = document.getElementById('nickx');
    if (x) x.click();
    return;
  }
  if (S.ereborOpen) {
    if (S.ereborZpet) S.ereborZpet(); // akční level: pauza (po konci kola odchod na mapu)
    return;
  }
  if (S.paused) return; // z pauzy ne – odchod jen tlačítkem v pauze
  esc();
}
if (H) addEventListener('popstate', zpet);
// volá hlavní smyčka každý snímek
export function zpetTik() {
  if (!H || zaznam || vKoreni()) return;
  zaznam = true;
  try {
    H.pushState({ balrog: 1 }, '');
  } catch (e) {
    zaznam = false;
  }
}
