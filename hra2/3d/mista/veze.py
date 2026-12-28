"""Hra 2 – věže, do kterých se vchází a stoupá až na vrchol: Minas Morgul, Orthank, Barad-dûr (a podobně schody a sopka v mapy.py).

Věž = vstupní síň, dva prstence schodů kolem ní (čtvercová spirála, každý výš a blíž ke středu) a vrchol s bossem. Výšku země čte js/vyska.js.
Motiv věže (MOTIV) říká, z jakých dílů jsou stěny, zábradlí, rohy a světla. Spouští se přes mapy.py."""
import math
import random

import knihovna
from dilna import A, Dil, Mapa, cos, pi, sin
from knihovna import KAMEN, KNIH, KOST, ZELEZO, ZLATO, dil, s_
from znama import ZELENE, koruna, okno

CERNA = (0.040, 0.040, 0.047)
ZAR = (1.0, 0.27, 0.03)
TEPLE = (1.0, 0.66, 0.28)


# ================= stěny věží: 6 m široké, 14 m vysoké =================
@dil('stena_morgul')
def stena_morgul():
    b = KAMEN['morgul']
    d = Dil().plocha(lambda u, v: ((u - 0.5) * 6.1, v * 14.1, -0.5 + 0.05 * sin(u * 31) * sin(v * 47)), 7, 12, s_(b, 0.70), 0.42, sumek=0.32, tma=0)
    for x in (-3.0, 0, 3.0):
        d.trubka([((x, -0.1, 0.1), 0.42), ((x, 5, -0.2), 0.30), ((x, 9, -0.15), 0.30), ((x, 14.1, 0.1), 0.40)], b, 0.42, 8, plochy=0.8, tma=0)
        d.trubka([((x, 11.0, 0.1), 0.24), ((x, 12.8, 1.0), 0.16), ((x, 14.6, 0.9), 0.02)], s_(b, 1.15), 0.42, 6, tma=0)
    for x in (-1.5, 1.5):
        for y in (3.2, 9.0):
            okno(d, x, y, -0.42, 0.42, 2.4)
            for s in (-1, 1):
                d.trubka([((x + s * 0.42, y - 0.3, -0.25), 0.11), ((x + s * 0.44, y + 2.2, -0.25), 0.10), ((x, y + 3.6, -0.25), 0.05)], s_(b, 1.1), 0.42, 5, tma=0)
    return d.kvadr((0, 6.9, -0.35), (6.1, 0.5, 0.7), s_(b, 1.1), 0.42, 0.08, tma=0)


@dil('stena_moria')
def stena_moria():
    """Vysoká trpasličí stěna: stupňovité pilastry, římsy a pás tepaných ornamentů."""
    b = KAMEN['moria']
    d = Dil().plocha(lambda u, v: ((u - 0.5) * 6.1, v * 14.1, -0.6 + 0.10 * sin(u * 23) * sin(v * 31)), 6, 9, s_(b, 0.8), 0.42, sumek=0.3, tma=0)
    for x in (-2.75, 2.75):
        d.kvadr((x, -0.1, -0.1), (0.9, 14.2, 0.9), b, 0.42, 0.12, tma=0), d.kvadr((x, -0.1, 0.1), (0.5, 14.2, 0.8), s_(b, 1.2), 0.42, 0.08, tma=0)
    for y, h, z in ((0, 1.1, 0.1), (6.6, 0.7, 0.05), (13.2, 0.9, 0.2)):
        d.kvadr((0, y, -0.25 + z), (6.1, h, 0.7), s_(b, 1.15), 0.42, 0.1, tma=0)
    for i in range(3):
        for s in (-1, 1):
            d.kvadr((s * (0.45 + i * 0.55), 7.5 + i * 0.2, -0.35), (0.28, 4.4 - i * 0.9, 0.3), s_(b, 1.3), 0.42, 0.05, (0, 0, s * 0.22), tma=0)
    return d.kvadr((0, 2.2, -0.42), (2.6, 3.2, 0.3), s_(b, 0.55), 0.42, 0.06, tma=0)


