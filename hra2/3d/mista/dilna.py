"""Hra 2 – dílna na mapy nových míst: tvary dílů, skládání mapy a uložení do modely/mista/<id>.json (čte js/misto.js).

Osy hry: x doprava, y nahoru, z dopředu, metry. Díl kouká k +z a stojí na y = 0. Úhel u natočí jeho přední stranu do směru (sin u, cos u).
Barva dílu: (r, g, b) v lineárním světle; a: 0–0,5 zrno kamene nebo dřeva, 0,5–0,9 kov, 1 svítí.
Jen numpy, bez Blenderu: spouští se pythonem z Blenderu, viz mapy.py.
"""
import base64
import json
import math
import random
from pathlib import Path

import numpy as np

import truhly

KOREN = Path(__file__).resolve().parent.parent.parent
pi, sin, cos = math.pi, math.sin, math.cos
A = np.array

# ---- šum ----
_r = np.random.default_rng(7)
_PERM = np.concatenate([_r.permutation(256)] * 3)
_G = _r.normal(size=(256, 3))
_G /= np.linalg.norm(_G, axis=1)[:, None]


def sum3(P, f=1.0, o=0.0):
    """Perlinův šum −1..1 pro pole bodů (n, 3)."""
    p = np.asarray(P, float) * f + A([o * 1.7 + 11.3, o * 0.9 + 5.1, o * 2.3 + 7.7])
    i = np.floor(p).astype(int)
    t = p - i
    w = t * t * t * (t * (t * 6 - 15) + 10)
    i &= 255
    v = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                g = _G[_PERM[_PERM[_PERM[(i[:, 0] + a) & 255] + ((i[:, 1] + b) & 255)] + ((i[:, 2] + c) & 255)]]
                d = (g * (t - A([a, b, c]))).sum(1)
                v = v + d * (w[:, 0] if a else 1 - w[:, 0]) * (w[:, 1] if b else 1 - w[:, 1]) * (w[:, 2] if c else 1 - w[:, 2])
    return v * 1.5


def fbm(P, f=1.0, n=3, o=0.0):
    return sum(sum3(P, f * 2 ** i, o + i * 3.1) / 2 ** i for i in range(n))


