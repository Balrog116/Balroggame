/* Vstup: klávesnice, gamepad, myš/dotyk, virtuální joystick a dotyková tlačítka. */
import { S } from './stav.js';
import { ED, edKey, edOpen, edPtr, edZoom, exIsTest } from '../khazad/editor.js';
import { EXWC, exClose, exLk, exOpen } from '../khazad/khazad.js';
import { EX } from '../khazad/svet.js';
import { twClick } from '../khazad/vez.js';
import { p2do, reviveKey } from '../moria/coop.js';
import { preskocProlog } from '../moria/prolog.js';
import { launchIntro } from './uvod.js';
import { DCDV, SHRCD, doDash, doShrink, doWhip, whipCDV } from '../moria/schopnosti.js';
import { netClick } from '../sit/lobby.js';
import { locClick, locKey, locStart, locToggleKb } from '../sit/lokalni.js';
import { LB, lbClick, lbKey } from '../sit/seznam-her.js';
import { NET, hostStart, leaveOnline, netKey, netLeave, sendLobby } from '../sit/sit.js';
import { UPG, buyUpg, shopClick, shopHit } from '../ucet/obchod.js';
import { navrhClick, navrhKey, navrhWheel } from '../ucet/inventar-navrh.js';
import { skinChoose, skinClick, skinClose } from '../ucet/skiny.js';
import { askNick } from '../ucet/ucet.js';
import { boardClick, boardKey, openBoard } from '../ucet/zebricek.js';
import { LOC, asP } from './hraci.js';
import { MAPS, mapClick, mapClose, mapGo, mapMove, mapXY } from './mapa-sveta.js';
import { MED, mapaTest, medKey, medOpen } from './mapa-editor.js';
import { levelyClick, levelyClose, levelyHover, levelyKey, levelySpust } from './levely.js';
import {
  invClick,
  invClose,
  invHover,
  invKey,
  invPosun,
  invPouzij,
  invSkinKrok,
  invSkupina
} from '../ucet/inventar.js';
import {
  cpos,
  goTitle,
  menuAct,
  menuHit,
  menuZpet,
  mn,
  ucetKlik,
  musAt,
  musStep,
  sItems,
  setAct,
  setHit,
  tryStart
} from './menu.js';
import { helpNext } from './napoveda.js';
import { SET } from './nastaveni.js';
import { toggleFS } from './obrazovka.js';
import { pItems, pauseAct, pauseClick, setPause } from './pauza.js';
import { W, cv, touch } from './platno.js';
import { cx, cy, varuj } from './util.js';
import { skipVideo } from './video.js';
import { ac, setMute } from './zvuk.js';

let padX = 0,
  padY = 0,
  padOld = {};