@dil('stena_orthank')
def stena_orthank():
    """Hladký černý kámen, který nešlo rozbít: ostré svislé hrany a úzká okna se světlem."""
    d = Dil()
    for i in range(6):
        x = -2.5 + i * 1.0
        d.deska([(-0.52, -0.1), (0.52, -0.1), (0.52, 14.15), (-0.52, 14.15)], 0.25, s_(CERNA, 0.9 + 0.25 * (i % 2)), 0.80, (x, 0, -0.5 + 0.22 * (i % 2)), (0, 0.18 * (1 if i % 2 else -1), 0), tma=0)
    for x in (-3.0, 3.0):
        d.deska([(-0.55, -0.1), (0.55, -0.1), (0.42, 14.15), (-0.42, 14.15)], 0.55, s_(CERNA, 1.5), 0.82, (x, 0, -0.15), (0, pi / 4, 0), tma=0)
    for x, y in ((-1.5, 4.0), (1.5, 8.6)):
        d.kvadr((x, y, -0.18), (0.26, 3.0, 0.2), TEPLE, 1.0, 0.02), d.kvadr((x, y - 0.2, -0.22), (0.62, 3.4, 0.2), s_(CERNA, 2.0), 0.82, 0.04, tma=0)
    for y in (0.05, 13.4):
        d.kvadr((0, y, -0.1), (6.1, 0.42, 0.55), s_(CERNA, 1.9), 0.82, 0.06, tma=0)
    return d


@dil('stena_baraddur')
def stena_baraddur():
    """Železo a černý kámen: pláty, trny a rozžhavené štěrbiny."""
    b, r = KAMEN['mordor'], random.Random(6)
    d = Dil().plocha(lambda u, v: ((u - 0.5) * 6.1, v * 14.1, -0.6 + 0.14 * sin(u * 19) * sin(v * 29)), 8, 12, b, 0.46, sumek=0.35, tma=0)
    for x in (-3.0, 0, 3.0):
        d.trubka([((x, -0.1, 0.1), 0.55), ((x, 7, -0.15), 0.40), ((x, 14.1, 0.1), 0.52)], s_(b, 1.35), 0.5, 6, uhel=25, tma=0)
        for y in (3.5, 8.0, 12.4):
            d.trubka([((x, y, 0.2), 0.30), ((x, y + 1.0, 1.1), 0.17), ((x, y + 2.6, 1.3), 0.01)], ZELEZO, 0.64, 5, tma=0)
    for x in (-1.5, 1.5):
        d.kvadr((x, 4.4, -0.45), (0.34, 3.0, 0.24), ZAR, 1.0, 0.03), d.kvadr((x, 9.8, -0.45), (0.24, 2.0, 0.24), ZAR, 1.0, 0.03)
        for i in range(3):
            y = 0.4 + i * 4.6
            d.kvadr((x, y, -0.38), (2.3, 3.1 if i == 0 else 0.7, 0.18), s_(ZELEZO, 0.8 + 0.2 * r.random()), 0.66, 0.05, tma=0)
    return d.kvadr((0, 7.6, -0.35), (6.1, 0.5, 0.7), ZELEZO, 0.64, 0.07, tma=0)


# ================= zábradlí 6 m a rohové pilíře =================
@dil('zabradli_morgul', 'zabradli_orthank', 'zabradli_baraddur', 'zabradli_moria', t=[0, 1, 2, 3])
def zabradli(t):
    b, a = ((0.30, 0.34, 0.31), 0.40) if t == 0 else (s_(CERNA, 1.7), 0.80) if t == 1 else (s_(KAMEN['mordor'], 1.3), 0.46) if t == 2 else (s_(KAMEN['moria'], 1.1), 0.42)
    d = Dil().kvadr((0, -3.2, 0), (6.1, 4.3, 0.8), b, a, 0.10, tma=0).kvadr((0, 1.05, 0), (6.1, 0.24, 1.0), s_(b, 1.2), a, 0.06, tma=0)
    for i in range(3):
        x = -2 + i * 2
        if t == 0:
            d.trubka([((x, 1.1, 0), 0.24), ((x, 2.3, -0.35), 0.17), ((x, 3.4, 0.05), 0.02)], b, a, 7, tma=0)
        elif t == 1:
            d.rotace([(0.34, 1.2), (0.22, 2.0), (0.01, 4.0)], b, a, 4, (x, 0, 0), uhel=20, tma=0)
        elif t == 3:
            d.kvadr((x, 1.2, 0), (0.7, 0.9, 0.7), s_(b, 1.2), a, 0.08, tma=0)
        else:
            d.trubka([((x, 1.0, 0), 0.26), ((x + 0.2, 2.6, -0.5), 0.17), ((x, 4.4, -0.3), 0.01)], ZELEZO, 0.64, 6, tma=0)
    return d


@dil('pilir_moria')
def pilir_moria():
    b = KAMEN['moria']
    d = Dil().kvadr((0, -9, 0), (2.4, 15, 2.4), b, 0.42, 0.2, tma=0)
    for y, w in ((-0.1, 3.0), (3.4, 2.8), (5.6, 3.1)):
        d.kvadr((0, y, 0), (w, 0.6, w), s_(b, 1.25), 0.42, 0.12, tma=0)
    return d.kvadr((0, 6.2, 0), (1.8, 1.0, 1.8), s_(b, 1.1), 0.42, 0.15, uzsi=0.4, tma=0)


