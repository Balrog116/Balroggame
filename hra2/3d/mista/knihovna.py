"""Hra 2 – knihovna dílů pro mapy: KNIH[jméno]() → Dil. Barvy kamene a dřeva pro jednotlivá místa jsou nahoře.
Náhled: python knihovna.py soubor.bmp jmeno jmeno … (jednoduchý obrázek bez Blenderu)."""
import math
import random

import numpy as np

from dilna import A, Dil, cos, fbm, pi, sin, sum3

KAMEN = dict(moria=(0.125, 0.112, 0.112), erebor=(0.075, 0.105, 0.088), elf=(0.44, 0.42, 0.40), gondor=(0.50, 0.485, 0.455), pas=(0.075, 0.068, 0.066), morgul=(0.17, 0.205, 0.19), mordor=(0.055, 0.045, 0.043), ungol=(0.085, 0.086, 0.095), angmar=(0.105, 0.115, 0.14))
SKALA = dict(moria=(0.085, 0.076, 0.075), angmar=(0.17, 0.19, 0.225), roklinka=(0.21, 0.20, 0.185), pas=(0.12, 0.105, 0.095), fangorn=(0.125, 0.125, 0.105), erebor=(0.08, 0.082, 0.07), ungol=(0.075, 0.076, 0.085), morgul=(0.075, 0.088, 0.083), tirith=(0.25, 0.235, 0.215), mordor=(0.075, 0.060, 0.055))
DREVO, DREVO2, ZELEZO, BRONZ, ZLATO = (0.105, 0.065, 0.036), (0.065, 0.042, 0.027), (0.075, 0.072, 0.075), (0.30, 0.17, 0.065), (0.74, 0.40, 0.075)
OHEN, KOST, SNIH = (1.0, 0.42, 0.07), (0.42, 0.37, 0.28), (0.30, 0.34, 0.40)
s_ = lambda b, k: tuple(x * k for x in b)
ctyr = lambda ostrost=1.0: (lambda f: 1 + ostrost * (1 / max(abs(sin(f)), abs(cos(f))) - 1) * 0.92)
LISTI = 0.10  # průhlednost 0,06–0,14 = listí a jehličí (misto.js z něj vykrojí lístky)
KNIH = {}


def dil(*jmena, **par):
    """@dil('a', 'b', kb=[…]) – jméno pro každou sadu parametrů."""
    def fn(f):
        for i, j in enumerate(jmena):
            q = {k: v[i] for k, v in par.items()}
            KNIH[j] = lambda q=q: f(**q)
        return f
    return fn


# ================= skály, kameny, zem =================
def list_skaly(d, w, h, b, seed, hl=2.6, vrst=0.5, nu=26, nv=21, tma=0.55, ven=0.0, rovny=False):
    def fn(u, v):
        x, y = (u - 0.5) * w * 1.28, v * h
        z = -abs(2 * u - 1) ** 3 * hl + ven
        p = A([[x, y, seed * 9.7]])
        n = fbm(p * A([1, 0.75, 1]), 0.30, 3, seed)[0]
        s = sum3(A([[x * 0.18, y * 1.1 + n, seed * 3.0]]), 1.0)[0]
        g = 1 - 2 * abs(sum3(p * A([1, 0.45, 1]), 0.42, 7)[0]) - 0.35 * abs(sum3(p, 1.15, 9)[0])  # pilíře a rozsedliny
        s = s * 0.6 + 0.8 * max(-0.4, min(0.4, s * 3))  # římsy
        z += n * 1.5 + 0.75 * g + 0.22 * fbm(p, 1.7, 2, 4)[0] + vrst * s * 0.8 - (v ** 3) * 1.5 - max(0, v - 0.86) * 14
        z = z if z < ven + 0.6 else ven + 0.6 + (z - ven - 0.6) * 0.35  # ať skála nepřečnívá do cesty
        return (x + 0.6 * sum3(p, 0.6, 5)[0], y + (0.9 * n if v > 0.7 and not rovny else 0) - (0.6 if v == 0 else 0), z)
    return d.plocha(fn, nu, nv, b, 0.46, 80, spina=lambda P: tma * np.clip(-fbm(P, 0.55, 2, seed) * 1.6, 0, 1), sumek=0.3)


for _m in SKALA:
    for _i in range(3):
        KNIH[f'skala_{_m}{_i}'] = lambda m=_m, i=_i: list_skaly(Dil(), 8, 9.5, SKALA[m], i + 1.3 + len(m))
        KNIH[f'hrana_{_m}{_i}'] = lambda m=_m, i=_i: list_skaly(Dil(), 8, 9.0, SKALA[m], i + 1.3 + len(m), rovny=True)  # okraj propasti: nahoře zarovnaný s podlahou
        KNIH[f'kamen_{_m}{_i}'] = lambda m=_m, i=_i: Dil().balvan((0, 0.42, 0), ((1.0, 0.85, 0.9), (1.15, 0.62, 0.85), (0.75, 1.25, 0.8))[i], SKALA[m], 0.46, 3, 0.36, 0.95, i + len(m))
    KNIH[f'suti_{_m}'] = lambda m=_m: suti(SKALA[m])
    KNIH[f'jehla_{_m}'] = lambda m=_m: jehla(SKALA[m])
    KNIH[f'utes_{_m}'] = lambda m=_m: list_skaly(Dil(), 9, 24, SKALA[m], 4 + len(m), 3.0, 1.0, 20, 32, rovny=True)
    KNIH[f'krapnik_{_m}'] = lambda m=_m: krapnik(SKALA[m])


def suti(b):
    d, r = Dil(), random.Random(4)
    for i in range(7):
        q = r.uniform(0.14, 0.42)
        f, l = r.uniform(0, 6.3), r.uniform(0, 1.1)
        d.balvan((sin(f) * l, q * 0.45, cos(f) * l), (q, q * 0.7, q * 0.9), s_(b, r.uniform(0.8, 1.2)), 0.46, 1, 0.4, 1.1, i)
    return d


def jehla(b, h=6.5):
    d = Dil()
    n = 20
    prof = [(1.5, -0.3), (1.35, 0.5), (1.15, 1.4), (0.98, 2.4), (0.80, 3.5), (0.60, 4.6), (0.36, 5.6), (0.12, h)]
    prof = [q for a, c in zip(prof, prof[1:]) for q in (a, ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2))] + [prof[-1]]
    P, T = [], []
    for j, (r, y) in enumerate(prof):
        for i in range(n):
            f = 2 * pi * i / n
            q = A([[sin(f) * r, y, cos(f) * r]])
            m = 1 + 0.45 * fbm(q, 0.7, 3, 2)[0] + 0.16 * (1 - 3 * abs(sum3(q * A([1, 0.4, 1]), 1.3, 5)[0]))
            P.append((sin(f) * r * m + 0.10 * y * sin(y * 0.6), y, cos(f) * r * m))
    for j in range(len(prof) - 1):
        for i in range(n):
            x, y = j * n + i, j * n + (i + 1) % n
            T += [(x, y, y + n), (x, y + n, x + n)]
    P.append((0.1 * h * sin(h * 0.6), h + 0.1, 0))
    j = (len(prof) - 1) * n
    T += [(len(P) - 1, j + i, j + (i + 1) % n) for i in range(n)]
    d.pridej(P, T, b, 0.46, 80, uzavrene=False)
    for i in range(3):
        f = i * 2.1
        d.balvan((sin(f) * 1.35, 0.25, cos(f) * 1.35), (0.55, 0.6, 0.5), b, 0.46, 1, 0.4, 1, i)
    return d


def krapnik(b):
    d, r = Dil(), random.Random(9)
    for i in range(4):
        f, l, h = i * 1.9, 0.75 * (i > 0), (3.4, 1.8, 2.3, 1.2)[i]
        q = 0.24 + 0.12 * h
        d.trubka([((sin(f) * l, -0.1, cos(f) * l), q), ((sin(f) * l, h * 0.25, cos(f) * l), q * 0.62), ((sin(f) * l, h * 0.6, cos(f) * l + 0.04), q * 0.32), ((sin(f) * l, h, cos(f) * l), 0.02)], b, 0.44, 8, hrb=0.35)
    return d


@dil('snih_zavej')
def zavej():
    return Dil().plocha(lambda u, v: ((u - 0.5) * 5, 0.95 * max(0, sin(pi * u)) ** 1.4 * max(0, sin(pi * v)) ** 1.2 * (1 + 0.4 * sin(u * 7)) - 0.05, (0.5 - v) * 3.4), 12, 9, SNIH, 0.16, 80, sumek=0.06, tma=0.05)


@dil('ledovec', 'ledovec2', h=[4.2, 2.4])
def ledovec(h):
    d, r = Dil(), random.Random(int(h * 10))
    for i in range(6):
        f, l = i * 1.13, 0.0 if i == 0 else r.uniform(0.5, 1.0)
        v = h * (1 if i == 0 else r.uniform(0.35, 0.7))
        k = 0.18 + v * 0.10
        d.rotace([(k, -0.2), (k * 1.08, v * 0.55), (k * 0.55, v * 0.86), (0.02, v)], (0.26, 0.46, 0.60), 0.72, 6, (sin(f) * l, 0, cos(f) * l), None, i, 25, (0.30 * cos(f) * l, 0, -0.30 * sin(f) * l), sumek=0.3, tma=0.1)
    return d


@dil('rampouchy')
def rampouchy():
    d, r = Dil(), random.Random(3)
    for i in range(13):
        h = r.uniform(0.5, 2.2)
        d.rotace([(0.02, -h), (0.07 + 0.03 * h, -h * 0.35), (0.12 + 0.04 * h, 0.1)], (0.34, 0.52, 0.64), 0.70, 5, (-3 + i * 0.5, 0, r.uniform(-0.2, 0.2)), tma=0, uhel=70)
    return d


# ================= trpaslíci (Moria, Erebor) =================
def runy(d, x0, x1, y, z, b, n=9, seed=1, a=0.3, vys=0.5):
    """Runy z tenkých proužků, jen přední strana."""
    r, P, T = random.Random(seed), [], []

    def car(ax, ay, bx, by, w=0.028):
        l = math.hypot(bx - ax, by - ay)
        ox, oy = -(by - ay) / l * w, (bx - ax) / l * w
        k = len(P)
        P.extend([(ax - ox, ay - oy, z + 0.03), (bx - ox, by - oy, z + 0.03), (bx + ox, by + oy, z + 0.03), (ax + ox, ay + oy, z + 0.03)])
        T.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        car(x, y, x, y + vys)
        for _ in range(2):
            h = y + r.uniform(0.1, vys - 0.1)
            car(x, h, x + 0.17, h + r.choice((-0.12, 0.12)))
    d.pridej(P, T, b, a, 30, False, tma=0)


@dil('trp_zed_moria', 'trp_zed_erebor', b=[KAMEN['moria'], KAMEN['erebor']], zl=[BRONZ, ZLATO])
def trp_zed(b, zl):
    """Stěna 6 m: sokl, hranaté pilastry, slepý výklenek s lomeným vrcholem a pás run."""
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 10, 0.05 * sin(u * 40) * sin(v * 50) - 0.5), 5, 6, s_(b, 0.72), 0.45)
    d.kvadr((0, 0, -0.2), (6.1, 0.9, 0.9), s_(b, 0.9), 0.42, 0.10)
    for x in (-2.55, 2.55):
        d.kvadr((x, 0.85, -0.2), (0.95, 6.3, 0.75), b, 0.42, 0.16)
        d.kvadr((x, 6.9, -0.12), (1.30, 0.5, 1.05), s_(b, 1.1), 0.42, 0.14)
        d.kvadr((x, 7.35, -0.02), (1.65, 0.55, 1.3), b, 0.42, 0.16)
        d.kvadr((x, 3.3, 0.18), (0.42, 1.1, 0.10), zl, 0.78, 0.05, (0, 0, 0))
    for s in (-1, 1):  # hranatý lomený oblouk
        d.kvadr((s * 1.62, 0.85, -0.25), (0.42, 3.7, 0.5), s_(b, 1.12), 0.42, 0.08)
        d.kvadr((s * 1.42, 4.45, -0.25), (0.42, 1.65, 0.5), s_(b, 1.12), 0.42, 0.08, (0, 0, s * 0.72))
    d.kvadr((0, 5.45, -0.25), (0.95, 0.42, 0.55), s_(b, 1.15), 0.42, 0.08)
    d.kvadr((0, 7.85, -0.1), (6.1, 0.42, 1.0), s_(b, 1.05), 0.42, 0.08)
    d.kvadr((0, 8.9, 0.1), (6.1, 1.2, 1.4), s_(b, 0.8), 0.42, 0.10)
    runy(d, -1.7, 1.7, 6.35, -0.30, zl, 10, 3, 0.75)
    return d


@dil('trp_uzka_moria', 'trp_uzka_erebor', b=[KAMEN['moria'], KAMEN['erebor']])
def trp_uzka(b):
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 2.05, v * 10, -0.45 + 0.04 * sin(v * 60)), 2, 6, s_(b, 0.8), 0.45)
    d.kvadr((0, 0, -0.2), (2.05, 0.9, 0.9), s_(b, 0.9), 0.42, 0.1)
    d.kvadr((0, 0.85, -0.2), (1.1, 6.6, 0.75), b, 0.42, 0.16)
    d.kvadr((0, 7.4, -0.05), (1.7, 0.6, 1.2), s_(b, 1.1), 0.42, 0.14)
    return d


@dil('trp_sloup_moria', 'trp_sloup_erebor', b=[KAMEN['moria'], KAMEN['erebor']], zl=[BRONZ, ZLATO])
def trp_sloup(b, zl):
    d = Dil()
    d.kvadr((0, 0, 0), (3.0, 0.45, 3.0), s_(b, 0.85), 0.42, 0.1)
    d.kvadr((0, 0.42, 0), (2.5, 0.6, 2.5), b, 0.42, 0.14)
    osm = lambda f: 1 + 0.06 * cos(4 * f)
    d.rotace([(1.02, 1.0), (1.02, 1.5), (0.88, 1.7), (0.80, 6.5), (0.80, 9.2), (0.98, 9.5), (1.02, 9.9)], b, 0.42, 16, (0, 0, 0), osm, pi / 16, 30)
    for y, r in ((2.4, 0.93), (5.4, 0.89), (8.6, 0.88)):
        d.rotace([(r, y), (r + 0.05, y + 0.06), (r + 0.05, y + 0.26), (r, y + 0.32)], zl, 0.76, 16, tvar=osm, toc=pi / 16, tma=0)
    d.kvadr((0, 9.8, 0), (2.4, 0.7, 2.4), s_(b, 1.1), 0.42, 0.16)
    d.kvadr((0, 10.45, 0), (3.2, 0.9, 3.2), b, 0.42, 0.2)
    d.kvadr((0, 11.3, 0), (4.2, 5.0, 4.2), s_(b, 0.7), 0.42, 0.3)
    for i in range(4):
        f = i * pi / 2
        d.kvadr((sin(f) * 0.90, 6.0, cos(f) * 0.90), (0.34, 1.9, 0.12), s_(b, 1.35), 0.42, 0.05, (0, f, 0))
    return d


@dil('trp_sloup_zlomeny_moria', b=[KAMEN['moria']])
def zlomeny(b):
    d = Dil()
    d.kvadr((0, 0, 0), (3.0, 0.45, 3.0), s_(b, 0.85), 0.42, 0.1)
    d.rotace([(1.02, 0.4), (1.0, 1.4), (0.86, 1.7), (0.82, 2.9), (0.55, 3.5), (0.2, 3.9)], b, 0.44, 14, tvar=lambda f: 1 + 0.10 * sin(3 * f + 1), uhel=32)
    d.rotace([(0.80, -1.6), (0.82, 1.4), (0.5, 1.9)], b, 0.44, 14, (2.6, 0.72, 0.8), None, 0, 32, (pi / 2, 0.6, 0))
    for i in range(4):
        d.balvan((1.3 * sin(i * 1.7 + 0.5), 0.25, 1.5 * cos(i * 1.7 + 0.5)), (0.4, 0.35, 0.42), b, 0.46, 1, 0.4, 1, i)
    return d


@dil('trp_brana_moria', 'trp_brana_erebor', b=[KAMEN['moria'], KAMEN['erebor']], zl=[BRONZ, ZLATO])
def trp_brana(b, zl):
    """Portál přes průchod široký 6 m."""
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 4.0, 0, 0), (2.2, 0.8, 2.6), s_(b, 0.9), 0.42, 0.14)
        d.kvadr((s * 4.0, 0.75, 0), (1.7, 6.4, 2.0), b, 0.42, 0.22)
        d.kvadr((s * 3.35, 6.6, 0), (2.2, 0.9, 2.2), s_(b, 1.1), 0.42, 0.14, (0, 0, s * -0.55))
        for y in (1.6, 3.4, 5.2):
            d.kvadr((s * 4.0, y, 1.0), (0.9, 1.2, 0.14), zl, 0.76, 0.06)
    d.kvadr((0, 7.3, 0), (8.6, 1.3, 2.4), b, 0.42, 0.2)
    d.kvadr((0, 8.5, 0), (10.2, 0.7, 3.0), s_(b, 1.1), 0.42, 0.16)
    d.kvadr((0, 9.1, 0), (8.2, 2.6, 2.2), s_(b, 0.8), 0.42, 0.2)
    runy(d, -3.4, 3.4, 7.65, 1.22, zl, 15, 8, 0.76, 0.6)
    return d


