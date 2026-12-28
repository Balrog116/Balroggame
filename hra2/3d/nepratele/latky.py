"""Hra 2 – z čeho jsou postavy: kůže lidí, skřetů a oblud, srst, šupiny, krunýř, kůra, kost, látka… pro malované textury (platno.py).

Barvu berou z bodů modelu (Q, sloupce 3–5), takže stejný materiál slouží víc postavám. Všechno je v metrech klidové postavy.
"""
from platno import *

BV = lambda Q: Q[:, 3:6]
NUL = lambda P: np.zeros(len(P), np.float32)


def ryhy(P, f, s=0.10, o=0.0):
    """Úzké čáry tam, kde šum prochází nulou: žíly, praskliny, vrásky (0–1)."""
    return np.exp(-(sum_(P, f, o) / s) ** 2)


def vor3(P, f, seed=0):
    """Prostorové buňky: vzdálenost k nejbližšímu a druhému středu, číslo buňky 0–1, směr od středu (v buňkách)."""
    f = np.asarray(f, np.float32)
    F1, F2, C_, S = NUL(P) + 9, NUL(P) + 9, NUL(P), np.zeros((len(P), 3), np.float32)
    for od in range(0, len(P), 250000):
        q = P[od:od + 250000] * f + 31.7
        z = np.floor(q).astype(np.int32)
        f1, f2, c_, s_ = np.full(len(q), 9.0, np.float32), np.full(len(q), 9.0, np.float32), np.zeros(len(q), np.float32), np.zeros((len(q), 3), np.float32)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    b = z + (dx, dy, dz)
                    i, j, k = (b[:, 0] + seed) & 63, b[:, 1] & 63, b[:, 2] & 63
                    st = np.column_stack([MRIZ[i, j, k], MRIZ[j, k, i], MRIZ[k, i, j]]) * 0.42 + 0.5 + b
                    v = q - st
                    d = np.sqrt((v * v).sum(1))
                    m = d < f1
                    f2 = np.where(m, f1, np.minimum(f2, d))
                    c_ = np.where(m, MRIZ[k, j, i] * 0.5 + 0.5, c_)
                    s_[m] = v[m]
                    f1 = np.minimum(f1, d)
        q = slice(od, od + len(q))
        F1[q], F2[q], C_[q], S[q] = f1, f2, c_, s_
    return F1, F2, C_, S


def kuze_lid(cer=0.35, hust=1.3):
    """Lidská kůže na rukou a těle: póry, klouby, žilky."""
    def v(P, N, Q):
        return 0.00045 * (bunky(P, N, 0.10, 1500, 3) - 0.7) + 0.0009 * fbm(P, 30, 3) - 0.0010 * ryhy(P, (30, 30, 120), 0.09, 3)

    def c(P, N, Q, h, e, sp, st):
        n, j = fbm(P, 18, 4, 2), fbm(P, 80, 3, 6)
        b = BV(Q) * (1 + 0.20 * n + 0.10 * j)[:, None]
        b = nmix(b, BV(Q) * A((1.15, 0.55, 0.50)), cer * clip(0.4 + n + 0.5 * e, 0, 1))
        b = nmix(b, BV(Q) * A((0.60, 0.62, 0.75)), 0.45 * ryhy(P, 26, 0.06, 9) * nhl(0, 0.5, n + 0.3))
        b = nmix(b, A((0.045, 0.032, 0.024)), 0.45 * nhl(0.1, 0.7, fbm(P, 12, 4, 21) + 0.6 * (1 - st)))
        return b * (1 - 0.35 * sp)[:, None], 0.55 + 0.1 * j, 0 * n, 0 * n
    return Mat(v, c, hust)


