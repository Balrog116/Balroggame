"""Hra 2 – dílna na hladké nepřátele: tělo, látka, kov, srst i kůra se slijí z koulí do hladké sítě (voxely), vymačkají se vrásky
a síť se zjednoduší; vrásky zůstanou v normálách a stínech. Barva je v bodech, jemné zrno přidá hra (troll_kuze.webp).

Míry: postava měří asi 1,8, čelem k -Y, Z nahoru, pravá strana x < 0. Část těla: 0 trup, 1 hlava, 2/3 paže, 4/5 stehna,
6/7 noha s kolenem, 8/9 ruka s loktem (sudé = pravá); váha w = jak moc ho ohýbá poslední kloub. U zvířat jsou ruce přední nohy, u draků křídla.
Povrch a: 0–0,5 zrno kůže nebo látky, 0,5–0,9 kov, 1 svítí. Formát jako troll.json, jen bez textury.
"""
import base64
import json
import math
import random
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree

KOREN = Path(__file__).resolve().parent.parent.parent
pi, sin, cos = math.pi, math.sin, math.cos
hl = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
sum3 = lambda p, x, y=None, z=None, o=0.0: noise.noise(V((p.x * x + o, p.y * (y or x) + o * 1.7, p.z * (z or x) - o)))
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
KOV, OCEL, ZAR = 0.70, 0.86, 1.0


# ---- povrchy: posun v metrech a tma ve spáře ----
# z čeho to je (čísla textur z js/povrch.js); 0 = pozná se z průhlednosti: kov, nebo kůže
HLADKY, SNIH, DREVO, KURA_, LATKA, KUZE_ = 3, 7, 9, 10, 12, 14
JEMNOST = 1.6  # kolikrát víc trojúhelníků mají těla


def z_ceho(cislo):
    def obal(f):
        def fn(*x, **k):
            g = f(*x, **k)
            g.z, g.druh = cislo, f.__name__
            return g
        return fn
    return obal


def hladky(p, n):
    return 0, 0


@z_ceho(0)
def kuze(sila=1.0, f=1.0):
    def fn(p, n):
        d = noise.voronoi(p * 34 * f)[0]
        b = 1 - math.exp(-(((d[1] - d[0]) / 0.22) ** 1.5))
        r = math.exp(-(noise.noise(V((p.x * 4 * f, p.y * 4 * f, p.z * 26 * f))) / 0.10) ** 2)
        return sila / f * (0.004 * sum3(p, 9 * f) + 0.0016 * (b - 0.6) - 0.004 * r), 0.35 * (1 - b) + 0.5 * r
    return fn


@z_ceho(LATKA)
def zahyby(k=11, sila=0.010, z0=0.0, z1=1.0, stred=(0, 0)):
    """Svislé záhyby látky, dolů (z0) hlubší než nahoře (z1)."""
    def fn(p, n):
        u = math.atan2(p.x - stred[0], p.y - stred[1]) * k + 2.4 * sum3(p, 3, 3, 1.6)
        s = sin(u) * 0.7 + 0.3 * sin(u * 2.3 + 1)
        d = 0.25 + 0.75 * hl(z1, z0, p.z)
        return sila * d * s + 0.003 * sum3(p, 14), 0.75 * d * max(0, -s)
    return fn


@z_ceho(LATKA)
def cuchta(sila=0.016, f=1.0, spad=0.28):
    """Těžká stará látka: ostré nepravidelné hřbety záhybů, mezi nimi hluboké stíny."""
    def fn(p, n):
        w = V((sum3(p, 3 * f), sum3(p, 3 * f, o=6), 0)) * 0.9
        q = V((p.x * 8 * f, p.y * 8 * f, p.z * 8 * f * spad)) + w
        a, b = abs(noise.noise(q)), abs(noise.noise(q * 2.1 + V((5, 2, 8))))
        return sila * (0.9 - 3.0 * min(0.4, a) + 0.5 * min(0.4, b)), 0.9 * hl(0.10, 0.42, a) + 0.25 * hl(0.1, 0.4, b)
    return fn