class Dil:
    """Jeden díl: skládá se z těles, každé se otočí ven a dostane normály (hrany nad uhel zůstanou ostré)."""

    def __init__(self):
        self.P, self.N, self.B, self.T, self.n = [], [], [], [], 0
        self.S, self._s, self._m = [], 'volny', None  # z čeho je které těleso (podle tvaru), viz povrch()

    def pridej(self, P, T, barva, a=0.3, uhel=40, uzavrene=True, sumek=0.22, spina=None, tma=0.35):
        P, T = np.asarray(P, float), np.asarray(T, int)
        q = P[T]
        plocha = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        dobre = np.linalg.norm(plocha, axis=1) > 1e-9
        T, q, plocha = T[dobre], q[dobre], plocha[dobre]
        if uzavrene and (q[:, 0] * plocha).sum() < 0:
            T, plocha = T[:, ::-1], -plocha
        nf = plocha / np.linalg.norm(plocha, axis=1)[:, None]
        # rohy se stejným místem a podobným směrem plochy se spojí
        klic = {}
        misto = [klic.setdefault(tuple(k), len(klic)) for k in np.round(P * 2000).astype(int)]
        u = [[] for _ in klic]
        for j, t in enumerate(T):
            for v in t:
                u[misto[v]].append(j)
        cu = cos(math.radians(uhel))
        body, ven = {}, []
        VP, VN = [], []
        for j, t in enumerate(T):
            r = []
            for v in t:
                L = [k for k in u[misto[v]] if nf[k] @ nf[j] > cu]
                n = plocha[L].sum(0)
                n = n / (np.linalg.norm(n) or 1)
                k = (misto[v], *np.round(n * 24).astype(int))
                if k not in body:
                    body[k] = len(VP)
                    VP.append(P[v])
                    VN.append(n)
                r.append(body[k])
            ven.append(r)
        VP, VN = A(VP), A(VN)
        b = A([barva(p) for p in VP]) if callable(barva) else np.tile(A(barva, float), (len(VP), 1))
        aa = A([a(p) for p in VP]) if callable(a) else np.full(len(VP), float(a))
        f = 1 + sumek * (sum3(VP, 0.7, self.n % 7) + 0.6 * sum3(VP, 2.6))
        if spina is not None:
            f = f * (1 - np.clip(spina(VP), 0, 0.85))
        f = f * (1 - tma * np.exp(-np.maximum(VP[:, 1], 0) / 0.5)) * (0.86 + 0.14 * VN[:, 1])
        svit = aa > 0.95
        b = np.where(svit[:, None], b, b * f[:, None])
        self.P.append(VP), self.N.append(VN), self.B.append(np.column_stack([b, aa])), self.T.append(A(ven) + self.n), self.S.append(self._s)
        self.n += len(VP)
        return self

    def mat(self, m=None):
        """Od teď mají tělesa pevně daný povrch (číslo z js/povrch.js, 31 = okno); None = zase podle tvaru a barvy."""
        self._m = m
        return self

    def karta(self, num, koren, nahoru, vpravo, w, h, barva, n=None, a=0.10):
        """Obrázek s průhledností (3d/textury/karty.py) na čtverci w × h: koren = střed spodní hrany, nahoru a vpravo = směry, n = směr pro světlo."""
        v, u, k = A(nahoru, float), A(vpravo, float), A(koren, float)
        v = v / np.linalg.norm(v)
        u = u - v * (u @ v)
        u = u / (np.linalg.norm(u) or 1)
        P = A([k - u * w / 2, k + u * w / 2, k - u * w / 2 + v * h, k + u * w / 2 + v * h])
        m = np.cross(u, v) if n is None else A(n, float)
        m = m / (np.linalg.norm(m) or 1)
        self.P.append(P), self.N.append(np.tile(m, (4, 1))), self.B.append(np.tile(A([*barva, a], float), (4, 1)))
        self.T.append(A([(0, 1, 3), (0, 3, 2), (0, 3, 1), (0, 2, 3)]) + self.n), self.S.append(f'karta:{num}')
        self.n += 4
        return self

    # ---- tělesa ----
    def kvadr(self, s, r, barva, a=0.3, zk=0.04, toc=(0, 0, 0), uzsi=1.0, **k):
        """Kvádr se zkosenými hranami: s střed spodku, r (šířka, výška, hloubka), uzsi = zúžení nahoře."""
        w, h, d = r[0] / 2, r[1], r[2] / 2
        z = min(max(zk * 1.4, min(0.30, 0.10 * min(w * 2, h, d * 2))), w * 0.6, h * 0.4, d * 0.6)  # oblé hrany: zkosení a přes něj hladké stínování
        rez = lambda y, o, m: [(x * m, y, q * m) for x, q in ((w - o - z, d - o), (w - o, d - o - z), (w - o, -d + o + z), (w - o - z, -d + o), (-w + o + z, -d + o), (-w + o, -d + o + z), (-w + o, d - o - z), (-w + o + z, d - o))]
        P = rez(0, z, 1) + rez(z, 0, 1) + rez(h - z, 0, uzsi) + rez(h, z, uzsi) + [(0, 0, 0), (0, h, 0)]
        T = []
        for j in range(3):
            for i in range(8):
                x, y = j * 8 + i, j * 8 + (i + 1) % 8
                T += [(x, y, y + 8), (x, y + 8, x + 8)]
        for i in range(8):
            T += [(32, (i + 1) % 8, i), (33, 24 + i, 24 + (i + 1) % 8)]
        P = A(P, float)
        if not callable(a) and 0.3 < a < 0.58 and max(r) < 3.6 and self._m != 31:  # ručně tesaný kámen a dřevo nejsou dokonale rovné
            q, e = P + A(s, float), 0.03 * min(r)
            P = P + np.column_stack([sum3(q, 1.9, 3), 0.5 * sum3(q, 1.7, 8) * (P[:, 1] > 0.02), sum3(q, 1.9, 13)]) * min(e, 0.05)
        return self.pridej(self._toc(P, toc) + A(s, float), T, barva, a, max(62, k.pop('uhel', 0)), **k)

    @staticmethod
    def _toc(P, t):
        P = A(P, float)
        for os, u in ((0, t[0]), (1, t[1]), (2, t[2])):
            if u:
                i, j = ((1, 2), (2, 0), (0, 1))[os]
                P[:, i], P[:, j] = P[:, i] * cos(u) - P[:, j] * sin(u), P[:, i] * sin(u) + P[:, j] * cos(u)
        return P

    def rotace(self, profil, barva, a=0.3, n=12, s=(0, 0, 0), tvar=None, toc=0.0, uhel=40, sklon=(0, 0, 0), **k):
        """Soustružené těleso: profil [(poloměr, výška), …], tvar(u) = násobek poloměru po obvodu (4 hrany, žlábky)."""
        if tvar is None and not (n == 6 and uhel <= 25):  # krystaly a led zůstanou broušené, ostatní je kulaté
            n = max(n, 10)
        uhel = uhel if n == 6 else max(uhel, 58)
        P, T = [], []
        for r, y in profil:
            for i in range(n):
                f = 2 * pi * i / n + toc
                m = (tvar(f - toc) if tvar else 1) * max(r, 1e-3)
                P.append((sin(f) * m, y, cos(f) * m))
        for j in range(len(profil) - 1):
            for i in range(n):
                x, y = j * n + i, j * n + (i + 1) % n
                T += [(x, y, y + n), (x, y + n, x + n)]
        P += [(0, profil[0][1], 0), (0, profil[-1][1], 0)]
        m, j = len(P) - 2, (len(profil) - 1) * n
        for i in range(n):
            T += [(m, (i + 1) % n, i), (m + 1, j + i, j + (i + 1) % n)]
        return self.pridej(self._toc(P, sklon) + A(s, float), T, barva, a, uhel, **k)

    def trubka(self, body, barva, a=0.3, n=7, uhel=60, hrb=0.0, plochy=1.0, **k):
        """Ohnutá trubka [((x, y, z), r), …]: větve, kořeny, rohy, žebra, řetězy. hrb = nerovnosti."""
        if max(r for _, r in body) > 0.13:
            n, uhel = max(n, 9), max(uhel, 62)
        if n >= 7 and 3 <= len(body) <= 6:  # ohyby se zaoblí
            Q = [A((*b, r), float) for b, r in body]
            Q = [Q[0] * 2 - Q[1]] + Q + [Q[-1] * 2 - Q[-2]]
            L = []
            for i in range(1, len(Q) - 2):
                q0, q1, q2, q3 = Q[i - 1:i + 3]
                for t in (0, 0.5):
                    L.append(0.5 * (2 * q1 + (q2 - q0) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t * t + (3 * q1 - q0 - 3 * q2 + q3) * t ** 3))
            body = [(q[:3], max(0.004, q[3])) for q in L + [Q[-2]]]
        B = [A(b, float) for b, _ in body]
        d0 = B[1] - B[0]
        u = np.cross(d0, (0.31, 0.22, 0.9))
        P, T = [], []
        for j, (b, (_, r)) in enumerate(zip(B, body)):
            d = B[min(j + 1, len(B) - 1)] - B[max(0, j - 1)]
            d = d / np.linalg.norm(d)
            u = u - d * (u @ d)
            u /= np.linalg.norm(u)
            w = np.cross(d, u)
            for i in range(n):
                f = 2 * pi * i / n
                P.append(b + (u * cos(f) + w * sin(f) * plochy) * max(r, 0.002))
        P = A(P)
        if hrb:
            P = P + (P - np.repeat(A(B), n, 0)) * (hrb * fbm(P, 1.6, 2, self.n % 5))[:, None]
        for j in range(len(B) - 1):
            for i in range(n):
                x, y = j * n + i, j * n + (i + 1) % n
                T += [(x, y, y + n), (x, y + n, x + n)]
        P = list(P) + [B[0], B[-1]]
        m, j = len(P) - 2, (len(B) - 1) * n
        for i in range(n):
            T += [(m, (i + 1) % n, i), (m + 1, j + i, j + (i + 1) % n)]
        return self.pridej(P, T, barva, a, uhel, **k)

    def balvan(self, s, r, barva, a=0.42, sit=2, hrb=0.35, f=0.9, seed=0, hranaty=0.35, **k):
        """Kámen: koule zvlněná šumem a trochu seříznutá do ploch."""
        P, T = ico(sit)
        o = seed * 3.7 + self.n % 11
        m = 1 + hrb * fbm(P, f, 3 if sit < 3 else 4, o) + (0.10 * (0.4 - np.abs(sum3(P, f * 2.3, o + 5)) * 2) if sit > 2 else 0)
        rr = np.random.default_rng(int(seed * 100) + 3)
        for _ in range(7):
            g = rr.normal(size=3)
            g /= np.linalg.norm(g)
            x = (P * m[:, None]) @ g
            m = np.where(x > 0.78, m * (1 - 0.4 * hranaty * (x - 0.78) / np.maximum(x, 0.1)), m)
        Q = P * m[:, None] * A(r, float) + A(s, float)
        return self.pridej(Q, T, barva, a, max(78, k.pop('uhel', 0)), **k)

    def plocha(self, fn, nu, nv, barva, a=0.3, uhel=60, obe=False, **k):
        """Síť fn(u, v) → bod; přední strana je tam, kam ukazuje (du × dv). obe = vidět z obou stran."""
        P = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
        T = []
        for j in range(nv):
            for i in range(nu):
                x = j * (nu + 1) + i
                T += [(x, x + 1, x + nu + 2), (x, x + nu + 2, x + nu + 1)]
        self.pridej(P, T, barva, a, uhel, False, **k)
        if obe:
            self.pridej(P, [t[::-1] for t in T], barva, a, uhel, False, **k)
        return self

    def deska(self, obrys, tl, barva, a=0.3, s=(0, 0, 0), toc=(0, 0, 0), **k):
        """Rovinný tvar v rovině xy (proti směru hodin) vytažený do hloubky ±tl."""
        n = len(obrys)
        # zkosená hrana: přední a zadní obrys je o z menší než prostředek
        Q = A(obrys, float)
        smer = 1 if sum(Q[i][0] * Q[(i + 1) % n][1] - Q[(i + 1) % n][0] * Q[i][1] for i in range(n)) > 0 else -1
        e = np.roll(Q, -1, 0) - Q
        delky = np.linalg.norm(e, axis=1)
        z = min(0.45 * tl, 0.14, 0.22 * float(delky.min()))
        nn = A([e[:, 1], -e[:, 0]]).T / np.maximum(delky, 1e-9)[:, None] * smer
        o = nn + np.roll(nn, 1, 0)
        o = o / np.maximum((o ** 2).sum(1) / 2, 0.7)[:, None]
        V = Q - o * z
        P = [(x, y, tl) for x, y in V] + [(x, y, tl - z) for x, y in Q] + [(x, y, z - tl) for x, y in Q] + [(x, y, -tl) for x, y in V]
        T = []
        for i in range(n):
            j = (i + 1) % n
            for m in (0, n, 2 * n):
                T += [(m + i, m + i + n, m + j + n), (m + i, m + j + n, m + j)]
        for t in ear(obrys):
            T += [t, (t[2] + 3 * n, t[1] + 3 * n, t[0] + 3 * n)]
        return self.pridej(self._toc(P, toc) + A(s, float), T, barva, a, max(52, k.pop('uhel', 0)), **k)

    def vloz(self, d, s=(0, 0, 0), m=1.0, u=0.0, mb=1.0, sklon=(0, 0, 0)):
        for P, N, B, T, S in zip(d.P, d.N, d.B, d.T, d.S):
            self.S.append(S)
            zac = min(int(t.min()) for t in [T])
            M = A(m if isinstance(m, tuple) else (m, m, m), float)
            q, n = self._toc(self._toc(P * M, sklon), (0, u, 0)) + A(s, float), self._toc(self._toc(N / M, sklon), (0, u, 0))
            self.P.append(q), self.N.append(n / np.linalg.norm(n, axis=1)[:, None])
            c = B.copy()
            c[:, :3] *= np.where(B[:, 3:4] > 0.95, 1, mb)
            self.B.append(c), self.T.append(T - zac + self.n)
            self.n += len(P)
        return self

    def data(self, jmeno=''):
        P, N, B, T = np.concatenate(self.P), np.concatenate(self.N), np.concatenate(self.B), np.concatenate(self.T)
        assert len(P) < 65536, len(P)
        m = float(np.abs(P).max())
        q = np.zeros(len(P), dtype=[('p', '<i2', 3), ('n', 'i1', 3), ('_', 'u1'), ('b', 'u1', 4)])
        q['p'] = np.round(P / m * 32767)
        q['n'] = np.round(np.nan_to_num(N) * 127)
        q['b'] = np.column_stack([np.round(np.sqrt(np.clip(B[:, :3], 0, 1)) * 255), np.round(B[:, 3] * 255)])
        q['_'] = np.concatenate([povrch(jmeno, *x) for x in zip(self.S, self.P, self.B)])
        b = lambda x: base64.b64encode(x.tobytes()).decode()
        return {'n': len(P), 'm': round(m, 5), 'body': b(q), 'troj': b(T.astype('<u2').ravel())}, len(T)