def kuze_zla(vra=1.0, bradavice=1.0, jizvy=1.0, lesk=0.44, hust=1.3, f=1.0, bricho=0.0):
    """Kůže skřetů, trollů a stvůr: hluboké vrásky, bradavice, žíly, staré jizvy, špína v záhybech."""
    def v(P, N, Q):
        q = P * f
        w = q + 0.012 * np.column_stack([sum_(q, 14, 1), sum_(q, 14, 5), sum_(q, 14, 9)])
        h = 0.0005 * (bunky(P, N, 0.13 / f, 900, 3) - 0.6) + 0.0016 * fbm(q, 22, 3)
        h = h - vra * (0.0034 * ryhy(w, (8, 8, 34), 0.10) + 0.0017 * ryhy(w, (24, 24, 70), 0.12, 6) + 0.0012 * ryhy(w, (50, 50, 30), 0.13, 2))
        F1, _, c_, _ = vor3(q, 42, 3)
        h = h + bradavice * 0.0034 * nhl(0.30, 0.02, F1) * (c_ > 0.70) * nhl(-0.1, 0.4, sum_(q, 7, 12))
        s_ = sum_(q, (9, 9, 5), 17)
        return (h - jizvy * 0.0022 * np.exp(-(s_ / 0.016) ** 2) * nhl(0.15, 0.4, sum_(q, 5, 8))) / f

    def c(P, N, Q, h, e, sp, st):
        q = P * f
        n, m, j = fbm(q, 6, 4, 2), fbm(q, 24, 4, 6), fbm(q, 90, 2, 3)
        B = BV(Q)
        b = nmix(B * 0.50, B * 1.65, clip(0.5 + 0.55 * n + 0.45 * m, 0, 1))
        sed = b.mean(1)[:, None]
        b = nmix(b, sed * A((1.55, 0.72, 0.58)), 0.55 * nhl(0.05, 0.55, fbm(q, 11, 3, 14)))  # podlitiny
        b = nmix(b, sed * A((1.05, 1.15, 0.60)) * 1.35, 0.45 * nhl(0.15, 0.6, fbm(q, 8, 3, 27)))
        b = nmix(b, sed * A((0.55, 0.60, 0.85)), 0.60 * ryhy(q, 16, 0.055, 9) * nhl(-0.2, 0.4, n))  # žíly
        b = nmix(b, sed * A((2.0, 1.25, 1.10)), jizvy * 0.8 * np.exp(-(sum_(q, (9, 9, 5), 17) / 0.030) ** 2) * nhl(0.15, 0.4, sum_(q, 5, 8)))
        hh = clip((h * f + 0.0030) / 0.0042, 0, 1)
        b = b * (0.36 + 0.86 * hh)[:, None]
        spi = nhl(0.0, 0.75, fbm(q, 9, 4, 21) + 0.9 * (0.75 - st) + 0.6 * (0.4 - hh))
        b = nmix(b, A((0.020, 0.015, 0.011)), 0.62 * spi)
        b = nmix(b, b * 1.5 + 0.006, 0.6 * e)
        return b * (1 - 0.45 * sp)[:, None], clip(lesk + 0.12 * m + 0.25 * spi - 0.08 * hh, 0.2, 1), 0 * n, 0 * n
    return Mat(v, c, hust)


def slon_():
    """Olifant: suchá kůže rozpraskaná do políček, hluboké příčné faldy, bláto."""
    def poz(P):
        w = P + 0.02 * np.column_stack([sum_(P, 7, 1), sum_(P, 7, 5), sum_(P, 7, 9)])
        F1, F2, c_, _ = vor3(w, (17, 17, 22), 5)
        G1, G2, _, _ = vor3(w, (44, 44, 52), 9)
        return 1 - np.exp(-((F2 - F1) / 0.16) ** 1.3), 1 - np.exp(-((G2 - G1) / 0.22) ** 1.3), c_, ryhy(w, (3, 3, 15), 0.10)

    def v(P, N, Q):
        a, b, _, r = poz(P)
        return 0.0085 * (a - 1) + 0.0040 * (b - 1) - 0.012 * r + 0.004 * fbm(P, 9, 3)

    def c(P, N, Q, h, e, sp, st):
        a, b, i, r = poz(P)
        n, m = fbm(P, 2.6, 4, 2), fbm(P, 20, 3, 5)
        k = BV(Q) * (0.72 + 0.35 * i + 0.45 * n + 0.2 * m)[:, None]
        k = nmix(k, k * A((1.15, 0.92, 0.80)), nhl(0, 0.6, fbm(P, 3, 3, 7)))
        k = k * (0.28 + 0.40 * a + 0.32 * b)[:, None] * (1 - 0.55 * r)[:, None]
        k = nmix(k, A((0.105, 0.075, 0.048)), 0.75 * nhl(0.9, 0.15, P[:, 2] + 0.35 * n) * (0.4 + 0.6 * nhl(-0.2, 0.4, m)))
        k = nmix(k, A((0.16, 0.125, 0.09)), 0.4 * nhl(0.2, 0.9, N[:, 2]) * nhl(-0.1, 0.5, n))  # prach na hřbetě
        return k * (1 - 0.5 * sp)[:, None], 0.80 + 0.1 * m, 0 * n, 0 * n
    return Mat(v, c)


