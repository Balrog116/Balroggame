/* Hlavní menu, nastavení, profil, úvodní obrazovka. */
import { S } from './stav.js';
import { BUILD } from '../config.js';
import { EX } from '../khazad/svet.js';
import { contEndless, startGame } from '../moria/hra.js';
import { locOpen } from '../sit/lokalni.js';
import { LB, lbOpen, lbShut } from '../sit/seznam-her.js';
import { NET, netHost, netLeave } from '../sit/sit.js';
import { SKINS } from '../ucet/skiny.js';
import { askNick, odhlasit } from '../ucet/ucet.js';
import { levelyOpen } from './levely.js';
import { openBoard } from '../ucet/zebricek.js';
import { di, fbtn, fimg, img, txt } from './grafika.js';
import { LOC } from './hraci.js';
import { worldOpen } from './mapa-sveta.js';
import { prologPredMapou } from '../moria/prolog.js';
import { LVN, SET, saveSet } from './nastaveni.js';
import { toggleFS } from './obrazovka.js';
import { W, ctx, cv, touch, vOff } from './platno.js';
import { vid } from './video.js';
import { rumble } from './vstup.js';
import { ac, menuTik, setMute } from './zvuk.js';
import { zvukyOpen } from './porovnani-zvuku.js';
import { mestoOpen } from '../mesto/mesto.js';
import { mestoOdemceno } from './mapa-sveta.js';
import { invOpen } from '../ucet/inventar.js';
import { varuj } from './util.js';

export function tryStart() {
  if (S.nickOpen || S.boardOpen || S.helpOpen || (NET.on && !NET.host)) return;
  if (S.state === 'win' && S.stateT > 40) {
    contEndless();
    return;
  }
  if ((S.state === 'over' || S.state === 'win') && S.stateT > 40) {
    if (!S.acct) askNick(startGame);
    else startGame();
  }
}
export function goTitle() {
  EX.on = false;
  EX.gst = false;
  if (NET.on) netLeave();
  LOC.stage = '';
  S.skinOpen = false;
  LB.open && lbShut();
  S.mapOpen = false;
  S.state = 'title';
  S.stateT = 0;
  S.msel = 0;
  S.menuSub = 0;
  S.boardOpen = S.helpOpen = S.setOpen = S.invOpen = S.lvlOpen = S.ucetMenu = false;
}
S.menuSub = 0; // 0 = hlavní menu, 1 = podmenu Hra
S.menuMsg = '';
S.menuMsgT = 0;
export const mn = () => menuItems().length,
  MBOX = i => ({ x: W / 2 - 170, y: 338 + i * 58, w: 340, h: 48 }); // pod hlavou Balroga na pozadí
// Esc / B v menu: z podmenu Hra zpět do hlavního menu
export function menuZpet() {
  if (!S.menuSub) return false;
  S.menuSub = 0;
  S.msel = 0;
  return true;
}
S.setOpen = false;
S.setSel = 0;
S.helpPage = 0;
S.setMode = 0;
export const OO = v => (v ? 'zapnuto' : 'vypnuto'),
  SITEMS = [
    () => 'Zvuk celkově: ' + (S.muted ? 'vypnutý' : 'zapnutý'),
    () => 'Hudba: ' + SET.mv + ' %',
    () => 'Efekty: ' + LVN[SET.sfx],
    () => 'Vibrace ovladače: ' + OO(SET.rum),
    () => 'Otřesy obrazovky: ' + OO(SET.shk),
    () => 'Zobrazit FPS: ' + OO(SET.fps),
    () => 'Celá obrazovka: ' + OO(document.body.classList.contains('fs')),
    () => 'Porovnat zvuky (nové)',
    () => 'Zpět'
  ],
  TWOITEMS = [
    () => 'Lokálně',
    () => 'Hostovat online',
    () => 'Připojit se',
    () => 'Barva: ' + ['zlatá', 'modrá', 'zelená', 'červená'][S.mSkin],
    () => 'Zpět'
  ],
  sItems = () => (S.setMode ? TWOITEMS : SITEMS),
  SBOX = i => {
    const n = sItems().length,
      c = n > 5,
      d = n > 8; // 9 položek: hustší řádky, ať se vejdou nad nápovědu dole
    return {
      x: W / 2 - 190,
      y: (d ? 200 : c ? 215 : 250) + i * (d ? 56 : c ? 62 : 84),
      w: 380,
      h: d ? 48 : c ? 52 : 62
    };
  };
