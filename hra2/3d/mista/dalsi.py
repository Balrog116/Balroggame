"""Hra 2 – místa podle „bible“ Hry 1: Amon Hen (pronásledování Společenstva), Šedé přístavy, tajný Starý hvozd a Mithrilové žíly (obrana ve vlnách).

Spuštění z kořene hra2:  python -X utf8 -B 3d/mista/mapy.py amon_hen pristavy stary_hvozd zily veci   a potom 3d/mista/truhly.py pro mapy s truhlami.
"""
import random
from math import cos, pi, sin

import numpy as np

from dilna import A, Dil, Mapa
from knihovna import DREVO, DREVO2, KAMEN, KNIH, OHEN, SKALA, VECI, ZELEZO, ZLATO, dil, s_
from mapy import kolem_hor, hor, ohne, pary, styl_skal, styl_zdi, tri
from realne_dily import BREH, BRECTAN, LISEJNIK, LIST, MECH, OKNO, PATA, SKALA_, kmen, kura, smer, trs, vetev

BILA, STRIBRO = (0.46, 0.45, 0.43), (0.42, 0.44, 0.48)


# ================= díly =================
@dil('stolec_amon_hen')
def stolec():
    """Stolec Vidění na vrcholu Amon Hen: kamenný křeslo na čtyřech rohatých sloupech, schody a popraskaná dlažba."""
    b, d, r = s_(KAMEN['gondor'], 0.42), Dil(), random.Random(4)
    for i, (q, y) in enumerate(((6.6, 0.0), (5.6, 0.45), (4.7, 0.90))):
        d.rotace([(q + 0.12, y), (q, y + 0.40), (q - 0.18, y + 0.46), (0.2, y + 0.46)], s_(b, 1 - 0.08 * i), 0.42, 40, tvar=lambda f, i=i: 1 + 0.02 * sin(7 * f + i))
    for x in (-2.1, 2.1):
        for z in (-1.9, 1.9):
            d.rotace([(0.62, 1.3), (0.50, 1.7), (0.42, 4.6), (0.56, 5.0), (0.60, 5.3)], b, 0.42, 14, (x, 0, z), lambda f: 1 + 0.05 * cos(8 * f))
            d.trubka([((x, 5.3, z), 0.34), ((x * 1.18, 6.3, z * 1.18), 0.27), ((x * 1.12, 7.3, z * 1.12), 0.16), ((x * 0.96, 8.0, z * 0.96), 0.03)], s_(b, 0.9), 0.42, 10)
    d.kvadr((0, 4.95, 0), (5.6, 0.62, 5.2), s_(b, 0.95), 0.42, 0.14)
    for i in range(7):  # schody ke křeslu
        d.kvadr((0, 1.3 + i * 0.56, 5.2 - i * 0.44), (2.5 - i * 0.06, 0.60, 0.9), s_(b, r.uniform(0.85, 1.05)), 0.42, 0.08)
    d.kvadr((0, 5.5, -0.5), (2.1, 0.75, 1.7), b, 0.42, 0.12), d.kvadr((0, 6.1, -1.25), (2.3, 3.1, 0.5), b, 0.42, 0.16, uzsi=0.72)
    for s in (-1, 1):
        d.kvadr((s * 1.0, 6.2, -0.35), (0.42, 0.62, 1.7), s_(b, 0.95), 0.42, 0.12)
        d.balvan((s * 1.0, 6.95, 0.42), (0.30, 0.30, 0.34), s_(b, 0.9), 0.42, 2, 0.25, 2, s + 1)
    d.karta(BRECTAN, (-2.7, 5.3, 2.62), (0.05, -1, 0.02), (1, 0, 0), 2.0, 3.6, (0.040, 0.062, 0.022), (0, 0.2, 1)), d.karta(BRECTAN, (2.64, 5.3, -0.6), (0, -1, 0.02), (0, 0, 1), 2.2, 3.2, (0.040, 0.058, 0.022), (1, 0.2, 0))
    return d


@dil('oblouk_amon_hen')
def oblouk_amon():
    """Rozpadlá zeď pozorovatelny s jedním zlomeným obloukem."""
    b, d, r = s_(KAMEN['gondor'], 0.38), Dil(), random.Random(9)
    for s, h in ((-1, 4.6), (1, 3.1)):
        for i in range(int(h / 0.62)):
            d.kvadr((s * 2.5 + r.uniform(-0.05, 0.05), i * 0.62, 0), (1.35, 0.64, 1.2), s_(b, r.uniform(0.8, 1.1)), 0.42, 0.08, (0, r.uniform(-0.04, 0.04), 0))
    for i in range(6):
        f = pi * (0.96 - i * 0.115)
        d.kvadr((cos(f) * 2.45, 4.4 + sin(f) * 2.0, 0), (0.75, 0.74, 1.1), s_(b, r.uniform(0.85, 1.1)), 0.42, 0.07, (0, 0, f - pi / 2))
    for i in range(7):
        d.kvadr((r.uniform(-0.8, 3.6), 0, r.uniform(-1.8, 1.8)), (r.uniform(0.5, 0.9), r.uniform(0.3, 0.6), r.uniform(0.5, 0.9)), b, 0.42, 0.07, (r.uniform(-0.3, 0.3), r.uniform(0, 3), r.uniform(-0.3, 0.3)))
    d.karta(BRECTAN, (-2.9, 4.6, 0.63), (0.04, -1, 0.02), (1, 0, 0), 1.7, 4.2, (0.040, 0.060, 0.022), (0, 0.2, 1))
    return d


def _trup(d, L, w, boky, dno, b, n=34):
    """Trup lodi podél osy z: špičatý na obou koncích, prkna jsou vidět."""
    def fn(u, v):
        s, a = 2 * u - 1, (v - 0.5) * pi
        q = w * max(0.0, 1 - abs(s) ** 2.3) ** 0.75 + 0.03
        h, k = boky * (1 + 0.55 * s * s), dno + (boky - dno) * 0.75 * abs(s) ** 4
        c = abs(cos(a)) ** 0.75
        return (sin(a) * q * (1 + 0.012 * sin(v * 60)), h - (h - k) * c, s * L)
    d.mat(3).plocha(fn, n, 22, lambda p: s_(b, 0.78 + 0.22 * (int(p[1] * 7) % 2)), 0.46, 60, True, tma=0.1).mat()
    for s in (-1, 1):  # zábradlí
        d.mat(3).trubka([(tuple(A(fn(i / 14, 0.5 + 0.5 * s)) + A([0, 0.04, 0])), 0.07) for i in range(15)], s_(b, 1.15), 0.46, 8).mat()
    return fn


