"""Kolo Balrog 3D – skřet a síň v Morii (stěna, brány, sloupy, ohniště, kameny, kosti) bez textur, barva po ploškách.

Spuštění (z kořene projektu):  blender --background --factory-startup --python 3d/sin/sin.py
Uloží modely/sin.json (čte js/balrog3d/sin.js) a 3d/sin/sin.blend na prohlížení. Míry v metrech, Z nahoru, skřet se dívá k -Y.
Formát: t = 9 celých čísel na trojúhelník (mm, osy hry: Y nahoru, dopředu +Z), b = 4 čísla (barva 0–255 po odmocnině, 255 = svítí),
d = část těla (jen skřet): 0 trup, 1 hlava, 2 pravá ruka, 3 levá ruka, 4/5 stehna, 6/7 lýtka (P/L). Klouby částí jsou v 'klouby'.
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


KLOUBY = [(0, 0, 0.72), (0, -0.10, 1.29), (-0.25, -0.07, 1.19), (0.25, -0.07, 1.19), (-0.11, 0, 0.75), (0.11, 0, 0.75), (-0.13, -0.05, 0.42), (0.13, -0.05, 0.42)]


def skret():
    m = Sit()
    # trup, plátová zbroj s ostrým hřebenem, drátěná sukně
    m.loft([((0, 0.01, 0.70), 0.16, 0.12), ((0, 0, 0.86), 0.145, 0.115), ((0, -0.05, 1.06), 0.235, 0.175), ((0, -0.08, 1.22), 0.20, 0.135), ((0, -0.09, 1.31), 0.075, 0.075)], 7, PLAT, natoc=0.25)
    m.loft([((0, 0.01, 0.86), 0.165, 0.135), ((0, 0.01, 0.72), 0.205, 0.17), ((0, 0.02, 0.53), 0.235, 0.20)][::-1], 7, SATY, vrch=False)
    m.loft([((0, 0.0, 0.83), 0.172, 0.142), ((0, 0.0, 0.89), 0.165, 0.137)], 7, KOZE)
    m.deska([(0, -0.20, 1.24), (0.13, -0.16, 1.17), (0.07, -0.22, 0.98), (0, -0.19, 0.90), (-0.07, -0.22, 0.98), (-0.13, -0.16, 1.17)], 0.02, HRANA, 0, (0, -1, 0.1), 0.035)
    # hlava: vysoké čelo, propadlé tváře, špičaté uši, velké žluté oči
    m.loft([((0, -0.13, 1.27), 0.05, 0.055), ((0, -0.175, 1.31), 0.062, 0.075), ((0, -0.16, 1.39), 0.098, 0.115), ((0, -0.15, 1.48), 0.112, 0.125), ((0, -0.135, 1.56), 0.085, 0.10), ((0, -0.12, 1.60), 0.02, 0.03)], 8, KUZE, 1)
    for s in (-1, 1):
        m.kon((s * 0.095, -0.13, 1.45), (s * 0.235, -0.07, 1.55), 0.038, 0.0, 4, KUZE, 1)
        m.kon((s * 0.048, -0.245, 1.455), (s * 0.055, -0.292, 1.45), 0.034, 0.014, 5, (1.0, 0.62, 0.10), 1, 1)
        m.kon((s * 0.022, -0.235, 1.335), (s * 0.03, -0.27, 1.375), 0.010, 0.0, 3, KOST, 1)
    m.kon((0, -0.255, 1.43), (0, -0.315, 1.385), 0.024, 0.006, 4, KUZE, 1)
    m.loft([((0, -0.10, 1.50), 0.118, 0.125), ((0, -0.085, 1.60), 0.075, 0.085), ((0, 0.02, 1.68), 0.0, 0.0)], 6, SATY, 1, dno=False, vrch=False)
    # ruce: náramenice s trnem, předloktí s chráničem
    for s, c in ((-1, 2), (1, 3)):
        rameno, loket, dlan = V((s * 0.25, -0.07, 1.19)), V((s * 0.36, -0.03, 0.97)), V((s * 0.36, -0.24, 0.86))
        m.kon(rameno, loket, 0.066, 0.05, 5, SATY, c)
        m.kon(loket, dlan, 0.062, 0.042, 5, PLAT, c)
        m.kon(dlan, dlan + (dlan - loket).normalized() * 0.09, 0.045, 0.035, 5, KUZE, c)
        m.loft([((s * 0.27, -0.07, 1.13), 0.125, 0.12), ((s * 0.27, -0.07, 1.21), 0.115, 0.11), ((s * 0.24, -0.07, 1.28), 0.05, 0.05)], 6, HRANA, c)
        m.kon((s * 0.33, -0.07, 1.22), (s * 0.45, -0.05, 1.31), 0.035, 0.0, 4, PLAT, c)
    # zubatý meč v pravé ruce, vztyčený dopředu
    ruka, sm = V((-0.36, -0.29, 0.84)), V((-0.10, -0.52, 0.85)).normalized()
    kol = V((0, 0.85, 0.52)).normalized()
    m.kon(ruka - sm * 0.12, ruka + sm * 0.10, 0.018, 0.018, 4, KOZE, 2)
    m.kon(ruka + sm * 0.10 - kol * 0.09, ruka + sm * 0.10 + kol * 0.09, 0.02, 0.02, 4, ZELEZO, 2)
    obrys = [(0.10, -0.035), (0.10, 0.035), (0.34, 0.055), (0.36, 0.095), (0.44, 0.05), (0.62, 0.06), (0.65, 0.10), (0.74, 0.045), (0.98, 0.0), (0.70, -0.045), (0.40, -0.03)]
    m.deska([ruka + sm * a + kol * b for a, b in obrys], 0.012, OCEL, 2, (1, 0, 0))
    # štít jako netopýří křídlo na levé ruce
    st = V((0.40, -0.35, 0.90))
    obrys = [(0.02, 0.36), (0.14, 0.17), (0.34, 0.27), (0.24, 0.02), (0.30, -0.18), (0.12, -0.14), (-0.02, -0.40), (-0.10, -0.12), (-0.27, -0.10), (-0.20, 0.08), (-0.24, 0.28), (-0.08, 0.15)]
    m.deska([st + V((a, 0.10 * abs(a) - 0.03, b)) for a, b in obrys], 0.02, HRANA, 3, (0.15, -1, 0), 0.06)
    # nohy: stehno, plátový chránič s trnem, bosé chodidlo
    for s, a, b in ((-1, 4, 6), (1, 5, 7)):
        kyc, kol_, kot = V((s * 0.11, 0, 0.75)), V((s * 0.13, -0.05, 0.42)), V((s * 0.135, 0.02, 0.09))
        m.kon(kyc, kol_, 0.095, 0.062, 5, KUZE, a)
        m.kon(kol_ + V((0, 0, 0.04)), kot, 0.078, 0.05, 6, PLAT, b, bricho=1.15)
        m.kon(kol_ + V((0, -0.05, 0.03)), kol_ + V((0, -0.17, 0.09)), 0.045, 0.0, 4, HRANA, b)
        m.loft([((s * 0.14, -0.05, 0.0), 0.055, 0.125), ((s * 0.137, -0.03, 0.06), 0.05, 0.09), ((s * 0.135, 0.02, 0.10), 0.04, 0.045)], 6, KUZE, b, dno=False)
    return m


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


def main():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    sk, s = skret(), Sit()
    na = lambda r, u: (math.cos(u) * r, math.sin(u) * r, 0)
    kruhy, svetla, brany = [], [], []  # překážky (x, z, poloměr), ohně (x, y, z), brány (x, z) – osy hry
    s.pridej(stena())
    for i in range(4):
        u = math.pi / 2 * i
        s.pridej(brana(), u - math.pi / 2, na(R_SIN - 0.3, u))
        brany.append(na(R_SIN - 0.6, u))
        for q in (-1, 1):
            p = na(17.6, u + q * 0.23)
            s.pridej(ohniste(), nah.uniform(0, 6), p)
            svetla.append(p)
            kruhy.append((*p[:2], 0.6))
    for i in range(8):
        p = na(13.6, math.pi / 4 * (i + 0.5))
        s.pridej(sloup(3.6, True) if i in (2, 5) else sloup(), nah.uniform(0, 1), p)
        kruhy.append((*p[:2], 1.25))
    for i in range(16):
        u = math.pi / 8 * (i + 0.5) + nah.uniform(-0.1, 0.1)
        v = nah.uniform(0.45, 1.15)
        p = na(nah.uniform(17.6, 19.2), u)
        s.pridej(kamen(v, i), nah.uniform(0, 6), p)
        kruhy.append((*p[:2], v))
    for i, u in enumerate((0.55, 2.2, 3.7, 5.35, 1.15)):
        s.pridej(kosti(i), nah.uniform(0, 6), na(16.2, u))
    hra2 = lambda p: [round(p[0], 3), round(-p[1], 3)]
    ven = {'polomer': R_SIN, 'skret': sk.data(True), 'klouby': [[x, z, -y] for x, y, z in KLOUBY], 'sin': s.data(),
           'kruhy': [[*hra2(k), round(k[2], 2)] for k in kruhy], 'ohne': [hra2(p) for p in svetla], 'brany': [hra2(p) for p in brany]}
    (KOREN / 'modely').mkdir(exist_ok=True)
    (KOREN / 'modely' / 'sin.json').write_text(json.dumps(ven, separators=(',', ':')), encoding='utf-8')
    sk.objekt('Skret')
    s.objekt('Sin')
    bpy.ops.wm.save_as_mainfile(filepath=str(TADY / 'sin.blend'), compress=True)
    print('SIN skret', len(sk.t), 'sin', len(s.t), 'trojuhelniku')


main()
