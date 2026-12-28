"""Hra 2 – známá místa Středozemě: Durinovy dveře, město Minas Morgul, Elrondova rada, Orthank, Grond, Hlídači u Cirith Ungolu, Zuby Mordoru…

Díly se přidají do knihovny (KNIH), používá je mapy.py. Předlohy: popisy na encyklopediích Středozemě a podoba z filmů.
"""
import math
import random

import numpy as np

import knihovna
from dilna import *
from knihovna import BRONZ, DREVO, DREVO2, KAMEN, KNIH, KOST, OHEN, SKALA, SNIH, ZELEZO, ZLATO, dil, s_

ZELENE = (0.30, 0.95, 0.46)


def schody(d, n, sir, vys, hl_, b, s=(0, 0, 0), zuz=0.0):
    for i in range(n):
        d.kvadr((s[0], s[1] + i * vys, s[2] - i * hl_), (sir - i * zuz, vys + 0.05, (n - i) * hl_ if n < 12 else hl_ * 1.6), s_(b, 0.92 + 0.12 * (i % 2)), 0.40, 0.05)
    return d


# ================= Moria =================
@dil('durinovy_dvere')
def durinovy_dvere():
    """Západní dveře: v hladké skále svítí měsíční písmo – oblouk, dva stromy, hvězdy, koruna, kladivo a kovadlina."""
    d = Dil().kvadr((0, 0, -0.9), (9.4, 10.4, 1.5), (0.045, 0.048, 0.056), 0.40, 0.3)
    for s in (-1, 1):
        d.balvan((s * 5.2, 3.5, -0.6), (1.5, 5.6, 1.4), SKALA['moria'], 0.42, 3, 0.4, 0.6, 3 + s)
    d.balvan((0, 11.0, -0.6), (5.4, 1.7, 1.5), SKALA['moria'], 0.42, 3, 0.4, 0.6, 7)
    I, z = (0.50, 0.80, 1.0), -0.10
    cara = lambda body, r=0.045: d.trubka([((x, y, z), r) for x, y in body], I, 1.0, 5, tma=0)
    for s in (-1, 1):
        cara([(s * 3.5, 0.1), (s * 3.5, 6.0)], 0.06), cara([(s * 3.1, 0.1), (s * 3.1, 6.0)], 0.04)
        for r, t in ((3.5, 0.06), (3.1, 0.04), (2.75, 0.03)):
            cara([(s * r * cos(f), 6.0 + r * sin(f)) for f in (i * pi / 20 for i in range(11))], t)
        cara([(s * 1.9, 0.2), (s * 1.95, 1.6), (s * 1.8, 3.0), (s * 1.9, 4.2)], 0.09)  # strom
        for y0, dx, dy in ((2.0, 0.85, 0.7), (2.7, -0.75, 0.8), (3.3, 0.85, 0.8), (3.8, -0.75, 0.9), (4.1, 0.6, 1.2), (4.2, -0.35, 1.3)):
            x0 = s * 1.88
            B = [(x0, y0), (x0 + s * dx * 0.6, y0 + dy * 0.45), (x0 + s * dx, y0 + dy), (x0 + s * dx * 0.75, y0 + dy * 1.25), (x0 + s * dx * 0.5, y0 + dy * 1.0)]
            cara(B, 0.045)
        cara([(s * 1.9, 0.25), (s * 1.4, 0.12)], 0.05), cara([(s * 1.9, 0.25), (s * 2.5, 0.12)], 0.05)
    hv = lambda x, y, r, n=8: [d.trubka([((x, y, z), r * 0.16), ((x + r * cos(i * 2 * pi / n), y + r * sin(i * 2 * pi / n), z), 0.008)], (0.85, 0.95, 1.0), 1.0, 4, tma=0) for i in range(n)]
    hv(0, 3.3, 0.62)
    for i in range(7):
        f = pi * (i + 1) / 8
        hv(2.3 * cos(f), 5.9 + 2.0 * sin(f), 0.20, 6)
    cara([(-0.55, 6.3), (-0.6, 6.9), (-0.3, 6.6), (0, 7.1), (0.3, 6.6), (0.6, 6.9), (0.55, 6.3), (-0.55, 6.3)], 0.05)  # koruna
    cara([(-0.7, 1.2), (0.7, 1.2), (0.45, 0.95), (0.3, 0.55), (0.55, 0.25), (-0.55, 0.25), (-0.3, 0.55), (-0.45, 0.95), (-0.7, 1.2)], 0.05)  # kovadlina
    cara([(0, 1.35), (0, 2.1)], 0.06), cara([(-0.35, 2.15), (0.35, 2.15)], 0.12)
    return d


@dil('schodiste_moria')
def schodiste_moria():
    """Obrovské rozpadlé schodiště nad propastí, 6 m široké, klesá 20 m."""
    b = KAMEN['moria']
    r = random.Random(5)
    d = Dil()
    for i in range(26):
        if i in (15, 16, 17):  # zřícený kus
            continue
        d.kvadr((0, -0.8 * i, 0.95 * i), (6 + 0.1 * r.uniform(-1, 1), 0.9, 1.7), s_(b, r.uniform(0.85, 1.1)), 0.42, 0.07)
    for i in (0, 6, 12, 20, 25):
        d.rotace([(1.5, 0), (1.1, 2), (1.0, 17), (1.7, 19.6)], b, 0.42, 8, (0, -0.8 * i - 20.2, 0.95 * i), uhel=22)
    for s in (-1, 1):
        for i in range(0, 26, 4):
            if i != 16:
                d.kvadr((s * 2.8, -0.8 * i + 0.8, 0.95 * i), (0.55, 1.5, 0.55), s_(b, 1.1), 0.42, 0.07)
    return d


@dil('buben')
def buben():
    """Skřetí válečný buben na kostěném podstavci."""
    d = Dil().rotace([(0.85, 0.9), (1.05, 1.3), (1.08, 2.0), (0.92, 2.5)], (0.075, 0.032, 0.022), 0.35, 16)
    d.rotace([(0.02, 2.56), (0.86, 2.52), (0.94, 2.44)], (0.34, 0.26, 0.17), 0.25, 16, tma=0)
    for i in range(10):
        f = i * pi / 5
        d.trubka([((sin(f) * 0.94, 2.45, cos(f) * 0.94), 0.03), ((sin(f + 0.3) * 1.09, 1.65, cos(f + 0.3) * 1.09), 0.03), ((sin(f) * 0.88, 0.95, cos(f) * 0.88), 0.03)], KOST, 0.3, 4)
    for i in range(4):
        f = i * pi / 2 + 0.4
        d.trubka([((sin(f) * 0.6, 1.1, cos(f) * 0.6), 0.10), ((sin(f) * 1.0, 0.5, cos(f) * 1.0), 0.09), ((sin(f) * 0.95, 0.0, cos(f) * 0.95), 0.13)], DREVO2, 0.4, 7)
    return d


# ================= Minas Morgul =================
def okno(d, x, y, z, w, h, f=0.0, b=ZELENE, dal=False):
    """Úzké lomené okno, svítí (dal = jen plocha pro stavby v dálce)."""
    if dal:
        s, c = sin(f), cos(f)
        P = [(x + c * a * w + s * 0.14, y + e, z - s * a * w + c * 0.14) for a, e in ((-0.5, 0), (0.5, 0), (0.5, h), (0, h + w), (-0.5, h))]
        return d.pridej(P, [(0, 1, 2), (0, 2, 4), (4, 2, 3)], b, 1.0, 40, False, tma=0)
    d.kvadr((x, y, z), (w, h, 0.24), b, 1.0, 0.02, (0, f, 0))
    d.kvadr((x, y + h, z), (w * 0.7, w * 0.8, 0.24), b, 1.0, 0.02, (0, f, 0), 0.1)


