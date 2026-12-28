"""Hra 2 – postavy s vlastní texturou (barva, vrásky, lesk) malovanou bod po bodu: póry, rytiny, drátěná košile, prameny vousů, žhnoucí runy.

Tvar se staví stejně jako v lide.py / telo.py, jen se místo barvy volí materiál: m.mat(Mat(…)). Na konci uloz() rozloží povrch do jedné textury
a pro každý její bod spočítá z materiálu barvu, výšku (z ní normálu), drsnost, kov a svit. Výstup:
modely/nep/<jméno>.json (body po 20 bajtech s místem v textuře) a modely/nep/<jméno>_{barva,normala,lesk}.webp; čte js/sin.js (hladka 3).
lesk: R drsnost, G kov, B zastínění do 0,8, nad 0,88 svítí.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from telo import *
from lide import Clovek

A = np.array
clip = np.clip


# ---------------------------------------------------------------- čísla nad poli
def nhl(a, b, x):
    t = clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def nmix(a, b, t):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    t = np.asarray(t, np.float32)
    return a + (b - a) * (t[:, None] if t.ndim == 1 and (a.ndim == 2 or b.ndim == 2 or a.shape == (3,)) else t)


MRIZ = np.random.default_rng(4).random((64, 64, 64), np.float32) * 2 - 1


def sum_(P, f, o=0.0):
    """Prostorový šum −1..1; f = počet vln na metr (číslo nebo pro každou osu zvlášť)."""
    q = P * np.asarray(f, np.float32) + np.float32(o)
    i = np.floor(q).astype(np.int32)
    u = q - i
    u = u * u * (3 - 2 * u)
    x, y, z = i[:, 0] & 63, i[:, 1] & 63, i[:, 2] & 63
    X, Y, Z = (x + 1) & 63, (y + 1) & 63, (z + 1) & 63
    a, b, c = u[:, 0], u[:, 1], u[:, 2]
    M = MRIZ
    p = (M[x, y, z] * (1 - a) + M[X, y, z] * a) * (1 - b) + (M[x, Y, z] * (1 - a) + M[X, Y, z] * a) * b
    q = (M[x, y, Z] * (1 - a) + M[X, y, Z] * a) * (1 - b) + (M[x, Y, Z] * (1 - a) + M[X, Y, Z] * a) * b
    return p * (1 - c) + q * c


def fbm(P, f, n=4, o=0.0, p=0.5):
    f = np.asarray(f, np.float32)
    return sum(sum_(P, f * 2 ** i, o + 7.3 * i) * p ** i for i in range(n)) / sum(p ** i for i in range(n)) * 1.4


def _bunky(kolik, R=512, seed=1):
    """Dlaždice: 0 ve spáře mezi buňkami, 1 uvnitř; na krajích navazuje."""
    nah = np.random.default_rng(seed)
    g = max(1, round(math.sqrt(kolik)))
    B = nah.uniform(0.05, 0.95, (g, g, 2))
    yy, xx = (np.mgrid[0:R, 0:R] + 0.5) / R * g
    ix, iy = np.floor(xx).astype(int), np.floor(yy).astype(int)
    f1, f2 = np.full((R, R), 9.0), np.full((R, R), 9.0)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            c = B[(iy + dy) % g, (ix + dx) % g]
            d = np.hypot(ix + dx + c[..., 0] - xx, iy + dy + c[..., 1] - yy)
            f2 = np.where(d < f1, f1, np.minimum(f2, d))
            f1 = np.minimum(f1, d)
    return (1 - np.exp(-((f2 - f1) / 0.22) ** 1.5)).astype(np.float32)


DL = {}


def bunky(P, N, m, kolik=900, seed=1):
    """Buňky (póry, zrno kůže) nanesené ze tří stran; m = velikost dlaždice v metrech."""
    k = (kolik, seed)
    if k not in DL:
        DL[k] = _bunky(kolik, 512, seed)
    T = DL[k]
    w = np.abs(N) ** 4
    w /= w.sum(1, keepdims=True) + 1e-9
    s = 0
    for c, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))):
        x, y = P[:, i] / m * 512, P[:, j] / m * 512
        a, b = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
        u, v = x - a, y - b
        a, b, A_, B_ = a & 511, b & 511, (a + 1) & 511, (b + 1) & 511
        s = s + w[:, c] * ((T[b, a] * (1 - u) + T[b, A_] * u) * (1 - v) + (T[B_, a] * (1 - u) + T[B_, A_] * u) * v)
    return s


def usecky(X, Y, U):
    """Vzdálenost bodů od nejbližší úsečky [(x0, y0, x1, y1), …]."""
    d = np.full(len(X), 9.0, np.float32)
    for x0, y0, x1, y1 in U:
        dx, dy = x1 - x0, y1 - y0
        t = clip(((X - x0) * dx + (Y - y0) * dy) / max(1e-9, dx * dx + dy * dy), 0, 1)
        d = np.minimum(d, np.hypot(X - x0 - t * dx, Y - y0 - t * dy))
    return d


def krivky3(P, K):
    """Vzdálenost od prostorových lomených čar; K = [([body], hloubka)…] → (vzdálenost, hloubka nejbližší)."""
    d, h = np.full(len(P), 9.0, np.float32), np.zeros(len(P), np.float32)
    for body, hl_ in K:
        B = [np.asarray(b, np.float32) for b in body]
        n = len(B) - 1
        for i, (a, b) in enumerate(zip(B, B[1:])):
            e = b - a
            t = clip(((P - a) @ e) / max(1e-9, float(e @ e)), 0, 1)
            q = np.linalg.norm(P - a - t[:, None] * e, axis=1)
            w = hl_ * np.sin(np.pi * clip((i + t + 0.35) / (n + 0.7), 0, 1))  # do ztracena
            k = q < d
            d, h = np.where(k, q, d), np.where(k, w, h)
    return d, h


# ---------------------------------------------------------------- vzory (s, t v metrech → výška 0–1)
def krouzky(s, t, r=0.0068):
    """Drátěná košile: řady kroužků, každý zapadá do sousedů."""
    a, b = r * 2.05, r * 1.36  # rozteč v řadě a mezi řadami
    j = np.floor(t / b).astype(np.int32)
    h = np.full(len(s), 0.0, np.float32)
    for dj in (-1, 0, 1, 2):
        J = j + dj
        x = s / a + 0.5 * (J & 1)
        i = np.round(x)
        for di in (-1, 0, 1):
            dx, dy = (x - i - di) * a, t - J * b
            d = np.abs(np.hypot(dx, dy) - r * 0.80) / (r * 0.30)
            nah = np.where((J & 1) == 1, 1, -1) * dx / r * 0.32 - dy / r * 0.12
            h = np.maximum(h, np.sqrt(clip(1 - d * d, 0, 1)) * (0.62 + nah) * (d < 1))
    return h


def pletenec(s, t, sir, dl=None):
    """Pletenec ze tří pásků, střídavě nad a pod sebou; sir = celá šířka."""
    dl = dl or sir * 2.4
    h = np.zeros(len(s), np.float32)
    for k in range(3):
        f = 2 * np.pi * (s / dl + k / 3)
        d = np.abs(t - np.sin(f) * sir * 0.33) / (sir * 0.125 * np.sqrt(1 + (0.33 * 2 * np.pi * sir / dl * np.cos(f)) ** 2))
        h = np.maximum(h, np.where(d < 1, (0.55 + 0.45 * np.cos(2 * f + 0.6)) * (1 - 0.45 * d ** 4), 0))
    return h


def hranoly(s, t, sir):
    """Trpasličí hranatý vzor: vnořené kosočtverce a klíny mezi dvěma lištami."""
    x = np.abs(((s / sir) % 1.0) - 0.5) * 2
    y = np.abs(t) / (sir * 0.5)
    f = x + y * 0.92
    r = np.abs(((f * 2.6) % 1.0) - 0.5) * 2
    v = nhl(0.18, 0.42, r) * (y < 0.80)
    return np.maximum(v, nhl(0.84, 0.88, y) * (1 - nhl(0.96, 1.0, y)))


_R = [  # tahy vymyšleného hranatého písma v poli 0–1
    [(0.2, 0, 0.2, 1), (0.2, 1, 0.75, 0.62), (0.2, 0.55, 0.75, 0.18)], [(0.5, 0, 0.5, 1), (0.5, 0.95, 0.9, 0.55), (0.5, 0.95, 0.1, 0.55)], [(0.2, 0, 0.2, 1), (0.2, 0.9, 0.8, 0.55), (0.8, 0.55, 0.2, 0.2)],
    [(0.2, 0, 0.2, 1), (0.8, 0, 0.8, 1), (0.2, 0.7, 0.8, 0.3)], [(0.5, 0, 0.5, 1), (0.1, 0.3, 0.9, 0.7)], [(0.15, 0, 0.5, 1), (0.5, 1, 0.85, 0), (0.3, 0.42, 0.7, 0.42)], [(0.2, 0, 0.2, 1), (0.2, 0.5, 0.8, 1), (0.2, 0.5, 0.8, 0)],
    [(0.5, 0, 0.5, 1), (0.5, 0.5, 0.95, 0.85), (0.5, 0.3, 0.05, 0.65)]]


def runy(s, t, vys, seed=0, tl=0.10):
    """Pás run vysoký vys kolem t = 0; vrací vzdálenost od tahu v násobcích tloušťky (pod 1 = tah)."""
    sir = vys * 0.78
    i = np.floor(s / sir).astype(np.int32)
    x, y = (s / sir - i - 0.12) / 0.76, t / vys + 0.5
    k = (i * 7 + seed * 3 + (i * i) % 5) % len(_R)
    d = np.full(len(s), 9.0, np.float32)
    for j, U in enumerate(_R):
        m = k == j
        if m.any():
            d[m] = usecky(x[m], y[m], U)
    return d / tl


def znak(X, Z):
    """Durinův znak (vlastní kresba podle popisu v knize): kladivo nad kovadlinou, koruna a sedm hvězd. X, Z v násobcích poloměru; vrací výšku 0–1."""
    U = [(-0.30, -0.52, 0.30, -0.52), (-0.14, -0.40, 0.14, -0.40), (-0.36, -0.22, 0.30, -0.22), (0, -0.10, 0, 0.26)]
    h = nhl(0.095, 0.045, usecky(X, Z, U[:3]))
    h = np.maximum(h, nhl(0.062, 0.030, usecky(X, Z, U[3:])))
    h = np.maximum(h, nhl(0.125, 0.085, np.maximum(np.abs(X) * 0.62, np.abs(Z - 0.30) * 1.25)))  # hlava kladiva
    ko = np.maximum(np.abs(Z - 0.62) - 0.05 - 0.14 * np.abs(((X / 0.17) % 1) - 0.5) * 2 * (Z > 0.62), np.abs(X) - 0.255)
    h = np.maximum(h, nhl(0.02, -0.02, ko))
    for i in range(7):
        f = np.pi * (0.10 + 0.80 * i / 6)
        x, z = X - np.cos(f) * 0.86, Z - 0.02 - np.sin(f) * 0.86
        r, a = np.hypot(x, z), np.arctan2(x, z)
        h = np.maximum(h, nhl(1.0, 0.75, r / (0.050 + 0.055 * np.abs(np.cos(a * 2)) ** 3)))
    return h


# ---------------------------------------------------------------- materiály
class Vlas:
    """Vlasy a vousy z pramenů (m.pramen): všechny prameny sdílejí jeden ostrý kus textury, odstín má každý svůj (barva bodů)."""
    hust = 1.0

    def __init__(s, b, b2, seda=0.0, sm=None):
        s.b, s.b2, s.seda, s.sm = A(b), A(b2), seda, sm

    def odstin(s, cislo, podel, barva=None):
        x = (np.sin(cislo * 12.9898) * 43758.5453) % 1
        y = (np.sin(cislo * 78.233) * 12543.123) % 1
        k = nmix(s.b, s.b2, x) if s.b.any() else barva * (0.45 + 1.0 * x)[:, None]  # bez barvy: podle bodů
        k = nmix(k, A((0.42, 0.40, 0.375)), s.seda * nhl(0.45, 0.95, y))
        return k * (0.55 + 0.45 * nhl(0.0, 0.05, podel))[:, None]  # u kořínků tma


class Mat:
    """vyska(P, N, Q) → metry; barva(P, N, Q, h, hrana, spina, stin) → barva (n×3), drsnost, kov, svit. hust = kolikrát víc místa v textuře."""

    def __init__(s, vyska, barva, hust=1.0):
        s.vyska, s.barva, s.hust = vyska, barva, hust


def svisle(c=(0, 0), r=0.2):
    """Souřadnice kolem svislé osy: s po obvodu, t = výška."""
    return lambda P, Q: (np.arctan2(P[:, 0] - c[0], -(P[:, 1] - c[1])) * r, P[:, 2])


def kolem(a, b, r):
    """Souřadnice kolem úsečky a–b: s po obvodu, t podél."""
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    o = (b - a) / np.linalg.norm(b - a)
    u = np.cross(o, [0.0, 1.0, 0.2])
    u /= np.linalg.norm(u)
    w = np.cross(o, u)
    return lambda P, Q: (np.arctan2((P - a) @ u, (P - a) @ w) * r, (P - a) @ o)


def koze(b=(0.075, 0.038, 0.020), sila=1.0, drs=0.55, ohyb=1.0):
    def v(P, N, Q):
        return sila * (0.0011 * bunky(P, N, 0.16, 900) + 0.0022 * ohyb * fbm(P, 14, 3) - 0.0016 * np.exp(-(sum_(P, (30, 30, 16), 5) / 0.10) ** 2))

    def c(P, N, Q, h, e, sp, st):
        n = fbm(P, 9, 3, 2)
        k = nmix(A(b) * 0.55, A(b) * 1.5, clip(0.5 + 0.6 * n + 160 * (h - h.mean()), 0, 1))
        k = nmix(k, A(b) * 2.6 + 0.02, e * 0.7)
        return k * (1 - 0.6 * sp)[:, None], drs + 0.12 * n, 0 * n, 0 * n
    return Mat(v, c)


def latka_(b, b2=None, vzor=None, nit=(0.45, 0.27, 0.075), drs=0.86, tk=1.0):
    """Tkanina s drobnou vazbou; vzor(P, Q) → výšivka 0–1."""
    def v(P, N, Q):
        t = np.sin(P[:, 0] * 2100) * np.sin(P[:, 2] * 2100 + P[:, 1] * 1500)
        h = tk * (0.00022 * t + 0.0011 * fbm(P, 30, 3))
        if vzor:
            w = vzor(P, Q)
            h = h + 0.0016 * w * (0.8 + 0.2 * np.sin((P[:, 0] + P[:, 2]) * 2600))
        return h

    def c(P, N, Q, h, e, sp, st):
        n = fbm(P, 5, 4, 3)
        k = nmix(A(b) * 0.65, A(b2 or tuple(x * 1.35 for x in b)), clip(0.5 + 0.7 * n, 0, 1))
        d, kv = drs + 0.06 * n, 0 * n
        if vzor:
            w = nhl(0.25, 0.6, vzor(P, Q))
            k, d, kv = nmix(k, A(nit) * (0.8 + 0.35 * sum_(P, 300))[:, None], w), d + (0.42 - d) * w, 0.75 * w
        k = nmix(k, A((0.045, 0.034, 0.022)), 0.7 * nhl(0.34, 0.03, P[:, 2] + 0.07 * n))
        return k * (1 - 0.65 * sp)[:, None], d, kv, 0 * n
    return Mat(v, c)


def kov_(b, vzor=None, otluk=1.0, drs=0.34, spara=(0.012, 0.010, 0.009), rez=0.35, hl_=0.0016, zlato=(0.62, 0.36, 0.085), hust=1.0, svit=(0.45, 0.85, 1.0), klep=1.0):
    """Kovaný plát: stopy kladiva, škrábance, tma ve spárách, ohlazené hrany. vzor(P, Q) → (výška 0–1, zlacení 0–1, svit 0–1)."""
    b = A(b)

    def v(P, N, Q):
        h = klep * (0.0010 * fbm(P, 17, 2) + 0.00035 * fbm(P, 60, 2, 3))
        r = sum_(P, (55, 55, 14), 9)
        h = h - otluk * 0.0007 * np.exp(-(r / 0.030) ** 2) * nhl(0.0, 0.4, sum_(P, 9, 4))
        h = h - otluk * 0.0009 * nhl(0.55, 0.75, sum_(P, 48, 6))
        if vzor:
            h = h + hl_ * vzor(P, Q)[0]
        return h

    def c(P, N, Q, h, e, sp, st):
        n, m = fbm(P, 7, 4, 1), fbm(P, 38, 3, 5)
        k = b * (1 + 0.16 * n + 0.10 * m)[:, None]
        d = drs + 0.10 * n + 0.10 * m
        zv, kv, sv = 0 * n, 0 * n + 1, 0 * n
        if vzor:
            w, z, sv = vzor(P, Q)
            z = z * 1.0
            k = nmix(k, A(zlato) * (1 + 0.15 * m)[:, None], z)
            zv = (1 - nhl(0.05, 0.5, w)) * nhl(-0.5, 0.2, z + sv + 0.5 * n) * vzor(P, Q, True)
            k = nmix(k, A(spara), 0.82 * zv)
            d = d + 0.35 * zv
        r = np.exp(-(sum_(P, (55, 55, 14), 9) / 0.022) ** 2) * nhl(0.0, 0.4, sum_(P, 9, 4)) * otluk
        k = nmix(k, k * 1.7 + 0.02, 0.6 * r)
        z = rez * nhl(0.15, 0.7, fbm(P, 11, 4, 8) + 0.9 * (1 - st) - 0.2)  # rez a špína hlavně v koutech
        k, d, kv = nmix(k, A((0.070, 0.030, 0.013)) * (1 + 0.5 * m)[:, None], z), d + 0.4 * z, kv * (1 - 0.8 * z)
        k = nmix(k, clip(k * 1.75 + 0.03, 0, 0.95), 0.75 * e)
        d = d - 0.12 * e
        k = nmix(k, A(svit), sv)
        return k * (1 - 0.7 * sp * (1 - sv))[:, None], clip(d, 0.14, 1), kv * (1 - 0.6 * zv), sv
    return Mat(v, c, hust)


def bez(P, Q, kde=False):
    return (np.ones(len(P), np.float32) if kde else (np.zeros(len(P), np.float32),) * 3)


def pasy(sour, L, r_runy=0.6):
    """Vzor z pásů napříč: L = [(t střed, šířka, druh, zlacení)…]; druh: pletenec, hranoly, runy, svit (žhnoucí runy), lem."""
    def fn(P, Q, kde=False):
        s, t = sour(P, Q)
        h, z, sv, m = (np.zeros(len(P), np.float32) for _ in range(4))
        for i, (t0, sir, druh, zl) in enumerate(L):
            y = t - t0
            q = np.abs(y) < sir / 2
            if not q.any():
                continue
            S, Y = s[q], y[q]
            if druh == 'pletenec':
                w = pletenec(S, Y, sir * 0.92)
            elif druh == 'hranoly':
                w = hranoly(S, Y, sir)
            elif druh == 'nyty':
                ro = sir * 1.5
                w = np.sqrt(clip(1 - (np.hypot(((S / ro) % 1 - 0.5) * ro, Y) / (sir * 0.42)) ** 2, 0, 1))
            elif druh in ('runy', 'svit'):
                w = nhl(1.25, 0.75, runy(S, Y, sir * r_runy, i))
            else:
                w = nhl(0.5, 0.36, np.abs(Y) / sir)
            m[q] = 1
            if druh == 'svit':
                sv[q], h[q] = w, -0.9 * w
            else:
                h[q], z[q] = w, zl * (w > 0.12)
        return m if kde else (h, z, sv)
    return fn


def vlas_(b, b2, seda=0.0, drs=0.46, jemne=1.0, tma=0.35):
    """Prameny vlasů a vousů: Q = (po obvodu, podél) v metrech."""
    b, b2 = A(b), A(b2)

    def q3(P, Q, f, t, o):
        return np.column_stack([Q[:, 0] * f, Q[:, 1] * t, Q[:, 2] * 3.7 + o]).astype(np.float32)

    def v(P, N, Q):
        return 0.0011 * jemne * (sum_(q3(P, Q, 620, 9, 0), 1) + 0.7 * sum_(q3(P, Q, 1500, 14, 5), 1) + 1.3 * sum_(q3(P, Q, 240, 6, 9), 1))

    def c(P, N, Q, h, e, sp, st):
        n = 0.5 + 0.5 * sum_(q3(P, Q, 520, 5, 3), 1) + 0.25 * sum_(q3(P, Q, 1400, 9, 8), 1)
        k = nmix(b, b2, clip(n, 0, 1))
        k = nmix(k, A((0.50, 0.48, 0.45)), seda * nhl(0.45, 0.9, 0.5 + 0.5 * sum_(q3(P, Q, 900, 3, 12), 1) + 0.3 * (np.modf(Q[:, 2] * 0.37)[0] - 0.4)))
        k = k * (1 - tma + 2 * tma * clip(0.5 + h * 260, 0, 1))[:, None]
        return k * (1 - 0.5 * sp)[:, None], drs + 0.12 * (1 - n), 0 * n, 0 * n
    return Mat(v, c, 0.8)


def dreva(b=(0.060, 0.033, 0.018)):
    def v(P, N, Q):
        return 0.0012 * fbm(P, (90, 20, 20), 3)

    def c(P, N, Q, h, e, sp, st):
        n = fbm(P, (120, 14, 14), 3, 2)
        return nmix(A(b) * 0.45, A(b) * 1.6, clip(0.5 + 0.7 * n, 0, 1)), 0.55 + 0.1 * n, 0 * n, 0 * n
    return Mat(v, c)


def podle(vyber, M1, M2):
    """Dva materiály na jednom dílu: kde vyber(P) platí, tam M1, jinak M2."""
    def v(P, N, Q):
        m, h = vyber(P), np.zeros(len(P), np.float32)
        for k, M in ((m, M1), (~m, M2)):
            if k.any():
                h[k] = M.vyska(P[k], N[k], Q[k])
        return h

    def c(P, N, Q, h, e, sp, st):
        m, V_ = vyber(P), [np.zeros((len(P), 3), np.float32)] + [np.zeros(len(P), np.float32) for _ in range(3)]
        for k, M in ((m, M1), (~m, M2)):
            if k.any():
                for x, y in zip(V_, M.barva(P[k], N[k], Q[k], h[k], e[k], sp[k], st[k])):
                    x[k] = y
        return V_
    return Mat(v, c, max(M1.hust, M2.hust))


def drat(sour, b=(0.36, 0.37, 0.40), r=0.0068):
    """Drátěná košile."""
    def v(P, N, Q):
        s, t = sour(P, Q)
        return 0.0030 * krouzky(s, t, r)

    def c(P, N, Q, h, e, sp, st):
        w, n = clip(h / 0.0026, 0, 1), fbm(P, 6, 3, 2)
        k = nmix(A((0.010, 0.009, 0.009)), A(b) * (1 + 0.25 * n)[:, None], nhl(0.05, 0.6, w))
        k = nmix(k, A((0.075, 0.036, 0.018)), 0.35 * nhl(0.1, 0.7, n + 0.3))
        return k * (1 - 0.5 * sp)[:, None], 0.36 + 0.4 * (1 - w), nhl(0.1, 0.5, w), 0 * n
    return Mat(v, c)


def klenot(b=(0.75, 0.9, 1.0)):
    return Mat(lambda P, N, Q: 0 * P[:, 0], lambda P, N, Q, h, e, sp, st: (nmix(A(b) * 0.55, A(b), nhl(-0.2, 0.9, N[:, 2] - N[:, 1] * 0.6)), 0 * h + 0.1, 0 * h, 0 * h + 1.0))


# ---------------------------------------------------------------- model
class Platno:
    """Přidá modelu z telo.py malovanou texturu; barva bodů (BV) se materiálu předá v Q jako sloupce 3–5."""

    def __init__(s, *a, tex=2048, **k):
        s.TEX, s.M, s._mat = tex, [], 0
        s.Q, s.SP, s.F, s.VL, s.BV = [], [], [], [], []
        super().__init__(*a, **k)

    def mat(s, m):
        if m not in s.M:
            s.M.append(m)
        s._mat = s.M.index(m)
        return s

    def pridej(s, P, N, T, cast, barva, a, vaha, spina=None, Q=None):
        od, n = len(s.P), len(P)
        for i, p in enumerate(P):
            p = V(p)
            s.P.append(p), s.N.append(V(N[i])), s.D.append(cast(p) if callable(cast) else cast), s.W.append(vaha(p) if callable(vaha) else vaha)
        s.SP += list(spina) if spina else [0.0] * n
        s.BV += [tuple(barva(V(p))) for p in P] if callable(barva) else [tuple(barva) if barva else (1.0, 1.0, 1.0)] * n
        s.Q += list(Q) if Q else [(0.0, 0.0, 0.0)] * n
        s.T += [tuple(od + i for i in t) for t in T]
        s.F += [s._mat] * len(T)
        s.VL += [bool(Q)] * len(T)

    def pramen(s, body, sirky, tl, cast, vaha=1.0, ven=(0, -1, 0), n=6, cislo=None, barva=None):
        """Pramen vlasů nebo vousů: zploštělá hadice; Q = (po obvodu, podél, číslo pramene). ven = kam kouká plochá strana."""
        B = [V(b) for b in body]
        j_ = cislo if cislo is not None else len(s.P) * 0.618
        P, N, Q, T, dl = [], [], [], [], 0.0
        for i, b in enumerate(B):
            d = (B[min(i + 1, len(B) - 1)] - B[max(0, i - 1)]).normalized()
            o = V(ven(b) if callable(ven) else ven)
            o = (o - d * o.dot(d)).normalized()
            w = d.cross(o)
            rs, rt = max(0.0006, sirky[i]), max(0.0005, sirky[i] * tl)
            if i:
                dl += (b - B[i - 1]).length
            for k in range(n + 1):
                f = 2 * pi * k / n + pi
                P.append(b + w * sin(f) * rs + o * cos(f) * rt)
                N.append((w * sin(f) / rs + o * cos(f) / rt).normalized())
                Q.append((k / n, dl, j_))
        for i in range(len(B) - 1):
            for k in range(n):
                a, b = i * (n + 1) + k, i * (n + 1) + k + 1
                T += [(a, b + n + 1, b), (a, a + n + 1, b + n + 1)]
        g = (P[T[0][1]] - P[T[0][0]]).cross(P[T[0][2]] - P[T[0][0]])
        if g.dot(N[T[0][0]]) < 0:
            T = [(a, c, b) for a, b, c in T]
        s.pridej(P, N, T, cast, barva, None, vaha, None, Q)

    def cop(s, cesta, r, cast, vaha=1.0, ven=(0, -1, 0), otacek=6, n=26, konec=0.75):
        """Zapletený cop ze tří pramenů podél cesty(u) → bod."""
        B = [V(cesta(i / n)) for i in range(n + 1)]
        for k in range(3):
            L, S = [], []
            for i, b in enumerate(B):
                u = i / n
                d = (B[min(i + 1, n)] - B[max(0, i - 1)]).normalized()
                o = V(ven)
                o = (o - d * o.dot(d)).normalized()
                w, f = d.cross(o), 2 * pi * (u * otacek + k / 3)
                q = r * (1 - (1 - konec) * u)
                L.append(b + w * sin(f) * q * 0.95 + o * sin(2 * f) * q * 0.42)
                S.append(q * 0.72)
            s.pramen(L, S, 0.72, cast, vaha, ven, 6)

    def plat(s, fn, nu, nv, cast, sir, dl, tl=0.006, vaha=1.0, cislo=0.0, ven=None, barva=None):
        """Tenký plát fn(u, v) → bod, z obou stran; Q = (u · šířka, v · délka, číslo). ven = bod, od kterého kouká líc pryč."""
        P = [V(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
        W = nu + 1
        g = lambda i, j: P[max(0, min(nv, j)) * W + max(0, min(nu, i))]
        N = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                q = (g(i + 1, j) - g(i - 1, j)).cross(g(i, j + 1) - g(i, j - 1))
                N.append(q.normalized() if q.length > 1e-9 else V((0, 0, 1)))
        T = [t for j in range(nv) for i in range(nu) for x in (j * W + i,) for t in ((x, x + 1, x + W + 1), (x, x + W + 1, x + W))]
        c = V(ven) if ven else sum(P, V()) / len(P) + V((0, 1, 0))
        if sum((n.dot(p - c) for n, p in zip(N, P))) < 0:
            N, T = [-n for n in N], [(a, c_, b) for a, b, c_ in T]
        Q = [(i / nu * sir, j / nv * dl, cislo) for j in range(nv + 1) for i in range(nu + 1)]
        s.pridej([p + n * tl for p, n in zip(P, N)], N, T, cast, barva, None, vaha, None, Q)
        s.pridej([p - n * tl for p, n in zip(P, N)], [-n for n in N], [(a, c_, b) for a, b, c_ in T], cast, barva, None, vaha, None, Q)
        # hrana plátu
        ob = [i for i in range(W)] + [j * W + nu for j in range(1, nv + 1)] + [nv * W + i for i in range(nu - 1, -1, -1)] + [j * W for j in range(nv - 1, 0, -1)]
        st = sum(P, V()) / len(P)
        R, RN, RT, RQ = [], [], [], []
        for k in range(len(ob) + 1):
            i = ob[k % len(ob)]
            e = P[ob[(k + 1) % len(ob)]] - P[ob[k % len(ob) - 1]]
            n = e.cross(N[i])
            n = (n if n.dot(P[i] - st) > 0 else -n).normalized() if n.length > 1e-9 else N[i]
            R += [P[i] + N[i] * tl, P[i] - N[i] * tl]
            RN += [n, n]
            RQ += [Q[i], Q[i]]
        for k in range(len(ob)):
            for t in ((2 * k, 2 * k + 1, 2 * k + 3), (2 * k, 2 * k + 3, 2 * k + 2)):
                x = (R[t[1]] - R[t[0]]).cross(R[t[2]] - R[t[0]])
                RT.append(t if x.dot(RN[t[0]]) > 0 else (t[0], t[2], t[1]))
        s.pridej(R, RN, RT, cast, barva, None, vaha, None, RQ)
        s.VL[-len(RT):] = [False] * len(RT)

    def vloz(s, m, posun=(0, 0, 0), mer=1.0, sklon=0.0, cast=0, vaha=1.0, jen=None):
        """Vloží jiný malovaný model (jezdce) jako součást těla; jeho materiály dál počítají ve svých vlastních mírách."""
        R, od, kam = Matrix.Rotation(sklon, 3, 'X'), len(s.P), {}
        Rn, po = A(R, np.float32), A(tuple(posun), np.float32)
        zpet = lambda P: ((P - po) @ Rn) / mer
        presun = {}
        for j, M in enumerate(m.M):
            if not isinstance(M, Vlas):
                M = Mat(lambda P, N, Q, M=M: M.vyska(zpet(P), N @ Rn, Q) * mer, lambda P, N, Q, h, *z, M=M: M.barva(zpet(P), N @ Rn, Q, h / mer, *z), M.hust)
            s.M.append(M)
            presun[j] = len(s.M) - 1
        for i, (p, n) in enumerate(zip(m.P, m.N)):
            if jen and not jen(p, m.D[i]):
                continue
            kam[i] = len(s.P)
            s.P.append(R @ p * mer + V(posun)), s.N.append(R @ n), s.D.append(cast), s.W.append(vaha), s.Q.append(m.Q[i]), s.SP.append(m.SP[i]), s.BV.append(m.BV[i])
        for t, f, v in zip(m.T, m.F, m.VL):
            if all(i in kam for i in t):
                s.T.append(tuple(kam[i] for i in t)), s.F.append(presun[f]), s.VL.append(v)

    # ---- rozložení do textury ----
    def _uv(s, P, T, stin):
        """Místo v textuře pro každý roh. Prameny (Vlas) sdílejí jeden čtverec, který se zabalí spolu s ostatními díly."""
        P, T0, F0, VL0 = list(map(tuple, P)), T, s.F, s.VL
        jv = A([isinstance(s.M[f], Vlas) for f in F0])
        bez_v = np.nonzero(~jv)[0]
        T = [T0[i] for i in bez_v]
        Fs, VLs = [F0[i] for i in bez_v], [VL0[i] for i in bez_v]
        X_ = A(P)[A(T)]
        pl = float(np.linalg.norm(np.cross(X_[:, 1] - X_[:, 0], X_[:, 2] - X_[:, 0]), axis=1).sum() / 2)
        if jv.any():  # čtverec pro prameny
            a, n = math.sqrt(pl * 0.17), len(P)
            P += [(5, 5, 0), (5 + a, 5, 0), (5 + a, 5, a), (5, 5, a)]
            T += [(n, n + 1, n + 2), (n, n + 2, n + 3)]
            Fs, VLs = Fs + [0, 0], VLs + [False, False]
            stin = np.concatenate([stin, np.ones(4, np.float32)])
        UV = s._uv1(P, T, stin, Fs, VLs)
        ven = np.zeros((len(T0), 3, 2), np.float32)
        ven[bez_v] = UV[:len(bez_v)]
        s.CTV = None
        if jv.any():
            o, x, y = UV[-2, 0], UV[-2, 1] - UV[-2, 0], UV[-1, 2] - UV[-1, 0]
            s.CTV = (o, x, y)
            Q = A(s.Q, np.float32)[A(T0)[jv]]
            c = Q[:, :1, 2]
            a0 = 0.02 + 0.80 * ((np.sin(c * 3.71) * 9187.3) % 1)
            b0 = 0.01 + 0.25 * ((np.sin(c * 5.13) * 7919.1) % 1)
            a, b = a0 + 0.15 * Q[:, :, 0], np.minimum(0.985, b0 + Q[:, :, 1] / 0.62)
            ven[jv] = o + a[..., None] * x + b[..., None] * y
        return ven

    def _uv1(s, P, T, stin, Fs, VLs):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        me = bpy.data.meshes.new('uv')
        me.from_pydata([tuple(p) for p in P], [], [tuple(int(x) for x in t) for t in T])
        assert len(me.polygons) == len(T), 'ztracene trojuhelniky'
        o = bpy.data.objects.new('uv', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        uv = me.uv_layers.new(name='uv')
        VL = A(VLs)
        rohy = A(T).ravel()
        U = np.vstack([A(s.Q, np.float32), np.zeros((4, 3), np.float32)])[rohy][:, :2].copy()
        # díly bez vlastních souřadnic rozloží Blender
        me.polygons.foreach_set('select', ~VL)
        me.vertices.foreach_set('select', np.zeros(len(P), bool))
        me.edges.foreach_set('select', np.zeros(len(me.edges), bool))
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='FACE')
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.001)
        bpy.ops.object.mode_set(mode='OBJECT')
        X = np.empty(len(rohy) * 2, np.float32)
        me.uv_layers['uv'].data.foreach_get('uv', X)
        X = X.reshape(-1, 2)
        v3 = np.repeat(VL, 3)
        X[v3] = U[v3]
        me.uv_layers['uv'].data.foreach_set('uv', X.ravel())

        def cely(fn):
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.select_all(action='SELECT')
            fn()
            bpy.ops.object.mode_set(mode='OBJECT')
        cely(lambda: bpy.ops.uv.average_islands_scale())
        Y = np.empty(len(rohy) * 2, np.float32)
        me.uv_layers['uv'].data.foreach_get('uv', Y)
        Y = Y.reshape(-1, 2)
        # hustota je společná celému souvislému kusu; schované kusy dostanou míň místa
        kus = s._kusy(T)
        hust = A([s.M[f].hust for f in Fs], np.float32)
        st = stin[A(T)].mean(1)
        soucet, pocet = np.zeros(len(P)), np.zeros(len(P))
        np.add.at(soucet, kus, st), np.add.at(pocet, kus, 1)
        vid = (soucet / np.maximum(1, pocet))[kus]
        Y *= np.repeat(hust * np.where(vid < 0.06, 0.35, 1.0), 3)[:, None]
        me.uv_layers['uv'].data.foreach_set('uv', Y.ravel())
        cely(lambda: bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin=2.5 / 2048, shape_method='AABB'))
        Y2 = np.empty(len(rohy) * 2, np.float32)
        me.uv_layers['uv'].data.foreach_get('uv', Y2)
        return Y2.reshape(-1, 3, 2)

    @staticmethod
    def _kusy(T):
        n = max(max(t) for t in T) + 1
        ot = list(range(n))

        def naj(i):
            while ot[i] != i:
                ot[i] = ot[ot[i]]
                i = ot[i]
            return i
        for a, b, c in T:
            x, y, z = naj(a), naj(b), naj(c)
            ot[y] = x
            ot[naj(z)] = x
        return A([naj(t[0]) for t in T])

    def _stiny(s, P, N, T, dal=0.32, k=40):
        strom = BVHTree.FromPolygons([V(p) for p in P], [tuple(int(x) for x in t) for t in T])
        sm = []
        for i in range(k):
            q, f = (i + 0.5) / k, i * 2.39996
            sm.append(V((math.sqrt(q) * cos(f), math.sqrt(q) * sin(f), math.sqrt(1 - q))))
        ven = np.zeros(len(P), np.float32)
        for i in range(len(P)):
            n = V(N[i])
            o, z, p = n.to_track_quat('Z', 'Y'), 0.0, V(P[i]) + n * 0.005
            for d in sm:
                q = strom.ray_cast(p, o @ d, dal)
                if q[0] is not None:
                    z += 1 - 0.75 * q[3] / dal
            ven[i] = 1 - z / k
        return ven

    def _hrany(s, P, T):
        """Které hrany trojúhelníků jsou ostré a vypouklé (ohlazený kov)."""
        kl = {}
        W = A([kl.setdefault(tuple(q), len(kl)) for q in np.round(P / 2e-4).astype(int).tolist()])
        F = W[T]
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        E = {}
        for i, f in enumerate(F.tolist()):
            for k in range(3):
                a, b = f[(k + 1) % 3], f[(k + 2) % 3]  # hrana proti rohu k
                E.setdefault((min(a, b), max(a, b)), []).append((i, k))
        H = np.zeros((len(T), 3), bool)
        for L in E.values():
            if len(L) != 2:
                continue
            (i, a), (j, b) = L
            if fn[i] @ fn[j] < 0.82 and fn[i] @ (P[T[j, b]] - P[T[i, (a + 1) % 3]]) < 0:
                H[i, a] = H[j, b] = True
        return H

    # ---- malování ----
    def uloz(s, ao=0.32):
        R = s.TEX
        P, N, T = A([tuple(p) for p in s.P], np.float32), A([tuple(n) for n in s.N], np.float32), A(s.T, np.int32)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        plocha = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)
        dobre = plocha > 1e-10
        T, s.F, s.VL = T[dobre], [f for f, d in zip(s.F, dobre) if d], [f for f, d in zip(s.VL, dobre) if d]
        assert np.abs(P).max() < 3.27
        stin = s._stiny(P, N, T, ao)
        print(f'{s.jmeno}: {len(T)} troj., stiny {time.time() - s.t0:.0f} s', flush=True)
        UV = s._uv(P, T.tolist(), stin)
        print(f'  rozlozeno {time.time() - s.t0:.0f} s', flush=True)
        # rastr: každému bodu textury trojúhelník a poloha v něm
        KT, B1, B2 = np.full((R, R), -1, np.int32), np.zeros((R, R), np.float32), np.zeros((R, R), np.float32)
        X = UV * R - 0.5
        lo, hi = np.floor(X.min(1)).astype(int), np.ceil(X.max(1)).astype(int)
        lo, hi = clip(lo, 0, R - 1), clip(hi, 0, R - 1)
        vlasy = A([isinstance(s.M[q], Vlas) for q in s.F])
        for i in np.nonzero(~vlasy)[0]:
            (ax, ay), (bx, by), (cx, cy) = X[i].tolist()
            det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(det) < 1e-9:
                continue
            x0, y0, x1, y1 = lo[i, 0], lo[i, 1], hi[i, 0] + 1, hi[i, 1] + 1
            gx, gy = np.arange(x0, x1, dtype=np.float32) - ax, np.arange(y0, y1, dtype=np.float32)[:, None] - ay
            b = (gx * (cy - ay) - (cx - ax) * gy) / det
            c = ((bx - ax) * gy - gx * (by - ay)) / det
            m = (b > -0.02) & (c > -0.02) & (b + c < 1.02)
            if m.any():
                KT[y0:y1, x0:x1][m], B1[y0:y1, x0:x1][m], B2[y0:y1, x0:x1][m] = i, b[m], c[m]
        maska = KT >= 0
        f = KT[maska]
        b, c = B1[maska], B2[maska]
        a = 1 - b - c
        sm = lambda D: D[T[f, 0]] * a[:, None] + D[T[f, 1]] * b[:, None] + D[T[f, 2]] * c[:, None]
        pp, nn = sm(P), sm(N)
        nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
        QB = np.hstack([A(s.Q, np.float32), A(s.BV, np.float32)])
        qq = sm(QB)
        sq = sm(np.column_stack([A(s.SP, np.float32), stin]))
        # hrany
        H = s._hrany(P, T)
        e = np.full(len(f), 9.0, np.float32)
        e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
        S2 = np.linalg.norm(np.cross(e1, e2), axis=1)
        for k, w in enumerate((a, b, c)):
            dl = np.linalg.norm(P[T[:, (k + 1) % 3]] - P[T[:, (k + 2) % 3]], axis=1)
            e = np.where(H[f, k], np.minimum(e, w * (S2 / (dl + 1e-9))[f]), e)
        hrana = clip(1.15 - e / 0.0050 + 0.5 * sum_(pp, 70), 0, 1) * (e < 0.012)
        # jak se mění Q po povrchu
        g = A(s.Q, np.float32)
        n_ = np.cross(e1, e2) / (S2[:, None] ** 2 + 1e-14)
        GR = [np.cross(n_, e1) * (g[T[:, 2], k] - g[T[:, 0], k])[:, None] - np.cross(n_, e2) * (g[T[:, 1], k] - g[T[:, 0], k])[:, None] for k in (0, 1)]
        t1 = np.cross(nn, np.where(np.abs(nn[:, 2:3]) < 0.9, A([[0, 0, 1]], np.float32), A([[1, 0, 0]], np.float32)))
        t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
        t2 = np.cross(nn, t1)
        krok = 0.0011 * 2048 / R
        BA, NO, OR = np.zeros((len(f), 3), np.float32), nn.copy(), np.zeros((len(f), 3), np.float32)
        mf = A(s.F)[f]
        for j, M in enumerate(s.M):
            i = np.nonzero(mf == j)[0]
            if isinstance(M, Vlas):
                continue
            for i in np.array_split(i, max(1, len(i) // 400000 + 1)):
                if not len(i):
                    continue
                p, n, q = pp[i], nn[i], qq[i]
                h = M.vyska(p, n, q).astype(np.float32)
                sk = np.zeros((len(i), 3), np.float32)
                for t in (t1[i], t2[i]):
                    dq = np.column_stack([(GR[k][f[i]] * t).sum(1) for k in (0, 1)] + [np.zeros((len(i), 4), np.float32)])
                    sk += t * clip((M.vyska(p + t * krok, n, q + dq * krok) - h) / krok, -1.6, 1.6)[:, None]
                x = n - sk
                NO[i] = x / np.linalg.norm(x, axis=1, keepdims=True)
                ba, dr, ko, sv = M.barva(p, n, q, h, hrana[i], sq[i, 0], sq[i, 1])
                BA[i] = np.maximum(ba, 0)
                stt = 0.10 + 0.98 * clip(sq[i, 1], 0, 1) ** 1.25
                BA[i] *= np.where(sv > 0.5, 1, stt)[:, None]
                OR[i] = np.column_stack([clip(dr, 0.05, 1), clip(ko, 0, 1), np.where(sv > 0.5, 1.0, 0.78 * clip(sq[i, 1] * 1.1, 0, 1))])
        print(f'  namalovano {time.time() - s.t0:.0f} s, zaplneno {maska.mean():.2f}, na metr {math.sqrt(maska.sum() / (S2.sum() / 2)):.0f} bodu', flush=True)

        def obraz(D):
            Z, m = np.zeros((R, R, 3), np.float32), maska.copy()
            Z[maska] = D
            for _ in range(8):  # přes okraj dílků, ať nejsou vidět švy
                s_, k_ = np.zeros_like(Z), np.zeros((R, R), np.float32)
                for o, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
                    q = np.roll(m, d, o)
                    s_ += np.roll(Z, d, o) * q[..., None]
                    k_ += q
                nove = ~m & (k_ > 0)
                Z[nove] = s_[nove] / k_[nove][:, None]
                m |= nove
            Z[~m] = Z[maska].mean(0)
            return Z
        s.OBR = {'barva': obraz(np.sqrt(clip(BA, 0, 1))), 'normala': obraz(np.column_stack([NO[:, 0], NO[:, 2], -NO[:, 1]]) * 0.5 + 0.5), 'lesk': obraz(OR)}
        if s.CTV:
            s._prameny()
        kb = 0
        for jm, kval in (('barva', s.KVAL[0]), ('normala', s.KVAL[1]), ('lesk', s.KVAL[2])):
            im = bpy.data.images.new(jm, R, R, alpha=False)
            im.colorspace_settings.name = 'Non-Color'
            im.pixels.foreach_set(np.dstack([s.OBR[jm], np.ones((R, R), np.float32)]).ravel())
            so = KOREN / 'modely' / 'nep' / f'{s.jmeno}_{jm}.webp'
            im.file_format, im.filepath_raw = 'WEBP', str(so)
            im.save(quality=kval)
            bpy.data.images.remove(im)
            kb += so.stat().st_size // 1024
        # body: na švu textury se rozdvojí
        kl, idx, vp = {}, np.empty((len(T), 3), np.int32), []
        cu = np.round(UV * 65535).astype(int)
        for i, t in enumerate(T.tolist()):
            for k in range(3):
                q = (t[k], cu[i, k, 0], cu[i, k, 1])
                if q not in kl:
                    kl[q] = len(vp)
                    vp.append(q)
                idx[i, k] = kl[q]
        vp = A(vp)
        n = len(vp)
        assert n < 65536, n
        i = vp[:, 0]
        bod = np.zeros(n, dtype=[('p', '<i2', 3), ('d', 'u1'), ('w', 'u1'), ('n', 'i1', 3), ('_', 'u1'), ('b', 'u1', 4), ('u', '<u2', 2)])
        bod['p'] = np.round(np.column_stack([P[i, 0], P[i, 2], -P[i, 1]]) * 10000)
        bod['n'] = np.round(np.column_stack([N[i, 0], N[i, 2], -N[i, 1]]) * 127)
        bod['d'], bod['w'] = A(s.D)[i], np.round(clip(A(s.W, float), 0, 1) * 255)[i]
        bod['b'] = (255, 255, 255, 255)
        for j, M in enumerate(s.M):
            if isinstance(M, Vlas):
                v = np.unique(T[A(s.F) == j])
                Q = A(s.Q, np.float32)[v]
                k = M.odstin(Q[:, 2], Q[:, 1], A(s.BV, np.float32)[v]) * (0.14 + 0.95 * clip(stin[v], 0, 1) ** 1.2)[:, None]
                bb = np.zeros((len(P), 4), np.uint8)
                bb[v] = np.column_stack([np.round(np.sqrt(clip(k, 0, 1)) * 255), np.full(len(v), 90)])
                q = np.isin(i, v)
                bod['b'][q] = bb[i[q]]
        bod['u'] = np.column_stack([vp[:, 1], 65535 - vp[:, 2]])
        b64 = lambda x: base64.b64encode(x.tobytes()).decode()
        so = KOREN / 'modely' / 'nep' / (s.jmeno + '.json')
        so.write_text(json.dumps({'n': n, 'textura': s.jmeno, 'body': b64(bod), 'troj': b64(idx.astype('<u2').ravel()), 'klouby': [[round(x, 4), round(q, 4), round(-y, 4)] for x, y, q in s.klouby]}, separators=(',', ':')), encoding='utf-8')
        s.VEN = (P, N, T, UV, vlasy, (bod['b'][idx][..., :3] / 255.0) ** 2)
        print(f'{s.jmeno}: {len(T)} troj., {n} bodu, {so.stat().st_size // 1024} + {kb} kB, {time.time() - s.t0:.0f} s', flush=True)

    KVAL = (86, 88, 80)  # kvalita uložení barvy, normály a lesku

    def _prameny(s):
        """Společný kus textury s jemnými vlasy: barva = násobek odstínu, normála v rovině textury (hra ji natočí po prameni)."""
        R = s.TEX
        o, x, y = (A(q, np.float64) for q in s.CTV)
        px = (np.stack(np.meshgrid(np.arange(R), np.arange(R)), -1) + 0.5) / R - o
        a, b = px @ x / (x @ x), px @ y / (y @ y)
        m = (a > -0.004) & (a < 1.004) & (b > -0.004) & (b < 1.004)
        a_, b_ = a[m], b[m]
        a_ = a_ + 0.006 * np.sin(b_ * 9 + a_ * 40) + 0.003 * np.sin(b_ * 23 + a_ * 70)
        q = lambda fa, fb, k: sum_(np.column_stack([a_ * fa, b_ * fb, 0 * a_ + k]).astype(np.float32), 1)
        v = 0.55 * q(60, 5, 1) + 0.75 * q(150, 9, 5) + 0.60 * q(320, 14, 9)
        H = np.zeros((R, R), np.float32)
        H[m] = v
        gy, gx = np.gradient(H)
        n = np.column_stack([-gx[m] * 1.5, gy[m] * 1.5, np.ones(m.sum())])
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        sv = clip(0.80 + 0.50 * v + 0.18 * q(500, 6, 14), 0.10, 1.7)
        s.OBR['barva'][m] = np.sqrt(sv / 1.8)[:, None]
        s.OBR['normala'][m] = n * 0.5 + 0.5
        s.OBR['lesk'][m] = np.column_stack([clip(0.50 - 0.12 * v, 0.25, 0.9), 0 * v, 0 * v + 0.78])

    def vyfot(s, soubor, pohledy, w=700, h=900, vzorku=48):
        """Zkušební snímky: pohledy = [(úhel, sklon, výška cíle, výřez m)…] vedle sebe."""
        P, N, T, UV, VLA, BB = s.VEN
        sc = bpy.context.scene
        for o in list(sc.objects):
            bpy.data.objects.remove(o)
        me = bpy.data.meshes.new('n')
        me.from_pydata(P.tolist(), [], T.tolist())
        me.uv_layers.new(name='uv').data.foreach_set('uv', UV.astype(np.float32).ravel())
        me.normals_split_custom_set_from_vertices(N.tolist())
        o = bpy.data.objects.new('n', me)
        sc.collection.objects.link(o)
        mt = bpy.data.materials.new('n')
        mt.use_nodes = True
        t = mt.node_tree
        bs = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
        D = {}
        no = s.OBR['normala'] * 2 - 1
        L = s.OBR['lesk']
        sv = L[..., 2:] > 0.9
        for j, a in {'b': s.OBR['barva'] ** 2, 'n': np.dstack([no[..., 0], -no[..., 2], no[..., 1]]) * 0.5 + 0.5, 'l': L, 's': s.OBR['barva'] ** 2 * sv}.items():
            im = bpy.data.images.new(j, s.TEX, s.TEX, alpha=False, float_buffer=True)
            im.colorspace_settings.name = 'Non-Color'
            im.pixels.foreach_set(np.dstack([a, np.ones(a.shape[:2])]).astype(np.float32).ravel())
            D[j] = t.nodes.new('ShaderNodeTexImage')
            D[j].image = im
        se, nm = t.nodes.new('ShaderNodeSeparateColor'), t.nodes.new('ShaderNodeNormalMap')
        nm.space = 'OBJECT'
        t.links.new(D['b'].outputs[0], bs.inputs['Base Color']), t.links.new(D['l'].outputs[0], se.inputs[0]), t.links.new(se.outputs[0], bs.inputs['Roughness']), t.links.new(se.outputs[1], bs.inputs['Metallic'])
        t.links.new(D['n'].outputs[0], nm.inputs['Color']), t.links.new(nm.outputs[0], bs.inputs['Normal']), t.links.new(D['s'].outputs[0], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = 4
        me.materials.append(mt)
        mv = bpy.data.materials.new('v')
        mv.use_nodes = True
        t = mv.node_tree
        bs = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
        im, at, nas, bu = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeVertexColor'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeBump')
        im.image, at.layer_name, nas.operation = D['b'].image, 'odstin', 'MULTIPLY'
        t.links.new(im.outputs[0], nas.inputs[0]), t.links.new(at.outputs[0], nas.inputs[1]), t.links.new(nas.outputs[0], bs.inputs['Base Color'])
        t.links.new(im.outputs[0], bu.inputs['Height']), t.links.new(bu.outputs[0], bs.inputs['Normal'])
        bs.inputs['Roughness'].default_value, bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = 0.45, 0.5, 0.004
        me.color_attributes.new('odstin', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.dstack([BB * 1.8, np.ones(BB.shape[:2])]).astype(np.float32).ravel())
        me.materials.append(mv)
        me.polygons.foreach_set('material_index', VLA.astype(np.int32))
        sc.world = sc.world or bpy.data.worlds.new('w')
        sc.world.use_nodes = True
        bg = sc.world.node_tree.nodes['Background']
        bg.inputs[0].default_value, bg.inputs[1].default_value = (0.30, 0.34, 0.42, 1), 0.55
        for e, bar, vel, kde in ((150, (1, 0.86, 0.70), 1.2, (-1.8, -2.6, 2.6)), (130, (0.55, 0.72, 1), 1.0, (2.2, 1.6, 2.0)), (45, (1, 0.45, 0.16), 1.5, (1.6, -2.2, 0.5))):
            l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA'))
            l.data.energy, l.data.color, l.data.size, l.location = e, bar, vel, kde
            l.rotation_euler = (V((0, 0, 0.8)) - V(kde)).to_track_quat('-Z', 'Y').to_euler()
            sc.collection.objects.link(l)
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
        c.data.lens = 70
        sc.collection.objects.link(c)
        sc.camera = c
        sc.render.engine, sc.cycles.samples, sc.cycles.device = 'CYCLES', vzorku, 'CPU'
        sc.cycles.use_denoising = True
        sc.render.resolution_x, sc.render.resolution_y = w, h
        sc.view_settings.view_transform = 'AgX'
        kusy = []
        for i, (u, sk, z, vyr) in enumerate(pohledy):
            cil, d = V((0, -0.05, z)), vyr * 70 / 36 * (max(w, h) / h)
            o.rotation_euler.z = u
            c.location = cil + V((0, -cos(sk) * d, sin(sk) * d))
            c.rotation_euler = (cil - c.location).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = f'{soubor}_{i}.png'
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(sc.render.filepath)
            kusy.append(A(im.pixels[:], np.float32).reshape(h, w, 4))
            Path(sc.render.filepath).unlink()
        D = np.concatenate(kusy, 1)
        im = bpy.data.images.new('ven', D.shape[1], h)
        im.pixels.foreach_set(D.ravel())
        im.file_format, im.filepath_raw = 'PNG', soubor
        im.save()
        print('FOTO', soubor, f'{time.time() - s.t0:.0f} s', flush=True)


class Malovany(Platno, Clovek):
    pass