@dil('lod_labut')
def lod_labut():
    """Bílá loď z Přístavů: labutí krk na přídi, složená křídla na bocích, stěžeň s nadmutou plachtou. Délka 17 m."""
    d, b = Dil(), (0.36, 0.345, 0.32)
    _trup(d, 7.8, 1.95, 1.55, -0.75, b)
    d.mat(3).plocha(lambda u, v: ((v - 0.5) * 3.5 * max(0.02, 1 - abs(2 * u - 1) ** 2.3) ** 0.75, 0.85, (1 - 2 * u) * 7.0), 24, 8, s_(DREVO, 1.5), 0.46, 60, True).mat()
    d.trubka([((0, 1.7, 7.0), 0.62), ((0, 3.0, 8.3), 0.52), ((0, 4.6, 8.55), 0.40), ((0, 6.1, 7.95), 0.33), ((0, 6.9, 7.9), 0.34), ((0, 7.05, 8.4), 0.30), ((0, 6.95, 8.75), 0.16)], BILA, 0.35, 16)
    d.rotace([(0.17, 0), (0.12, 0.35), (0.02, 0.75)], (0.42, 0.25, 0.05), 0.75, 10, (0, 6.93, 8.7), sklon=(pi / 2 + 0.25, 0, 0))
    for s in (-1, 1):
        d.balvan((s * 0.27, 7.12, 8.42), (0.05, 0.06, 0.07), (0.01, 0.01, 0.012), 0.75, 1, 0)
        for i in range(7):  # křídla z per
            y = 1.25 + i * 0.20
            d.trubka([((s * (1.15 + 0.10 * i), y, 6.1 - i * 0.12), 0.20), ((s * (1.95 + 0.05 * i), y + 0.25 + 0.05 * i, 3.6 - 0.35 * i), 0.17), ((s * (2.05 + 0.04 * i), y + 0.42 + 0.09 * i, 0.9 - 0.55 * i), 0.03)], s_(BILA, 0.86 + 0.03 * i), 0.35, 8, plochy=0.55)
    d.mat(3).rotace([(0.22, 0.8), (0.19, 5), (0.11, 11.6), (0.02, 12.4)], s_(DREVO, 2.2), 0.46, 12, (0, 0, 0.4)).mat()
    d.mat(3).trubka([((-3.3, 10.3, 0.55), 0.05), ((0, 10.5, 0.6), 0.12), ((3.3, 10.3, 0.55), 0.05)], s_(DREVO, 2.0), 0.46, 8).mat()
    def plachta(u, v):
        x = (u - 0.5) * (6.3 - 1.2 * v)
        return (x, 10.35 - v * 7.0, 0.75 + 1.5 * sin(pi * min(1, v * 0.95 + 0.05)) * (1 - (2 * u - 1) ** 2 * 0.6))
    d.mat(2).plocha(plachta, 22, 18, lambda p: (0.16, 0.24, 0.36) if abs(abs(p[0]) + abs(p[1] - 6.9) - 1.0) < 0.22 else (0.43, 0.42, 0.40), 0.2, 70, True, sumek=0.25, tma=0).mat()
    for x, z in ((-1.7, 3.4), (1.7, 3.4), (-1.7, -3.6), (1.7, -3.6), (0, 7.2), (0, -7.4)):
        d.trubka([((0, 11.4, 0.4), 0.022), ((x * 0.55, 6.0, z * 0.5 + 0.2), 0.022), ((x, 1.6, z), 0.022)], (0.12, 0.09, 0.06), 0.2, 4)
    d.trubka([((0, 1.6, -7.2), 0.40), ((0, 2.9, -8.2), 0.26), ((0, 3.8, -7.9), 0.05)], BILA, 0.35, 12)
    d.rotace([(0.20, 0), (0.26, 0.2), (0.20, 0.5), (0.05, 0.62)], (0.80, 0.92, 1.0), 1.0, 10, (0, 3.75, -7.8))
    return d


@dil('clun_elf')
def clun_elf():
    """Šedý elfí člun z Lórienu."""
    d = Dil()
    _trup(d, 2.7, 0.62, 0.55, -0.12, (0.20, 0.205, 0.20), 26)
    for z in (-1.0, 0.7):
        d.kvadr((0, 0.28, z), (1.0, 0.07, 0.26), s_(DREVO, 1.6), 0.46, 0.02)
    for s in (-1, 1):
        d.trubka([((0, 0.62, s * 2.55), 0.10), ((0, 1.02, s * 2.95), 0.07), ((0, 1.18, s * 2.72), 0.015)], (0.22, 0.225, 0.22), 0.46, 8)
    d.trubka([((0.42, 0.62, -1.4), 0.022), ((0.62, 0.70, 0.6), 0.022), ((0.70, 0.72, 1.2), 0.03)], s_(DREVO, 1.8), 0.46, 6)
    return d


@dil('patnik_pristav')
def patnik():
    """Uvazovací kámen nábřeží s lanem a lucernou."""
    d = Dil().rotace([(0.46, 0), (0.40, 0.2), (0.30, 0.8), (0.42, 1.0), (0.40, 1.18), (0.05, 1.28)], s_(KAMEN['elf'], 0.75), 0.32, 14)
    for i in range(4):
        d.trubka([((sin(j * pi / 5) * 0.41, 0.42 + i * 0.09, cos(j * pi / 5) * 0.41), 0.045) for j in range(11)], (0.17, 0.125, 0.075), 0.2, 5)
    return d