for _f in ('kvadr', 'rotace', 'trubka', 'balvan', 'plocha', 'deska'):
    def _obal(f=getattr(Dil, _f), j=_f):
        def fn(self, *x, **k):
            self._s = j if self._m is None else f'm:{self._m}'
            r = f(self, *x, **k)
            self._s = 'volny'
            return r
        fn.__doc__ = f.__doc__
        return fn
    setattr(Dil, _f, _obal())

# čísla povrchů jako v js/povrch.js
SKALA_, KVADRY, KVADRY_H, HLADKY, SNIH_, DREVO_, KURA, KOV, LATKA, LISTI_ = 0, 1, 2, 3, 7, 9, 10, 11, 12, 13
STROMY = ('strom_', 'prastary', 'borovice', 'stena_lesa', 'korenovy', 'entmut', 'kmen_', 'mrtvy', 'zub_vez', 'parez')
SKALNI = ('skala_', 'hrana_', 'kamen_', 'suti_', 'jehla_', 'utes_', 'krapnik_', 'menhir', 'pahyl', 'hory', 'hora_', 'sopka', 'schod_skala', 'lavova_')


def povrch(jmeno, tvar, P, B):
    """Povrch každého bodu tělesa: číslo + 32 × směr vlákna dřeva (0 svisle, 1 podél x, 2 podél z)."""
    a, r = float(np.median(B[:, 3])), np.ptp(P, 0)
    b = B[:, :3].mean(0)
    hneda = b[0] / max(b[2], 1e-3)
    if tvar.startswith('karta:'):
        return (int(tvar[6:]) + 32 * (np.arange(len(P)) % 4)).astype(np.uint8)
    if tvar.startswith('m:'):
        p = int(tvar[2:])
        return np.full(len(P), p + 32 * ([1, 0, 2][int(np.argmax(r))] if p in (DREVO_, KURA) else 0), np.uint8)
    velke = sorted(r)[1] > 1.3
    if a > 0.95:
        p = HLADKY
    elif a < 0.06 or 0.14 <= a < 0.18:
        p = SNIH_ if a > 0.1 else HLADKY
    elif a < 0.24:
        p = LATKA
    elif a < 0.27 or 0.33 <= a < 0.348:
        p = LATKA if tvar in ('plocha', 'volny') else HLADKY
    elif jmeno.startswith(SKALNI):
        p = SKALA_
    elif jmeno.startswith(STROMY) and a < 0.58:
        p = KURA if tvar != 'kvadr' else DREVO_
    elif jmeno.startswith('kokon'):
        p = LATKA
    elif 0.348 <= a < 0.355:
        p = HLADKY  # kost
    elif 0.36 < a < 0.58 and 1.95 < hneda < 5:
        p = DREVO_
    elif 0.58 <= a < 0.69 or a >= 0.735:
        p = HLADKY if 0.795 < a < 0.825 else KOV
    elif 0.69 <= a:
        p = HLADKY  # led
    elif tvar == 'balvan' and 0.4 < a < 0.5 or tvar in ('plocha', 'volny') and 0.445 < a < 0.5:
        p = SKALA_
    elif a < 0.40 and velke:
        p = KVADRY_H
    elif 0.40 < a < 0.58 and velke and tvar != 'trubka':
        p = KVADRY
    else:
        p = HLADKY
    osa = [1, 0, 2][int(np.argmax(r))]
    v = np.full(len(P), p + 32 * (osa if p == DREVO_ or p == KURA and r.max() > 2.5 * r[1] else 0), np.uint8)
    v[(B[:, 3] > 0.06) & (B[:, 3] < 0.14)] = LISTI_
    return v