def srst_m(sm=(1, 0.30, 0.55), f=1.0, hust=1.0):
    """Hustá srst: jemné chlupy podél směru (menší číslo = směr růstu), chomáče, mastné a zablácené konce."""
    sm = A(sm, np.float32) * f

    def ch(P):
        w = P + 0.010 * np.column_stack([sum_(P, 20, 1), sum_(P, 20, 5), sum_(P, 20, 9)])
        return sum_(w, 150 * sm, 1), sum_(w, 70 * sm, 4), sum_(w, 27 * sm, 7)

    def v(P, N, Q):
        a, b, c_ = ch(P)
        return 0.0011 * a + 0.0030 * b + 0.0060 * c_

    def c(P, N, Q, h, e, sp, st):
        a, b, c_ = ch(P)
        t = clip(0.45 + 0.35 * a + 0.55 * b + 0.45 * c_, 0, 1.2)
        n = fbm(P, 4, 3, 3)
        k = BV(Q) * (0.18 + 1.45 * t)[:, None]
        k = nmix(k, BV(Q).mean(1)[:, None] * A((1.75, 1.60, 1.45)), 0.40 * nhl(0.75, 1.15, t + 0.2 * n))
        k = nmix(k, A((0.040, 0.029, 0.019)), 0.65 * nhl(0.35, 0.05, P[:, 2] + 0.12 * n))
        k = k * (1 + 0.35 * n)[:, None]
        return k * (1 - 0.55 * sp)[:, None], 0.62 + 0.15 * (1 - t), 0 * n, 0 * n
    return Mat(v, c, hust)


def supiny_m(vel=30, tok=(0, 1, -0.25), lesk=0.40, f=(1, 0.75, 1), hust=1.0, zar=0.0):
    """Dračí šupiny přes sebe: každá má svůj odstín, hřebínek a odřenou hranu; tok = kam míří konce."""
    tok = A(tok, np.float32)
    tok = tok / np.linalg.norm(tok)

    def v(P, N, Q):
        F1, F2, i, S = vor3(P, A(f) * vel, 2)
        G1, G2, _, _ = vor3(P, A(f) * vel * 2.7, 7)
        s = 1 - np.exp(-((F2 - F1) / 0.17) ** 1.5)
        return (0.18 * s + 0.12 * clip(S @ tok + 0.3, -0.3, 0.9) * s - 0.03 * (1 - nhl(0.0, 0.25, G2 - G1)) + 0.03 * sum_(P, vel * 5)) / vel

    def c(P, N, Q, h, e, sp, st):
        F1, F2, i, S = vor3(P, A(f) * vel, 2)
        s = 1 - np.exp(-((F2 - F1) / 0.17) ** 1.5)
        n, m = fbm(P, 3.5, 4, 3), fbm(P, 40, 3, 5)
        B = BV(Q)
        k = B * (0.55 + 0.85 * i + 0.35 * n)[:, None]
        k = nmix(k, B * A((1.7, 1.35, 1.0)) + 0.012, 0.55 * nhl(0.25, 0.65, S @ tok) * s)  # odřené konce
        k = k * (0.16 + 0.84 * s)[:, None] * (1 + 0.25 * m)[:, None]
        k = nmix(k, A((0.018, 0.012, 0.010)), 0.45 * nhl(0.1, 0.7, fbm(P, 8, 4, 9) + 0.6 * (0.7 - st)))
        sv = NUL(P)
        if zar:  # žár prosvítá spárami na břiše
            q = zar_kde(P) * (1 - s) * nhl(-0.1, 0.3, n + 0.15)
            sv = nhl(0.55, 0.75, q)
            k = nmix(k, A((1.0, 0.30, 0.04)), sv)
        return k * (1 - 0.5 * sp * (1 - sv))[:, None], clip(lesk + 0.35 * (1 - s) + 0.10 * m, 0.15, 1), 0 * n + 0.10 * s, sv
    zar_kde = zar if callable(zar) else None
    return Mat(v, c, hust)