@dil('trp_socha_moria', 'trp_socha_erebor', b=[KAMEN['moria'], KAMEN['erebor']], zl=[BRONZ, ZLATO])
def trp_socha(b, zl):
    """Trpasličí král se sekerou, 8 m."""
    d = Dil()
    b2 = s_(b, 1.35)
    d.kvadr((0, 0, 0), (3.4, 1.1, 3.0), b, 0.42, 0.16)
    d.kvadr((0, 1.05, 0), (2.8, 0.5, 2.5), s_(b, 1.1), 0.42, 0.12)
    pl = lambda f: 1 + 0.05 * sin(9 * f) + 0.10 * abs(sin(f))
    d.rotace([(1.08, 1.5), (1.05, 2.4), (0.98, 3.4), (1.04, 4.4), (1.12, 5.0), (0.95, 5.5), (0.40, 5.8)], b2, 0.40, 26, tvar=pl, uhel=60)
    for s in (-1, 1):
        d.balvan((s * 1.02, 5.15, 0), (0.52, 0.42, 0.52), b2, 0.40, 2, 0.05, 1, 1, 0)
        d.trubka([((s * 1.12, 5.0, 0.05), 0.34), ((s * 1.20, 4.2, 0.35), 0.30), ((s * 0.75, 3.7, 0.95), 0.25), ((s * 0.22, 3.75, 1.12), 0.22)], b2, 0.40, 10)
        d.kvadr((s * 0.45, 1.5, 1.0), (0.62, 0.42, 0.7), b2, 0.40, 0.12)
    d.balvan((0, 6.15, 0.12), (0.52, 0.56, 0.52), b2, 0.40, 2, 0.05, 1, 2, 0)
    # vous z pramenů, helma s korunou
    for i in range(7):
        x = (i - 3) * 0.15
        d.trubka([((x, 6.0, 0.52), 0.13), ((x * 1.2, 5.4, 0.86), 0.14), ((x * 0.95, 4.7, 1.02), 0.11), ((x * 0.5, 4.15 + abs(x) * 0.6, 1.02), 0.03)], b2, 0.40, 7)
    d.rotace([(0.60, 6.25), (0.62, 6.45), (0.52, 6.8), (0.25, 7.05), (0.04, 7.15)], zl, 0.72, 14, tma=0)
    for i in range(5):
        f = (i - 2) * 0.5
        d.kvadr((sin(f) * 0.60, 6.4, cos(f) * 0.60), (0.14, 0.5, 0.08), zl, 0.72, 0.03, (0, f, 0), 0.4, tma=0)
    d.kvadr((-0.12, 6.0, 0.60), (0.12, 0.32, 0.16), b2, 0.40, 0.04)
    d.trubka([((0, 1.6, 1.25), 0.10), ((0, 5.6, 1.25), 0.10)], b2, 0.42, 8)
    d.deska([(0.1, -0.55), (0.75, -0.95), (0.98, -0.4), (1.02, 0), (0.98, 0.4), (0.75, 0.95), (0.1, 0.55), (-0.1, 0.55), (-0.75, 0.95), (-0.98, 0.4), (-1.02, 0), (-0.98, -0.4), (-0.75, -0.95), (-0.1, -0.55)], 0.09, zl, 0.76, (0, 5.0, 1.27), tma=0)
    return d


@dil('hrobka')
def hrobka():
    b = KAMEN['moria']
    d = Dil().kvadr((0, 0, 0), (1.9, 0.3, 3.5), s_(b, 0.9), 0.42, 0.08).kvadr((0, 0.28, 0), (1.45, 0.85, 3.0), s_(b, 1.2), 0.42, 0.10)
    d.kvadr((0, 1.1, 0), (1.7, 0.3, 3.3), s_(b, 1.9), 0.38, 0.12)
    d.balvan((0, 1.55, -1.0), (0.24, 0.26, 0.26), s_(b, 2.0), 0.4, 2, 0.06)
    d.rotace([(0.42, 0), (0.44, 0.7), (0.38, 1.5), (0.25, 2.1)], s_(b, 1.9), 0.4, 14, (0, 1.42, -0.75), lambda f: 1 - 0.35 * abs(cos(f)), 0, 60, (pi / 2, 0, 0))
    runy(d, -0.6, 0.6, 0.5, 1.53, BRONZ, 6, 2, 0.75, 0.4)
    return d


@dil('ohniste_moria', 'ohniste_erebor', 'ohniste_mordor', 'ohniste_gondor', 'ohniste_morgul', b=[KAMEN['moria'], KAMEN['erebor'], KAMEN['mordor'], KAMEN['gondor'], KAMEN['morgul']], z=[(1, .36, .05), (1, .36, .05), (1, .30, .03), (1, .42, .08), (.25, 1, .30)])
def ohniste(b, z):
    """Kovová mísa na kamenném podstavci; oheň hoří ve výšce 1,4 m."""
    d = Dil().kvadr((0, 0, 0), (1.15, 0.22, 1.15), b, 0.42, 0.06).rotace([(0.42, 0.2), (0.28, 0.45), (0.25, 0.75), (0.36, 0.95)], b, 0.42, 8)
    d.rotace([(0.26, 0.92), (0.58, 1.10), (0.72, 1.36), (0.76, 1.38), (0.70, 1.36), (0.55, 1.22), (0.1, 1.18)], ZELEZO, 0.68, 14, tma=0)
    d.rotace([(0.60, 1.24), (0.42, 1.31), (0.02, 1.36)], tuple(q * k for q, k in zip(z, (0.7, 0.13, 0.1) if z[0] > .5 else (0.2, 0.42, 0.2))), 1.0, 12, tma=0)
    for i in range(19):
        f, l = i * 2.4, 0.06 + 0.145 * i ** 0.5
        d.balvan((sin(f) * l, 1.33 - l * 0.12, cos(f) * l), (0.125, 0.08, 0.115), (0.022, 0.016, 0.014), 0.4, 1, 0.5, 2, i)
    return d


@dil('pochoden_moria', 'pochoden_erebor', b=[KAMEN['moria'], KAMEN['erebor']])
def pochoden(b):
    """Vysoká trojnohá lampa, oheň ve výšce 2,6 m."""
    d = Dil()
    for i in range(3):
        f = i * 2.094
        d.trubka([((sin(f) * 0.62, 0, cos(f) * 0.62), 0.055), ((sin(f) * 0.20, 1.2, cos(f) * 0.20), 0.045), ((sin(f) * 0.36, 2.2, cos(f) * 0.36), 0.05)], ZELEZO, 0.66, 6)
    d.rotace([(0.10, 2.05), (0.40, 2.2), (0.52, 2.55), (0.55, 2.56), (0.44, 2.45), (0.1, 2.4)], ZELEZO, 0.7, 12, tma=0)
    d.balvan((0, 2.5, 0), (0.30, 0.12, 0.30), (1, .34, .05), 1.0, 1, 0.4, 2)
    return d


@dil('pec_moria', 'pec_erebor', 'pec_pas', b=[KAMEN['moria'], KAMEN['erebor'], KAMEN['pas']])
def pec(b):
    d = Dil()
    d.kvadr((0, 0, -0.3), (4.2, 1.0, 3.4), s_(b, 0.9), 0.42, 0.16)
    for s in (-1, 1):
        d.kvadr((s * 1.45, 0.9, -0.3), (1.1, 2.6, 3.0), b, 0.42, 0.16)
        d.trubka([((s * 2.0, 0.8, 1.0), 0.17), ((s * 2.0, 2.6, 0.9), 0.17), ((s * 1.5, 3.8, 0.4), 0.16), ((s * 0.8, 4.8, -0.2), 0.16)], BRONZ, 0.72, 9)
    d.kvadr((0, 3.4, -0.3), (4.0, 1.0, 3.1), s_(b, 1.1), 0.42, 0.2)
    d.kvadr((0, 4.3, -0.5), (2.8, 1.6, 2.4), b, 0.42, 0.25, uzsi=0.7)
    d.kvadr((0, 5.8, -0.6), (1.6, 5.0, 1.6), s_(b, 0.8), 0.42, 0.2)
    d.plocha(lambda u, v: ((u - 0.5) * 1.9, 0.95 + v * 2.5, 0.35 - 0.5 * v + 0.18 * sin(u * 9) * sin(v * 7)), 7, 7, lambda p: (1.0, 0.16 + 0.42 * max(0, 1 - (p[1] - 0.9) / 2.2), 0.03 + 0.10 * max(0, 1 - (p[1] - 0.9) / 1.2)), 1.0)
    for i in range(5):
        d.kvadr((-0.8 + i * 0.4, 0.95, 0.95), (0.09, 1.0, 0.09), ZELEZO, 0.62, 0.02)
    return d


@dil('kovadlina')
def kovadlina():
    d = Dil().rotace([(0.48, 0), (0.42, 0.1), (0.40, 0.62)], DREVO, 0.45, 12)
    d.kvadr((0, 0.6, 0), (0.42, 0.28, 0.34), ZELEZO, 0.72, 0.05, uzsi=0.8)
    d.deska([(-0.75, 0.12), (-0.3, -0.06), (0.42, -0.06), (0.5, 0.05), (0.5, 0.2), (-0.35, 0.2)], 0.17, (0.12, 0.115, 0.12), 0.78, (0, 0.92, 0))
    d.trubka([((0.15, 1.17, 0.1), 0.03), ((0.55, 1.2, 0.75), 0.03)], DREVO, 0.4, 6).kvadr((0.12, 1.12, 0.03), (0.32, 0.16, 0.16), ZELEZO, 0.72, 0.03, (0, 0.5, 0))
    return d


@dil('vozik')
def vozik():
    d = Dil().kvadr((0, 0.55, 0), (1.3, 0.95, 1.9), DREVO, 0.45, 0.06, uzsi=1.18)
    for z in (-0.95, 0, 0.95):
        d.kvadr((0, 0.5, z * 0.95), (1.45, 1.05, 0.10), ZELEZO, 0.62, 0.03, uzsi=1.14)
    for x in (-0.62, 0.62):
        for z in (-0.6, 0.6):
            d.rotace([(0.30, -0.06), (0.32, 0.0), (0.30, 0.06)], ZELEZO, 0.66, 14, (x, 0.32, z), sklon=(0, 0, pi / 2))
    r = random.Random(2)
    for i in range(9):
        d.balvan((r.uniform(-0.5, 0.5), 1.5 + r.uniform(0, 0.15), r.uniform(-0.75, 0.75)), (0.26, 0.2, 0.24), r.choice([SKALA['moria'], (0.42, 0.45, 0.50)]), 0.5 if i % 3 else 0.8, 1, 0.4, 1, i)
    return d


@dil('koleje')
def koleje():
    d = Dil()
    for i in range(8):
        d.kvadr((0.03 * (i % 3 - 1), 0, -3.6 + i * 1.0), (1.9, 0.10, 0.24), DREVO2, 0.45, 0.02, (0, 0.05 * (i % 3 - 1), 0))
    for x in (-0.6, 0.6):
        d.kvadr((x, 0.09, 0), (0.09, 0.12, 8.05), ZELEZO, 0.68, 0.02)
    return d


@dil('vyztuha')
def vyztuha():
    """Dřevěná výztuha chodby přes 6 m."""
    d = Dil()
    for s in (-1, 1):
        d.trubka([((s * 3.1, 0, 0), 0.26), ((s * 3.0, 2.6, 0.03), 0.24), ((s * 2.85, 5.2, 0), 0.22)], DREVO, 0.46, 9, hrb=0.18)
        d.trubka([((s * 2.9, 3.7, 0), 0.14), ((s * 1.6, 5.1, 0), 0.14)], DREVO2, 0.46, 7)
        d.rotace([(0.31, 0), (0.31, 0.16)], ZELEZO, 0.62, 10, (s * 2.88, 4.6, 0))
    d.trubka([((-3.5, 5.3, 0), 0.26), ((0, 5.42, 0.04), 0.28), ((3.5, 5.3, 0), 0.25)], DREVO, 0.46, 9, hrb=0.15)
    return d


@dil('krystaly_mithril', 'krystaly_zelene', 'krystaly_rude', b=[(0.55, 0.62, 0.72), (0.12, 0.45, 0.28), (0.55, 0.08, 0.05)])
def krystaly(b):
    d, r = Dil(), random.Random(5)
    d.balvan((0, 0.2, 0), (0.95, 0.5, 0.8), SKALA['moria'], 0.46, 2, 0.4)
    for i in range(9):
        f, k = i * 2.4, r.uniform(0.10, 0.22)
        h = r.uniform(0.5, 1.5)
        d.rotace([(k, 0), (k * 1.1, h * 0.75), (0.01, h)], b, 0.86, 6, (sin(f) * 0.45, 0.35, cos(f) * 0.4), None, i, 20, (0.55 * cos(f), 0, -0.55 * sin(f)), tma=0)
    return d


@dil('retez')
def retez():
    d = Dil()
    for i in range(11):
        y = 3.4 + i * 0.62
        P = [((sin(f) * 0.17, y + cos(f) * 0.38, 0) if i % 2 else (0, y + cos(f) * 0.38, sin(f) * 0.17), 0.055) for f in [j * pi / 4 for j in range(8)] + [0.02]]
        d.trubka(P, ZELEZO, 0.64, 5, tma=0)
    d.trubka([((0, 3.0, 0), 0.07), ((0.05, 2.4, 0.1), 0.08), ((0.30, 2.25, 0.2), 0.06), ((0.42, 2.55, 0.2), 0.02)], ZELEZO, 0.7, 7)
    return d


@dil('sud')
def sud():
    d = Dil().rotace([(0.40, 0), (0.48, 0.3), (0.50, 0.58), (0.48, 0.86), (0.40, 1.15), (0.35, 1.13), (0.35, 1.06)], DREVO, 0.46, 14, tvar=lambda f: 1 + 0.02 * cos(14 * f))
    for y, r in ((0.16, 0.455), (0.92, 0.475)):
        d.rotace([(r, y), (r + 0.015, y + 0.01), (r + 0.015, y + 0.10), (r, y + 0.11)], ZELEZO, 0.64, 14, tma=0)
    return d


@dil('bedna')
def bedna():
    d = Dil().kvadr((0, 0, 0), (1.05, 0.95, 1.05), DREVO, 0.46, 0.04)
    for x in (-0.46, 0.46):
        for z in (-0.46, 0.46):
            d.kvadr((x, -0.02, z), (0.18, 1.0, 0.18), DREVO2, 0.46, 0.03)
    for z in (-0.5, 0.5):
        d.kvadr((-0.36, 0.12, z), (0.14, 1.02, 0.08), DREVO2, 0.46, 0.02, (0, 0, -0.80))
    d.kvadr((0, 0.93, 0), (1.12, 0.07, 1.12), s_(DREVO, 0.9), 0.46, 0.02)
    return d


@dil('zbran_stojan')
def stojan():
    d = Dil()
    for x in (-1, 1):
        d.kvadr((x, 0, 0), (0.14, 1.6, 0.5), DREVO2, 0.46, 0.03)
    for y in (0.5, 1.4):
        d.kvadr((0, y, 0), (2.2, 0.10, 0.14), DREVO, 0.46, 0.02)
    for i in range(5):
        x = -0.8 + i * 0.4
        d.trubka([((x, 0.05, 0.32), 0.028), ((x, 2.3, -0.05), 0.028)], DREVO, 0.4, 5)
        d.deska([(-0.09, 0), (0.09, 0), (0.05, 0.38), (0, 0.55), (-0.05, 0.38)], 0.018, (0.32, 0.32, 0.34), 0.82, (x, 2.25, -0.045), (-0.15, 0, 0), tma=0)
    return d


@dil('kosti')
def kosti():
    d, r = Dil(), random.Random(6)
    for i in range(11):
        f, l, u = r.uniform(0, 6.3), r.uniform(0.1, 1.1), r.uniform(0, 3.1)
        x, z, h = sin(f) * l, cos(f) * l, r.uniform(0.22, 0.42)
        d.trubka([((x - cos(u) * h, 0.07, z - sin(u) * h), 0.055), ((x, 0.06 + r.uniform(0, 0.12), z), 0.030), ((x + cos(u) * h, 0.07, z + sin(u) * h), 0.055)], KOST, 0.35, 6)
    for i in range(3):
        lebka(d, (sin(i * 2.2) * 0.6, 0.15, cos(i * 2.2) * 0.6), 0.19, i * 2.0)
    return d


def lebka(d, s, r, u=0.0, b=KOST):
    q = Dil()
    q.balvan((0, 0.15, -0.08), (0.78, 0.76, 0.95), b, 0.35, 2 if r > 0.3 else 1, 0.04, 1, 1, 0)
    q.kvadr((0, -0.75, 0.45), (0.85, 0.7, 0.62), b, 0.35, 0.14, uzsi=1.15)
    for x in (-0.33, 0.33):
        q.balvan((x, -0.02, 0.78), (0.23, 0.22, 0.14), (0.01, 0.008, 0.006), 0.2, 1, 0.05)
    q.balvan((0, -0.35, 0.86), (0.09, 0.15, 0.08), (0.01, 0.008, 0.006), 0.2, 1, 0.05)
    d.vloz(q, s, r, u)


@dil('kostra_velka')
def kostra_velka():
    d = Dil()
    for i in range(8):
        z, r = -2.4 + i * 0.75, 1.25 - 0.10 * abs(i - 3)
        for s in (-1, 1):
            d.trubka([((0, r * 1.45, z), 0.13), ((s * r * 0.9, r * 1.35, z + 0.05), 0.12), ((s * r * 1.15, r * 0.65, z + 0.12), 0.10), ((s * r * 0.75, 0.02, z + 0.2), 0.05)], KOST, 0.35, 7)
        d.balvan((0, r * 1.5, z), (0.26, 0.24, 0.30), KOST, 0.35, 1, 0.2, 2, i)
    lebka(d, (0.2, 0.62, 4.3), 0.85, 0.2)
    return d


