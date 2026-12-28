"""Hra 2 – postavy na dvou nohách: skurut-haj, trpaslíci, elfové, Gondor, Harad, nazgúl, duch a bossové (Gandalf, Saruman, Glorfindel, Aragorn…).

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/nepratele/lide.py -- [jména] [--foto soubor.png]
Bez jmen vyrobí všechny. Uloží modely/nep/<jméno>.json. Pomůcky a formát: telo.py. Předlohy: popisy z knih a vzhled z filmů.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from telo import *

KOZE, TMKOZE, ZELEZO, OCELB, ZLATO, STRIBRO = (0.075, 0.038, 0.020), (0.030, 0.018, 0.012), (0.10, 0.09, 0.085), (0.34, 0.35, 0.38), (0.55, 0.32, 0.08), (0.55, 0.57, 0.62)
PLET, OCI, DREVO = (0.36, 0.20, 0.13), (0.55, 0.52, 0.46), (0.085, 0.048, 0.026)


class Clovek(Model):
    """Stavebnice: sx, sz = šířka a výška, t = tloušťka končetin, hh = velikost hlavy, uchop = jak drží zbraň (mec, obe)."""

    def __init__(s, jmeno, sx=1.0, sz=1.0, t=1.0, hh=1.0, uchop='mec', shrb=0.0):
        s.sx, s.sz, s.t, s.hh, s.uchop, s.shrb = sx, sz, t, hh * 1.08, uchop, shrb
        q = s.q
        s.lok = {-1: q(-0.30, 0.03, 1.17), 1: q(0.30, 0.03, 1.17)}
        s.dl = {-1: q(-0.05, -0.33, 1.00), 1: q(0.05, -0.41, 1.07)} if uchop == 'obe' else {-1: q(-0.28, -0.23, 1.06), 1: q(0.28, -0.23, 1.06)}
        kl = [q(0, 0, 0.93), q(0, 0, 1.50), q(-0.205, 0, 1.425), q(0.205, 0, 1.425), q(-0.10, 0, 0.93), q(0.10, 0, 0.93), q(-0.115, -0.02, 0.50), q(0.115, -0.02, 0.50), s.lok[-1], s.lok[1]]
        super().__init__(jmeno, [tuple(v) for v in kl])
        s.blato = 0.42 * sz

    def q(s, x, y, z):  # míry normálního člověka → tahle postava
        return V((x * s.sx, y * (1 + (s.sx - 1) * 0.6) - s.shrb * hl(0.95, 1.7, z), z * s.sz))

    def h(s, x, y, z):  # míry hlavy (střed krku 1,50)
        o = s.q(0, 0, 1.50)
        return V((x * s.hh, o.y + y * s.hh, o.z + (z - 1.50) * s.hh))

    # ---- tělo ----
    def trup(s, barva, povrch=None, a=0.3, r=1.0, troj=900, bricho=0.0):
        t = s.hmota(0, barva, povrch or kuze(), a, troj, 0.012)
        q, w = s.q, s.sx * r
        t.k(q(0, 0.005, 0.95), (0.155 * w, 0.115 * w, 0.10 * s.sz)), t.k(q(0, 0, 1.10), (0.140 * w, 0.105 * w, 0.12 * s.sz)), t.k(q(0, -0.01, 1.29), (0.180 * w, 0.130 * w, 0.165 * s.sz))
        t.obe(q(0.085, -0.075, 1.33), (0.085 * w, 0.055 * w, 0.07)), t.obe(q(0.10, 0.06, 1.34), (0.09 * w, 0.06 * w, 0.10))
        t.kost((q(-0.18, 0, 1.420), 0.058 * w), (q(-0.07, 0.01, 1.468), 0.058 * w), (q(0.07, 0.01, 1.468), 0.058 * w), (q(0.18, 0, 1.420), 0.058 * w))
        if bricho:
            t.k(q(0, -0.05, 1.05), (0.17 * w, 0.13 * w * bricho, 0.14 * s.sz))
        t.hotovo()

    def nohy(s, barva, bota=TMKOZE, vys=0.42, r=1.0, bosy=False, troj=520, povrch=None):
        for n, c in ((-1, 6), (1, 7)):
            t = s.hmota(c, lambda p: mix(bota, barva, hl(vys * s.sz - 0.02, vys * s.sz + 0.02, p.z)), povrch or zahyby(5, 0.005, 0.1, 0.9, (n * 0.11 * s.sx, 0)), 0.28, troj, 0.011, 5, lambda p: hl(0.60 * s.sz, 0.42 * s.sz, p.z))
            q, w = s.q, s.t * r
            t.kost((q(n * 0.10, 0, 0.92), 0.090 * w), (q(n * 0.112, -0.012, 0.70), 0.080 * w), (q(n * 0.115, -0.02, 0.50), 0.060 * w), (q(n * 0.115, 0.012, 0.34), 0.060 * w), (q(n * 0.115, 0.02, 0.09), 0.043 * w))
            t.k(q(n * 0.115, 0.045, 0.36), (0.048 * w, 0.05 * w, 0.10)), t.k(q(n * 0.12, -0.05, 0.035), (0.050 * w, 0.115 * w, 0.040)), t.k(q(n * 0.12, -0.13, 0.03), (0.046 * w, 0.055 * w, 0.030)), t.k(q(n * 0.115, 0.03, 0.045), 0.048 * w)
            t.hotovo()
            if not bosy:
                s.loft([(q(n * 0.115, 0.005, vys - 0.03), 0.070 * w, 0.074 * w), (q(n * 0.115, 0.005, vys + 0.01), 0.074 * w, 0.078 * w)], mix(bota, KOZE, 0.6), c, 0.25, 12, konce=True)

    def ruce(s, barva, ruka=PLET, r=1.0, povrch=None, a=0.28, od=0.0, troj=560):
        """Celé paže s dlaní a prsty; ruka = barva dlaně (rukavice)."""
        for n, c in ((-1, 8), (1, 9)):
            lok, dl, ram, w = s.lok[n], s.dl[n], s.q(n * 0.205, 0, 1.425), s.t * r
            os, op = (dl - lok).normalized(), (lok - ram).normalized()
            st = (os + op).normalized()
            t = s.hmota(c, lambda p: mix(barva, ruka, hl(-0.045, -0.02, (p - dl).dot(os))) if (p - lok).dot(st) > 0 else barva, povrch or zahyby(5, 0.004, 1.0, 1.4, (n * 0.25, 0)), a, troj, 0.009, 4, lambda p: hl(-0.05, 0.05, (p - lok).dot(st)))
            t.kost((ram, 0.070 * w), (ram.lerp(lok, 0.5), 0.060 * w), (lok, 0.047 * w), (lok.lerp(dl, 0.35), 0.050 * w), (dl - os * 0.05, 0.034 * w))
            t.k(ram.lerp(lok, 0.45) + V((0, -0.022, 0)), (0.045 * w, 0.045 * w, 0.075))
            t.k(dl, (0.036 * w, 0.042 * w, 0.036 * w))
            for i in range(4):  # prsty sevřené kolem zbraně
                b = dl + os * 0.012 + V((n * 0.014, -0.004, 0.032 - 0.021 * i)) * w
                t.kost((b, 0.013 * w), (b + os * 0.040 * w, 0.0125 * w), (b + os * 0.034 * w + V((-n * 0.030, 0, 0)) * w, 0.0115 * w))
            t.kost((dl + V((-n * 0.025, 0, 0.025)) * w, 0.015 * w), (dl + os * 0.045 * w + V((-n * 0.030, 0, 0.034)) * w, 0.012 * w))
            t.hotovo()

    # ---- hlava ----
    def hlava(s, plet=PLET, oci=OCI, zornice=(0.02, 0.03, 0.05), typ='clovek', stari=0.0, sviti=False, troj=1300):
        h, k_ = s.h, s.hh
        oko = [h(n * 0.031, -0.090, 1.681) for n in (-1, 1)]
        ork = typ == 'ork'
        du = [(o, (0.0185 * k_, 0.020 * k_, 0.0105 * k_)) for o in oko] + [(h(n * 0.0085, -0.121, 1.636), (0.0055 * k_, 0.020 * k_, 0.006 * k_)) for n in (-1, 1)]
        if ork:
            du.append((h(0, -0.108, 1.603), (0.036 * k_, 0.030 * k_, 0.012 * k_)))
        v1, v2 = kuze(0.55 + stari, 2.0), srst(0.002, 1)

        def pov(p, n):
            a, b = v1(p, n)
            d = min((p - o).length for o in oko) / k_
            r = math.exp(-((sin(d * 520 + 3 * sum3(p, 30))) / 0.5) ** 2) * hl(0.052, 0.030, d) * hl(0.014, 0.022, d) * (0.3 + stari)
            return a - 0.0022 * r, b * 0.8 + 0.6 * r

        def bar(p):
            c = plet
            d = min((p - o).length for o in oko) / k_
            c = mix(c, tuple(x * (0.25 if ork else 0.50) for x in plet), hl(0.032, 0.014, d))
            z = (p.z - h(0, 0, 0).z) / k_
            if p.y < h(0, -0.075, 0).y and abs(p.x) < 0.035 * k_:
                c = mix(c, (0.03, 0.012, 0.010) if ork else (0.22, 0.075, 0.055), hl(0.014, 0.004, abs(z - 1.612)))
            return mix(c, tuple(x * 0.8 for x in plet), hl(1.58, 1.50, z))
        t = s.hmota(1, bar, pov, 0.16, troj, 0.0052 * k_, 5, lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), du)
        r = lambda *x: tuple(y * k_ for y in x)
        t.kost((h(0, 0.012, 1.45), (0.062 if ork else 0.052) * k_ * s.t), (h(0, 0.0, 1.59), (0.060 if ork else 0.049) * k_))
        t.k(h(0, 0.005, 1.705), r(0.076, 0.094, 0.090)), t.k(h(0, -0.035, 1.645), r(0.064, 0.064, 0.066))
        t.k(h(0, -0.045, 1.608), r(0.053, 0.056, 0.045)), t.k(h(0, -0.086, 1.580), r(0.024, 0.020, 0.018)), t.obe(h(0.050, -0.015, 1.612), r(0.018, 0.036, 0.034))
        t.obe(h(0.043, -0.071, 1.652), r(0.024, 0.022, 0.017)), t.obe(h(0.031, -0.092, 1.702), r(0.028, 0.015, 0.009), (0, 0.20 if ork else -0.12, 0.25))
        t.kost((h(0, -0.094, 1.694), 0.0105 * k_), (h(0, -0.112, 1.660), 0.0115 * k_), (h(0, -0.120 if not ork else -0.112, 1.643), (0.0140 if not ork else 0.019) * k_))
        t.obe(h(0.011, -0.110, 1.640), r(0.0095, 0.013, 0.0085))
        t.k(h(0, -0.097, 1.619), r(0.026, 0.012, 0.0065)), t.k(h(0, -0.094, 1.604 if not ork else 1.589), r(0.022, 0.013, 0.0075))
        if ork:
            t.k(h(0, -0.070, 1.580), r(0.050, 0.040, 0.030)), t.obe(h(0.030, -0.100, 1.706), r(0.034, 0.018, 0.013), (0, 0.32, 0.2))
        if typ == 'elf':
            for n in (-1, 1):
                t.kost((h(n * 0.076, 0.0, 1.655), 0.012 * k_), (h(n * 0.087, 0.014, 1.700), 0.0095 * k_), (h(n * 0.090, 0.032, 1.742), 0.004 * k_))
        elif ork:
            for n in (-1, 1):
                t.kost((h(n * 0.074, 0.0, 1.655), 0.014 * k_), (h(n * 0.105, 0.022, 1.690), 0.008 * k_), (h(n * 0.128, 0.040, 1.705), 0.004 * k_))
        else:
            t.obe(h(0.079, 0.004, 1.665), r(0.007, 0.018, 0.027), (0, 0, 0.3))
        t.hotovo()
        for n, o in zip((-1, 1), oko):
            st = o + V((0, 0.012 * k_, 0))
            s.koule(st, 0.0135 * k_, oci, 1, 1.0 if sviti else 0.55, 9)
            if not sviti:
                s.koule(st + V((0, -0.0088, 0)) * k_, 0.0062 * k_, zornice, 1, 0.6, 7)
        if ork:
            for i in range(7):
                x = -0.026 + 0.0087 * i
                for z, d in ((1.613, -0.014), (1.592, 0.013)):
                    s.trn(h(x, -0.098 + abs(x) * 0.5, z), h(x * 1.05, -0.104 + abs(x) * 0.5, z + d), 0.0044 * k_, (0.30, 0.23, 0.12), 1, n=5)

    def vlasy(s, barva, dolu=1.40, sire=1.0, vpredu=0.0, celo=1.745, troj=700, sila=0.007):
        """Vlasy na temeni a za ušima až do výšky dolu."""
        t = s.hmota(1, barva, srst(sila, 1.2), 0.22, troj, 0.0085, 3, lambda p: 0.25 + 0.75 * hl(s.h(0, 0, 1.42).z, s.h(0, 0, 1.60).z, p.z))
        h, k = s.h, s.hh
        r = lambda *x: tuple(y * k for y in x)
        t.k(h(0, 0.010, 1.722), r(0.086, 0.096, 0.088)), t.k(h(0, 0.050, 1.660), r(0.080 * sire, 0.062, 0.090))
        n = max(2, int((1.68 - dolu) / 0.05))
        for i in range(n + 1):
            z = 1.68 + (dolu - 1.68) * i / n
            t.k(h(0, 0.062 + 0.030 * i / n, z), r((0.082 + 0.030 * i / n) * sire * (1 - 0.35 * (i == n)), 0.038, 0.050))
            if z > 1.40:
                t.obe(h((0.078 + 0.012 * i / n) * sire, 0.022 - vpredu * 0.05, z), r(0.017, 0.040, 0.045))
        t.hotovo()

    def vous(s, barva, dolu=1.30, sire=1.0, troj=700, knir=True, sila=0.007):
        t = s.hmota(1, barva, srst(sila, 1.3), 0.22, troj, 0.0075, 3, lambda p: 0.35 + 0.65 * hl(dolu, 1.60, p.z / s.sz))
        h, k = s.h, s.hh
        r = lambda *x: tuple(y * k for y in x)
        t.obe(h(0.052 * min(1.2, sire), -0.030, 1.615), r(0.020, 0.040, 0.046)), t.k(h(0, -0.080, 1.578), r(0.046 * sire, 0.032, 0.030))
        n = max(2, int((1.57 - dolu) / 0.035))
        for i in range(n + 1):
            u = i / n
            t.k(h(0, -0.092 - 0.045 * min(1, u * 2) , 1.575 + (dolu - 1.575) * u), r((0.052 - 0.036 * u) * sire, 0.030 * (1 - 0.45 * u), 0.034))
        if knir:
            for n_ in (-1, 1):
                t.kost((h(n_ * 0.006, -0.112, 1.627), 0.0095 * k), (h(n_ * 0.030, -0.103, 1.616), 0.0095 * k), (h(n_ * 0.046, -0.090, 1.578), 0.0070 * k))
        t.hotovo()
        s.oboci(barva)

    def oboci(s, barva, tl=0.007):
        t = s.hmota(1, barva, srst(0.003, 1.6), 0.2, 90, 0.004, 1)
        for n in (-1, 1):
            t.kost((s.h(n * 0.012, -0.106, 1.702), tl * s.hh), (s.h(n * 0.034, -0.104, 1.710), tl * s.hh), (s.h(n * 0.054, -0.086, 1.702), tl * 0.7 * s.hh))
        t.hotovo()

    # ---- oděv ----
    def roucho(s, barva, z0=0.03, z1=1.02, r0=0.30, r1=0.155, k=9, sila=0.022, a=0.25, troj=1500, cipy=0.0, ry=0.85, rozhal=0.0):
        """Sukně nebo dlouhý šat od pasu dolů; při chůzi se hýbe s nohama."""
        q = s.q
        t = s.hmota(lambda p: 4 if p.x < 0 else 5, barva, zahyby(k, sila, z0 * s.sz, z1 * s.sz), a, troj, 0.013, 5, lambda p: 0.62 * hl(z1 * s.sz, (z0 * 0.5 + z1 * 0.5) * s.sz, p.z) * hl(0.02, 0.13, abs(p.x)))
        n = 34
        for i in range(n + 1):
            u = i / n
            f = r1 + (r0 - r1) * u ** 0.8
            t.k(q(0, 0.02 * u, z1 + (z0 + 0.05 - z1) * u), (f * s.sx, f * ry * s.sx, 0.055))
        t.hotovo()

    def plast(s, barva, dolu=0.10, sirka=0.34, a=0.22, cipy=0.03, rub=None, odstup=0.16, ram=1.46, zada=0.075):
        """Plášť přes záda."""
        nah = random.Random(len(s.jmeno))
        rozt = [nah.random() for _ in range(40)]

        def fn(u, v):
            f = (u - 0.5) * 2
            sir = (0.205 + (sirka - 0.205) * v ** 0.7)
            y = zada + (odstup - 0.03) * v ** 0.8 - 0.105 * abs(f) ** 2.4 * (1 - 0.3 * v) + 0.028 * v * sin(f * 9 + 0.6) + 0.012 * v * sin(f * 21)
            z = ram + (dolu - ram) * v - 0.05 * abs(f) ** 2 * (1 - v) + cipy * v ** 6 * (rozt[int(u * 14)] - 0.2)
            return s.q(f * sir, y, z)
        s.latka(fn, 22, 16, barva, 0, a, 1.0, 0.007, rub)

    def pelerina(s, barva, dolu=1.16, r=1.0, k=9, sila=0.012, troj=800, povrch=None):
        """Látka přes ramena a hruď (pod kápí nebo vousy)."""
        t = s.hmota(0, barva, povrch or zahyby(k, sila, dolu * s.sz, 1.46 * s.sz), 0.25, troj, 0.012, 7)
        q = s.q
        for i in range(12):
            u = i / 11
            t.k(q(0, 0.01, 1.475 + (dolu - 1.475) * u), ((0.085 + 0.190 * u ** 0.55) * s.sx * r, (0.080 + 0.085 * u ** 0.6) * s.sx * r, 0.040))
        t.hotovo()

    def pas(s, barva=KOZE, z=1.00, r=0.168, spona=OCELB, sirka=0.05, ry=0.80):
        q = s.q
        s.loft([(q(0, 0, z - sirka / 2), r * s.sx, r * ry * s.sx), (q(0, 0, z), (r + 0.007) * s.sx, (r * ry + 0.007) * s.sx), (q(0, 0, z + sirka / 2), r * s.sx, r * ry * s.sx)], barva, 0, 0.3, 22)
        if spona:
            s.koule(q(0, -(r * ry + 0.006), z), (0.030, 0.014, 0.026), spona, 0, OCEL, 8)

    def kapuce(s, barva, hlub=0.02, troj=900, spicka=0.0, okraj=None, povrch=None):
        """Hluboká kápě, uvnitř tma."""
        h, k = s.h, s.hh
        r = lambda *x: tuple(y * k for y in x)
        t = s.hmota(1, barva, povrch or zahyby(7, 0.006, 1.4, 1.8), 0.25, troj, 0.0095, 4, lambda p: hl(h(0, 0, 1.42).z, h(0, 0, 1.60).z, p.z), [(h(0, -0.135 - hlub, 1.660), r(0.074, 0.125, 0.105))])
        t.k(h(0, 0.012, 1.705), r(0.112, 0.125, 0.112)), t.k(h(0, -0.055 - hlub, 1.690), r(0.098, 0.085, 0.112)), t.k(h(0, 0.01, 1.590), r(0.110, 0.110, 0.090))
        t.k(h(0, 0.015, 1.49), r(0.150 * s.sx, 0.120, 0.060)), t.k(h(0, 0.085 + spicka, 1.735 - spicka), r(0.055, 0.06 + spicka, 0.055))
        t.hotovo()
        s.koule(h(0, -0.050 - hlub * 0.3, 1.655), r(0.070, 0.050, 0.092), okraj or (0.0008, 0.0006, 0.0008), 1, 0.0, 12)

    # ---- zbroj: hladké kované pláty ----
    def kyrys(s, barva=OCELB, a=KOV, povrch=None, r=1.0, troj=900, z0=1.03):
        q, w = s.q, s.sx * r
        t = s.hmota(0, barva, povrch or hladky, a, troj, 0.011, 5)
        # jeden hladký plát: široká hruď se plynule zužuje k pasu, uprostřed hřeben
        for i in range(9):
            u = i / 8
            zz = 1.385 + (z0 + 0.03 - 1.385) * u
            sir = 0.186 + 0.012 * sin(pi * min(1, u * 2.2)) - 0.034 * hl(0.25, 1.0, u)
            hl_ = 0.128 + 0.026 * sin(pi * min(1, u * 1.5)) - 0.012 * u
            t.k(q(0, -0.006, zz), (sir * w, hl_ * w, 0.062 * s.sz))
        t.obe(q(0.075, -0.088, 1.335), (0.085 * w, 0.052 * w, 0.080)), t.k(q(0, 0.05, 1.34), (0.18 * w, 0.105 * w, 0.11))
        if not getattr(s, 'vesta', False):
            t.kost((q(0, -0.140 * r, 1.40), 0.014 * w), (q(0, -0.158 * r, 1.30), 0.017 * w), (q(0, -0.140 * r, z0 + 0.03), 0.013 * w))
        t.hotovo()
        for z, f in ((z0 + 0.035, 1.0), (z0 - 0.005, 1.045), (z0 - 0.045, 1.09)):  # pružné pláty přes břicho
            s.loft([(q(0, -0.004, z - 0.026), 0.176 * w * f, 0.146 * w * f), (q(0, -0.004, z), 0.172 * w * f, 0.142 * w * f), (q(0, -0.004, z + 0.024), 0.156 * w * f, 0.126 * w * f)], barva, 0, a, 24, uhel=60)
        if getattr(s, 'vesta', False):  # bez hřebene a límce
            return
        s.loft([(q(0, 0.012, 1.425), 0.118 * w, 0.108 * w), (q(0, 0.010, 1.460), 0.092 * w, 0.090 * w), (q(0, 0.008, 1.500), 0.078 * w, 0.082 * w), (q(0, 0.008, 1.508), 0.084 * w, 0.088 * w)], barva, 0, a, 20, uhel=60)  # límec

    def ramena(s, barva=OCELB, a=KOV, r=1.0, vrstev=3, trny=0, povrch=None, tb=None):
        for n, c in ((-1, 2), (1, 3)):
            for i in range(vrstev):
                o = s.q(n * (0.222 + 0.016 * i), 0, 1.440 - 0.048 * i)
                f = r * s.sx * (1 - 0.06 * i)
                s.loft([(o + V((0, 0, -0.050)), 0.098 * f, 0.108 * f), (o + V((0, 0, -0.012)), 0.094 * f, 0.104 * f), (o + V((-n * 0.012, 0, 0.026)), 0.072 * f, 0.082 * f), (o + V((-n * 0.025, 0, 0.046)), 0.028 * f, 0.036 * f)], barva, c, a, 16, uhel=65)
            for i in range(trny):
                y = (i - (trny - 1) / 2) * 0.055
                b = s.q(n * 0.27, y, 1.455)
                s.trn(b, b + V((n * 0.10, y * 0.5, 0.10 + 0.03 * (i % 2))) * r, 0.018 * r, tb or barva, c, (n * 0.02, 0, -0.01), 7, a)

    def natepnik(s, barva=OCELB, a=KOV, r=1.0, od=0.12, do=0.80):
        for n, c in ((-1, 8), (1, 9)):
            lok, dl = s.lok[n], s.dl[n]
            os = (dl - lok).normalized()
            f = s.t * r
            s.loft([(lok.lerp(dl, od + (do - od) * u), k * f, k * f) for u, k in ((0, 0.066), (0.06, 0.069), (0.5, 0.058), (0.94, 0.046), (1, 0.049))], barva, c, a, 14, os, uhel=60)

    def holene(s, barva=OCELB, a=KOV, r=1.0):
        q = s.q
        for n, c in ((-1, 6), (1, 7)):
            f = s.t * r
            s.loft([(q(n * 0.115, y, z), k * f, k * 1.08 * f) for z, y, k in ((0.12, 0.018, 0.055), (0.15, 0.016, 0.053), (0.32, 0.006, 0.073), (0.44, -0.010, 0.072), (0.47, -0.012, 0.074))], barva, c, a, 14, uhel=60)
            s.koule(q(n * 0.115, -0.065 * f, 0.505), (0.046 * f, 0.034 * f, 0.056), barva, c, a, 10)

    def strevice(s, barva=OCELB, a=KOV, spic=0.05, r=1.0):
        """Plátové boty: šupiny přes nárt a špička."""
        for n, c in ((-1, 6), (1, 7)):
            f = s.t * r
            for i in range(5):
                u = i / 4
                y = 0.035 - 0.150 * u
                h_ = 0.098 - 0.046 * u
                s.loft([(s.q(n * 0.12, y + 0.026, 0.0), 0.060 * f * (1 - 0.18 * u * u), h_ * 1.04), (s.q(n * 0.12, y - 0.030, 0.0), 0.061 * f * (1 - 0.30 * u * u), h_ * 0.93)], barva, c, a, 16, (0, 1, 0), uhel=60, tvar=lambda f_: 1.0 if sin(f_) < 0 else 0.35)
            s.trn(s.q(n * 0.12, -0.125, 0.026), s.q(n * 0.12, -0.185 - spic, 0.018), 0.040 * f, barva, c, n=10, a_=a)

    def tasety(s, barva=OCELB, a=KOV, n=8, z=1.0, dl=0.24, r=0.185):
        """Pláty nebo kožené pruhy kolem boků."""
        for i in range(n):
            f = 2 * pi * (i + 0.5) / n
            c, si = cos(f), sin(f)
            P = lambda u, rr, zz: s.q(cos(f + u) * rr, sin(f + u) * rr * 0.85, zz)
            w = pi / n * 1.12
            d = dl * (1 + 0.12 * sin(i * 2.7))
            s.latka(lambda u, v: P((u - 0.5) * 2 * w * (1 - 0.25 * v), r + 0.06 * v + 0.012 * cos((u - 0.5) * pi), z - d * v), 4, 4, barva, lambda p: 0 if abs(p.x) < 0.05 else (4 if p.x < 0 else 5), a, 0.45, 0.006)

    # ---- zbraně ----
    def osa(s, n=-1):
        """Pěst, směr čepele, kolmo na ni."""
        if s.uchop == 'obe':
            sm = V((0, -0.78, 0.62)).normalized()
            return (s.dl[-1] + s.dl[1]) / 2, sm, V((0, -0.62, -0.78))
        return s.dl[n] + V((0, -0.045, 0.0)), V((0, -1, 0.10)).normalized(), V((0, 0.10, 1)).normalized()

    def mec(s, dl=0.85, sir=0.030, barva=STRIBRO, jilec=ZLATO, n=-1, zakriv=0.0, sviti=None, zar=0.0):
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        s.tyc([(p - sm * 0.10, 0.014), (p + sm * 0.07, 0.014)], KOZE, c)
        s.koule(p - sm * 0.115, 0.022, jilec, c, OCEL, 8)
        s.tyc([(p + sm * 0.075 - ko * 0.10, 0.008), (p + sm * 0.082, 0.014), (p + sm * 0.075 + ko * 0.10, 0.008)], jilec, c, OCEL, 7)
        kr = lambda u: ko * zakriv * u * u
        ho = [p + sm * (0.09 + dl * u) + ko * sir * k + kr(u) for u, k in ((0, 1), (0.5, 0.88), (0.86, 0.72), (1, 0.0))]
        do = [p + sm * (0.09 + dl * u) - ko * sir * k + kr(u) for u, k in ((1, 0.0), (0.86, 0.72), (0.5, 0.88), (0, 1))]
        s.deska(ho + do, 0.007, sviti or barva, c, (1, 0, 0), ZAR if sviti else OCEL)

    def sekera(s, dl=0.75, vel=1.0, dvoj=True, barva=OCELB, n=-1):
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        a0, a1 = (-0.32, 0.62) if s.uchop == 'obe' else (-0.14, dl * 0.75)
        s.tyc([(p + sm * a0, 0.018), (p + sm * a1, 0.020)], DREVO, c)
        for u in (a0 + 0.02, a1 - 0.18):
            s.tyc([(p + sm * u, 0.025), (p + sm * (u + 0.04), 0.025)], ZLATO, c, OCEL)
        o = p + sm * (a1 - 0.07)
        s.tyc([(o - sm * 0.07, 0.034), (o + sm * 0.07, 0.034)], ZELEZO, c, KOV, 8)
        for z in ((1, -1) if dvoj else (1,)):
            ob = [(-0.05, 0.02), (-0.08, 0.11), (-0.17, 0.22), (-0.06, 0.262), (0.06, 0.262), (0.17, 0.22), (0.08, 0.11), (0.05, 0.02)]
            B = [o + (sm * x + ko * y * z) * vel for x, y in ob]
            s.deska(B, 0.016 * vel, barva, c, (1, 0, 0), OCEL)

    def kopi(s, dl=1.9, barva=OCELB, n=-1, hrot=0.22):
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        s.tyc([(p - sm * dl * 0.35, 0.013), (p + sm * dl * 0.60, 0.014)], DREVO, c)
        o = p + sm * dl * 0.60
        s.tyc([(o - sm * 0.05, 0.020), (o + sm * 0.03, 0.017)], ZELEZO, c, KOV)
        s.deska([o, o + sm * 0.07 + ko * 0.032, o + sm * hrot, o + sm * 0.07 - ko * 0.032], 0.009, barva, c, (1, 0, 0), OCEL)

    def hul(s, barva, n=1, dl=1.75, r=0.016):
        """Svislá hůl v ruce, vrátí bod nahoře."""
        p = s.dl[n] + V((0, -0.045, 0))
        c = 8 if n < 0 else 9
        d = V((0, 0.06, 1)).normalized()
        a = p - d * (p.z - 0.03)
        B = [a + d * (dl * u) + V((0.006 * sin(u * 23), 0.006 * cos(u * 17), 0)) for u in (i / 9 for i in range(10))]
        s.tyc([(b, r * (0.8 + 0.35 * i / 9)) for i, b in enumerate(B)], barva, c)
        return B[-1], c

    def stit(s, obrys, barva, okraj=None, vypuk=0.05, a=KOV, n=1, vel=1.0):
        p = s.dl[n] + V((n * 0.03, -0.105, 0.0))
        c = 8 if n < 0 else 9
        nn = V((n * 0.16, -1, 0)).normalized()
        u, v = V((1, n * 0.16, 0)).normalized(), V((0, 0, 1))
        if okraj:
            s.deska([p + (u * x + v * y) * vel * 1.07 + nn * -0.010 for x, y in obrys], 0.008, okraj, c, nn, OCEL, vypuk * 0.85)
        s.deska([p + (u * x + v * y) * vel for x, y in obrys], 0.008, barva, c, nn, a, vypuk)
        return p, u, v, nn, c


KRUH = [(0.30 * sin(2 * pi * i / 18), 0.30 * cos(2 * pi * i / 18)) for i in range(18)]
MANDLE = [(0, 0.46), (0.13, 0.36), (0.215, 0.18), (0.225, 0.0), (0.17, -0.22), (0.08, -0.42), (0, -0.52), (-0.08, -0.42), (-0.17, -0.22), (-0.225, 0.0), (-0.215, 0.18), (-0.13, 0.36)]
KROUZKY = kuze(1.1, 1.7)


def prilba(m, barva, a=KOV, spicka=0.10, r=1.0, dolu=1.665, tvar=None, nos=False, lic=True, lem=None):
    """Hladká přilba; tvar = křivka výšky a poloměru navíc."""
    h, k = m.h, m.hh * r
    R = [(dolu, 1.0), (1.70, 1.02), (1.745, 0.98), (1.785, 0.82), (1.812, 0.52), (1.825 + spicka * 0.35, 0.18), (1.83 + spicka, 0.02)]
    m.loft([(h(0, 0.004, z), 0.094 * f * k, 0.112 * f * k) for z, f in R], barva, 1, a, 20, uhel=70)
    m.loft([(h(0, 0.004, dolu + 0.02 + d), 0.098 * k * f, 0.116 * k * f) for d, f in ((-0.014, 1), (0, 1.03), (0.014, 1))], lem or barva, 1, OCEL, 20)
    if lic:
        for n in (-1, 1):
            m.latka(lambda u, v: h(n * (0.095 - 0.010 * v), 0.050 - 0.135 * u + 0.020 * v, dolu + 0.02 - (0.11 - 0.035 * abs(u - 0.6)) * v), 4, 4, barva, 1, a, 1.0, 0.004)
    if nos:
        m.tyc([(h(0, -0.118 * r, dolu + 0.05), 0.010), (h(0, -0.130 * r, 1.65), 0.008)], lem or barva, 1, OCEL, 6)


# ================================================================ postavy
def uruk(jmeno='uruk', kopi=False):
    m = Clovek(jmeno, 1.18, 1.03, 1.25, 1.10, shrb=0.05)
    K, Z = (0.085, 0.040, 0.026), (0.115, 0.105, 0.095)
    m.trup(TMKOZE, r=1.02), m.nohy(K, TMKOZE, 0.30), m.ruce(K, K, povrch=kuze(1.2), a=0.4), m.hlava(K, (0.65, 0.42, 0.10), typ='ork')
    m.kyrys(Z, KOV, pruhy((0, 0, 1), 9, 0.012, 1.4)), m.ramena(Z, vrstev=3, r=1.12), m.natepnik(Z), m.holene(Z, r=1.02), m.tasety(TMKOZE, 0.35, 12, 1.0, 0.30, 0.175), m.pas(KOZE, 1.0, 0.176, Z)
    m.vlasy((0.010, 0.008, 0.007), 1.36, 1.05), m.strevice(Z, spic=0.02)
    for a, b, w in ((-0.030, 1.655, 0.010), (-0.012, 1.650, 0.011), (0.006, 1.652, 0.011), (0.026, 1.657, 0.010)):  # Sarumanova bílá ruka přes tvář
        m.tyc([(m.h(a, -0.122 + abs(a) * 0.7, b), 0.002), (m.h(a * 1.05, -0.110 + abs(a) * 0.6, b - 0.035), w * 0.55), (m.h(a * 1.1, -0.096 + abs(a) * 0.5, b - 0.075), 0.002)], (0.50, 0.48, 0.42), 1, 0.2, 5)
    # přilba: plochá hrana přes oči a hřeben dozadu
    prilba(m, Z, KOV, 0.015, 1.12, 1.685, lic=True)
    m.deska([m.h(0, -0.14, 1.735), m.h(0, -0.05, 1.86), m.h(0, 0.10, 1.90), m.h(0, 0.17, 1.80), m.h(0, 0.08, 1.80), m.h(0, -0.06, 1.77)], 0.012, Z, 1, (1, 0, 0))
    m.latka(lambda u, v: m.h((u - 0.5) * 0.19, -0.128 - 0.018 * cos((u - 0.5) * pi) + 0.02 * v * abs(u - 0.5), 1.735 - 0.040 * v), 8, 2, Z, 1, KOV, 1.0, 0.004)
    if kopi:
        m.kopi(2.1, Z, hrot=0.32)
    else:
        p, sm, ko = m.osa()
        m.tyc([(p - sm * 0.12, 0.016), (p + sm * 0.09, 0.016)], KOZE, 8)
        m.deska([p + sm * a + ko * b for a, b in ((0.08, 0.030), (0.45, 0.036), (0.74, 0.040), (0.80, 0.115), (0.86, 0.035), (0.86, -0.030), (0.74, -0.034), (0.60, -0.034), (0.45, -0.032), (0.08, -0.030))], 0.008, Z, 8, (1, 0, 0), OCEL)
        S = [(-0.21, 0.36), (0.02, 0.33), (0.21, 0.40), (0.235, 0.05), (0.20, -0.30), (0.06, -0.44), (-0.16, -0.40), (-0.235, 0.0)]
        p, u, v, nn, c = m.stit(S, (0.060, 0.050, 0.045), Z, 0.05)
        for a, b, r in ((0, -0.05, 0.055), (-0.07, 0.07, 0.016), (-0.03, 0.12, 0.016), (0.02, 0.13, 0.016), (0.07, 0.10, 0.016), (0.085, 0.0, 0.016)):
            m.koule(p + u * a + v * b + nn * (0.052 - 0.35 * (a * a + b * b)), (r, 0.008, r * (1.0 if r > 0.05 else 3.0)), (0.50, 0.48, 0.42), c, 0.2, 8)
    return m


def skret(typ):
    """Skřeti z hor: shrbení, vyzáblí, nesourodá zrezivělá zbroj. 0 sekáč se štítem, 1 sekerník s rohatou přilbou, 2 hrdlořez s dýkami a v kápi."""
    m = Clovek(f'skret{typ}', (0.98, 1.16, 0.90)[typ], (0.86, 0.90, 0.83)[typ], (1.02, 1.22, 0.92)[typ], 1.16, 'obe' if typ == 1 else 'mec', shrb=(0.13, 0.12, 0.16)[typ])
    K = ((0.140, 0.128, 0.078), (0.110, 0.088, 0.070), (0.088, 0.105, 0.064))[typ]
    PL, TM, HA, KO = (0.095, 0.080, 0.068), (0.050, 0.040, 0.034), (0.060, 0.042, 0.028), (0.40, 0.34, 0.23)
    KR = (0.13, 0.012, 0.009)
    q, h = m.q, m.h
    m.otluk = 1.25
    m.trup(K if typ == 1 else HA, kuze(0.9, 1.3) if typ == 1 else cuchta(0.010, 1.3), 0.34, troj=1200, bricho=1.05 if typ == 1 else 0.9)
    m.nohy(HA if typ != 1 else K, tuple(x * 0.7 for x in K) if typ == 1 else TMKOZE, 0.30, 0.98, bosy=typ == 1, povrch=cuchta(0.008, 1.6) if typ != 1 else kuze(0.8, 1.3))
    m.ruce(K, tuple(x * 0.8 for x in K), 1.0, kuze(1.0, 1.3), 0.40)
    m.hlava(K, (0.95, 0.52, 0.06), (0.03, 0.01, 0.0), 'ork', 0.35, troj=1500)
    for s in (-1, 1):  # velké roztřepené uši a kly
        m.latka(lambda u, v: h(s * (0.070 + 0.105 * u + 0.012 * sin(v * 9)), 0.004 + 0.055 * u + 0.012 * sin(u * 5), 1.650 + 0.040 * u + (v - 0.5) * 0.078 * (1 - u) ** 0.7 + 0.006 * sin(u * 26)), 8, 5, tuple(x * 0.85 for x in K), 1, 0.4, 1.0, 0.004)
        m._z = 0
        m.trn(h(s * 0.026, -0.098, 1.594), h(s * 0.032, -0.122, 1.640 + 0.008 * typ), 0.0068 * m.hh, (0.42, 0.34, 0.18), 1, (0, -0.008, 0), 8)
    # hadry kolem boků, opasek s přezkou
    nah = random.Random(typ + 5)
    for i in range(11):
        f = 2 * pi * (i + 0.3) / 11
        d = nah.uniform(0.20, 0.42)
        B = tuple(x * nah.uniform(0.7, 1.25) for x in ((0.070, 0.050, 0.035), (0.085, 0.030, 0.020), (0.045, 0.043, 0.035))[i % 3])
        m.latka(lambda u, v: q(cos(f + (u - 0.5) * 0.72 * (1 - 0.35 * v)) * (0.172 + 0.05 * v), sin(f + (u - 0.5) * 0.72 * (1 - 0.35 * v)) * (0.150 + 0.045 * v) + 0.010 * sin(v * 9 + i), 0.99 - d * v * (1 - 0.18 * abs(sin(u * 11 + i)) * v)), 5, 7, B, (lambda p: 0 if abs(p.x) < 0.04 else (4 if p.x < 0 else 5)), 0.25, 0.45, 0.005)
    m.pas(KOZE, 0.985, 0.176, PL, 0.06, 0.88)
    if typ == 0:
        m.kyrys(PL, KOV, pruhy((0, 0, 1), 8, 0.010, 1.8), 0.98)
        m.ramena(PL, vrstev=2, r=1.05, trny=2, tb=KO), m.natepnik(PL), m.holene(PL)
        prilba(m, PL, KOV, 0.012, 1.10, 1.690)
        m.deska([h(-0.012, -0.112, 1.735), h(0.012, -0.112, 1.735), h(0.009, -0.142, 1.640), h(-0.009, -0.142, 1.640)], 0.004, PL, 1, (0, -1, 0))
        for i in range(4):
            m.trn(h(0, -0.075 + 0.055 * i, 1.800 - 0.012 * abs(i - 1)), h(0, -0.055 + 0.080 * i, 1.875 - 0.016 * abs(i - 1)), 0.016, PL, 1, n=8, a_=KOV)
        S = [(0.0, 0.36), (0.10, 0.22), (0.25, 0.27), (0.23, 0.04), (0.27, -0.16), (0.12, -0.18), (0.0, -0.40), (-0.11, -0.17), (-0.25, -0.12), (-0.21, 0.06), (-0.25, 0.27), (-0.09, 0.20)]
        p, u, v, nn, c = m.stit(S, TM, PL, 0.05)
        m.trn(p + nn * 0.03, p + nn * 0.15, 0.045, PL, c, n=10, a_=KOV)
        for a, b in ((0.14, 0.12), (-0.14, 0.13), (0.12, -0.08), (-0.12, -0.05)):  # rudé čáry
            m.tyc([(p + u * a + v * b + nn * (0.050 - 0.3 * (a * a + b * b)), 0.010), (p + u * a * 0.35 + v * b * 0.3 + nn * 0.055, 0.004)], KR, c, 0.2, 7)
    elif typ == 1:
        m.natepnik(HA, 0.3), m.ramena(PL, vrstev=3, r=1.18, trny=3, tb=KO)
        t = m.hmota(0, (0.040, 0.030, 0.022), srst(0.022, 0.9), 0.25, 1400, 0.012, 3)  # kožešina kolem krku
        for i in range(14):
            f = 2 * pi * i / 14
            t.k(q(cos(f) * 0.150, sin(f) * 0.115 + 0.01, 1.435 + 0.018 * sin(f * 3)), (0.062, 0.058, 0.052))
        t.hotovo()
        m.tyc([(q(-0.17, -0.105, 1.40), 0.018), (q(-0.02, -0.168, 1.25), 0.020), (q(0.13, -0.140, 1.05), 0.018)], KOZE, 0, 0.3, 9)
        prilba(m, PL, KOV, 0.012, 1.10, 1.695)
        for s in (-1, 1):
            m.tyc([(h(s * 0.080, 0.0, 1.765), 0.030), (h(s * 0.150, 0.0, 1.790), 0.028), (h(s * 0.205, -0.015, 1.850), 0.020), (h(s * 0.215, -0.050, 1.925), 0.010), (h(s * 0.205, -0.080, 1.970), 0.002)], KO, 1, 0.35, 11)
            m.deska([h(s * 0.020, -0.128, 1.625), h(s * 0.066, -0.098, 1.645), h(s * 0.062, -0.094, 1.622), h(s * 0.030, -0.120, 1.604)], 0.002, KR, 1, (s * 0.5, -1, 0), 0.2)
            m.koule(q(s * 0.10, -0.175, 0.93), (0.034, 0.032, 0.042), KO, 0, 0.35, 12)  # lebky u pasu
    else:
        m.kyrys((0.060, 0.043, 0.030), 0.3, supiny(0.006, 0.8), 0.97), m.natepnik((0.10, 0.085, 0.065), 0.25)
        m.pelerina((0.075, 0.018, 0.014), 1.24, 0.98, povrch=cuchta(0.012, 1.4)), m.plast((0.050, 0.040, 0.034), 0.46, 0.25, cipy=0.16, ram=1.45)
        m.kapuce((0.060, 0.046, 0.038), -0.045, spicka=0.05, povrch=cuchta(0.009, 1.4))
        for i in range(9):  # náhrdelník ze zubů
            f = -pi / 2 + (i - 4) * 0.24
            a = q(cos(f) * 0.150, sin(f) * 0.150, 1.375 - 0.020 * cos((i - 4) * 0.4))
            m.trn(a, a + V((0, -0.012, -0.050)), 0.0085, KO, 0, n=7, a_=0.35)
    if typ == 1:
        p, sm, ko = m.osa()
        m.sekera(vel=1.25, barva=PL)
    for n in ((-1, 1) if typ == 2 else (-1,) if typ == 0 else ()):
        p, sm, ko = m.osa(n)
        c = 8 if n < 0 else 9
        m.tyc([(p - sm * 0.10, 0.017), (p + sm * 0.07, 0.015)], KOZE, c)
        if typ == 0:  # zubatá šavle
            O = [(0.07, 0.028), (0.28, 0.040), (0.33, 0.082), (0.37, 0.046), (0.50, 0.054), (0.56, 0.100), (0.62, 0.058), (0.74, 0.060), (0.80, 0.094), (0.92, 0.0), (0.70, -0.040), (0.35, -0.032), (0.07, -0.028)]
            m.tyc([(p + sm * 0.075 - ko * 0.10, 0.007), (p + sm * 0.085, 0.015), (p + sm * 0.065 + ko * 0.09, 0.006)], PL, c, KOV, 8)
        else:
            O = [(0.07, 0.024), (0.22, 0.040), (0.26, 0.070), (0.31, 0.034), (0.50, -0.030), (0.28, -0.042), (0.07, -0.022)]
        m.deska([p + sm * a + ko * b for a, b in O], 0.007, (0.20, 0.19, 0.18), c, (1, 0, 0), OCEL)
    return m


def trpaslik(jmeno='trpaslik', tezky=False, gimli=False):
    m = Clovek(jmeno, 1.30, 0.74, 1.35, 1.12, 'obe' if (tezky or gimli) else 'mec')
    P = (0.33, 0.17, 0.11)
    V_ = (0.20, 0.055, 0.016) if not tezky else (0.045, 0.024, 0.014)
    if gimli:
        V_ = (0.24, 0.060, 0.014)
    Z = (0.13, 0.12, 0.12) if tezky else (0.20, 0.19, 0.19)
    m.trup((0.05, 0.035, 0.03), KROUZKY, 0.7, 1.05, bricho=1.1), m.nohy((0.045, 0.03, 0.024), TMKOZE, 0.44, 1.05)
    m.ruce(Z if tezky else (0.075, 0.028, 0.020), TMKOZE, povrch=KROUZKY, a=0.7 if tezky else 0.3)
    m.hlava(P, stari=0.35)
    m.vlasy(V_, 1.44, 1.15), m.vous(V_, 1.02 if tezky else 1.10, 1.75, 900, sila=0.010)
    m.roucho(Z if tezky else (0.09, 0.075, 0.07), 0.42, 1.02, 0.215, 0.165, 6, 0.010, 0.72, 700)
    m.kyrys(Z, KOV, pruhy((0, 0, 1), 12, 0.006) if tezky else hladky, 1.04) if tezky or not gimli else m.kyrys((0.075, 0.035, 0.020), 0.35, kuze(2))
    m.pas(KOZE, 0.99, 0.195, ZLATO, 0.07), m.natepnik(Z if tezky else KOZE, KOV if tezky else 0.3), m.holene(Z) if tezky else None
    m.ramena(Z if not gimli else KOZE, KOV if not gimli else 0.35, 1.15 if tezky else 0.95, 3 if tezky else 2)
    prilba(m, Z, KOV, 0.03 if tezky else 0.05, 1.10, 1.70, nos=True, lem=ZLATO)
    for n in (-1, 1):  # zapletené copy vousů s kovanými kroužky
        B = [(m.h(n * (0.060 + 0.030 * u), -0.120 - 0.075 * min(1, 2 * u) + 0.02 * u, 1.575 - 0.33 * u), (0.021 if i % 2 else 0.014) * (1 - 0.3 * u)) for i, u in enumerate(i / 10 for i in range(11))]
        m.tyc(B, V_, 1, 0.22, 7)
        for u in (0.45, 0.95):
            o = m.h(n * (0.060 + 0.030 * u), -0.120 - 0.075 * min(1, 2 * u) + 0.02 * u, 1.575 - 0.33 * u)
            m.tyc([(o + V((0, 0, 0.010)), 0.023), (o - V((0, 0, 0.010)), 0.023)], ZLATO, 1, OCEL, 9)
    m.strevice(Z, spic=0.0) if tezky else None
    if tezky:  # hranatý hřeben a obličejová maska
        m.deska([m.h(0, -0.15, 1.77), m.h(0, -0.09, 1.90), m.h(0, 0.08, 1.92), m.h(0, 0.16, 1.82), m.h(0, 0.06, 1.81), m.h(0, -0.07, 1.79)], 0.014, ZLATO, 1, (1, 0, 0), OCEL)
        for n in (-1, 1):
            m.latka(lambda u, v: m.h(n * (0.016 + 0.075 * u), -0.138 + 0.055 * u * u, 1.72 - 0.022 - 0.045 * v - 0.012 * u), 5, 2, Z, 1, KOV, 1.0, 0.004)
        m.sekera(0.8, 1.15)
    elif gimli:
        m.sekera(0.8, 1.05), m.plast((0.035, 0.045, 0.028), 0.30, 0.30)
    else:
        m.sekera(0.62, 0.72, False)
        p, u, v, nn, c = m.stit(KRUH, (0.10, 0.035, 0.022), Z, 0.07, 0.3)
        m.koule(p + nn * 0.07, (0.06, 0.035, 0.06), ZLATO, c, OCEL)
    return m


def elf(jmeno='elf_mec', luk=False, legolas=False):
    m = Clovek(jmeno, 0.95, 1.05, 0.90, 0.97)
    ZL, MO, VL = (0.46, 0.28, 0.09), (0.028, 0.045, 0.085), (0.42, 0.28, 0.11) if (luk or legolas) else (0.055, 0.030, 0.018)
    if legolas:
        VL = (0.60, 0.45, 0.20)
    Pl = (0.50, 0.33, 0.25)
    sat = (0.030, 0.050, 0.022) if legolas or luk else MO
    m.trup(sat, zahyby(9, 0.005, 1.0, 1.4)), m.nohy(sat if legolas else MO, (0.05, 0.03, 0.018), 0.46), m.ruce(sat, Pl), m.hlava(Pl, typ='elf')
    m.vlasy(VL, 1.22 if not legolas else 1.26, 0.95, sila=0.005), m.oboci(VL, 0.0045)
    m.roucho(sat, 0.62 if (luk or legolas) else 0.35, 1.02, 0.20, 0.148, 8, 0.013, 0.25, 900)
    if luk or legolas:
        m.kyrys((0.080, 0.050, 0.026), 0.30, kuze(1.2), 1.02), m.natepnik(KOZE, 0.3), m.pas(KOZE, 1.0, 0.155)
        p = m.dl[1] + V((0, -0.05, 0))  # dlouhý luk v levé ruce, toulec na zádech
        B = [(p + V((0, 0.02 + 0.17 * abs(u) ** 1.6 - 0.05 * hl(0.8, 1, abs(u)), 0.62 * u)), 0.012 * (1.15 - 0.8 * abs(u))) for u in (i / 8 for i in range(-8, 9))]
        m.tyc(B, (0.16, 0.075, 0.030), 9)
        m.tyc([(B[0][0], 0.0025), (B[-1][0], 0.0025)], (0.6, 0.6, 0.6), 9, n=4)
        a, b = m.q(-0.06, 0.16, 1.05), m.q(-0.14, 0.17, 1.52)
        m.tyc([(a, 0.042), (b, 0.052)], KOZE, 0, 0.3, 12)
        for i in range(6):
            o = b + V((0.028 * cos(i), 0.028 * sin(i), 0))
            m.tyc([(o, 0.004), (o + V((-0.03, 0.0, 0.13)), 0.004)], DREVO, 0, n=4)
            m.koule(o + V((-0.033, 0, 0.12)), (0.013, 0.013, 0.035), (0.35, 0.34, 0.30), 0, 0.1, 5)
        m.plast(sat if legolas else (0.022, 0.034, 0.022), 0.30, 0.27)
        if legolas:
            m.mec(0.42, 0.018, STRIBRO, (0.5, 0.45, 0.35), zakriv=0.04)
    else:
        m.kyrys(ZL, KOV, pruhy((0, 0, 1), 16, 0.006, 0.8), 1.05), m.ramena(ZL, r=0.92, vrstev=3), m.natepnik(ZL), m.holene(ZL), m.strevice(ZL), m.tasety(ZL, KOV, 10, 1.0, 0.20, 0.162), m.pas(KOZE, 1.0, 0.160, ZLATO)
        prilba(m, ZL, KOV, 0.16, 1.0, 1.70, lem=ZLATO)
        m.deska([m.h(0, -0.13, 1.76), m.h(0, -0.04, 1.93), m.h(0, 0.12, 2.02), m.h(0, 0.19, 1.93), m.h(0, 0.10, 1.84), m.h(0, 0.0, 1.80)], 0.006, ZLATO, 1, (1, 0, 0), OCEL)
        m.plast((0.025, 0.040, 0.085), 0.12, 0.30)
        m.mec(0.95, 0.022, STRIBRO, ZLATO, zakriv=0.10)
    return m


def gondor(jmeno='gondor', kopi=False):
    m = Clovek(jmeno, 1.03, 1.02, 1.0, 1.0)
    C, S = (0.016, 0.016, 0.022), (0.33, 0.34, 0.38)
    m.trup(C, KROUZKY, 0.6), m.nohy(C, TMKOZE, 0.44), m.ruce((0.11, 0.11, 0.12), TMKOZE, povrch=KROUZKY, a=0.65), m.hlava(PLET), m.vlasy((0.03, 0.018, 0.012), 1.48, 0.95), m.vous((0.035, 0.020, 0.013), 1.55, 0.8, 250)
    m.roucho(C, 0.40, 1.02, 0.205, 0.155, 7, 0.012, 0.3, 800), m.kyrys(S, r=1.03), m.ramena(S, r=1.0), m.natepnik(S), m.holene(S), m.strevice(S), m.pas(KOZE, 1.0, 0.168)
    # stříbrný strom na hrudi
    for x, z, dx, dz in ((0, 1.20, 0, 0.17), (0, 1.30, -0.06, 0.07), (0, 1.30, 0.06, 0.07), (0, 1.26, -0.05, 0.05), (0, 1.26, 0.05, 0.05)):
        a, b = m.q(x, -0.172, z), m.q(x + dx, -0.160 + abs(dx) * 0.2, z + dz)
        m.tyc([(a, 0.007), (b, 0.004)], (0.75, 0.76, 0.80), 0, OCEL, 5)
    prilba(m, S, KOV, 0.13, 1.03, 1.70, lem=(0.6, 0.6, 0.66))
    for n in (-1, 1):  # křídla mořských ptáků
        m.deska([m.h(n * 0.100, -0.02, 1.71), m.h(n * 0.116, 0.02, 1.80), m.h(n * 0.128, 0.09, 1.88), m.h(n * 0.120, 0.10, 1.80), m.h(n * 0.112, 0.08, 1.74), m.h(n * 0.102, 0.04, 1.70)], 0.006, (0.6, 0.6, 0.66), 1, (1, 0, 0), OCEL)
    m.plast(C, 0.16, 0.30)
    if kopi:
        m.kopi(2.2, STRIBRO, hrot=0.26)
    else:
        m.mec(0.80, 0.026, STRIBRO, (0.5, 0.5, 0.55))
    if not kopi or True:
        p, u, v, nn, c = m.stit(MANDLE, C, S, 0.05, 0.4, vel=0.95)
        for a, b, x, y in ((0, -0.22, 0, 0.20), (0, -0.02, -0.08, 0.17), (0, -0.02, 0.08, 0.17), (0, -0.06, -0.10, 0.06), (0, -0.06, 0.10, 0.06), (0, -0.02, 0, 0.22)):
            f = lambda i, j: p + u * i + v * j + nn * (0.056 - 0.45 * (i * i + 0.35 * j * j))
            m.tyc([(f(a, b), 0.009), (f((a + x) / 2, (b + y) / 2), 0.008), (f(x, y), 0.005)], (0.75, 0.76, 0.80), c, OCEL, 5)
    return m


def haradsky():
    m = Clovek('haradsky', 1.0, 1.0, 1.0, 1.0)
    P, R, B = (0.115, 0.055, 0.030), (0.21, 0.018, 0.012), (0.40, 0.24, 0.07)
    m.trup(R, zahyby(9, 0.008, 1.0, 1.4)), m.nohy((0.035, 0.018, 0.014), TMKOZE, 0.36, 1.05), m.ruce(R, P), m.hlava(P)
    m.roucho(R, 0.30, 1.02, 0.225, 0.155, 9, 0.018, 0.25, 900), m.kyrys(B, KOV, supiny(0.008, 1, 30), 1.05), m.ramena(B, r=0.95, vrstev=2, trny=2, tb=(0.35, 0.30, 0.22)), m.natepnik(B), m.pas((0.03, 0.015, 0.012), 1.0, 0.176, ZLATO, 0.09)
    # turban a šátek přes ústa
    t = m.hmota(1, (0.055, 0.016, 0.014), pruhy((0.35, 0, 1), 30, 0.008), 0.25, 700, 0.008, 3)
    h = m.h
    t.k(h(0, 0.015, 1.735), (0.105, 0.118, 0.070)), t.k(h(0, 0.02, 1.775), (0.082, 0.095, 0.055)), t.k(h(0, -0.045, 1.605), (0.074, 0.085, 0.045)), t.k(h(0, 0.02, 1.55), (0.105, 0.095, 0.060))
    t.hotovo()
    m.trn(h(0, -0.098, 1.755), h(0, -0.125, 1.87), 0.016, B, 1, n=6, a_=OCEL)
    m.plast((0.07, 0.014, 0.011), 0.35, 0.28)
    m.mec(0.78, 0.030, OCELB, ZLATO, zakriv=0.20)
    p, u, v, nn, c = m.stit(KRUH, (0.17, 0.022, 0.014), B, 0.06, 0.35, vel=0.95)
    m.trn(p + nn * 0.05, p + nn * 0.19, 0.045, B, c, a_=OCEL)
    return m


CERNA = (0.0075, 0.0070, 0.0085)


def nazgul(jmeno='nazgul', kral=False):
    m = Clovek(jmeno, 1.08, 1.10, 1.0, 1.0)
    C = CERNA if not kral else (0.010, 0.011, 0.014)
    Z = (0.055, 0.058, 0.066)
    m.blato = 0.30
    m.trup(C, cuchta(0.016), 0.25, 1.0), m.ruce(C, Z, 1.12, cuchta(0.020, 1.3, 0.5), 0.25)
    m.roucho(C, 0.02, 1.05, 0.33, 0.165, 13, 0.042, 0.25, 2300), m.strevice(Z, spic=0.05, r=1.1), m.natepnik(Z, KOV, 1.02, 0.35, 0.95), m.pas(TMKOZE, 1.02, 0.182, Z, 0.045)
    m.plast(C, 0.04, 0.42, cipy=0.30, odstup=0.26)
    for i in range(9):  # cáry kolem pasu a přes ramena
        f = 2 * pi * i / 9
        a, b = m.q(cos(f) * 0.20, sin(f) * 0.17, 1.00), m.q(cos(f + 0.6) * 0.20, sin(f + 0.6) * 0.17, 1.00)
        m.cary(a, b, 2, 0.55, C, lambda p: 0 if abs(p.x) < 0.05 else (4 if p.x < 0 else 5), (cos(f + 0.3), sin(f + 0.3), 0), 0.10, i, 0.4)
    for n in (-1, 1):
        for y0, y1, v in ((-0.10, 0.10, 0.30), ):
            m.cary(m.q(n * 0.285, y0, 1.42), m.q(n * 0.285, y1, 1.42), 4, v, C, 2 if n < 0 else 3, (n, 0, 0), 0.075, 20 + n)
        m.cary(m.q(n * 0.05, -0.185, 1.25), m.q(n * 0.21, -0.150, 1.27), 4, 0.42, C, 0, (0, -1, 0), 0.07, 30 + n)
    for n, c in ((-1, 8), (1, 9)):  # visící rozedrané rukávy
        lok, dl = m.lok[n], m.dl[n]
        nah = random.Random(n + 5)
        cip = [nah.uniform(0.6, 1.3) for _ in range(7)]
        m.latka(lambda u, v: lok.lerp(dl, 0.05 + 0.80 * u) + V((n * 0.012 * sin(u * 8), 0, -0.03 - (0.10 + 0.22 * u) * v * (cip[int(u * 6)] if v > 0.8 else 1))), 6, 5, C, c, 0.25, 1.0, 0.006)
    m.pelerina(C, 1.17, 1.16, povrch=cuchta(0.022, 1.0, 0.22), troj=1300)
    if not kral:
        m.kapuce(C, 0.045, 1200, spicka=0.045, povrch=cuchta(0.008, 1.4, 0.5))
        m.mec(1.02, 0.026, (0.40, 0.42, 0.48), Z)
        return m
    # Černokněžný král: ocelová maska s vysokou korunou z hrotů, pláty na ramenou, obří řemdih
    m.kapuce(C, -0.02)
    h = m.h
    t = m.hmota(1, (0.17, 0.18, 0.20), hladky, KOV, 700, 0.006, 3, 1.0, [(h(n * 0.034, -0.125, 1.690), (0.021, 0.05, 0.0085)) for n in (-1, 1)])
    t.k(h(0, -0.060, 1.70), (0.074, 0.066, 0.085)), t.k(h(0, -0.075, 1.625), (0.044, 0.050, 0.075)), t.kost((h(0, -0.128, 1.72), 0.010), (h(0, -0.142, 1.64), 0.014)), t.k(h(0, -0.10, 1.575), (0.018, 0.025, 0.045)), t.obe(h(0.034, -0.110, 1.713), (0.032, 0.018, 0.010), (0, 0.35, 0.3))
    t.hotovo()
    for n in (-1, 1):
        m.koule(h(n * 0.034, -0.088, 1.690), (0.014, 0.010, 0.008), (0.35, 0.65, 1.0), 1, 1.0, 7)
    for i in range(9):
        f = -pi / 2 + (i - 4) * 0.42
        v = (0.40, 0.30, 0.33, 0.22, 0.24)[abs(i - 4)]
        a = h(cos(f) * 0.088, -0.005 + sin(f) * 0.100, 1.735)
        m.trn(a, a + V((cos(f) * 0.055, sin(f) * 0.035 + 0.03, v)), 0.021, (0.17, 0.18, 0.20), 1, (cos(f) * 0.012, 0, 0), 6, OCEL)
    m.ramena(Z, r=1.12, vrstev=3, trny=3), m.kyrys(Z, KOV, pruhy((0, 0, 1), 10, 0.010, 1.0), 1.0)
    p, sm, ko = m.osa()
    m.tyc([(p - sm * 0.12, 0.018), (p + sm * 0.38, 0.018)], TMKOZE, 8)
    o = p + sm * 0.38
    B = [(o + V((0, -0.06 * i - 0.02, -0.022 * i * i)), 0.010 if i % 2 else 0.015) for i in range(6)]
    m.tyc(B, Z, 8, KOV, 6)
    c = B[-1][0] + V((0, -0.05, -0.12))
    m.koule(c, 0.115, Z, 8, KOV, 12)
    for i in range(16):
        y = 1 - 2 * (i + 0.5) / 16
        f = i * 2.39996
        d = V((cos(f) * math.sqrt(1 - y * y), sin(f) * math.sqrt(1 - y * y), y))
        m.trn(c + d * 0.09, c + d * 0.205, 0.028, (0.17, 0.18, 0.20), 8, n=5, a_=OCEL)
    p, sm, ko = m.osa(1)
    m.mec(0.95, 0.030, (0.40, 0.42, 0.48), Z, 1)
    return m


def usta():
    """Ústa Sauronova: přilba bez průzoru až po nos a pod ní jen obrovská, zkažená ústa."""
    m = Clovek('usta', 1.10, 1.08, 1.0, 1.0)
    C, Z, H = (0.010, 0.009, 0.011), (0.050, 0.050, 0.058), (0.085, 0.082, 0.090)
    KUZE = (0.30, 0.25, 0.20)
    m.blato = 0.2
    m.trup(C, cuchta(0.012), 0.25, 1.0), m.ruce(C, Z, 1.1, cuchta(0.016, 1.3, 0.5), 0.25), m.roucho(C, 0.02, 1.05, 0.33, 0.165, 13, 0.040, 0.25, 2200), m.strevice(Z, spic=0.06, r=1.1)
    m.kyrys(Z, KOV, pruhy((0, 0, 1), 12, 0.010, 1.0), 1.0), m.natepnik(Z, KOV, 1.02, 0.35, 0.95), m.pas(TMKOZE, 1.02, 0.182, H, 0.05), m.ramena(Z, r=1.1, vrstev=3, trny=2)
    m.plast(C, 0.04, 0.42, cipy=0.22, odstup=0.26)
    h = m.h
    t = m.hmota(1, KUZE, hladky, 0.3, 700, 0.006, 3, 1.0, [(h(0, -0.135, 1.600), (0.052, 0.045, 0.018))])
    t.k(h(0, -0.045, 1.625), (0.066, 0.070, 0.070)), t.k(h(0, -0.080, 1.565), (0.040, 0.034, 0.026))
    t.hotovo()
    m.koule(h(0, -0.092, 1.600), (0.050, 0.020, 0.016), (0.035, 0.006, 0.006), 1, 0.4, 9)
    for i in range(9):
        x = (i - 4) * 0.0112
        y = -0.118 + 0.0035 * (i - 4) ** 2 * 0.35
        m.trn(h(x, y, 1.617), h(x, y - 0.002, 1.600 + 0.003 * (i % 3)), 0.0062, (0.34, 0.27, 0.13), 1, n=5, a_=0.3)
        m.trn(h(x, y, 1.584), h(x, y - 0.002, 1.600 - 0.003 * ((i + 1) % 3)), 0.0058, (0.30, 0.23, 0.11), 1, n=5, a_=0.3)
    p = m.hmota(1, Z, hladky, KOV, 900, 0.006, 3, 1.0)  # přilba zakryje oči i nos
    p.k(h(0, -0.022, 1.715), (0.094, 0.104, 0.095)), p.kost((h(0, -0.115, 1.74), 0.016), (h(0, -0.128, 1.640), 0.012)), p.obe(h(0.070, -0.045, 1.64), (0.018, 0.040, 0.055), (0, 0, 0))
    p.hotovo()
    for i in range(7):
        f = -pi / 2 + (i - 3) * 0.50
        v = (0.34, 0.24, 0.27, 0.17)[abs(i - 3)]
        a = h(cos(f) * 0.082, -0.015 + sin(f) * 0.092, 1.765)
        m.trn(a, a + V((cos(f) * 0.05, sin(f) * 0.03 + 0.03, v)), 0.019, H, 1, (cos(f) * 0.012, 0, 0), 6, OCEL)
    m.mec(1.15, 0.034, (0.36, 0.37, 0.42), Z)
    return m


def duch():
    """Mrtvý v roztrhaném rubáši, lebka se svítícíma očima (hra ho kreslí průsvitně)."""
    m = Clovek('duch', 0.95, 1.05, 0.72, 1.0)
    B, L = (0.20, 0.27, 0.32), (0.34, 0.42, 0.46)
    m.trup(B, pruhy((0, 0, 1), 15, 0.018), 0.3, 0.82), m.cary(m.q(-0.18, -0.12, 1.02), m.q(0.18, -0.12, 1.02), 7, 0.6, B, 0, seed=4), m.cary(m.q(-0.24, -0.02, 1.40), m.q(-0.14, -0.13, 1.38), 3, 0.35, B, 0, seed=5), m.cary(m.q(0.14, -0.13, 1.38), m.q(0.24, -0.02, 1.40), 3, 0.35, B, 0, seed=6), m.ruce(L, L, 0.8, kuze(2)), m.roucho(B, 0.05, 1.05, 0.24, 0.13, 8, 0.030, 0.25, 1100), m.plast(B, 0.10, 0.34, cipy=0.34, odstup=0.24)
    h = m.h
    t = m.hmota(1, L, kuze(0.8, 2), 0.2, 900, 0.0055, 3, 1.0, [(h(n * 0.031, -0.085, 1.684), (0.022, 0.045, 0.021)) for n in (-1, 1)] + [(h(0, -0.105, 1.645), (0.011, 0.03, 0.016)), (h(0, -0.095, 1.585), (0.030, 0.05, 0.016))])
    t.k(h(0, 0.005, 1.710), (0.076, 0.094, 0.088)), t.k(h(0, -0.045, 1.655), (0.054, 0.052, 0.055)), t.obe(h(0.045, -0.060, 1.655), (0.022, 0.024, 0.014)), t.k(h(0, -0.050, 1.572), (0.042, 0.046, 0.020)), t.obe(h(0.042, -0.010, 1.600), (0.010, 0.022, 0.040)), t.kost((h(0, 0.02, 1.46), 0.030), (h(0, 0.02, 1.62), 0.032)), t.k(h(0, -0.075, 1.622), (0.034, 0.026, 0.012))
    t.hotovo()
    for n in (-1, 1):
        m.koule(h(n * 0.031, -0.062, 1.684), 0.010, (0.45, 0.90, 1.0), 1, 1.0, 7)
    prilba(m, (0.16, 0.20, 0.23), KOV, 0.08, 1.02, 1.725, lic=False)
    m.mec(0.85, 0.026, (0.40, 0.52, 0.60), (0.2, 0.25, 0.28))
    return m


def carodej(jmeno='gandalf'):
    g, bily = jmeno == 'gandalf', jmeno == 'gandalf_bily'
    m = Clovek(jmeno, 1.0, 1.06, 1.0, 1.0)
    S = (0.135, 0.135, 0.145) if g else (0.60, 0.58, 0.53)
    VL = (0.42, 0.41, 0.40) if g else (0.62, 0.61, 0.58)
    P = (0.36, 0.215, 0.155)
    if bily:
        S, VL = (0.80, 0.80, 0.80), (0.74, 0.74, 0.74)
    m.trup(S, cuchta(0.012), 0.25, 1.03), m.ruce(S, P, 1.12, cuchta(0.015, 1.3, 0.5)), m.hlava(P, stari=0.8, zornice=(0.03, 0.05, 0.09))
    m.roucho(S, 0.02, 1.05, 0.30, 0.160, 12, 0.034, 0.25, 2100), m.pas(KOZE if g else (0.5, 0.48, 0.44), 1.02, 0.180, None, 0.045), m.plast((0.085, 0.088, 0.10) if g else (0.52, 0.50, 0.46), 0.05, 0.37, odstup=0.20)
    m.vlasy(VL, 1.24 if g else 1.10, 1.05, sila=0.008), m.vous(VL, 1.10 if g else 1.02, 1.45 if g else 1.15, 1100, sila=0.009)
    m.pelerina((0.105, 0.108, 0.120) if g else S, 1.22, 1.08, povrch=cuchta(0.015, 1.0, 0.25), troj=1100)
    if g:  # špičatý klobouk se širokou krempou
        h, K = m.h, (0.060, 0.066, 0.085)
        kr = lambda f: 1 + 0.10 * sin(2 * f + 0.6) + 0.05 * sin(5 * f)
        m.loft([(h(0, 0.004, 1.728), 0.086, 0.104), (h(0, 0.0, 1.722), 0.150, 0.165), (h(0, 0.0, 1.712), 0.215, 0.225), (h(0, 0.0, 1.720), 0.217, 0.227), (h(0, 0.0, 1.736), 0.150, 0.165), (h(0, 0.004, 1.752), 0.092, 0.108), (h(0, 0.010, 1.82), 0.078, 0.088), (h(0.004, 0.035, 1.90), 0.052, 0.058), (h(0.012, 0.075, 1.965), 0.030, 0.032), (h(0.022, 0.125, 2.005), 0.012, 0.013), (h(0.026, 0.155, 2.012), 0.002, 0.002)], K, 1, 0.3, 26, tvar=kr, uhel=80)
        m.loft([(h(0, 0.004, z), 0.094, 0.110) for z in (1.752, 1.772)], (0.03, 0.03, 0.035), 1, 0.3, 24)
    if not g and not bily:  # černé pruhy v Sarumanových vousech
        for n in (-1, 1):
            m.tyc([(m.h(n * 0.020, -0.118, 1.585), 0.008), (m.h(n * 0.020, -0.146, 1.48), 0.009), (m.h(n * 0.010, -0.150, 1.33), 0.004)], (0.012, 0.012, 0.013), 1)
    for n, c in ((-1, 8), (1, 9)):  # široké rukávy
        lok, dl = m.lok[n], m.dl[n]
        m.latka(lambda u, v: lok.lerp(dl, -0.05 + 0.92 * u) + V((n * 0.02 * sin(v * 5), 0, -0.03 - (0.07 + 0.24 * u) * v * (1 - 0.2 * v))), 7, 6, S, c, 0.25, 1.0, 0.008)
    if g:  # sukovitá hůl se svítícím krystalem, Glamdring
        b, c = m.hul((0.12, 0.075, 0.045), 1, 1.78)
        for i in range(5):
            f = i * 2 * pi / 5
            o = V((cos(f), sin(f), 0))
            m.tyc([(b - V((0, 0, 0.05)), 0.014), (b + o * 0.055 + V((0, 0, 0.03)), 0.013), (b + o * 0.048 + V((0, 0, 0.10)), 0.009), (b + o * 0.012 + V((0, 0, 0.155)), 0.004)], (0.12, 0.075, 0.045), c, 0.35, 6)
        m.koule(b + V((0, 0, 0.055)), (0.026, 0.026, 0.042), (0.90, 0.95, 1.0), c, 1.0, 8)
        m.mec(0.92, 0.028, (0.62, 0.70, 0.85), (0.5, 0.42, 0.25))
    else:
        b, c = m.hul((0.62, 0.60, 0.55) if bily else (0.018, 0.018, 0.022), -1, 1.82, 0.015)
        for i in range(4):
            f = i * pi / 2 + pi / 4
            o = V((cos(f), sin(f), 0))
            m.tyc([(b - V((0, 0, 0.04)), 0.010), (b + o * 0.050 + V((0, 0, 0.03)), 0.011), (b + o * 0.052 + V((0, 0, 0.12)), 0.007), (b + o * 0.030 + V((0, 0, 0.20)), 0.002)], (0.60, 0.58, 0.54) if bily else (0.03, 0.03, 0.036), c, KOV, 6)
        m.koule(b + V((0, 0, 0.055)), 0.033, (0.95, 0.95, 1.0), c, 1.0, 9)
        if bily:
            m.mec(0.92, 0.028, (0.62, 0.70, 0.85), (0.6, 0.5, 0.28), 1 if c != 1 else 0)
    return m


def glorfindel():
    m = Clovek('glorfindel', 1.02, 1.10, 1.0, 0.97)
    Z, B, P, VL = (0.60, 0.36, 0.10), (0.55, 0.54, 0.50), (0.52, 0.35, 0.27), (0.62, 0.40, 0.11)
    m.trup(B, zahyby(9, 0.006, 1.0, 1.4)), m.nohy(B, Z, 0.45), m.ruce(B, P), m.hlava(P, typ='elf', zornice=(0.05, 0.10, 0.20)), m.vlasy(VL, 1.08, 1.05, troj=1100), m.oboci(VL, 0.0045)
    m.roucho(B, 0.28, 1.02, 0.225, 0.155, 9, 0.018, 0.25, 1100), m.kyrys(Z, OCEL, pruhy((0, 0, 1), 13, 0.007, 1.0), 1.04), m.ramena(Z, OCEL, 1.08, 4), m.natepnik(Z, OCEL), m.holene(Z, OCEL), m.strevice(Z, OCEL), m.tasety(Z, OCEL, 10, 1.0, 0.24, 0.170), m.pas(KOZE, 1.0, 0.172, ZLATO), m.plast((0.05, 0.12, 0.10), 0.05, 0.38, odstup=0.22)
    # čelenka a slunce na hrudi (Dům Zlatého květu)
    m.loft([(m.h(0, 0.004, z), 0.088, 0.104) for z in (1.735, 1.752)], ZLATO, 1, OCEL, 22)
    m.trn(m.h(0, -0.10, 1.74), m.h(0, -0.118, 1.81), 0.016, ZLATO, 1, n=6, a_=OCEL)
    for i in range(12):
        f = 2 * pi * i / 12
        o = m.q(0, -0.165, 1.32)
        m.trn(o + V((cos(f) * 0.02, 0, sin(f) * 0.02)), o + V((cos(f) * 0.075, 0.012, sin(f) * 0.075)), 0.011, (0.85, 0.60, 0.16), 0, n=5, a_=OCEL)
    m.koule(m.q(0, -0.170, 1.32), (0.028, 0.012, 0.028), (1.0, 0.72, 0.22), 0, 1.0, 10)
    m.mec(1.08, 0.030, None, ZLATO, sviti=(0.75, 0.85, 1.0))
    p, u, v, nn, c = m.stit(MANDLE, B, ZLATO, 0.06, 0.35, vel=1.05)
    for i in range(10):
        f = 2 * pi * i / 10
        m.trn(p + nn * 0.05, p + nn * 0.045 + (u * cos(f) + v * sin(f)) * 0.14, 0.022, ZLATO, c, n=5, a_=OCEL)
    return m


def aragorn():
    m = Clovek('aragorn', 1.05, 1.05, 1.03, 1.0)
    C, S, VL = (0.020, 0.014, 0.012), (0.27, 0.28, 0.32), (0.026, 0.015, 0.010)
    m.trup(C, KROUZKY, 0.6), m.nohy(C, TMKOZE, 0.46), m.ruce((0.12, 0.12, 0.13), TMKOZE, povrch=KROUZKY, a=0.65), m.hlava(PLET, stari=0.25), m.vlasy(VL, 1.42, 1.05), m.vous(VL, 1.555, 0.9, 350)
    m.roucho(C, 0.26, 1.02, 0.220, 0.155, 9, 0.018, 0.3, 1100), m.kyrys(S), m.ramena(S, r=1.08, vrstev=4), m.natepnik(S), m.holene(S), m.strevice(S), m.tasety(S, KOV, 8, 1.0, 0.18, 0.170), m.pas(KOZE, 1.0, 0.176, STRIBRO), m.plast((0.12, 0.012, 0.012), 0.05, 0.38, odstup=0.22)
    for x, z, dx, dz in ((0, 1.18, 0, 0.20), (0, 1.29, -0.07, 0.09), (0, 1.29, 0.07, 0.09), (0, 1.25, -0.06, 0.05), (0, 1.25, 0.06, 0.05)):
        m.tyc([(m.q(x, -0.172, z), 0.008), (m.q(x + dx, -0.160 + abs(dx) * 0.2, z + dz), 0.004)], (0.80, 0.80, 0.84), 0, OCEL, 5)
    m.loft([(m.h(0, 0.004, z), 0.090, 0.106) for z in (1.735, 1.756)], STRIBRO, 1, OCEL, 22)
    for n in (-1, 1):  # křídlatá koruna Gondoru
        m.deska([m.h(n * 0.088, -0.03, 1.745), m.h(n * 0.100, 0.0, 1.83), m.h(n * 0.112, 0.07, 1.90), m.h(n * 0.108, 0.08, 1.82), m.h(n * 0.098, 0.05, 1.745)], 0.006, STRIBRO, 1, (1, 0, 0), OCEL)
    m.mec(1.12, 0.030, None, (0.6, 0.55, 0.4), sviti=(1.0, 0.42, 0.10))  # Andúril, Plamen Západu
    p, u, v, nn, c = m.stit(MANDLE, C, S, 0.05, 0.4, vel=1.0)
    m.tyc([(p + v * -0.2 + nn * 0.05, 0.011), (p + v * 0.16 + nn * 0.05, 0.006)], (0.8, 0.8, 0.84), c, OCEL, 5)
    return m


def sauron():
    m = Clovek('sauron', 1.10, 1.12, 1.05, 1.0)
    Z, T, ZH = (0.050, 0.047, 0.050), (0.014, 0.013, 0.015), (1.0, 0.26, 0.03)
    pov = pruhy((0, 0, 1), 17, 0.012, 1.6)
    m.blato, m.otluk = 0.12, 0.45
    m.trup(T, KROUZKY, 0.7), m.nohy(T, Z, 0.50, 1.05, povrch=pruhy((0, 0, 1), 20, 0.008)), m.ruce(Z, Z, 1.05, pruhy((0, 0.4, 1), 22, 0.007), KOV), m.kyrys(Z, KOV, pov, 1.03), m.natepnik(Z, KOV, 1.10), m.holene(Z, KOV, 1.12), m.strevice(Z, spic=0.09, r=1.15), m.pas(T, 1.0, 0.182, Z, 0.06), m.tasety(Z, KOV, 9, 1.01, 0.42, 0.176), m.ramena(Z, r=1.18, vrstev=4, trny=4, tb=(0.075, 0.072, 0.078)), m.plast(CERNA, 0.03, 0.46, cipy=0.20, odstup=0.30)
    # přilba: úzká škvíra s ohněm a vysoká koruna zubů
    h = m.h
    t = m.hmota(1, Z, pruhy((0, 0, 1), 24, 0.004, 1.2), KOV, 1100, 0.0062, 3, lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), [(h(n * 0.036, -0.120, 1.690), (0.027, 0.055, 0.0100)) for n in (-1, 1)] + [(h(0, -0.13, 1.615), (0.008, 0.045, 0.045))])
    t.kost((h(0, 0.01, 1.44), 0.075), (h(0, 0, 1.58), 0.066)), t.k(h(0, 0, 1.715), (0.088, 0.108, 0.098)), t.k(h(0, -0.055, 1.640), (0.066, 0.068, 0.085)), t.k(h(0, -0.090, 1.560), (0.032, 0.040, 0.045)), t.obe(h(0.036, -0.105, 1.716), (0.040, 0.022, 0.012), (0, 0.42, 0.35))
    t.hotovo()
    m.koule(h(0, -0.066, 1.690), (0.062, 0.030, 0.012), ZH, 1, 1.0, 12), m.koule(h(0, -0.074, 1.615), (0.012, 0.022, 0.044), ZH, 1, 1.0, 8)
    for i in range(8):
        f = 2 * pi * i / 8 + pi / 8
        v = 0.40 - 0.05 * (1 + sin(f)) + (0.05 if abs(cos(f)) < 0.5 else 0)
        a = h(cos(f) * 0.072, sin(f) * 0.090, 1.755)
        o = V((cos(f), sin(f), 0))
        m.deska([a + V((-o.y, o.x, 0)) * 0.026, a + o * 0.028 + V((-o.y, o.x, 0)) * 0.016 + V((0, 0, v * 0.55)), a + o * 0.012 + V((0, 0, v)), a + o * 0.028 - V((-o.y, o.x, 0)) * 0.016 + V((0, 0, v * 0.55)), a - V((-o.y, o.x, 0)) * 0.026], 0.012, Z, 1, o, KOV)
    for n, c in ((-1, 8), (1, 9)):  # ostny na loktech a hřebeny holení
        m.trn(m.lok[n] + V((0, 0.03, 0)), m.lok[n] + V((n * 0.05, 0.19, 0.06)), 0.030, Z, c, n=7, a_=KOV)
        m.trn(m.q(n * 0.115, -0.07, 0.50), m.q(n * 0.13, -0.17, 0.62), 0.030, Z, c - 2, n=7, a_=KOV)
    for n in (-1, 1):  # druhá řada plátů přes ramena, ostré hroty dolů
        for i in range(3):
            y = -0.10 + 0.10 * i
            m.trn(m.q(n * 0.31, y, 1.33), m.q(n * 0.37, y * 1.2, 1.18), 0.034, Z, 2 if n < 0 else 3, n=7, a_=KOV)
    # palcát se šesti listy a Prsten
    p, sm, ko = m.osa()
    m.tyc([(p - sm * 0.22, 0.017), (p + sm * 0.70, 0.019)], Z, 8, KOV)
    o = p + sm * 0.72
    for i in range(6):
        f = i * pi / 3
        w = V((1, 0, 0)) * cos(f) + ko * sin(f)
        m.deska([o - sm * 0.10 + w * 0.015, o - sm * 0.04 + w * 0.13, o + sm * 0.06 + w * 0.16, o + sm * 0.17 + w * 0.06, o + sm * 0.26 + w * 0.0, o + sm * 0.10 + w * 0.010], 0.010, (0.075, 0.072, 0.078), 8, w.cross(sm), OCEL)
    m.koule(m.dl[-1] + V((0.0, -0.070, 0.030)), (0.024, 0.010, 0.024), (1.0, 0.55, 0.10), 8, 1.0, 9)
    for i, (x, z) in enumerate(((-0.07, 1.24), (0.05, 1.30), (0.09, 1.18), (-0.03, 1.38))):  # žár ve spárách pancíře
        m.tyc([(m.q(x, -0.158 + abs(x) * 0.25, z), 0.004), (m.q(x + 0.03, -0.170 + abs(x) * 0.25, z + 0.03), 0.006), (m.q(x + 0.05, -0.160 + abs(x) * 0.25, z + 0.075), 0.002)], ZH, 0, 1.0, 5)
    return m


VSE = {
    'skret0': lambda: skret(0), 'skret1': lambda: skret(1), 'skret2': lambda: skret(2),
    'uruk': uruk, 'uruk_kopi': lambda: uruk('uruk_kopi', True), 'trpaslik': trpaslik, 'trpaslik_tezky': lambda: trpaslik('trpaslik_tezky', True), 'gimli': lambda: trpaslik('gimli', gimli=True),
    'elf_mec': elf, 'elf_luk': lambda: elf('elf_luk', True), 'legolas': lambda: elf('legolas', legolas=True), 'gondor': gondor, 'gondor_kopi': lambda: gondor('gondor_kopi', True), 'haradsky': haradsky,
    'nazgul': nazgul, 'angmar': lambda: nazgul('angmar', True), 'duch': duch, 'usta': usta, 'gandalf': carodej, 'saruman': lambda: carodej('saruman'), 'gandalf_bily': lambda: carodej('gandalf_bily'), 'glorfindel': glorfindel, 'aragorn': aragorn, 'sauron': sauron,
}


def spust(vse, **foto):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    random.seed(3)
    arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    kam = arg[arg.index('--foto') + 1] if '--foto' in arg else None
    co = [a for a in arg if a in vse] or list(vse)
    L = []
    for j in co:
        m = vse[j]()
        m.uloz()
        L.append(m)
    if kam:
        vyfot(L, kam, **foto)


if __name__ == '__main__':
    spust(VSE)
