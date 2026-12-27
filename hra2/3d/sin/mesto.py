"""Hra 2 – Moria, počáteční městečko (obchod, chalupy, teleporter, brána do síní) a troll.

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/sin/mesto.py
Uloží modely/mesto.json a modely/troll.json (stejný formát jako modely/sin.json, viz sin.py). Tvary a barvy bere ze sin.py.
"""
import importlib.util
import json
import math
from pathlib import Path

from mathutils import Vector as V

TADY = Path(__file__).resolve().parent
KOREN = TADY.parent.parent
sp = importlib.util.spec_from_file_location('sin_zaklad', TADY / 'sin.py')
z = importlib.util.module_from_spec(sp)
sp.loader.exec_module(z)
Sit, KAMEN, KAMEN2, KOST, ZELEZO, SATY, KOZE, OCEL, HRANA = z.Sit, z.KAMEN, z.KAMEN2, z.KOST, z.ZELEZO, z.SATY, z.KOZE, z.OCEL, z.HRANA
DREVO, PLACHTA, OKNO, TROLL, BRICHO = (0.10, 0.055, 0.030), (0.20, 0.030, 0.022), (1.0, 0.36, 0.06), (0.135, 0.150, 0.125), (0.20, 0.19, 0.15)


def kvadr(m, a, b, barva, cast=0, sviti=0):
    (x0, y0, z0), (x1, y1, z1) = a, b
    p = [V((x, y, q)) for q in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)):
        m.ploska(p[q[0]], p[q[1]], p[q[2]], barva, cast, sviti)
        m.ploska(p[q[0]], p[q[2]], p[q[3]], barva, cast, sviti)


def ctyr(m, a, b, c, d, barva, sviti=0):
    """Čtyřúhelník vidět z obou stran."""
    a, b, c, d = V(a), V(b), V(c), V(d)
    for t in ((a, b, c), (a, c, d), (a, c, b), (a, d, c)):
        m.ploska(*t, barva, 0, sviti)


def chalupa(sirka=4.2, hl=3.6, vys=2.7):
    m = Sit()
    x, y = sirka / 2, hl / 2
    kvadr(m, (-x, -y, 0), (x, y, vys), KAMEN)
    kvadr(m, (-x - 0.15, -y - 0.15, 0), (x + 0.15, y + 0.15, 0.4), KAMEN2)
    for s in (-1, 1):  # trámy v rozích a okna, ve kterých se svítí
        kvadr(m, (s * x - 0.16, -y - 0.12, 0.4), (s * x + 0.16, -y + 0.1, vys), DREVO)
        ctyr(m, (s * 1.25 - 0.33, -y - 0.03, 1.15), (s * 1.25 + 0.33, -y - 0.03, 1.15), (s * 1.25 + 0.33, -y - 0.03, 1.85), (s * 1.25 - 0.33, -y - 0.03, 1.85), OKNO, 1)
        kvadr(m, (s * 1.25 - 0.035, -y - 0.08, 1.15), (s * 1.25 + 0.035, -y - 0.02, 1.85), DREVO)
    kvadr(m, (-0.5, -y - 0.08, 0), (0.5, -y + 0.02, 1.9), DREVO)
    kvadr(m, (-0.7, -y - 0.14, 1.9), (0.7, -y + 0.02, 2.1), KAMEN2)
    hr, pr = vys + 2.1, 0.45  # strmá břidlicová střecha s rohy na hřebeni
    a = [(-x - pr, -y - pr, vys - 0.25), (x + pr, -y - pr, vys - 0.25), (x + pr, y + pr, vys - 0.25), (-x - pr, y + pr, vys - 0.25)]
    h0, h1 = (-x * 0.62, 0, hr), (x * 0.62, 0, hr)
    ctyr(m, a[0], a[1], h1, h0, SATY)
    ctyr(m, a[2], a[3], h0, h1, SATY)
    for p, q, r in ((a[1], a[2], h1), (a[3], a[0], h0)):
        m.ploska(V(p), V(q), V(r), SATY)
        m.ploska(V(p), V(r), V(q), SATY)
    for s in (-1, 1):
        m.kon((s * x * 0.6, 0, hr - 0.1), (s * (x * 0.6 + 0.75), 0, hr + 0.85), 0.11, 0.0, 5, KOST)
    kvadr(m, (x * 0.35, 0.5, vys + 0.6), (x * 0.35 + 0.6, 1.1, hr + 0.5), KAMEN2)
    return m


