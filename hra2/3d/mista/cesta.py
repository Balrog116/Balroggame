"""Hra 2 – místa podle knihy a filmů, která navazují příběhem: cesta s Gandalfem Šedým (pád, podzemní jezero, Nekonečné schodiště a vrchol
Zirakzigilu), nitro Hory osudu, Temný hvozd s Gandalfem Bílým a Moria = Balrogova základna. Spouští se přes mapy.py."""
import random
import math

import knihovna
import veze
from dilna import Dil, Mapa, cos, pi, sin
from knihovna import KAMEN, KNIH, KOST, ZELEZO, ZLATO, dil, s_
from mapy import hor, kolem_hor, ohne, pary, styl_skal, styl_zdi, tri

MITHRIL = (0.52, 0.58, 0.68)
ZAR = (1.0, 0.30, 0.03)


# ================= díly =================
@dil('sloup_obri')
def sloup_obri():
    """Obří sloup trpasličí síně, 30 m: svazek hranolů, který se nahoře rozvírá do klenby."""
    b = KAMEN['moria']
    d = Dil().kvadr((0, 0, 0), (5.6, 1.2, 5.6), s_(b, 1.2), 0.42, 0.2).kvadr((0, 1.2, 0), (4.8, 1.0, 4.8), b, 0.42, 0.2)
    d.kvadr((0, 2.0, 0), (3.0, 26, 3.0), s_(b, 0.8), 0.42, 0.15)
    for i in range(4):
        f = i * pi / 2
        d.kvadr((sin(f) * 1.5, 2.0, cos(f) * 1.5), (1.4, 26, 0.9), b, 0.42, 0.12, (0, f, 0))
        for y, h in ((5, 1.0), (13, 0.8), (21, 1.0)):
            d.kvadr((sin(f) * 1.7, y, cos(f) * 1.7), (2.2, h, 0.9), s_(b, 1.3), 0.42, 0.1, (0, f, 0))
        for j in range(3):  # klenba
            d.kvadr((sin(f) * (1.9 + j * 1.5), 22.5 + j * 2.2, cos(f) * (1.9 + j * 1.5)), (2.4 - j * 0.3, 2.6, 2.2), s_(b, 1.05), 0.42, 0.15, (0, f, 0))
    return d


@dil('trun_balrog')
def trun_balrog():
    """Balrogův trůn: roztavený trpasličí trůn, za ním hřeben z černých trnů a řeka žáru."""
    b = (0.030, 0.026, 0.028)
    d = Dil()
    for i in range(5):
        d.kvadr((0, i * 0.42, -i * 0.5), (13 - i * 1.7, 0.45, 9 - i * 1.1), s_(KAMEN['moria'], 0.75 + 0.1 * i), 0.42, 0.08)
    d.kvadr((0, 2.1, -2.6), (4.6, 1.7, 3.4), b, 0.7, 0.2)
    for i in range(9):
        f = (i - 4) * 0.30
        h = (13, 10.5, 9.5, 7, 5.5)[abs(i - 4)]
        d.trubka([((sin(f) * 2.2, 2.0, -3.8), 0.85), ((sin(f) * 4.2, 2 + h * 0.5, -4.8), 0.55), ((sin(f) * 6.4, 2 + h, -3.6), 0.03)], b, 0.7, 7, hrb=0.1)
    for s in (-1, 1):
        d.trubka([((s * 2.4, 2.4, -3.6), 0.55), ((s * 2.8, 4.7, -2.0), 0.5), ((s * 2.7, 4.3, -0.6), 0.45), ((s * 3.6, 5.2, 0.4), 0.04)], b, 0.7, 7)
        knihovna.lebka(d, (s * 2.75, 5.0, -0.9), 0.62, 0)
        for j in range(3):
            d.kvadr((s * (0.7 + j * 0.75), 4.2 + (2 - j) * 1.1, -3.55 + 0.05 * j), (0.16, 2.6 - 0.5 * j, 0.25), ZAR, 1.0, 0.02, (0, 0, -s * (0.12 + j * 0.12)))
        d.kvadr((s * 1.5, 0.1, 1.2), (0.4, 0.5, 5.4), ZAR, 1.0, 0.04, (-0.42, 0, 0))
    return d


@dil('stanek_trp0', 'stanek_trp1', 'stanek_trp2', v=[0, 1, 2])
def stanek_trp(v):
    """Kamenný krám starého trpasličího tržiště: oblouk, pult a zboží (mithril, zbraně, drahokamy)."""
    b, z = KAMEN['moria'], __import__('random').Random(v + 3)
    d = Dil().kvadr((0, 0, -1.6), (6.2, 5.2, 0.8), s_(b, 0.8), 0.42, 0.12)
    for s in (-1, 1):
        d.kvadr((s * 2.9, 0, 0), (0.9, 4.6, 4.0), b, 0.42, 0.14), d.kvadr((s * 2.9, 0, 1.7), (1.3, 5.0, 1.1), s_(b, 1.2), 0.42, 0.12)
    d.kvadr((0, 4.7, 0.1), (7.6, 1.0, 4.6), s_(b, 1.1), 0.42, 0.16), d.kvadr((0, 5.7, 0.1), (5.6, 0.9, 3.6), b, 0.42, 0.16, uzsi=0.6)
    d.kvadr((0, 0, 1.3), (4.9, 1.35, 1.2), s_(b, 0.95), 0.42, 0.1), d.kvadr((0, 1.35, 1.3), (5.2, 0.2, 1.5), s_(ZLATO, 0.55), 0.62, 0.05)
    if v == 0:  # mithril: košile a kroužky
        for x in (-1.5, 0, 1.5):
            d.kvadr((x, 1.9, -0.8), (1.05, 1.6, 0.35), MITHRIL, 0.72, 0.12, uzsi=1.25), d.kvadr((x, 2.9, -0.8), (1.9, 0.5, 0.3), MITHRIL, 0.72, 0.1)
        for i in range(7):
            d.balvan((z.uniform(-2, 2), 1.68, z.uniform(1.0, 1.6)), (0.26, 0.12, 0.2), MITHRIL, 0.74, 1, 0.1)
    elif v == 1:  # sekery a meče
        for i in range(6):
            x = -2.0 + i * 0.8
            d.trubka([((x, 1.6, -1.0), 0.06), ((x, 4.1, -1.05), 0.06)], knihovna.DREVO2, 0.48, 6)
            d.deska([(-0.05, 0), (0.55, -0.38), (0.72, 0), (0.55, 0.38)], 0.05, s_(MITHRIL, 0.8), 0.7, (x, 3.8, -1.0)), d.deska([(0.05, 0), (-0.55, 0.38), (-0.72, 0), (-0.55, -0.38)], 0.05, s_(MITHRIL, 0.8), 0.7, (x, 3.8, -1.0))
    else:  # drahokamy ve zlatých mísách
        for x, c in ((-1.6, (0.9, 0.10, 0.08)), (0, (0.10, 0.75, 0.95)), (1.6, (0.15, 0.85, 0.30))):
            d.rotace([(0.25, 0), (0.18, 0.2), (0.65, 0.5), (0.7, 0.62)], ZLATO, 0.66, 12, (x, 1.55, 1.3), uhel=50)
            for i in range(6):
                d.balvan((x + z.uniform(-0.4, 0.4), 2.2, 1.3 + z.uniform(-0.35, 0.35)), (0.18, 0.2, 0.18), c, 1.0, 1, 0.2)
    return d


