/* Výchozí písmo celé hry: tučné Georgia, uprostřed oranžový ohnivý přechod, okolo černý obrys a jemná záře
   (jako nápisy v Khazad-dûmu a jméno hráče v menu). Bez importů – používá ho i Erebor se svým plátnem. */
const BEZ_TEXTU = typeof location !== 'undefined' && /[?&]diag=[^&]*text/.test(location.search); // diagnostika výkonu
const LEHKE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; // telefon: bez záře (rychlost)
export function ohnivyText(c, s, x, y, size, al) {
  if (s === '' || s == null || BEZ_TEXTU) return;
  s = String(s);
  // nápis se vykreslí jednou do obrázku (v rozlišení plátna) a pak se jen kopíruje: kreslení písma s obrysem
  // a přechodem je v Safari na iPhonu velmi drahé (Inventář 13 → 35 snímků/s jen bez textu)
  const M = c.getTransform(),
    k = Math.max(0.25, Math.ceil(Math.hypot(M.a, M.b) * 4) / 4),
    sp = sprite(s, size, al || 'center', k);
  c.drawImage(sp.c, x - sp.ax, y - sp.ay, sp.w, sp.h);
}
const TC = new Map();
let MER = null;
function sprite(s, size, al, k) {
  const klic = s + '\u0001' + size + '\u0001' + al + '\u0001' + k;
  let sp = TC.get(klic);
  if (sp) return sp;
  if (TC.size > 600) TC.clear();
  const font = 'bold ' + size + 'px Georgia,serif',
    lw = Math.max(2, size * 0.17);
  if (!MER) MER = document.createElement('canvas').getContext('2d');
  MER.font = font;
  const tw = MER.measureText(s).width,
    pad = lw + (LEHKE ? 2 : size * 0.6), // obrys + záře (shadowBlur)
    nad = size * 1.2 + pad, // háčky nad velkými písmeny
    w = tw + 2 * pad,
    h = nad + size * 0.45 + pad,
    ax = al === 'left' || al === 'start' ? pad : al === 'right' || al === 'end' ? pad + tw : pad + tw / 2,
    c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * k));
  c.height = Math.max(1, Math.ceil(h * k));
  const g = c.getContext('2d');
  g.scale(k, k);
  g.translate(ax, nad);
  g.font = font;
  g.textAlign = al;
  g.lineJoin = 'round';
  g.lineWidth = lw;
  g.strokeStyle = '#120400';
  if (!LEHKE) {
    g.shadowColor = 'rgba(255,90,0,.75)';
    g.shadowBlur = size * 0.3; // stín se transformací neškáluje – stejně jako dřív na hlavním plátně
  }
  g.strokeText(s, 0, 0);
  g.shadowBlur = 0;
  g.shadowColor = 'transparent';
  g.fillStyle = prechod(g, size);
  g.fillText(s, 0, 0);
  sp = { c, ax, ay: nad, w: c.width / k, h: c.height / k };
  TC.set(klic, sp);
  return sp;
}
// ohnivý přechod podle velikosti písma (pro každé plátno zvlášť)
const PRECHODY = new WeakMap();
function prechod(c, size) {
  let m = PRECHODY.get(c);
  if (!m) PRECHODY.set(c, (m = new Map()));
  let g = m.get(size);
  if (!g) {
    if (m.size > 200) m.clear();
    g = c.createLinearGradient(0, -size * 0.85, 0, size * 0.1);
    g.addColorStop(0, '#ffe98a');
    g.addColorStop(0.45, '#ff9a1a');
    g.addColorStop(1, '#e0400a');
    m.set(size, g);
  }
  return g;
}
// náhrada c.fillText: velikost písma a zarovnání vezme z nastavení plátna
export function ohFill(c, s, x, y) {
  const m = /(\d+(?:\.\d+)?)px/.exec(c.font);
  ohnivyText(c, s, x, y, m ? +m[1] : 16, c.textAlign);
}
