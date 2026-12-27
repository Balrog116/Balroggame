/* Vstup – myš a dotyk: kliknutí/tahy na plátně, virtuální joystick, dotyková tlačítka schopností (TP, syncAbilBtns). */
import { S } from './stav.js';
import { ED, edPtr, edZoom } from '../khazad/editor.js';
import { exClose, exLk, exOpen, EXWC } from '../khazad/khazad.js';
import { EX } from '../khazad/svet.js';
import { twClick } from '../khazad/vez.js';
import { preskocProlog } from '../moria/prolog.js';
import { launchIntro } from './uvod.js';
import { DCDV, doDash, doShrink, doWhip, SHRCD, whipCDV } from '../moria/schopnosti.js';
import { netClick } from '../sit/lobby.js';
import { locClick } from '../sit/lokalni.js';
import { LB, lbClick } from '../sit/seznam-her.js';
import { NET, netKey } from '../sit/sit.js';
import { shopClick, shopHit } from '../ucet/obchod.js';
import { navrhClick, navrhWheel } from '../ucet/inventar-navrh.js';
import { skinClick } from '../ucet/skiny.js';
import { boardClick } from '../ucet/zebricek.js';
import { asP, LOC } from './hraci.js';
import { mapClick, MAPS, mapXY } from './mapa-sveta.js';
import { levelyClick, levelyHover } from './levely.js';
import { invClick, invHover } from '../ucet/inventar.js';
import { cpos, goTitle, menuAct, menuHit, musAt, setAct, setHit, tryStart, ucetKlik } from './menu.js';
import { helpNext } from './napoveda.js';
import { pauseClick } from './pauza.js';
import { cv, cvY, touch, W } from './platno.js';
import { PV } from './pv.js';
import { cx, cy } from './util.js';
import { ac } from './zvuk.js';
import { grab } from './vstup.js';
import { SET } from './nastaveni.js';