# ================= Erebor =================
@dil('zlato_hromada', 'zlato_kopec', q=[(2.6, 0.9), (7.0, 2.6)])
def zlato(q):
    R, h = q
    d, r = Dil(), random.Random(11)

    def fn(u, v):
        f, l = u * 2 * pi, 1 - v
        p = A([[sin(f) * l * R, 0, cos(f) * l * R]])
        m = 1 + 0.16 * fbm(p, 1.4 / R * 2, 2, 3)[0]
        return (p[0, 0] * m, h * (1 - l ** 1.5) * (1 + 0.35 * fbm(p, 1.0 / R * 2.6, 2, 6)[0]) - 0.04, p[0, 2] * m)
    n = 22 if R < 4 else 30
    d.plocha(fn, n, 8 if R < 4 else 13, ZLATO, 0.84, 80, sumek=0.75, tma=0.1)
    for i in range(26 if R < 4 else 50):
        f, l = r.uniform(0, 6.3), r.uniform(0.1, 1.05)
        x, z = sin(f) * l * R, cos(f) * l * R
        y = max(0.02, h * (1 - min(1, l) ** 1.5) * 1.02)
        k = 0.12 if R < 4 else 0.18
        d.rotace([(k, 0), (k, 0.035)], (0.95, 0.66, 0.20), 0.88, 8, (x, y, z), sklon=(r.uniform(-0.8, 0.8), 0, r.uniform(-0.8, 0.8)), tma=0)
    for i in range(3):
        f = i * 2.3
        x, z = sin(f) * R * 0.45, cos(f) * R * 0.45
        m = 1 if R < 4 else 1.7
        d.vloz(pohar(), (x, h * 0.72, z), m, f, sklon=(0.6 * cos(i), 0, 0.7))
    return d


def pohar():
    return Dil().rotace([(0.16, 0), (0.05, 0.08), (0.05, 0.26), (0.17, 0.40), (0.21, 0.62), (0.18, 0.62), (0.13, 0.42)], (0.9, 0.62, 0.2), 0.87, 10, tma=0)


@dil('truhla_zlato')
def truhla():
    d = Dil().kvadr((0, 0, 0), (1.5, 0.75, 0.95), DREVO, 0.46, 0.05)
    for x in (-0.55, 0.55):
        d.kvadr((x, -0.01, 0), (0.16, 0.80, 1.02), ZLATO, 0.78, 0.03)
    d.rotace([(0.50, -0.75), (0.50, 0.75)], DREVO, 0.46, 14, (0, 1.05, -0.72), lambda f: 1, 0, 40, (0, 0, pi / 2), spina=None)
    d.plocha(lambda u, v: ((u - 0.5) * 1.35, 0.74 + 0.28 * sin(pi * u) * sin(pi * v), (0.5 - v) * 0.85), 8, 6, ZLATO, 0.86, 80, sumek=0.8, tma=0)
    return d


@dil('trun_erebor')
def trun():
    b = KAMEN['erebor']
    d = Dil()
    for i in range(5):
        d.kvadr((0, i * 0.35, -i * 0.5), (9 - i * 1.0, 0.37, 7 - i * 1.0), s_(b, 1 + 0.06 * i), 0.42, 0.07)
    d.kvadr((0, 1.75, -2.6), (2.4, 1.3, 1.9), s_(b, 1.4), 0.40, 0.14)
    d.kvadr((0, 1.75, -3.5), (3.2, 6.0, 0.8), s_(b, 1.2), 0.40, 0.2, uzsi=0.7)
    for s in (-1, 1):
        d.kvadr((s * 1.45, 1.75, -2.5), (0.6, 2.2, 1.9), s_(b, 1.3), 0.40, 0.12)
        d.trubka([((s * 1.5, 7.0, -3.4), 0.3), ((s * 2.6, 8.2, -3.3), 0.26), ((s * 3.0, 9.8, -3.0), 0.16), ((s * 2.5, 11, -2.7), 0.03)], ZLATO, 0.78, 9, tma=0)
        d.kvadr((s * 1.46, 3.9, -2.5), (0.7, 0.16, 2.0), ZLATO, 0.78, 0.05, tma=0)
    d.rotace([(0.05, 0), (0.42, 0.42), (0.05, 0.85)], (0.75, 0.88, 1.0), 1.0, 8, (0, 7.0, -3.2), uhel=20)
    d.rotace([(0.62, 0), (0.70, 0.1), (0.62, 0.2)], ZLATO, 0.8, 14, (0, 7.3, -3.3), sklon=(pi / 2, 0, 0), tma=0)
    return d


# ================= dřevo, stromy =================
def vetev(d, r, a, smer, l, q, b, hloub, listy, n=6):
    """Větev, která se dělí; na koncích zapíše místa pro listí."""
    B = [(A(a), q)]
    p, s = A(a, float), A(smer, float)
    k = 4
    for i in range(k):
        s = s + A([r.uniform(-0.3, 0.3), r.uniform(-0.05, 0.28), r.uniform(-0.3, 0.3)])
        s /= np.linalg.norm(s)
        p = p + s * l / k
        B.append((p, q * (1 - 0.55 * (i + 1) / k)))
    d.trubka(B, b, 0.48, n, hrb=0.25)
    if hloub <= 0:
        listy.append((p, l))
        return
    for i in range(2 + (hloub > 1)):
        o = B[2 + i % 3][0]
        t = s + A([r.uniform(-1, 1), r.uniform(-0.1, 0.5), r.uniform(-1, 1)]) * 0.9
        vetev(d, r, o, t / np.linalg.norm(t), l * r.uniform(0.55, 0.75), q * 0.42, b, hloub - 1, listy, 5)
    listy.append((p, l))


def kmen(d, h, q, b, koreny=5, r=None, ohyb=0.25, n=11):
    r = r or random.Random(1)
    f0 = r.uniform(0, 6.3)
    B = [((sin(f0 + i * 0.6) * ohyb * i / 6, h * i / 6 - (0.3 if i == 0 else 0), cos(f0 + i * 0.8) * ohyb * i / 6), q * (1.35 if i == 0 else 1 - 0.09 * i)) for i in range(7)]
    d.trubka(B, b, 0.48, n, hrb=0.42, spina=lambda P: np.clip(-fbm(P * A([1, 0.25, 1]), 2.2, 2, 1) * 1.6, 0, 0.8))
    for i in range(koreny):
        f = f0 + i * 2 * pi / koreny + r.uniform(-0.3, 0.3)
        l = q * r.uniform(2.0, 3.4)
        d.trubka([((sin(f) * q * 0.5, q * 1.3, cos(f) * q * 0.5), q * 0.45), ((sin(f) * q * 1.2, q * 0.45, cos(f) * q * 1.2), q * 0.34), ((sin(f + 0.2) * l * 0.75, 0.08, cos(f + 0.2) * l * 0.75), q * 0.20), ((sin(f + 0.1) * l, -0.15, cos(f + 0.1) * l), q * 0.08)], b, 0.48, 7, hrb=0.3)
    return B


def listi(d, p, R, b, seed, plochost=0.6, sit=2):
    """Chomáč listí: tmavé jádro a kolem něj trsy (šestiúhelníky z obou stran), kterým misto.js vykrojí lístky.
    Průhlednost v trsu klesá od středu k okraji = lístky řídnou, takže není vidět žádná hrana."""
    p, v = A(p, float), A([1, plochost, 1])
    d.balvan(p, tuple(v * R * 0.66), s_(b, 0.42), 0.135, 1, 0.5, 2.0, seed, 0, uhel=70, tma=0)
    r = random.Random(int(seed * 31) + 7)
    n = 20 if sit > 1 else 11
    P, N, B, T = [], [], [], []
    for i in range(n):
        y = 1 - 1.75 * (i + 0.5) / n
        f, s = i * 2.39996 + r.uniform(-0.3, 0.3), (1 - y * y) ** 0.5
        o = A([sin(f) * s, y, cos(f) * s])
        c = p + o * v * R * r.uniform(0.72, 0.98)
        w = o + A([r.uniform(-0.75, 0.75) for _ in range(3)])
        w /= np.linalg.norm(w)
        e1 = np.cross(w, (0.3, 0.9, 0.2))
        e1 /= np.linalg.norm(e1)
        e2, q = np.cross(w, e1), R * r.uniform(0.58, 0.80)
        z = r.uniform(0.75, 1.25) * (0.62 + 0.38 * y)
        for strana in (1, -1):
            k = len(P)
            for j in range(7):
                g, m = j * pi / 3, 0 if j == 0 else q * r.uniform(0.85, 1.15)
                P.append(c + (e1 * cos(g) + e2 * sin(g)) * m - w * m * 0.22)
                N.append(o)
                B.append((*(x * z for x in b), 0.120 if j == 0 else 0.066))
            T += [(k, k + 1 + j, k + 1 + (j + 1) % 6)[::strana] for j in range(6)]
    d.P.append(A(P)), d.N.append(A(N)), d.B.append(A(B)), d.T.append(A(T) + d.n), d.S.append("listi")
    d.n += len(P)
    return d


@dil('strom_elf0', 'strom_elf1', b=[(0.23, 0.115, 0.03), (0.105, 0.125, 0.035)], seed=[3, 8])
def strom_list(b, seed):
    d, r, L = Dil(), random.Random(seed), []
    B = kmen(d, 4.6, 0.36, (0.16, 0.145, 0.13), 5, r, 0.6, 9)
    for i in range(4):
        f = i * 1.57 + r.uniform(-0.3, 0.3)
        vetev(d, r, B[4 + i % 3][0], (sin(f), 0.75, cos(f)), 2.6, 0.17, (0.15, 0.135, 0.12), 0, L)
    for i, (p, l) in enumerate(L + [(A([0, 7.0, 0]), 1)]):
        listi(d, p + A([0, 0.3, 0]), r.uniform(1.3, 1.9), s_(b, r.uniform(0.8, 1.25)), i)
    return d


@dil('borovice0', 'borovice1', 'borovice_snih', h=[9, 12, 9.5], b=[(0.032, 0.060, 0.034), (0.026, 0.050, 0.030), (0.040, 0.062, 0.052)], sn=[0, 0, 1])
def borovice(h, b, sn):
    d, r = Dil(), random.Random(int(h * 7) + sn)
    d.trubka([((0, -0.2, 0), 0.30), ((0.05, h * 0.4, 0), 0.2), ((0, h * 0.95, 0.04), 0.05)], DREVO2, 0.48, 8, hrb=0.3)
    pater = 8
    for i in range(pater):
        t = i / (pater - 1)
        y, R = 1.3 + (h - 1.6) * t, (2.5 - 2.15 * t) * (h / 9) ** 0.5
        n = 9 - i // 2
        P, T = [(0, y + 0.95, 0)], []
        for k in range(2 * n):
            f = pi * k / n + i
            q = R * (r.uniform(0.86, 1.12) if k % 2 == 0 else 0.52)
            P.append((sin(f) * q, y - (0.55 if k % 2 == 0 else 0.10) + r.uniform(-0.1, 0.1), cos(f) * q))
        for k in range(2 * n):
            T.append((0, 1 + k, 1 + (k + 1) % (2 * n)))
        bar = (lambda p, y=y: SNIH if p[1] > y + 0.4 or sum3(A([p]), 1.4)[0] > 0.12 else b) if sn else b
        kraj = lambda p, y=y, R=R: 0.118 - 0.050 * min(1, math.hypot(p[0], p[2]) / R) ** 2  # ke špičkám větví jehličí řídne
        d.pridej(P, T, bar, kraj, 75, False, 0.5, tma=0)
        d.pridej(P, [t_[::-1] for t_ in T], s_(b, 0.45), kraj, 75, False, 0.5, tma=0)
    return d


@dil('mrtvy0', 'mrtvy1', 'mrtvy_snih', 'mrtvy_popel', seed=[2, 5, 9, 12], b=[(0.085, 0.072, 0.060), (0.065, 0.055, 0.048), (0.13, 0.125, 0.125), (0.040, 0.034, 0.032)])
def mrtvy(seed, b):
    d, r, L = Dil(), random.Random(seed), []
    B = kmen(d, 4.2, 0.34, b, 5, r, 0.8, 8)
    for i in range(5):
        f = i * 1.3 + r.uniform(-0.4, 0.4)
        vetev(d, r, B[3 + i % 4][0], (sin(f), 0.55, cos(f)), r.uniform(1.7, 2.7), 0.14, b, 1, L, 5)
    return d


@dil('prastary0', 'prastary1', 'prastary2', seed=[1, 4, 7], q=[1.25, 0.95, 1.6])
def prastary(seed, q):
    """Obrovský strom Fangornu: pokroucený kmen, kořeny, mech, větve nad hlavou."""
    b = (0.088, 0.070, 0.050)
    d, r, L = Dil(), random.Random(seed), []
    B = kmen(d, 13, q, lambda p: tuple(x + (y - x) * max(0, min(1, 1.6 * float(sum3(A([p]), 0.9, seed)[0]) + 0.35 - p[1] * 0.05)) for x, y in zip(b, (0.055, 0.085, 0.022))), 7, r, 1.7, 13)
    for i in range(4):
        f = i * 1.6 + seed
        vetev(d, r, B[3 + i % 4][0], (sin(f), 0.45, cos(f)), r.uniform(3.5, 5.5), q * 0.34, b, 1 if i % 2 else 0, L, 6)
    for i, (p, l) in enumerate(L[:7]):
        listi(d, p, r.uniform(1.5, 2.4), (0.035, 0.055, 0.016), i, 0.45)
    for i in range(5):  # visící lišejník
        p = L[i % len(L)][0]
        d.trubka([((p[0] + i * 0.2, p[1], p[2]), 0.05), ((p[0] + i * 0.2 + 0.1, p[1] - 1.4, p[2]), 0.09), ((p[0] + i * 0.2, p[1] - 2.8, p[2] + 0.1), 0.01)], (0.10, 0.13, 0.06), 0.4, 5)
    return d


@dil('stena_lesa0', 'stena_lesa1', seed=[3, 6])
def stena_lesa(seed):
    """Neprostupný okraj lesa: srostlé kmeny a kořeny."""
    d, r = Dil(), random.Random(seed)
    for i in range(6):
        x, q = -3.6 + i * 1.45 + r.uniform(-0.3, 0.3), r.uniform(0.45, 0.95)
        z = r.uniform(-1.5, 0.2)
        d.trubka([((x + r.uniform(-0.4, 0.4) * j, -0.3 + 2.4 * j, z + r.uniform(-0.3, 0.3)), q * (1.3 if j == 0 else 1 - 0.07 * j)) for j in range(6)], (0.070, 0.058, 0.040), 0.48, 9, hrb=0.45, spina=lambda P: np.clip(-fbm(P * A([1, 0.25, 1]), 2.0, 2, 1) * 1.8, 0, 0.8))
    for i in range(5):
        x = r.uniform(-4, 3)
        d.trubka([((x, 0.1, 0.4), 0.22), ((x + 1.2, 1.1 + r.random(), 0.5), 0.17), ((x + 2.5, 0.5, 0.3), 0.14), ((x + 3.3, -0.1, 0.6), 0.06)], (0.075, 0.060, 0.040), 0.48, 7, hrb=0.35)
    for i in range(4):
        listi(d, (r.uniform(-3.5, 3.5), r.uniform(4.5, 9), -0.4), r.uniform(1.3, 2.1), (0.032, 0.050, 0.016), i + seed)
    return d


@dil('korenovy_oblouk')
def korenovy_oblouk():
    d = Dil()
    for i, z in enumerate((-0.5, 0.0, 0.55)):
        d.trubka([((-4.2 + i * 0.3, -0.3, z * 1.8), 0.62), ((-3.5, 2.4, z), 0.48), ((-1.6, 4.9 - i * 0.3, z * 0.7), 0.42), ((0.8, 5.4, -z * 0.7), 0.38), ((3.1, 3.4, -z), 0.42), ((4.1 - i * 0.2, -0.3, -z * 1.8), 0.6)], (0.080, 0.064, 0.042), 0.48, 9, hrb=0.4)
    listi(d, (0, 5.6, 0), 1.5, (0.045, 0.075, 0.02), 2, 0.35)
    return d


@dil('parez')
def parez():
    d = Dil()
    d.rotace([(0.95, -0.2), (0.80, 0.2), (0.70, 0.6), (0.68, 0.95), (0.60, 0.98)], DREVO2, 0.48, 14, tvar=lambda f: 1 + 0.14 * sin(5 * f) + 0.06 * sin(11 * f))
    d.rotace([(0.58, 0.97), (0.55, 1.0)], (0.24, 0.16, 0.09), 0.40, 14)
    for i in range(5):
        f = i * 1.26
        d.trubka([((sin(f) * 0.55, 0.45, cos(f) * 0.55), 0.22), ((sin(f) * 1.1, 0.10, cos(f) * 1.1), 0.14), ((sin(f) * 1.6, -0.1, cos(f) * 1.6), 0.05)], DREVO2, 0.48, 6, hrb=0.3)
    return d


@dil('kmen_lezi')
def kmen_lezi():
    d = Dil()
    d.trubka([((-3.4, 0.45, 0), 0.52), ((-1.5, 0.45, 0.1), 0.47), ((1.0, 0.42, 0), 0.40), ((3.2, 0.36, -0.1), 0.30)], DREVO2, 0.48, 10, hrb=0.3)
    for x, s in ((-0.5, 1), (1.4, -1), (2.2, 1)):
        d.trubka([((x, 0.5, 0), 0.14), ((x + 0.4, 0.95, s * 0.6), 0.09), ((x + 0.6, 1.2, s * 1.2), 0.02)], DREVO2, 0.48, 6)
    return d