@dil('pilir_morgul', 'pilir_orthank', 'pilir_baraddur', t=[0, 1, 2])
def pilir(t):
    """Rohový pilíř 1,6 m nad zem s výrazným hrotem, dole pokračuje do hloubky."""
    b, a = (KAMEN['morgul'], 0.42) if t == 0 else (s_(CERNA, 1.4), 0.82) if t == 1 else (s_(KAMEN['mordor'], 1.2), 0.5)
    d = Dil()
    if t == 1:
        for i in range(4):
            f = i * pi / 2 + pi / 4
            d.rotace([(0.8, -9), (0.75, 5), (0.5, 9), (0.02, 14)], b, a, 4, (sin(f) * 0.65, 0, cos(f) * 0.65), None, pi / 4, 20, tma=0)
        return d.kvadr((0, 2.0, 0), (1.9, 0.4, 1.9), s_(b, 1.4), a, 0.05, tma=0)
    d.rotace([(1.5, -9), (1.35, 0), (1.15, 5), (1.5, 6.2), (1.3, 7.2), (0.8, 8), (0.02, 14)], b, a, 7, uhel=24, tma=0)
    for i in range(6):
        f = i * pi / 3
        d.trubka([((sin(f) * 1.2, 5.4, cos(f) * 1.2), 0.28), ((sin(f) * 2.0, 7.4, cos(f) * 2.0), 0.19), ((sin(f) * 1.6, 10 + (i % 2), cos(f) * 1.6), 0.01)], s_(b, 1.1), a, 6, tma=0)
    for i in range(3):
        f = i * 2 * pi / 3
        d.kvadr((sin(f) * 1.18, 2.4, cos(f) * 1.18), (0.36, 1.6, 0.3), ZELENE if t == 0 else ZAR, 1.0, 0.03, (0, f, 0))
    return d


BARVY = [(KAMEN['morgul'], 0.42), (s_(CERNA, 1.35), 0.80), (s_(KAMEN['mordor'], 1.15), 0.46), (KAMEN['moria'], 0.42)]


@dil('strop_morgul', 'strop_orthank', 'strop_baraddur', 'strop_moria', t=[0, 1, 2, 3])
def strop(t):
    """Kus stropu 6 × 14,4 m s trámem; shora je to střecha."""
    b, a = BARVY[t]
    d = Dil().kvadr((0, 0, 0), (6.16, 2.2, 14.4), s_(b, 0.8), a, 0.05, tma=0)
    return d.kvadr((0, -0.45, 0), (0.9, 0.6, 14.2), s_(b, 1.15), a, 0.1, tma=0)


@dil('zebro_morgul', 'zebro_orthank', 'zebro_baraddur', 'zebro_moria', t=[0, 1, 2, 3])
def zebro(t):
    """Lomený oblouk přes chodbu 12,5 m: přípory u stěn a žebro až pod strop."""
    b, a = BARVY[t]
    b = s_(b, 1.2)
    d = Dil()
    for s in (-1, 1):
        d.trubka([((0, -0.3, s * 6.15), 0.62), ((0, 5.2, s * 6.0), 0.50), ((0, 8.0, s * 4.9), 0.46), ((0, 9.8, s * 2.7), 0.44), ((0, 11.0, 0), 0.42)], b, a, 9, tma=0)
        d.rotace([(1.0, 0), (1.0, 0.5), (0.72, 0.9)], b, a, 10, (0, 0, s * 6.1), tma=0), d.rotace([(0.55, 4.6), (0.85, 5.0), (0.85, 5.4), (0.55, 5.7)], b, a, 10, (0, 0, s * 6.0), tma=0)
    return d.balvan((0, 10.6, 0), (0.7, 0.8, 0.7), s_(b, 1.1), a, 1, 0.05, tma=0)


# ================= vrcholy =================
@dil('roh_orthank')
def roh_orthank():
    """Jeden ze čtyř rohů Orthanku, 24 m vysoký, zahnutý dovnitř; stojí na kraji střechy."""
    d = Dil()
    for x, z, h in ((0, 0, 24), (1.4, 0.3, 15), (-1.4, 0.3, 17)):
        P = [((x, -4, z), 1.9), ((x, 5, z - 0.6), 1.7), ((x, h * 0.55, z - 0.4), 1.25), ((x, h * 0.82, z + 0.7), 0.7), ((x, h, z + 2.2), 0.02)]
        d.trubka(P, s_(CERNA, 1.15), 0.82, 6, uhel=20, tma=0)
    for i in range(4):
        d.kvadr((0, 1.2 + i * 2.6, 1.35 - i * 0.05), (0.22, 1.5, 0.35), TEPLE, 1.0, 0.02)
    return d


