/* Khazad-dûm: otevření/zavření úrovně a hlavní krok simulace. */
import { S } from '../zaklad/stav.js';
import { CFG, LRP } from '../config.js';
import { exPStep } from './balrog.js';
import { exFxStep, exHurt, exPop } from './boj.js';
import { exDes, exFlow, exFlowM, exNearest } from './cesty.js';
import { exBossStep } from './durin.js';
import { ED, edStep } from './editor.js';
import {
  exAs,
  exBump,
  exLoadP,
  exMitHeal,
  exNewP,
  exPl,
  exRevive,
  exSaveP,
  exSubmitAll,
  exTgt
} from './hraci.js';
import { EXZI, exCam } from './kamera.js';
import { exDepHit, exDepInit, exDepNotice, exDepStep, exDepTick } from './loziska.js';
import { exMask, exWalk } from './mapa.js';
import { exNetGo } from './sit.js';
import { exArStep, exXb } from './strelci.js';
import { EX, EXC, EXW, EXZ0, IMW, exK } from './svet.js';
import { TW } from './vez.js';
import { EXPH, EXSEP, EXSEPF, EXSPC, EXSPF, exPickH, exSpawn, exWN, exWave } from './vlny.js';
import { exCartInit, exCartStep } from './voziky.js';
import { CDM, SHSZ } from '../moria/schopnosti.js';
import { NET, netLeave } from '../sit/sit.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropyKrok, dropyReset, predmetCD } from '../ucet/predmety.js';
import { rpc } from '../ucet/supabase.js';
import { saveAcct } from '../ucet/ucet.js';
import { asP, eachAll } from '../zaklad/hraci.js';
import { goTitle } from '../zaklad/menu.js';
import { W } from '../zaklad/platno.js';
import { rnd, varuj } from '../zaklad/util.js';
import { playVideo } from '../zaklad/video.js';
import { TP, exSyncBtns } from '../zaklad/vstup.js';
import { sfx } from '../zaklad/zvuk.js';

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
    skret = EX.sc | 0;
  let tok = '';
  EX.tok = 'Ukládám skóre…';
  const ulozit = async () => {
    const sid = sidP ? await sidP : null;
    if (sid)
      return rpc('navysit_skore', {
        p_nick: acct.nick,
        p_pin: acct.pin,
        p_id: sid,
        p_skore: celk,
        p_vlna: vlna,
        p_skret: skret,
        p_troll: 0,
        p_skurut: 0
      });
    return rpc('ulozit_skore', {
      p_nick: acct.nick,
      p_pin: acct.pin,
      p_skore: s,
      p_dokonceno: !!won,
      p_vlna: vlna,
      p_skret: skret,
      p_troll: 0,
      p_skurut: 0,
      p_mapa: 'khazad'
    });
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
      if (b(0)) o.fire = true;
      if (b(1)) o.dash = true;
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
// po ukázce (video) hra pokračuje: Durin je poražen, trpaslíků přibývá, dokud hráč nepadne
function exEpilog() {
  EX.win = false;
  EX.epi = true;
  EX.epiT = 0;
  EX.ban = 520;
  EX.msg = null;
  EX.wst = 'run';
  EX.left = 0;
  EX.pq = [];
  EX.sp = 60;
  EX.dw = EX.dw.filter(d => !d.dead);
  for (let i = 0; i < EX.np; i++)
    exAs(i, () => {
      if (!EX.out) EX.inv = Math.max(EX.inv || 0, 150);
    });
}
export function exStep(dt) {
  if (ED.on) {
    edStep(dt);
    return;
  }
  EX.t += dt;
  dropyKrok(dt);
  if (EX.ban > 0) EX.ban -= dt;
  exSyncBtns();
  const pv = EX.prev;
  if (EX.win && !EX.vd) {
    EX.wvT = (EX.wvT || 0) + dt;
    if (EX.wvT > 110) {
      EX.vd = 1;
      S.keys.Enter = false;
      playVideo('odletel', () => {
        S.state = 'title';
        exEpilog();
      });
    }
  }
  if (EX.dead || EX.win) {
    // znovu: Enter, nebo mezerník (ten až po chvilce, ať ho hráč nestiskne omylem ještě v boji)
    EX.endT = (EX.endT || 0) + dt;
    const again = S.keys.Enter || (S.keys.Space && EX.endT > 40);
    if (again && !pv.en && S.state !== 'video' && (!EX.win || EX.vd) && !EX.gst) exOpen();
    pv.en = !!again;
    EX.pt.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.l -= dt;
    });
    EX.pt = EX.pt.filter(p => p.l > 0);
    exFxStep(dt);
    return;
  }
  for (let i = 0; i < EX.np; i++) exAs(i, () => exPStep(dt));
  exBump(dt);
  for (let i = 0; i < EX.np; i++) {
    const q = exPl(i);
    if (q.out && !q.gone && q.deadT > 0) {
      q.deadT -= dt;
      if (q.deadT <= 0) {
        q.deadT = 0;
        q.gone = true;
        exAs(i, () => exSubmit(false));
      }
    }
  }
  // trpaslíci
  const alive = EX.dw.filter(d => !d.dead).length;
  if (EX.wst === 'intro') {
    EX.wt -= dt;
    if (EX.wt <= 0) {
      EX.wst = 'run';
      EX.rush = 0;
    }
  }
  if (EX.wst === 'break') {
    EX.wt -= dt;
    if (EX.wt <= 0) exWave(EXPH[EX.wave] ? EXPH[EX.wave][1] + 1 : EX.wave + 1);
  } else if ((EX.wst === 'run' || (EX.wst === 'intro' && EX.rush)) && EXPH[EX.wave]) {
    const PI = EX.wave === 1 ? [45, 40, 70] : EX.wave === 6 ? [50, 32, 56] : [55, 26, 46];
    EX.sp -= dt;
    EX.pq = (EX.pq || []).filter(q => {
      q.t -= dt;
      if (q.t > 0) return true;
      if (EX.left > 0) {
        exSpawn(q.h);
        EX.left--;
      }
      return false;
    });
    if (EX.left > 0 && EX.sp <= 0 && alive < PI[0] * EXSPC) {
      exSpawn(exPickH());
      EX.left--;
      if (Math.random() < 0.6) EX.pq.push({ h: exPickH(), t: 20 }, { h: exPickH(), t: 40 });
      EX.sp = rnd(PI[1], PI[2]) * EXSPF;
    }
    // dovršení limitu: v posledním kole před Durinem se už nemusí dozabíjet – hned se objeví Durin
    if (EX.left <= 0 && !EX.pq.length) {
      const fin = EXPH[EX.wave][1] >= 10,
        wn = exWN(EX.wave);
      if (fin) exWave(11);
      else {
        exMitHeal();
        exRevive();
        exWave(EXPH[EX.wave][1] + 1);
        EX.rush = 1;
        EX.msg = { s: wn + ' zvládnuty   ♥ +1   ·   mithril +' + (EX.mitH || 0) + ' %', t: 150 };
      }
    }
  } else if (EX.wst === 'run' && EX.wave === 11 && EX.bs && EX.bs.hp > 0) {
    // trvalý příliv trpaslíků během souboje s Durinem – řidší a s nižším stropem než v dřívějších vlnách
    EX.sp -= dt;
    if (EX.sp <= 0 && alive < 55) {
      exSpawn(exPickH());
      EX.sp = rnd(26, 46) * EXSPF * 1.7;
    }
  } else if (EX.wst === 'run' && EX.epi) {
    // epilog po Durinovi: spawn zrychluje a roste strop, ~2 min a nikdo to nepřežije; hodně trpaslíků se štítem a kuší
    EX.epiT += dt;
    const t = Math.min(1, EX.epiT / 7200);
    EX.sp -= dt;
    if (EX.sp <= 0) {
      if (alive < 70 + 110 * t) for (let i = 0; i < 1 + Math.floor(t * 3); i++) exSpawn(exPickH());
      EX.sp = (22 - 18 * t) * rnd(0.8, 1.2);
    }
  } else if (EX.wst === 'run' && EX.wave < 11) {
    EX.sp -= dt;
    const cap = Math.min(30, 8 + 2 * EX.wave);
    if (EX.left > 0 && EX.sp <= 0 && alive < cap) {
      exSpawn(EX.spN[Math.floor(Math.random() * EX.spN.length)]);
      EX.left--;
      EX.sp = Math.max(22, 100 - 5 * EX.wave);
    }
    if (EX.left <= 0 && alive === 0) {
      if (EX.wave >= 10) exWave(11);
      else {
        EX.wst = 'break';
        EX.wt = 230;
        exRevive();
      }
    }
  }
  if (EX.msg && (EX.msg.t -= dt) <= 0) EX.msg = null;
  if (EX.bs && EX.bs.hp > 0) exAs(exTgt(EX.bs.x, EX.bs.y), () => exBossStep(dt));
  EX.flowT -= dt;
  if (EX.flowT <= 0) {
    EX.flowT = 10;
    exFlow();
  }
  EX.nag = 0;
  for (const d of EX.dw) if (!d.dead && d.ag) EX.nag++;
  const D = EX.flow,
    v0 = 1.6 + 0.03 * EX.wave;
  EX.dw.forEach(d => {
    if (d.dead) return;
    exAs(exTgt(d.x, d.y), () => {
      const k = exK(EX.y);
      if (d.hit > 0) d.hit -= dt;
      if (!exWalk(d.x, d.y)) {
        const n = exNearest(d.x, d.y);
        if (n) {
          d.x = n[0];
          d.y = n[1];
        }
      }
      const kk = exK(d.y),
        dd = Math.hypot(EX.x - d.x, (EX.y - d.y) * 1.4),
        ar = 760 * kk,
        v = (v0 + 2.8 * kk) * dt * (EX.wave <= 5 ? 0.5 : 1) * 1.44,
        R = 260 * kk + 25 + 80 * k * exSc();
      if (d.al > 0) d.al -= dt;
      if (d.sk > 0) d.sk -= dt;
      if (d.cd > 0) d.cd -= dt;
      if (d.xd > 0) d.xd -= dt;
      if (d.stn > 0) {
        d.stn -= dt;
        d.xc = 0;
        d.mn = false;
        d.st = 'walk';
        return;
      }
      if (!d.ag && dd < ar) {
        d.ag = true;
        d.al = 24;
      } else if (d.ag && dd > ar * 1.6) d.ag = false;
      const face = () => {
        d.f = EX.x > d.x ? 1 : -1;
      };
      if (d.at > 0) {
        d.mn = false;
        if (d.bat) {
          const T = EX.dep && EX.dep[d.dep];
          if (T) {
            d.f = T.x > d.x ? 1 : -1;
            d.ga = d.aa = Math.atan2(T.y - d.y, T.x - d.x);
          }
        } else {
          face();
          if (d.at > 20) {
            d.ga = Math.atan2(EX.y - d.y, EX.x - d.x);
            d.aa = Math.atan2(EX.y - 270 * k * exSc() - (d.y - 170 * kk), EX.x - d.x);
          }
        }
        d.at -= dt;
        if (d.at <= 0) {
          d.at = 0;
          d.sk = 10;
          d.cd = 70;
          if (d.bat) {
            d.bat = false;
            exDepHit(d);
          } else {
            const q = Math.hypot(EX.x - d.x, (EX.y - d.y) * 1.4);
            let da = Math.atan2(EX.y - d.y, EX.x - d.x) - (d.ga || 0);
            da = Math.atan2(Math.sin(da), Math.cos(da));
            if (q < R && EX.dT <= 0 && (q < R * 0.35 || Math.abs(da) < 1.1)) exHurt();
          }
        }
      } else if (d.al > 0) {
        d.mn = false;
        face();
      } else if (d.xb && exXb(d, dd, ar, R, dt)) {
      } else if (d.ag && dd < R * 0.95) {
        d.mn = false;
        face();
        if (!(d.cd > 0) && (EX.nag < 7 || (d.id + Math.floor(EX.t / 70)) % 3 === 0)) d.at = 60;
      } else if (d.ag && D) {
        d.mn = false;
        exDes(d, D, v);
      } else if ((d.dep >= 0 || exDepNotice(d)) && exDepTick(d, v, dt)) {
      } else {
        d.mn = exDes(d, S.EXFM, v) === 0;
        if (d.mn) {
          EX.mit -= EXC.rate * dt;
          d.f = (EXC.x * EXW) / IMW > d.x ? 1 : -1;
          const p0 = ((d.mt || 0) % 30) / 30;
          d.mt = (d.mt || 0) + dt;
          if (p0 < 0.85 && (d.mt % 30) / 30 >= 0.85)
            for (let i = 0; i < 5; i++)
              EX.pt.push({
                x: d.x + d.f * 38 * kk,
                y: d.y - 32 * kk,
                vx: rnd(-2, 2) + d.f,
                vy: rnd(-4, -1),
                l: rnd(14, 24),
                m: 24,
                s: rnd(3, 7),
                c: '120,200,255'
              });
        }
      }
      d.st =
        d.sk > 0
          ? 'strike'
          : d.xc > 0
            ? 'xchg'
            : d.at > 0
              ? 'wind'
              : d.al > 0
                ? 'alert'
                : d.mn
                  ? 'mine'
                  : 'walk';
    });
  });
  EX.dw.forEach(d => {
    if (!d.mn || d.dead) return;
    EX.dw.forEach(e => {
      if (e === d || e.dead || !e.mn) return;
      const dx = d.x - e.x,
        dy = d.y - e.y,
        L = Math.hypot(dx, dy),
        mn = 110 * exK(d.y);
      if (L < mn) {
        const u = L || 1,
          px = d.x + (L ? dx / u : 1) * 2.4 * dt,
          py = d.y + (L ? dy / u : 0) * 2.4 * dt;
        if (exWalk(px, py)) {
          d.x = px;
          d.y = py;
        }
      }
    });
  });
  /* odpuzovani trpaslíků: aby tvořili mračno a nesplývali (min. odstup ~EXSEP*perspektiva, svislá osa stlačená); prostorová mřížka, tlačí se oba */
  {
    const A = EX.dw,
      N = A.length;
    if (N > 1) {
      const CS = 150,
        HS = new Map();
      for (let i = 0; i < N; i++) {
        const d = A[i];
        if (d.dead) continue;
        const key = Math.floor(d.x / CS) * 4096 + Math.floor(d.y / CS);
        let l = HS.get(key);
        if (!l) HS.set(key, (l = []));
        l.push(i);
      }
      const pu = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) {
        const d = A[i];
        if (d.dead) continue;
        const cx = Math.floor(d.x / CS),
          cy = Math.floor(d.y / CS),
          r0 = EXSEP * exK(d.y);
        for (let gx = cx - 1; gx <= cx + 1; gx++)
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            const l = HS.get(gx * 4096 + gy);
            if (!l) continue;
            for (const j of l) {
              if (j <= i) continue;
              const e = A[j],
                r = (r0 + EXSEP * exK(e.y)) / 2;
              let dx = d.x - e.x,
                dy = (d.y - e.y) * 1.6;
              if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
              let L = Math.hypot(dx, dy);
              if (L >= r) continue;
              if (L < 0.5) {
                dx = Math.random() - 0.5;
                dy = Math.random() - 0.5;
                L = Math.hypot(dx, dy) || 1;
              }
              const f = ((r - L) / r) * EXSEPF * dt,
                ux = (dx / L) * f,
                uy = ((dy / L) * f) / 1.6;
              pu[i * 2] += ux;
              pu[i * 2 + 1] += uy;
              pu[j * 2] -= ux;
              pu[j * 2 + 1] -= uy;
            }
          }
      }
      for (let i = 0; i < N; i++) {
        const d = A[i];
        if (d.dead) continue;
        let px = pu[i * 2],
          py = pu[i * 2 + 1];
        const m = Math.hypot(px, py),
          mx = 9 * dt;
        if (m > mx) {
          px *= mx / m;
          py *= mx / m;
        }
        if (!m) continue;
        if (exWalk(d.x + px, d.y + py)) {
          d.x += px;
          d.y += py;
        } else if (exWalk(d.x + px, d.y)) d.x += px;
        else if (exWalk(d.x, d.y + py)) d.y += py;
      }
    }
  }
  exDepStep(dt);
  exCartStep(dt);
  exArStep(dt);
  if (EX.mit <= 0 && !EX.dead) {
    EX.mit = 0;
    EX.dead = true;
    EX.why = 'mit';
    exSubmitAll(false);
  }
  EX.sl.forEach(r => (r.t += dt));
  EX.sl = EX.sl.filter(r => r.t < 24);
  EX.dw = EX.dw.filter(d => !d.dead);
  EX.pt.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.l -= dt;
  });
  EX.pt = EX.pt.filter(p => p.l > 0);
  exFxStep(dt);
  exCam(dt);
}