def chitin(chlup=1.0, lesk=0.30, kresba=None, f=1.0, hust=1.0):
    """Pavoučí krunýř: tmavý, lesklý, s dolíčky a řídkými štětinami; kresba(P) → světlá místa 0–1."""
    def v(P, N, Q):
        q = P * f
        F1, _, i, _ = vor3(q, 75, 3)
        return (0.0010 * fbm(q, 18, 3) - 0.0011 * nhl(0.34, 0.10, F1) * (i > 0.45) + chlup * 0.0009 * sum_(q, (260, 90, 160), 5) - 0.0022 * ryhy(q, (10, 10, 22), 0.07, 4)) / f

    def c(P, N, Q, h, e, sp, st):
        q = P * f
        n, m = fbm(q, 5, 4, 3), fbm(q, 30, 3, 7)
        ch = sum_(q, (260, 90, 160), 5)
        k = BV(Q) * (0.70 + 0.55 * n + 0.35 * m + 0.35 * chlup * ch)[:, None]
        if kresba:
            w = kresba(P) * nhl(-0.5, 0.2, m + 0.4 * ch)
            k = nmix(k, BV(Q) * A((3.6, 3.0, 2.3)) + A((0.030, 0.022, 0.014)), 0.75 * w)
        k = nmix(k, BV(Q) * A((1.9, 0.9, 0.6)) + A((0.005, 0.0015, 0.0005)), 0.40 * nhl(0.1, 0.6, fbm(q, 9, 3, 15)))
        k = nmix(k, A((0.010, 0.008, 0.008)), 0.55 * nhl(0.0, 0.7, fbm(q, 8, 4, 9) + 0.7 * (0.7 - st)))
        k = nmix(k, k * 1.9 + 0.012, 0.6 * e)
        return k * (1 - 0.5 * sp)[:, None], clip(lesk + 0.22 * m + 0.20 * chlup * nhl(-0.3, 0.6, n), 0.14, 1), 0 * n, 0 * n
    return Mat(v, c, hust)


def kura_m(mech=(0.050, 0.075, 0.022), kolik=0.5, f=1.0, hust=1.0, popel=0.0):
    """Stará kůra: hluboké svislé brázdy, příčné praskliny, lišejník a mech."""
    def poz(P):
        q = P * f
        w = q + 0.05 * np.column_stack([sum_(q, 6, 1), sum_(q, 6, 5), 0 * q[:, 0]])
        a = np.abs(sum_(w, (17, 17, 3.6), 2))
        b = np.abs(sum_(w, (42, 42, 9), 6))
        t = ryhy(w, (9, 9, 34), 0.055, 3)
        return nhl(0.0, 0.30, a), nhl(0.0, 0.34, b), t

    def v(P, N, Q):
        a, b, t = poz(P)
        return (0.013 * (a - 1) + 0.0055 * (b - 1) - 0.0045 * t * a + 0.0015 * fbm(P * f, 60, 3)) / f

    def c(P, N, Q, h, e, sp, st):
        a, b, t = poz(P)
        n, m, j = fbm(P * f, 4, 4, 2), fbm(P * f, 26, 4, 5), fbm(P * f, 110, 2, 8)
        B = BV(Q)
        k = nmix(B * 0.55, B * 1.7, clip(0.35 + 0.35 * a * b + 0.5 * m, 0, 1)) * (0.14 + 0.86 * a * (0.5 + 0.5 * b))[:, None]
        k = nmix(k, B.mean(1)[:, None] * A((1.8, 1.85, 1.7)), 0.40 * nhl(0.45, 0.9, m + 0.3 * a) + 0.35 * popel)
        l_ = nhl(0.30, 0.55, fbm(P * f, 9, 4, 31)) * a
        k = nmix(k, A((0.21, 0.23, 0.16)) * (1 + 0.4 * j)[:, None], 0.55 * l_ * (1 - popel))  # lišejník
        g = nhl(0.35 - kolik, 0.75 - kolik, fbm(P * f, 5, 4, 17) + 0.35 * N[:, 2] + 0.2 * (1 - a)) * (1 - 0.4 * nhl(0.2, 0.0, st))
        k = nmix(k, A(mech) * (0.8 + 0.9 * clip(0.5 + j + 0.5 * m, 0, 1))[:, None], 0.85 * g)
        return k * (1 - 0.5 * sp)[:, None], 0.82 + 0.12 * j, 0 * n, 0 * n
    return Mat(v, c, hust)