_ico = {}


def ico(n):
    if n in _ico:
        return _ico[n]
    g = (1 + 5 ** 0.5) / 2
    P = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]
    P = [A(p) / np.linalg.norm(p) for p in P]
    T = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(n):
        pul, V = {}, []

        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in pul:
                q = P[a] + P[b]
                P.append(q / np.linalg.norm(q))
                pul[k] = len(P) - 1
            return pul[k]
        for a, b, c in T:
            x, y, z = m(a, b), m(b, c), m(c, a)
            V += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        T = V
    _ico[n] = (A(P), A(T))
    return _ico[n]


def ear(L):
    """Rozdělí mnohoúhelník (proti směru hodin) na trojúhelníky."""
    I, T = list(range(len(L))), []
    k = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if sum(L[i][0] * L[(i + 1) % len(L)][1] - L[(i + 1) % len(L)][0] * L[i][1] for i in I) < 0:
        I.reverse()
    hlidej = 0
    while len(I) > 3 and hlidej < 2000:
        for q in range(len(I)):
            hlidej += 1
            a, b, c = I[q - 1], I[q], I[(q + 1) % len(I)]
            if k(L[a], L[b], L[c]) <= 1e-12:
                continue
            if any(k(L[a], L[b], L[x]) >= 0 and k(L[b], L[c], L[x]) >= 0 and k(L[c], L[a], L[x]) >= 0 for x in I if x not in (a, b, c)):
                continue
            T.append((a, b, c))
            I.pop(q)
            break
        else:
            break
    return T + ([tuple(I)] if len(I) == 3 else [])


# ---- mapa ----
PATA = {}  # místo → (drobnosti ke stěnám, kolik na jeden kus stěny); plní realne_dily.py
BREH = {}  # místo → (co roste na břehu vody, rozestup v m)


