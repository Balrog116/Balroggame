/* Sjednocená cílová obrazovka všech levelů: Skóre, Rekord, Tokeny a Drop.
   rekord(klic, skore) – nejlepší skóre v tomto prohlížeči pro daný level (aktualizuje se při dohrání). */
const pamet = {};
export function rekord(klic, skore) {
  let b = pamet[klic];
  if (b == null) {
    try {
      b = +localStorage.getItem('balrog_rekord_' + klic) || 0;
    } catch (e) {
      b = 0;
    }
  }
  const s = Math.round(skore) || 0;
  if (s > b) {
    b = s;
    try {
      localStorage.setItem('balrog_rekord_' + klic, String(b));
    } catch (e) {
      /* bez úložiště rekord jen nevydrží do příště */
    }
  }
  pamet[klic] = b;
  return b;
}
