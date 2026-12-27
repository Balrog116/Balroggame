"""Hra 2 – jeskynní troll, boss na konci Síní Morie. Předloha: jeskynní troll z filmového Pána prstenů.

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/sin/troll.py
Uloží modely/troll.json (čte js/sin.js, funkce hladka), troll_barva.webp a troll_normala.webp (barva se stíny a vrásky přenesené
z podrobného těla) a troll_kuze.webp (jemné zrno kůže, opakuje se).
Tělo jsou koule a válce slité do hladké podrobné sítě (voxely), do které se vymačkají vrásky; hra kreslí její zjednodušenou podobu.
Měřítko skřeta (výška asi 1,6), ve hře se zvětší. Čelem k -Y. Pohyby: TROLL v js/nepratele.js.
Každý bod: část d jako ve skreti.py (sudé = pravá strana, x < 0) a váha w, jak moc ho ohýbá poslední kloub (krk, loket, koleno).
"""
import base64
import importlib.util
import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree

TADY = Path(__file__).resolve().parent
KOREN = TADY.parent.parent
sp = importlib.util.spec_from_file_location('sin_zaklad', TADY / 'sin.py')
z = importlib.util.module_from_spec(sp)
sp.loader.exec_module(z)
random.seed(7)
TEX = 1024
KUZE, ZADA, BRICHO, TLAPY = V((0.050, 0.061, 0.068)), V((0.020, 0.026, 0.032)), V((0.125, 0.112, 0.085)), V((0.082, 0.078, 0.067))
TLAMA, DASEN, JAZYK, ZUB, NEHET = V((0.050, 0.007, 0.007)), (0.048, 0.016, 0.014), (0.110, 0.030, 0.028), (0.140, 0.104, 0.055), (0.105, 0.080, 0.052)
ZELEZO, OCEL, KAMEN, KUZEDLO, HADR, DREVO = (0.052, 0.040, 0.033), (0.075, 0.058, 0.048), (0.060, 0.061, 0.064), (0.036, 0.022, 0.015), (0.034, 0.027, 0.021), (0.048, 0.035, 0.025)
# kyčle, krk, ramena, stehna, kolena, lokty (P, L)
KLOUBY = [(0, 0.02, 0.62), (0, -0.20, 1.32), (-0.42, -0.06, 1.25), (0.42, -0.06, 1.25), (-0.20, 0.03, 0.58), (0.20, 0.03, 0.58), (-0.25, -0.05, 0.33), (0.25, -0.05, 0.33), (-0.63, -0.03, 0.88), (0.63, -0.03, 0.88)]
hl = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
sum3 = lambda p, x, y, q, o=0.0: noise.noise(V((p.x * x + o, p.y * y + o * 1.7, p.z * q - o)))
ryha = lambda v, s: math.exp(-(v / s) ** 2)  # úzká rýha tam, kde je v kolem nuly


def bunka(p, f):
    """0 ve spáře mezi šupinami, 1 uprostřed."""
    d = noise.voronoi(p * f)[0]
    return 1 - math.exp(-(((d[1] - d[0]) / 0.22) ** 1.5))


class Telo:
    """Hmota z koulí a zúžených válců. sit() z ní udělá podrobnou síť s vráskami a její zjednodušenou podobu pro hru."""

    def __init__(self):
        self.bm = bmesh.new()

    def koule(self, s, r, toc=(0, 0, 0)):
        m = Matrix.Translation(V(s)) @ (Matrix.Rotation(toc[2], 4, 'Z') @ Matrix.Rotation(toc[1], 4, 'Y') @ Matrix.Rotation(toc[0], 4, 'X')) @ Matrix.Diagonal((*(r if isinstance(r, tuple) else (r, r, r)), 1))
        bmesh.ops.create_icosphere(self.bm, subdivisions=3, radius=1, matrix=m)

    def kost(self, *body):
        """Řada (bod, poloměr): koule spojené válci."""
        for (a, r), (b, q) in zip(body, body[1:]):
            a, b = V(a), V(b)
            n = max(2, int((b - a).length / 0.022))
            for i in range(n + 1):
                self.koule(a.lerp(b, i / n), r + (q - r) * i / n)

    def sit(self, voxel, hladit, trojuh, vraska, barva, dulky=(), chran=None):
        me = bpy.data.meshes.new('t')
        self.bm.to_mesh(me)
        o = bpy.data.objects.new('podrobna', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new('v', 'REMESH')
        m.mode, m.voxel_size = 'VOXEL', voxel
        m = o.modifiers.new('h', 'SMOOTH')
        m.factor, m.iterations = 0.5, hladit
        bpy.ops.object.modifier_apply(modifier='v')
        bpy.ops.object.modifier_apply(modifier='h')
        me = o.data
        # důlky (oči, nozdry, tlama): body uvnitř elipsoidu se zatlačí dozadu na jeho stěnu
        X = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', X)
        X = X.reshape(-1, 3)
        for c, r in dulky:
            q = 1 - ((X[:, 0] - c[0]) / r[0]) ** 2 - ((X[:, 2] - c[2]) / r[2]) ** 2
            hl_ = r[1] * np.sqrt(np.maximum(q, 0))
            w = X[:, 1] - c[1]
            kam = (q > 0) & (w > -0.16) & (w < hl_)
            X[kam, 1] = c[1] + hl_[kam]
        me.vertices.foreach_set('co', X.ravel())
        m = o.modifiers.new('h', 'SMOOTH')
        m.factor, m.iterations = 0.5, 4
        bpy.ops.object.modifier_apply(modifier='h')
        me = o.data
        # zjednodušená síť pro hru: tvar bez vrásek
        nizka = o.copy()
        nizka.data = me.copy()
        nizka.name = 'nizka'
        bpy.context.scene.collection.objects.link(nizka)
        g = nizka.vertex_groups.new(name='g')
        vahy = {}
        for v in nizka.data.vertices:
            vahy.setdefault(round(1 - 0.93 * (chran(v.co) if chran else 0), 2), []).append(v.index)
        for w, i in vahy.items():
            g.add(i, w, 'REPLACE')
        bpy.context.view_layer.objects.active = nizka
        m = nizka.modifiers.new('d', 'DECIMATE')
        m.ratio, m.vertex_group, m.vertex_group_factor = min(1, trojuh / sum(len(p.vertices) - 2 for p in me.polygons)), 'g', 2
        bpy.ops.object.modifier_apply(modifier='d')
        nizka.data.polygons.foreach_set('use_smooth', [True] * len(nizka.data.polygons))
        # vrásky a barva podrobné sítě
        att = me.color_attributes.new('barva', 'FLOAT_COLOR', 'POINT')
        nor = [v.normal.copy() for v in me.vertices]
        for v, n in zip(me.vertices, nor):
            p = v.co.copy()
            h, spina = vraska(p, n)  # posun v metrech, tma ve spáře 0–1
            v.co = p + n * h
            c = barva(p, n) * (1 - 0.62 * min(1, max(0, spina)))
            att.data[v.index].color = (*c, 1)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        return o, nizka


# ---------------------------------------------------------------- výstup: P, N, barva, síla textury, část, váha, místo v textuře
P, N, B, A, D, W, U, T = [], [], [], [], [], [], [], []
TELA = []  # (podrobná, zjednodušená, část, váha, co je hlava)


def pridej(sit, barva, cast, vaha=lambda p: 1.0, vzor=0.8):
    od = len(P)
    for p, n in zip(sit[0], sit[1]):
        P.append(p), N.append(n), B.append(V(barva)), A.append(vzor), D.append(cast), W.append(vaha(p)), U.append((0, 0))
    T.extend(tuple(od + i for i in t) for t in sit[2])


def vystroj(m, uhel=50):
    """Díly ze Sit: body k sobě, hladké normály do daného úhlu; barvu a část má každý trojúhelník."""
    sk = {}
    for t, b, d in zip(m.t, m.b, m.d):
        sk.setdefault((tuple(b), d), []).append(t)
    for (b, d), ts in sk.items():
        bm = bmesh.new()
        for t in ts:
            bm.faces.new([bm.verts.new(p) for p in t])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
        bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(uhel)])
        bm.normal_update()
        bm.verts.index_update()
        pridej(([v.co.copy() for v in bm.verts], [v.normal.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]), b[:3], d, vzor={ZUB: 0.12, OCI[0]: 0.0, OCI[1]: 0.0, OCI[2]: 0.0, DASEN: 0.2, JAZYK: 0.3}.get(tuple(b[:3]), 0.6))
        bm.free()