def kost_(lesk=0.38, hust=1.0):
    """Zuby, kly, rohy a drápy: podélné rýhy, žlutohnědá špína u kořene, odřené špičky."""
    def v(P, N, Q):
        return 0.0006 * fbm(P, (120, 120, 60), 3) - 0.0007 * ryhy(P, (70, 70, 45), 0.10, 4)

    def c(P, N, Q, h, e, sp, st):
        n, m = fbm(P, 30, 3, 4), fbm(P, (140, 140, 70), 3, 7)
        k = BV(Q) * (1 + 0.30 * n + 0.25 * m)[:, None]
        k = nmix(k, BV(Q) * A((0.42, 0.28, 0.16)), 0.75 * nhl(0.95, 0.35, st + 0.25 * n))
        k = nmix(k, A((0.030, 0.018, 0.010)), 0.6 * ryhy(P, (70, 70, 45), 0.07, 4))
        k = nmix(k, k * 1.35 + 0.02, 0.6 * e)
        return k, clip(lesk + 0.2 * n, 0.2, 1), 0 * n, 0 * n
    return Mat(v, c, hust)


def maso_():
    """Dásně, jazyk a vnitřek tlamy: vlhké."""
    return Mat(lambda P, N, Q: 0.0010 * fbm(P, 60, 3), lambda P, N, Q, h, e, sp, st: (BV(Q) * (0.7 + 0.8 * clip(0.5 + fbm(P, 45, 3, 3), 0, 1))[:, None] * (0.35 + 0.65 * st)[:, None], 0 * h + 0.24, 0 * h, 0 * h))


def cloth(blato=0.0, vzor=None, nit=(0.45, 0.27, 0.075), stare=0.5, drs=0.86, tk=1.0, hust=1.0, jas=1.0):
    """Látka: nitě křížem, ohmataná místa, skvrny, bláto do výšky blato (m); vzor(P, Q) → výšivka 0–1."""
    def v(P, N, Q):
        h = tk * (0.00045 * (sum_(P, (330, 330, 70), 1) + sum_(P, (70, 70, 330), 4)) + 0.0011 * fbm(P, 28, 3))
        return h + 0.0015 * vzor(P, Q) if vzor else h

    def c(P, N, Q, h, e, sp, st):
        n, m = fbm(P, 5, 4, 3), fbm(P, 45, 3, 6)
        t = 0.5 * (sum_(P, (330, 330, 70), 1) + sum_(P, (70, 70, 330), 4))
        B = BV(Q) * jas
        k = B * (0.92 + 0.42 * n + 0.18 * m + 0.35 * t)[:, None]
        k = nmix(k, B * 1.55 + 0.010 * min(1.0, float(B.mean()) / 0.03), stare * 0.55 * nhl(0.05, 0.6, fbm(P, 11, 4, 12) + 0.5 * (st - 0.7)) * (1 - clip(sp, 0, 1)))  # vybledlé hřbety záhybů
        k = nmix(k, B * 0.35, stare * 0.7 * nhl(0.25, 0.7, fbm(P, 7, 4, 19)))
        d, kv = drs + 0.08 * m, 0 * n
        if vzor:
            w = nhl(0.25, 0.6, vzor(P, Q))
            k, d, kv = nmix(k, A(nit) * (0.85 + 0.4 * sum_(P, 260))[:, None], w), d + (0.42 - d) * w, 0.70 * w
        if blato:
            w = nhl(blato, blato * 0.15, P[:, 2] + 0.35 * blato * n)
            k, d, kv = nmix(k, A((0.050, 0.036, 0.023)) * (1 + 0.4 * m)[:, None], 0.75 * w), d + 0.08 * w, kv * (1 - 0.6 * w)
        return k * (1 - 0.72 * clip(sp, 0, 1))[:, None], clip(d, 0.2, 1), kv, 0 * n
    return Mat(v, c, hust)


