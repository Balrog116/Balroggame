/* Khazad-dûm: hledání cest a pohyb po mapě (pole vzdáleností, klouzání). */
import { S } from '../zaklad/stav.js';
import { exPl } from './hraci.js';
import { exMask, exWalk } from './mapa.js';
import { CH, CW, EX, EXC, GH, GL, GW, GW0, IMW } from './svet.js';

/* Hladký okraj cest: binární maska (±1) se rozmaže, nulová hladina je plynulá křivka; normála = gradient pole. Jen pro pohyb Balroga (trpaslíci dál používají mřížku). */
S.EXSM = null;
function exSm() {
  if (S.EXSM) return S.EXSM;
  const M = exMask(),
    A = new Float32Array(GW * GH),
    B = new Float32Array(GW * GH),
    R = 5,
    K = [];
  let ks = 0;
  for (let i = -R; i <= R; i++) {
    const w = Math.exp((-i * i) / (2 * 1.8 * 1.8));
    K.push(w);
    ks += w;
  }
  for (let i = 0; i < K.length; i++) K[i] /= ks;
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      let a = 0;
      for (let k = -R; k <= R; k++) {
        const x = Math.max(0, Math.min(GW - 1, i + k));
        a += K[k + R] * (M[j * GW + x] ? 1 : -1);
      }
      A[j * GW + i] = a;
    }
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      let a = 0;
      for (let k = -R; k <= R; k++) {
        const y = Math.max(0, Math.min(GH - 1, j + k));
        a += K[k + R] * A[y * GW + i];
      }
      B[j * GW + i] = a;
    }
  return (S.EXSM = B);
}
function exSmV(wx, wy) {
  const F = exSm(),
    fx = wx / CW + GL - 0.5,
    fy = wy / CH - 0.5,
    i = Math.floor(fx),
    j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= GW - 1 || j >= GH - 1) return -1;
  const u = fx - i,
    v = fy - j,
    o = j * GW + i;
  return (F[o] * (1 - u) + F[o + 1] * u) * (1 - v) + (F[o + GW] * (1 - u) + F[o + GW + 1] * u) * v;
}
export const exWalkS = (wx, wy) => exSmV(wx, wy) > 0;
function exSmN(wx, wy) {
  const e = CW * 0.8,
    gx = exSmV(wx + e, wy) - exSmV(wx - e, wy),
    gy = exSmV(wx, wy + (e * CH) / CW) - exSmV(wx, wy - (e * CH) / CW),
    l = Math.hypot(gx, gy);
  return l > 1e-4 ? [gx / l, gy / l] : null;
}
export function exNearest(wx, wy) {
  if (exWalk(wx, wy)) return [wx, wy];
  const cw = CW,
    ch = CH;
  for (let r = 1; r < 60; r++)
    for (let a = 0; a < 16; a++) {
      const t = (a / 16) * 6.2832,
        x = wx + Math.cos(t) * r * cw,
        y = wy + Math.sin(t) * r * ch;
      if (exWalk(x, y)) return [x, y];
    }
  return null;
}
export function exSlide(x, y, mx, my) {
  if (!mx && !my) return [0, 0];
  if (exWalkS(x + mx, y + my)) return [mx, my];
  {
    const n = exSmN(x, y);
    if (n) {
      const L = Math.hypot(mx, my),
        d = mx * n[0] + my * n[1];
      if (d < 0) {
        let tx = mx - d * n[0],
          ty = my - d * n[1],
          tl = Math.hypot(tx, ty);
        if (tl < L * 0.05) {
          const sg = EX.slg || 1;
          tx = -n[1] * sg;
          ty = n[0] * sg;
          tl = 1;
        } else {
          EX.slg = -mx * n[1] + my * n[0] > 0 ? 1 : -1;
        }
        tx /= tl;
        ty /= tl;
        const sp = Math.max(tl, L * 0.6);
        for (const k of [1, 0.7, 0.4, 0.2]) {
          for (const o of [0, 0.15, 0.35]) {
            const vx = (tx * sp + n[0] * L * o) * k,
              vy = (ty * sp + n[1] * L * o) * k;
            if (exWalkS(x + vx, y + vy)) return [vx, vy];
          }
        }
      }
    }
  }
  const exWalk = exWalkS;
  // klouzání po zdi: směr zdi z širšího okolí (vyhladí „schody“ mřížky), pohyb do zdi se převede na pohyb podél ní (min. 60 % rychlosti), případně s mírným odklonem od zdi
  {
    const L = Math.hypot(mx, my),
      cw = CW * 2.4;
    let nx = 0,
      ny = 0;
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * 6.2832,
        cx = Math.cos(t),
        cy = Math.sin(t);
      if (!exWalk(x + cx * cw, y + cy * cw)) {
        nx += cx;
        ny += cy;
      }
    }
    const nl = Math.hypot(nx, ny);
    if (nl > 0.01) {
      nx /= nl;
      ny /= nl;
      const d = mx * nx + my * ny;
      if (d > 0) {
        const tx = mx - d * nx,
          ty = my - d * ny,
          tl = Math.hypot(tx, ty);
        {
          const sg0 = EX.slg || 1,
            CD =
              tl > L * 0.35
                ? [[tx / tl, ty / tl, Math.max(tl, L * 0.6), 0]]
                : [
                    [-ny * sg0, nx * sg0, L * 0.6, sg0],
                    [ny * sg0, -nx * sg0, L * 0.6, -sg0]
                  ];
          for (const [ux, uy, ln, sgn] of CD)
            for (const b of [0, 0.3, 0.6, 0.9, 1.25, 1.6, 1.9])
              for (const k of [1, 0.6, 0.35]) {
                const c = Math.cos(b),
                  sn = Math.sin(b),
                  vx = (ux * c - nx * sn) * ln * k,
                  vy = (uy * c - ny * sn) * ln * k;
                if (exWalk(x + vx, y + vy)) {
                  EX.slg = sgn || (-ux * ny + uy * nx > 0 ? 1 : -1);
                  return [vx, vy];
                }
              }
        }
      }
    }
  }
  const L0 = Math.hypot(mx, my),
    ux = mx / L0,
    uy = my / L0,
    sg = EX.slg || 1;
  for (const ln of [1, 0.5])
    for (let a = 0.15; a < 2.0; a += 0.15) {
      const f = Math.max(0.6, Math.cos(a)) * ln;
      for (const q of [sg, -sg]) {
        const c = Math.cos(a * q),
          sn = Math.sin(a * q),
          nx = (ux * c - uy * sn) * L0 * f,
          ny = (ux * sn + uy * c) * L0 * f;
        if (exWalk(x + nx, y + ny)) {
          EX.slg = q;
          return [nx, ny];
        }
      }
    }
  return [0, 0];
}
export const OX = [1, -1, 0, 0, 1, 1, -1, -1],
  OY = [0, 0, 1, -1, 1, -1, 1, -1];
