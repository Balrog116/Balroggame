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
  function pozadi(e, r, cs) {
    const z = parseFloat(cs.borderTopLeftRadius) * (/%/.test(cs.borderTopLeftRadius) ? r.width / 100 : 1) || 0,
      bi = cs.backgroundImage,
      t = parseFloat(cs.borderTopWidth);
    if (!pruhledna(cs.backgroundColor)) {
      ram(r, cs, z);
      g.fillStyle = cs.backgroundColor;
      g.fill();
    }
    if (e.matches('[data-plny]')) {
      g.fillStyle = '#d63a16';
      g.fillRect(r.left, r.top, r.width, r.height);
    } else if (bi !== 'none') {
      const u = /url\("([^"]+)"\)/.exec(bi);
      if (u) {
        const i = obr(u[1]);
        if (i) {
          const m = Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight),
            sw = r.width / m,
            sh = r.height / m;
          g.save();
          ram(r, cs, z);
          g.clip();
          g.drawImage(i, (i.naturalWidth - sw) / 2, (i.naturalHeight - sh) / 2, sw, sh, r.left, r.top, r.width, r.height);
          g.restore();
        }
      } else if (/linear-gradient/.test(bi)) {
        const b = bi.match(BARVY) || [],
          svisle = !/to (right|left)|90deg|270deg/.test(bi),
          p = g.createLinearGradient(r.left, r.top, svisle ? r.left : r.right, svisle ? r.bottom : r.top);
        b.forEach((x, i) => p.addColorStop(b.length > 1 ? i / (b.length - 1) : 0, x));
        ram(r, cs, z);
        g.fillStyle = p;
        g.fill();
      }
    }
    if (t > 0 && cs.borderTopStyle !== 'none' && !pruhledna(cs.borderTopColor)) {
      ram(r, cs, z);
      g.lineWidth = t;
      g.strokeStyle = cs.borderTopColor;
      g.stroke();
    }
  }
  const pismo = (cs, vel = parseFloat(cs.fontSize)) => `${cs.fontStyle} ${cs.fontWeight} ${vel}px ${cs.fontFamily}`;
  function radek(t, x, y, cs) {
    g.fillText(cs.textTransform === 'uppercase' ? t.toUpperCase() : t, x, y);
  }
  function napis(uzel, cs) {
    const t = uzel.data;
    if (!t.trim() || parseFloat(cs.fontSize) < 2) return;
    g.font = pismo(cs);
    g.fillStyle = cs.backgroundClip === 'text' ? '#ffa845' : cs.color; // přechodový nadpis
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
    if (r.width && r.height) {
      if (e.classList.contains('b3-kruh')) {
        const p = +cs.getPropertyValue('--p') || 0,
          R = r.width / 2 - 2;
        g.lineWidth = 4;
        g.strokeStyle = '#ff7a1c';
        g.beginPath();
        g.arc(r.left + r.width / 2, r.top + r.height / 2, R, -Math.PI / 2, -Math.PI / 2 + p * 2 * Math.PI);
        g.stroke();
      } else if (cs.backgroundClip !== 'text') pozadi(e, r, cs);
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
      for (const e of koren.children) if (!/^(svet|cisla|joy|btns|pause)$/.test(e.id)) prvek(e);
      return true;
    },
    zmena: () => (zmeneno = performance.now())
  };
}