def koze_m(sila=1.0, drs=0.55, cvoky=None, hust=1.0):
    """Vydělaná kůže: zrno, ohyby, odřené hrany; cvoky(P, Q) → výška 0–1 (kov)."""
    K = koze((1, 1, 1), sila, drs)

    def v(P, N, Q):
        h = K.vyska(P, N, Q)
        return h + 0.0022 * cvoky(P, Q) if cvoky else h

    def c(P, N, Q, h, e, sp, st):
        n = fbm(P, 9, 3, 2)
        b = BV(Q)
        k = nmix(b * 0.50, b * 1.55, clip(0.5 + 0.6 * n + 140 * (h - h.mean()), 0, 1))
        k = nmix(k, b * 2.8 + 0.025, 0.7 * e)
        k = nmix(k, b * 0.25, 0.7 * nhl(0.15, 0.7, fbm(P, 12, 4, 8) + 0.8 * (0.7 - st)))
        d, kv = drs + 0.12 * n, 0 * n
        if cvoky:
            w = nhl(0.15, 0.4, cvoky(P, Q))
            k, d, kv = nmix(k, A((0.30, 0.29, 0.27)), w), d + (0.36 - d) * w, 0.9 * w
        return k * (1 - 0.6 * sp)[:, None], d, kv, 0 * n
    return Mat(v, c, hust)


def drevo_m(suk=1.0):
    def v(P, N, Q):
        return 0.0014 * fbm(P, (95, 95, 14), 3) - 0.0012 * ryhy(P, (60, 60, 7), 0.10, 5)

    def c(P, N, Q, h, e, sp, st):
        n, m = fbm(P, (110, 110, 12), 3, 2), fbm(P, 10, 3, 6)
        k = nmix(BV(Q) * 0.45, BV(Q) * 1.7, clip(0.5 + 0.6 * n + 0.3 * m, 0, 1)) * (1 - 0.6 * ryhy(P, (60, 60, 7), 0.07, 5))[:, None]
        k = nmix(k, BV(Q) * 2.2 + 0.02, 0.6 * e)
        return k * (1 - 0.5 * sp)[:, None], 0.60 + 0.12 * n, 0 * n, 0 * n
    return Mat(v, c)


def blana_m(tok=None, zily=1.0, hust=0.8):
    """Blána křídel: žíly, vrásky, prosvítající tenčí místa, staré trhliny."""
    def v(P, N, Q):
        w = P + 0.05 * np.column_stack([sum_(P, 4, 1), sum_(P, 4, 5), sum_(P, 4, 9)])
        return zily * (0.0040 * ryhy(w, (5, 5, 5), 0.035, 2) + 0.0022 * ryhy(w, 12, 0.045, 7)) + 0.0020 * fbm(P, 18, 3) - 0.0022 * ryhy(w, (14, 40, 14), 0.08, 11)

    def c(P, N, Q, h, e, sp, st):
        w = P + 0.05 * np.column_stack([sum_(P, 4, 1), sum_(P, 4, 5), sum_(P, 4, 9)])
        n, m = fbm(P, 3, 4, 3), fbm(P, 26, 3, 6)
        z = np.maximum(ryhy(w, (5, 5, 5), 0.045, 2), 0.7 * ryhy(w, 12, 0.055, 7))
        B = BV(Q)
        k = B * (0.85 + 0.65 * n + 0.30 * m)[:, None]
        k = nmix(k, B * A((1.9, 1.25, 1.0)) + 0.008, 0.45 * nhl(0.0, 0.6, fbm(P, 5, 3, 13)))
        k = nmix(k, B * A((0.40, 0.22, 0.20)), 0.75 * zily * z)
        k = nmix(k, A((0.012, 0.009, 0.008)), 0.55 * nhl(0.25, 0.7, fbm(P, 9, 4, 22)))
        return k * (1 - 0.4 * sp)[:, None], 0.50 + 0.15 * m, 0 * n, 0 * n
    return Mat(v, c, hust)


def drat_m(sour, r=0.0105):
    """Drátěná košile v barvě bodů."""
    def v(P, N, Q):
        s, t = sour(P, Q)
        return 0.44 * r * krouzky(s, t, r)

    def c(P, N, Q, h, e, sp, st):
        w, n = clip(h / (0.38 * r), 0, 1), fbm(P, 6, 3, 2)
        k = nmix(A((0.009, 0.008, 0.008)), BV(Q) * (1 + 0.30 * n)[:, None], nhl(0.05, 0.6, w))
        k = nmix(k, A((0.070, 0.034, 0.017)), 0.35 * nhl(0.1, 0.7, n + 0.6 * (0.8 - st)))
        return k * (1 - 0.55 * sp)[:, None], 0.36 + 0.4 * (1 - w), nhl(0.1, 0.5, w), 0 * n
    return Mat(v, c)


