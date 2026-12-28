"""Hra 2 – tři druhy skřetů: 0 sekáč (zubatý meč a štít), 1 sekerník (velká obouruční sekera, rohatá přilba), 2 hrdlořez (dvě dýky, kápě).

Spuštění (z kořene projektu):  blender --background --factory-startup --python 3d/sin/skreti.py
STARÁ VERZE, hra ji už nepoužívá: dnešní skřeti jsou v 3d/nepratele/lide.py (skret). Uloží modely/skreti.json a 3d/sin/skreti.blend na prohlížení. Pomůcky a barvy bere ze sin.py, formát je stejný.
d = část těla: 0 trup, 1 hlava, 2/3 paže, 4/5 stehna, 6/7 lýtka, 8/9 předloktí se zbraní (sudé = pravá strana, x < 0). Pohyby jsou v js/nepratele.js.
"""
import importlib.util
import json
from pathlib import Path

import bpy
from mathutils import Vector as V

TADY = Path(__file__).resolve().parent
KOREN = TADY.parent.parent
sp = importlib.util.spec_from_file_location('sin_zaklad', TADY / 'sin.py')
z = importlib.util.module_from_spec(sp)
sp.loader.exec_module(z)
PLAT, HRANA, OCEL, SATY, KOZE, KOST, ZELEZO = z.PLAT, z.HRANA, z.OCEL, z.SATY, z.KOZE, z.KOST, z.ZELEZO
BRIT, KREV, SRST, OCI = (0.42, 0.43, 0.46), (0.15, 0.010, 0.008), (0.050, 0.034, 0.024), (1.0, 0.62, 0.10)
KUZE = [(0.20, 0.19, 0.085), (0.135, 0.115, 0.095), (0.115, 0.165, 0.070)]
# kyčle, krk, ramena, stehna, kolena, lokty (P, L)
KLOUBY = [(0, 0, 0.74), (0, -0.10, 1.30), (-0.26, -0.07, 1.20), (0.26, -0.07, 1.20), (-0.11, 0, 0.76), (0.11, 0, 0.76), (-0.14, -0.06, 0.42), (0.14, -0.06, 0.42), (-0.37, -0.03, 0.96), (0.37, -0.03, 0.96)]


