"""Hra 2 – Durin, poslední král Morie: tři návrhy bosse prvního kola.

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/nepratele/durin.py -- [král film kov] [--foto slozka] [--tex 1024]
kral  styl ostatních postav (barva v bodech, zrno z povrch.js)   → modely/nep/durin_kral.json
film  jako z filmu: tvář s póry a vráskami, vousy z pramenů, drátěná košile a rytiny ve vlastní textuře  → durin_film.*
kov   kovaný předek: obr v pancíři s maskou a kovovým vousem, malované plochy, žhnoucí runy  → durin_kov.*
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from platno import *
from platno import _R
from lide import KROUZKY, KOZE, TMKOZE, ZLATO, prilba

B0 = (0.1, 0.1, 0.1)
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TEX = int(ARG[ARG.index('--tex') + 1]) if '--tex' in ARG else 2048


# ================================================================ společné díly
def cepel(m, o, sm, ko, dl=0.29, w0=0.045, w1=0.20, tl=0.020, prohn=0.055, nu=12, nv=14, barva=B0, a=OCEL, cast=8):
    """List sekery: od toporu (o) ve směru ko, u břitu široký a ostrý, rohy stažené dozadu."""
    bok = sm.cross(ko)
    P, T = [], []
    for z in (1, -1):
        od = len(P)
        for i in range(nu + 1):
            u = i / nu
            w = w0 + (w1 - w0) * hl(0.18, 1.0, u) ** 1.25
            for j in range(nv + 1):
                v = j / nv * 2 - 1
                y = 0.012 + (dl - prohn * abs(v) ** 2.2 - 0.012) * u
                t = tl * (1 - u) ** 0.75 * (1 - 0.75 * v ** 4) * (1 if u > 0 else 1)
                P.append(o + sm * (v * w) + ko * y + bok * (z * t))
        for i in range(nu):
            for j in range(nv):
                x = od + i * (nv + 1) + j
                q = [(x, x + 1, x + nv + 2), (x, x + nv + 2, x + nv + 1)]
                T += q if z < 0 else [(t[0], t[2], t[1]) for t in q]
    g = (P[T[0][1]] - P[T[0][0]]).cross(P[T[0][2]] - P[T[0][0]])
    if g.dot(bok) < 0:
        T = [(a_, c, b) for a_, b, c in T]
    n = (nu + 1) * (nv + 1)
    for j in (0, nv):  # boky listu
        for i in range(nu):
            a_, b = i * (nv + 1) + j, (i + 1) * (nv + 1) + j
            q = [(a_, b, b + n), (a_, b + n, a_ + n)]
            g = (P[q[0][1]] - P[q[0][0]]).cross(P[q[0][2]] - P[q[0][0]])
            T += q if g.dot(sm) * (1 if j else -1) > 0 else [(t[0], t[2], t[1]) for t in q]
    m.sit(P, T, cast, barva, a, 1.0, 40)


def kvadr(t, s, r, toc=(0, 0, 0)):
    """Kvádr do hmoty (po slití má oblé hrany)."""
    R = Matrix.Rotation(toc[2], 4, 'Z') @ Matrix.Rotation(toc[1], 4, 'Y') @ Matrix.Rotation(toc[0], 4, 'X')
    bmesh.ops.create_cube(t.bm, size=2, matrix=Matrix.Translation(V(s)) @ R @ Matrix.Diagonal((*r, 1)))
    return t


def koruna(m, barva=B0, a=OCEL, vys=0.075, r=1.0, z0=1.728, n=9, drahokam=None, mk=None, md=None, sir=0.034, naklon=0.008):
    """Durinova koruna: hranaté zuby kolem hlavy, vpředu nejvyšší, sedm hvězdných kamenů."""
    h, k = m.h, m.hh * r
    if mk:
        m.mat(mk)
    rez = [(z0 - 0.006, 1.02), (z0, 1.07), (z0 + 0.030, 1.08), (z0 + 0.036, 1.03), (z0 + 0.030, 0.99), (z0 - 0.004, 0.97)]
    m.loft([(h(0, 0.004, z), 0.094 * f * k, 0.112 * f * k) for z, f in rez], barva, 1, a, 48, uhel=40, konce=False)
    for i in range(n):
        f = -pi / 2 + (i - (n - 1) / 2) * (2 * pi / n)
        c, s_ = cos(f), sin(f)
        o = h(c * 0.0985 * r, 0.004 + s_ * 0.1175 * r, z0 + 0.026)
        ven, bok = V((c, s_ * 0.9, 0)).normalized(), V((-s_, c * 1.1, 0)).normalized()
        v = vys * m.hh * (1.0 - 0.42 * abs(i - (n - 1) / 2) / ((n - 1) / 2))
        w = sir * k
        z = V((0, 0, 1))
        m.deska([o + bok * w, o + bok * w * 0.92 + z * v * 0.45, o + bok * w * 0.42 + z * v * 0.72 + ven * 0.004, o + z * v + ven * naklon,
                 o + z * v * 0.999 + ven * naklon, o - bok * w * 0.42 + z * v * 0.72 + ven * 0.004, o - bok * w * 0.92 + z * v * 0.45, o - bok * w], 0.010 * k, barva, 1, ven, a)
        if drahokam and abs(i - (n - 1) / 2) <= 3:
            if md:
                m.mat(md)
            g = o + ven * 0.0105 * k + z * v * 0.24
            m.loft([(g + z * a_ * k, b_ * k, b_ * k) for a_, b_ in ((-0.0105, 0.0004), (-0.001, 0.0058), (0.001, 0.0058), (0.0125, 0.0004))], drahokam, 1, 1.0, 6, uhel=20)
            if mk:
                m.mat(mk)


# ================================================================ 1) styl ostatních postav
def kral():
    m = Clovek('durin_kral', 1.34, 0.78, 1.38, 1.12, 'obe')
    P, VL, Z, ML = (0.40, 0.225, 0.155), (0.20, 0.155, 0.125), (0.115, 0.125, 0.15), (0.030, 0.040, 0.095)
    m.trup((0.05, 0.035, 0.03), KROUZKY, 0.7, 1.05, bricho=1.1), m.nohy((0.045, 0.03, 0.024), TMKOZE, 0.44, 1.05), m.ruce((0.17, 0.17, 0.19), TMKOZE, povrch=KROUZKY, a=0.7)
    m.hlava(P, stari=0.0, troj=2400), m.oboci(VL, 0.0065)
    m.vlasy(VL, 1.30, 1.18, sila=0.010, troj=1000), m.vous(VL, 0.98, 1.95, 1700, sila=0.009)
    m.roucho((0.16, 0.16, 0.18), 0.36, 1.02, 0.225, 0.165, 6, 0.010, 0.70, 900), m.roucho(ML, 0.48, 1.03, 0.232, 0.172, 9, 0.020, 0.25, 1000)
    m.kyrys(Z, OCEL, pruhy((0, 0, 1), 12, 0.006), 1.05), m.pas(KOZE, 0.99, 0.200, ZLATO, 0.085), m.natepnik(Z, OCEL, 1.08), m.holene(Z, OCEL, 1.05), m.strevice(Z, OCEL, 0.0)
    m.ramena(Z, OCEL, 1.28, 4), m.tasety(Z, OCEL, 8, 1.0, 0.22, 0.190)
    m.plast(ML, 0.06, 0.40, odstup=0.17, zada=0.165)
    m.pelerina((0.060, 0.045, 0.035), 1.27, 1.12, povrch=srst(0.022, 0.7), troj=1100)
    for n in (-1, 1):
        for z in (0.14, 0.76):  # zlaté lemy nátepníků
            a, b = m.lok[n].lerp(m.dl[n], z), m.lok[n].lerp(m.dl[n], z + 0.07)
            r = m.t * 1.08 * (0.070 if z < 0.5 else 0.052)
            m.tyc([(a, r), (b, r)], ZLATO, 8 if n < 0 else 9, OCEL, 14)
        B = [(m.h(n * (0.055 + 0.035 * u), -0.122 - 0.085 * min(1, 2 * u) + 0.02 * u, 1.575 - 0.44 * u), (0.024 if i % 2 else 0.016) * (1 - 0.3 * u)) for i, u in enumerate(i / 14 for i in range(15))]
        m.tyc(B, VL, 1, 0.22, 8)
        for u in (0.30, 0.62, 0.97):
            o = m.h(n * (0.055 + 0.035 * u), -0.122 - 0.085 * min(1, 2 * u) + 0.02 * u, 1.575 - 0.44 * u)
            m.tyc([(o + V((0, 0, 0.012)), 0.026), (o - V((0, 0, 0.012)), 0.026)], ZLATO, 1, OCEL, 10)
    koruna(m, ZLATO, OCEL, 0.085, 1.06, drahokam=(0.80, 0.92, 1.0))
    p, sm, ko = m.osa()
    m.tyc([(p - sm * 0.36, 0.019), (p + sm * 0.70, 0.021)], (0.085, 0.048, 0.026), 8)
    for u in (-0.34, 0.22, 0.44):
        m.tyc([(p + sm * u, 0.027), (p + sm * (u + 0.05), 0.027)], ZLATO, 8, OCEL)
    o = p + sm * 0.58
    m.tyc([(o - sm * 0.09, 0.036), (o + sm * 0.09, 0.036)], ZLATO, 8, OCEL, 10)
    for z in (1, -1):
        cepel(m, o, sm, ko * z, barva=(0.42, 0.44, 0.48))
    m.trn(o + sm * 0.08, o + sm * 0.24, 0.026, (0.42, 0.44, 0.48), 8, n=8, a_=OCEL)
    return m


# ================================================================ 2) jako z filmu
def tvar_krale(m, plet=(0.40, 0.225, 0.155), maska=None):
    """Tvář starého trpaslíka: těžké obočí, velký nos, vystouplé lícní kosti; póry a vrásky jsou v textuře."""
    h, k = m.h, m.hh
    fx = 1.13
    H = lambda x, y, z: h(x * fx, y, z)
    r = lambda *x: (x[0] * k * fx, x[1] * k, x[2] * k)
    oci = [H(n * 0.0325, -0.090, 1.681) for n in (-1, 1)]
    O = A([tuple(o) for o in oci], np.float32)
    zr = []  # vrásky: [body], hloubka v m (záporná = val)
    for n in (-1, 1):
        for i in range(5):  # vějířky u očí
            f = -0.55 + 0.32 * i
            zr.append(([H(n * 0.054, -0.080, 1.681 + 0.004 * (i - 2)), H(n * 0.066, -0.066 + 0.002 * i, 1.681 + 0.016 * sin(f) + 0.003 * (i - 2)), H(n * 0.077, -0.045, 1.681 + 0.036 * sin(f))], 0.0016))
        for i, d in enumerate((0.0135, 0.0195, 0.0265)):  # váčky pod očima
            zr.append(([H(n * (0.0325 + 0.020 * x), -0.100 + 0.012 * abs(x) + 0.004 * i, 1.681 - d * (1 - 0.45 * x * x)) for x in (-0.95, -0.5, 0, 0.5, 1.0)], 0.0019 - 0.0004 * i))
        zr.append(([H(n * 0.020, -0.113, 1.650), H(n * 0.034, -0.107, 1.632), H(n * 0.047, -0.094, 1.610), H(n * 0.053, -0.082, 1.588)], 0.0042))  # od nosu k ústům
        zr.append(([H(n * 0.052, -0.080, 1.655), H(n * 0.058, -0.070, 1.632), H(n * 0.059, -0.062, 1.606)], 0.0020))
        zr.append(([H(n * 0.0075, -0.112, 1.700), H(n * 0.0085, -0.110, 1.716), H(n * 0.011, -0.104, 1.730)], 0.0030))  # mezi obočím
    for i in range(4):  # čelo
        z = 1.722 + 0.011 * i
        zr.append(([H(x, -0.103 + 2.6 * x * x + 0.004 * i, z + 0.004 * sin(x * 60 + i) - 1.1 * x * x) for x in (-0.056, -0.035, -0.012, 0.012, 0.035, 0.056)], 0.0018))
    for i in range(3):  # kořen nosu
        zr.append(([H(-0.013, -0.110, 1.690 - 0.006 * i), H(0, -0.117, 1.692 - 0.006 * i), H(0.013, -0.110, 1.690 - 0.006 * i)], 0.0010))
    jizva = [H(0.030, -0.103, 1.722), H(0.040, -0.098, 1.700), H(0.052, -0.088, 1.660), H(0.056, -0.080, 1.632)]

    def v(P, N, Q):
        d, w = krivky3(P, zr)
        po = bunky(P, N, 0.115, 1500, 3)
        hh = -w * np.exp(-(d / 0.0021) ** 2) + 0.35 * w * np.exp(-((d - 0.0048) / 0.0026) ** 2)
        hh = hh + 0.00055 * (po - 0.7) + 0.0009 * fbm(P, 60, 3) + 0.0014 * fbm(P, 18, 2, 4)
        dj, wj = krivky3(P, [(jizva, 1.0)])
        return hh - 0.0016 * wj * np.exp(-(dj / 0.0016) ** 2) + 0.0008 * wj * np.exp(-((dj - 0.004) / 0.002) ** 2)

    c0 = A(tuple(h(0, 0, 0)), np.float32)

    def c(P, N, Q, hv, e, sp, st):
        L = (P - c0) / k
        x, y, z = np.abs(L[:, 0]) / fx, L[:, 1], L[:, 2]
        n, j = fbm(P, 26, 4, 2), fbm(P, 90, 3, 6)
        b = A(plet, np.float32) * (1 + 0.20 * n + 0.10 * j)[:, None]
        cer = np.maximum(np.exp(-((x - 0.050) ** 2 + (z - 1.645) ** 2) / 0.022 ** 2), 1.15 * np.exp(-(x ** 2 + (z - 1.645) ** 2) / 0.021 ** 2) * (y < -0.095))
        b = nmix(b, A((0.44, 0.135, 0.090)), 0.55 * clip(cer * (1 + 0.8 * n), 0, 1))  # líce a nos do červena
        d = np.minimum(np.linalg.norm((P - O[0]) * A([1, 1, 1.25]), axis=1), np.linalg.norm((P - O[1]) * A([1, 1, 1.25]), axis=1)) / k
        b = nmix(b, A((0.150, 0.066, 0.056)), 0.72 * nhl(0.036, 0.014, d))
        b = nmix(b, A((0.36, 0.105, 0.080)), 0.8 * nhl(0.0168, 0.0135, d))  # červené okraje víček
        b = nmix(b, A((0.30, 0.095, 0.075)), 0.8 * nhl(0.011, 0.005, np.abs(z - 1.609)) * (x < 0.034) * (y < -0.07))
        dv, w = krivky3(P, zr)
        b = b * (1 - 0.50 * clip(w * 420, 0, 1) * np.exp(-(dv / 0.0022) ** 2))[:, None]
        zily = np.exp(-(sum_(P, 210, 11) / 0.05) ** 2) * clip(cer, 0, 1)
        b = nmix(b, A((0.36, 0.05, 0.04)), 0.35 * zily)
        b = nmix(b, A((0.24, 0.135, 0.085)), 0.6 * nhl(0.42, 0.62, fbm(P, 95, 2, 13)))  # stařecké skvrny
        saze = nhl(0.05, 0.65, fbm(P, 13, 4, 21) + 0.25 * (z < 1.60))
        b = nmix(b, A((0.040, 0.030, 0.024)), 0.50 * saze)  # saze a prach z dolu
        dj, wj = krivky3(P, [(jizva, 1.0)])
        b = nmix(b, A((0.46, 0.20, 0.16)), 0.8 * wj * nhl(0.0042, 0.0014, dj))
        lesk = 0.52 - 0.13 * np.exp(-(x ** 2 + (z - 1.65) ** 2) / 0.028 ** 2) - 0.05 * (z > 1.72) + 0.18 * saze + 0.08 * j
        return b * (1 - 0.35 * sp)[:, None], lesk, 0 * n, 0 * n
    m.mat(maska or Mat(v, c, 2.0))
    du = [(o, (0.0190 * k, 0.020 * k, 0.0082 * k)) for o in oci] + [(H(n * 0.0100, -0.124, 1.6315), (0.0060 * k, 0.018 * k, 0.0050 * k)) for n in (-1, 1)] + [(H(0, -0.112, 1.6075), (0.026 * k, 0.012 * k, 0.0022 * k))]
    t = m.hmota(1, B0, hladky, 0.2, 4300, 0.0031 * k, 3, lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), du)
    t.kost((h(0, 0.012, 1.45), 0.066 * k * m.t), (h(0, 0.0, 1.59), 0.062 * k))
    t.k(H(0, 0.005, 1.705), r(0.076, 0.095, 0.088)), t.k(H(0, -0.030, 1.645), r(0.063, 0.066, 0.066)), t.k(H(0, -0.042, 1.603), r(0.056, 0.058, 0.042))
    t.k(H(0, -0.088, 1.578), r(0.026, 0.022, 0.020)), t.obe(H(0.052, -0.015, 1.606), r(0.018, 0.038, 0.036))
    t.obe(H(0.046, -0.070, 1.655), r(0.021, 0.022, 0.015), (0, 0.25, 0.5)), t.obe(H(0.040, -0.080, 1.632), r(0.019, 0.018, 0.020))  # lícní kosti a líce
    for n in (-1, 1):  # nadočnicové oblouky, víčka
        t.kost((H(n * 0.010, -0.1035, 1.7005), 0.0120 * k), (H(n * 0.026, -0.1055, 1.7050), 0.0128 * k), (H(n * 0.044, -0.0960, 1.7035), 0.0115 * k), (H(n * 0.058, -0.0760, 1.6930), 0.0090 * k))
        X = (-1, -0.6, -0.2, 0.2, 0.6, 1)
        t.kost(*[(H(n * (0.0325 + 0.0185 * x), -0.0995 + 0.0095 * x * x + 0.004 * max(0, x), 1.6805 + 0.0072 * (1 - x * x) - 0.0022 * x), 0.0052 * k) for x in X])
        t.kost(*[(H(n * (0.0325 + 0.0185 * x), -0.0965 + 0.0085 * x * x + 0.004 * max(0, x), 1.6795 - 0.0080 * (1 - x * x)), 0.0040 * k) for x in X])
        t.k(H(n * 0.034, -0.0935, 1.664), r(0.017, 0.010, 0.0065))
        t.kost((H(n * 0.0165, -0.1095, 1.640), 0.0092 * k), (H(n * 0.0165, -0.1190, 1.6385), 0.0088 * k))  # chřípí
        t.kost((H(n * 0.020, -0.108, 1.653), 0.0080 * k), (H(n * 0.040, -0.096, 1.622), 0.0095 * k), (H(n * 0.050, -0.084, 1.594), 0.0080 * k))
        # ucho
        t.kost(*[(H(n * (0.078 + 0.008 * sin(f)), 0.010 - 0.021 * cos(f), 1.668 + 0.031 * sin(f)), 0.0052 * k) for f in (i * 0.5 - 0.9 for i in range(9))])
        t.k(H(n * 0.078, 0.004, 1.642), r(0.007, 0.010, 0.013))
    t.kost((H(0, -0.100, 1.697), 0.0100 * k), (H(0, -0.1150, 1.676), 0.0118 * k), (H(0, -0.1235, 1.660), 0.0135 * k), (H(0, -0.1290, 1.645), 0.0172 * k))
    t.k(H(0, -0.1310, 1.6405), r(0.0165, 0.0165, 0.0145))
    t.kost((H(-0.024, -0.094, 1.6135), 0.0062 * k), (H(0, -0.1075, 1.6160), 0.0068 * k), (H(0.024, -0.094, 1.6135), 0.0062 * k))
    t.kost((H(-0.022, -0.094, 1.6010), 0.0070 * k), (H(0, -0.1085, 1.5990), 0.0088 * k), (H(0.022, -0.094, 1.6010), 0.0070 * k))
    t.hotovo()
    if maska:
        return H
    # oči
    ST = [o + V((0, 0.0125 * k, 0)) for o in oci]
    S_ = A([tuple(q) for q in ST], np.float32)

    def oko(P, N, Q, hv, e, sp, st):
        i = (P[:, 0] > 0).astype(int)
        D = (P - S_[i]) / (0.0150 * k)
        q = np.hypot(D[:, 0], D[:, 2] + 0.03)
        f = np.arctan2(D[:, 0], D[:, 2])
        vz = 0.5 + 0.5 * np.sin(f * 37 + 3 * np.sin(f * 11))
        b = nmix(A((0.56, 0.47, 0.40)), A((0.46, 0.16, 0.11)), nhl(0.55, 1.05, q + 0.2 * sum_(P, 500)))
        d = nmix(A((0.055, 0.105, 0.150)), A((0.20, 0.30, 0.36)), vz * nhl(0.44, 0.25, q))
        b = nmix(b, d, nhl(0.47, 0.44, q))
        b = nmix(b, A((0.010, 0.014, 0.020)), nhl(0.40, 0.45, q) * nhl(0.50, 0.46, q))
        b = nmix(b, A((0.003, 0.003, 0.003)), nhl(0.20, 0.17, q)) * nhl(0.55, -0.1, D[:, 2])[:, None]
        g = np.hypot(D[:, 0] + 0.16, D[:, 2] - 0.18)
        return nmix(b, A((0.9, 0.9, 0.9)), 0.9 * nhl(0.10, 0.05, g)), 0 * q + 0.08, 0 * q, 0 * q
    m.mat(Mat(lambda P, N, Q: 0 * P[:, 0], oko, 3.0))
    for q in ST:
        m.koule(q, 0.0150 * k, B0, 1, 0.3, 14)
    return H


def film():
    m = Malovany('durin_film', 1.28, 0.80, 1.32, 1.08, 'obe', tex=TEX)
    nah = random.Random(11)
    q, h, k = m.q, m.h, m.hh
    OC, MI = (0.40, 0.41, 0.44), (0.60, 0.64, 0.70)
    kruh = svisle((0, 0), 0.24)
    kosile = drat(kruh)
    kozene, tmava = koze((0.070, 0.036, 0.020)), koze((0.028, 0.018, 0.013), drs=0.6)
    # nohy, spodní vrstvy
    m.mat(podle(lambda P: P[:, 2] < 0.44 * m.sz, tmava, latka_((0.034, 0.028, 0.026))))
    m.nohy(B0, B0, 0.44, 1.06, troj=800, povrch=zahyby(6, 0.010, 0.1, 0.9))
    m.mat(kosile)
    m.roucho(B0, 0.33, 1.02, 0.232, 0.172, 7, 0.012, 0.7, 900)
    m.mat(tmava).trup(B0, hladky, 0.3, 1.0, 500, 1.1)
    # vrchní suknice s výšivkou
    lem = lambda P, Q: np.maximum(pletenec(kruh(P, Q)[0], P[:, 2] - 0.440 * m.sz - 0.02, 0.042) * (np.abs(P[:, 2] - 0.440 * m.sz - 0.02) < 0.026), 0)
    modra = latka_((0.022, 0.034, 0.085), (0.040, 0.060, 0.130), lem)
    m.mat(modra).roucho(B0, 0.42, 1.03, 0.242, 0.178, 9, 0.026, 0.25, 1200)
    zp = 0.66 * m.sz  # přední díl se znakem

    def predek(P, Q):
        X, Z = P[:, 0], P[:, 2] - zp
        w = znak(X / 0.082, Z / 0.092)
        kr = np.abs(np.abs(X) - 0.092)
        return np.maximum(np.maximum(w, nhl(0.0075, 0.005, kr)), pletenec(X, P[:, 2] - 0.375 * m.sz, 0.040) * (np.abs(P[:, 2] - 0.375 * m.sz) < 0.024))
    m.mat(latka_((0.026, 0.040, 0.100), (0.046, 0.068, 0.145), predek))
    m.latka(lambda u, v: q((u - 0.5) * 2 * (0.082 + 0.004 * v), -0.150 - 0.098 * hl(0.0, 0.9, v) + 0.055 * (2 * u - 1) ** 2 - 0.006 * sin(u * 9 + v * 3), 1.01 - 0.67 * v), 16, 18, B0, lambda p: 0 if p.z > 0.72 * m.sz else (4 if p.x < 0 else 5), 0.25, 0.35, 0.006)
    # pláty
    m.mat(kov_(OC, pasy(kruh, [(1.395 * m.sz, 0.045, 'hranoly', 0.9), (1.10 * m.sz, 0.040, 'pletenec', 0.9), (1.145 * m.sz, 0.012, 'nyty', 0.0)])))
    m.kyrys(B0, OCEL, hladky, 1.05, 1000)
    m.mat(kov_(OC, pasy(kruh, [(0.955 * m.sz, 0.030, 'hranoly', 0.9)])))
    m.tasety(B0, OCEL, 9, 1.0, 0.20, 0.198)
    for n, c in ((-1, 2), (1, 3)):  # ramena: čtyři pláty přes sebe, zlaté lemy
        for i in range(4):
            o = q(n * (0.226 + 0.017 * i), 0, 1.448 - 0.050 * i)
            f = 1.24 * m.sx * (1 - 0.055 * i)
            m.mat(kov_(OC if i else MI, pasy(svisle((o.x, o.y), 0.115), [(o.z - 0.040, 0.030, 'pletenec' if i % 2 else 'hranoly', 1.0), (o.z - 0.014, 0.011, 'nyty', 0.0)])))
            m.loft([(o + V((n * 0.004, 0, -0.056)), 0.101 * f, 0.112 * f), (o + V((0, 0, -0.050)), 0.103 * f, 0.114 * f), (o + V((0, 0, -0.022)), 0.099 * f, 0.110 * f), (o + V((-n * 0.006, 0, 0.012)), 0.084 * f, 0.095 * f),
                    (o + V((-n * 0.016, 0, 0.036)), 0.056 * f, 0.064 * f), (o + V((-n * 0.024, 0, 0.046)), 0.022 * f, 0.028 * f)], B0, c, OCEL, 30, uhel=62)
    for n, c in ((-1, 8), (1, 9)):
        lok, dl, ram = m.lok[n], m.dl[n], q(n * 0.205, 0, 1.425)
        os = (dl - lok).normalized()
        dln = A(tuple(dl - os * 0.050), np.float32)
        osn = A(tuple(os), np.float32)
        m.mat(podle(lambda P, a=dln, b=osn, y=lok: ((P - a) @ b > 0) & (P[:, 1] < y.y), tmava, drat(kolem(ram, lok, 0.080))))
        rukav, m_k = m.lok, None
        # jedna paže po druhé, ať má každá svůj materiál
        t = m.hmota(c, B0, hladky, 0.3, 900, 0.008, 4, lambda p: hl(-0.05, 0.05, (p - lok).dot((os + (lok - ram).normalized()).normalized())))
        w = m.t * 1.02
        t.kost((ram, 0.070 * w), (ram.lerp(lok, 0.5), 0.063 * w), (lok, 0.050 * w), (lok.lerp(dl, 0.35), 0.050 * w), (dl - os * 0.05, 0.034 * w)), t.k(dl, (0.036 * w, 0.042 * w, 0.036 * w))
        for i in range(4):
            b = dl + os * 0.012 + V((n * 0.014, -0.004, 0.032 - 0.021 * i)) * w
            t.kost((b, 0.0132 * w), (b + os * 0.040 * w, 0.0128 * w), (b + os * 0.034 * w + V((-n * 0.030, 0, 0)) * w, 0.0118 * w))
        t.kost((dl + V((-n * 0.025, 0, 0.025)) * w, 0.015 * w), (dl + os * 0.045 * w + V((-n * 0.030, 0, 0.034)) * w, 0.012 * w))
        t.hotovo()
        L = (dl - lok).length
        m.mat(kov_(OC, pasy(kolem(lok, dl, 0.076), [(0.175 * L, 0.030, 'hranoly', 1.0), (0.46 * L, 0.050, 'pletenec', 1.0), (0.74 * L, 0.024, 'hranoly', 1.0)])))
        f = m.t * 1.06
        m.loft([(lok.lerp(dl, u), z * f, z * f) for u, z in ((0.08, 0.064), (0.10, 0.071), (0.16, 0.071), (0.45, 0.062), (0.74, 0.050), (0.80, 0.052), (0.82, 0.046))], B0, c, OCEL, 24, os, uhel=55)
        m.mat(kov_(MI))
        for r_, y_ in ((0.047, 0.020), (0.040, 0.034), (0.026, 0.044)):  # loket ze tří misek
            m.koule(lok + V((n * (0.010 + 0.2 * y_), y_, 0)), (r_ * f, r_ * 0.62 * f, r_ * 1.05 * f), B0, c, OCEL, 16)
    m.mat(kov_(OC, pasy(kruh, [(0.455 * m.sz, 0.026, 'hranoly', 1.0), (0.150 * m.sz, 0.024, 'hranoly', 1.0)])))
    m.holene(B0, OCEL, 1.08)
    m.mat(kov_(OC)).strevice(B0, OCEL, 0.0, 1.22)
    m.mat(kov_((0.60, 0.36, 0.09), pasy(kruh, [(0.99 * m.sz, 0.050, 'hranoly', 0.0)]), otluk=0.6, drs=0.30))
    m.pas(B0, 0.99, 0.206, None, 0.085, 0.86)
    s0 = q(0, -0.186, 0.99)  # přezka

    def spona(P, Q, kde=False):
        w = znak(P[:, 0] / 0.050, (P[:, 2] - s0.z) / 0.050)
        r_ = np.hypot(P[:, 0], P[:, 2] - s0.z)
        w = np.maximum(w * (r_ < 0.050), nhl(0.004, 0.002, np.abs(r_ - 0.054)))
        return np.ones(len(P)) if kde else (w, w, 0 * w)
    m.mat(kov_((0.20, 0.21, 0.24), spona, 0.4, 0.3, hl_=0.003))
    m.loft([(s0 + V((0, 0.012, 0)), 0.058, 0.058), (s0, 0.062, 0.062), (s0 - V((0, 0.012, 0)), 0.060, 0.060), (s0 - V((0, 0.016, 0)), 0.054, 0.054)], B0, 0, OCEL, 8, (0, -1, 0), uhel=30)
    # plášť a kožešina
    zz = 0.90 * m.sz

    def zada(P, Q):
        dole = P[:, 2] - 0.115 * m.sz
        return np.maximum(znak(P[:, 0] / 0.155, (P[:, 2] - zz) / 0.165) * (P[:, 1] > 0), pletenec(P[:, 0], dole, 0.062) * (np.abs(dole) < 0.034))
    m.mat(latka_((0.050, 0.010, 0.012), (0.095, 0.018, 0.018), zada, tk=1.6))
    m.plat(lambda u, v: q((u - 0.5) * 2 * (0.200 + 0.21 * v ** 0.7), 0.165 + 0.070 * hl(0.1, 0.5, v) + 0.070 * v - 0.135 * abs(2 * u - 1) ** 2.4 * (1 - 0.25 * v) + (0.010 + 0.030 * v) * sin((u - 0.5) * 21 + 0.8 * sin(v * 3)) + 0.010 * v * sin(u * 44 + v * 2),
                          1.47 - (1.43 + 0.02 * sin(u * 15)) * v - 0.05 * abs(2 * u - 1) ** 2 * (1 - v)), 40, 22, 0, 1.0, 1.2, 0.006, ven=(0, -1.0, 0.8))
    srs = Vlas((0.022, 0.015, 0.011), (0.105, 0.070, 0.046), 0.25)
    jadro = Mat(lambda P, N, Q: 0.003 * fbm(P, (90, 90, 40), 3), lambda P, N, Q, hv, e, sp, st: (nmix(A((0.014, 0.009, 0.007)), A((0.06, 0.04, 0.027)), clip(0.5 + 170 * hv, 0, 1)), 0 * hv + 0.85, 0 * hv, 0 * hv))
    m.mat(jadro).pelerina(B0, 1.30, 1.10, povrch=hladky, troj=700)
    m.mat(srs)
    for i in range(620):
        f, u = nah.uniform(0, 2 * pi), (i / 620) ** 0.75
        if cos(f) > 0.72 and u < 0.9:
            continue  # vpředu visí vousy
        R1, R2 = (0.085 + 0.205 * u ** 0.6) * m.sx * 1.10, (0.085 + 0.095 * u ** 0.6) * m.sx * 1.10
        z = 1.500 - 0.165 * u ** 1.4
        o = q(0, 0.01, z) + V((sin(f) * R1, -cos(f) * R2, 0))
        ven = V((sin(f), -cos(f), 0.55)).normalized()
        d = (V((sin(f) * 0.75, -cos(f) * 0.75, -0.95 - 0.5 * u)) + V((nah.uniform(-1, 1), nah.uniform(-1, 1), nah.uniform(-0.6, 0.6))) * 0.38).normalized()
        dl_, w = nah.uniform(0.055, 0.110), nah.uniform(0.0065, 0.0125)
        m.pramen([o - ven * 0.006, o + d * dl_ * 0.35 + ven * 0.014, o + d * dl_ * 0.72 + ven * 0.010, o + d * dl_ - ven * 0.002], [w * 0.8, w, w * 0.65, 0.0010], 0.45, 0, 1.0, ven, 3, i * 1.37)
    # hlava
    H = tvar_krale(m)
    vl, vl2 = (0.050, 0.036, 0.028), (0.230, 0.185, 0.150)
    vousJ, vlasJ = vlas_(vl, vl2, 0.3, 0.7), vlas_((0.030, 0.022, 0.018), (0.110, 0.090, 0.075), 0.3, 0.7)
    vous, vlas = Vlas((0.060, 0.042, 0.032), (0.235, 0.185, 0.145), 0.85), Vlas((0.045, 0.032, 0.026), (0.165, 0.132, 0.108), 0.6)
    vJ = lambda M: Mat(lambda P, N, Q: M.vyska(P, N, np.column_stack([P[:, 0] * 1.0 + P[:, 1] * 0.6, P[:, 2], 0 * P[:, 0]]).astype(np.float32)), lambda P, N, Q, *z: M.barva(P, N, np.column_stack([P[:, 0] + P[:, 1] * 0.6, P[:, 2], 0 * P[:, 0]]).astype(np.float32), *z))
    wh = lambda p: 0.25 + 0.75 * hl(h(0, 0, 1.36).z, h(0, 0, 1.60).z, p.z)
    # vlasy
    m.mat(vJ(vlasJ))
    t = m.hmota(1, B0, hladky, 0.2, 900, 0.008, 4, wh)
    rr = lambda *x: tuple(y * k for y in x)
    t.k(h(0, 0.012, 1.722), rr(0.092, 0.098, 0.084)), t.k(h(0, 0.050, 1.640), rr(0.088, 0.058, 0.090)), t.k(h(0, 0.070, 1.52), rr(0.095, 0.045, 0.080))
    t.hotovo()
    m.mat(vlas)
    for i in range(150):
        f = pi * (0.36 + 1.28 * (i + nah.random()) / 150)  # od spánku přes týl k druhému
        x, y = sin(f), -cos(f)
        vr = nah.random()
        zd = 1.30 + 0.10 * nah.random() + 0.05 * abs(x)
        o = h(x * 0.093, 0.010 + y * 0.098, 1.742 - 0.020 * vr)
        B, S = [], []
        w = nah.uniform(0.0065, 0.0125) * k
        fa = nah.uniform(0, 6)
        for j in range(7):
            u = j / 6
            z = 1.742 - 0.020 * vr + (zd - 1.742) * u
            rx, ry = 0.095 + 0.030 * u + 0.014 * vr + 0.011 * sin(u * 8 + fa) * u, 0.100 + 0.022 * u + 0.014 * vr + 0.008 * sin(u * 6 + fa * 2) * u
            B.append(h(x * rx, 0.012 + max(-0.02, y) * ry + 0.02 * u - (0.03 * u if y < 0 else 0), z)), S.append(w * (0.7, 1, 1, 0.95, 0.85, 0.6, 0.12)[j])
        m.pramen(B, S, 0.55, 1, wh, V((x, y, 0.1)), 5, i * 2.11)
    # obočí
    m.mat(vlas)
    for n in (-1, 1):
        for i in range(20):
            u = (i + nah.random() * 0.6) / 20
            o = H(n * (0.008 + 0.050 * u), -0.1165 + 0.030 * u ** 2.2, 1.7005 + 0.0065 * sin(pi * min(1, u * 1.25)) - 0.006 * u + nah.uniform(-0.003, 0.003))
            d = V((n * (0.45 + 0.6 * u), -0.55 + 0.35 * u, 0.55 - 1.0 * u)).normalized()
            L = nah.uniform(0.016, 0.026) * k
            m.pramen([o + V((0, 0.004, 0)), o + d * L * 0.5 + V((0, -0.002, 0)), o + d * L + V((n * 0.002, 0.0, -0.004))], [0.0034 * k, 0.0032 * k, 0.0005], 0.6, 1, 1.0, V((0, -1, 0.2)), 4, i * 3.3)
    # vousy: jádro, tři vrstvy pramenů, knír, dva copy se sponami
    dolu = 1.02
    wv = lambda p: 0.35 + 0.65 * hl(dolu, 1.60, p.z / m.sz)
    m.mat(vJ(vousJ))
    t = m.hmota(1, B0, hladky, 0.2, 1100, 0.008, 4, wv)
    t.obe(h(0.062, -0.030, 1.602), rr(0.018, 0.038, 0.042)), t.k(h(0, -0.078, 1.560), rr(0.064, 0.036, 0.032))
    for i in range(14):
        u = i / 13
        t.k(h(0, -0.086 - 0.050 * min(1, u * 2.4) + 0.012 * u, 1.560 + (dolu + 0.10 - 1.560) * u), rr(0.082 - 0.040 * u, 0.034 * (1 - 0.4 * u), 0.036))
    t.hotovo()
    m.mat(vous)
    for vrst, (kolik, zr, od, dl_) in enumerate(((64, 1.572, 0.006, 1.00), (46, 1.545, -0.006, 0.92), (56, 1.590, 0.013, 0.74))):
        for i in range(kolik):
            f = (-1 + 2 * (i + nah.random()) / kolik) * 1.42
            x, y = sin(f), cos(f)
            konec = zr + (dolu - zr) * dl_ * (1 - 0.42 * abs(x) ** 1.6) * nah.uniform(0.86, 1.04)
            o = h(x * 0.074, -0.018 - y * 0.076, zr + 0.055 * abs(x) ** 2)
            w, fa, B, S = nah.uniform(0.0065, 0.0125) * k, nah.uniform(0, 6), [], []
            for j in range(8):
                u = j / 7
                z = o.z + (h(0, 0, konec).z - o.z) * u
                sir = 1 + 0.35 * sin(pi * min(1, u * 1.3)) - 0.55 * u * u
                p = h(x * 0.078 * sir + 0.010 * sin(u * 9 + fa) * u, -0.018 - y * 0.080 - (0.055 * min(1, u * 2.2) + od) * (0.35 + 0.65 * y) - 0.006 * sin(u * 6 + fa * 2) * u, 1.5)
                B.append(V((p.x, p.y, z))), S.append(w * (0.55, 0.95, 1, 1, 0.95, 0.85, 0.6, 0.10)[j])
            m.pramen(B, S, 0.58, 1, wv, V((x, -y - 0.2, 0.1)), 5, 40 + i * 1.71 + vrst * 13)
    for n in (-1, 1):  # knír
        for i in range(20):
            u0 = i / 19
            B = [H(n * (0.004 + 0.015 * u0), -0.1215 + 0.006 * u0, 1.6225 + 0.003 * u0), H(n * (0.020 + 0.012 * u0), -0.1250 + 0.007 * u0, 1.6120 + 0.004 * u0), H(n * (0.036 + 0.014 * u0), -0.1190 + 0.008 * u0, 1.5920 + 0.006 * u0),
                 H(n * (0.049 + 0.015 * u0), -0.1200 + 0.004 * u0, 1.5620), H(n * (0.055 + 0.016 * u0), -0.1290, 1.5250 - 0.02 * u0), H(n * (0.050 + 0.016 * u0), -0.1370, 1.478 - 0.03 * nah.random())]
            w = nah.uniform(0.0040, 0.0064) * k
            B = [b + V((0, nah.uniform(-0.003, 0.003), nah.uniform(-0.004, 0.004))) for b in B]
            m.pramen(B, [w * z for z in (0.55, 1, 1.05, 0.95, 0.7, 0.08)], 0.7, 1, wv, V((n * 0.35, -1, 0.35)), 5, 90 + i * 2.3 + n)
    for n in (-1, 1):
        cesta = lambda u, n=n: h(n * (0.040 + 0.030 * sin(pi * min(1, u * 1.4)) - 0.012 * u), -0.128 - 0.056 * min(1, 2.2 * u) + 0.010 * u, 1.565 - 0.47 * u)
        m.mat(vous).cop(cesta, 0.0195 * k, 1, wv, V((n * 0.2, -1, 0)), 6.5, 30, 0.8)
        for j, u in enumerate((0.05, 0.50, 0.97)):
            o, d = V(cesta(u)), (V(cesta(min(1, u + 0.02))) - V(cesta(u - 0.02))).normalized()
            m.mat(kov_((0.62, 0.37, 0.09), pasy(kolem(o - d * 0.02, o + d * 0.02, 0.024), [(0.02, 0.034, 'runy', 0.0)], 0.8), 0.5, 0.28, hl_=0.0012))
            m.loft([(o + d * z, w * k, w * k) for z, w in ((-0.021, 0.021), (-0.019, 0.0255), (-0.013, 0.0245), (0.013, 0.0245), (0.019, 0.0255), (0.021, 0.021))], B0, 1, OCEL, 16, d, wv, 40)
        o = V(cesta(1.0))
        m.mat(vous)
        for j in range(9):  # střapec
            g = V((nah.uniform(-1, 1), nah.uniform(-1, 0.6), 0)) * 0.016
            m.pramen([o, o + g + V((0, 0, -0.022)), o + g * 1.3 + V((0, 0, -0.045)), o + g * 0.8 + V((0, 0, -0.070 - 0.02 * nah.random()))], [0.007, 0.009, 0.007, 0.0008], 0.6, 1, wv, V((0, -1, 0)), 5, 130 + j * 1.9 + n)
        # copy od spánků
        c2 = lambda u, n=n: h(n * (0.092 + 0.022 * u), -0.030 - 0.055 * u - 0.02 * sin(u * 3), 1.700 - 0.32 * u)
        m.mat(vlas).cop(c2, 0.0115 * k, 1, wh, V((n, -0.6, 0)), 7, 24, 0.8)
        o, d = V(c2(0.97)), V((0, 0, -1))
        m.mat(kov_((0.62, 0.37, 0.09), None, 0.5, 0.28))
        m.loft([(o + d * z, w * k, w * k) for z, w in ((-0.014, 0.0125), (-0.012, 0.0155), (0.012, 0.0155), (0.014, 0.0125))], B0, 1, OCEL, 12, d, wh, 40)
    r0 = h(0, 0, 1.743).z
    koruna(m, B0, OCEL, 0.105, 1.05, n=11, sir=0.023, naklon=0.016, drahokam=(0.8, 0.92, 1.0), mk=kov_(MI, pasy(svisle((0, h(0, 0.004, 0).y), 0.115), [(r0, 0.030, 'hranoly', 1.0), (r0 + 0.075, 0.034, 'pletenec', 1.0)]), 0.5, 0.24, hl_=0.0012, hust=1.5), md=klenot())
    # sekera
    p, sm, ko = m.osa()
    m.mat(dreva()).tyc([(p - sm * 0.36, 0.017), (p - sm * 0.1, 0.019), (p + sm * 0.2, 0.018), (p + sm * 0.68, 0.020)], B0, 8, n=14)
    m.mat(kozene)
    for i in range(16):
        u = -0.20 + 0.026 * i
        m.tyc([(p + sm * u, 0.0195), (p + sm * (u + 0.013), 0.0225), (p + sm * (u + 0.026), 0.0195)], B0, 8, n=14, uhel=80)
    tv = kolem(p, p + sm, 0.028)
    zl = kov_((0.62, 0.37, 0.09), pasy(tv, [(-0.335, 0.036, 'runy', 0.0), (0.285, 0.036, 'pletenec', 0.0), (0.46, 0.036, 'runy', 0.0)], 0.8), 0.6, 0.30, hl_=0.0014)
    m.mat(zl)
    for u in (-0.36, 0.26, 0.435):
        m.loft([(p + sm * (u + z), w, w) for z, w in ((0, 0.021), (0.003, 0.0275), (0.047, 0.0275), (0.050, 0.021))], B0, 8, OCEL, 18, sm, uhel=40)
    m.tyc([(p - sm * 0.36, 0.024), (p - sm * 0.39, 0.030), (p - sm * 0.42, 0.018), (p - sm * 0.43, 0.004)], B0, 8, OCEL, 14)
    o = p + sm * 0.60
    o_, s_, k_ = (A(tuple(x), np.float32) for x in (o, sm, ko))

    def rytina(P, Q, kde=False):
        x, y = (P - o_) @ s_, np.abs((P - o_) @ k_)
        brit = 0.29 - 0.055 * (np.abs(x) / 0.20) ** 2.2
        a_ = pletenec(y - 0.03, x, 0.052) * (np.abs(x) < 0.027) * (y > 0.045) * (y < 0.185)
        g = brit - y
        b_ = nhl(1.25, 0.75, runy(x + 0.2, g - 0.072, 0.034, 2)) * (np.abs(x) < 0.135) * (np.abs(g - 0.072) < 0.018)
        l_ = nhl(0.0030, 0.0015, np.abs(g - 0.046)) + nhl(0.0024, 0.0012, np.abs(g - 0.098)) * (np.abs(x) < 0.15)
        if kde:
            return ((np.abs(x) < 0.03) & (y < 0.19)) | (np.abs(g - 0.072) < 0.028)
        w = clip(np.maximum(a_, np.maximum(b_, l_)), 0, 1)
        return w, w * 0.95, 0 * w
    m.mat(kov_(MI, rytina, 1.0, 0.24, rez=0.22, hl_=0.0014))
    for z in (1, -1):
        cepel(m, o, sm, ko * z, 0.29, 0.046, 0.200, 0.021, nu=14, nv=16)
    m.mat(kov_(OC, pasy(tv, [(0.60, 0.120, 'hranoly', 1.0)]), 0.8))
    m.loft([(o + sm * z, w, w) for z, w in ((-0.090, 0.024), (-0.085, 0.036), (-0.055, 0.032), (0.055, 0.032), (0.085, 0.036), (0.090, 0.024))], B0, 8, OCEL, 8, sm, uhel=30)
    m.mat(kov_(MI)).tyc([(o + sm * 0.085, 0.024), (o + sm * 0.13, 0.021), (o + sm * 0.20, 0.010), (o + sm * 0.25, 0.001)], B0, 8, OCEL, 8, uhel=30)
    return m


# ================================================================ 3) temný král: černá gotická zbroj, bronzová posmrtná maska
def malba(b, sv, st_, vzor=None, kv=0.6, drs=0.42, hlb=0.0025, zl=(0.42, 0.235, 0.065), tahy=1.0, svit=(0.30, 0.80, 1.0), hust=1.0, hrana=0.8):
    """Malovaná plocha jako temný olej: světlo shora, tahy štětce, zašlé hrany, studené stíny."""
    b, sv, st_ = A(b), A(sv), A(st_)

    def v(P, N, Q):
        h = 0.0012 * fbm(P, 10, 3) - 0.0006 * np.exp(-(sum_(P, (50, 50, 13), 9) / 0.03) ** 2) * nhl(0.0, 0.4, sum_(P, 8, 4))
        return h + hlb * vzor(P, Q)[0] if vzor else h

    def c(P, N, Q, h, e, sp, st):
        R = P @ A([[0.80, 0.36, -0.48], [-0.6, 0.48, -0.64], [0, 0.8, 0.6]], np.float32)
        n = fbm(R, (18, 60, 18), 4, 2) * tahy
        t = clip(0.42 + 0.26 * N[:, 2] - 0.08 * N[:, 1] + 0.55 * n - 0.7 * (1 - st), 0, 1)
        k = nmix(nmix(st_, b, nhl(0.0, 0.55, t)), sv, 0.7 * nhl(0.55, 1.0, t))
        d, kk, s_ = drs + 0.16 * n, 0 * n + kv, 0 * n
        if vzor:
            w, z, s_ = vzor(P, Q)
            m = vzor(P, Q, True)
            k = nmix(k, nmix(A(zl) * 0.35, A(zl) * 1.5, clip(t + 0.35 * (w - 0.5), 0, 1)), z)
            k = nmix(k, st_ * 0.5, 0.8 * m * (1 - nhl(0.1, 0.45, w)) * (1 - z) * (1 - s_))
            kk = kk + 0.35 * z
        k = nmix(k, sv * 1.25, hrana * nhl(0.2, 0.9, e + 0.2 * n))
        k = nmix(k, A((0.060, 0.032, 0.020)), 0.5 * nhl(0.15, 0.6, fbm(P, 9, 4, 9) + 0.6 * (0.6 - st)))
        k = nmix(k, A(svit), s_)
        return k * (1 - 0.6 * sp * (1 - s_))[:, None], clip(d - 0.1 * e, 0.2, 1), clip(kk, 0, 1), s_
    return Mat(v, c, hust)


def lem_q(sir, dl, w=0.009, uvnitr=None):
    """Zlatý lem kolem plátu podle jeho vlastních souřadnic; tvar plátu je zúžený, takže se lem drží okraje."""
    def fn(P, Q, kde=False):
        s, t = Q[:, 0], Q[:, 1]
        kr = np.minimum(np.minimum(s, sir - s), dl - t)
        l_ = nhl(w * 1.15, w * 0.85, kr)
        x = pletenec(t, s - sir / 2, sir * 0.16) * (np.abs(s - sir / 2) < sir * 0.085) * (t > dl * 0.12) * (t < dl * 0.80) if uvnitr == 'pletenec' else 0 * s
        r_ = nhl(1.25, 0.75, usecky((s - sir / 2) / (sir * 0.30) + 0.5, 0.5 - (t - dl * 0.55) / (sir * 0.42), _R[int(Q[0, 2]) % 8]) / 0.085) * (np.abs(s - sir / 2) < sir * 0.16) * (np.abs(t - dl * 0.55) < sir * 0.23) if uvnitr == 'runa' else 0 * s
        if kde:
            return np.maximum(nhl(w * 2.0, w * 1.1, kr), np.maximum(r_, 1.0 * (np.abs(s - sir / 2) < sir * 0.09) * (uvnitr == 'pletenec')))
        return np.maximum(l_, x) - 0.8 * r_, np.maximum(l_, x * 0.9), r_
    return fn


def kov():
    m = Malovany('durin_kov', 1.36, 0.90, 1.38, 1.10, 'obe', tex=TEX)
    nah = random.Random(5)
    q, h, k = m.q, m.h, m.hh
    OC = ((0.040, 0.046, 0.060), (0.24, 0.27, 0.32), (0.006, 0.007, 0.014))
    BR = ((0.200, 0.108, 0.036), (0.58, 0.37, 0.15), (0.030, 0.012, 0.007))
    LA = ((0.030, 0.012, 0.014), (0.085, 0.034, 0.032), (0.006, 0.003, 0.006))
    ocel, bronz, hadr = malba(*OC), malba(*BR, kv=0.85, drs=0.34), malba(*LA, kv=0, drs=0.9, hrana=0.3)
    kruh = svisle((0, 0), 0.25)
    # spodek: tmavá kroužková zbroj a rozedraná suknice až k zemi
    krouz = drat(kruh, (0.13, 0.135, 0.15), 0.0075)
    m.mat(krouz).nohy(B0, B0, 0.44, 1.0, troj=600, povrch=hladky)
    m.roucho(B0, 0.34, 1.02, 0.205, 0.160, 6, 0.012, 0.5, 700)
    m.mat(hadr)
    for i in range(22):  # cáry suknice
        f = 2 * pi * (i + 0.5) / 22
        c_, s_ = cos(f), sin(f)
        w, L, fa = 0.050 * nah.uniform(0.8, 1.3), (0.88 if s_ > -0.2 else 0.72) * nah.uniform(0.78, 1.0), nah.uniform(0, 6)
        fn = lambda u, v, c_=c_, s_=s_, w=w, L=L, fa=fa: q((c_ * (0.176 + 0.105 * v ** 0.8) - s_ * (u - 0.5) * 2 * w * (1.25 - 0.95 * v ** 3)) * 1.0, (s_ * (0.176 + 0.120 * v ** 0.8) * 0.90 + c_ * (u - 0.5) * 2 * w * (1.25 - 0.95 * v ** 3)) + 0.014 * v * sin(v * 6 + fa + u * 3), 1.0 - L * v + 0.05 * sin(u * 5 + fa) * v)
        m.plat(fn, 4, 9, 4 if c_ < 0 else 5, w * 2.4, L * 0.9, 0.004, 0.42, ven=(0, 0, 0.6))
    # suknice ze tří řad špičatých plátů
    for rada, (n_, z0, L, r0, r1) in enumerate(((9, 0.80, 0.30, 0.196, 0.262), (9, 0.92, 0.26, 0.186, 0.236), (9, 1.03, 0.22, 0.176, 0.208))):
        for i in range(n_):
            f = -pi / 2 + 2 * pi * (i + (0.5 if rada == 1 else 0)) / n_
            sir = 2 * pi * (r0 + r1) / 2 / n_ * 1.28 * m.sx
            m.mat(malba(*OC, lem_q(sir, L * m.sz, 0.010, 'runa' if rada == 0 else 'pletenec' if rada == 1 else None), hust=1.1))
            w = pi / n_ * 1.34

            def fn(u, v, f=f, w=w, z0=z0, L=L, r0=r0, r1=r1):
                x = 2 * u - 1
                sp = 1 - 0.80 * hl(0.55, 1.0, v) * 1.0
                a_ = f + x * w * sp
                r_ = r0 + (r1 - r0) * v ** 0.8 + 0.012 * (1 - x * x) + 0.010 * sin(pi * v)
                return q(cos(a_) * r_, sin(a_) * r_ * 0.90, z0 - L * v + 0.02 * x * x * (1 - v))
            m.plat(fn, 8, 10, lambda p, f=f: 0 if abs(cos(f)) < 0.3 else 4 if cos(f) < 0 else 5, sir, L * m.sz, 0.006, 0.42, i * 3 + rada, ven=(0, 0, 0.8))
    # trup: jeden plát s hřebenem, zlaté filigrány, žhnoucí znak
    zc = 1.255 * m.sz

    def hrud(P, Q, kde=False):
        X, Z, vp = P[:, 0], P[:, 2] - zc, P[:, 1] < 0
        w = znak(X / 0.075, Z / 0.075) * vp * (np.hypot(X, Z) < 0.085)
        kr = np.maximum(nhl(0.0050, 0.0030, np.abs(np.hypot(X, Z) - 0.092)), nhl(0.0035, 0.0020, np.abs(np.hypot(X, Z) - 0.103))) * vp
        oh = np.abs(np.abs(X) - 0.105 - 0.55 * np.abs(Z) ** 1.3)
        p_ = pletenec(P[:, 2], np.abs(X) - 0.135 - 0.25 * clip(Z, -0.1, 0.2), 0.036) * (np.abs(np.abs(X) - 0.135 - 0.25 * clip(Z, -0.1, 0.2)) < 0.019) * (np.abs(P[:, 1]) > 0.03)
        zl = clip(np.maximum(kr, p_), 0, 1)
        return np.maximum(zl, w) if kde else (zl - 0.6 * w, zl * 0.95, w)
    m.mat(malba(*OC, hrud, hlb=0.003, hust=1.3)).kyrys(B0, KOV, hladky, 1.04, 1200)
    m.mat(malba(*BR, pasy(kruh, [(0.995 * m.sz, 0.050, 'hranoly', 0.0)]), kv=0.85, drs=0.35, hlb=0.003)).pas(B0, 0.995, 0.186, None, 0.075, 0.88)
    # límec, který kryje krk a mezeru k ramenům
    m.mat(malba(*OC, pasy(kruh, [(1.455 * m.sz, 0.026, 'pletenec', 1.0)]), hust=1.2))
    m.loft([(q(0, 0.008, z), a * m.sx, b * m.sx) for z, a, b in ((1.395, 0.190, 0.135), (1.405, 0.196, 0.140), (1.440, 0.165, 0.128), (1.475, 0.112, 0.108), (1.520, 0.100, 0.104), (1.525, 0.088, 0.092))], B0, 0, KOV, 32, uhel=50)
    # ramena: pláty přes sebe jako dračí šupiny, špičky do stran
    for n, c in ((-1, 2), (1, 3)):
        o = q(n * 0.190, 0.0, 1.425)
        m.mat(malba(*OC, hrana=0.4))
        m.koule(o + V((n * 0.02, 0, 0.0)), (0.135, 0.140, 0.120), B0, c, KOV, 16)
        for i in range(5, -1, -1):
            sir, dl_ = 0.30 - 0.018 * i, 0.150 - 0.006 * i
            m.mat(malba(*OC, lem_q(sir, dl_, 0.0085, 'pletenec' if i == 0 else None), hust=1.15))

            def fn(u, v, i=i, n=n, o=o):
                x = 2 * u - 1
                f = x * 1.75 * (1 - 0.66 * hl(0.60, 1.0, v))  # kolem ramene, dole se zúží do špičky
                e = 1.32 - 0.36 * i - 0.98 * v + 0.10 * x * x  # výška na kouli
                R = 0.150 + 0.0095 * (5 - i) + 0.030 * v * v + 0.022 * hl(0.5, 1, v) * (1 - x * x)
                return o + V((n * cos(e) * cos(f) * R * 1.10, sin(f) * cos(e) * R * 1.12, sin(e) * R * 0.95 + 0.018 * (5 - i) * 0.4))
            m.plat(fn, 14, 8, c, sir, dl_, 0.005, 1.0, i, ven=tuple(o))
        m.mat(bronz)
        for j, y in enumerate((-0.055, 0.0, 0.055)):  # trny na horním plátu
            a_ = o + V((n * (0.085 - 0.2 * abs(y)), y, 0.142))
            m.trn(a_, a_ + V((n * (0.050 + 0.02 * (j == 1)), y * 0.5, 0.090 + 0.045 * (j == 1))), 0.014, B0, c, (n * 0.012, 0, -0.008), 8, KOV)
    # ruce
    for n, c in ((-1, 8), (1, 9)):
        lok, dl, ram = m.lok[n], m.dl[n], q(n * 0.205, 0, 1.425)
        os = (dl - lok).normalized()
        m.mat(drat(kolem(ram, lok, 0.085), (0.13, 0.135, 0.15), 0.0075))
        t = m.hmota(c, B0, hladky, KOV, 500, 0.009, 4, lambda p: hl(-0.05, 0.05, (p - lok).dot((os + (lok - ram).normalized()).normalized())))
        t.kost((ram, 0.092), (ram.lerp(lok, 0.5), 0.080), (lok, 0.064), (lok.lerp(dl, 0.7), 0.052)).hotovo()
        L = (dl - lok).length
        m.mat(malba(*OC, pasy(kolem(lok, dl, 0.085), [(0.12 * L, 0.018, 'lem', 1.0), (0.42 * L, 0.052, 'svit', 0.0), (0.74 * L, 0.016, 'lem', 1.0)], 0.62), hust=1.2))
        m.loft([(lok.lerp(dl, u), z, z) for u, z in ((-0.06, 0.070), (-0.04, 0.090), (0.10, 0.086), (0.45, 0.075), (0.72, 0.062), (0.80, 0.064), (0.82, 0.054))], B0, c, KOV, 20, os, uhel=40)
        m.mat(bronz)
        m.trn(lok + V((n * 0.02, 0.045, 0)), lok + V((n * 0.065, 0.185, 0.075)), 0.030, B0, c, (0, 0.01, -0.02), 10, KOV)  # osten na lokti
        for i in range(3):  # hřeben předloktí
            a_ = lok.lerp(dl, 0.18 + 0.24 * i)
            ven = (V((n, 0.25, 0.35)) - os * V((n, 0.25, 0.35)).dot(os)).normalized()
            m.trn(a_ + ven * 0.066, a_ + ven * (0.128 - 0.014 * i) - os * 0.035, 0.015, B0, c, n=7, a_=KOV)
        m.mat(ocel)
        t = m.hmota(c, B0, pruhy((0, 1, 0), 34, 0.003), KOV, 900, 0.0062, 2)
        t.k(dl - os * 0.01, (0.046, 0.052, 0.048))
        for i in range(4):
            b = dl + os * 0.014 + V((n * 0.016, -0.004, 0.041 - 0.027 * i))
            t.kost((b, 0.0178), (b + os * 0.048, 0.0168), (b + os * 0.042 + V((-n * 0.040, 0, 0)), 0.0150))
        t.kost((dl + V((-n * 0.032, 0, 0.032)), 0.020), (dl + os * 0.055 + V((-n * 0.040, 0, 0.042)), 0.016))
        t.hotovo()
    # nohy: holeně s hřebenem, špičaté železné boty
    for n, c in ((-1, 6), (1, 7)):
        x = q(n * 0.115, 0, 0).x
        m.mat(malba(*OC, pasy(svisle((x, 0), 0.10), [(0.465 * m.sz, 0.020, 'lem', 1.0), (0.30 * m.sz, 0.050, 'hranoly', 1.0), (0.12 * m.sz, 0.018, 'lem', 1.0)])))
        m.loft([(V((x, y, z * m.sz)), a, a * 1.12) for z, y, a in ((0.07, 0.016, 0.074), (0.09, 0.016, 0.082), (0.16, 0.014, 0.076), (0.32, 0.004, 0.094), (0.45, -0.010, 0.096), (0.50, -0.014, 0.102), (0.51, -0.014, 0.090))], B0, c, KOV, 20, uhel=40,
               tvar=lambda f: 1 + 0.16 * max(0, -sin(f)) ** 8)
        m.mat(bronz).trn(V((x, -0.095, 0.47 * m.sz)), V((x + n * 0.012, -0.200, 0.60 * m.sz)), 0.030, B0, c, (0, -0.01, -0.02), 9, KOV)
        m.mat(ocel)
        for i in range(6):
            u = i / 5
            y = 0.050 - 0.200 * u
            hh_ = 0.115 - 0.062 * u
            m.loft([(V((x, y + 0.030, 0.0)), 0.080 * (1 - 0.30 * u * u), hh_ * 1.05), (V((x, y - 0.026, 0.0)), 0.082 * (1 - 0.42 * u * u), hh_ * 0.90)], B0, c, KOV, 18, (0, 1, 0), uhel=60, tvar=lambda f_: 1.0 if sin(f_) < 0.05 else 0.05)
        m.trn(V((x, -0.165, 0.024)), V((x + n * 0.004, -0.300, 0.020)), 0.046, B0, c, (0, 0, 0.012), 12, KOV)
    # hlava: bronzový odlitek královy tváře v temné přilbě
    w1 = lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z)
    H = tvar_krale(m, maska=malba(*BR, kv=0.85, drs=0.33, hlb=0, hust=2.0))
    m.mat(klenot((0.30, 0.80, 1.0)))
    for n in (-1, 1):
        m.koule(H(n * 0.0325, -0.078, 1.681), tuple(x * k for x in (0.019, 0.010, 0.0095)), B0, 1, 1.0, 12)
    M_ = lambda *x: tuple(y * k for y in x)
    m.mat(malba(*OC, pasy(svisle((0, h(0, 0.01, 0).y), 0.115), [(h(0, 0, 1.752).z, 0.030, 'hranoly', 1.0)]), hust=1.4))
    t = m.hmota(1, B0, hladky, KOV, 1500, 0.0062, 4, w1, [(h(0, -0.150, 1.640), M_(0.082, 0.120, 0.098))])
    t.k(h(0, 0.010, 1.715), M_(0.104, 0.118, 0.106)), t.k(h(0, 0.022, 1.63), M_(0.105, 0.098, 0.096)), t.kost((h(0, 0.025, 1.45), 0.105), (h(0, 0.015, 1.58), 0.112))
    for n in (-1, 1):
        t.kost((h(n * 0.088, -0.040, 1.715), 0.020 * k), (h(n * 0.092, -0.058, 1.65), 0.022 * k), (h(n * 0.084, -0.082, 1.585), 0.015 * k), (h(n * 0.070, -0.105, 1.545), 0.006 * k))
    t.hotovo()
    m.mat(bronz)
    m.tyc([(h(0, -0.128, 1.700), 0.010 * k), (h(0, -0.125, 1.755), 0.012 * k), (h(0, -0.070, 1.822), 0.013 * k), (h(0, 0.030, 1.838), 0.013 * k), (h(0, 0.115, 1.780), 0.010 * k)], B0, 1, KOV, 8)
    # kovový vous: dlouhé vlnité prameny do špičky
    vk = Mat(lambda P, N, Q: 0.0035 * np.abs(np.sin(Q[:, 0] * 2 * np.pi * 3)) ** 0.7 + 0.0010 * fbm(P, 16, 2),
             lambda P, N, Q, hv, e, sp, st: (lambda t: (nmix(nmix(A(BR[2]), A(BR[0]), nhl(0.0, 0.5, t)), A(BR[1]), nhl(0.5, 1.0, t)), 0.34 + 0.15 * (1 - t), 0 * t + 0.85, 0 * t))(clip(0.20 + 0.20 * N[:, 2] + 150 * (hv - 0.0015) + 0.40 * fbm(P, (12, 12, 40), 3, 4) - 0.5 * (1 - st), 0, 1)))
    wv = lambda p: 0.38 + 0.62 * hl(1.00, 1.60, p.z / m.sz)
    m.mat(vk)
    for rada, (kolik, z0, z1, ven) in enumerate(((17, 1.585, 1.01, 0.0), (14, 1.580, 1.12, 0.018), (11, 1.590, 1.28, 0.034))):
        for i in range(kolik):
            x = (i - (kolik - 1) / 2) / ((kolik - 1) / 2)
            zk, w, fa = z1 + 0.17 * abs(x) ** 1.4, 0.0165 * k * nah.uniform(0.85, 1.2), i * 1.7 + rada
            B = []
            for j in range(11):
                u = j / 10
                B.append(h(x * (0.074 + 0.022 * sin(pi * min(1, u * 1.3)) - 0.052 * u * u) + 0.010 * sin(u * 10 + fa) * u, -0.066 - (0.040 + ven) * (1 - 0.6 * x * x) * min(1, 0.4 + u * 2) - 0.040 * (1 - x * x) * u + 0.03 * u * u, z0 + 0.03 * x * x + (zk - z0) * u))
            m.pramen(B, [w * z for z in (0.8, 1.0, 1.08, 1.08, 1.05, 1.0, 0.92, 0.80, 0.62, 0.38, 0.03)], 0.62, 1, wv, V((x * 0.9, -1, 0.1)), 8, rada * 20 + i)
    for n in (-1, 1):
        for i in range(3):
            B = [H(n * 0.006, -0.128, 1.622 - 0.005 * i), H(n * 0.026, -0.130, 1.612 - 0.007 * i), H(n * 0.048, -0.118, 1.588 - 0.009 * i), H(n * 0.064, -0.112, 1.548 - 0.010 * i), H(n * 0.070, -0.120, 1.500 - 0.012 * i), H(n * (0.060 - 0.008 * i), -0.132, 1.440 - 0.016 * i)]
            m.pramen(B, [0.0085 * k * z for z in (0.6, 1.0, 1.1, 0.95, 0.65, 0.04)], 0.8, 1, wv, V((n * 0.4, -1, 0.4)), 7, 70 + i + n * 5)
    # koruna z vysokých hrotů s runou
    koruna(m, B0, KOV, 0.235, 1.16, 1.742, 13, (0.30, 0.80, 1.0), malba(*OC, pasy(svisle((0, h(0, 0.004, 0).y), 0.125), [(h(0, 0, 1.757).z, 0.026, 'hranoly', 1.0)]), hust=1.3), klenot((0.30, 0.80, 1.0)), 0.0165, 0.035)
    # plášť roztrhaný na cípy
    roz = [nah.random() for _ in range(60)]
    m.mat(malba(*LA, None, kv=0, drs=0.92, hrana=0.25))
    for vr, (dolu, sr, od) in enumerate(((0.04, 0.36, 0.0), (0.30, 0.31, 0.030))):
        m.plat(lambda u, v, dolu=dolu, sr=sr, od=od, vr=vr: q((u - 0.5) * 2 * (0.185 + (sr - 0.185) * v ** 0.7), 0.140 + od + 0.075 * hl(0.1, 0.5, v) + 0.085 * v - 0.120 * abs(2 * u - 1) ** 2.4 * (1 - 0.25 * v) + (0.012 + 0.030 * v) * sin((u - 0.5) * 19 + vr * 2 + 0.8 * sin(v * 3)) + 0.012 * v * sin(u * 41 + v * 2),
               1.45 + (dolu - 1.45) * v * (1 - (0.30 * roz[int(u * 18) + vr * 20] if int(u * 36) % 2 else 0.0) * hl(0.75, 1.0, v)) - 0.05 * abs(2 * u - 1) ** 2 * (1 - v)), 36, 22, 0, 1.0, 1.3, 0.005, ven=(0, -1.0, 0.8))
    # sekera jako půlměsíc
    p, sm, ko = m.osa()
    m.mat(malba((0.030, 0.022, 0.020), (0.10, 0.075, 0.062), (0.006, 0.005, 0.006), kv=0, drs=0.6)).tyc([(p - sm * 0.42, 0.017), (p, 0.020), (p + sm * 0.80, 0.021)], B0, 8, n=12)
    m.mat(bronz)
    for u in (-0.20, 0.16, 0.38):
        m.loft([(p + sm * (u + z), w, w) for z, w in ((0, 0.022), (0.004, 0.030), (0.020, 0.026), (0.036, 0.030), (0.040, 0.022))], B0, 8, KOV, 14, sm, uhel=40)
    m.trn(p - sm * 0.40, p - sm * 0.56, 0.024, B0, 8, n=8, a_=KOV)
    o = p + sm * 0.62
    oa, sa, ka = (A(tuple(x), np.float32) for x in (o, sm, ko))

    def br(P, Q, kde=False):
        x, y = (P - oa) @ sa, np.abs((P - oa) @ ka)
        g = 0.33 - 0.135 * (np.abs(x) / 0.33) ** 2.2 - y
        l_ = np.maximum(nhl(0.0045, 0.0030, np.abs(g - 0.042)), nhl(0.0035, 0.0020, np.abs(g - 0.112)))
        r_ = nhl(1.25, 0.75, runy(x + 0.3, g - 0.077, 0.044, 1, 0.085)) * (np.abs(x) < 0.23) * (np.abs(g - 0.077) < 0.023)
        p_ = pletenec(y, x, 0.050) * (np.abs(x) < 0.026) * (y > 0.04) * (g > 0.125)
        z = clip(np.maximum(l_ * (np.abs(x) < 0.27), p_), 0, 1)
        return np.maximum(z, r_) if kde else (z - 0.8 * r_, z * 0.95, r_)
    m.mat(malba(*OC, br, kv=0.8, drs=0.30, hust=1.2, hlb=0.002))
    cepel(m, o, sm, ko, 0.33, 0.050, 0.33, 0.024, 0.135, 16, 24, a=KOV)
    cepel(m, o, sm, -ko, 0.17, 0.045, 0.13, 0.022, 0.060, 10, 14, a=KOV)
    m.mat(bronz)
    m.loft([(o + sm * z, w, w) for z, w in ((-0.080, 0.024), (-0.074, 0.040), (-0.045, 0.033), (0.045, 0.033), (0.074, 0.040), (0.080, 0.024))], B0, 8, KOV, 12, sm, uhel=30)
    m.trn(o + sm * 0.075, o + sm * 0.34, 0.027, B0, 8, n=8, a_=KOV)
    return m


if __name__ == '__main__':
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    V3 = {'kral': kral, 'film': film, 'kov': kov}
    for j in [a for a in ARG if a in V3] or list(V3):
        random.seed(3)
        m = V3[j]()
        m.uloz()
        if '--foto' in ARG and j != 'kral':
            kam = ARG[ARG.index('--foto') + 1]
            m.vyfot(f'{kam}/durin_{j}.png', [(0.45, 0.10, 0.88, 2.05), (2.7, 0.10, 0.88, 2.05), (0.30, 0.03, m.h(0, 0, 1.66).z, 0.48)], vzorku=24)
