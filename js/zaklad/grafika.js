/* Načítání obrázků a kreslicí pomocníci (text, panely, ohnivé číslice, filtry obrázků). */
import { S } from './stav.js';
import { fireTxt, fireTxtX } from '../moria/kresleni.js';
import { OBR_WEB } from './obrazky-web.js';
import { ohnivyText } from './pismo.js';
import { RS, W, ctx } from './platno.js';
import { loop } from './smycka.js';
import { varuj } from './util.js';

/* obrázky: klíč → soubor ve složce obrazky/ (podsložky spolecne, balrog, moria, khazad) */
const OBR = {
  krystal: 'khazad/krystal.png',
  crossbow: 'khazad/crossbow.png',
  balrog_tel: 'balrog/balrog_tel.png',
  balrog_bic: 'balrog/balrog_bic.png',
  balrog2_tel: 'balrog/balrog2_tel.png',
  balrog2_bic: 'balrog/balrog2_bic.png',
  balrog3_tel: 'balrog/balrog3_tel.webp',
  balrog3_bic: 'balrog/balrog3_bic.webp',
  balrog: 'balrog/balrog.png',
  balrog2: 'balrog/balrog2.png',
  balrog3: 'balrog/balrog3.webp',
  // křídla zvlášť (maska pro záři enchantu na náhledu v inventáři; tools/kridla_maska.py)
  balrog_kridla: 'balrog/balrog_kridla.webp',
  balrog2_kridla: 'balrog/balrog2_kridla.webp',
  balrog3_kridla: 'balrog/balrog3_kridla.webp',
  gandalf: 'moria/gandalf.png',
  troll: 'moria/troll.png',
  goblin: 'moria/skret.png',
  background: 'spolecne/pozadi_uprostred.webp', // pozadí menu (1920 × 1080)
  menuTop: 'spolecne/menu_top.jpg', // první snímek úvodního videa (úvodní obrazovka)
  logoBalrog: 'spolecne/logo_balrog.png', // ohnivý nápis BALROG na úvodní obrazovce
  bg1: 'moria/pozadi_vlny.jpg',
  bgg: 'moria/pozadi_gandalf.jpg',
  boom: 'spolecne/vybuch.png',
  skurut: 'moria/skurut.png',
  tlac: 'spolecne/tlacitko.png',
  mapa: 'spolecne/mapa.jpg',
  khaz: 'khazad/khazad2.jpg',
  khaz3: 'khazad/khazad3.jpg',
  trp: 'khazad/trpaslik.png',
  trps: 'khazad/trpaslik_stit.png',
  durin: 'khazad/durin.png',
  mlz: 'spolecne/mlzne_hory.jpg',
  prsten: 'spolecne/prsten.webp', // prsten za vítězství (Inventář; druhý přebarvený)
  inventar: 'spolecne/inventar.webp' // pozadí Inventáře
};
export const img = {};
export function fbtn(b, sel, k) {
  const m = img.tlac;
  if (!m || !m.naturalWidth) {
    ctx.fillStyle = sel ? 'rgba(255,138,32,.92)' : 'rgba(40,24,14,.9)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    return;
  }
  const fw = b.w / 0.91,
    fh = b.h / 0.65;
  ctx.save();
  ctx.globalAlpha = sel ? 1 : 0.6;
  if (sel) ctx.filter = 'brightness(1.35) saturate(1.2)';
  ctx.drawImage(m, b.x - 0.047 * fw, b.y - 0.18 * fh, fw, fh);
  ctx.restore();
  if (sel) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.restore();
  }
}
const names = Object.keys(OBR);
const RIM = { goblin: '#ff8a3a', troll: '#ff8a3a', skurut: '#ff8a3a' };
function rimify(i, col) {
  try {
    const w = i.naturalWidth,
      h = i.naturalHeight,
      r = Math.max(2, Math.round(w / 110)),
      c = document.createElement('canvas');
    c.width = w + 2 * r;
    c.height = h + 2 * r;
    const x = c.getContext('2d'),
      t = document.createElement('canvas');
    t.width = c.width;
    t.height = c.height;
    const y = t.getContext('2d');
    y.drawImage(i, r, r);
    y.globalCompositeOperation = 'source-in';
    y.fillStyle = col;
    y.fillRect(0, 0, t.width, t.height);
    x.globalAlpha = 0.85;
    for (let k = 0; k < 16; k++) {
      const q = (k / 16) * 6.2832;
      x.drawImage(t, Math.cos(q) * r, Math.sin(q) * r);
    }
    x.globalAlpha = 1;
    x.filter = 'brightness(1.3) contrast(1.1)';
    x.drawImage(i, r, r);
    c.naturalWidth = c.width;
    c.naturalHeight = c.height;
    return c;
  } catch (e) {
    return i;
  }
}
/* Pořadí načítání: nejdřív úvodní obrazovka (první snímek videa + logo) – hned se spustí smyčka a ukáže se;
   pak se stahuje úvodní video (video.js, událost balrog-uvod) a teprve po něm ostatní obrázky,
   ať si video a obrázky nepřetahují připojení a po kliknutí se úvod přehraje plynule. */