@z_ceho(LATKA)
def srst(sila=0.012, f=1.0, sm=(1, 1, 0.18)):
    def fn(p, n):
        a = noise.noise(V((p.x * 60 * f * sm[0], p.y * 60 * f * sm[1], p.z * 60 * f * sm[2])))
        b = noise.noise(V((p.x * 24 * f * sm[0], p.y * 24 * f * sm[1], p.z * 24 * f * sm[2])) + V((7, 3, 1)))
        return sila * (0.6 * a + 0.9 * b), max(0, -a) * 0.8 + max(0, -b) * 0.8
    return fn


@z_ceho(KURA_)
def kura(sila=0.022, f=1.0):
    def fn(p, n):
        q = V((p.x * 13 * f, p.y * 13 * f, p.z * 3.2 * f)) + V((sum3(p, 5 * f), sum3(p, 5 * f, o=4), 0)) * 1.1
        a = abs(noise.noise(q))
        b = abs(noise.noise(q * 2.3 + V((3, 1, 9))))
        s = math.exp(-(a / 0.11) ** 2)
        return sila * (0.5 * min(0.5, a) + 0.3 * min(0.5, b) - 0.55 * s), 0.95 * s + 0.35 * math.exp(-(b / 0.1) ** 2)
    return fn


@z_ceho(0)
def supiny(sila=0.008, f=1.0, vel=26):
    def fn(p, n):
        d = noise.voronoi(V((p.x, p.y * 0.8, p.z)) * vel * f)[0]
        b = 1 - math.exp(-(((d[1] - d[0]) / 0.25) ** 1.4))
        return sila / f * (b - 0.5) + 0.004 / f * sum3(p, 7 * f), 0.8 * (1 - b)
    return fn


@z_ceho(0)
def pruhy(osa=(0, 0, 1), f=26, sila=0.006, klik=0.0):
    """Pláty přes sebe: zub pily podél osy."""
    o = V(osa)

    def fn(p, n):
        x = (p.dot(o) * f + klik * abs(p.x) * f) % 1
        return sila * (x - 0.5) + 0.002 * sum3(p, 22), 0.9 * hl(0.16, 0.0, x)
    return fn


