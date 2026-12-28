"""Hra 2 – realistické díly map: stromy, keře, bažina, kameny, sochy, domy a drobné věci. Přepíše stejnojmenné staré díly z knihovna.py a znama.py
(mapy.py ho načítá jako poslední). Listí, jehličí, rákos, kapradí, břečťan a pavučiny jsou karty z 3d/textury/karty.py (Dil.karta), sochy jsou
z postav v modely/nep zjednodušené do kamene. PATA = drobnosti, které se samy rozsypou u stěn.
"""
import base64
import json
import random

import numpy as np

import knihovna
import cesta  # noqa: F401 – nejdřív staré díly, aby je tyhle nahradily
import znama
from math import atan2 as math_atan2

from dilna import BREH, KOREN, PATA, SKALA_, A, Dil, cos, fbm, ico, pi, sin, sum3
from knihovna import BRONZ, DREVO, DREVO2, KAMEN, KNIH, KOST, SKALA, ZELEZO, ZLATO, VECI, dil, s_

LIST, JEHL, VETVICKY, RAKOS, KAPR, LISEJNIK, BRECTAN, PAVUCINA, MECH, BAHNO, SINDEL, OKNO = 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 31
KURA_, DREVO_, KOV_, LATKA_ = 10, 9, 11, 12
ZEL_LIST, ZEL_LES, ZLUTY_LIST = (0.085, 0.120, 0.034), (0.050, 0.075, 0.024), (0.26, 0.150, 0.035)
smer = lambda f, y=0.0: A([sin(f), y, cos(f)])


def jedn(v):
    v = A(v, float)
    return v / (np.linalg.norm(v) or 1)


# ================= listí a stromy =================
def trs(d, p, R, b, r, n=9, num=LIST, stred=None, dolu=-0.25, sirka=0.95):
    """Trs větévek z jednoho místa do všech stran; světlo se počítá od středu koruny, aby byla měkká a plná."""
    p = A(p, float)
    f0 = r.uniform(0, 6.3)
    for i in range(n):
        y = 1 - (1 - dolu) * (i + 0.5) / n
        o = jedn(smer(f0 + i * 2.39996 + r.uniform(-0.3, 0.3)) * (1 - min(0.98, abs(y)) ** 2) ** 0.5 + A([0, y, 0]))
        w = jedn(np.cross(o, [r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)]))
        l = R * r.uniform(0.95, 1.35)
        c = p + o * l * 0.6
        nn = jedn(o * 0.6 + (jedn(c - stred) if stred is not None else o)) + A([0, 0.25, 0])
        d.karta(num, p - o * l * 0.10, o, w, l * sirka, l, s_(b, r.uniform(0.72, 1.28) * (0.80 + 0.25 * max(-0.6, nn[1]))), nn)
    return d


def listi(d, p, R, b, seed, plochost=0.6, sit=2):
    return trs(d, p, R, s_(b, 1.35), random.Random(int(seed * 31) + 7), 11 if sit > 1 else 7)


knihovna.listi = listi


def kura(d, body, b, n=9, hrb=0.30, mech=0.0, seed=0):
    """Kmen nebo větev s kůrou; mech = kolik je zeleného porostu na horní a severní straně."""
    zel = (0.050, 0.072, 0.022)

    def bar(p):
        k = max(0.0, min(1.0, mech * (0.55 + 1.7 * float(sum3(A([p]), 0.9, seed)[0]) - p[1] * 0.03)))
        return tuple(x + (y - x) * k for x, y in zip(b, zel))
    d.mat(KURA_).trubka(body, bar if mech else b, 0.48, n, hrb=hrb, spina=lambda P: np.clip(-fbm(P * A([1, 0.3, 1]), 2.4, 2, 1) * 1.3, 0, 0.7)).mat()
    return d


def kmen(d, h, q, b, r, koreny=6, ohyb=0.6, n=12, mech=0.0, kusu=8):
    f0 = r.uniform(0, 6.3)
    B = []
    for i in range(kusu + 1):
        t = i / kusu
        o = ohyb * t
        B.append(((sin(f0 + t * 3.4) * o, h * t - (0.35 if i == 0 else 0), cos(f0 + t * 4.3) * o), q * ((1.55 if i == 0 else 1.12 if i == 1 else 1.0) * (1 - 0.62 * t))))
    # hladký kmen: body mezi tím dopočítá šum v kůře
    kura(d, B, b, n, 0.32, mech, r.randrange(9))
    for i in range(koreny):
        f = f0 + i * 2 * pi / koreny + r.uniform(-0.35, 0.35)
        l, z = q * r.uniform(2.4, 4.4), r.uniform(-0.5, 0.5)
        kura(d, [(smer(f) * q * 0.45 + A([0, q * 1.7, 0]), q * 0.42), (smer(f) * q * 1.15 + A([0, q * 0.62, 0]), q * 0.36), (smer(f + z * 0.5) * l * 0.62 + A([0, q * 0.10, 0]), q * 0.24), (smer(f + z) * l + A([0, -q * 0.22, 0]), q * 0.07)], b, 8, 0.3, mech)
    return B


def vetev(d, p, s, l, q, b, r, hloub, konce, zvedej=0.12, n=8, mech=0.0, kriv=0.42):
    """Křivá větev s odnožemi; do konce zapíše (bod, směr, délka) pro listí."""
    B, p, s = [(A(p, float), q)], A(p, float), jedn(s)
    k = 5
    for i in range(k):
        s = jedn(s + A([r.uniform(-1, 1), r.uniform(-0.6, 0.6), r.uniform(-1, 1)]) * kriv + A([0, zvedej, 0]))
        p = p + s * l / k
        B.append((p, q * (1 - 0.80 * (i + 1) / k)))
    kura(d, B, b, n if q > 0.09 else 5, 0.24, mech)
    konce.append((p, s, l))
    if hloub > 0:
        for i in range(2 + (hloub > 1)):
            o, _ = B[2 + (i * 2) % 3]
            t = jedn(s * 0.7 + A([r.uniform(-1, 1), r.uniform(-0.25, 0.6), r.uniform(-1, 1)]))
            vetev(d, o, t, l * r.uniform(0.50, 0.72), q * 0.46, b, r, hloub - 1, konce, zvedej, n, mech, kriv)
    return B


@dil('strom_elf0', 'strom_elf1', b=[ZLUTY_LIST, ZEL_LIST], seed=[3, 8])
def strom_list(b, seed):
    """Listnatý strom Roklinky (buk): šedá hladká kůra, široká koruna."""
    d, r, L = Dil(), random.Random(seed), []
    K = (0.135, 0.122, 0.105)
    B = kmen(d, 7.2, 0.40, K, r, 6, 0.7, 12, 0.35)
    for i in range(7):
        vetev(d, B[3 + i % 5][0], smer(i * 2.4 + r.uniform(-0.3, 0.3), 0.55), r.uniform(2.3, 3.3) * (1 - 0.05 * i), 0.17, K, r, 1, L)
    st = A([0, 6.0, 0])
    for i, (p, s, l) in enumerate(L + [(A(B[-1][0]), A([0, 1, 0]), 2)]):
        trs(d, p, r.uniform(1.25, 1.75), s_(b, r.uniform(0.8, 1.2)), r, 7, LIST, st)
    return d


@dil('borovice0', 'borovice1', 'borovice_snih', h=[10, 13.5, 10.5], b=[(0.040, 0.066, 0.036), (0.034, 0.058, 0.034), (0.045, 0.064, 0.050)])
def smrk(h, b):
    """Smrk: patra dlouhých převislých větví, dole uschlé pahýly."""
    d, r = Dil(), random.Random(int(h * 7))
    kura(d, [((0, -0.3, 0), 0.40), ((0.03, h * 0.12, 0), 0.27), ((0.06, h * 0.45, 0.03), 0.19), ((0, h * 0.80, 0.04), 0.09), ((0, h, 0), 0.02)], (0.070, 0.052, 0.038), 10, 0.25)
    for i in range(7):
        f, y = i * 2.4, r.uniform(0.7, 1.9)
        kura(d, [(A([0, y, 0]), 0.04), (smer(f) * r.uniform(0.6, 1.1) + A([0, y - 0.1, 0]), 0.012)], (0.060, 0.048, 0.038), 4, 0)
    n = int(h * 1.25)
    for i in range(n):
        t = i / (n - 1)
        y = 1.7 + (h - 2.3) * t ** 0.92
        R = (0.28 * h * (1 - t) ** 0.85 + 0.45) * r.uniform(0.85, 1.1)
        for k in range(7 if t < 0.5 else 5):
            f = i * 1.1 + k * 2 * pi / (7 if t < 0.5 else 5) + r.uniform(-0.25, 0.25)
            l = R * r.uniform(0.82, 1.15)
            o = jedn(smer(f, 0.25 - 0.75 * (1 - t) - r.uniform(0, 0.2)))
            u = np.cross([0, 1, 0], o)
            v = jedn(np.cross(o, u))
            for s in (-1, 1):  # dvě karty do střechy: větev má tloušťku z každé strany
                q = jedn(jedn(u) * 0.86 + v * 0.5 * s)
                d.karta(JEHL, A([0, y, 0]) + smer(f) * 0.05, o, q, l * 0.98, l, s_(b, r.uniform(0.7, 1.25) * (0.72 + 0.4 * t)), smer(f, 0.75))
    for k in range(3):
        d.karta(JEHL, (0, h - 1.5, 0), (0, 1, 0), smer(k * 1.05), 1.1, 1.9, b, smer(k * 1.05 + 1.57, 0.6))
    return d


@dil('mrtvy0', 'mrtvy1', 'mrtvy_snih', 'mrtvy_popel', seed=[2, 5, 9, 12], b=[(0.092, 0.080, 0.066), (0.070, 0.060, 0.051), (0.12, 0.112, 0.105), (0.034, 0.029, 0.027)])
def mrtvy(seed, b):
    """Uschlý strom: pokroucený kmen, ulomené větve, chomáče holých větviček."""
    d, r, L = Dil(), random.Random(seed), []
    B = kmen(d, r.uniform(4.6, 5.8), 0.38, b, r, 6, 1.1, 11)
    for i in range(6):
        vetev(d, B[3 + i % 5][0], smer(i * 2.4 + r.uniform(-0.4, 0.4), 0.45), r.uniform(1.7, 2.9), 0.16, b, r, 1, L, 0.05, 7, 0, 0.62)
    for p, s, l in L:
        for k in range(2):
            d.karta(VETVICKY, p - s * 0.25, s + A([r.uniform(-0.5, 0.5) for _ in range(3)]), [r.uniform(-1, 1) for _ in range(3)], 1.5, 1.5, s_(b, 0.95), s + A([0, 0.5, 0]))
    kura(d, [(A(B[-1][0]), 0.13), (A(B[-1][0]) + A([0.05, 0.35, 0]), 0.07), (A(B[-1][0]) + A([0.12, 0.7, 0.03]), 0.01)], s_(b, 1.2), 5, 0.6)
    return d


