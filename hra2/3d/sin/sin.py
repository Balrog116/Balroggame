"""Hra 2 – velké síně Morie (místnosti za sebou, sloupy, díry, ohniště, kameny, kosti) bez textur, barva po ploškách.

Spuštění (z kořene projektu):  blender --background --factory-startup --python 3d/sin/sin.py
Uloží modely/sin.json (čte js/sin.js) a 3d/sin/sin.blend na prohlížení. Míry v metrech, Z nahoru. Skřeti jsou ve skreti.py.
Formát: t = 9 celých čísel na trojúhelník (mm, osy hry: Y nahoru, dopředu +Z), b = 4 čísla (barva 0–255 po odmocnině, 255 = svítí),
d = část těla (jen nepřátelé, viz skreti.py).
"""
import json
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector as V

TADY = Path(__file__).resolve().parent
KOREN = TADY.parent.parent
R_SIN = 20.0
nah = random.Random(11)

# barvy lineárně
KUZE, PLAT, HRANA, OCEL, SATY, KOZE = (0.34, 0.30, 0.15), (0.040, 0.046, 0.066), (0.10, 0.11, 0.145), (0.20, 0.21, 0.25), (0.055, 0.042, 0.036), (0.12, 0.062, 0.032)
KAMEN, KAMEN2, KOST, ZELEZO, TMA = (0.085, 0.068, 0.064), (0.050, 0.040, 0.040), (0.42, 0.36, 0.26), (0.045, 0.038, 0.036), (0.0, 0.0, 0.0)


class Sit:
    def __init__(self):
        self.t, self.b, self.d = [], [], []

    def ploska(self, a, b, c, barva, cast=0, sviti=0, rozptyl=0.22):
        if (b - a).cross(c - a).length < 1e-7:
            return
        k = 1 + nah.uniform(-rozptyl, rozptyl)
        self.t.append((V(a), V(b), V(c)))
        self.b.append((*(min(1, x * k) for x in barva), sviti))
        self.d.append(cast)

    def loft(self, rezy, n, barva, cast=0, sviti=0, natoc=0.5, dno=True, vrch=True, osa=None):
        """Řezy [(střed, rx, ry)] spojené plášti; osa = směr kolmý na řezy (jinak svisle)."""
        o = V(osa).normalized() if osa else V((0, 0, 1))
        u = V((1, 0, 0)) if abs(o.x) < 0.9 else V((0, 1, 0))
        u = (u - o * u.dot(o)).normalized()
        w = o.cross(u)
        kr = [[V(s) + u * (math.cos(2 * math.pi * (i + natoc) / n) * rx) + w * (math.sin(2 * math.pi * (i + natoc) / n) * ry) for i in range(n)] for s, rx, ry in rezy]
        for a, b in zip(kr, kr[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.ploska(a[i], a[j], b[j], barva, cast, sviti)
                self.ploska(a[i], b[j], b[i], barva, cast, sviti)
        for k, je, ob in ((kr[0], dno, True), (kr[-1], vrch, False)):
            if je:
                for i in range(1, n - 1):
                    self.ploska(*((k[0], k[i + 1], k[i]) if ob else (k[0], k[i], k[i + 1])), barva, cast, sviti)

    def kon(self, a, b, r1, r2, n, barva, cast=0, sviti=0, bricho=1.0):
        a, b = V(a), V(b)
        rezy = [(a, r1, r1), (a.lerp(b, 0.45), (r1 + r2) / 2 * bricho, (r1 + r2) / 2 * bricho), (b, r2, r2)] if bricho != 1.0 else [(a, r1, r1), (b, r2, r2)]
        self.loft(rezy, n, barva, cast, sviti, osa=b - a, dno=r1 > 0.004, vrch=r2 > 0.004)

    def deska(self, body, tl, barva, cast, smer, vypuk=0.0):
        """Rovinný obrys (seznam bodů) s hřebenem uprostřed; z obou stran."""
        s = V(smer).normalized()
        P = [V(p) for p in body]
        c = sum(P, V()) / len(P)
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]
            for vr, z in ((c + s * (tl + vypuk), 1), (c - s * tl, -1)):
                n = (a - vr).cross(b - vr)
                self.ploska(*((vr, a, b) if n.dot(s) * z > 0 else (vr, b, a)), barva, cast, 0, 0.3)

    def pridej(self, jina, uhel=0, posun=(0, 0, 0), mer=1.0):
        c, s = math.cos(uhel), math.sin(uhel)
        f = lambda p: V((p.x * c - p.y * s, p.x * s + p.y * c, p.z)) * mer + V(posun)
        self.t += [tuple(f(p) for p in t) for t in jina.t]
        self.b += jina.b
        self.d += jina.d

    def data(self, casti=False):
        hra = lambda p: (round(p.x * 1000), round(p.z * 1000), round(-p.y * 1000))
        ven = {'t': [x for t in self.t for p in t for x in hra(p)],
               'b': [x for b in self.b for x in (*(round(255 * math.sqrt(max(0, y))) for y in b[:3]), 255 if b[3] else 0)]}
        if casti:
            ven['d'] = self.d
        return ven

    def objekt(self, jmeno, posun=(0, 0, 0)):
        me = bpy.data.meshes.new(jmeno)
        me.from_pydata([p for t in self.t for p in t], [], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(self.t))])
        at = me.color_attributes.new('Barva', 'FLOAT_COLOR', 'CORNER')
        for i, b in enumerate(self.b):
            for q in range(3):
                at.data[3 * i + q].color = (*b[:3], 1)
        o = bpy.data.objects.new(jmeno, me)
        o.location = posun
        bpy.context.scene.collection.objects.link(o)