OCI = ((0.130, 0.078, 0.050), (0.300, 0.220, 0.075), (0.004, 0.003, 0.003))  # bělmo, duhovka, zornička

class Hladka(z.Sit):
    def ploska(self, a, b, c, barva, cast=0, sviti=0, rozptyl=0):
        super().ploska(V(a), V(b), V(c), barva, cast, sviti, 0)

    def trn(self, a, b, r, barva, cast=0, ohyb=(0, 0, 0), n=8):
        """Zahnutý trn, zub nebo dráp: tlustý u kořene, ostrá špička."""
        a, b, o = V(a), V(b), V(ohyb)
        B_ = lambda t: a.lerp(b, t) + o * (4 * t * (1 - t))
        body = [(0, 1), (0.25, 0.86), (0.5, 0.64), (0.75, 0.37), (1, 0.03)]
        kr = []
        for t, k in body:
            d = (B_(min(1, t + 0.05)) - B_(max(0, t - 0.05))).normalized()
            u = d.cross(V((0.3, 0.9, 0.2))).normalized()
            w = d.cross(u)
            kr.append([B_(t) + (u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n)) * r * k for i in range(n)])
        for x, y in zip(kr, kr[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.ploska(x[i], x[j], y[j], barva, cast)
                self.ploska(x[i], y[j], y[i], barva, cast)


def krouzky(m, a, b, n, pruhyb, cast=0, r=0.026, tl=0.0075):
    """Řetěz ze skutečných oválných článků."""
    a, b = V(a), V(b)
    B_ = lambda x: a.lerp(b, x) - V((0, 0, pruhyb * 4 * x * (1 - x)))
    for i in range(n):
        st, os = B_((i + 0.5) / n), (B_((i + 1) / n) - B_(i / n))
        dl = os.length * 0.72
        os.normalize()
        u = os.cross(V((0.2, 1, 0.1))).normalized()
        if i % 2:
            u = os.cross(u).normalized()
        w = os.cross(u)
        body = [st + os * math.cos(f) * dl + u * math.sin(f) * r * 0.62 for f in (2 * math.pi * j / 7 for j in range(7))]
        for j in range(7):
            p, q = body[j], body[(j + 1) % 7]
            for h, g in ((w, u), (-w, -u)):
                m.ploska(p + h * tl, q + h * tl, q + (q - st).normalized() * tl, OCEL, cast)
                m.ploska(p + h * tl, q + (q - st).normalized() * tl, p + (p - st).normalized() * tl, OCEL, cast)
                m.ploska(q + h * tl, p + h * tl, p - (p - st).normalized() * tl, OCEL, cast)
                m.ploska(q + h * tl, p - (p - st).normalized() * tl, q - (q - st).normalized() * tl, OCEL, cast)


# ---------------------------------------------------------------- trup s hlavou
t = Telo()
k = t.koule
k((0, 0.03, 0.62), (0.27, 0.22, 0.16)), k((0, -0.07, 0.77), (0.325, 0.285, 0.23)), k((0, -0.15, 0.70), (0.25, 0.215, 0.15))  # pánev a visící břicho
k((0, 0.0, 1.00), (0.36, 0.275, 0.24)), k((0, -0.01, 1.19), (0.42, 0.265, 0.20))
k((0, 0.14, 1.30), (0.36, 0.235, 0.25)), k((0, 0.07, 1.43), (0.29, 0.21, 0.15))  # mohutný hrb
for s in (-1, 1):
    k((s * 0.185, -0.175, 1.130), (0.195, 0.105, 0.125), (0.30, s * 0.20, 0))  # svislá prsa
    k((s * 0.28, 0.03, 1.36), (0.20, 0.17, 0.13), (0, s * 0.45, 0))
    k((s * 0.27, 0.12, 1.06), (0.14, 0.14, 0.24))
    k((s * 0.25, -0.04, 0.80), (0.12, 0.19, 0.13)), k((s * 0.13, -0.19, 0.91), (0.16, 0.11, 0.13))
    k((s * 0.11, 0.16, 0.64), (0.15, 0.12, 0.14))
t.kost(((0, -0.06, 1.33), 0.205), ((0, -0.30, 1.36), 0.170))  # krk skoro není
k((0, -0.31, 1.215), (0.150, 0.130, 0.095))  # lalok pod bradou
# hlava: velká holá kulatá lebka, plochý široký čenich, tlama dokořán, těžká brada
k((0, -0.420, 1.445), (0.163, 0.180, 0.158)), k((0, -0.400, 1.360), (0.168, 0.165, 0.130))
k((0, -0.520, 1.385), (0.120, 0.090, 0.066)), k((0, -0.560, 1.435), (0.046, 0.058, 0.056)), k((0, -0.592, 1.405), (0.050, 0.034, 0.026))
for s in (-1, 1):
    k((s * 0.070, -0.560, 1.487), (0.076, 0.050, 0.025), (0, s * -0.34, s * 0.42)), k((s * 0.060, -0.530, 1.510), (0.070, 0.050, 0.030), (0, s * -0.2, s * 0.35))  # nízké obočí
    k((s * 0.128, -0.460, 1.380), (0.050, 0.100, 0.075)), k((s * 0.090, -0.548, 1.420), (0.048, 0.040, 0.020), (0, s * 0.15, s * 0.45))  # líce, váček pod okem
    k((s * 0.030, -0.596, 1.410), (0.024, 0.026, 0.026))
    t.kost(((s * 0.140, -0.400, 1.36), 0.052), ((s * 0.140, -0.455, 1.245), 0.054), ((s * 0.098, -0.560, 1.170), 0.050), ((0, -0.605, 1.158), 0.054))  # spodní čelist
    t.kost(((s * 0.124, -0.500, 1.225), 0.019), ((s * 0.090, -0.595, 1.194), 0.020), ((0, -0.640, 1.186), 0.021))  # spodní pysk
    t.kost(((s * 0.124, -0.500, 1.305), 0.020), ((s * 0.078, -0.588, 1.346), 0.021), ((0, -0.614, 1.348), 0.021))  # horní pysk
    k((s * 0.168, -0.375, 1.440), (0.016, 0.034, 0.038), (0.3, 0, s * 0.35))  # ucho
k((0, -0.480, 1.150), (0.120, 0.130, 0.055))
OKO = [V((s * 0.076, -0.566, 1.451)) for s in (-1, 1)]
TL = ((0, -0.560, 1.264), (0.108, 0.150, 0.070))
hlava = lambda p: hl(-0.20, -0.36, p.y) * hl(1.08, 1.16, p.z)
dulky = [TL] + [q for s in (-1, 1) for q in (((s * 0.076, -0.566, 1.451), (0.030, 0.034, 0.0165)), ((s * 0.021, -0.630, 1.410), (0.0090, 0.036, 0.016)))]
v_tlame = lambda p: V(((p.x - TL[0][0]) / TL[1][0], (p.y - TL[0][1]) / TL[1][1], (p.z - TL[0][2]) / TL[1][2])).length


def na_zadech(p, n):
    return hl(-0.16, 0.10, p.y + 0.12 * n.y + 0.10 * abs(p.x)) * hl(0.40, 0.62, p.z)


def vraska_kuze(p, supiny, pricne, osa=lambda p: p.z):
    """Společná sloní kůže: boule, šupiny (supiny 0–1) a příčné rýhy (pricne 0–1)."""
    a, b = bunka(p + V((sum3(p, 9, 9, 9), sum3(p, 9, 9, 9, 5), 0)) * 0.02, 15), bunka(p, 38)
    u = osa(p) + 0.018 * sum3(p, 6, 6, 6, 3)
    r = ryha(noise.noise(V((p.x * 3.5, p.y * 3.5, u * 24))), 0.10) * hl(-0.25, 0.2, sum3(p, 5, 5, 8, 9))
    h = 0.005 * sum3(p, 8, 8, 8) + 0.0075 * supiny * (a - 0.5) + (0.0012 + 0.0016 * supiny) * (b - 0.6) - 0.0100 * pricne * r
    return h, 0.85 * supiny * (1 - a) + (0.25 + 0.3 * supiny) * (1 - b) + 0.75 * pricne * r


def vraska_trup(p, n):
    f = hlava(p)
    zad = na_zadech(p, n)
    h, c = vraska_kuze(p, 0.25 + 0.75 * zad, (1 - f) * (0.35 + 0.65 * hl(1.15, 0.95, p.z)))
    if f > 0.01:
        h, c = h * (1 - 0.55 * f), c * (1 - 0.35 * f)
        su = 1.4 * sum3(p, 14, 14, 14, 2)
        # vějíře vrásek kolem očí, na čele, nad pyskem a kolem tlamy
        for o in OKO:
            d = (p - o).length
            r = ryha(math.sin(d * 330 + su * 2.2), 0.42) * hl(0.026, 0.036, d) * hl(0.105, 0.05, d) * f
            h, c = h - 0.0042 * r, c + 0.75 * r
        r = ryha(math.sin(p.z * 190 + 26 * abs(p.x) + su * 2.6), 0.36) * hl(1.485, 1.515, p.z) * hl(1.60, 1.54, p.z) * hl(-0.38, -0.47, p.y) * hl(-0.35, 0.1, sum3(p, 7, 7, 12, 4))
        h, c = h - 0.0040 * r, c + 0.65 * r
        q = v_tlame(p)
        uh = math.atan2(p.x, p.z - TL[0][2])
        r = ryha(math.sin(uh * 17 + su * 1.5), 0.40) * hl(1.10, 1.22, q) * hl(1.75, 1.40, q) * hl(-0.44, -0.52, p.y) * hl(1.41, 1.37, p.z)
        h, c = h - 0.0046 * r, c + 0.7 * r
        r = ryha(q - 1.62 - 0.10 * su, 0.07) * hl(0.045, 0.08, abs(p.x)) * hl(-0.38, -0.46, p.y)  # hluboká rýha od nosu k bradě
        h, c = h - 0.0085 * r, c + 0.8 * r
        r = ryha(math.sin(p.z * 230 + su * 2), 0.45) * hl(0.034, 0.012, abs(p.x)) * hl(1.42, 1.45, p.z) * hl(1.50, 1.47, p.z) * hl(-0.5, -0.56, p.y)  # nakrčený nos
        h, c = h - 0.0045 * r, c + 0.6 * r
        uvnitr = hl(1.06, 0.98, q) * hl(-0.40, -0.46, -p.y - 0.92 + 0.92)
        h *= 1 - 0.7 * uvnitr
    pup = (p - V((0, -0.352, 0.755))).length  # pupík
    r = hl(0.030, 0.008, pup)
    h, c = h - 0.016 * r, c + 0.8 * r
    r = ryha(p.x + 0.006 * sum3(p, 8, 8, 8), 0.010) * hl(0.84, 0.92, p.z) * hl(1.20, 1.12, p.z) * hl(-0.1, -0.2, p.y)  # středem hrudi
    return h - 0.008 * r, c + 0.5 * r


def skvrny(p):
    return 1 + 0.50 * (sum3(p, 5, 5, 5) * 0.55 + sum3(p, 13, 13, 13, 1) * 0.45 + sum3(p, 34, 34, 34, 2) * 0.35)


def barva_tela(p, n):
    bri = hl(0.05, 0.60, -n.y + 0.25 * sum3(p, 5, 5, 5, 8)) * hl(0.02, -0.16, p.y) * hl(1.36, 1.16, p.z) * hl(0.44, 0.26, abs(p.x))
    c = KUZE.lerp(ZADA, 0.92 * na_zadech(p, n)).lerp(BRICHO, 0.92 * bri)
    f = hlava(p)
    if f > 0.01:
        tv = ZADA.lerp(KUZE, 0.35 + 0.45 * hl(1.56, 1.40, p.z))
        tv = tv.lerp(BRICHO, 0.65 * hl(1.30, 1.17, p.z + 0.03 * sum3(p, 9, 9, 9)) * hl(-0.30, -0.42, p.y))
        q = v_tlame(p)
        tv = tv.lerp(V((0.070, 0.048, 0.043)), 0.60 * hl(1.42, 1.12, q) * hl(-0.46, -0.53, p.y))  # pysky
        for o in OKO:
            tv = tv.lerp(V((0.020, 0.013, 0.012)), 0.92 * hl(0.058, 0.026, (p - o).length))
        for s in (-1, 1):
            tv = tv.lerp(V((0.008, 0.005, 0.005)), hl(0.022, 0.012, (p - V((s * 0.021, -0.606, 1.410))).length))
        tv = tv.lerp(TLAMA, hl(1.10, 0.97, q))
        c = c.lerp(tv, f)
    return c * skvrny(p)


TELA.append((*t.sit(0.0046, 34, 9400, vraska_trup, barva_tela, dulky, hlava), 1, lambda p: hl(-0.16, -0.36, p.y) * hl(1.10, 1.22, p.z + 0.5 * max(0, -0.36 - p.y)), hlava))

# ---------------------------------------------------------------- ruce a nohy
NEHTY = []
for s, c in ((-1, 8), (1, 9)):
    t = Telo()
    k = t.koule
    ram, lok, dl = V((s * 0.42, -0.06, 1.25)), V((s * 0.63, -0.03, 0.88)), V((s * 0.62, -0.27, 0.56))
    k((s * 0.435, -0.05, 1.25), (0.195, 0.195, 0.180)), k((s * 0.49, -0.05, 1.16), (0.140, 0.165, 0.17), (0, s * -0.4, 0))
    t.kost((ram, 0.150), (ram.lerp(lok, 0.5), 0.135), (lok, 0.110))
    a = ram.lerp(lok, 0.6)
    k(a + V((0, -0.070, 0)), (0.085, 0.075, 0.130), (0, s * -0.5, 0)), k(a + V((s * 0.01, 0.070, 0.02)), (0.085, 0.080, 0.140), (0, s * -0.5, 0))
    t.kost((lok, 0.112), (lok.lerp(dl, 0.32), 0.146), (lok.lerp(dl, 0.68), 0.124), (dl, 0.098))
    k(lok.lerp(dl, 0.28) + V((s * 0.05, -0.02, 0.02)), (0.080, 0.115, 0.105)), k(lok + V((0, 0.085, 0.0)), 0.060)
    r = dl + (dl - lok).normalized() * 0.075
    k(r, (0.122, 0.092, 0.100))
    if s > 0:  # volná ruka: tři tlusté prsty a palec
        for i, x in enumerate((-0.080, 0.004, 0.088)):
            q = r + V((x, -0.040, -0.045)), r + V((x * 1.25, -0.118, -0.115)), r + V((x * 1.35, -0.118, -0.220))
            t.kost((q[0], 0.054), (q[1], 0.049), (q[2], 0.041))
            k(q[1], 0.055)
            NEHTY.append((q[2] + V((0, -0.034, -0.012)), V((x * 0.1, -0.012, -0.050)), 0.026, 9))
        q = r + V((-0.095, -0.01, 0.0)), r + V((-0.165, -0.085, -0.050)), r + V((-0.160, -0.145, -0.120))
        t.kost((q[0], 0.056), (q[1], 0.050), (q[2], 0.041))
        NEHTY.append((q[2] + V((-0.012, -0.032, -0.012)), V((0.004, -0.020, -0.044)), 0.026, 9))
    else:  # pravá svírá palcát
        ruka, kam = V((-0.62, -0.33, 0.49)), V((-0.12, -0.92, 0.30)).normalized()
        u = kam.cross(V((1, 0, 0))).normalized()
        w = kam.cross(u)
        for i in range(3):
            st = ruka + kam * (-0.082 + 0.080 * i)
            t.kost(*((st + (w * math.cos(f) - u * math.sin(f)) * 0.082, 0.046) for f in (0.3, 1.1, 1.9, 2.7, 3.5)))
        t.kost((ruka - w * 0.02 + u * 0.08, 0.050), (ruka + kam * 0.06 - w * 0.095, 0.044), (ruka + kam * 0.12 - w * 0.07 - u * 0.05, 0.038))
    os = (dl - lok).normalized()
    podel = lambda p, l=lok, o=os, m=(lok - ram).normalized(): (p - l).dot(m if (p - l).dot(o) < 0 else o)
    dlan = lambda p, d=dl: hl(0.20, 0.06, (p - d).length) if p.z < d.z + 0.02 else 0.0
    vr = lambda p, n, s=s: vraska_kuze(p, 0.30 + 0.70 * hl(-0.4, 0.5, 0.8 * n.y + 0.5 * n.x * s) * hl(0.55, 0.75, p.z), 0.75, podel)
    ba = lambda p, n, s=s: KUZE.lerp(ZADA, 0.85 * hl(0.80, 1.25, p.z) * hl(-0.7, 0.2, 0.8 * n.y + 0.5 * n.x * s)).lerp(BRICHO, 0.42 * hl(0.3, 1.0, -n.y - 0.6 * n.x * s) * hl(1.22, 1.05, p.z)).lerp(TLAPY, 0.75 * hl(0.62, 0.45, p.z)) * skvrny(p)
    TELA.append((*t.sit(0.0052, 16, 2800, vr, ba, (), dlan), c, lambda p, l=lok, o=(os + (lok - ram).normalized()).normalized(): hl(-0.10, 0.10, (p - l).dot(o)), None))
for s, c in ((-1, 6), (1, 7)):
    t = Telo()
    k = t.koule
    kyc, kol, kot = V((s * 0.20, 0.03, 0.60)), V((s * 0.25, -0.05, 0.33)), V((s * 0.25, 0.02, 0.10))
    t.kost((kyc, 0.180), (kyc.lerp(kol, 0.5), 0.172), (kol, 0.142), (kol.lerp(kot, 0.5), 0.140), (kot, 0.118))
    k((s * 0.24, -0.08, 0.47), (0.12, 0.11, 0.13)), k((s * 0.25, 0.06, 0.24), (0.10, 0.085, 0.11)), k((s * 0.25, -0.145, 0.335), (0.085, 0.050, 0.065))
    k((s * 0.255, -0.05, 0.060), (0.145, 0.180, 0.070)), k((s * 0.25, 0.07, 0.055), (0.110, 0.090, 0.062))
    for q in (-1, 0, 1):
        k((s * 0.255 + q * 0.092, -0.215 - 0.018 * (q == 0), 0.050), (0.054, 0.070, 0.052))
        NEHTY.append((V((s * 0.255 + q * 0.094, -0.268 - 0.018 * (q == 0), 0.052)), V((q * 0.004, -0.030, -0.024)), 0.034, c))
    vr = lambda p, n: vraska_kuze(p, 0.35 + 0.65 * hl(0.10, 0.25, p.z), 0.9 * hl(0.06, 0.12, p.z))
    ba = lambda p, n: KUZE.lerp(ZADA, 0.6 * hl(-0.2, 0.8, n.y)).lerp(BRICHO, 0.30 * hl(0.3, 0.9, -n.y)).lerp(TLAPY, 0.75 * hl(0.17, 0.05, p.z)) * skvrny(p)
    TELA.append((*t.sit(0.0052, 16, 1700, vr, ba, (), lambda p: hl(0.12, 0.05, p.z)), c, lambda p: hl(0.43, 0.24, p.z), None))

# ---------------------------------------------------------------- oči, zuby, nehty, obojek, zástěra, palcát
m = Hladka()


def koule(m, st, r, barva, cast, n=10, od=-1.5, do=1.5, osa=(0, -1, 0)):
    st, osa = V(st), V(osa).normalized()
    m.loft([(st + osa * r * math.sin(f), max(0.0004, r * math.cos(f)), max(0.0004, r * math.cos(f))) for f in (od + (do - od) * i / 6 for i in range(7))], n, barva, cast, osa=osa)


def zub(m, a, smer, sir, tl, cast=1):
    """Tupý, trochu obroušený zub."""
    a, smer = V(a), V(smer)
    m.loft([(a - smer * 0.3, sir * 0.80, tl * 0.9), (a + smer * 0.35, sir, tl), (a + smer * 0.80, sir * 0.86, tl * 0.85), (a + smer, sir * 0.45, tl * 0.45)], 9, ZUB, cast, osa=smer.normalized())


for s, o in zip((-1, 1), OKO):
    st, dopr = o + V((0, 0.022, 0.001)), V((s * 0.12, -1, -0.12)).normalized()
    koule(m, st, 0.0200, OCI[0], 1, 12)
    koule(m, st + dopr * 0.0080, 0.0130, OCI[1], 1, 12, 0.1, 1.5, dopr)
    koule(m, st + dopr * 0.0160, 0.0062, OCI[2], 1, 8, 0.1, 1.5, dopr)
oblouk = lambda f, rx, ry: (math.sin(f) * rx, -0.505 - math.cos(f) * ry)
for dole in (0, 1):
    dasen = [(V((*oblouk(f, 0.100, 0.082 + 0.016 * dole), (1.200 if dole else 1.337) + (0.012 if dole else -0.010) * abs(math.sin(f)) ** 2)), 0.013) for f in (-1.35 + 2.7 * i / 12 for i in range(13))]
    for (a, r), (b, q) in zip(dasen, dasen[1:]):
        a, b = a - (b - a) * 0.15, b + (b - a) * 0.15
        m.loft([(a, r, r), (b, q, q)], 7, DASEN, 1, osa=(b - a).normalized())
    for i in range(11 if dole else 12):
        f = -1.20 + 2.40 * i / (10 if dole else 11)
        x, y = oblouk(f, 0.101, 0.092 + 0.016 * dole)
        kel = dole and i in (2, 8)
        v = (0.038 if kel else random.uniform(0.014, 0.025)) * (1 if dole else -1)
        zub(m, (x, y, (1.216 if dole else 1.320) + (0.012 if dole else -0.010) * abs(math.sin(f)) ** 2), (random.uniform(-0.006, 0.006), random.uniform(-0.003, 0.006), v), 0.0125 if kel else random.uniform(0.0100, 0.0125), 0.0090)
m.loft([((0, -0.43, 1.205), 0.040, 0.014), ((0, -0.48, 1.222), 0.054, 0.018), ((0, -0.53, 1.230), 0.050, 0.016), ((0, -0.565, 1.226), 0.034, 0.012), ((0, -0.578, 1.222), 0.010, 0.005)], 12, JAZYK, 1, osa=(0, -1, 0))
for a, sm, r, c in NEHTY:  # tupé ploché nehty
    m.loft([(a - sm * 0.5, r * 0.80, r * 0.42), (a, r, r * 0.52), (a + sm * 0.6, r * 0.88, r * 0.40), (a + sm, r * 0.50, r * 0.18)], 9, NEHET, c, osa=sm.normalized())
# železný obojek s krátkými hroty a utržený řetěz
OBS, OBO = V((0, -0.262, 1.300)), V((0, -0.93, -0.36)).normalized()
OBR = [(-0.020, 0.98), (-0.018, 1.03), (0.018, 1.03), (0.020, 0.98)]
m.loft([(OBS + OBO * a, 0.226 * r, 0.240 * r) for a, r in OBR], 30, ZELEZO, 1, dno=False, vrch=False, osa=OBO)
OBZ = OBO.cross(V((1, 0, 0))).normalized()
for i in range(11):
    f = 2 * math.pi * (i + 0.5) / 11
    sm = V((1, 0, 0)) * math.cos(f) + OBZ * math.sin(f)
    a = OBS + V((1, 0, 0)) * math.cos(f) * 0.228 + OBZ * math.sin(f) * 0.243
    m.trn(a, a + sm * 0.050 + OBO * 0.012, 0.011, OCEL, 1, n=6)
krouzky(m, (0, -0.375, 1.085), (0.045, -0.405, 0.800), 6, -0.004, 0, 0.044, 0.013)
# provaz přes boky a roztrhaná zástěra jen vpředu a vzadu
m.loft([((0, 0.02, 0.555), 0.286, 0.246), ((0, 0.02, 0.562), 0.300, 0.260), ((0, 0.02, 0.590), 0.302, 0.262), ((0, 0.02, 0.598), 0.288, 0.248)], 28, KUZEDLO)
SL, RA = 40, 5
delky = [0.05 + 0.23 * hl(0.45, 0.85, abs(math.sin(2 * math.pi * i / SL))) + 0.10 * random.random() * hl(0.4, 0.8, abs(math.sin(2 * math.pi * i / SL))) for i in range(SL)]


def suknice(i, j):
    f, h = 2 * math.pi * i / SL, j / RA
    r = 0.300 + 0.060 * h + 0.014 * h * math.sin(i * 1.9) + 0.012 * h * math.sin(i * 0.8 + 1)
    return V((math.cos(f) * r, 0.02 + math.sin(f) * r * 0.88, 0.585 - delky[i % SL] * h))


for i in range(SL):
    for j in range(RA):
        a, b, c, d = suknice(i, j), suknice(i + 1, j), suknice(i + 1, j + 1), suknice(i, j + 1)
        for tr in ((a, c, b), (a, d, c)):
            m.ploska(*tr, HADR)
            m.ploska(*(p * 0.985 + V((0, 0, 0.009)) for p in (tr[0], tr[2], tr[1])), KUZEDLO)
# palcát: osekaný klacek a kovaná hlava s tupými jehlany
m.loft([(ruka + kam * a + w * 0.008 * math.sin(a * 13), r, r) for a, r in ((-0.30, 0.030), (-0.285, 0.056), (-0.24, 0.058), (-0.18, 0.046), (0.0, 0.048), (0.16, 0.046), (0.24, 0.058), (0.31, 0.050), (0.42, 0.054), (0.56, 0.058))], 12, DREVO, 8, osa=kam)
for a in (0.20, 0.47):
    m.loft([(ruka + kam * (a - 0.022), 0.054, 0.054), (ruka + kam * (a - 0.018), 0.066, 0.066), (ruka + kam * (a + 0.018), 0.068, 0.068), (ruka + kam * (a + 0.022), 0.056, 0.056)], 12, ZELEZO, 8, osa=kam)
st = ruka + kam * 0.68
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
bm.normal_update()
for i, f in enumerate(list(bm.faces)):
    q = [V(v.co) for v in f.verts]
    stred = (q[0] + q[1] + q[2]) / 3
    q = [st + (u * x.x + w * x.y + kam * x.z) * (0.158 + 0.014 * noise.noise(x * 3)) for x in q]
    m.ploska(*q, KAMEN, 8)
bm.free()
for i in range(12):  # hroty rovnoměrně po kouli
    h = 1 - 2 * (i + 0.5) / 12
    f = i * 2.39996
    sm = (u * math.cos(f) + w * math.sin(f)) * math.sqrt(1 - h * h) + kam * h
    if sm.dot(kam) < -0.80:
        continue
    a = sm.cross(V((0.3, 0.2, 0.9))).normalized()
    b = sm.cross(a)
    zak = [st + sm * 0.115 + (a * x + b * y) * 0.098 for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    vr_ = [st + sm * (0.232 + 0.012 * (i % 3)) + (a * x + b * y) * 0.017 for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    for j in range(4):
        n_ = (j + 1) % 4
        m.ploska(zak[j], zak[n_], vr_[n_], KAMEN, 8), m.ploska(zak[j], vr_[n_], vr_[j], KAMEN, 8)
    m.ploska(vr_[0], vr_[1], vr_[2], KAMEN, 8), m.ploska(vr_[0], vr_[2], vr_[3], KAMEN, 8)
# trojúhelníky palcátu otočit ven
vystroj(m, 46)

# ---------------------------------------------------------------- rozložení zjednodušených sítí do jedné textury
for o in bpy.context.scene.objects:
    o.select_set(False)
nizke = [q[1] for q in TELA]
for o in nizke:
    o.data.uv_layers.new(name='uv')
    o.select_set(True)
bpy.context.view_layer.objects.active = nizke[0]
for hl_ in (True, False):  # hlava zvlášť, dostane víc místa
    for o, q in zip(nizke, TELA):
        je = [bool(q[4] and q[4](f.center) > 0.5) for f in o.data.polygons]
        o.data.polygons.foreach_set('select', [j == hl_ for j in je])
        o.data.vertices.foreach_set('select', [False] * len(o.data.vertices))
        o.data.edges.foreach_set('select', [False] * len(o.data.edges))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_mode(type='FACE')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
for o, q in zip(nizke, TELA):
    if q[4]:
        uv = o.data.uv_layers['uv'].data
        for f in o.data.polygons:
            v = 1.35 if q[4](f.center) > 0.5 else 1.0
            for i in f.loop_indices:
                uv[i].uv = uv[i].uv * v
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode='OBJECT')
for o, q in zip(nizke, TELA):
    uv = o.data.uv_layers['uv'].data
    for f in o.data.polygons:
        if q[4] and q[4](f.center) > 0.5:
            for i in f.loop_indices:
                uv[i].uv = uv[i].uv * 1.6
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- přenos barvy, stínů a vrásek z podrobných sítí
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.use_denoising = False
if not sc.world:
    sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = 0.45
mat = bpy.data.materials.new('podrobna')
mat.use_nodes = True
uz = mat.node_tree
uz.nodes.clear()
at, em, vy = uz.nodes.new('ShaderNodeVertexColor'), uz.nodes.new('ShaderNodeEmission'), uz.nodes.new('ShaderNodeOutputMaterial')
at.layer_name = 'barva'
uz.links.new(at.outputs['Color'], em.inputs['Color'])
uz.links.new(em.outputs['Emission'], vy.inputs['Surface'])
cil = bpy.data.materials.new('cil')
cil.use_nodes = True
uzel = cil.node_tree.nodes.new('ShaderNodeTexImage')
cil.node_tree.nodes.active = uzel
for vys, niz, *_ in TELA:
    vys.data.materials.clear(), vys.data.materials.append(mat)
    niz.data.materials.clear(), niz.data.materials.append(cil)
    niz.hide_render = True
VYS = {}
bk = sc.render.bake
bk.use_selected_to_active, bk.cage_extrusion, bk.max_ray_distance, bk.margin, bk.use_clear, bk.normal_space = True, 0.022, 0.06, 0, True, 'OBJECT'
for druh, vzorku in (('EMIT', 1), ('NORMAL', 1), ('AO', 20)):
    sc.cycles.samples = vzorku
    vse, maska = np.zeros((TEX, TEX, 3)), np.zeros((TEX, TEX), bool)
    for vys, niz, *_ in TELA:
        im = bpy.data.images.new('b', TEX, TEX, alpha=True, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        im.generated_color = (0, 0, 0, 0)
        uzel.image = im
        for o in sc.objects:
            o.select_set(o in (vys, niz))
        bpy.context.view_layer.objects.active = niz
        niz.hide_render = False
        bpy.ops.object.bake(type=druh)
        niz.hide_render = True
        q = np.array(im.pixels[:], np.float32).reshape(TEX, TEX, 4)
        kde = q[..., 3] > 0.5
        vse[kde], maska = q[kde][:, :3], maska | kde
        bpy.data.images.remove(im)
    VYS[druh] = vse
print('ZAPLNENO', round(maska.mean(), 2))


def rozsir(b, maska):
    """Barvu dílků roztáhne přes okraj, ať ve hře nejsou vidět švy."""
    b, ma = b.copy(), maska.copy()
    for _ in range(12):
        s_, k_ = np.zeros_like(b), np.zeros(ma.shape)
        for osa in (0, 1):
            for o in (-1, 1):
                q = np.roll(ma, o, osa)
                s_ += np.roll(b, o, osa) * q[..., None]
                k_ += q
        nove = ~ma & (k_ > 0)
        b[nove] = s_[nove] / k_[nove][:, None]
        ma |= nove
    b[~ma] = b[maska].mean(axis=0)
    return b


def uloz(jm, b, kval):
    im = bpy.data.images.new(jm, TEX, TEX)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels = np.dstack([np.clip(b, 0, 1), np.ones(b.shape[:2])]).astype(np.float32).ravel()
    im.file_format, im.filepath_raw = 'WEBP', str(KOREN / 'modely' / (jm + '.webp'))
    im.save(quality=kval)
    print(jm, (KOREN / 'modely' / (jm + '.webp')).stat().st_size, 'B')


stin = 0.12 + 1.02 * np.clip(VYS['AO'], 0, 1) ** 1.3
uloz('troll_barva', np.sqrt(np.clip(rozsir(VYS['EMIT'] * stin * 1.6, maska), 0, 1)), 86)  # hra ji umocní a vydělí 1,6
no = VYS['NORMAL'] * 2 - 1
uloz('troll_normala', rozsir(np.dstack([no[..., 0], no[..., 2], -no[..., 1]]) * 0.5 + 0.5, maska), 88)

# ---------------------------------------------------------------- těla do výstupu (bod se rozdvojí na švu textury)
vystroje = len(P)
for vys, niz, cast, vaha, _ in TELA:
    me = niz.data
    me.calc_loop_triangles()
    uv, jsou = me.uv_layers['uv'].data, {}
    for tr in me.loop_triangles:
        q = []
        for i in tr.loops:
            v = me.vertices[me.loops[i].vertex_index]
            kl = (v.index, round(uv[i].uv.x, 5), round(uv[i].uv.y, 5))
            if kl not in jsou:
                jsou[kl] = len(P)
                P.append(v.co.copy()), N.append(v.normal.copy()), B.append(V((0.1, 0.1, 0.1))), A.append(1.0), D.append(cast), W.append(vaha(v.co)), U.append(tuple(uv[i].uv))
            q.append(jsou[kl])
        T.append(tuple(q))

# ---------------------------------------------------------------- stíny výstroje (kolik oblohy bod vidí) a uložení
strom = BVHTree.FromPolygons(P, T)
smery = []
for i in range(40):
    q = (i + 0.5) / 40
    f = i * 2.39996
    smery.append(V((math.sqrt(q) * math.cos(f), math.sqrt(q) * math.sin(f), math.sqrt(1 - q))))
barvy = []
for i, (p, n, b) in enumerate(zip(P, N, B)):
    if i < vystroje:
        n = n.normalized() if n.length > 0 else V((0, 0, 1))
        o = n.to_track_quat('Z', 'Y')
        zakryto = 0
        for d in smery:
            q = strom.ray_cast(p + n * 0.006, o @ d, 0.42)
            if q[0] is not None:
                zakryto += 1 - q[3] / 0.42 * 0.7
        b = b * (0.16 + 0.98 * max(0, 1 - zakryto / len(smery)) ** 1.4)
    barvy.append(b)
n = len(P)
assert n < 65536
hra = np.array([(p.x, p.z, -p.y) for p in P])
nor = np.array([(q.x, q.z, -q.y) for q in N])
nor /= np.maximum(1e-9, np.linalg.norm(nor, axis=1))[:, None]
bar = np.array([[math.sqrt(max(0, min(1, x))) for x in b] for b in barvy])
bod = np.zeros(n, dtype=[('p', '<i2', 3), ('d', 'u1'), ('w', 'u1'), ('n', 'i1', 3), ('_', 'u1'), ('b', 'u1', 4), ('u', '<u2', 2)])
bod['p'], bod['d'], bod['w'] = np.round(hra * 10000), D, np.round(np.array(W) * 255)
bod['n'], bod['b'] = np.round(nor * 127), np.column_stack([np.round(bar * 255), np.round(np.array(A) * 255)])
uv = np.clip(np.array(U), 0, 1)
bod['u'] = np.round(np.column_stack([uv[:, 0], 1 - uv[:, 1]]) * 65535)
idx = np.array(T, '<u2').ravel()
b64 = lambda x: base64.b64encode(x.tobytes()).decode()
(KOREN / 'modely' / 'troll.json').write_text(json.dumps({'n': n, 'body': b64(bod), 'troj': b64(idx), 'klouby': [[x, q, -y] for x, y, q in KLOUBY]}, separators=(',', ':')), encoding='utf-8')
print('TROLL', len(T), 'trojuhelniku', n, 'bodu', bod.itemsize, 'B na bod')

# ---------------------------------------------------------------- kůže: výška povrchu 512 × 512, na krajích navazuje
if '--bez-zrna' in sys.argv:  # rychlejší zkouška: zrno kůže se nemění
    sys.exit()
R = 512
yy, xx = np.mgrid[0:R, 0:R] / R
nah = np.random.default_rng(5)


def bunky(kolik, roztah=(1, 1)):
    """Vzdálenost ke spáře mezi buňkami (Voronoi F2 − F1), navazující; roztah = protažení buněk."""
    b = nah.random((kolik, 2))
    f1, f2 = np.full((R, R), 9.0), np.full((R, R), 9.0)
    for x, y in b:
        dx, dy = np.abs(xx - x), np.abs(yy - y)
        d = np.hypot(np.minimum(dx, 1 - dx) * roztah[0], np.minimum(dy, 1 - dy) * roztah[1])
        f2 = np.where(d < f1, f1, np.minimum(f2, d))
        f1 = np.minimum(f1, d)
    return (f2 - f1) * math.sqrt(kolik)


def sum_(okt, zac=4):
    s = np.zeros((R, R))
    for o in range(okt):
        f = np.fft.fftfreq(R) * R
        r = np.hypot(*np.meshgrid(f, f))
        c = zac * 2 ** o
        q = np.fft.ifft2(np.fft.fft2(nah.standard_normal((R, R))) * np.exp(-((r - c) / (c * 0.45)) ** 2)).real
        s += q / q.std() * 0.55 ** o
    return s


# okraje buněk se zvlní, ať nevypadají jako dlaždice
dx, dy = sum_(3, 6), sum_(3, 6)
xx, yy = (xx + 0.0055 * dx) % 1, (yy + 0.0055 * dy) % 1
spara = lambda d, s: 1 - np.exp(-(d / s) ** 1.3)
v = 0.34 * spara(bunky(38, (1, 1.8)), 0.22) + 0.42 * spara(bunky(330, (1, 1.2)), 0.36) + 0.20 * spara(bunky(1300), 0.45) + 0.02 * sum_(5, 8)
lo, hi = np.percentile(v, (1, 99.5))
v = np.clip((v - lo) / (hi - lo), 0, 1)
im = bpy.data.images.new('kuze', R, R)
im.colorspace_settings.name = 'Non-Color'
im.pixels = np.dstack([v, v, v, np.ones_like(v)]).astype(np.float32).ravel()
im.file_format, im.filepath_raw = 'WEBP', str(KOREN / 'modely' / 'troll_kuze.webp')
im.save(quality=82)
print('KUZE', (KOREN / 'modely' / 'troll_kuze.webp').stat().st_size, 'B')