@dil('prastary0', 'prastary1', 'prastary2', seed=[1, 4, 7], q=[1.15, 0.9, 1.5])
def prastary(seed, q):
    """Prastarý strom Fangornu a Hvozdu: mohutný kmen s kořeny, mech, břečťan, visící lišejník."""
    b = (0.080, 0.064, 0.046)
    d, r, L = Dil(), random.Random(seed), []
    B = kmen(d, 14, q, b, r, 8, 2.0, 16, 1.0, 9)
    for i in range(6):
        vetev(d, B[3 + i % 6][0], smer(i * 2.4 + seed, 0.35), r.uniform(3.6, 5.6), q * 0.30, b, r, 1, L, 0.10, 9, 0.9, 0.55)
    st = A([0, 9.5, 0])
    for i, (p, s, l) in enumerate(L):
        if i % 4 != 3:
            trs(d, p, r.uniform(1.7, 2.4), s_(ZEL_LES, r.uniform(0.7, 1.15)), r, 7, LIST, st)
        if i % 2:
            d.karta(LISEJNIK, p - s * 1.0 - A([0, 2.3, 0]), (0, 1, 0), smer(r.uniform(0, 3)), 1.0, 2.4, (0.066, 0.078, 0.042), s + A([0, 0.3, 0]))
    for i in range(11):  # břečťan šplhá od země: třepený konec je nahoře, rovný schovaný u kořenů
        f, h = i * 2.4 + seed, r.uniform(1.6, 4.6)
        k = min(8, int((h + 1) / 14 * 9))
        c, z = A(B[k][0]), A(B[0][0])
        hor, dol = A([c[0], h, c[2]]) + smer(f) * (B[k][1] * 1.10 + 0.05), A([z[0], -0.1, z[2]]) + smer(f) * (B[0][1] * 1.12 + 0.05)
        d.karta(BRECTAN, hor, dol - hor, smer(f + pi / 2), q * r.uniform(0.75, 1.2), float(np.linalg.norm(dol - hor)), s_((0.040, 0.062, 0.022), r.uniform(0.7, 1.1)), smer(f, 0.35))
    return d


@dil('stena_lesa0', 'stena_lesa1', seed=[3, 6])
def stena_lesa(seed):
    """Neprostupný okraj lesa: kmeny za sebou, spadlé klády, kapradí, závěsy lišejníku."""
    d, r = Dil(), random.Random(seed)
    K = (0.066, 0.054, 0.039)
    for i in range(8):
        x, q = -3.9 + i * 1.12 + r.uniform(-0.3, 0.3), r.uniform(0.28, 0.72)
        z, f, o = r.uniform(-2.6, 0.1), r.uniform(0, 6), r.uniform(0.3, 1.0)
        kura(d, [((x + sin(f + j * 0.7) * o * j / 6, -0.3 + 2.3 * j, z + cos(f + j * 0.6) * o * j / 6), q * (1.5 if j == 0 else 1 - 0.09 * j)) for j in range(7)], K, 10, 0.35, 1.0, i)
        for k in range(3):
            g = r.uniform(0, 6.3)
            kura(d, [((x + sin(g) * q * 0.5, q * 1.3, z + cos(g) * q * 0.5), q * 0.4), ((x + sin(g) * q * 1.4, q * 0.35, z + cos(g) * q * 1.4), q * 0.28), ((x + sin(g) * q * 2.6, -0.1, z + cos(g) * q * 2.6), q * 0.06)], K, 6, 0.3, 1.0)
    kura(d, [((-3.9, 0.5, 0.1), 0.36), ((-0.6, 1.0, 0.35), 0.31), ((3.4, 1.9, -0.1), 0.22)], K, 9, 0.35, 1.3, 4)
    for i in range(7):
        trs(d, (r.uniform(-3.6, 3.6), r.uniform(4.0, 11), r.uniform(-1.6, 0.1)), r.uniform(1.5, 2.3), s_(ZEL_LES, r.uniform(0.55, 1.0)), r, 7, LIST, A([0, 6, -4]))
    for i in range(6):
        d.karta(LISEJNIK, (r.uniform(-3.5, 3.5), r.uniform(1.8, 5), r.uniform(-0.6, 0.35)), (0, 1, 0), smer(pi / 2 + r.uniform(-0.6, 0.6)), 1.3, 2.7, (0.064, 0.075, 0.041), (0, 0.3, 1))
    for i in range(9):
        kapr_trs(d, (-3.7 + i * 0.95, 0, r.uniform(-0.3, 0.7)), r.uniform(0.8, 1.25), r, 5)
    return d


@dil('korenovy_oblouk')
def korenovy_oblouk():
    d, r = Dil(), random.Random(4)
    for i, z in enumerate((-0.6, -0.1, 0.35, 0.8)):
        q = (0.62, 0.42, 0.55, 0.34)[i]
        kura(d, [((-4.3 + i * 0.3, -0.4, z * 1.9), q), ((-3.7, 2.2, z), q * 0.8), ((-1.8, 4.6 - i * 0.3, z * 0.7), q * 0.72), ((0.7, 5.4 - 0.2 * i, -z * 0.7), q * 0.66), ((3.0, 3.5, -z), q * 0.74), ((4.2 - i * 0.2, -0.4, -z * 1.9), q)], (0.076, 0.061, 0.042), 11, 0.35, 1.1, i)
    for i in range(7):
        x = -2.6 + i * 0.85
        d.karta(LISEJNIK, (x, 2.9 + 0.9 * sin(i * 2) + (1 - abs(x) / 3) * 0.8, r.uniform(-0.3, 0.3)), (0, 1, 0), smer(pi / 2 + r.uniform(-0.8, 0.8)), 0.95, 1.9, (0.066, 0.079, 0.041), (0, 0.4, 1))
    for x in (-3.0, 0.2, 2.6):
        trs(d, (x, 4.6 - abs(x) * 0.35, 0), 1.0, ZEL_LES, r, 7)
    return d


@dil('parez')
def parez():
    d, r = Dil(), random.Random(6)
    b = (0.082, 0.064, 0.046)
    d.mat(KURA_).rotace([(1.05, -0.25), (0.82, 0.12), (0.70, 0.5), (0.67, 0.9), (0.66, 0.95)], b, 0.48, 26, tvar=lambda f: 1 + 0.12 * sin(5 * f) + 0.05 * sin(11 * f) + 0.03 * sin(23 * f)).mat()
    d.mat(DREVO_).rotace([(0.64, 0.92), (0.60, 0.98), (0.02, 1.0)], (0.17, 0.125, 0.080), 0.46, 26, tvar=lambda f: 1 + 0.10 * sin(5 * f) + 0.05 * sin(11 * f), spina=lambda P: 0.35 * (np.sin(np.hypot(P[:, 0], P[:, 2]) * 60) > 0.2)).mat()
    for i in range(7):  # třísky na lomu
        f = 2.2 + i * 0.13
        d.mat(DREVO_).deska([(-0.05, 0), (0.05, 0), (0.0, r.uniform(0.15, 0.45))], 0.02, (0.19, 0.135, 0.085), 0.46, tuple(smer(f) * 0.56 + A([0, 0.92, 0])), (0, f, 0)).mat()
    for i in range(6):
        f = i * 1.05
        kura(d, [(smer(f) * 0.5 + A([0, 0.5, 0]), 0.24), (smer(f) * 1.05 + A([0, 0.14, 0]), 0.17), (smer(f + 0.2) * 1.75 + A([0, -0.12, 0]), 0.05)], b, 7, 0.3, 0.8)
    return d


@dil('kmen_lezi')
def kmen_lezi():
    d, r = Dil(), random.Random(3)
    b = (0.080, 0.062, 0.045)
    kura(d, [((-3.5, 0.42, 0.05), 0.50), ((-1.6, 0.45, 0.12), 0.46), ((0.9, 0.42, 0), 0.38), ((3.3, 0.36, -0.1), 0.27)], b, 14, 0.30, 0.9, 2)
    d.mat(DREVO_)
    for s, x, q in ((-1, -3.5, 0.44), (1, 3.3, 0.23)):
        for i in range(9):  # rozštípnuté konce
            f = i * 0.7
            d.trubka([((x - s * 0.1, 0.42 + sin(f) * q * 0.6, cos(f) * q * 0.6), 0.09), ((x + s * r.uniform(0.12, 0.45), 0.42 + sin(f) * q * 0.7, cos(f) * q * 0.7), 0.008)], (0.17, 0.12, 0.078), 0.46, 5)
    d.mat()
    L = []
    for x, s in ((-0.5, 1), (1.4, -1), (2.4, 1)):
        vetev(d, (x, 0.6, 0), (0.6, 0.8, s), 1.5, 0.12, b, r, 0, L, 0.1, 6, 0.3, 0.6)
    for p, s, l in L:
        d.karta(VETVICKY, p - s * 0.2, s, (0.3, 0.2, 1), 1.2, 1.2, b, (0, 1, 0))
    for i in range(6):  # choroše
        x = r.uniform(-2.6, 2)
        d.balvan((x, 0.5 + r.uniform(-0.1, 0.2), 0.44), (0.17, 0.035, 0.13), (0.20, 0.135, 0.075), 0.25, 1, 0.2, 2, i, 0.1)
    return kapr_trs(d, (-2.4, 0, -0.7), 0.9, r, 6)


def kapr_trs(d, s, l, r, n=9, b=(0.062, 0.092, 0.030)):
    f0 = r.uniform(0, 6)
    for i in range(n):
        f = f0 + i * 2 * pi / n + r.uniform(-0.25, 0.25)
        m = l * r.uniform(0.8, 1.2)
        d.karta(KAPR, A(s, float) + A([0, -0.05, 0]), smer(f, r.uniform(0.55, 1.15)), smer(f + pi / 2, r.uniform(-0.25, 0.25)), m * 0.72, m, s_(b, r.uniform(0.75, 1.25)), smer(f, 1.4))
    return d


@dil('kapradi')
def kapradi():
    d, r = Dil(), random.Random(2)
    kapr_trs(d, (0, 0, 0), 1.35, r, 10)
    return kapr_trs(d, (0, 0, 0), 0.9, r, 5, (0.075, 0.105, 0.035))


@dil('ker', 'ker_suchy', 'ker_kvet', b=[(0.066, 0.092, 0.030), (0.085, 0.068, 0.050), (0.060, 0.088, 0.036)], t=[0, 1, 2])
def ker(b, t):
    d, r = Dil(), random.Random(3 + t)
    for i in range(6):
        f = i * 1.05
        kura(d, [((0, -0.05, 0), 0.035), (smer(f) * 0.35 + A([0, 0.35, 0]), 0.025), (smer(f + 0.3) * 0.7 + A([0, 0.75, 0]), 0.008)], (0.060, 0.046, 0.035), 4, 0)
    if t == 1:
        for i in range(12):
            f = i * 2.4
            d.karta(VETVICKY, smer(f) * 0.12, smer(f, r.uniform(0.5, 1.8)), smer(f + 1.57, r.uniform(-0.4, 0.4)), 1.25, 1.25, s_(b, r.uniform(0.8, 1.2)), smer(f, 1))
        return d
    for i in range(5):
        trs(d, smer(i * 1.26) * 0.42 + A([0, 0.42 + 0.12 * (i % 2), 0]), 0.62, s_(b, r.uniform(0.85, 1.15)), r, 6, LIST, A([0, 0.1, 0]), -0.1)
    if t == 2:
        for i in range(22):
            o = jedn(smer(i * 2.4, r.uniform(0.1, 1.5)))
            c, u = o * r.uniform(0.85, 1.05) + A([0, 0.35, 0]), jedn(np.cross(o, [0.3, 1, 0.2]))
            v = np.cross(o, u)
            P, T = [c + o * 0.02], []
            for j in range(10):
                g = j * pi / 5
                P.append(c + (u * cos(g) + v * sin(g)) * (0.085 if j % 2 == 0 else 0.030) + o * 0.05 * (j % 2 == 0))
            T = [(0, 1 + j, 1 + (j + 1) % 10) for j in range(10)]
            d.pridej(P, T + [q[::-1] for q in T], (0.52, 0.47, 0.56), 0.22, 80, False, 0.1, tma=0)
    return d


