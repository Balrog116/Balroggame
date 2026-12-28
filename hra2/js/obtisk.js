/* Rozhraní do VR brýlí: co je na stránce (ukazatele, okna, mapa), se překreslí na plátno a to pak visí v prostoru (vr.js).
   Kreslí se podle skutečné polohy a vzhledu prvků, takže okna o VR nic nevědí. Umí jen to, co rozhraní Hry 2 používá:
   pozadí a rámečky, písmo, obrázky, ikony, posuvníky a kroužky dobíjení. Překresluje se, jen když se stránka změnila. */
import { S } from './stav.js';

const VR_POPIS = { X: 'Spoušť P', Y: 'Stisk P', LB: 'Stisk L', RB: 'X', RT: 'Spoušť L', LT: 'Y', '▲': 'P páčka ↑', Back: 'P páčka', A: 'A', B: 'B' };
const obrazky = new Map();
let zmeneno = 1; // ms poslední změny stránky; ještě chvíli potom se překresluje kvůli animacím oken
function obr(src) {
  let i = obrazky.get(src);
  if (!i) {
    if (obrazky.size > 200) obrazky.clear();
    i = new Image();
    i.onload = () => (zmeneno = performance.now());
    i.src = src;
    obrazky.set(src, i);
  }
  return i.complete && i.naturalWidth ? i : null;
}
const pruhledna = b => !b || b === 'transparent' || /, 0\)$/.test(b) || / \/ 0\)$/.test(b);
// rozdělí seznam podle čárek, které nejsou v závorkách
const rozdel = t => {
  const V = [''];
  let h = 0;
  for (const z of t) {
    if (z === '(') h++;
    if (z === ')') h--;
    if (z === ',' && !h) V.push('');
    else V[V.length - 1] += z;
  }
  return V.map(x => x.trim());
};
const BARVY = /rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi;