def skret(typ):
    m = z.Sit()
    kuze = KUZE[typ]
    tmavsi, svetlejsi = tuple(x * 0.62 for x in kuze), tuple(min(1, x * 1.35) for x in kuze)
    w = (1.0, 1.17, 0.88)[typ]  # mohutnost
    # ---- trup: břicho, hrudník, shrbená záda s obratli ----
    m.loft([((0, 0.01, 0.70), 0.15 * w, 0.12), ((0, -0.01, 0.84), 0.14 * w, 0.115), ((0, -0.04, 0.98), 0.185 * w, 0.15), ((0, -0.05, 1.12), 0.235 * w, 0.175), ((0, -0.07, 1.23), 0.215 * w, 0.14), ((0, -0.10, 1.32), 0.085 * w, 0.085)], 9, kuze if typ else PLAT, natoc=0.25)
    for i in range(4):
        q = 0.94 + 0.10 * i
        m.kon((0, 0.10 + 0.012 * i, q), (0, 0.175 + 0.01 * i, q + 0.045), 0.032, 0.0, 4, tmavsi if typ else HRANA)
    if typ == 0:  # kroužková košile a dvoudílný plát s hřebenem
        m.loft([((0, -0.005, 0.80), 0.158, 0.13), ((0, -0.02, 0.90), 0.166, 0.138)], 9, OCEL, natoc=0.25, dno=False, vrch=False)
        for s in (-1, 1):
            m.deska([(0, -0.235, 1.23), (s * 0.13, -0.20, 1.21), (s * 0.19, -0.14, 1.10), (s * 0.12, -0.20, 0.96), (0, -0.215, 0.92)], 0.018, HRANA, 0, (s * 0.35, -1, 0.1), 0.03)
            m.kon((s * 0.10, -0.225, 1.13), (s * 0.11, -0.275, 1.14), 0.022, 0.0, 4, OCEL)
    elif typ == 1:  # holá hruď se svaly, válečné malování, řemen přes prsa a kožešina kolem krku
        for s in (-1, 1):
            m.loft([((s * 0.095, -0.17, 1.06), 0.085, 0.045), ((s * 0.10, -0.195, 1.13), 0.105, 0.055), ((s * 0.09, -0.165, 1.20), 0.07, 0.04)], 6, svetlejsi)
            for i in range(2):
                m.loft([((s * 0.05, -0.15, 0.86 + 0.085 * i), 0.042, 0.03), ((s * 0.05, -0.165, 0.90 + 0.085 * i), 0.045, 0.034), ((s * 0.05, -0.155, 0.935 + 0.085 * i), 0.038, 0.026)], 5, svetlejsi)
        m.deska([(-0.21, -0.17, 1.21), (-0.15, -0.20, 1.24), (0.20, -0.17, 0.92), (0.15, -0.17, 0.88)], 0.03, KOZE, 0, (0.1, -1, 0.1), 0.02)
        m.loft([((-0.02, -0.225, 1.03), 0.035, 0.02), ((-0.02, -0.245, 1.065), 0.045, 0.026), ((-0.02, -0.235, 1.10), 0.03, 0.02)], 6, KOST)
        for i in range(11):
            a = 2 * z.math.pi * i / 11
            c, s = z.math.cos(a), z.math.sin(a)
            m.kon((0.15 * c, -0.07 + 0.11 * s, 1.27), (0.30 * c, -0.07 + 0.21 * s, 1.20 + 0.03 * (i % 2)), 0.062, 0.0, 4, SRST)
    else:  # kožená vesta se šněrováním a náhrdelník ze zubů
        m.loft([((0, 0.0, 0.74), 0.142, 0.125), ((0, -0.02, 0.86), 0.136, 0.122), ((0, -0.04, 0.98), 0.172, 0.155), ((0, -0.055, 1.11), 0.216, 0.182)], 9, KOZE, natoc=0.25, dno=False, vrch=False)
        for i in range(4):
            m.kon((-0.045, -0.165 - 0.018 * i, 0.84 + 0.07 * i), (0.045, -0.165 - 0.018 * i, 0.87 + 0.07 * i), 0.009, 0.009, 3, KOST)
        for i in range(7):
            x = -0.105 + 0.035 * i
            m.kon((x, -0.205 + abs(x) * 0.5, 1.215 - 0.05 * (1 - (x / 0.105) ** 2)), (x, -0.235 + abs(x) * 0.5, 1.15 - 0.05 * (1 - (x / 0.105) ** 2)), 0.013, 0.0, 3, KOST)
    # ---- opasek s přezkou a váčkem, roztrhaná sukně z pruhů ----
    m.loft([((0, 0.0, 0.745), 0.172 * w, 0.145), ((0, 0.0, 0.80), 0.168 * w, 0.14)], 9, KOZE, natoc=0.25)
    m.kon((0, -0.14, 0.772), (0, -0.175, 0.772), 0.045, 0.03, 6, HRANA if typ else OCEL)
    m.loft([((0.155 * w, -0.07, 0.66), 0.045, 0.035), ((0.155 * w, -0.075, 0.71), 0.05, 0.04), ((0.15 * w, -0.06, 0.755), 0.025, 0.02)], 5, SRST)
    if typ == 1:  # lebka u pasu
        m.loft([((-0.18, -0.10, 0.635), 0.026, 0.022), ((-0.18, -0.105, 0.67), 0.034, 0.03), ((-0.18, -0.10, 0.715), 0.044, 0.045), ((-0.18, -0.095, 0.745), 0.02, 0.022)], 6, KOST)
    for i in range(9):
        a = 2 * z.math.pi * (i + 0.25) / 9
        b = a + 2 * z.math.pi / 9 * 1.06
        dl = 0.20 + 0.10 * ((i * 7) % 5) / 4
        P = lambda u, r, q: V((z.math.cos(u) * r * w, z.math.sin(u) * r * 0.85, q))
        A, B, C, D = P(a, 0.175, 0.76), P(b, 0.175, 0.76), P(b - 0.12, 0.235, 0.76 - dl), P(a + 0.2, 0.24, 0.76 - dl * 0.8)
        for t in ((A, B, C), (A, C, D)):
            barva = SATY if i % 3 else KOZE
            m.ploska(*t, barva)
            m.ploska(t[0], t[2], t[1], barva)
    # ---- hlava: silný krk, vystouplá čelist s kly, nadočnicové oblouky, křivý nos, roztřepené uši ----
    m.kon((0, -0.08, 1.24), (0, -0.14, 1.37), 0.078 * w, 0.066, 7, tmavsi, 1)
    m.loft([((0, -0.165, 1.285), 0.045, 0.045), ((0, -0.195, 1.315), 0.075, 0.082), ((0, -0.175, 1.37), 0.092, 0.105), ((0, -0.155, 1.44), 0.104, 0.122), ((0, -0.145, 1.51), 0.108, 0.125), ((0, -0.13, 1.575), 0.08, 0.095), ((0, -0.12, 1.605), 0.02, 0.03)], 10, kuze, 1, natoc=0.0)
    m.deska([(-0.055, -0.262, 1.338), (0, -0.282, 1.345), (0.055, -0.262, 1.338), (0.03, -0.268, 1.318), (-0.03, -0.268, 1.318)], 0.004, (0.05, 0.012, 0.010), 1, (0, -1, 0.05))
    for s in (-1, 1):
        m.kon((s * 0.012, -0.258, 1.478), (s * 0.098, -0.225, 1.505), 0.026, 0.018, 4, tmavsi, 1)
        m.kon((s * 0.045, -0.245, 1.452), (s * 0.048, -0.274, 1.447), 0.026, 0.010, 5, OCI, 1, 1)
        m.kon((s * 0.062, -0.225, 1.40), (s * 0.075, -0.235, 1.355), 0.030, 0.012, 4, svetlejsi, 1)
        m.kon((s * 0.034, -0.262, 1.318), (s * 0.044, -0.292, 1.375 + 0.012 * typ), 0.012, 0.0, 4, KOST, 1)
        m.kon((s * 0.012, -0.272, 1.348), (s * 0.013, -0.280, 1.325), 0.007, 0.0, 3, KOST, 1)
        m.deska([(s * 0.09, -0.15, 1.47), (s * 0.15, -0.115, 1.525), (s * 0.255, -0.055, 1.56), (s * 0.20, -0.085, 1.49), (s * 0.165, -0.10, 1.475), (s * 0.095, -0.145, 1.415)], 0.012, kuze, 1, (s * 0.4, -1, 0), 0.0)
    m.kon((0, -0.255, 1.475), (0.006, -0.315, 1.405), 0.020, 0.030, 5, kuze, 1)
    m.kon((0.006, -0.312, 1.415), (0.004, -0.262, 1.388), 0.028, 0.018, 4, tmavsi, 1)
    if typ == 0:  # železná přilba s nánosníkem, lícnicemi a hřebenem
        m.loft([((0, -0.135, 1.505), 0.122, 0.138), ((0, -0.13, 1.565), 0.108, 0.122), ((0, -0.115, 1.625), 0.062, 0.072), ((0, -0.10, 1.66), 0.0, 0.0)], 9, PLAT, 1, dno=False, vrch=False)
        m.loft([((0, -0.137, 1.49), 0.129, 0.146), ((0, -0.135, 1.515), 0.127, 0.143)], 9, HRANA, 1)
        m.kon((0, -0.275, 1.51), (0, -0.300, 1.435), 0.018, 0.010, 4, HRANA, 1)
        for s in (-1, 1):
            m.deska([(s * 0.118, -0.20, 1.50), (s * 0.120, -0.11, 1.50), (s * 0.108, -0.13, 1.37), (s * 0.095, -0.20, 1.36)], 0.012, PLAT, 1, (s, -0.2, 0))
        for i in range(4):
            m.kon((0, -0.20 + 0.055 * i, 1.60 + 0.02 * (1.5 - abs(i - 1.5))), (0, -0.175 + 0.075 * i, 1.70 + 0.015 * (1.5 - abs(i - 1.5))), 0.022, 0.0, 4, HRANA, 1)
    elif typ == 1:  # rohatá přilba a červený pruh přes oči
        m.loft([((0, -0.135, 1.525), 0.120, 0.136), ((0, -0.125, 1.585), 0.098, 0.112), ((0, -0.115, 1.64), 0.03, 0.035)], 9, ZELEZO, 1, dno=False)
        m.loft([((0, -0.137, 1.51), 0.128, 0.144), ((0, -0.135, 1.54), 0.126, 0.142)], 9, HRANA, 1)
        for s in (-1, 1):
            a, b, c, d = V((s * 0.10, -0.12, 1.56)), V((s * 0.205, -0.11, 1.585)), V((s * 0.27, -0.14, 1.67)), V((s * 0.265, -0.20, 1.76))
            m.kon(a, b, 0.045, 0.038, 6, KOST, 1)
            m.kon(b, c, 0.038, 0.025, 6, KOST, 1)
            m.kon(c, d, 0.025, 0.0, 6, KOST, 1)
            m.deska([(s * 0.03, -0.252, 1.415), (s * 0.09, -0.222, 1.43), (s * 0.085, -0.218, 1.375), (s * 0.05, -0.245, 1.355)], 0.010, KREV, 1, (s * 0.5, -1, 0))
    else:  # kápě se špičkou dozadu a šátek
        m.loft([((0, -0.095, 1.29), 0.150, 0.125), ((0, -0.10, 1.40), 0.130, 0.125), ((0, -0.105, 1.50), 0.128, 0.140), ((0, -0.095, 1.59), 0.092, 0.110), ((0, 0.02, 1.655), 0.03, 0.03), ((0, 0.12, 1.62), 0.0, 0.0)], 8, SATY, 1, dno=False, vrch=False, natoc=0.0)
        m.loft([((0, -0.09, 1.225), 0.165, 0.150), ((0, -0.10, 1.30), 0.120, 0.120)], 8, KREV, 0)
    # ---- paže a ruce ----
    for s, c, p in ((-1, 2, 8), (1, 3, 9)):
        rameno, loket = V((s * 0.26, -0.07, 1.20)), V((s * 0.37, -0.03, 0.96))
        dlan = V((s * 0.06, -0.32 if s < 0 else -0.42, 0.85 if s < 0 else 0.91)) if typ == 1 else V((s * 0.36, -0.25, 0.86))
        osa = (dlan - loket).normalized()
        m.kon(rameno + V((0, 0, 0.02)), loket, 0.075 * w, 0.050 * w, 7, kuze if typ else SATY, c, bricho=1.12)
        m.kon(loket + V((0, 0.012, 0)), loket + V((s * 0.03, 0.055, 0.0)), 0.035, 0.0, 4, HRANA if typ < 2 else KOST, p)
        m.kon(loket, dlan, 0.060 * w, 0.040 * w, 7, kuze, p, bricho=1.15)
        # nátepník: pláty / kožešina a pásky / obvazy
        if typ == 0:
            m.kon(loket.lerp(dlan, 0.22), loket.lerp(dlan, 0.9), 0.072, 0.052, 6, PLAT, p)
            m.kon(loket.lerp(dlan, 0.5) + V((s * 0.05, 0, 0.02)), loket.lerp(dlan, 0.4) + V((s * 0.13, 0.02, 0.06)), 0.024, 0.0, 4, HRANA, p)
        elif typ == 1:
            m.kon(loket.lerp(dlan, 0.45), loket.lerp(dlan, 0.92), 0.070, 0.054, 6, KOZE, p)
            for a in (0.55, 0.78):
                m.kon(loket.lerp(dlan, a), loket.lerp(dlan, a + 0.07), 0.072, 0.070, 6, ZELEZO, p)
        else:
            for a in (0.3, 0.5, 0.7):
                m.kon(loket.lerp(dlan, a), loket.lerp(dlan, a + 0.13), 0.056, 0.050, 6, KOST if a != 0.5 else SATY, p)
        # pěst: dlaň, čtyři prsty a palec
        do = V((0, -0.78, 0.62)).normalized() if typ == 1 else V((0, -1, 0))
        m.kon(dlan - osa * 0.02, dlan + osa * 0.065, 0.046 * w, 0.050 * w, 6, kuze, p)
        for i in range(4):
            q = dlan + osa * 0.055 + do * (-0.035 + 0.024 * i)
            m.kon(q + V((s * 0.035, 0, 0.012)), q + V((-s * 0.028, 0, 0.026)), 0.015, 0.010, 4, tmavsi if i % 2 else kuze, p)
        m.kon(dlan + V((-s * 0.035, 0, 0.01)), dlan + V((-s * 0.02, -0.055, 0.045)), 0.017, 0.008, 4, kuze, p)
        # ramena
        if typ == 0:
            for i, (r, q) in enumerate(((0.128, 1.13), (0.118, 1.19), (0.095, 1.245))):
                m.loft([((s * (0.285 - 0.012 * i), -0.07, q), r, r * 0.95), ((s * (0.275 - 0.014 * i), -0.07, q + 0.055), r * 0.72, r * 0.68)], 7, HRANA if i % 2 else PLAT, c)
            for y in (-0.12, -0.02):
                m.kon((s * 0.35, y, 1.20), (s * 0.455, y + 0.01, 1.30), 0.028, 0.0, 4, OCEL, c)
        elif typ == 1:
            m.loft([((s * 0.30, -0.07, 1.10), 0.135, 0.13), ((s * 0.30, -0.07, 1.20), 0.140, 0.135), ((s * 0.26, -0.07, 1.30), 0.06, 0.06)], 7, ZELEZO if s < 0 else SRST, c)
            for i in range(3 if s < 0 else 0):
                m.kon((s * 0.36, -0.15 + 0.08 * i, 1.22), (s * 0.50, -0.17 + 0.10 * i, 1.32), 0.034, 0.0, 4, KOST, c)
            m.deska([(s * 0.345, -0.12, 1.08), (s * 0.375, -0.05, 1.08), (s * 0.40, -0.05, 1.02), (s * 0.375, -0.11, 1.01)], 0.012, KREV, c, (s, -0.4, 0))
        else:
            m.loft([((s * 0.275, -0.07, 1.14), 0.100, 0.10), ((s * 0.27, -0.07, 1.21), 0.095, 0.095), ((s * 0.24, -0.07, 1.27), 0.045, 0.045)], 7, KOZE, c)
        # ---- nohy ----
        kyc, kol, kot = V((s * 0.11, 0, 0.76)), V((s * 0.14, -0.06, 0.42)), V((s * 0.14, 0.03, 0.10))
        a, b = c + 2, c + 4
        m.kon(kyc, kol, 0.100 * w, 0.062 * w, 7, kuze if typ else SATY, a, bricho=1.1)
        m.kon(kol + V((0, 0, 0.03)), kot, 0.066 * w, 0.040 * w, 7, kuze, b, bricho=1.22)
        if typ == 0:
            m.kon(kol + V((0, -0.012, -0.02)), kot + V((0, -0.01, 0.03)), 0.082, 0.056, 6, PLAT, b, bricho=1.12)
        else:
            for q in (0.32, 0.24, 0.17):
                m.kon((s * 0.14, -0.045 + (0.42 - q) * 0.22, q + 0.03), (s * 0.14, -0.045 + (0.45 - q) * 0.22, q), 0.068 * w, 0.064 * w, 6, KOZE if typ == 2 else SRST, b)
        m.kon(kol + V((0, -0.045, 0.02)), kol + V((0, -0.155, 0.075)), 0.044, 0.0, 5, HRANA if typ < 2 else KOST, b)
        m.loft([((s * 0.145, -0.05, 0.0), 0.058 * w, 0.115), ((s * 0.143, -0.04, 0.055), 0.052 * w, 0.090), ((s * 0.14, 0.025, 0.115), 0.042 * w, 0.048)], 7, tmavsi, b, dno=False)
        for i in (-1, 0, 1):
            m.kon((s * 0.145 + i * 0.036, -0.145, 0.026), (s * 0.145 + i * 0.046, -0.215, 0.008), 0.022, 0.0, 4, KOST, b)
    ZBRANE[typ](m)
    return m


