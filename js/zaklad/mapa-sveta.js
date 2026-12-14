/* Mapa světa – výběr úrovně (Moria, Khazad-dûm). */
import { varuj } from './util.js';
import { ohFill } from './pismo.js';
import { S } from './stav.js';
import { exOpen } from '../khazad/khazad.js';
import { startGame } from '../moria/prubeh.js';
import { prologPredMapou } from '../moria/prolog.js';
import { img, txt } from './grafika.js';
import { cpos } from './menu.js';
import { W, ctx, cv, touch } from './platno.js';
import { playVideo } from './video.js';
import { misto } from './mista.js';
import { MED, medDraw, medPtr } from './mapa-editor.js';
import { BUILD } from '../config.js';
import { predNactiLevel, spustLevel } from './registr-levelu.js';

// město (Stíny Středozemě) se stáhne až při prvním otevření
export const mestoOpen = () =>
  import('../mesto/mesto.js').then(m => m.mestoOpen()).catch(e => varuj('mesto', e));

// ---- mapa Středozemě ----
S.mapOpen = false;
S.mapLvl = 0;
let mapMsg = '',
  mapMsgT = 0;
const WIP = 'Zatím není přístupné – je ve vývoji';
const wip = n => () => {
  mapMsg = n + ': ' + WIP;
  mapMsgT = 180;
};
const zprava =
  (t, n = 200) =>
  () => {
    mapMsg = t;
    mapMsgT = n;
  };
/* Poloha místa (x, y jako zlomek obrázku mapy, lp = strana popisku) se čte z mista.js podle id –
   výchozí hodnoty tam, úpravy z editoru (účet TEST, klávesa G) z databáze. */
export function poloha(id, o) {
  return Object.defineProperties(o, {
    id: { value: id },
    x: { get: () => misto(id)[0] },
    y: { get: () => misto(id)[1] },
    lp: { get: () => misto(id)[2] }
  });
}
// hlavní město říše na mapě světa (zatím zamčené – boss)
const mesto = (id, n, rise) =>
  poloha(id, {
    n,
    wip: 1,
    kruh: 'mesto/mesta/' + id + '.webp',

    go: zprava(n + ' – hlavní město ' + rise + '. Souboj se strážcem připravujeme')
  });