# ================= traviny, houby, bažina =================
def stebla(d, n, R, h, b, sir=0.012, r=None):
    """Trs tenkých ohnutých stébel."""
    r = r or random.Random(1)
    P, T, B = [], [], []
    for i in range(int(n * 2.2)):
        f, l, k, u = r.uniform(0, 6.3), R * r.random() ** 0.7, h * r.uniform(0.45, 1.25), r.uniform(0, 6.3)
        x, o, w = smer(f) * l, smer(f + r.uniform(-0.8, 0.8)) * k * r.uniform(0.15, 0.75), A([cos(u), 0, sin(u)]) * min(sir, 0.022) * r.uniform(0.7, 1.4)
        a = len(P)
        P += [x - w, x + w, x + o * 0.30 + A([0, k * 0.55, 0]) - w * 0.8, x + o * 0.30 + A([0, k * 0.55, 0]) + w * 0.8, x + o + A([0, k * r.uniform(0.75, 1.0), 0])]
        T += [(a, a + 1, a + 3), (a, a + 3, a + 2), (a + 2, a + 3, a + 4)]
        B += [s_(b, r.uniform(0.6, 1.45))] * 5
    P = A(P)
    q = {tuple(np.round(p, 5)): c for p, c in zip(P, B)}
    return d.pridej(P, T + [t[::-1] for t in T], lambda p: q[tuple(np.round(p, 5))], 0.3, 80, False, 0.1, tma=0.55)


knihovna.stebla = stebla
KNIH['trava'] = lambda: stebla(Dil(), 26, 0.8, 0.5, (0.085, 0.115, 0.040))
KNIH['trava_sucha'] = lambda: stebla(Dil(), 24, 0.7, 0.55, (0.17, 0.135, 0.075))
KNIH['trava_snih'] = lambda: stebla(Dil(), 18, 0.6, 0.45, (0.21, 0.185, 0.135))


@dil('rakosi')
def rakosi():
    d, r = Dil(), random.Random(2)
    for i in range(6):
        f = i * 1.05
        d.karta(RAKOS, smer(f) * r.uniform(0.0, 0.45) + A([0, -0.1, 0]), smer(f, 6), smer(f * 1.7 + 1), 1.6, r.uniform(1.6, 2.3), s_((0.125, 0.125, 0.060), r.uniform(0.8, 1.2)), smer(f, 1.3))
    return stebla(d, 10, 0.8, 0.8, (0.095, 0.105, 0.045), r=r)


@dil('houby', 'houby_svit', b=[(0.21, 0.125, 0.070), (0.115, 0.42, 0.33)], a=[0.25, 1.0])
def houby(b, a):
    """Trs hub na mechu: vlnitý klobouk, lupeny, tenká noha."""
    d, r = Dil(), random.Random(5)
    d.mat(MECH).balvan((0, -0.02, 0), (0.62, 0.13, 0.55), (0.055, 0.075, 0.026), 0.42, 2, 0.5, 2, 1).mat()
    for i in range(11):
        f, l, k = i * 2.4, 0.08 + 0.045 * i, r.uniform(0.05, 0.15) * (1.3 if i < 3 else 0.8)
        x, z, h = sin(f) * l, cos(f) * l, k * r.uniform(1.6, 2.9) + 0.06
        dx, dz = sin(f) * h * 0.25, cos(f) * h * 0.25
        d.trubka([((x, 0, z), k * 0.17), ((x + dx * 0.4, h * 0.6, z + dz * 0.4), k * 0.11), ((x + dx, h, z + dz), k * 0.13)], (0.30, 0.26, 0.19), 0.25, 7)
        v = r.uniform(0, 6)
        d.rotace([(k * 0.12, h - k * 0.10), (k * 0.95, h - k * 0.18), (k, h - k * 0.10), (k * 0.82, h + k * 0.18), (k * 0.45, h + k * 0.40), (0.004, h + k * 0.50)], b if a > 0.9 else s_(b, r.uniform(0.7, 1.3)), a, 10, (x + dx, 0, z + dz), lambda g: 1 + 0.07 * sin(3 * g + v) + 0.03 * sin(7 * g), 0, 50, tma=0)
    return d


@dil('kvety_morgul')
def kvety():
    """Bledé květy z údolí Morgul, svítí jen slabě ze středu."""
    d, r = Dil(), random.Random(8)
    stebla(d, 20, 0.8, 0.45, (0.050, 0.062, 0.042), r=r)
    for i in range(11):
        f, l = i * 2.4, 0.18 + 0.06 * i
        x, z, h = sin(f) * l, cos(f) * l, r.uniform(0.45, 0.85)
        o = jedn(smer(f, 0.8))
        c = A([x, h, z]) + o * 0.05
        d.trubka([((x - 0.03, 0, z), 0.012), ((x, h * 0.6, z), 0.010), (c, 0.008)], (0.055, 0.075, 0.045), 0.3, 4)
        u = jedn(np.cross(o, [0.2, 1, 0.4]))
        v = np.cross(o, u)
        P, T = [c], []
        for j in range(6):
            g = j * pi / 3
            e = lambda a, m, y: c + (u * cos(g + a) + v * sin(g + a)) * m + o * y
            q = len(P)
            P += [e(-0.33, 0.075, 0.05), e(-0.2, 0.15, 0.09), e(0, 0.23, 0.05), e(0.2, 0.15, 0.09), e(0.33, 0.075, 0.05)]
            T += [(0, q, q + 1), (0, q + 1, q + 3), (q + 1, q + 2, q + 3), (0, q + 3, q + 4)]
        d.pridej(P, T + [t[::-1] for t in T], (0.36, 0.44, 0.36), 0.22, 80, False, 0.1, tma=0)
        d.balvan(tuple(c + o * 0.03), (0.022, 0.022, 0.022), (0.30, 0.75, 0.45), 1.0, 0, 0)
    return d


@dil('bazina_drn', 'bazina_drn2', seed=[1, 5])
def bazina_drn(seed):
    """Drn trčící z bažiny: bahno, mech, tráva a rákos."""
    d, r = Dil(), random.Random(seed)
    d.mat(BAHNO).balvan((0, -0.12, 0), (1.15, 0.36, 0.95), (0.085, 0.068, 0.046), 0.42, 3, 0.35, 1.2, seed).mat()
    d.mat(MECH).balvan((0.15, 0.02, -0.1), (0.8, 0.30, 0.66), (0.058, 0.074, 0.027), 0.42, 2, 0.4, 1.4, seed + 1).mat()
    q = Dil()
    stebla(q, 16, 0.7, 0.75, (0.12, 0.115, 0.050), r=r)
    d.vloz(q, (0.1, 0.18, 0))
    for i in range(3):
        d.karta(RAKOS, smer(i * 2.1) * 0.35, (r.uniform(-0.1, 0.1), 1, 0), smer(i * 1.05), 1.3, r.uniform(1.3, 1.9), (0.115, 0.112, 0.055), smer(i * 2.1, 1.2))
    return d


@dil('strom_bily')
def strom_bily():
    """Bílý strom na nádvoří Citadely."""
    b = (0.42, 0.40, 0.36)
    d, r, L = Dil(), random.Random(14), []
    B = kmen(d, 5.4, 0.48, b, r, 8, 0.9, 13)
    for i in range(8):
        vetev(d, B[3 + i % 5][0], smer(i * 2.4, 0.55), r.uniform(2.3, 3.4), 0.19, b, r, 1, L, 0.10, 8, 0, 0.55)
    for p, s, l in L:
        for k in range(3):
            d.karta(VETVICKY, p - s * 0.3, s + A([r.uniform(-0.7, 0.7) for _ in range(3)]), [r.uniform(-1, 1) for _ in range(3)], 1.5, 1.5, b, s + A([0, 0.6, 0]))
        for k in range(7):
            c = p + A([r.uniform(-0.6, 0.6), r.uniform(-0.3, 0.6), r.uniform(-0.6, 0.6)])
            d.balvan(tuple(c), (0.05, 0.035, 0.05), (0.62, 0.60, 0.58), 0.22, 0, 0.3, tma=0)
    return d


def zed_brectan(seed):
    d, r = Dil(), random.Random(seed)
    for i in range(12):
        x, y = r.uniform(-1.7, 1.7), r.uniform(0.0, 3.6)
        d.karta(BRECTAN, (x, y, 0.12 + 0.04 * (i % 4)), (r.uniform(-0.15, 0.15), 1, 0.04), (1, 0, r.uniform(-0.2, 0.2)), 1.7, 1.9, s_((0.052, 0.076, 0.028), r.uniform(0.7, 1.25)), (r.uniform(-0.3, 0.3), 0.35, 1))
    return d


KNIH['brectan0'], KNIH['brectan1'] = lambda: zed_brectan(1), lambda: zed_brectan(4)


# ================= kameny =================
def kamen(d, s, r_, b, seed, sit=3, plochy=11, ostre=0.72, hrb=0.30, a=0.46):
    """Lomový kámen: puklé plochy různě velké, oblé jen tam, kde se omlel."""
    P, T = ico(sit)
    r = np.random.default_rng(int(seed * 97) + 11)
    m = 1 + hrb * 0.55 * fbm(P, 0.9, 2, seed * 2.3)
    for _ in range(plochy):
        g = r.normal(size=3)
        g /= np.linalg.norm(g)
        v = r.uniform(0.52, 0.86)
        x = (P * m[:, None]) @ g
        m = np.where(x > v, m * (1 - ostre * (x - v) / np.maximum(x, 0.1)), m)
    m = m + 0.035 * fbm(P, 3.4, 2, seed)
    d.mat(SKALA_).pridej(P * m[:, None] * A(r_, float) + A(s, float), T, b, a, 44, spina=lambda q: 0.45 * np.clip(-fbm(q, 1.6, 2, seed) * 1.6, 0, 1)).mat()
    d.S[-1] = f'm:{SKALA_}'
    return d


def sut(b, seed, n=16, R=1.25):
    """Rozsypaná suť: pár větších kusů a hodně drobných."""
    d, r = Dil(), random.Random(seed)
    for i in range(n):
        q = (0.42 if i < 2 else 0.24 if i < 6 else 0.11) * r.uniform(0.7, 1.25)
        f, l = r.uniform(0, 6.3), R * r.random() ** 0.6 * (0.6 if i < 2 else 1)
        kamen(d, (sin(f) * l, q * 0.32, cos(f) * l), (q, q * r.uniform(0.5, 0.8), q * r.uniform(0.7, 1.1)), s_(b, r.uniform(0.75, 1.25)), seed * 20 + i, 2 if i < 2 else 1, 6, 0.8)
    return d


for _m in SKALA:
    for _i in range(3):
        KNIH[f'kamen_{_m}{_i}'] = lambda m=_m, i=_i: kamen(kamen(Dil(), (0, 0.36, 0), ((1.0, 0.85, 0.9), (1.2, 0.62, 0.85), (0.78, 1.2, 0.8))[i], SKALA[m], i + len(m)), ((0.85, 0.08, 0.5), (-0.8, 0.10, 0.6), (0.6, 0.12, -0.6))[i], (0.34, 0.26, 0.30), SKALA[m], i + 9, 2)
    KNIH[f'suti_{_m}'] = lambda m=_m: sut(SKALA[m], len(m))
