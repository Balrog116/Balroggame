/* Výchozí písmo celé hry: tučné Georgia, uprostřed oranžový ohnivý přechod, okolo černý obrys a jemná záře
   (jako nápisy v Khazad-dûmu a jméno hráče v menu). Bez importů – používá ho i Erebor se svým plátnem. */
const LEHKE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; // telefon: bez záře (rychlost)
export function ohnivyText(c, s, x, y, size, al) {
  if (s === '' || s == null) return;
  s = String(s);
  c.save();
  c.font = 'bold ' + size + 'px Georgia,serif';
  c.textAlign = al || 'center';
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size * 0.17);
  c.strokeStyle = '#120400';
  if (!LEHKE) {
    c.shadowColor = 'rgba(255,90,0,.75)';
    c.shadowBlur = size * 0.3;
  }
  c.strokeText(s, x, y);
  c.shadowBlur = 0;
  c.shadowColor = 'transparent';
  const g = c.createLinearGradient(0, y - size * 0.85, 0, y + size * 0.1);
  g.addColorStop(0, '#ffe98a');
  g.addColorStop(0.45, '#ff9a1a');
  g.addColorStop(1, '#e0400a');
  c.fillStyle = g;
  c.fillText(s, x, y);
  c.restore();
}
// náhrada c.fillText: velikost písma a zarovnání vezme z nastavení plátna
export function ohFill(c, s, x, y) {
  const m = /(\d+(?:\.\d+)?)px/.exec(c.font);
  ohnivyText(c, s, x, y, m ? +m[1] : 16, c.textAlign);
}