const PRVNI = ['menuTop', 'logoBalrog'];
names.forEach(n => (img[n] = new Image())); // zástupci, než se obrázek začne stahovat (naturalWidth 0)
let prvnich = 0,
  zbytekBezi = false;
function nactiObr(n, hotovo) {
  const i = new Image();
  const f = () => {
    if (RIM[n] && i.naturalWidth) img[n] = rimify(i, RIM[n]);
    hotovo();
  };
  const puvodni = 'obrazky/' + OBR[n];
  i.onload = f;
  i.onerror = () => {
    // WebP se nenačetlo (starý prohlížeč) → zkusit původní soubor
    if (i.src.endsWith('.webp') && OBR_WEB[OBR[n]]) i.src = puvodni;
    else f();
  };
  // menší WebP verze z obrazky/web/ (vytváří tools/obrazky.js), jinak původní PNG/JPG
  i.src = OBR_WEB[OBR[n]] ? 'obrazky/web/' + OBR[n].replace(/\.(png|jpe?g)$/i, '.webp') : puvodni;
  img[n] = i;
}
function nactiZbytek() {
  if (zbytekBezi) return;
  zbytekBezi = true;
  names.filter(n => !PRVNI.includes(n)).forEach(n => nactiObr(n, () => {}));
}
addEventListener('balrog-video', nactiZbytek, { once: true });
PRVNI.forEach(n =>
  nactiObr(n, () => {
    if (++prvnich < PRVNI.length) return;
    S.uvodObr = true;
    requestAnimationFrame(loop);
    window.dispatchEvent(new window.Event('balrog-uvod'));
    setTimeout(nactiZbytek, 2500); // pojistka, kdyby video nepřišlo
  })
);
const FIC = new Map();
function fmat(f) {
  let M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mul = A => {
    const r = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) r.push(A[i * 3] * M[j] + A[i * 3 + 1] * M[3 + j] + A[i * 3 + 2] * M[6 + j]);
    M = r;
  };
  f.replace(/([a-z-]+)\(([-\d.]+)(deg)?\)/g, (_, n, v) => {
    v = +v;
    if (n === 'hue-rotate') {
      const a = (v * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      mul([
        0.213 + c * 0.787 - s * 0.213,
        0.715 - c * 0.715 - s * 0.715,
        0.072 - c * 0.072 + s * 0.928,
        0.213 - c * 0.213 + s * 0.143,
        0.715 + c * 0.285 + s * 0.14,
        0.072 - c * 0.072 - s * 0.283,
        0.213 - c * 0.213 - s * 0.787,
        0.715 - c * 0.715 + s * 0.715,
        0.072 + c * 0.928 + s * 0.072
      ]);
    } else if (n === 'saturate')
      mul([
        0.213 + 0.787 * v,
        0.715 - 0.715 * v,
        0.072 - 0.072 * v,
        0.213 - 0.213 * v,
        0.715 + 0.285 * v,
        0.072 - 0.072 * v,
        0.213 - 0.213 * v,
        0.715 - 0.715 * v,
        0.072 + 0.928 * v
      ]);
    else if (n === 'brightness') mul([v, 0, 0, 0, v, 0, 0, 0, v]);
    else if (n === 'sepia') {
      const q = 1 - Math.min(1, v);
      mul([
        0.393 + 0.607 * q,
        0.769 - 0.769 * q,
        0.189 - 0.189 * q,
        0.349 - 0.349 * q,
        0.686 + 0.314 * q,
        0.168 - 0.168 * q,
        0.272 - 0.272 * q,
        0.534 - 0.534 * q,
        0.131 + 0.869 * q
      ]);
    } else if (n === 'grayscale') {
      const q = 1 - Math.min(1, v);
      mul([
        0.2126 + 0.7874 * q,
        0.7152 - 0.7152 * q,
        0.0722 - 0.0722 * q,
        0.2126 - 0.2126 * q,
        0.7152 + 0.2848 * q,
        0.0722 - 0.0722 * q,
        0.2126 - 0.2126 * q,
        0.7152 - 0.7152 * q,
        0.0722 + 0.9278 * q
      ]);
    }
  });
  return M;
}
// obrázek s filtrem spočítaný jednou (rychlejší než ctx.filter každý snímek a funguje i v Safari bez ctx.filter)
export function fimg(im, f) {
  if (!f || !im || !im.naturalWidth) return im;
  let m = FIC.get(im);
  if (!m) {
    m = {};
    FIC.set(im, m);
  }
  if (m[f]) return m[f];
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const x = c.getContext('2d');
  let ok = false;
  if ('filter' in x) {
    x.filter = f;
    ok = x.filter === f;
  }
  x.drawImage(im, 0, 0);
  if (!ok) {
    try {
      const d = x.getImageData(0, 0, c.width, c.height),
        a = d.data,
        M = fmat(f);
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i],
          g = a[i + 1],
          b = a[i + 2];
        a[i] = M[0] * r + M[1] * g + M[2] * b;
        a[i + 1] = M[3] * r + M[4] * g + M[5] * b;
        a[i + 2] = M[6] * r + M[7] * g + M[8] * b;
      }
      x.putImageData(d, 0, 0);
    } catch (e) {
      varuj('zaklad/grafika', e);
    }
  }
  c.naturalWidth = c.width;
  c.naturalHeight = c.height;
  m[f] = c;
  return c;
}
// zmenšená kopie obrázku v cílové velikosti (prohlížeč pak nezmenšuje velký obrázek každý snímek)
export function scaled(im, w, h) {
  if (!im || !im.naturalWidth || !(w > 0) || !(h > 0)) return im;
  const tw = Math.max(1, Math.round(w * RS)),
    th = Math.max(1, Math.round(h * RS));
  if (tw >= im.naturalWidth * 0.85) return im;
  const key = tw + 'x' + th;
  const m = im._sc || (im._sc = new Map());
  let c = m.get(key);
  if (c) return c;
  let src = im,
    sw = im.naturalWidth,
    sh = im.naturalHeight;
  while (sw / 2 > tw * 1.1 && sh / 2 > th * 1.1) {
    const t = document.createElement('canvas');
    t.width = Math.round(sw / 2);
    t.height = Math.round(sh / 2);
    const x = t.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, t.width, t.height);
    src = t;
    sw = t.width;
    sh = t.height;
  }
  c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, tw, th);
  c.naturalWidth = tw;
  c.naturalHeight = th;
  if (m.size > 80) m.clear();
  m.set(key, c);
  return c;
}
export const q8 = v => Math.max(8, Math.round(v / 8) * 8);
export function di(im, ...a) {
  if (im && im.naturalWidth) ctx.drawImage(im, ...a);
}
// předkreslené hořící číslo (12 snímků animace) – jedno drawImage místo desítek přechodů
const FSC = new Map();
S.FSB = 0;
// kolik hořících čísel se smí v tomto snímku nově předkreslit
function fireSprite(s, z, fi) {
  z = Math.max(9, Math.round(z / 3) * 3);
  const key = s + '|' + z + '|' + fi;
  let c = FSC.get(key);
  if (c) return c;
  if (S.FSB <= 0) return null;
  S.FSB--;
  ctx.save();
  ctx.font = 'bold ' + z + 'px Georgia,serif';
  const w = ctx.measureText(s).width;
  ctx.restore();
  const pw = w + z * 1.4,
    ph = z * 2.6 + 22,
    by = z * 2.6;
  c = document.createElement('canvas');
  c.width = Math.ceil(pw * RS);
  c.height = Math.ceil(ph * RS);
  const x = c.getContext('2d');
  x.scale(RS, RS);
  fireTxtX(x, s, pw / 2, by, z, 1, fi * 1.636, 'center', false);
  c._w = pw;
  c._h = ph;
  c._by = by;
  if (FSC.size > 600) FSC.clear();
  FSC.set(key, c);
  return c;
}
export function popDraw(s, x, y, z, c, a, tl, t, zv = 0.8) {
  // zv = jak moc je číslo na začátku zvětšené (Khazad-dûm: menší)
  if (s[0] === '+') {
    const k = 1 + Math.max(0, (tl - 48) / 12) * zv,
      zz = z * 0.65,
      zq = Math.max(9, Math.round(zz / 3) * 3),
      sp = S.LQ ? null : fireSprite(s, zz, Math.floor(Math.abs(t) / 2) % 12);
    if (a > 0) {
      if (sp) {
        const kk = (k * zz) / zq;
        ctx.save();
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(sp, x - (sp._w / 2) * kk, y - sp._by * kk, sp._w * kk, sp._h * kk);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = Math.min(1, a);
        ctx.font = 'bold ' + Math.round(zz * k) + 'px Georgia,serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#2a0500';
        ctx.strokeText(s, x, y);
        ctx.fillStyle = '#ffc21a';
        ctx.fillText(s, x, y);
        ctx.restore();
      }
    }
  } else if (s.indexOf('×11') >= 0) {
    const pop = 1 + Math.max(0, (tl - 78) / 12) * 0.6;
    fireTxt(s, x, y, z * 0.6 * pop, a, t, 'center', true);
  } else {
    ctx.globalAlpha = a;
    logoTxt(s, x, y, z);
    ctx.globalAlpha = 1;
  }
}
/* Ohnivý popisek jako logo BALROG na úvodní obrazovce: uprostřed oranžový ohnivý přechod, okolo černý obrys a jemná záře.
   Stejné parametry jako txt (barva a tučnost se ignorují) – stačí změnit název funkce. */