def stanek():
    """Obchod: pult čelem k -Y, plachta na kůlech, bedny a stojan se zbraněmi."""
    m = Sit()
    kvadr(m, (-1.9, -1.25, 0), (1.9, -0.65, 1.0), DREVO)
    kvadr(m, (-2.05, -1.4, 1.0), (2.05, -0.5, 1.13), KOZE)
    for sx in (-2.0, 2.0):
        for sy, v in ((-1.35, 2.9), (1.4, 3.7)):
            m.kon((sx, sy, 0), (sx, sy, v), 0.075, 0.06, 5, DREVO)
        kvadr(m, (sx - 0.05, -1.35, 0.9), (sx + 0.05, 1.4, 1.0), DREVO)
    n = 6  # pruhovaná plachta s cípy
    for i in range(n):
        x0, x1 = -2.35 + 4.7 * i / n, -2.35 + 4.7 * (i + 1) / n
        b = PLACHTA if i % 2 else SATY
        ctyr(m, (x0, -1.8, 2.72), (x1, -1.8, 2.72), (x1, 1.6, 3.78), (x0, 1.6, 3.78), b)
        for t in ((V((x0, -1.8, 2.72)), V((x1, -1.8, 2.72)), V(((x0 + x1) / 2, -1.84, 2.28))),):
            m.ploska(*t, b)
            m.ploska(t[0], t[2], t[1], b)
    for x, y, v in ((-1.35, 0.95, 0.75), (1.45, 1.0, 0.85), (1.3, 0.95, 0.0)):
        kvadr(m, (x - 0.38, y - 0.34, 0), (x + 0.38, y + 0.34, max(0.4, v)), DREVO)
    # na pultu: svitek, lebka a žhnoucí kámen; vedle opřené meče
    m.kon((-1.25, -0.95, 1.2), (-0.65, -0.9, 1.2), 0.075, 0.075, 6, KOST)
    m.loft([((0.95, -0.95, 1.13), 0.10, 0.12), ((0.95, -0.95, 1.27), 0.15, 0.17), ((0.95, -0.95, 1.42), 0.08, 0.10)], 6, KOST)
    m.loft([((0.15, -0.95, 1.13), 0.11, 0.11), ((0.15, -0.95, 1.26), 0.17, 0.17), ((0.15, -0.95, 1.46), 0.0, 0.0)], 5, (1.0, 0.20, 0.03), 0, 1, vrch=False)
    for x in (2.35, 2.65):
        m.deska([(x - 0.07, -0.8, 0.35), (x + 0.07, -0.8, 0.35), (x + 0.09, -0.6, 1.6), (x, -0.55, 2.0), (x - 0.09, -0.6, 1.6)], 0.02, OCEL, 0, (0, -1, 0.1))
        m.kon((x, -0.82, 0.08), (x, -0.8, 0.36), 0.03, 0.03, 4, KOZE)
    return m