@dil('ker', 'ker_suchy', 'ker_kvet', b=[(0.050, 0.080, 0.024), (0.105, 0.085, 0.050), (0.052, 0.082, 0.035)], kv=[0, 0, 1])
def ker(b, kv):
    d, r = Dil(), random.Random(3)
    for i in range(4):
        f = i * 1.6
        listi(d, (sin(f) * 0.5, 0.45 + 0.12 * (i % 2), cos(f) * 0.5), r.uniform(0.5, 0.72), s_(b, r.uniform(0.8, 1.2)), i, 0.8, 1)
    if kv:
        for i in range(12):
            f = i * 2.4
            d.balvan((sin(f) * 0.85, 0.5 + 0.35 * sin(i), cos(f) * 0.85), (0.09, 0.09, 0.09), (0.62, 0.58, 0.75), 0.2, 0, 0.3, tma=0)
    return d


def stebla(d, n, R, h, b, sir=0.035, r=None):
    r = r or random.Random(1)
    for i in range(n):
        f, l = r.uniform(0, 6.3), R * r.random() ** 0.5
        x, z, k, u = sin(f) * l, cos(f) * l, h * r.uniform(0.6, 1.2), r.uniform(0, 6.3)
        dx, dz = cos(u) * sir, sin(u) * sir
        ox, oz = sin(f) * k * 0.45, cos(f) * k * 0.45
        P = [(x - dx, 0, z - dz), (x + dx, 0, z + dz), (x + ox * 0.35 + dx * 0.7, k * 0.6, z + oz * 0.35 + dz * 0.7), (x + ox * 0.35 - dx * 0.7, k * 0.6, z + oz * 0.35 - dz * 0.7), (x + ox, k, z + oz)]
        T = [(0, 1, 2), (0, 2, 3), (3, 2, 4)]
        d.pridej(P, T + [t[::-1] for t in T], s_(b, r.uniform(0.7, 1.3)), 0.3, 80, False, 0.1, tma=0.5)
    return d


KNIH['trava'] = lambda: stebla(Dil(), 26, 0.8, 0.5, (0.075, 0.12, 0.035))
KNIH['trava_sucha'] = lambda: stebla(Dil(), 26, 0.8, 0.55, (0.17, 0.13, 0.065))
KNIH['trava_snih'] = lambda: stebla(Dil(), 18, 0.6, 0.45, (0.30, 0.29, 0.26))
KNIH['rakosi'] = lambda: stebla(Dil(), 24, 0.7, 1.7, (0.095, 0.115, 0.045), 0.04)


@dil('kapradi')
def kapradi():
    d, r = Dil(), random.Random(2)
    for i in range(9):
        f, l = i * 0.7 + r.uniform(-0.2, 0.2), r.uniform(0.9, 1.35)
        P, T, n = [], [], 6
        for j in range(n + 1):
            t = j / n
            w = 0.26 * sin(pi * min(1, t * 0.9 + 0.12)) * (1 if j % 2 else 0.6)
            y = 0.95 * sin(t * 2.2) * l * 0.75
            c = (sin(f) * l * t, y, cos(f) * l * t)
            P += [(c[0] + cos(f) * w, c[1] - w * 0.3, c[2] - sin(f) * w), (c[0], c[1] + 0.02, c[2]), (c[0] - cos(f) * w, c[1] - w * 0.3, c[2] + sin(f) * w)]
        for j in range(n):
            for k in (0, 1):
                x = j * 3 + k
                T += [(x, x + 1, x + 4), (x, x + 4, x + 3)]
        d.pridej(P, T + [t_[::-1] for t_ in T], (0.050, 0.095, 0.028), 0.3, 80, False, 0.25, tma=0.6)
    return d


@dil('houby', 'houby_svit', b=[(0.33, 0.20, 0.12), (0.18, 0.70, 0.50)], a=[0.3, 1.0])
def houby(b, a):
    d, r = Dil(), random.Random(5)
    for i in range(7):
        f, l, k = i * 2.4, 0.15 + 0.08 * i, r.uniform(0.12, 0.30)
        x, z, h = sin(f) * l, cos(f) * l, k * r.uniform(1.4, 2.4)
        d.trubka([((x, 0, z), k * 0.28), ((x, h, z), k * 0.22)], (0.42, 0.38, 0.30), 0.25, 7)
        d.rotace([(k * 0.2, h - 0.02), (k, h - 0.05), (k * 0.92, h + k * 0.2), (k * 0.5, h + k * 0.5), (0.01, h + k * 0.6)], b, a, 10, (x, 0, z), tma=0)
    return d


@dil('kvety_morgul')
def kvety():
    """Bledé květy z údolí Morgul, trochu svítí."""
    d, r = Dil(), random.Random(8)
    stebla(d, 18, 0.8, 0.45, (0.045, 0.070, 0.045), 0.03, r)
    for i in range(9):
        f, l = i * 2.4, 0.25 + 0.07 * i
        x, z, h = sin(f) * l, cos(f) * l, r.uniform(0.5, 0.85)
        d.trubka([((x, 0, z), 0.018), ((x, h, z), 0.014)], (0.06, 0.09, 0.05), 0.3, 4)
        P, T = [(x, h, z)], []
        for j in range(6):
            u = j * pi / 3
            P += [(x + sin(u - 0.3) * 0.10, h + 0.07, z + cos(u - 0.3) * 0.10), (x + sin(u) * 0.23, h + 0.05, z + cos(u) * 0.23), (x + sin(u + 0.3) * 0.10, h + 0.07, z + cos(u + 0.3) * 0.10)]
            q = 1 + j * 3
            T += [(0, q, q + 1), (0, q + 1, q + 2)]
        d.pridej(P, T + [t[::-1] for t in T], (0.38, 0.62, 0.46), 1.0, 80, False)
    return d


@dil('menhir0', 'menhir1', h=[3.6, 2.5])
def menhir(h):
    d = Dil().balvan((0, h * 0.42, 0), (0.72, h * 0.62, 0.45), SKALA['fangorn'], 0.46, 2, 0.22, 0.8, h, 0.8)
    return listi(d, (0.1, h * 0.95, 0), 0.5, (0.05, 0.085, 0.022), 3, 0.35)


# ================= Angmar =================
@dil('mohyla')
def mohyla():
    b = KAMEN['angmar']
    d = Dil().plocha(lambda u, v: (sin(u * 2 * pi) * 4.2 * (1 - v), 2.7 * (1 - (1 - v) ** 2.4) * (1 + 0.1 * sin(u * 19)) - 0.05, cos(u * 2 * pi) * 4.2 * (1 - v)), 22, 8, SNIH, 0.14, 80, sumek=0.12, tma=0.1)
    for s in (-1, 1):
        d.kvadr((s * 1.05, 0, 3.35), (0.62, 2.1, 0.7), b, 0.46, 0.12, (0, 0, s * 0.05))
    d.kvadr((0, 2.0, 3.35), (3.1, 0.55, 0.95), b, 0.46, 0.14, (0, 0, 0.03))
    d.plocha(lambda u, v: ((u - 0.5) * 1.6, v * 2.05, 3.3), 1, 1, (0.004, 0.006, 0.010), 0.1)
    for i in range(6):
        d.balvan((sin(i * 1.05 + 0.6) * 4.0, 0.25, cos(i * 1.05 + 0.6) * 4.0), (0.45, 0.5, 0.4), b, 0.46, 1, 0.4, 1, i)
    return d


@dil('angmar_zed')
def angmar_zed():
    b = KAMEN['angmar']
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 9, -0.6 - 0.8 * v + 0.10 * sin(u * 23) * sin(v * 31)), 8, 9, s_(b, 0.85), 0.46, sumek=0.35)
    for i in range(3):
        x = -2.1 + i * 2.1
        d.kvadr((x, 0, -0.3), (0.8, 8.6, 0.9), b, 0.46, 0.18, uzsi=0.72)
        d.rotace([(0.42, 0), (0.30, 1.0), (0.02, 2.6)], b, 0.46, 5, (x, 8.4, -0.4), uhel=20)
    d.kvadr((0, 6.4, -0.55), (6.1, 0.5, 0.8), s_(b, 1.15), 0.46, 0.1)
    d.vloz(rampouchy(), (0, 6.4, -0.1), 0.95)
    return d


@dil('angmar_vez')
def angmar_vez():
    b = KAMEN['angmar']
    d = Dil().rotace([(2.7, -0.3), (2.3, 1.2), (2.0, 7.5), (2.45, 8.4), (2.45, 10.2), (2.0, 10.4), (1.7, 11), (0.05, 17)], b, 0.46, 8, uhel=24)
    for i in range(8):
        f = i * pi / 4
        d.rotace([(0.30, 0), (0.2, 0.9), (0.01, 2.0)], b, 0.46, 5, (sin(f) * 2.3, 10.1, cos(f) * 2.3), uhel=20)
        if i % 2 == 0:
            d.kvadr((sin(f) * 2.05, 5.2, cos(f) * 2.05), (0.32, 1.4, 0.3), (0.35, 0.75, 1.0), 1.0, 0.04, (0, f, 0))
    return d


@dil('angmar_brana')
def angmar_brana():
    b = KAMEN['angmar']
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 4.4, 0, 0), (2.8, 9.0, 3.2), b, 0.46, 0.3, uzsi=0.8)
        d.rotace([(1.3, 0), (0.9, 1.2), (0.03, 4.4)], b, 0.46, 6, (s * 4.4, 8.9, 0), uhel=22)
        d.trubka([((s * 3.3, 6.4, 1.2), 0.42), ((s * 2.2, 7.9, 1.6), 0.36), ((s * 0.9, 8.2, 1.7), 0.22), ((s * 0.1, 7.2, 1.7), 0.04)], KOST, 0.4, 9)
    d.kvadr((0, 7.0, 0), (7.4, 1.7, 2.2), s_(b, 1.1), 0.46, 0.2)
    lebka(d, (0, 7.7, 1.5), 1.1, 0, s_(KOST, 0.8))
    d.vloz(rampouchy(), (0, 7.0, 0.6), 0.95)
    return d


@dil('angmar_trun')
def angmar_trun():
    b = KAMEN['angmar']
    d = Dil()
    for i in range(3):
        d.kvadr((0, i * 0.4, -i * 0.6), (8 - i * 1.4, 0.42, 6 - i * 1.2), s_(b, 1 + 0.08 * i), 0.46, 0.08)
    d.kvadr((0, 1.2, -1.8), (2.0, 1.2, 1.6), s_(b, 0.8), 0.46, 0.12)
    for i in range(9):
        x = (i - 4) * 0.46
        h = 6.5 - abs(i - 4) * 0.85
        d.rotace([(0.30, 0), (0.24, h * 0.6), (0.01, h)], (0.20, 0.36, 0.48), 0.72, 5, (x, 1.2, -2.7 + abs(i - 4) * 0.1), None, i, 20, (0, 0, -x * 0.09), tma=0.2)
    return d


@dil('stan_skreti', 'stan_harad', 'stan_uruk', b=[(0.085, 0.062, 0.045), (0.30, 0.055, 0.035), (0.060, 0.050, 0.044)], zl=[DREVO2, ZLATO, ZELEZO])
def stan(b, zl):
    d = Dil()
    R, h, n = 2.6, 3.7, 9

    def fn(u, v):
        f = -(0.35 + u * (2 * pi - 0.7))
        q = (1 - v) ** 0.85 * R + 0.10
        return (sin(f) * q, v * h * (1 - 0.0) - 0.05, cos(f) * q * (1 + 0.04 * sin(u * n * 2 * pi)))
    d.plocha(fn, 27, 7, lambda p: s_(b, 1.7 if zl is ZLATO and int(math.atan2(p[0], p[2]) * n / pi + 9) % 2 else 1), 0.34, 60, True, sumek=0.35)
    for i in range(6):
        f = i * 1.047 + 0.4
        d.trubka([((sin(f) * R * 1.05, 0, cos(f) * R * 1.05), 0.055), ((0, h * 0.98, 0), 0.05), ((-sin(f) * 0.45, h * 1.18, -cos(f) * 0.45), 0.03)], DREVO2, 0.46, 5)
    if zl is ZLATO:
        d.rotace([(0.05, h), (0.22, h + 0.3), (0.05, h + 0.6), (0.01, h + 1.2)], ZLATO, 0.8, 10, tma=0)
    return d


@dil('palisada', 'palisada_pas', b=[(0.090, 0.065, 0.045), (0.050, 0.042, 0.038)])
def palisada(b):
    d, r = Dil(), random.Random(4)
    for i in range(11):
        x, h = -2.9 + i * 0.58, r.uniform(3.3, 4.4)
        d.trubka([((x, -0.2, 0), 0.30), ((x + r.uniform(-0.1, 0.1), h - 0.8, r.uniform(-0.1, 0.1)), 0.27), ((x + r.uniform(-0.1, 0.1), h, 0), 0.02)], b, 0.48, 7, hrb=0.15)
    for y in (1.1, 2.6):
        d.trubka([((-3.2, y, 0.28), 0.11), ((3.2, y + 0.1, 0.28), 0.11)], DREVO2, 0.46, 6)
    return d


@dil('ohen_tabor')
def ohen_tabor():
    d = Dil()
    for i in range(9):
        f = i * 0.7
        d.balvan((sin(f) * 0.72, 0.12, cos(f) * 0.72), (0.22, 0.2, 0.2), SKALA['pas'], 0.46, 1, 0.3, 1, i)
    for i in range(5):
        f = i * 1.26
        d.trubka([((sin(f) * 0.6, 0.08, cos(f) * 0.6), 0.09), ((-sin(f) * 0.1, 0.62, -cos(f) * 0.1), 0.05)], (0.03, 0.02, 0.015), 0.46, 6)
    return d.balvan((0, 0.14, 0), (0.42, 0.14, 0.42), (1, .30, .04), 1.0, 1, 0.5, 2)


# ================= elfové =================
@dil('elf_sloup')
def elf_sloup():
    b = KAMEN['elf']
    d = Dil().rotace([(0.62, 0), (0.62, 0.16), (0.48, 0.30), (0.40, 0.45), (0.30, 0.7), (0.26, 2.6), (0.26, 4.4), (0.34, 4.8), (0.52, 5.2), (0.56, 5.35)], b, 0.30, 14, tvar=lambda f: 1 + 0.05 * cos(7 * f))
    for i in range(6):
        f = i * 1.047
        d.trubka([((sin(f) * 0.26, 4.3, cos(f) * 0.26), 0.035), ((sin(f) * 0.42, 4.9, cos(f) * 0.42), 0.045), ((sin(f) * 0.72, 5.3, cos(f) * 0.72), 0.03), ((sin(f) * 0.66, 5.1, cos(f) * 0.66), 0.012)], s_(b, 1.1), 0.3, 6)
    return d


@dil('elf_oblouk')
def elf_oblouk():
    """Lomený oblouk 6 m s kamennými liánami."""
    b = KAMEN['elf']
    d = Dil()
    for s in (-1, 1):
        d.vloz(elf_sloup(), (s * 3.0, 0, 0), 1)
        d.trubka([((s * 3.0, 5.2, 0), 0.24), ((s * 2.7, 6.8, 0), 0.22), ((s * 1.6, 8.3, 0), 0.20), ((0, 9.4, 0), 0.18)], b, 0.30, 9)
        d.trubka([((s * 2.75, 5.3, 0), 0.10), ((s * 2.0, 6.6, 0.1), 0.09), ((s * 0.9, 7.0, 0), 0.08), ((s * 0.5, 6.4, -0.1), 0.07), ((s * 0.95, 6.1, 0), 0.03)], b, 0.30, 7)
        d.trubka([((s * 2.2, 7.5, 0), 0.08), ((s * 1.1, 7.6, 0.1), 0.07), ((0, 8.5, 0), 0.06)], b, 0.30, 6)
    d.rotace([(0.02, 9.3), (0.22, 9.7), (0.02, 10.6)], (0.70, 0.62, 0.42), 0.76, 8, tma=0)
    return d


@dil('elf_zed')
def elf_zed():
    """Otevřená stěna: zábradlí, sloupky, oblouky a za nimi tma stromů."""
    b = KAMEN['elf']
    d = Dil()
    d.kvadr((0, 0, -0.1), (6.1, 0.42, 0.9), s_(b, 0.9), 0.32, 0.08)
    d.kvadr((0, 1.25, -0.1), (6.1, 0.18, 0.6), b, 0.32, 0.05)
    for i in range(8):
        x = -2.65 + i * 0.757
        d.rotace([(0.13, 0.4), (0.07, 0.6), (0.13, 0.85), (0.06, 1.1), (0.12, 1.26)], b, 0.3, 7, (x, 0, -0.1))
    for x in (-3.05, 0, 3.05):
        d.rotace([(0.24, 1.4), (0.15, 1.8), (0.14, 4.4), (0.26, 4.9)], b, 0.3, 9, (x, 0, -0.1))
    for x in (-1.52, 1.52):
        for s in (-1, 1):
            d.trubka([((x + s * 1.5, 4.8, -0.1), 0.12), ((x + s * 1.2, 5.7, -0.1), 0.11), ((x, 6.7, -0.1), 0.10)], b, 0.3, 7)
    d.kvadr((0, 6.6, -0.1), (6.1, 0.34, 0.6), b, 0.32, 0.06)
    d.plocha(lambda u, v: ((u - 0.5) * 6.2, 6.9 + v * 2.0, 0.55 - v * 2.6), 6, 4, (0.10, 0.075, 0.06), 0.4, spina=lambda P: 0.4 * (np.sin(P[:, 0] * 9) > 0.6))
    return d