/* Ohnivý popisek jako logo BALROG na úvodní obrazovce: uprostřed oranžový ohnivý přechod, okolo černý obrys a jemná záře.
   Je to výchozí písmo celé hry (zaklad/pismo.js); barva a tučnost se ignorují. */
export function logoTxt(s, x, y, size, col, al) {
  ohnivyText(ctx, s, x, y, size, al);
}
export function txt(s, x, y, size, col, al) {
  ohnivyText(ctx, s, x, y, size, al);
  // jako dřív: písmo a zarovnání zůstanou nastavené (kvůli measureText po txt)
  ctx.font = 'bold ' + size + 'px Georgia,serif';
  ctx.textAlign = al || 'center';
  ctx.fillStyle = col || '#f3e6cf';
}
export function wrap(s, x, y, mw, lh, size) {
  ctx.font = size + 'px Georgia,serif';
  let l = '';
  s.split(' ').forEach(w => {
    if (ctx.measureText(l + w).width > mw) {
      txt(l, x, y, size);
      y += lh;
      l = '';
    }
    l += w + ' ';
  });
  txt(l, x, y, size);
}
export function panel(t, lines, sub, tc) {
  ctx.fillStyle = 'rgba(8,4,2,.74)';
  ctx.fillRect(0, 0, W, S.H);
  txt(t, W / 2, 230, 64, tc || '#ff9a2e', 0, 1);
  lines.forEach((l, i) => txt(l, W / 2, 310 + i * 44, 28));
  if (Math.floor(S.stateT / 30) % 2 === 0 || S.state !== 'title') txt(sub, W / 2, 650, 30, '#ffd23a');
}