def cepel(m, ruka, smer, kol, obrys, tl, barva, p, normala):
    m.deska([ruka + smer * a + kol * b for a, b in obrys], tl, barva, p, normala)


def mec_a_stit(m):
    ruka, sm, kol = V((-0.36, -0.30, 0.845)), V((0, -1, 0.10)).normalized(), V((0, 0.10, 1)).normalized()
    m.kon(ruka + sm * -0.11, ruka + sm * 0.09, 0.019, 0.019, 5, KOZE, 8)
    m.kon(ruka + sm * -0.15, ruka + sm * -0.10, 0.012, 0.034, 5, ZELEZO, 8)
    m.kon(ruka + sm * 0.10 - kol * 0.12, ruka + sm * 0.08 + kol * 0.10, 0.012, 0.024, 4, HRANA, 8)
    cepel(m, ruka, sm, kol, [(0.09, -0.032), (0.09, 0.035), (0.30, 0.050), (0.33, 0.105), (0.40, 0.055), (0.55, 0.065), (0.59, 0.125), (0.67, 0.065), (0.80, 0.07), (0.85, 0.12), (1.02, 0.0), (0.74, -0.045), (0.40, -0.028)], 0.013, OCEL, 8, (1, 0, 0))
    cepel(m, ruka, sm, kol, [(0.40, -0.030), (0.74, -0.047), (1.03, -0.002), (0.74, -0.018), (0.40, -0.012)], 0.016, BRIT, 8, (1, 0, 0))
    st = V((0.42, -0.36, 0.92))
    obrys = [(0.0, 0.40), (0.12, 0.20), (0.32, 0.31), (0.25, 0.05), (0.31, -0.18), (0.13, -0.16), (0.0, -0.44), (-0.12, -0.15), (-0.29, -0.12), (-0.21, 0.08), (-0.27, 0.30), (-0.10, 0.19)]
    m.deska([st + V((a, 0.12 * abs(a) - 0.03, b)) for a, b in obrys], 0.02, HRANA, 9, (0.10, -1, 0), 0.05)
    m.deska([st + V((a * 0.62, 0.05 * abs(a) - 0.052, b * 0.62)) for a, b in obrys], 0.015, PLAT, 9, (0.10, -1, 0), 0.05)
    m.kon(st + V((0, -0.09, 0.02)), st + V((0, -0.21, 0.02)), 0.055, 0.0, 6, OCEL, 9)
    for a, b in ((0.2, 0.18), (-0.18, 0.18), (0.18, -0.1), (-0.17, -0.06)):  # rudé škrábance (znak)
        m.deska([st + V((a, -0.045, b)), st + V((a * 0.75, -0.06, b * 0.8 + 0.03)), st + V((a * 0.35, -0.085, b * 0.35))], 0.012, KREV, 9, (0, -1, 0))