class Mapa:
    """Místnosti jsou obdélníky (x0, z0, x1, z1), které se na průchodech překrývají; po obvodu se samy postaví stěny."""

    def __init__(self, id, dily, seed=1):
        self.znama = []
        self.id, self.knih, self.r = id, dily, random.Random(seed)
        self.jm, self.dily, self.kusy, self.kruhy, self.ohne, self.M, self.vz = {}, [], [], [], [], [], []
        self.tvary, self.stromy, self.opary, self.mlhy, self.veci, self.saly, self.styl = [], [], [], [], [], [], []
        self.troj, self.vyrez = 0, []
        self.vysky = []  # u stoupajících míst pro každou místnost [osa, p0, h0, p1, h1], viz js/vyska.js
        self.prazdno = []  # [x, z, r] kam se nic nerozsype: start, boss, portály

    def dej(self, j, x, z, u=0.0, m=1.0, my=None, y=0.0, tint=None, kruh=None, dalka=False, volne=0, zem=True):
        """Postaví díl; kruh = poloměr překážky."""
        if j not in self.jm:
            d, t = self.knih[j]().data(j)
            self.jm[j] = (len(self.dily), t)
            self.dily.append(d)
        i, t = self.jm[j]
        self.troj += t
        if self.vysky and not dalka and zem:
            y += self.H(x, z)
        tint = tint if tint is not None else self.r.uniform(0.86, 1.14)
        self.kusy += [i, round(x * 100), round(z * 100), round(y * 100), round(u * 1000), round(m * 1000), round((my or m) * 1000), round(tint * 100), int(dalka)]
        if kruh:
            self.kruhy.append([round(x, 2), round(z, 2), round(kruh, 2), volne])

    def znak(self, j, x, z, u=0.0, m=1.0, kruh=None, **k):
        """Známé místo: postaví ho a na konci ohlásí, když se s ním něco kryje."""
        if kruh:
            self.znama.append((j, x, z, kruh))
        self.dej(j, x, z, u, m, kruh=kruh, **k)

    def ohen(self, x, z, y=1.4, sila=1.0):
        self.ohne.append([round(x, 2), round(z, 2), round(y + (self.H(x, z) if self.vysky else 0), 2), sila])

    def plocha(self, x0, z0, x1, z1, h, sal, svah=None):
        """Místnost ve výšce h; svah = (osa 0/1, p0, h0, p1, h1) schody."""
        self.vysky.append(list(svah) if svah else [0, 0, h, 1, h])
        return self.mistnost(x0, z0, x1, z1, None, sal)

    def H(self, x, z):
        """Výška země (stejný výpočet jako js/vyska.js)."""
        q = min(range(len(self.vysky)), key=lambda i: (max(self.M[i][0] - x, 0, x - self.M[i][2]) ** 2 + max(self.M[i][1] - z, 0, z - self.M[i][3]) ** 2, self.vysky[i][2] == self.vysky[i][4]))
        o, p0, h0, p1, h1 = self.vysky[q]
        return h0 + (h1 - h0) * max(0, min(1, ((z if o else x) - p0) / (p1 - p0)))

    def mistnost(self, x0, z0, x1, z1, styl, sal=None):
        self.M.append([x0, z0, x1, z1])
        self.styl.append(styl)
        if sal is not None:
            while len(self.saly) <= sal:
                self.saly.append([])
            self.saly[sal].append(len(self.M) - 1)
        return len(self.M) - 1

    def vzduch(self, x0, z0, x1, z1, styl=None):
        self.vz.append([x0, z0, x1, z1, styl])

    def tvar(self, t, x0, z0, x1=None, z1=None, r=0.0):
        self.tvary.append([t, x0, z0, x0 if x1 is None else x1, z0 if z1 is None else z1, r])

    def cesta(self, body, r=1.8):
        """Klikatá pěšina přes body; mezi nimi ji zavlní."""
        L = [body[0]]
        for (a, b), (c, d) in zip(body, body[1:]):
            l = math.hypot(c - a, d - b)
            n = max(1, round(l / 7))
            f = self.r.uniform(-1, 1) * min(2.2, l * 0.07)
            for i in range(1, n + 1):
                t = i / n
                o = f * sin(pi * t)
                L.append((a + (c - a) * t + (d - b) / (l or 1) * o, b + (d - b) * t - (c - a) / (l or 1) * o))
        for (a, b), (c, d) in zip(L, L[1:]):
            self.tvary.append([1, round(a, 2), round(b, 2), round(c, 2), round(d, 2), r])

    def uvnitr(self, x, z, okraj=0.0, vzduch=True):
        return any(a + okraj <= x <= c - okraj and b + okraj <= z <= d - okraj for a, b, c, d in self.M) or (vzduch and any(a <= x <= c and b <= z <= d for a, b, c, d, _ in self.vz))

    def _tvar(self, t, x, z):
        k, a, b, c, d, r = t
        if k == 5:
            return a < x < c and b < z < d
        l = (c - a) ** 2 + (d - b) ** 2
        u = max(0, min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)) if l else 0
        return math.hypot(x - a - (c - a) * u, z - b - (d - b) * u) < r

    def zem(self, x, z):
        """Co je v bodě: 'propast', 'voda', 'cesta' nebo ''."""
        if any(t[0] in (3, 5) and self._tvar(t, x, z) for t in self.tvary) and not any(t[0] == 4 and self._tvar(t, x, z) for t in self.tvary):
            return 'propast'
        if any(t[0] == 2 and self._tvar(t, x, z) for t in self.tvary):
            return 'voda'
        return 'cesta' if any(t[0] == 1 and self._tvar(t, x, z) for t in self.tvary) else ''

    def volno(self, x, z, r):
        if any(math.hypot(x - a, z - b) < r + c for a, b, c, v in self.kruhy if v != 1):
            return False
        if any(math.hypot(x - v[1], z - v[2]) < r + 3.2 for v in self.veci):
            return False
        # průchody mezi místnostmi musí zůstat volné
        for q in self._pruchody():
            if q[0] - r < x < q[2] + r and q[1] - r < z < q[3] + r:
                return False
        return True

    def _pruchody(self):
        if getattr(self, '_pn', -1) != len(self.M):
            self._pn, self._p = len(self.M), []
            for i, a in enumerate(self.M):
                for b in self.M[i + 1:]:
                    q = (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))
                    if q[2] - q[0] > 1 and q[3] - q[1] > 1:
                        s = min(q[2] - q[0], q[3] - q[1])
                        if s < 14:
                            self._p.append((q[0] - 2.2, q[1] - 2.2, q[2] + 2.2, q[3] + 2.2))
        return self._p

    def sal(self, x, z, w, h, styl, cislo=None):
        """Místnost podle středu a rozměru."""
        return self.mistnost(x - w / 2, z - h / 2, x + w / 2, z + h / 2, styl, cislo)

    def spoj(self, i, j, w=9, na=None, styl=None, cislo=None, pres=4):
        """Chodba mezi dvěma místnostmi: rovně, nebo do L, když spolu nesousedí v žádném směru. Vrátí poslední kus."""
        a, b = self.M[i], self.M[j]
        styl = styl or self.styl[i]
        x0, x1, z0, z1 = max(a[0], b[0]), min(a[2], b[2]), max(a[1], b[1]), min(a[3], b[3])
        if x1 - x0 >= w:
            c = (x0 + x1) / 2 if na is None else na
            return self.mistnost(c - w / 2, z1 - pres, c + w / 2, z0 + pres, styl, cislo)
        if z1 - z0 >= w:
            c = (z0 + z1) / 2 if na is None else na
            return self.mistnost(x1 - pres, c - w / 2, x0 + pres, c + w / 2, styl, cislo)
        # do L: z místnosti i po ose z, pak do strany do j
        cx, cz = (a[0] + a[2]) / 2, (b[1] + b[3]) / 2
        if b[1] > a[3]:
            self.mistnost(cx - w / 2, a[3] - pres, cx + w / 2, cz + w / 2, styl, cislo)
        else:
            self.mistnost(cx - w / 2, cz - w / 2, cx + w / 2, a[1] + pres, styl, cislo)
        return self.mistnost(cx - w / 2, cz - w / 2, b[0] + pres, cz + w / 2, styl, cislo) if b[0] > cx else self.mistnost(b[2] - pres, cz - w / 2, cx + w / 2, cz + w / 2, styl, cislo)

    def stred(self, i):
        a, b, c, d = self.M[i]
        return (a + c) / 2, (b + d) / 2

    def propast(self, x0, z0, x1, z1, styl, hrany, utes, presah=4.0):
        """Propast přes celý obdélník: Balrog nad ni smí (přesahuje do sousedních síní), nepřátelé ne.
        hrany = [(x0, z0, x1, z1, úhel)] okraje země, pod kterými se postaví útes."""
        self.vzduch(x0, z0 - presah, x1, z1 + presah, styl)
        self.tvar(5, x0, z0, x1, z1)
        for ax, az, bx, bz, u in hrany:
            self.hrana(ax, az, bx, bz, u, utes)

    def hrana(self, ax, az, bx, bz, u, utes):
        n = max(1, round(math.hypot(bx - ax, bz - az) / 6.5))
        for i in range(n):
            t = (i + 0.5) / n
            self.dej(utes + str(self.r.randrange(3)), ax + (bx - ax) * t - sin(u) * 0.3, az + (bz - az) * t - cos(u) * 0.3, u, 1.0, 1.0, -9.1)

    def nasyp(self, mi, dily, kolik, okraj=0.0, m=(0.8, 1.3), kruh=None, kde='', stred=None, u=None, y=0.0, pokusu=14, tint=None, my=None, rozestup=0.6):
        """Rozsype díly po místnosti; kde = '' mimo cestu, 'kraj' jen u stěn, 'vse' i na cestě. kruh = díl poloměru k měřítku."""
        a, b, c, d = self.M[mi]
        dily = [dily] if isinstance(dily, str) else dily
        for _ in range(kolik):
            for _ in range(pokusu):
                if kde == 'kraj':
                    x, z = self.r.uniform(a, c), self.r.uniform(b, d)
                    h = self.r.uniform(0.4, 3.2) + okraj
                    s = self.r.random() * (c - a + d - b)
                    if s < c - a:
                        z = b + h if self.r.random() < 0.5 else d - h
                    else:
                        x = a + h if self.r.random() < 0.5 else c - h
                else:
                    x, z = self.r.uniform(a + okraj, c - okraj), self.r.uniform(b + okraj, d - okraj)
                q = self.r.uniform(*m)
                R = (kruh or 0) * q
                kd = self.zem(x, z)
                if kruh and any((x - p[0]) ** 2 + (z - p[1]) ** 2 < (p[2] + R) ** 2 for p in self.prazdno):
                    continue
                if kd in ('propast', 'voda') or (kd == 'cesta' and kde != 'vse' and kruh) or not self.volno(x, z, R + rozestup if kruh else 0):
                    continue
                self.dej(self.r.choice(dily), x, z, self.r.uniform(0, 6.283) if u is None else u, q, None if my is None else q * self.r.uniform(*my), y, tint, R or None)
                break

    def rada(self, j, x0, z0, x1, z1, krok, u=None, m=1.0, kruh=None, vynech=(), ohen=None, y=0.0):
        """Řada dílů po úsečce."""
        l = math.hypot(x1 - x0, z1 - z0)
        n = max(1, round(l / krok))
        for i in range(n + 1):
            if i in vynech:
                continue
            x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
            if self.zem(x, z) == 'propast':
                continue
            self.dej(j, x, z, math.atan2(x1 - x0, z1 - z0) + pi / 2 if u is None else u, m, kruh=kruh, y=y)
            if ohen:
                self.ohen(x + ohen[0], z + ohen[2], ohen[1])

    def srovnej(self, presah=4.4):
        """Místnosti, které se překrývají jen málo, se protáhnou: Balrog i trollové projdou."""
        for i, a in enumerate(self.M):
            for j, b in enumerate(self.M):
                if i == j or (a[2] - a[0]) * (a[3] - a[1]) > (b[2] - b[0]) * (b[3] - b[1]):
                    continue
                for o in (0, 1):
                    q, w = min(a[o + 2], b[o + 2]) - max(a[o], b[o]), min(a[3 - o], b[3 - o]) - max(a[1 - o], b[1 - o])
                    if 0 < q < presah and w > 4.3:
                        a = list(a)
                        if a[o] < b[o]:
                            a[o + 2] += presah - q
                        else:
                            a[o] -= presah - q
                        self.M[i] = a

    def steny(self, styly):
        """styly: jméno → dict(dily=[…], krok, m=(od, do), y, venku=m za hranu, natoc=rozptyl, prez=[druhá řada dílů dál a výš]).
        Díl se dá na hranu, která nesousedí s jinou místností ani propastí."""
        self.srovnej()
        vsude = [(*q, self.styl[i], i) for i, q in enumerate(self.M)] + [(a, b, c, d, s, -1) for a, b, c, d, s in self.vz]
        for a, b, c, d, st, mi in vsude:
            if st is None or styly.get(st) is None:
                continue
            S = styly[st]
            for x0, z0, x1, z1, u in ((a, b, c, b, 0), (c, d, a, d, pi), (a, d, a, b, pi / 2), (c, b, c, d, -pi / 2)):
                l = math.hypot(x1 - x0, z1 - z0)
                n = max(1, round(l / S['krok']))
                nx, nz = sin(u), cos(u)
                for vrstva, dil in ((0, S['dily']), (1, S.get('prez'))):
                    if not dil:
                        continue
                    for i in range(n):
                        t = (i + 0.5 + (0.5 if vrstva else 0)) / n
                        x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
                        ven = S.get('venku', 0.4) + vrstva * S.get('dal2', 4.5)
                        # kus stěny se vynechá, jen když je celý uvnitř jiné místnosti
                        dx, dz = (x1 - x0) / l * l / n * 0.36, (z1 - z0) / l * l / n * 0.36
                        if any(self.uvnitr(x + k * dx - nx * 0.6, z + k * dz - nz * 0.6) for k in (-1, 0, 1)):
                            # u průchodu užší kus, kde se vejde
                            if vrstva or not S.get('uzsi'):
                                continue
                            for k in (-1, 0, 1):
                                qx, qz = x + k * dx * 0.93, z + k * dz * 0.93
                                w = l / n / 3
                                if any(self.uvnitr(qx + e * (x1 - x0) / l * w * 0.42 - nx * 0.6, qz + e * (z1 - z0) / l * w * 0.42 - nz * 0.6) for e in (-1, 0, 1)):
                                    continue
                                self.dej(S['uzsi'], qx - nx * ven, qz - nz * ven, u, w / S['sire_uzsi'], self.r.uniform(*S.get('m', (1, 1))), S.get('y', 0))
                            continue
                        r = S.get('natoc', 0)
                        k = l / n / S['sire'] if S.get('sire') else 1
                        if not vrstva:
                            self.pata(x, z, u, l / n)
                        self.dej(self.r.choice(dil), x - nx * ven + self.r.uniform(-r, r) * 1.5, z - nz * ven + self.r.uniform(-r, r) * 1.5, u + self.r.uniform(-r, r), self.r.uniform(*S.get('m', (1, 1))) * k, self.r.uniform(*S.get('my', S.get('m', (1, 1)))) * (1.25 if vrstva else 1), S.get('y', 0))

    def pata(self, x, z, u, sire):
        """Drobnosti u paty stěny (kamínky, tráva, kořeny, kosti): bez kolize, ať přechod zdi do země není rovná čára."""
        dily, hustota = PATA.get(self.id, ((), 0))
        if not dily:
            return
        for _ in range(int(hustota) + (self.r.random() < hustota % 1)):
            o, h = self.r.uniform(-0.5, 0.5) * sire, self.r.uniform(-0.15, 0.95)
            a, b = x + cos(u) * o + sin(u) * h, z - sin(u) * o + cos(u) * h
            if self.zem(a, b) not in ('propast', 'voda'):
                self.dej(self.r.choice(dily), a, b, self.r.uniform(0, 6.283), self.r.uniform(0.75, 1.35))

    def brehy(self):
        """Břehy vody a bažin: drny, rákos, kameny."""
        dily, krok = BREH.get(self.id, ((), 1))
        for t in [t for t in self.tvary if t[0] == 2] if dily else []:
            _, a, b, c, d, r = t
            l = math.hypot(c - a, d - b)
            for i in range(int((2 * l + 2 * pi * r) / krok)):
                f, u = self.r.uniform(0, 2 * pi), self.r.random()
                q = r + self.r.uniform(-1.3, 0.5)
                x, z = a + (c - a) * u + sin(f) * q, b + (d - b) * u + cos(f) * q
                if min(math.hypot(x - a - (c - a) * k / 8, z - b - (d - b) * k / 8) for k in range(9)) < r - 1.6 - l / 16:
                    continue
                if self.uvnitr(x, z, 0.5, False) and self.zem(x, z) not in ('propast', 'cesta'):
                    self.dej(self.r.choice(dily), x, z, self.r.uniform(0, 6.283), self.r.uniform(0.7, 1.35))

    def uloz(self, start, boss, vychod):
        self.brehy()
        for n, x, z, R in self.znama:
            for a, b, q, v in self.kruhy:
                if not v and math.hypot(a - x, b - z) > 0.05 and math.hypot(a - x, b - z) < 0.75 * (R + q):
                    print(self.id, 'Error: kryje se', n, (x, z), 'a', (a, b, q))
        z = lambda L: [[round(v, 2) if isinstance(v, float) else v for v in q] for q in L]
        for t in self.tvary:
            t[1:] = [round(v, 2) for v in t[1:]]
        D = dict(dily=self.dily, kusy=self.kusy, mistnosti=z(self.M), saly=self.saly, vzduch=[z([q[:4]])[0] for q in self.vz], kruhy=self.kruhy, ohne=self.ohne, tvary=self.tvary, stromy=z(self.stromy), opary=z(self.opary), mlhy=z(self.mlhy), veci=z(self.veci), start=[round(v, 3) for v in start], boss=boss, vychod=vychod)
        if self.vysky:
            D['vysky'] = z(self.vysky)
        if getattr(self, 'diry', None):  # první dungeon: skřeti lezou z děr a síně jdou za sebou (boj.js)
            D['diry'] = self.diry
            del D['saly'], D['boss'], D['vychod']
        D['truhly'] = truhly.najdi(D, self.id)
        cil = KOREN / 'modely' / 'mista'
        cil.mkdir(exist_ok=True)
        s = cil / (self.id + '.json')
        s.write_text(json.dumps(D, separators=(',', ':')), encoding='utf-8')
        self.zkouska(start, boss, vychod)
        print(f'{self.id}: {len(self.kusy) // 9} kusu z {len(self.dily)} dilu, {self.troj // 1000}k troj., {len(self.M)} mistnosti, {len(self.kruhy)} prekazek, {len(self.ohne)} ohnu, {s.stat().st_size // 1024} kB', flush=True)

    def zkouska(self, start, boss, vychod):
        """Ze startu se musí dát dojít po zemi do všech částí, k bossovi i k portálům (mřížka 0,5 m, silný nepřítel 1 m)."""
        M = self.M
        x0, z0 = min(m[0] for m in M), min(m[1] for m in M)
        w, h = int((max(m[2] for m in M) - x0) * 2) + 2, int((max(m[3] for m in M) - z0) * 2) + 2
        ok = np.zeros((h, w), bool)
        X, Z = np.meshgrid(x0 + np.arange(w) / 2, z0 + np.arange(h) / 2)
        for a, b, c, d in M:
            ok |= (X > a + 1.6) & (X < c - 1.6) & (Z > b + 1.6) & (Z < d - 1.6)
        for a, b, r, v in self.kruhy:
            if v != 1:
                ok &= (X - a) ** 2 + (Z - b) ** 2 > (r + 0.95) ** 2
        g = lambda x, z: (int(round((z - z0) * 2)), int(round((x - x0) * 2)))
        vid = np.zeros_like(ok)
        fr = [g(start[0], start[1])]
        assert ok[fr[0]], f'{self.id}: start stoji v prekazce'
        vid[fr[0]] = True
        while fr:
            nn = []
            for j, i in fr:
                for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (j + a, i + b)
                    if 0 <= q[0] < h and 0 <= q[1] < w and ok[q] and not vid[q]:
                        vid[q] = True
                        nn.append(q)
            fr = nn
        spatne = [(i, m) for i, m in enumerate(M) if not (lambda a, b: vid[a[0]:b[0], a[1]:b[1]].any())(g(m[0] + 5 * (m[2] - m[0] > 16), m[1] + 5 * (m[3] - m[1] > 16)), g(m[2] - 5 * (m[2] - m[0] > 16), m[3] - 5 * (m[3] - m[1] > 16)))]
        if spatne:
            print(f'{self.id}: nedosazitelne mistnosti', spatne, 'kruhy u nich', [k for k in self.kruhy if k[3] != 1 and spatne[0][1][0] - 3 < k[0] < spatne[0][1][2] + 3 and spatne[0][1][1] - 3 < k[1] < spatne[0][1][3] + 3][:12])
        for jm, x, z in (('boss', *boss), ('vychod', *vychod[:2]), ('kolo', *vychod[2:])):
            assert vid[g(x, z)], f'{self.id}: {jm} neni dosazitelny'
        for i, m in enumerate(M):
            a, b = g(m[0], m[1]), g(m[2], m[3])
            assert vid[a[0]:b[0], a[1]:b[1]].any(), f'{self.id}: mistnost {i} {m} neni dosazitelna'