def sloup(vyska=10.5, zlom=False):
    m = Sit()
    r = lambda z, a: ((0, 0, z), a, a)
    m.loft([r(0, 1.25), r(0.45, 1.25), r(0.55, 1.0), r(0.95, 1.0), r(1.15, 0.78)], 8, KAMEN, dno=False, vrch=False)
    if not zlom:
        for a, b in ((1.15, 3.6), (3.95, 6.6), (6.95, vyska)):
            m.loft([r(a, 0.78), r(b, 0.76)], 8, KAMEN, dno=False, vrch=False)
        for a in (3.6, 6.6):
            m.loft([r(a, 0.77), r(a + 0.06, 0.92), r(a + 0.29, 0.92), r(a + 0.35, 0.77)], 8, KAMEN2, dno=False, vrch=False)
        return m
    n = 8  # ulomený vršek
    dol = [V((math.cos(2 * math.pi * (i + 0.5) / n) * 0.78, math.sin(2 * math.pi * (i + 0.5) / n) * 0.78, 1.15)) for i in range(n)]
    hor = [V((p.x, p.y, vyska * nah.uniform(0.62, 1.1))) for p in dol]
    c = V((0.1, 0, vyska * 0.7))
    for i in range(n):
        j = (i + 1) % n
        m.ploska(dol[i], dol[j], hor[j], KAMEN)
        m.ploska(dol[i], hor[j], hor[i], KAMEN)
        m.ploska(hor[i], hor[j], c, KAMEN2)
    return m


def kamen(vel, sem):
    m, r = Sit(), random.Random(sem)
    n = 6
    rezy = []
    for z, k in ((0, 0.95), (0.35, 1.0), (0.75, 0.62)):
        rezy.append([V((math.cos(2 * math.pi * i / n) * k * r.uniform(0.75, 1.1), math.sin(2 * math.pi * i / n) * k * r.uniform(0.75, 1.1), z * r.uniform(0.85, 1.15))) * vel for i in range(n)])
    for a, b in zip(rezy, rezy[1:]):
        for i in range(n):
            j = (i + 1) % n
            m.ploska(a[i], a[j], b[j], KAMEN)
            m.ploska(a[i], b[j], b[i], KAMEN)
    vr = V((0.1, 0, 0.92)) * vel
    for i in range(n):
        m.ploska(rezy[-1][i], rezy[-1][(i + 1) % n], vr, KAMEN)
    return m


def ohniste():
    m = Sit()
    for i in range(3):
        a = 2 * math.pi * i / 3
        m.kon((math.cos(a) * 0.42, math.sin(a) * 0.42, 0), (math.cos(a) * 0.12, math.sin(a) * 0.12, 1.15), 0.045, 0.04, 4, ZELEZO)
    m.loft([((0, 0, 0.98), 0.16, 0.16), ((0, 0, 1.15), 0.40, 0.40), ((0, 0, 1.34), 0.48, 0.48)], 8, ZELEZO, vrch=False)
    m.loft([((0, 0, 1.27), 0.42, 0.42), ((0, 0, 1.36), 0.20, 0.20)], 7, (1.0, 0.24, 0.03), 0, 1, dno=False)
    return m


