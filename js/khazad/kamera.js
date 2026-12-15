/* Khazad-dûm: kamera (úvodní zoom, sledování, přehled z věže) a otřesy. */
import { S } from '../zaklad/stav.js';
import { ED } from './editor.js';
import { exPl } from './hraci.js';
import { EX, EXH, EXH0, EXOV, EXW, EXX0, EXX1, EXZ0, exK, exZy } from './svet.js';
import { NET } from '../sit/sit.js';
import { W } from '../zaklad/platno.js';
import { pvK } from '../zaklad/pv.js';

// kamera: jeden hráč / online = vlastní Balrog; lokálně více hráčů = oddálí se, aby byli vidět všichni
export const EXZI = 180;
export function exCam(dt, snap) {
  const f = snap ? 1 : 1 - Math.pow(0.88, dt),
    loc = EX.np > 1 && !NET.on,
    intro = EX.zi > 0 && !ED.on && !snap;
  let z = EXZ0,
    tx,
    ty,
    twv = false;
  /* úvod hry: chvíli celá mapa přes obrazovku, pak ~2 s plynulý přílet k Balrogovi (geometrická interpolace zoomu) */
  if (intro) {
    EX.zi -= dt;
    const ZT = EX.zt || EXZI,
      el = ZT - EX.zi,
      q = Math.max(0, Math.min(1, (el - 60 - (ZT - EXZI)) / (EXZI - 60))),
      e = q * q * (3 - 2 * q),
      IW = (3840 * EXW) / 1672,
      IH = (2160 * EXH0) / 941,
      zF = Math.min(W / IW, S.H / IH),
      zN = EXZ0 * pvK();
    let px = 0,
      py = 0,
      n = 0;
    for (let i = 0; i < EX.np; i++) {
      const p = exPl(i);
      if (p) {
        px += p.x;
        py += p.y;
        n++;
      }
    }
    if (!n) {
      px = EX.x;
      py = EX.y;
      n = 1;
    }
    px /= n;
    py /= n;
    z = zF * Math.pow(zN / zF, e);
    S.EXZ = EX.z = z;
    S.VW = W / z;
    S.VH = S.H / z;
    const cxN = px,
      cyN = py - (S.H / zN) * 0.12;
    EX.cx = (IW / 2 - (1084 * EXW) / 1672) * (1 - e) + cxN * e - S.VW / 2;
    EX.cy = (IH / 2 - (609 * EXH0) / 941) * (1 - e) + cyN * e - S.VH / 2;
  } else if (!loc) {
    const p = exPl(EX.view | 0) || EX;
    tx = p.x;
    ty = p.y;
    z = exZy(p.y);
    if (p.tw && !ED.on) {
      twv = true;
      z = Math.min(W / ((3840 * EXW) / 1672), S.H / ((2160 * EXH0) / 941)) * 0.98;
    }
    EX.z += (z - EX.z) * f;
    S.EXZ = EX.z;
    S.VW = W / S.EXZ;
    S.VH = S.H / S.EXZ;
    if (twv) {
      tx = (3840 * EXW) / 1672 / 2 - (1084 * EXW) / 1672 - S.VW / 2;
      ty = (2160 * EXH0) / 941 / 2 - (609 * EXH0) / 941 - S.VH / 2;
    } else {
      tx -= S.VW / 2;
      ty -= S.VH * 0.62;
    }
  } else {
    let A = [];
    for (let i = 0; i < EX.np; i++) {
      const p = exPl(i);
      if (!p.out) A.push(p);
    }
    if (!A.length) for (let i = 0; i < EX.np; i++) A.push(exPl(i));
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    A.forEach(p => {
      const k = exK(p.y);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y - 430 * k);
      y1 = Math.max(y1, p.y + 40);
    });
    z = Math.max(0.24, Math.min(exZy(y1), W / (x1 - x0 + 1000), S.H / (y1 - y0 + 520)));
    EX.z += (z - EX.z) * (snap ? 1 : Math.min(1, f * 1.4));
    S.EXZ = EX.z;
    S.VW = W / S.EXZ;
    S.VH = S.H / S.EXZ;
    tx = (x0 + x1) / 2 - S.VW / 2;
    ty = (y0 + y1) / 2 - S.VH / 2;
  }
  if (!intro) {
    EX.cx += (tx - EX.cx) * f;
    EX.cy += (ty - EX.cy) * f;
  }
  if (!intro && !twv) {
    if (S.VW >= EXX1 - EXX0 + 2 * EXOV) EX.cx = (EXX0 + EXX1 - S.VW) / 2;
    else EX.cx = Math.max(EXX0 - EXOV, Math.min(EXX1 - S.VW + EXOV, EX.cx));
    if (S.VH >= EXH + 1.25 * EXOV) EX.cy = (EXH - S.VH) / 2;
    else EX.cy = Math.max(-EXOV * 0.5, Math.min(EXH - S.VH + EXOV * 0.75, EX.cy));
  }
}
export function exShake(v, i) {
  if (!NET.on || i === (EX.view | 0)) EX.shk = Math.max(EX.shk || 0, v);
}