for _m in KAMEN:
    KNIH[f'drobky_{_m}'] = lambda m=_m: sut(s_(KAMEN[m], 0.8), len(m) + 3, 11, 0.8)


@dil('menhir0', 'menhir1', h=[3.6, 2.5])
def menhir(h):
    d, r = kamen(Dil(), (0, h * 0.40, 0), (0.80, h * 0.66, 0.48), SKALA['fangorn'], h, 3, 13, 0.8), random.Random(int(h * 3))
    for i in range(4):
        f = i * 1.6
        d.karta(BRECTAN, smer(f) * A([0.72, 0, 0.44]) + A([0, r.uniform(0.0, h * 0.4), 0]), (0, 1, 0), smer(f + pi / 2), 1.0, 1.3, (0.045, 0.066, 0.024), smer(f, 0.4))
    return kapr_trs(d, (0.7, 0, 0.4), 0.7, r, 6)


@dil('koreny_zed')
def koreny_zed():
    """Kořeny lezoucí po zemi od stěny."""
    d, r = Dil(), random.Random(7)
    for i in range(6):
        x, L = r.uniform(-0.7, 0.7), []
        p = A([x, 0.25, -0.4])
        for j in range(5):
            L.append((tuple(p), 0.09 * (1 - j * 0.19)))
            p = p + A([r.uniform(-0.35, 0.35), -0.07, r.uniform(0.15, 0.45)])
        kura(d, L, (0.070, 0.055, 0.038), 6, 0.3, 0.8)
    return d


@dil('listi_zem')
def listi_zem():
    """Spadané listí a větvičky."""
    d, r = Dil(), random.Random(3)
    for i in range(7):
        f = i * 2.4
        d.karta(LIST if i % 2 else VETVICKY, smer(f) * 0.3 + A([0, 0.03 + 0.012 * i, 0]), smer(f, r.uniform(0.0, 0.10)), smer(f + pi / 2), 0.9, 0.9, (0.115, 0.075, 0.035), (0, 1, 0))
    return d


@dil('prkna')
def prkna():
    """Polámaná prkna a trám u zdi."""
    d, r = Dil(), random.Random(9)
    for i in range(5):
        d.kvadr((r.uniform(-0.5, 0.5), 0.02 + i * 0.04, r.uniform(-0.3, 0.5)), (r.uniform(0.7, 1.5), 0.045, r.uniform(0.13, 0.2)), s_(DREVO, r.uniform(0.6, 1.0)), 0.46, 0.01, (r.uniform(-0.08, 0.08), r.uniform(0, 3), r.uniform(-0.12, 0.12)))
    return d


# ================= sochy z postav =================
_POST = {}


def postava(jm, vys, b, sit=0.0, a=0.42, spina=0.35):
    """Postava z modely/nep jako kámen: blízké body se slijí (sit = m v původní velikosti), výška vys."""
    if jm not in _POST:
        s = json.loads((KOREN / 'modely' / 'nep' / f'{jm}.json').read_text(encoding='utf-8'))
        raw = np.frombuffer(base64.b64decode(s['body']), 'u1').reshape(s['n'], -1)
        P = raw[:, :6].copy().view('<i2').astype(float)
        _POST[jm] = P / np.ptp(P[:, 1]), np.frombuffer(base64.b64decode(s['troj']), '<u2').reshape(-1, 3).astype(int)
    P, T = _POST[jm]
    P = P - A([0, P[:, 1].min(), 0])
    sit = sit or 0.021
    k = np.round(P / sit).astype(int)
    _, od, kam = np.unique(k, axis=0, return_index=True, return_inverse=True)
    kam = kam.ravel()
    c = np.zeros((len(od), 3))
    np.add.at(c, kam, P)
    c /= np.bincount(kam)[:, None]
    t = kam[T]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    t = np.unique(np.sort(t, 1), axis=0, return_index=True)[1]
    q = kam[T]
    q = q[(q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2])][t]
    d = Dil()
    d.pridej(c * vys, q, b, a, 58, False, 0.2, spina=lambda p: spina * np.clip(-fbm(p, 1.3, 2, 4) * 1.8, 0, 1), tma=0.2)
    d.S[-1] = 'm:3' if a < 0.6 else f'm:{KOV_}'
    return d


def podstavec(d, w, h, b):
    d.kvadr((0, -0.1, 0), (w * 1.18, h * 0.26 + 0.1, w * 1.12), s_(b, 0.9), 0.42, 0.06).kvadr((0, h * 0.24, 0), (w, h * 0.60, w * 0.94), b, 0.42, 0.05)
    return d.kvadr((0, h * 0.80, 0), (w * 1.12, h * 0.20, w * 1.06), s_(b, 1.08), 0.42, 0.06)


@dil('trp_socha_moria', 'trp_socha_erebor', b=[KAMEN['moria'], KAMEN['erebor']], zl=[BRONZ, ZLATO])
def trp_socha(b, zl):
    """Trpasličí král, 8 m, z jednoho kusu skály."""
    d = podstavec(Dil(), 3.4, 1.5, b)
    d.vloz(postava('durin_film', 6.6, s_(b, 1.35), 0.023), (0, 1.48, 0))
    d.kvadr((0, 0.62, 1.60), (1.9, 0.44, 0.10), zl, 0.74, 0.03, tma=0)
    return d


@dil('gondor_socha')
def gondor_socha():
    b = s_(KAMEN['gondor'], 0.85)
    return podstavec(Dil(), 2.3, 1.85, b).vloz(postava('aragorn', 4.9, b), (0, 1.83, 0))


@dil('elf_socha')
def elf_socha():
    b = s_(KAMEN['elf'], 0.85)
    d = podstavec(Dil(), 1.35, 0.8, b).vloz(postava('glorfindel', 3.1, b), (0, 0.78, 0))
    for i in range(4):
        d.karta(BRECTAN, smer(i * 1.57 + 0.4) * 0.74 + A([0, -0.2, 0]), (0, 1, 0), smer(i * 1.57 + 1.97), 0.95, 1.0, (0.050, 0.074, 0.028), smer(i * 1.57 + 0.4, 0.4))
    return d


@dil('zmrzly0', 'zmrzly1', seed=[1, 2])
def zmrzly(seed):
    """Bojovník Arnoru zmrzlý v ledu i s mečem."""
    r = random.Random(seed)
    d = Dil().vloz(postava(('gondor', 'aragorn')[seed - 1], 2.7, (0.085, 0.105, 0.135), 0.020), (0, 0.12, 0), 1, 0, 1, (0.08, 0, 0.10 * (3 - 2 * seed)))
    d.mat(3)
    for i in range(12):
        f, h = i * 2.4, r.uniform(0.5, 1.9)
        d.rotace([(0.24, -0.2), (0.20, h * 0.4), (0.10, h * 0.8), (0.005, h)], (0.25, 0.36, 0.47), 0.70, 6, tuple(smer(f) * r.uniform(0.4, 0.8)), None, i, 25, (cos(f) * r.uniform(-0.1, 0.35), 0, -sin(f) * r.uniform(-0.1, 0.35)), sumek=0.3, tma=0.1)
    return d.mat().balvan((0, 0.05, 0), (1.0, 0.24, 0.9), (0.34, 0.42, 0.50), 0.16, 3, 0.4, 1.3, seed)


@dil('thror_zlaty')
def thror_zlaty():
    """Obří zlatá socha krále Thróra."""
    d = podstavec(Dil(), 3.2, 1.2, KAMEN['erebor'])
    return d.vloz(postava('durin_film', 6.4, (0.62, 0.36, 0.085), 0.018, 0.80, 0.25), (0, 1.18, 0))


# ================= kosti =================
def lebka(d, s, r, u=0.0, b=KOST):
    """Lebka: klenba, nadočnicové oblouky, jařma, díry očí a nosu, čelist se zuby."""
    q, T_ = Dil(), (0.012, 0.010, 0.008)
    P, T = ico(3 if r > 0.3 else 2)
    H = P * A([0.74, 0.80, 0.98]) + A([0, 0.18, -0.10])
    x, y, z = H[:, 0], H[:, 1], H[:, 2]
    v = np.zeros(len(H))
    for ox, oy, rr, h in ((-0.30, 0.02, 0.24, 0.34), (0.30, 0.02, 0.24, 0.34), (0, -0.30, 0.15, 0.26)):
        v += h * np.exp(-(((x - ox) ** 2 + (y - oy) ** 2) / rr ** 2) ** 1.6) * (z > 0.1)
    v -= 0.10 * np.exp(-((np.abs(x) - 0.30) / 0.24) ** 2 - ((y - 0.30) / 0.10) ** 2) * (z > 0)
    v += 0.24 * np.exp(-((np.abs(x) - 0.72) / 0.18) ** 2 - ((y + 0.15) / 0.4) ** 2) * (z > -0.2)
    H = H - A([[0, 0, 1]]) * v[:, None] * 0.9 - np.column_stack([x * 0.35 * np.clip(-y - 0.1, 0, 1), 0 * x, 0 * x])
    q.pridej(H, T, lambda p: s_(b, 1 - 0.85 * float(min(1, max(np.exp(-((abs(p[0]) - 0.30) ** 2 + (p[1] - 0.02) ** 2) / 0.030), np.exp(-((p[0]) ** 2 * 2 + (p[1] + 0.30) ** 2) / 0.012)) * (p[2] > 0.1)))), 0.35, 70, spina=lambda p: 0.4 * np.clip(-fbm(p, 2.2, 2, 3) * 2, 0, 1), tma=0)
    q.trubka([((-0.50, -0.25, -0.05), 0.09), ((-0.46, -0.72, 0.15), 0.10), ((-0.24, -0.90, 0.62), 0.10), ((0.24, -0.90, 0.62), 0.10), ((0.46, -0.72, 0.15), 0.10), ((0.50, -0.25, -0.05), 0.09)], b, 0.35, 8, tma=0)
    for i in range(8 if r > 0.3 else 0):
        f = (i - 3.5) * 0.19
        for yy, h in ((-0.60, -0.16), (-0.84, 0.15)):
            q.rotace([(0.048, 0), (0.050, h * 0.6), (0.022, h)] if h > 0 else [(0.022, h), (0.050, h * 0.4), (0.048, 0)], s_(b, 1.25), 0.35, 5, (sin(f) * 0.46, yy, 0.26 + cos(f) * 0.44), tma=0)
    d.vloz(q, s, r, u)
    return d


knihovna.lebka = lebka


def kost_(d, a, b, q, r):
    a, b = A(a, float), A(b, float)
    m = (a + b) / 2 + A([r.uniform(-0.03, 0.03), 0.02, r.uniform(-0.03, 0.03)])
    d.trubka([(a, q * 1.5), (a + (b - a) * 0.12, q * 0.95), (m, q * 0.62), (a + (b - a) * 0.88, q * 0.95), (b, q * 1.4)], s_(KOST, r.uniform(0.65, 1.0)), 0.35, 7, tma=0.1)