@dil('vyhen_obri')
def vyhen_obri():
    """Durinova výheň: tlama obří pece s žlabem na roztavený kov, 14 m."""
    b = KAMEN['moria']
    d = Dil()
    for s in (-1, 1):
        d.kvadr((s * 5.2, 0, -1), (3.0, 12, 6), b, 0.42, 0.2), d.kvadr((s * 5.2, 0, 2.2), (2.2, 9, 1.0), s_(b, 1.25), 0.42, 0.12), d.kvadr((s * 3.4, 7.2, 0), (2.6, 2.4, 5), s_(b, 1.1), 0.42, 0.2, (0, 0, s * 0.6))
        d.trubka([((s * 7.4, 0, 0), 0.7), ((s * 7.4, 14, 0), 0.6)], s_(ZELEZO, 0.8), 0.62, 9)
        for y in (3, 8, 12):
            d.kvadr((s * 7.4, y, 0), (1.9, 0.5, 1.9), ZELEZO, 0.64, 0.1)
    d.kvadr((0, 9.0, -1), (13.4, 3.4, 6.4), b, 0.42, 0.2), d.kvadr((0, 12.4, -1), (9, 2.2, 5), s_(b, 1.1), 0.42, 0.2, uzsi=0.7)
    d.kvadr((0, 0, -3.2), (8, 9, 0.5), (1.0, 0.42, 0.05), 1.0, 0.05), d.kvadr((0, 0, -2.8), (5, 5.5, 0.4), (1.0, 0.74, 0.22), 1.0, 0.05)
    for i in range(7):
        d.kvadr((-3 + i, 0, -1.6), (0.28, 8.6, 0.28), s_(ZELEZO, 0.5), 0.62, 0.04)
    for j in range(3):
        d.kvadr((0, 2 + j * 2.6, -1.6), (7.6, 0.28, 0.3), s_(ZELEZO, 0.5), 0.62, 0.04)
    d.kvadr((0, 0, 2.6), (2.4, 0.7, 8), b, 0.42, 0.12)
    return d.kvadr((0, 0.62, 2.6), (1.4, 0.16, 7.8), ZAR, 1.0, 0.02)


@dil('kovadlina_obri')
def kovadlina_obri():
    """Kovadlina pro démona: 4 m, na ní žhavá čepel."""
    b = s_(ZELEZO, 0.8)
    d = Dil().kvadr((0, 0, 0), (3.4, 0.9, 2.6), KAMEN['moria'], 0.42, 0.15).kvadr((0, 0.9, 0), (2.0, 1.1, 1.4), b, 0.64, 0.2).kvadr((0, 1.9, 0), (3.9, 0.9, 1.7), s_(b, 1.3), 0.66, 0.14)
    d.trubka([((1.9, 2.4, 0), 0.5), ((2.8, 2.55, 0), 0.32), ((3.6, 2.6, 0), 0.03)], s_(b, 1.3), 0.66, 9)
    d.deska([(-2.6, -0.22), (1.5, -0.24), (2.3, 0), (1.5, 0.24), (-2.6, 0.22)], 0.07, ZAR, 1.0, (-0.1, 2.92, 0), (pi / 2, 0.25, 0))
    d.trubka([((-3.4, 2.95, -0.85), 0.12), ((-2.5, 2.95, -0.62), 0.12)], (0.05, 0.03, 0.02), 0.5, 7)
    d.trubka([((1.0, 0.9, 1.7), 0.13), ((1.7, 3.6, 1.25), 0.13)], knihovna.DREVO2, 0.48, 7)
    return d.kvadr((1.75, 3.3, 1.2), (1.8, 1.0, 1.0), b, 0.66, 0.12, (0, 0, -0.25))


@dil('runova_brana')
def runova_brana():
    """Teleporter: kamenný kruh 9 m s runami, uvnitř se točí žhavý závoj."""
    b = KAMEN['moria']
    d = Dil().kvadr((0, 0, 0), (11, 0.7, 5), s_(b, 1.1), 0.42, 0.12).kvadr((0, 0.7, 0), (8.6, 0.6, 3.6), b, 0.42, 0.12)
    n = 16
    for i in range(n):
        f = i * 2 * pi / n
        d.kvadr((sin(f) * 4.6, 5.6 - 0.95 + cos(f) * 4.6, 0), (1.95, 1.9, 1.7), s_(b, 0.95 + 0.2 * (i % 2)), 0.42, 0.14, (0, 0, -f))
        if i % 2:
            d.kvadr((sin(f) * 4.6, 5.6 - 0.4 + cos(f) * 4.6, 0.9), (0.22, 0.8, 0.12), ZAR, 1.0, 0.02, (0, 0, -f + 0.5)), d.kvadr((sin(f) * 4.6, 5.6 - 0.35 + cos(f) * 4.6, 0.9), (0.16, 0.7, 0.12), ZAR, 1.0, 0.02, (0, 0, -f - 0.6))
    for k in range(5):  # spirála závoje
        P = [((sin(k * 1.257 + t * 0.42) * (3.7 - t * 0.36), 5.6 + cos(k * 1.257 + t * 0.42) * (3.7 - t * 0.36), 0), 0.30 - t * 0.026) for t in range(10)]
        d.trubka(P, (1.0, 0.36, 0.05) if k % 2 else (0.85, 0.14, 0.02), 1.0, 5)
    for s in (-1, 1):
        d.trubka([((s * 5.4, 0.6, 0), 0.9), ((s * 6.6, 4, 0), 0.65), ((s * 6.2, 8.4, 0), 0.4), ((s * 4.4, 12, 0), 0.03)], (0.035, 0.03, 0.033), 0.7, 8)
    return d


@dil('pahyl_skala')
def pahyl_skala():
    """Skalní zub na vrcholu hory pokrytý ledem, 9 m."""
    d = Dil().trubka([((0, -3, 0), 2.4), ((0.3, 2, 0), 1.9), ((0.1, 6, 0.4), 1.1), ((0.6, 9.5, 0.7), 0.05)], (0.10, 0.11, 0.13), 0.42, 7, hrb=0.25, uhel=20)
    return d.trubka([((-0.9, -2, 0.6), 1.5), ((-1.2, 1.6, 0.8), 0.9), ((-1.0, 4.4, 0.9), 0.04)], (0.42, 0.52, 0.62), 0.6, 6, hrb=0.2, uhel=20)