def kosti(sem):
    m, r = Sit(), random.Random(sem)
    for _ in range(9):
        a, d = r.uniform(0, 6.28), r.uniform(0, 0.55)
        p, u, l = V((math.cos(a) * d, math.sin(a) * d, r.uniform(0.04, 0.16))), r.uniform(0, 6.28), r.uniform(0.16, 0.32)
        q = V((math.cos(u) * l, math.sin(u) * l, r.uniform(-0.03, 0.08)))
        m.kon(p - q, p + q, 0.035, 0.028, 4, KOST, bricho=0.6)
    for x, y in ((0.12, -0.1), (-0.3, 0.2)):
        m.loft([((x, y, 0.06), 0.07, 0.09), ((x, y, 0.16), 0.11, 0.13), ((x, y, 0.28), 0.06, 0.07)], 6, KOST)
        for s in (-1, 1):
            m.kon((x + s * 0.045, y - 0.115, 0.17), (x + s * 0.045, y - 0.14, 0.165), 0.028, 0.02, 4, (0.01, 0.006, 0.005))
    return m


def brana():
    """Vchod ve stěně, čelem k -Y: dva pilíře, překlad, tma uvnitř."""
    m = Sit()

    def kvadr(a, b, barva):
        (x0, y0, z0), (x1, y1, z1) = a, b
        p = [V((x, y, z)) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        for q in ((0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)):
            m.ploska(p[q[0]], p[q[1]], p[q[2]], barva)
            m.ploska(p[q[0]], p[q[2]], p[q[3]], barva)
    for s in (-1, 1):
        kvadr((s * 2.0 - 0.45, -0.7, 0), (s * 2.0 + 0.45, 1.6, 4.4), KAMEN)
        kvadr((s * 2.0 - 0.6, -0.85, 0), (s * 2.0 + 0.6, 1.6, 0.5), KAMEN2)
    kvadr((-2.8, -0.8, 4.4), (2.8, 1.6, 5.2), KAMEN2)
    m.deska([(-2.3, -0.75, 5.2), (0, -0.75, 6.5), (2.3, -0.75, 5.2)], 0.12, KAMEN, 0, (0, -1, 0), 0.1)
    for t in ((V((-1.6, 0.5, 0)), V((1.6, 0.5, 0)), V((1.6, 0.5, 4.4))), (V((-1.6, 0.5, 0)), V((1.6, 0.5, 4.4)), V((-1.6, 0.5, 4.4)))):
        m.ploska(*t, TMA)
    return m


def stena():
    """Skalní prstenec (vidět je jen zevnitř – zvenku kamera kouká skrz)."""
    m, n = Sit(), 56
    vysky = [0, 1.6, 3.6, 6.2, 9.5, 13.5]
    mr = []
    for q, z in enumerate(vysky):
        rada = []
        for i in range(n):
            a = 2 * math.pi * i / n
            uvrata = min(abs((a / (math.pi / 2)) - round(a / (math.pi / 2))) * 90, 45)  # stupňů od brány
            k = 0.25 if uvrata < 9 and z < 7 else 1.0
            r = R_SIN + 0.45 + k * nah.uniform(-0.75, 0.55) - (z / 13.5) ** 2 * 3.2
            rada.append(V((math.cos(a) * r, math.sin(a) * r, z + (nah.uniform(-0.45, 0.45) if 0 < q < 5 else 0))))
        mr.append(rada)
    for a, b in zip(mr, mr[1:]):
        for i in range(n):
            j = (i + 1) % n
            m.ploska(a[j], a[i], b[i], KAMEN2, rozptyl=0.3)
            m.ploska(a[j], b[i], b[j], KAMEN2, rozptyl=0.3)
    return m


# ---- velké síně ----
# místnosti za sebou v osách hry [x0, z0, x1, z1]; sousední se překrývají o 4 m (tudy se prochází). Sudé jsou síně, liché chodby.
MISTNOSTI = [(-12, -6, 12, 18), (-4, 14, 4, 34), (-22, 30, 22, 78), (18, 60, 40, 68), (36, 44, 76, 88), (52, 84, 60, 104), (38, 100, 74, 134)]
SLOUPY = [(x, q) for x in (-8, 8) for q in (0, 12)] + [(x, q) for x in (-15, -7.5, 7.5, 15) for q in (38, 47, 56, 73)] \
    + [(x, q) for x in (43, 50, 62, 69) for q in (50, 57, 75, 82)] + [(x, q) for x in (44, 68) for q in (107, 127)]
ZLOMENE = {(-8, 12), (-15, 47), (7.5, 73), (15, 56), (50, 75), (69, 50), (68, 127)}
# díry v zemi [x, z, kolik skřetů]; 0 = jen když je zavolá troll
DIRY = [(-7, 6, 3), (7, 7, 3), (-11, 42.5, 5), (11, 42.5, 4), (-1, 52, 4), (-18.8, 51.5, 5), (11.2, 51.5, 4), (-11, 61, 5), (3.5, 67, 5), (-11, 68, 5),
        (46.5, 53.5, 5), (56, 52, 5), (66, 53.5, 5), (72.3, 65, 5), (57, 66, 5), (46.5, 71, 5), (66, 78.5, 6), (46.5, 78.5, 5), (43, 117, 0), (69, 117, 0)]
OHNE = [(-10, 16), (10, 16), (-5.5, -3.5), (5.5, -3.5), (-3.2, 24), (3.2, 24), (-6, 32), (6, 32), (-20, 36), (20, 36), (-20, 45), (20, 45), (20, 56), (-20, 62), (20, 72), (-20, 75), (0, 76),
        (-7.5, 51.5), (7.5, 51.5), (-3.5, 42.5), (4.5, 60), (28.5, 61), (28.5, 67), (38, 58), (38, 70), (38, 46), (38, 86), (56, 46), (74, 46), (74, 59), (74, 72), (74, 86), (50, 65), (63, 66), (56, 58), (56, 77),
        (50, 86), (62, 86), (53, 95), (59, 95), (40, 102), (72, 102), (40, 112), (72, 112), (40, 132), (72, 122), (72, 132), (51, 132), (61, 132)]


def dira():
    """Díra v zemi: tma a kolem ní vyvalené kameny."""
    m = Sit()
    kr = [V((math.cos(math.pi / 5 * i) * r, math.sin(math.pi / 5 * i) * r, 0.03)) for i, r in enumerate((1.25, 1.1, 1.3, 1.15, 1.25, 1.05, 1.3, 1.2, 1.1, 1.3))]
    for i in range(10):
        m.ploska(V((0, 0, 0.03)), kr[i], kr[(i + 1) % 10], TMA)
        a = math.pi / 5 * (i + 0.5)
        if i % 5 != 2:
            m.pridej(kamen(nah.uniform(0.24, 0.42), 70 + i), nah.uniform(0, 6), (math.cos(a) * 1.4, math.sin(a) * 1.4, -0.05))
    return m


def steny(i):
    """Skalní stěny místnosti i, vynechané tam, kde navazuje jiná."""
    m, vysky = Sit(), [0, 1.5, 4.0, 7.5, 12.0]
    uvnitr = lambda x, q: any(k != i and a + 0.1 < x < c - 0.1 and b + 0.1 < q < d - 0.1 for k, (a, b, c, d) in enumerate(MISTNOSTI))

    def bod(x, q, v):  # stejné místo má vždy stejný výstupek, takže stěny na sebe navazují
        r = random.Random(f'{x:.1f} {q:.1f} {v}')
        return V((x + r.uniform(-0.4, 0.4), -q + r.uniform(-0.4, 0.4), vysky[v] + (r.uniform(-0.4, 0.4) if 0 < v < 4 else 0)))
    a, b, c, d = MISTNOSTI[i]
    rohy = [(a, d), (c, d), (c, b), (a, b)]  # po obvodu tak, aby stěna byla vidět zevnitř
    for (x0, q0), (x1, q1) in zip(rohy, rohy[1:] + rohy[:1]):
        n = round(max(abs(x1 - x0), abs(q1 - q0)) / 2)
        P = [(x0 + (x1 - x0) * k / n, q0 + (q1 - q0) * k / n) for k in range(n + 1)]
        for p, r in zip(P, P[1:]):
            if uvnitr((p[0] + r[0]) / 2, (p[1] + r[1]) / 2):
                continue
            for v in range(4):
                e, f, g, h = bod(*p, v), bod(*r, v), bod(*r, v + 1), bod(*p, v + 1)
                m.ploska(f, e, h, KAMEN2, rozptyl=0.3)
                m.ploska(f, h, g, KAMEN2, rozptyl=0.3)
    return m


def oblouk():
    """Portál mezi síní a chodbou širokou 8 m: dva hranaté pilíře a překlad (průchod podél osy Y)."""
    m = Sit()

    def kvadr(a, b, barva):
        (x0, y0, z0), (x1, y1, z1) = a, b
        p = [V((x, y, q)) for q in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)):
            m.ploska(p[q[0]], p[q[1]], p[q[2]], barva)
            m.ploska(p[q[0]], p[q[2]], p[q[3]], barva)
    for s in (-1, 1):
        kvadr((s * 4.1 - 0.55, -0.7, 0), (s * 4.1 + 0.55, 0.7, 6.6), KAMEN)
        kvadr((s * 4.1 - 0.75, -0.9, 0), (s * 4.1 + 0.75, 0.9, 0.7), KAMEN2)
        kvadr((s * 4.0 - 0.75, -0.9, 5.7), (s * 4.0 + 0.75, 0.9, 6.6), KAMEN2)
    kvadr((-5.2, -0.8, 6.6), (5.2, 0.8, 7.9), KAMEN)
    m.deska([(-4.6, 0, 7.9), (0, 0, 10.2), (4.6, 0, 7.9)], 0.5, KAMEN2, 0, (0, -1, 0), 0.15)
    return m