@dil('majak_elf')
def majak():
    """Bílá věž Přístavů s modrým světlem palantíru, 26 m."""
    b = KAMEN['elf']
    d = Dil().rotace([(3.9, 0), (3.3, 1.0), (2.7, 1.4), (2.2, 8), (1.9, 16), (2.5, 17.2), (2.7, 17.6), (2.7, 18.2), (0.4, 18.2)], b, 0.34, 32, tvar=lambda f: 1 + 0.025 * cos(12 * f))
    for i in range(8):
        f = i * pi / 4
        d.rotace([(0.17, 18.2), (0.11, 18.7), (0.10, 21.0), (0.18, 21.4)], b, 0.32, 8, (sin(f) * 2.1, 0, cos(f) * 2.1))
    d.rotace([(2.7, 21.4), (2.5, 21.9), (1.5, 23.2), (0.5, 25.4), (0.02, 27.6)], (0.10, 0.13, 0.17), 0.62, 24)
    d.balvan((0, 19.8, 0), (0.85, 0.85, 0.85), (0.55, 0.80, 1.0), 1.0, 3, 0)
    for y in (4.5, 8.5, 12.5):
        for i in range(4):
            f = i * pi / 2 + y
            q = 2.75 - y * 0.062
            d.kvadr((sin(f) * q, y, cos(f) * q), (0.42, 1.3, 0.18), (1.0, 0.72, 0.34), 1.0, 0.05, (0, f, 0))
    return d


@dil('lod_kostra')
def lod_kostra():
    """Rozestavěná loď v docích: kýl, žebra a podpěry."""
    d, b = Dil().mat(3), (0.24, 0.17, 0.10)
    d.trubka([((0, 1.1, -6.8), 0.20), ((0, 0.9, -3), 0.24), ((0, 0.9, 3), 0.24), ((0, 1.2, 6.6), 0.22), ((0, 3.6, 8.0), 0.18), ((0, 5.8, 7.6), 0.10)], b, 0.46, 10)
    for i in range(11):
        z = -5.8 + i * 1.16
        w = 1.9 * (1 - abs(z / 7.4) ** 2.3) ** 0.75
        for s in (-1, 1):
            d.trubka([((0, 0.95, z), 0.10), ((s * w * 0.62, 1.15, z), 0.10), ((s * w, 1.95, z), 0.085), ((s * w * 1.04, 3.0 + 0.012 * z * z, z), 0.06)], s_(b, 0.9 + 0.03 * (i % 4)), 0.46, 7)
    for y, k in ((1.45, 0.86), (1.8, 0.97), (2.15, 1.03)):  # první prkna
        for s in (-1, 1):
            d.trubka([((s * 1.92 * k * (1 - abs(z / 7.4) ** 2.3) ** 0.75, y + 0.02 * abs(z), z), 0.13) for z in (-5.8, -4, -2, 0, 1.6 + y, 3.4)], s_(b, 1.35), 0.46, 6, plochy=0.35)
    for z in (-4.4, 0, 4.4):
        for s in (-1, 1):
            d.trubka([((s * 3.1, 0, z), 0.12), ((s * 1.75, 2.1, z), 0.10)], s_(DREVO2, 1.3), 0.46, 6)
        d.kvadr((0, 0, z), (2.4, 0.75, 0.5), s_(DREVO2, 1.4), 0.46, 0.05)
    return d.mat()


@dil('vrbak')
def vrbak():
    """Stařík Vrbák: obrovská dutá vrba, v kůře tvář, dlouhé převislé proutí."""
    d, r, L = Dil(), random.Random(12), []
    b = (0.066, 0.056, 0.042)
    B = kmen(d, 9.5, 2.0, b, r, 11, 0.8, 22, 0.9, 9)
    for s in (-1, 1):  # nadočnicové hrboly, oči ve škvírách
        d.balvan((s * 0.78, 4.35, 2.02), (0.72, 0.34, 0.42), s_(b, 0.9), 0.48, 3, 0.5, 2, s + 1), d.balvan((s * 0.74, 3.98, 2.06), (0.30, 0.10, 0.12), (0.62, 0.42, 0.06), 1.0, 2, 0.1)
        d.trubka([((s * 0.2, 3.5, 2.35), 0.24), ((s * 0.72, 2.9, 2.25), 0.20), ((s * 0.98, 2.1, 2.15), 0.15)], b, 0.48, 9, hrb=0.4)
    d.trubka([((0, 4.4, 2.0), 0.34), ((0.05, 3.6, 2.45), 0.38), ((0, 3.05, 2.55), 0.30)], b, 0.48, 10, hrb=0.4)
    d.balvan((0, 1.95, 1.95), (0.80, 0.55, 0.60), (0.004, 0.003, 0.002), 0.2, 3, 0.35, 2, 5)
    for i in range(14):
        f = i * 2.4
        vetev(d, B[5 + i % 4][0], smer(f, 0.65), r.uniform(4.2, 6.4), 0.62 - 0.02 * i, b, r, 1, L, 0.10, 9, 0.6, 0.5)
    for i, (p, s, l) in enumerate(L):
        for k in range(2):
            o = p - s * r.uniform(0, 1.6) + A([r.uniform(-0.4, 0.4), 0, r.uniform(-0.4, 0.4)])
            h = min(r.uniform(3.2, 5.6), o[1] - 0.4)
            if h > 1.2:
                d.karta(LISEJNIK, o - A([0, h, 0]), (0, 1, 0), smer(r.uniform(0, 3)), 1.7, h, s_((0.075, 0.100, 0.036), r.uniform(0.7, 1.15)), s + A([0, 0.4, 0]))
        if i % 2:
            trs(d, p, 1.5, s_((0.062, 0.088, 0.030), r.uniform(0.8, 1.1)), r, 5, LIST, A([0, 9, 0]))
    return d