function setT(e) {
  const r = cv.getBoundingClientRect();
  const x = ((e.clientX - r.left) * W) / r.width;
  // hra na výšku (Moria): okno ukazuje část světa přiblíženou kamerou
  S.target = PV.on && !EX.on ? { x: PV.cam + x / PV.k, y: cvY(e) / PV.k } : { x, y: cvY(e) };
}
cv.addEventListener('pointerdown', e => {
  if (EX.on && S.boardOpen) {
    boardClick(e);
    return;
  }
  if (EX.on) {
    if (ED.on) {
      edPtr(e, 'down');
      return;
    }
    if (!S.paused && twClick(e)) return;
    if (S.paused) pauseClick(e);
    else if ((EX.dead || EX.win) && S.state !== 'video' && (!EX.win || EX.vd)) {
      const [px] = cpos(e);
      if (px < W / 2 && !EX.win && !EX.gst) exOpen();
      else exClose();
    }
    return;
  }
  if (S.mapOpen) {
    mapClick(e);
    return;
  }
  if (LB.open) {
    lbClick(e);
    return;
  }
  if (S.skinOpen) {
    skinClick(e);
    return;
  }
  if (LOC.stage) {
    locClick(e);
    return;
  }
  if (NET.stage) {
    netClick(e);
    return;
  }
  if (S.setOpen) {
    grab();
    const i = setHit(e);
    if (i === 0 && !S.setMode) {
      // posuvník hudby: klik/tah nastaví hlasitost podle polohy
      S.setSel = 0;
      S.musDrag = true;
      musAt(e);
      return;
    }
    if (i >= 0) {
      S.setSel = i;
      setAct(i);
    }
    return;
  }
  if (S.helpOpen) {
    grab();
    helpNext();
    return;
  }
  if (S.invOpen) {
    grab();
    if (S.navrhOpen) navrhClick(e);
    else invClick(e);
    return;
  }
  if (S.lvlOpen) {
    grab();
    levelyClick(e);
    return;
  }
  if (S.shopOpen) {
    grab();
    shopClick(e);
    return;
  }
  if (S.boardOpen) {
    boardClick(e);
    return;
  }
  if (S.nickOpen) return;
  grab();
  ac();
  if (S.state === 'title' && !S.launched) {
    launchIntro();
    return;
  }
  if (S.state === 'title') {
    if (ucetKlik(e)) return;
    const i = menuHit(e);
    if (i >= 0) {
      S.msel = i;
      menuAct(i);
    }
    return;
  }
  if ((S.state === 'over' || S.state === 'win') && S.stateT > 20) {
    const [px2, py2] = cpos(e);
    if (px2 < 220 && py2 > S.H - 90) {
      goTitle();
      return;
    }
  }
  if (S.paused) {
    pauseClick(e);
    return;
  }
  if (S.state === 'prolog') {
    preskocProlog();
    return;
  }
  if (e.pointerType === 'mouse' || touch) {
    tryStart();
    return;
  }
  tryStart();
  S.down = true;
  setT(e);
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (x) {}
  if (S.state === 'play') {
    const now = performance.now();
    if (
      S.lastTap &&
      now - S.lastTap.t < 330 &&
      Math.hypot(S.target.x - S.lastTap.x, S.target.y - S.lastTap.y) < 90
    ) {
      const dx = S.target.x - cx(S.balrog),
        dy = S.target.y - cy(S.balrog),
        l = Math.hypot(dx, dy) || 1;
      doDash([dx / l, dy / l]);
      S.lastTap = null;
    } else S.lastTap = { t: now, x: S.target.x, y: S.target.y };
  }
});
cv.addEventListener('pointermove', e => {
  if (ED.on) {
    edPtr(e, 'move');
    return;
  }
  if (S.mapOpen) {
    const [x, y] = cpos(e);
    MAPS[S.mapLvl].locs.forEach((m, i) => {
      const [mx, my] = mapXY(m);
      if (Math.hypot(x - mx, y - my) < 44) S.mapSelL[S.mapLvl] = i;
    });
    return;
  }
  if (S.setOpen) {
    if (S.musDrag) {
      musAt(e);
      return;
    }
    const i = setHit(e);
    if (i >= 0) S.setSel = i;
    return;
  }
  if (S.invOpen) {
    if (e.pointerType === 'mouse' && !S.navrhOpen) invHover(e);
    return;
  }
  if (S.lvlOpen) {
    if (e.pointerType === 'mouse') levelyHover(e);
    return;
  }
  if (S.shopOpen) {
    const i = shopHit(e);
    if (i >= 0) S.ssel = i;
    return;
  }
  if (S.state === 'title' && !S.nickOpen && !S.boardOpen && !S.helpOpen && !S.invOpen && !S.lvlOpen) {
    const i = menuHit(e);
    if (i >= 0) S.msel = i;
  }
  if (S.down && e.pointerType !== 'mouse') setT(e);
});
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => (S.musDrag = false)));
['pointerup', 'pointercancel'].forEach(t =>
  cv.addEventListener(t, () => {
    S.down = false;
    S.target = null;
  })
);
['pointerup', 'pointercancel', 'pointerleave'].forEach(t =>
  cv.addEventListener(t, () => {
    ED.down = false;
    ED.drag = null;
  })
);
cv.addEventListener(
  'wheel',
  e => {
    if (S.navrhOpen) {
      e.preventDefault();
      return navrhWheel(e.deltaY);
    }
    if (!ED.on) return;
    e.preventDefault();
    const [px, py] = cpos(e);
    edZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, px, py);
  },
  { passive: false }
);
cv.addEventListener('contextmenu', e => {
  if (ED.on) e.preventDefault();
});
const bF = document.getElementById('bF'),
  bD = document.getElementById('bD'),
  bQ = document.getElementById('bQ'),
  bE = document.getElementById('bE'),
  joy = document.getElementById('joy'),
  joyk = document.getElementById('joyk');
let joyId = null;
S.joyX = 0;
S.joyY = 0;
function joyMove(e) {
  const r = joy.getBoundingClientRect(),
    R = (r.width / 2) * 0.78;
  let dx = e.clientX - (r.left + r.width / 2),
    dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > R) {
    dx = (dx / d) * R;
    dy = (dy / d) * R;
  }
  joyk.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  const m = Math.hypot(dx, dy) / R;
  if (m < 0.18) {
    S.joyX = S.joyY = 0;
  } else {
    const k = (m - 0.18) / 0.82 / m;
    S.joyX = (dx / R) * k;
    S.joyY = (dy / R) * k;
  }
}
function joyEnd() {
  joyId = null;
  S.joyX = S.joyY = 0;
  joyk.style.transform = '';
  joy.style.transform = ''; // plovoucí joystick se vrátí na své místo
}
/* Plovoucí joystick: palec nemusí trefit kroužek – stačí sáhnout do volné plochy vlevo dole (na výšku pod herním
   rámečkem, na šířku levá dolní část obrazovky) a joystick se přesune pod prst. Jen při hraní (body.ovl). */