def teleporter():
    """Kamenný kruh se žhnoucím průchodem, čelem k -Y."""
    m = Sit()
    r = lambda q, a: ((0, 0, q), a, a)
    m.loft([r(0, 2.5), r(0.16, 2.5), r(0.17, 2.15), r(0.34, 2.15)], 12, KAMEN2, dno=False)
    n, S, R = 18, V((0, 0, 2.75)), 2.15
    P = lambda a, d, y: S + V((math.sin(a) * d, y, math.cos(a) * d))
    for i in range(n):  # kvádry kruhu, každý třetí se žhnoucí runou
        a, b = 2 * math.pi * (i + 0.04) / n, 2 * math.pi * (i + 0.96) / n
        k = 0.12 if i % 3 == 0 else 0
        v = [P(q, d, y) for y in (-0.32 - k, 0.32 + k) for q, d in ((a, R - 0.08), (b, R - 0.08), (b, R + 0.5 + k), (a, R + 0.5 + k))]
        for q in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)):
            ctyr(m, *(v[x] for x in q), KAMEN if i % 3 else KAMEN2)
        if i % 3 == 0:
            c = (a + b) / 2
            for y in (-0.46, 0.46):
                ctyr(m, P(c - 0.05, R + 0.05, y), P(c + 0.05, R + 0.2, y), P(c, R + 0.5, y), P(c - 0.08, R + 0.28, y), (1.0, 0.25, 0.03), 1)
    kr = ((0, (1.0, 0.45, 0.12)), (0.7, (0.75, 0.16, 0.03)), (1.4, (0.30, 0.035, 0.012)), (R, None))  # průchod: žhavý střed, tmavší okraj
    for (d0, barva), (d1, _) in zip(kr, kr[1:]):
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            t0, t1 = d0 * 0.45, d1 * 0.45  # zatočení plošek do víru
            ctyr(m, P(a + t0, d0, 0), P(b + t0, d0, 0), P(b + t1, d1, 0), P(a + t1, d1, 0), barva, 1)
    for s in (-1, 1):
        for q in range(3):
            m.kon((s * (1.7 + 0.45 * q), 0, 4.6 - 0.75 * q), (s * (2.5 + 0.7 * q), 0, 5.9 - 0.9 * q), 0.2, 0.0, 5, KOST)
    return m