# ================= Hora osudu =================
def hora_osudu():
    """Cesta v serpentinách po svahu a Sammath Naur, komory ohně uvnitř."""
    m = Mapa('hora_osudu', KNIH, 202)
    W, D, V = 12.0, 13.2, 8.0
    m.plocha(-40, -30, 12, 11, 0, 0), m.plocha(-38, 8, -26, 15, 0, 0)
    zs = [12.2 + i * D for i in range(4)]
    for i, z in enumerate(zs):
        s = 1 if i % 2 == 0 else -1
        m.plocha(-40, z, 40, z + W, 0, 1 if i < 2 else 2, (0, -26 * s, i * V, 26 * s, (i + 1) * V))
        if i < 3:
            m.plocha(*((27, z + W - 3, 39, z + D + 3) if s > 0 else (-39, z + W - 3, -27, z + D + 3)), (i + 1) * V, 1 if i < 2 else 2)
    top = 4 * V
    zk = zs[3] + W
    m.plocha(-38, zk - 3, -28, zk + 16, top, 3)
    m.plocha(-46, zk + 12, 22, zk + 72, top, 3)
    m.styl[0] = m.styl[1] = m.styl[-1] = m.styl[-2] = 'skala'
    m.prazdno = [[-26, -22, 5], [-10, zk + 52, 6], [-20, zk + 64, 4], [2, zk + 64, 4]]
    m.steny({'skala': styl_skal('mordor', dal2=5.5)})
    H = m.H
    for i, z in enumerate(zs):  # srázy mezi serpentinami a balvany na vnějším okraji
        for j in range(13):
            x = -39 + j * 6.5
            h = H(x, z + 5)
            d = h - (H(x, z - 6) if i else 0)
            if not (i == 0 and -38 < x < -26) and d > 0.6:
                m.dej('hrana_mordor' + str(j % 3), x, z - 0.4, pi, 1.0, d / 9.1 + 0.12, y=h - 9.1 * (d / 9.1 + 0.12), zem=False)
            if d > 2.2 and j % 2 and i:
                m.dej('kamen_mordor' + str(j % 3), x, z + 0.4, j, 1.0, y=h, zem=False)
        for s in (-1, 1):
            m.dej('utes_mordor', s * 43.5, z + 6, s * pi / 2, 1.1, 1.1, y=H(s * 38, z + 6) - 10, zem=False)
    for j in range(8):  # svah nad poslední serpentinou
        x = -42 + j * 12
        if not -38 < x < -28:
            m.dej('utes_mordor', x, zk + 1.8, pi, 1.45, 1.4, y=top - 10, zem=False)
    m.dej('sammath_naur', -33, zk + 7, pi, 0.62), m.ohen(-33, zk + 9, 4, 1.6)
    for x, z in ((-20, 24), (6, 24), (30, 24), (22, 37), (-8, 37), (-20, 51), (12, 51), (24, 64), (-6, 64), (-33, zk + 4)):
        m.dej('ohniste_mordor', x, z - 1, x, 1, kruh=0.8), m.ohen(x, z - 1, 1.5, 1.1)
    # komory ohně: láva po obou stranách a kamenný jazyk, na kterém skončil Prsten
    for t in ((-36, zk + 30, -30, zk + 60, 6.5), (8, zk + 34, 12, zk + 60, 6.5), (-28, zk + 68, 6, zk + 68, 3)):
        m.tvar(2, *t), m.ohen((t[0] + t[2]) / 2, (t[1] + t[3]) / 2, 1.0, 2.6), m.ohen(t[0], t[1], 1.0, 1.7), m.ohen(t[2], t[3], 1.0, 1.7)
    m.cesta([(-33, zk + 10), (-22, zk + 24), (-12, zk + 36), (-10, zk + 56)], 3.0)
    for x, z in ((-22, zk + 28), (-1, zk + 28), (-20, zk + 60), (0, zk + 58)):
        m.dej('mordor_hrot', x, z, x, 0.8, kruh=1.6)
    m.nasyp(0, ['suti_mordor', 'kosti', 'kamen_mordor0'], 16, 1.5, (0.8, 1.5)), m.nasyp(0, 'lavova_puklina', 5, 4, (0.9, 1.4)), m.nasyp(len(m.M) - 1, ['suti_mordor', 'kosti'], 14, 2, (0.9, 1.4))
    m.nasyp(len(m.M) - 1, 'jehla_mordor', 7, 3, (0.8, 1.4), kruh=1.4, kde='kraj')
    m.opary = [[-14, -10, 16], [0, 40, 20], [-12, zk + 42, 26]]
    m.dej('sopka', -8, zk + 212, 0.6, 5.0, 7.2, y=top - 60, tint=1.25, dalka=True)  # žhnoucí kužel nad komorami ohně
    kolem_hor(m, 'hory_mordor', 2.0, 66, 1.3, 10, -20), hor(m, 'baraddur', [(150, -40, -pi / 2, 1.6)], -14)
    m.uloz([-26, -22, 0], [-10, zk + 52], [-20, zk + 64, 2, zk + 64])


# ================= s Gandalfem do hlubin a na vrchol =================
def pad():
    """Šachta, kterou padají: prstenec skal se opakuje po 19 m a hra ho posouvá vzhůru (vzhled.pad)."""
    m = Mapa('pad', KNIH, 301)
    m.sal(0, 0, 30, 30, None, 0)
    P = 19.0
    for k in range(-4, 5):
        for i in range(16):
            f = i * pi / 8
            m.dej('utes_moria', sin(f) * (25 + 2 * (i % 3)), cos(f) * (25 + 2 * (i % 3)), f + pi, 1.25, 1.0, y=k * P, tint=0.9 + 0.1 * (i % 4))
        for i, (f, r_) in enumerate(((0.4, 21), (2.3, 20), (3.9, 21), (5.2, 20))):
            m.dej('jehla_moria', sin(f) * r_, cos(f) * r_, f, 1.6, 1.6, y=k * P + i * 4, tint=1.1)
        m.dej('trp_zed_moria', 0, 23.5, pi, 1.6, 1.4, y=k * P + 3, tint=1.0)
    m.uloz([0, -9, 0], [0, 2], [0, 12, 0, -12])


def jezero():
    """Podzemní jezero pod kořeny hor: tma, voda a bezejmenní tvorové."""
    m = Mapa('jezero', KNIH, 302)
    m.prazdno = [[0, 0, 6], [66, 116, 7], [58, 130, 4], [68, 132, 5]]
    a = m.sal(0, 4, 76, 70, 'skala', 0)
    m.mistnost(-8, 36, 8, 58, 'skala', 0)
    b = m.sal(0, 82, 58, 54, 'skala', 1)
    b2 = m.sal(-40, 88, 32, 28, 'skala', 1)
    m.mistnost(26, 92, 48, 106, 'skala', 1)
    c = m.sal(68, 114, 54, 48, 'skala', 2)
    m.tvar(2, -8, -2, 10, 4, 24), m.tvar(2, 0, 30, 0, 66, 4.5), m.tvar(2, -4, 78, 8, 86, 11), m.tvar(2, -46, 90, -30, 86, 6), m.tvar(2, 88, 100, 90, 118, 6)
    m.cesta([(0, 60), (14, 92), (36, 99), (60, 108), (68, 128)], 2.0)
    m.steny({'skala': styl_skal('moria', dal2=5)})
    for q, n in ((a, 12), (b, 9), (b2, 5), (c, 7)):
        m.nasyp(q, 'jehla_moria', n, 2, (0.8, 1.9), kruh=1.4), m.nasyp(q, ['krapnik_moria', 'suti_moria', 'kosti'], n * 2, 1, (0.8, 1.6)), m.nasyp(q, tri('kamen_moria'), n, 1, (0.8, 2.0), kruh=0.85, kde='kraj')
    m.nasyp(b, 'houby_svit', 18, 1, (1.2, 2.6)), m.nasyp(b2, 'houby_svit', 12, 1, (1.2, 2.6)), m.nasyp(c, 'houby_svit', 14, 1, (1.2, 2.6)), m.nasyp(a, 'houby_svit', 20, 1, (1.2, 2.6), kde='kraj')
    for x, z in ((-30, -10), (30, 20), (-24, 28), (28, -18), (-18, 66), (20, 70), (-22, 98), (-46, 80), (-34, 98), (50, 96), (84, 128), (52, 130), (6, 50)):
        m.dej('krystaly_mithril', x, z, x, 1.6, kruh=1.3), m.ohen(x, z, 2.0, 0.55)
    m.dej('kostra_velka', -26, 10, 0.6, 2.6, kruh=2.6), m.dej('kostra_velka', 14, 100, 2.4, 1.8, kruh=2.0)
    for z in (106, 116, 126):
        m.dej('trp_sloup_moria' if z != 116 else 'trp_sloup_zlomeny_moria', 52, z, 0, 1.0, kruh=1.8), m.dej('trp_sloup_moria', 82, z, 0, 1.0, kruh=1.8)
    m.dej('trp_brana_moria', 68, 137.2, pi, 1.4), m.dej('trp_socha_moria', 56, 135, pi - 0.3, 1.2, kruh=2), m.dej('trp_socha_moria', 80, 135, pi + 0.3, 1.2, kruh=2)
    m.opary = [[0, 0, 26], [0, 44, 14], [0, 82, 24], [-40, 88, 14], [68, 114, 22]]
    m.uloz([0, 0, 0], [66, 116], [55, 128, 68, 133])