def zar_m():
    return Mat(lambda P, N, Q: 0 * P[:, 0], lambda P, N, Q, h, e, sp, st: (BV(Q) * (0.75 + 0.25 * clip(1 - e, 0, 1))[:, None], 0 * h + 0.2, 0 * h, 0 * h + 1))


def tma_():
    return Mat(lambda P, N, Q: 0 * P[:, 0], lambda P, N, Q, h, e, sp, st: (np.zeros((len(P), 3), np.float32) + 0.0004, 0 * h + 1, 0 * h, 0 * h))


# ---------------------------------------------------------------- vzory na kov a látku (s, t v metrech → 0–1)
def uponky(s, t, sir):
    """Elfí ornament: vlnící se stonek s lístky."""
    dl = sir * 2.6
    f = s / dl
    y = t / sir
    h = nhl(0.085, 0.045, np.abs(y - 0.20 * np.sin(2 * np.pi * f)) / np.sqrt(1 + (0.20 * 2 * np.pi * np.cos(2 * np.pi * f) / 2.6) ** 2))
    for fa, zn in ((0.02, 1), (0.27, 1), (0.52, -1), (0.77, -1)):
        x = ((f - fa + 0.5) % 1 - 0.5) * 2.6
        yy = (y - 0.20 * np.sin(2 * np.pi * fa)) * zn * (-1 if fa in (0.27, 0.77) else 1)
        a, b = x * 0.80 + yy * 0.60, -x * 0.60 + yy * 0.80
        q = np.hypot((a - 0.20) / 0.24, b / (0.085 + 0.02 * np.cos(a * 9)))
        h = np.maximum(h, nhl(1.0, 0.72, q) * (1 - 0.55 * nhl(0.022, 0.008, np.abs(b))))
    return np.maximum(h, nhl(0.050, 0.030, np.abs(np.abs(y) - 0.46)))


def hvezdy(s, t, sir):
    """Gondor: osmicípé hvězdy mezi dvěma linkami."""
    x, y = ((s / (sir * 1.15)) % 1 - 0.5) * 1.15, t / sir
    r, a = np.hypot(x, y), np.arctan2(x, y)
    h = nhl(1.0, 0.75, r / (0.10 + 0.20 * np.abs(np.cos(a * 2)) ** 6 + 0.09 * np.abs(np.sin(a * 2)) ** 8))
    return np.maximum(h, nhl(0.050, 0.030, np.abs(np.abs(y) - 0.44)))


def zuby_(s, t, sir):
    """Zlá říše: řada trnů."""
    x, y = np.abs((s / (sir * 0.55)) % 1 - 0.5) * 2, t / sir + 0.5
    return np.maximum(nhl(0.10, -0.02, y - 0.95 * (1 - x) ** 1.5) * (y > 0.05), nhl(0.10, 0.07, y))


DRUHY_PASU = {'uponky': uponky, 'hvezdy': hvezdy, 'zuby': zuby_, 'pletenec': lambda s, t, w: pletenec(s, t, w * 0.92), 'hranoly': hranoly}


def pas_v(sour, L, r_runy=0.62):
    """Jako pasy() v platno.py, navíc uponky, hvezdy, zuby. L = [(t střed, šířka, druh, zlacení)…]."""
    stare = [x for x in L if x[2] not in ('uponky', 'hvezdy', 'zuby')]
    nove = [x for x in L if x[2] in ('uponky', 'hvezdy', 'zuby')]
    Z = pasy(sour, stare, r_runy) if stare else None

    def fn(P, Q, kde=False):
        m = Z(P, Q, True) if Z and kde else NUL(P)
        h, z, sv = Z(P, Q) if Z and not kde else (NUL(P), NUL(P), NUL(P))
        s, t = sour(P, Q)
        for t0, sir, druh, zl in nove:
            y = t - t0
            q = np.abs(y) < sir / 2
            if q.any():
                w = DRUHY_PASU[druh](s[q], y[q], sir)
                m[q], h[q], z[q] = 1, w, zl * (w > 0.12)
        return m if kde else (h, z, sv)
    return fn