let EXFQ = null,
  EXFB = [null, null],
  EXFI = 0;
S.EXFC = -1;
export function exFlow() {
  const M = exMask(),
    N = GW * GH;
  if (!EXFQ) {
    EXFQ = new Int32Array(N);
    EXFB = [new Int16Array(N), new Int16Array(N)];
  }
  const C = [];
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (!p || p.out) continue;
    let sx = Math.floor(p.x / CW) + GL,
      sy = Math.floor(p.y / CH);
    if (!(sx >= 0 && sy >= 0 && sx < GW && sy < GH && M[sy * GW + sx])) {
      const n = exNearest(p.x, p.y);
      if (!n) continue;
      sx = Math.floor(n[0] / CW) + GL;
      sy = Math.floor(n[1] / CH);
    }
    C.push(sy * GW + sx);
  }
  if (!C.length) return;
  const c0 = C.join(',');
  if (c0 === S.EXFC && EX.flow) return;
  S.EXFC = c0;
  EXFI ^= 1;
  const D = EXFB[EXFI],
    q = EXFQ;
  D.fill(-1);
  let t = 0;
  C.forEach(c => {
    if (D[c] < 0) {
      q[t++] = c;
      D[c] = 0;
    }
  });
  for (let h = 0; h < t; h++) {
    const c = q[h],
      cx = c % GW,
      cy = (c - cx) / GW,
      d = D[c] + 1;
    for (let k = 0; k < 8; k++) {
      const nx = cx + OX[k],
        ny = cy + OY[k];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (D[n] < 0 && M[n]) {
        D[n] = d;
        q[t++] = n;
      }
    }
  }
  EX.flow = D;
}
S.EXFM = null;
export function exFlowM() {
  if (S.EXFM) return;
  const M = exMask(),
    D = new Int16Array(GW * GH).fill(-1),
    q = [],
    sc = IMW / GW0,
    c0 = Math.floor(EXC.y / sc) * GW + Math.floor(EXC.x / sc) + GL,
    W0 = new Uint8Array(GW * GH),
    hole = !M[c0];
  if (hole) {
    const st = [c0];
    W0[c0] = 1;
    while (st.length) {
      const c = st.pop(),
        x = c % GW,
        y = (c - x) / GW;
      for (let k = 0; k < 4; k++) {
        const nx = x + OX[k],
          ny = y + OY[k];
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const n = ny * GW + nx;
        if (M[n] || W0[n]) continue;
        W0[n] = 1;
        st.push(n);
      }
    }
  }
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      if (!M[j * GW + i]) continue;
      let ok = false;
      if (hole) {
        if ((j + 0.5) * sc < EXC.y - 40) continue;
        for (let k = 0; k < 8 && !ok; k++) {
          const nx = i + OX[k],
            ny = j + OY[k];
          if (nx >= 0 && ny >= 0 && nx < GW && ny < GH && W0[ny * GW + nx]) ok = true;
        }
      } else ok = Math.hypot(((i - GL + 0.5) * sc - EXC.x) / EXC.rx, ((j + 0.5) * sc - EXC.y) / EXC.ry) < 1.3;
      if (ok) {
        D[j * GW + i] = 0;
        q.push(j * GW + i);
      }
    }
  for (let h = 0; h < q.length; h++) {
    const c = q[h],
      cx = c % GW,
      cy = (c - cx) / GW,
      d = D[c] + 1;
    for (let k = 0; k < 8; k++) {
      const nx = cx + OX[k],
        ny = cy + OY[k];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (D[n] < 0 && M[n]) {
        D[n] = d;
        q.push(n);
      }
    }
  }
  S.EXFM = D;
}
export function exDes(d, D, v) {
  const cx = Math.floor(d.x / CW) + GL,
    cy = Math.floor(d.y / CH);
  if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return -1;
  let bd = D[cy * GW + cx];
  if (bd < 0) return -1;
  if (bd === 0) return 0;
  let bx = 0,
    by = 0;
  for (let j = 0; j < 8; j++) {
    const nx = cx + OX[j],
      ny = cy + OY[j];
    if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
    const q = D[ny * GW + nx];
    if (q >= 0 && q < bd) {
      bd = q;
      bx = OX[j];
      by = OY[j];
    }
  }
  const l = Math.hypot(bx, by);
  if (l) {
    const nx = d.x + (bx / l) * v,
      ny = d.y + (by / l) * v;
    if (exWalk(nx, ny)) {
      d.x = nx;
      d.y = ny;
    } else if (exWalk(nx, d.y)) d.x = nx;
    else if (exWalk(d.x, ny)) d.y = ny;
    d.f = bx > 0 ? 1 : bx < 0 ? -1 : d.f;
  }
  return D[cy * GW + cx];
}