@dil('kosti')
def kosti():
    d, r = Dil(), random.Random(6)
    for i in range(9):
        f, l, u, h = r.uniform(0, 6.3), r.uniform(0.1, 0.95), r.uniform(0, 3.1), r.uniform(0.14, 0.25)
        c = smer(f) * l + A([0, 0.05, 0])
        kost_(d, c - smer(u) * h, c + smer(u) * h + A([0, r.uniform(0, 0.08), 0]), 0.026, r)
    for i in range(5):  # hrudní koš
        for s in (-1, 1):
            z = i * 0.10 - 0.2
            d.trubka([((0.35, 0.04, z), 0.018), ((0.35 + s * 0.16, 0.10, z), 0.015), ((0.35 + s * 0.19, 0.24, z + 0.02), 0.012), ((0.35 + s * 0.05, 0.31, z + 0.05), 0.008)], s_(KOST, 0.85), 0.35, 5, tma=0.1)
    for i in range(2):
        lebka(d, (sin(i * 2.6 + 0.5) * 0.55, 0.12, cos(i * 2.6 + 0.5) * 0.55), 0.125, i * 2.0, s_(KOST, 0.9))
    return d


@dil('kostra_velka')
def kostra_velka():
    """Kostra veliké šelmy, napůl zapadlá v zemi."""
    d, r = Dil(), random.Random(2)
    b = s_(KOST, 0.72)
    for i in range(13):
        z, R = -3.0 + i * 0.47, 1.25 * (1 - 0.055 * abs(i - 6))
        y = R * 1.35
        d.balvan((0, y, z), (0.17, 0.16, 0.17), b, 0.35, 2, 0.2, 2, i, 0.2).rotace([(0.05, 0), (0.035, 0.22), (0.008, 0.36)], b, 0.35, 6, (0, y + 0.08, z), sklon=(-0.4, 0, 0))
        if 1 < i < 12:
            for s in (-1, 1):
                ul = r.random() < 0.22
                L = [((s * 0.08, y, z), 0.075), ((s * R * 0.72, y * 0.98, z + 0.08), 0.065), ((s * R * 1.05, y * 0.62, z + 0.16), 0.055), ((s * R * 0.95, y * 0.25, z + 0.24), 0.045), ((s * R * 0.55, -0.05, z + 0.30), 0.02)]
                d.trubka(L[:3] if ul else L, s_(b, r.uniform(0.8, 1.1)), 0.35, 8, tma=0.2)
    d.trubka([((0, 1.3, 2.9), 0.16), ((0.05, 1.0, 3.5), 0.15), ((0.15, 0.75, 4.0), 0.15)], b, 0.35, 8)
    return lebka(d, (0.25, 0.60, 4.55), 0.72, 0.25, b)


# ================= sudy, bedny, vozy, stánky =================
@dil('sud')
def sud():
    f_ = lambda f: 1 - 0.018 * (abs(sin(9 * f)) < 0.13) + 0.006 * sin(18 * f)
    d = Dil().mat(DREVO_).rotace([(0.37, 0.0), (0.385, 0.02), (0.455, 0.30), (0.475, 0.56), (0.455, 0.84), (0.385, 1.12), (0.37, 1.14), (0.345, 1.13), (0.345, 1.05), (0.01, 1.05)], s_(DREVO, 0.95), 0.46, 54, tvar=f_, spina=lambda P: 0.5 * (np.abs(np.sin(9 * np.arctan2(P[:, 0], P[:, 2]))) < 0.15)).mat()
    for y, q in ((0.07, 0.402), (0.30, 0.462), (0.80, 0.466), (1.02, 0.412)):
        d.rotace([(q, y), (q + 0.012, y + 0.004), (q + 0.012, y + 0.056), (q, y + 0.06)], s_(ZELEZO, 0.8), 0.62, 28, tma=0)
    return d


@dil('bedna')
def bedna():
    d, r = Dil(), random.Random(4)
    for i in range(5):
        x = -0.40 + i * 0.20
        c = lambda: s_(DREVO, r.uniform(0.70, 1.1))
        for s in (-1, 1):
            d.kvadr((x, 0.04, s * 0.475), (0.190, 0.86, 0.035), c(), 0.46, 0.008).kvadr((s * 0.475, 0.04, x), (0.035, 0.86, 0.190), c(), 0.46, 0.008)
        d.kvadr((x, 0.90, 0), (0.190, 0.035, 0.98), c(), 0.46, 0.008, (0, 0, r.uniform(-0.02, 0.02)))
    for s in (-1, 1):
        for y in (0.06, 0.78):
            d.kvadr((0, y, s * 0.51), (1.03, 0.11, 0.035), DREVO2, 0.46, 0.008).kvadr((s * 0.51, y, 0), (0.035, 0.11, 1.03), DREVO2, 0.46, 0.008)
        d.kvadr((-0.33, 0.16, s * 0.512), (0.10, 0.92, 0.03), DREVO2, 0.46, 0.008, (0, 0, -0.78))
        for t in (-1, 1):
            d.kvadr((s * 0.49, 0.0, t * 0.49), (0.10, 0.95, 0.10), s_(DREVO2, 0.9), 0.46, 0.012)
            for y in (0.11, 0.83):
                d.balvan((s * 0.40, y, t * 0.532), (0.018, 0.018, 0.012), ZELEZO, 0.62, 0, 0)
    return d


def _kolo(d, x, y, z, R, sklon=0.0):
    """Loukoťové kolo s kovovou obručí."""
    n = 28
    for q, w, c, a, m in ((R - 0.05, 0.055, DREVO2, 0.46, DREVO_), (R + 0.005, 0.02, s_(ZELEZO, 0.7), 0.62, KOV_)):
        d.mat(m)
        P, T = [], []
        for i in range(n):
            f = i * 2 * pi / n
            for rr, xx in ((q - w * 0.8, -w), (q + w * 0.8, -w), (q + w * 0.8, w), (q - w * 0.8, w)):
                P.append((x + xx, y + sin(f) * rr, z + cos(f) * rr))
        for i in range(n):
            for k in range(4):
                a0, a1 = i * 4 + k, i * 4 + (k + 1) % 4
                b0, b1 = (i + 1) % n * 4 + k, (i + 1) % n * 4 + (k + 1) % 4
                T += [(a0, b0, a1), (a1, b0, b1)]
        T = T if np.dot(np.cross(A(P[T[2][1]]) - P[T[2][0]], A(P[T[2][2]]) - P[T[2][0]]), A(P[T[2][0]]) - A([x, y, z])) > 0 else [t[::-1] for t in T]
        d.pridej(P, T, c, a, 50, False)
        d.S[-1] = f'm:{m}'
    d.mat()
    for i in range(10):
        f = i * 2 * pi / 10
        d.trubka([((x, y + sin(f) * 0.08, z + cos(f) * 0.08), 0.032), ((x, y + sin(f) * R * 0.5, z + cos(f) * R * 0.5), 0.022), ((x, y + sin(f) * (R - 0.08), z + cos(f) * (R - 0.08)), 0.028)], DREVO, 0.46, 6)
    return d.rotace([(0.05, -0.16), (0.10, -0.13), (0.13, 0), (0.10, 0.13), (0.05, 0.16)], DREVO2, 0.46, 12, (x, y, z), sklon=(0, 0, pi / 2), tma=0)


knihovna._kolo = _kolo