export function novyObtisk(koren) {
  const cv = document.createElement('canvas'),
    g = cv.getContext('2d');
  new MutationObserver(() => (zmeneno = performance.now())).observe(koren, { subtree: true, childList: true, attributes: true, characterData: true });
  koren.addEventListener('input', () => (zmeneno = performance.now()));
  koren.addEventListener('scroll', () => (zmeneno = performance.now()), true);
  let naposled = 0;

  function ram(r, cs, zaobl) {
    g.beginPath();
    g.roundRect(r.left, r.top, r.width, r.height, Math.min(zaobl, r.width / 2, r.height / 2));
  }
  // obrázek z background-image; 0 = zatím se stahuje
  const zUrl = t => {
    const u = /url\("([^"]+)"\)/.exec(t);
    return u ? obr(u[1]) || 0 : null;
  };
  const mira = (t, cele) => (/%/.test(t) ? (parseFloat(t) / 100) * cele : parseFloat(t));
  function prechod(t, x, y, w, h) {
    const D = rozdel(t.slice(t.indexOf('(') + 1, -1)),
      zac = /rgba?\(|#/.test(D[0]) ? '' : D.shift(),
      vodorovne = /90deg|to right/.test(zac),
      kruhovy = t.startsWith('radial'),
      sikmo = /135deg/.test(zac),
      [, sx, sy] = /at (\S+) (\S+)/.exec(zac) || [0, '50%', '50%'],
      delka = kruhovy ? Math.max(w, h) * 0.72 : vodorovne ? w : h,
      cx = x + mira(sx, w),
      cy = y + mira(sy, h),
      p = kruhovy ? g.createRadialGradient(cx, cy, 0, cx, cy, delka) : g.createLinearGradient(x, y, vodorovne || sikmo ? x + w : x, vodorovne ? y : y + h);
    let predtim = 0;
    D.forEach((d, i) => {
      const barva = (d.match(BARVY) || ['rgba(0,0,0,0)'])[0],
        kde = d.replace(BARVY, '').trim().split(/\s+/).filter(Boolean),
        K = kde.length ? kde.map(q => mira(q, delka) / delka) : [D.length > 1 ? i / (D.length - 1) : 0];
      for (const q of K) p.addColorStop((predtim = Math.min(1, Math.max(predtim, q || 0))), barva);
    });
    return p;
  }
  // vrstvy pozadí odspodu: obrázky (roztažené i dlaždice) a přechody
  function vrstvy(cs, r, z) {
    const V = rozdel(cs.backgroundImage),
      M = rozdel(cs.backgroundSize),
      P = rozdel(cs.backgroundPosition),
      O = rozdel(cs.backgroundRepeat);
    g.save();
    ram(r, cs, z);
    g.clip();
    for (let j = V.length - 1; j >= 0; j--) {
      const t = V[j],
        i = zUrl(t);
      if (i === 0 || /^(none|conic|repeating)/.test(t)) continue;
      const [mx, my = 'auto'] = M[j % M.length].split(' '),
        [px = '0%', py = '0%'] = P[j % P.length].split(' ');
      let w = r.width,
        h = r.height;
      if (mx === 'cover' && i) {
        const m = Math.max(w / i.naturalWidth, h / i.naturalHeight);
        w = i.naturalWidth * m;
        h = i.naturalHeight * m;
      } else if (i) {
        const pomer = i.naturalWidth / i.naturalHeight;
        w = mx === 'auto' ? 0 : mira(mx, r.width);
        h = my === 'auto' ? (w ? w / pomer : i.naturalHeight) : mira(my, r.height);
        w = w || h * pomer;
      } else {
        if (mx !== 'auto') w = mira(mx, r.width);
        if (my !== 'auto') h = mira(my, r.height);
      }
      if (!(w > 1 && h > 0.5)) continue;
      const x = r.left + (/%/.test(px) ? mira(px, r.width - w) : parseFloat(px) || 0),
        y = r.top + (/%/.test(py) ? mira(py, r.height - h) : parseFloat(py) || 0);
      if (!i) {
        g.fillStyle = prechod(t, x, y, w, h);
        g.fillRect(x, y, w, h);
      } else if (/no-repeat/.test(O[j % O.length])) g.drawImage(i, x, y, w, h);
      else for (let v = y; v < r.bottom; v += h) for (let u = x; u < r.right; u += w) g.drawImage(i, u, v, w, h);
    }
    g.restore();
  }
  // kovový rám: devět dílů obrázku (rohy, strany, střed jen u „fill“)
  function kovovyRam(cs, r) {
    const i = zUrl(cs.borderImageSource);
    if (!i) return i === null;
    const [sy, sx = sy] = cs.borderImageSlice.match(/[\d.]+/g).map(Number),
      [vy, vx = vy] = cs.borderImageWidth.match(/[\d.]+/g).map(Number),
      o = parseFloat(cs.borderImageOutset) || 0,
      X = [r.left - o, r.left - o + vx, r.right + o - vx, r.right + o],
      Y = [r.top - o, r.top - o + vy, r.bottom + o - vy, r.bottom + o],
      U = [0, sx, i.naturalWidth - sx, i.naturalWidth],
      W = [0, sy, i.naturalHeight - sy, i.naturalHeight],
      stred = /fill/.test(cs.borderImageSlice);
    if (Y[2] < Y[1]) Y[1] = Y[2] = (Y[1] + Y[2]) / 2;
    if (X[2] < X[1]) X[1] = X[2] = (X[1] + X[2]) / 2;
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const w = X[b + 1] - X[b],
          h = Y[a + 1] - Y[a];
        if ((a === 1 && b === 1 && !stred) || w <= 0 || h <= 0 || U[b + 1] <= U[b] || W[a + 1] <= W[a]) continue;
        g.drawImage(i, U[b], W[a], U[b + 1] - U[b], W[a + 1] - W[a], X[b], Y[a], w, h);
      }
    return true;
  }
  function pozadi(e, r, cs) {
    const z = parseFloat(cs.borderTopLeftRadius) * (/%/.test(cs.borderTopLeftRadius) ? r.width / 100 : 1) || 0,
      t = parseFloat(cs.borderTopWidth);
    if (!pruhledna(cs.backgroundColor)) {
      ram(r, cs, z);
      g.fillStyle = cs.backgroundColor;
      g.fill();
    }
    if (cs.backgroundImage !== 'none') vrstvy(cs, r, z);
    if (/url/.test(cs.borderImageSource)) kovovyRam(cs, r);
    else if (t > 0 && cs.borderTopStyle !== 'none' && !pruhledna(cs.borderTopColor)) {
      ram(r, cs, z);
      g.lineWidth = t;
      g.strokeStyle = cs.borderTopColor;
      g.stroke();
    }
  }
  // kování z ::before a ::after (pouzdro ukazatelů, štít hlavy, podklad úkolu, ozdoby)
  const KOVANI = '.b3-mira,.b3-znak,.b3-ukol,.b3-titul,.m2 header';
  function kovani(e, r, kde) {
    const cs = getComputedStyle(e, kde);
    if (cs.content === 'none' || cs.display === 'none' || !/url/.test(cs.backgroundImage + cs.borderImageSource)) return;
    const w = parseFloat(cs.width),
      h = parseFloat(cs.height),
      volne = cs.position === 'absolute',
      stred = cs.transform !== 'none' ? w / 2 : 0,
      x = r.left + (volne ? parseFloat(cs.left) || 0 : parseFloat(cs.marginLeft) || 0) - stred,
      y = volne ? r.top + (parseFloat(cs.top) || 0) : r.bottom - h - (parseFloat(cs.marginBottom) || 0);
    if (!(w > 0 && h > 0)) return;
    g.save();
    g.globalAlpha *= +cs.opacity;
    pozadi(e, { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }, cs);
    g.restore();
  }
  const pismo = (cs, vel = parseFloat(cs.fontSize)) => `${cs.fontStyle} ${cs.fontWeight} ${vel}px ${cs.fontFamily}`;
  function radek(t, x, y, cs) {
    g.fillText(cs.textTransform === 'uppercase' ? t.toUpperCase() : t, x, y);
  }
  function napis(uzel, cs) {
    const t = uzel.data;
    if (!t.trim() || parseFloat(cs.fontSize) < 2) return;
    g.font = pismo(cs);
    g.fillStyle = cs.backgroundClip === 'text' ? '#ecc48c' : cs.color; // přechodový nadpis
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const v = document.createRange();
    v.selectNodeContents(uzel);
    const L = v.getClientRects();
    if (L.length === 1) return radek(t.trim(), L[0].left, (L[0].top + L[0].bottom) / 2, cs);
    // víc řádků: slova se rozdělí podle toho, kde na stránce leží
    let r = null,
      slova = '';
    for (const m of t.matchAll(/\S+/g)) {
      v.setStart(uzel, m.index);
      v.setEnd(uzel, m.index + m[0].length);
      const q = v.getClientRects()[0];
      if (!q) continue;
      if (r && Math.abs(q.top - r.top) < 3) slova += ' ' + m[0];
      else {
        if (r) radek(slova, r.left, (r.top + r.bottom) / 2, cs);
        r = q;
        slova = m[0];
      }
    }
    if (r) radek(slova, r.left, (r.top + r.bottom) / 2, cs);
  }
  function popisek(t, r, vel, barva) {
    g.font = `700 ${vel}px system-ui,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = barva;
    g.fillText(t, (r.left + r.right) / 2, (r.top + r.bottom) / 2 + 1);
  }
  function vstup(e, r, cs) {
    g.fillStyle = g.strokeStyle = '#ff9a3c';
    g.lineWidth = 2;
    const y = (r.top + r.bottom) / 2;
    if (e.type === 'range') {
      const p = (e.value - e.min) / (e.max - e.min);
      g.globalAlpha *= 0.4;
      g.fillRect(r.left, y - 2, r.width, 4);
      g.globalAlpha /= 0.4;
      g.fillRect(r.left, y - 2, r.width * p, 4);
      g.beginPath();
      g.arc(r.left + r.width * p, y, 8, 0, 7);
      g.fill();
    } else if (e.type === 'checkbox') {
      const v = Math.min(r.width, r.height, 24);
      g.beginPath();
      g.roundRect(r.right - v, y - v / 2, v, v, 4);
      e.checked ? g.fill() : g.stroke();
      if (e.checked) popisek('✓', { left: r.right - v, right: r.right, top: y - v / 2, bottom: y + v / 2 }, v * 0.8, '#1a0b07');
    } else if (e.tagName === 'SELECT') {
      g.font = pismo(cs);
      g.fillStyle = cs.color;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(e.options[e.selectedIndex].text, r.left + 8, y);
    }
  }
  function prvek(e) {
    if (e.nodeType === 3) return;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const kryti = koren === e || e.parentNode === koren ? 1 : +cs.opacity; // vrstvy samotné jsou ve VR schované
    if (kryti < 0.03) return;
    const r = e.getBoundingClientRect();
    if ((!r.width || !r.height) && cs.overflow !== 'visible') return;
    g.save();
    g.globalAlpha *= kryti;
    const jm = e.tagName;
    let po = null;
    if (r.width && r.height) {
      if (e.classList.contains('b3-kruh')) {
        const p = +cs.getPropertyValue('--p') || 0,
          R = r.width / 2 - 2;
        g.lineWidth = 4;
        g.strokeStyle = '#ff7a1c';
        g.beginPath();
        g.arc(r.left + r.width / 2, r.top + r.height / 2, R, -Math.PI / 2, -Math.PI / 2 + p * 2 * Math.PI);
        g.stroke();
      } else {
        const kov = e.matches(KOVANI);
        if (kov) kovani(e, r, '::before');
        if (cs.backgroundClip !== 'text') pozadi(e, r, cs);
        if (kov) po = r;
        if (kov && e.classList.contains('b3-znak')) kovani(e, r, (po = null) || '::after');
      }
      if (jm === 'IMG') {
        const i = obr(e.currentSrc || e.src);
        if (i) g.drawImage(i, r.left, r.top, r.width, r.height);
      } else if (jm === 'CANVAS') {
        if (e.width) g.drawImage(e, r.left, r.top, r.width, r.height);
      } else if (jm === 'svg') {
        const kod = e.outerHTML
            .replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" color="${cs.color}" fill="${cs.color}"`)
            .replace(/class="tma"/g, 'fill="#1a0b07"'),
          i = obr('data:image/svg+xml,' + encodeURIComponent(kod));
        if (i) g.drawImage(i, r.left, r.top, r.width, r.height);
      } else if (/^(INPUT|SELECT)$/.test(jm)) vstup(e, r, cs);
      if (S.pad && e.dataset.pad && jm === 'KBD') popisek(S.vr === 'xr' ? VR_POPIS[e.dataset.pad] || '' : document.body.classList.contains('ps') ? e.dataset.ps : e.dataset.pad, r, 11, '#ffdca6');
      if (/auto|scroll|hidden/.test(cs.overflowY + cs.overflowX)) {
        g.beginPath();
        g.rect(r.left, r.top, r.width, r.height);
        g.clip();
      }
    }
    if (jm !== 'svg' && jm !== 'SELECT') for (const u of e.childNodes) u.nodeType === 3 ? napis(u, cs) : u.nodeType === 1 && prvek(u);
    if (po) kovani(e, po, '::after');
    if (e.classList.contains('ov')) {
      ram({ left: r.left - 3, top: r.top - 3, width: r.width + 6, height: r.height + 6 }, cs, parseFloat(cs.borderTopLeftRadius) || 6);
      g.lineWidth = 4;
      g.strokeStyle = '#ffc766';
      g.stroke();
    }
    g.restore();
  }
  return {
    cv,
    // true = plátno se změnilo a má se nahrát do grafiky
    krok(cas, sirka, vyska) {
      if ((cas - zmeneno > 800 && !document.querySelector('.i2-kov')) || cas - naposled < 110) return false;
      naposled = cas;
      const m = Math.min(2, 1400 / sirka),
        w = Math.round(sirka * m),
        h = Math.round(vyska * m);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.setTransform(m, 0, 0, m, 0, 0);
      const vyse = e => +getComputedStyle(e).zIndex || 0;
      for (const e of [...koren.children].filter(q => !/^(svet|cisla|joy|btns|pause)$/.test(q.id)).sort((a, b) => vyse(a) - vyse(b))) prvek(e);
      return true;
    },
    zmena: () => (zmeneno = performance.now())
  };
}