@dil('drap_morgul')
def drap_morgul():
    """Obří dráp koruny Věže měsíce, 17 m."""
    b = KAMEN['morgul']
    d = Dil().trubka([((0, -4, 0), 1.7), ((0, 3, -1.6), 1.5), ((0, 8, -2.6), 1.15), ((0, 13, -1.4), 0.7), ((0, 17, 2.4), 0.03)], b, 0.42, 9, plochy=0.7, tma=0)
    for i in range(3):
        d.trubka([((0, 2 + i * 3, -1.0 - i * 0.6), 0.4), ((0, 3.4 + i * 3, 0.6 - i * 0.5), 0.02)], s_(b, 1.2), 0.42, 6, tma=0)
    okno(d, 0, 0.6, 0.2, 0.6, 1.6)
    return d


@dil('mesicni_koule')
def mesicni_koule():
    """Bledé mrtvolné světlo nad vrcholem."""
    return Dil().balvan((0, 0, 0), (3.0, 3.0, 3.0), (0.36, 0.95, 0.55), 1.0, 3, 0.05, 1.2, 3, 0)


@dil('oko_baraddur')
def oko_baraddur():
    """Dva obří rohy a mezi nimi Oko, 34 m: tyčí se za arénou."""
    b = (0.036, 0.030, 0.034)
    d = Dil()
    for s in (-1, 1):
        d.trubka([((s * 7, -6, 0), 3.6), ((s * 8.4, 6, 0), 3.0), ((s * 9.6, 15, 0), 2.2), ((s * 9.0, 23, 0), 1.3), ((s * 5.6, 32, 0), 0.05)], b, 0.6, 8, uhel=24, tma=0)
        for i in range(5):
            y = 3 + i * 4.4
            d.trubka([((s * (8.4 + 0.2 * i), y, 0.8), 0.7), ((s * (11.0 + 0.2 * i), y + 2.0, 1.4), 0.4), ((s * (11.8 - 0.3 * i), y + 5, 1.2), 0.02)], b, 0.6, 6, tma=0)
            d.kvadr((s * (7.9 + 0.33 * i), y, 2.4 - i * 0.25), (0.4, 2.2, 0.7), ZAR, 1.0, 0.04)
    n = 40
    for R, w, z, c in ((7.4, 3.6, 0, (0.95, 0.16, 0.012)), (6.0, 2.6, 0.35, (1.0, 0.42, 0.05)), (4.0, 1.6, 0.6, (1.0, 0.78, 0.26))):
        obr = [(R * cos(2 * pi * i / n) * (1 + 0.05 * sin(i * 5)), 17.5 + w * sin(2 * pi * i / n) * (1 + 0.12 * sin(i * 7))) for i in range(n)]
        d.deska(obr, 0.18, c, 1.0, (0, 0, z))
    d.balvan((0, 17.5, 0.75), (0.55, 2.5, 0.35), (0.01, 0.0, 0.0), 0.2, 2, 0, tma=0)
    return d.balvan((0, 17.5, -0.75), (0.55, 2.5, 0.35), (0.01, 0.0, 0.0), 0.2, 2, 0, tma=0)


@dil('trun_morgul')
def trun_morgul():
    b = KAMEN['morgul']
    d = Dil()
    for i in range(3):
        d.kvadr((0, i * 0.4, 0), (7 - i * 1.6, 0.42, 5 - i * 1.1), s_(b, 1.1), 0.42, 0.08)
    d.kvadr((0, 1.2, -0.3), (2.2, 1.1, 1.9), b, 0.42, 0.1)
    for s in (-1, 0, 1):
        d.trubka([((s * 0.9, 1.2, -1.2), 0.5), ((s * 1.2, 4.6, -1.4), 0.36), ((s * 2.0, 7.6 - abs(s) * 1.2 + 1.4, -0.9), 0.02)], b, 0.42, 7)
    for s in (-1, 1):
        d.trubka([((s * 1.2, 2.2, -1.0), 0.24), ((s * 1.35, 2.7, 0.6), 0.22), ((s * 1.2, 1.4, 1.0), 0.18)], s_(b, 1.2), 0.42, 6)
        knihovna.lebka(d, (s * 1.35, 2.95, 0.8), 0.26, 0)
    okno(d, 0, 3.0, -1.15, 0.5, 1.6)
    return d


