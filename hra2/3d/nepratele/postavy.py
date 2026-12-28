"""Hra 2 – všechny postavy v realistickém stylu (vlastní malované textury). Lidé, elfové, trpaslíci, čarodějové, skřeti a nazgúlové jsou tady,
zvířata a obludy v zver.py. Zlí mají realistický styl zkombinovaný s temným (styl v STYL).

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/nepratele/postavy.py -- [jména] [--foto složka] [--tex 1024]
Bez jmen vyrobí všechny. Uloží modely/nep/<jméno>.json + _barva, _normala, _lesk.webp (formát: platno.py). Předlohy: popisy z knih a vzhled z filmů.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import realne
from realne import *
from realne import _jen

realne.STYL.update({j: st for st, L in {
    'trpaslik': 'trpaslik trpaslik_tezky gimli durin_film dain', 'elf': 'elf_mec elf_luk legolas glorfindel gandalf_bily cirdan', 'gondor': 'gondor gondor_kopi aragorn boromir', 'harad': 'haradsky olifant',
    'ork': 'skret0 skret1 skret2 vrrk', 'uruk': 'uruk ugluk uruk_kopi o vrrk_jezdec troll_zbroj', 'temny': 'nazgul angmar angmar_led khamul duch j saruman okridlenec', 'sauron': 'sauron usta',
}.items() for j in L.split()})
realne.TEXTURA.update({j: 2048 for j in 'cirdan bombadil boromir dain gandalf gandalf_bily saruman glorfindel aragorn sauron angmar angmar_led khamul ugluk nazgul usta odula smak okridlenec olifant ent stromovous'.split()})
realne.VYCHOZI.update(vrrk='srst', vrrk_jezdec='srst', pavouk='chitin', odula='chitin', smak='supiny', okridlenec='zla', olifant='slon', ent='kura', stromovous='kura', huorn='kura', troll_zbroj='zla')


# ================================================================ společné díly
def prilba(m, barva, spicka=0.10, r=1.0, dolu=1.665, nos=False, lic=True, lem=None, hreben=0.0, pasy_=None, n=0, a=KOV):
    """Kovaná přilba: zvon s obrubou, výztuha přes temeno, nýty, lícnice, nánosník."""
    h, k = m.h, m.hh * r
    n = n or (30 if m.podrobne else 22)
    sou = svisle((0, h(0, 0.004, 0).y), 0.105 * k)
    z0 = h(0, 0, dolu + 0.020).z
    M = m.kov(barva, m.pasy(sou, pasy_ or [(z0, 0.028, None, None), (z0 + 0.022, 0.008, 'nyty', 0.0)]))
    R = [(dolu - 0.004, 1.035), (dolu, 1.055), (dolu + 0.034, 1.055), (dolu + 0.038, 1.015), (1.735, 1.0), (1.770, 0.90), (1.795, 0.72), (1.812, 0.50), (1.822 + spicka * 0.30, 0.20), (1.828 + spicka * 0.7, 0.08), (1.83 + spicka, 0.01)]
    _jen(m, M, lambda: m.loft([(h(0, 0.004, z), 0.094 * f * k, 0.112 * f * k) for z, f in R], barva, 1, a, n, uhel=50))
    if hreben:  # žebro kopíruje zvon
        Z_ = [(z, f) for z, f in R if z > dolu + 0.030 and z < 1.80]
        B = [(h(0, 0.004 - 0.112 * f * r, z), hreben * 0.75 * k) for z, f in Z_] + [(h(0, 0.004 + 0.112 * f * r, z), hreben * 0.75 * k) for z, f in Z_[::-1]]
        m.tyc(B, lem or barva, 1, OCEL, 8)
    if lic:
        sir, dl = 0.115 * k, 0.105 * k
        lq = lem_q(sir, dl, 0.0055)
        L_ = m.kov(barva, lq if m.styl['zl'] else (lambda P, Q, kde=False: lq(P, Q, True) if kde else (lq(P, Q)[0], 0 * Q[:, 0], 0 * Q[:, 0])))
        for n_ in (-1, 1):
            m.mat(L_).plat(lambda u, v: h(n_ * (0.099 * r - 0.026 * u * u - 0.017 * v + 0.004 * sin(pi * u)), 0.045 - 0.125 * u * (1 - 0.18 * v) + 0.018 * v, dolu + 0.012 - (0.112 - 0.040 * abs(u - 0.62)) * v), 6, 6, 1, sir, dl, 0.0032, 1.0, 0, ven=tuple(h(0, 0, 1.65)))
    if nos:
        m.loft([(h(0, -0.113 * r, dolu + 0.050), 0.0095 * k, 0.005 * k), (h(0, -0.122 * r, dolu + 0.012), 0.0080 * k, 0.0055 * k), (h(0, -0.136 * r, 1.655), 0.0070 * k, 0.0048 * k), (h(0, -0.137 * r, 1.638), 0.0105 * k, 0.0050 * k), (h(0, -0.136 * r, 1.632), 0.007 * k, 0.003 * k)], lem or barva, 1, OCEL, 10, uhel=45)


def hadry(m, barvy, n, r=0.172, z=0.99, dl=(0.20, 0.42), seed=5, ry=0.87, sir=0.72, tl=0.0035):
    """Cáry a pruhy kůže kolem boků."""
    nah, q = random.Random(seed), m.q
    M = m._pamet('hadry', lambda: cloth(m.blato or 0.35, stare=1.0, tk=1.8))
    for i in range(n):
        f, d, fa = 2 * pi * (i + nah.uniform(0.1, 0.6)) / n, nah.uniform(*dl), nah.uniform(0, 6)
        j = nah.uniform(0.7, 1.3)
        B = tuple(x * j for x in barvy[i % len(barvy)])
        ro = 0.004 * (i % 3)
        w = sir * 11 / n
        m.mat(M).plat(lambda u, v: q(cos(f + (u - 0.5) * w * (1 - 0.45 * v * v)) * (r + ro + 0.055 * v + 0.006 * sin(u * 9 + fa)), sin(f + (u - 0.5) * w * (1 - 0.45 * v * v)) * (r + ro + 0.050 * v) * ry + 0.012 * v * sin(v * 7 + fa), z - d * v * (1 - 0.30 * abs(sin(u * 8 + fa)) * v * v)),
                      5, 7, lambda p: 0 if abs(p.x) < 0.03 else (4 if p.x < 0 else 5), 0.10, d, tl, 0.45, i, ven=tuple(q(0, 0, z - d / 2)), barva=B)


def sat(m, barva, z0=0.04, z1=1.02, r0=0.33, r1=0.165, n=15, seed=3, cipy=0.20, dvoj=True):
    """Roztrhaný dlouhý šat z překrývajících se pruhů."""
    nah, q = random.Random(seed), m.q
    M = m._pamet('sat', lambda: cloth(m.blato or 0.2, stare=0.9, tk=1.8))
    for vr in range(2 if dvoj else 1):
        for i in range(n):
            f, fa, L = 2 * pi * (i + 0.5 * vr) / n, nah.uniform(0, 6), (z1 - z0) * (1 - cipy * nah.random()) * (1 - 0.12 * vr)
            w = pi / n * 1.45
            ci = [nah.uniform(0.0, cipy) for _ in range(6)]
            j = nah.uniform(0.75, 1.3)
            B = tuple(x * j for x in barva)
            ko = 0.010 * vr

            def fn(u, v):
                x = 2 * u - 1
                g = f + x * w * (1.05 - 0.35 * v ** 3)
                R = r1 + ko + (r0 - r1) * v ** 0.85 + 0.016 * v * cos(x * 4 + fa) + 0.010 * sin(v * 7 + fa) * v
                return q(cos(g) * R, sin(g) * R * 0.86, z1 - L * v * (1 - (ci[int(round(u * 5))] if v > 0.9 else 0)))
            m.mat(M).plat(fn, 5, 10, lambda p: 0 if abs(p.x) < 0.02 else (4 if p.x < 0 else 5), 0.16, L, 0.0035, lambda p: 0.55 * hl(z1 * m.sz, z0 * m.sz, p.z), i + vr * 30, ven=tuple(q(0, 0, 0.6)), barva=B)


def rukavy(m, barva, dl0=0.10, dl1=0.24, cipy=False, u1=0.86):
    """Široké visící rukávy pod předloktím."""
    M = m._pamet('rukav', lambda: cloth(0, stare=0.9, tk=1.5))
    for n, c in ((-1, 8), (1, 9)):
        lok, dl = m.lok[n], m.dl[n]
        nah = random.Random(n + 5)
        ci = [nah.uniform(0.6, 1.25) if cipy else 1 for _ in range(10)]
        for bok in (-1, 1):
            m.mat(M).plat(lambda u, v: lok.lerp(dl, -0.08 + (u1 + 0.08) * u) + V((bok * (0.050 - 0.040 * v * v) * (1 - 0.15 * u) + 0.012 * v * sin(u * 11 + n), 0, 0.016 - (dl0 + dl1 * u) * v * (ci[int(u * 8)] if v > 0.8 else 1))), 8, 7, c, 0.28, 0.30, 0.0035, 1.0, bok, ven=tuple(lok.lerp(dl, 0.5)), barva=barva)


def cop_vous(m, barva, n, x0=0.050, x1=0.075, z0=1.575, z1=1.27, r=0.0185, zlato=ZLATO, sponky=(0.08, 0.95)):
    h, k = m.h, m.hh
    wv = lambda p: 0.4 + 0.6 * hl(z1, 1.60, p.z / m.sz)
    cesta = lambda u: h(n * (x0 + (x1 - x0) * sin(pi * min(1, u * 0.8))), -0.122 - 0.062 * min(1, 2 * u) + 0.012 * u, z0 + (z1 - z0) * u)
    m.mat(m._vlas(barva)).cop(cesta, r * k, 1, wv, V((n * 0.2, -1, 0)), 5.5, 24 if m.podrobne else 15, 0.8)
    for u in sponky:
        o, d = V(cesta(u)), (V(cesta(min(1, u + 0.02))) - V(cesta(u - 0.02))).normalized()
        m.loft([(o + d * z, w * k * r / 0.0185, w * k * r / 0.0185) for z, w in ((-0.019, 0.020), (-0.017, 0.025), (0.0, 0.0235), (0.017, 0.025), (0.019, 0.020))], zlato, 1, OCEL, 12, d, wv, 40)


# ================================================================ trpaslíci
def trpaslik(jmeno='trpaslik', tezky=False, gimli=False):
    m = Realny(jmeno, 1.30, 0.76, 1.32, 1.10, 'obe' if (tezky or gimli) else 'mec')
    P = (0.40, 0.225, 0.150)
    V_ = (0.24, 0.085, 0.030) if gimli else (0.055, 0.034, 0.022) if tezky else (0.155, 0.070, 0.030)
    Z = (0.13, 0.13, 0.14) if tezky else (0.21, 0.21, 0.22)
    D = (0.27, 0.27, 0.29)  # dráty
    m.blato = 0.16
    m.trup((0.05, 0.035, 0.03), hladky, 0.3, 1.0, 400, 1.1), m.nohy((0.045, 0.034, 0.028), TMKOZE, 0.44, 1.05)
    m.ruce(D, TMKOZE, povrch=KROUZKY, a=0.7)
    m.hlava(P, obo=V_, zornice=(0.07, 0.10, 0.12) if not gimli else (0.09, 0.055, 0.03), stari=0.55, saze=0.45, jizva=((-0.040, -0.098, 1.700), (-0.050, -0.088, 1.660), (-0.054, -0.080, 1.632)) if tezky else None)
    m.vlasy(V_, 1.40, 1.12), m.vous(V_, 1.04 if tezky else 1.12, 1.45, seda_=0.35 if tezky else 0.1)
    for n in (-1, 1):
        cop_vous(m, V_, n, z1=1.18 if tezky else 1.27)
    m.roucho(D, 0.38, 1.02, 0.222, 0.165, 6, 0.010, 0.72, 520)
    m.roucho((0.085, 0.024, 0.018) if gimli else (0.030, 0.034, 0.046) if tezky else (0.075, 0.034, 0.020), 0.47, 1.03, 0.230, 0.172, 9, 0.020, 0.25, 620)
    if gimli:
        m.kyrys((0.085, 0.042, 0.024), 0.35, kuze(1), 1.05), m.pas(KOZE, 0.99, 0.200, ZLATO, 0.085)
    else:
        m.kyrys(Z, KOV, hladky, 1.05), m.pas(KOZE, 0.99, 0.200, ZLATO, 0.075)
    m.tasety(Z if not gimli else KOZE, OCEL if not gimli else 0.35, 8, 1.0, 0.18, 0.192)
    m.natepnik(Z if tezky or gimli else KOZE, KOV if tezky or gimli else 0.3, 1.04)
    m.ramena(Z, KOV, 1.18 if tezky else 1.02, 4 if tezky else 3)
    prilba(m, Z, 0.012 if tezky else 0.03, 1.10, 1.700, nos=True, lem=ZLATO, hreben=0.010)
    if tezky:
        m.holene(Z, KOV, 1.05), m.strevice(Z, spic=0.0, r=1.12)
        # hřeben přilby z ocelových plátů
        for i in range(5):
            f = 0.55 + 0.42 * i
            o = m.h(0, 0.004 - cos(f) * 0.116, 1.735 + sin(f) * 0.090)
            d = V((0, -cos(f), sin(f)))
            m.deska([o + V((0, -d.z, d.y)) * -0.026, o + d * 0.075 + V((0, -d.z, d.y)) * -0.012, o + d * 0.088, o + d * 0.055 + V((0, -d.z, d.y)) * 0.024, o + V((0, -d.z, d.y)) * 0.026], 0.008, ZLATO, 1, (1, 0, 0), OCEL)
        m.sekera(0.8, 1.10, barva=(0.42, 0.43, 0.46))
    elif gimli:
        m.sekera(0.8, 1.02, barva=(0.42, 0.43, 0.46)), m.plast((0.040, 0.050, 0.034), 0.28, 0.32, zada=0.190)
        p = m.q(0.10, 0.19, 1.15)  # druhá sekera za opaskem
        m.tyc([(p - V((0, 0, 0.18)), 0.012), (p + V((0, 0, 0.20)), 0.013)], DREVO, 0)
        for z in (-1, 1):
            m.deska([p + V((0.012 * z, 0, 0.13)), p + V((0.075 * z, 0, 0.09)), p + V((0.095 * z, 0, 0.16)), p + V((0.075 * z, 0, 0.23)), p + V((0.012 * z, 0, 0.19))], 0.009, OCELB, 0, (0, 1, 0), OCEL)
    else:
        m.sekera(0.62, 0.72, False, (0.38, 0.38, 0.41))
        p, u, v, nn, c = m.stit(KRUH, (0.095, 0.024, 0.017), Z, 0.07, 0.3, pas_='hranoly', znak_=lambda X, Z_: znak(X * 0.95, Z_ * 0.95), polomer=0.15, zb=(0.50, 0.32, 0.10))
    return m


def krumpac(m, vel=1.0, barva=(0.36, 0.36, 0.39)):
    """Hornický krumpáč na dlouhém topůrku: na jedné straně hrot, na druhé dláto."""
    p, sm, ko = m.osa()
    a0, a1 = -0.34, 0.60
    m.jako('drevo').tyc([(p + sm * a0, 0.017), (p + sm * 0.0, 0.0165), (p + sm * (a1 - 0.1), 0.019), (p + sm * (a1 + 0.05), 0.024)], DREVO, 8, n=12)
    m.jako()
    for i in range(6):
        u = -0.12 + 0.026 * i
        m.tyc([(p + sm * u, 0.0185), (p + sm * (u + 0.013), 0.0215), (p + sm * (u + 0.026), 0.0185)], KOZE, 8, n=10, uhel=80)
    o = p + sm * a1
    bok = sm.cross(ko).normalized()
    m.loft([(o + sm * z, w, w * 1.15) for z, w in ((-0.052, 0.020), (-0.047, 0.036), (0.047, 0.036), (0.052, 0.022))], ZELEZO, 8, KOV, 10, sm, uhel=30)
    for z, dl in ((1, 0.33), (-1, 0.27)):
        L = []
        for i in range(8):
            u = i / 7
            q = o + ko * z * (0.02 + dl * vel * u) - sm * 0.115 * u * u
            L.append((q, 0.027 * (1 - 0.80 * u) if z > 0 else 0.026 * (1 - 0.30 * u)))
        m.tyc(L, barva, 8, OCEL, 8, uhel=35)
        if z < 0:  # dláto: ploché na konci
            e = L[-1][0]
            m.deska([e - bok * 0.034 + ko * 0.05, e + bok * 0.034 + ko * 0.05, e + bok * 0.044 - ko * 0.05, e - bok * 0.044 - ko * 0.05], 0.010, barva, 8, tuple(sm), OCEL)


def kuse(m):
    """Trpasličí kuše v pravé ruce: dřevěná pažba, ocelové lučiště, napjatá tětiva a šipka."""
    p, sm, _ = m.osa()
    nh, bk = V((0, 0.10, 1)).normalized(), V((1, 0, 0))
    m.jako('drevo').tyc([(p - sm * 0.26 - nh * 0.045, 0.030), (p - sm * 0.12 + nh * 0.01, 0.024), (p + sm * 0.10 + nh * 0.035, 0.026), (p + sm * 0.44 + nh * 0.035, 0.024)], DREVO, 8, n=10)
    o = p + sm * 0.40 + nh * 0.045
    L = [(o + bk * 0.36 * u - sm * 0.155 * u * u, 0.0165 * (1.15 - 0.7 * abs(u))) for u in (i / 8 for i in range(-8, 9))]
    m.jako().tyc(L, (0.34, 0.34, 0.37), 8, OCEL, 8)
    t = p + sm * 0.03 + nh * 0.062
    m.jako('latka').tyc([(L[0][0], 0.0032), (t, 0.0032), (L[-1][0], 0.0032)], (0.5, 0.47, 0.42), 8, n=5)
    m.jako('drevo').tyc([(t, 0.0065), (o + sm * 0.10 + nh * 0.018, 0.0065)], (0.20, 0.12, 0.06), 8, n=6)
    m.jako().trn(o + sm * 0.09 + nh * 0.018, o + sm * 0.17 + nh * 0.018, 0.014, (0.4, 0.4, 0.43), 8, n=6, a_=OCEL)
    m.tyc([(o + bk * x + sm * y - nh * 0.005, 0.0075) for x, y in ((-0.05, 0.02), (-0.045, 0.10), (0.045, 0.10), (0.05, 0.02))], ZELEZO, 8, KOV, 7)
    for u in (0.06, 0.27):
        m.loft([(p + sm * (u + z) + nh * 0.035, w, w) for z, w in ((0, 0.026), (0.003, 0.031), (0.027, 0.031), (0.030, 0.026))], ZLATO, 8, OCEL, 12, sm, uhel=40)


def hornik(jmeno='havir', strelec=False):
    """Horník z Morie: zaprášený trpaslík v kožené zástěře a kápi, s krumpáčem; strelec = s kuší."""
    m = Realny(jmeno, 1.27, 0.76, 1.30, 1.10, 'mec' if strelec else 'obe')
    P = (0.38, 0.215, 0.145)
    VL = (0.090, 0.052, 0.028) if not strelec else (0.036, 0.028, 0.024)
    m.blato = 0.42
    m.trup((0.082, 0.066, 0.048) if not strelec else (0.050, 0.030, 0.024), zahyby(8, 0.006, 1.0, 1.3), 0.3, 1.0, 420, 1.1), m.nohy((0.052, 0.040, 0.032), TMKOZE, 0.44, 1.05)
    m.ruce((0.088, 0.072, 0.054) if not strelec else (0.055, 0.034, 0.026), TMKOZE, a=0.35)
    m.hlava(P, obo=VL, zornice=(0.07, 0.10, 0.12), stari=0.5, saze=0.85, jizva=None)
    m.vlasy(VL, 1.42, 1.08), m.vous(VL, 1.14, 1.35, seda_=0.18)
    if not strelec:
        cop_vous(m, VL, 0, x0=0, x1=0, z1=1.22)
    m.roucho((0.070, 0.054, 0.040) if not strelec else (0.060, 0.024, 0.018), 0.46, 1.02, 0.222, 0.165, 7, 0.016, 0.28, 520)
    m.kyrys((0.070, 0.040, 0.022), 0.32, kuze(1), 1.05), m.pas(KOZE, 0.99, 0.200, ZELEZO if not strelec else ZLATO, 0.075), m.natepnik(KOZE, 0.3, 1.02)
    m.tasety((0.066, 0.038, 0.022), 0.32, 6, 1.0, 0.24 if not strelec else 0.16, 0.190)
    if strelec:
        m.ramena((0.20, 0.20, 0.21), KOV, 0.95, 2), prilba(m, (0.20, 0.20, 0.21), 0.03, 1.10, 1.700, nos=False, lem=ZELEZO, hreben=0.0)
        kuse(m)
        a, b = m.q(0.13, 0.17, 0.80), m.q(0.17, 0.15, 1.06)  # toulec se šipkami u boku
        d = (b - a).normalized()
        m.jako('koze').loft([(a, 0.026, 0.040), (a + d * 0.01, 0.032, 0.048), (b, 0.036, 0.054), (b - d * 0.03, 0.028, 0.044)], (0.075, 0.042, 0.022), 0, 0.3, 14, d)
        for i in range(5):
            o = b + V((0.012 * (i % 2) - 0.006, 0.016 * (i - 2), 0))
            m.jako('drevo').tyc([(o - d * 0.05, 0.005), (o + d * 0.06, 0.005)], (0.16, 0.10, 0.05), 0, n=5)
        m.jako()
    else:
        m.kapuce((0.052, 0.036, 0.026), okraj=None), m.pelerina((0.052, 0.036, 0.026), 1.24, 1.05)
        krumpac(m)
        p = m.q(-0.17, 0.02, 0.90)  # lucerna u pasu
        m.tyc([(p + V((0, 0, 0.09)), 0.005), (p + V((0, 0, 0.06)), 0.005)], ZELEZO, 0, KOV, 6)
        m.loft([(p + V((0, 0, z)), w, w) for z, w in ((-0.050, 0.020), (-0.046, 0.034), (-0.034, 0.034), (-0.032, 0.026), (0.032, 0.026), (0.034, 0.034), (0.046, 0.030), (0.060, 0.008))], ZELEZO, 0, KOV, 8, V((0, 0, 1)), uhel=30)
        m.koule(p, (0.029, 0.029, 0.026), (1.0, 0.45, 0.10), 0, 1.0, 10)
    return m


# ================================================================ elfové
def elf(jmeno='elf_mec', luk=False, legolas=False):
    m = Realny(jmeno, 0.95, 1.05, 0.90, 0.97)
    ZL, MO = (0.52, 0.36, 0.14), (0.030, 0.048, 0.090)
    VL = (0.42, 0.31, 0.16) if legolas else (0.085, 0.052, 0.030) if luk else (0.040, 0.026, 0.018)
    Pl = (0.52, 0.355, 0.275)
    sat_ = (0.052, 0.062, 0.040) if legolas else (0.036, 0.050, 0.026) if luk else MO
    m.blato = 0.10
    m.bez_prilby = luk or legolas
    m.trup(sat_, zahyby(9, 0.005, 1.0, 1.4)), m.nohy((0.050, 0.044, 0.036) if luk or legolas else MO, (0.065, 0.042, 0.026), 0.46), m.ruce(sat_, Pl)
    m.hlava(Pl, obo=tuple(x * 0.7 for x in VL), zornice=(0.05, 0.12, 0.21), typ='elf', stari=0.0, cer=0.28, saze=0.10, stin_oci=0.35)
    m.vlasy(VL, 1.24, 0.92, kudrna=0.25, n=86 if m.bez_prilby else 0), m.oboci(VL, 0.0042)
    m.roucho(sat_, 0.60 if (luk or legolas) else 0.35, 1.02, 0.205, 0.148, 8, 0.015, 0.25, 760)
    if luk or legolas:
        m.kyrys((0.085, 0.055, 0.030), 0.30, kuze(1), 1.02, vzor=None), m.natepnik(KOZE, 0.3), m.pas(KOZE, 1.0, 0.160, (0.5, 0.5, 0.52))
        p = m.dl[1] + V((0, -0.05, 0))  # dlouhý luk v levé ruce
        B = [(p + V((0, 0.02 + 0.17 * abs(u) ** 1.6 - 0.05 * hl(0.8, 1, abs(u)), 0.66 * u)), 0.0125 * (1.15 - 0.8 * abs(u))) for u in (i / 11 for i in range(-11, 12))]
        m.jako('drevo').tyc(B, (0.19, 0.095, 0.040), 9, n=10)
        m.jako('latka').tyc([(B[0][0], 0.0022), (B[-1][0], 0.0022)], (0.5, 0.48, 0.44), 9, n=4)
        m.jako('koze').tyc([(p + V((0, 0.02, -0.06)), 0.0150), (p + V((0, 0.02, 0.06)), 0.0150)], KOZE, 9)
        a, b = m.q(-0.05, 0.165, 1.02), m.q(-0.13, 0.180, 1.50)  # toulec
        d = (b - a).normalized()
        tv = kolem(a, b, 0.048)
        L = (b - a).length
        m.jako(koze_m(1.0, cvoky=lambda P, Q: uponky(tv(P, Q)[0], tv(P, Q)[1] - 0.80 * L, 0.055) * (np.abs(tv(P, Q)[1] - 0.80 * L) < 0.028))).loft([(a, 0.030, 0.030), (a + d * 0.01, 0.040, 0.040), (b - d * 0.02, 0.050, 0.050), (b, 0.053, 0.053), (b + d * 0.003, 0.045, 0.045), (b - d * 0.05, 0.040, 0.040)], (0.080, 0.046, 0.024), 0, 0.3, 18, d)
        nah = random.Random(2)
        for i in range(9):
            o = b + V((0.030 * cos(i * 2.4) * (0.4 + 0.07 * i), 0.030 * sin(i * 2.4) * (0.4 + 0.07 * i), -0.03))
            e = o + d * nah.uniform(0.15, 0.18) + V((nah.uniform(-0.01, 0.01), nah.uniform(-0.01, 0.01), 0))
            m.jako('drevo').tyc([(o, 0.0036), (e, 0.0036)], (0.16, 0.10, 0.05), 0, n=5)
            for j in range(3):
                f = j * 2.09 + i
                w = d.cross(V((cos(f), sin(f), 0.3))).normalized()
                m.jako('latka').sit([e, e - d * 0.055, e - d * 0.050 + w * 0.013, e - d * 0.008 + w * 0.012], [(0, 1, 2), (0, 2, 3), (0, 2, 1), (0, 3, 2)], 0, (0.38, 0.36, 0.30) if j else (0.12, 0.16, 0.09), 0.2)
        m.jako().plast((0.060, 0.066, 0.058) if legolas else (0.036, 0.046, 0.036), 0.28, 0.29)
        m.koule(m.q(0, -0.128, 1.435), (0.016, 0.008, 0.022), (0.42, 0.46, 0.40), 0, OCEL, 10)  # lístek z Lórienu na sponě
        for n in (-1, 1):  # tenké copánky od spánků
            c2 = lambda u: m.h(n * (0.086 + 0.006 * u), -0.050 + 0.020 * u, 1.715 - 0.30 * u)
            m.mat(m._vlas(VL)).cop(c2, 0.0070 * m.hh, 1, lambda p: 0.3 + 0.7 * hl(1.40, 1.65, p.z / m.sz), V((n, -0.6, 0)), 7, 16, 0.8)
        if legolas:
            m.mec(0.42, 0.018, STRIBRO, (0.5, 0.42, 0.25), zakriv=0.04)
    else:
        m.kyrys(ZL, KOV, pruhy((0, 0, 1), 16, 0.005, 0.8), 1.05), m.ramena(ZL, r=0.90, vrstev=4), m.natepnik(ZL), m.holene(ZL), m.strevice(ZL), m.tasety(ZL, KOV, 10, 1.0, 0.22, 0.165), m.pas(KOZE, 1.0, 0.165, ZLATO)
        prilba(m, ZL, 0.20, 1.02, 1.700, lem=ZLATO)
        # vysoký prohnutý hřeben
        O = [(0, -0.128, 1.755), (0, -0.080, 1.850), (0, 0.010, 1.940), (0, 0.110, 2.010), (0, 0.200, 2.030), (0, 0.170, 1.930), (0, 0.110, 1.850), (0, 0.030, 1.800), (0, -0.060, 1.775)]
        m.deska([m.h(*o) for o in O], 0.007, ZLATO, 1, (1, 0, 0), OCEL)
        for n in (-1, 1):  # křídlo na spánku
            m.deska([m.h(n * 0.102, -0.050, 1.725), m.h(n * 0.112, 0.010, 1.775), m.h(n * 0.120, 0.090, 1.800), m.h(n * 0.114, 0.060, 1.745), m.h(n * 0.106, 0.010, 1.715)], 0.004, ZLATO, 1, (1, 0, 0), OCEL)
        m.plast((0.024, 0.042, 0.090), 0.10, 0.31)
        m.mec(0.98, 0.021, (0.55, 0.57, 0.62), ZLATO, zakriv=0.11, runy_=True)
    return m


def glorfindel():
    m = Realny('glorfindel', 1.02, 1.10, 1.0, 0.97)
    Z, B, P, VL = (0.60, 0.40, 0.15), (0.50, 0.49, 0.45), (0.54, 0.375, 0.29), (0.42, 0.285, 0.115)
    m.blato, m.bez_prilby = 0.06, True
    m.trup(B, zahyby(9, 0.006, 1.0, 1.4)), m.nohy(B, (0.10, 0.065, 0.038), 0.45), m.ruce(B, P)
    m.hlava(P, obo=tuple(x * 0.6 for x in VL), typ='elf', zornice=(0.05, 0.13, 0.25), stari=0.0, cer=0.28, saze=0.05, stin_oci=0.35), m.vlasy(VL, 1.10, 1.02, kudrna=0.5, n=190), m.oboci(VL, 0.0045)
    m.roucho(B, 0.26, 1.02, 0.225, 0.155, 9, 0.022, 0.25, 1200)
    s0 = (m.q(0, 0, 1.30).z, 0.085)
    vz0 = m.pasy(svisle((0, 0), 0.20), [(1.415 * m.sz, 0.032, None, None), (1.10 * m.sz, 0.036, None, None)])

    def hrud(P, Q, kde=False):
        w = slunce(P[:, 0] / s0[1], (P[:, 2] - s0[0]) / s0[1]) * (P[:, 1] < 0) * (np.hypot(P[:, 0], P[:, 2] - s0[0]) < s0[1])
        kr = nhl(0.0035, 0.0020, np.abs(np.hypot(P[:, 0], P[:, 2] - s0[0]) - s0[1] * 1.10)) * (P[:, 1] < 0)
        w = np.maximum(w, kr)
        if kde:
            return np.maximum(vz0(P, Q, True), 1.0 * (np.hypot(P[:, 0], P[:, 2] - s0[0]) < s0[1] * 1.15) * (P[:, 1] < 0))
        h, z, sv = vz0(P, Q)
        return np.maximum(h, w), np.maximum(z, w), sv
    m.kyrys(Z, OCEL, pruhy((0, 0, 1), 13, 0.005, 1.0), 1.04, vzor=hrud)
    m.ramena(Z, OCEL, 1.10, 4), m.natepnik(Z, OCEL), m.holene(Z, OCEL), m.strevice(Z, OCEL), m.tasety(Z, OCEL, 10, 1.0, 0.25, 0.172), m.pas(KOZE, 1.0, 0.176, ZLATO)
    m.plast((0.040, 0.095, 0.085), 0.04, 0.40, odstup=0.22, znak_=slunce)
    r0 = m.h(0, 0, 1.742).z  # čelenka
    _jen(m, m.kov(ZLATO, m.pasy(svisle((0, m.h(0, 0.004, 0).y), 0.10), [(r0, 0.017, 'uponky', 1.0)]), cisty=True, hust=1.5), lambda: m.loft([(m.h(0, 0.004, z), 0.092 * f, 0.108 * f) for z, f in ((1.732, 0.985), (1.734, 1.01), (1.750, 1.01), (1.752, 0.985))], ZLATO, 1, OCEL, 36, uhel=40, konce=False))
    m.deska([m.h(-0.015, -0.106, 1.745), m.h(-0.010, -0.112, 1.775), m.h(0, -0.116, 1.800), m.h(0.010, -0.112, 1.775), m.h(0.015, -0.106, 1.745), m.h(0, -0.110, 1.728)], 0.004, ZLATO, 1, (0, -1, 0), OCEL)
    m.koule(m.h(0, -0.1165, 1.757), (0.006, 0.004, 0.009), (0.55, 0.80, 1.0), 1, 1.0, 8)
    m.mec(1.10, 0.028, (0.60, 0.63, 0.68), ZLATO, sviti=(0.55, 0.80, 1.0))
    m.stit(MANDLE, (0.30, 0.31, 0.30), ZLATO, 0.06, KOV, vel=1.05, znak_=slunce, polomer=0.19, zb=(0.62, 0.40, 0.13))
    return m


# ================================================================ lidé
def gondor(jmeno='gondor', kopi=False):
    m = Realny(jmeno, 1.03, 1.02, 1.0, 1.0)
    C, S = (0.018, 0.018, 0.023), (0.30, 0.31, 0.34)
    m.blato = 0.18
    m.trup(C, hladky, 0.3, troj=400), m.nohy((0.030, 0.026, 0.024), TMKOZE, 0.44), m.ruce((0.24, 0.24, 0.26), TMKOZE, povrch=KROUZKY, a=0.65)
    m.hlava(PLET_, obo=(0.035, 0.022, 0.015), zornice=(0.05, 0.085, 0.11), stari=0.30 if not kopi else 0.12, saze=0.35, strniste=0.6 if kopi else 0.2, vousy=None if kopi else (0.045, 0.028, 0.019)), m.vlasy((0.040, 0.026, 0.018), 1.46, 0.95)
    if kopi:
        m.oboci((0.040, 0.026, 0.018), 0.006)
    else:
        m.vous((0.045, 0.028, 0.019), 1.552, 0.9)
    m.roucho((0.25, 0.25, 0.27), 0.44, 1.02, 0.200, 0.152, 7, 0.008, 0.7, 460), m.roucho(C, 0.38, 1.02, 0.210, 0.158, 7, 0.015, 0.3, 700)
    m.kyrys(S, r=1.03, vzor=strom_hrud(m))
    m.ramena(S, r=0.93, vrstev=4), m.natepnik(S), m.holene(S), m.strevice(S), m.tasety(S, KOV, 8, 1.0, 0.15, 0.172), m.pas(KOZE, 1.0, 0.176, STRIBRO)
    prilba(m, S, 0.13, 1.03, 1.705, lem=(0.42, 0.43, 0.46), hreben=0.007)
    for n in (-1, 1):  # křídla mořských ptáků: tři pera
        for i in range(3):
            a, z = 0.012 * i, 0.030 * i
            m.deska([m.h(n * 0.103, -0.030 + a, 1.722 - 0.010 * i), m.h(n * 0.118, 0.005 + a, 1.790 - z * 0.7), m.h(n * 0.130, 0.080 + a, 1.880 - z * 1.5), m.h(n * 0.124, 0.075 + a, 1.815 - z), m.h(n * 0.112, 0.045 + a, 1.745 - z * 0.5), m.h(n * 0.105, 0.010 + a, 1.708 - 0.010 * i)], 0.0045, (0.44, 0.45, 0.48), 1, (1, 0, 0), OCEL)
    m.plast((0.022, 0.022, 0.028), 0.14, 0.31)
    if kopi:
        m.kopi(2.2, (0.45, 0.46, 0.50), hrot=0.27)
    else:
        m.mec(0.82, 0.026, (0.48, 0.49, 0.53), (0.40, 0.40, 0.43))
    m.stit(MANDLE, (0.026, 0.026, 0.032), (0.36, 0.37, 0.40), 0.05, 0.4, vel=0.95, znak_=lambda X, Z: strom(X, Z + 0.05), polomer=0.21, zb=(0.60, 0.61, 0.64))
    return m


PLET_ = (0.44, 0.265, 0.185)


def strom_hrud(m, r=0.110, z=1.265):
    """Bílý strom vytepaný do hrudního plátu + pás hvězd."""
    zz = z * m.sz
    vz0 = m.pasy(svisle((0, 0), 0.20), [(1.405 * m.sz, 0.028, None, 0.0), (1.10 * m.sz, 0.010, 'nyty', 0.0)])

    def fn(P, Q, kde=False):
        X, Z = P[:, 0] / r, (P[:, 2] - zz) / r
        vp = (P[:, 1] < 0) * (np.abs(X) < 1) * (np.abs(Z) < 1)
        w = strom(X, Z) * vp
        if kde:
            return np.maximum(vz0(P, Q, True), 0.8 * vp)
        h, zl, sv = vz0(P, Q)
        return np.maximum(h, 1.2 * w), np.maximum(zl, w), sv
    return fn


def aragorn():
    m = Realny('aragorn', 1.05, 1.05, 1.03, 1.0)
    C, S, VL = (0.024, 0.018, 0.016), (0.27, 0.275, 0.30), (0.036, 0.022, 0.014)
    m.blato, m.bez_prilby = 0.10, True
    m.trup(C, hladky, 0.3, troj=500), m.nohy((0.030, 0.024, 0.020), TMKOZE, 0.46), m.ruce((0.24, 0.24, 0.26), TMKOZE, povrch=KROUZKY, a=0.65)
    m.hlava(PLET_, obo=VL, zornice=(0.06, 0.10, 0.12), stari=0.42, saze=0.35, strniste=0.4, vousy=VL, jizva=((0.012, -0.112, 1.628), (0.017, -0.108, 1.618))), m.vlasy(VL, 1.40, 1.05, kudrna=1.3), m.vous(VL, 1.560, 0.9, seda_=0.1)
    m.roucho((0.25, 0.25, 0.27), 0.40, 1.02, 0.205, 0.152, 7, 0.008, 0.7, 700), m.roucho(C, 0.28, 1.02, 0.222, 0.158, 9, 0.022, 0.3, 1200)
    m.kyrys(S, vzor=strom_hrud(m, 0.120)), m.ramena(S, r=0.98, vrstev=4), m.natepnik(S), m.holene(S), m.strevice(S), m.tasety(S, KOV, 8, 1.0, 0.20, 0.172), m.pas(KOZE, 1.0, 0.178, STRIBRO)
    m.plast((0.105, 0.014, 0.014), 0.04, 0.40, odstup=0.22, znak_=strom)
    r0 = m.h(0, 0, 1.750).z  # křídlatá koruna Gondoru
    _jen(m, m.kov(STRIBRO, m.pasy(svisle((0, m.h(0, 0.004, 0).y), 0.105), [(r0, 0.026, 'hvezdy', 0.0)]), cisty=True, hust=1.5), lambda: m.loft([(m.h(0, 0.004, z), 0.093 * f, 0.109 * f) for z, f in ((1.733, 0.985), (1.735, 1.02), (1.765, 1.02), (1.767, 0.985))], STRIBRO, 1, OCEL, 36, uhel=40, konce=False))
    for n in (-1, 1):
        for i in range(4):
            a, z = 0.012 * i, 0.026 * i
            m.deska([m.h(n * 0.092, -0.050 + a, 1.750), m.h(n * 0.104, -0.010 + a, 1.835 - z * 0.7), m.h(n * 0.118, 0.065 + a, 1.920 - z * 1.4), m.h(n * 0.112, 0.062 + a, 1.850 - z), m.h(n * 0.102, 0.035 + a, 1.785 - z * 0.5), m.h(n * 0.094, 0.0 + a, 1.745)], 0.0045, STRIBRO, 1, (1, 0, 0), OCEL)
    m.koule(m.h(0, -0.112, 1.760), (0.008, 0.005, 0.010), (0.75, 0.88, 1.0), 1, 1.0, 8)
    m.mec(1.14, 0.028, (0.60, 0.62, 0.66), (0.50, 0.46, 0.34), sviti=(1.0, 0.46, 0.12))  # Andúril, Plamen Západu
    m.stit(MANDLE, (0.026, 0.024, 0.028), (0.40, 0.41, 0.44), 0.05, 0.4, vel=1.0, znak_=lambda X, Z: strom(X, Z + 0.05), polomer=0.22, zb=(0.64, 0.65, 0.68))
    return m


def haradsky():
    m = Realny('haradsky', 1.0, 1.0, 1.0, 1.0)
    P, R, B = (0.185, 0.095, 0.058), (0.130, 0.018, 0.014), (0.36, 0.20, 0.065)
    m.blato = 0.25
    m.trup(R, zahyby(9, 0.008, 1.0, 1.4)), m.nohy((0.045, 0.026, 0.020), TMKOZE, 0.36, 1.05), m.ruce(R, P)
    m.hlava(P, obo=(0.012, 0.009, 0.008), zornice=(0.05, 0.028, 0.014), stari=0.25, cer=0.2, saze=0.30, stin_oci=0.9, jizva=((0.036, -0.100, 1.715), (0.046, -0.092, 1.690), (0.052, -0.085, 1.655))), m.oboci((0.012, 0.009, 0.008), 0.0065)
    m.roucho(R, 0.30, 1.02, 0.225, 0.155, 9, 0.020, 0.25, 1000), m.kyrys(B, KOV, supiny(0.006, 1, 30), 1.05), m.ramena(B, r=0.98, vrstev=3, trny=2, tb=(0.35, 0.30, 0.22)), m.natepnik(B), m.tasety((0.070, 0.036, 0.022), 0.35, 9, 1.0, 0.24, 0.180), m.pas((0.045, 0.022, 0.014), 1.0, 0.180, ZLATO, 0.09)
    # turban a šátek přes ústa
    h = m.h
    T_ = (0.050, 0.018, 0.018)
    t = m.hmota(1, T_, cuchta(0.007, 1.6, 1.6), 0.25, 900, 0.0075, 3)
    t.k(h(0, 0.015, 1.735), (0.103, 0.116, 0.066)), t.k(h(0, 0.02, 1.775), (0.082, 0.095, 0.050)), t.k(h(0, -0.045, 1.600), (0.072, 0.083, 0.042)), t.k(h(0, 0.02, 1.55), (0.105, 0.095, 0.060))
    t.hotovo()
    M = m._pamet('ovin', lambda: cloth(0, stare=0.7, tk=1.6))
    for i in range(7):  # omotané pruhy
        s_, z = (0.30 if i % 2 else -0.26), 1.715 + 0.013 * i
        B_ = [h(cos(f) * (0.107 - 0.003 * i), 0.012 + sin(f) * (0.121 - 0.003 * i), z + s_ * 0.10 * cos(f) + 0.004 * sin(f * 3 + i)) for f in (2 * pi * j / 14 for j in range(15))]
        m.mat(M).pramen(B_, [0.0135] * 15, 0.42, 1, 1.0, lambda b, o=h(0, 0.012, 1.72): b - o, 6, i, tuple(x * (0.8 + 0.09 * i) for x in T_))
    m.trn(h(0, -0.112, 1.755), h(0, -0.128, 1.880), 0.016, B, 1, n=9, a_=OCEL), m.koule(h(0, -0.120, 1.750), (0.018, 0.010, 0.020), (0.45, 0.06, 0.03), 1, OCEL, 10)
    m.plast((0.055, 0.016, 0.014), 0.33, 0.30)
    m.mec(0.80, 0.030, (0.40, 0.40, 0.42), ZLATO, zakriv=0.21)
    p, u, v, nn, c = m.stit(KRUH, (0.115, 0.018, 0.013), B, 0.06, 0.35, vel=0.95, znak_=had_, polomer=0.17, pas_='zuby', zb=(0.50, 0.29, 0.08))
    m.trn(p + nn * 0.05, p + nn * 0.17, 0.034, B, c, n=12, a_=OCEL)
    return m


# ================================================================ čarodějové
def carodej(jmeno='gandalf'):
    g, bily = jmeno == 'gandalf', jmeno == 'gandalf_bily'
    m = Realny(jmeno, 1.0, 1.06, 1.0, 1.0)
    S = (0.150, 0.150, 0.158) if g else (0.62, 0.61, 0.585) if bily else (0.44, 0.425, 0.39)
    VL = (0.300, 0.290, 0.280) if g else (0.50, 0.49, 0.47)
    P = (0.44, 0.275, 0.200)
    m.blato = 0.10 if g else 0.03
    m.bez_prilby = not g
    LEM = None
    if not g:  # výšivka po obvodu šatu
        LEM = lambda P_, Q: (uponky if bily else zuby_)(svisle((0, 0), 0.26)(P_, Q)[0], P_[:, 2] - 0.095, 0.060) * (np.abs(P_[:, 2] - 0.095) < 0.032)
    m.trup(S, cuchta(0.012), 0.25, 1.03), m.ruce(S, P, 1.0, cuchta(0.012, 1.3, 0.5))
    m.hlava(P, obo=tuple(x * 0.8 for x in VL), stari=1.0 if g else 0.85, zornice=(0.05, 0.11, 0.17) if not (not g and not bily) else (0.035, 0.030, 0.025), saze=0.30 if g else 0.10, nos=0.95 if g or bily else 0.75, oblouk=1.0)
    m.roucho(S, 0.02, 1.05, 0.30, 0.160, 12, 0.032, 0.25, 2300, vzor=LEM), m.pas(KOZE if g else (0.42, 0.40, 0.36), 1.02, 0.184, (0.4, 0.4, 0.42) if g else None, 0.045)
    m.plast((0.092, 0.096, 0.108) if g else S, 0.05, 0.39, odstup=0.20)
    m.vlasy(VL, 1.24 if g else 1.12, 1.02, kudrna=1.2 if g else 0.4, n=170), m.vous(VL, 1.12 if g else 1.10, 1.02 if g else 0.85, n=1.15)
    m.pelerina((0.108, 0.112, 0.124) if g else S, 1.20, 1.04, povrch=cuchta(0.013, 1.0, 0.25), troj=1000)
    if g:  # špičatý klobouk se širokou krempou
        h, K = m.h, (0.066, 0.072, 0.092)
        kr = lambda f: 1 + 0.10 * sin(2 * f + 0.6) + 0.05 * sin(5 * f) + 0.02 * sin(11 * f)
        R = [((0, 0.004, 1.728), 0.086, 0.104), ((0, 0.0, 1.722), 0.150, 0.165), ((0, 0.0, 1.710), 0.215, 0.225), ((0, 0.0, 1.714), 0.222, 0.232), ((0, 0.0, 1.721), 0.217, 0.227), ((0, 0.0, 1.738), 0.150, 0.165), ((0, 0.004, 1.752), 0.095, 0.111), ((0, 0.006, 1.785), 0.088, 0.102), ((0.002, 0.012, 1.82), 0.077, 0.087), ((0.006, 0.020, 1.845), 0.074, 0.082),
             ((0.004, 0.034, 1.90), 0.052, 0.058), ((0.010, 0.052, 1.925), 0.047, 0.050), ((0.016, 0.080, 1.965), 0.030, 0.032), ((0.024, 0.110, 1.985), 0.024, 0.025), ((0.026, 0.135, 2.010), 0.012, 0.013), ((0.026, 0.160, 2.012), 0.002, 0.002)]
        _jen(m, cloth(0, stare=1.0, tk=2.2), lambda: m.loft([(h(*o), a, b) for o, a, b in R], K, 1, 0.3, 40, tvar=kr, uhel=80))
        m.jako('koze').loft([(h(0, 0.004, z), a, b) for z, a, b in ((1.748, 0.100, 0.116), (1.751, 0.107, 0.123), (1.770, 0.101, 0.117), (1.773, 0.092, 0.108))], (0.045, 0.032, 0.026), 1, 0.3, 32)
        m.jako()
        # šedý šál se stříbrnou nití, brašna
        t = m.hmota(0, (0.24, 0.25, 0.27), cuchta(0.010, 1.5, 0.6), 0.25, 700, 0.009, 3)
        for i in range(18):
            f = 2 * pi * i / 18
            t.k(m.q(cos(f) * 0.105, sin(f) * 0.095 + 0.005, 1.490 - 0.030 * max(0, -sin(f))), (0.034, 0.034, 0.028))
        t.kost((m.q(0.06, -0.120, 1.45), 0.026), (m.q(0.085, -0.170, 1.30), 0.026), (m.q(0.090, -0.180, 1.05), 0.024)), t.hotovo()
    if not g and not bily:  # černé pruhy v Sarumanových vousech a vlasech
        M = m._vlas((0.014, 0.014, 0.016))
        for n in (-1, 1):
            for i in range(9):
                x = 0.012 + 0.0022 * i
                m.mat(M).pramen([m.h(n * x, -0.112, 1.590), m.h(n * (x + 0.004), -0.152, 1.52), m.h(n * (x + 0.002), -0.172, 1.40), m.h(n * x * 0.7, -0.172, 1.26 - 0.01 * i)], [0.004, 0.0062, 0.0058, 0.0006], 0.6, 1, lambda p: 0.4 + 0.6 * hl(1.2, 1.65, p.z), V((0, -1, 0)), 5, 400 + i * 1.3 + n)
    rukavy(m, S, 0.07, 0.25)
    if g:  # sukovitá hůl se svítícím krystalem, Glamdring
        b, c = m.hul((0.15, 0.092, 0.054), 1, 1.78, 0.0175)
        m.jako(drevo_m())
        for i in range(6):
            f = i * 2 * pi / 6
            o, o2 = V((cos(f), sin(f), 0)), V((cos(f + 0.7), sin(f + 0.7), 0))
            m.tyc([(b - V((0, 0, 0.09)), 0.015), (b + o * 0.030 - V((0, 0, 0.01)), 0.0145), (b + o * 0.056 + V((0, 0, 0.04)), 0.0130), (b + o2 * 0.050 + V((0, 0, 0.10)), 0.0095), (b + o2 * 0.020 + V((0, 0, 0.145)), 0.0065), (b + o2 * 0.026 + V((0, 0, 0.175)), 0.001)], (0.15, 0.092, 0.054), c, 0.35, 8)
        m.jako().loft([(b + V((0, 0, z)), r, r) for z, r in ((0.005, 0.002), (0.025, 0.020), (0.065, 0.024), (0.105, 0.002))], (0.90, 0.95, 1.0), c, 1.0, 6, uhel=20)
        m.mec(0.94, 0.026, (0.56, 0.59, 0.65), (0.48, 0.40, 0.22), sviti=(0.40, 0.68, 1.0))
    else:
        K = (0.60, 0.59, 0.56) if bily else (0.030, 0.030, 0.036)
        b, c = m.hul(K, -1, 1.82, 0.015)
        KO = None if bily else m.kov((0.10, 0.10, 0.115))
        for i in range(4):
            f = i * pi / 2 + pi / 4
            o = V((cos(f), sin(f), 0))
            m.jako(KO or 'kost').tyc([(b - V((0, 0, 0.06)), 0.011), (b + o * 0.030 - V((0, 0, 0.01)), 0.012), (b + o * 0.054 + V((0, 0, 0.04)), 0.0115), (b + o * 0.054 + V((0, 0, 0.12)), 0.008), (b + o * 0.032 + V((0, 0, 0.21)), 0.001)], K, c, KOV if KO else 0.3, 8)
        m.jako().koule(b + V((0, 0, 0.055)), 0.033, (0.95, 0.95, 1.0), c, 1.0, 14)
        if bily:
            m.mec(0.94, 0.026, (0.56, 0.59, 0.65), (0.6, 0.48, 0.26), 1, sviti=(0.40, 0.68, 1.0))
    return m


# ================================================================ skřeti a skurut-haj
def uruk(jmeno='uruk', kopi=False, velitel=False):
    m = Realny(jmeno, *((1.26, 1.06, 1.36, 1.06) if velitel else (1.18, 1.03, 1.25, 1.08)), shrb=0.05)
    K, Z = (0.105, 0.058, 0.042), (0.135, 0.128, 0.120)
    m.blato = 0.30
    m.plet.append(K)
    m.trup(TMKOZE, hladky, 0.3, 1.02, 450), m.nohy((0.040, 0.028, 0.022), TMKOZE, 0.30), m.ruce(K, K, povrch=kuze(1.2), a=0.4), m.hlava(K, (0.65, 0.42, 0.10), typ='ork', typ_='uruk', ruka=not kopi)
    m.roucho((0.17, 0.16, 0.15), 0.52, 1.02, 0.215, 0.168, 6, 0.010, 0.7, 420)
    m.kyrys(Z, KOV, pruhy((0, 0, 1), 9, 0.010, 1.4), 1.04), m.ramena(Z, vrstev=4, r=1.14), m.natepnik(Z), m.holene(Z, r=1.02), m.tasety(TMKOZE, 0.35, 12, 1.0, 0.30, 0.182), m.pas(KOZE, 1.0, 0.186, Z, 0.07)
    m.vlasy((0.014, 0.011, 0.010), 1.34, 1.05, kudrna=1.4), m.strevice(Z, spic=0.02)
    h = m.h  # přilba: těžká hrana přes oči, ostrý hřeben dozadu
    prilba(m, Z, 0.012, 1.13, 1.705, lic=True, hreben=0.013)
    for i in range(5):  # nízký hřeben z kovaných zubů
        f = 0.95 + 0.34 * i
        o, d = h(0, 0.004 - cos(f) * 0.112, 1.735 + sin(f) * 0.080), V((0, -cos(f), sin(f)))
        m.trn(o, o + d * 0.052 + V((0, 0.030, 0)), 0.017, Z, 1, (0, 0.010, 0), 8, KOV)
    m.mat(m.kov(Z)).plat(lambda u, v: h((u - 0.5) * 0.215, -0.116 - 0.026 * cos((u - 0.5) * pi) + 0.012 * v, 1.742 - (0.030 + 0.016 * cos((u - 0.5) * 2 * pi)) * v), 12, 3, 1, 0.2, 0.04, 0.0045, 1.0, 0, ven=tuple(h(0, 0, 1.72)))
    for n in (-1, 1):
        m.trn(h(n * 0.108, -0.030, 1.745), h(n * 0.150, 0.080, 1.800), 0.016, Z, 1, (n * 0.012, 0, 0), 8, KOV)
    if velitel:
        # Uglúk: trnové nárameníky, vlčí kožešina přes záda, hřeben z rudých žíní a Bílá ruka na prsou
        m.ramena((0.090, 0.085, 0.080), r=1.32, vrstev=3, trny=4)
        m.pelerina((0.050, 0.040, 0.034), 1.26, 1.10, povrch=cuchta(0.030, 1.6, 0.5), troj=1100)
        for i in range(34):
            f = 0.75 + 1.75 * i / 33
            o, d = h(0, 0.004 - cos(f) * 0.108, 1.735 + sin(f) * 0.082), V((0, -cos(f), sin(f)))
            for w in (-0.010, 0.0, 0.010):
                m.trn(o + V((w, 0, 0)), o + d * 0.150 + V((w * 2.4, 0.055, -0.012)), 0.0085, (0.20, 0.018, 0.010), 1, (0, 0.03, 0), 5, 0.0)
        for a, b in ((0.0, 0.075), (0.42, 0.062), (0.84, 0.050), (-0.42, 0.066), (-0.95, 0.045)):
            o = m.q(0, -0.166, 1.27)
            m.tyc([(o + V((sin(a) * 0.018, -0.004, cos(a) * 0.018)), 0.0125), (o + V((sin(a) * (0.02 + b), 0.006 * abs(a), cos(a) * (0.02 + b))), 0.0080)], (0.60, 0.58, 0.52), 0, 0.0, 6)
        m.koule(m.q(0, -0.166, 1.255), (0.034, 0.010, 0.036), (0.60, 0.58, 0.52), 0, 0.0, 10)
    if kopi:
        m.kopi(2.1, Z, hrot=0.34)
    else:
        p, sm, ko = m.osa()
        m.jako('koze').tyc([(p - sm * 0.12, 0.015), (p, 0.018), (p + sm * 0.09, 0.016)], KOZE, 8)
        m.jako().deska([p + sm * a + ko * b for a, b in ((0.08, 0.030), (0.45, 0.036), (0.72, 0.042), (0.775, 0.120), (0.80, 0.110), (0.86, 0.035), (0.86, -0.030), (0.80, -0.034), (0.775, -0.035), (0.72, -0.035), (0.45, -0.032), (0.08, -0.030))], 0.0085, (0.20, 0.195, 0.19), 8, (1, 0, 0), OCEL)
        m.tyc([(p + sm * 0.078 - ko * 0.055, 0.010), (p + sm * 0.078 + ko * 0.055, 0.010)], Z, 8, KOV, 8)
        S = [(-0.21, 0.36), (0.02, 0.33), (0.21, 0.40), (0.235, 0.05), (0.20, -0.30), (0.06, -0.44), (-0.16, -0.40), (-0.235, 0.0)]
        m.stit(S, (0.060, 0.054, 0.050), Z, 0.05, KOV, znak_=lambda X, Y: ruka_(X, Y) * nhl(-0.5, 0.0, sum_(np.column_stack([X * 6, Y * 6, 0 * X]).astype(np.float32), 1) + 0.25), polomer=0.21, zb=(0.52, 0.50, 0.44))
    return m


def skret(typ):
    """Skřeti z hor: shrbení, vyzáblí, nesourodá zrezivělá zbroj. 0 sekáč se štítem, 1 sekerník s rohatou přilbou, 2 hrdlořez s dýkami a v kápi."""
    m = Realny(f'skret{typ}', (0.98, 1.16, 0.90)[typ], (0.86, 0.90, 0.83)[typ], (1.02, 1.22, 0.92)[typ], 1.14, 'obe' if typ == 1 else 'mec', shrb=(0.13, 0.12, 0.16)[typ])
    K = ((0.150, 0.140, 0.095), (0.125, 0.105, 0.090), (0.110, 0.125, 0.085))[typ]
    PL, TM, HA, KO = (0.105, 0.092, 0.082), (0.055, 0.046, 0.040), (0.066, 0.048, 0.034), (0.36, 0.30, 0.19)
    q, h = m.q, m.h
    m.blato = 0.35
    m.plet.append(K)
    m.trup(K if typ == 1 else HA, kuze(0.9, 1.3) if typ == 1 else cuchta(0.010, 1.3), 0.34, troj=800, bricho=1.05 if typ == 1 else 0.9)
    m.nohy(HA if typ != 1 else K, TMKOZE, 0.30, 0.98, bosy=typ == 1, povrch=cuchta(0.008, 1.6) if typ != 1 else kuze(0.8, 1.3))
    m.ruce(K, K, 1.0, kuze(1.0, 1.3), 0.40)
    m.hlava(K, (0.95, 0.52, 0.06), typ='ork', typ_=('sekac', 'tlustoch', 'hrdlorez')[typ], zar=(0.75, 0.33, 0.03) if typ != 2 else (0.85, 0.45, 0.05))
    hadry(m, ((0.070, 0.050, 0.035), (0.080, 0.032, 0.022), (0.048, 0.045, 0.037)), 12, seed=typ + 5)
    m.pas(KOZE, 0.985, 0.176, PL, 0.06, 0.88)
    nah = random.Random(typ)
    if typ != 2:  # řídké mastné vlasy
        for i in range(34):
            f = pi * (0.40 + 1.20 * nah.random())
            x, y, L, w = sin(f), -cos(f), nah.uniform(0.10, 0.22), nah.uniform(0.006, 0.010)
            m.mat(m._vlas((0.020, 0.016, 0.013))).pramen([h(x * 0.078, 0.012 + y * 0.092, 1.730), h(x * 0.102, 0.014 + y * 0.112, 1.690), h(x * 0.108, 0.020 + y * 0.112, 1.690 - L * 0.6), h(x * 0.100, 0.026 + y * 0.106, 1.690 - L)], [w * 0.6, w, w * 0.8, 0.0008], 0.5, 1, lambda p: 0.3 + 0.7 * hl(h(0, 0, 1.45).z, h(0, 0, 1.6).z, p.z), V((x, y, 0.1)), 4, i * 1.9)
    if typ == 0:
        m.kyrys(PL, KOV, pruhy((0, 0, 1), 8, 0.009, 1.8), 0.98)
        m.ramena(PL, vrstev=3, r=1.05, trny=2, tb=KO), m.natepnik(PL), m.holene(PL)
        prilba(m, PL, 0.012, 1.11, 1.705, nos=True, hreben=0.008, lic=False)
        for i in range(4):
            m.trn(h(0, -0.080 + 0.055 * i, 1.800 - 0.012 * abs(i - 1)), h(0, -0.055 + 0.080 * i, 1.885 - 0.016 * abs(i - 1)), 0.014, PL, 1, n=8, a_=KOV)
        S = [(0.0, 0.36), (0.10, 0.22), (0.25, 0.27), (0.23, 0.04), (0.27, -0.16), (0.12, -0.18), (0.0, -0.40), (-0.11, -0.17), (-0.25, -0.12), (-0.21, 0.06), (-0.25, 0.27), (-0.09, 0.20)]
        p, u, v, nn, c = m.stit(S, TM, PL, 0.05, 0.4, znak_=lambda X, Z: oko_(X, Z) * nhl(-0.45, -0.05, sum_(np.column_stack([X * 5, Z * 5, 0 * X]).astype(np.float32), 1) + 0.2), polomer=0.19, zb=(0.17, 0.020, 0.012))
        m.trn(p + nn * 0.03, p + nn * 0.14, 0.036, PL, c, n=12, a_=KOV)
    elif typ == 1:
        m.natepnik(HA, 0.3), m.ramena(PL, vrstev=3, r=1.18, trny=3, tb=KO)
        t = m.hmota(0, (0.045, 0.034, 0.026), srst(0.012, 0.9), 0.25, 500, 0.013, 3)  # kožešina kolem krku
        od = len(m.T)
        for i in range(14):
            f = 2 * pi * i / 14
            t.k(q(cos(f) * 0.150, sin(f) * 0.115 + 0.01, 1.435 + 0.018 * sin(f * 3)), (0.055, 0.052, 0.046))
        t.hotovo()
        m.chomace(od, 190, (0.050, 0.037, 0.028), 0.080, 0.011, (0, 0, -1), 0.5, 3, rozptyl=0.7)
        m.tyc([(q(-0.17, -0.105, 1.40), 0.016), (q(-0.02, -0.176, 1.25), 0.018), (q(0.13, -0.148, 1.05), 0.016)], KOZE, 0, 0.3, 9)
        prilba(m, PL, 0.012, 1.11, 1.710, lic=False, hreben=0.009)
        for s in (-1, 1):
            m.jako('kost').tyc([(h(s * 0.085, 0.0, 1.765), 0.027), (h(s * 0.125, 0.0, 1.772), 0.027), (h(s * 0.165, -0.004, 1.795), 0.024), (h(s * 0.200, -0.015, 1.845), 0.019), (h(s * 0.212, -0.040, 1.905), 0.012), (h(s * 0.206, -0.070, 1.955), 0.006), (h(s * 0.200, -0.085, 1.980), 0.001)], (0.26, 0.21, 0.13), 1, 0.35, 12)
            o = q(s * 0.10, -0.178, 0.93)  # lebky u pasu
            t = m.jako('kost').hmota(0, KO, hladky, 0.3, 160, 0.0045, 2, 1.0, [(o + V((e * 0.012, -0.030, 0.002)), (0.0085, 0.022, 0.0085)) for e in (-1, 1)] + [(o + V((0, -0.032, -0.014)), (0.004, 0.012, 0.006))])
            t.k(o, (0.030, 0.034, 0.030)), t.k(o + V((0, -0.016, -0.022)), (0.018, 0.016, 0.016)), t.hotovo()
            m.jako()
        m.sekera(vel=1.25, barva=(0.17, 0.165, 0.16))
    else:
        m.kyrys((0.060, 0.043, 0.030), 0.3, supiny(0.006, 0.8), 0.97), m.natepnik((0.080, 0.062, 0.045), 0.25)
        m.pelerina((0.066, 0.022, 0.018), 1.24, 0.98, povrch=cuchta(0.012, 1.4), troj=620), m.plast((0.050, 0.040, 0.034), 0.46, 0.25, cipy=0.16, ram=1.45)
        m.kapuce((0.060, 0.047, 0.040), -0.048, spicka=0.05, povrch=cuchta(0.009, 1.4))
        for i in range(9):  # náhrdelník ze zubů
            f = -pi / 2 + (i - 4) * 0.24
            a = q(cos(f) * 0.152, sin(f) * 0.154, 1.375 - 0.020 * cos((i - 4) * 0.4))
            m.jako('kost').trn(a, a + V((0, -0.012, -0.050)), 0.0085, KO, 0, n=7, a_=0.35)
        m.jako()
    for n in ((-1, 1) if typ == 2 else (-1,) if typ == 0 else ()):
        p, sm, ko = m.osa(n)
        c = 8 if n < 0 else 9
        m.jako('koze').tyc([(p - sm * 0.10, 0.017), (p, 0.0175), (p + sm * 0.07, 0.015)], KOZE, c)
        m.jako()
        if typ == 0:  # zubatá šavle
            O = [(0.07, 0.028), (0.28, 0.040), (0.33, 0.082), (0.37, 0.046), (0.50, 0.054), (0.56, 0.100), (0.62, 0.058), (0.74, 0.060), (0.80, 0.094), (0.92, 0.0), (0.70, -0.040), (0.35, -0.032), (0.07, -0.028)]
            m.tyc([(p + sm * 0.075 - ko * 0.10, 0.007), (p + sm * 0.085, 0.015), (p + sm * 0.065 + ko * 0.09, 0.006)], PL, c, KOV, 8)
        else:
            O = [(0.07, 0.024), (0.22, 0.040), (0.26, 0.070), (0.31, 0.034), (0.50, -0.030), (0.28, -0.042), (0.07, -0.022)]
        m.deska([p + sm * a + ko * b for a, b in O], 0.007, (0.19, 0.18, 0.17), c, (1, 0, 0), OCEL)
    return m


# ================================================================ temní
CERNA = (0.0058, 0.0055, 0.0066)


def rukavice(m, barva, r=1.0):
    """Článkované železné rukavice se špičatými klouby."""
    for n, c in ((-1, 8), (1, 9)):
        lok, dl = m.lok[n], m.dl[n]
        os, w = (dl - lok).normalized(), m.t * r
        for i in range(4):
            b = dl + os * 0.012 + V((n * 0.014, -0.004, 0.032 - 0.021 * i)) * w
            for u, ra in ((0.006, 0.0165), (0.028, 0.0150)):
                m.koule(b + os * u * w + V((n * 0.003, 0, 0)), (ra * w, ra * 1.1 * w, ra * 0.80 * w), barva, c, KOV, 8)
            m.trn(b + os * 0.040 * w + V((n * 0.006, 0, 0)), b + os * 0.066 * w + V((n * 0.012, 0, 0.004)), 0.0085 * w, barva, c, n=6, a_=KOV)
        m.koule(dl + V((n * 0.018, 0, 0)) * w - os * 0.012, (0.030 * w, 0.046 * w, 0.044 * w), barva, c, KOV, 12)


def nazgul(jmeno='nazgul', kral=False, led=False, vychod=False):
    m = Realny(jmeno, 1.08, 1.10, 1.0, 1.0)
    C = (0.050, 0.062, 0.080) if led else (0.016, 0.0065, 0.0085) if vychod else CERNA if not kral else (0.0070, 0.0076, 0.0092)
    Z = (0.20, 0.25, 0.32) if led else (0.23, 0.130, 0.042) if vychod else (0.060, 0.064, 0.074)
    m.blato = 0.05
    m.trup(C, cuchta(0.016), 0.25, 1.0), m.ruce(C, Z, 1.12, cuchta(0.020, 1.3, 0.5), 0.25), rukavice(m, Z)
    m.roucho(C, 0.06, 1.05, 0.29, 0.160, 13, 0.032, 0.25, 1200), sat(m, C, 0.0, 1.05, 0.34, 0.172, 15, 3, 0.16), m.strevice(Z, spic=0.05, r=1.1), m.natepnik(Z, KOV, 1.02, 0.35, 0.95), m.pas(TMKOZE, 1.02, 0.190, Z, 0.045)
    m.plast(C, 0.02, 0.43, cipy=0.30, odstup=0.26), m.pelerina(C, 1.12, 1.06, povrch=cuchta(0.022, 1.0, 0.22), troj=1300)
    rukavy(m, C, 0.10, 0.26, True)
    M = m._pamet('sat', lambda: None)
    nah = random.Random(4)
    for i in range(26):  # cáry přes ramena a hruď
        f = 2 * pi * i / 26
        x, y = cos(f), sin(f)
        L, w, fa = nah.uniform(0.22, 0.46), nah.uniform(0.035, 0.060), nah.uniform(0, 6)
        c = 0 if abs(x) < 0.75 else (2 if x < 0 else 3)
        o = m.q(x * 0.225, y * 0.150 + 0.01, 1.41 - 0.05 * abs(x))
        ta = V((-y, x * 0.7, 0)).normalized()
        m.mat(M).plat(lambda u, v: o + ta * (u - 0.5) * 2 * w * (1.1 - 0.8 * v ** 2) + V((x, y * 0.8, 0)) * (0.020 + 0.050 * sin(v * 1.7) + 0.012 * sin(v * 6 + fa)) + V((0, 0, -L * v)), 3, 7, c, w * 2, L, 0.003, 1.0, 60 + i, ven=tuple(m.q(0, 0, 1.2)), barva=tuple(q_ * (0.8 + 0.12 * (i % 6)) for q_ in C))
    if led:
        # Černokněžný král Angmaru za své moci: mrtvolný král v ledu, železná koruna, bílé vlasy, rampouchy na ramenou, ledový meč
        h, LED = m.h, (0.42, 0.66, 0.86)
        m.hlava((0.30, 0.34, 0.40), (0.45, 0.95, 1.0), stari=1.0, sviti=True)
        for n in (-1, 1):
            m.koule(h(n * 0.0335, -0.0985, 1.690), (0.0135, 0.0125, 0.0125), (0.30, 0.90, 1.0), 1, 1.0, 10)
        m.vlasy((0.52, 0.56, 0.62), 1.02, 1.02)
        m.kyrys(Z, KOV, pruhy((0, 0, 1), 10, 0.009, 1.0), 1.0), m.ramena(Z, r=1.12, vrstev=3)
        m.jako()
        m.loft([(h(0, -0.004, z), a, b) for z, a, b in ((1.722, 0.090, 0.102), (1.728, 0.099, 0.111), (1.756, 0.101, 0.113), (1.762, 0.093, 0.105))], (0.10, 0.11, 0.13), 1, OCEL, 28, uhel=40)
        for i in range(13):
            f = 2 * pi * i / 13 - pi / 2
            v = 0.20 if i % 2 == 0 else 0.105
            a, o = h(cos(f) * 0.095, -0.004 + sin(f) * 0.107, 1.755), V((cos(f), sin(f), 0))
            m.trn(a, a + o * 0.022 + V((0, 0, v)), 0.014, (0.10, 0.11, 0.13), 1, n=6, a_=OCEL)
        nah = random.Random(9)
        for n, c in ((-1, 2), (1, 3)):
            for i in range(11):
                o = m.q(n * nah.uniform(0.17, 0.27), nah.uniform(-0.07, 0.10), 1.44)
                d = V((n * nah.uniform(0.2, 0.8), nah.uniform(-0.3, 0.6), nah.uniform(0.6, 1.2))).normalized()
                m.trn(o, o + d * nah.uniform(0.14, 0.40), nah.uniform(0.022, 0.042), LED, c, n=5, a_=0.0)
        m.mec(1.12, 0.036, LED, Z, sviti=(0.30, 0.80, 1.0))
        return m
    if vychod:
        # Khamûl, Stín východu: bronzová zbroj Rhûnu, přilba s půlměsícem, pod ní jen tma a oči, zahnutý meč
        h, B = m.h, (0.27, 0.155, 0.050)
        m.kapuce(C, -0.02, 1300, povrch=cuchta(0.009, 1.4, 0.5))
        m.jako('tma').koule(h(0, -0.052, 1.665), (0.066, 0.062, 0.080), (0, 0, 0), 1, 0.0, 14)
        m.jako()
        for n in (-1, 1):
            m.koule(h(n * 0.030, -0.116, 1.662), (0.015, 0.009, 0.0075), (0.85, 0.20, 0.95), 1, 1.0, 10)
        prilba(m, B, 0.085, 1.15, 1.69, lic=True, hreben=0.010)
        for n in (-1, 1):  # půlměsíc
            for j in range(7):
                a0, a1 = 0.25 + j * 0.20, 0.25 + (j + 1) * 0.20
                w = lambda t: h(n * sin(t) * 0.150, -0.075, 1.830 + 0.13 * (1 - cos(t)))
                m.tyc([(w(a0), 0.0135 * (1 - j / 8.5)), (w(a1), 0.0135 * (1 - (j + 1) / 8.5))], B, 1, OCEL, 8)
        m.kyrys(B, KOV, pruhy((0, 0, 1), 16, 0.007, 1.2), 1.02), m.ramena(B, r=1.22, vrstev=6), m.tasety((0.085, 0.014, 0.014), 0.42, 12, 1.0, 0.30, 0.185)
        m.mec(1.05, 0.034, (0.15, 0.13, 0.12), B, sviti=(0.55, 0.15, 0.75))
        return m
    if not kral:
        m.kapuce(C, 0.045, 1500, spicka=0.045, povrch=cuchta(0.009, 1.4, 0.5))
        m.mec(1.04, 0.026, (0.12, 0.125, 0.14), Z, sviti=(0.25, 0.60, 0.70))
        return m
    # Černokněžný král: ocelová maska s vysokou korunou z hrotů, pláty na ramenou, obří řemdih
    m.kapuce(C, -0.02, 1300, povrch=cuchta(0.009, 1.4, 0.5))
    h, K = m.h, (0.105, 0.112, 0.130)
    sou = svisle((0, h(0, 0, 0).y), 0.1)
    m.jako(m.kov(K, pas_v(sou, [(h(0, 0, 1.752).z, 0.022, 'zuby', 0.0)]), hust=1.8))
    t = m.hmota(1, K, hladky, KOV, 1500, 0.0042, 3, 1.0, [(h(n * 0.034, -0.125, 1.690), (0.021, 0.05, 0.0085)) for n in (-1, 1)] + [(h(n * 0.012 * i, -0.13, 1.600), (0.0030, 0.03, 0.020)) for i in (1, 2) for n in (-1, 1)] + [(h(0, -0.13, 1.600), (0.0030, 0.03, 0.024))])
    t.k(h(0, -0.060, 1.70), (0.074, 0.066, 0.085)), t.k(h(0, -0.075, 1.625), (0.044, 0.050, 0.075)), t.kost((h(0, -0.128, 1.72), 0.010), (h(0, -0.142, 1.64), 0.014)), t.k(h(0, -0.10, 1.575), (0.018, 0.025, 0.045)), t.obe(h(0.034, -0.110, 1.713), (0.032, 0.018, 0.010), (0, 0.35, 0.3)), t.obe(h(0.046, -0.085, 1.650), (0.020, 0.022, 0.012), (0, 0.5, 0.4))
    t.hotovo()
    m.jako('tma').koule(h(0, -0.066, 1.600), (0.034, 0.030, 0.030), (0, 0, 0), 1, 0.0, 10)
    m.jako()
    for n in (-1, 1):
        m.koule(h(n * 0.034, -0.086, 1.690), (0.015, 0.010, 0.0085), (0.25, 0.75, 0.80), 1, 1.0, 10)
    m.loft([(h(0, -0.005, z), a, b) for z, a, b in ((1.728, 0.086, 0.098), (1.732, 0.095, 0.107), (1.752, 0.097, 0.109), (1.758, 0.090, 0.102))], K, 1, OCEL, 28, uhel=40)
    for i in range(11):
        f = -pi / 2 + (i - 5) * 0.40
        v = (0.44, 0.27, 0.36, 0.22, 0.29, 0.18)[abs(i - 5)]
        a = h(cos(f) * 0.092, -0.005 + sin(f) * 0.104, 1.745)
        w, o = V((-sin(f), cos(f), 0)) * 0.017, V((cos(f), sin(f), 0))
        m.deska([a + w, a + w * 0.7 + o * 0.030 + V((0, 0, v * 0.45)), a + o * 0.062 + V((0, 0.03, v)), a + o * 0.0615 + V((0, 0.03, v * 0.999)), a - w * 0.7 + o * 0.030 + V((0, 0, v * 0.45)), a - w], 0.010, K, 1, o, OCEL)
    m.ramena(Z, r=1.15, vrstev=4, trny=3), m.kyrys(Z, KOV, pruhy((0, 0, 1), 10, 0.009, 1.0), 1.0)
    p, sm, ko = m.osa()
    m.tyc([(p - sm * 0.13, 0.016), (p, 0.019), (p + sm * 0.38, 0.018)], TMKOZE, 8, n=12)
    for u in (-0.13, 0.10, 0.34):
        m.loft([(p + sm * (u + z), w, w) for z, w in ((0, 0.018), (0.004, 0.026), (0.034, 0.026), (0.038, 0.018))], Z, 8, KOV, 12, sm, uhel=40)
    o = p + sm * 0.39
    for i in range(7):  # řetěz
        a = o + V((0, -0.052 * i - 0.01, -0.020 * i * i * 0.85))
        d = V((0, -0.052, -0.034 * i * 0.85)).normalized()
        b = V((1, 0, 0)) if i % 2 else d.cross(V((1, 0, 0)))
        R = [(a + d * 0.036 * cos(f) + b * 0.021 * sin(f), 0.0072) for f in (2 * pi * j / 10 for j in range(11))]
        m.tyc(R, Z, 8, KOV, 6)
    c = a + V((0, -0.06, -0.12))
    m.koule(c, 0.112, Z, 8, KOV, 20)
    for i in range(18):
        y = 1 - 2 * (i + 0.5) / 18
        f = i * 2.39996
        d = V((cos(f) * math.sqrt(1 - y * y), sin(f) * math.sqrt(1 - y * y), y))
        m.trn(c + d * 0.09, c + d * 0.205, 0.026, K, 8, n=7, a_=OCEL)
    m.mec(0.97, 0.030, (0.13, 0.135, 0.15), Z, 1, sviti=(0.25, 0.85, 0.65))
    return m


def usta():
    """Ústa Sauronova: přilba bez průzoru až po nos a pod ní jen obrovská, zkažená ústa."""
    m = Realny('usta', 1.10, 1.08, 1.0, 1.0)
    C, Z, H = (0.0062, 0.0056, 0.0068), (0.055, 0.055, 0.064), (0.085, 0.082, 0.092)
    m.blato = 0.05
    m.trup(C, cuchta(0.012), 0.25, 1.0), m.ruce(C, Z, 1.1, cuchta(0.016, 1.3, 0.5), 0.25), rukavice(m, Z), m.roucho(C, 0.02, 1.05, 0.31, 0.165, 13, 0.036, 0.25, 1900), sat(m, (0.020, 0.013, 0.014), 0.08, 1.03, 0.33, 0.176, 13, 8, 0.12, False), m.strevice(Z, spic=0.06, r=1.1)
    m.kyrys(Z, KOV, pruhy((0, 0, 1), 12, 0.008, 1.0), 1.0, vzor=oko_hrud(m)), m.natepnik(Z, KOV, 1.02, 0.35, 0.95), m.pas(TMKOZE, 1.02, 0.190, H, 0.05), m.ramena(Z, r=1.12, vrstev=4, trny=2)
    m.plast(C, 0.02, 0.43, cipy=0.22, odstup=0.26)
    h = m.h
    c0 = h(0, -0.100, 1.600)

    def kuz(P, N, Q, hv, e, sp, st):  # popraskané pysky, dásně
        q = np.hypot((P[:, 0] - c0.x) / 0.052, (P[:, 2] - c0.z) / 0.018)
        b, d, k, s_ = KZ.barva(P, N, Q, hv, e, sp, st)
        b = nmix(b, A((0.20, 0.050, 0.038)), nhl(1.9, 1.1, q) * 0.9)
        b = nmix(b, A((0.030, 0.006, 0.005)), 0.8 * nhl(1.6, 1.0, q) * ryhy(P, (160, 160, 20), 0.12, 3))
        return b, np.where(q < 1.4, 0.24, d), k, s_
    KZ = kuze_zla(1.3, 0.3, 1.0)
    m.jako(Mat(KZ.vyska, kuz, 2.4))
    t = m.hmota(1, (0.36, 0.28, 0.23), hladky, 0.3, 1700, 0.0036, 3, 1.0, [(h(0, -0.135, 1.600), (0.053, 0.045, 0.0185))])
    t.k(h(0, -0.045, 1.625), (0.066, 0.070, 0.070)), t.k(h(0, -0.080, 1.562), (0.038, 0.034, 0.024)), t.kost((h(0, 0.01, 1.45), 0.055), (h(0, -0.01, 1.58), 0.055))
    for z, zn in ((1.6225, -1), (1.5775, 1)):
        t.kost(*[(h(x * 0.054, -0.110 + 0.030 * x * x, z + zn * 0.016 * x * x), 0.0065) for x in (-1, -0.6, -0.2, 0.2, 0.6, 1)])
    t.hotovo()
    m.jako('maso').koule(h(0, -0.088, 1.600), (0.050, 0.020, 0.017), (0.075, 0.012, 0.010), 1, 0.4, 14)
    nah = random.Random(2)
    m.jako('kost')
    for i in range(12):
        x = (i - 5.5) * 0.0084
        y = -0.1135 + 9.5 * x * x
        for z, zn in ((1.6185, -1), (1.5815, 1)):
            m.trn(h(x, y, z), h(x + nah.uniform(-0.002, 0.002), y - 0.002, z + zn * nah.uniform(0.013, 0.021)), 0.0052, tuple(q * nah.uniform(0.5, 1.1) for q in (0.33, 0.24, 0.10)), 1, n=6, a_=0.3)
    # přilba zakryje oči i nos
    sou = svisle((0, h(0, 0, 0).y), 0.105)
    m.jako(m.kov(Z, pas_v(sou, [(h(0, 0, 1.745).z, 0.034, 'svit', 0.0), (h(0, 0, 1.655).z, 0.022, 'zuby', 0.0)], 0.7), hust=1.6))
    p = m.hmota(1, Z, hladky, KOV, 1700, 0.0048, 3, 1.0)
    p.k(h(0, -0.022, 1.715), (0.094, 0.104, 0.095)), p.kost((h(0, -0.115, 1.76), 0.012), (h(0, -0.122, 1.70), 0.018), (h(0, -0.130, 1.636), 0.009)), p.obe(h(0.070, -0.045, 1.64), (0.018, 0.040, 0.055), (0, 0, 0)), p.obe(h(0.045, -0.092, 1.700), (0.034, 0.022, 0.010), (0, 0.35, 0.4))
    p.hotovo()
    m.jako()
    for i in range(9):
        f = -pi / 2 + (i - 4) * 0.44
        v = (0.38, 0.24, 0.30, 0.18, 0.24)[abs(i - 4)]
        a = h(cos(f) * 0.082, -0.015 + sin(f) * 0.092, 1.760)
        w, o = V((-sin(f), cos(f), 0)) * 0.020, V((cos(f), sin(f), 0))
        m.deska([a + w, a + w * 0.6 + o * 0.026 + V((0, 0, v * 0.5)), a + o * 0.050 + V((0, 0.03, v)), a + o * 0.0495 + V((0, 0.03, v * 0.999)), a - w * 0.6 + o * 0.026 + V((0, 0, v * 0.5)), a - w], 0.011, H, 1, o, OCEL)
    m.mec(1.17, 0.034, (0.12, 0.12, 0.135), Z, sviti=(1.0, 0.28, 0.04))
    return m


def oko_hrud(m, r=0.075, z=1.27):
    """Rudé oko vyryté v hrudním plátu; duhovka žhne."""
    zz = z * m.sz

    def fn(P, Q, kde=False):
        X, Z = P[:, 0] / r, (P[:, 2] - zz) / r
        vp = (P[:, 1] < 0) * (np.hypot(X, Z) < 1.35)
        if kde:
            return 0.8 * vp
        w = oko_(X, Z) * vp * (np.abs(X) < 1)
        kr = nhl(0.10, 0.05, np.abs(np.hypot(X, Z) - 1.18)) * (P[:, 1] < 0)
        return np.maximum(kr, -0.8 * w), 0 * w, 1.0 * w
    return fn


def duch():
    """Mrtvý v roztrhaném rubáši, lebka se svítícíma očima (hra ho kreslí průsvitně)."""
    m = Realny('duch', 0.95, 1.05, 0.72, 1.0)
    B, L = (0.20, 0.27, 0.32), (0.34, 0.42, 0.44)
    m.jako('latka').trup(B, pruhy((0, 0, 1), 15, 0.014), 0.3, 0.80)
    m.jako('kost').ruce(L, L, 0.75, kuze(2))
    for n, c in ((-1, 8), (1, 9)):  # předloktí ze dvou kostí
        lok, dl = m.lok[n], m.dl[n]
        for d in (-0.014, 0.014):
            m.tyc([(lok + V((d, 0, 0)), 0.016), (lok.lerp(dl, 0.5) + V((d * 1.2, 0, 0)), 0.011), (dl + V((d * 0.7, 0, 0)), 0.015)], L, c)
    m.jako()
    m.roucho(B, 0.10, 1.05, 0.21, 0.13, 8, 0.028, 0.25, 700), sat(m, B, 0.04, 1.05, 0.26, 0.145, 11, 5, 0.35, False), m.plast(B, 0.08, 0.35, cipy=0.34, odstup=0.24), hadry(m, (B,), 9, 0.150, 1.40, (0.25, 0.5), 7)
    h = m.h

    def lebka(P, N, Q, hv, e, sp, st):
        b, d, k, s_ = KL.barva(P, N, Q, hv, e, sp, st)
        pr = np.exp(-(sum_(P, 34, 5) / 0.022) ** 2) * nhl(0, 0.3, sum_(P, 9, 2))
        return b * (1 - 0.7 * pr)[:, None] * (0.25 + 0.75 * nhl(0.35, 0.8, st))[:, None], d + 0.2, k, s_
    KL = kost_()
    m.jako(Mat(KL.vyska, lebka, 1.8))
    t = m.hmota(1, L, hladky, 0.2, 1500, 0.0040, 3, 1.0, [(h(n * 0.031, -0.085, 1.684), (0.022, 0.045, 0.021)) for n in (-1, 1)] + [(h(n * 0.006, -0.105, 1.645), (0.0075, 0.03, 0.016)) for n in (-1, 1)] + [(h(0, -0.105, 1.594), (0.030, 0.034, 0.0095))])
    t.k(h(0, 0.005, 1.710), (0.076, 0.094, 0.088)), t.k(h(0, -0.045, 1.655), (0.054, 0.052, 0.055)), t.obe(h(0.045, -0.060, 1.655), (0.022, 0.024, 0.014)), t.k(h(0, -0.050, 1.568), (0.042, 0.046, 0.018)), t.obe(h(0.042, -0.010, 1.600), (0.010, 0.022, 0.040)), t.kost((h(0, 0.02, 1.46), 0.028), (h(0, 0.02, 1.62), 0.032)), t.k(h(0, -0.075, 1.622), (0.034, 0.026, 0.012))
    t.hotovo()
    m.jako('tma').koule(h(0, -0.052, 1.594), (0.036, 0.034, 0.020), (0, 0, 0), 1, 0.0, 10)
    m.jako('kost')
    for i in range(10):
        x = (i - 4.5) * 0.0062
        for z, zn in ((1.608, -1), (1.580, 1)):
            o = h(x, -0.099 + 11 * x * x, z)
            m.tyc([(o, 0.0034), (o + V((0, -0.001, zn * 0.007)), 0.0036), (o + V((0, -0.001, zn * 0.012)), 0.0018)], L, 1, 0.3, 6)
    m.jako()
    for n in (-1, 1):
        m.koule(h(n * 0.031, -0.060, 1.684), 0.010, (0.45, 0.90, 1.0), 1, 1.0, 9)
    prilba(m, (0.12, 0.15, 0.17), 0.08, 1.02, 1.725, lic=False)
    m.mec(0.87, 0.026, (0.20, 0.27, 0.31), (0.14, 0.18, 0.20))
    return m


def sauron():
    m = Realny('sauron', 1.10, 1.12, 1.05, 1.0)
    Z, T, ZH = (0.058, 0.055, 0.058), (0.030, 0.028, 0.032), (1.0, 0.26, 0.03)
    pov = pruhy((0, 0, 1), 17, 0.009, 1.6)
    m.blato = 0.12
    m.trup(T, hladky, 0.7, troj=500), m.jako(m.kov(T)).nohy(T, T, 0.50, 1.02, True, povrch=pruhy((0, 0, 1), 20, 0.006))
    m.ruce(Z, Z, 1.05, pruhy((0, 0.4, 1), 22, 0.007), KOV)
    m.jako()
    rukavice(m, Z, 1.05)
    m.kyrys(Z, KOV, pov, 1.03, 1300, vzor=oko_hrud(m, 0.085)), m.natepnik(Z, KOV, 1.10), m.holene(Z, KOV, 1.12), m.strevice(Z, spic=0.09, r=1.15), m.pas(T, 1.0, 0.186, Z, 0.06), m.tasety(Z, KOV, 9, 1.01, 0.42, 0.180), m.ramena(Z, r=1.18, vrstev=5, trny=4, tb=(0.075, 0.072, 0.078)), m.plast(CERNA, 0.02, 0.46, cipy=0.20, odstup=0.30)
    # přilba: úzká škvíra s ohněm a vysoká koruna zubů
    h = m.h
    sou = svisle((0, h(0, 0, 0).y), 0.105)
    m.jako(m.kov(Z, pas_v(sou, [(h(0, 0, 1.752).z, 0.030, 'svit', 0.0), (h(0, 0, 1.530).z, 0.030, 'zuby', 0.0)], 0.7), hust=1.8))
    m.loft([(h(0, y, z), a, b) for z, y, a, b in ((1.470, 0.004, 0.080, 0.086), (1.485, 0.002, 0.070, 0.076), (1.540, -0.006, 0.062, 0.078), (1.575, -0.014, 0.060, 0.094), (1.620, -0.014, 0.068, 0.104), (1.665, -0.008, 0.080, 0.108), (1.710, -0.002, 0.088, 0.110), (1.755, 0.0, 0.088, 0.108), (1.785, 0.0, 0.074, 0.092), (1.800, 0.0, 0.040, 0.050))], Z, 1, KOV, 34, vaha=lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), uhel=60)
    m.jako('tma')
    for n in (-1, 1):  # šikmé průzory
        m.tyc([(h(n * 0.010, -0.1105, 1.676), 0.0040), (h(n * 0.030, -0.1070, 1.686), 0.0135), (h(n * 0.052, -0.0905, 1.700), 0.0115), (h(n * 0.066, -0.0720, 1.710), 0.0030)], (0, 0, 0), 1, 0.0, 8)
    m.tyc([(h(0, -0.1150, 1.650), 0.0030), (h(0, -0.1140, 1.628), 0.0120), (h(0, -0.1060, 1.585), 0.0100), (h(0, -0.0980, 1.560), 0.0030)], (0, 0, 0), 1, 0.0, 8)
    m.jako()
    for n in (-1, 1):
        m.tyc([(h(n * 0.016, -0.1175, 1.679), 0.0012), (h(n * 0.031, -0.1170, 1.687), 0.0058), (h(n * 0.050, -0.0995, 1.699), 0.0044), (h(n * 0.062, -0.0825, 1.707), 0.0010)], ZH, 1, 1.0, 7)
        m.mat(m.kov(Z)).plat(lambda u, v: h(n * (0.006 + 0.092 * u), -0.128 + 0.012 * v * 0 + 0.080 * u ** 1.7 - 0.004 * sin(pi * v), 1.716 + 0.030 * u + 0.022 * u * u - (0.026 + 0.004 * u) * v), 8, 3, 1, 0.10, 0.03, 0.005, 1.0, n, ven=tuple(h(0, 0, 1.70)), barva=Z)  # nadočnicové pláty
        m.mat(m.kov(Z)).plat(lambda u, v: h(n * (0.094 - 0.070 * u ** 1.4 - 0.010 * v), -0.020 - 0.102 * u ** 0.8, 1.676 - 0.030 * u - (0.125 - 0.050 * abs(u - 0.75)) * v), 8, 6, 1, 0.12, 0.12, 0.005, 1.0, n + 5, ven=tuple(h(0, 0, 1.64)), barva=Z)  # lícní pláty do špice
    m.tyc([(h(0, -0.108, 1.775), 0.006), (h(0, -0.126, 1.725), 0.0095), (h(0, -0.132, 1.680), 0.0085), (h(0, -0.130, 1.655), 0.0020)], Z, 1, KOV, 8)
    m.tyc([(h(0, -0.1165, 1.640), 0.0010), (h(0, -0.1215, 1.622), 0.0048), (h(0, -0.1120, 1.585), 0.0040), (h(0, -0.1060, 1.566), 0.0010)], ZH, 1, 1.0, 7)
    for i in range(8):
        f = 2 * pi * i / 8 + pi / 8
        v = 0.42 - 0.05 * (1 + sin(f)) + (0.06 if abs(cos(f)) < 0.5 else 0)
        a = h(cos(f) * 0.076, sin(f) * 0.094, 1.750)
        o, w = V((cos(f), sin(f), 0)), V((-sin(f), cos(f), 0))
        m.deska([a + w * 0.028, a + o * 0.030 + w * 0.020 + V((0, 0, v * 0.45)), a + o * 0.024 + w * 0.012 + V((0, 0, v * 0.72)), a + o * 0.010 + V((0, 0, v)), a + o * 0.0101 + V((0, 0, v * 0.999)), a + o * 0.024 - w * 0.012 + V((0, 0, v * 0.72)), a + o * 0.030 - w * 0.020 + V((0, 0, v * 0.45)), a - w * 0.028], 0.013, Z, 1, o, KOV)
    for n, c in ((-1, 8), (1, 9)):  # ostny na loktech a hřebeny holení
        m.trn(m.lok[n] + V((0, 0.03, 0)), m.lok[n] + V((n * 0.05, 0.19, 0.06)), 0.030, Z, c, n=10, a_=KOV)
        m.trn(m.q(n * 0.115, -0.07, 0.50), m.q(n * 0.13, -0.17, 0.62), 0.030, Z, c - 2, n=10, a_=KOV)
        for i in range(3):
            y = -0.10 + 0.10 * i
            m.trn(m.q(n * 0.31, y, 1.30), m.q(n * 0.37, y * 1.2, 1.14), 0.030, Z, 2 if n < 0 else 3, n=9, a_=KOV)
    # palcát se šesti listy a Prsten
    p, sm, ko = m.osa()
    m.jako(m.kov(Z, pas_v(kolem(p, p + sm, 0.019), [(0.20, 0.040, 'svit', 0.0), (0.42, 0.040, 'svit', 0.0)], 0.7))).tyc([(p - sm * 0.24, 0.004), (p - sm * 0.22, 0.020), (p - sm * 0.19, 0.016), (p + sm * 0.70, 0.019)], Z, 8, KOV, 14)
    m.jako()
    o = p + sm * 0.72
    for i in range(6):
        f = i * pi / 3
        w = V((1, 0, 0)) * cos(f) + ko * sin(f)
        m.deska([o - sm * 0.10 + w * 0.015, o - sm * 0.05 + w * 0.11, o + sm * 0.02 + w * 0.150, o + sm * 0.06 + w * 0.165, o + sm * 0.10 + w * 0.115, o + sm * 0.17 + w * 0.06, o + sm * 0.26 + w * 0.0, o + sm * 0.10 + w * 0.010], 0.010, (0.075, 0.072, 0.078), 8, w.cross(sm), OCEL)
    a = m.dl[-1] + V((0.0, -0.066, 0.012))
    m.tyc([(a + V((0.016 * cos(f), 0.0, 0.016 * sin(f))), 0.0055) for f in (2 * pi * j / 12 for j in range(13))], (1.0, 0.55, 0.10), 8, 1.0, 6)
    return m


# ================================================================ postavy z příběhu Hry 1: Frodo, Círdan, Tom Bombadil, Boromir, Dáin
def frodo():
    m = Realny('frodo', 0.84, 0.62, 0.80, 0.98)
    m.vesta = True
    P, VL = (0.50, 0.325, 0.245), (0.052, 0.030, 0.018)
    m.blato, m.bez_prilby = 0.20, True
    m.trup((0.10, 0.075, 0.050), zahyby(8, 0.005, 1.0, 1.3)), m.nohy((0.070, 0.050, 0.034), (0.30, 0.185, 0.135), 0.30, 1.0, True), m.ruce((0.125, 0.110, 0.080), P)
    m.hlava(P, obo=VL, zornice=(0.05, 0.16, 0.30), stari=0.0, cer=0.35, saze=0.35, stin_oci=0.7), m.vlasy(VL, 1.575, 1.0, kudrna=1.9, n=170), m.oboci(VL, 0.0055)
    m.roucho((0.50, 0.52, 0.57), 0.62, 1.02, 0.200, 0.150, 7, 0.008, 0.7, 420)  # mithrilová košile pod vestou
    m.kyrys((0.105, 0.050, 0.030), 0.30, kuze(1), 1.03), m.pas(KOZE, 1.0, 0.176, (0.5, 0.5, 0.52))
    m.plast((0.050, 0.060, 0.046), 0.16, 0.33, zada=0.120), m.pelerina((0.050, 0.060, 0.046), 1.24, 1.02)
    m.koule(m.q(0, -0.150, 1.415), (0.014, 0.008, 0.020), (0.20, 0.42, 0.22), 0, OCEL, 10)
    m.mec(0.40, 0.020, (0.55, 0.58, 0.64), (0.5, 0.42, 0.25), sviti=(0.35, 0.70, 1.0))
    return m


def cirdan():
    m = Realny('cirdan', 1.0, 1.12, 0.97, 1.0)
    M_, S, P, VL = (0.060, 0.105, 0.150), (0.40, 0.43, 0.47), (0.50, 0.36, 0.29), (0.46, 0.46, 0.47)
    m.blato, m.bez_prilby = 0.06, True
    m.trup(S, zahyby(9, 0.006, 1.0, 1.4)), m.nohy(M_, (0.060, 0.045, 0.036), 0.44), m.ruce(S, P)
    m.hlava(P, obo=tuple(x * 0.8 for x in VL), typ='elf', zornice=(0.06, 0.20, 0.30), stari=0.75, cer=0.25, saze=0.05, stin_oci=0.45), m.vlasy(VL, 1.08, 1.02, kudrna=0.6, n=190), m.oboci(VL, 0.006), m.vous(VL, 1.06, 0.92, n=1.1)
    vlny = lambda P_, Q: (uponky(svisle((0, 0), 0.26)(P_, Q)[0], P_[:, 2] - 0.13, 0.075)) * (np.abs(P_[:, 2] - 0.13) < 0.045)
    m.roucho(M_, 0.05, 1.03, 0.275, 0.158, 11, 0.028, 0.25, 2000, vzor=vlny)
    m.kyrys((0.30, 0.36, 0.41), OCEL, supiny(0.005, 1, 34), 1.03), m.ramena((0.34, 0.40, 0.45), OCEL, 0.95, 3), m.natepnik((0.34, 0.40, 0.45), OCEL), m.pas(KOZE, 1.0, 0.176, STRIBRO)
    m.plast((0.075, 0.120, 0.155), 0.04, 0.39, odstup=0.20)
    r0 = m.h(0, 0, 1.742).z  # stříbrná čelenka s perlou
    _jen(m, m.kov(STRIBRO, m.pasy(svisle((0, m.h(0, 0.004, 0).y), 0.10), [(r0, 0.015, 'uponky', 0.0)]), cisty=True, hust=1.5), lambda: m.loft([(m.h(0, 0.004, z), 0.092 * f, 0.108 * f) for z, f in ((1.733, 0.985), (1.735, 1.01), (1.749, 1.01), (1.751, 0.985))], STRIBRO, 1, OCEL, 36, uhel=40, konce=False))
    m.koule(m.h(0, -0.1150, 1.748), (0.011, 0.008, 0.013), (0.80, 0.92, 1.0), 1, 1.0, 10)
    m.kopi(2.45, (0.52, 0.56, 0.60), hrot=0.34)
    return m


def bombadil():
    m = Realny('bombadil', 1.26, 0.86, 1.14, 1.22)
    m.vesta = True
    B, Z, P, VL = (0.028, 0.068, 0.170), (0.34, 0.205, 0.028), (0.50, 0.245, 0.170), (0.115, 0.058, 0.027)
    m.blato = 0.34
    m.trup(B, zahyby(8, 0.006, 1.0, 1.3), 0.3, 1.0, 460, 0.85), m.nohy((0.075, 0.062, 0.045), Z, 0.52, 1.10), m.ruce(B, P)
    m.hlava(P, obo=VL, zornice=(0.05, 0.22, 0.42), stari=0.75, cer=0.95, saze=0.05, nos=0.95, stin_oci=0.3), m.vlasy(VL, 1.42, 1.10, kudrna=1.6), m.vous(VL, 1.16, 1.35, seda_=0.08)
    m.roucho(B, 0.46, 1.02, 0.235, 0.170, 8, 0.020, 0.25, 700), m.kyrys((0.105, 0.155, 0.060), 0.28, kuze(1), 1.11), m.pas(KOZE, 1.0, 0.200, ZLATO, 0.085), m.pelerina(B, 1.27, 1.06)
    h, K = m.h, (0.085, 0.060, 0.038)  # otlučený klobouk s vysokým dýnkem a dlouhým modrým pérem
    kr = lambda f: 1 + 0.07 * sin(2 * f + 0.4) + 0.03 * sin(5 * f)
    R = [((0, 0.004, 1.722), 0.088, 0.106), ((0, 0, 1.718), 0.140, 0.156), ((0, 0, 1.722), 0.176, 0.192), ((0, 0, 1.728), 0.178, 0.194), ((0, 0, 1.736), 0.140, 0.156), ((0, 0.004, 1.746), 0.096, 0.112), ((0, 0.006, 1.800), 0.090, 0.104), ((0.004, 0.012, 1.862), 0.084, 0.094), ((0.008, 0.018, 1.884), 0.066, 0.074), ((0.008, 0.018, 1.878), 0.020, 0.024), ((0.008, 0.018, 1.876), 0.002, 0.002)]
    _jen(m, cloth(0, stare=1.0, tk=2.2), lambda: m.loft([(h(*o), a, b) for o, a, b in R], K, 1, 0.3, 36, tvar=kr, uhel=80))
    m.jako('koze').loft([(h(0, 0.004, z), a, b) for z, a, b in ((1.744, 0.100, 0.116), (1.747, 0.106, 0.122), (1.768, 0.101, 0.117), (1.771, 0.092, 0.108))], (0.10, 0.030, 0.020), 1, 0.3, 30)
    PE = [h(0.092, -0.01, 1.748), h(0.122, 0.020, 1.86), h(0.128, 0.075, 1.99), h(0.112, 0.160, 2.10), h(0.090, 0.255, 2.15)]
    m.mat(m._pamet('pero', lambda: cloth(0, stare=0.2, tk=1.0))).pramen(PE, [0.010, 0.030, 0.036, 0.028, 0.002], 0.22, 1, 1.0, V((1, 0, 0)), 8, 3.0, (0.025, 0.13, 0.42))
    m.jako()
    b, c = m.hul((0.17, 0.10, 0.052), -1, 1.42, 0.018)
    p = m.dl[1] + V((0.0, -0.075, 0.055))  # list s bílými lekníny pro Zlatěnku
    m.jako('latka').loft([(p + V((0, 0, z)), a, a * 0.85) for z, a in ((-0.020, 0.030), (-0.014, 0.110), (0.004, 0.150), (0.008, 0.148), (-0.004, 0.100), (-0.008, 0.010))], (0.045, 0.150, 0.040), 9, 0.4, 22)
    for i, (x, y) in enumerate(((0.0, -0.055), (0.062, 0.035), (-0.062, 0.030))):
        o = p + V((x, y, 0.012))
        for j in range(12):
            f, vn = j * 2 * pi / 6 + (0.5 if j > 5 else 0), j > 5
            d = V((cos(f), sin(f), 0))
            s_, v_ = (0.030, 0.050) if vn else (0.046, 0.026)
            w = V((-d.y, d.x, 0)) * 0.014
            m.deska([o + d * 0.004, o + d * s_ * 0.6 + w + V((0, 0, v_ * 0.6)), o + d * s_ + V((0, 0, v_)), o + d * s_ * 0.6 - w + V((0, 0, v_ * 0.6))], 0.003, (0.80, 0.79, 0.74), 9, (0, 0, 1), 0.3)
        m.koule(o + V((0, 0, 0.020)), (0.011, 0.011, 0.012), (0.80, 0.52, 0.06), 9, 0.4, 8)
    m.jako()
    return m


def boromir():
    m = Realny('boromir', 1.09, 1.05, 1.07, 1.02)
    C, S, VL = (0.075, 0.026, 0.020), (0.25, 0.25, 0.27), (0.100, 0.050, 0.024)
    m.blato, m.bez_prilby = 0.22, True
    m.trup(C, hladky, 0.3, troj=500), m.nohy((0.038, 0.030, 0.026), TMKOZE, 0.46, 1.05), m.ruce((0.24, 0.24, 0.26), TMKOZE, povrch=KROUZKY, a=0.65)
    m.hlava(PLET_, obo=VL, zornice=(0.10, 0.15, 0.13), stari=0.35, saze=0.40, strniste=0.8, vousy=VL), m.vlasy(VL, 1.44, 1.05, kudrna=1.0), m.vous(VL, 1.552, 1.0)
    m.roucho((0.24, 0.24, 0.26), 0.44, 1.02, 0.208, 0.155, 7, 0.008, 0.7, 600), m.roucho(C, 0.36, 1.02, 0.225, 0.162, 9, 0.022, 0.3, 1000)
    m.kyrys((0.060, 0.032, 0.022), 0.32, kuze(1), 1.05), m.natepnik(S), m.pas(KOZE, 1.0, 0.182, ZLATO, 0.075), m.ramena((0.070, 0.038, 0.024), 0.32, 0.96, 3)
    m.plast((0.045, 0.040, 0.036), 0.08, 0.40, odstup=0.20)
    od = len(m.T)  # kožešinový límec
    m.pelerina((0.060, 0.044, 0.032), 1.31, 1.06)
    m.chomace(od, 260, (0.085, 0.060, 0.042), 0.075, 0.011, (0, 0, -1), 0.5, 3, rozptyl=0.8)
    o = m.q(0.235, -0.055, 0.93)  # Velký roh Gondoru u pasu
    B = [(o + V((0.02 * sin(u * 3), -0.16 + 0.34 * u, 0.13 * (2 * u - 1) ** 2 - 0.03)), 0.010 + 0.036 * u ** 1.4) for u in (i / 10 for i in range(11))]
    m.jako('kost').tyc(B, (0.46, 0.38, 0.25), 0, 0.35, 14)
    m.jako()
    for u in (1, 5, 9):
        a, d = V(B[u][0]), (V(B[min(10, u + 1)][0]) - V(B[u - 1][0])).normalized()
        w = B[u][1]
        m.loft([(a + d * z, w * k_, w * k_) for z, k_ in ((-0.012, 0.98), (-0.010, 1.16), (0.010, 1.22), (0.012, 1.0))], STRIBRO, 0, OCEL, 14, d, uhel=40)
    m.mec(0.98, 0.032, (0.52, 0.53, 0.57), (0.45, 0.40, 0.28))
    p, u, v, nn, c = m.stit(KRUH, (0.070, 0.046, 0.030), (0.34, 0.34, 0.37), 0.07, 0.35, vel=1.05, znak_=lambda X, Z: slunce(X, Z, 8), polomer=0.17, zb=(0.42, 0.42, 0.45), pas_='hvezdy')
    m.koule(p + nn * 0.075, (0.055, 0.055, 0.055), (0.36, 0.36, 0.39), c, OCEL, 14)
    return m


def dain():
    m = Realny('dain', 1.36, 0.79, 1.36, 1.14, 'obe')
    P, V_, Z = (0.42, 0.225, 0.155), (0.230, 0.090, 0.040), (0.20, 0.17, 0.12)
    D = (0.29, 0.29, 0.31)
    m.blato = 0.10
    m.trup((0.05, 0.035, 0.03), hladky, 0.3, 1.0, 460, 1.12), m.nohy((0.045, 0.034, 0.028), TMKOZE, 0.44, 1.08), m.ruce(D, TMKOZE, povrch=KROUZKY, a=0.7)
    m.hlava(P, obo=(0.16, 0.10, 0.07), zornice=(0.07, 0.12, 0.13), stari=0.85, saze=0.35, nos=0.95, jizva=((0.030, -0.104, 1.715), (0.040, -0.096, 1.680), (0.046, -0.088, 1.640)))
    m.vlasy(V_, 1.36, 1.14, seda_=0.35), m.vous(V_, 0.98, 1.50, seda_=0.40)
    for n in (-1, 1):
        cop_vous(m, V_, n, x0=0.056, x1=0.090, z1=1.06, r=0.021)
    m.roucho(D, 0.34, 1.02, 0.226, 0.168, 6, 0.010, 0.72, 760), m.roucho((0.070, 0.016, 0.014), 0.42, 1.03, 0.236, 0.176, 10, 0.022, 0.25, 1000)
    m.kyrys(Z, KOV, hladky, 1.08, vzor=lambda P_, Q, kde=False: (lambda w: w if kde else (w, w, 0 * w))(znak(P_[:, 0] / 0.115, (P_[:, 2] - m.q(0, 0, 1.24).z) / 0.115) * (P_[:, 1] < 0) * (np.abs(P_[:, 0]) < 0.115) * (np.abs(P_[:, 2] - m.q(0, 0, 1.24).z) < 0.115)))
    m.pas(KOZE, 0.99, 0.204, ZLATO, 0.095), m.tasety(Z, KOV, 9, 1.0, 0.22, 0.196), m.natepnik(Z, KOV, 1.08), m.ramena(Z, KOV, 1.26, 5), m.holene(Z, KOV, 1.08), m.strevice(Z, spic=0.0, r=1.14)
    m.plast((0.075, 0.016, 0.014), 0.10, 0.40, odstup=0.20, zada=0.170, znak_=znak)
    prilba(m, Z, 0.02, 1.10, 1.712, nos=True, lem=ZLATO, hreben=0.012)
    r0 = m.h(0, 0, 1.768).z  # Durinova koruna kolem přilby: hranoly s kameny
    for i in range(9):
        f = 2 * pi * (i + 0.5) / 9 - pi / 2
        o, w = V((cos(f), sin(f), 0)), V((-sin(f), cos(f), 0))
        a = m.h(cos(f) * 0.104, 0.004 + sin(f) * 0.122, 1.742)
        L = 0.105 if i % 3 else 0.080
        m.deska([a - w * 0.022, a - w * 0.018 + V((0, 0, L * 0.7)), a + V((0, 0, L)), a + w * 0.018 + V((0, 0, L * 0.7)), a + w * 0.022], 0.010, ZLATO, 1, tuple(o), OCEL)
        m.koule(a + V((0, 0, L * 0.45)) + o * 0.008, (0.009, 0.009, 0.011), (0.35, 0.75, 1.0) if i % 2 else (1.0, 0.16, 0.06), 1, 1.0, 8)
    m.sekera(0.92, 1.28, barva=(0.42, 0.085, 0.060))  # Rudá sekera
    return m


LIDE = {
    'frodo': frodo, 'cirdan': cirdan, 'bombadil': bombadil, 'boromir': boromir, 'dain': dain,
    'skret0': lambda: skret(0), 'skret1': lambda: skret(1), 'skret2': lambda: skret(2),
    'uruk': uruk, 'uruk_kopi': lambda: uruk('uruk_kopi', True), 'trpaslik': trpaslik, 'trpaslik_tezky': lambda: trpaslik('trpaslik_tezky', True), 'gimli': lambda: trpaslik('gimli', gimli=True), 'havir': hornik, 'trpaslik_kuse': lambda: hornik('trpaslik_kuse', True),
    'elf_mec': elf, 'elf_luk': lambda: elf('elf_luk', True), 'legolas': lambda: elf('legolas', legolas=True), 'gondor': gondor, 'gondor_kopi': lambda: gondor('gondor_kopi', True), 'haradsky': haradsky,
    'ugluk': lambda: uruk('ugluk', velitel=True), 'angmar_led': lambda: nazgul('angmar_led', led=True), 'khamul': lambda: nazgul('khamul', vychod=True),
    'nazgul': nazgul, 'angmar': lambda: nazgul('angmar', True), 'duch': duch, 'usta': usta, 'gandalf': carodej, 'saruman': lambda: carodej('saruman'), 'gandalf_bily': lambda: carodej('gandalf_bily'), 'glorfindel': glorfindel, 'aragorn': aragorn, 'sauron': sauron,
}


if __name__ == '__main__':
    arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    sys.modules['postavy'] = sys.modules['__main__']
    import zver
    zver.Model, zver.Clovek = RealneZvire, Realny  # zvířata stejnou dílnou
    for j in ('uruk', 'nazgul', 'haradsky'):
        setattr(zver, j, globals()[j])
    VSE = {**LIDE, **zver.VSE}
    if '--tex' in arg:
        realne.TEXTURA = {j: int(arg[arg.index('--tex') + 1]) for j in VSE}
        realne.Auto.__init__.__globals__['TEXTURA'] = realne.TEXTURA
    for j in [a for a in arg if a in VSE] or list(VSE):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        random.seed(3)
        m = VSE[j]()
        m.uloz()
        if '--foto' in arg:
            kam = arg[arg.index('--foto') + 1]
            v = max(p.z for p in m.P)
            s = max(v * 1.12, 1.15 * max(max(abs(p.x), abs(p.y)) for p in m.P) * 1.3)
            lid = isinstance(m, Realny)
            hl_ = (m.h(0, 0, 1.67).z, 0.46) if lid else (m.klouby[1][2] * 1.05, s * 0.45)
            m.vyfot(f'{kam}/p_{j}.png', [(0.45, 0.10, v * 0.48, s), (2.7, 0.10, v * 0.48, s), (0.35, 0.03, *hl_)], w=560, h=720, vzorku=8)