S.padRef = null;
export function inputDir() {
  if (NET.on && NET.host && S.curP >= 1) return [NET.rin[S.curP].dx, NET.rin[S.curP].dy];
  if (S.coop && !NET.on) {
    const d = LOC.dev[S.curP];
    if (d === 'k1' || d === 'k2') {
      const k = S.keys,
        a = d === 'k1';
      let x = (a ? k.KeyD : k.ArrowRight ? 1 : 0) ? 1 : 0;
      x = ((a ? k.KeyD : k.ArrowRight) ? 1 : 0) - ((a ? k.KeyA : k.ArrowLeft) ? 1 : 0);
      const y = ((a ? k.KeyS : k.ArrowDown) ? 1 : 0) - ((a ? k.KeyW : k.ArrowUp) ? 1 : 0),
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    }
    const q = LOC.pin[S.curP];
    return q ? [q.x, q.y] : [0, 0];
  }
  let dx = 0,
    dy = 0;
  const lc = S.coop && !NET.on,
    k = S.keys,
    p2 = lc && S.curP === 1,
    L = lc ? (p2 ? k.ArrowLeft : k.KeyA) : k.ArrowLeft || k.KeyA,
    R = lc ? (p2 ? k.ArrowRight : k.KeyD) : k.ArrowRight || k.KeyD,
    U = lc ? (p2 ? k.ArrowUp : k.KeyW) : k.ArrowUp || k.KeyW,
    D = lc ? (p2 ? k.ArrowDown : k.KeyS) : k.ArrowDown || k.KeyS;
  if (L) dx--;
  if (R) dx++;
  if (U) dy--;
  if (D) dy++;
  if (p2) {
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  }
  if (!dx && !dy && S.target) {
    const ex = S.target.x - cx(S.balrog),
      ey = S.target.y - cy(S.balrog),
      d = Math.hypot(ex, ey);
    if (d > 10) return [ex / d, ey / d];
  }
  if (!dx && !dy && (S.joyX || S.joyY)) return [S.joyX, S.joyY];
  if (!dx && !dy && (padX || padY)) {
    const m = Math.min(1, Math.hypot(padX, padY));
    const l = Math.hypot(padX, padY) || 1;
    return [(padX / l) * m, (padY / l) * m];
  }
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}
window.addEventListener('keydown', e => {
  if (e.target && (e.target.id === 'nick' || e.target.id === 'pin')) return;
  if (LB.open) {
    e.preventDefault();
    if (!e.repeat) lbKey(e);
    return;
  }
  if (LOC.stage) {
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Escape') LOC.stage = '';
      else if (e.code === 'KeyK') locToggleKb();
      else if (e.code === 'KeyM') LOC.map = LOC.map === 'k' ? 'm' : 'k';
      else if (e.code === 'Enter' || e.code === 'Space') locStart();
    }
    return;
  }
  if (NET.stage) {
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Escape') netLeave();
      else if (e.code === 'KeyM' && NET.host && NET.stage === 'wait') {
        NET.map = NET.map === 'k' ? 'm' : 'k';
        sendLobby();
      } else if (e.code === 'Enter' || e.code === 'Space') hostStart();
    }
    return;
  }
  if (EX.on && !S.paused) {
    e.preventDefault();
    S.keys[e.code] = true;
    if (!e.repeat) {
      if (ED.on) edKey(e);
      else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (EX.dead || EX.win) exClose();
        else {
          for (const q in S.keys) S.keys[q] = false;
          setPause(true);
        }
      } else if (e.code === 'KeyG') {
        if (exIsTest()) edOpen();
      }
    } else if (ED.on && e.code === 'Tab') {
    }
    return;
  }
  if (S.mapOpen) {
    e.preventDefault();
    const c = e.code;
    // editor poloh míst (jen účet TEST): G zapne, v editoru jdou klávesy jen do něj
    if (MED.on) {
      medKey(e);
      return;
    }
    if (c === 'KeyG' && !e.repeat && mapaTest()) {
      medOpen();
      return;
    }
    if (c === 'ArrowLeft' || c === 'KeyA') mapMove(-1, 0);
    else if (c === 'ArrowRight' || c === 'KeyD') mapMove(1, 0);
    else if (c === 'ArrowUp' || c === 'KeyW') mapMove(0, -1);
    else if (c === 'ArrowDown' || c === 'KeyS') mapMove(0, 1);
    else if (!e.repeat) {
      if (c === 'Escape') mapClose();
      else if (c === 'Enter' || c === 'Space') mapGo();
    }
    return;
  }
  if (S.skinOpen) {
    e.preventDefault();
    if (e.repeat) return;
    const c = e.code;
    if (c === 'Escape') skinClose();
    else if (c === 'ArrowLeft' || c === 'KeyA') S.skinSel = Math.max(0, S.skinSel - 1);
    else if (c === 'ArrowRight' || c === 'KeyD') S.skinSel = Math.min(2, S.skinSel + 1);
    else if (c === 'Enter' || c === 'Space') skinChoose(S.skinSel);
    return;
  }
  if (S.setOpen) {
    e.preventDefault();
    if (e.repeat) return;
    const c = e.code,
      n = sItems().length;
    if (c === 'Escape') S.setOpen = false;
    else if (c === 'ArrowUp' || c === 'KeyW') S.setSel = (S.setSel + n - 1) % n;
    else if (c === 'ArrowDown' || c === 'KeyS') S.setSel = (S.setSel + 1) % n;
    else if (c === 'Enter' || c === 'Space') setAct(S.setSel);
    else if ((c === 'ArrowLeft' || c === 'KeyA') && S.setSel === 0 && !S.setMode) musStep(-10);
    else if ((c === 'ArrowRight' || c === 'KeyD') && S.setSel === 0 && !S.setMode) musStep(10);
    return;
  }
  if (S.helpOpen) {
    e.preventDefault();
    if (e.repeat) return;
    const c = e.code;
    if (c === 'Escape' || c === 'KeyB') S.helpOpen = false;
    else if (c === 'ArrowLeft' || c === 'KeyA') S.helpPage = Math.max(0, S.helpPage - 1);
    else if (c === 'Space' || c === 'Enter' || c === 'ArrowRight' || c === 'KeyD') helpNext();
    return;
  }
  if (S.invOpen) {
    e.preventDefault();
    if (S.navrhOpen) navrhKey(e.code);
    else if (!e.repeat || e.code.startsWith('Arrow')) invKey(e.code);
    return;
  }
  if (S.lvlOpen) {
    e.preventDefault();
    if (!e.repeat) levelyKey(e.code);
    return;
  }
  if (S.shopOpen) {
    e.preventDefault();
    if (e.repeat && !['ArrowUp', 'ArrowDown'].includes(e.code)) return;
    const c = e.code;
    if (c === 'Escape' || c === 'KeyB') S.shopOpen = false;
    else if (c === 'ArrowUp' || c === 'KeyW') S.ssel = (S.ssel + UPG.length - 1) % UPG.length;
    else if (c === 'ArrowDown' || c === 'KeyS') S.ssel = (S.ssel + 1) % UPG.length;
    else if (c === 'Enter' || c === 'Space') buyUpg(S.ssel);
    return;
  }
  if (S.boardOpen) {
    e.preventDefault();
    if (!e.repeat) boardKey(e.code);
    return;
  }
  if (S.helpOpen) {
    e.preventDefault();
    if (!e.repeat && ['Space', 'Enter', 'Escape', 'KeyB'].includes(e.code)) {
      S.helpOpen = false;
    }
    return;
  }
  if (
    e.code === 'KeyB' &&
    S.launched &&
    S.state !== 'play' &&
    S.state !== 'prolog' &&
    S.state !== 'video' &&
    !S.paused
  ) {
    openBoard();
    return;
  }
  if (
    e.code === 'KeyN' &&
    S.launched &&
    (S.state === 'title' || S.state === 'over' || S.state === 'win') &&
    !S.nickOpen
  ) {
    askNick();
    return;
  }
  if ((S.state === 'over' || S.state === 'win') && e.code === 'Escape') {
    goTitle();
    return;
  }
  if (S.state === 'title' && !S.launched && !S.nickOpen) {
    e.preventDefault();
    if (!e.repeat) launchIntro();
    return;
  }
  if (S.state === 'title' && !S.nickOpen && !EX.on) {
    const c = e.code;
    if (c === 'ArrowUp' || c === 'KeyW') {
      S.msel = (S.msel + mn() - 1) % mn();
      e.preventDefault();
      return;
    }
    if (c === 'ArrowDown' || c === 'KeyS') {
      S.msel = (S.msel + 1) % mn();
      e.preventDefault();
      return;
    }
    if ((c === 'Enter' || c === 'Space') && !e.repeat) {
      e.preventDefault();
      menuAct(S.msel);
      return;
    }
    if ((c === 'Escape' || c === 'Backspace') && !e.repeat && menuZpet()) {
      e.preventDefault();
      return;
    }
  }
  if (NET.on && e.code === 'Escape' && S.state === 'play') {
    e.preventDefault();
    if (!e.repeat) {
      const n = performance.now();
      if (n - NET.escT < 1500) leaveOnline();
      else {
        NET.escT = n;
        NET.note = { s: 'Esc ještě jednou = opustit hru', t: 100 };
      }
    }
    return;
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && (S.paused || S.state === 'play')) {
    e.preventDefault();
    if (!e.repeat) setPause(!S.paused);
    return;
  }
  if (S.paused) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      S.psel = (S.psel + pItems().length - 1) % pItems().length;
      S.pc = false;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      S.psel = (S.psel + 1) % pItems().length;
      S.pc = false;
    } else if (e.code === 'Enter' || e.code === 'Space') pauseAct(S.psel);
    else if (e.code === 'KeyM') pauseAct(1);
    else if (e.code === 'KeyF') pauseAct(2);
    return;
  }
  if (S.state === 'prolog') {
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') preskocProlog();
    }
    return;
  }
  if (S.state === 'video') {
    e.preventDefault();
    if (!e.repeat && ['Space', 'Enter', 'Escape'].includes(e.code)) skipVideo();
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  S.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Enter') tryStart();
  if (S.coop && !NET.on) locKey(e);
  else {
    if (e.code === 'ShiftLeft') doDash();
    else if (e.code === 'ShiftRight') {
      if (S.coop && !NET.on) p2do(() => doDash());
      else doDash();
    }
    if (!e.repeat && e.code === 'KeyQ') doShrink();
    if (!e.repeat && e.code === 'KeyE' && !reviveKey(0, 'w')) doWhip();
    if (NET.on && !NET.host && !e.repeat && e.code === 'Space') netKey('f');
    if (S.coop && !e.repeat) {
      if (!NET.on) {
        if (e.code === 'Comma') p2do(() => doShrink());
        if (e.code === 'Period' && !reviveKey(1, 'w')) p2do(() => doWhip());
        if (e.code === 'Enter' || e.code === 'NumpadEnter') reviveKey(1, 'f');
      }
      if (e.code === 'Space') reviveKey(0, 'f');
    }
  }
  if (e.code === 'KeyM') setMute(!S.muted);
  if (e.code === 'KeyF') toggleFS();
});
window.addEventListener('keyup', e => (S.keys[e.code] = false));
export function pollPad() {
  if (S.zvukyOpen || S.ereborOpen) return; // porovnání zvuků (HTML vrstva) – ovladač nesmí hýbat menu pod ním
  const L = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const x of L)
    if (x && x.connected) {
      gp = x;
      break;
    }
  if (!gp) {
    padX = padY = 0;
    S.padRef = null;
    document.body.classList.remove('pad');
    return;
  }
  S.padRef = gp;
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  let x = gp.axes[0] || 0,
    y = gp.axes[1] || 0;
  const m = Math.hypot(x, y);
  if (m < 0.22) {
    x = y = 0;
  } else {
    const s = (m - 0.22) / 0.78 / m;
    x *= s;
    y *= s;
  }
  if (b(14)) x = -1;
  if (b(15)) x = 1;
  if (b(12)) y = -1;
  if (b(13)) y = 1;
  padX = x;
  padY = y;
  const now = {
    pause: b(8) || b(9) || b(16) || b(17),
    up: y < -0.5,
    dn: y > 0.5,
    lf: x < -0.5,
    rt: x > 0.5,
    fire: b(0) || b(7) || (b(5) && false),
    dash: b(1) || b(5) || b(4) || b(6),
    tri: b(3),
    sq: b(2),
    start: b(9) || b(0)
  };
  const pr = k => now[k] && !padOld[k];
  document.body.classList.toggle('pad', true);
  if (EX.on && !S.paused) {
    if (pr('pause') || pr('start')) {
      if (EX.dead || EX.win) exClose();
      else setPause(true);
    }
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.mapOpen) {
    if (!MED.on) {
      // v editoru míst ovladač nic nedělá
      if (pr('lf')) mapMove(-1, 0);
      else if (pr('rt')) mapMove(1, 0);
      else if (pr('up')) mapMove(0, -1);
      else if (pr('dn')) mapMove(0, 1);
      else if (pr('dash') || pr('pause')) mapClose();
      else if (pr('fire') || pr('start')) mapGo();
    }
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.skinOpen) {
    if (pr('lf')) S.skinSel = Math.max(0, S.skinSel - 1);
    if (pr('rt')) S.skinSel = Math.min(2, S.skinSel + 1);
    if (pr('fire')) skinChoose(S.skinSel);
    if (pr('dash') || pr('pause')) skinClose();
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.setOpen) {
    if (pr('up')) S.setSel = (S.setSel + sItems().length - 1) % sItems().length;
    if (pr('dn')) S.setSel = (S.setSel + 1) % sItems().length;
    if (pr('fire')) setAct(S.setSel);
    if (pr('dash') || pr('pause')) S.setOpen = false;
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.helpOpen) {
    if (pr('start') || pr('fire')) helpNext();
    if (pr('dash') || pr('pause')) S.helpOpen = false;
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.lvlOpen) {
    if (pr('up')) levelyKey('ArrowUp');
    if (pr('dn')) levelyKey('ArrowDown');
    if (pr('fire') || pr('start')) levelySpust(S.lvlSel);
    if (pr('dash') || pr('pause')) levelyClose();
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.invOpen && S.navrhOpen) return;
  if (S.invOpen) {
    if (pr('lf')) invPosun(-1, 0);
    if (pr('rt')) invPosun(1, 0);
    if (pr('up')) invPosun(0, -1);
    if (pr('dn')) invPosun(0, 1);
    if (pr('fire')) invPouzij(S.invSel);
    if (pr('tri')) invSkinKrok(-1);
    if (pr('sq')) invSkinKrok(1);
    if (pr('start')) invSkupina();
    if (pr('dash') || pr('pause')) invClose();
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.shopOpen) {
    if (pr('up')) S.ssel = (S.ssel + UPG.length - 1) % UPG.length;
    if (pr('dn')) S.ssel = (S.ssel + 1) % UPG.length;
    if (pr('fire')) buyUpg(S.ssel);
    if (pr('dash') || pr('pause')) S.shopOpen = false;
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.boardOpen) {
    if (pr('up')) boardKey('ArrowUp');
    else if (pr('dn')) boardKey('ArrowDown');
    else if (pr('start') || pr('fire')) boardKey('Enter');
    else if (pr('dash') || pr('pause')) boardKey('Escape');
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.helpOpen) {
    if (pr('start') || pr('fire') || pr('dash') || pr('pause')) {
      S.helpOpen = false;
    }
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.nickOpen || NET.stage || LOC.stage || LB.open) {
    padOld = now;
    return;
  }
  if (pr('pause') && (S.paused || S.state === 'play')) {
    setPause(!S.paused);
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.paused) {
    if (pr('up')) {
      S.psel = (S.psel + pItems().length - 1) % pItems().length;
      S.pc = false;
    }
    if (pr('dn')) {
      S.psel = (S.psel + 1) % pItems().length;
      S.pc = false;
    }
    if (pr('fire')) pauseAct(S.psel);
    padOld = now;
    S.padHeldFire = false;
    return;
  }
  if (S.state === 'prolog') {
    if (pr('start') || pr('fire') || (b(8) && !padOld.sel)) preskocProlog();
  } else if (S.state === 'video') {
    if (pr('start') || pr('fire') || pr('dash')) skipVideo();
  } else if (S.state === 'title' && !S.launched) {
    if (pr('start') || pr('fire') || pr('dash')) launchIntro();
  } else if (S.state === 'title') {
    if (pr('up')) S.msel = (S.msel + mn() - 1) % mn();
    if (pr('dn')) S.msel = (S.msel + 1) % mn();
    if (pr('fire') || pr('start')) menuAct(S.msel);
    if (pr('dash')) menuZpet();
  } else {
    if (S.state === 'play' && !(S.coop && !NET.on)) {
      if (pr('tri')) doShrink();
      if (pr('sq')) doWhip();
    }
    if (NET.on && !NET.host && pr('fire')) netKey('f');
    if (pr('start') || pr('fire')) tryStart();
    if (pr('dash')) {
      if (S.state === 'over' || S.state === 'win') goTitle();
      else if (!(S.coop && !NET.on)) doDash();
    }
  }
  padOld = now;
  padOld.sel = b(8);
  S.padHeldFire = now.fire && S.state === 'play';
}
S.padHeldFire = false;
export function rumble(ms) {
  if (!SET.rum) return;
  try {
    const a = S.padRef && S.padRef.vibrationActuator;
    if (a && a.playEffect)
      a.playEffect('dual-rumble', {
        startDelay: 0,
        duration: Math.min(4500, ms),
        weakMagnitude: 0.25,
        strongMagnitude: 0.12
      }).catch(() => {});
  } catch (e) {
    varuj('zaklad/vstup', e);
  }
}
window.addEventListener('blur', () => {
  S.keys = {};
  S.fireHeld = false;
});
export function grab() {
  if (S.nickOpen) return;
  try {
    window.focus();
    cv.focus({ preventScroll: true });
  } catch (x) {}
}
document.addEventListener('pointerdown', grab, true);
document.addEventListener('mousedown', grab, true);
grab();
function setT(e) {
  const r = cv.getBoundingClientRect();
  S.target = { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * S.H) / r.height };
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
}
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
