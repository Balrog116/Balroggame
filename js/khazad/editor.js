/* Khazad-dûm: editor mapy (jen profil TEST). */
import { S } from '../zaklad/stav.js';
import { exOpen } from './khazad.js';
import { EXDEP0, EXDEPL, EXDRB } from './loziska.js';
import { EXMS, EXS, EXS0, exFlowReset, exMask, exMaskEnc, exMaskSet } from './mapa.js';
import { CH, CW, EX, EXH, EXW, EXX0, GH, GL, GW, IMW, exK } from './svet.js';
import { EXCART0, EXCARTL, EXCR } from './voziky.js';
import { NET } from '../sit/sit.js';
import { rpc } from '../ucet/supabase.js';
import { txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';

export const exIsTest = () =>
  !!(
    S.acct &&
    S.acct.nick &&
    String(S.acct.nick).toLowerCase() === 'test' &&
    !EX.gst &&
    !NET.on &&
    EX.np < 2
  );
export const ED = {
  on: false,
  tool: 'add',
  mode: 'path',
  r: 3,
  undo: [],
  changed: false,
  unsaved: false,
  msg: '',
  msgT: 0,
  down: false,
  lx: 0,
  ly: 0,
  mx: 0,
  my: 0,
  oc: null,
  octx: null,
  id: null,
  ovD: true,
  btns: []
};
const edSc = () => EXW / IMW,
  edW = (px, py) => [EX.cx + px / S.EXZ, EX.cy + py / S.EXZ],
  edMsg = (m, t) => {
    ED.msg = m;
    ED.msgT = t || 200;
  };
function edSnap() {
  ED.undo.push({
    m: new Uint8Array(exMask()),
    s: EXS.map(q => q.slice()),
    d: EXDEPL.map(q => q.slice()),
    c: EXCARTL.map(q => q.slice())
  });
  if (ED.undo.length > 25) ED.undo.shift();
}
function edUndo() {
  const u = ED.undo.pop();
  if (!u) {
    edMsg('Není co vracet');
    return;
  }
  S.EXM = u.m;
  EXS.length = 0;
  u.s.forEach(q => EXS.push(q));
  EXDEPL.length = 0;
  (u.d || []).forEach(q => EXDEPL.push(q));
  EXCARTL.length = 0;
  (u.c || []).forEach(q => EXCARTL.push(q));
  ED.ovD = true;
  ED.changed = ED.unsaved = true;
}
function edPaint(wx, wy) {
  const M = exMask(),
    v = ED.tool === 'add' ? 1 : 0,
    cx = Math.floor(wx / CW) + GL,
    cy = Math.floor(wy / CH),
    r = ED.r;
  let c2 = false;
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r + r * 0.6) continue;
      const x = cx + i,
        y = cy + j;
      if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      if (M[y * GW + x] !== v) {
        M[y * GW + x] = v;
        c2 = true;
      }
    }
  if (c2) {
    ED.changed = ED.unsaved = true;
    ED.ovD = true;
  }
}
function edSpawn(w) {
  const sc = edSc();
  if (ED.tool === 'add') {
    EXS.push([Math.round(w[0] / sc), Math.round(w[1] / sc)]);
    edMsg('Spawner přidán (' + EXS.length + ')');
  } else {
    let bi = -1,
      bd = 1e9;
    EXS.forEach((q, i) => {
      const d = Math.hypot(q[0] * sc - w[0], q[1] * sc - w[1]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0 || bd > 90 / Math.max(0.3, S.EXZ / 0.56)) {
      edMsg('Tady není žádný spawner');
      return;
    }
    if (EXS.length <= 1) {
      edMsg('Poslední spawner nejde smazat');
      return;
    }
    EXS.splice(bi, 1);
    edMsg('Spawner smazán (' + EXS.length + ')');
  }
  ED.changed = ED.unsaved = true;
}
function edPlace(w, L, nm) {
  const sc = edSc();
  if (ED.tool === 'add') {
    if (L.length >= (L === EXDEPL ? 20 : 40)) {
      edMsg('Dost – víc se nevejde');
      return;
    }
    L.push([Math.round(w[0] / sc), Math.round(w[1] / sc)]);
    edMsg(nm + ' přidán (' + L.length + ')');
  } else {
    let bi = -1,
      bd = 1e9;
    L.forEach((q, i) => {
      const d = Math.hypot(q[0] * sc - w[0], q[1] * sc - w[1]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0 || bd > 110 / Math.max(0.3, S.EXZ / 0.56)) {
      edMsg('Tady není žádný objekt tohoto druhu');
      return;
    }
    L.splice(bi, 1);
    edMsg(nm + ' smazán (' + L.length + ')');
  }
  ED.changed = ED.unsaved = true;
}
function edPlaceD(w, L, nm) {
  if (ED.tool === 'add') {
    const sc = edSc();
    let bi = -1,
      bd = 90 / S.EXZ;
    L.forEach((q, i) => {
      const d = Math.min(
        Math.hypot(q[0] * sc - w[0], q[1] * sc - w[1]),
        nm === 'Ložisko' ? Math.hypot(q[0] * sc - w[0], q[1] * sc - 130 * exK(q[1] * sc) - w[1]) : 1e9
      );
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi >= 0) {
      ED.drag = [L, bi];
      edMsg(nm + ': přesouvám (táhni)');
      return;
    }
  }
  edPlace(w, L, nm);
}
export function edZoom(f, px, py) {
  const w = edW(px, py),
    z = Math.max(0.12, Math.min(1.3, S.EXZ * f));
  S.EXZ = EX.z = z;
  S.VW = W / S.EXZ;
  S.VH = S.H / S.EXZ;
  EX.cx = w[0] - px / z;
  EX.cy = w[1] - py / z;
}
export function edOpen() {
  ED.on = true;
  EX.dbg = false;
  ED.undo = [];
  ED.changed = false;
  ED.down = false;
  ED.ovD = true;
  EX.shk = 0;
  for (const q in S.keys) S.keys[q] = false;
  edMsg('Editor mapy: WASD posun, kolečko zoom, tažení myší maluje', 400);
}
function edClose() {
  ED.on = false;
  ED.down = false;
  for (const q in S.keys) S.keys[q] = false;
  if (ED.changed) {
    exFlowReset();
    exOpen();
  }
}
async function edSave() {
  if (!S.acct || !S.acct.pin) {
    edMsg('Chybí přihlášení');
    return;
  }
  edMsg('Ukládám…', 600);
  try {
    const r = await rpc('uloz_mapu_khazad', {
      p_nick: S.acct.nick,
      p_pin: S.acct.pin,
      p_maska: exMaskEnc(),
      p_spawn: EXS,
      p_dep: EXDEPL,
      p_cart: EXCARTL
    });
    if (r && r.ok) {
      ED.unsaved = false;
      edMsg('Uloženo – platí pro všechny hráče', 300);
    } else edMsg('Uložení se nepovedlo (' + ((r && r.chyba) || 'chyba') + ')', 400);
  } catch (e) {
    edMsg('Uložení se nepovedlo (síť nebo databáze)', 400);
  }
}
function edOrig() {
  edSnap();
  exMaskSet(EXMS);
  EXS.length = 0;
  EXS0.forEach(q => EXS.push(q.slice()));
  EXDEPL.length = 0;
  EXDEP0.forEach(q => EXDEPL.push(q.slice()));
  EXCARTL.length = 0;
  EXCART0.forEach(q => EXCARTL.push(q.slice()));
  ED.ovD = true;
  ED.changed = ED.unsaved = true;
  edMsg('Vráceno původní nastavení – pro trvalou změnu dej Uložit');
}
const EDMODES = ['path', 'spawn', 'dep', 'cart'],
  EDMN = { path: 'Trasa', spawn: 'Spawner', dep: 'Ložisko', cart: 'Vozík' },
  edNext = () => {
    ED.mode = EDMODES[(EDMODES.indexOf(ED.mode) + 1) % EDMODES.length];
  };
export function edKey(e) {
  const c = e.code;
  if (c === 'Escape' || c === 'KeyG') edClose();
  else if (c === 'Digit1') ED.tool = 'del';
  else if (c === 'Digit2') ED.tool = 'add';
  else if (c === 'Tab') edNext();
  else if (c === 'BracketLeft' || c === 'Minus' || c === 'NumpadSubtract') ED.r = Math.max(1, ED.r - 1);
  else if (c === 'BracketRight' || c === 'Equal' || c === 'NumpadAdd') ED.r = Math.min(14, ED.r + 1);
  else if (c === 'KeyZ' || c === 'KeyU') edUndo();
  else if (c === 'Enter') edSave();
}
export function edStep(dt) {
  const sp = ((16 * dt) / S.EXZ) * (S.keys.ShiftLeft || S.keys.ShiftRight ? 2.5 : 1);
  if (S.keys.KeyA || S.keys.ArrowLeft) EX.cx -= sp;
  if (S.keys.KeyD || S.keys.ArrowRight) EX.cx += sp;
  if (S.keys.KeyW || S.keys.ArrowUp) EX.cy -= sp;
  if (S.keys.KeyS || S.keys.ArrowDown) EX.cy += sp;
  EX.cx = Math.max(-2500, Math.min(EXW + 2500 - S.VW, EX.cx));
  EX.cy = Math.max(-1500, Math.min(EXH + 1500 - S.VH, EX.cy));
  if (ED.msgT > 0) ED.msgT -= dt;
  if (ED.down) {
    const w = edW(ED.mx, ED.my);
    edStroke(w);
  }
  if (ED.drag) {
    const w = edW(ED.mx, ED.my),
      sc = edSc();
    ED.drag[0][ED.drag[1]] = [Math.round(w[0] / sc), Math.round(w[1] / sc)];
    ED.changed = ED.unsaved = true;
  }
}
function edStroke(w) {
  const d = Math.hypot(w[0] - ED.lx, w[1] - ED.ly),
    st = Math.max(1, Math.ceil(d / (CW * Math.max(1, ED.r * 0.6))));
  for (let i = 1; i <= st; i++) edPaint(ED.lx + ((w[0] - ED.lx) * i) / st, ED.ly + ((w[1] - ED.ly) * i) / st);
  ED.lx = w[0];
  ED.ly = w[1];
}
export function edPtr(e, k) {
  const [px, py] = cpos(e);
  ED.mx = px;
  ED.my = py;
  if (k === 'down') {
    if (e.button === 2) return;
    for (const b of ED.btns)
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        b.f();
        return;
      }
    if (py > S.H - 64) return;
    edSnap();
    const w = edW(px, py);
    if (ED.mode === 'spawn') edSpawn(w);
    else if (ED.mode === 'dep') edPlaceD(w, EXDEPL, 'Ložisko');
    else if (ED.mode === 'cart') edPlaceD(w, EXCARTL, 'Vozík');
    else {
      ED.down = true;
      ED.lx = w[0];
      ED.ly = w[1];
      edPaint(w[0], w[1]);
    }
  } else if (k === 'up') {
    ED.down = false;
    ED.drag = null;
  }
}
export function edWorld() {
  if (ED.ovD) {
    ED.ovD = false;
    if (!ED.oc) {
      ED.oc = document.createElement('canvas');
      ED.oc.width = GW;
      ED.oc.height = GH;
      ED.octx = ED.oc.getContext('2d');
      ED.id = ED.octx.createImageData(GW, GH);
    }
    const M = exMask(),
      d = ED.id.data;
    for (let k = 0; k < GW * GH; k++) {
      const o = k * 4,
        w = M[k];
      d[o] = w ? 40 : 0;
      d[o + 1] = w ? 230 : 0;
      d[o + 2] = w ? 70 : 0;
      d[o + 3] = w ? 90 : 0;
    }
    ED.octx.putImageData(ED.id, 0, 0);
  }
  ctx.save();
  ctx.translate(-EX.cx, -EX.cy);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(ED.oc, EXX0, 0, GW * CW, EXH);
  ctx.imageSmoothingEnabled = true;
  ctx.strokeStyle = '#ff3b2f';
  ctx.lineWidth = 4;
  ctx.strokeRect(EXX0, 0, GW * CW, EXH);
  const sc = edSc();
  ctx.font = 'bold 26px Georgia,serif';
  ctx.textAlign = 'center';
  EXS.forEach((q, i) => {
    ctx.beginPath();
    ctx.arc(q[0] * sc, q[1] * sc, 22, 0, 6.2832);
    ctx.fillStyle = 'rgba(255,140,20,.9)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#200';
    ctx.fillText(i + 1, q[0] * sc, q[1] * sc + 9);
  });
  EXDEPL.forEach((q, i) => {
    const x = q[0] * sc,
      y = q[1] * sc;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, 6.2832);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#07a';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#012';
    ctx.lineWidth = 5;
    ctx.strokeText('L' + (i + 1), x, y + 42);
    ctx.fillText('L' + (i + 1), x, y + 42);
    ctx.beginPath();
    ctx.ellipse(x, y, EXDRB * sc, EXDRB * sc * 0.5, 0, 0, 6.2832);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(120,210,255,.7)';
    ctx.stroke();
  });
  EXCARTL.forEach((q, i) => {
    const x = q[0] * sc,
      y = q[1] * sc;
    ctx.fillStyle = 'rgba(255,120,30,.92)';
    ctx.fillRect(x - 26, y - 22, 52, 44);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(x - 26, y - 22, 52, 44);
    ctx.fillStyle = '#200';
    ctx.fillText('V' + (i + 1), x, y + 9);
    ctx.beginPath();
    ctx.ellipse(x, y, EXCR * sc, (EXCR * sc) / 1.4, 0, 0, 6.2832);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,150,60,.55)';
    ctx.stroke();
  });
  if (ED.my < S.H - 64) {
    const w = edW(ED.mx, ED.my),
      col = ED.tool === 'add' ? '#3dff6a' : '#ff3b2f';
    ctx.beginPath();
    ctx.arc(w[0], w[1], ED.mode === 'path' ? (ED.r + 0.5) * CW : 30, 0, 6.2832);
    ctx.lineWidth = 3 / S.EXZ;
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  ctx.restore();
}
export function edUI() {
  ctx.save();
  ctx.globalAlpha = 1;
  const y0 = S.H - 56,
    B = [
      [
        'Červená: smazat (1)',
        ED.tool === 'del',
        '#d23b2e',
        () => {
          ED.tool = 'del';
        }
      ],
      [
        'Zelená: přidat (2)',
        ED.tool === 'add',
        '#2fb34a',
        () => {
          ED.tool = 'add';
        }
      ],
      ['Cíl: ' + EDMN[ED.mode] + ' (Tab)', false, '#c9a24a', edNext],
      [
        'Štětec − (' + ED.r + ')',
        false,
        '#8a7a5a',
        () => {
          ED.r = Math.max(1, ED.r - 1);
        }
      ],
      [
        'Štětec +',
        false,
        '#8a7a5a',
        () => {
          ED.r = Math.min(14, ED.r + 1);
        }
      ],
      ['Zpět (Z)', false, '#6a8ac9', edUndo],
      ['Uložit (Enter)', false, ED.unsaved ? '#ffb020' : '#6a8a6a', edSave],
      ['Původní', false, '#8a5a5a', edOrig],
      ['Zavřít (G)', false, '#aaa', edClose]
    ],
    bw = (W - 20) / B.length;
  ED.btns = [];
  ctx.fillStyle = 'rgba(15,8,4,.88)';
  ctx.fillRect(0, y0 - 8, W, 64);
  B.forEach((b, i) => {
    const x = 10 + i * bw,
      w = bw - 6;
    ED.btns.push({ x, y: y0, w, h: 44, f: b[3] });
    ctx.fillStyle = b[1] ? b[2] : 'rgba(40,24,12,.95)';
    ctx.fillRect(x, y0, w, 44);
    ctx.lineWidth = b[1] ? 4 : 2;
    ctx.strokeStyle = b[2];
    ctx.strokeRect(x, y0, w, 44);
    txt(b[0], x + w / 2, y0 + 29, 16, b[1] ? '#111' : '#f3e6cf', 'center', 1);
  });
  const info =
    'EDITOR MAPY  –  ' +
    (ED.tool === 'add' ? 'ZELENÁ: přidávám' : 'ČERVENÁ: mažu') +
    ' ' +
    (ED.mode === 'path'
      ? 'trasu (táhni myší)'
      : ED.mode === 'spawn'
        ? 'spawner (klikni)'
        : ED.mode === 'dep'
          ? 'ložisko mithrilu (klikni = přidat, táhni = přesunout)'
          : 'důlní vozík (klikni = přidat, táhni = přesunout)') +
    (ED.unsaved ? '   •  NEULOŽENO' : '');
  ctx.fillStyle = 'rgba(15,8,4,.8)';
  ctx.fillRect(W / 2 - 380, 8, 760, 34);
  txt(info, W / 2, 32, 20, ED.tool === 'add' ? '#8dff9f' : '#ff8a7a', 'center', 1);
  if (ED.msgT > 0 && ED.msg) {
    ctx.font = 'bold 22px Georgia,serif';
    const tw = ctx.measureText(ED.msg).width;
    ctx.fillStyle = 'rgba(15,8,4,.9)';
    ctx.fillRect(W / 2 - tw / 2 - 16, 48, tw + 32, 36);
    txt(ED.msg, W / 2, 73, 22, '#ffd9a0', 'center', 1);
  }
  ctx.restore();
}
