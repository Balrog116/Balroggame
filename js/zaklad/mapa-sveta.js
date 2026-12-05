/* Mapa světa – výběr úrovně (Moria, Khazad-dûm). */
import { S } from './stav.js';
import { exOpen } from '../khazad/khazad.js';
import { startGame } from '../moria/hra.js';
import { img, txt } from './grafika.js';
import { cpos } from './menu.js';
import { W, ctx, cv, touch } from './platno.js';
import { playVideo } from './video.js';
import { mestoOpen } from '../mesto/mesto.js';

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
export const MAPS = [
  {
    im: 'mapa',
    locs: [
      {
        n: 'Mlžné hory',
        x: 1010 / 1920,
        y: 270 / 1080,
        go: () => {
          S.mapLvl = 1;
          mapMsg = '';
        }
      },
      { n: 'Fangorn', x: 1075 / 1920, y: 398 / 1080, go: wip('Fangorn'), wip: 1 },
      { n: 'Erebor', x: 1285 / 1920, y: 225 / 1080, go: wip('Erebor'), wip: 1 },
      { n: 'Cirith Ungol', x: 1262 / 1920, y: 595 / 1080, go: wip('Cirith Ungol'), wip: 1 },
      { n: 'Mordor', x: 1590 / 1920, y: 650 / 1080, go: wip('Mordor'), wip: 1 },
      { n: 'Minas Morgul', x: 1258 / 1920, y: 700 / 1080, go: wip('Minas Morgul'), wip: 1 }
    ]
  },
  {
    im: 'mlz',
    locs: [
      {
        n: 'Khazad-dûm',
        x: 300 / 1365,
        y: 250 / 768,
        go: () => {
          S.coop = false;
          S.mapOpen = false;
          S.exPend = true;
          playVideo(
            'uvod',
            () => {
              S.state = 'title';
              exOpen();
            },
            true
          );
        }
      },
      {
        // Město Khazad-dûm (strategická část) – odemyká ho Durinův prsten (poražený Durin) nebo účet test
        n: 'Město Khazad-dûm',
        x: 690 / 1365,
        y: 360 / 768,
        get wip() {
          return !mestoOdemceno();
        },
        go: () => {
          if (!mestoOdemceno()) {
            mapMsg = S.acct
              ? 'Poraz Durina v Khazad-dûmu – jeho prsten moci ti otevře město'
              : 'Pro město se nejdřív přihlas a poraz Durina';
            mapMsgT = 220;
            return;
          }
          S.mapOpen = false;
          mestoOpen();
        }
      },
      {
        n: 'Moria',
        x: 1000 / 1365,
        y: 390 / 768,
        go: () => {
          S.mapOpen = false;
          startGame(false);
        }
      }
    ]
  }
];
/* Souřadnice místa na plátně. Na čtvercovém plátně (telefon na výšku) mapa vyplní celou výšku
   a přesahuje do stran – posouvá se prstem (mapPan), vybrané místo se samo vycentruje. */
let mapPan = 0,
  panCil = null,
  tah = null,
  posledniVyber = '';
function mapRozmer() {
  const mi = img[MAPS[S.mapLvl].im],
    a = mi && mi.naturalWidth ? mi.naturalWidth / mi.naturalHeight : 16 / 9;
  if (!S.sqUI) return { x: 0, w: W, h: S.H };
  const h = S.H,
    w = h * a;
  mapPan = Math.max(W - w, Math.min(0, mapPan));
  return { x: mapPan, w, h };
}
function mapXY(m) {
  const r = mapRozmer();
  return [r.x + m.x * r.w, m.y * r.h];
}
cv.addEventListener('pointerdown', e => {
  if (!S.mapOpen || !S.sqUI) return;
  tah = { x: cpos(e)[0], pan: mapPan, posun: false };
});
cv.addEventListener('pointermove', e => {
  if (!tah) return;
  const dx = cpos(e)[0] - tah.x;
  if (Math.abs(dx) > 14) tah.posun = true;
  if (tah.posun) {
    mapPan = tah.pan + dx;
    panCil = null;
  }
});
addEventListener('pointerup', e => {
  if (!tah) return;
  const t = tah;
  tah = null;
  if (!t.posun && S.mapOpen) mapClick(e, true);
});
export const mestoOdemceno = () =>
  !!(S.acct && S.acct.pin && (S.acct.dokoncilK || String(S.acct.nick).toLowerCase() === 'test'));
const MAPB = { x: 16, y: 16, w: 200, h: 48 };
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
  if (x >= MAPB.x && x <= MAPB.x + MAPB.w && y >= MAPB.y && y <= MAPB.y + MAPB.h) mapClose();
}
export function drawMap() {
  if (!S.mapOpen) return;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, S.H);
  const mi = img[MAPS[S.mapLvl].im];
  if (S.sqUI) {
    // vycentrovat vybrané místo, když se výběr změnil (klávesnice / nová mapa)
    const L = MAPS[S.mapLvl].locs,
      c = L[S.mapSelL[S.mapLvl]] || L[0],
      klic = S.mapLvl + ':' + S.mapSelL[S.mapLvl];
    if (klic !== posledniVyber) {
      posledniVyber = klic;
      const r0 = mapRozmer();
      panCil = W / 2 - c.x * r0.w;
    }
    if (panCil != null && !tah) {
      mapPan += (panCil - mapPan) * 0.2;
      if (Math.abs(panCil - mapPan) < 0.5) panCil = null;
    }
  }
  const R = mapRozmer();
  if (mi && mi.naturalWidth) ctx.drawImage(mi, R.x, 0, R.w, R.h);
  MAPS[S.mapLvl].locs.forEach((m, mi) => {
    const [x, y] = mapXY(m),
      p = 0.5 + 0.5 * Math.sin(S.animT * 0.12),
      sel = mi === S.mapSelL[S.mapLvl];
    ctx.save();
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
    const tw = ctx.measureText(m.n).width;
    ctx.fillStyle = 'rgba(30,16,6,.82)';
    ctx.fillStyle = sel ? 'rgba(90,50,10,.95)' : 'rgba(30,16,6,.82)';
    ctx.fillRect(x + 22, y - 18, tw + 20, 36);
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = sel ? 3 : 2;
    ctx.strokeRect(x + 22, y - 18, tw + 20, 36);
    txt(m.n, x + 32, y + 8, 24, sel ? '#fff4c0' : '#ffd9a0', 'left', 1);
    ctx.restore();
  });
  ctx.fillStyle = 'rgba(30,16,6,.85)';
  ctx.fillRect(MAPB.x, MAPB.y, MAPB.w, MAPB.h);
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(MAPB.x, MAPB.y, MAPB.w, MAPB.h);
  txt('Zpět (Esc)', MAPB.x + MAPB.w / 2, MAPB.y + 32, 24, '#ffd9a0');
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
      ? 'Vyber: Khazad-dûm (trpaslíci) nebo Moria (skřeti a Gandalf)'
      : 'Vyber Mlžné hory (ostatní místa jsou ve vývoji)') +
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
