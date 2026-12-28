"""Hra 2 – karty (větévky, jehličí, kapradí, rákos, břečťan, lišejník, pavučina: obrázky s průhledností na plochém čtverci) a další povrchy (mech, bahno, šindel).
Karta: u doprava, v nahoru, kořen je dole uprostřed (lišejník a břečťan visí shora). Průhlednost je v políčku výška. Kreslí je js/misto.js podle čísla povrchu
(js/povrch.js), na mapy je dává Dil.karta v 3d/mista/dilna.py. Výpočet a uložení stejně jako povrchy.py:
    python 3d/textury/karty.py [jméno …]      potom blender … uloz.py -- jména
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import povrchy
from povrchy import *


class Karta:
    """Malíř: tahy a listy se překrývají podle výšky z."""

    def __init__(self, s):
        self.r = np.random.default_rng(9000 + s)
        self.H, self.B, self.D = np.full((K, K), -9.0), np.zeros((K, K, 3)), np.full((K, K), 0.75)

    def _okno(self, x0, y0, x1, y1):
        i0, i1 = max(0, int(x0 * K)), min(K, int(x1 * K) + 2)
        j0, j1 = max(0, int(y0 * K)), min(K, int(y1 * K) + 2)
        return (slice(j0, j1), slice(i0, i1)) if i1 > i0 and j1 > j0 else None

    def _dej(self, w, h, m, barva, drs):
        m = m & (h > self.H[w])
        self.H[w] = np.where(m, h, self.H[w])
        self.B[w] = np.where(m[..., None], barva, self.B[w])
        self.D[w] = np.where(m, drs, self.D[w])

    def tah(self, body, r0, r1, barva, z=0.0, drs=0.85, zrno=0.25):
        """Oblá větvička přes body, tloušťka od r0 do r1."""
        P = A(body, float)
        n = len(P) - 1
        for i in range(n):
            a, b = P[i], P[i + 1]
            ra, rb = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
            R = max(ra, rb, 0.0011)
            w = self._okno(min(a[0], b[0]) - R, min(a[1], b[1]) - R, max(a[0], b[0]) + R, max(a[1], b[1]) + R)
            if not w:
                continue
            x, y = U[w] - a[0], V[w] - a[1]
            d = b - a
            l = max(1e-9, d @ d)
            t = clip((x * d[0] + y * d[1]) / l, 0, 1)
            q = np.hypot(x - d[0] * t, y - d[1] * t) / np.maximum(ra + (rb - ra) * t, 0.0011)
            j = 1 + zrno * np.sin((x * 3 + y) * 900 + i) * 0.5 + zrno * (x * d[1] - y * d[0]) / l ** 0.5 / R
            self._dej(w, z + np.sqrt(clip(1 - q * q, 0, 1)) * R, q < 1, A(barva) * j[..., None], drs)

    def list_(self, x, y, uhel, l, s, barva, z=0.0, laloky=0, prohyb=0.3, drs=0.5, zub=0.0):
        """List: řapík v (x, y), délka l, šířka s·l; laloky = břečťan nebo javor."""
        w = self._okno(x - l * 1.1, y - l * 1.1, x + l * 1.1, y + l * 1.1)
        if not w:
            return
        ex, ey = U[w] - x, V[w] - y
        c, si = np.cos(uhel), np.sin(uhel)
        a, b = (ex * c + ey * si) / l, (-ex * si + ey * c) / l
        b = b - prohyb * 0.35 * a * a
        if laloky:
            f, q = np.arctan2(b, a - 0.32), np.hypot(a - 0.32, b)
            R = 0.36 + 0.24 * np.abs(np.cos(f * laloky / 2)) ** 1.5 * (0.75 + 0.25 * np.cos(f)) - 0.14 * hl(2.5, 3.14, np.abs(f))
            m = q < R
            zil = np.minimum.reduce([np.abs(b * np.cos(g) - (a - 0.02) * np.sin(g)) + 9 * ((a * np.cos(g) + b * np.sin(g)) < 0) for g in (0, 0.85, -0.85)])
            okr = 1 - q / np.maximum(R, 1e-3)
        else:
            W = s * np.sin(np.pi * clip(a, 0, 1) ** 0.72) ** 0.85 * (1.08 - 0.25 * a) + zub * 0.03 * np.abs(np.sin(a * 60))
            m = (a > 0) & (a < 1) & (np.abs(b) < W)
            zil = np.minimum(np.abs(b), np.abs(np.sin((a * 11 - np.abs(b) * 9) * 1.6)) * 0.10 + 0.012)
            okr = 1 - np.abs(b) / np.maximum(W, 1e-3)
        q = self.r.uniform(-1, 1, 3)
        h = z + l * (0.10 * np.abs(b) + 0.10 * (q[0] * b + 0.5 * q[1] * a) - 0.12 * a * a - 0.02 * (zil < 0.014))
        j = (0.86 + 0.30 * hl(0.03, 0.0, zil) + 0.22 * okr) * (1 + 0.14 * q[2]) * (1 - 0.25 * hl(0.10, 0.0, okr))
        rgb = A(barva) * j[..., None]
        if self.r.uniform() < 0.28:  # suché okraje a skvrny
            rgb = mix(rgb, A([1.25, 0.72, 0.34]) * j[..., None] * 0.8, hl(0.45, 0.0, okr + 0.35 * np.sin(a * 23 + b * 31 + q[0] * 9))[..., None])
        self._dej(w, h, m, rgb, drs)

    def hotovo(self, kde=None):
        m = (self.H > -5).astype(float)
        if kde is not None:
            m = m * kde
        v = rozmaz(m, 0.012) + 1e-4  # pod okrajem pokračuje barva i výška, ať v dálce nevznikne lem
        h0, b0 = rozmaz(np.where(m > 0, self.H, 0), 0.012) / v, np.stack([rozmaz(self.B[..., i] * m, 0.012) / v for i in range(3)], -1)
        h = np.where(m > 0, self.H, h0)
        rgb = np.where(m[..., None] > 0, self.B, np.where(v[..., None] > 0.02, b0, self.B[m > 0].mean(0)))
        return h, clip(rgb, 0.02, 3), self.D, m, m


def cara(r, x, y, f, l, ohyb, n=7, tiha=0.0):
    L = [(x, y)]
    for i in range(n):
        f += ohyb / n + r.uniform(-0.09, 0.09)
        x, y = x + np.cos(f) * l / n, y + np.sin(f) * l / n - tiha * l * (i / n) ** 2 / n
        L.append((x, y))
    return L, f


KURA_B, ZELEN = A([0.62, 0.50, 0.38]), A([0.88, 1.08, 0.62])


def vetev_list(m):
    k = Karta(1)
    r = k.r
    osa, _ = cara(r, 0.5, -0.01, 1.57, 0.80, 0.0, 12)
    k.tah(osa, 0.011, 0.003, KURA_B)
    vet = [(osa[i], s * r.uniform(0.75, 1.15), r.uniform(0.34, 0.44) * (1.08 - i / 15)) for i in range(1, 12) for s in (-1, 1) if r.uniform() < 0.8] + [(osa[-1], 0.1, 0.12)]
    for q, (p, o, l) in enumerate(vet):
        L, f = cara(r, *p, 1.57 - o, l, 0.35 * np.sign(o), 6)
        k.tah(L, 0.005, 0.0016, KURA_B, 0.004)
        for i in range(1, len(L)):
            for s in (-1, 1):
                if r.uniform() < 0.10:
                    continue
                g = np.arctan2(L[i][1] - L[i - 1][1], L[i][0] - L[i - 1][0])
                zz = r.uniform(-0.012, 0.03)
                b = ZELEN * r.uniform(0.62, 1.15) * (0.7 + 14 * max(0, zz)) * A([1 + 0.3 * r.uniform(-0.5, 1), 1, 1])
                k.list_(*L[i], g + s * r.uniform(0.5, 1.15), r.uniform(0.058, 0.092), r.uniform(0.21, 0.28), b, zz)
        k.list_(*L[-1], f, 0.10, 0.24, ZELEN * r.uniform(0.9, 1.2), 0.03)
    return k.hotovo()


def vetev_jehl(m):
    k = Karta(2)
    r = k.r
    osa, _ = cara(r, 0.5, -0.01, 1.57, 0.95, 0.06, 12)
    k.tah(osa, 0.012, 0.003, KURA_B * 0.8, 0.004)

    def jehl(L, l, hust):
        for a, b in zip(L, L[1:]):
            f = np.arctan2(b[1] - a[1], b[0] - a[0])
            for i in range(hust):
                t = (i + r.uniform()) / hust
                x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                for s in (-1, 1):
                    g, q, zz = f + s * r.uniform(0.45, 0.95), l * r.uniform(0.75, 1.15), r.uniform(-0.006, 0.014)
                    b_ = A([0.62, 0.98, 0.66]) * r.uniform(0.55, 1.2) * (0.75 + 22 * max(0, zz)) if r.uniform() > 0.05 else A([1.2, 0.7, 0.35])
                    k.tah([(x, y), (x + np.cos(g) * q, y + np.sin(g) * q)], 0.0024, 0.0013, b_, zz, 0.5, 0.0)
    for i in range(1, 12):
        for s in (-1, 1):
            l = 0.44 * (1 - i / 13.5) * r.uniform(0.8, 1.08) + 0.03
            L, _ = cara(r, *osa[i], 1.57 - s * r.uniform(0.80, 1.05), l, s * 0.45, 5, 0.25)
            k.tah(L, 0.0045, 0.0015, KURA_B * 0.8, 0.002)
            jehl(L, 0.040, int(5 + 22 * l))
            for j in (2, 3):  # drobné postranní větvičky
                M, _ = cara(r, *L[j], 1.57 - s * r.uniform(0.25, 0.5), l * 0.42, 0, 3)
                jehl(M, 0.034, int(4 + 20 * l))
    jehl(osa, 0.040, 9)
    return k.hotovo()


def vetvicky(m):
    k = Karta(3)
    r = k.r

    def roste(x, y, f, l, t, hl_):
        L, g = cara(r, x, y, f, l, r.uniform(-0.6, 0.6), 7)
        k.tah(L, t, t * 0.45, KURA_B * r.uniform(0.75, 1.1), t)
        if hl_:
            for i in range(2, 8):
                if r.uniform() < 0.82:
                    roste(*L[i], f + (1 if i % 2 else -1) * r.uniform(0.45, 1.0), l * r.uniform(0.34, 0.58), t * 0.48, hl_ - 1)
    roste(0.5, -0.01, 1.57, 0.70, 0.011, 3)
    return k.hotovo()


def rakos(m):
    k = Karta(4)
    r = k.r
    for i in range(75):
        x, l = 0.5 + 0.36 * r.normal() * 0.6, r.uniform(0.35, 0.92)
        x = clip(x, 0.12, 0.88)
        L, _ = cara(r, x, -0.02, 1.57 - (x - 0.5) * 0.7 + r.uniform(-0.12, 0.12), l, -np.sign(x - 0.5) * 0.0 + r.uniform(-0.7, 0.7), 9)
        su = r.uniform()
        b = mix(A([0.90, 1.0, 0.52]), A([1.35, 1.05, 0.58]), su) * r.uniform(0.5, 1.1)
        k.tah(L, r.uniform(0.0045, 0.0085), 0.0010, b, r.uniform(0, 0.04), 0.6, 0.35)
    for i in range(7):  # palice orobince
        x = r.uniform(0.25, 0.75)
        L, _ = cara(r, x, -0.02, 1.57 + r.uniform(-0.12, 0.12), r.uniform(0.75, 0.93), r.uniform(-0.12, 0.12), 9)
        k.tah(L, 0.0042, 0.0026, A([1.1, 0.95, 0.55]), 0.045)
        k.tah(L[6:9], 0.0125, 0.0115, A([0.62, 0.34, 0.17]), 0.05, 0.95, 0.15)
    return k.hotovo()


def kapradi(m):
    k = Karta(5)
    r = k.r
    osa, _ = cara(r, 0.5, -0.01, 1.57, 0.98, 0.10, 26)
    k.tah(osa, 0.008, 0.002, A([0.75, 0.62, 0.35]), 0.012)
    for i in range(2, 27):
        t = i / 26
        l0 = 0.40 * np.sin(np.pi * clip(t * 0.90 + 0.10, 0, 1)) ** 0.8
        for s in (-1, 1):
            p = osa[i] if i < len(osa) else osa[-1]
            L, _ = cara(r, *p, 1.57 - s * 1.18, l0 * r.uniform(0.9, 1.05), s * 0.42, 14)
            b0 = A([0.80, 1.06, 0.52]) * r.uniform(0.75, 1.1)
            k.tah(L, 0.0028, 0.001, b0 * 0.8, 0.006)
            for j in range(1, 15):
                q = l0 * 0.16 * (1.1 - j / 16) + 0.006
                g = np.arctan2(L[j][1] - L[j - 1][1], L[j][0] - L[j - 1][0])
                for w in (-1, 1):
                    k.list_(*L[j], g + w * 1.15, q, 0.26, b0 * r.uniform(0.8, 1.2), r.uniform(0, 0.006), prohyb=-w * 0.4)
    return k.hotovo()


def lisejnik(m):
    k = Karta(6)
    r = k.r
    for i in range(46):
        x = r.uniform(0.08, 0.92)
        d = r.uniform(0.3, 0.96) * (1 - 0.5 * abs(x - 0.5))
        L, _ = cara(r, x, 1.01, -1.57 + r.uniform(-0.1, 0.1), d, r.uniform(-0.25, 0.25), 12)
        b = mix(A([0.92, 1.05, 0.72]), A([1.0, 0.95, 0.60]), r.uniform()) * r.uniform(0.5, 1.1)
        k.tah(L, 0.0036, 0.0012, b, r.uniform(0, 0.012), 0.95)
        for a in L[1:]:
            for _ in range(6):
                M, _f = cara(r, *a, -1.57 + r.uniform(-1.1, 1.1), r.uniform(0.025, 0.075), r.uniform(-0.5, 0.5), 4, 0.5)
                k.tah(M, 0.0020, 0.0010, b * r.uniform(0.7, 1.3), r.uniform(0, 0.016), 0.95, 0.0)
    return k.hotovo()


def brectan(m):
    k = Karta(7)
    r = k.r
    for i in range(20):
        x = r.uniform(0.04, 0.96)
        d = r.uniform(0.35, 0.98)
        L, _ = cara(r, x, 1.01, -1.57 + r.uniform(-0.35, 0.35), d, r.uniform(-0.6, 0.6), 14)
        k.tah(L, 0.0050, 0.0018, KURA_B * 0.8, 0)
        for a in L:
            for _ in range(3):
                l, zz = r.uniform(0.045, 0.085), r.uniform(0.0, 0.035)
                b = mix(A([0.72, 1.02, 0.55]), A([0.95, 0.80, 0.45]), r.uniform() ** 4) * r.uniform(0.6, 1.1) * (0.6 + 14 * zz)
                k.list_(a[0] + r.uniform(-0.03, 0.03), a[1] + r.uniform(-0.02, 0.03), -1.57 + r.uniform(-1.0, 1.0), l, 0.3, b, zz, 5, drs=0.38)
    return k.hotovo()


def pavucina(m):
    k = Karta(8)
    r = k.r
    n, sx, sy = 17, 0.47, 0.56
    f = np.sort(np.arange(n) * 2 * np.pi / n + r.uniform(-0.12, 0.12, n))
    b = A([1.0, 1.0, 1.04])
    R = r.uniform(0.40, 0.62, n)
    for a, q in zip(f, R):
        k.tah([(sx, sy), (sx + np.cos(a) * q, sy + np.sin(a) * q)], 0.0016, 0.0022, b, 0.01, 0.4, 0)
    for j in range(24):
        t = 0.05 + j / 24 * 0.95
        for i in range(n):
            if r.uniform() < 0.10 + 0.25 * t:  # potrhané
                continue
            a, c, q, w = f[i], f[(i + 1) % n] + (2 * np.pi if i == n - 1 else 0), R[i] * t, R[(i + 1) % n] * t
            s = (q + w) / 2 * (0.86 + r.uniform(-0.03, 0.02))
            g = (a + c) / 2
            k.tah([(sx + np.cos(a) * q, sy + np.sin(a) * q), (sx + np.cos(g) * s, sy + np.sin(g) * s - 0.004), (sx + np.cos(c) * w, sy + np.sin(c) * w)], 0.0011, 0.0011, b * r.uniform(0.6, 1), 0.004, 0.4, 0)
    for i in range(26):  # cáry prachu a visící vlákna
        x, y = r.uniform(0.15, 0.85), r.uniform(0.2, 0.9)
        L, _ = cara(r, x, y, -1.57 + r.uniform(-0.3, 0.3), r.uniform(0.05, 0.24), r.uniform(-0.6, 0.6), 6)
        k.tah(L, 0.0016, 0.001, b * 0.8, 0.012, 0.5, 0)
    h, rgb, D, a, w = k.hotovo()
    a = clip(a + 0.42 * hl(0.10, 0.55, fbm(U, V, 7, n=5, s=300)) * hl(0.52, 0.25, np.hypot(U - sx, V - sy)), 0, 1)
    return h, np.where(w[..., None] > 0, rgb, 0.75), D, a, np.ones_like(w)


# ---- dlaždice ----
def mech(m):
    k = Karta(20)
    r = k.r
    f, z = fbm(U, V, 5, n=5, s=310), fbm(U, V, 40, n=4, s=311)
    d1, d2, c, _, _ = bunky(U, V, 9, s=312)
    pol = np.sqrt(clip(1 - (d1 / 0.85) ** 2, 0, 1))  # polštáře
    H, C, T = povrchy._stebla(12000, (0.006, 0.020), (0.0012, 0.0024), 7, 0.6)
    p = nahoda(C + 1, 1)
    h = 0.045 * pol + 0.018 * f + 0.0045 * z + 0.010 * H
    j = (0.55 + 0.50 * pol + 0.55 * clip(H, 0, 1) * (0.6 + 0.8 * p)) * (1 + 0.25 * f + 0.25 * z)
    zl = 0.55 * (nahoda(c, 3) - 0.35) + 0.5 * f
    rgb = np.stack([j * (0.88 + 0.45 * zl), j * (1.10 + 0.08 * zl), j * (0.66 - 0.10 * zl)], -1)
    su = hl(0.42, 0.75, fbm(U, V, 4, n=5, s=313))
    return h, mix(rgb, ton(0.62 + 0.35 * z, 1.4), (su * 0.7)[..., None]), 0.92 + 0 * h


def bahno(m):
    f, g, z = fbm(U, V, 3, n=5, s=320), fbm(U, V, 9, n=5, s=321), fbm(U, V, 60, n=3, s=322)
    H, C, D = povrchy._kaminky(160, 0.004, 0.017, 21)
    h = 0.070 * f + 0.026 * g + 0.0035 * z
    st = np.zeros((K, K))
    for i, x, y, w, t, r in carky(110, (0.05, 0.22), (0.0015, 0.0045), 22, prohnuti=0.8):  # kořínky, stébla
        ii, jj = (x * K).astype(int) % K, (y * K).astype(int) % K
        st[jj, ii] = np.maximum(st[jj, ii], np.sin(np.pi * clip(t, 0.05, 0.95)))
    st = clip(rozmaz(st, 0.0011) * 3.0, 0, 1)
    vod = np.percentile(h, 34)
    louze = hl(vod + 0.006, vod - 0.004, h)  # v prohlubních stojí voda
    ka = (C >= 0) & (louze < 0.6)
    h2 = np.maximum(h, vod) + 0.006 * st + np.where(ka, H * m * 0.5, 0)
    mokro = hl(vod + 0.035, vod, h)
    j = (0.95 + 0.35 * g + 0.22 * z) * (1 - 0.42 * mokro)
    rgb = ton(j, 0.7 + 0.5 * f)
    rgb = np.where(ka[..., None], ton(1.1 + 0.5 * (nahoda(C + 1, 1) - 0.5), 0.1), rgb)
    rgb = mix(rgb, ton(1.35, 1.2), (st * 0.65)[..., None])
    rgb = mix(rgb, ton(0.42, 0.2), (louze * 0.85)[..., None])
    return h2, rgb, mix(mix(0.86, 0.45, mokro), 0.05, louze)


def sindel(m):
    n, w = 7, 9
    v = V * n
    j0 = np.floor(v).astype(int)
    r = np.random.default_rng(33)
    O = r.uniform(0, 1, n)
    H, C, dd = np.full((K, K), -9.0), np.zeros((K, K), int), np.zeros((K, K))
    for dj in (0, 1):  # řada nad ní přesahuje dolů
        j = (j0 + dj) % n
        x = U * w + O[j] + 0.5 * (j % 2)
        i = np.floor(x).astype(int) % w
        c = j * w + i
        a, b = x % 1 - 0.5, v - j0 - dj  # b: −1 … 1 od horní hrany šindele
        dl = -0.62 + 0.34 * (nahoda(np.arange(n * w), 1)[c] - 0.3) + 0.05 * np.sin(a * 17 + c)
        uvn = (b > dl) & (np.abs(a) < 0.485 - 0.03 * nahoda(np.arange(n * w), 2)[c]) & (nahoda(np.arange(n * w), 6)[c] > 0.035)
        h = np.where(uvn, 0.030 * (0.5 - (b + 1) * 0.5) + 0.010 * nahoda(np.arange(n * w), 3)[c] + 0.020 * a * (nahoda(np.arange(n * w), 4)[c] - 0.5) + 0.02, -9)
        k = h > H
        H, C, dd = np.where(k, h, H), np.where(k, c + 1, C), np.where(k, np.minimum(b - dl, 0.5 - np.abs(a)), dd)
    f, z = fbm(U, V, 6, n=5, s=330), fbm(U, V, 50, 20, 4, s=331)
    je = C > 0
    h = np.where(je, H, 0) + 0.0018 * z + 0.004 * f
    j = np.where(je, 0.90 + 0.55 * (nahoda(C, 5) - 0.5), 0.25) * (1 + 0.20 * f + 0.22 * z) * (0.72 + 0.28 * hl(0, 0.10, dd))
    rgb = ton(j, 0.9 * (nahoda(C, 7) - 0.5))
    mch = hl(0.25, 0.65, fbm(U, V, 5, n=5, s=332))
    return h, mix(rgb, np.stack([j * 0.80, j * 1.02, j * 0.60], -1), (mch * 0.55)[..., None]), 0.74 + 0.1 * z


KARTY = {
    'vetev_list': (vetev_list, 1.0, 1.0), 'vetev_jehl': (vetev_jehl, 1.0, 1.2), 'vetvicky': (vetvicky, 1.0, 1.0), 'rakos': (rakos, 1.0, 0.8),
    'kapradi': (kapradi, 1.0, 1.0), 'lisejnik': (lisejnik, 1.0, 0.9), 'brectan': (brectan, 1.0, 1.0), 'pavucina': (pavucina, 1.0, 0.6),
    'mech': (mech, 1.1, 0.9), 'bahno': (bahno, 3.0, 1.1), 'sindel': (sindel, 2.4, 1.3),
}
povrchy.POVRCHY.update(KARTY)

if __name__ == '__main__':
    with ProcessPoolExecutor(6) as p:
        for x in p.map(uprav, sys.argv[1:] or list(KARTY)):
            print(x, flush=True)