@dil('dum_bombadila')
def dum_bombadila():
    """Dům Toma Bombadila: nízké kamenné stavení, došková střecha skoro k zemi, teplá kulatá okna, komín."""
    d, b = Dil(), (0.21, 0.195, 0.17)
    d.kvadr((0, 0, 0), (11.0, 3.1, 6.2), b, 0.42, 0.2)
    def strecha(o):
        def fn(u, v):
            x, t = (u - 0.5) * (13.4 + o), v * 2 - 1
            y = 5.9 + o * 0.5 - 4.0 * abs(t) ** 1.45 + 0.35 * (2 * u - 1) ** 2 + 0.09 * sin(u * 34) * sin(v * 21)
            return (x, y, t * 4.7)
        return fn
    d.mat(3).plocha(strecha(0), 48, 26, lambda p: s_((0.155, 0.118, 0.062), 0.78 + 0.3 * abs(sin(p[0] * 5.1 + sin(p[2] * 3)))), 0.46, 70, True, sumek=0.5).mat()
    for s in (-1, 1):  # štíty
        d.deska([(-3.0, 0), (3.0, 0), (2.5, 1.6), (0, 2.9), (-2.5, 1.6)], 0.2, s_(b, 0.95), 0.42, (s * 5.4, 2.9, 0), (0, pi / 2, 0))
        d.mat(3).trubka([((s * 6.7, 2.2, -4.7), 0.16), ((s * 6.8, 4.6, -2.6), 0.17), ((s * 6.8, 6.2, 0), 0.20), ((s * 6.8, 4.6, 2.6), 0.17), ((s * 6.7, 2.2, 4.7), 0.16)], s_(DREVO, 1.3), 0.46, 8).mat()
    for x in (-3.4, 3.4):
        d.rotace([(0.78, 0), (0.86, 0.10), (0.78, 0.18)], s_(DREVO, 1.5), 0.46, 20, (x, 1.75, 3.05), sklon=(pi / 2, 0, 0))
        d.rotace([(0.66, 0.10), (0.02, 0.13)], (1.0, 0.64, 0.24), 1.0, 20, (x, 1.75, 3.08), sklon=(pi / 2, 0, 0))
        for t in (0, pi / 2):
            d.kvadr((x, 1.70, 3.26), (1.4, 0.09, 0.07), s_(DREVO, 1.3), 0.46, 0.02, (0, 0, t)) if not t else d.kvadr((x, 1.08, 3.26), (0.09, 1.34, 0.07), s_(DREVO, 1.3), 0.46, 0.02)
    d.mat(3).rotace([(1.22, 0), (1.30, 0.14), (1.18, 0.24), (0.02, 0.26)], (0.15, 0.075, 0.035), 0.46, 24, (0, 1.25, 3.02), sklon=(pi / 2, 0, 0)).mat()
    d.balvan((0.62, 1.25, 3.34), (0.09, 0.09, 0.09), ZLATO, 0.78, 2, 0)
    d.kvadr((0, 0, 3.8), (2.9, 0.22, 1.5), s_(b, 0.8), 0.42, 0.06)
    r = random.Random(3)
    for i in range(16):
        d.balvan((3.0 + r.uniform(-0.55, 0.55), 0.35 + i * 0.44, -2.9 + r.uniform(-0.25, 0.25)), (0.62, 0.38, 0.55), s_(b, r.uniform(0.75, 1.1)), 0.42, 2, 0.4, 1.5, i)
    d.rotace([(0.42, 7.2), (0.36, 7.7), (0.30, 7.75)], (0.02, 0.016, 0.014), 0.42, 12, (3.0, 0, -2.9))
    for x in (-5.0, 5.0):
        d.karta(BRECTAN, (x, 3.0, 3.16), (0.02, -1, 0.02), (1, 0, 0), 1.5, 2.9, (0.045, 0.072, 0.026), (0, 0.2, 1))
    return d


# ================= věci, které se dají rozbít =================
def leknin():
    """Kvetoucí leknín Zlatěnky: velké listy a bílý svítící květ. Dokud kvete, Bombadila nic nezraní."""
    d, r = Dil(), random.Random(7)
    for i in range(6):
        f, q, R = i * 1.05 + 0.2, r.uniform(0.95, 1.55), r.uniform(0.62, 0.92)
        o = smer(f) * q
        d.rotace([(R * 0.98, 0.02), (R, 0.06), (R * 0.93, 0.08), (0.02, 0.05)], s_((0.036, 0.085, 0.028), r.uniform(0.8, 1.2)), 0.36, 22, (o[0], 0.03 + 0.012 * i, o[2]), lambda u: 1 - 0.75 * max(0, 1 - abs(((u + pi) % (2 * pi)) - pi) / 0.22))
    for k, (n, l, v, w) in enumerate(((9, 0.95, 0.42, 0.30), (8, 0.74, 0.62, 0.26), (6, 0.46, 0.74, 0.20))):
        for i in range(n):
            f = i * 2 * pi / n + k * 0.35
            u, p = smer(f), smer(f + pi / 2)
            def list_(a, c, u=u, p=p):
                s = sin(pi * min(1, a * 0.93 + 0.07)) ** 0.8
                return tuple(u * (0.10 + a * l) + p * ((c - 0.5) * 2 * w * s) + A([0, 0.18 + v * a ** 1.5 + 0.10 * (2 * c - 1) ** 2 * s, 0]))
            d.plocha(list_, 6, 4, (0.72, 0.70, 0.66) if k else (0.66, 0.60, 0.62), 0.34, 70, True, tma=0, sumek=0.1)
    d.balvan((0, 0.42, 0), (0.20, 0.17, 0.20), (1.0, 0.76, 0.22), 1.0, 2, 0.25, 4)
    return d


def zila():
    """Ložisko mithrilu, které Balrog brání: skála s hrozny svítivých krystalů."""
    d, r = Dil(), random.Random(15)
    for i in range(9):
        f, q = i * 0.70, 1.55 + 0.2 * sin(i * 2)
        d.balvan((sin(f) * q, 0.35 + 0.35 * (i % 2), cos(f) * q), (0.95, r.uniform(0.7, 1.15), 0.90), s_(SKALA['moria'], r.uniform(0.8, 1.2)), 0.44, 2, 0.42, 1.1, i, 0.8)
    d.balvan((0, 1.1, 0), (1.7, 1.75, 1.6), SKALA['moria'], 0.44, 3, 0.45, 1.0, 3, 0.8)
    for i in range(22):
        f, e = i * 2.4, r.uniform(0.15, 1.2)
        s = A([sin(f) * cos(e), sin(e), cos(f) * cos(e)])
        p, l, w = A([0, 1.1, 0]) + s * 1.25, r.uniform(0.9, 2.1), r.uniform(0.14, 0.30)
        c = (0.40, 0.60, 0.90) if i % 3 else (0.17, 0.34, 0.56)
        kde = Dil().rotace([(w, 0), (w * 1.05, l * 0.72), (0.02, l)], c, 1.0 if i % 3 == 0 else 0.40, 6, uhel=20, tma=0)
        d.vloz(kde, tuple(p), 1.0, f, 1.0, (pi / 2 - e, 0, 0))
    return d


