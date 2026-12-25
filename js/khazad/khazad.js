/* Khazad-dûm: otevření/zavření úrovně a hlavní krok simulace. */
import { S } from '../zaklad/stav.js';
import { CFG, LRP } from '../config.js';
import { exPop } from './boj.js';
import { exFlow, exFlowM } from './cesty.js';
import { exAs, exLoadP, exNewP, exSaveP, exSubmitAll } from './hraci.js';
import { EXZI, exCam } from './kamera.js';
import { exDepInit } from './loziska.js';
import { exMask } from './mapa.js';
import { exNetGo } from './sit.js';
import { EX, EXC, EXZ0, exK } from './svet.js';
import { TW } from './vez.js';
import { exWave } from './vlny.js';
import { exCartInit } from './voziky.js';
import { CDM, SHSZ } from '../moria/schopnosti.js';
import { NET, netLeave } from '../sit/sit.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropyReset, predmetCD } from '../ucet/predmety.js';
import { ulozSkore } from '../ucet/zebricek.js';
import { saveAcct } from '../ucet/ucet.js';
import { asP, eachAll } from '../zaklad/hraci.js';
import { goTitle } from '../zaklad/menu.js';
import { W } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { TP } from '../zaklad/vstup-dotyk.js';
import { sfx } from '../zaklad/zvuk.js';
import './krok.js';