// doplňkové kolo
const dopl = (id, n, text, skryte) => poloha(id, { n, wip: 1, skryte, go: zprava(text) });
const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
// Erebor (souboj s drakem) je otevřený všem přihlášeným hráčům
export const ereborOdemcen = () => !!(S.acct && S.acct.pin); // otevřený všem přihlášeným (server ukládá skóre)
export const MAPS = [
  {
    im: 'mapa',
    vse: [
      poloha('mlzne_hory', {
        n: 'Moria',
        kruh: 'mesto/mesto_pozadi.webp',
        kruhR: 30,
        go: () => {
          const dovnitr = () => {
            S.mapOpen = true;
            S.mapLvl = 1;
            mapMsg = '';
          };
          // prolog jen tady – při prvním vstupu do Morie na mapě světa (pak se z černé rozsvítí mapa Morie)
          if (S.proSeen) dovnitr();
          else {
            S.mapOpen = false;
            prologPredMapou(dovnitr);
          }
        }
      }),
      // hlavní města říší (souboj Balroga se strážcem se připravuje) a doplňková kola
      mesto('mithlond', 'Šedé přístavy', 'Lindonu'),
      // Angmar: hratelný, ale ještě rozpracovaný (grafika nepřátel a boss se doplňují)
      poloha('angmar', {
        n: 'Angmar',
        kruh: 'mesto/mesta/angmar.webp',
        get wip() {
          return !ereborOdemcen();
        },
        go: () => {
          if (!ereborOdemcen()) return zprava('Angmar – nejdřív se přihlas')();
          spustLevel('angmar').catch(e => varuj('zaklad/mapa-sveta', e));
        }
      }),
      mesto('roklinka', 'Roklinka', 'Eriadoru'),
      // Erebor (souboj s drakem) – po dokončení Morie i Khazad-dûmu
      poloha('erebor', {
        n: 'Erebor',
        kruh: 'mesto/mesta/erebor.webp',
        get wip() {
          return !ereborOdemcen();
        },
        go: () => {
          if (!ereborOdemcen()) return zprava('Erebor – souboj s drakem. Nejdřív se přihlas')();
          spustLevel('erebor').catch(e => varuj('zaklad/mapa-sveta', e));
        }
      }),
      mesto('zelezny_pas', 'Železný pas', 'Rohanu'),
      mesto('minas_tirith', 'Minas Tirith', 'Gondoru'),
      mesto('minas_morgul', 'Minas Morgul', 'Ithilienu'),
      mesto('barad_dur', 'Barad-dûr', 'Mordoru'),
      // skrytá místa: vidí je jen účet TEST (editor), hráčům se zatím neukazují
      dopl('cirith_ungol', 'Cirith Ungol', 'Cirith Ungol: doplňkové kolo u Minas Morgul – připravujeme', 1),
      dopl('stary_hvozd', 'Starý hvozd', 'Starý hvozd: tajné doplňkové kolo – připravujeme', 1),
      poloha('fangorn', { n: 'Fangorn', go: wip('Fangorn'), wip: 1, skryte: 1 })
    ],
    get locs() {
      return jeTest() ? this.vse : this.vse.filter(l => !l.skryte);
    }
  },
  {
    im: 'mlz',
    locs: [
      poloha('lvl_khazad', {
        n: 'Khazad-dûm',
        go: () => {
          S.coop = false;
          S.mapOpen = false;
          S.exPend = true;
          playVideo(
            'uvod_khazad',
            () => {
              S.state = 'title';
              exOpen();
            },
            true
          );
        }
      }),
      poloha('mesto_khazad', {
        // Město Khazad-dûm (strategická část) – odemyká ho Durinův prsten (poražený Durin) nebo účet test
        n: 'Město Khazad-dûm',
        get wip() {
          return !mestoOdemceno();
        },
        go: () => {
          if (!mestoOdemceno()) {
            mapMsg = S.acct ? 'Pro město se nejdřív přihlas' : 'Pro město se nejdřív přihlas a poraz Durina';
            mapMsgT = 220;
            return;
          }
          S.mapOpen = false;
          mestoOpen();
        }
      }),
      poloha('lvl_moria', {
        n: 'Moria',
        go: () => {
          S.mapOpen = false;
          startGame(false); // level Moria má vlastní úvod (krátké video uvod_morie)
        }
      }),
      // Hlubiny pod světem: Útěk z hlubin (akční level na enginu; Pád do hlubin přibude)
      poloha('lvl_hlubiny', {
        n: 'Hlubiny',
        get wip() {
          return !ereborOdemcen();
        },
        go: () => {
          if (!ereborOdemcen()) return zprava('Hlubiny – nejdřív se přihlas')();
          spustLevel('hlubiny').catch(e => varuj('zaklad/mapa-sveta', e));
        }
      })
    ]
  }
];
/* Souřadnice místa na plátně. Na čtvercovém plátně (telefon na výšku) mapa vyplní celou výšku
   a přesahuje do stran – posouvá se prstem, vybrané místo se samo vycentruje.
   Kolečko myši přibližuje (zoom 1–4× kolem kurzoru) pro hráče i v editoru; přiblíženou mapu posuneš tažením. */
let panX = 0,
  panY = 0,
  zoom = 1,
  zoomLvl = -1,
  panCil = null,
  tah = null,
  posledniTah = 0,
  posledniVyber = '';