@dil('elf_altan')
def elf_altan():
    b = KAMEN['elf']
    d = Dil()
    for i in range(3):
        d.rotace([(3.9 - i * 0.35, i * 0.17), (3.9 - i * 0.35, i * 0.17 + 0.18)], s_(b, 0.95), 0.32, 24, uhel=30)
    for i in range(8):
        f = i * pi / 4 + pi / 8
        d.vloz(elf_sloup(), (sin(f) * 2.9, 0.5, cos(f) * 2.9), 0.72)
        g = f + pi / 8
        d.trubka([((sin(f) * 2.9, 4.2, cos(f) * 2.9), 0.12), ((sin(g) * 2.75, 5.1, cos(g) * 2.75), 0.10), ((sin(f + pi / 4) * 2.9, 4.2, cos(f + pi / 4) * 2.9), 0.12)], b, 0.3, 7)
        d.trubka([((sin(f) * 2.9, 4.5, cos(f) * 2.9), 0.12), ((sin(f) * 2.2, 6.1, cos(f) * 2.2), 0.11), ((sin(f) * 0.8, 7.2, cos(f) * 0.8), 0.09), ((0, 8.0, 0), 0.06)], b, 0.3, 6)
    return d.rotace([(0.05, 7.8), (0.25, 8.2), (0.02, 9.2)], (0.70, 0.62, 0.42), 0.76, 8, tma=0)


@dil('elf_socha')
def elf_socha():
    """Strážkyně s lucernou v dlaních."""
    b = s_(KAMEN['elf'], 1.0)
    d = Dil().kvadr((0, 0, 0), (1.7, 0.9, 1.7), s_(b, 0.85), 0.32, 0.12)
    d.rotace([(0.72, 0.85), (0.60, 1.4), (0.42, 2.4), (0.34, 3.1), (0.40, 3.7), (0.34, 4.0), (0.12, 4.2)], b, 0.28, 22, tvar=lambda f: (1 + 0.07 * sin(9 * f)) * (1 - 0.18 * abs(cos(f))), uhel=60)
    d.balvan((0, 4.5, 0.02), (0.21, 0.27, 0.23), b, 0.25, 2, 0.03, 1, 1, 0)
    d.rotace([(0.32, 3.4), (0.30, 4.0), (0.27, 4.5), (0.16, 4.82), (0.02, 4.86)], b, 0.3, 14, (0, 0, -0.12), lambda f: 1 - 0.25 * max(0, cos(f)))
    for s in (-1, 1):
        d.trubka([((s * 0.36, 3.75, 0), 0.13), ((s * 0.48, 3.2, 0.2), 0.11), ((s * 0.24, 3.15, 0.62), 0.08), ((s * 0.10, 3.22, 0.72), 0.07)], b, 0.28, 8)
    return d.balvan((0, 3.36, 0.72), (0.14, 0.14, 0.14), (1.0, 0.85, 0.55), 1.0, 1, 0.05)


@dil('elf_lucerna')
def elf_lucerna():
    b = KAMEN['elf']
    d = Dil().rotace([(0.30, 0), (0.22, 0.12), (0.08, 0.35), (0.06, 1.9)], b, 0.32, 8)
    d.trubka([((0, 1.8, 0), 0.05), ((0, 2.5, 0.05), 0.045), ((0.22, 2.85, 0.1), 0.04), ((0.50, 2.7, 0.1), 0.03), ((0.5, 2.5, 0.1), 0.015)], ZELEZO, 0.66, 6)
    d.rotace([(0.05, 1.95), (0.17, 2.05), (0.19, 2.3), (0.06, 2.5)], (1.0, 0.78, 0.40), 1.0, 8, (0.5, 0, 0.1))
    return d.rotace([(0.22, 2.32), (0.10, 2.48), (0.01, 2.62)], ZELEZO, 0.7, 8, (0.5, 0, 0.1), tma=0)


@dil('elf_most')
def elf_most():
    """Zábradlí mostu: díl 6 m podél osy z, po obou stranách (šířka 5 m)."""
    b = KAMEN['elf']
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 2.7, -0.3, 0), (0.5, 0.75, 6.1), b, 0.32, 0.08)
        for i in range(7):
            d.rotace([(0.10, 0.42), (0.06, 0.6), (0.11, 0.8), (0.06, 1.05)], b, 0.3, 7, (s * 2.7, 0, -2.55 + i * 0.85))
        d.kvadr((s * 2.7, 1.02, 0), (0.42, 0.16, 6.1), b, 0.32, 0.05)
        d.trubka([((s * 2.75, -0.3, -3.0), 0.35), ((s * 2.75, -1.7, -1.6), 0.30), ((s * 2.75, -2.1, 0), 0.28), ((s * 2.75, -1.7, 1.6), 0.30), ((s * 2.75, -0.3, 3.0), 0.35)], b, 0.32, 8)
    return d


@dil('vodopad', 'lavopad', b=[(0.40, 0.52, 0.64), (1.0, 0.30, 0.03)], a=[0.62, 1.0])
def vodopad(b, a):
    r = random.Random(3)
    faze = [r.uniform(0, 6) for _ in range(20)]

    def fn(u, v):
        k = abs(u - 0.5) * 2
        z = 0.9 * (1 - v) ** 0.6 + 0.22 * sin(u * 34 + 3 * sin(v * 5)) + 0.12 * sin(u * 71 + v * 9) - 1.5 * k ** 5 - 2.6 * max(0, v - 0.86) ** 1.2 * 7  # okraje a hrana se stáčejí dozadu do skály
        sire = 1.35 - 0.62 * v ** 0.7 + 0.10 * sin(v * 9 + (2 if u > 0.5 else 0)) + 0.06 * sin(v * 23 + u * 3)
        return ((u - 0.5) * 4.2 * sire + 0.25 * sin(v * 3.2), v * 13 - 0.1 - 0.5 * k ** 3 * v, z)
    d = Dil().plocha(fn, 28, 18, (lambda p: tuple(min(1, x * (0.75 + 0.6 * abs(sin(p[0] * 8 + 1.5 * sin(p[1] * 1.4))))) for x in b)), a, 80, sumek=0.35, tma=0)
    if a < 1:
        for i in range(9):
            d.balvan((-2.6 + i * 0.65, 0.1, 1.2 + 0.3 * sin(i * 2)), (0.6, 0.42, 0.5), (0.55, 0.65, 0.74), 0.2, 1, 0.5, 2, i, tma=0)
    # skála, přes kterou padá: balvany po stranách, u hrany a jeden, o který se voda tříští
    kam = (0.17, 0.17, 0.16) if a < 1 else (0.11, 0.08, 0.07)
    for i in range(7):
        y = 0.4 + i * 2.05
        for s in (-1, 1):
            d.balvan((s * (3.3 - 0.13 * y + 0.35 * sin(i * 2.3 + s)), y, -0.7 + 0.3 * sin(i * 3 + s)), (1.25 + 0.3 * sin(i * 1.7 + s), 1.5, 1.2), kam, 0.46, 2, 0.45, 1.3, i * 2 + s + 1)
    for x in (-1.5, 0.2, 1.7):
        d.balvan((x, 12.6 + 0.3 * sin(x * 3), -2.1), (1.4, 0.9, 1.3), kam, 0.46, 2, 0.4, 1.3, 40 + int(x * 10))
    d.balvan((0.9, 5.2, 0.5), (0.6, 0.7, 0.6), kam, 0.46, 1, 0.4, 1.3, 77)
    return d


@dil('elf_stul')
def elf_stul():
    b = KAMEN['elf']
    d = Dil().rotace([(1.2, 0.95), (1.28, 1.0), (1.28, 1.08), (1.2, 1.12)], b, 0.32, 20)
    d.rotace([(0.45, 0), (0.18, 0.3), (0.16, 0.7), (0.5, 0.98)], b, 0.32, 10)
    d.rotace([(0.05, 1.1), (0.2, 1.15), (0.22, 1.35), (0.18, 1.36), (0.05, 1.2)], (0.6, 0.6, 0.62), 0.84, 12, (0.4, 0, 0.3), tma=0)
    return d


# ================= Železný pas =================
@dil('pas_zed')
def pas_zed():
    b = KAMEN['pas']
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 8, -0.5 - 0.5 * v + 0.05 * sin(u * 31) * sin(v * 27)), 6, 7, b, 0.45, sumek=0.3)
    for x in (-2.7, 0, 2.7):
        d.kvadr((x, 0, -0.3), (0.62, 8.2, 0.8), s_(b, 1.2), 0.44, 0.08, uzsi=0.8)
        d.rotace([(0.28, 8.1), (0.02, 9.6)], s_(b, 1.2), 0.44, 4, (x, 0, -0.3), uhel=20)
    for y in (2.4, 5.4):
        d.kvadr((0, y, -0.55), (6.1, 0.28, 0.55), ZELEZO, 0.64, 0.05)
        for i in range(9):
            d.balvan((-2.8 + i * 0.7, y + 0.14, -0.24), (0.075, 0.075, 0.05), (0.13, 0.12, 0.12), 0.72, 1, 0.02)
    return d


@dil('leseni')
def leseni():
    d, r = Dil(), random.Random(7)
    for x in (-2, 0, 2):
        for z in (-0.9, 0.9):
            d.trubka([((x, -0.1, z), 0.11), ((x + r.uniform(-0.1, 0.1), 6.6, z), 0.09)], DREVO2, 0.48, 6)
    for y in (2.1, 4.2, 6.2):
        for i in range(6):
            d.kvadr((-2.1 + i * 0.84, y, 0), (0.78, 0.08, 2.1), s_(DREVO, r.uniform(0.7, 1.2)), 0.48, 0.02, (0, r.uniform(-0.04, 0.04), 0))
        for z in (-0.95, 0.95):
            d.trubka([((-2.3, y - 0.12, z), 0.08), ((2.3, y - 0.12, z), 0.08)], DREVO2, 0.48, 5)
    d.trubka([((-2, 0.1, 0.95), 0.07), ((0, 4.1, 0.95), 0.07)], DREVO2, 0.48, 5).trubka([((2, 0.1, 0.95), 0.07), ((0, 4.1, 0.95), 0.07)], DREVO2, 0.48, 5)
    for i in range(6):
        d.kvadr((2.35, 0.3 + i * 0.6, 0.3), (0.07, 0.07, 0.7), DREVO, 0.48, 0.02)
    return d


@dil('kolo')
def kolo():
    """Obří ozubené kolo na věži z trámů."""
    d = Dil()
    for s in (-1, 1):
        for x in (-1.7, 1.7):
            d.trubka([((x, -0.1, s * 0.9), 0.17), ((x * 0.12, 4.0, s * 0.8), 0.15)], DREVO2, 0.48, 7)
    P = [((sin(i * pi / 8) * 2.7, 4 + cos(i * pi / 8) * 2.7, 0), 0.24) for i in range(17)]
    d.trubka(P, ZELEZO, 0.66, 8, tma=0)
    for i in range(16):
        f = i * pi / 8
        d.kvadr((sin(f) * 3.0, 4 + cos(f) * 3.0 - 0.2, 0), (0.36, 0.42, 0.42), ZELEZO, 0.66, 0.04, (0, 0, -f), tma=0)
        if i % 4 == 0:
            d.trubka([((-sin(f) * 0.0, 4, 0), 0.14), ((sin(f) * 2.7, 4 + cos(f) * 2.7, 0), 0.12)], DREVO, 0.48, 7, tma=0)
    return d.rotace([(0.42, -1.1), (0.45, -0.3), (0.45, 0.3), (0.42, 1.1)], ZELEZO, 0.68, 12, (0, 4, 0), sklon=(pi / 2, 0, 0), tma=0)


@dil('komin')
def komin():
    b = KAMEN['pas']
    d = Dil().rotace([(1.35, -0.1), (1.2, 0.8), (0.8, 1.6), (0.62, 5.0), (0.80, 5.4), (0.80, 5.8), (0.62, 5.8), (0.5, 5.3)], b, 0.44, 12, uhel=30)
    for y in (1.7, 3.4, 4.8):
        d.rotace([(0.78 - y * 0.02, y), (0.84 - y * 0.02, y + 0.03), (0.84 - y * 0.02, y + 0.22), (0.78 - y * 0.02, y + 0.25)], ZELEZO, 0.66, 12, tma=0)
    return d.kvadr((0, 0.25, 1.05), (0.7, 0.55, 0.3), (1, .32, .04), 1.0, 0.05)


@dil('kokon_uruk')
def kokon_uruk():
    """Líheň: blátivý vak ve stěně, uvnitř prosvítá."""
    d = Dil().balvan((0, 1.25, 0), (0.95, 1.55, 0.70), (0.080, 0.050, 0.035), 0.40, 3, 0.30, 1.2, 2, 0)
    d.balvan((0, 1.25, 0.42), (0.52, 0.95, 0.42), (0.55, 0.13, 0.03), 1.0, 2, 0.22, 1.6, 4, 0)
    for i in range(7):
        f = i * 0.9
        d.trubka([((sin(f) * 0.7, 1.25 + cos(f) * 1.2, 0.35), 0.10), ((sin(f) * 0.45, 1.25 + cos(f) * 0.7, 0.78), 0.05), ((sin(f + 0.5) * 0.12, 1.25 + cos(f + 0.5) * 0.3, 0.88), 0.03)], (0.10, 0.055, 0.04), 0.4, 6)
    return d


def dvere(d, z, y, w, h, b, a, svetlo):
    """Vchod do věže: hluboký portál s lomeným obloukem, uvnitř tma a světlo z chodby. Čelo k +z."""
    n = 14
    obl = lambda k: [(sin(-pi / 2 + pi * i / n) * w * k, h * 0.62 * k + cos(-pi / 2 + pi * i / n) ** 0.8 * h * 0.38 * k if 0 < i < n else h * 0.62 * k) for i in range(n + 1)]
    d.deska([(w, 0)] + obl(1)[::-1] + [(-w, 0)], 0.10, (0.012, 0.009, 0.009), 0.3, (0, y, z - 0.35), tma=0)
    d.deska([(w * 0.55, 0)] + obl(0.55)[::-1] + [(-w * 0.55, 0)], 0.05, svetlo, 1.0, (0, y, z - 0.22), tma=0)
    for k, q, o in ((1.08, 0.30, 0.15), (1.32, 0.38, -0.25)):
        P = [((w * k, -0.3, 0), q)] + [((x, yy, 0), q * 0.9) for x, yy in obl(k)[::-1]] + [((-w * k, -0.3, 0), q)]
        d.trubka([((p[0], p[1] + y, z + o), r_) for p, r_ in P], b, a, 9, tma=0)


def orthank_(m=1.0):
    b = (0.040, 0.040, 0.046)
    d = Dil()
    for i in range(4):
        f = i * pi / 2 + pi / 4
        P = [(3.0, 0), (2.7, 4), (2.3, 9), (2.05, 16), (1.95, 24), (2.2, 28), (1.6, 33), (0.7, 38), (0.05, 44)]
        P = [(r * 0.62, y) for r, y in P]
        q = Dil().rotace(P, b, 0.80, 6, tvar=lambda u: 1 + 0.12 * cos(3 * u), uhel=22)
        d.vloz(q, (sin(f) * 2.0, 0, cos(f) * 2.0), 1, f, sklon=(0, 0, 0))
    d.rotace([(2.9, 0), (2.3, 6), (2.0, 27), (2.8, 29), (2.8, 30.5)], b, 0.80, 8, uhel=22)
    for i in range(7):
        y = 3.5 + i * 3.6
        for f in range(4):
            d.kvadr((sin(f * pi / 2) * 2.35 * (1 - i * 0.02), y, cos(f * pi / 2) * 2.35 * (1 - i * 0.02)), (0.24, 1.3, 0.3), (0.95, 0.75, 0.40), 1.0, 0.03, (0, f * pi / 2, 0))
    for i in range(5):
        d.kvadr((0, i * 0.22, 5.6 - i * 0.45), (5.2 - i * 0.3, 0.24, 1.6), s_(b, 1.8), 0.6, 0.05)
    d.kvadr((0, 0, 2.6), (4.4, 6.0, 2.2), s_(b, 1.2), 0.8, 0.2)
    dvere(d, 4.1, 1.1, 1.35, 3.9, s_(b, 2.0), 0.8, (0.95, 0.62, 0.28))
    return d


KNIH['orthank'] = orthank_


# ================= pavouci =================
def pavucina_(d, w, h, r, b=(0.40, 0.41, 0.44)):
    kot = []
    for i in range(11):
        f = i * 2 * pi / 11 + r.uniform(-0.15, 0.15)
        kot.append((sin(f) * w, h + cos(f) * h * 0.98))
    for x, y in kot:
        d.trubka([((0, h, 0), 0.03), ((x * 0.5, (y + h) / 2 - 0.1, 0.12), 0.022), ((x, y, 0), 0.04)], b, 0.25, 4, tma=0)
    for k in (0.18, 0.34, 0.5, 0.66, 0.84):
        P = []
        for i in range(12):
            x, y = kot[i % 11]
            P.append(((x * k, h + (y - h) * k - (0.0), 0.10), 0.018))
            x2, y2 = kot[(i + 1) % 11]
            if i < 11:
                P.append((((x + x2) / 2 * k * 0.88, h + ((y + y2) / 2 - h) * k * 0.88 - 0.05, 0.12), 0.016))
        d.trubka(P, b, 0.25, 3, tma=0)
    return d