@dil('morgul_dum0', 'morgul_dum1', 'morgul_dum2', typ=[0, 1, 2])
def morgul_dum(typ):
    """Mrtvý dům: vysoký štít, žebra jako kosti, úzká zelená okna. 6 m široký."""
    b = s_(KAMEN['morgul'], (0.80, 0.62, 0.70)[typ])
    r = random.Random(typ + 3)
    v = (7.6, 9.4, 6.4)[typ]
    d = Dil().kvadr((0, 0, -1.7), (6.1, v, 3.2), b, 0.42, 0.12, uzsi=0.96)
    d.pridej(A([(-3.2, v - 0.1, 0.15), (3.2, v - 0.1, 0.15), (3.2, v - 0.1, -3.6), (-3.2, v - 0.1, -3.6), (-0.4, v + 5.0, -1.2), (0.4, v + 5.0, -1.2), (0.4, v + 5.0, -2.2), (-0.4, v + 5.0, -2.2)]), [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7), (4, 5, 6), (4, 6, 7)], s_(b, 0.42), 0.45, 25)
    for x in (-3.05, -1.0, 1.0, 3.05):
        d.trubka([((x, -0.1, 0.35), 0.30), ((x, v * 0.45, 0.10), 0.21), ((x, v, 0.12), 0.18), ((x * 1.02, v + 1.3, 0.55), 0.10), ((x * 1.04, v + 2.3, 0.35), 0.01)], s_(b, 1.15), 0.42, 7)
    d.kvadr((0, v * 0.47, -0.05), (6.1, 0.35, 0.5), s_(b, 1.1), 0.42, 0.06)
    for x in (-2.0, 0, 2.0):
        for y in (v * 0.55, v * 0.12):
            if y < 2 and x == 0 and typ != 1:  # vyražené dveře, uvnitř zelená tma
                d.kvadr((0, 0, -0.10), (1.45, 2.7, 0.24), (0.02, 0.10, 0.05), 1.0, 0.03)
                d.trubka([((-0.85, 0, 0.05), 0.13), ((-0.85, 2.6, 0.05), 0.12), ((0, 3.6, 0.05), 0.10), ((0.85, 2.6, 0.05), 0.12), ((0.85, 0, 0.05), 0.13)], s_(b, 1.2), 0.42, 6)
            elif r.random() < 0.72:
                okno(d, x, y + 0.4, -0.05, 0.42, 1.5)
    for s in (-1, 1):
        d.trubka([((s * 2.2, v + 1.5, -1.7), 0.35), ((s * 2.4, v + 5.0, -1.7), 0.22), ((s * 2.4, v + 7.2, -1.7), 0.01)], s_(b, 0.8), 0.42, 6, plochy=0.4)
    d.trubka([((0, v + 4.8, -1.7), 0.30), ((0, v + 8.4, -1.7), 0.01)], b, 0.42, 6)
    return d


def koruna(d, y, R, n, h, b, ven=1.35):
    """Věnec zahnutých drápů kolem vrcholu věže."""
    for i in range(n):
        f = i * 2 * pi / n
        P = lambda k, q: (sin(f) * R * k, y + q * h, cos(f) * R * k)
        d.trubka([(P(0.9, 0), R * 0.16), (P(ven, 0.35), R * 0.13), (P(ven * 1.02, 0.7), R * 0.08), (P(0.85, 1.0 + 0.12 * (i % 2)), 0.01)], b, 0.42, 6)


@dil('mesicni_vez')
def mesicni_vez():
    """Věž zapadlého měsíce, 46 m: žebra až nahoru, stovky zelených oken, nahoře drápy a mrtvolné světlo."""
    b = KAMEN['morgul']
    d = Dil().rotace([(5.6, -0.4), (4.4, 3), (3.5, 8), (3.0, 20), (2.9, 28), (3.9, 31), (4.1, 33.5), (3.4, 34), (2.4, 37)], s_(b, 0.72), 0.42, 16, uhel=24, tvar=lambda f: 1 + 0.05 * cos(8 * f))
    for i in range(8):
        f = i * pi / 4
        R = lambda y: 5.6 - 1.3 * min(1, y / 3) - 0.9 * min(1, max(0, y - 3) / 5) - 0.5 * min(1, max(0, y - 8) / 12)
        d.trubka([((sin(f) * (R(y) + k), y, cos(f) * (R(y) + k)), q) for y, k, q in ((-0.3, 1.2, 0.75), (4, 0.55, 0.52), (12, 0.25, 0.40), (24, 0.2, 0.34), (31, 1.1, 0.40), (36, 1.5, 0.26), (40, 0.9, 0.02))], b, 0.42, 7)
        g = f + pi / 8
        for k in range(9):
            y = 3.6 + k * 2.9
            if (i * 3 + k * 5) % 7 < 5:
                okno(d, sin(g) * (R(y) - 0.03), y, cos(g) * (R(y) - 0.03), 0.34, 1.25, g)
        d.trubka([((sin(f) * (R(14) + 0.3), 14 + i, cos(f) * (R(14) + 0.3)), 0.24), ((sin(f) * (R(14) + 1.7), 16 + i, cos(f) * (R(14) + 1.7)), 0.13), ((sin(f) * (R(14) + 1.4), 18.6 + i, cos(f) * (R(14) + 1.4)), 0.01)], b, 0.42, 6)
    koruna(d, 33, 3.9, 9, 11, b, 1.30)
    d.balvan((0, 37.4, 0), (2.0, 2.5, 2.0), (0.42, 1.0, 0.58), 1.0, 2, 0.10, 1.4, 3, 0)
    knihovna.dvere(d, 6.1, 1.2, 1.5, 4.6, s_(b, 1.15), 0.42, (0.22, 0.75, 0.40))
    d.kvadr((0, 0, 4.4), (4.8, 7.0, 2.6), b, 0.42, 0.3)
    return schody(d, 6, 6.4, 0.42, 0.6, s_(b, 1.1), (0, 0, 8.2), 0.5)


@dil('morgul_paprsek')
def morgul_paprsek():
    """Kužel světla, který z města šlehá k nebi."""
    d = Dil()
    for R, c in ((1.9, (0.16, 0.62, 0.32)), (0.8, (0.62, 1.0, 0.76))):
        d.rotace([(0.2, 0), (R, 3), (R * 0.8, 60), (R * 0.35, 130), (0.02, 170)], c, 1.0, 10, uhel=80, tma=0, sumek=0)
    return d