def uloz_vec(jmeno, d):
    """Díl jako „nepřítel“, který se dá rozbít: formát modely/nep, stojí na místě."""
    P, N, B, T = np.concatenate(d.P), np.concatenate(d.N), np.concatenate(d.B), np.concatenate(d.T)
    k = 0.5  # polovina velikosti, vel v druhy.js je dvojnásobná
    q = np.zeros(len(P), dtype=[('p', '<i2', 3), ('d', 'u1'), ('w', 'u1'), ('n', 'i1', 3), ('_', 'u1'), ('b', 'u1', 4)])
    assert np.abs(P * k).max() < 3.27
    if len(d.P) > 1 and getattr(d, 'viko', None):  # část, která se otáčí kolem kloubu 1 (víko truhly)
        od = sum(len(p) for p in d.P[:d.viko[0]])
        q['d'][od:], q['w'][od:] = 1, 255
    q['p'], q['n'] = np.round(P * k * 10000), np.round(np.nan_to_num(N) * 127)
    q['b'] = np.column_stack([np.round(np.sqrt(np.clip(B[:, :3], 0, 1)) * 255), np.round(B[:, 3] * 255)])
    b = lambda x: base64.b64encode(x.tobytes()).decode()
    s = KOREN / 'modely' / 'nep' / (jmeno + '.json')
    s.write_text(json.dumps({'n': len(P), 'body': b(q), 'troj': b(T.astype('<u2').ravel()), 'klouby': [[0, 0, 0], [v * k for v in d.viko[1]] if getattr(d, 'viko', None) else [0, 0, 0]] + [[0, 0, 0]] * 8}, separators=(',', ':')), encoding='utf-8')
    print(f'{jmeno}: {len(T)} troj., {s.stat().st_size // 1024} kB', flush=True)