const ZOOM_MAX = 4;
function zakladRozmer() {
  const mi = img[MAPS[S.mapLvl].im],
    a = mi && mi.naturalWidth ? mi.naturalWidth / mi.naturalHeight : 16 / 9;
  return S.sqUI ? { w: S.H * a, h: S.H } : { w: W, h: S.H };
}
export function mapRozmer() {
  if (zoomLvl !== S.mapLvl) {
    // jiná mapa → bez přiblížení
    zoomLvl = S.mapLvl;
    zoom = 1;
    panY = 0;
  }
  const z = zakladRozmer(),
    w = z.w * zoom,
    h = z.h * zoom;
  panX = Math.max(W - w, Math.min(0, panX));
  panY = Math.max(S.H - h, Math.min(0, panY));
  return { x: panX, y: panY, w, h };
}
export function mapXY(m) {
  const r = mapRozmer();
  return [r.x + m.x * r.w, r.y + m.y * r.h];
}
cv.addEventListener(
  'wheel',
  e => {
    if (!S.mapOpen) return;
    e.preventDefault();
    const [px, py] = cpos(e),
      R = mapRozmer(),
      fx = (px - R.x) / R.w,
      fy = (py - R.y) / R.h;
    zoom = Math.max(1, Math.min(ZOOM_MAX, zoom * Math.pow(1.0015, -e.deltaY)));
    const z = zakladRozmer();
    panX = px - fx * z.w * zoom;
    panY = py - fy * z.h * zoom;
    panCil = null;
  },
  { passive: false }
);
cv.addEventListener('pointerdown', e => {
  if (!S.mapOpen) return;
  if (MED.on && medPtr(e, 'down')) return; // editor chytil místo nebo bod hranice
  if (!S.sqUI && zoom <= 1 && !MED.on) return;
  const [x, y] = cpos(e);
  tah = { x, y, px: panX, py: panY, posun: false };
});
cv.addEventListener('pointermove', e => {
  if (S.mapOpen && MED.on && MED.tah) {
    medPtr(e, 'move');
    return;
  }
  if (!tah) return;
  const [x, y] = cpos(e),
    dx = x - tah.x,
    dy = y - tah.y;
  if (Math.hypot(dx, dy) > 14) tah.posun = true;
  if (tah.posun) {
    panX = tah.px + dx;
    panY = tah.py + dy;
    panCil = null;
  }
});
addEventListener('pointerup', e => {
  if (S.mapOpen && MED.on) medPtr(e, 'up');
  if (!tah) return;
  const t = tah;
  tah = null;
  if (t.posun) posledniTah = Date.now();
  else if (S.mapOpen && S.sqUI && !MED.on) mapClick(e, true);
});
export const mestoOdemceno = () => !!(S.acct && S.acct.pin);
const MAPB = { x: 16, y: 16, w: 200, h: 48 };
const MAPX = { x: 16, y: 72, w: 200, h: 48 }; // tlačítko Interaktivní mapa Středozemě (jen počítač)
/* Interaktivní mapa Středozemě: cizí web vložený přes iframe do okna hry (jen na počítači, Esc nebo Zavřít). */
const EXT_URL = 'https://middle-earth-interactive-map.web.app/';
let extEl = null;
function extZavrit() {
  if (!extEl) return;
  extEl.remove();
  extEl = null;
  removeEventListener('keydown', extKlavesa, true);
}
function extKlavesa(e) {
  if (e.code !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  extZavrit();
}
function extOtevri() {
  if (extEl) return;
  const st = (el, css) => (el.style.cssText = css) && el;
  extEl = document.createElement('div');
  st(extEl, 'position:fixed;inset:0;z-index:9999;background:#120a05;display:flex;flex-direction:column');
  const bar = document.createElement('div');
  st(
    bar,
    'display:flex;gap:10px;align-items:center;padding:8px 12px;background:#1e1208;border-bottom:2px solid #8a5a2a;font:20px Georgia,serif;color:#ffd9a0'
  );
  const nad = document.createElement('span');
  nad.textContent = 'Interaktivní mapa Středozemě';
  nad.style.flex = '1';
  const tl = (t, f) => {
    const b = document.createElement('button');
    b.textContent = t;
    st(
      b,
      'font:18px Georgia,serif;padding:6px 14px;background:#4a2a10;color:#ffe9c0;border:2px solid #8a5a2a;border-radius:6px;cursor:pointer'
    );
    b.onclick = f;
    return b;
  };
  const nova = document.createElement('a');
  nova.href = EXT_URL;
  nova.target = '_blank';
  nova.rel = 'noopener';
  nova.textContent = 'Otevřít v nové záložce';
  st(nova, 'color:#ffd23a;font:16px Georgia,serif');
  bar.append(nad, nova, tl('Zavřít (Esc)', extZavrit));
  const fr = document.createElement('iframe');
  fr.src = EXT_URL;
  fr.title = 'Interaktivní mapa Středozemě';
  fr.referrerPolicy = 'no-referrer';
  st(fr, 'flex:1;border:0;width:100%;background:#fff');
  extEl.append(bar, fr);
  document.body.appendChild(extEl);
  addEventListener('keydown', extKlavesa, true);
}
S.mapSelL = [0, 0];
export function worldOpen() {
  S.mapLvl = 0;
  mapMsg = '';
  S.mapOpen = true;
  S.mapSelL = [0, 0];
}
export function mapMove(dx, dy) {
  const L = MAPS[S.mapLvl].locs,
    c = L[S.mapSelL[S.mapLvl]] || L[0];
  let bi = -1,
    bs = 1e9;
  L.forEach((m, i) => {
    if (m === c) return;
    const [mx, my] = mapXY(m),
      [cx0, cy0] = mapXY(c),
      vx = mx - cx0,
      vy = my - cy0,
      l = Math.hypot(vx, vy) || 1,
      dot = (vx * dx + vy * dy) / l;
    if (dot < 0.35) return;
    const sc = l * (2 - dot);
    if (sc < bs) {
      bs = sc;
      bi = i;
    }
  });
  if (bi >= 0) S.mapSelL[S.mapLvl] = bi;
}
export function mapGo() {
  const L = MAPS[S.mapLvl].locs,
    l = L[S.mapSelL[S.mapLvl]] || L[0];
  const lv = S.mapLvl;
  l.go();
  if (S.mapLvl !== lv) S.mapSelL[S.mapLvl] = 0;
}
export function mapClose() {
  if (S.mapLvl > 0) {
    S.mapLvl = 0;
    mapMsg = '';
    S.mapSelL[0] = 0;
  } else S.mapOpen = false;
}
export function mapClick(e, zTahu) {
  if (MED.on || Date.now() - posledniTah < 300) return; // editor řeší myš sám; po posunutí mapy to není klik
  if (S.sqUI && !zTahu) return; // na telefonu na výšku se klik vyhodnotí až po puštění prstu (kvůli posouvání)
  const [x, y] = cpos(e);
  const L = MAPS[S.mapLvl].locs;
  for (let i = 0; i < L.length; i++) {
    const m = L[i];
    const [mx, my] = mapXY(m);
    if (Math.hypot(x - mx, y - my) < (S.sqUI ? 60 : 44)) {
      S.mapSelL[S.mapLvl] = i;
      mapGo();
      return;
    }
  }
  if (!touch && S.mapLvl === 0 && x >= MAPX.x && x <= MAPX.x + MAPX.w && y >= MAPX.y && y <= MAPX.y + MAPX.h)
    return extOtevri();
  if (x >= MAPB.x && x <= MAPB.x + MAPB.w && y >= MAPB.y && y <= MAPB.y + MAPB.h) mapClose();
}
/* Kulatý náhled místa jako na strategické mapě Středozem ve městě (obrázek v kruhu, název kurzívou, zámek). */
const kruhImg = {};
function kruhObr(f) {
  if (!kruhImg[f]) {
    const i = new Image();
    i.src = 'obrazky/' + f + '?v=' + BUILD;
    kruhImg[f] = i;
  }
  return kruhImg[f];
}
function kruhMisto(m, x, y, k, sel, p) {
  const r = Math.max(18, (m.kruhR || 26) * k);
  if (sel) {
    const R2 = r + 36 + 8 * p,
      g = ctx.createRadialGradient(x, y, r * 0.6, x, y, R2);
    g.addColorStop(0, 'rgba(255,230,120,.85)');
    g.addColorStop(0.6, 'rgba(255,170,40,.4)');
    g.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, R2, 0, 6.2832);
    ctx.fill();
  }
  ctx.fillStyle = '#1a0e06';
  ctx.strokeStyle = sel ? '#fff2c0' : '#c9a979';
  ctx.lineWidth = sel ? 6 : 4;
  ctx.beginPath();
  ctx.arc(x, y, r + 3, 0, 6.2832);
  ctx.fill();
  ctx.stroke();
  const o = kruhObr(m.kruh);
  if (o.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.clip();
    const q = Math.max((2 * r) / o.naturalWidth, (2 * r) / o.naturalHeight);
    ctx.drawImage(
      o,
      x - (o.naturalWidth * q) / 2,
      y - (o.naturalHeight * q) / 2,
      o.naturalWidth * q,
      o.naturalHeight * q
    );
    ctx.restore();
  }
  if (m.wip) {
    ctx.font = Math.round(18 * Math.max(1, k)) + 'px Georgia,serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('🔒', x + r - 2, y + r + 2);
  }
  // strana popisku z editoru: l / r / u / d (výchozí vpravo)
  const fs = Math.max(16, Math.round(22 * k)),
    lp = m.lp || 'r',
    mez = r + 10,
    tx = lp === 'l' ? x - mez : lp === 'r' ? x + mez : x,
    ty = lp === 'u' ? y - mez : lp === 'd' ? y + mez + fs * 0.8 : y + fs * 0.35;
  ctx.font = 'italic bold ' + fs + 'px Georgia,serif';
  ctx.textAlign = lp === 'l' ? 'right' : lp === 'r' ? 'left' : 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,10,4,.85)';
  ohFill(ctx, m.n, tx, ty);
}
let ereborNacten = false;
export function drawMap() {
  // Erebor: obrázky kola se začnou stahovat už na mapě, aby se kolo otevřelo hned načtené
  if (S.mapOpen && !ereborNacten && ereborOdemcen()) {
    ereborNacten = true;
    predNactiLevel('erebor').catch(e => varuj('zaklad/mapa-sveta', e));
  }
  if (!S.mapOpen) return;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, S.H);
  const mi = img[MAPS[S.mapLvl].im];
  if (S.sqUI || zoom > 1) {
    // vycentrovat vybrané místo, když se výběr změnil (klávesnice / nová mapa)
    const L = MAPS[S.mapLvl].locs,
      c = L[S.mapSelL[S.mapLvl]] || L[0],
      klic = S.mapLvl + ':' + S.mapSelL[S.mapLvl];
    if (klic !== posledniVyber) {
      posledniVyber = klic;
      const r0 = mapRozmer();
      panCil = W / 2 - c.x * r0.w;
      if (zoom > 1) panY = S.H / 2 - c.y * r0.h;
    }
    if (panCil != null && !tah) {
      panX += (panCil - panX) * 0.2;
      if (Math.abs(panCil - panX) < 0.5) panCil = null;
    }
  }
  const R = mapRozmer();
  if (mi && mi.naturalWidth) ctx.drawImage(mi, R.x, R.y, R.w, R.h);
  MAPS[S.mapLvl].locs.forEach((m, mi) => {
    const [x, y] = mapXY(m),
      p = 0.5 + 0.5 * Math.sin(S.animT * 0.12),
      sel = mi === S.mapSelL[S.mapLvl];
    ctx.save();
    if (m.kruh) {
      kruhMisto(m, x, y, R.w / 1920, sel, p);
      ctx.restore();
      return;
    }
    if (sel) {
      const R2 = 62 + 10 * p,
        g2 = ctx.createRadialGradient(x, y, 6, x, y, R2);
      g2.addColorStop(0, 'rgba(255,230,120,.95)');
      g2.addColorStop(0.5, 'rgba(255,170,40,.55)');
      g2.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(x, y, R2, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 24 + 4 * p, 0, 6.2832);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(x, y, 2, x, y, 34 + 8 * p);
    g.addColorStop(0, 'rgba(255,150,30,.9)');
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = m.wip ? '#6a6a6a' : '#b3210c';
    ctx.strokeStyle = '#2a0a02';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 6.2832);
    ctx.fill();
    ctx.font = 'bold 24px Georgia,serif';
    const tw = ctx.measureText(m.n).width,
      bw = tw + 20,
      // umístění popisku: vpravo (výchozí), vlevo, nad, pod značkou
      [bx, by] =
        m.lp === 'l'
          ? [x - 22 - bw, y - 18]
          : m.lp === 'u'
            ? [x - bw / 2, y - 58]
            : m.lp === 'd'
              ? [x - bw / 2, y + 22]
              : [x + 22, y - 18];
    ctx.fillStyle = sel ? 'rgba(90,50,10,.95)' : 'rgba(30,16,6,.82)';
    ctx.fillRect(bx, by, bw, 36);
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = sel ? 3 : 2;
    ctx.strokeRect(bx, by, bw, 36);
    txt(m.n, bx + 10, by + 26, 24, sel ? '#fff4c0' : '#ffd9a0', 'left', 1);
    ctx.restore();
  });
  if (MED.on) {
    medDraw();
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(30,16,6,.85)';
  ctx.fillRect(MAPB.x, MAPB.y, MAPB.w, MAPB.h);
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(MAPB.x, MAPB.y, MAPB.w, MAPB.h);
  txt('Zpět (Esc)', MAPB.x + MAPB.w / 2, MAPB.y + 32, 24, '#ffd9a0');
  if (!touch && S.mapLvl === 0) {
    ctx.fillStyle = 'rgba(30,16,6,.85)';
    ctx.fillRect(MAPX.x, MAPX.y, MAPX.w, MAPX.h);
    ctx.strokeStyle = '#8a5a2a';
    ctx.strokeRect(MAPX.x, MAPX.y, MAPX.w, MAPX.h);
    txt('INT.', MAPX.x + MAPX.w / 2, MAPX.y + 32, 24, '#ffd9a0');
  }
  if (mapMsgT > 0) {
    mapMsgT--;
    ctx.font = 'bold 28px Georgia,serif';
    const tw = ctx.measureText(mapMsg).width;
    ctx.fillStyle = 'rgba(30,16,6,.92)';
    ctx.fillRect(W / 2 - tw / 2 - 20, S.H - 150, tw + 40, 50);
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - tw / 2 - 20, S.H - 150, tw + 40, 50);
    txt(mapMsg, W / 2, S.H - 116, 28, '#ffd9a0');
  }
  txt(
    (S.mapLvl
      ? 'Vyber: Khazad-dûm (trpaslíci), Moria (skřeti a Gandalf) nebo Hlubiny (útěk před závalem)'
      : 'Vyber Moriu (ostatní místa jsou ve vývoji)') +
      (touch ? '' : '   ·   WASD / šipky – výběr, Enter – vstoupit'),
    W / 2,
    S.H - 24,
    22,
    S.mapLvl ? '#f2e0c0' : '#3a2410',
    'center',
    S.mapLvl ? 1 : 0
  );
  ctx.restore();
}