def sekera(m):
    ruka, sm = V((-0.02, -0.36, 0.875)), V((0, -0.78, 0.62)).normalized()
    kol = V((0, -0.62, -0.78)).normalized()  # ostří dopředu dolů
    m.kon(ruka - sm * 0.34, ruka + sm * 0.86, 0.022, 0.026, 6, KOZE, 8)
    for a in (-0.32, -0.16, 0.30, 0.44):
        m.kon(ruka + sm * a, ruka + sm * (a + 0.05), 0.031, 0.031, 6, ZELEZO, 8)
    m.kon(ruka - sm * 0.34, ruka - sm * 0.45, 0.030, 0.0, 5, HRANA, 8)
    h = ruka + sm * 0.70
    m.loft([(h - sm * 0.09, 0.044, 0.044), (h + sm * 0.09, 0.044, 0.044)], 6, ZELEZO, 8, osa=sm)
    for o, v in ((1, 1.0), (-1, 0.62)):  # velké ostří a menší vzadu
        B = [(-0.06, 0.03), (0.06, 0.03), (0.13, 0.14), (0.27, 0.27), (0.10, 0.33), (-0.06, 0.34), (-0.24, 0.25), (-0.12, 0.13)]
        m.deska([h + sm * a * v + kol * b * v * o for a, b in B], 0.016, OCEL, 8, (1, 0, 0))
        m.deska([h + sm * a * v + kol * b * v * o for a, b in [(0.275, 0.275), (0.10, 0.345), (-0.06, 0.355), (-0.245, 0.255), (-0.06, 0.295), (0.10, 0.285)]], 0.019, BRIT, 8, (1, 0, 0))
    m.kon(h + sm * 0.09, h + sm * 0.27, 0.034, 0.0, 5, HRANA, 8)