@dil('pavucina')
def pavucina():
    return pavucina_(Dil(), 2.6, 2.4, random.Random(2))


@dil('pavuciny_visi')
def pavuciny_visi():
    d, r = Dil(), random.Random(6)

    def fn(u, v):
        return ((u - 0.5) * 5.5, 8.5 - v * (2.2 + 1.6 * abs(sin(u * 7)) + 0.8 * abs(sin(u * 17))), 0.35 * sin(u * 9 + v * 3))
    return d.plocha(lambda u, v: fn(1 - u, v), 22, 5, (0.24, 0.25, 0.27), 0.25, 80, True, sumek=0.9, tma=0)


@dil('kokon_visi')
def kokon_visi():
    d = Dil().trubka([((0, 9, 0), 0.05), ((0.03, 4.2, 0), 0.06)], (0.4, 0.4, 0.42), 0.25, 5)
    d.rotace([(0.08, 1.4), (0.34, 1.8), (0.42, 2.6), (0.38, 3.4), (0.20, 4.0), (0.06, 4.4)], (0.33, 0.33, 0.33), 0.32, 12, tvar=lambda f: 1 + 0.07 * sin(5 * f), spina=lambda P: 0.55 * (np.sin(P[:, 1] * 16 + 3 * np.sin(P[:, 0] * 5)) > 0.4))
    return d.balvan((0.03, 3.75, 0.24), (0.15, 0.19, 0.14), KOST, 0.35, 1, 0.1)


# ================= Minas Morgul =================
@dil('morgul_zed')
def morgul_zed():
    """Zeď s žebry a tesáky, úzká okna mrtvolně svítí."""
    b = KAMEN['morgul']
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 10, -0.7 - 0.6 * v + 0.05 * sin(u * 37) * sin(v * 41)), 7, 9, s_(b, 0.75), 0.42, sumek=0.35)
    for i in range(4):
        x = -2.85 + i * 1.9
        d.trubka([((x, -0.1, 0.35), 0.38), ((x, 3.2, -0.1), 0.27), ((x, 7.0, -0.35), 0.23), ((x, 9.4, 0.25), 0.17), ((x, 10.6, 1.0), 0.02)], b, 0.42, 8, plochy=0.8)
    for i in range(3):
        x = -1.9 + i * 1.9
        d.kvadr((x, 3.8, -1.0), (0.24, 2.3, 0.3), (0.28, 0.85, 0.42), 1.0, 0.03)
        for s in (-1, 1):
            d.trubka([((x + s * 0.30, 3.5, -0.75), 0.09), ((x + s * 0.32, 5.6, -0.8), 0.08), ((x, 6.9, -0.8), 0.04)], b, 0.42, 5)
    return d


@dil('morgul_brana')
def morgul_brana():
    """Brána jako otevřená tlama s řadami zubů."""
    b = KAMEN['morgul']
    d = Dil()
    for s in (-1, 1):
        d.trubka([((s * 5.0, -0.3, -0.6), 1.7), ((s * 5.0, 4.0, -0.4), 1.4), ((s * 4.4, 7.5, 0.2), 1.2), ((s * 2.4, 9.8, 0.6), 1.05), ((0, 10.6, 0.8), 1.0)], b, 0.42, 11, hrb=0.12)
        d.balvan((s * 2.7, 11.0, 0.9), (0.62, 0.42, 0.4), (0.35, 1.0, 0.45), 1.0, 2, 0.05)
        d.trubka([((s * 3.6, 10.4, 0.6), 0.6), ((s * 5.6, 12.6, 0.3), 0.42), ((s * 6.4, 15.2, 0.7), 0.05)], b, 0.42, 8)
    for i in range(9):
        x = -3.2 + i * 0.8
        y = 9.4 - 0.13 * x * x
        d.trubka([((x, y + 0.5, 0.9), 0.27), ((x, y - 0.7, 1.2), 0.18), ((x * 0.97, y - 1.7 - 0.35 * (i % 2), 1.1), 0.02)], KOST, 0.4, 7)
    for s in (-1, 1):
        for i in range(3):
            d.trubka([((s * (3.9 - i * 0.25), -0.1, 1.0 - i * 0.7), 0.24), ((s * (3.7 - i * 0.25), 1.3, 1.1 - i * 0.7), 0.14), ((s * (3.4 - i * 0.2), 2.1, 1.0 - i * 0.7), 0.02)], KOST, 0.4, 7)
    return d


@dil('morgul_vez', 'morgul_vez_mala', h=[1.0, 0.55])
def morgul_vez(h):
    b = KAMEN['morgul']
    d = Dil().rotace([(3.4 * h ** 0.5, -0.3), (2.6 * h ** 0.5, 3 * h), (2.1 * h ** 0.5, 14 * h), (2.7 * h ** 0.5, 16 * h), (2.8 * h ** 0.5, 18.5 * h), (2.2 * h ** 0.5, 18.8 * h), (1.7 * h ** 0.5, 22 * h), (0.05, 30 * h)], b, 0.42, 10, uhel=24)
    for i in range(10):
        f = i * pi / 5
        R = 2.75 * h ** 0.5
        d.trubka([((sin(f) * R, 16.5 * h, cos(f) * R), 0.22 * h + 0.05), ((sin(f) * R * 1.35, 19 * h, cos(f) * R * 1.35), 0.16 * h + 0.03), ((sin(f) * R * 1.25, 21.5 * h, cos(f) * R * 1.25), 0.02)], b, 0.42, 6)
        if i % 2 == 0:
            for k in (5, 9, 13, 17):
                R2 = (2.75 if k == 17 else 2.55 - k * 0.035) * h ** 0.5
                d.kvadr((sin(f) * R2, k * h, cos(f) * R2), (0.26, 1.5 * h, 0.3), (0.28, 0.90, 0.42), 1.0, 0.03, (0, f, 0))
    return d


@dil('chrlic')
def chrlic():
    """Kamenná okřídlená stvůra na podstavci."""
    b = s_(KAMEN['morgul'], 0.9)
    d = Dil().kvadr((0, 0, 0), (1.9, 1.7, 1.9), b, 0.42, 0.14, uzsi=0.86)
    d.balvan((0, 2.5, -0.1), (0.62, 0.95, 0.66), b, 0.42, 2, 0.12, 1, 1, 0)
    d.trubka([((0, 3.0, 0.1), 0.34), ((0, 3.55, 0.45), 0.24), ((0, 3.65, 0.8), 0.27), ((0, 3.45, 1.35), 0.12)], b, 0.42, 9)
    for s in (-1, 1):
        d.trubka([((s * 0.16, 3.8, 0.7), 0.10), ((s * 0.35, 4.2, 0.45), 0.07), ((s * 0.4, 4.55, 0.1), 0.01)], b, 0.42, 6)
        d.balvan((s * 0.15, 3.76, 0.98), (0.06, 0.045, 0.05), (0.35, 1.0, 0.45), 1.0, 1, 0)
        d.trubka([((s * 0.45, 2.7, 0.3), 0.20), ((s * 0.62, 2.1, 0.65), 0.16), ((s * 0.5, 1.72, 0.85), 0.17)], b, 0.42, 7)
        kr = [((s * 0.35, 3.0, -0.3)), ((s * 1.6, 4.9, -0.7)), ((s * 2.5, 3.6, -0.9)), ((s * 2.0, 2.9, -0.8)), ((s * 1.5, 2.2, -0.75)), ((s * 0.9, 2.2, -0.6))]
        P = [A(kr[0])] + [A(p) for p in kr[1:]]
        T = [(0, i, i + 1) for i in range(1, 5)]
        d.pridej(P, T + [t[::-1] for t in T], s_(b, 0.8), 0.42, 70, False)
        d.trubka([(kr[0], 0.14), (kr[1], 0.09), (kr[2], 0.02)], b, 0.42, 6)
    return d


@dil('morgul_most')
def morgul_most():
    """Bílé zábradlí mostu, 6 m podél z, šířka 7 m."""
    b = (0.36, 0.40, 0.37)
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 3.7, -0.4, 0), (0.7, 1.25, 6.1), b, 0.40, 0.1)
        d.kvadr((s * 3.7, 0.85, 0), (0.95, 0.22, 6.1), s_(b, 1.1), 0.40, 0.06)
        for z in (-1.5, 1.5):
            d.trubka([((s * 3.7, 1.0, z), 0.20), ((s * 3.9, 2.0, z), 0.13), ((s * 3.6, 2.9, z), 0.01)], b, 0.40, 6)
        d.trubka([((s * 3.7, -0.4, -3.0), 0.5), ((s * 3.7, -2.4, -1.5), 0.42), ((s * 3.7, -2.9, 0), 0.4), ((s * 3.7, -2.4, 1.5), 0.42), ((s * 3.7, -0.4, 3.0), 0.5)], b, 0.40, 8)
    return d


# ================= Gondor =================
@dil('gondor_zed', 'gondor_zed_cerna', b=[KAMEN['gondor'], (0.075, 0.075, 0.085)])
def gondor_zed(b):
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 7.4, -0.35 - 0.35 * v), 6, 9, b, 0.36, sumek=0.18, spina=lambda P: 0.35 * ((P[:, 1] % 1.23) < 0.09))
    d.kvadr((0, 0, -0.1), (6.1, 0.8, 0.8), s_(b, 0.9), 0.38, 0.10)
    d.kvadr((0, 7.0, -0.35), (6.1, 0.5, 1.2), s_(b, 1.05), 0.36, 0.1)
    for i in range(4):
        x = -2.3 + i * 1.53
        d.kvadr((x, 7.45, -0.1), (0.85, 1.15, 0.6), b, 0.36, 0.07)
        d.kvadr((x + 0.76, 6.55, 0.02), (0.30, 0.5, 0.5), s_(b, 0.95), 0.36, 0.06)
    for x in (-3.0, 3.0):
        d.kvadr((x, 0, 0.0), (0.7, 7.1, 0.75), s_(b, 1.03), 0.36, 0.1, uzsi=0.9)
    d.kvadr((0, 3.6, -0.5), (0.22, 1.3, 0.2), (0.015, 0.014, 0.014), 0.2, 0.02)
    return d


@dil('gondor_dum0', 'gondor_dum1', 'gondor_dum_hori', q=[(6.1, 5.0, 2.0), (6.1, 6.6, 2.4), (6.1, 5.4, 0.4)], ohen=[0, 0, 1])
def gondor_dum(q, ohen):
    """Průčelí domu 6 m se střechou."""
    w, h, st = q
    b = s_(KAMEN['gondor'], 0.82 if not ohen else 0.35)
    d = Dil().plocha(lambda u, v: ((u - 0.5) * w, v * h, 0.02 * sin(u * 30)), 6, 6, b, 0.36, sumek=0.25)
    d.kvadr((0, 0, 0.05), (w, 0.6, 0.45), s_(b, 0.85), 0.38, 0.06)
    d.kvadr((0, h - 0.25, 0.15), (w + 0.1, 0.35, 0.7), s_(b, 1.1), 0.36, 0.06)
    okno = (1.0, 0.55, 0.18) if not ohen else (1.0, 0.30, 0.04)
    d.kvadr((-1.6, 0.0, 0.0), (1.35, 2.6, 0.22), DREVO2, 0.46, 0.04)
    d.rotace([(0.80, -0.16), (0.80, 0.16)], s_(b, 1.1), 0.36, 16, (-1.6, 2.55, 0.05), sklon=(pi / 2, 0, 0))
    for x, y in ((0.8, 1.5), (2.2, 1.5), (-1.6, h - 1.75), (0.8, h - 1.75), (2.2, h - 1.75)):
        d.kvadr((x, y, 0.0), (0.62, 1.05, 0.12), okno, 1.0, 0.03)
        d.kvadr((x, y - 0.16, 0.1), (0.95, 0.16, 0.32), s_(b, 1.1), 0.36, 0.03)
        d.kvadr((x, y, 0.06), (0.07, 1.05, 0.08), DREVO2, 0.46, 0.01)
        for s in (-1, 1):
            d.kvadr((x + s * 0.40, y, 0.08), (0.14, 1.12, 0.2), s_(b, 1.1), 0.36, 0.03)
    if st > 1:
        d.plocha(lambda u, v: ((u - 0.5) * (w + 0.3), h + v * st, 0.6 - v * 3.2), 12, 5, (0.095, 0.105, 0.125), 0.42, spina=lambda P: 0.5 * ((P[:, 1] * 2.2 % 1) < 0.25))
    else:
        for i in range(5):
            d.trubka([((-2.6 + i * 1.3, h - 0.3, -0.4), 0.13), ((-2.5 + i * 1.3, h + 1.4 + 0.5 * sin(i * 2), -1.2), 0.10), ((-2.4 + i * 1.3, h + 2.2, -1.9), 0.03)], (0.022, 0.017, 0.014), 0.48, 6)
    return d


@dil('gondor_vez')
def gondor_vez():
    b = KAMEN['gondor']
    d = Dil().rotace([(2.6, -0.3), (2.3, 1.0), (2.1, 10.5), (2.6, 11.4), (2.6, 12.2)], b, 0.36, 16, uhel=30, spina=lambda P: 0.3 * ((P[:, 1] % 1.3) < 0.12))
    for i in range(8):
        f = i * pi / 4
        d.kvadr((sin(f) * 2.4, 12.1, cos(f) * 2.4), (0.95, 1.1, 0.5), b, 0.36, 0.07, (0, f, 0))
        if i % 2 == 0:
            d.kvadr((sin(f) * 2.12, 6.5, cos(f) * 2.12), (0.3, 1.5, 0.3), (1.0, 0.6, 0.25), 1.0, 0.03, (0, f, 0))
    return d.rotace([(1.7, 12.0), (1.5, 13.4), (0.05, 17.5)], (0.105, 0.115, 0.14), 0.42, 12, uhel=30, tma=0)


@dil('gondor_oblouk')
def gondor_oblouk():
    """Průchod hradbou, světlost 6 m."""
    b = KAMEN['gondor']
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 4.4, 0, 0), (2.6, 7.4, 3.4), b, 0.36, 0.2)
        d.kvadr((s * 4.4, 7.3, 0), (3.1, 0.6, 3.9), s_(b, 1.06), 0.36, 0.12)
        d.rotace([(1.25, 7.8), (1.1, 10.6), (1.35, 11.0), (1.35, 11.5), (0.05, 14)], b, 0.36, 12, (s * 4.4, 0, 0), uhel=30)
        d.kvadr((s * 3.15, 0, 0), (0.5, 4.9, 2.6), s_(b, 1.08), 0.36, 0.08)
    P = [((sin(-pi / 2 + i * pi / 10) * 3.2, 4.4 + cos(-pi / 2 + i * pi / 10) * 2.6, 0), 0.55) for i in range(11)]
    d.trubka(P, s_(b, 1.08), 0.36, 6, uhel=40, plochy=2.2)
    d.kvadr((0, 7.0, 0), (6.6, 2.0, 2.6), b, 0.36, 0.12)
    return d.kvadr((0, 7.4, 1.3), (1.3, 1.3, 0.12), (0.45, 0.45, 0.50), 0.8, 0.05, tma=0)


@dil('prapor_gondor', 'prapor_mordor', 'prapor_harad', 'prapor_pas', b=[(0.030, 0.034, 0.055), (0.030, 0.012, 0.010), (0.30, 0.03, 0.02), (0.035, 0.032, 0.030)], z=[(0.72, 0.72, 0.76), (0.75, 0.08, 0.02), (0.75, 0.50, 0.10), (0.65, 0.63, 0.58)], zn=['strom', 'oko', 'had', 'ruka'])
def prapor(b, z, zn):
    d = Dil().trubka([((0, -0.1, 0), 0.075), ((0, 6.3, 0), 0.05)], DREVO2, 0.46, 7).rotace([(0.05, 6.2), (0.12, 6.4), (0.01, 6.9)], ZELEZO, 0.7, 6, tma=0)
    d.trubka([((-0.1, 5.9, 0), 0.04), ((1.7, 5.9, 0.05), 0.035)], DREVO2, 0.46, 5)
    vl = lambda u, v: 0.16 * sin(u * 5 + v * 6) * (0.3 + v)
    d.plocha(lambda u, v: (1.65 - u * 1.55, 5.85 - v * (3.4 + 0.35 * abs(sin(u * 8))), vl(u, v)), 9, 9, lambda p: b, 0.25, 80, True, sumek=0.2, tma=0)
    # znak: tahy [(x, y, šířka), …] položené na látku z obou stran
    for tah in ZNAKY[zn]:
        if len(tah) == 1:  # tečka
            x, y, w = tah[0]
            tah = [(x, y - w, w * 0.3), (x, y, w), (x, y + w, w * 0.3)]
        Q = A(tah, float)
        P, T = [], []
        for i, (x, y, w) in enumerate(Q):
            s = Q[min(i + 1, len(Q) - 1), :2] - Q[max(i - 1, 0), :2]
            s = A([-s[1], s[0]]) / (np.linalg.norm(s) or 1) * w
            for k in (1, -1):
                X, Y = 0.86 + x + s[0] * k, 4.45 + y + s[1] * k
                P.append((X, Y, vl((1.65 - X) / 1.55, (5.85 - Y) / 3.6)))
        for i in range(len(Q) - 1):
            T += [(2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2)]
        for k in (1, -1):
            d.pridej(A(P) + A([0, 0, 0.035 * k]), T + [t[::-1] for t in T], z, 0.25, 80, False, sumek=0.1, tma=0)
    return d