def main():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for _ in range(715):
        nah.random()  # drží rozmístění kamenů z doby, kdy se tu stavěl i skřet
    casti = [Sit() for _ in MISTNOSTI]  # každá místnost zvlášť: hra kreslí jen ty poblízku
    kruhy = []

    def dej(co, x, q, r=0, uhel=None):
        i = min(range(len(MISTNOSTI)), key=lambda k: max(MISTNOSTI[k][0] - x, x - MISTNOSTI[k][2], MISTNOSTI[k][1] - q, q - MISTNOSTI[k][3], k * 0.001))
        casti[i].pridej(co, nah.uniform(0, 6) if uhel is None else uhel, (x, -q, 0))
        if r:
            kruhy.append([x, q, r])
    for i in range(len(MISTNOSTI)):
        casti[i].pridej(steny(i))
    for p in SLOUPY:
        dej(sloup(nah.uniform(3, 5), True) if p in ZLOMENE else sloup(12), *p, 1.25)
    for x, q, _ in DIRY:
        dej(dira(), x, q, 1.35)
        kruhy[-1].append(1)  # díra není překážka, jen kolem ní nestojí kameny a je u ní tma
    for p in OHNE:
        dej(ohniste(), *p, 0.6)
    for x, q, u in ((0, 18, 0), (0, 30, 0), (22, 64, 1), (36, 64, 1), (56, 88, 0), (56, 100, 0)):
        dej(oblouk(), x, q, 0, u * math.pi / 2)
    dej(brana(), 0, -5.9, 0, math.pi)  # vchod z Morie, brána dál a východ za trollem
    dej(brana(), 56, 133.9, 0, 0)
    dej(brana(), 38.1, 122, 0, math.pi / 2)
    volno = lambda x, q, r: all(math.hypot(x - a, q - b) > r + c + 0.5 for a, b, c, *_ in kruhy)
    for i, (a, b, c, d) in enumerate(MISTNOSTI):  # kameny a kosti u stěn
        if i % 2:
            continue
        for k in range(round((c - a + d - b) / 4)):
            v, s = nah.uniform(0.4, 1.0), nah.randrange(4)
            x, q = nah.uniform(a + 2, c - 2), nah.uniform(b + 2, d - 2)
            x, q = (a + 1, q) if s == 0 else (c - 1, q) if s == 1 else (x, b + 1) if s == 2 else (x, d - 1)
            if volno(x, q, v) and all(math.hypot(x - e, q - f) > 6 for e, f in ((0, -6), (0, 18), (0, 30), (22, 64), (36, 64), (56, 88), (56, 100), (56, 134), (38, 122))):
                dej(kamen(v, 100 * i + k), x, q, v)
        for k in range(1 + (c - a) // 12):
            x, q = nah.uniform(a + 3, c - 3), nah.uniform(b + 3, d - 3)
            if volno(x, q, 1):
                dej(kosti(10 * i + k), x, q)
    vse = Sit()
    for c in casti:
        vse.pridej(c)
    ven = {'mistnosti': MISTNOSTI, 'casti': [len(c.t) for c in casti], 'diry': DIRY, 'sin': vse.data(),
           'kruhy': [[round(x, 2), round(q, 2), round(r, 2), *volne] for x, q, r, *volne in kruhy], 'ohne': OHNE}
    (KOREN / 'modely').mkdir(exist_ok=True)
    (KOREN / 'modely' / 'sin.json').write_text(json.dumps(ven, separators=(',', ':')), encoding='utf-8')
    vse.objekt('Sin')
    bpy.ops.wm.save_as_mainfile(filepath=str(TADY / 'sin.blend'), compress=True)
    print('SIN', len(vse.t), 'trojuhelniku', [len(c.t) for c in casti])


if __name__ == "__main__":
    main()