@dil('morgul_mesto')
def morgul_mesto():
    """Celé město z dálky: skála, sedm hradeb za sebou, zelená okna, věže a nejvyšší věž uprostřed."""
    b = KAMEN['morgul']
    r = random.Random(12)
    d = Dil().balvan((0, 1, -6), (42, 11, 30), s_(SKALA['morgul'], 0.8), 0.42, 4, 0.42, 0.09, 3)
    for i in range(6):
        R, y = 36 - i * 5.0, i * 6.0
        d.rotace([(R + 1.0, y - 5), (R, y + 5.0), (R + 0.7, y + 5.8), (R - 0.4, y + 6.2)], s_(b, 0.52 + 0.06 * i), 0.42, 22, (0, 0, -6), lambda f: 1 - 0.10 * abs(sin(f)), uhel=30)
        for k in range(17 - i):
            f = -1.45 + 2.9 * (k + 0.5) / (17 - i)
            q = R * (1 - 0.10 * abs(sin(f)))
            P = (sin(f) * q, y, cos(f) * q - 6)
            d.trubka([((P[0] * 1.02, y - 4, P[2] + 0.9), 0.75), ((P[0], y + 5.6, P[2]), 0.45), ((P[0] * 1.03, y + 9.2, P[2] + 0.6), 0.02)], b, 0.42, 5)
            f2 = f + 1.45 / (17 - i)
            q = R * (1 - 0.10 * abs(sin(f2)))
            for w in range(2):
                if r.random() < 0.8:
                    okno(d, sin(f2) * (q + 0.35), y - 0.6 + w * 2.6, cos(f2) * (q + 0.35) - 6, 0.55, 1.5, f2, dal=True)
            h = r.uniform(3.0, 7.5)
            q = R - 2.9
            d.kvadr((sin(f) * q, y + 5.4, cos(f) * q - 6), (2.7, h, 2.4), s_(b, r.uniform(0.45, 0.75)), 0.42, 0.1, (0, f, 0), 0.85)
            d.rotace([(1.9, 0), (0.02, r.uniform(3, 5.5))], s_(b, 0.4), 0.42, 4, (sin(f) * q, y + 5.4 + h, cos(f) * q - 6), None, f + pi / 4, 20)
            if r.random() < 0.75:
                okno(d, sin(f) * (q + 1.32), y + 5.4 + h * 0.45, cos(f) * (q + 1.32) - 6, 0.5, 1.4, f, dal=True)
    for x, z, m in ((-19, 3, 0.7), (11, -5, 0.9)):
        d.vloz(knihovna.morgul_vez(1.0), (x, 14 + 8 * (abs(x) < 15), z), (m, m * 1.15, m))
    return d.vloz(mesicni_vez(), (0, 30, -8), (1.25, 1.35, 1.25))


@dil('schody_ungol')
def schody_ungol():
    """Strmé schody vytesané do skalní stěny: klikatá cesta nahoru do tmy."""
    b = SKALA['ungol']
    d = Dil().plocha(lambda u, v: ((u - 0.5) * 17, v * 27 - 0.5, -2.2 - 5.5 * v + 1.0 * sin(u * 9 + v * 5) * cos(v * 13)), 13, 16, s_(b, 0.9), 0.42, sumek=0.35)
    x, y, z, s = -4.5, 0.0, 0.6, 1
    for i in range(46):
        d.kvadr((x, y - 1.2, z - 1.6), (1.5, 1.65, 3.6), s_(b, 1.35 if i % 2 else 1.1), 0.42, 0.08)
        x, y, z = x + s * 0.85, y + 0.48, z - 0.085
        if abs(x) > 5.2:
            s = -s
            y += 0.2
    return d


# ================= Angmar =================
@dil('zmrzly0', 'zmrzly1', seed=[1, 2])
def zmrzly(seed):
    """Bojovník zmrzlý v ledu i s mečem."""
    r = random.Random(seed)
    K, L = (0.10, 0.125, 0.16), (0.30, 0.44, 0.58)
    d = Dil().balvan((0, 0.35, 0), (0.85, 0.48, 0.75), L, 0.62, 2, 0.35, 0.9, seed)
    for i in range(7):
        f = i * 0.95 + seed
        d.trubka([((sin(f) * 0.55, 0.2, cos(f) * 0.5), 0.34), ((sin(f) * 0.72, r.uniform(1.0, 1.7), cos(f) * 0.62), 0.17), ((sin(f) * 0.62, r.uniform(1.9, 2.7), cos(f) * 0.5), 0.01)], L, 0.66, 5, plochy=0.3)
    d.rotace([(0.36, 0.6), (0.30, 1.3), (0.40, 1.85), (0.20, 2.15), (0.10, 2.2)], K, 0.45, 12, tvar=lambda f: 1 - 0.22 * abs(cos(f)))
    d.balvan((0.03, 2.42, 0.08), (0.20, 0.25, 0.22), K, 0.4, 2, 0.05, 1, 1, 0)
    d.rotace([(0.24, 2.42), (0.25, 2.58), (0.16, 2.80), (0.01, 2.98)], (0.20, 0.25, 0.30), 0.7, 10)
    s = 1 if seed == 1 else -1
    d.trubka([((s * 0.36, 1.90, 0), 0.13), ((s * 0.62, 2.3, 0.25), 0.11), ((s * 0.50, 2.75, 0.45), 0.09)], K, 0.45, 7)
    d.trubka([((-s * 0.36, 1.90, 0), 0.13), ((-s * 0.55, 1.45, 0.25), 0.11), ((-s * 0.30, 1.35, 0.55), 0.09)], K, 0.45, 7)
    d.deska([(-0.05, 0), (0.05, 0), (0.05, 1.3), (0, 1.5), (-0.05, 1.3)], 0.02, (0.42, 0.52, 0.62), 0.78, (s * 0.50, 2.7, 0.48), (0.5, 0, -s * 0.3))
    for i in range(5):
        x = r.uniform(-0.4, 0.4)
        d.rotace([(0.05, 0), (0.005, -r.uniform(0.3, 0.6))], (0.45, 0.60, 0.72), 0.7, 5, (x, 1.7, 0.34))
    return d


@dil('carn_dum')
def carn_dum():
    """Karn Dûm z dálky: železná pevnost v ledu, na věžích modré ohně."""
    b = KAMEN['angmar']
    r = random.Random(4)
    d = Dil().balvan((0, 0, -8), (46, 10, 26), SKALA['angmar'], 0.42, 4, 0.45, 0.09, 6)
    for i in range(3):
        R, y = 32 - 8 * i, 5 + i * 9
        d.rotace([(R + 1.5, y - 8), (R, y + 7), (R + 0.8, y + 8.2), (R - 1, y + 8.2)], s_(b, 0.55), 0.45, 9, (0, 0, -8), uhel=20)
        for k in range(9):
            f = -1.5 + 3.0 * k / 8
            P = (sin(f) * R, y, cos(f) * R - 8)
            h = r.uniform(9, 17) * (1 + 0.3 * i)
            d.rotace([(2.0, -7), (1.5, h * 0.7), (2.1, h * 0.76), (1.6, h * 0.82), (0.03, h * 1.5)], s_(b, 0.7), 0.45, 6, P, None, f, 20)
            d.kvadr((P[0] + sin(f) * 1.6, y + h * 0.5, P[2] + cos(f) * 1.6), (0.5, 1.8, 0.3), (0.25, 0.62, 1.0), 1.0, 0.03, (0, f, 0))
    d.rotace([(7, 20), (5, 34), (6.6, 38), (5.4, 41), (0.05, 66)], s_(b, 0.6), 0.45, 8, (0, 0, -8), uhel=20)
    koruna(d, 38, 6.2, 8, 17, s_(b, 0.8))
    for z in (0,):
        for k in (-1, 1):
            d.kvadr((k * 2.0, 30, -2.4), (0.8, 3.0, 0.4), (0.30, 0.70, 1.0), 1.0, 0.04)
    return d


@dil('sibenice')
def sibenice():
    d = Dil().trubka([((0, 0, 0), 0.16), ((0.05, 4.4, 0), 0.13)], DREVO2, 0.42, 6).trubka([((-0.3, 4.2, 0), 0.12), ((2.0, 4.35, 0), 0.10)], DREVO2, 0.42, 6).trubka([((0.05, 3.2, 0), 0.08), ((1.0, 4.2, 0), 0.08)], DREVO2, 0.42, 5)
    d.trubka([((1.7, 4.3, 0), 0.03), ((1.7, 3.1, 0), 0.03)], (0.20, 0.16, 0.10), 0.3, 4)
    d.balvan((1.7, 2.85, 0.03), (0.14, 0.18, 0.15), KOST, 0.3, 1, 0.1)
    d.rotace([(0.20, 2.62), (0.24, 2.3), (0.20, 1.6), (0.28, 0.9), (0.10, 0.75)], (0.06, 0.052, 0.045), 0.3, 9, (1.7, 0, 0), lambda f: 1 - 0.25 * abs(cos(f)))
    return d