def schody():
    """Nekonečné schodiště od nejhlubšího sklepení po Durinovu věž na Zirakzigilu; nahoře sníh, vítr a blesky."""
    m = veze.spirala('schody', 303, A0=19.0, W=11.0, dH=(10.0, 9.0))
    I = m.info
    z0, r2b, A0, top = I['z0'], I['r2b'], I['A0'], I['top']
    veze.svetla(m, 'ohniste_moria', 0.9)
    for z in (z0 + 10, z0 + 20, z0 + 30):
        for s in (-1, 1):
            m.dej('trp_socha_moria', s * 11, z, -s * pi / 2, 1.0, kruh=1.8)
    ohne(m, 'ohniste_moria', [(-6, z0 + 14), (6, z0 + 14), (-6, z0 + 27), (6, z0 + 27)])
    m.dej('trp_brana_moria', 0, -r2b + 0.4, pi, 1.2)
    # vrchol: led, skalní zuby a zbytky Durinovy věže
    for i in range(18):
        f = (i + 0.5) * pi / 9
        k = 1 / max(abs(sin(f)), abs(cos(f)))
        if not (sin(f) > 0.8 and abs(cos(f)) < 0.42):
            m.dej('pahyl_skala', sin(f) * k * (A0 - 0.2), cos(f) * k * (A0 - 0.2), i * 1.7, 0.8 + 0.35 * (i % 3), y=top - 0.5, zem=False)
    for x, z, h in ((-13, 12, 1.0), (12, 13, 0.8), (-13, -12, 0.7), (8, -14, 0.6)):
        m.dej('trp_sloup_zlomeny_moria', x, z, x, 0.9, kruh=1.7)
    vr = len(m.M) - 1
    m.nasyp(vr, 'snih_zavej', 26, 1.5, (0.9, 1.7)), m.nasyp(vr, ['ledovec', 'ledovec2'], 5, 3, (0.4, 0.6), kruh=1.3, kde='kraj'), m.nasyp(vr, 'kamen_angmar0', 6, 2, (0.7, 1.2), kruh=0.9, kde='kraj')
    ohne(m, 'ohniste_moria', [(-8, 15), (15, 6)], sila=0.8)
    m.opary = [[0, z0 + 18, 14], [0, 0, 18]]
    kolem_hor(m, 'hory_snih', 2.4, 84, 1.7, 14, top - 70), hor(m, 'hory_snih', [(sin(i) * 190, cos(i) * 190, i, 3.0, 1.9) for i in range(9)], top - 95)
    m.uloz([0, z0 + 6, 0], [0, 3], [-10, 9, 10, 6])