def _vetve():
    L = [[(0, -1.0, 0.10), (0.01, -0.5, 0.055), (0, 0.1, 0.045), (0, 0.55, 0.015)], [(-0.28, -1.05, 0.02), (0, -0.92, 0.05), (0.28, -1.05, 0.02)]]
    for s in (-1, 1):
        L += [[(0, -0.45, 0.04), (s * 0.26, -0.18, 0.03), (s * 0.44, 0.12, 0.012)], [(0, -0.15, 0.035), (s * 0.18, 0.14, 0.025), (s * 0.30, 0.48, 0.010)], [(s * 0.26, -0.18, 0.025), (s * 0.50, -0.20, 0.010)], [(0, 0.15, 0.03), (s * 0.10, 0.40, 0.018), (s * 0.12, 0.62, 0.008)]]
        L += [[(s * x, y, 0.055)] for x, y in ((0.48, 0.18), (0.33, 0.54), (0.56, -0.18), (0.20, 0.30), (0.38, -0.02))]
    return L + [[(sin(f) * 0.62, 0.42 + cos(f) * 0.52, 0.045)] for f in (-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35)]


_oko = lambda s: [(x, s * 0.30 * max(0, 1 - (x / 0.62) ** 2), 0.045) for x in (-0.62, -0.45, -0.25, 0, 0.25, 0.45, 0.62)]
ZNAKY = dict(
    strom=_vetve(),
    oko=[_oko(1), _oko(-1), [(0, -0.26, 0.02), (0, 0, 0.085), (0, 0.26, 0.02)]] + [[(sin(f) * 0.50, cos(f) * 0.42, 0.05), (sin(f) * 0.62, cos(f) * 0.78, 0.008)] for f in (-0.9, -0.45, 0, 0.45, 0.9, 2.3, 2.75, 3.14, 3.55, 4.0)],
    had=[[(0.42 * sin(t * 2.1), -0.95 + t * 0.42, 0.075 - 0.012 * abs(t - 2.5)) for t in [i * 0.35 for i in range(13)]], [(0.0, 0.80, 0.05), (-0.16, 0.92, 0.11), (-0.36, 0.86, 0.03)]],
    ruka=[[(0, -0.62, 0.20), (0, -0.30, 0.26), (0, -0.02, 0.24)]] + [[(x, -0.08, 0.055), (x * 1.25, 0.32 + h, 0.052), (x * 1.4, 0.48 + h, 0.02)] for x, h in ((-0.18, 0.0), (-0.06, 0.13), (0.07, 0.10), (0.19, -0.06))] + [[(0.20, -0.42, 0.06), (0.42, -0.14, 0.055), (0.52, 0.04, 0.02)]])


# ---- život ve městě: stánek, vůz, studna, zátaras, pobořená zeď ----
@dil('stanek0', 'stanek1', 'stanek_spaleny', b=[((0.34, 0.06, 0.045), (0.46, 0.42, 0.34)), ((0.05, 0.10, 0.20), (0.46, 0.42, 0.34)), ((0.035, 0.030, 0.028), (0.07, 0.06, 0.055))], celek=[1, 1, 0])
def stanek(b, celek):
    d, r = Dil(), random.Random(5)
    for x, z, h in ((-1.6, 1.0, 2.5), (1.6, 1.0, 2.5), (-1.6, -1.0, 3.1), (1.6, -1.0, 3.1 if celek else 1.7)):
        d.trubka([((x, -0.1, z), 0.085), ((x + r.uniform(-0.05, 0.05), h, z), 0.065)], DREVO, 0.46, 6)
    d.kvadr((0, 0.95, 0.75), (3.4, 0.10, 1.1), s_(DREVO, 1.2), 0.46, 0.03).kvadr((0, 0.15, 0.75), (3.1, 0.8, 0.10), DREVO2, 0.46, 0.02)
    d.plocha(lambda u, v: (-1.95 + 3.9 * u, 3.25 - v * 0.95 - 0.22 * sin(v * pi) * (0.6 + 0.4 * sin(u * 13)) - (0 if celek else 1.4 * max(0, u - 0.55)), -1.2 + 2.9 * v), 16, 6, lambda p: b[int((p[0] + 1.95) / 0.488) % 2], 0.3, 70, True, sumek=0.25, tma=0)
    if celek:
        for i in range(16):
            d.balvan((r.uniform(-1.5, 1.5), 1.14, r.uniform(0.4, 1.1)), (0.13, 0.12, 0.13), r.choice(((0.35, 0.05, 0.02), (0.38, 0.20, 0.03), (0.10, 0.16, 0.03), (0.30, 0.20, 0.10))), 0.35, 1, 0.1, 1, i, 0, tma=0)
        d.rotace([(0.30, 0), (0.42, 0.3), (0.40, 0.55), (0.33, 0.5)], (0.20, 0.13, 0.06), 0.45, 12, s=(1.0, 0, 1.75))
    return d


def _kolo(d, x, y, z, R, sklon=0.0):
    K = [(x, y + sin(i * pi / 8) * R, z + cos(i * pi / 8) * R) for i in range(17)]
    d.trubka([(k, 0.075) for k in K], DREVO2, 0.46, 6)
    for i in range(4):
        f = i * pi / 4
        d.trubka([((x, y + sin(f) * R, z + cos(f) * R), 0.04), ((x, y - sin(f) * R, z - cos(f) * R), 0.04)], DREVO, 0.46, 5)
    return d.balvan((x, y, z), (0.14, 0.13, 0.13), ZELEZO, 0.6, 1, 0, 1, 1, 0)


@dil('vuz', 'vuz_rozbity', cely=[1, 0])
def vuz(cely):
    d = Dil()
    for i in range(5):
        d.kvadr((-0.72 + i * 0.36, 0.95, 0), (0.34, 0.08, 3.0), s_(DREVO, 0.9 + 0.1 * (i % 3)), 0.46, 0.02)
    for s in (-1, 1):
        for y in (1.12, 1.42):
            d.kvadr((s * 0.92, y, 0), (0.07, 0.22, 3.05), s_(DREVO, 1.1), 0.46, 0.02)
        _kolo(d, s * 1.10, 0.72, 0.55, 0.72) if cely or s < 0 else d.trubka([((1.6 + sin(i * 0.4) * 0.7, 0.08, 1.4 + cos(i * 0.4) * 0.7), 0.075) for i in range(12)], DREVO2, 0.46, 6)
        d.trubka([((s * 0.55, 0.95, 1.4), 0.07), ((s * 0.5, 0.55, 2.9), 0.055), ((s * 0.42, 0.12, 4.1), 0.05)], DREVO2, 0.46, 6)
    for i, (x, z) in enumerate(((-0.4, -0.8), (0.4, -0.5), (0, 0.3), (-0.3, 0.9))):
        d.balvan((x, 1.32, z), (0.42, 0.32, 0.46), (0.22, 0.17, 0.10), 0.40, 2, 0.2, 1.2, i, 0.1)
    return d


@dil('studna')
def studna():
    b = KAMEN['gondor']
    d = Dil().rotace([(1.25, 0), (1.22, 0.85), (1.32, 0.9), (1.30, 1.05), (0.95, 1.05), (0.92, 0.5)], b, 0.38, 18, uhel=30)
    d.rotace([(0.93, 0.55), (0.1, 0.56)], (0.02, 0.04, 0.05), 0.66, 16, tma=0)
    for s in (-1, 1):
        d.trubka([((s * 1.12, 0.9, 0), 0.10), ((s * 1.12, 2.9, 0), 0.08)], DREVO, 0.46, 7)
        d.deska([(-1.55, 0), (1.55, 0), (1.55, 1.25), (-1.55, 1.25)], 0.05, s_(DREVO, 0.8), 0.46, s=(0, 2.65, s * 0.95), toc=(-s * 0.75, 0, 0))
    d.trubka([((-1.2, 2.35, 0), 0.10), ((1.2, 2.35, 0), 0.10)], DREVO2, 0.46, 8).trubka([((0, 2.35, 0.1), 0.02), ((0, 1.5, 0.1), 0.02)], (0.2, 0.16, 0.1), 0.4, 5)
    return d.rotace([(0.16, 1.15), (0.22, 1.5), (0.20, 1.48)], DREVO, 0.46, 10, s=(0, 0, 0.1))


@dil('zataras')
def zataras():
    # Narychlo naházené trámy, sudy a štíty.
    d, r = Dil(), random.Random(8)
    for i in range(9):
        x = -2.4 + i * 0.6
        d.trubka([((x, -0.1, r.uniform(-0.5, 0.2)), 0.11), ((x + r.uniform(-0.7, 0.7), r.uniform(1.4, 2.3), r.uniform(0.3, 1.1)), 0.08)], DREVO if i % 2 else DREVO2, 0.46, 7, hrb=0.15)
    d.trubka([((-2.9, 0.8, 0.35), 0.13), ((2.9, 1.1, 0.35), 0.10)], DREVO, 0.46, 7, hrb=0.15)
    for x, q in ((-1.3, 1), (1.5, -1)):
        d.rotace([(0.42, 0), (0.50, 0.55), (0.42, 1.1)], DREVO, 0.46, 12, s=(x, 0, -0.75), sklon=(0, 0, 0.06 * q))
    for x, y in ((-0.3, 0.75), (0.9, 0.55), (-2.0, 0.6)):
        d.rotace([(0.62, 0), (0.45, 0.10), (0.12, 0.17), (0.01, 0.24)], (0.30, 0.30, 0.33), 0.72, 16, s=(x, y, 0.95), sklon=(1.35, 0, 0), tma=0)
    return d


@dil('trosky_gondor', 'trosky_pas', 'trosky_mordor', b=[KAMEN['gondor'], KAMEN['pas'], KAMEN['mordor']])
def trosky(b):
    # Pobořený kout domu: zubatá zeď s oknem a hromada kamene.
    d, r = Dil(), random.Random(11)
    for i in range(7):
        for j in range(int(6 - abs(i - 1.5) * 1.1 + r.uniform(0, 1.2))):
            if i == 3 and j in (1, 2):
                continue
            d.kvadr((-2.7 + i * 0.86 + (j % 2) * 0.2, j * 0.62 - 0.05, r.uniform(-0.05, 0.05)), (0.84, 0.60, 0.72), s_(b, r.uniform(0.82, 1.1)), 0.38, 0.06, toc=(0, r.uniform(-0.05, 0.05), r.uniform(-0.03, 0.03)))
    for i in range(4):
        for j in range(int(4 - i + r.uniform(0, 1))):
            d.kvadr((-2.75, j * 0.62 - 0.05, 0.85 + i * 0.86), (0.72, 0.60, 0.84), s_(b, r.uniform(0.82, 1.1)), 0.38, 0.06)
    for i in range(16):
        f, l, q = r.uniform(0, 6.3), r.uniform(0, 2.4), r.uniform(0.18, 0.5)
        d.kvadr((0.6 + sin(f) * l, max(-0.05, 0.55 - l * 0.3), 1.5 + cos(f) * l * 0.7), (q * 1.5, q, q), s_(b, r.uniform(0.8, 1.1)), 0.38, 0.05, toc=(r.uniform(-0.5, 0.5), f, r.uniform(-0.5, 0.5)))
    for x in (0.4, 1.3):
        d.trubka([((x, 0.2, 0.5), 0.14), ((x + 1.2, 2.2, 1.6), 0.11)], (0.03, 0.025, 0.022), 0.46, 6, hrb=0.3)
    return d


@dil('strom_bily')
def strom_bily():
    """Bílý strom na nádvoří Citadely."""
    b = (0.55, 0.53, 0.49)
    d, r, L = Dil(), random.Random(14), []
    B = kmen(d, 5.0, 0.50, b, 7, r, 0.7, 10)
    for i in range(6):
        f = i * 1.05
        vetev(d, r, B[3 + i % 4][0], (sin(f), 0.6, cos(f)), r.uniform(2.4, 3.6), 0.22, b, 1, L, 5)
    for i, (p, l) in enumerate(L[:16]):
        for j in range(3):
            d.balvan(p + A([r.uniform(-0.4, 0.4), r.uniform(-0.2, 0.3), r.uniform(-0.4, 0.4)]), (0.14, 0.12, 0.14), (0.70, 0.68, 0.66), 0.2, 1, 0.4, 3, i, tma=0)
    return d


@dil('fontana')
def fontana():
    b = KAMEN['gondor']
    d = Dil().rotace([(3.2, 0), (3.2, 0.7), (2.9, 0.75), (2.8, 0.45)], b, 0.36, 24, uhel=30)
    d.rotace([(2.8, 0.5), (0.1, 0.55)], (0.10, 0.17, 0.22), 0.66, 24, tma=0)
    d.rotace([(0.5, 0.4), (0.25, 0.9), (0.22, 1.7), (1.0, 2.1), (1.05, 2.25), (0.9, 2.2), (0.2, 2.1), (0.12, 2.9), (0.02, 3.1)], b, 0.36, 14)
    return d


@dil('gondor_socha')
def gondor_socha():
    """Král s mečem opřeným o zem."""
    b = s_(KAMEN['gondor'], 0.92)
    d = Dil().kvadr((0, 0, 0), (2.4, 1.6, 2.4), b, 0.36, 0.14).kvadr((0, 1.55, 0), (2.7, 0.3, 2.7), s_(b, 1.06), 0.36, 0.08)
    d.rotace([(0.92, 1.8), (0.80, 3.0), (0.62, 4.2), (0.66, 5.0), (0.70, 5.5), (0.50, 5.85), (0.16, 6.1)], b, 0.34, 24, tvar=lambda f: (1 + 0.06 * sin(10 * f)) * (1 - 0.15 * abs(cos(f))), uhel=60)
    d.balvan((0, 6.45, 0.05), (0.27, 0.34, 0.30), b, 0.32, 2, 0.04, 1, 1, 0)
    for i in range(7):
        f = i * 0.9
        d.kvadr((sin(f) * 0.27, 6.6, cos(f) * 0.27 + 0.02), (0.13, 0.36, 0.06), b, 0.34, 0.02, (0, f, 0), 0.3)
    for s in (-1, 1):
        d.trubka([((s * 0.66, 5.45, 0), 0.23), ((s * 0.82, 4.6, 0.25), 0.19), ((s * 0.35, 4.2, 0.80), 0.15), ((s * 0.08, 4.3, 0.95), 0.14)], b, 0.34, 9)
    d.deska([(-0.13, 0.25), (0, 0.0), (0.13, 0.25), (0.15, 2.4), (-0.15, 2.4)], 0.05, s_(b, 1.1), 0.36, (0, 1.8, 1.0)).kvadr((0, 4.15, 1.0), (0.85, 0.13, 0.14), b, 0.34, 0.04)
    return d


@dil('trebuchet')
def trebuchet():
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 1.2, 0, 0), (0.35, 0.35, 5.6), DREVO2, 0.48, 0.05)
        for z in (-1.7, 1.7):
            d.trubka([((s * 1.2, 0.2, z), 0.17), ((s * 0.75, 4.4, 0), 0.14)], DREVO, 0.48, 7)
        d.rotace([(0.55, -0.12), (0.58, 0), (0.55, 0.12)], DREVO2, 0.48, 14, (s * 1.55, 0.55, 2.1), sklon=(0, 0, pi / 2))
        d.rotace([(0.55, -0.12), (0.58, 0), (0.55, 0.12)], DREVO2, 0.48, 14, (s * 1.55, 0.55, -2.1), sklon=(0, 0, pi / 2))
    d.trubka([((0, 2.9, -2.3), 0.25), ((0, 4.4, 0), 0.22), ((0, 8.6, 5.0), 0.11)], DREVO, 0.48, 8)
    d.kvadr((0, 1.4, -2.5), (1.5, 1.6, 1.4), ZELEZO, 0.62, 0.12)
    return d


# ================= Mordor =================
@dil('mordor_zed')
def mordor_zed():
    b = KAMEN['mordor']
    d = Dil()
    d.plocha(lambda u, v: ((u - 0.5) * 6.1, v * 11, -0.6 - 1.2 * v + 0.12 * sin(u * 19) * sin(v * 23)), 8, 9, b, 0.46, sumek=0.35)
    for i in range(3):
        x = -2.05 + i * 2.05
        d.trubka([((x, -0.2, 0.3), 0.55), ((x, 4.0, -0.2), 0.42), ((x, 8.6, -0.7), 0.34), ((x, 11.4, 0.1), 0.2), ((x, 13.2, 1.0), 0.02)], s_(b, 1.25), 0.46, 6, uhel=30)
        d.kvadr((x + 1.02, 4.4, -0.85), (0.26, 1.9, 0.25), (1.0, 0.25, 0.03), 1.0, 0.03)
    for y in (2.8, 7.4):
        d.kvadr((0, y, -0.6), (6.1, 0.42, 0.7), ZELEZO, 0.62, 0.06)
    return d


@dil('ostny')
def ostny():
    d, r = Dil(), random.Random(3)
    for i in range(7):
        x = -2.1 + i * 0.7
        d.trubka([((x, -0.1, -0.5), 0.12), ((x + r.uniform(-0.1, 0.1), 1.0, 0.35), 0.10), ((x, 2.0, 1.2), 0.01)], s_(DREVO2, 0.8), 0.48, 6)
        d.trubka([((x + 0.3, -0.1, 0.7), 0.09), ((x + 0.3, 1.5, -0.6), 0.01)], ZELEZO, 0.62, 5)
    return d.trubka([((-2.6, 0.55, 0.05), 0.12), ((2.6, 0.6, 0.05), 0.12)], DREVO2, 0.48, 6)