# ================= Roklinka =================
@dil('elf_kreslo')
def elf_kreslo():
    """Vyřezávané křeslo z Elrondovy rady."""
    b = (0.17, 0.085, 0.035)
    d = Dil().kvadr((0, 0.45, 0), (0.95, 0.14, 0.9), b, 0.40, 0.04).kvadr((0, 0.58, 0.03), (0.80, 0.10, 0.74), (0.05, 0.10, 0.08), 0.2, 0.04)
    for s in (-1, 1):
        for z in (-0.38, 0.38):
            d.trubka([((s * 0.42, 0.0, z * 1.1), 0.05), ((s * 0.40, 0.45, z), 0.05)], b, 0.4, 6)
        d.trubka([((s * 0.42, 0.45, -0.38), 0.05), ((s * 0.50, 1.4, -0.45), 0.045), ((s * 0.34, 2.1, -0.52), 0.04), ((0, 2.55, -0.55), 0.035)], b, 0.4, 6)
        d.trubka([((s * 0.45, 0.5, 0.36), 0.04), ((s * 0.52, 1.0, 0.34), 0.04), ((s * 0.50, 1.05, -0.4), 0.04)], b, 0.4, 6)
        d.trubka([((s * 0.05, 0.6, -0.42), 0.03), ((s * 0.28, 1.3, -0.47), 0.03), ((0, 2.1, -0.52), 0.025)], s_(b, 1.4), 0.4, 5)
    return d


@dil('elrondova_rada')
def elrondova_rada():
    """Kamenný stolec uprostřed rady, na něm Prsten."""
    b = KAMEN['elf']
    d = Dil()
    for i in range(3):
        d.rotace([(2.1 - i * 0.45, i * 0.14), (2.1 - i * 0.45, i * 0.14 + 0.15)], s_(b, 0.9 + 0.05 * i), 0.32, 28, uhel=30)
    d.rotace([(0.72, 0.4), (0.55, 0.55), (0.42, 0.85), (0.50, 1.15), (0.70, 1.28), (0.70, 1.40)], b, 0.32, 16, tvar=lambda f: 1 + 0.05 * cos(8 * f))
    P = [((sin(i * pi / 8) * 0.17, 1.62 + cos(i * pi / 8) * 0.17, 0), 0.042) for i in range(17)]
    return d.trubka(P, (1.0, 0.62, 0.12), 1.0, 6, tma=0)


@dil('narsil')
def narsil():
    """Socha drží desku s úlomky Narsilu."""
    b = KAMEN['elf']
    d = Dil().vloz(knihovna.elf_socha(), (0, 0, 0), 1.12)
    d.kvadr((0, 3.42, 1.05), (2.5, 0.14, 0.85), s_(b, 1.05), 0.3, 0.05, (0.25, 0, 0)), d.kvadr((0, 3.55, 1.07), (2.3, 0.05, 0.7), (0.05, 0.03, 0.10), 0.2, 0.02, (0.25, 0, 0))
    oc = (0.70, 0.74, 0.82)
    for x, w, u in ((-0.80, 0.42, 0.05), (-0.33, 0.36, -0.12), (0.06, 0.30, 0.10), (0.40, 0.26, -0.08), (0.74, 0.26, 0.06)):
        d.kvadr((x, 3.62, 1.09), (w, 0.03, 0.11 - 0.02 * (x > 0.6)), oc, 0.84, 0.01, (0.25, u, 0), tma=0)
    d.kvadr((-1.03, 3.62, 1.09), (0.05, 0.05, 0.42), ZLATO, 0.8, 0.01, (0.25, 0, 0), tma=0), d.kvadr((-1.13, 3.62, 1.09), (0.22, 0.05, 0.07), (0.05, 0.03, 0.02), 0.3, 0.01, (0.25, 0, 0))
    return d


@dil('elf_dum', 'elf_dum_maly', p=[3, 2])
def elf_dum(p):
    """Elrondův dům: patra s oblouky, zahnuté střechy, teplá okna."""
    b = KAMEN['elf']
    d = Dil().kvadr((0, -6, -4), (15, 6.4, 9), s_(SKALA['roklinka'], 0.8), 0.4, 0.3)
    st = (0.115, 0.075, 0.055)
    for i in range(p):
        w, y, h = 14 - i * 3.6, i * 5.2, 9 - i * 2.0
        d.kvadr((0, y, -4), (w - 1.4, 5.0, h - 1.4), s_(b, 0.75), 0.32, 0.1)
        d.kvadr((0, y, -4), (w, 0.35, h), b, 0.32, 0.08)
        n = 6 - i
        for k in range(n + 1):
            x = -w / 2 + 0.35 + (w - 0.7) * k / n
            d.rotace([(0.22, y + 0.3), (0.14, y + 0.8), (0.13, y + 3.4), (0.24, y + 3.9)], b, 0.3, 8, (x, 0, -4 + h / 2 - 0.35))
            if k < n:
                q = (w - 0.7) / n
                d.trubka([((x, y + 3.8, -4 + h / 2 - 0.35), 0.10), ((x + q * 0.25, y + 4.5, -4 + h / 2 - 0.35), 0.09), ((x + q / 2, y + 4.9, -4 + h / 2 - 0.35), 0.08), ((x + q * 0.75, y + 4.5, -4 + h / 2 - 0.35), 0.09), ((x + q, y + 3.8, -4 + h / 2 - 0.35), 0.10)], b, 0.3, 6)
                d.kvadr((x + q / 2, y + 0.9, -4 + h / 2 - 0.72), (q * 0.42, 2.4, 0.1), (1.0, 0.66, 0.28), 1.0, 0.03)
                d.kvadr((x + q / 2, y + 0.95, -4 + h / 2 - 0.35), (q, 0.12, 0.2), b, 0.3, 0.03)
        # střecha s prohnutou hranou
        P, T, m_ = [], [], 10
        for u in range(m_ + 1):
            f = u / m_ * 2 - 1
            for zz, yy in ((h / 2 + 0.9, 0.0), (h / 4, 0.9), (0, 2.3), (-h / 4, 0.9), (-h / 2 - 0.9, 0.0)):
                P.append((f * (w / 2 + 0.9), y + 5.0 + yy * (1 - 0.35 * f * f) + 0.9 * abs(f) ** 3, -4 + zz))
        for u in range(m_):
            for v in range(4):
                a = u * 5 + v
                T += [(a, a + 1, a + 6), (a, a + 6, a + 5)]
        d.pridej(P, T + [t[::-1] for t in T], st, 0.4, 60, False)
    y = p * 5.2 + 1.8
    return d.rotace([(1.2, y - 1), (1.1, y + 2.4), (1.6, y + 2.8), (0.9, y + 4.0), (0.25, y + 6.2), (0.02, y + 9)], s_(b, 0.95), 0.32, 10, (0, 0, -4), uhel=30)


# ================= Železný pas =================
@dil('sloup_ruka')
def sloup_ruka():
    """Černý sloup u brány s velkou bílou rukou."""
    d = Dil().rotace([(1.15, 0), (0.9, 0.5), (0.70, 1.0), (0.58, 6.2), (0.85, 6.8), (0.85, 7.1)], (0.035, 0.034, 0.040), 0.62, 6, uhel=20)
    B = (0.62, 0.60, 0.55)
    d.balvan((0, 7.9, 0.05), (0.62, 0.72, 0.26), B, 0.32, 2, 0.04, 1, 1, 0)
    for i, (x, h) in enumerate(((-0.45, 1.15), (-0.16, 1.45), (0.14, 1.40), (0.42, 1.10))):
        d.trubka([((x, 8.35, 0.05), 0.15), ((x * 1.25, 8.35 + h * 0.6, 0.10), 0.13), ((x * 1.35, 8.35 + h, 0.14), 0.07)], B, 0.32, 7)
    d.trubka([((0.5, 7.7, 0.08), 0.17), ((0.95, 8.15, 0.18), 0.14), ((1.1, 8.6, 0.22), 0.07)], B, 0.32, 7)
    return d.balvan((0, 7.95, 0.33), (0.30, 0.34, 0.06), (0.38, 0.05, 0.03), 0.3, 1, 0.1)