def dyky(m):
    for s, p in ((-1, 8), (1, 9)):
        ruka, sm, kol = V((s * 0.36, -0.30, 0.845)), V((-s * 0.10, -1, 0.06)).normalized(), V((0, 0.06, 1)).normalized()
        m.kon(ruka - sm * 0.09, ruka + sm * 0.07, 0.016, 0.018, 5, KOZE, p)
        m.kon(ruka + sm * 0.07 - kol * 0.065, ruka + sm * 0.07 + kol * 0.065, 0.014, 0.014, 4, KOST, p)
        cepel(m, ruka, sm, kol, [(0.07, -0.026), (0.07, 0.030), (0.24, 0.048), (0.27, 0.085), (0.32, 0.040), (0.52, -0.040), (0.30, -0.050)], 0.011, OCEL, p, (1, 0, 0))
        cepel(m, ruka, sm, kol, [(0.22, -0.043), (0.30, -0.052), (0.53, -0.042), (0.30, -0.020)], 0.014, (0.16, 0.42, 0.06), p, (1, 0, 0))  # jed na ostří


ZBRANE = [mec_a_stit, sekera, dyky]


def main():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    L = [skret(i) for i in range(3)]
    for i, m in enumerate(L):
        m.objekt('Skret%d' % i, (1.4 * i, 0, 0))
    ven = {'klouby': [[x, q, -y] for x, y, q in KLOUBY], 'druhy': [m.data(True) for m in L]}
    (KOREN / 'modely' / 'skreti.json').write_text(json.dumps(ven, separators=(',', ':')), encoding='utf-8')
    bpy.ops.wm.save_as_mainfile(filepath=str(TADY / 'skreti.blend'), compress=True)
    print('SKRETI', [len(m.t) for m in L], 'trojuhelniku')


if __name__ == '__main__':
    main()