@dil('cerna_brana')
def cerna_brana():
    b = KAMEN['mordor']
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 6.0, 0, 0), (4.0, 13, 4.4), b, 0.46, 0.4, uzsi=0.75)
        for i in range(3):
            d.rotace([(0.55, 0), (0.36, 1.6), (0.01, 4.4)], b, 0.46, 5, (s * (5.0 + i * 1.0), 12.8, 0.6 * (i % 2)), uhel=20)
        for i in range(4):
            d.kvadr((s * 6.0, 1.5 + i * 2.8, 2.0 - i * 0.12), (3.7 - i * 0.2, 0.5, 0.5), ZELEZO, 0.62, 0.08)
        d.kvadr((s * 6, 8.7, 1.75), (0.5, 1.8, 0.3), (1.0, 0.25, 0.03), 1.0, 0.04)
        d.deska([(0, 0), (2.4, 0), (2.4, 8.8), (0, 8.0)], 0.22, ZELEZO, 0.62, (s * 4.0, 0, 0.4), (0, 0 if s < 0 else pi, 0)) if False else None
    d.kvadr((0, 9.4, 0), (9.0, 1.5, 2.6), s_(b, 1.2), 0.46, 0.2)
    for i in range(9):
        d.trubka([((-4 + i * 1.0, 9.6, 0.9), 0.17), ((-4 + i * 1.0, 8.2, 1.1), 0.01)], ZELEZO, 0.62, 5)
        d.trubka([((-4 + i * 1.0, 10.7, 0), 0.16), ((-4 + i * 1.0, 12.4, 0), 0.01)], ZELEZO, 0.62, 5)
    return d


@dil('klec')
def klec():
    d = Dil()
    for i in range(10):
        f = i * pi / 5
        d.trubka([((sin(f) * 0.6, 2.2, cos(f) * 0.6), 0.03), ((sin(f) * 0.72, 3.2, cos(f) * 0.72), 0.03), ((sin(f) * 0.5, 4.3, cos(f) * 0.5), 0.03), ((0, 4.7, 0), 0.03)], ZELEZO, 0.64, 4)
    for y, r in ((2.15, 0.62), (3.2, 0.74), (4.2, 0.54)):
        d.rotace([(r, y), (r + 0.04, y + 0.05), (r, y + 0.1)], ZELEZO, 0.64, 12)
    d.trubka([((0, 4.7, 0), 0.04), ((0, 5.9, 0), 0.04)], ZELEZO, 0.64, 5)
    d.trubka([((1.7, -0.1, 0), 0.16), ((1.5, 5.4, 0), 0.13), ((0.9, 6.0, 0), 0.12), ((-0.2, 5.95, 0), 0.08)], DREVO2, 0.48, 7)
    lebka(d, (0.1, 2.5, 0.1), 0.18, 0.6)
    return d


@dil('lavova_puklina')
def puklina():
    d, r = Dil(), random.Random(9)
    for i in range(10):
        s = 1 if i % 2 else -1
        d.balvan((s * r.uniform(0.6, 1.0), 0.05, -2.6 + i * 0.58), (0.55, 0.38, 0.5), SKALA['mordor'], 0.46, 1, 0.45, 1, i)
    return d.plocha(lambda u, v: ((u - 0.5) * 1.5 + 0.25 * sin(v * 9), 0.05 + 0.05 * sin(u * 9) * sin(v * 13), (0.5 - v) * 5.6), 5, 14, lambda p: (1.0, 0.05 + 0.10 * abs(sin(p[2] * 3 + p[0] * 4)), 0.03), 1.0)


# ================= dálky =================
@dil('hora_osudu')
def hora_osudu():
    def fn(u, v):
        f = u * 2 * pi
        r = 30 * (1 - v) ** 1.35 + 2.6
        p = A([[sin(f) * 3, v * 4, cos(f) * 3]])
        r *= 1 + 0.16 * fbm(p, 1.1, 3, 2)[0]
        return (sin(f) * r, 27 * v + 1.2 * fbm(p, 1.7, 2, 5)[0], cos(f) * r)
    zila = lambda p: (1.0, 0.24, 0.02) if abs(sum3(A([[math.atan2(p[0], p[2]) * 2.2, p[1] * 0.07, 1.0]]), 1.6)[0]) < 0.035 + 0.05 * p[1] / 27 and p[1] > 4 else s_(SKALA['mordor'], 0.9)
    return Dil().plocha(fn, 60, 26, zila, lambda p: 1.0 if zila(p)[0] == 1.0 else 0.4, 60, sumek=0.3)


@dil('baraddur')
def baraddur():
    b = (0.030, 0.026, 0.030)
    d = Dil()
    d.rotace([(9, 0), (7.5, 5), (6.2, 14), (5.0, 26), (3.6, 40), (3.0, 50), (3.8, 53), (3.4, 56)], b, 0.6, 8, uhel=22, tvar=lambda f: 1 + 0.12 * cos(4 * f))
    for i in range(26):
        f, y = i * 2.4, 4 + i * 1.95
        R = 8.2 - y * 0.105
        d.rotace([(1.5 - y * 0.012, 0), (1.1 - y * 0.01, 5), (0.02, 11)], b, 0.6, 5, (sin(f) * R, y, cos(f) * R), None, i, 20)
        d.kvadr((sin(f + 0.5) * R * 0.98, y, cos(f + 0.5) * R * 0.98), (0.45, 1.6, 0.6), (1.0, 0.3, 0.04), 1.0, 0.05, (0, f + 0.5, 0))
    for s in (-1, 1):  # dva hroty, mezi nimi Oko
        d.trubka([((s * 2.4, 54, 0), 1.5), ((s * 4.3, 60, 0), 1.1), ((s * 4.0, 66, 0), 0.6), ((s * 2.6, 70, 0), 0.05)], b, 0.6, 7)
    d.balvan((0, 61.5, 0), (3.0, 2.2, 0.8), (1.0, 0.42, 0.05), 1.0, 2, 0.12, 2)
    d.balvan((0, 61.5, 0.55), (0.42, 1.9, 0.5), (0.03, 0.0, 0.0), 0.2, 1, 0)
    return d


@dil('hory', 'hory_snih', 'hory_mordor', b=[(0.11, 0.115, 0.13), (0.30, 0.33, 0.38), (0.055, 0.042, 0.042)], sn=[1, 1, 0])
def hory(b, sn):
    """Pás hor v dálce, 90 m široký."""
    def fn(u, v):
        x = (u - 0.5) * 96
        p = A([[x * 0.055, 0, 1.7]])
        h = 17 + 24 * abs(fbm(p, 1.0, 3, 3)[0]) + 3.5 * fbm(p, 2.4, 2, 1)[0]
        q = A([[x * 0.12, v * 3, 2.0]])
        return (x, h * v * sin(pi * min(1, max(0, u))) ** 0.5 - 2, -14 * v + 4.5 * fbm(q, 1.0, 3, 6)[0] - 6 * abs(2 * u - 1) ** 3)
    return Dil().plocha(fn, 72, 16, (lambda p: SNIH if sn and p[1] > 14 + 4 * sum3(A([p]), 0.2)[0] else b), 0.4, 85, sumek=0.3, tma=0)


@dil('tirith_dalka')
def tirith_dalka():
    """Bílé město v sedmi patrech s Ecthelionovou věží, z dálky."""
    b = KAMEN['gondor']
    d = Dil()
    for i in range(7):
        R, y = 34 - i * 4.4, i * 6.2
        c = (0.075, 0.075, 0.085) if i == 0 else b
        d.rotace([(R + 0.4, y), (R, y + 5.4), (R + 0.3, y + 5.8), (R + 0.3, y + 6.4), (R - 1, y + 6.4)], c, 0.36, 40, tvar=lambda f: 1 - 0.10 * abs(sin(f)), uhel=30)
        r = random.Random(i)
        if i < 6:
            for k in range(20):
                f = -1.5 + 3.0 * (k + r.random() * 0.6) / 20
                h = r.uniform(1.8, 4.2)
                d.kvadr((sin(f) * (R - 2.6) * (1 - 0.1 * abs(sin(f))), y + 6.2, cos(f) * (R - 2.6)), (r.uniform(1.6, 2.6), h, 2), s_(b, r.uniform(0.75, 1)), 0.36, 0.1, (0, f, 0))
                if k % 3 == 0:
                    d.kvadr((sin(f) * (R - 1.5) * (1 - 0.1 * abs(sin(f))), y + 7, cos(f) * (R - 1.5)), (0.4, 0.8, 0.3), (1.0, 0.6, 0.25), 1.0, 0.05, (0, f, 0))
    d.deska([(0, 0), (3.2, 0), (2.4, 42), (0, 45)], 1.6, b, 0.36, (0, 0, 33), (0, -pi / 2, 0)) if False else None
    d.rotace([(2.6, 43), (2.1, 47), (1.8, 60), (2.4, 62), (2.3, 64), (0.05, 76)], b, 0.36, 12, uhel=30)
    return d


@dil('morgul_dalka')
def morgul_dalka():
    d = Dil()
    for i, (x, z, h) in enumerate(((0, 0, 1.5), (-7, 2, 0.9), (7, 1, 1.0), (-13, 4, 0.7), (13, 4, 0.75))):
        d.vloz(morgul_vez(1.0), (x, 0, z), (h, h, h))
    return d


# ================= věci, které se dají rozbít (formát nepřátel) =================
def vrata():
    """Kovaná dřevěná vrata 6,2 m široká."""
    d = Dil()
    for s in (-1, 1):
        for i in range(5):
            d.kvadr((s * (0.32 + i * 0.62), 0, 0), (0.60, 5.3 - 0.13 * i * i * 0.5, 0.30), s_(DREVO, 0.8 + 0.12 * (i % 3)), 0.48, 0.05)
        for y in (0.7, 2.5, 4.2):
            d.kvadr((s * 1.55, y, 0), (3.05, 0.34, 0.46), ZELEZO, 0.66, 0.05)
            for i in range(5):
                d.balvan((s * (0.35 + i * 0.6), y + 0.17, 0.26), (0.09, 0.09, 0.09), (0.12, 0.115, 0.115), 0.74, 0, 0)
                d.balvan((s * (0.35 + i * 0.6), y + 0.17, -0.26), (0.09, 0.09, 0.09), (0.12, 0.115, 0.115), 0.74, 0, 0)
        d.trubka([((s * 0.3, 1.9, 0.42), 0.06), ((s * 0.55, 1.65, 0.46), 0.06), ((s * 0.3, 1.45, 0.42), 0.06)], ZELEZO, 0.7, 6)
    return d


def sit():
    d = pavucina_(Dil(), 2.9, 2.5, random.Random(8), (0.46, 0.47, 0.50))
    return pavucina_(d, 2.4, 2.1, random.Random(18), (0.38, 0.39, 0.42))


def kokon():
    d, r = Dil(), random.Random(4)
    for i in range(9):
        f, l = i * 2.4, 0.18 * i ** 0.6
        k = r.uniform(0.28, 0.46)
        d.balvan((sin(f) * l, k * 0.8 + 0.25 * (i < 3), cos(f) * l), (k, k * 1.15, k), (0.42, 0.40, 0.33), 0.35, 2, 0.08, 1.5, i, 0)
    for i in range(6):
        f = i * 1.05
        d.trubka([((sin(f) * 1.25, 0, cos(f) * 1.25), 0.04), ((sin(f) * 0.6, 0.6, cos(f) * 0.6), 0.03), ((0, 1.25, 0), 0.03)], (0.5, 0.5, 0.52), 0.25, 4)
    return d
def truhla_poklad():
    """Truhla, která se dá otevřít: víko je samostatná část s pantem vzadu (dilna.uloz_vec), uvnitř zlato."""
    ZEL = (0.20, 0.17, 0.15)
    d = Dil().kvadr((0, 0.08, 0), (1.9, 0.80, 1.15), (0.27, 0.14, 0.07), 0.46, 0.10)
    d.kvadr((0, 0.0, 0), (2.0, 0.16, 1.24), ZEL, 0.78, 0.05)
    for x in (-0.72, 0.72):
        d.kvadr((x, 0.03, 0), (0.18, 0.86, 1.22), ZLATO, 0.78, 0.04)
    d.plocha(lambda u, v: ((u - 0.5) * 1.66, 0.86 + 0.24 * sin(pi * u) * sin(pi * v), (0.5 - v) * 0.92), 10, 8, (1.0, 0.70, 0.20), 0.78, 80, sumek=0.8, tma=0)
    n = len(d.P)
    # půlkulaté víko
    d.rotace([(0.03, -0.95), (0.50, -0.95), (0.585, -0.90), (0.585, 0.90), (0.50, 0.95), (0.03, 0.95)], (0.32, 0.17, 0.08), 0.46, 20, (0, 0.90, 0), lambda f: 1, 0, 40, (0, 0, pi / 2), spina=None)
    for x in (-0.72, 0.72):
        d.rotace([(0.55, -0.09), (0.64, -0.07), (0.64, 0.07), (0.55, 0.09)], ZLATO, 0.78, 20, (x, 0.90, 0), lambda f: 1, 0, 40, (0, 0, pi / 2), spina=None)
    d.kvadr((0, 0.72, 0.58), (0.34, 0.40, 0.14), ZLATO, 0.78, 0.05)
    d.viko = (n, (0, 0.90, -0.56))
    return d


def zaval():
    """Hromada skály, ve které spí Balrog: balvany a mezi nimi žhavé spáry (3d svět ji rozbije při probuzení)."""
    d, r = Dil(), random.Random(21)
    b = SKALA['moria']
    d.balvan((0, 1.5, 0), (1.55, 1.75, 1.45), (1.0, 0.20, 0.02), 1.0, 3, 0.10, 1.2, 3, 0)  # žár uvnitř, prosvítá spárami
    for y, n, q, v in ((0.35, 10, 2.05, 0.95), (1.35, 9, 1.75, 0.86), (2.35, 7, 1.35, 0.78), (3.15, 4, 0.72, 0.72)):
        for i in range(n):
            f = i * 2 * pi / n + y * 1.3 + r.uniform(-0.12, 0.12)
            w = v * r.uniform(0.86, 1.14)
            d.balvan((sin(f) * q, y + r.uniform(-0.15, 0.15), cos(f) * q), (w * 0.92, w * 0.86, w * 0.80), s_(b, r.uniform(0.75, 1.15)), 0.44, 2, 0.42, 1.1, i + int(y * 10), 0.8)
    return d


VECI = dict(vrata=vrata, sit=sit, kokon=kokon, truhla=truhla_poklad, zaval=zaval)


# ================= doplňky map =================
@dil('most_dil')
def most_dil():
    """Kus Durinova mostu: 6,3 m podél z, šířka 4,6 m, bez zábradlí, dole oblouk."""
    b = KAMEN['moria']
    d = Dil().kvadr((0, -1.0, 0), (4.7, 1.02, 6.4), s_(b, 1.35), 0.42, 0.12)
    for i in range(5):
        d.kvadr((0, -0.03, -2.5 + i * 1.25), (4.3, 0.06, 1.16), s_(b, 1.55 + 0.1 * (i % 2)), 0.42, 0.03)
    for s in (-1, 1):
        d.kvadr((s * 1.9, -1.9, 0), (0.7, 1.0, 6.4), b, 0.42, 0.12)
    return d


@dil('cerny_most')
def cerny_most():
    b = KAMEN['mordor']
    d = Dil().kvadr((0, -1.2, 0), (8.8, 1.22, 5.8), s_(b, 1.5), 0.46, 0.14)
    for s in (-1, 1):
        d.kvadr((s * 4.4, -0.6, 0), (0.7, 1.5, 5.8), s_(b, 1.2), 0.46, 0.12)
        d.trubka([((s * 4.4, 0.7, 0), 0.34), ((s * 4.7, 2.6, 0), 0.22), ((s * 4.2, 4.4, 0), 0.02)], b, 0.46, 7)
        d.trubka([((s * 3.9, -1.0, -2.6), 0.6), ((s * 3.6, -4.2, 0), 0.5), ((s * 3.9, -1.0, 2.6), 0.6)], b, 0.46, 7)
    for i in range(6):
        d.trubka([((-4.1 + i * 1.64, 0.02, -2.9), 0.03), ((-4.1 + i * 1.64, 0.02, 2.9), 0.03)], (1.0, 0.24, 0.03), 1.0, 4)
    return d


@dil('schod_skala')
def schod_skala():
    """Vyšlapaný stupeň skalního schodiště přes 12 m (jen vzhled, 12 cm)."""
    return Dil().kvadr((0, -0.05, 0), (12, 0.17, 1.5), s_(KAMEN['ungol'], 1.35), 0.46, 0.06)


@dil('mordor_hrot')
def mordor_hrot():
    b = KAMEN['mordor']
    d = Dil().rotace([(2.0, -0.2), (1.5, 1.4), (1.1, 5), (0.85, 9), (1.15, 10), (0.9, 11), (0.02, 17)], b, 0.5, 6, uhel=22)
    for i in range(6):
        f = i * pi / 3 + 0.5
        d.trubka([((sin(f) * 1.0, 8.6, cos(f) * 1.0), 0.28), ((sin(f) * 2.0, 10.8, cos(f) * 2.0), 0.20), ((sin(f) * 1.7, 13.6, cos(f) * 1.7), 0.02)], b, 0.5, 7)
        d.kvadr((sin(f) * 1.1, 5.2, cos(f) * 1.1), (0.24, 1.7, 0.24), (1.0, 0.26, 0.03), 1.0, 0.03, (0, f, 0))
    return d