@dil('palantir')
def palantir():
    """Vidoucí kámen na černém podstavci, uvnitř žhne oko."""
    b = (0.040, 0.040, 0.046)
    d = Dil().rotace([(1.3, 0), (1.2, 0.25), (0.8, 0.35), (0.42, 0.8), (0.36, 1.3), (0.75, 1.65)], b, 0.78, 8, uhel=20)
    for i in range(4):
        f = i * pi / 2 + pi / 4
        d.trubka([((sin(f) * 0.6, 1.5, cos(f) * 0.6), 0.12), ((sin(f) * 0.85, 2.1, cos(f) * 0.85), 0.09), ((sin(f) * 0.62, 2.8, cos(f) * 0.62), 0.01)], b, 0.78, 6)
    d.balvan((0, 2.2, 0), (0.56, 0.56, 0.56), (0.02, 0.014, 0.02), 0.88, 3, 0, 1, 1, 0)
    for s in (0, pi / 2, pi, -pi / 2):
        d.balvan((sin(s) * 0.45, 2.2, cos(s) * 0.45), (0.20, 0.20, 0.20), (1.0, 0.34, 0.04), 1.0, 2, 0, 1, 1, 0)
        d.balvan((sin(s) * 0.62, 2.2, cos(s) * 0.62), (0.045 if cos(s) ** 2 > 0.5 else 0.05, 0.16, 0.045 if cos(s) ** 2 < 0.5 else 0.05), (0.02, 0, 0), 0.3, 1, 0, 1, 1, 0)
    return d


@dil('jerab')
def jerab():
    """Skřetí dřevěný jeřáb nad jámou: šlapací kolo, rameno, kotel na řetězu."""
    d = Dil()
    for x in (-1.2, 1.2):
        for z in (-1.2, 1.2):
            d.trubka([((x * 1.3, 0, z * 1.3), 0.18), ((x * 0.6, 7.0, z * 0.6), 0.14)], DREVO, 0.42, 6)
        d.trubka([((x * 1.2, 1.2, -1.4), 0.09), ((x * 0.8, 5.0, 1.0), 0.09)], DREVO2, 0.42, 5)
    d.kvadr((0, 6.9, 0), (2.4, 0.3, 2.4), DREVO2, 0.42, 0.05)
    d.trubka([((0, 7.2, -3.4), 0.22), ((0, 9.0, 1.2), 0.19), ((0, 10.6, 5.6), 0.12)], DREVO, 0.42, 7)
    d.trubka([((0, 7.0, 0), 0.22), ((0, 9.0, 0.6), 0.18)], DREVO, 0.42, 7)
    d.balvan((0, 6.9, -3.5), (0.9, 0.8, 0.8), (0.10, 0.09, 0.085), 0.42, 2, 0.3)
    d.trubka([((0, 10.5, 5.5), 0.05), ((0, 4.6, 5.5), 0.05)], ZELEZO, 0.7, 5)
    d.rotace([(0.35, 2.9), (0.8, 3.2), (0.95, 3.9), (0.88, 4.5)], ZELEZO, 0.62, 12, (0, 0, 5.5)), d.rotace([(0.02, 4.36), (0.85, 4.33)], (1.0, 0.34, 0.04), 1.0, 12, (0, 0, 5.5), tma=0)
    return d


@dil('hraz')
def hraz():
    """Přehrada nad Isengardem, voda si hledá cestu ven."""
    d = Dil()
    for i in range(13):
        x = -9 + i * 1.5
        d.trubka([((x, -1, 0.4), 0.62), ((x, 11 + 0.7 * sin(i * 2.1), -1.2), 0.5)], s_(DREVO2, 0.8 + 0.3 * (i % 3)), 0.42, 7)
    for y in (2.5, 6.0, 9.3):
        d.trubka([((-9.8, y, 0.9 - y * 0.13), 0.38), ((9.8, y, 0.9 - y * 0.13), 0.38)], DREVO, 0.42, 7)
    for x, y, h in ((-5.2, 7.2, 1.0), (1.4, 5.0, 0.9), (6.1, 8.0, 1.0)):
        d.trubka([((x, y, 0.3), 0.30), ((x, y * 0.8, 2.0), 0.36), ((x, y * 0.4, 2.8), 0.42), ((x, -0.2, 3.1), 0.55)], (0.42, 0.55, 0.62), 0.62, 8)
    return d


# ================= Fangorn =================
@dil('entmut0', 'entmut1', seed=[3, 8])
def entmut(seed):
    """Ent, který stojí na Entím sněmu: 12 m, strom s tváří, očima a rukama."""
    r = random.Random(seed)
    K, M = (0.082, 0.060, 0.040), (0.045, 0.070, 0.022)
    d = Dil()
    bar = lambda p: M if sum3(A([p]), 0.55, seed)[0] > 0.12 else K
    for s in (-1, 1):
        d.trubka([((s * 1.1, -0.2, 0.3), 1.0), ((s * 0.85, 1.6, 0.1), 0.62), ((s * 0.6, 4.2, 0), 0.72)], bar, 0.42, 9, hrb=0.2)
        for i in range(4):
            f = s * 0.5 + (i - 1.5) * 0.7
            d.trubka([((s * 1.1, 0.35, 0.3), 0.5), ((s * 1.1 + sin(f) * 1.5, 0.1, 0.3 + cos(f) * 1.4), 0.24), ((s * 1.1 + sin(f) * 2.4, -0.15, 0.3 + cos(f) * 2.2), 0.05)], K, 0.42, 6)
        zd = r.random() < 0.6
        d.trubka([((s * 1.0, 7.4, 0), 0.62), ((s * 2.2, 5.9, 0.3), 0.40), ((s * 2.5, 4.0 if not zd else 7.8, 1.0), 0.34)], bar, 0.42, 8, hrb=0.16)
        e = A((s * 2.5, 4.0 if not zd else 7.8, 1.0))
        for i in range(4):
            q = A((s * (0.05 + 0.18 * i - 0.27), -1.2 if not zd else 1.3, 0.35 + 0.1 * i))
            d.trubka([(e, 0.17), (e + q * 0.55, 0.12), (e + q * (1.0 + 0.1 * i), 0.02)], K, 0.42, 5)
    d.trubka([((0, 3.6, 0), 1.25), ((0, 5.6, -0.1), 1.15), ((0, 7.6, 0), 1.25), ((0, 9.4, 0.1), 0.95), ((0, 10.8, 0), 0.80)], bar, 0.42, 13, hrb=0.14)
    for s in (-1, 1):
        d.balvan((s * 0.42, 9.45, 0.92), (0.40, 0.17, 0.25), K, 0.42, 1, 0.2), d.balvan((s * 0.40, 9.15, 0.93), (0.17, 0.12, 0.14), (1.0, 0.62, 0.12), 1.0, 1, 0)
    d.trubka([((0, 9.5, 0.95), 0.16), ((0, 8.6, 1.30), 0.22), ((0, 8.4, 1.05), 0.14)], K, 0.42, 6)
    for i in range(13):
        x = (i - 6) * 0.13
        d.trubka([((x, 8.3, 0.98 - abs(x) * 0.3), 0.12), ((x * 1.2, 7.3, 1.45 - abs(x) * 0.4), 0.10), ((x, 5.6 + abs(x) * 1.5, 1.35), 0.02)], (0.10, 0.115, 0.055), 0.4, 5)
    konce = []
    for i in range(9):
        f = i * 2.4
        a = A((sin(f) * 0.5, 10.4, cos(f) * 0.4))
        s = A((sin(f) * 0.9, 1.0, cos(f) * 0.7))
        for k in (0.55, 1.0):
            konce.append(a + s * 2.6 * k + A((0, 0.3, 0)))
        d.trubka([(a, 0.26), (a + s * 1.3, 0.16), (a + s * 2.7, 0.02)], K, 0.42, 5)
    for i, q in enumerate(konce):  # listí ve stejné podobě jako mají stromy
        knihovna.listi(d, q, 0.95, (0.060, 0.095, 0.026), seed + i, 0.7, 1)
    return d


