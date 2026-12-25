/* Hlavní menu, nastavení, profil, úvodní obrazovka. */
import { S } from './stav.js';
import { BUILD } from '../config.js';
import { EX } from '../khazad/svet.js';
import { contEndless, startGame } from '../moria/prubeh.js';
import { locOpen } from '../sit/lokalni.js';
import { LB, lbOpen, lbShut } from '../sit/seznam-her.js';
import { NET, netHost, netLeave } from '../sit/sit.js';
import { SKINS } from '../ucet/skiny.js';
import { askNick } from '../ucet/ucet.js';
import { levelyOpen } from './levely.js';
import { openBoard } from '../ucet/zebricek.js';
import { di, fbtn, fimg, img, logoTxt, txt } from './grafika.js';
import { ohnivyText } from './pismo.js';
import { LOC } from './hraci.js';
import { worldOpen } from './mapa-sveta.js';
import { LVN, SET, saveSet } from './nastaveni.js';
import { W, ctx, cv, cvY, touch, vOff } from './platno.js';
import { rumble } from './vstup.js';
import { ac, menuTik } from './zvuk.js';
import { mestoOdemceno, mestoOpen } from './mapa-sveta.js';
import { ukolyOtevri } from '../ukoly/vyzva.js';
import { invOpen } from '../ucet/inventar.js';
import { navrhOpen } from '../ucet/inventar-navrh.js';
import { varuj } from './util.js';
import { telefonVzhled } from './telefon.js';
import { KVALITA, KV_PORADI } from './snimky.js';
import { vrCentruj, vrPrekresli, vrZapni } from './vr.js';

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
  S.vyzva = null; // odchod z kola = konec denní výzvy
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
  S.boardOpen = S.helpOpen = S.setOpen = S.invOpen = S.lvlOpen = false;
  S.mestoInv = false; // Inventář otevřený z města
  S.invZpet = null;
}
S.menuSub = 0; // 0 = hlavní menu, 1 = podmenu Hra
S.menuMsg = '';
S.menuMsgT = 0;
export const mn = () => menuItems().length,
  MBOX = i => ({ x: W / 2 - 170, y: 338 + i * (mn() > 7 ? 52 : 58), w: 340, h: 48 }); // pod hlavou Balroga na pozadí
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
export const OO = v => (v ? 'on' : 'off'),
  SITEMS = [
    () => 'Hudba: ' + SET.mv + ' %',
    () => 'Efekty: ' + LVN[SET.sfx],
    () => 'Vibrace: ' + OO(SET.rum),
    () => 'Otřesy obrazovky: ' + OO(SET.shk),
    () => 'Zobrazit FPS: ' + OO(SET.fps),
    () => 'Kvalita: ' + KVALITA[SET.gr | 0],
    () => 'Joystick: ' + (SET.lev ? 'vpravo' : 'vlevo'),
    () => 'Dotyková tlačítka: ' + (SET.tl || 100) + ' %',
    () => 'VR brýle (zkouška)',
    () => 'VR otáčení hlavou: ' + OO(SET.vrh !== 0),
    () => 'VR kvalita: ' + (SET.vrq === 0 ? 'nízká (rychlejší)' : 'vysoká'),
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
      d = n > 8, // 9 a víc položek: hustší řádky, ať se vejdou nad nápovědu dole
      e = n > 9;
    return {
      x: W / 2 - 190,
      y: (e ? 160 : d ? 200 : c ? 215 : 250) + i * (e ? 43 : d ? 56 : c ? 62 : 84),
      w: 380,
      h: e ? 36 : d ? 48 : c ? 52 : 62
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
    musStep(SET.mv >= 100 ? -100 : 10); // Enter: +10 %, od 100 % zpět na 0
  } else if (i === 1) {
    SET.sfx = (SET.sfx + 1) % 4;
    saveSet();
    menuTik();
  } else if (i === 2) {
    SET.rum = SET.rum ? 0 : 1;
    saveSet();
    if (SET.rum) rumble(300);
  } else if (i === 3) {
    SET.shk = SET.shk ? 0 : 1;
    saveSet();
  } else if (i === 4) {
    SET.fps = SET.fps ? 0 : 1;
    saveSet();
  } else if (i === 5) {
    SET.gr = KV_PORADI[(KV_PORADI.indexOf(SET.gr | 0) + 1) % KV_PORADI.length];
    saveSet();
  } else if (i === 6) {
    SET.lev = SET.lev ? 0 : 1;
    saveSet();
    telefonVzhled();
  } else if (i === 7) {
    const k = [80, 100, 120, 140];
    SET.tl = k[(k.indexOf(SET.tl || 100) + 1) % k.length];
    saveSet();
    telefonVzhled();
  } else if (i === 8) {
    // VR brýle: zapíná se klepnutím (povolení gyroskopu); pak vložit telefon do brýlí, ovládání ovladačem (viz vr.js)
    vrZapni();
  } else if (i === 9) {
    SET.vrh = SET.vrh === 0 ? 1 : 0;
    saveSet();
    vrCentruj();
  } else if (i === 10) {
    SET.vrq = SET.vrq === 0 ? 1 : 0;
    saveSet();
    vrPrekresli();
  } else S.setOpen = false;
}
// posuvník hlasitosti hudby (Nastavení): změna o d procent, nebo nastavení podle polohy ukazatele
export function musStep(d) {
  SET.mv = Math.max(0, Math.min(100, Math.round(SET.mv + d)));
  saveSet();
}
export function musAt(e) {
  const [x] = cpos(e),
    b = SBOX(0);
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
  // pozadí hlavního menu, zatmavené na 80 %
  ctx.fillStyle = '#060302';
  ctx.fillRect(0, 0, W, S.H);
  di(img.background, 0, 0, W, S.H);
  ctx.fillStyle = 'rgba(0,0,0,.8)';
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
    txt(f(), W / 2, b.y + b.h / 2 + (i === 0 && !S.setMode ? 4 : 10), 28, s ? '#fff' : '#ffd9a0');
    if (i === 0 && !S.setMode) {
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
  HRA = ['Levely', 'Mapa', 'Úkoly a výzvy', 'Stíny Středozemě', 'Inventář', 'Žebříčky', 'Zpět'],
  HRA_TEST = ['Levely', 'Mapa', 'Úkoly a výzvy', 'Stíny Středozemě', 'Inventář', 'Inventář Návrh', 'Žebříčky', 'Zpět'];
// „Inventář Návrh“ vidí jen účet TEST
const jeTestUcet = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
function menuItems() {
  return S.menuSub ? (jeTestUcet() ? HRA_TEST : HRA) : HLAVNI;
}
function menuZprava(s) {
  S.menuMsg = s;
  S.menuMsgT = performance.now();
}
// okna jen pro přihlášené: nepřihlášeného nejdřív pošle na přihlášení
const prihlaseny = fn => (S.acct ? fn() : askNick(fn));
const HRA_AKCE = {
  Levely: () => prihlaseny(levelyOpen),
  Mapa: () => prihlaseny(worldOpen), // prolog patří k Morii (pustí se při výběru Morie na mapě nebo v Levelech)
  'Úkoly a výzvy': () =>
    prihlaseny(() => {
      if (S.acct && S.acct.pin) ukolyOtevri();
      else menuZprava('Pro úkoly a výzvy se nejdřív přihlas');
    }),
  'Stíny Středozemě': () =>
    prihlaseny(() => {
      if (mestoOdemceno()) mestoOpen();
      else menuZprava('Pro Stíny Středozemě se nejdřív přihlas');
    }),
  Inventář: () => invOpen(), // obchod je součástí Inventáře
  'Inventář Návrh': () => navrhOpen(),
  Žebříčky: () => openBoard(),
  Zpět: () => menuZpet()
};
function hraAct(i) {
  const akce = HRA_AKCE[menuItems()[i]];
  if (akce) akce();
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
    y = cvY(e) - vOff();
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
  if (logo && logo.naturalWidth && S.sqUI && S.vk !== 1 && S.vo) {
    // telefon na výšku: logo v souřadnicích obrazovky, vysoko nad hlavou Balroga
    rohy(() => {
      const lw = W * 0.62,
        lh = (lw * logo.naturalHeight) / logo.naturalWidth;
      ctx.drawImage(logo, (W - lw) / 2, S.H * 0.105 - lh / 2, lw, lh);
    });
  } else if (logo && logo.naturalWidth) {
    const lw = 330,
      lh = (lw * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, (W - lw) / 2, 56 - lh / 2, lw, lh); // na šířku (PC) níž; na výšku se logo kreslí výš výše
  } else txt('Balrog', W / 2, 80, 64, '#ff9a2e', 0, 1);
  // zvětšené menu (telefon na výšku): jméno hráče a verze se kreslí v rohu obrazovky, ne ve zvětšeném pásu
  rohy(() => {
    ctx.save();
    ctx.translate(0, ucetY()); // vlevo dole nad spodním okrajem telefonu
    ctx.scale(kUcet(), kUcet()); // jméno hráče stejně velké jako texty tlačítek menu
    drawUcet();
    ctx.restore();
    verzeTxt();
  });
  menuItems().forEach((s, i) => {
    const b = MBOX(i),
      sel = i === S.msel;
    fbtn(b, sel);
    txt(s, W / 2, b.y + b.h / 2 + 10, 28, sel ? '#fff' : '#ffd9a0');
  });
  const zt = performance.now() - S.menuMsgT;
  if (S.menuMsg && zt < 3500) {
    ctx.globalAlpha = Math.min(1, (3500 - zt) / 500);
    txt(S.menuMsg, W / 2, Math.min(MBOX(mn() - 1).y + 100, S.H - 14), 22, '#ffd23a');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
// zvětšení jména hráče v rohu na telefonu na výšku (stejné jako zvětšení menu)
// posun jména hráče svisle (telefon na výšku: levý spodní roh, nad lištou domů)
const ucetY = () => (S.sqUI && S.vk !== 1 ? S.H - 70 - 44 * kUcet() - (S.safeBot || 0) : 0);
const kUcet = () => (S.sqUI && S.vk !== 1 ? S.vk : 1);
function verzeTxt() {
  // telefon na výšku: větší písmo, ať se dá přečíst (jinak asi 5 px); nad spodní lištou telefonu
  const k = kUcet() > 1 ? kUcet() * 0.85 : 1;
  txt('verze ' + BUILD, W - 14 * k, S.H + S.vo - 12 * k - (k > 1 ? S.safeBot || 0 : 0), 18 * k, '#a89070', 'right'); // ať je poznat, jestli je hra aktuální
}
// kreslí fn do souřadnic celé obrazovky: zruší zvětšení a posun pásu z virt() (S.vk)
function rohy(fn) {
  if (!S.vo || S.vk === 1) {
    fn();
    return;
  }
  ctx.save();
  ctx.translate(W / 2, 400);
  ctx.scale(1 / S.vk, 1 / S.vk);
  ctx.translate(-W / 2, -400 - S.vo);
  const H0 = S.H;
  S.H = H0 + 2 * S.vo;
  const v0 = S.vo;
  S.vo = 0;
  try {
    fn();
  } finally {
    S.H = H0;
    S.vo = v0;
    ctx.restore();
  }
}
/* ---- účet vlevo nahoře: jméno hráče a tlačítka přihlásit / změnit / odhlásit ---- */
// text se stínem a tmavým obrysem (čitelný na ohnivém pozadí)
// dřívější stínovaný text – teď výchozí ohnivé písmo
export function txtStin(s, x, y, size, col, al) {
  ohnivyText(ctx, s, x, y, size, al);
}
function drawUcet() {
  const jm = S.acct ? 'Hráč: ' + S.acct.nick + (S.acct.offline ? '  (bez ukládání)' : '') : 'Nepřihlášen';
  ctx.font = 'bold 28px Georgia,serif';
  jmenoW = ctx.measureText(jm).width;
  logoTxt(jm, 24, 44, 28, 0, 'left'); // ohnivé písmo s černým obrysem jako nápisy v Khazad-dûmu
}
let jmenoW = 160; // šířka jména vlevo nahoře (pro klik), měří se při kreslení
// klik na jméno vlevo nahoře otevře okno přihlášení (v něm je i Odhlásit se); true = klik vyřízen
export function ucetKlik(e) {
  let [x, y] = cpos(e),
    k = 1,
    st = 0;
  if (S.vo === 0 && S.sqUI && S.vk !== 1 && S.state === 'title' && S.launched) {
    const r = cv.getBoundingClientRect();
    x = ((e.clientX - r.left) * W) / r.width;
    y = cvY(e);
    k = kUcet();
    st = ucetY();
  }
  if (x < 14 * k || x > (34 + jmenoW) * k || y < 8 * k + st || y > 56 * k + st) return false;
  ac();
  askNick();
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
  rohy(verzeTxt);
  ctx.restore();
}