def strom(X, Z):
    """Bílý strom Gondoru se sedmi hvězdami. X, Z v násobcích poloměru."""
    U = [(0, -0.72, 0, 0.10)]
    for n in (-1, 1):
        U += [(0, -0.30, n * 0.24, 0.02), (n * 0.24, 0.02, n * 0.50, 0.12), (n * 0.24, 0.02, n * 0.30, 0.36), (0, -0.08, n * 0.18, 0.28), (n * 0.18, 0.28, n * 0.12, 0.52), (n * 0.18, 0.28, n * 0.36, 0.54), (n * 0.50, 0.12, n * 0.60, 0.30), (n * 0.30, 0.10, n * 0.46, 0.30), (0, 0.10, n * 0.05, 0.60),
              (0, -0.68, n * 0.20, -0.82), (0, -0.70, n * 0.09, -0.86)]
    d = usecky(X, Z, U)
    h = nhl(0.050, 0.024, d + 0.012 * nhl(-0.4, 0.5, Z))
    for x, y in ((0.58, 0.32), (0.45, 0.33), (0.36, 0.57), (0.29, 0.40), (0.12, 0.56), (0.05, 0.63), (0.51, 0.14), (0.20, 0.42), (0.40, 0.20)):
        for n in (-1, 1):
            h = np.maximum(h, nhl(1.0, 0.7, np.hypot((X - n * x) / 0.050, (Z - y) / 0.065)))
    for i in range(7):
        f = np.pi * (0.06 + 0.88 * i / 6)
        x, z = X - np.cos(f) * 0.80, Z - 0.12 - np.sin(f) * 0.80
        r, a = np.hypot(x, z), np.arctan2(x, z)
        h = np.maximum(h, nhl(1.0, 0.75, r / (0.032 + 0.055 * np.abs(np.cos(a * 2)) ** 4)))
    return h


def slunce(X, Z, n=12):
    """Zlatý květ / slunce: střed a okvětní lístky."""
    r, a = np.hypot(X, Z), np.arctan2(X, Z)
    p = np.abs(((a / (2 * np.pi) * n) % 1) - 0.5) * 2
    h = nhl(1.0, 0.8, r / 0.22)
    l_ = nhl(0.05, -0.05, np.abs(r - 0.56) / 0.36 + p ** 1.6 - 0.95) * (1 - 0.5 * nhl(0.12, 0.03, p) * (r > 0.3))
    p2 = np.abs(((a / (2 * np.pi) * n + 0.5) % 1) - 0.5) * 2
    return np.maximum(np.maximum(h, l_ * (r > 0.24)), nhl(0.06, -0.04, np.abs(r - 0.74) / 0.24 + p2 ** 1.2 - 0.7) * (r > 0.5))


def ruka_(X, Z):
    """Bílá ruka: dlaň a pět prstů."""
    d = np.hypot(X / 0.27, (Z + 0.30) / 0.30)
    h = nhl(1.05, 0.92, d)
    P_ = usecky(X, Z, [(-0.20, -0.10, -0.33, 0.45), (-0.07, -0.05, -0.11, 0.68), (0.07, -0.05, 0.12, 0.66), (0.20, -0.10, 0.33, 0.42), (-0.20, -0.38, -0.52, -0.05)])
    return np.maximum(h, nhl(0.095, 0.070, P_))


def oko_(X, Z):
    """Sauronovo oko."""
    v = np.abs(Z) / (0.46 * np.clip(1 - np.abs(X) ** 1.7, 0.001, 1))
    h = nhl(0.10, 0.04, np.abs(v - 0.95)) * (np.abs(X) < 0.97)
    return np.maximum(h, np.maximum(nhl(1.0, 0.75, np.hypot(X / 0.07, Z / 0.36)), nhl(0.10, 0.05, np.abs(np.hypot(X, Z) - 0.33) / 0.6) * (v < 0.95)))


def had_(X, Z):
    """Harad: svinutý had."""
    r, a = np.hypot(X, Z), np.arctan2(Z, X) / (2 * np.pi)
    q = np.abs(((r - 0.16) / 0.21 - a + 0.5) % 1 - 0.5) * 0.21
    return nhl(0.062, 0.042, q) * (r > 0.12) * (r < 0.86) * (0.65 + 0.35 * np.cos(np.arctan2(Z, X) * 22 + r * 20))