def prach():
    """Důlní vozík se sudy střelného prachu (Saruman nebyl první)."""
    d = KNIH['vozik']()
    d = Dil().vloz(d, (0, 0, 0), 1.15)
    for i, (x, z, y) in enumerate(((-0.36, -0.55, 1.35), (0.36, -0.55, 1.35), (-0.36, 0.45, 1.35), (0.36, 0.45, 1.35), (0, -0.05, 2.15))):
        d.mat(3).rotace([(0.30, 0), (0.37, 0.18), (0.39, 0.42), (0.37, 0.66), (0.30, 0.84), (0.02, 0.84)], (0.30, 0.10, 0.045), 0.46, 16, (x, y, z)).mat()
        for q in (0.16, 0.66):
            d.rotace([(0.375, y + q), (0.395, y + q + 0.05), (0.375, y + q + 0.10)], ZELEZO, 0.66, 16, (x, 0, z))
        d.trubka([((x, y + 0.84, z), 0.025), ((x + 0.06, y + 1.02, z + 0.03), 0.02), ((x + 0.02, y + 1.14, z + 0.09), 0.03)], (1.0, 0.55, 0.12) if i == 4 else (0.32, 0.26, 0.17), 1.0 if i == 4 else 0.2, 5)
    return d


VECI.update(leknin=leknin, zila=zila, prach=prach)
_les = ['kapradi', 'kapradi', 'koreny_zed', 'listi_zem', 'houby', 'trava', 'suti_fangorn']
PATA.update(amon_hen=(['kapradi', 'listi_zem', 'trava', 'suti_roklinka', 'koreny_zed'], 1.6), stary_hvozd=(_les, 1.9), pristavy=(['trava', 'suti_roklinka', 'ker'], 0.7), zily=(['suti_moria', 'drobky_moria', 'drobky_moria'], 0.8))
BREH.update(amon_hen=(['rakosi', 'suti_roklinka', 'trava', 'kapradi'], 1.5), stary_hvozd=(['bazina_drn', 'rakosi', 'rakosi', 'kapradi', 'bazina_drn2'], 1.2), pristavy=([], 1))