def troll():
    """Jeskynní troll v měřítku skřeta (výška asi 1,8), ve hře se zvětší. Čelem k -Y, kyj v pravé ruce."""
    m = Sit()
    m.loft([((0, 0.04, 0.60), 0.25, 0.20), ((0, 0.0, 0.80), 0.33, 0.29), ((0, -0.05, 1.02), 0.37, 0.31), ((0, -0.07, 1.24), 0.40, 0.27), ((0, -0.10, 1.40), 0.27, 0.19), ((0, -0.13, 1.47), 0.12, 0.10)], 9, TROLL)
    m.loft([((0, -0.17, 0.70), 0.17, 0.13), ((0, -0.21, 0.86), 0.22, 0.16), ((0, -0.21, 1.04), 0.15, 0.12)], 8, BRICHO)
    m.loft([((0, 0.05, 0.46), 0.34, 0.27), ((0, 0.04, 0.62), 0.30, 0.25), ((0, 0.03, 0.70), 0.27, 0.22)], 8, SATY, vrch=False)
    m.loft([((0, 0.03, 0.66), 0.285, 0.235), ((0, 0.03, 0.73), 0.29, 0.25)], 8, KOZE)
    for i, (q, y) in enumerate(((1.44, 0.06), (1.28, 0.17), (1.10, 0.23), (0.92, 0.25))):  # kamenné trny na zádech
        for s in (-1, 1):
            m.kon((s * (0.07 + 0.03 * i), y - 0.05, q), (s * (0.11 + 0.05 * i), y + 0.15, q + 0.12), 0.065, 0.0, 4, KAMEN)
    # hlava nízko mezi rameny: široká čelist s kly, malé žhavé oči
    m.loft([((0, -0.27, 1.27), 0.11, 0.09), ((0, -0.32, 1.33), 0.155, 0.15), ((0, -0.29, 1.44), 0.135, 0.14), ((0, -0.24, 1.55), 0.10, 0.11), ((0, -0.20, 1.60), 0.02, 0.03)], 8, TROLL, 1)
    m.loft([((0, -0.33, 1.475), 0.135, 0.13), ((0, -0.33, 1.505), 0.125, 0.12)], 7, KAMEN2, 1)
    for s in (-1, 1):
        m.kon((s * 0.055, -0.41, 1.45), (s * 0.06, -0.455, 1.445), 0.026, 0.012, 5, (1.0, 0.30, 0.04), 1, 1)
        m.kon((s * 0.085, -0.425, 1.32), (s * 0.105, -0.47, 1.45), 0.026, 0.0, 4, KOST, 1)
        m.kon((s * 0.12, -0.25, 1.44), (s * 0.24, -0.19, 1.50), 0.042, 0.0, 4, TROLL, 1)
        m.kon((s * 0.07, -0.24, 1.55), (s * 0.13, -0.27, 1.70), 0.04, 0.0, 5, KOST, 1)
    m.kon((0, -0.42, 1.42), (0, -0.475, 1.385), 0.036, 0.018, 5, TROLL, 1)
    # dlouhé ruce s kamennými pláty na ramenou
    for s, c in ((-1, 2), (1, 3)):
        rameno, loket, dlan = V((s * 0.38, -0.08, 1.27)), V((s * 0.55, -0.05, 0.93)), V((s * 0.52, -0.30, 0.66))
        m.loft([((s * 0.41, -0.08, 1.14), 0.16, 0.16), ((s * 0.42, -0.08, 1.28), 0.17, 0.17), ((s * 0.37, -0.08, 1.40), 0.09, 0.09)], 7, TROLL, c)
        m.kon(rameno, loket, 0.135, 0.095, 7, TROLL, c, bricho=1.1)
        m.kon(loket, dlan, 0.12, 0.085, 7, TROLL, c + 6, bricho=1.15)
        m.loft([(dlan + V((0, 0.02, -0.09)), 0.08, 0.09), (dlan, 0.11, 0.115), (dlan + V((0, 0.0, 0.08)), 0.085, 0.09)], 6, TROLL, c + 6)
        m.kon((s * 0.45, -0.06, 1.34), (s * 0.60, -0.04, 1.50), 0.07, 0.0, 4, KAMEN, c)
    ruka, kam = V((-0.52, -0.32, 0.66)), V((-0.10, -0.80, 0.58)).normalized()
    m.kon(ruka - kam * 0.22, ruka + kam * 0.45, 0.042, 0.055, 6, DREVO, 8)
    m.kon(ruka + kam * 0.42, ruka + kam * 1.02, 0.075, 0.145, 7, DREVO, 8)
    m.loft([(ruka + kam * a, r, r) for a, r in ((0.60, 0.125), (0.66, 0.130))], 7, ZELEZO, 8, osa=kam)
    m.loft([(ruka + kam * a, r, r) for a, r in ((0.88, 0.150), (0.95, 0.155))], 7, ZELEZO, 8, osa=kam)
    u = kam.cross(V((1, 0, 0))).normalized()
    w = kam.cross(u)
    for i in range(8):
        a = math.pi / 4 * i
        k, st = u * math.cos(a) + w * math.sin(a), ruka + kam * (0.77 if i % 2 else 0.98)
        m.kon(st + k * 0.09, st + k * 0.26, 0.035, 0.0, 4, OCEL, 8)
    for s, a, b in ((-1, 4, 6), (1, 5, 7)):
        kyc, kol, kot = V((s * 0.17, 0.03, 0.62)), V((s * 0.22, -0.06, 0.36)), V((s * 0.22, 0.02, 0.09))
        m.kon(kyc, kol, 0.165, 0.12, 7, TROLL, a, bricho=1.05)
        m.kon(kol + V((0, 0, 0.04)), kot, 0.125, 0.10, 7, TROLL, b, bricho=1.12)
        m.loft([((s * 0.225, -0.07, 0.0), 0.12, 0.18), ((s * 0.225, -0.05, 0.08), 0.11, 0.15), ((s * 0.22, 0.02, 0.13), 0.09, 0.09)], 7, TROLL, b, dno=False)
        for q in (-1, 0, 1):
            m.kon((s * 0.225 + q * 0.07, -0.21, 0.035), (s * 0.225 + q * 0.08, -0.29, 0.015), 0.03, 0.0, 4, KOST, b)
    return m


