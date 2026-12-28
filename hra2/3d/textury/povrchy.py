"""Hra 2 – povrchy (kámen, zem, dřevo, kov, látka, listí, kůže…) spočítané v numpy, bez cizích fotek. Každý se dá skládat vedle sebe bez švu.
Čte je js/povrch.js. Jeden povrch = obrazky/../modely/povrch/<jméno>.webp, mřížka 3 × 2 políčka po VEL bodech:
    barva | výška | drsnost
    sklon x | sklon y | zastínění spár
Barva je násobek barvy z modelu: násobek = 2 · hodnota² (0,707 = beze změny). Pořadí a velikosti dlaždice (m) jsou v POVRCHY a stejně v js/povrch.js.

Spuštění z kořene hra2/ (Python z Blenderu, pak Blender jen uloží WEBP):
    python 3d/textury/povrchy.py [jméno …]      → 3d/textury/_vysledek/*.npy
    blender --background --factory-startup --python 3d/textury/uloz.py
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

VEL = 512
K = VEL * 2  # počítá se dvojnásobně jemně a zmenší
VEN = Path(__file__).resolve().parent / '_vysledek'
g1 = (np.arange(K) + 0.5) / K
U, V = np.meshgrid(g1, g1)  # u doprava, v nahoru (řádek 0 = v 0)
clip = np.clip
A = np.array


def hl(a, b, x):
    t = clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def perlin(u, v, px, py=None, s=0):
    """Šum −1..1, opakuje se po 1; px × py polí."""
    py = py or px
    r = np.random.default_rng(1000 + s)
    f = r.uniform(0, 2 * np.pi, (py, px))
    x, y = u * px, v * py
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x - i, y - j
    w = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    q = lambda di, dj: np.cos(f[(j + dj) % py, (i + di) % px]) * (a - di) + np.sin(f[(j + dj) % py, (i + di) % px]) * (b - dj)
    return mix(mix(q(0, 0), q(1, 0), w(a)), mix(q(0, 1), q(1, 1), w(a)), w(b)) * 1.5


def fbm(u, v, px, py=None, n=5, s=0, p=0.5):
    return sum(perlin(u, v, px * 2 ** i, (py or px) * 2 ** i, s + i * 17) * p ** i for i in range(n))


def hreben(u, v, px, py=None, n=4, s=0):
    return sum((1 - 2 * np.abs(perlin(u, v, px * 2 ** i, (py or px) * 2 ** i, s + i * 13))) * 0.5 ** i for i in range(n)) / 1.6


def bunky(u, v, px, py=None, s=0, roz=0.95):
    """Voronoi: vzdálenost k nejbližšímu a druhému středu (v polích), číslo buňky, vektor od středu."""
    py = py or px
    r = np.random.default_rng(2000 + s)
    O = r.uniform(0.5 - roz / 2, 0.5 + roz / 2, (py, px, 2))
    x, y = u * px, v * py
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    d1, d2 = np.full(u.shape, 9.0), np.full(u.shape, 9.0)
    c, dx, dy = np.zeros(u.shape, int), np.zeros(u.shape), np.zeros(u.shape)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            a, b = (i + di) % px, (j + dj) % py
            ex, ey = x - (i + di + O[b, a, 0]), y - (j + dj + O[b, a, 1])
            d = np.hypot(ex, ey)
            m = d < d1
            d2 = np.where(m, d1, np.minimum(d2, d))
            c, dx, dy, d1 = np.where(m, b * px + a, c), np.where(m, ex, dx), np.where(m, ey, dy), np.where(m, d, d1)
    return d1, d2, c, dx, dy


def nahoda(c, s=0):
    return np.random.default_rng(3000 + s).uniform(0, 1, int(c.max()) + 1)[c]


def plosky(u, v, px, py=None, s=0):
    """Lámaný kámen: každá buňka je jinak nakloněná rovina."""
    d1, d2, c, dx, dy = bunky(u, v, px, py, s)
    return dx * (nahoda(c, s + 1) - 0.5) * 1.6 + dy * (nahoda(c, s + 2) - 0.5) * 1.6 + (nahoda(c, s + 3) - 0.5) * 0.7, d2 - d1, c


def rozmaz(a, r):
    """Gaussovo rozmazání o r (podíl dlaždice), přes okraj navazuje."""
    f = np.fft.fftfreq(K) * K
    w = np.exp(-2 * (np.pi * r) ** 2 * (f[:, None] ** 2 + f[None] ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * w))


def carky(n, delka, sirka, s, smer=None, roz=9.0, prohnuti=0.3):
    """Rozhozené tenké čáry (škrábance, stébla): maska 0–1 a číslo čáry nejvýš navrchu."""
    r = np.random.default_rng(4000 + s)
    Z, C, T = np.zeros((K, K)), np.zeros((K, K), int), np.zeros((K, K))
    for i in range(n):
        l = r.uniform(*delka)
        w = r.uniform(*sirka)
        f = r.uniform(0, 2 * np.pi) if smer is None else smer + r.uniform(-roz, roz)
        t = np.linspace(0, 1, max(4, int(l * K * 1.3)))
        k = r.uniform(-prohnuti, prohnuti)
        x = r.uniform() + l * (np.cos(f) * t - np.sin(f) * k * t * t)
        y = r.uniform() + l * (np.sin(f) * t + np.cos(f) * k * t * t)
        yield i, x, y, w, t, r


def splat(kusy, tvar):
    """Rozhodí předměty podle výšky: tvar(ex, ey, náhoda) → (výška nebo −1, doplněk). kusy = [(x, y, r, úhel, z, náhoda)]."""
    H, C, D = np.full((K, K), -1.0), np.full((K, K), -1, int), np.zeros((K, K))
    for i, (x, y, r, f, z, q) in enumerate(kusy):
        n = int(np.ceil(r * K)) + 2
        i0, j0 = int(x * K), int(y * K)
        I = np.arange(-n, n + 1)
        ex, ey = np.meshgrid((I + i0 + 0.5) / K - x, (I + j0 + 0.5) / K - y)
        c, s = np.cos(f), np.sin(f)
        h, d = tvar((ex * c + ey * s) / r, (-ex * s + ey * c) / r, q)
        jj, ii = np.meshgrid((I + j0) % K, (I + i0) % K, indexing='ij')
        h = np.where(h >= 0, h * r + z, -1)
        m = h > H[jj, ii]
        H[jj, ii] = np.where(m, h, H[jj, ii])
        C[jj, ii] = np.where(m, i, C[jj, ii])
        D[jj, ii] = np.where(m, d, D[jj, ii])
    return H, C, D


def rady(vysky, pocty, s, kriv=0.0):
    """Zdivo: řady kamenů různé šířky. Vrací vzdálenost ke spáře (m při dlaždici 1), číslo kamene a místo v něm."""
    r = np.random.default_rng(5000 + s)
    u = U + kriv * fbm(U, V, 6, n=3, s=s + 40)
    v = V + kriv * fbm(U, V, 6, n=3, s=s + 70)
    v = v % 1
    hr = np.concatenate([[0], np.cumsum(vysky)]) / sum(vysky)
    d, c, X, Y = np.zeros((K, K)), np.zeros((K, K), int), np.zeros((K, K)), np.zeros((K, K))
    zac = 0
    for j, n in enumerate(pocty):
        m = (v >= hr[j]) & (v < hr[j + 1])
        w = r.uniform(0.75, 1.3, n)
        k = np.concatenate([[0], np.cumsum(w)]) / w.sum()
        x = (u[m] + r.uniform()) % 1
        i = clip(np.searchsorted(k, x, 'right') - 1, 0, n - 1)
        dx = np.minimum(x - k[i], k[i + 1] - x)
        dy = np.minimum(v[m] - hr[j], hr[j + 1] - v[m])
        # zaoblené rohy
        R = 0.022
        d[m] = np.where((dx < R) & (dy < R), R - np.hypot(R - dx, R - dy), np.minimum(dx, dy))
        c[m] = zac + i
        X[m], Y[m] = x - (k[i] + k[i + 1]) / 2, v[m] - (hr[j] + hr[j + 1]) / 2
        zac += n
    return d, c, X, Y


def ton(j, tep=0.0):
    """Jas a teplota → násobek RGB."""
    j = np.asarray(j)
    return np.stack([j * (1 + 0.16 * tep), j, j * (1 - 0.18 * tep)], -1)


# ---- povrchy: vrací výšku v m, násobek barvy, drsnost ----
def skala(m):
    u, v = U + 0.035 * fbm(U, V, 3, n=4, s=1), V + 0.035 * fbm(U, V, 3, n=4, s=2)
    a, e1, c1 = plosky(u, v, 5, 7, 3)
    b, e2, c2 = plosky(u, v, 12, 15, 8)
    c, e3, _ = plosky(u, v, 30, 34, 13)
    b, c = rozmaz(b, 0.0022), rozmaz(c, 0.0022)
    vrst = fbm(U * 1, v + 0.05 * fbm(U, V, 2, n=3, s=21), 2, 16, 4, s=22)
    f = fbm(U, V, 24, n=5, s=30)
    pukl = hl(0.10, 0.0, e1) * hl(-0.15, 0.35, perlin(U, V, 4, s=33))
    zub = np.minimum(hreben(u, v, 4, 5, 5, s=36), 0.75)  # ostré hřbety a štěrbiny
    h = 0.17 * a + 0.045 * b + 0.010 * c + 0.05 * vrst + 0.11 * zub + 0.14 * fbm(U, V, 3, n=4, s=35) + 0.022 * f + 0.006 * fbm(U, V, 70, n=3, s=37) - 0.05 * pukl
    lis = hl(0.18, 0.55, fbm(U, V, 7, n=5, s=41)) * hl(-0.2, 0.3, f)
    j = 0.86 + 0.12 * zub + 0.34 * vrst + 0.16 * (nahoda(c1, 5) - 0.5) + 0.12 * (nahoda(c2, 6) - 0.5) + 0.22 * f
    rgb = ton(j, 0.5 * fbm(U, V, 3, n=4, s=44)) * (1 - 0.45 * pukl[..., None])
    rgb = mix(rgb, ton(1.25, -0.1) * 1.0, (lis * 0.45)[..., None])
    return h, rgb, 0.80 - 0.10 * nahoda(c1, 9)


def _zdivo(m, vysky, pocty, s, spara, hl_sp, posun, hrub, ruz, kriv):
    d, c, X, Y = rady(vysky, pocty, s, kriv)
    otl = 0.5 + 0.5 * fbm(U, V, 14, n=4, s=s + 1)  # odštípané hrany
    dd = d - spara - 0.012 * hl(0.55, 1.0, otl) * hrub
    okr = hl(0, 0.004 + 0.026 * hrub, dd)
    a = rozmaz(plosky(U, V, 14, 16, s + 3)[0], 0.007)
    f = fbm(U, V, 20, n=5, s=s + 5)
    diry = hl(0.24, 0.05, bunky(U, V, 34, s=s + 7)[0]) * hl(0.1, 0.5, perlin(U, V, 9, s=s + 8))
    nak = X * (nahoda(c, 1) - 0.5) + Y * (nahoda(c, 2) - 0.5)
    kam = posun * (nahoda(c, 3) - 0.5) + 0.10 * hrub * nak + hrub * (0.012 * a + 0.006 * f) + 0.010 * hrub * fbm(U, V, 5, n=3, s=s + 9) - 0.006 * diry * hrub
    malta = -hl_sp + 0.004 * fbm(U, V, 40, n=3, s=s + 11)
    h = mix(malta, kam, okr)
    j = 1.0 + ruz * (nahoda(c, 4) - 0.5) + 0.16 * f + 0.10 * a * hrub
    stek = fbm(U, V, 10, 2, 4, s=s + 13)
    j = j * (1 - 0.22 * hl(0.05, 0.6, stek))
    rgb = ton(j, (nahoda(c, 5) - 0.5) * 0.7 + 0.35 * fbm(U, V, 4, n=3, s=s + 15))
    rgb *= (1 - 0.35 * diry)[..., None]
    rgb = mix(ton(0.52 + 0.15 * f, 0.25), rgb, okr[..., None])
    rgb = rgb * (1 + 0.16 * hl(0.0, 0.5, dd / 0.03) * hl(1.0, 0.4, dd / 0.03))[..., None]  # ošlapaná světlá hrana
    return h, rgb, mix(0.92, 0.72, okr)


def kvadry(m):
    return _zdivo(m, [1.0, 0.85, 1.1, 0.9, 1.15], [3, 4, 3, 4, 3], 10, 0.004, 0.034, 0.030, 1.0, 0.42, 0.004)


def kvadry_hladke(m):
    return _zdivo(m, [1, 1, 1, 1, 1], [3, 3, 3, 3, 3], 60, 0.0016, 0.010, 0.006, 0.34, 0.20, 0.0008)


def hladky(m):
    f, z = fbm(U, V, 6, n=6, s=80), fbm(U, V, 40, n=4, s=81)
    d, e, c = bunky(U + 0.03 * fbm(U, V, 4, n=4, s=82), V + 0.03 * fbm(U, V, 4, n=4, s=83), 4, s=84)[:3]
    vlas = hl(0.022, 0.0, e - d) * hl(0.05, 0.45, perlin(U, V, 3, s=85))
    dir_ = hl(0.30, 0.10, bunky(U, V, 46, s=86)[0]) * hl(0.15, 0.55, perlin(U, V, 7, s=87))
    h = 0.012 * f + 0.0035 * z - 0.010 * vlas - 0.006 * dir_
    zil = hreben(U + 0.05 * f, V + 0.05 * f, 3, n=4, s=88)
    j = 1.0 + 0.16 * f + 0.10 * z + 0.10 * (zil - 0.4) - 0.20 * hl(0.1, 0.6, fbm(U, V, 8, 2, 4, s=89))
    return h, ton(j, 0.5 * fbm(U, V, 3, n=4, s=90)) * (1 - 0.45 * vlas - 0.30 * dir_)[..., None], 0.66 + 0.12 * z


def dlazba(m):
    d, c, X, Y = rady([1.0, 1.25, 0.9, 1.1], [3, 2, 3, 3], 100, 0.0035)
    otl = 0.5 + 0.5 * fbm(U, V, 16, n=4, s=101)
    dd = d - 0.0035 - 0.013 * hl(0.55, 1.0, otl)
    okr = hl(0, 0.017, dd)
    e = bunky(U + 0.03 * fbm(U, V, 5, n=4, s=102), V + 0.03 * fbm(U, V, 5, n=4, s=103), 6, s=104)
    pras = hl(0.030, 0.0, e[1] - e[0]) * (nahoda(c, 1) > 0.62)
    f, z = fbm(U, V, 12, n=5, s=105), fbm(U, V, 60, n=3, s=106)
    oslap = hl(0.0, 0.12, dd)  # uprostřed ošlapané doleštěné, po krajích hrubší
    diry = hl(0.28, 0.08, bunky(U, V, 40, s=107)[0]) * hl(0.1, 0.5, perlin(U, V, 8, s=108))
    kam = 0.026 * (nahoda(c, 2) - 0.5) + 0.12 * (X * (nahoda(c, 3) - 0.5) + Y * (nahoda(c, 4) - 0.5)) + 0.010 * f - 0.010 * oslap + 0.0030 * z - 0.016 * pras - 0.007 * diry
    p1 = bunky(U, V, 90, s=109)
    h = mix(-0.030 + 0.008 * clip(1 - p1[0] * 2, 0, 1), kam, okr)
    j = 1.0 + 0.40 * (nahoda(c, 5) - 0.5) + 0.18 * f + 0.08 * z + 0.10 * oslap
    rgb = ton(j, (nahoda(c, 6) - 0.5) * 1.0 + 0.3 * f) * (1 - 0.50 * pras - 0.30 * diry)[..., None]
    rgb = mix(ton(0.42 + 0.25 * nahoda(p1[2], 7), 0.4), rgb, okr[..., None])
    return h, rgb, mix(0.95, mix(0.72, 0.50, oslap), okr)


def _kaminky(n, r0, r1, s, zapusteni=0.55):
    r = np.random.default_rng(6000 + s)
    kusy = [(r.uniform(), r.uniform(), r0 + (r1 - r0) * r.uniform() ** 2.2, r.uniform(0, 6.3), 0, r.uniform(0, 1, 6)) for _ in range(n)]

    def tvar(x, y, q):
        f = np.arctan2(y, x)
        R = 0.80 + 0.10 * np.sin(2 * f + q[0] * 6) + 0.07 * np.sin(3 * f + q[1] * 6) + 0.03 * np.sin(5 * f + q[2] * 6)
        d = np.hypot(x, y * (1.0 + 0.5 * q[3])) / R
        return np.where(d < 1, np.sqrt(clip(1 - d ** 2.6, 0, 1)) * (0.62 + 0.12 * (x * (q[4] - 0.5) + y * (q[5] - 0.5)) * 2), -1), d
    H, C, D = splat(kusy, tvar)
    return np.where(H >= 0, H - r0 * 0.2, 0), C, D


def hlina(m):
    f, z = fbm(U, V, 5, n=6, s=120), fbm(U, V, 48, n=4, s=121)
    H, C, D = _kaminky(430, 0.0045, 0.030, 1)
    H2, C2, D2 = _kaminky(1500, 0.0016, 0.0045, 2)
    zem = 0.045 * f + 0.0045 * z
    zap = hl(-0.35, 0.35, fbm(U, V, 4, n=3, s=123))
    ka = np.where(C >= 0, H * m * (0.55 + 0.45 * zap) - 0.006, -1)
    kb = np.where(C2 >= 0, H2 * m * 0.8 - 0.001, -1)
    k, kk = ka > np.maximum(kb, 0.0), (kb >= ka) & (kb > 0)
    h = zem + np.where(k, ka, np.where(kk, kb, 0))
    j = 0.86 + 0.42 * f + 0.20 * z
    rgb = ton(j, 0.8 + 0.6 * f)
    rgb = np.where(k[..., None], ton(1.05 + 0.7 * (nahoda(C + 1, 1) - 0.4), -0.5 + 1.0 * nahoda(C + 1, 2)), rgb)
    rgb = np.where(kk[..., None], ton(1.0 + 0.8 * (nahoda(C2 + 1, 3) - 0.4), 0.5 * nahoda(C2 + 1, 4)), rgb)
    return h, rgb * (1 + 0.10 * z)[..., None], np.where(k, 0.7, 0.95)


def _stebla(n, delka, sirka, s, zdvih):
    H, C, T = np.zeros((K, K)), np.full((K, K), -1, int), np.zeros((K, K))
    for i, x, y, w, t, r in carky(n, delka, sirka, s, prohnuti=0.7):
        z0, zk = r.uniform(0, 0.55), r.uniform(0.5, 1.0) * zdvih
        W = np.maximum(1, np.ceil(w * K * (1 - t * 0.85)).astype(int))
        ax, ay = np.gradient(x), np.gradient(y)
        l = np.hypot(ax, ay) + 1e-9
        for o in np.arange(-W.max(), W.max() + 0.01, 0.7):
            m = np.abs(o) <= W
            ii, jj = ((x[m] - ay[m] / l[m] * o / K) * K).astype(int) % K, ((y[m] + ax[m] / l[m] * o / K) * K).astype(int) % K
            h = z0 + zk * np.sin(t[m] * 2.2) - 0.10 * np.abs(o) / W[m]
            q = h > H[jj, ii]
            H[jj[q], ii[q]], C[jj[q], ii[q]], T[jj[q], ii[q]] = h[q], i, t[m][q]
    return H, C, T


def trava(m):
    H, C, T = _stebla(9000, (0.030, 0.085), (0.0012, 0.0026), 1, 0.7)
    f = fbm(U, V, 4, n=5, s=130)
    p = nahoda(C + 1, 1)
    j = np.where(C >= 0, 0.45 + 0.85 * clip(H, 0, 1) * (0.7 + 0.6 * p), 0.28) * (1 + 0.25 * f)
    z = nahoda(C + 1, 2)
    zlut = np.where(z > 0.80, 1.6, 0.35 * T + 0.5 * f)
    rgb = np.stack([j * (0.92 + 0.42 * zlut), j * (1.06 + 0.10 * zlut), j * (0.86 - 0.18 * zlut)], -1)
    rgb = np.where((C < 0)[..., None], ton(0.34, 1.0), rgb)
    return 0.050 * H + 0.03 * f, rgb, np.where(C >= 0, 0.70, 0.95)


def snih(m):
    f, z = fbm(U, V, 3, n=5, s=140), fbm(U, V, 70, n=3, s=141)
    vl = fbm(U + 0.05 * f, V, 3, 7, 3, s=142)
    zrno = bunky(U, V, 150, s=143)
    h = 0.075 * f + 0.022 * vl + 0.0011 * z + 0.0008 * (1 - zrno[0])
    j = 1.0 + 0.05 * f + 0.05 * vl + 0.05 * z
    rgb = np.stack([j * (0.985 + 0.03 * f), j, j * (1.03 - 0.02 * f)], -1)
    return h, rgb, np.where(nahoda(zrno[2], 3) > 0.955, 0.12, 0.62)


def popel(m):
    u, v = U + 0.05 * fbm(U, V, 4, n=4, s=150), V + 0.05 * fbm(U, V, 4, n=4, s=151)
    a, e, c = plosky(u, v, 6, s=152)
    b, e2, c2 = plosky(u, v, 17, s=153)
    f, z = fbm(U, V, 7, n=6, s=154), fbm(U, V, 54, n=3, s=155)
    H, C, D = _kaminky(620, 0.0035, 0.022, 5)
    puk, puk2 = hl(0.085, 0.0, e), hl(0.10, 0.0, e2) * hl(0.0, 0.5, perlin(U, V, 5, s=156))
    nanos = hl(0.05, 0.45, fbm(U, V, 4, n=4, s=157))  # popel zavál prohlubně
    kam = 0.055 * a + 0.018 * b + 0.018 * f + 0.004 * z - 0.045 * puk - 0.012 * puk2
    h = mix(kam, 0.022 * f + 0.003 * z + 0.006, nanos * 0.85)
    k = (C >= 0) & (H * m * 0.8 > 0.010 * nanos + 0.003)
    h = np.where(k, h + H * m * 0.8, h)
    j = 0.92 + 0.30 * (nahoda(c, 1) - 0.5) + 0.20 * (nahoda(c2, 2) - 0.5) + 0.26 * f + 0.10 * z
    rgb = ton(j, 0.4 * f) * (1 - 0.55 * puk - 0.30 * puk2)[..., None]
    rgb = mix(rgb, ton(1.18 + 0.20 * z + 0.15 * f, 0.15), (nanos * 0.7)[..., None])
    rgb = np.where(k[..., None], ton(0.9 + 0.8 * (nahoda(C + 1, 3) - 0.4), 0.6 * nahoda(C + 1, 4) - 0.2), rgb)
    return h, rgb, mix(0.72, 0.96, nanos)


def drevo(m):
    d, c = np.minimum((U * 4) % 1, 1 - (U * 4) % 1) / 4, (np.floor(U * 4) % 4).astype(int)
    o = nahoda(c, 1)
    vv = (V + o) % 1
    suk = np.zeros((K, K))
    r = np.random.default_rng(8)
    ux = U + 0.0
    for i in range(7):  # suky: léta se kolem nich ohýbají
        x, y = r.uniform(), r.uniform()
        ex, ey = (U - x + 0.5) % 1 - 0.5, ((V - y + 0.5) % 1 - 0.5) * 0.45
        q = np.hypot(ex, ey)
        ux = ux + 0.020 * np.sign(ex) * np.exp(-(q / 0.035) ** 2)
        suk = np.maximum(suk, hl(0.016, 0.006, q))
    vlak = fbm(ux + o[...] * 1.0, vv, 26, 2, 5, s=160)
    leta = np.sin((ux * 4 % 1) * 40 + 5 * fbm(U, vv, 4, 1, 4, s=161) + o * 20)
    jem = fbm(U, V, 130, 6, 3, s=162)
    puk = hl(0.55, 0.85, hreben(ux + 0.3, vv, 14, 1, 3, s=163)) * hl(0.1, 0.5, perlin(U, V, 4, 2, s=164))
    sp = hl(0.006, 0.0015, d)
    h = 0.0040 * vlak + 0.0022 * leta + 0.0018 * jem - 0.010 * puk - 0.012 * sp + 0.004 * (o - 0.5) - 0.002 * suk
    j = 1.0 + 0.24 * vlak + 0.13 * leta + 0.14 * jem + 0.35 * (nahoda(c, 2) - 0.5)
    rgb = ton(j, 0.45 * vlak + 0.8 * (nahoda(c, 3) - 0.5)) * (1 - 0.55 * puk - 0.60 * sp - 0.50 * suk)[..., None]
    return h, rgb, 0.78 + 0.08 * jem


def kura(m):
    u, v = U + 0.035 * fbm(U, V, 5, 3, 4, s=170), V + 0.06 * fbm(U, V, 4, 3, 3, s=171)
    a = 1 - np.abs(perlin(u, v, 9, 3, s=172)) * 2.0
    b = 1 - np.abs(perlin(u, v, 19, 6, s=173)) * 2.0
    e = bunky(u, v, 13, 5, s=174)
    r1, r2 = np.abs(perlin(u, v, 11, 2, s=178)), np.abs(perlin(u + 0.02 * b, v, 21, 4, s=179))
    br = np.minimum(hl(0.0, 0.22, r1), 0.45 + 0.55 * hl(0.0, 0.20, r2)) * (0.62 + 0.38 * hl(0.0, 0.16, e[1] - e[0]))  # svislé brázdy, napříč jen mělké praskliny
    f, z = fbm(U, V, 12, 8, 5, s=175), fbm(U, V, 60, 40, 3, s=176)
    h = 0.040 * br + 0.016 * np.minimum(a, 0.9) + 0.009 * b + 0.010 * f + 0.0035 * z
    j = 0.56 + 0.46 * br + 0.22 * f + 0.16 * z + 0.12 * a
    mech = hl(0.22, 0.60, fbm(U, V, 5, n=5, s=177)) * br
    rgb = mix(ton(j, 0.45 * f + 0.3 * (nahoda(e[2], 1) - 0.5)), np.stack([j * 0.86, j * 1.20, j * 0.62], -1), (mech * 0.25)[..., None])
    return h, rgb, 0.92 - 0.05 * br


def kov(m):
    f, z = fbm(U, V, 5, n=6, s=180), fbm(U, V, 70, n=3, s=181)
    d1, d2, c, _, _ = bunky(U, V, 13, s=182)
    dul = -0.0028 * clip(1 - d1 * 1.3, 0, 1) ** 2
    S = np.zeros((K, K))
    for i, x, y, w, t, r in carky(260, (0.03, 0.32), (0.0005, 0.0012), 3, prohnuti=0.05):
        ii, jj = (x * K).astype(int) % K, (y * K).astype(int) % K
        s = r.uniform(0.3, 1) * np.sin(np.pi * t)
        S[jj, ii] = np.maximum(S[jj, ii], s)
    S = rozmaz(S, 0.0007) * 2.2
    rez = hl(0.10, 0.50, fbm(U + 0.03 * z, V, 6, n=6, s=184) - 0.10 * S)
    dk = hl(0.35, 0.12, bunky(U, V, 60, s=185)[0]) * rez
    h = 0.0040 * f + dul - 0.0009 * S + 0.0016 * z * rez - 0.0022 * dk
    j = 1.0 + 0.16 * f + 0.55 * S + 0.05 * z
    rgb = ton(j, 0.05)
    rgb = mix(rgb, np.stack([0.98 + 0.4 * z, 0.60 + 0.25 * z, 0.40 + 0.15 * z], -1), (rez * 0.75)[..., None])
    return h, rgb, clip(mix(0.34 + 0.10 * f, 0.90, rez) - 0.10 * S, 0.1, 1)


def latka(m):
    n = 84
    x, y = U * n, V * n
    a, b = np.floor(x).astype(int), np.floor(y).astype(int)
    nav = (a + b) % 2
    h1 = np.sqrt(clip(1 - ((x % 1) * 2 - 1) ** 2, 0, 1)) * (0.55 + 0.45 * np.sin(np.pi * (y % 1)))
    h2 = np.sqrt(clip(1 - ((y % 1) * 2 - 1) ** 2, 0, 1)) * (0.55 + 0.45 * np.sin(np.pi * (x % 1)))
    t = np.where(nav == 0, h1, h2)
    f, z = fbm(U, V, 3, n=5, s=190), fbm(U, V, 30, n=4, s=191)
    nit = nahoda(np.where(nav == 0, a, b + n), 1)
    h = 0.0022 * t + 0.012 * f + 0.0012 * z
    sp = hl(0.15, 0.6, fbm(U, V, 4, n=5, s=192))
    j = 0.72 + 0.42 * t + 0.22 * (nit - 0.5) + 0.14 * z - 0.22 * sp
    return h, ton(j, 0.5 * sp + 0.2 * f), 0.95 + 0 * t


def listi(m):
    r = np.random.default_rng(9)
    kusy = [(r.uniform(), r.uniform(), r.uniform(0.030, 0.052), r.uniform(0, 6.3), r.uniform(0, 1), r.uniform(0, 1, 4)) for _ in range(1250)]

    def tvar(x, y, q):
        w = 0.42 * np.sin(np.pi * clip((x + 1) / 2, 0, 1)) ** 0.75 * (1.12 - 0.35 * x)
        uv = np.abs(y) < w
        zeb = 0.5 + 0.5 * np.cos((x * 9 + np.abs(y) * 7))
        h = np.where(uv, 0.45 * np.abs(y) / 0.42 + 0.10 * zeb + 0.25 * (1 - x * x) + 0.5 * x * (q[0] - 0.5), -1)
        return np.where(uv, h * 0.6, -1), np.where(np.abs(y) < 0.030 * (1.3 - x), 1.0, 0.35 * zeb * uv)
    # výška = vrstva listu (0 = mezera, skrz je vidět)
    H, C, D = splat([(a, b, c, d, e * 0.05, f) for a, b, c, d, e, f in kusy], tvar)
    je = C >= 0
    p, q = nahoda(C + 1, 1), nahoda(C + 1, 2)
    hh = np.where(je, H, 0)
    vr = np.where(je, A([k[4] for k in kusy] + [0])[C], 0)
    j = np.where(je, 0.55 + 0.75 * vr + 0.25 * (p - 0.5) + 0.22 * D, 0.2)
    zl = 0.9 * (q - 0.45)
    rgb = np.stack([j * (0.95 + 0.42 * zl), j * (1.03 + 0.05 * zl), j * (0.85 - 0.25 * zl)], -1)
    return hh * m * 0.8, rgb, np.where(je, 0.55, 1.0), np.where(je, 0.25 + 0.75 * vr, 0)


def kuze(m):
    u, v = U + 0.02 * fbm(U, V, 6, n=4, s=200), V + 0.02 * fbm(U, V, 6, n=4, s=201)
    d1, d2, c, _, _ = bunky(u, v, 26, 30, s=202)
    e1, e2, c2, _, _ = bunky(u, v, 62, 66, s=203)
    vr = hreben(u, v, 5, 9, 4, s=204)
    f = fbm(U, V, 6, n=5, s=205)
    br = hl(0.0, 0.42, d2 - d1)
    br2 = hl(0.0, 0.45, e2 - e1)
    por = hl(0.30, 0.12, bunky(U, V, 74, s=206)[0]) * hl(-0.1, 0.4, perlin(U, V, 9, s=207))
    brad = hl(0.42, 0.10, bunky(U, V, 17, s=208)[0]) * (nahoda(bunky(U, V, 17, s=208)[2], 5) > 0.80)
    h = 0.0036 * br + 0.0016 * br2 - 0.0060 * hl(0.45, 0.85, vr) + 0.006 * f - 0.0016 * por + 0.0065 * brad
    j = 0.80 + 0.20 * br + 0.10 * br2 + 0.20 * f - 0.26 * hl(0.45, 0.85, vr) - 0.12 * por + 0.12 * brad
    zil = hl(0.72, 0.92, hreben(U + 0.02 * f, V, 4, n=3, s=209))
    rgb = ton(j, 0.55 * fbm(U, V, 4, n=4, s=210))
    rgb = mix(rgb, np.stack([j * 0.86, j * 0.90, j * 1.02], -1), (zil * 0.45)[..., None])
    return h, rgb, clip(0.62 - 0.14 * br + 0.10 * f, 0.2, 1)


def zlato(m):
    r = np.random.default_rng(11)
    kusy = [(r.uniform(), r.uniform(), r.uniform(0.030, 0.040), r.uniform(0, 6.3), r.uniform(0, 0.06), r.uniform(-1, 1, 3)) for _ in range(1500)]

    def tvar(x, y, q):
        d = np.hypot(x, y)
        lem = hl(0.78, 0.84, d) * hl(1.0, 0.94, d)
        raz = 0.5 + 0.5 * np.sin(np.arctan2(y, x) * (3 + int(3 * abs(q[2]))) + d * 7)
        return np.where(d < 1, 0.9 + 0.50 * (q[0] * x + q[1] * y) + 0.10 * lem + 0.05 * raz * (d < 0.7), -1), lem
    H, C, D = splat(kusy, tvar)
    p = nahoda(C + 1, 1)
    okr = rozmaz((np.abs(np.diff(C, axis=0, append=C[:1])) > 0).astype(float), 0.0012)
    j = (0.80 + 0.35 * p + 0.20 * D) * (1 - clip(okr * 1.2, 0, 0.5))
    return clip(H, 0, 9) * m * 0.55, ton(np.where(C >= 0, j, 0.25), 0.5 * (nahoda(C + 1, 2) - 0.5)), np.where(C >= 0, 0.26 + 0.12 * p, 0.8)


# jméno: (funkce, dlaždice v m, zvýraznění sklonu); pořadí = číslo vrstvy v js/povrch.js
POVRCHY = {
    'skala': (skala, 4.0, 0.80), 'kvadry': (kvadry, 4.2, 1.1), 'kvadry_hladke': (kvadry_hladke, 3.4, 1.4), 'hladky': (hladky, 2.6, 1.3),
    'dlazba': (dlazba, 4.4, 1.0), 'hlina': (hlina, 2.4, 1.0), 'trava': (trava, 1.6, 0.9), 'snih': (snih, 3.0, 0.8),
    'popel': (popel, 3.6, 1.0), 'drevo': (drevo, 1.3, 1.3), 'kura': (kura, 1.5, 0.75), 'kov': (kov, 1.1, 1.2),
    'latka': (latka, 0.55, 1.0), 'listi': (listi, 1.2, 1.0), 'kuze': (kuze, 0.5, 1.0), 'zlato': (zlato, 0.75, 0.9),
}


def zmensi(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def uprav(j):
    fn, m, sila = POVRCHY[j]
    h, rgb, drs, *kryti = fn(m)
    t = m / K
    sx, sy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) / (2 * t) * sila, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / (2 * t) * sila
    l = np.sqrt(1 + sx * sx + sy * sy)
    nx, ny = sx / l, sy / l
    # zastínění: o kolik je bod níž než okolí
    ao = np.ones_like(h)
    for r, k in ((0.006, 0.55), (0.02, 0.60), (0.06, 0.45)):
        ao *= 1 - k * clip((rozmaz(h, r) - h) / (r * m * 0.55), 0, 1)
    vys = kryti[0] if kryti else (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1))
    L = [zmensi(x) for x in (clip(vys, 0, 1), clip(drs * np.ones_like(h), 0, 1), nx * 0.5 + 0.5, ny * 0.5 + 0.5, clip(ao, 0, 1))]
    b = np.stack([zmensi(np.clip(rgb[..., c], 0.004, 2.0)) for c in range(3)], -1)
    b = b / (b[zmensi(kryti[1]) > 0.5].mean() if len(kryti) > 1 else b.mean())  # průměr = beze změny barvy modelu
    b = np.sqrt(clip(b, 0, 2) / 2)
    g = lambda x: np.repeat(x[..., None], 3, -1)
    obr = np.concatenate([np.concatenate([b, g(L[0]), g(L[1])], 1), np.concatenate([g(L[2]), g(L[3]), g(L[4])], 1)], 0)
    VEN.mkdir(exist_ok=True)
    np.save(VEN / f'{j}.npy', (clip(obr, 0, 1) * 255 + 0.5).astype(np.uint8))
    return f'{j}: sklon {np.sqrt((nx**2+ny**2).mean()):.2f}, zastínění {ao.mean():.2f}, barva {b.min():.2f}–{b.max():.2f}'


if __name__ == '__main__':
    with ProcessPoolExecutor(8) as p:
        for x in p.map(uprav, sys.argv[1:] or list(POVRCHY)):
            print(x)
