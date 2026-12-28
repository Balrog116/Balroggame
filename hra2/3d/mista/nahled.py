"""Rychlý obrázek dílů (jen kontrola tvaru): python nahled.py ven.png jmeno jmeno …"""
import struct
import sys
import zlib

import numpy as np

import knihovna
import znama  # noqa: F401 – přidá díly do knihovny
import veze  # noqa: F401
import cesta  # noqa: F401
import realne_dily  # noqa: F401
import dalsi  # noqa: F401
from dilna import A, cos, sin


def kresli(jmena, soubor, W=1500, sl=5, bunka=300):
    rad = (len(jmena) + sl - 1) // sl
    I = np.zeros((rad * bunka, sl * bunka, 3)) + 0.10
    S = A([0.5, 0.75, 0.55]) / np.linalg.norm([0.5, 0.75, 0.55])
    tris = 0
    for q, j in enumerate(jmena):
        f = knihovna.KNIH.get(j) or knihovna.VECI[j]
        d = f()
        P, N, B, T = (np.concatenate(x) for x in (d.P, d.N, d.B, d.T))
        u, v = 0.55, 0.28
        X = P[:, 0] * cos(u) - P[:, 2] * sin(u)
        Z = P[:, 0] * sin(u) + P[:, 2] * cos(u)
        Y = P[:, 1] * cos(v) - Z * sin(v)
        Z = P[:, 1] * sin(v) + Z * cos(v)
        m = (bunka - 16) / max(np.ptp(X), np.ptp(Y))
        x, y = (X - (X.max() + X.min()) / 2) * m + bunka / 2, bunka / 2 - (Y - (Y.max() + Y.min()) / 2) * m
        o = I[q // sl * bunka:(q // sl + 1) * bunka, q % sl * bunka:(q % sl + 1) * bunka]
        hl = np.full((bunka, bunka), -1e9)
        c = B[:, :3] * np.where(B[:, 3:4] > 0.95, 1.2, (np.maximum(N @ S, 0) * 2.2 + 0.35 * (1 + N[:, 1]))[:, None])
        n = 0
        for t in T:
            a, b, e = t
            s = (x[b] - x[a]) * (y[e] - y[a]) - (y[b] - y[a]) * (x[e] - x[a])
            n += 1
            if s >= -1e-9:
                continue
            x0, x1 = max(0, int(min(x[t]))), min(bunka - 1, int(max(x[t])) + 1)
            y0, y1 = max(0, int(min(y[t]))), min(bunka - 1, int(max(y[t])) + 1)
            if x1 < x0 or y1 < y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            w1 = ((gx - x[a]) * (y[e] - y[a]) - (gy - y[a]) * (x[e] - x[a])) / s
            w2 = ((x[b] - x[a]) * (gy - y[a]) - (y[b] - y[a]) * (gx - x[a])) / s
            z = Z[a] + (Z[b] - Z[a]) * w1 + (Z[e] - Z[a]) * w2
            ok = (w1 >= -0.01) & (w2 >= -0.01) & (w1 + w2 <= 1.01) & (z > hl[y0:y1 + 1, x0:x1 + 1])
            hl[y0:y1 + 1, x0:x1 + 1][ok] = z[ok]
            barva = c[a] * (1 - w1 - w2)[..., None] + c[b] * w1[..., None] + c[e] * w2[..., None]
            o[y0:y1 + 1, x0:x1 + 1][ok] = barva[ok]
        tris += n
        print(j, n, 'troj.', [round(float(v), 1) for v in np.ptp(P, axis=0)])
    I = (np.clip(I, 0, 1) ** 0.4545 * 255).astype('u1')
    h, w = I.shape[:2]
    raw = b''.join(b'\0' + r.tobytes() for r in I)
    k = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(soubor, 'wb').write(b'\x89PNG\r\n\x1a\n' + k(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + k(b'IDAT', zlib.compress(raw, 6)) + k(b'IEND', b''))


if __name__ == '__main__':
    kresli(sys.argv[2:], sys.argv[1])