KLOUBY_T = [(0, 0.02, 0.66), (0, -0.16, 1.42), (-0.38, -0.08, 1.27), (0.38, -0.08, 1.27), (-0.17, 0.03, 0.62), (0.17, 0.03, 0.62), (-0.22, -0.06, 0.36), (0.22, -0.06, 0.36), (-0.55, -0.05, 0.93), (0.55, -0.05, 0.93)]


def main():
    s, kruhy, svetla = Sit(), [], []
    s.pridej(z.stena())
    dej = lambda co, x, y, r, celem=(0, 0): (s.pridej(co, math.atan2(celem[1] - y, celem[0] - x) + math.pi / 2, (x, y, 0)), r and kruhy.append((x, y, r)))
    # y = −z hry: brána do síně je vepředu (+Z hry)
    dej(z.brana(), 0, -19.7, 0)
    for p in (((-1.55, 0), (1.55, 4.4), (1.55, 0)), ((-1.55, 0), (-1.55, 4.4), (1.55, 4.4))):  # žhnoucí průchod, vidět jen z města
        s.ploska(*(V((x, -19.15, q)) for x, q in p), (0.42, 0.045, 0.012), 0, 1)
    dej(stanek(), -8.2, -5.5, 2.35, (-2, 0))
    for x, y, r in ((9.5, -9.5, 2.7), (13.2, 1.5, 2.7), (-13.5, 3.5, 2.7), (-7.5, 12.0, 2.7), (7.0, 12.5, 2.7)):
        dej(chalupa(3.8 + 0.6 * abs(math.sin(x)), 3.4, 2.5 + 0.4 * abs(math.cos(y))), x, y, r)
    dej(teleporter(), 0, 9.2, 2.1)
    for x, y in ((12.5, -4.3), (-14, -1.3), (-12.3, 8.7), (12, 7.6), (0, 14.5)):  # sloupy Morie
        dej(z.sloup(12), x, y, 1.25)
    for x, y in ((-3.6, -16.6), (3.6, -16.6), (-4.6, -6.6), (6.4, -5.2), (-4.2, 6.6), (4.2, 6.6)):
        s.pridej(z.ohniste(), 0.6 * x, (x, y, 0))
        svetla.append((x, y))
        kruhy.append((x, y, 0.6))
    for i, (x, y, v) in enumerate(((16.9, -7.5, 1.1), (17.6, 7.0, 0.9), (0.5, 17.8, 1.0), (-17.4, -3.2, 1.0), (-15.0, -10.5, 0.8), (14.6, 11.5, 0.7))):
        s.pridej(z.kamen(v, 40 + i), i, (x, y, 0))
        kruhy.append((x, y, v))
    s.pridej(z.kosti(3), 1, (11.5, -3.5, 0))
    hra = lambda p: [round(p[0], 3), round(-p[1], 3)]
    ven = {'polomer': z.R_SIN, 'sin': s.data(), 'kruhy': [[*hra(k), round(k[2], 2)] for k in kruhy], 'ohne': [hra(p) for p in svetla], 'brany': [[0, 19.4]]}
    t = troll()
    (KOREN / 'modely' / 'mesto.json').write_text(json.dumps(ven, separators=(',', ':')), encoding='utf-8')
    (KOREN / 'modely' / 'troll.json').write_text(json.dumps({**t.data(True), 'klouby': [[x, q, -y] for x, y, q in KLOUBY_T]}, separators=(',', ':')), encoding='utf-8')
    print('MESTO', len(s.t), 'troll', len(t.t), 'trojuhelniku')


main()