function twoAct(i) {
  ac();
  if (i === 3) {
    // barva Balroga
    S.mSkin = (S.mSkin + 1) % 4;
    try {
      localStorage.setItem('balrog_mskin', S.mSkin);
    } catch (e) {
      varuj('zaklad/menu', e);
    }
    return;
  }
  S.setOpen = false;
  if (i === 4) return;
  if (i === 0) {
    if (!S.acct) askNick(locOpen);
    else locOpen();
  } else if (i === 1) {
    if (!S.acct) askNick(netHost);
    else netHost();
  } else {
    if (!S.acct) askNick(lbOpen);
    else lbOpen();
  }
}
export function setAct(i) {
  if (S.setMode === 1) {
    twoAct(i);
    return;
  }
  ac();
  if (i === 0) {
    setMute(!S.muted);
    if (vid) vid.muted = S.muted;
  } else if (i === 1) {
    musStep(SET.mv >= 100 ? -100 : 10); // Enter: +10 %, od 100 % zpět na 0
  } else if (i === 2) {
    SET.sfx = (SET.sfx + 1) % 4;
    saveSet();
    menuTik();
  } else if (i === 3) {
    SET.rum = SET.rum ? 0 : 1;
    saveSet();
    if (SET.rum) rumble(300);
  } else if (i === 4) {
    SET.shk = SET.shk ? 0 : 1;
    saveSet();
  } else if (i === 5) {
    SET.fps = SET.fps ? 0 : 1;
    saveSet();
  } else if (i === 6) toggleFS();
  else if (i === 7) {
    // porovnání zvuků; po zavření zpět do Nastavení na stejnou položku
    S.setOpen = false;
    zvukyOpen(() => {
      S.setOpen = true;
      S.setMode = 0;
      S.setSel = 7;
    });
  } else S.setOpen = false;
}
// posuvník hlasitosti hudby (Nastavení): změna o d procent, nebo nastavení podle polohy ukazatele
export function musStep(d) {
  SET.mv = Math.max(0, Math.min(100, Math.round(SET.mv + d)));
  saveSet();
}
export function musAt(e) {
  const [x] = cpos(e),
    b = SBOX(1);
  SET.mv = Math.max(0, Math.min(100, Math.round(((x - b.x) / b.w) * 10) * 10));
  saveSet();
}
export function setHit(e) {
  const [x, y] = cpos(e);
  for (let i = 0; i < sItems().length; i++) {
    const b = SBOX(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  return -1;
}
export function drawSet() {
  if (!S.setOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,1)';
  ctx.fillRect(0, 0, W, S.H);
  if (S.setMode === 1) {
    const z = 230,
      P = [
        [10, S.H - z - 10, 0],
        [W - z - 10, S.H - z - 10, 2],
        [10, 70, 3],
        [W - z - 10, 70, 4]
      ];
    P.forEach((p, k) => {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.translate(p[0] + (p[0] > W / 2 ? z : 0), p[1]);
      if (p[0] > W / 2) ctx.scale(-1, 1);
      const sk = k === 0 ? SKINS[0] : SKINS[p[2]];
      di(fimg(img[sk.im], sk.flt), 0, 0, z, z);
      ctx.restore();
    });
  }
  txt(S.setMode ? 'Více hráčů' : 'Nastavení', W / 2, 150, 60, '#ff9a2e', 0, 1);
  if (S.setMode === 1) txt('max 4 hráči', W / 2, 198, 26, '#ffd9a0');
  sItems().forEach((f, i) => {
    const b = SBOX(i),
      s = i === S.setSel;
    fbtn(b, s);
    txt(f(), W / 2, b.y + b.h / 2 + (i === 1 && !S.setMode ? 4 : 10), 28, s ? '#fff' : '#ffd9a0');
    if (i === 1 && !S.setMode) {
      // posuvník hlasitosti hudby pod popiskem
      const sx = b.x + 30,
        sw = b.w - 60,
        sy = b.y + b.h - 11;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(sx, sy, sw, 6);
      ctx.fillStyle = '#ff9a2e';
      ctx.fillRect(sx, sy, (sw * SET.mv) / 100, 6);
      ctx.fillStyle = '#fff4c0';
      ctx.beginPath();
      ctx.arc(sx + (sw * SET.mv) / 100, sy + 3, 7, 0, 6.2832);
      ctx.fill();
    }
  });
  txt(touch ? 'Ťukni na volbu' : '↑↓ + Enter  ·  Esc – zpět', W / 2, S.H - 70, 22, '#bbb');
  ctx.restore();
}
const HLAVNI = ['Hra', 'Více hráčů', 'Příběh', 'Nápověda', 'Nastavení'],
  HRA = ['Levely', 'Mapa', 'Stíny Středozemě', 'Obchod', 'Inventář', 'Žebříčky', 'Zpět'];
function menuItems() {
  return S.menuSub ? HRA : HLAVNI;
}
function menuZprava(s) {
  S.menuMsg = s;
  S.menuMsgT = performance.now();
}
function hraAct(i) {
  if (i === 0) {
    if (!S.acct) askNick(levelyOpen);
    else levelyOpen();
    return;
  }
  i--;
  if (i === 0) {
    // poprvé po spuštění hry: nejdřív prolog, pak mapa
    const hraj = () => (S.proSeen ? worldOpen() : prologPredMapou(worldOpen));
    if (!S.acct) askNick(hraj);
    else hraj();
  } else if (i === 1) {
    // Stíny Středozemě (město Khazad-dûm) – odemkne ho Durinův prsten
    const mesto = () => {
      if (mestoOdemceno()) mestoOpen();
      else menuZprava('Stíny Středozemě odemkneš poražením Durina v Khazad-dûmu');
    };
    if (!S.acct) askNick(mesto);
    else mesto();
  } else if (i === 2) {
    S.shopOpen = true;
    S.ssel = 0;
    S.shopMsg = '';
  } else if (i === 3) invOpen();
  else if (i === 4) openBoard();
  else menuZpet();
}
export function menuAct(i) {
  ac();
  if (S.menuSub) {
    hraAct(i);
    return;
  }
  if (i === 0) {
    S.menuSub = 1;
    S.msel = 0;
  } else if (i === 1) {
    S.setOpen = true;
    S.setMode = 1;
    S.setSel = 0;
  } else if (i === 2) {
    try {
      const w = window.open('pribeh.html', '_blank');
      if (!w) location.href = 'pribeh.html';
    } catch (e) {
      location.href = 'pribeh.html';
    }
  } else if (i === 3) {
    S.helpOpen = true;
    S.helpPage = 0;
  } else {
    S.setOpen = true;
    S.setMode = 0;
    S.setSel = 0;
  }
}
export function cpos(e) {
  const r = cv.getBoundingClientRect();
  let x = ((e.clientX - r.left) * W) / r.width,
    y = ((e.clientY - r.top) * S.H) / r.height - vOff();
  if (S.vk !== 1 && vOff()) {
    x = (x - W / 2) / S.vk + W / 2;
    y = (y - 400) / S.vk + 400;
  }
  return [x, y];
}
export function menuHit(e) {
  const [x, y] = cpos(e);
  for (let i = 0; i < mn(); i++) {
    const b = MBOX(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  return -1;
}
export function drawMenu() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.6)';
  ctx.fillRect(0, -S.vo, W, S.H + 2 * S.vo);
  // menší logo nad hlavou Balroga na pozadí
  const logo = img.logoBalrog;
  if (logo && logo.naturalWidth) {
    const lw = 330,
      lh = (lw * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, (W - lw) / 2, 56 - lh / 2, lw, lh);
  } else txt('Balrog', W / 2, 80, 64, '#ff9a2e', 0, 1);
  drawUcet();
  menuItems().forEach((s, i) => {
    const b = MBOX(i),
      sel = i === S.msel;
    fbtn(b, sel);
    txt(s, W / 2, b.y + b.h / 2 + 10, 28, sel ? '#fff' : '#ffd9a0');
  });
  const zt = performance.now() - S.menuMsgT;
  if (S.menuMsg && zt < 3500) {
    ctx.globalAlpha = Math.min(1, (3500 - zt) / 500);
    txt(S.menuMsg, W / 2, MBOX(mn() - 1).y + 100, 22, '#ffd23a');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
/* ---- účet vlevo nahoře: jméno hráče a tlačítka přihlásit / změnit / odhlásit ---- */
// text se stínem a tmavým obrysem (čitelný na ohnivém pozadí)
export function txtStin(s, x, y, size, col, al, bold) {
  ctx.save();
  ctx.font = (bold ? 'bold ' : '') + size + 'px Georgia,serif';
  ctx.textAlign = al || 'center';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,.95)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = 'rgba(20,6,0,.85)';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeText(s, x, y);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
  ctx.restore();
}
const UCET_TL = () =>
  S.acct
    ? [
        { k: 'zmena', s: 'Změnit účet', x: 24, w: 132 },
        { k: 'odhlas', s: 'Odhlásit', x: 166, w: 104 }
      ]
    : [{ k: 'prihl', s: 'Přihlásit se', x: 24, w: 132 }];
const UCET_Y = 58,
  UCET_H = 30;
function drawUcet() {
  const jm = S.acct ? 'Hráč: ' + S.acct.nick + (S.acct.offline ? '  (bez ukládání)' : '') : 'Nepřihlášen';
  ctx.font = 'bold 26px Georgia,serif';
  jmenoW = ctx.measureText(jm).width;
  txtStin(jm, 24, 42, 26, '#ffd58a', 'left', 1);
  if (!S.ucetMenu || !S.acct) return; // tlačítka jen po kliknutí na jméno
  UCET_TL().forEach(b => {
    ctx.fillStyle = 'rgba(20,8,3,.72)';
    ctx.fillRect(b.x, UCET_Y, b.w, UCET_H);
    ctx.strokeStyle = 'rgba(255,150,50,.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x, UCET_Y, b.w, UCET_H);
    txtStin(b.s, b.x + b.w / 2, UCET_Y + 21, 16, '#ffe2b0');
  });
}
// klik na účet vlevo nahoře; true = klik vyřízen
S.ucetMenu = false; // rozbalená tlačítka účtu pod jménem
let jmenoW = 160; // šířka jména vlevo nahoře (pro klik), měří se při kreslení
export function ucetKlik(e) {
  const [x, y] = cpos(e);
  // klik na jméno: nepřihlášený se rovnou přihlásí, přihlášenému se rozbalí / sbalí tlačítka
  if (x >= 14 && x <= 34 + jmenoW && y >= 10 && y <= 52) {
    ac();
    if (!S.acct) askNick();
    else S.ucetMenu = !S.ucetMenu;
    return true;
  }
  if (!S.ucetMenu) return false;
  S.ucetMenu = false; // klik kamkoli jinam tlačítka sbalí
  if (y < UCET_Y || y > UCET_Y + UCET_H) return false;
  const b = UCET_TL().find(q => x >= q.x && x <= q.x + q.w);
  if (!b) return false;
  ac();
  if (b.k === 'odhlas') {
    odhlasit();
    menuZprava('Odhlášeno');
  } else askNick();
  return true;
}
// ohnivý nápis BALROG (průhledné PNG); vrací false, když obrázek ještě není načtený.
// Poloha i transformace se pamatují, aby ho úvod mohl překreslit nad video (LOGO_POS).
export const LOGO_POS = { m: null, x: 0, y: 0, w: 0, h: 0 };
function drawLogo() {
  const logo = img.logoBalrog;
  if (!logo || !logo.naturalWidth) return false;
  const lw = Math.min(820, W * 0.62),
    lh = (lw * logo.naturalHeight) / logo.naturalWidth;
  Object.assign(LOGO_POS, { m: ctx.getTransform(), x: (W - lw) / 2, y: 270 - lh / 2, w: lw, h: lh });
  ctx.drawImage(logo, LOGO_POS.x, LOGO_POS.y, lw, lh);
  return true;
}
export function drawSplash() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.25)'; // pozadí (první snímek úvodního videa) je samo tmavé
  ctx.fillRect(0, -S.vo, W, S.H + 2 * S.vo);
  if (!drawLogo()) {
    txt('Balrog', W / 2, 300, 110, '#ff9a2e', 0, 1);
    txt('Durinova zhouba', W / 2, 360, 34, '#ffd9a0');
  }
  if (Math.floor(S.animT / 30) % 2 === 0 || true) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(S.animT * 0.08);
    txt(
      touch ? 'Ťukni pro začátek' : 'Stiskni klávesu, klikni nebo tlačítko na ovladači',
      W / 2,
      520,
      30,
      '#ffd23a'
    );
  }
  ctx.globalAlpha = 1;
  txt('verze ' + BUILD, W - 14, S.H - 12, 18, '#a89070', 'right');
  ctx.restore();
}