function joyZona(x, y) {
  const wr = document.getElementById('wrap');
  if (!wr) return false;
  const r = wr.getBoundingClientRect(),
    vw = innerWidth,
    vh = innerHeight;
  const xx = SET.lev ? vw - x : x; // leváci: joystick vpravo (Nastavení)
  if (S.balrog3d) return xx < vw * 0.5 && y > vh * (vh > vw ? 0.55 : 0.4); // hra přes celou obrazovku
  if (vh > vw) return y > r.bottom + 8 && xx < vw * 0.55; // na výšku: pod hrou, levá půlka
  return xx < vw * 0.4 && y > vh * 0.45; // na šířku: levý dolní roh
}
addEventListener(
  'pointerdown',
  e => {
    if (!touch || joyId !== null || !document.body.classList.contains('ovl')) return;
    const t = e.target;
    if (t && t.closest && t.closest('#joy,#btns,button,input,#nickbox')) return;
    if (!joyZona(e.clientX, e.clientY)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    ac();
    joy.style.transform = '';
    const r = joy.getBoundingClientRect();
    joy.style.transform =
      'translate(' + (e.clientX - r.left - r.width / 2) + 'px,' + (e.clientY - r.top - r.height / 2) + 'px)';
    joyId = e.pointerId;
    try {
      joy.setPointerCapture(e.pointerId);
    } catch (x) {}
    joyMove(e);
  },
  true
);
joy.addEventListener('pointerdown', e => {
  e.preventDefault();
  ac();
  joyId = e.pointerId;
  try {
    joy.setPointerCapture(e.pointerId);
  } catch (x) {}
  joyMove(e);
});
joy.addEventListener('pointermove', e => {
  if (e.pointerId === joyId) joyMove(e);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t =>
  joy.addEventListener(t, e => {
    if (e.pointerId === joyId) joyEnd();
  })
);
// pojistka pro plovoucí joystick, kdyby prohlížeč nepřesměroval prst na #joy (setPointerCapture)
addEventListener('pointermove', e => {
  if (e.pointerId === joyId && e.target !== joy) joyMove(e);
});
['pointerup', 'pointercancel'].forEach(t =>
  addEventListener(t, e => {
    if (e.pointerId === joyId) joyEnd();
  })
);
export const TP = { f: 0, d: 0, q: 0, e: 0 };
bD.addEventListener('pointerdown', e => {
  e.preventDefault();
  ac();
  if (EX.on) {
    TP.d = 1;
    return;
  }
  doDash();
});
bQ.addEventListener('pointerdown', e => {
  e.preventDefault();
  ac();
  if (EX.on) {
    TP.q = 1;
    return;
  }
  doShrink();
});
bE.addEventListener('pointerdown', e => {
  e.preventDefault();
  ac();
  if (EX.on) {
    TP.e = 1;
    return;
  }
  doWhip();
});
bF.addEventListener('pointerdown', e => {
  e.preventDefault();
  ac();
  S.fireHeld = true;
  if (EX.on) TP.f = 1;
  if (NET.on && !NET.host) netKey('f');
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(t =>
  bF.addEventListener(t, () => (S.fireHeld = false))
);
const _bs = new Map();
function setBtn(b, show, r, act) {
  const st = _bs.get(b) || {};
  if (st.show !== show) {
    st.show = show;
    b.style.display = show ? '' : 'none';
  }
  const rr = Math.round(Math.max(0, Math.min(1, r)) * 50) / 50;
  if (st.r !== rr) {
    st.r = rr;
    b.style.setProperty('--r', rr);
  }
  if (st.act !== act) {
    st.act = act;
    b.classList.toggle('act', act);
  }
  _bs.set(b, st);
}
export function syncAbilBtns() {
  if (S.state !== 'play' && (S.joyX || S.joyY)) joyEnd();
  if (!touch) return;
  setBtn(
    bF,
    true,
    S.flame ? 1 - S.flame.t / S.flame.dur : S.fireCD > 0 ? 1 - S.fireCD / S.FCD : 1,
    !!S.flame
  );
  setBtn(bD, S.UP.dash > 0, S.dashCD > 0 ? 1 - S.dashCD / Math.max(1, DCDV()) : 1, S.dashT > 0);
  setBtn(
    bQ,
    S.UP.mensi > 0,
    S.shrinkT > 0 ? 1 : S.shrinkCD > 0 ? 1 - S.shrinkCD / SHRCD() : 1,
    S.shrinkT > 0
  );
  setBtn(bE, S.UP.bic > 0, S.whipT > 0 ? 1 : S.whipCD > 0 ? 1 - S.whipCD / whipCDV() : 1, S.whipT > 0);
}
export function exSyncBtns() {
  if (!touch || (EX.np > 1 && !NET.on)) return;
  if (EX.gst && S.curP !== NET.me) return asP(NET.me, exSyncBtns);
  setBtn(bF, true, EX.fl > 0 ? EX.fl / S.KFD : EX.flC > 0 ? 1 - EX.flC / (EX.flT || S.FCD) : 1, EX.fl > 0);
  setBtn(bE, !exLk('bic'), EX.wh > 0 ? 1 : EX.whC > 0 ? 1 - EX.whC / EXWC() : 1, EX.wh > 0);
  setBtn(bD, !exLk('dash'), EX.dC > 0 ? 1 - EX.dC / DCDV() : 1, EX.dT > 0);
  setBtn(bQ, !exLk('mensi'), EX.sh > 0 ? 1 : EX.shC > 0 ? 1 - EX.shC / SHRCD() : 1, EX.sh > 0);
}