# ================= Temný hvozd =================
def temny_hvozd():
    m = Mapa('temny_hvozd', KNIH, 401)
    m.prazdno = [[0, -3, 3], [0, 262, 7], [-16, 262, 4], [16, 262, 4]]
    a = m.sal(0, 14, 44, 46, 'les', 0)              # Elfí stezka
    m.mistnost(-5, 33, 5, 52, 'les', 0)
    b = m.sal(10, 78, 62, 56, 'les', 1)             # Začarovaná řeka
    b2 = m.sal(54, 84, 34, 34, 'les', 1)
    m.mistnost(-52, 80, -18, 92, 'les', 1)
    c = m.sal(-74, 92, 56, 58, 'les', 2)            # Pavoučí hnízdo
    c2 = m.sal(-112, 100, 32, 34, 'les', 2)
    m.mistnost(-80, 116, -68, 140, 'les', 2)
    d = m.sal(-68, 164, 60, 54, 'les', 3)           # Síně lesních elfů
    m.mistnost(-42, 160, -20, 172, 'les', 3)
    e = m.sal(8, 168, 62, 56, 'les', 4)             # Cesta k Dol Gulduru
    m.mistnost(-6, 192, 6, 218, 'skala', 4)
    f_ = m.sal(0, 252, 76, 74, 'skala', 5)          # Dol Guldur
    m.tvar(2, -22, 70, 42, 82, 5.5), m.tvar(2, 40, 82, 72, 88, 5), m.tvar(2, -88, 170, -58, 178, 3.4)
    m.cesta([(0, -4), (0, 42), (4, 78), (-20, 86), (-50, 86), (-72, 92), (-74, 128), (-70, 160), (-40, 166), (4, 168), (0, 200), (0, 226), (0, 256)], 1.9), m.cesta([(4, 78), (52, 84)], 1.4), m.cesta([(-74, 94), (-110, 100)], 1.4)
    m.steny({'les': dict(dily=['stena_lesa0', 'stena_lesa1'], krok=6.0, sire=6.6, m=(1, 1.1), my=(1.1, 1.5), venku=0.9, natoc=0.15, uzsi='mrtvy0', sire_uzsi=2.2, prez=['prastary1', 'stena_lesa0', 'prastary2'], dal2=5), 'skala': styl_skal('morgul', dal2=5.5)})
    for q, k in ((a, 7), (b, 11), (b2, 5), (c, 9), (c2, 4), (d, 6), (e, 13)):
        od = len(m.kruhy)
        m.nasyp(q, ['prastary0', 'prastary1', 'prastary2'], k, 3.5, (0.75, 1.15), kruh=1.6, rozestup=1.6), m.nasyp(q, ['mrtvy0', 'mrtvy1'], k, 2, (1.0, 1.5), kruh=0.6, rozestup=1.2)
        m.stromy += [[x, z, r] for x, z, r, v in m.kruhy[od:]]
        m.nasyp(q, ['kapradi', 'trava', 'ker_suchy', 'houby'], k * 6 + 8, 1, (0.9, 1.6)), m.nasyp(q, 'houby_svit', k, 1, (1.0, 2.0)), m.nasyp(q, ['kmen_lezi', 'parez', 'kamen_fangorn0'], k // 2 + 2, 2, (0.8, 1.4), kruh=0.9)
    for x, z, u in ((0, 38, 0), (-30, 86, pi / 2), (-74, 122, 0), (-32, 166, pi / 2), (0, 198, 0), (39, 84, pi / 2)):
        m.dej('korenovy_oblouk', x, z, u, 1.45, 1.35)
    # pavoučí hnízdo: kokony s trpaslíky a závoje sítí
    m.nasyp(c, 'kokon_visi', 12, 3, (1.0, 1.4)), m.nasyp(c2, 'kokon_visi', 6, 3, (1.0, 1.4)), m.nasyp(c, 'pavucina', 9, 3, (1.2, 1.9)), m.nasyp(c2, 'pavucina', 4, 2, (1.2, 1.8)), m.nasyp(b, 'pavucina', 5, 3, (1.0, 1.5)), m.nasyp(c, 'kosti', 12, 1)
    for x, z in ((-62, 104), (-88, 84), (-106, 108), (-84, 110)):
        m.veci.append(['kokon', x, z, 0, 0])
    m.veci.append(['sit', -80 + 6, 128, 0, 0])
    # síně lesních elfů: oblouky, lucerny a sudy u vody
    for x, z, u in ((-90, 150, 0.6), (-46, 150, -0.6), (-90, 184, 2.5), (-48, 184, -2.5)):
        m.dej('elf_oblouk', x, z, u, 1.2, kruh=1.4)
    for x, z in ((-78, 148), (-58, 148), (-80, 182), (-56, 184), (-92, 166), (-44, 158), (-18, 166)):
        m.dej('elf_lucerna', x, z, x, 1.2, kruh=0.5), m.ohen(x, z, 3.2, 0.8)
    m.dej('elf_altan', -70, 158, 0, 1.1, kruh=3.2), m.dej('elf_kreslo', -70, 158, pi, 1.3), m.nasyp(d, 'sud', 12, 2, (1.1, 1.4), kruh=0.7)
    ohne(m, 'ohen_tabor', [(8, 8), (-9, 24), (-6, 66), (22, 96), (50, 72), (-62, 82), (-90, 98), (-116, 92), (-10, 156), (24, 180), (28, 154), (-14, 186), (8, 150)], 0.75, 0.8, 1.0)
    # Dol Guldur: zřícená pevnost Nekromanta
    for x, z, v in ((-30, 226, 1.0), (30, 228, 0.9), (-32, 274, 1.1), (33, 276, 1.2)):
        m.dej('morgul_vez_mala', x, z, x, v, 1.2 * v, kruh=3.2, tint=0.6)
    for i in range(10):
        f = (i + 0.5) * pi / 5
        m.dej('mrtvy0' if i % 2 else 'menhir0', sin(f) * 27, 252 + cos(f) * 27, f, 1.8, kruh=1.2, tint=0.7)
    m.dej('carn_dum', 0, 318, pi, 0.8, y=-3, dalka=True, tint=0.6), m.dej('morgul_brana', 0, 217, pi, 0.9, tint=0.65), m.kruhy.extend([[-4.8, 217, 1.3, 0], [4.8, 217, 1.3, 0]])
    ohne(m, 'ohniste_morgul', [(-9, 224), (9, 224), (-22, 238), (22, 238), (-24, 262), (24, 262), (-12, 280), (12, 280)], sila=1.0)
    m.nasyp(f_, ['klec', 'kosti', 'suti_morgul'], 26, 2, (0.9, 1.4))
    m.opary = [[0, 14, 16], [10, 78, 24], [-74, 92, 22], [-68, 164, 22], [8, 168, 22], [0, 252, 28]]
    m.uloz([0, -3, 0], [0, 258], [-16, 262, 16, 262])


# ================= Moria: Balrogova základna =================
@dil('stola_vchod')
def stola_vchod():
    """Vchod do dolu: vylámaná skála kolem černé štoly, dřevěné výztuhy a za nimi tma. Čelem k +z, šířka asi 11 m."""
    d, r = Dil(), random.Random(4)
    b = KAMEN['moria']
    d.kvadr((0, 0, -0.85), (7.8, 7.0, 0.3), (0.002, 0.0015, 0.001), 0.30, 0.02)     # tma štoly
    for s in (-1, 1):
        for y, q, v in ((0.7, 4.6, 1.7), (2.6, 4.75, 1.5), (4.5, 4.6, 1.45), (6.2, 4.0, 1.4)):
            d.balvan((s * (q + r.uniform(-0.1, 0.25)), y, -0.4), (v * r.uniform(0.9, 1.1), v, 1.5), s_(b, r.uniform(0.8, 1.15)), 0.42, 3, 0.42, 0.9, int(y * 10) + s, 0.8)
    for x, y, v in ((-2.3, 7.3, 1.6), (0.1, 7.7, 1.8), (2.5, 7.2, 1.6)):
        d.balvan((x, y, -0.4), (v * 1.1, v * 0.8, 1.5), s_(b, r.uniform(0.85, 1.1)), 0.42, 3, 0.42, 0.9, int(x * 7) + 40, 0.8)
    for z, q in ((0.9, 1.06), (-0.5, 0.96)):
        for s in (-1, 1):
            d.trubka([((s * 3.1 * q, 0, z), 0.32), ((s * 3.0 * q, 2.9, z + 0.04), 0.29), ((s * 2.85 * q, 5.7 * q, z), 0.27)], (0.17, 0.10, 0.055), 0.46, 10, hrb=0.18)
            d.trubka([((s * 2.9 * q, 4.1 * q, z), 0.17), ((s * 1.5 * q, 5.6 * q, z), 0.17)], (0.13, 0.08, 0.045), 0.46, 8)
        d.trubka([((-3.7 * q, 5.8 * q, z), 0.31), ((0, 5.95 * q, z + 0.04), 0.34), ((3.7 * q, 5.8 * q, z), 0.30)], (0.17, 0.10, 0.055), 0.46, 10, hrb=0.15)
    return d


@dil('pruchod_tma')
def pruchod_tma():
    """Tma za bránou: místo zdi je v oblouku vidět černý průchod se schody dolů. Čelem k +z."""
    d = Dil().kvadr((0, 0, -0.1), (4.6, 5.4, 0.2), (0.002, 0.0015, 0.001), 0.30, 0.02)
    for i in range(4):  # kamenné stupně mizí do tmy
        d.kvadr((0, 0, 0.10 + i * 0.16), (4.3, 0.44 - i * 0.11, 0.17), s_(KAMEN['moria'], 0.35 + 0.25 * i), 0.42, 0.02)
    return d


def moria():
    """Velká trpasličí síň s trůnem, tržiště s mithrilem, Durinova výheň, teleporter a brána do hlubších síní."""
    m = Mapa('moria', KNIH, 501)
    m.prazdno = [[0, 0, 8], [0, 40, 7], [0, 66, 5], [-48, 22, 8], [48, 22, 9], [0, 20, 5], [-22, 48, 6], [21, 48, 7], [21, -4, 7], [-21, -4, 7]]
    h = m.sal(0, 24, 58, 104, 'zed', 0)             # Dvacátá první síň
    m.mistnost(-40, 14, -26, 30, 'zed', 0)
    t = m.sal(-58, 22, 44, 52, 'zed', 0)            # tržiště
    m.mistnost(26, 14, 40, 30, 'zed', 0)
    k = m.sal(58, 22, 44, 52, 'zed', 0)             # výheň
    st = styl_zdi('trp_zed_moria', 'trp_uzka_moria')
    st['my'] = (2.3, 2.3)
    m.steny({'zed': st})
    # dvě řady obřích sloupů, mezi nimi ohně a sochy
    for z in (-14, 6, 38, 58):
        for s in (-1, 1):
            m.dej('sloup_obri', s * 17, z, 0, 1.0, kruh=3.4)
    ohne(m, 'ohniste_moria', [(s * 10, z) for z in (-10, 8, 32, 50, 66) for s in (-1, 1)], sila=1.25, mer=1.3)
    for z, s in ((62, -1), (62, 1), (71, -1), (71, 1)):
            m.dej('trp_socha_moria', s * 26.4, z, -s * pi / 2, 1.35, kruh=2.2)
    m.dej('trun_balrog', 0, -20, 0, 1.0, kruh=5.6), m.ohen(0, -17, 5, 2.0), m.ohen(-4, -14, 2, 1.0), m.ohen(4, -14, 2, 1.0)
    for x, z, v in ((-10, -22, 1.2), (10, -22, 1.3), (-15, -24, 0.9), (15, -23, 1.0)):
        m.dej('zlato_hromada', x, z, x, v, kruh=1.8 * v)
    m.dej('kostra_velka', -13, -4, 0.6, 1.3, kruh=1.8), m.nasyp(h, ['suti_moria', 'kosti'], 16, 1.5, (0.8, 1.3), kde='kraj')
    m.dej('runova_brana', 0, 44, pi, 1.0, kruh=2.2), m.ohen(0, 41, 5, 1.8), m.kruhy.extend([[-5.2, 44, 1.6, 0], [5.2, 44, 1.6, 0]])
    m.dej('trp_brana_moria', 0, 74.6, pi, 2.0), m.ohen(0, 71, 3, 0.8)
    for x, z in ((-26.6, 22), (26.6, 22)):
        m.dej('trp_brana_moria', x, z, pi / 2, 1.7)
    # vchody do ostatních kol, každý jiný (napojené v hra.js, LOKACE.mesto.mista); stojí v mezerách mezi sloupy, ať je vidět ze síně
    m.dej('durinovy_dvere', -27.3, 48, pi / 2, 0.95)                       # Západní brána: měsíční písmo
    m.dej('trp_brana_moria', 28.2, 48, -pi / 2, 1.7)                       # most: brána za žhavou spárou, přes ni kus mostu
    m.dej('pruchod_tma', 28.0, 48, -pi / 2, 1.7), m.dej('pruchod_tma', 0, 74.8, pi, 2.0)
    m.tvar(2, 21.2, 41, 21.2, 55, 1.5), m.dej('most_dil', 21.2, 48, pi / 2, 1.0, y=0.10)
    for z in (43.4, 52.6):
        m.dej('ohniste_moria', 25.6, z, z, 1.1, kruh=0.75), m.ohen(25.6, z, 1.6, 1.2)
    m.dej('stola_vchod', 26.3, -4, -pi / 2, 1.0)                           # důl: štola, koleje a vozík
    m.dej('koleje', 22.6, -4, pi / 2, 1.0), m.dej('vozik', 22.0, -11.6, 0.5, 1.1, kruh=1.3), m.dej('krystaly_mithril', 24.6, 2.6, 0.6, 1.2, kruh=0.9), m.dej('bedna', 24.4, -10.4, 0.4, 1.2, kruh=0.8)
    for z in (-8.6, 0.6):
        m.dej('pochoden_moria', 24.6, z, z), m.ohen(24.6, z, 2.6, 1.0)
    # mithrilové žíly (zily.js): protější štola obrostlá krystaly
    m.dej('stola_vchod', -26.3, -4, pi / 2, 1.0), m.dej('koleje', -22.6, -4, pi / 2, 1.0)
    for x, z, v in ((-24.6, 2.8, 1.7), (-24.8, -10.6, 1.9), (-22.2, -11.6, 1.0), (-22.4, 4.4, 0.9)):
        m.dej('krystaly_mithril', x, z, x + z, v, kruh=0.8 * v)
    for z in (-8.2, 0.4):
        m.dej('pochoden_moria', -24.6, z, z), m.ohen(-24.6, z, 2.4, 0.9)
    # tržiště
    for i, z in enumerate((4, 13, 31, 40)):
        m.dej('stanek_trp' + str(i % 3), -76, z, pi / 2, 1.15, kruh=3.4)
    for i, x in enumerate((-70, -61, -52, -43)):
        m.dej('stanek_trp' + str((i + 1) % 3), x, 1.4, 0, 1.1, kruh=3.2), m.dej('stanek_trp' + str((i + 2) % 3), x, 42.6, pi, 1.1, kruh=3.2)
    m.dej('krystaly_mithril', -58, 22, 0.4, 3.2, kruh=2.9), m.ohen(-58, 22, 4, 1.0)
    ohne(m, 'ohniste_moria', [(-46, 12), (-46, 32), (-68, 12), (-68, 32), (-58, 10), (-58, 34)], sila=1.2)
    m.nasyp(t, ['truhla_zlato', 'bedna', 'sud', 'zbran_stojan'], 16, 2, (1.1, 1.4), kruh=0.8), m.nasyp(t, 'zlato_hromada', 4, 2, (0.7, 1.0), kruh=1.4)
    # výheň
    m.dej('vyhen_obri', 75.5, 22, -pi / 2, 1.1, kruh=5.5), m.ohen(68, 22, 4, 3.0), m.ohen(66, 22, 1.4, 1.6)
    m.dej('kovadlina_obri', 56, 22, 0.35, 1.25, kruh=2.6), m.ohen(56, 22, 4.0, 0.9)
    for x, z, u in ((46, -1.6, 0), (58, -1.6, 0), (70, -1.6, 0), (46, 45.6, pi), (58, 45.6, pi), (70, 45.6, pi)):
        m.dej('pec_moria', x, z, u, 1.35, kruh=3.0), m.ohen(x, z + (4 if u == 0 else -4), 1.8, 1.5)
    m.tvar(2, 62, 8, 70, 14, 1.7), m.tvar(2, 62, 36, 70, 30, 1.7)
    for x, z in ((48, 10), (48, 34), (64, 6), (64, 38)):
        m.dej('kovadlina', x, z, x, 1.5, kruh=0.9)
    m.nasyp(k, ['zbran_stojan', 'bedna', 'vozik'], 9, 2, (1.1, 1.4), kruh=0.9), m.nasyp(k, 'retez', 8, 3, (1.2, 1.5))
    m.cesta([(0, -8), (0, 36)], 3.2), m.cesta([(0, 50), (0, 72)], 3.0), m.cesta([(-46, 22), (0, 22), (46, 22)], 2.4)
    m.opary = [[0, 24, 24], [0, 60, 14]]
    m.uloz([0, -5, 0], [0, 24], [0, 40, 0, 68])


@dil('sopka')
def sopka():
    """Vrchol Hory osudu zblízka: jemnější než dálková hora, prameny lávy stékají od jícnu."""
    from dilna import fbm, sum3
    from knihovna import SKALA
    def fn(u, v):
        f = u * 2 * pi
        p = [[sin(f) * 3, v * 4, cos(f) * 3]]
        zl = abs(sum3([[sin(f) * 5, v * 0.8, cos(f) * 5]], 1.0, 4)[0])  # rýhy po svahu
        r = (30 * (1 - v) ** 1.35 + 2.6) * (1 + 0.13 * fbm(p, 1.1, 4, 2)[0] - 0.10 * max(0, 0.35 - zl))
        return (sin(f) * r, 27 * v + 0.9 * fbm(p, 1.7, 3, 5)[0], cos(f) * r)
    def b(p):
        f, h = math.atan2(p[0], p[2]), p[1] / 27
        q = abs(sum3([[sin(f) * 4 + 0.25 * sin(p[1] * 0.9), p[1] * 0.05, cos(f) * 4]], 1.25, 1)[0])
        s = 0.012 + 0.085 * max(0, h - 0.12) ** 1.3
        if h > 0.985 or q < s:
            return (1.0, 0.40, 0.05) if q < s * 0.45 else (1.0, 0.20, 0.015)
        return s_(SKALA['mordor'], 0.75 + 0.35 * min(1, q * 3))
    return Dil().plocha(fn, 170, 56, b, lambda p: 1.0 if b(p)[0] == 1.0 else 0.4, 60, sumek=0.3)


# ================= Síně Morie: první dungeon =================
@dil('dira_moria')
def dira_moria():
    """Díra v podlaze, ze které lezou skřeti: tma, vylámané dlaždice a suť kolem."""
    b, r = KAMEN['moria'], random.Random(9)
    d = Dil().rotace([(1.5, 0.05), (0.9, 0.045), (0.02, 0.04)], (0.002, 0.0015, 0.002), 0.3, 16, tma=0)
    for i in range(11):
        f = i * 2 * pi / 11 + r.uniform(-0.15, 0.15)
        q = r.uniform(1.35, 1.6)
        d.kvadr((sin(f) * q, -0.05, cos(f) * q), (r.uniform(0.6, 0.95), r.uniform(0.16, 0.3), r.uniform(0.5, 0.8)), s_(b, r.uniform(0.9, 1.4)), 0.42, 0.06, (r.uniform(-0.3, 0.05), f, r.uniform(-0.2, 0.2)))
    for i in range(9):
        f, q = r.uniform(0, 6.28), r.uniform(1.8, 2.5)
        d.balvan((sin(f) * q, 0.08, cos(f) * q), (r.uniform(0.1, 0.26),) * 3, b, 0.46, 1, 0.4, 1, i)
    return d


def sachta():
    """První kolo a výuka: mithrilový důl pod Morií. Jeskyně, kde trpaslíci vykopou Balroga, štola s propastí, důl a Durinova síň."""
    m = Mapa('sachta', KNIH, 31)
    m.prazdno = [[0, 2, 9.5], [0, 112, 5], [0, 152, 9], [0, 186, 5], [-33, 92, 4]]
    j = m.sal(0, 2, 34, 34, 'skala', 0)                 # jeskyně
    m.mistnost(-6, 17, 6, 34, 'skala', 0)
    a = m.mistnost(-13, 32, 13, 47, 'skala', 1)         # hrana propasti
    m.mistnost(-2.6, 43, 2.6, 65, None, 1)
    b = m.mistnost(-13, 61, 13, 73, 'skala', 1)
    m.propast(-13, 46, 13, 62, 'propast', [(-13, 46, 13, 46, 0), (-13, 62, 13, 62, pi)], 'hrana_moria')
    d = m.sal(0, 92, 50, 42, 'skala', 2)                # mithrilový důl
    n = m.sal(-33, 92, 22, 16, 'skala', 2)              # slepá chodba s truhlou
    m.mistnost(-6, 110, 6, 130, 'zed', 3)
    s = m.sal(0, 150, 44, 44, 'zed', 3)                 # Durinova síň
    m.mistnost(-6, 169, 6, 196, 'zed', 3)
    m.steny({'zed': styl_zdi('trp_zed_moria', 'trp_uzka_moria'), 'skala': styl_skal('moria'), 'propast': dict(dily=['utes_moria'], krok=8, sire=8.6, m=(1, 1.1), my=(1.3, 1.5), venku=1, y=-21)})
    m.cesta([(0, 8), (0, 30), (0, 46)], 1.9), m.cesta([(0, 62), (0, 76), (2, 92), (0, 112), (0, 130)], 1.9), m.cesta([(0, 92), (-24, 92)], 1.4)
    # jeskyně: lešení, vozíky a nářadí kolem díry, kde Balrog spal
    for x, z, u in ((-12.5, 8, pi / 2), (12.5, -3, -pi / 2)):
        m.dej('leseni', x, z, u, 0.8, kruh=2.2)
    for x, z, u in ((-9.6, 15.2, 0.5), (11.6, 12.6, 2.2)):
        m.dej('vozik', x, z, u, 1.1, kruh=1.2)
    ohne(m, 'pochoden_moria', [(-13, 14), (13, 7.5), (-13.6, -4), (10, -12), (-8, -12.4), (4.6, 20), (-4.6, 29)], 2.6)
    m.nasyp(j, ['suti_moria', 'kamen_moria0', 'kamen_moria1'], 16, 1.2, (0.8, 1.6), kde='kraj'), m.nasyp(j, 'krystaly_mithril', 5, 1.4, (0.8, 1.5), kruh=0.8, kde='kraj')
    m.dej('vyztuha', 0, 22, 0, 1.35), m.dej('vyztuha', 0, 30.4, 0, 1.35)
    # propast: zřícený trpasličí most
    m.dej('most_dil', 0, 44.0, 0, 1, y=-0.06), m.dej('most_dil', 0, 63.6, 0, 1, y=-0.06)
    ohne(m, 'pochoden_moria', [(-7.5, 44), (7.5, 44), (-7.5, 64), (7.5, 64)], 2.6, sila=1.2)
    for x, z, h in ((-9, 53, 1.5), (9.5, 56, 1.8)):
        m.dej('jehla_moria', x, z, x, h * 1.3, h * 3.4, -24)
    m.nasyp(a, ['suti_moria', 'bedna', 'sud'], 7, 1.2, (0.9, 1.2), kde='kraj'), m.nasyp(b, ['suti_moria', 'bedna', 'kosti'], 7, 1.2, (0.9, 1.2), kde='kraj')
    # důl: koleje, vozíky s rudou, mithril ve stěnách
    for z in (78, 86, 94, 102):
        m.dej('koleje', 9.5, z, 0, 1)
    for x in (-16, -8.5):
        m.dej('koleje', x, 99, pi / 2, 1)
    m.dej('vozik', 9.5, 81, 0, 1.1, kruh=1.2), m.dej('vozik', 9.5, 100, 0.06, 1.1, kruh=1.2), m.dej('vozik', -15, 99, pi / 2, 1.1, kruh=1.2)
    m.dej('vyztuha', 0, 73.5, 0, 1.35), m.dej('vyztuha', -22.5, 92, pi / 2, 1.3)
    m.dej('leseni', 21, 90, -pi / 2, 0.9, kruh=2.4), m.dej('pec_moria', -15.5, 109, pi, 1.1, kruh=2.6), m.ohen(-15.5, 105.6, 1.8, 1.4)
    m.dej('kovadlina', -10.6, 105, 0.6, 1.3, kruh=0.8)
    m.nasyp(d, 'krystaly_mithril', 11, 1.6, (0.9, 2.0), kruh=0.9, kde='kraj'), m.nasyp(n, 'krystaly_mithril', 5, 1, (0.9, 1.7), kruh=0.8, kde='kraj')
    m.nasyp(d, ['bedna', 'sud', 'suti_moria', 'retez'], 16, 1.6, (0.9, 1.25), kruh=0.75, kde='kraj'), m.nasyp(d, 'suti_moria', 8, 3, (0.7, 1.2), kde='vse')
    ohne(m, 'pochoden_moria', [(-20, 80), (20, 80), (20, 104), (-20, 104), (-5, 74.5), (5, 74.5), (-38, 87), (-7, 109.6), (7, 109.6)], 2.6, sila=1.15)
    # Durinova síň
    for x, z, u in ((0, 114, 0), (0, 128, 0), (0, 172, 0), (0, 194, 0)):
        m.dej('trp_brana_moria', x, z, u, 1.15)
    for z in (136, 147, 158):
        for x in (-13.5, 13.5):
            m.dej('trp_sloup_moria', x, z, 0, 1.0, kruh=1.7)
    for x, z in ((-20, 141.5), (20, 141.5), (-20, 153), (20, 153), (-9, 169.6), (9, 169.6)):
        m.dej('trp_socha_moria', x, z, pi if z > 160 else (-pi / 2 if x > 0 else pi / 2), 0.95, kruh=1.9)
    ohne(m, 'ohniste_moria', [(-13.5, 141.5), (13.5, 141.5), (-13.5, 152.5), (13.5, 152.5), (-5.4, 166), (5.4, 166), (-8, 131), (8, 131), (-4, 118), (4, 118), (-4, 178), (4, 178), (-4, 190), (4, 190)], sila=1.2)
    m.nasyp(s, ['zbran_stojan', 'bedna', 'sud'], 8, 1.6, (1, 1.2), kruh=0.75, kde='kraj'), m.nasyp(s, 'suti_moria', 6, 2, (0.8, 1.2), kde='vse')
    m.veci.append(['vrata', 0, 173.4, 0, 6])
    m.opary = [[0, 4, 16], [0, 54, 16], [0, 92, 20], [0, 150, 18]]
    m.uloz([0, 2, 0], [0, 156], [0, 190, 0, 182])


def brana():
    """Bonus: před Západní branou Morie. Skála s Durinovými dveřmi a cesmínami, stará cesta z Cesmínie a černé jezero, kde číhá Hlídač."""
    m = Mapa('brana', KNIH, 77)
    m.prazdno = [[0, 4, 7], [0, 66, 21], [-62, 18, 5], [0, 44, 6]]
    a = m.sal(0, 12, 58, 34, 'skala', 0)                 # nádvoří u dveří a břeh
    c = m.sal(-58, 20, 44, 26, 'skala', 1)               # stará cesta
    m.mistnost(-40, 12, -24, 28, 'skala', 1)
    b = m.mistnost(-46, 27, 46, 104, 'skala', 2)         # jezero
    m.steny({'skala': styl_skal('moria', dal2=6)})
    m.tvar(2, -28, 62, 28, 62, 19), m.tvar(2, -20, 84, 20, 84, 17), m.tvar(2, -36, 50, 36, 50, 7), m.tvar(2, 0, 42, 0, 60, 13)
    m.cesta([(0, -2), (0, 10), (-8, 17), (-30, 20), (-58, 19), (-74, 22)], 2.0), m.cesta([(0, 10), (0, 26)], 1.8)
    # nad branou se zvedá úbočí Celebdilu: tři řady obřích skal
    r_ = random.Random(5)
    for rada, (z0, v, n, krok) in enumerate(((-13, 2.0, 7, 13), (-24, 3.6, 6, 21), (-44, 6.2, 5, 34))):
        for i in range(n):
            m.dej('skala_moria' + str((i + rada) % 3), (i - (n - 1) / 2) * krok + r_.uniform(-3, 3), z0 + r_.uniform(-2, 2) + abs(i - (n - 1) / 2) * (2 + rada * 3), r_.uniform(-0.25, 0.25), v * 1.15, v * r_.uniform(0.95, 1.25), -0.5, dalka=rada > 0)
    # dveře v hladké stěně, dvě prastaré cesmíny a schody
    m.znak('durinovy_dvere', 0, -4.2, 0, 1.25)
    for x in (-10.5, 10.5):
        m.dej('strom_elf1', x, 1.6, x, 1.25, tint=0.42, kruh=1.3)
    for x, z in ((-6.5, 5.5), (6.5, 5.5)):
        m.dej('trp_sloup_zlomeny_moria', x, z, x, 0.8, kruh=1.5)
    # utopená cesta: kamenné desky vedou do vody
    m.ohen(-14.5, 8, 2.0, 0.7), m.ohen(14.5, 8, 2.0, 0.7), m.ohen(-40, 28, 2, 0.5), m.ohen(-72, 12, 2, 0.6)
    for x, z in ((-14.5, 8), (14.5, 8), (-40, 28), (-72, 12)):
        m.dej('pochoden_moria', x, z, x)
    m.nasyp(a, tri('kamen_moria'), 9, 1.2, (0.9, 2.0), kruh=0.85, kde='kraj'), m.nasyp(a, ['suti_moria', 'kosti'], 12, 2, (0.8, 1.3))
    m.nasyp(c, ['mrtvy0', 'mrtvy1'], 7, 1.6, (0.9, 1.3), kruh=0.8, kde='kraj'), m.nasyp(c, tri('kamen_moria'), 9, 1, (0.8, 1.9), kruh=0.85, kde='kraj'), m.nasyp(c, ['suti_moria', 'trava_snih', 'kosti'], 26, 1.5, (0.8, 1.4))
    m.nasyp(b, tri('kamen_moria'), 20, 1, (1.0, 2.6), kruh=0.9, kde='kraj'), m.nasyp(b, 'jehla_moria', 7, 2, (0.8, 1.6), kruh=1.4, kde='kraj'), m.nasyp(b, 'mrtvy1', 7, 3, (0.8, 1.2), kruh=0.8, kde='kraj')
    m.opary = [[0, 60, 30], [-22, 74, 18], [22, 74, 18], [0, 34, 16], [-58, 20, 16]]
    m.uloz([0, 3, 0], [0, 66], [-13, 13, 13, 13])


def sin_():
    """Vstupní síň se studnou, Velká síň Trpasluje, síň obřích sloupů a trollí doupě. Díry = [x, z, kolik skřetů]."""
    m = Mapa('sin', KNIH, 77)
    diry = [(-7, 6, 3), (7, 7, 3), (-11, 42.5, 5), (11, 42.5, 4), (-1, 52, 4), (-18.8, 51.5, 5), (11.2, 51.5, 4), (-11, 61, 5), (3.5, 67, 5), (-11, 68, 5), (46.5, 53.5, 5), (56, 52, 5), (66, 53.5, 5), (72.3, 65, 5), (57, 66, 5), (46.5, 71, 5), (66, 78.5, 6), (46.5, 78.5, 5), (43, 117, 0), (69, 117, 0)]
    a = m.mistnost(-12, -6, 12, 18, 'zed', 0)
    m.mistnost(-4, 14, 4, 34, 'zed', 0)
    v = m.mistnost(-22, 30, 22, 78, 'zed', 1)
    m.mistnost(18, 60, 40, 68, 'zed', 1)
    s = m.mistnost(36, 44, 76, 88, 'zed', 2)
    m.mistnost(52, 84, 60, 104, 'skala', 2)
    t = m.mistnost(38, 100, 74, 134, 'skala', 3)
    m.prazdno = [[0, 1, 4], [0, -5, 4], [39.5, 122, 4.5], [56, 132, 4.5], [56, 126, 6]] + [[x, z, 2.6] for x, z, _ in diry]
    st = styl_zdi('trp_zed_moria', 'trp_uzka_moria')
    m.steny({'zed': st, 'skala': styl_skal('moria')})
    for x, z, k in diry:
        m.dej('dira_moria', x, z, x + z, 1.0), m.kruhy.append([x, z, 1.35, 1])
    m.cesta([(0, -5), (0, 34), (0, 60)], 1.6), m.cesta([(0, 62), (22, 64), (40, 64), (56, 70), (56, 100), (56, 131)], 1.6)
    # brány
    for x, z, u, q in ((0, -5.6, 0, 0.8), (0, 17.2, 0, 1.0), (0, 31, 0, 1.0), (21, 64, pi / 2, 1.0), (37.2, 64, pi / 2, 1.0), (56, 87, 0, 1.0), (56, 101.5, 0, 1.0), (56, 133.6, pi, 0.85), (38.5, 122, pi / 2, 0.85)):
        m.dej('trp_brana_moria', x, z, u, q)
    # vstupní síň: čtyři sloupy, studna, do které spadlo vědro, a zapomenuté zbraně
    for x, z in pary(8, (-1, 13)):
        m.dej('trp_sloup_moria', x, z, 0, 0.95, kruh=1.7)
    m.dej('studna', -9.6, 6.2 + 4.6, 0.5, 0.95, kruh=1.4), m.dej('kosti', -8.0, 9.6, 1.0, 1.4)
    # Velká síň: les sloupů a králové podél stěn
    for z in (38, 47, 56, 73):
        for x in (-15, -7.5, 7.5, 15):
            if (x, z) == (-7.5, 56) or (x, z) == (15, 47):
                m.dej('trp_sloup_zlomeny_moria', x, z, 0.5 + x, 1.0, kruh=1.8)
            else:
                m.dej('trp_sloup_moria', x, z, 0, 1.12, kruh=1.8)
    for x, z in ((-20, 40.6), (20, 40.6), (-20, 57), (20, 50.6), (-20, 68.6)):
        m.dej('trp_socha_moria', x, z, -pi / 2 if x > 0 else pi / 2, 0.95, kruh=1.9)
    m.dej('schodiste_moria', 0, 79.6, 0, 1.0, y=-0.5)
    m.dej('trp_socha_moria', -6.4, 76, pi, 1.0, kruh=1.9), m.dej('trp_socha_moria', 6.4, 76, pi, 1.0, kruh=1.9)
    # síň obřích sloupů
    for x, z in ((51, 59.5), (62.5, 60), (52, 76), (61.5, 73.5)):
        m.dej('sloup_obri', x, z, 0, 1.0, kruh=3.4)
    for x, z, u in ((74, 52, -pi / 2), (74, 79.5, -pi / 2), (38.2, 52, pi / 2), (38.2, 78.5, pi / 2)):
        m.dej('trp_socha_moria', x, z, u, 1.05, kruh=2.0)
    # trollí doupě: zlámané sloupy, řetězy, bubny z hlubin a co troll nedojedl
    for x, z in ((44, 107), (68, 107), (44, 127), (68, 127)):
        m.dej('trp_sloup_zlomeny_moria' if x + z in (171, 175) else 'trp_sloup_moria', x, z, x, 1.0, kruh=1.8)
    m.dej('buben', 71, 121, 0.6, 1.3, kruh=1.5), m.dej('buben', 41.2, 112.4, 2.0, 1.2, kruh=1.4)
    m.dej('kostra_velka', 64.5, 113.5, 0.9, 1.4, kruh=1.8), m.dej('kostra_velka', 47.5, 119, 2.6, 1.0, kruh=1.4)
    m.nasyp(t, 'krapnik_moria', 9, 1.5, (0.9, 1.6), kde='kraj'), m.nasyp(t, 'retez', 7, 4, (1.2, 1.6)), m.nasyp(t, 'kosti', 16, 3, (0.9, 1.5), kde='vse')
    # ohně
    for x, z in ((-10, 16), (10, 16), (-5.5, -3.8), (5.5, -3.8), (-3, 24), (3, 24), (-20, 36), (20, 36), (-20, 46), (20, 45.6), (20, 57), (-20, 62.6), (20, 72), (-20, 75), (-7.5, 51.5), (7.5, 51.5), (-3.5, 42.5), (28.5, 61), (28.5, 67), (38.4, 58), (38.4, 70), (38, 46), (38, 86), (56, 46), (74, 46), (74, 59), (74, 72), (74, 86), (48.5, 65.5), (56, 58), (56, 78), (66, 66), (50, 86), (62, 86), (53, 95), (59, 95), (40, 102), (72, 102), (72, 112), (40, 132), (72, 132), (51, 132), (61, 132)):
        m.dej('ohniste_moria', x, z, x, 1, kruh=0.75), m.ohen(x, z, 1.45, 1.0)
    for i, q in ((a, 8), (v, 22), (s, 18)):
        m.nasyp(i, ['suti_moria', 'kosti', 'suti_moria'], q, 1.5, (0.8, 1.3), kde='kraj'), m.nasyp(i, 'kosti', q // 2, 3, (0.9, 1.3), kde='vse')
    m.nasyp(v, ['bedna', 'sud', 'zbran_stojan', 'vozik'], 8, 2, (0.9, 1.2), kruh=0.9), m.nasyp(s, ['bedna', 'zbran_stojan', 'krystaly_mithril'], 7, 2, (0.9, 1.3), kruh=0.9)
    m.opary = [[0, 54, 20], [56, 66, 20], [56, 118, 16]]
    saly, m.saly = m.saly, []
    m.diry = diry
    m.uloz([0, 1, 0], [56, 126], [41.5, 122, 56, 130.5])