@dil('hromada_skretu')
def hromada_skretu():
    """Doutnající hromada skřetů po jízdě Rohanu: helmice, kopí, hlava na kůlu."""
    r = random.Random(9)
    d = Dil().balvan((0, 0.4, 0), (2.7, 1.2, 2.3), (0.028, 0.023, 0.020), 0.42, 3, 0.4, 0.9, 5)
    for i in range(26):
        f, q = r.uniform(0, 2 * pi), r.uniform(0.2, 1)
        x, z, y = sin(f) * 2.4 * q, cos(f) * 2.0 * q, 1.45 * (1 - q * q) + 0.25
        if i % 2:
            d.rotace([(0.27, 0), (0.28, 0.16), (0.18, 0.36), (0.02, 0.46)], s_(ZELEZO, r.uniform(0.7, 1.5)), 0.68, 9, (x, y, z), None, f, 50, (r.uniform(-0.7, 0.7), 0, r.uniform(-0.7, 0.7)))
        else:
            d.trubka([((x, y, z), 0.15), ((x + r.uniform(-0.6, 0.6), y + 0.15, z + r.uniform(-0.6, 0.6)), 0.12), ((x + r.uniform(-1, 1), y - 0.1, z + r.uniform(-1, 1)), 0.08)], (0.055, 0.045, 0.034), 0.35, 6)
    for i in range(7):
        f = i * 0.9
        d.trubka([((sin(f) * 1.0, 0.6, cos(f) * 0.9), 0.05), ((sin(f) * 1.7, 3.0 + 0.4 * (i % 3), cos(f) * 1.5), 0.035)], DREVO2, 0.4, 5)
    for i in range(6):
        f = i * 1.1
        d.balvan((sin(f) * 1.7, 0.45, cos(f) * 1.5), (0.28, 0.12, 0.24), (1.0, 0.30, 0.03), 1.0, 1, 0.3, 2, i)
    d.trubka([((3.0, 0, 0.8), 0.09), ((3.0, 2.7, 0.8), 0.06)], DREVO, 0.4, 6)
    d.balvan((3.0, 2.85, 0.84), (0.21, 0.27, 0.24), (0.075, 0.075, 0.045), 0.35, 2, 0.12)
    return d.rotace([(0.25, 2.9), (0.26, 3.05), (0.14, 3.25), (0.01, 3.32)], ZELEZO, 0.7, 10, (3.0, 0, 0.8))


@dil('enti_misa_zlata', 'enti_misa_zelena', c=[(1.0, 0.70, 0.22), (0.40, 1.0, 0.42)])
def enti_misa(c):
    """Kamenná nádoba s vodou, která svítí (Studánkov)."""
    b = SKALA['fangorn']
    d = Dil().rotace([(0.9, 0), (0.55, 0.5), (0.45, 1.2), (0.95, 1.8), (1.25, 2.3), (1.15, 2.45), (1.0, 2.3)], s_(b, 1.3), 0.42, 14, tvar=lambda f: 1 + 0.05 * sin(5 * f))
    return d.rotace([(0.02, 2.34), (1.08, 2.32)], c, 1.0, 14, tma=0)


# ================= Erebor =================
@dil('thror_zlaty')
def thror_zlaty():
    """Obrovská zlatá socha krále pod Horou."""
    d = knihovna.trp_socha((0.42, 0.23, 0.045), (0.74, 0.42, 0.09))
    for q in d.B:
        q[:, 3] = 0.78
    return d


@dil('cerny_sip')
def cerny_sip():
    """Trpasličí větrná kuše s černým šípem."""
    Z = (0.05, 0.05, 0.055)
    d = Dil().rotace([(1.5, 0), (1.4, 0.4), (0.7, 0.6), (0.5, 1.8), (0.7, 2.1)], KAMEN['erebor'], 0.42, 8, uhel=22)
    d.kvadr((0, 2.1, 0), (0.5, 0.42, 4.2), DREVO, 0.42, 0.06, (-0.35, 0, 0))
    for s in (-1, 1):
        for q in (0.0, 0.45):
            d.trubka([((s * 0.2, 2.9 + q, 1.6), 0.14), ((s * 1.5, 3.2 + q, 1.5), 0.12), ((s * 2.5, 3.0 + q, 0.7), 0.06)], BRONZ, 0.74, 6)
            d.trubka([((s * 2.5, 3.0 + q, 0.7), 0.02), ((0, 2.35 + q, -1.0), 0.02)], (0.4, 0.36, 0.28), 0.3, 4)
    d.trubka([((0, 2.15, -1.6), 0.07), ((0, 4.1, 3.4), 0.07)], Z, 0.78, 7)
    return d.rotace([(0.22, 0), (0.05, 0.6), (0.01, 1.1)], Z, 0.8, 4, (0, 4.05, 3.3), None, 0, 20, (pi / 2 - 0.38, 0, 0))


# ================= Cirith Ungol =================
@dil('strazce')
def strazce():
    """Hlídač: sedící postava se třemi spojenými těly a třemi supími hlavami."""
    b = s_(KAMEN['mordor'], 1.7)
    d = Dil().kvadr((0, 0, 0), (3.6, 1.0, 3.4), s_(b, 0.8), 0.42, 0.14).kvadr((0, 1.0, -0.2), (2.7, 1.5, 2.2), b, 0.42, 0.12)
    d.kvadr((0, 1.0, -1.1), (3.0, 4.6, 0.6), s_(b, 0.85), 0.42, 0.14, uzsi=0.75)
    for u in (0, 2 * pi / 3, -2 * pi / 3):
        q = Dil()
        q.balvan((0, 3.7, 0.25), (0.72, 1.35, 0.60), b, 0.42, 2, 0.10, 1.2, 2, 0)
        q.trubka([((0, 4.7, 0.3), 0.40), ((0, 5.35, 0.75), 0.27), ((0, 5.75, 0.95), 0.31)], b, 0.42, 9)
        q.balvan((0, 5.85, 1.05), (0.30, 0.31, 0.40), b, 0.42, 2, 0.06, 1, 1, 0)
        q.trubka([((0, 5.86, 1.30), 0.20), ((0, 5.80, 1.75), 0.13), ((0, 5.45, 2.0), 0.02)], s_(b, 0.7), 0.5, 7)  # zobák
        for s in (-1, 1):
            q.balvan((s * 0.21, 5.96, 1.25), (0.075, 0.06, 0.09), (1.0, 0.16, 0.03), 1.0, 1, 0)
            q.trubka([((s * 0.62, 4.4, 0.35), 0.24), ((s * 0.82, 3.4, 0.8), 0.19), ((s * 0.55, 2.7, 1.35), 0.15)], b, 0.42, 7)
            for i in range(3):
                q.trubka([((s * 0.55 + (i - 1) * 0.11, 2.7, 1.38), 0.08), ((s * 0.55 + (i - 1) * 0.14, 2.4, 1.68), 0.02)], s_(b, 0.6), 0.5, 5)
        d.vloz(q, (0, 0, 0), 1, u)
    return d


