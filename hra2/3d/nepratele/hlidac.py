"""Hra 2 – Hlídač ve vodě (jezero před Západní branou Morie): tělo a jedno chapadlo; podle filmu:
obří kopulovitá hlava s laloky na zádech, vrásčité oči pod hřebeny, kulatá zubatá tlama, slizká šedozelená kůže a chapadla zakončená dvěma prsty a palcem.
Spuštění: blender --background --factory-startup --python 3d/nepratele/hlidac.py -- [hlidac] [chapadlo] [--foto složka]
Chapadlo stojí rovně podél osy z (0 až DELKA), ve hře ho ohýbá js/chapadla.js. Přísavky má vpředu (−y)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import postavy
from postavy import *
import zver
from zver import Model

DELKA = 2.85


def sliz(f=1.0, zebra=None):
    """Mokrá kůže hlavonožce: velké skvrny, jemné vrásky přes svaly, bradavky, všechno se leskne. f = kolikrát jemnější vzor (tělo je ve hře 4× větší)."""
    def v(P, N, Q):
        q = P * f
        w = q + 0.05 * np.column_stack([sum_(q, 3.4, 1), sum_(q, 3.4, 5), sum_(q, 3.4, 9)])
        h = 0.0030 * fbm(q, 9, 4) - 0.0052 * ryhy(w, (2.4, 2.4, 7), 0.10) - 0.0030 * ryhy(w, (6, 6, 15), 0.11, 6) - 0.0014 * ryhy(w, (17, 17, 26), 0.12, 3)
        F1, _, c_, _ = vor3(q, 13, 3)
        h = h + 0.0050 * nhl(0.34, 0.05, F1) * (c_ > 0.62) * nhl(-0.1, 0.4, sum_(q, 2.2, 12))
        return (h + 0.0008 * (bunky(P, N, 0.5 / f, 900, 3) - 0.6)) / f

    def c(P, N, Q, h, e, sp, st):
        q = P * f
        n, m, j = fbm(q, 1.8, 4, 2), fbm(q, 7, 4, 6), fbm(q, 30, 2, 3)
        B = BV(Q)
        b = nmix(B * 0.42, B * 1.9, clip(0.5 + 0.60 * n + 0.45 * m, 0, 1))
        sed = b.mean(1)[:, None]
        b = nmix(b, sed * A((0.80, 1.15, 0.85)) * 1.15, 0.55 * nhl(0.0, 0.55, fbm(q, 3, 3, 14)))
        b = nmix(b, sed * A((1.45, 1.00, 0.95)) * 1.25, 0.45 * nhl(0.10, 0.6, fbm(q, 2.6, 3, 27)))
        b = nmix(b, sed * A((0.45, 0.55, 0.75)), 0.55 * ryhy(q, 5, 0.05, 9) * nhl(-0.2, 0.4, n))  # žíly pod kůží
        hh = clip((h * f + 0.006) / 0.010, 0, 1)
        b = b * (0.34 + 0.95 * hh)[:, None]
        b = nmix(b, A((0.010, 0.014, 0.011)), 0.55 * nhl(0.0, 0.8, fbm(q, 4, 4, 21) + 0.9 * (0.7 - st)))
        return b * (1 - 0.5 * sp)[:, None], clip(0.25 + 0.09 * m + 0.10 * (1 - hh), 0.17, 0.6), 0 * n, 0 * n
    return Mat(v, c, 1.0)


KUZE, BRICHO, RET = (0.038, 0.047, 0.042), (0.105, 0.108, 0.092), (0.105, 0.058, 0.054)


def hlidac():
    kl = [(0, 0.55, 0.60), (0, -0.30, 0.74), (-0.72, -0.05, 1.10), (0.72, -0.05, 1.10), (-0.5, 0, 0.3), (0.5, 0, 0.3), (-0.5, 0, 0.1), (0.5, 0, 0.1), (-1, 0, 1), (1, 0, 1)]
    m = Model('hlidac', kl)
    K = sliz(1.0)
    C, R = V((0, -1.03, 0.66)), 0.40  # tlama
    vk = lambda p: hl(C.z + 0.02, C.z - 0.34, p.z) * hl(-0.45, -0.85, p.y)  # dolní pysk se otvírá
    od_tlamy = lambda p: math.sqrt((p.x / 1.05) ** 2 + (p.z - C.z) ** 2)

    def barva(p):
        b = mix(KUZE, BRICHO, 0.75 * hl(0.75, 0.15, p.z) * hl(0.3, -0.5, p.y))
        b = mix(b, (0.030, 0.038, 0.036), 0.6 * hl(0.2, 1.0, p.y))
        r = od_tlamy(p)
        b = mix(b, RET, 0.85 * hl(R + 0.24, R + 0.04, r) * hl(-0.55, -0.85, p.y))
        return mix(b, (0.030, 0.006, 0.006), hl(R - 0.02, R - 0.13, r) * hl(-0.30, -0.50, p.y)) if p.y < -0.25 else b

    def povrch_(p, n):
        # hluboké podélné rýhy po bocích a na zádech, vepředu svislé vrásky od očí k tlamě
        f = math.atan2(p.x, p.y - 0.25)
        zadek = hl(-0.25, 0.25, p.y) * hl(0.35, 0.8, p.z)
        h = -0.055 * zadek * abs(math.sin(f * 5.0 + 0.6 * sum3(p, 1.6))) ** 6
        pred = hl(-0.2, -0.6, p.y) * hl(0.95, 1.15, p.z)
        h -= 0.032 * pred * abs(math.sin(p.x * 13 + 1.4 * sum3(p, 2.2))) ** 5
        # soustředné vrásky kolem tlamy
        r = od_tlamy(p)
        h -= 0.022 * hl(R + 0.45, R + 0.12, r) * hl(-0.5, -0.8, p.y) * abs(math.sin(r * 34)) ** 3
        return h + 0.030 * sum3(p, 2.6), min(1, -h * 12) if h < 0 else 0
    m.jako(K)
    t = m.hmota(1, barva, povrch_, 0.3, 9000, 0.026, 5, vk, [((C.x, C.y + 0.02, C.z), (R - 0.06, 0.62, R - 0.07))])
    t.k((0, 0.50, 1.12), (0.98, 1.20, 0.90), (-0.28, 0, 0)), t.k((0, 0.78, 1.52), (0.74, 0.92, 0.66), (-0.25, 0, 0)), t.k((0, 0.62, 1.86), (0.50, 0.66, 0.46), (-0.3, 0, 0)), t.k((0, 1.20, 1.10), (0.70, 0.80, 0.70))
    t.k((0, -0.28, 0.92), (0.80, 0.68, 0.72)), t.k((0, -0.62, 0.66), (0.66, 0.46, 0.56)), t.k((0, 0.25, 0.40), (1.02, 1.05, 0.42))
    t.obe((0.40, -0.46, 1.48), (0.19, 0.34, 0.20), (0.35, 0, 0.18)), t.obe((0.47, -0.28, 1.62), (0.13, 0.26, 0.10), (0.25, 0.3, 0.15))  # hřebeny nad očima
    t.kost(((0.30, -0.70, 1.44), 0.085), ((0.25, -0.90, 1.18), 0.075), ((0.30, -1.00, 0.98), 0.06)), t.kost(((-0.30, -0.70, 1.44), 0.085), ((-0.25, -0.90, 1.18), 0.075), ((-0.30, -1.00, 0.98), 0.06))
    for x, y, z, a, b, c in ((0.56, -0.66, 1.17, 0.17, 0.12, 0.070), (0.57, -0.72, 1.06, 0.16, 0.11, 0.060), (0.56, -0.76, 0.96, 0.13, 0.10, 0.050), (0.50, -0.70, 1.375, 0.17, 0.12, 0.055)):  # odulé váčky pod očima a víčko
        t.obe((x, y, z), (a, b, c), (0.2, 0.25, 0.25))
    for i in range(22):  # pysk
        f = 2 * pi * i / 22
        t.k((cos(f) * R * 1.05, C.y + 0.10 + 0.10 * abs(cos(f)) + 0.05 * sin(f), C.z + sin(f) * R), 0.105 + 0.022 * (i % 2))
    for i in range(12):  # odkud vyrůstají chapadla
        f = 2 * pi * (i + 0.5) / 12
        x, y = cos(f), sin(f)
        t.kost(((x * 0.70, 0.25 + y * 0.75, 0.38), 0.24), ((x * 1.05, 0.22 + y * 1.10, 0.22), 0.20), ((x * 1.45, 0.20 + y * 1.48, 0.06), 0.15))
    t.hotovo()
    for n in (-1, 1):  # oči
        m.jako()
        m.koule((n * 0.500, -0.690, 1.285), (0.082, 0.070, 0.062), (0.050, 0.054, 0.014), 1, 0.55, 14)
        m.koule((n * 0.512, -0.742, 1.285), (0.044, 0.022, 0.040), (0.20, 0.17, 0.035), 1, 0.7, 12)
        m.jako('tma').koule((n * 0.514, -0.760, 1.285), (0.034, 0.012, 0.011), (0, 0, 0), 1, 0.0, 10)
    m.jako('kost')
    nah = random.Random(5)
    for rada, (n, r0, r1, y0, dl, tl) in enumerate(((26, 0.365, 0.215, -1.06, 0.02, 0.030), (20, 0.330, 0.190, -0.92, 0.05, 0.026), (15, 0.270, 0.150, -0.78, 0.05, 0.022))):
        for i in range(n):
            f = 2 * pi * (i + 0.5 * rada) / n + nah.uniform(-0.05, 0.05)
            s, k = V((cos(f), 0, sin(f))), nah.uniform(0.75, 1.2)
            a, b = C + s * r0, C + s * (r0 + (r1 - r0) * k)
            a.y, b.y = y0 + 0.08 * abs(cos(f)), y0 - dl
            m.trn(a, b, tl * nah.uniform(0.8, 1.15), (0.44, 0.40, 0.28), 1, (0, -0.02, 0), 6, vaha=vk(a))
    # šest blan (tři na každé straně): drží na zádech, u hladiny se rozevřou
    m.jako(blana_m(hust=0.9))
    for n, c in ((-1, 2), (1, 3)):
        for j, (f0, z0, v0, L) in enumerate(((0.42, 1.72, 0.95, 1.15), (0.78, 1.34, 1.00, 1.25), (1.14, 0.92, 0.85, 1.20))):
            fz = nah.uniform(0, 6)

            def fn(u, v, n=n, f0=f0, z0=z0, v0=v0, L=L, fz=fz):
                a = -0.10 + u * 1.95  # podél těla dozadu
                sx = math.sqrt(max(0.05, 1 - ((a - 0.50) / 1.72) ** 2))
                z = z0 + 0.20 * sin(u * pi) - 0.42 * u * u
                kraj = v0 * (0.30 + 0.70 * sin(pi * min(1, u * 1.05)) ** 0.7) * (1 + 0.10 * sin(u * 19 + fz))
                x = sx * math.sqrt(max(0.08, 1 - ((z - 1.0) / 1.08) ** 2)) * 0.90
                ven = kraj * v
                return V((n * (x + ven * cos(f0 * 0.75 - 0.35) * 0.80), a + 0.45 * v * kraj, z + ven * (0.42 - 0.35 * j) - 0.10 * v * v + 0.05 * v * sin(u * 13 + fz)))
            m.latka(fn, 20, 6, (0.050, 0.052, 0.050), c, 0.3, 1.0, 0.012)
    m.jako()
    return m


def chapadlo():
    m = Model('chapadlo', [(0, 0, 0)] * 10)
    r = lambda s: 0.150 * (1 - s) ** 0.80 + 0.026 + 0.05 * max(0, 1 - s * 9)
    K = sliz(1.6)
    m.jako(K)
    nr, nn = 60, 12
    P, N, T = [], [], []
    for j in range(nr + 1):
        s = j / nr
        for i in range(nn + 1):
            f = 2 * pi * i / nn + pi / 2
            x, y = cos(f), sin(f)
            q = V((x, y, s * DELKA * 1.0))
            h = 0.10 * sum3(V((x * 0.35, y * 0.35, s * DELKA)), 5.0) + 0.05 * abs(sin(s * 95)) ** 4 * (0.5 + 0.5 * y)  # svaly a prstencové vrásky
            kr = r(s) * (1 + h) * (1 - 0.14 * max(0, -y))
            P.append(V((x * kr, y * kr, q.z))), N.append(V((x, y, 0.12)).normalized())
    W = nn + 1
    for j in range(nr):
        for i in range(nn):
            a = j * W + i
            T += [(a, a + 1, a + W + 1), (a, a + W + 1, a + W)]
    m.pridej(P, N, T, 0, lambda p: mix(KUZE, BRICHO, hl(0.25, -0.75, p.y / r(min(1, p.z / DELKA)))), 0.3, 1.0)
    # přísavky ve dvou řadách, ke špičce menší
    z = 0.16
    i = 0
    while z < DELKA * 0.965:
        s = z / DELKA
        R, k = r(s), 0.30 * r(s) + 0.004
        for n in (-1, 1):
            f = -pi / 2 + n * 0.46
            o = V((cos(f), sin(f), 0))
            c = V((0, 0, z + (0.5 * k if n > 0 else 0))) + o * (R * 0.86)
            m.loft([(c, k * 0.80, k * 0.80), (c + o * k * 0.62, k * 1.02, k * 1.02), (c + o * k * 0.66, k * 0.72, k * 0.72), (c + o * k * 0.28, k * 0.34, k * 0.34)], (0.150, 0.122, 0.104), 0, 0.3, 6, o, uhel=70)
        z += k * 2.35
        i += 1
    # dva prsty a palec
    e = V((0, 0, DELKA - 0.02))
    for x, y, b, dl in ((-0.075, 0.035, -0.02, 0.36), (0.075, 0.035, 0.02, 0.36), (0.0, -0.085, 0.0, 0.27)):
        A_ = [(0, 0.030), (0.25, 0.028), (0.5, 0.023), (0.75, 0.015), (0.92, 0.008), (1.0, 0.002)]
        m.tyc([(e + V((x * sin(t * 1.9) * 1.25 + b * t, (y * sin(t * 1.9)) * 1.3 - 0.07 * t * t * (1 if y > 0 else -1.0), dl * t)), q) for t, q in A_], mix(KUZE, BRICHO, 0.35), 0, 0.3, 9)
    m.jako()
    return m


if __name__ == '__main__':
    arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    zver.Model = RealneZvire
    Model = RealneZvire
    VSE = {'hlidac': hlidac, 'chapadlo': chapadlo}
    realne.TEXTURA.update(hlidac=2048, chapadlo=1024)
    realne.Auto.__init__.__globals__['TEXTURA'] = realne.TEXTURA
    realne.STYL.update(hlidac='uruk', chapadlo='uruk')
    for j in [a for a in arg if a in VSE] or list(VSE):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        random.seed(3)
        m = VSE[j]()
        m.uloz()
        if '--foto' in arg:
            v = max(p.z for p in m.P)
            m.vyfot(f"{arg[arg.index('--foto') + 1]}/p_{j}.png", [(0.35, 0.08, v * 0.45, v * 1.75), (2.4, 0.25, v * 0.45, v * 1.75), (0.0, 0.0, v * 0.42, v * 0.9)] if j == 'hlidac' else [(0.5, 0.0, v * 0.5, v * 1.1), (0.3, 0.0, v * 0.93, v * 0.32), (2.6, 0.0, v * 0.25, v * 0.5)], w=640, h=640, vzorku=8)