@dil('stanek0', 'stanek1', 'stanek_spaleny', b=[((0.150, 0.034, 0.026), (0.23, 0.205, 0.160)), ((0.034, 0.055, 0.092), (0.23, 0.205, 0.160)), ((0.026, 0.022, 0.020), (0.050, 0.043, 0.038))], celek=[1, 1, 0])
def stanek(b, celek):
    """Trhový stánek: prkenný pult, plachta prověšená mezi kůly, zboží v bednách a pytlích."""
    d, r = Dil(), random.Random(5)
    H = {}
    for x, z, h in ((-1.6, 1.0, 2.45), (1.6, 1.0, 2.45), (-1.6, -1.0, 3.0), (1.6, -1.0, 3.0 if celek else 1.7)):
        kura(d, [((x, -0.1, z), 0.075), ((x + 0.02, h * 0.5, z), 0.062), ((x + r.uniform(-0.05, 0.05), h + 0.1, z), 0.05)], (0.095, 0.070, 0.048), 8, 0.12)
    for z, y in ((1.0, 2.40), (-1.0, 2.95)):
        kura(d, [((-1.85, y, z), 0.045), ((0, y - 0.03, z), 0.045), ((1.85, y if celek else y - 1.2, z), 0.045)], (0.085, 0.062, 0.043), 7, 0.1)
    for i in range(5):
        d.kvadr((r.uniform(-0.05, 0.05), 0.92, 0.35 + i * 0.20), (3.3, 0.045, 0.19), s_(DREVO, r.uniform(0.7, 1.1)), 0.46, 0.01)
    for i in range(12):
        d.kvadr((-1.52 + i * 0.277, 0.08, 1.20), (0.25, 0.84, 0.035), s_(DREVO2, r.uniform(0.9, 1.5)), 0.46, 0.008)

    def plachta(u, v):
        x, z = -2.0 + 4.0 * u, -1.35 + 2.95 * v
        pr = 0.30 * sin(pi * min(1, v / 0.80)) * (0.45 + 0.55 * sin(pi * u)) if v < 0.80 else 0
        y = 3.05 - 0.62 * v / 0.8 - pr if v < 0.8 else 2.43 - (v - 0.8) * 2.2 - 0.10 * abs(sin(u * 8 * pi)) * (v - 0.8) * 5
        y += 0.025 * sin(u * 31 + v * 9) - (0 if celek else 1.5 * max(0, u - 0.5))
        return (x, y, z if v < 0.8 else 1.01 + (v - 0.8) * 0.5 + 0.03 * sin(u * 25))
    d.mat(LATKA_).plocha(plachta, 40, 14, lambda p: b[int((p[0] + 2.0) / 0.5) % 2], 0.2, 70, True, sumek=0.35, tma=0).mat()
    if celek:
        for x, c in ((-1.15, (0.20, 0.035, 0.018)), (-0.45, (0.20, 0.105, 0.022)), (0.30, (0.075, 0.095, 0.026))):
            q = Dil()
            for s in (-1, 1):
                q.kvadr((0, 0, s * 0.24), (0.58, 0.17, 0.025), DREVO, 0.46, 0.005).kvadr((s * 0.28, 0, 0), (0.025, 0.17, 0.48), DREVO2, 0.46, 0.005)
            for i in range(15):
                q.balvan(((i % 5 - 2) * 0.105 + r.uniform(-0.01, 0.01), 0.15 + 0.05 * (i % 3 == 1), (i // 5 - 1) * 0.135), (0.058, 0.054, 0.058), s_(c, r.uniform(0.7, 1.3)), 0.35, 1, 0.08, 1, i, 0, tma=0)
            d.vloz(q, (x, 0.965, 0.75), 1, 0, 1, (0.18, 0, 0))
        for x, z, m in ((1.0, 0.75, 0.8), (1.35, 0.55, 0.65)):
            pytel(d, (x, 0.95, z), m)
        pytel(d, (-1.3, 0, -0.5), 1.3), pytel(d, (-0.7, 0, -0.75), 1.15)
    return d


def pytel(d, s, m=1.0, b=(0.150, 0.118, 0.076)):
    """Plátěný pytel zavázaný provazem."""
    q = Dil().mat(LATKA_).rotace([(0.16, 0), (0.24, 0.05), (0.27, 0.20), (0.24, 0.36), (0.13, 0.47), (0.06, 0.51), (0.09, 0.57), (0.11, 0.62)], b, 0.2, 24, tvar=lambda f: 1 + 0.05 * sin(3 * f + s[0] * 5) + 0.05 * abs(sin(6 * f)), sumek=0.3).mat()
    q.rotace([(0.068, 0.49), (0.082, 0.505), (0.068, 0.525)], (0.11, 0.08, 0.045), 0.35, 12, tma=0)
    return d.vloz(q, s, m, s[0] * 3)


@dil('vuz', 'vuz_rozbity', cely=[1, 0])
def vuz(cely):
    d, r = Dil(), random.Random(8)
    for i in range(7):
        d.kvadr((-0.78 + i * 0.26, 0.93, r.uniform(-0.05, 0.05)), (0.245, 0.05, 3.0), s_(DREVO, r.uniform(0.7, 1.1)), 0.46, 0.01)
    for s in (-1, 1):
        for y in (1.03, 1.25, 1.47):
            d.kvadr((s * 0.93, y, 0), (0.045, 0.17, 3.05), s_(DREVO, r.uniform(0.75, 1.1)), 0.46, 0.01)
        for z in (-1.4, -0.5, 0.5, 1.4):
            d.kvadr((s * 0.975, 0.85, z), (0.06, 0.88, 0.09), DREVO2, 0.46, 0.012)
        if cely or s < 0:
            _kolo(d, s * 1.14, 0.72, 0.55, 0.72)
        kura(d, [((s * 0.55, 0.88, 1.4), 0.06), ((s * 0.5, 0.55, 2.9), 0.05), ((s * 0.42, 0.10, 4.1), 0.04)], (0.085, 0.062, 0.043), 7, 0.1)
    d.trubka([((-1.2, 0.72, 0.55), 0.055), ((1.2, 0.72, 0.55), 0.055)], DREVO2, 0.46, 8)
    if not cely:
        q = Dil()
        _kolo(q, 0, 0, 0, 0.72)
        d.vloz(q, (1.7, 0.10, 1.5), 1, 0.4, 1, (0, 0, 1.45))
    for x, z, m in ((-0.4, -0.9, 1.35), (0.35, -0.6, 1.5), (0.0, 0.2, 1.4), (-0.35, 0.9, 1.3), (0.45, 0.8, 1.2)):
        pytel(d, (x, 0.97, z), m)
    return d


@dil('zbran_stojan')
def stojan():
    d, r = Dil(), random.Random(2)
    for x in (-1, 1):
        d.kvadr((x, 0, 0), (0.11, 1.55, 0.11), DREVO2, 0.46, 0.015).kvadr((x, 0, 0), (0.13, 0.10, 0.75), DREVO2, 0.46, 0.015)
    for y in (0.42, 1.35):
        d.kvadr((0, y, 0), (2.15, 0.085, 0.10), DREVO, 0.46, 0.012)
    for i in range(6):
        x, h = -0.82 + i * 0.33, r.uniform(2.0, 2.4)
        d.trubka([((x, 0.04, 0.34), 0.020), ((x, h, -0.06), 0.017)], s_(DREVO, 0.9), 0.46, 7)
        d.deska([(0, 0), (0.035, 0.05), (0.055, 0.16), (0.03, 0.34), (0, 0.44), (-0.03, 0.34), (-0.055, 0.16), (-0.035, 0.05)], 0.011, (0.16, 0.155, 0.155), 0.66, (x, h - 0.03, -0.055), (-0.17, r.uniform(-0.4, 0.4), 0), tma=0)
        d.rotace([(0.022, 0), (0.030, 0.03), (0.022, 0.10)], ZELEZO, 0.62, 8, (x, h - 0.10, -0.045), tma=0)
    return d


@dil('ohniste_moria', 'ohniste_erebor', 'ohniste_mordor', 'ohniste_gondor', 'ohniste_morgul', b=[KAMEN['moria'], KAMEN['erebor'], KAMEN['mordor'], KAMEN['gondor'], KAMEN['morgul']], z=[(1, .36, .05), (1, .36, .05), (1, .30, .03), (1, .42, .08), (.25, 1, .30)])
def ohniste(b, z):
    """Kovaná mísa s řeřavým uhlím na kamenném podstavci; oheň hoří ve výšce 1,4 m."""
    d, r = Dil(), random.Random(3)
    d.kvadr((0, -0.05, 0), (1.10, 0.20, 1.10), b, 0.42, 0.04).kvadr((0, 0.13, 0), (0.86, 0.13, 0.86), s_(b, 1.1), 0.42, 0.03)
    d.rotace([(0.36, 0.25), (0.27, 0.34), (0.235, 0.55), (0.235, 0.75), (0.30, 0.90), (0.34, 0.95)], b, 0.42, 20, tvar=lambda f: 1 - 0.05 * abs(sin(4 * f)))
    zl = s_(ZELEZO, 0.65)
    d.rotace([(0.20, 0.93), (0.44, 1.00), (0.62, 1.14), (0.70, 1.33), (0.735, 1.35), (0.735, 1.39), (0.69, 1.39), (0.60, 1.23), (0.42, 1.14), (0.05, 1.12)], zl, 0.62, 30, tma=0)
    for i in range(8):
        f = i * pi / 4
        d.trubka([(smer(f) * 0.33 + A([0, 0.94, 0]), 0.022), (smer(f) * 0.60 + A([0, 1.08, 0]), 0.022), (smer(f) * 0.74 + A([0, 1.34, 0]), 0.020), (smer(f) * 0.84 + A([0, 1.50, 0]), 0.006)], s_(zl, 0.8), 0.62, 6)
    zar = tuple(q * k for q, k in zip(z, (0.62, 0.11, 0.08) if z[0] > .5 else (0.2, 0.36, 0.2)))
    d.plocha(lambda u, v: (sin(-u * 2 * pi) * v * 0.62, 1.25 + 0.06 * (1 - v), cos(-u * 2 * pi) * v * 0.62), 14, 3, zar, 1.0)
    for i in range(34):
        f, l = i * 2.4, 0.095 * i ** 0.5 + 0.03
        kamen(d, (sin(f) * l, 1.30 + 0.05 * (1 - l) + r.uniform(-0.01, 0.02), cos(f) * l), (r.uniform(0.05, 0.085), 0.05, r.uniform(0.05, 0.08)), (0.020, 0.016, 0.014), i, 1, 5, 0.8)
    for i in range(4):
        f = i * 1.7
        kura(d, [(smer(f) * 0.42 + A([0, 1.33, 0]), 0.045), (smer(f + 2.9) * 0.34 + A([0, 1.46, 0]), 0.035)], (0.022, 0.017, 0.014), 6, 0.3)
    return d


@dil('ohen_tabor')
def ohen_tabor():
    d, r = Dil(), random.Random(6)
    for i in range(11):
        f = i * 0.571
        kamen(d, tuple(smer(f) * r.uniform(0.66, 0.78) + A([0, 0.09, 0])), (r.uniform(0.14, 0.22), 0.14, 0.15), SKALA['pas'], i, 2, 7)
    for i in range(7):
        f = i * 0.9
        kura(d, [(smer(f) * 0.62 + A([0, 0.06, 0]), 0.065), (smer(f) * 0.25 + A([0, 0.32, 0]), 0.055), (smer(f + 3) * 0.12 + A([0, 0.58, 0]), 0.03)], (0.026, 0.020, 0.016), 7, 0.35)
    d.balvan((0, 0.03, 0), (0.62, 0.05, 0.62), (0.060, 0.055, 0.052), 0.17, 2, 0.3, 3)
    for i in range(16):
        kamen(d, tuple(smer(i * 2.4) * 0.09 * i ** 0.5 + A([0, 0.09, 0])), (0.05, 0.035, 0.05), (0.9, .20, .03) if i % 3 else (0.02, 0.016, 0.014), i, 0, 3, a=1.0 if i % 3 else 0.46)
    return d


@dil('stan_skreti', 'stan_harad', 'stan_uruk', b=[(0.070, 0.054, 0.040), (0.155, 0.042, 0.030), (0.050, 0.043, 0.038)], t=[0, 1, 2])
def stan(b, t):
    """Stan ze sešitých kůží nebo plátna: prověšený mezi kůly, vyspravený, s otevřeným vchodem."""
    d, r = Dil(), random.Random(3 + t)
    n, R, h = 9, 2.6, 3.7
    b2 = s_(b, 1.55)

    def fn(u, v):
        f = -(0.34 + u * (2 * pi - 0.68))
        k = (u * n) % 1
        prov = 0.13 * sin(pi * k) * sin(pi * min(1, v * 1.15)) ** 0.8  # mezi kůly se látka propadá
        q = (1 - v) ** 0.90 * R * (1 - prov) + 0.10 + 0.018 * sin(u * 61 + v * 13) + 0.03 * sin(u * 23 - v * 17)
        return (sin(f) * q, v * h * 0.99 - (0.02 if v else 0.1), cos(f) * q)

    def bar(p):
        k = sum3(A([[p[0] * 0.55, p[1] * 0.55, p[2] * 0.55]]), 1.0, 3 + t)[0]
        if t == 1:
            return b if int((math_at(p) * n / pi) + 18) % 2 else (0.19, 0.125, 0.055)
        return b2 if k > 0.22 else s_(b, 0.72) if k < -0.25 else b
    math_at = lambda p: float(np.arctan2(p[0], p[2]))
    d.mat(LATKA_).plocha(fn, 72, 14, bar, 0.2, 65, True, sumek=0.45, spina=lambda P: 0.55 * np.clip(0.9 - P[:, 1], 0, 1)).mat()
    for i in range(n + 1):  # kůly a kolíky
        f = -(0.34 + i / n * (2 * pi - 0.68))
        kura(d, [(smer(f) * R * 1.02 + A([0, -0.05, 0]), 0.045), (smer(f) * R * 0.5 + A([0, h * 0.53, 0]), 0.040), (smer(f + pi) * 0.40 + A([0, h * 1.14, 0]), 0.022)], (0.080, 0.060, 0.044), 6, 0.15)
        d.trubka([(smer(f) * (R + 0.75) + A([0, 0.10, 0]), 0.010), (smer(f) * (R * 0.72) + A([0, h * 0.30, 0]), 0.010)], (0.12, 0.09, 0.055), 0.35, 4)
        kura(d, [(smer(f) * (R + 0.85) + A([0, 0.22, 0]), 0.03), (smer(f) * (R + 0.70) + A([0, -0.1, 0]), 0.015)], DREVO2, 5, 0)
    for s in (-1, 1):  # odhrnuté cípy vchodu
        d.mat(LATKA_).plocha(lambda u, v: (s * (0.85 + u * 0.55 - v * 0.62), 0.02 + v * 2.3, 2.42 + 0.38 * sin(u * 5 + v * 3) * (1 - v) - v * 1.35), 7, 9, b2, 0.2, 65, True, sumek=0.3).mat()
    d.trubka([((0, h * 0.98, 0), 0.13), ((0.02, h * 1.04, 0), 0.12)], (0.12, 0.09, 0.055), 0.35, 8)
    return d


@dil('palisada', 'palisada_pas', b=[(0.090, 0.068, 0.049), (0.052, 0.043, 0.037)])
def palisada(b):
    d, r = Dil(), random.Random(4)
    for i in range(15):
        x, h, q = -2.95 + i * 0.42, r.uniform(3.2, 4.4), r.uniform(0.18, 0.24)
        z, o = r.uniform(-0.07, 0.07), r.uniform(-0.10, 0.10)
        kura(d, [((x, -0.2, z), q), ((x + o * 0.4, h * 0.5, z), q * 0.95), ((x + o, h - 0.75, z), q * 0.90)], s_(b, r.uniform(0.75, 1.2)), 10, 0.12)
        d.mat(DREVO_).rotace([(q * 0.90, 0), (q * 0.55, 0.38), (0.012, 0.85)], s_(b, 1.7), 0.46, 9, (x + o, h - 0.80, z), lambda f: 1 + 0.10 * abs(sin(2.5 * f)), i, 45).mat()
    for y in (1.0, 2.5):
        kura(d, [((-3.2, y, 0.27), 0.09), ((0, y + 0.08, 0.29), 0.085), ((3.2, y + 0.1, 0.27), 0.08)], (0.080, 0.060, 0.044), 8, 0.15)
        for i in range(7):
            x = -2.7 + i * 0.9
            d.rotace([(0.125, -0.05), (0.14, 0), (0.125, 0.05)], (0.125, 0.095, 0.060), 0.35, 9, (x, y + 0.06, 0.24), sklon=(0, 0.2, pi / 2), tma=0)
    return d


def truhla_zlato():
    d = knihovna.truhla_poklad()
    return d


KNIH['truhla_zlato'] = truhla_zlato


# ================= pavučiny =================
def plavucha(d, w, h, r, b=(0.21, 0.215, 0.23), n=3):
    for i in range(n):
        d.karta(PAVUCINA, (r.uniform(-0.2, 0.2) * i, h - w * (1 - 0.10 * i) + 0.0, 0.10 * i - 0.05), (0.10 * i * (-1) ** i, 1, 0.05 * i), (1, 0.06 * i, 0.1 * (i - 1)), w * 2.0 * (1 - 0.10 * i), w * 2.0 * (1 - 0.08 * i), s_(b, 1 - 0.15 * i), (0, 0.3, 1))
    return d


@dil('pavucina')
def pavucina():
    d, r = Dil(), random.Random(2)
    plavucha(d, 2.7, 2.5, r)
    for i in range(6):
        f = i * 1.05 + 0.3
        d.trubka([((0, 2.4, 0.03), 0.010), ((sin(f) * 1.6, 2.35 + cos(f) * 1.5, 0.06), 0.009), ((sin(f) * 3.0, 2.4 + cos(f) * 2.7, 0), 0.016)], (0.26, 0.265, 0.28), 0.25, 4, tma=0)
    return d


@dil('pavuciny_visi')
def pavuciny_visi():
    d, r = Dil(), random.Random(6)
    for i in range(9):
        x = -2.6 + i * 0.65
        d.karta(PAVUCINA if i % 3 else LISEJNIK, (x, 8.6 - r.uniform(2.4, 3.8), r.uniform(-0.35, 0.35)), (r.uniform(-0.2, 0.2), 1, 0), (1, 0, r.uniform(-0.7, 0.7)), r.uniform(2.0, 3.0), r.uniform(2.8, 4.0), (0.17, 0.175, 0.185), (0, 0.2, 1))
    return d


def sit():
    """Pavučina přes cestu, dá se spálit: kreslí se jako nepřítel, proto jen skutečná vlákna, žádné karty."""
    d, r = Dil(), random.Random(8)
    for q, (w, h, z) in enumerate(((2.9, 2.6, 0.0), (2.5, 2.25, 0.16))):
        n, K = 13, []
        for i in range(n):
            f = i * 2 * pi / n + r.uniform(-0.12, 0.12) + q
            K.append(A([sin(f) * w * r.uniform(0.9, 1.05), h + cos(f) * h * 0.98, z]))
            d.trubka([((0.1 * q, h, z + 0.05), 0.012), (tuple(A([0, h, z + 0.12]) * 0.5 + K[-1] * 0.5), 0.010), (tuple(K[-1]), 0.022)], (0.36, 0.365, 0.38), 0.25, 4, tma=0)
        for m in range(11):  # prověšená příčná vlákna
            k = 0.10 + 0.082 * m
            for i in range(n):
                if r.random() < 0.10:
                    continue
                a, b = A([0, h, z + 0.06]) * (1 - k) + K[i] * k, A([0, h, z + 0.06]) * (1 - k) + K[(i + 1) % n] * k
                d.trubka([(a, 0.008), ((a + b) / 2 * 1.0 + (A([0, h, z]) - (a + b) / 2) * 0.10 - A([0, 0.05 * k, 0]), 0.007), (b, 0.008)], (0.32, 0.325, 0.34), 0.25, 3, tma=0)
    return d


VECI['sit'] = sit


# ================= teleportér =================
RUNY = [[(0, -1, 0, 1), (0, 1, 0.6, 0.5), (0, 0.4, 0.6, -0.1)], [(-0.4, -1, -0.4, 1), (-0.4, 1, 0.4, 0.3), (0.4, 0.3, 0.4, -1)], [(0, -1, 0, 1), (-0.5, 0.5, 0.5, -0.1)],
        [(0, -1, 0, 1), (0, 0.1, 0.55, 0.9), (0, 0.1, -0.55, 0.9)], [(-0.4, -1, -0.4, 1), (0.4, -1, 0.4, 1), (-0.4, 0.4, 0.4, -0.3)], [(0, -1, 0, 1), (0, 1, 0.5, 0.45), (0.5, 0.45, 0, 0)],
        [(-0.45, -1, 0.45, 1), (0.45, -1, -0.45, 1)], [(0, -1, 0, 1), (0, -0.2, 0.5, -0.8), (0, 0.9, 0.5, 0.3)]]


@dil('runova_brana')
def runova_brana():
    """Teleporter: vytesaný kamenný kruh 9 m s runami mezi dvěma pilíři; uvnitř se točí ohnivý závoj (povrch 30, kreslí js/misto.js)."""
    b, d, r = KAMEN['moria'], Dil(), random.Random(41)
    Y, tm = 5.7, s_(b, 0.62)
    d.kvadr((0, 0, 0), (12.6, 0.45, 5.6), s_(b, 0.95), 0.42, 0.06).kvadr((0, 0.45, 0), (10.6, 0.45, 4.3), b, 0.42, 0.06).kvadr((0, 0.9, 0), (8.4, 0.40, 3.0), s_(b, 0.9), 0.42, 0.05)
    n = 22
    for i in range(n):  # klenáky
        f, k = i * 2 * pi / n, i % 2
        R, v = 4.62 + r.uniform(-0.03, 0.03), 1.50 + 0.26 * k
        d.kvadr((sin(f) * (R + 0.10 * k) + sin(-f) * 0, Y + cos(f) * (R + 0.10 * k) - v / 2, 0), (1.30, v, 1.55 + 0.20 * k), s_(b, r.uniform(0.85, 1.12)), 0.42, 0.05, (r.uniform(-0.01, 0.01), 0, -f), uzsi=1.0)
        if k:
            for x0, y0, x1, y1 in RUNY[(i // 2) % len(RUNY)]:
                a, c = A([x0, y0]) * 0.40, A([x1, y1]) * 0.40
                m, u, l = (a + c) / 2, a - c, float(np.linalg.norm(a - c))
                q = lambda w: (w[0] * cos(f) + w[1] * sin(f), -w[0] * sin(f) + w[1] * cos(f))
                mx, my = q(m)
                g = math_atan2(*q(u))
                for z in (0.885, -0.885):
                    d.kvadr((sin(f) * 4.76 + mx, Y + cos(f) * 4.76 + my - l / 2, z), (0.055, l + 0.04, 0.05), (0.85, 0.20, 0.025), 1.0, 0.005, (0, 0, -g))
    kruh = lambda R, q, bb, a, z: d.trubka([((sin(t * 2 * pi / 48) * R, Y + cos(t * 2 * pi / 48) * R, z), q) for t in range(49)], bb, a, 8, tma=0)
    for z in (0.62, -0.62):
        kruh(3.92, 0.17, tm, 0.42, z), kruh(3.80, 0.055, BRONZ, 0.62, z * 1.18), kruh(5.46, 0.10, BRONZ, 0.60, z * 1.1)
    for s in (-1, 1):  # pilíře se zlatými pásy a hlavicí
        x = s * 6.35
        d.kvadr((x, 0, 0), (2.3, 0.9, 2.9), s_(b, 0.9), 0.42, 0.06).kvadr((x, 0.9, 0), (1.75, 6.4, 2.2), b, 0.42, 0.06, uzsi=0.88)
        d.kvadr((x, 2.2, 0), (1.92, 0.20, 2.36), BRONZ, 0.60, 0.03).kvadr((x, 6.3, 0), (1.82, 0.20, 2.24), BRONZ, 0.60, 0.03)
        d.kvadr((x, 7.3, 0), (2.2, 0.55, 2.7), s_(b, 1.05), 0.42, 0.06).kvadr((x, 7.85, 0), (1.7, 0.45, 2.1), tm, 0.42, 0.05)
        for z in (1.0, -1.0):
            d.kvadr((x, 3.0, z), (0.80, 2.9, 0.18), tm, 0.42, 0.03)
    # závoj: kruh s hustší sítí, v normále je směr od středu, v červené barvě vzdálenost
    K, M, R = 5, 40, 3.86
    P = [(0, Y, 0)] + [(sin(i * 2 * pi / M) * R * k / K, Y + cos(i * 2 * pi / M) * R * k / K, 0) for k in range(1, K + 1) for i in range(M)]
    N = [((x / R), (y - Y) / R, 0) for x, y, _ in P]
    T = [(0, 1 + (i + 1) % M, 1 + i) for i in range(M)] + [t for k in range(K - 1) for i in range(M) for a, c in ((1 + k * M + i, 1 + k * M + (i + 1) % M),) for t in ((a, c, c + M), (a, c + M, a + M))]
    T = T + [t[::-1] for t in T]
    d.P.append(A(P, float)), d.N.append(A([q if q[0] or q[1] else (0, 1, 0) for q in N], float)), d.B.append(A([(min(1, float(np.hypot(*q[:2]))), 0.2, 0.03, 1.0) for q in N])), d.T.append(A(T) + d.n), d.S.append('m:30')
    d.n += len(P)
    return d


# ================= okna a střechy =================
_KVADR = Dil.kvadr


def okenni(self, s, r, barva, a=0.3, *x, **k):
    """Svítící kvádr okna dostane olověné sklo (povrch 31), ostatní beze změny."""
    if a >= 0.99 and r[0] < 3.2 and 0.9 < r[1] / max(r[0], 1e-3) and r[1] > 0.7 and r[2] < 0.6 and self._m is None:
        self.mat(OKNO)
        _KVADR(self, s, r, barva, a, *x, **k)
        return self.mat()
    return _KVADR(self, s, r, barva, a, *x, **k)


Dil.kvadr = okenni


@dil('gondor_dum0', 'gondor_dum1', 'gondor_dum_hori', q=[(6.1, 5.0, 2.3), (6.1, 6.8, 2.7), (6.1, 5.4, 0.4)], hori=[0, 0, 1], seed=[1, 2, 3])
def gondor_dum(q, hori, seed):
    """Průčelí domu: dole kámen, nahoře hrázdění s omítkou, okenice, šindelová střecha, komín."""
    w, h, st = q
    d, r = Dil(), random.Random(seed)
    b = s_(KAMEN['gondor'], 0.72 if not hori else 0.24)
    om, tr = (s_((0.36, 0.33, 0.275), 1.0 if not hori else 0.30)), (0.052, 0.038, 0.027)
    patro = 2.9
    d.kvadr((0, -0.1, -0.35), (w, patro + 0.1, 0.8), b, 0.42, 0.03)
    d.mat(3).kvadr((0, patro, -0.10), (w, h - patro, 0.75), om, 0.38, 0.02).mat()  # patro předsazené
    d.kvadr((0, -0.05, 0.10), (w, 0.42, 0.28), s_(b, 0.8), 0.42, 0.05)
    for i in range(9):  # konce trámů pod patrem
        d.kvadr((-w / 2 + 0.35 + i * (w - 0.7) / 8, patro - 0.18, 0.14), (0.15, 0.17, 0.36), tr, 0.46, 0.015)
    for y in (patro + 0.02, h - 0.24):
        d.kvadr((0, y, 0.29), (w + 0.04, 0.20, 0.10), tr, 0.46, 0.015)
    svisle = [-w / 2 + 0.10, -2.15, -1.05, 0.25, 1.35, 1.65, w / 2 - 0.10]
    for x in svisle:
        d.kvadr((x, patro, 0.29), (0.17, h - patro, 0.08), s_(tr, r.uniform(0.8, 1.3)), 0.46, 0.012)
    for x, s in ((-2.55, 1), (2.45, -1), (-0.40, 1)):
        d.kvadr((x - s * 0.42, patro + 0.15, 0.285), (0.13, (h - patro) * 0.98, 0.06), tr, 0.46, 0.012, (0, 0, -s * 0.42))
    # dveře v kamenném ostění
    d.kvadr((-1.6, -0.02, 0.02), (1.25, 2.25, 0.12), (0.012, 0.010, 0.009), 0.35, 0.02)
    for i in range(6):
        d.kvadr((-2.12 + i * 0.208, 0, 0.07), (0.20, 2.20 + 0.10 * sin(pi * (i + 0.5) / 6), 0.06), s_(DREVO, r.uniform(0.55, 0.9)), 0.46, 0.008)
    for y in (0.45, 1.65):
        d.kvadr((-1.65, y, 0.115), (1.05, 0.075, 0.02), ZELEZO, 0.62, 0.006)
    d.trubka([((-1.16, 1.05, 0.14), 0.012), ((-1.16, 0.93, 0.19), 0.014), ((-1.16, 0.86, 0.13), 0.012)], ZELEZO, 0.62, 6)
    for s in (-1, 1):
        for j in range(5):
            d.kvadr((-1.6 + s * (0.78 + 0.05 * (j % 2)), j * 0.44, 0.10), (0.36 - 0.10 * (j % 2), 0.425, 0.26), s_(b, r.uniform(0.95, 1.25)), 0.42, 0.03)
    for i in range(7):
        f = (i - 3) * 0.44
        d.kvadr((-1.6 + sin(f) * 0.80, 2.02 + cos(f) * 0.30, 0.12), (0.26, 0.42, 0.28), s_(b, r.uniform(0.95, 1.25)), 0.42, 0.03, (0, 0, -f))
    # okna: hluboko v ostění, olověné sklo, okenice
    sklo = (0.85, 0.40, 0.11) if not hori else (1.0, 0.26, 0.03)
    for x, y, ww, hh in ((0.8, 1.15, 0.72, 1.05), (2.2, 1.15, 0.72, 1.05), (-1.6, h - 1.75, 0.70, 1.0), (0.8, h - 1.75, 0.70, 1.0), (2.3, h - 1.75, 0.70, 1.0)):
        nahore = y > patro
        zz = 0.30 if nahore else 0.05
        sviti = r.random() < 0.62 or hori
        if sviti:
            d.mat(OKNO)
            _KVADR(d, (x, y, zz), (ww, hh, 0.05), sklo, 1.0, 0.01)
            d.mat()
        else:
            d.kvadr((x, y, zz), (ww, hh, 0.05), (0.018, 0.020, 0.024), 0.70, 0.01)
        for s in (-1, 1):
            d.kvadr((x + s * (ww / 2 + 0.05), y - 0.06, zz + 0.06), (0.11, hh + 0.14, 0.17), tr if nahore else s_(b, 1.1), 0.46 if nahore else 0.42, 0.015)
            d.kvadr((x, y + (hh if s > 0 else -0.13), zz + 0.07), (ww + 0.30, 0.13, 0.20), tr if nahore else s_(b, 1.15), 0.46 if nahore else 0.42, 0.015)
            if not hori and r.random() < 0.85:  # okenice
                u = r.uniform(0.15, 0.6)
                for k in range(3):
                    o = 0.10 + 0.115 * (k + 0.5)
                    d.kvadr((x + s * (ww / 2 + 0.04 + o * cos(u)), y - 0.02, zz + 0.12 + o * sin(u)), (0.108, hh + 0.02, 0.028), s_((0.060, 0.058, 0.048), r.uniform(0.7, 1.2)), 0.46, 0.006, (0, -s * u, 0))
        d.kvadr((x, y, zz + 0.045), (0.035, hh, 0.03), tr, 0.46, 0.005)
    if st > 1:
        q_ = lambda x, z: 0.05 * float(sum3(A([[x * 0.6, 3.1 + seed, z * 0.6]]), 1.0)[0])
        d.mat(SINDEL).plocha(lambda u, v: ((u - 0.5) * (w + 0.36), h - 0.28 + v * (st + 0.45) - 0.12 * sin(pi * v) - 0.08 * sin(pi * u) + q_(u * 6, v * 3), 0.78 - v * 3.0), 16, 8, (0.110, 0.098, 0.090), 0.46, 60, tma=0).mat()
        d.kvadr((0, h - 0.40, 0.66), (w + 0.30, 0.13, 0.10), tr, 0.46, 0.015)
        for i in range(13):
            d.kvadr((-w / 2 + i * w / 12, h - 0.42, 0.42), (0.09, 0.12, 0.62), tr, 0.46, 0.01, (0.55, 0, 0))
        d.kvadr((1.7, h + 0.4, -1.3), (0.75, st + 0.6, 0.65), s_(b, 0.85), 0.42, 0.04).kvadr((1.7, h + st + 0.95, -1.3), (0.90, 0.16, 0.80), b, 0.42, 0.03)
    else:
        for i in range(8):
            x = -2.8 + i * 0.8
            kura(d, [((x, h - 0.3, -0.2), 0.10), ((x + 0.05, h + r.uniform(0.6, 1.3), -0.9), 0.08), ((x + 0.1, h + r.uniform(1.5, 2.4), -1.6), 0.02)], (0.020, 0.016, 0.014), 7, 0.4)
        kura(d, [((-2.9, h + 0.7, -0.8), 0.09), ((0.5, h + 0.9, -0.85), 0.08), ((2.2, h + 0.1, -0.5), 0.04)], (0.020, 0.016, 0.014), 7, 0.4)
    return d


# střechy starých věží a domů: kde byla hladká plocha barvy břidlice, dostane šindel
def strecha(jmena, vyber):
    for j in jmena:
        if j not in KNIH:
            print('realne_dily: chybi dil', j)
            continue

        def fn(f=KNIH[j]):
            d = f()
            for i, (P, B) in enumerate(zip(d.P, d.B)):
                if d.S[i] in ('plocha', 'volny', 'rotace') and vyber(P, B, i, len(d.P)):
                    d.S[i] = f'm:{SINDEL}'
            return d
        KNIH[j] = fn


def _tmava(P, B, i, n):
    r, b = np.ptp(P, 0), B[:, :3].mean(0)
    return r[1] > 1.2 and max(r[0], r[2]) > 2.2 and P[:, 1].min() > 3.0 and b.max() < 0.16 and float(np.median(B[:, 3])) < 0.5


strecha(['gondor_vez', 'elf_dum', 'elf_dum_maly', 'morgul_dum0', 'morgul_dum1', 'morgul_dum2'], _tmava)

# ================= co leží u stěn a na březích =================
BREH.update(fangorn=(['bazina_drn', 'bazina_drn2', 'rakosi', 'rakosi', 'kapradi'], 1.3), temny_hvozd=(['bazina_drn', 'bazina_drn2', 'rakosi', 'suti_fangorn'], 1.4), minas_morgul=(['bazina_drn', 'rakosi', 'bazina_drn2', 'suti_morgul'], 1.6),
            roklinka=(['rakosi', 'kapradi', 'suti_roklinka', 'trava'], 1.6), most=(['suti_moria', 'drobky_moria'], 2.2), jezero=(['suti_moria', 'drobky_moria'], 2.6))
_les = ['kapradi', 'kapradi', 'koreny_zed', 'listi_zem', 'houby', 'trava', 'suti_fangorn']
PATA.update(
    moria=(['drobky_moria', 'drobky_moria', 'suti_moria', 'prkna'], 0.55), sin=(['drobky_moria', 'drobky_moria', 'suti_moria', 'kosti', 'prkna'], 0.8), most=(['drobky_moria', 'suti_moria', 'suti_moria', 'kosti'], 0.8),
    pad=([], 0), jezero=(['suti_moria', 'suti_moria', 'drobky_moria', 'houby_svit'], 0.9), schody=(['drobky_moria'], 0.4),
    angmar=(['suti_angmar', 'trava_snih', 'ker_suchy', 'suti_angmar'], 1.0), roklinka=(['kapradi', 'ker', 'trava', 'listi_zem', 'suti_roklinka', 'koreny_zed'], 1.6),
    zelezny_pas=(['suti_pas', 'trava_sucha', 'ker_suchy', 'prkna', 'suti_pas'], 1.1), orthank=(['drobky_pas'], 0.25), fangorn=(_les, 1.8), temny_hvozd=(['kapradi', 'koreny_zed', 'listi_zem', 'houby', 'ker_suchy', 'kosti'], 1.7),
    erebor=(['drobky_erebor', 'drobky_erebor', 'suti_erebor'], 0.7), cirith_ungol=(['suti_ungol', 'suti_ungol', 'kosti', 'drobky_ungol'], 1.0), minas_morgul=(['suti_morgul', 'drobky_morgul', 'ker_suchy', 'trava_sucha', 'kosti'], 1.0),
    minas_morgul_vez=(['drobky_morgul', 'kosti'], 0.35), minas_tirith=(['drobky_gondor', 'drobky_gondor', 'trava_sucha', 'prkna', 'sud'], 0.55), mordor=(['suti_mordor', 'suti_mordor', 'ker_suchy', 'kosti'], 1.1),
    hora_osudu=(['suti_mordor', 'suti_mordor'], 1.0), barad_dur=(['drobky_mordor', 'kosti'], 0.3))


# krystaly: místo bílého žhnutí tlumené světlo zevnitř, u špiček jasnější
for _j in [j for j in KNIH if j.startswith('krystal')]:
    def _kr(f=KNIH[_j]):
        d = f()
        for P, B in zip(d.P, d.B):
            z = np.abs(B[:, 3] - 0.86) < 0.01
            if z.any():
                y = (P[:, 1] - P[:, 1].min()) / max(np.ptp(P[:, 1]), 0.01)
                c = B[:, :3].mean(0)
                c = c / c.max() * A([0.55, 0.85, 1.0]) if c.min() > 0.5 * c.max() else c / c.max()
                B[z, :3] = (c * (0.035 + 0.13 * y[:, None] ** 2))[z]
        return d
    KNIH[_j] = _kr