@dil('vez_ungol')
def vez_ungol():
    """Věž Cirith Ungolu: tři stupně přilepené na skálu, dva kamenné rohy a rudé světlo."""
    b = s_(KAMEN['mordor'], 1.25)
    d = Dil()
    for R, y, h, z in ((9.5, -1, 13, 0), (7.0, 11, 12, -1.6), (4.4, 22, 14, -2.8)):
        d.rotace([(R * 1.12, y), (R, y + 2), (R * 0.90, y + h - 1.5), (R * 1.04, y + h - 0.8), (R * 1.04, y + h)], b, 0.45, 9, (0, 0, z), uhel=20)
        for i in range(9):
            f = i * 2 * pi / 9 + 0.35
            d.trubka([((sin(f) * R * 1.02, y + h - 0.8, cos(f) * R * 1.02 + z), 0.45), ((sin(f) * R * 1.20, y + h + 1.2, cos(f) * R * 1.20 + z), 0.28), ((sin(f) * R * 1.10, y + h + 3.2, cos(f) * R * 1.10 + z), 0.02)], s_(b, 0.8), 0.45, 5)
            if i % 2:
                g = f + pi / 9
                d.kvadr((sin(g) * R * 0.96, y + h * 0.45, cos(g) * R * 0.96 + z), (0.5, 1.7, 0.5), (1.0, 0.24, 0.03), 1.0, 0.04, (0, g, 0))
    for s in (-1, 1):
        d.trubka([((s * 2.9, 35, -2.8), 1.1), ((s * 5.0, 39, -2.6), 0.85), ((s * 5.2, 44, -2.2), 0.5), ((s * 3.6, 48.5, -1.8), 0.03)], b, 0.45, 7)
    return d.balvan((0, 38.2, -2.8), (1.5, 2.0, 1.5), (1.0, 0.13, 0.03), 1.0, 2, 0.08, 1, 1, 0)


@dil('galadrielino_svetlo')
def galadrielino_svetlo():
    """Lahvička s hvězdným světlem ležící na kameni."""
    d = Dil().balvan((0, 0.35, 0), (0.9, 0.6, 0.8), SKALA['ungol'], 0.42, 2, 0.35, 1, 4)
    d.rotace([(0.02, 0.9), (0.13, 1.0), (0.17, 1.3), (0.08, 1.6), (0.10, 1.72)], (0.80, 0.95, 1.0), 1.0, 9, tma=0)
    for i in range(12):
        y = 1 - 2 * (i + 0.5) / 12
        f, q = i * 2.4, math.sqrt(1 - y * y)
        s = A((cos(f) * q, y, sin(f) * q))
        d.trubka([(A((0, 1.3, 0)) + s * 0.15, 0.03), (A((0, 1.3, 0)) + s * (0.6 + 0.35 * (i % 2)), 0.004)], (0.65, 0.88, 1.0), 1.0, 4, tma=0)
    return d


# ================= Minas Tirith =================
@dil('grond')
def grond():
    """Grond: beranidlo s vlčí hlavou na řetězech, z tlamy šlehá oheň. 15 m dlouhý."""
    Z = (0.050, 0.047, 0.050)
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 2.2, 1.3, 0), (0.6, 0.7, 12), DREVO2, 0.42, 0.08)
        for z in (-4.8, -1.6, 1.6, 4.8):
            d.rotace([(1.25, -0.25), (1.35, 0), (1.25, 0.25)], DREVO2, 0.42, 16, (s * 2.75, 1.3, z), None, 0, 30, (0, 0, pi / 2)), d.rotace([(0.4, -0.35), (0.4, 0.35)], Z, 0.7, 8, (s * 2.75, 1.3, z), None, 0, 30, (0, 0, pi / 2))
        for z in (-4.5, 0, 4.5):
            d.trubka([((s * 2.2, 1.8, z), 0.28), ((s * 1.6, 5.5, z), 0.24), ((s * 0.1, 8.2, z), 0.22)], DREVO, 0.42, 7)
            d.trubka([((s * 1.75, 5.3, z), 0.30), ((s * 2.9, 6.6, z), 0.16), ((s * 3.0, 7.8, z), 0.01)], Z, 0.7, 6)
        for z in (-3.0, 2.6):
            d.trubka([((s * 0.6, 7.4, z), 0.07), ((s * 0.85, 4.3, z), 0.07)], Z, 0.7, 5)
    d.trubka([((0, 8.2, -5.5), 0.28), ((0, 8.2, 5.5), 0.28)], DREVO, 0.42, 7)
    d.trubka([((0, 3.6, -5.4), 0.85), ((0, 3.7, 0), 1.0), ((0, 3.8, 5.0), 1.1)], Z, 0.66, 12)
    for z in (-4.6, -1.8, 1.0, 3.8):
        d.rotace([(1.12, -0.2), (1.25, 0), (1.12, 0.2)], s_(Z, 1.8), 0.72, 14, (0, 3.7, z), sklon=(pi / 2, 0, 0))
    # vlčí hlava
    d.balvan((0, 4.0, 6.4), (1.45, 1.35, 1.7), Z, 0.68, 3, 0.06, 1, 1, 0)
    d.trubka([((0, 4.2, 7.2), 1.05), ((0, 4.0, 8.6), 0.72), ((0, 3.95, 9.4), 0.52)], Z, 0.68, 10, plochy=0.75), d.trubka([((0, 3.0, 6.8), 0.75), ((0, 2.45, 8.2), 0.52), ((0, 2.35, 9.0), 0.34)], Z, 0.68, 9, plochy=0.6)
    d.balvan((0, 3.25, 7.9), (0.55, 0.42, 1.0), (1.0, 0.36, 0.04), 1.0, 2, 0.2)
    for s in (-1, 1):
        d.trubka([((s * 0.95, 4.9, 5.9), 0.42), ((s * 1.3, 6.1, 5.3), 0.24), ((s * 1.4, 6.9, 4.7), 0.02)], Z, 0.68, 6), d.balvan((s * 0.78, 4.62, 7.45), (0.24, 0.15, 0.24), (1.0, 0.42, 0.05), 1.0, 1, 0)
        d.trubka([((s * 0.9, 4.85, 6.9), 0.24), ((s * 0.75, 4.95, 7.9), 0.17)], Z, 0.68, 6)
        for i in range(5):
            d.trubka([((s * (0.62 - 0.05 * i), 3.65, 7.4 + i * 0.42), 0.12), ((s * (0.62 - 0.05 * i), 3.1 if i != 3 else 2.7, 7.45 + i * 0.42), 0.01)], KOST, 0.5, 5)
            d.trubka([((s * (0.55 - 0.05 * i), 2.7, 7.3 + i * 0.38), 0.10), ((s * (0.55 - 0.05 * i), 3.15, 7.35 + i * 0.38), 0.01)], KOST, 0.5, 5)
    return d


@dil('oblehaci_vez')
def oblehaci_vez():
    """Obléhací věž z Mordoru: 17 m, pobitá železem, nahoře spouštěcí most."""
    r = random.Random(6)
    d = Dil()
    for s in (-1, 1):
        for z in (-2.0, 2.0):
            d.trubka([((s * 2.6, 0.6, z * 1.2), 0.30), ((s * 1.9, 17, z), 0.22)], DREVO2, 0.42, 6)
            d.rotace([(1.1, -0.22), (1.2, 0), (1.1, 0.22)], DREVO2, 0.42, 14, (s * 3.0, 1.1, z), None, 0, 30, (0, 0, pi / 2))
    for i in range(5):
        y, w = 1.6 + i * 3.1, 5.2 - i * 0.30
        d.kvadr((0, y, 0), (w, 0.25, 4.9 - i * 0.2), DREVO, 0.42, 0.05)
        for k in range(6):
            x = -w / 2 + 0.45 + k * (w - 0.9) / 5
            if r.random() < 0.86:
                d.kvadr((x, y + 0.2, 2.35 - i * 0.09), (w / 6.4, r.uniform(2.3, 2.9), 0.14), s_(ZELEZO, r.uniform(0.5, 1.0)) if r.random() < 0.6 else DREVO2, 0.6 if r.random() < 0.6 else 0.42, 0.03, (0, 0, r.uniform(-0.05, 0.05)))
        for s in (-1, 1):
            d.kvadr((s * (w / 2 - 0.05), y + 0.2, 0), (0.14, 2.7, 4.2 - i * 0.2), s_(DREVO2, r.uniform(0.6, 1.1)), 0.42, 0.04)
    d.kvadr((0, 15.0, 2.6), (3.4, 4.2, 0.2), DREVO, 0.42, 0.05, (-0.5, 0, 0))
    for x in (-1.5, -0.5, 0.5, 1.5):
        d.trubka([((x, 18.4, 4.6), 0.12), ((x, 19.6, 5.4), 0.01)], ZELEZO, 0.7, 5)
    for y in (6.0, 12.2):
        d.kvadr((0, y, 2.52), (0.9, 0.9, 0.12), (1.0, 0.35, 0.05), 1.0, 0.05)
    return d