@dil('knihovna_orthank')
def knihovna_orthank():
    """Police se svitky a baňkami, 5 m."""
    r = random.Random(4)
    d = Dil().kvadr((0, 0, -0.4), (5.2, 4.6, 0.25), s_(knihovna.DREVO2, 0.9), 0.48, 0.04)
    for x in (-2.6, 0, 2.6):
        d.kvadr((x, 0, 0), (0.2, 4.7, 0.9), knihovna.DREVO2, 0.48, 0.04)
    for j in range(4):
        d.kvadr((0, 0.35 + j * 1.05, 0), (5.2, 0.1, 0.9), knihovna.DREVO, 0.48, 0.03)
        x = -2.4
        while x < 2.4:
            w, h = r.uniform(0.12, 0.34), r.uniform(0.5, 0.85)
            if abs(x) > 0.2 and r.random() < 0.85:
                d.kvadr((x, 0.45 + j * 1.05, 0.05), (w, h, 0.6), r.choice([(0.16, 0.05, 0.03), (0.05, 0.07, 0.05), (0.22, 0.16, 0.08), (0.04, 0.045, 0.09)]), 0.4, 0.02, (0, 0, r.uniform(-0.06, 0.06)))
            x += w + 0.04
    return d


MOTIV = {
    'minas_morgul_vez': dict(t='morgul', ohen='ohniste_morgul', tint=1.0),
    'orthank': dict(t='orthank', ohen='ohniste_mordor', tint=1.0),
    'barad_dur': dict(t='baraddur', ohen='ohniste_mordor', tint=1.0),
    'schody': dict(t='moria'),
}