export function exOpen() {
  S.EXSM = null;
  S.exPend = false;
  EX.gst = NET.on && !NET.host;
  S.mapOpen = false;
  S.setOpen = false;
  const up = () => {
    try {
      applyUpg();
      S.FL = Math.round(LRP(CFG.fr[0], CFG.fr[1], S.UP.dosah / 5));
    } catch (e) {
      varuj('khazad/khazad', e);
    }
  };
  if (S.coop) eachAll(up);
  else up();
  exMask();
  EX.on = true;
  EX.np = S.coop ? S.NP : 1;
  EX.view = EX.gst ? NET.me : 0;
  EX.z = EXZ0;
  S.EXZ = EXZ0;
  S.VW = W / S.EXZ;
  S.VH = S.H / S.EXZ;
  EX.cur = 0;
  EX.P = [];
  for (let i = 0; i < EX.np; i++) EX.P.push(exNewP(i));
  exLoadP(0);
  for (let i = 0; i < EX.np; i++)
    exAs(i, () => {
      EX.flT = S.FCD;
    });
  if (EX.gst) {
    exSaveP(0);
    exLoadP(NET.me);
  }
  EX.ar = [];
  EX.sp = 60;
  EX.dead = false;
  EX.win = false;
  EX.vd = 0;
  EX.wvT = 0;
  EX.epi = false;
  EX.endT = 0;
  EX.wk = 0;
  EX.wdPrev = 1;
  EX.bn = 0;
  EX.epiT = 0;
  EX.ban = 0;
  EX.why = '';
  EX.fon = 0;
  EX.fh = 0;
  EX.dw = [];
  dropyReset();
  EX.pt = [];
  EX.sl = [];
  EX.dy = [];
  EX.pp = [];
  EX.gh = [];
  EX.bm = [];
  EX.shk = 0;
  EX.msg = null;
  EX.bs = null;
  EXC.max = S.coop || NET.on ? 1000 : 3000; // mithril: ve více hráčích 1000, sám 3000
  EX.mit = EXC.max;
  EX.t = 0;
  EX.flowT = 0;
  S.EXFC = -1;
  EX.flow = null;
  exFlow();
  exFlowM();
  exDepInit();
  exCartInit();
  exWave(1);
  exCam(1, true);
  /* první spuštění: oddálený záběr trvá déle a ukáže krátký návod (zapamatuje se v localStorage) */
  let tut = false;
  try {
    tut = !localStorage.getItem('balrog_khtut');
    if (tut) localStorage.setItem('balrog_khtut', '1');
  } catch (e) {
    tut = false;
  }
  EX.zt = EXZI + (tut ? 540 : 0);
  EX.tut = tut;
  EX.zi = EX.zt;
  if (NET.on && NET.host) exNetGo();
}
// partial = průběžné uložení při pádu Durina (prsten); konečné uložení pak stejný řádek žebříčku jen navýší
// (navysit_skore), ať se skóre z boje s Durinem a z epilogu sečte do jednoho záznamu
export async function exSubmit(won, partial) {
  if (partial) {
    if (EX.subW) return;
    EX.subW = true;
  } else {
    if (EX.subd) return;
    EX.subd = true;
  }
  const acct = S.acct,
    celk = Math.min(1000000, Math.round(EX.pts || 0)),
    s = celk - (EX.ptsSub || 0);
  if (!acct || !acct.pin || !(s > 0)) return;
  EX.ptsSub = celk;
  const sidP = EX.sidP, // id řádku z průběžného uložení (Promise), čte se před await – EX patří tomuto hráči
    vlna = Math.max(1, Math.min(99, EX.wave | 0)),
    skret = EX.sc | 0,
    vyzva = S.vyzva;
  let tok = '';
  EX.tok = 'Ukládám skóre…';
  const ulozit = async () => {
    const sid = sidP ? await sidP : null;
    // navýšení posílá celkové skóre kola, nový řádek jen tento díl
    return ulozSkore(acct, { id: sid, skore: sid ? celk : s, dokonceno: won, vlna, skret, mapa: 'khazad', vyzva });
  };
  const pr = ulozit();
  if (partial) EX.sidP = pr.then(r => (r && r.ok && r.id) || null).catch(() => null);
  try {
    const r = await pr;
    if (r && r.ok) {
      const was = !!acct.dokoncilK;
      acct.tokeny = +r.tokeny || 0;
      acct.dokoncilK = !!r.dokoncil_khazad;
      if (r.inventar && typeof r.inventar === 'object') acct.inventar = r.inventar; // vrácený rupnutý prsten
      if (acct === S.acct) saveAcct();
      tok =
        'Tokeny: +' +
        s +
        '  (celkem ' +
        acct.tokeny +
        ')' +
        (!was && acct.dokoncilK
          ? '   ★ Durinův prsten moci je tvůj – odemčeno Město Khazad-dûm (Mapa světa → Moria) a nový vzhled Balroga'
          : '');
      S.boardFor = '';
    }
  } catch (e) {
    tok = 'Skóre se nepodařilo uložit';
  }
  EX.tok = tok;
}
export function exClose() {
  S.joyX = S.joyY = 0;
  if (EX.gst) {
    asP(NET.me, () => exSubmit(!!EX.win));
    EX.on = false;
    EX.gst = false;
    netLeave();
    goTitle();
    return;
  }
  exSubmitAll(!!EX.win);
  EX.on = false;
  if (S.coop && NET.on) netLeave();
  // konec kola (výhra / prohra) → menu Hra (Levely, Mapa, …), ne mapa světa
  goTitle();
  if (!S.coop) S.menuSub = 1;
}
export function exInput() {
  let dx = 0,
    dy = 0;
  const k = S.keys,
    o = {};
  if (k.ArrowLeft || k.KeyA) dx--;
  if (k.ArrowRight || k.KeyD) dx++;
  if (k.ArrowUp || k.KeyW) dy--;
  if (k.ArrowDown || k.KeyS) dy++;
  if (!dx && !dy && (S.joyX || S.joyY)) {
    dx = S.joyX;
    dy = S.joyY;
  }
  o.dash = !!(k.ShiftLeft || k.ShiftRight);
  o.fire = !!k.Space;
  o.whip = !!k.KeyE;
  o.shr = !!k.KeyQ;
  o.tw = !!k.KeyT;
  o.ts = TW.sel;
  TW.sel = 0;
  try {
    const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[0];
    if (gp) {
      const ax = gp.axes[0] || 0,
        ay = gp.axes[1] || 0;
      if (!dx && !dy && Math.hypot(ax, ay) > 0.25) {
        dx = ax;
        dy = ay;
      }
      const b = i => gp.buttons[i] && gp.buttons[i].pressed;
      if (b(1)) o.fire = true;
      if (b(0)) o.dash = true;
      if (b(2)) o.whip = true;
      if (b(3)) o.shr = true;
    }
  } catch (e) {
    varuj('khazad/khazad', e);
  }
  if (TP.d) {
    o.dash = true;
    TP.d = 0;
  }
  if (TP.q) {
    o.shr = true;
    TP.q = 0;
  }
  if (TP.e) {
    o.whip = true;
    TP.e = 0;
  }
  if (TP.f || S.fireHeld) {
    o.fire = true;
    TP.f = 0;
  }
  const l = Math.hypot(dx, dy);
  if (l > 1) {
    dx /= l;
    dy /= l;
  }
  o.dx = dx;
  o.dy = dy;
  return o;
}
export const exMult = () => Math.min(11, 1 + Math.floor((EX.cb || 0) / 5));
export function exLoseCombo() {
  if ((EX.cb || 0) >= 3) {
    exPop(EX.x, EX.y - 640 * exK(EX.y), 'Combo ztraceno!', '#ff5a4a', 30);
    try {
      sfx.comboLost && sfx.comboLost();
    } catch (e) {
      varuj('khazad/khazad', e);
    }
  }
  EX.cb = 0;
  EX.cbt = 0;
}
export const exSc = () => (EX.sh > 0 ? Math.max(0.2, SHSZ()) : 1);
S.EXWT = 99;
export const EXWP = 60;
export const EXGATE = true,
  EXWC = () =>
    S.EXWT +
    Math.round(
      Math.max(
        90, // po skončení biče vždy aspoň 1,5 s pauzy
        60 * Math.max(0.5, CFG.whipCd - CFG.whipDurK) * CDM() * predmetCD('bic')
      )
    ),
  exLk = n => EXGATE && S.UP[n] < 1;