@dil('trun_gondor')
def trun_gondor():
    """Trůn králů Gondoru vysoko na schodech, pod ním černé křeslo správce, za ním Bílý strom."""
    b = KAMEN['gondor']
    d = Dil()
    for i in range(9):
        d.kvadr((0, i * 0.34, -i * 0.55), (8.4 - i * 0.55, 0.36, 7.4 - i * 0.55), s_(b, 0.86 + 0.04 * (i % 2)), 0.36, 0.05)
    d.kvadr((0, 3.0, -4.6), (2.2, 1.0, 1.8), s_(b, 1.1), 0.34, 0.1), d.kvadr((0, 3.0, -5.5), (2.5, 5.6, 0.6), b, 0.34, 0.14, uzsi=0.7)
    for s in (-1, 1):
        d.kvadr((s * 1.2, 3.0, -4.6), (0.45, 1.9, 1.8), b, 0.34, 0.08)
        d.rotace([(0.75, 0), (0.6, 0.6), (0.45, 1.2), (0.42, 7.8), (0.8, 8.6)], (0.045, 0.045, 0.052), 0.55, 12, (s * 3.4, 0, -5.6))
        d.trubka([((s * 0.6, 8.4, -5.5), 0.16), ((s * 1.5, 9.6, -5.5), 0.13), ((s * 1.6, 11.0, -5.6), 0.02)], (0.6, 0.6, 0.66), 0.76, 6)
    d.trubka([((0, 5.0, -5.15), 0.09), ((0, 7.4, -5.15), 0.05)], (0.8, 0.8, 0.86), 0.8, 5)
    for x, y0, y1 in ((0.7, 5.8, 7.0), (0.45, 6.4, 7.4), (0.8, 5.4, 6.2)):
        for s in (-1, 1):
            d.trubka([((0, y0, -5.15), 0.05), ((s * x * 0.7, (y0 + y1) / 2, -5.15), 0.045), ((s * x, y1, -5.15), 0.02)], (0.8, 0.8, 0.86), 0.8, 5)
    d.kvadr((0, 0.34, 3.0), (1.3, 0.7, 1.1), (0.03, 0.03, 0.035), 0.5, 0.06), d.kvadr((0, 0.34, 2.5), (1.3, 2.2, 0.25), (0.03, 0.03, 0.035), 0.5, 0.06)
    return d


@dil('hranice')
def hranice():
    """Denethorova hranice v domě správců."""
    r = random.Random(3)
    d = Dil().kvadr((0, 0, 0), (3.6, 0.5, 2.2), s_(KAMEN['gondor'], 0.6), 0.36, 0.1)
    for i in range(4):
        for k in range(6):
            q = -1.4 + k * 0.56 if i % 2 == 0 else -0.85 + k * 0.34
            a, b_ = ((q, 0.62 + i * 0.27, -1.05), (q, 0.62 + i * 0.27, 1.05)) if i % 2 == 0 else ((-1.6, 0.62 + i * 0.27, q), (1.6, 0.62 + i * 0.27, q))
            d.trubka([(a, 0.13), (b_, 0.12)], s_(DREVO, r.uniform(0.5, 1.1)), 0.42, 6)
    for i in range(8):
        d.balvan((r.uniform(-1.4, 1.4), 0.9, r.uniform(-0.9, 0.9)), (0.3, 0.2, 0.25), OHEN, 1.0, 1, 0.3, 2, i)
    return d


# ================= Mordor =================
@dil('zub_vez')
def zub_vez():
    """Věž Zubů u Černé brány, 34 m, nahoře ozubená koruna."""
    b = s_(KAMEN['mordor'], 1.05)
    d = Dil().rotace([(6.4, -1), (5.4, 3), (4.4, 12), (3.9, 22), (5.2, 25), (5.4, 27.5), (4.4, 28)], b, 0.48, 8, uhel=20, tvar=lambda f: 1 + 0.05 * cos(4 * f))
    for i in range(8):
        f = i * pi / 4
        d.trubka([((sin(f) * 5.0, 26, cos(f) * 5.0), 0.85), ((sin(f) * 6.0, 29.5, cos(f) * 6.0), 0.62), ((sin(f) * 5.0, 34 + 1.5 * (i % 2), cos(f) * 5.0), 0.03)], s_(b, 0.8), 0.48, 6)
        d.trubka([((sin(f) * 6.0, -0.5, cos(f) * 6.0), 0.9), ((sin(f) * 4.7, 11, cos(f) * 4.7), 0.45), ((sin(f) * 4.1, 21, cos(f) * 4.1), 0.30)], s_(b, 0.85), 0.48, 6)
        for y in (8, 15, 25.4):
            if (i + y) % 3 < 2:
                R = 4.95 - y * 0.05 if y < 20 else 5.35
                d.kvadr((sin(f + pi / 8) * R * 0.95, y, cos(f + pi / 8) * R * 0.95), (0.45, 1.6, 0.5), (1.0, 0.27, 0.03), 1.0, 0.04, (0, f + pi / 8, 0))
    return d


@dil('sammath_naur')
def sammath_naur():
    """Vchod do Pukliny osudu: brána ve svahu, za ní záře ohně, dolů teče láva."""
    b = SKALA['mordor']
    d = Dil()
    for x, y, z, r in ((-6.5, 4, -3, 5.5), (6.5, 4.5, -3, 5.5), (0, 12.5, -4, 6.5), (-9, 0.5, -1, 4), (9, 0.5, -1, 4)):
        d.balvan((x, y, z), (r, r * 1.15, r * 0.75), b, 0.42, 3, 0.45, 0.35, int(x + 20), 0.5)
    d.kvadr((0, 0, -2.6), (7.4, 9, 0.6), (1.0, 0.30, 0.03), 1.0, 0.1)
    for s in (-1, 1):
        d.kvadr((s * 3.2, 0, -0.6), (1.5, 8.2, 1.8), s_(KAMEN['mordor'], 1.5), 0.45, 0.14, uzsi=0.8), d.trubka([((s * 3.1, 7.6, -0.3), 0.7), ((s * 1.9, 9.6, -0.1), 0.6), ((0, 10.6, 0), 0.55)], s_(KAMEN['mordor'], 1.5), 0.45, 8)
        d.trubka([((s * 3.4, 8.0, 0.2), 0.4), ((s * 4.6, 10.4, 0.6), 0.25), ((s * 4.4, 12.6, 0.8), 0.02)], s_(KAMEN['mordor'], 1.2), 0.45, 6)
    d.kvadr((0, 0.0, 1.2), (1.5, 0.16, 6.5), (1.0, 0.36, 0.04), 1.0, 0.06)
    schody(d, 4, 6.4, 0.24, 0.7, s_(KAMEN['mordor'], 1.4), (0, 0, 1.4))
    return d