# ================= Amon Hen: Balrog dohání Společenstvo =================
def amon_hen():
    """Břeh Anduiny s čluny, louka Parth Galen, cesta lesem do kopce a Stolec Vidění na vrcholu."""
    m = Mapa('amon_hen', KNIH, 61)
    m.prazdno = [[0, -6, 5], [0, 196, 7], [-15, 212, 4], [15, 212, 4]]
    P = lambda a, b, c, d, h, s, st, sv=None: (m.plocha(a, b, c, d, h, s, sv), m.styl.__setitem__(-1, st))[0]
    a = P(-34, -14, 30, 34, 0, 0, 'les')               # břeh Anduiny
    b = P(-27, 30, 27, 82, 0, 1, 'les')                # Parth Galen
    P(-6, 78, 6, 108, 0, 1, 'skala', (1, 82, 0, 104, 5))
    c = P(-28, 104, 28, 146, 5, 2, 'les')              # lesní svah
    c2 = P(-58, 112, -24, 138, 5, 2, 'les')            # slepá mýtina
    P(24, 116, 50, 130, 5, 2, 'skala', (0, 28, 5, 46, 9))
    s = P(46, 104, 92, 150, 9, 3, 'les')               # staré schody
    P(62, 146, 76, 172, 9, 3, 'skala', (1, 150, 9, 168, 15))
    P(20, 168, 80, 184, 15, 3, 'skala')
    v = P(-30, 164, 30, 222, 15, 4, 'skala')           # vrchol
    m.tvar(2, -30, -12, -27, 40, 9.0)
    m.cesta([(0, -8), (4, 14), (0, 40), (-4, 62), (0, 84), (0, 106), (6, 122), (26, 123), (48, 123), (66, 128), (69, 148), (69, 174), (40, 176), (16, 180), (0, 188)], 2.0), m.cesta([(4, 122), (-24, 126), (-44, 125)], 1.4)
    m.steny({'les': dict(dily=['strom_elf0', 'borovice0', 'strom_elf0', 'borovice1'], krok=3.4, m=(0.95, 1.35), venku=1.4, natoc=0.5, prez=['skala_roklinka0', 'borovice1'], dal2=4.5), 'skala': styl_skal('roklinka', prez=['borovice1', 'strom_elf0'], dal2=5)})
    # čluny Společenstva
    for x, z, u in ((-18.5, 4, 0.5), (-18.0, 11, 0.2), (-19.4, 19, -0.35)):
        m.dej('clun_elf', x, z, u, 1.25, y=0.05, kruh=1.3)
    m.dej('clun_elf', -27, 27, 0.9, 1.2, y=-0.05)
    m.dej('ohen_tabor', 8, 10, 0.3, 1.0, kruh=0.9), m.ohen(8, 10, 0.8, 1.2)
    for x, z in ((11, 8), (6, 13), (12, 13)):
        m.dej('kmen_lezi', x, z, x * 2.0, 0.5, kruh=0.8)
    for q, k in ((a, 9), (b, 12), (c, 17), (c2, 12), (s, 13)):
        m.nasyp(q, ['strom_elf0', 'borovice0', 'strom_elf0', 'borovice1'], k, 2, (0.85, 1.25), kruh=0.65, rozestup=1.3)
        m.nasyp(q, ['kapradi', 'trava', 'trava', 'listi_zem', 'ker'], k * 5, 1, (0.8, 1.4)), m.nasyp(q, tri('kamen_roklinka'), k // 2, 1.5, (0.5, 1.3), kruh=0.9)
    # rozvaliny Gondoru
    for x, z, u in ((0, 34, 0), (0, 106, 0), (47, 123, pi / 2), (69, 149, 0), (30, 176, pi / 2)):
        m.dej('oblouk_amon_hen', x, z, u, 1.35), m.kruhy.extend([[x + cos(u) * k * 3.4, z - sin(u) * k * 3.4, 1.0, 0] for k in (-1, 1)])
    for x, z, u in ((-16, 72, 0.6), (17, 58, -0.9), (54, 140, 2.2), (86, 116, -1.2), (-52, 134, 1.2)):
        m.dej('oblouk_amon_hen', x, z, u, 1.0, kruh=2.6)
    for x, z, u in ((58, 109, 0), (80, 109, 0)):
        m.dej('gondor_socha', x, z, u, 1.0, tint=0.55, kruh=1.6)
    for x, z in ((-8, 76), (8, 76), (-9, 110), (12, 132), (52, 116), (84, 142), (62, 170), (76, 178), (-40, 116)):
        m.dej('ohniste_gondor', x, z, x, 0.9, tint=0.6, kruh=0.75), m.ohen(x, z, 1.5, 1.1)
    # vrchol: Stolec Vidění
    m.znak('stolec_amon_hen', 0, 213, pi, 1.15, kruh=6.6)
    for i in range(9):
        f = -2.35 + i * 0.5875
        if abs(f) < 1.9:
            x, z = sin(f) * 25, 193 - cos(f) * 24
            if not (x > 14 and 166 < z < 188):
                m.dej('oblouk_amon_hen', x, z, f, 1.1, kruh=2.6)
    ohne(m, 'ohniste_gondor', [(-15, 184), (15, 190), (-17, 202), (17, 203)], sila=1.4)
    m.nasyp(v, tri('kamen_roklinka'), 8, 3, (0.6, 1.4), kruh=0.9, kde='kraj'), m.nasyp(v, ['trava', 'suti_roklinka', 'listi_zem'], 40, 2, (0.8, 1.3))
    kolem_hor(m, 'hory', 1.7, 80, 1.0, 9, -8)
    m.opary = [[-24, 14, 18], [0, 58, 16], [0, 124, 16], [0, 194, 18]]
    m.uloz([0, -6, 0], [0, 196], [-15, 212, 15, 212])


# ================= Šedé přístavy =================
def pristavy():
    """Mithlond v zálivu Lhûn: elfí brána, přístavní čtvrť, loděnice a dlouhé bílé molo, na kterém čeká Círdan."""
    m = Mapa('pristavy', KNIH, 73)
    m.prazdno = [[0, -4, 4], [0, 226, 8], [-13, 238, 4], [13, 238, 4]]
    a = m.sal(0, 12, 54, 42, 'les', 0)                  # cesta z Věžových vrchů
    m.mistnost(-6, 30, 6, 46, 'elf', 1)
    b = m.sal(0, 66, 50, 46, 'elf', 1)                  # brána a náměstí
    m.mistnost(-6, 86, 6, 102, 'elf', 2)
    c = m.sal(0, 122, 62, 46, 'elf', 2)                 # přístavní čtvrť
    m.mistnost(28, 114, 44, 126, 'elf', 3)
    d = m.sal(64, 126, 48, 56, 'elf', 3)                # loděnice
    e = m.sal(-46, 122, 34, 26, 'elf', 2)               # slepá ulička: sklady
    f = m.mistnost(-52, 142, 52, 262, 'skala', 4)       # záliv s molem
    m.steny({'les': dict(dily=['strom_elf1', 'borovice0', 'strom_elf0'], krok=3.4, m=(0.95, 1.3), venku=1.4, natoc=0.5, prez=['skala_roklinka0', 'utes_roklinka'], dal2=4.5), 'elf': styl_zdi('elf_zed', prez=['strom_elf1', 'borovice1'], dal2=4), 'skala': styl_skal('roklinka', dal2=6)})
    # voda: celý záliv kromě mola a břehu
    for q in ((-34, 172, -34, 250, 24), (34, 172, 34, 250, 24), (-22, 258, 22, 258, 13), (-14, 186, -14, 196, 8.6), (14, 186, 14, 196, 8.6)):
        m.tvar(2, *q)
    m.tvar(2, 70, 118, 70, 142, 7.0)                    # suchý dok zatopený
    m.cesta([(0, -6), (0, 40), (0, 66), (0, 100), (0, 122), (0, 150), (0, 214)], 2.6), m.cesta([(0, 120), (40, 120), (56, 122)], 2.0), m.cesta([(0, 122), (-46, 122)], 1.6)
    # brány
    for z in (31, 45, 87, 101):
        m.dej('elf_oblouk', 0, z, 0, 1.25), m.kruhy.extend([[-3.9, z, 0.6, 0], [3.9, z, 0.6, 0]])
    for x, u in ((29, pi / 2), (43, pi / 2), (-29.5, pi / 2)):
        m.dej('elf_oblouk', x, 120 if x > 0 else 122, u, 1.25), m.kruhy.extend([[x, (120 if x > 0 else 122) + s * 3.9, 0.6, 0] for s in (-1, 1)])
    luc = lambda body: [(m.dej('elf_lucerna', x, z, m.r.uniform(0, 6), 1.15, kruh=0.4), m.ohen(x, z, 2.6, 0.85)) for x, z in body]
    luc([(-5, 2), (5, 14), (-6, 26), (-12, 52), (12, 52), (-20, 66), (20, 66), (-12, 80), (12, 80), (-10, 108), (10, 108), (-24, 128), (24, 134), (-54, 116), (-38, 130), (50, 106), (80, 106), (48, 146), (82, 146)])
    # náměstí: kašna, sochy, domy za zdí
    m.dej('fontana', 0, 66, 0, 1.2, kruh=3.4)
    for x, z, u in ((-17, 54, pi / 2), (17, 54, -pi / 2), (-17, 78, pi / 2), (17, 78, -pi / 2)):
        m.dej('elf_socha', x, z, u, 1.2, kruh=1.3)
    for x, z, u, h in ((-40, 60, pi / 2, 1.1), (40, 62, -pi / 2, 1.15), (-42, 92, pi / 2, 0.9), (43, 90, -pi / 2, 0.95), (-44, 34, pi / 2, 0.8)):
        m.dej('elf_dum' if h > 1 else 'elf_dum_maly', x, z, u, h, y=1)
    # čtvrť: altány, stoly, sudy a bedny na cestu na Západ
    for x, z in ((-19, 110), (20, 137)):
        m.dej('elf_altan', x, z, 0, 1.0), m.kruhy.extend([[x + sin(i * pi / 4 + pi / 8) * 2.9, z + cos(i * pi / 4 + pi / 8) * 2.9, 0.45, 0] for i in range(8)])
    for q, k in ((c, 12), (e, 12), (d, 9)):
        m.nasyp(q, ['bedna', 'sud', 'sud', 'patnik_pristav'], k, 1.6, (0.95, 1.3), kruh=0.75, kde='kraj')
    m.nasyp(a, ['strom_elf1', 'borovice0', 'strom_elf0'], 9, 2, (0.85, 1.2), kruh=0.6), m.nasyp(a, ['trava', 'kapradi', 'ker', 'ker_kvet'], 55, 1, (0.8, 1.4)), m.nasyp(b, ['ker_kvet', 'ker', 'trava'], 26, 1.2, (0.8, 1.2), kde='kraj')
    # loděnice
    m.dej('lod_kostra', 54, 128, 0, 1.0, kruh=3.4), m.kruhy.extend([[54, 123.5, 2.8, 0], [54, 132.5, 2.8, 0]])
    m.dej('lod_labut', 70, 130, 0, 0.92, y=0.35), m.kruhy.extend([[70, z, 2.1, 2] for z in (124, 128, 132, 136)])
    m.dej('leseni', 60.5, 141, 0, 0.8, kruh=2.2), m.dej('jerab', 82, 134, -pi / 2, 0.55, kruh=2.0)
    # záliv: molo s patníky, lodě, maják
    for z in range(154, 212, 9):
        for x in (-5.6, 5.6):
            m.dej('patnik_pristav', x, z, x + z, 1.0, kruh=0.6)
    luc([(-5.4, 158), (5.4, 176), (-5.4, 194), (5.4, 212), (-20, 214), (20, 214), (-20, 240), (20, 240)])
    for x, z, u, h in ((-20, 168, 0.06, 1.0), (21, 190, pi - 0.05, 1.08), (-32, 206, 0.4, 1.1), (36, 164, -0.5, 0.95), (-30, 244, 1.1, 1.15), (33, 238, 2.3, 1.1)):
        m.dej('lod_labut', x, z, u, h, y=0.15), m.kruhy.extend([[x + sin(u) * o, z + cos(u) * o, 2.2, 2] for o in (-4.5, -1.5, 1.5, 4.5)])
    m.dej('majak_elf', -44, 150, 0, 1.0, kruh=3.8), m.dej('majak_elf', 44, 262, 0, 1.25, y=-1), m.ohen(-44, 150, 12, 1.5)
    for i in range(12):
        f = i * pi / 6
        if abs(sin(f)) > 0.3:
            m.dej('elf_sloup', sin(f) * 18.5, 226 + cos(f) * 13.5, f, 0.95, kruh=0.8)
    kolem_hor(m, 'hory', 1.5, 85, 0.8, 9, -6)
    m.opary = [[-30, 190, 24], [30, 190, 24], [0, 250, 26], [70, 130, 12], [0, 66, 14]]
    m.uloz([0, -4, 0], [0, 226], [-13, 238, 13, 238])


# ================= Starý hvozd =================
def stary_hvozd():
    """Tajné kolo: vysoký živý plot, Paseka ohňů, Mohylové vrchy, Stařík Vrbák v údolí Opletnice a palouk Toma Bombadila."""
    m = Mapa('stary_hvozd', KNIH, 83)
    m.prazdno = [[0, -4, 4], [48, 196, 9], [32, 214, 4], [64, 214, 4], [30, 190, 3.2], [66, 188, 3.2], [40, 212, 3.2], [60, 178, 3.2], [36, 178, 3.2]]
    a = m.sal(0, 12, 46, 42, 'les', 0)
    m.mistnost(-5, 30, 7, 48, 'les', 1)
    b = m.sal(0, 68, 52, 46, 'les', 1)                  # Paseka ohňů
    b2 = m.sal(-40, 74, 36, 26, 'les', 1)
    m.mistnost(24, 62, 42, 74, 'les', 2)
    c = m.sal(66, 72, 58, 56, 'vrchy', 2)               # Mohylové vrchy
    m.mistnost(56, 96, 70, 116, 'les', 3)
    d = m.sal(54, 134, 64, 44, 'les', 3)                # Opletnice
    m.mistnost(42, 152, 56, 172, 'les', 4)
    e = m.sal(48, 196, 66, 56, 'les', 4)                # palouk
    m.cesta([(0, -6), (2, 20), (0, 44), (4, 66), (30, 68), (60, 74), (64, 100), (58, 120), (46, 138), (49, 160), (48, 200)], 1.6), m.cesta([(0, 68), (-40, 74)], 1.2)
    # Opletnice: líná hnědá říčka a tůně s lekníny
    m.tvar(2, 24, 128, 48, 124, 3.6), m.tvar(2, 48, 124, 84, 132, 4.2)
    m.tvar(2, 26, 190, 30, 190, 4.6), m.tvar(2, 66, 188, 70, 187, 4.8), m.tvar(2, 40, 212, 42, 214, 3.8)
    m.steny({'les': dict(dily=['stena_lesa0', 'stena_lesa1'], krok=5.6, sire=8.4, m=(0.95, 1.1), my=(0.9, 1.15), venku=1.3, natoc=0.12, uzsi='prastary1', sire_uzsi=4, prez=['prastary1', 'prastary0', 'strom_elf1'], dal2=5.5), 'vrchy': styl_skal('roklinka', prez=['menhir0', 'mrtvy1'], dal2=5)})
    for q, k in ((a, 8), (b2, 8), (d, 9)):
        m.nasyp(q, tri('prastary'), k, 3.2, (0.62, 0.95), kruh=1.4, rozestup=1.2)
    for q, k in ((a, 9), (b, 7), (b2, 6), (d, 11), (e, 7)):
        m.nasyp(q, ['kapradi', 'trava', 'houby', 'listi_zem', 'ker', 'trava'], k * 6, 1, (0.8, 1.5)), m.nasyp(q, ['parez', 'kmen_lezi'], 4, 2, (0.7, 1.0), kruh=1.0)
    m.dej('korenovy_oblouk', 1, 32, 0, 1.1), m.dej('korenovy_oblouk', 32, 68, pi / 2, 1.1), m.dej('korenovy_oblouk', 62, 114, 0, 1.15)
    # Paseka ohňů: kde kdysi Brandorádi spálili stromy
    m.dej('hranice', 0, 70, 0.4, 0.9, kruh=2.2), m.ohen(0, 70, 2.2, 1.8)
    m.nasyp(b, 'mrtvy_popel', 11, 2, (0.8, 1.2), kruh=0.8), m.nasyp(b, 'parez', 6, 2, (0.8, 1.1), kruh=0.9)
    for x, z in ((-18, 54), (18, 84), (-50, 80), (12, 6), (-12, 20)):
        m.dej('houby_svit', x, z, x, 1.6), m.ohen(x, z, 0.8, 0.6)
    # Mohylové vrchy
    for x, z, h in ((50, 58, 1.2), (82, 60, 1.35), (84, 86, 1.1), (48, 88, 1.0)):
        m.dej('mohyla', x, z, m.r.uniform(-0.5, 0.5) + (0 if z > 70 else 0.2), h, kruh=3.6 * h)
    for i in range(11):
        f = i * 2 * pi / 11
        m.dej('menhir' + str(i % 2), 66 + sin(f) * 11, 73 + cos(f) * 11, f, m.r.uniform(0.9, 1.25), kruh=0.8)
    ohne(m, 'ohniste_morgul', [(60, 66), (73, 80)], sila=1.0), m.nasyp(c, ['trava_sucha', 'kosti', 'trava'], 50, 2, (0.8, 1.4))
    # Stařík Vrbák
    m.znak('vrbak', 66, 140, pi + 0.35, 1.05, kruh=3.4), m.ohen(65, 136, 2.0, 0.5)
    m.nasyp(d, ['bazina_drn', 'rakosi', 'kapradi'], 40, 1.5, (0.8, 1.4))
    for x, z in ((30, 118), (80, 120), (34, 146), (52, 150)):
        m.dej('houby_svit', x, z, x, 1.8), m.ohen(x, z, 0.8, 0.7)
    # palouk: dům, lucerny, květiny
    m.dej('dum_bombadila', 48, 218.6, pi, 1.0, kruh=4.0), m.kruhy.extend([[42.5, 218.6, 3.4, 0], [53.5, 218.6, 3.4, 0]]), m.ohen(44.6, 214.4, 2, 1.4), m.ohen(51.4, 214.4, 2, 1.4)
    for x, z in ((40, 176), (57, 176), (22, 202), (74, 202), (38, 206), (58, 206)):
        m.dej('elf_lucerna', x, z, x, 1.05, kruh=0.4), m.ohen(x, z, 2.4, 0.9)
    m.nasyp(e, ['ker_kvet', 'trava', 'trava', 'ker_kvet'], 70, 1.4, (0.7, 1.3)), m.nasyp(e, 'strom_elf1', 5, 2, (0.8, 1.0), kruh=0.6, kde='kraj')
    m.opary = [[0, 12, 14], [0, 68, 14], [66, 72, 22], [54, 130, 22], [28, 190, 10], [68, 188, 10]]
    m.uloz([0, -4, 0], [48, 196], [32, 214, 64, 214])


# ================= Mithrilové žíly: obrana ve vlnách =================
def zily():
    """Jeskyně se třemi ložisky mithrilu; trpaslíci přicházejí třemi štolami, po kolejích jezdí vozíky s prachem."""
    m = Mapa('zily', KNIH, 97)
    m.prazdno = [[0, 0, 6], [-19, -8, 4.5], [19, -8, 4.5], [0, 20, 4.5], [0, 54, 6], [-46, 8, 6], [46, 8, 6], [-12, -21, 3.5], [12, -21, 3.5]]
    h = m.sal(0, 6, 72, 64, 'skala', 0)
    l = m.sal(-46, 8, 32, 13, 'skala', 0)
    p = m.sal(46, 8, 32, 13, 'skala', 0)
    s = m.sal(0, 48, 14, 32, 'skala', 0)
    m.steny({'skala': styl_skal('moria', dal2=6)})
    m.cesta([(0, 60), (0, 26)], 2.0), m.cesta([(-60, 8), (-36, 8), (-22, -4)], 1.8), m.cesta([(60, 8), (36, 8), (22, -4)], 1.8), m.cesta([(-18, -6), (0, 2), (18, -6)], 1.6), m.cesta([(0, 2), (0, 18)], 1.6)
    for x, z, u in ((0, 63.0, pi), (-61.0, 8, pi / 2), (61.0, 8, -pi / 2)):
        m.dej('stola_vchod', x, z, u, 1.0)
    for x, z, u in ((0, 35, 0), (0, 46, 0), (-34, 8, pi / 2), (-45, 8, pi / 2), (34, 8, pi / 2), (45, 8, pi / 2)):
        m.dej('vyztuha', x, z, u, 1.35)
    for z in (28, 36, 44, 52):
        m.dej('koleje', 0, z, 0, 1)
    for x in (30, 38, 46, 54):
        m.dej('koleje', x, 8, pi / 2, 1), m.dej('koleje', -x, 8, pi / 2, 1)
    # skalní věže k seskoku a sloupy, které drží strop
    for x, z in ((-22, 24), (22, 24), (-27, -16), (27, -16)):
        m.dej('trp_sloup_moria', x, z, 0, 1.25, kruh=2.1)
    m.nasyp(h, 'jehla_moria', 7, 2, (0.9, 1.5), kruh=1.4, kde='kraj'), m.nasyp(h, 'krystaly_mithril', 15, 1.2, (0.8, 1.7), kruh=0.8, kde='kraj')
    m.nasyp(h, ['suti_moria', 'kamen_moria0', 'kamen_moria1', 'bedna', 'sud'], 26, 1.4, (0.8, 1.4), kde='kraj'), m.nasyp(h, 'suti_moria', 10, 3, (0.7, 1.1), kde='vse')
    m.dej('leseni', -31, 27, 0.7, 0.9, kruh=2.4), m.dej('leseni', 31.5, 26, -0.7, 0.9, kruh=2.4), m.dej('pec_moria', 26, 34.6, pi, 1.1, kruh=2.6), m.ohen(26, 31, 1.8, 1.4), m.dej('pec_moria', -26, 34.6, pi, 1.1, kruh=2.6), m.ohen(-26, 31, 1.8, 1.4)
    ohne(m, 'pochoden_moria', [(-34, -6), (34, -6), (-10, 36), (10, 36), (-35, 20), (35, 20), (-8, -24), (8, -24), (-6, 58), (6, 58), (-56, 2.5), (56, 2.5), (-42, 13.4), (42, 13.4)], 2.6, sila=1.2)
    for x, z in ((-19, -8), (19, -8), (0, 20)):  # mithril svítí
        m.ohen(x, z, 2.6, 0.7)
    m.opary = [[0, 6, 26], [-46, 8, 12], [46, 8, 12], [0, 48, 12]]
    m.uloz([0, 0, 0], [0, 44], [-12, -21, 12, -21])