class Model:
    def __init__(self, jmeno, klouby, vel=1.0):
        self.jmeno, self.klouby, self.vel = jmeno, klouby, vel
        self.P, self.N, self.B, self.A, self.D, self.W, self.T, self.S = [], [], [], [], [], [], [], []
        self.t0 = time.time()
        self.volne = set()
        self.Z, self._z = [], 0  # povrch každého bodu
        self.otluk, self.blato = 0.8, 0.0  # jak moc je kov otlučený a jak vysoko sahá bláto na látce (m)

    # ---- hmota z koulí ----
    def hmota(self, cast, barva, povrch=hladky, a=0.3, troj=900, voxel=0.010, hladit=6, vaha=1.0, dulky=()):
        """Vrátí stavitele: .k(střed, poloměry, otočení), .kost((bod, r), …); .hotovo() ji přidá do modelu."""
        return Hmota(self, cast, barva, povrch, a, troj, voxel, hladit, vaha, dulky)

    def pridej(self, P, N, T, cast, barva, a, vaha, spina=None):
        od = len(self.P)
        for i, (p, n) in enumerate(zip(P, N)):
            b = barva(p) if callable(barva) else barva
            f = 1 + 0.22 * sum3(p, 7, o=len(b) + od % 7) + 0.14 * sum3(p, 27)
            f *= 1 - 0.72 * min(1, max(0, spina[i] if spina else 0))
            aa = a(p) if callable(a) else a
            if 0.5 < aa < 0.95:  # kov: rez a saze ve skvrnách, světlé škrábance
                b = mix(b, (0.040, 0.026, 0.017), self.otluk * 0.62 * hl(0.02, 0.42, sum3(p, 6, 6, 4, 3)))
                q = noise.noise(V((p.x * 26 + p.z * 9, p.y * 26, p.z * 70 - p.x * 40)))
                f *= 1 + self.otluk * 0.9 * math.exp(-(q / 0.035) ** 2) * hl(-0.1, 0.25, sum3(p, 8, o=2))
            elif self.blato and p.z < self.blato and aa < 0.5:
                b = mix(b, (0.045, 0.034, 0.022), 0.75 * hl(self.blato, self.blato * 0.1, p.z + 0.12 * sum3(p, 9)))
            self.P.append(V(p)), self.N.append(V(n)), self.B.append([min(1, max(0, x * f)) for x in b] if a != ZAR else list(b))
            self.A.append(a(p) if callable(a) else a), self.D.append(cast(p) if callable(cast) else cast), self.W.append(vaha(p) if callable(vaha) else vaha)
            self.Z.append((self._z or KUZE_) if (a(p) if callable(a) else a) < 0.5 or self._z in (HLADKY, DREVO, KURA_) else 11)
        self.T += [tuple(od + i for i in t) for t in T]

    def sit(self, P, T, cast, barva, a=0.3, vaha=1.0, uhel=50):
        """Obyčejná síť (zbraně, ozdoby): body se spojí a hrany nad daný úhel zůstanou ostré."""
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in P]
        for t in T:
            try:
                bm.faces.new([vs[i] for i in t])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()
        bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(uhel)])
        bm.normal_update()
        bm.verts.index_update()
        self.pridej([v.co.copy() for v in bm.verts], [v.normal.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], cast, barva, a, vaha)
        bm.free()

    def loft(self, rezy, barva, cast, a=0.3, n=12, osa=(0, 0, 1), vaha=1.0, uhel=50, konce=True, tvar=None):
        """Řezy [(střed, rx, ry)] podél osy; tvar(u) = násobek poloměru po obvodu."""
        o = V(osa).normalized()
        u = V((1, 0, 0)) if abs(o.x) < 0.9 else V((0, 1, 0))
        u = (u - o * u.dot(o)).normalized()
        w = o.cross(u)
        P, T = [], []
        for s, rx, ry in rezy:
            for i in range(n):
                f = 2 * pi * i / n
                k = tvar(f) if tvar else 1
                P.append(V(s) + u * cos(f) * rx * k + w * sin(f) * ry * k)
        for j in range(len(rezy) - 1):
            for i in range(n):
                x, y = j * n + i, j * n + (i + 1) % n
                T += [(x, y, y + n), (x, y + n, x + n)]
        if konce:
            for j, ob in ((0, True), (len(rezy) - 1, False)):
                P.append(V(rezy[j][0]))
                for i in range(n):
                    x, y = j * n + i, j * n + (i + 1) % n
                    T.append((len(P) - 1, y, x) if ob else (len(P) - 1, x, y))
        self.sit(P, T, cast, barva, a, vaha, uhel)

    def tyc(self, body, barva, cast, a=0.3, n=9, vaha=1.0, uhel=60):
        """Ohnutá tyč, trn, roh nebo kel: [(bod, poloměr), …]."""
        B = [V(b) for b, _ in body]
        P, T = [], []
        d0 = (B[1] - B[0]).normalized()
        u = d0.cross(V((0.31, 0.9, 0.22))).normalized()
        for j, (b, (_, r)) in enumerate(zip(B, body)):
            d = (B[min(j + 1, len(B) - 1)] - B[max(0, j - 1)]).normalized()
            u = (u - d * u.dot(d)).normalized()
            w = d.cross(u)
            for i in range(n):
                f = 2 * pi * i / n
                P.append(b + (u * cos(f) + w * sin(f)) * max(r, 0.0006))
        for j in range(len(B) - 1):
            for i in range(n):
                x, y = j * n + i, j * n + (i + 1) % n
                T += [(x, y, y + n), (x, y + n, x + n)]
        for j, ob in ((0, True), (len(B) - 1, False)):
            P.append(B[j])
            for i in range(n):
                x, y = j * n + i, j * n + (i + 1) % n
                T.append((len(P) - 1, y, x) if ob else (len(P) - 1, x, y))
        z, self._z = self._z, self._z or (HLADKY if min(barva) > 0.2 and max(barva) - min(barva) < 0.22 else 0)  # kly, rohy a kosti jsou hladké
        self.sit(P, T, cast, barva, a, vaha, uhel)
        self._z = z

    def trn(self, a, b, r, barva, cast, ohyb=(0, 0, 0), n=7, a_=0.3, vaha=1.0):
        a, b, o = V(a), V(b), V(ohyb)
        self.tyc([(a.lerp(b, t) + o * (4 * t * (1 - t)), r * k) for t, k in ((0, 1), (0.3, 0.85), (0.6, 0.55), (0.85, 0.24), (1, 0.02))], barva, cast, a_, n, vaha)

    def deska(self, obrys, tl, barva, cast, normala, a=KOV, vypuk=None, vaha=1.0):
        """Čepel nebo štít: rovinný obrys, uprostřed tlustší, ke kraji ostrý."""
        s = V(normala).normalized()
        P = [V(p) for p in obrys]
        c = sum(P, V()) / len(P)
        n = len(P)
        if vypuk is None:  # čepel: hřeben vede středem mezi protilehlými body
            body, T = [], []
            for i in range(n):
                q = P[i].lerp(P[n - 1 - i], 0.5)
                body += [P[i], q + s * tl, q - s * tl]
            for i in range(n - 1):
                x, y = 3 * i, 3 * (i + 1)
                T += [(x, y, y + 1), (x, y + 1, x + 1), (x, y + 2, y), (x, x + 2, y + 2)]
            nn = []
            for t in T:
                q = [body[i] for i in t]
                g = (q[1] - q[0]).cross(q[2] - q[0])
                chci = s if (t[2] % 3 == 1 or t[1] % 3 == 1) else -s
                nn.append(t if g.dot(chci) > 0 else (t[0], t[2], t[1]))
            self.sit(body, nn, cast, barva, a, vaha, 28)
            return
        stare, self._z = self._z, self._z or DREVO
        for z, v in ((1, vypuk), (-1, -vypuk * 0.6)):  # štít: vypouklá miska
            R = [(0.0, 1.0), (0.4, 0.86), (0.75, 0.48), (1.0, 0.0)]
            body, T = [c + s * (v + z * tl)], []
            for k, h in R[1:]:
                body += [c.lerp(p, k) + s * (v * h + z * tl) for p in P]
            for i in range(n):
                j = (i + 1) % n
                T.append((0, 1 + i, 1 + j))
                for q in range(2):
                    x, y = 1 + q * n + i, 1 + q * n + j
                    T += [(x, x + n, y + n), (x, y + n, y)]
            g = (body[1] - body[0]).cross(body[2] - body[0]).dot(s) * z
            self.sit(body, T if g > 0 else [(t[0], t[2], t[1]) for t in T], cast, barva, a, vaha, 40)
        T, body = [], []
        for i in range(n):
            j = (i + 1) % n
            q = len(body)
            body += [P[i] + s * tl, P[j] + s * tl, P[j] - s * tl, P[i] - s * tl]
            ven = ((P[i] + P[j]) / 2 - c)
            g = (body[q + 1] - body[q]).cross(body[q + 2] - body[q])
            T += [(q, q + 1, q + 2), (q, q + 2, q + 3)] if g.dot(ven) > 0 else [(q, q + 2, q + 1), (q, q + 3, q + 2)]
        self.sit(body, T, cast, barva, a, vaha, 30)
        self._z = stare

    def latka(self, fn, nu, nv, barva, cast, a=0.25, vaha=1.0, tl=0.008, rub=None):
        """Plášť, blána, vlasy: fn(u, v) v 0–1 → bod; vidět z obou stran."""
        P = [V(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
        N = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                g = lambda x, y: P[max(0, min(nv, y)) * (nu + 1) + max(0, min(nu, x))]
                q = (g(i + 1, j) - g(i - 1, j)).cross(g(i, j + 1) - g(i, j - 1))
                N.append(q.normalized() if q.length > 1e-9 else V((0, 0, 1)))
        T = []
        for j in range(nv):
            for i in range(nu):
                x = j * (nu + 1) + i
                T += [(x, x + 1, x + nu + 2), (x, x + nu + 2, x + nu + 1)]
        spina = [max(0, -sum3(p, 9, 9, 2)) * 0.8 for p in P]
        self._z = self._z or LATKA
        self.pridej([p + n * tl for p, n in zip(P, N)], N, T, cast, barva, a, vaha, spina)
        self.pridej([p - n * tl for p, n in zip(P, N)], [-n for n in N], [(t[0], t[2], t[1]) for t in T], cast, rub or barva, a, vaha, spina)
        self._z = 0

    def chomace(self, od, n, barva, dl=0.07, r=0.010, smer=(0, 1, -0.35), zved=0.35, seed=1, kde=None, a=0.3, rozptyl=0.35):
        """Srst z povrchu (trojúhelníky od indexu od): špičaté chomáče přitisknuté po směru srsti."""
        nah, T, sm = random.Random(seed), self.T[od:], V(smer).normalized()
        P_, D_, W_ = self.P, self.D, self.W
        vaha, s = [], 0.0
        for t in T:
            s += (P_[t[1]] - P_[t[0]]).cross(P_[t[2]] - P_[t[0]]).length
            vaha.append(s)
        import bisect
        hot = 0
        for _ in range(n * 6):
            if hot >= n:
                break
            t = T[min(len(T) - 1, bisect.bisect(vaha, nah.random() * s))]
            u, v = nah.random(), nah.random()
            if u + v > 1:
                u, v = 1 - u, 1 - v
            p = P_[t[0]] * (1 - u - v) + P_[t[1]] * u + P_[t[2]] * v
            q = self.N[t[0]].normalized()
            if kde and not kde(p, q):
                continue
            d = sm + V((nah.uniform(-1, 1), nah.uniform(-1, 1), nah.uniform(-1, 1))) * rozptyl
            d = (d - q * d.dot(q))
            if d.length < 1e-4:
                continue
            d = (d.normalized() + q * zved).normalized()
            w = d.cross(q).normalized()
            k = dl * nah.uniform(0.6, 1.25)
            o = p - q * r * 0.6
            b = barva(p) if callable(barva) else barva
            b = mix(b, tuple(x * 0.35 for x in b), nah.random() * 0.8)
            B = [o + w * r, o - w * r, o + q * r * 1.1, o + d * k * 0.55 + q * r * 0.5, o + d * k]
            i0 = len(P_)
            for x, nn in zip(B, (w + q, q - w, q, q, d + q)):
                self.volne.add(len(P_))
                P_.append(x), self.N.append(nn.normalized()), self.B.append(list(b)), self.A.append(a), self.Z.append(LATKA), D_.append(D_[t[0]]), W_.append(W_[t[0]])
            self.T += [(i0, i0 + 4, i0 + 2), (i0 + 2, i0 + 4, i0 + 1), (i0, i0 + 1, i0 + 4)]
            hot += 1

    def cary(self, a, b, n, dl, barva, cast, ven=(0, -1, 0), sir=0.05, seed=1, vaha=1.0):
        """Rozedrané cáry látky visící z úsečky a–b."""
        nah, a, b, ven = random.Random(seed), V(a), V(b), V(ven)
        s = (b - a).normalized()
        for i in range(n):
            o = a.lerp(b, (i + nah.uniform(0.2, 0.8)) / n)
            k, w, f, g = dl * nah.uniform(0.55, 1.2), sir * nah.uniform(0.7, 1.3), nah.uniform(0, 6), nah.uniform(-0.05, 0.05)
            self.latka(lambda u, v: o + s * ((u - 0.5) * w * (1 - 0.85 * v ** 1.6) + g * v) + ven * (0.012 + 0.030 * v + 0.010 * sin(v * 7 + f)) + V((0, 0, -k * v)), 2, 4, barva, cast, 0.25, vaha, 0.003)

    def koule(self, s, r, barva, cast, a=0.3, n=10, vaha=1.0):
        r = r if isinstance(r, tuple) else (r, r, r)
        rez = [-1.45 + 2.9 * i / 6 for i in range(7)]
        self.loft([(V(s) + V((0, 0, sin(f) * r[2])), cos(f) * r[0], cos(f) * r[1]) for f in rez], barva, cast, a, n, vaha=vaha, uhel=80)

    def vloz(self, m, posun=(0, 0, 0), mer=1.0, sklon=0.0, cast=0, vaha=1.0, jen=None):
        """Vloží jiný hotový model (jezdce) jako součást těla."""
        R, od, kam = Matrix.Rotation(sklon, 3, 'X'), len(self.P), {}
        for i, (p, n) in enumerate(zip(m.P, m.N)):
            if jen and not jen(p, m.D[i]):
                continue
            kam[i] = len(self.P)
            self.P.append(R @ p * mer + V(posun)), self.N.append(R @ n), self.B.append(m.B[i]), self.A.append(m.A[i]), self.Z.append(m.Z[i]), self.D.append(cast), self.W.append(vaha)
        self.T += [tuple(kam[i] for i in t) for t in m.T if all(i in kam for i in t)]

    # ---- uložení ----
    def uloz(self, ao=0.30):
        P, T = self.P, self.T
        strom = BVHTree.FromPolygons(P, T)
        sm = []
        for i in range(26):
            q, f = (i + 0.5) / 26, i * 2.39996
            sm.append(V((math.sqrt(q) * cos(f), math.sqrt(q) * sin(f), math.sqrt(1 - q))))
        B = []
        for i_, (p, n, b, a) in enumerate(zip(P, self.N, self.B, self.A)):
            if i_ in self.volne:
                B.append([x * 0.9 for x in b])
                continue
            if a >= ZAR:
                B.append(b)
                continue
            n = n.normalized() if n.length > 0 else V((0, 0, 1))
            o, z = n.to_track_quat('Z', 'Y'), 0
            for d in sm:
                q = strom.ray_cast(p + n * 0.008, o @ d, ao)
                if q[0] is not None:
                    z += 1 - q[3] / ao * 0.7
            k = 0.20 + 0.92 * max(0, 1 - z / len(sm)) ** 1.3
            B.append([x * k for x in b])
        self.C = B
        n = len(P)
        assert n < 65536, n
        hra = np.array([(p.x, p.z, -p.y) for p in P])
        assert abs(hra).max() < 3.27, abs(hra).max()
        nor = np.array([(q.x, q.z, -q.y) for q in self.N])
        nor /= np.maximum(1e-9, np.linalg.norm(nor, axis=1))[:, None]
        bod = np.zeros(n, dtype=[('p', '<i2', 3), ('d', 'u1'), ('w', 'u1'), ('n', 'i1', 3), ('_', 'u1'), ('b', 'u1', 4)])
        bod['p'], bod['d'], bod['w'] = np.round(hra * 10000), self.D, np.round(np.clip(np.array(self.W, float), 0, 1) * 255)
        bod['n'] = np.round(nor * 127)
        bod['_'] = np.array(self.Z) + 1  # js/sin.js: horní půlka čísla části těla
        bod['b'] = np.column_stack([np.round(np.sqrt(np.clip(np.array(B, float), 0, 1)) * 255), np.round(np.clip(np.array(self.A, float), 0, 1) * 255)])
        b64 = lambda x: base64.b64encode(x.tobytes()).decode()
        cil = KOREN / 'modely' / 'nep'
        cil.mkdir(exist_ok=True)
        s = cil / (self.jmeno + '.json')
        s.write_text(json.dumps({'n': n, 'body': b64(bod), 'troj': b64(np.array(T, '<u2').ravel()), 'klouby': [[round(x, 4), round(q, 4), round(-y, 4)] for x, y, q in self.klouby]}, separators=(',', ':')), encoding='utf-8')
        print(f'{self.jmeno}: {len(T)} troj., {n} bodu, {s.stat().st_size // 1024} kB, {time.time() - self.t0:.0f} s', flush=True)

    def obraz(self, x=0.0):
        """Kus scény na zkušební obrázek."""
        me = bpy.data.meshes.new(self.jmeno)
        me.from_pydata([p + V((x, 0, 0)) for p in self.P], [], self.T)
        at = me.color_attributes.new('barva', 'FLOAT_COLOR', 'POINT')
        for i, (b, a) in enumerate(zip(self.C, self.A)):
            at.data[i].color = (*b, a)
        me.normals_split_custom_set_from_vertices([n.normalized() if n.length else (0, 0, 1) for n in self.N])
        o = bpy.data.objects.new(self.jmeno, me)
        bpy.context.scene.collection.objects.link(o)
        return o


class Hmota:
    def __init__(self, m, *q):
        self.m = m
        self.cast, self.barva, self.povrch, self.a, self.troj, self.voxel, self.hladit, self.vaha, self.dulky = q
        self.bm = bmesh.new()

    def k(self, s, r, toc=(0, 0, 0)):
        r = r if isinstance(r, tuple) else (r, r, r)
        bmesh.ops.create_icosphere(self.bm, subdivisions=3 if max(r) > 0.05 else 2, radius=1, matrix=Matrix.Translation(V(s)) @ (Matrix.Rotation(toc[2], 4, 'Z') @ Matrix.Rotation(toc[1], 4, 'Y') @ Matrix.Rotation(toc[0], 4, 'X')) @ Matrix.Diagonal((*r, 1)))
        return self

    def kost(self, *body):
        for (a, r), (b, q) in zip(body, body[1:]):
            a, b = V(a), V(b)
            n = max(2, int((b - a).length / (0.35 * max(0.012, min(r, q)))))
            for i in range(n + 1):
                self.k(a.lerp(b, i / n), r + (q - r) * i / n)
        return self

    def obe(self, s, r, toc=(0, 0, 0)):
        """Stejná koule vlevo i vpravo."""
        r = r if isinstance(r, tuple) else (r, r, r)
        self.k(s, r, toc)
        return self.k((-s[0], s[1], s[2]), r, (toc[0], -toc[1], -toc[2]))

    def hotovo(self):
        me = bpy.data.meshes.new('h')
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new('h', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o

        def uprav(o, *mods):
            bpy.context.view_layer.objects.active = o
            for typ, kw in mods:
                q = o.modifiers.new('q', typ)
                for k, v in kw.items():
                    setattr(q, k, v)
                bpy.ops.object.modifier_apply(modifier='q')
        uprav(o, ('REMESH', {'mode': 'VOXEL', 'voxel_size': self.voxel * 0.85}), ('SMOOTH', {'factor': 0.5, 'iterations': self.hladit}))
        me = o.data
        if self.dulky:
            X = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get('co', X)
            X = X.reshape(-1, 3)
            for c, r in self.dulky:  # oči, tlama: body se zatlačí dozadu na stěnu elipsoidu
                q = 1 - ((X[:, 0] - c[0]) / r[0]) ** 2 - ((X[:, 2] - c[2]) / r[2]) ** 2
                h = r[1] * np.sqrt(np.maximum(q, 0))
                w = X[:, 1] - c[1]
                kam = (q > 0) & (w > -0.2) & (w < h)
                X[kam, 1] = c[1] + h[kam]
            me.vertices.foreach_set('co', X.ravel())
            uprav(o, ('SMOOTH', {'factor': 0.5, 'iterations': 2}))
            me = o.data
        me.update()
        nor = [v.normal.copy() for v in me.vertices]
        spina = []
        for v, n in zip(me.vertices, nor):
            h, s = self.povrch(v.co, n)
            spina.append(s)
            v.co = v.co + n * h
        me.update()
        body = [v.co.copy() for v in me.vertices]
        strom = BVHTree.FromPolygons(body, [tuple(f.vertices) for f in me.polygons])
        ploch = [tuple(f.vertices) for f in me.polygons]
        nor = [v.normal.copy() for v in me.vertices]
        kolik = sum(len(f) - 2 for f in ploch)
        uprav(o, ('DECIMATE', {'ratio': min(1, self.troj * JEMNOST / kolik)}), ('TRIANGULATE', {}))
        me = o.data
        P, N, S = [], [], []
        for v in me.vertices:
            _, _, i, _ = strom.find_nearest(v.co)
            j = min(ploch[i], key=lambda x: (body[x] - v.co).length_squared)
            q = V()
            for x in ploch[i]:
                q += nor[x]
            P.append(v.co.copy()), N.append((q.normalized() + v.normal * 0.5).normalized()), S.append(spina[j])
        self.m._z = getattr(self.povrch, 'z', 0)
        self.m.pridej(P, N, [tuple(f.vertices) for f in me.polygons], self.cast, self.barva, self.a, self.vaha, S)
        self.m._z = 0
        bpy.data.objects.remove(o)
        return self.m


def vyfot(modely, soubor, rozestup=1.5, uhly=(0.5,), w=1500, h=760, vyska=1.0, dal=0):
    """Zkušební obrázek: modely vedle sebe, šikmo zepředu."""
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    mat = bpy.data.materials.new('m')
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    at, bs, em, mx, vy, mt = (t.nodes.new(x) for x in ('ShaderNodeVertexColor', 'ShaderNodeBsdfPrincipled', 'ShaderNodeEmission', 'ShaderNodeMixShader', 'ShaderNodeOutputMaterial', 'ShaderNodeMath'))
    at.layer_name = 'barva'
    mt.operation, mt.inputs[1].default_value = 'GREATER_THAN', 0.95
    rm = t.nodes.new('ShaderNodeMath')
    rm.operation, rm.inputs[1].default_value = 'GREATER_THAN', 0.5
    t.links.new(at.outputs['Color'], bs.inputs['Base Color']), t.links.new(at.outputs['Color'], em.inputs['Color'])
    t.links.new(at.outputs['Alpha'], mt.inputs[0]), t.links.new(at.outputs['Alpha'], rm.inputs[0])
    t.links.new(rm.outputs[0], bs.inputs['Metallic'])
    bs.inputs['Roughness'].default_value = 0.5
    em.inputs['Strength'].default_value = 3
    t.links.new(mt.outputs[0], mx.inputs[0]), t.links.new(bs.outputs[0], mx.inputs[1]), t.links.new(em.outputs[0], mx.inputs[2]), t.links.new(mx.outputs[0], vy.inputs['Surface'])
    i = 0
    for m in modely:
        for u in uhly:
            o = m.obraz()
            o.data.materials.append(mat)
            o.location.x, o.rotation_euler.z = i * rozestup, u
            i += 1
    st = (i - 1) * rozestup / 2
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.42, 0.48, 1)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    for e, r in ((5, (0.8, 0.1, -0.7)), (2.5, (1.2, 0, 2.4))):
        s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
        s.data.energy, s.rotation_euler = e, r
        sc.collection.objects.link(s)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    c.data.type, c.data.ortho_scale = 'ORTHO', dal or i * rozestup
    c.location, c.rotation_euler = (st, -9, vyska + 1.3), (pi / 2 - 0.145, 0, 0)
    sc.collection.objects.link(c)
    sc.camera = c
    sc.render.engine, sc.cycles.samples, sc.cycles.device = 'CYCLES', 12, 'CPU'
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = w, h, soubor
    sc.view_settings.view_transform = 'Standard'
    bpy.ops.render.render(write_still=True)