def spirala(id, seed, A0=18.0, W=11.0, dH=(8.5, 7.0)):
    """Postaví celou věž bez výzdoby. Vrátí mapu a výšky. Jde se po směru: jih → západ → sever → východ."""
    mo = MOTIV[id]
    m = Mapa(id, KNIH, seed)
    r1a, r1b = A0 + 1.2, A0 + 1.2 + W          # vnitřní prstenec
    r2a, r2b = r1b + 1.2, r1b + 1.2 + W        # vnější
    a, b = dH
    # část 0: vstupní síň na jihu
    m.plocha(-15, -r2b - 38, 15, -r2b + 1, 0, 0)
    m.plocha(-6, -r2b - 4, 6, -r2a - 3, 0, 0)
    # část 1: vnější prstenec
    m.plocha(-r2b, -r2b, r2b, -r2a, 0, 1)
    m.plocha(-r2b, -r2b, -r2a, r2b, 0, 1, (1, -r2a, 0, r2a, a))
    m.plocha(-r2b, r2a, r2b, r2b, a, 1, (0, -r2a, a, r2a, 2 * a))
    zk = -r1b + W + 1  # kde východní schody končí: tam se přechází dovnitř
    m.plocha(r2a, -r1b, r2b, r2b, 2 * a, 1, (1, r2a, 2 * a, zk, 3 * a))
    # část 2: vnitřní prstenec
    h = 3 * a
    m.plocha(r1a, -r1b, r2a + 5, -r1a, h, 2)
    m.plocha(-r1b, -r1b, r1b, -r1a, h, 2, (0, r1a, h, -r1a, h + b))
    m.plocha(-r1b, -r1b, -r1a, r1b, h + b, 2, (1, -r1a, h + b, r1a, h + 2 * b))
    m.plocha(-r1b, r1a, r1b, r1b, h + 2 * b, 2, (0, -r1a, h + 2 * b, r1a, h + 3 * b))
    m.plocha(r1a, -r1a + 1.6, r1b, r1b, h + 3 * b, 2, (1, r1a, h + 3 * b, 5, h + 3 * b + 1.6))
    # část 3: vrchol
    top = h + 3 * b + 1.6
    m.plocha(A0 - 5, -5, r1a + 5, 5, top, 3)
    m.plocha(-A0, -A0, A0, A0, top, 3)
    T = mo['t']

    def stena(x0, z0, x1, z1, u, dole, nahore):
        """Zeď od výšky dole do výšky nahore (funkce polohy nebo číslo) po úsečce, čelem do směru u."""
        l = math.hypot(x1 - x0, z1 - z0)
        n = max(1, round(l / 6))
        for i in range(n):
            t = (i + 0.5) / n
            x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
            d, h_ = dole(x, z) - 0.6, nahore(x, z)
            k = max(1, round((h_ - d) / 14))
            for j in range(k):
                m.dej('stena_' + T, x, z, u, l / n / 6, (h_ - d) / k / 14, d + (h_ - d) * j / k, zem=False)

    def plot(x0, z0, x1, z1, u, vynech=None):
        l = math.hypot(x1 - x0, z1 - z0)
        n = max(1, round(l / 6))
        for i in range(n):
            t = (i + 0.5) / n
            x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
            if vynech and vynech(x, z):
                continue
            m.dej('zabradli_' + T, x, z, u, l / n / 6, 1.0)
    H = m.H
    VYS = 11.0  # výška chodby
    # stěny chodeb: (osa, poloha stěny, od, do, směr čela, posun do chodby)
    def zdi(q, od, do, osa, u, do_chodby, strecha=True):
        """Zeď podél chodby; nad posledním ochozem končí v úrovni střechy, kde nezbývá výška, je zábradlí."""
        n = max(1, round(abs(do - od) / 6))
        for i in range(n):
            t = od + (do - od) * (i + 0.5) / n
            x, z = (t, q) if osa == 0 else (q, t)
            h0 = H(*((t, q + do_chodby) if osa == 0 else (q + do_chodby, t)))
            h1 = h0 + VYS + 0.2 if strecha else min(h0 + VYS, top + 1.0)
            w = abs(do - od) / n / 6
            if h1 - h0 < 3.5:
                m.dej('zabradli_' + T, x, z, u, w, 1.0, y=h0 - 0.1, zem=False)
            else:
                m.dej('stena_' + T, x, z, u, w, (h1 - h0 + 0.7) / 14, h0 - 0.7, zem=False)

    def strop(q, od, do, osa):
        """Strop z kamenných desek (shora je to střecha) a pod ním žebra."""
        n = max(1, round(abs(do - od) / 6))
        for i in range(n):
            t = od + (do - od) * (i + 0.5) / n
            x, z = (t, q) if osa == 0 else (q, t)
            m.dej('strop_' + T, x, z, 0 if osa == 0 else pi / 2, max(1.0, abs(do - od) / n / 6), 1.0, y=H(x, z) + VYS - 0.4, zem=False)
            if i % 2 and i < n - 1:
                m.dej('zebro_' + T, x, z, 0 if osa == 0 else pi / 2, W / 11, 1.0, y=H(x, z) - 0.3, zem=False)
    ven, dov = r2b + 0.5, r2a - 0.55
    zdi(-ven, -ven, -7, 0, 0, 3), zdi(-ven, 7, ven, 0, 0, 3), zdi(-ven, -ven, ven, 1, pi / 2, 3), zdi(ven, -ven, ven, 0, pi, -3), zdi(ven, -r1b - 0.5, ven, 1, -pi / 2, -3), zdi(ven, -ven, -r2a, 1, -pi / 2, -3)
    zdi(-dov, -dov, ven, 0, pi, -3), zdi(-dov, -dov, dov, 1, -pi / 2, -3), zdi(dov, -dov, dov, 0, 0, 3), zdi(dov, -r1a + 0.4, dov, 1, pi / 2, 3)
    zdi(-r1b - 0.4, r1b, ven, 0, 0, 3)  # konec horní chodby nad slepým koutem
    st = (r2a + r2b) / 2
    strop(-st, -ven, ven, 0), strop(-st, -r2a, r2a, 1), strop(st, -ven, ven, 0), strop(st, -r1b - 1, r2a, 1)
    ven, dov = r1b + 0.45, r1a - 0.55
    zdi(-ven, -ven, ven, 0, 0, 3), zdi(-ven, -ven, ven, 1, pi / 2, 3, False), zdi(ven, -ven, ven, 0, pi, -3, False), zdi(ven, -r1a + 0.6, ven, 1, -pi / 2, -3, False)
    zdi(-dov, -dov, ven, 0, pi, -3), zdi(-dov, -dov, dov, 1, -pi / 2, -3, False), zdi(dov, -dov, dov, 0, 0, 3, False)
    st = (r1a + r1b) / 2
    strop(-st, -ven, ven + 1.5, 0)
    for x, z in ((r1b + 0.6, -r1a + 0.7), (r1b + 0.6, -r1b - 0.8)):
        m.dej('pilir_' + T, x, z, 0, 1.0, y=h - H(x, z))
    # zábradlí kolem vrcholu a na konci horního ochozu
    q = A0 + 0.5
    plot(-q, -q, q, -q, 0), plot(-q, q, q, q, pi), plot(-q, -q, -q, q, pi / 2), plot(q, -q, q, -5.4, -pi / 2), plot(q, 5.4, q, q, -pi / 2)
    plot(r1a - 0.5, -r1a + 1.0, r1b + 0.3, -r1a + 1.0, 0)
    # rohy
    for r, R in ((r2b, 1), (r1b, 2)):
        for sx, sz in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
            m.dej('pilir_' + T, sx * (r - 0.4), sz * (r - 0.4), sx * sz * pi / 4, 1.0, kruh=1.6)
    # vstupní síň se stropem
    z0 = -r2b - 38
    for s in (-1, 1):
        stena(s * 15.3, z0, s * 15.3, -r2b, -s * pi / 2, lambda x, z: 0, lambda x, z: 13)
        stena(s * 7, -r2b - 0.6, s * 15, -r2b - 0.6, pi, lambda x, z: 0, lambda x, z: 13)
    stena(-7, -r2b - 0.6, 7, -r2b - 0.6, pi, lambda x, z: 10.4, lambda x, z: 13)
    stena(-15, z0 - 0.3, 15, z0 - 0.3, 0, lambda x, z: 0, lambda x, z: 13)
    for j in range(3):
        for i in range(5):
            m.dej('strop_' + T, -12.2 + i * 6.1, z0 + 6.2 + j * 13, 0, 1.02, 1.0, y=12.6, zem=False)
    for z in (z0 + 6, z0 + 18, z0 + 30):
        m.dej('zebro_' + T, 0, z, pi / 2, 2.42, 1.16, y=-0.2, zem=False)
    m.info = dict(r1a=r1a, r1b=r1b, r2a=r2a, r2b=r2b, a=a, b=b, h=h, top=top, z0=z0, A0=A0)
    m.prazdno = [[0, z0 + 6, 4]]
    return m


def svetla(m, druh, sila=1.1):
    """Ohně podél schodů: na vnitřní straně, střídavě po 14 m."""
    I = m.info
    s2, s1 = I['r2a'] + 1.3, I['r1a'] + 1.3
    B = []
    for q, od in ((s2, 1), (s1, 0)):
        for k in range(-2, 3):
            t = k * q / 2.6
            B += [(t, -q), (-q, t), (t, q), (q, t)]
    for x, z in B:
        if x > I['r1b'] and z < -I['r1a'] + 2 or (I['r1a'] < x < I['r1b'] + 1 and -20 < z < 6):
            continue
        m.dej(druh, x, z, m.r.uniform(0, 6), 1.0, kruh=0.75), m.ohen(x, z, 1.45, sila)


def dokonci(m, vychod=((-9, 6), (9, 6))):
    I = m.info
    m.uloz([0, I['z0'] + 6, 0], [0, -1], [*vychod[0], *vychod[1]])


def minas_morgul_vez():
    m = spirala('minas_morgul_vez', 82)
    I = m.info
    ohn = lambda B, **k: [(m.dej('ohniste_morgul', x, z, x, 1, kruh=0.75), m.ohen(x, z, 1.45, 1.2)) for x, z in B]
    z0, r2b, A0 = I['z0'], I['r2b'], I['A0']
    svetla(m, 'ohniste_morgul')
    # síň s chrliči
    for z in (z0 + 10, z0 + 20, z0 + 30):
        for s in (-1, 1):
            m.dej('chrlic', s * 11, z, -s * pi / 2, 1.5, kruh=1.7)
    ohn([(-7, z0 + 14), (7, z0 + 14), (-7, z0 + 27), (7, z0 + 27)])
    m.dej('morgul_brana', 0, -r2b + 0.6, pi, 1.0), m.kruhy.extend([[-5.2, -r2b + 0.6, 1.4, 0], [5.2, -r2b + 0.6, 1.4, 0]])
    # vrchol: trůn Černokněžného krále, koruna z drápů a mrtvolné světlo
    m.dej('trun_morgul', 0, A0 - 4.2, pi, 1.25, kruh=3.6)
    for i in range(12):
        f = i * pi / 6 + pi / 12
        k = 1 / max(abs(sin(f)), abs(cos(f)))
        m.dej('drap_morgul', sin(f) * k * (A0 + 0.6), cos(f) * k * (A0 + 0.6), f + pi, 1.0 + 0.12 * (i % 2), zem=False, y=I['top'])
    m.dej('mesicni_koule', 0, A0 + 7, 0, 1.0, y=I['top'] + 19, zem=False), m.ohen(0, A0 - 8, 7, 1.6)
    ohn([(-14, -14), (14, -14), (-14, 14), (14, 14), (-15, 0), (12, 9)])
    for x, z in ((-A0 + 3, -7), (-A0 + 3, 7), (-7, -A0 + 3), (7, -A0 + 3)):
        m.dej('chrlic', x, z, math.atan2(-x, -z), 1.4, kruh=1.6)
    m.opary = [[0, z0 + 18, 14], [-r2b + 6, 0, 10], [0, 0, 16]]
    from mapy import hor, kolem_hor
    kolem_hor(m, 'hory', 2.0, 60, 1.5, 10, -20), hor(m, 'morgul_mesto', [(0, -190, 0, 1.4, 0.7)], -26), hor(m, 'morgul_dalka', [(-95, 40, 1.2, 1.6), (98, 60, -1.2, 1.5)], -20)
    dokonci(m, ((-10, 10), (10, 4)))


def orthank():
    m = spirala('orthank', 42)
    I = m.info
    z0, r2b, A0 = I['z0'], I['r2b'], I['A0']
    ohn = lambda B, **k: [(m.dej('ohniste_mordor', x, z, x, 1, kruh=0.75), m.ohen(x, z, 1.45, 1.2)) for x, z in B]
    svetla(m, 'ohniste_mordor')
    for z in (z0 + 9, z0 + 19, z0 + 29):
        for s in (-1, 1):
            m.dej('pilir_orthank', s * 9.5, z, 0, 0.9, kruh=1.5)
    ohn([(-6, z0 + 14), (6, z0 + 14), (-6, z0 + 25), (6, z0 + 25)])
    for z in (z0 + 14, z0 + 24):
        for s in (-1, 1):
            m.dej('knihovna_orthank', s * 14.2, z, -s * pi / 2, 1.1)
    m.dej('sloup_ruka', -9, z0 + 34, 0, 0.9, kruh=1.0), m.dej('sloup_ruka', 9, z0 + 34, 0, 0.9, kruh=1.0)
    # střecha se čtyřmi rohy; uprostřed na podstavci palantír
    for sx, sz in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
        m.dej('roh_orthank', sx * (A0 - 0.6), sz * (A0 - 0.6), math.atan2(-sx, -sz), 1.0, kruh=3.2)
    m.znak('palantir', 0, A0 - 4.5, pi, 1.5, kruh=1.9), m.ohen(0, A0 - 7, 3, 1.2)
    ohn([(-10, -15), (10, -15), (-15, -4), (-15, 6), (14, 11), (-10, 15), (8, 15.5)])
    m.opary = [[0, z0 + 18, 14], [0, 0, 16]]
    from mapy import hor, kolem_hor
    kolem_hor(m, 'hory', 2.0, 62, 1.5, 10, -24)
    hor(m, 'komin', [(sin(i * 0.8) * (88 + 9 * (i % 3)), cos(i * 0.8) * (88 + 9 * (i % 3)), i, 2.4, 1.5) for i in range(8)], -22)
    dokonci(m, ((-10, 10), (10, 4)))


def barad_dur():
    m = spirala('barad_dur', 102, A0=20.0, W=12.0, dH=(10.0, 8.5))
    I = m.info
    z0, r2b, A0 = I['z0'], I['r2b'], I['A0']
    ohn = lambda B, **k: [(m.dej('ohniste_mordor', x, z, x, 1.15, kruh=0.85), m.ohen(x, z, 1.6, 1.4)) for x, z in B]
    svetla(m, 'ohniste_mordor', 1.3)
    for z in (z0 + 9, z0 + 19, z0 + 29):
        for s in (-1, 1):
            m.dej('mordor_hrot', s * 10.5, z, z, 0.8, kruh=1.7)
    ohn([(-6, z0 + 14), (6, z0 + 14), (-6, z0 + 25), (6, z0 + 25)])
    for x, z in ((-13, z0 + 14), (13, z0 + 24), (-13, z0 + 34)):
        m.dej('klec', x, z, x, 1.2, kruh=0.9)
    m.dej('cerna_brana', 0, -r2b + 0.5, pi, 0.9), m.kruhy.extend([[-5.6, -r2b + 0.5, 1.9, 0], [5.6, -r2b + 0.5, 1.9, 0]])
    # vrchol pod Okem
    m.dej('oko_baraddur', 0, A0 + 5.5, pi, 1.0, y=I['top'] - 1, zem=False), m.ohen(0, A0 - 3, 10, 2.4), m.ohen(0, 4, 9, 1.4)
    for i in range(10):
        f = (i + 0.5) * pi / 5
        if cos(f) > 0.75:
            continue
        k = 1 / max(abs(sin(f)), abs(cos(f)))
        if not (sin(f) > 0.8 and abs(cos(f)) < 0.4):
            m.dej('mordor_hrot', sin(f) * k * (A0 - 0.4), cos(f) * k * (A0 - 0.4), f, 0.95, kruh=1.7)
    ohn([(-15, -15), (15, -15), (-16, 2), (-15, 15), (15, 14), (-6, -16.5), (6, -16.5)])
    m.nasyp(len(m.M) - 1, 'lavova_puklina', 5, 5, (0.8, 1.2)), m.nasyp(len(m.M) - 1, 'kosti', 10, 3, (1, 1.5))
    m.opary = [[0, z0 + 18, 14], [0, 0, 18]]
    from mapy import hor, kolem_hor
    kolem_hor(m, 'hory_mordor', 2.0, 80, 1.4, 10, -24), hor(m, 'hora_osudu', [(-165, 20, 0, 2.0, 1.6)], -26)
    hor(m, 'zub_vez', [(sin(i * 0.9) * 96, cos(i * 0.9) * 96, i, 1.7, 1.1) for i in range(7)], -24)
    dokonci(m, ((-11, 11), (11, 5)))
