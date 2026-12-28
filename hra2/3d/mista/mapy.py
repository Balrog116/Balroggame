"""Hra 2 – mapy nových míst. Každá funkce postaví jedno místo a uloží modely/mista/<id>.json; jména částí a nepřátele má js/mista.js.

Spuštění z kořene hra2 (python z Blenderu, stačí numpy; víc míst naráz jako víc procesů):
  python -X utf8 -B 3d/mista/mapy.py most angmar roklinka zelezny_pas fangorn erebor cirith_ungol minas_morgul minas_tirith mordor veci
"""
import math
import sys
from math import cos, pi, sin

import knihovna
import znama  # noqa: F401 – přidá díly do knihovny
import veze
from veze import barad_dur, minas_morgul_vez, orthank  # noqa: F401
import realne_dily  # noqa: F401 – realistické stromy, keře, domy a věci místo starých
from dilna import Mapa, uloz_vec

tri = lambda j: [j + '0', j + '1', j + '2']


def styl_skal(m, **k):
    """Stěny ze skal; prez = druhá, vyšší řada za nimi."""
    return dict(dily=tri('skala_' + m), krok=6.0, sire=7.6, m=(0.95, 1.12), my=(0.85, 1.25), venku=0.9, natoc=0.12, uzsi='skala_' + m + '1', sire_uzsi=7.0, **k)


def styl_zdi(j, uzsi=None, krok=6.0, sire=6.0, **k):
    return dict(dily=[j] if isinstance(j, str) else j, krok=krok, sire=sire, m=(1, 1), my=(1, 1), venku=0.1, uzsi=uzsi or (j if isinstance(j, str) else j[0]), sire_uzsi=2.0 if uzsi else sire, **k)


def hor(m, dil, body, y=-3):
    """Hory a stavby v dálce kolem mapy: (x, z, úhel, měřítko[, výška])."""
    for q in body:
        m.dej(dil, q[0], q[1], q[2], q[3], q[3] * (q[4] if len(q) > 4 else 1), y, 1.0, dalka=True)


def kolem_hor(m, dil, mer=1.6, dal=70, vys=1.0, n=9, y=-3):
    a, b = min(q[0] for q in m.M), min(q[1] for q in m.M)
    c, d = max(q[2] for q in m.M), max(q[3] for q in m.M)
    x, z = (a + c) / 2, (b + d) / 2
    for i in range(n):
        f = i * 2 * pi / n
        hor(m, dil, [(x + sin(f) * ((c - a) / 2 + dal), z + cos(f) * ((d - b) / 2 + dal), f + pi, mer * m.r.uniform(0.9, 1.25), vys)], y)


def ohne(m, dil, body, y=1.45, kruh=0.75, sila=1.0, mer=1.0):
    for x, z in body:
        m.dej(dil, x, z, m.r.uniform(0, 6), mer, kruh=kruh)
        m.ohen(x, z, y * mer, sila)


def pary(x, zs):
    return [(s * x, z) for z in zs for s in (-1, 1)]


# ============================================================ Moria, most
def most():
    m = Mapa('most', knihovna.KNIH, 11)
    m.prazdno = [[0, 6, 4], [2, 280, 6], [-14, 216, 4], [18, 216, 4]]
    b0 = m.sal(0, 6, 30, 30, 'zed', 0)              # Západní brána
    c0 = m.mistnost(-5, 17, 5, 34, 'zed', 0)
    s1 = m.sal(0, 54, 44, 48, 'zed', 1)             # Síň předků
    n1 = m.sal(-33, 56, 24, 18, 'skala', 1)         # zával vlevo
    d1 = m.mistnost(17, 60, 42, 70, 'skala', 2)     # do dolů
    s2 = m.sal(56, 72, 40, 46, 'skala', 2)          # Zatopené doly
    n2 = m.sal(84, 62, 24, 22, 'skala', 2)
    d2 = m.mistnost(50, 91, 60, 108, 'skala', 2)
    s3 = m.sal(54, 124, 50, 40, 'zed', 3)           # Kovárny
    d3 = m.mistnost(14, 120, 33, 130, 'zed', 3)
    s4 = m.sal(2, 126, 30, 32, 'zed', 4)            # Mazarbul
    n4 = m.sal(-20, 122, 22, 14, 'zed', 4)
    d4 = m.mistnost(-3, 138, 7, 156, 'zed', 5)
    s5 = m.sal(2, 182, 60, 60, 'zed', 5)            # Druhá síň
    n5 = m.sal(-38, 186, 28, 24, 'skala', 5)
    p1 = m.sal(2, 219, 46, 20, 'skala', 6)          # hrana propasti
    m.mistnost(-0.6, 225, 4.6, 267, None, 6)        # Durinův most
    ar = m.sal(2, 284, 50, 42, 'skala', 6)          # druhý břeh
    m.propast(-36, 229, 40, 263, 'propast', [(-21, 229, 25, 229, 0), (-23, 263, 27, 263, pi)], 'hrana_moria')
    m.tvar(4, 2, 227, 2, 265, 2.3)
    for i in range(6):                              # tělo mostu
        z = 230.5 + i * 6.2
        m.dej('most_dil', 2, z, 0, 1)
    # zatopené doly
    m.tvar(2, 52, 60, 66, 66, 5.5), m.tvar(2, 66, 66, 68, 80, 4.5), m.tvar(2, 46, 84, 47, 85, 3.5)
    m.cesta([(0, -4), (0, 25), (0, 54), (8, 65), (40, 65), (55, 74), (55, 100), (55, 122), (30, 125), (4, 126), (2, 146), (2, 200), (2, 219), (2, 226)], 2.2)
    m.cesta([(2, 266), (2, 290)], 2.4)
    m.steny({'zed': styl_zdi('trp_zed_moria', 'trp_uzka_moria'), 'skala': styl_skal('moria'), 'propast': dict(dily=['utes_moria'], krok=8, sire=8.6, m=(1, 1.1), my=(1.3, 1.5), venku=1, y=-21)})
    # známá místa: Durinovy dveře, rozpadlá schodiště nad propastí, bubny v hlubinách
    m.znak('durinovy_dvere', 0, -8.0), m.ohen(0, -5, 3, 0.6)
    m.znak('schodiste_moria', -20, 231, 0, 1.0), m.znak('schodiste_moria', 24, 261.5, pi, 1.0)
    for x, z in ((9, 134), (-26, 176), (29, 188), (-30, 122)):
        m.znak('buben', x, z, x, 1.15, kruh=1.25)
    # brány v průchodech
    for x, z, u in ((0, 19.6, 0), (0, 31.5, 0), (20.6, 65, pi / 2), (55, 106.5, 0), (31.0, 125, pi / 2), (15.6, 125, pi / 2), (2, 140.6, 0), (2, 153.5, 0), (2, 211, 0)):
        m.dej('trp_brana_moria', x, z, u, 1.12)
    # Západní brána
    for x, z in pary(10, (0, 12)):
        m.dej('trp_sloup_moria', x, z, 0, 1, kruh=1.7)
    ohne(m, 'ohniste_moria', pary(6, (-3, 17)))
    m.dej('trp_sloup_zlomeny_moria', -9, 6, 0.6, 0.9, kruh=1.7)
    m.nasyp(b0, ['suti_moria', 'kosti', 'sud', 'bedna'], 14, 1.5, kde='kraj')
    # Síň předků: řady soch
    for z in (38, 47, 56, 65, 74):
        for s in (-1, 1):
            if (s, z) not in ((-1, 56), (1, 65)):
                m.dej('trp_socha_moria', s * 17, z, -s * pi / 2, 1.05, kruh=2.0)
    for x, z in pary(8.5, (40, 54, 71)):
        m.dej('trp_sloup_moria', x, z, 0, 1, kruh=1.7)
    ohne(m, 'ohniste_moria', pary(12.5, (43, 52, 61, 74)))
    m.nasyp(s1, ['suti_moria', 'kosti', 'hrobka'], 9, 2, (0.9, 1.1))
    m.nasyp(n1, tri('kamen_moria'), 10, 1, (0.9, 2.2), kruh=0.85, kde='kraj')
    m.dej('kostra_velka', -36, 57, 1.2, 1.1), ohne(m, 'pochoden_moria', [(-27, 50)], 2.6)
    m.dej('truhla_zlato', -42, 60, 1.6, 1, kruh=0.9)
    # Doly
    for x, z in ((38, 65), (55, 97)):
        m.dej('vyztuha', x, z, pi / 2 if x == 38 else 0, 1.25)
    for i in range(6):
        m.dej('koleje', 40 + i * 1.0, 88 - i * 0.2, pi / 2, 1) if i == 0 else None
    m.dej('koleje', 44, 90, pi / 2, 1), m.dej('koleje', 71.5, 90, pi / 2, 1), m.dej('koleje', 80, 62, pi / 2, 1), m.dej('koleje', 88, 62, pi / 2, 1)
    m.dej('vozik', 43, 90, pi / 2, 1.1, kruh=1.2), m.dej('vozik', 88, 62, pi / 2 + 0.1, 1.1, kruh=1.2), m.dej('vozik', 71, 88.5, 1.2, 1.1, kruh=1.2)
    m.nasyp(s2, 'krystaly_mithril', 8, 2, (0.8, 1.5), kruh=0.8, kde='kraj')
    m.nasyp(n2, 'krystaly_mithril', 8, 1, (1.0, 2.0), kruh=0.8, kde='kraj')
    m.nasyp(s2, 'jehla_moria', 7, 3, (0.8, 1.3), kruh=1.5)
    m.nasyp(s2, ['krapnik_moria', 'suti_moria'], 14, 1, (0.7, 1.3))
    ohne(m, 'pochoden_moria', [(40, 56), (72, 72), (41, 78), (60, 90), (79, 55), (93, 70), (50, 70)], 2.6)
    # Kovárny
    for x in (36, 48, 60, 72):
        m.dej('pec_moria', x, 141.4, pi, 1.2, kruh=2.8), m.ohen(x, 137.6, 1.8, 1.5)
    for x in (62, 73):
        m.dej('pec_moria', x, 106.6, 0, 1.2, kruh=2.8), m.ohen(x, 110.4, 1.8, 1.5)
    for x, z in ((42, 132), (54, 133), (66, 132), (68, 116), (42, 114)):
        m.dej('kovadlina', x, z, m.r.uniform(0, 6), 1.3, kruh=0.8)
    for x, z in ((38, 118), (48, 119), (62, 119), (71, 125), (46, 128), (60, 127)):
        m.dej('retez', x, z, m.r.uniform(0, 3), 1.2)
    for x, z in ((45, 111), (64, 124), (39, 126)):
        m.dej('trp_sloup_moria', x, z, 0, 1, kruh=1.7)
    m.nasyp(s3, ['zbran_stojan', 'sud', 'bedna'], 14, 1.6, (1, 1.25), kruh=0.75, kde='kraj')
    # Mazarbul: Balinova hrobka
    m.dej('hrobka', 2, 130, 0, 1.7, kruh=2.3)
    m.ohen(2, 126.2, 4, 0.8)
    for x, z in ((-7, 116), (11, 116), (-7, 137), (11, 137)):
        m.dej('trp_sloup_moria', x, z, 0, 0.85, kruh=1.5)
    ohne(m, 'ohniste_moria', [(-3, 114), (7, 114), (-10, 129), (14, 134)])
    m.nasyp(s4, ['kosti', 'suti_moria', 'zbran_stojan'], 13, 1.5, (0.9, 1.2))
    m.nasyp(n4, ['kosti', 'bedna', 'sud', 'truhla_zlato'], 9, 1.5, (1, 1.2), kruh=0.8, kde='kraj')
    ohne(m, 'pochoden_moria', [(-28, 118)], 2.6)
    # Druhá síň: les sloupů
    for x in (-21, -11, 15, 25):
        for z in (160, 171, 182, 193, 204):
            if (x, z) in ((-11, 182), (25, 171)):
                m.dej('trp_sloup_zlomeny_moria', x, z, m.r.uniform(0, 6), 1.1, kruh=2.0)
            else:
                m.dej('trp_sloup_moria', x, z, 0, 1.12, kruh=1.9)
    ohne(m, 'ohniste_moria', [(-16, 165), (-16, 187), (20, 165), (20, 187), (-5, 176), (9, 176), (-5, 199), (9, 199)])
    m.nasyp(s5, ['suti_moria', 'kosti'], 24, 1.5, (0.9, 1.5))
    m.nasyp(n5, tri('kamen_moria'), 12, 1, (1, 2.4), kruh=0.85, kde='kraj')
    m.dej('krystaly_mithril', -46, 190, 0, 2, kruh=1.6), ohne(m, 'pochoden_moria', [(-44, 178), (-30, 194)], 2.6)
    # hrana a most
    ohne(m, 'ohniste_moria', [(-4, 226), (8, 226), (-4, 266.5), (8, 266.5)], sila=1.3)
    m.nasyp(p1, tri('kamen_moria') + ['suti_moria'], 14, 1.5, (0.7, 1.6), kruh=0.85, kde='kraj')
    for x, z, h in ((-22, 240, 1.7), (-12, 252, 1.3), (22, 238, 1.5), (30, 252, 1.9), (16, 256, 1.2), (-30, 256, 1.6)):
        m.dej('jehla_moria', x, z, x, h * 1.7, h * 3.6, -24)
        m.ohen(x, z + 3, -8, 0.6) if False else None
    # aréna Gandalfa
    for x, z in ((-17, 272), (21, 272), (-17, 285), (21, 285), (-17, 298), (21, 298)):
        m.dej('trp_sloup_moria', x, z, 0, 1.1, kruh=1.9)
    ohne(m, 'ohniste_moria', [(-11, 278), (15, 278), (-11, 298), (15, 298)], sila=1.2)
    m.nasyp(ar, ['suti_moria', 'kosti'], 12, 2, (0.9, 1.4))
    m.dej('trp_brana_moria', 2, 304.4, pi, 1.15)
    m.opary = [[56, 72, 18], [84, 62, 10], [2, 230, 18], [-20, 246, 14], [24, 246, 14], [2, 262, 16], [2, 182, 24]]
    m.uloz([0, 6, 0], [2, 248], [-14, 216, 18, 216])


# ============================================================ Angmar
def angmar():
    m = Mapa('angmar', knihovna.KNIH, 21)
    m.prazdno = [[0, -3, 3], [-20, 312, 6], [-33, 306, 4], [-7, 306, 4]]
    a = m.sal(0, 14, 34, 46, 'skala', 0)            # Zmrzlá stezka
    a2 = m.sal(-14, 48, 36, 34, 'skala', 0)
    d1 = m.mistnost(-26, 60, -14, 80, 'skala', 0)
    t = m.sal(-20, 98, 56, 44, 'skala', 1)          # Tábor vrrků
    t2 = m.sal(-60, 100, 32, 26, 'skala', 1)
    d2 = m.mistnost(4, 92, 30, 104, 'skala', 1)
    j = m.sal(54, 104, 60, 62, 'skala', 2)          # Ledové jezero
    j2 = m.sal(94, 92, 28, 24, 'skala', 2)
    d3 = m.mistnost(50, 131, 62, 150, 'skala', 2)
    h = m.sal(50, 174, 64, 54, 'skala', 3)          # Mohylové pole
    h2 = m.sal(90, 182, 26, 24, 'skala', 3)
    d4 = m.mistnost(2, 176, 22, 188, 'skala', 3)
    b = m.sal(-20, 184, 52, 46, 'skala', 4)         # Brána Karn Dûmu
    m.mistnost(-26, 203, -14, 220, 'zed', 4)
    n = m.sal(-20, 244, 62, 54, 'zed', 5)           # Nádvoří
    n2 = m.sal(-62, 246, 30, 26, 'zed', 5)
    m.mistnost(-26, 267, -14, 284, 'zed', 5)
    k = m.sal(-20, 306, 54, 50, 'zed', 6)           # Trůn
    m.tvar(2, 46, 94, 64, 112, 17), m.tvar(2, 60, 88, 66, 118, 11)
    m.cesta([(0, -4), (0, 20), (-10, 46), (-20, 70), (-20, 96), (16, 98), (30, 100), (40, 124), (56, 140), (54, 170), (20, 182), (-20, 184), (-20, 210), (-20, 244), (-20, 275), (-20, 300)], 2.4)
    m.steny({'skala': styl_skal('angmar', prez=['utes_angmar', 'skala_angmar0'], dal2=5.0), 'zed': styl_zdi('angmar_zed')})
    # známá místa: Karn Dûm v dálce, bojovníci zmrzlí v jezeře, šibenice u tábora
    hor(m, 'carn_dum', [(-20, 408, pi, 1.7)], -4)
    for i, (x, z) in enumerate(((37, 88), (67, 119), (73, 92), (45, 121), (62, 84), (-36, 228), (-6, 258), (-34, 262))):
        m.znak('zmrzly' + str(i % 2), x, z, i * 1.3, 1.15, kruh=0.95)
    for x, z, u in ((-42, 104, 1.6), (-3, 98, -1.2), (-36, 196, 0.3), (0, 192, 2.6)):
        m.znak('sibenice', x, z, u, 1.15, kruh=0.4)
    B = ['borovice_snih', 'borovice_snih', 'mrtvy_snih']
    for q, kolik in ((a, 14), (a2, 11), (t, 10), (t2, 7), (j, 12), (j2, 6), (h, 9), (h2, 5), (b, 8)):
        m.nasyp(q, B, kolik, 1.4, (0.8, 1.25), kruh=0.55, kde='kraj', rozestup=1.0)
        m.nasyp(q, 'snih_zavej', kolik, 1, (0.8, 1.5), my=(0.7, 1.2))
        m.nasyp(q, tri('kamen_angmar'), kolik // 2 + 2, 1, (0.6, 1.7), kruh=0.9)
        m.nasyp(q, ['trava_snih', 'suti_angmar'], kolik * 2, 1, (0.8, 1.4))
    # Zmrzlá stezka
    m.dej('kmen_lezi', 7, 14, 0.5, 1, kruh=0.8), m.dej('kostra_velka', -22, 52, 0.8, 1.2, kruh=1.4)
    ohne(m, 'ohen_tabor', [(-6, 6), (8, 28), (-24, 40), (-4, 56)], 0.75, 0.8)
    m.dej('prapor_mordor', 5, 2, 0.3, 1), m.dej('prapor_mordor', -14, 62, 0.4, 1)
    # Tábor
    for x, z in ((-36, 86), (-40, 110), (-6, 112), (-3, 84), (-28, 114)):
        m.dej('stan_skreti', x, z, math.atan2(-20 - x, 98 - z), 1.25, kruh=3.1)
    ohne(m, 'ohen_tabor', [(-20, 90), (-30, 100), (-12, 104), (-60, 100), (-22, 78)], 0.75, 0.8, 1.3)
    for x, z, u in ((-44, 98, 1.57), (0, 90, 1.2)):
        m.dej('ostny', x, z, u, 1.2)
    for x, z in ((-66, 108), (-54, 92), (-68, 94)):
        m.dej('klec', x, z, x, 1.1, kruh=0.8)
    m.nasyp(t, ['kosti', 'bedna', 'sud', 'zbran_stojan'], 16, 2, (0.9, 1.2))
    m.nasyp(t2, 'kosti', 8, 2, (1, 1.5))
    # Jezero
    m.nasyp(j, ['ledovec', 'ledovec2'], 14, 1.5, (0.8, 1.5), kruh=1.2, kde='kraj')
    m.nasyp(j2, ['ledovec', 'ledovec2'], 10, 1, (0.9, 1.9), kruh=1.2, kde='kraj')
    m.dej('truhla_zlato', 101, 92, -1.6, 1.1, kruh=1)
    ohne(m, 'pochoden_moria', [(28, 92), (30, 110), (44, 128), (78, 126), (92, 86), (62, 146), (80, 80)], 2.6)
    # Mohyly
    for x, z in ((32, 160), (47, 158), (70, 162), (28, 180), (68, 184), (44, 192), (60, 196), (92, 184)):
        m.dej('mohyla', x, z, math.atan2(50 - x, 174 - z) if x < 85 else -1.6, m.r.uniform(0.9, 1.15), kruh=4.4)
    m.nasyp(h, ['menhir0', 'menhir1'], 12, 2, (0.7, 1.1), kruh=0.7)
    ohne(m, 'ohniste_morgul', [(40, 172), (60, 176), (52, 150), (24, 176), (84, 178)])
    # Brána
    m.dej('angmar_brana', -20, 206.5, pi, 1.18)
    m.kruhy += [[-26.6, 206.5, 1.8, 0], [-13.4, 206.5, 1.8, 0]]
    m.veci.append(['vrata', -20, 208, 0, 9])
    for x in (-38, -2):
        m.dej('angmar_vez', x, 202, 0, 1, kruh=2.9)
    ohne(m, 'ohniste_mordor', [(-28, 198), (-12, 198), (-36, 176), (-2, 172), (-30, 166)])
    for x, z, u in ((-34, 190, 0.2), (-7, 190, -0.2), (-30, 180, 0), (-10, 179, 0)):
        m.dej('ostny', x, z, u + pi, 1.25)
    m.dej('trebuchet', -38, 168, 0.5, 1.0, kruh=2.4)
    # Nádvoří mrtvých
    for x, z in ((-42, 226), (2, 226), (-42, 262), (2, 262)):
        m.dej('angmar_vez', x, z, 0, 0.95, kruh=2.8)
    for x, z in ((-30, 232), (-10, 232), (-30, 256), (-10, 256), (-38, 244), (-2, 244)):
        m.dej('gondor_socha', x, z, math.atan2(-20 - x, 244 - z), 0.95, tint=0.42, kruh=1.6)
    ohne(m, 'ohniste_morgul', [(-34, 238), (-6, 238), (-34, 250), (-6, 250), (-20, 262), (-20, 226), (-62, 246)])
    m.nasyp(n, ['kosti', 'suti_angmar', 'snih_zavej'], 26, 2, (0.9, 1.4))
    m.nasyp(n2, ['hrobka', 'kosti'], 9, 2, (1, 1.2), kruh=0.0)
    # Trůn
    m.dej('angmar_trun', -20, 326, pi, 1.45, kruh=4.6)
    for x, z in ((-38, 292), (-2, 292), (-40, 308), (0, 308), (-38, 324), (-2, 324)):
        m.dej('ledovec', x, z, x, 1.7, kruh=1.7)
    ohne(m, 'ohniste_morgul', [(-32, 298), (-8, 298), (-32, 318), (-8, 318)], sila=1.3)
    m.nasyp(k, ['kosti', 'snih_zavej', 'suti_angmar'], 16, 2, (1, 1.5))
    m.opary = [[0, 14, 18], [-20, 98, 24], [56, 104, 26], [50, 174, 28], [-20, 244, 26], [-20, 306, 22]]
    kolem_hor(m, 'hory_snih', 2.0, 60, 1.3, 11)
    m.uloz([0, -3, 0], [-20, 312], [-33, 306, -7, 306])


# ============================================================ Roklinka
def roklinka():
    m = Mapa('roklinka', knihovna.KNIH, 31)
    m.prazdno = [[0, -3, 3], [-10, 232, 6], [-24, 230, 4], [5, 230, 4]]
    a = m.sal(0, 14, 56, 46, 'les', 0)              # Brod
    m.mistnost(-6, 33, 6, 52, 'skala', 1)
    b = m.sal(0, 74, 44, 52, 'les', 1)              # Borová stezka
    b2 = m.sal(-38, 80, 40, 30, 'les', 1)
    m.mistnost(18, 78, 40, 90, 'skala', 1)
    z_ = m.sal(66, 88, 60, 60, 'les', 2)            # Zahrady
    z2 = m.sal(108, 80, 32, 30, 'les', 2)
    m.mistnost(60, 114, 72, 134, 'skala', 2)
    v = m.sal(66, 158, 70, 56, None, 3)             # Vodopády (terasa nad roklí)
    m.mistnost(16, 158, 35, 168, 'skala', 3)
    s = m.sal(-10, 164, 60, 44, 'elf', 4)           # Síň ohně
    s2 = m.sal(-51, 164, 32, 28, "elf", 4)
    m.mistnost(-16, 182, -4, 202, 'elf', 4)
    n = m.sal(-10, 228, 62, 60, 'elf', 5)           # Nádvoří
    # řeka u brodu
    m.tvar(2, -30, 20, 30, 12, 6.0)
    # vodopády: rokle po obou stranách a lávky
    m.styl[v] = 'skala'
    m.propast(48, 146, 101, 172, None, [(48, 146, 101, 146, 0), (48, 172, 101, 172, pi), (48, 146, 48, 172, pi / 2)], 'hrana_roklinka', 0)
    m.tvar(4, 66, 143, 66, 175, 2.9), m.tvar(4, 82, 143, 82, 175, 2.9), m.tvar(4, 74, 159, 74, 159, 7.5), m.tvar(4, 66, 159, 82, 159, 2.9)
    for x in (66, 82):
        for q in (149, 155, 163, 169):
            m.dej('elf_most', x, q, 0, 1)
    m.dej('elf_altan', 74, 159, 0, 1.15, y=0.0)
    m.kruhy += [[74 + sin(i * pi / 4 + pi / 8) * 3.3, 159 + cos(i * pi / 4 + pi / 8) * 3.3, 0.45, 0] for i in range(8)]
    # nepřátelé nesmějí do rokle: překážky podél hrany
    for x in [49.5 + i * 2.2 for i in range(24)]:
        for q, h in ((146.8, 1), (171.2, -1)):
            if min(abs(x - 66), abs(x - 82)) > 3.6:
                m.kruhy.append([round(x, 1), q + h * 0.9, 1.2, 2])
    for q in [148 + i * 2.2 for i in range(11)]:
        m.kruhy.append([48.8, round(q, 1), 1.2, 2])
    m.hrana(69.5, 159, 69.6, 159, 0, 'skala_roklinka')
    for x, h in ((56, 1.25), (74, 1.5), (92, 1.3)):
        m.dej('vodopad', x, 187.4, pi, h, h * 1.2)
    m.dej('vodopad', 103.0, 152, -pi / 2, 1.3, 1.5)
    m.cesta([(0, -4), (0, 40), (2, 70), (28, 84), (60, 88), (66, 122), (66, 144)], 2.0), m.cesta([(66, 174), (50, 178), (40, 163), (20, 163), (-10, 164), (-10, 192), (-10, 228)], 2.2)
    m.cesta([(66, 88), (104, 80)], 1.6)
    m.steny({'les': dict(dily=['strom_elf0', 'borovice0', 'borovice1', 'strom_elf1'], krok=3.4, m=(0.95, 1.35), venku=1.4, natoc=0.5, prez=['skala_roklinka0', 'utes_roklinka'], dal2=4.5), 'skala': styl_skal('roklinka', prez=['borovice1', 'utes_roklinka'], dal2=5), 'elf': styl_zdi('elf_zed', prez=['borovice0', 'strom_elf0', 'borovice1'], dal2=5)})
    # známá místa: Elrondův dům nad vodopády, rada, úlomky Narsilu
    m.dej('elf_dum', 62, 214, pi, 1.25, y=13), m.dej('elf_dum_maly', 92, 210, pi - 0.25, 1.1, y=10), m.dej('elf_dum', 44, 236, -pi / 2 - 0.3, 1.2, y=6), m.dej('elf_dum_maly', -66, 222, pi / 2, 1.2, y=5)
    m.znak('elrondova_rada', -51, 164, 0, 1.1, kruh=1.5), m.ohen(-51, 164, 2.6, 1.2)
    for i in range(10):
        f = pi / 2 + (i + 1.6) * 2 * pi / 12.2
        m.znak('elf_kreslo', -51 + sin(f) * 6.0, 164 + cos(f) * 6.0, f + pi, 1.15, kruh=0.6)
    m.znak('narsil', -10, 146.5, 0, 1.1, kruh=1.4), m.ohen(-10, 149.5, 4, 0.9)
    for q, k in ((a, 9), (b, 16), (b2, 13), (z_, 9), (z2, 7)):
        m.nasyp(q, ['strom_elf0', 'borovice0', 'strom_elf1'], k, 2, (0.8, 1.15), kruh=0.6, rozestup=1.3)
        m.nasyp(q, ['kapradi', 'trava', 'trava', 'ker'], k * 6, 1, (0.8, 1.4))
        m.nasyp(q, tri('kamen_roklinka'), k // 2, 1.5, (0.5, 1.4), kruh=0.9)
    # brod
    for x, z in ((-16, 9), (-10, 24), (13, 22), (20, 8), (-22, 25)):
        m.dej('rakosi', x, z, x, 1.2), m.dej('rakosi', x + 1.2, z + 0.7, z, 1)
    for i in range(6):
        m.dej('kamen_roklinka1', -4 + (i % 2) * 6 + m.r.uniform(-1, 1), 11 + i * 1.4, i, 0.45)
    m.dej('elf_oblouk', 0, 32, 0, 1.15), m.kruhy.extend([[-3.5, 32, 0.6, 0], [3.5, 32, 0.6, 0]])
    luc = lambda body: [(m.dej('elf_lucerna', x, z, m.r.uniform(0, 6), 1.15, kruh=0.4), m.ohen(x, z, 2.6, 0.7)) for x, z in body]
    luc([(-5, 2), (5, 28), (-5, 40), (6, 56), (-6, 70), (7, 86), (-20, 80), (-44, 74), (-50, 90), (24, 80), (36, 88)])
    # borová stezka
    for x, z in ((-12, 60), (13, 74), (-38, 82)):
        m.dej('elf_socha', x, z, math.atan2(-x, 72 - z), 1.15, kruh=1.1)
    m.dej('kmen_lezi', 12, 60, 0.9, 1.1, kruh=0.9), m.dej('parez', -14, 88, 0, 1.2, kruh=1.0)
    # zahrady: altány, fontána, živé ploty
    m.dej('fontana', 66, 88, 0, 1.25, tint=0.95, kruh=4.1)
    for x, z in ((50, 72), (84, 102), (108, 80)):
        m.dej('elf_altan', x, z, 0.3, 1.1)
        m.kruhy += [[x + sin(i * pi / 4 + pi / 8 + 0.3) * 3.2, z + cos(i * pi / 4 + pi / 8 + 0.3) * 3.2, 0.4, 0] for i in range(8)]
        m.ohen(x, z, 3.5, 0.8)
    for i in range(14):
        f = i * 2 * pi / 14
        if i % 7 not in (0, 3):
            m.dej('ker_kvet', 66 + sin(f) * 11, 88 + cos(f) * 11, f, 1.15, kruh=0.9)
    for x, z in ((78, 74), (54, 104), (80, 88), (48, 88)):
        m.dej('elf_socha', x, z, math.atan2(66 - x, 88 - z), 1.1, kruh=1.0)
    m.nasyp(z_, ['ker_kvet', 'ker'], 14, 2, (0.8, 1.2))
    luc([(58, 78), (76, 98), (74, 78), (58, 98), (66, 112), (92, 84), (116, 88), (100, 72)])
    m.dej('elf_oblouk', 66, 117, 0, 1.2), m.kruhy.extend([[62.4, 117, 0.6, 0], [69.6, 117, 0.6, 0]])
    # vodopády
    luc([(60, 142), (72, 142), (88, 142), (60, 177), (72, 177), (88, 177), (40, 158), (40, 170), (24, 160)]), m.ohen(74, 159, 3.4, 0.9)
    m.nasyp(v, ['ker', 'kapradi', 'trava'], 34, 1.5, (0.9, 1.4))
    m.nasyp(v, ['borovice0', 'strom_elf0'], 7, 2, (0.8, 1.1), kruh=0.6, kde='kraj', rozestup=1.2)
    # síň ohně
    for x in (-32, -21, -10, 1, 12):
        for z in (149, 179):
            if x != -10:
                m.dej('elf_sloup', x, z, 0, 1.5, kruh=0.95)
    ohne(m, 'ohniste_gondor', [(-10, 164)], kruh=1.6, sila=1.8, mer=1.7)
    ohne(m, 'ohniste_gondor', [(-30, 154), (10, 154), (-30, 174), (10, 174), (-52, 156), (-52, 172)])
    for x, z in ((-24, 158), (4, 170), (-24, 171), (4, 157)):
        m.dej('elf_stul', x, z, 0, 1.3, kruh=1.7)
    for x, z in ((-60, 160), (-60, 168), (-44, 154)):
        m.dej('elf_socha', x, z, math.atan2(-52 - x, 164 - z), 1.1, kruh=1.0)
    # nádvoří
    m.dej('elf_altan', -10, 248, 0, 1.6)
    m.kruhy += [[-10 + sin(i * pi / 4 + pi / 8) * 4.6, 248 + cos(i * pi / 4 + pi / 8) * 4.6, 0.55, 0] for i in range(8)]
    for x, z in ((-32, 208), (12, 208), (-34, 228), (14, 228), (-32, 248), (12, 248)):
        m.dej('elf_oblouk', x, z, math.atan2(-10 - x, 228 - z), 1.15), m.kruhy.append([x, z, 0.0, 1])
        m.kruhy += [[x + cos(math.atan2(-10 - x, 228 - z)) * s_ * 3.4, z - sin(math.atan2(-10 - x, 228 - z)) * s_ * 3.4, 0.6, 0] for s_ in (-1, 1)]
    luc([(-22, 206), (2, 206), (-26, 220), (6, 220), (-26, 238), (6, 238), (-20, 252), (0, 252)])
    m.nasyp(n, ['ker_kvet', 'trava', 'ker'], 26, 1.5, (0.8, 1.2), kde='kraj')
    m.opary = [[0, 15, 20], [74, 150, 22], [74, 168, 22], [0, 74, 16], [66, 88, 18], [-10, 228, 20]]
    kolem_hor(m, 'hory', 2.0, 62, 1.5, 11)
    m.uloz([0, -3, 0], [-10, 232], [-24, 230, 5, 230])


# ============================================================ Železný pas
def zelezny_pas():
    m = Mapa('zelezny_pas', knihovna.KNIH, 41)
    m.prazdno = [[0, -3, 3], [12, 276, 6], [0, 262, 4], [12, 295, 6]]
    a = m.sal(0, 12, 44, 40, 'skala', 0)            # Brána
    m.mistnost(-6, 28, 6, 46, 'zed', 0)
    p = m.sal(0, 74, 74, 64, 'skala', 1)            # Vykácené pole
    p2 = m.sal(-52, 82, 38, 30, 'skala', 1)
    m.mistnost(33, 76, 56, 88, 'skala', 2)
    j = m.sal(84, 88, 64, 64, 'skala', 2)           # Jámy
    m.mistnost(78, 116, 90, 136, 'skala', 2)
    k = m.sal(84, 156, 62, 48, 'zed', 3)            # Kovárny
    k2 = m.sal(126, 158, 30, 28, 'zed', 3)
    m.mistnost(36, 152, 57, 164, 'zed', 4)
    l = m.sal(12, 158, 56, 50, 'skala', 4)          # Líheň
    l2 = m.sal(-28, 160, 32, 26, 'skala', 4)
    m.mistnost(6, 179, 18, 198, 'zed', 5)
    z_ = m.sal(12, 216, 56, 44, 'zed', 5)           # Zbrojnice
    m.mistnost(6, 234, 18, 254, 'zed', 5)
    o = m.sal(12, 286, 76, 72, 'zed', 6)            # Orthank
    # jámy v zemi (dá se přes ně přeletět i přejít)
    jamy = [(72, 78, 6.5), (98, 74, 6), (96, 100, 7), (70, 104, 5), (-14, 82, 4.5), (18, 92, 5), (-6, 300, 5), (32, 302, 5)]
    for x, z, r in jamy:
        m.tvar(3, x, z, x, z, r), m.vzduch(x - r - 3, z - r - 3, x + r + 3, z + r + 3)
        n = 8
        for i in range(n):
            f = i * 2 * pi / n
            m.dej('skala_pas' + str(i % 3), x + sin(f) * (r + 0.6), z + cos(f) * (r + 0.6), f + pi, r / 5.2, 1.0, -9.2)
            m.kruhy.append([round(x + sin(f) * r * 0.62, 2), round(z + cos(f) * r * 0.62, 2), round(r * 0.42, 2), 2])
        m.kruhy.append([x, z, r * 0.6, 2])
        m.ohen(x, z, -4.5, 1.6)
        for i in range(3):
            f = i * 2.1 + x
            m.dej('ostny', x + sin(f) * (r + 1.4), z + cos(f) * (r + 1.4), f, 0.8)
    m.tvar(2, 58, 172, 110, 174, 2.2), m.tvar(2, 110, 174, 134, 168, 2.0)  # žlab s taveninou
    m.cesta([(0, -4), (0, 36), (0, 70), (34, 82), (56, 82), (84, 88), (84, 126), (84, 154), (46, 158), (12, 158), (12, 190), (12, 216), (12, 244), (12, 280)], 2.4)
    m.steny({'skala': styl_skal('pas', prez=['utes_pas', 'skala_pas0'], dal2=5), 'zed': styl_zdi('pas_zed')})
    # známá místa: sloupy s bílou rukou, palantír, jeřáby nad jámami, přehrada
    m.znak('sloup_ruka', -6, 9, 0.2 + pi, 1, kruh=1.1), m.znak('sloup_ruka', 6, 9, -0.2 + pi, 1, kruh=1.1)
    m.znak('palantir', -2, 292, pi, 1.25, kruh=1.5), m.ohen(-2, 290, 3, 1.0)
    m.znak('jerab', 97, 85.5, pi, 1.0, kruh=1.9), m.znak('jerab', 72, 89.5, pi, 1.0, kruh=1.9), m.znak('jerab', 70, 114.5, pi, 1.0, kruh=1.9)
    m.znak('hraz', -69.6, 82, pi / 2, 1.3)
    # brána
    m.dej('angmar_brana', 0, 30, pi, 1.05, tint=0.75), m.kruhy.extend([[-6.2, 30, 1.6, 0], [6.2, 30, 1.6, 0]])
    m.veci.append(['vrata', 0, 31.5, 0, 9])
    for x in (-13, 13):
        m.dej('komin', x, 26, 0, 1.3, kruh=1.9), m.dej('prapor_pas', x * 0.7, 24, 0, 1.2)
    ohne(m, 'ohniste_mordor', [(-8, 20), (8, 20), (-14, 4), (14, 4)])
    m.nasyp(a, ['suti_pas', 'bedna', 'trava_sucha', 'parez'], 22, 1.5, (0.8, 1.2))
    # vykácené pole
    m.nasyp(p, ['trosky_pas', 'vuz', 'vuz_rozbity', 'trosky_pas'], 6, 5, (0.95, 1.1), kruh=2.7), m.nasyp(p, 'prapor_pas', 5, 3, (0.9, 1.1), kruh=0.4)
    m.nasyp(p, 'parez', 26, 2, (0.7, 1.3), kruh=1.0)
    m.nasyp(p, ['kmen_lezi', 'mrtvy0'], 14, 2, (0.8, 1.2), kruh=0.9)
    m.nasyp(p, ['trava_sucha', 'suti_pas'], 40, 1, (0.8, 1.4))
    m.nasyp(p2, ['parez', 'kmen_lezi'], 12, 2, (0.8, 1.3), kruh=1.0)
    for x, z in ((-26, 58), (26, 60), (-28, 96), (-56, 88)):
        m.dej('stan_uruk', x, z, math.atan2(-x, 74 - z), 1.3, kruh=3.2)
    ohne(m, 'ohen_tabor', [(-18, 62), (16, 66), (-20, 92), (4, 98), (28, 82), (-48, 78), (-60, 78), (48, 80)], 0.75, 0.8, 1.2)
    m.dej('kolo', 28, 98, 0.6, 1.1, kruh=2.3)
    # jámy: lešení, kola, komíny
    for x, z, u in ((84, 66, 0), (108, 88, pi / 2), (60, 92, pi / 2), (84, 112, 0), (62, 68, 0.6)):
        m.dej('leseni', x, z, u, 1.2, kruh=2.2)
    for x, z in ((86, 78), (108, 112)):
        m.dej('kolo', x, z, x, 1.2, kruh=2.4)
    for x, z in ((58, 114), (112, 64), (90, 116)):
        m.dej('komin', x, z, 0, 1.4, kruh=2.0), m.ohen(x, z + 2, 1.0, 0.8)
    for x, z in ((84, 90), (78, 98), (102, 86)):
        m.dej('retez', x, z, x, 1.3)
    m.nasyp(j, ['vuz', 'zataras', 'vuz_rozbity'], 4, 4, (1, 1.1), kruh=2.3)
    m.nasyp(j, ['sud', 'bedna', 'suti_pas', 'zbran_stojan'], 26, 1.5, (0.9, 1.3))
    ohne(m, 'ohniste_mordor', [(78, 86), (62, 80), (104, 104), (82, 122), (92, 122)])
    # kovárny
    for x in (62, 74, 94, 106):
        m.dej('pec_pas', x, 178.2, pi, 1.25, kruh=2.9), m.ohen(x, 174, 1.9, 1.5)
    for x in (62, 106):
        m.dej('pec_pas', x, 134.6, 0, 1.25, kruh=2.9), m.ohen(x, 138.8, 1.9, 1.5)
    m.dej('lavopad', 139.4, 158, -pi / 2, 1.2, 1.0), m.ohen(136, 158, 3, 2)
    for x, z in ((68, 146), (80, 164), (96, 148), (106, 160), (70, 160), (120, 152), (128, 166)):
        m.dej('kovadlina', x, z, x, 1.35, kruh=0.85)
    for x, z in ((74, 150), (90, 160), (100, 154), (66, 154)):
        m.dej('retez', x, z, x, 1.3)
    for x, z in ((84, 148), (72, 168 - 14)):
        m.dej('kolo', x, z - 6, 0.1, 0.95, kruh=2.0)
    m.nasyp(k, ['zbran_stojan', 'bedna', 'sud'], 14, 1.6, (1, 1.2), kruh=0.75, kde='kraj')
    # líheň
    m.nasyp(l, 'kokon_uruk', 30, 0.4, (0.95, 1.4), kruh=0.95, kde='kraj', rozestup=0.2)
    m.nasyp(l2, 'kokon_uruk', 14, 0.4, (0.95, 1.5), kruh=0.95, kde='kraj', rozestup=0.2)
    m.nasyp(l, 'jehla_pas', 6, 5, (0.8, 1.2), kruh=1.5)
    m.nasyp(l, ['suti_pas', 'krapnik_pas', 'kosti'], 24, 2, (0.9, 1.3))
    ohne(m, 'ohniste_mordor', [(-4, 146), (28, 148), (-4, 172), (28, 170), (12, 158), (-28, 160)])
    # zbrojnice
    for z in (202, 210, 222, 230):
        for x in (-8, -2, 26, 32):
            m.dej('zbran_stojan', x, z, 0, 1.35, kruh=0.9)
    for x, z in pary(9, (0, 0)):
        pass
    for x, z in ((2, 206), (22, 206), (2, 226), (22, 226)):
        m.dej('komin', x, z, 0, 0.9, kruh=1.3)
    ohne(m, 'ohniste_mordor', [(-10, 216), (34, 216), (6, 200), (18, 200), (6, 232), (18, 232)])
    m.nasyp(z_, ['bedna', 'sud'], 14, 1.5, (1, 1.3), kruh=0.8, kde='kraj')
    # Orthank
    m.dej('orthank', 12, 306, pi, 1.35, kruh=5.6)
    ohne(m, 'ohniste_mordor', [(-14, 262), (38, 262), (-18, 284), (42, 284), (-14, 312), (38, 312), (5, 299), (19, 299)], sila=1.2)
    for x, z in ((-20, 256), (44, 256), (-20, 316), (44, 316)):
        m.dej('kolo', x, z, x, 1.05, kruh=2.2)
    for x, z in ((-8, 270), (32, 270)):
        m.dej('komin', x, z, 0, 1.2, kruh=1.8)
    m.nasyp(o, ['parez', 'suti_pas', 'prapor_pas', 'bedna'], 26, 2, (0.8, 1.2))
    m.opary = [[84, 88, 26], [0, 74, 26], [84, 156, 20], [12, 158, 20], [12, 286, 28]]
    kolem_hor(m, 'hory', 2.0, 60, 1.4, 11)
    m.uloz([0, -3, 0], [12, 276], [0, 262, 12, 295])


# ============================================================ Fangorn
def fangorn():
    m = Mapa('fangorn', knihovna.KNIH, 51)
    m.prazdno = [[0, -3, 3], [0, 236, 6], [-14, 232, 4], [14, 232, 4]]
    a = m.sal(0, 12, 46, 42, 'les', 0)
    m.mistnost(-6, 29, 6, 46, 'les', 0)
    b = m.sal(-6, 70, 58, 56, 'les', 1)             # Stará stezka
    b2 = m.sal(36, 66, 36, 30, 'les', 1)
    m.mistnost(-56, 72, -31, 84, 'les', 1)
    c = m.sal(-78, 84, 54, 56, 'les', 2)            # Entí koupel
    c2 = m.sal(-118, 80, 36, 32, 'les', 2)
    m.mistnost(-82, 108, -70, 128, 'les', 2)
    d = m.sal(-76, 152, 62, 56, 'les', 3)           # Temný háj
    d2 = m.sal(-122, 158, 40, 34, 'les', 3)
    m.mistnost(-49, 150, -26, 162, 'les', 3)
    e = m.sal(0, 160, 62, 62, 'les', 4)             # Kamenný kruh
    m.mistnost(-6, 187, 6, 208, 'les', 4)
    f_ = m.sal(0, 236, 70, 64, 'les', 5)            # Studánkov
    m.tvar(2, -88, 78, -70, 92, 6.5), m.tvar(2, -70, 92, -62, 96, 4), m.tvar(2, -116, 84, -88, 80, 2.6)
    m.tvar(2, -24, 256, 22, 258, 5), m.tvar(2, 22, 258, 30, 240, 3)
    m.cesta([(0, -4), (0, 38), (-4, 70), (-34, 78), (-60, 78), (-64, 104), (-76, 118), (-76, 150), (-40, 156), (0, 160), (0, 198), (0, 232)], 2.0)
    m.cesta([(-4, 70), (36, 66)], 1.6), m.cesta([(-76, 150), (-120, 158)], 1.5)
    m.steny({'les': dict(dily=['stena_lesa0', 'stena_lesa1'], krok=6.0, sire=6.6, m=(1, 1.1), my=(1.0, 1.35), venku=0.9, natoc=0.15, uzsi='mrtvy0', sire_uzsi=2.2, prez=['prastary1', 'stena_lesa0', 'prastary0'], dal2=5)})
    # známá místa: Entí sněm kolem kamenného kruhu, hromada skřetů po Rohirech, nádoby se svítící vodou
    for i, (x, z) in enumerate(((25, 160), (22.5, 172), (22.5, 148), (12.5, 137), (-12.5, 137), (-23, 172), (-11, 184), (11, 184))):
        m.znak('entmut' + str(i % 2), x, z, math.atan2(-x, 160 - z), 0.9 + 0.12 * (i % 3), kruh=1.8)
    m.znak('hromada_skretu', 14, 17, -0.6, 1.0, kruh=2.6), m.ohen(14, 17, 2.2, 1.2), m.znak('hromada_skretu', 44, 71, 2.0, 0.9, kruh=2.4)
    for i, (x, z) in enumerate(((-21, 230), (21, 224), (-12, 254), (12, 255), (-26, 236))):
        m.znak('enti_misa_zelena' if i % 2 else 'enti_misa_zlata', x, z, 0, 1.1, kruh=1.2), m.ohen(x, z, 3.2, 0.7)
    for q, k in ((a, 5), (b, 11), (b2, 4), (c, 7), (c2, 4), (d, 15), (d2, 6), (e, 5), (f_, 8)):
        od = len(m.kruhy)
        m.nasyp(q, ['prastary0', 'prastary1', 'prastary2'], k, 4, (0.75, 1.1), kruh=1.6, rozestup=1.8)
        m.nasyp(q, ['mrtvy0', 'mrtvy1'], k, 2, (0.9, 1.3), kruh=0.6, rozestup=1.2)
        m.stromy += [[x, z, r] for x, z, r, v in m.kruhy[od:]]
        m.nasyp(q, ['kapradi', 'kapradi', 'trava', 'ker'], k * 8 + 14, 1, (0.9, 1.6))
        m.nasyp(q, ['houby', 'houby_svit'], k + 2, 1, (0.9, 1.9))
        m.nasyp(q, ['kmen_lezi', 'parez', 'kamen_fangorn0', 'kamen_fangorn1'], k // 2 + 3, 2, (0.8, 1.4), kruh=0.9)
    for x, z, u in ((0, 34, 0), (-42, 78, pi / 2), (-76, 118, 0), (-37, 156, pi / 2), (0, 198, 0), (19, 66, pi / 2), (-99, 80, pi / 2), (-105, 158, pi / 2)):
        m.dej('korenovy_oblouk', x, z, u, 1.45, 1.35)
    # Entí koupel: mísy se světlem
    for x, z in ((-96, 70), (-58, 72), (-92, 100), (-116, 76), (-126, 86)):
        m.dej('fontana', x, z, 0, 0.62, tint=0.42, kruh=2.1), m.ohen(x, z, 2.2, 0.55)
    # světla: svítící houby a ohníčky, které tu nechali skřeti
    ohne(m, 'ohen_tabor', [(8, 6), (-10, 22), (10, 56), (-20, 62), (-14, 88), (42, 60), (30, 76), (-68, 106), (-60, 138), (-92, 144), (-78, 166), (-120, 150), (-44, 156), (-18, 144), (18, 144), (-18, 178), (18, 178), (0, 200), (-22, 216), (22, 216), (-26, 244), (26, 228)], 0.75, 0.8, 1.15)
    # Kamenný kruh
    for i in range(12):
        f = i * pi / 6 + pi / 12
        m.dej('menhir0' if i % 3 else 'menhir1', sin(f) * 17, 160 + cos(f) * 17, f, 1.5, kruh=1.3)
    m.dej('hrobka', 0, 160, 0.4, 1.4, tint=1.2, kruh=2.1)
    # Studánkov: vodopád a kamenný stůl
    m.dej('vodopad', 0, 266.6, pi, 1.6, 0.95), m.dej('vodopad', 9, 266.8, pi, 1.0, 0.8)
    for x in (-18, 18):
        m.dej('prastary2', x, 262, x, 1.2, kruh=2.0)
    m.dej('hrobka', 14, 246, 0.6, 1.1, tint=1.2, kruh=1.7)
    m.opary = [[0, 12, 16], [-6, 70, 22], [-78, 84, 22], [-76, 152, 26], [0, 160, 22], [0, 236, 24], [-120, 158, 14]]
    m.dej('korenovy_oblouk', 28, 234, pi / 2, 1.3, 1.3)
    m.uloz([0, -3, 0], [0, 236], [-14, 232, 27, 234])


# ============================================================ Erebor
def erebor():
    m = Mapa('erebor', knihovna.KNIH, 61)
    m.prazdno = [[0, -3, 3], [0, 312, 6], [-14, 306, 4], [14, 306, 4]]
    a = m.sal(0, 10, 40, 38, 'zed', 0)              # Přední brána
    m.mistnost(-6, 25, 6, 44, 'zed', 0)
    b = m.sal(0, 72, 56, 64, 'zed', 1)              # Síň králů
    b2 = m.sal(-42, 74, 36, 26, 'zed', 1)
    m.mistnost(24, 80, 48, 92, 'zed', 1)
    c = m.sal(76, 90, 64, 64, 'zed', 2)             # Lávové hutě
    m.mistnost(70, 118, 82, 138, 'zed', 2)
    d = m.sal(76, 160, 58, 52, 'skala', 3)          # Královské doly
    d2 = m.sal(116, 164, 30, 28, 'skala', 3)
    m.mistnost(24, 154, 51, 166, 'zed', 3)
    e = m.sal(0, 162, 56, 58, 'zed', 4)             # Trůnní síň
    m.mistnost(-6, 187, 6, 208, 'zed', 4)
    f_ = m.sal(0, 226, 50, 44, 'zed', 5)            # Strážnice
    f2 = m.sal(38, 228, 34, 26, 'zed', 5)
    m.mistnost(-7, 244, 7, 266, 'zed', 5)
    g = m.sal(0, 306, 96, 88, 'poklad', 6)          # Šmakův poklad
    m.tvar(2, 50, 70, 100, 72, 3.2), m.tvar(2, 100, 72, 102, 110, 3.0), m.tvar(2, 62, 106, 100, 108, 3.0), m.tvar(2, 52, 72, 54, 80, 2.6)
    m.tvar(2, -42, 290, -40, 330, 3), m.tvar(2, 42, 290, 40, 330, 3)
    for x, z, r in ((-28, 292, 9), (26, 288, 8), (-24, 322, 10), (28, 324, 11), (0, 338, 10), (0, 300, 11)):
        m.tvar(1, x, z, x, z, 0.1)
    m.cesta([(0, -4), (0, 34), (0, 72), (22, 86), (50, 88), (76, 90), (76, 128), (76, 160), (38, 160), (0, 160), (0, 198), (0, 226), (0, 262), (0, 278)], 2.6)
    m.steny({'zed': styl_zdi('trp_zed_erebor', 'trp_uzka_erebor'), 'skala': styl_skal('erebor'), 'poklad': dict(dily=['trp_zed_erebor'], krok=8.0, sire=6.0, m=(1, 1), my=(1.5, 1.5), venku=0.1, uzsi='trp_uzka_erebor', sire_uzsi=2.0)})
    # známá místa: zlatá socha krále, větrná kuše s černým šípem
    m.znak('thror_zlaty', 0, 97.5, pi, 2.0, kruh=3.4), m.ohen(0, 92, 2, 1.0)
    m.znak('cerny_sip', -12.5, 226, pi / 4, 1.0, kruh=1.5)
    for x, z, u in ((0, 28.4, 0), (0, 41, 0), (27, 86, pi / 2), (45.2, 86, pi / 2), (76, 121.6, 0), (76, 135, 0), (48.4, 160, pi / 2), (27, 160, pi / 2), (0, 190.4, 0), (0, 205, 0), (0, 247.5, 0)):
        m.dej('trp_brana_erebor', x, z, u, 1.12)
    m.dej('trp_brana_erebor', 0, 263.2, 0, 1.25)
    m.veci.append(['vrata', 0, 256, 0, 9])
    # Přední brána
    for x in (-13, 13):
        m.dej('trp_socha_erebor', x, 22, pi, 1.15, kruh=2.2)
    for x, z in pary(12, (2,)):
        m.dej('trp_sloup_erebor', x, z, 0, 1, kruh=1.7)
    ohne(m, 'ohniste_erebor', pary(7, (-2, 20)))
    m.nasyp(a, ['suti_erebor', 'zlato_hromada', 'kosti', 'zbran_stojan'], 12, 2, (0.7, 1.0))
    # Síň králů
    for z in (46, 58, 72, 98):
        for s in (-1, 1):
            m.dej('trp_socha_erebor', s * 21, z, -s * pi / 2, 1.3, kruh=2.4)
    for z in (52, 65, 79, 95):
        for s in (-1, 1):
            m.dej('trp_sloup_erebor', s * 11, z, 0, 1.1, kruh=1.9)
    ohne(m, 'ohniste_erebor', pary(15.5, (52, 65, 79, 95)))
    m.dej('zlato_hromada', 5, 60, 0, 0.9), m.dej('zlato_hromada', -6, 90, 0, 1.1)
    for x, z in ((-52, 68), (-52, 80), (-42, 74)):
        m.dej('hrobka', x, z, pi / 2, 1.5, tint=0.95, kruh=2.1)
    ohne(m, 'pochoden_erebor', [(-34, 64), (-34, 84), (-56, 74)], 2.6), m.dej('truhla_zlato', -57, 64, 0.8, 1.2, kruh=1)
    # Lávové hutě
    for x in (56, 68, 84, 96):
        m.dej('pec_erebor', x, 60.6, 0, 1.25, kruh=2.9), m.ohen(x, 64.6, 1.9, 1.5)
    for z in (80, 98):
        m.dej('lavopad', 107.4, z, -pi / 2, 1.1, 0.95), m.ohen(104, z, 3, 2)
    for x, z in ((60, 84), (90, 84), (60, 98), (90, 98), (76, 78), (76, 102)):
        m.dej('trp_sloup_erebor', x, z, 0, 1.1, kruh=1.9)
    for x, z in ((66, 80), (84, 78), (66, 98), (84, 102), (92, 92), (54, 92)):
        m.dej('kovadlina', x, z, x, 1.4, kruh=0.85)
    for x, z in ((70, 84), (82, 86), (68, 94), (86, 96), (62, 74), (94, 76)):
        m.dej('retez', x, z, x, 1.3)
    m.nasyp(c, ['zbran_stojan', 'bedna', 'sud', 'vozik'], 16, 1.6, (1, 1.25), kruh=0.9, kde='kraj')
    m.ohen(60, 71, 0.6, 1.5), m.ohen(78, 71, 0.6, 1.5), m.ohen(101, 90, 0.6, 1.5), m.ohen(80, 107, 0.6, 1.5)
    # Doly
    m.nasyp(d, 'jehla_erebor', 7, 4, (0.9, 1.3), kruh=1.5)
    m.nasyp(d, ['krystaly_zelene', 'krystaly_rude', 'krystaly_mithril'], 14, 1.5, (0.9, 1.7), kruh=0.85, kde='kraj')
    m.nasyp(d2, ['krystaly_mithril', 'zlato_hromada'], 9, 1.5, (1.0, 1.6), kruh=0.85, kde='kraj')
    for x, z, u in ((58, 144, pi / 2), (90, 146, pi / 2), (62, 180, pi / 2), (92, 180, pi / 2), (112, 164, pi / 2)):
        m.dej('koleje', x, z, u, 1), m.dej('vozik', x + 1.5, z, u, 1.15, kruh=1.2)
    for x in (56, 74, 92):
        m.dej('vyztuha', x, 152 if x != 74 else 172, 0, 1.4)
    m.nasyp(d, ['suti_erebor', 'krapnik_erebor'], 22, 1.5, (0.9, 1.4))
    ohne(m, 'pochoden_erebor', [(54, 150), (98, 152), (66, 168), (90, 172), (76, 142), (112, 156), (122, 172), (52, 174)], 2.6)
    # Trůnní síň
    m.dej('trun_erebor', -19, 162, pi / 2, 1.15, kruh=4.8)
    for z in (140, 151, 173, 184):
        for s in (-1, 1):
            m.dej('trp_sloup_erebor', s * 13, z, 0, 1.12, kruh=1.9)
    for x, z in ((-22, 142), (-22, 182), (22, 142), (22, 182)):
        m.dej('trp_socha_erebor', x, z, math.atan2(-x, 162 - z), 1.4, kruh=2.5)
    ohne(m, 'ohniste_erebor', [(-12, 156), (-12, 168), (7, 145), (-7, 145), (7, 179), (-7, 179), (20, 152), (20, 172)])
    m.nasyp(e, ['zlato_hromada', 'truhla_zlato', 'suti_erebor'], 9, 3, (0.8, 1.1))
    # Strážnice
    for x, z in ((-14, 214), (14, 214), (-14, 238), (14, 238)):
        m.dej('trp_sloup_erebor', x, z, 0, 1.1, kruh=1.9)
    for z in (212, 220, 232, 240):
        m.dej('zbran_stojan', -22, z, pi / 2, 1.4, kruh=1.0)
    ohne(m, 'ohniste_erebor', [(-8, 210), (8, 210), (-20, 226), (18, 224), (-8, 241), (8, 241)])
    for x, z in ((46, 222), (46, 234), (34, 238), (34, 218)):
        m.dej('truhla_zlato', x, z, math.atan2(38 - x, 228 - z), 1.4, kruh=1.1)
    m.dej('zlato_hromada', 40, 228, 0, 1.2), ohne(m, 'pochoden_erebor', [(52, 228), (30, 222)], 2.6)
    # Poklad
    for x in (-36, -18, 18, 36):
        for z in (274, 340):
            m.dej('trp_sloup_erebor', x, z, 0, 1.5, kruh=2.5)
    for x, z in ((-36, 306), (36, 306)):
        m.dej('trp_socha_erebor', x, z, -x / abs(x) * pi / 2, 1.9, kruh=3.4)
    for x, z, k in ((-24, 284, 0.8), (22, 282, 0.7), (-24, 328, 1.0), (24, 330, 1.05), (0, 341, 0.95), (-40, 344, 0.8), (41, 344, 0.8), (42, 272, 0.6), (-42, 272, 0.6)):
        m.dej('zlato_kopec', x, z, x, k, k * 1.1, kruh=5.2 * k)
    m.nasyp(g, ['zlato_hromada', 'truhla_zlato'], 34, 3, (0.9, 1.6)), m.nasyp(g, 'zlato_hromada', 60, 1, (2.0, 3.6), my=(0.7, 1.1), rozestup=0)
    ohne(m, 'pochoden_erebor', [(-10, 268), (10, 268), (-44, 306), (44, 306), (-12, 344), (12, 344)], 2.6, sila=1.4)
    for x in (-41, 41):
        for z in (292, 310, 328):
            m.ohen(x, z, 0.6, 1.7)
    m.opary = [[76, 90, 22], [0, 306, 34], [76, 160, 18]]
    m.uloz([0, -3, 0], [0, 312], [-14, 306, 14, 306])


# ============================================================ Cirith Ungol
def cirith_ungol():
    m = Mapa('cirith_ungol', knihovna.KNIH, 71)
    m.prazdno = [[0, -3, 3], [0, 240, 6], [-12, 236, 4], [14, 240, 4]]
    a = m.sal(0, 14, 26, 48, 'skala', 0)            # Schody
    m.mistnost(-6, 34, 6, 50, 'skala', 0)
    b = m.sal(-4, 66, 40, 36, 'skala', 1)           # Ústí
    m.mistnost(-44, 62, -20, 72, 'skala', 2)
    c1 = m.sal(-54, 74, 28, 34, 'skala', 2)         # Pavoučí chodby – bludiště
    m.mistnost(-60, 87, -50, 108, 'skala', 2)
    c2 = m.sal(-50, 120, 40, 28, 'skala', 2)
    m.mistnost(-34, 114, -10, 124, 'skala', 2)
    c3 = m.sal(2, 116, 30, 32, 'skala', 2)
    m.mistnost(-2, 80, 8, 104, 'skala', 2)          # zkratka zpět k ústí
    c4 = m.sal(-83, 118, 34, 24, 'skala', 2)        # slepá
    m.mistnost(-3, 128, 7, 148, 'skala', 3)
    d = m.sal(2, 170, 56, 52, 'skala', 3)           # Líheň
    d2 = m.sal(-40, 172, 32, 28, 'skala', 3)
    m.mistnost(26, 164, 50, 176, 'skala', 3)
    v = m.sal(78, 170, 62, 54, 'zed', 4)            # Skřetí věž
    v2 = m.sal(120, 172, 28, 26, 'zed', 4)
    m.mistnost(72, 193, 84, 214, 'skala', 4)
    k = m.sal(78, 236, 56, 50, 'skala', 5)          # Síň kostí
    k2 = m.sal(118, 238, 30, 26, 'skala', 5)
    m.mistnost(30, 232, 54, 244, 'skala', 5)
    o = m.sal(0, 238, 66, 62, 'skala', 6)           # Doupě
    m.cesta([(0, -4), (0, 40), (-4, 64), (-30, 67), (-54, 74), (-55, 98), (-50, 118), (-20, 119), (2, 118), (2, 140), (2, 168), (38, 170), (78, 170), (78, 204), (78, 236), (42, 238), (4, 238)], 1.8)
    m.cesta([(3, 108), (3, 78)], 1.5)
    m.steny({'skala': styl_skal('ungol'), 'zed': styl_zdi('mordor_zed')})
    # známá místa: klikaté schody ve skále, Hlídači u brány, věž nad průsmykem, Galadrielino světlo
    m.znak('schody_ungol', -11.6, 14, pi / 2, 1.0), m.znak('schody_ungol', 11.6, 22, -pi / 2, 1.0)
    m.znak('strazce', 50.5, 161.5, -pi / 2, 1.05, kruh=2.0), m.znak('strazce', 50.5, 178.5, -pi / 2, 1.05, kruh=2.0)
    m.ohen(47, 163, 3, 1.0), m.ohen(47, 177, 3, 1.0)
    m.dej('vez_ungol', 80, 128, 0, 1.15, y=-1)
    m.znak('galadrielino_svetlo', -59, 125, 0, 1.1, kruh=0.9), m.ohen(-59, 125, 2.2, 1.3)
    V = [a, b, c1, c2, c3, c4, d, d2, k, k2, o]
    for q in V:
        x0, z0, x1, z1 = m.M[q]
        p = (x1 - x0) * (z1 - z0) / 1000
        m.nasyp(q, ['krapnik_ungol', 'suti_ungol', 'kosti'], int(9 * p) + 5, 1.5, (0.9, 1.5))
        m.nasyp(q, tri('kamen_ungol'), int(4 * p) + 3, 1, (0.8, 2.0), kruh=0.9, kde='kraj')
        if q != a:
            m.nasyp(q, 'jehla_ungol', int(3 * p) + 1, 4, (0.8, 1.35), kruh=1.5)
            m.nasyp(q, 'pavuciny_visi', int(6 * p) + 3, 2, (1.0, 1.7), kde='vse')
            m.nasyp(q, 'kokon_visi', int(6 * p) + 3, 2, (0.9, 1.3), kde='vse')
            for i in range(int(3 * p) + 3):
                s = m.r.random() < 0.5
                x, z = m.r.uniform(x0 + 4, x1 - 4), z0 + 0.7 if s else z1 - 0.7
                if not any(j != q and r[0] - 3 < x < r[2] + 3 and r[1] - 3 < z < r[3] + 3 for j, r in enumerate(m.M)):
                    m.dej('pavucina', x, z, 0 if s else pi, m.r.uniform(1.2, 1.9))
    # schody
    for i in range(9):
        m.dej('schod_skala', 0, 6 + i * 3.4, 0, 1)
    ohne(m, 'pochoden_moria', [(-8, 0), (8, 14), (-8, 28), (-7, 52), (8, 60), (-16, 78), (-62, 62), (-46, 84), (-64, 112), (-38, 130), (-96, 112), (10, 106), (-8, 126), (-16, 152), (20, 154), (-18, 188), (22, 186), (-46, 180), (-4, 170), (40, 165)], 2.6)
    # sítě přes cestu a vajíčka
    for x, z, u, w in ((-32, 67, pi / 2, 9), (-55, 97, 0, 9), (-22, 119, pi / 2, 9), (3, 92, 0, 9), (2, 138, 0, 9), (38, 170, pi / 2, 11), (42, 238, pi / 2, 11), (-70, 118, pi / 2, 9)):
        m.veci.append(['sit', x, z, u, w])
    for x, z in ((-60, 80), (-40, 112), (-94, 122), (-88, 110), (-14, 160), (16, 184), (-12, 184), (18, 158), (-46, 164), (-34, 180), (-22, 222), (22, 256), (-24, 254), (20, 220)):
        m.veci.append(['kokon', x, z, x, 0])
    # skřetí věž
    m.dej('morgul_vez_mala', 78, 178, 0, 1.4, tint=0.45, kruh=4.3)
    for x, z in ((56, 152), (100, 152), (56, 190), (100, 190)):
        m.dej('komin', x, z, 0, 1.2, tint=0.8, kruh=1.8)
    for x, z, u in ((62, 160, 0.3), (94, 158, -0.4), (92, 184, 2.8)):
        m.dej('stan_skreti', x, z, u, 1.15, kruh=2.9)
    ohne(m, 'ohniste_mordor', [(66, 170), (90, 170), (78, 156), (70, 188), (86, 188), (54, 170), (120, 164), (120, 180)])
    m.nasyp(v, ['bedna', 'sud', 'kosti', 'zbran_stojan', 'klec'], 24, 2, (0.9, 1.2))
    m.nasyp(v2, ['truhla_zlato', 'bedna', 'klec', 'zbran_stojan'], 9, 2, (1, 1.2), kruh=0.8, kde='kraj')
    # síň kostí
    for x, z, u in ((62, 224, 0.4), (92, 226, 2.0), (90, 250, 4.0), (64, 250, 5.4), (118, 238, 1.2)):
        m.dej('kostra_velka', x, z, u, 1.5, kruh=1.7)
    m.nasyp(k, 'kosti', 30, 1.5, (1, 1.8))
    ohne(m, 'ohniste_morgul', [(78, 220), (62, 238), (96, 238), (78, 254), (126, 232)])
    # doupě
    m.nasyp(o, 'kosti', 22, 2, (1, 1.8)), m.dej('kostra_velka', -18, 240, 1.0, 1.7, kruh=1.8), m.dej('kostra_velka', 14, 224, 3.0, 1.6, kruh=1.8)
    ohne(m, 'ohniste_morgul', [(-26, 216), (26, 216), (-26, 262), (26, 262), (0, 264), (28, 240)], sila=1.2)
    m.opary = [[0, 14, 14], [-4, 66, 18], [-50, 100, 20], [2, 116, 14], [2, 170, 24], [78, 236, 22], [0, 238, 28]]
    m.uloz([0, -3, 0], [0, 240], [-12, 236, 14, 240])


# ============================================================ Minas Morgul
def minas_morgul():
    m = Mapa('minas_morgul', knihovna.KNIH, 81)
    m.prazdno = [[0, -3, 3], [0, 334, 6], [-14, 326, 4], [14, 326, 4]]
    a = m.sal(0, 14, 44, 46, 'skala', 0)            # Údolí
    m.mistnost(-6, 33, 6, 52, 'skala', 0)
    a2 = m.sal(-36, 18, 36, 28, 'skala', 0)
    b = m.sal(0, 78, 72, 60, 'skala', 1)            # Louka
    b2 = m.sal(50, 80, 36, 32, 'skala', 1)
    m.mistnost(-6, 104, 6, 120, 'skala', 1)
    p = m.sal(0, 126, 40, 18, 'skala', 2)           # před mostem
    m.mistnost(-3.7, 129, 3.7, 183, None, 2)        # Bílý most
    t = m.sal(0, 194, 60, 32, 'nizka', 3)           # Brána, za ní je vidět město
    m.mistnost(-6, 206, 6, 228, 'zed', 3)
    d = m.sal(0, 254, 70, 60, 'dum', 4)             # Dolní město
    d2 = m.sal(-52, 256, 38, 34, 'dum', 4)
    d3 = m.sal(52, 250, 38, 34, 'dum', 4)
    m.mistnost(-6, 280, 6, 300, 'zed', 4)
    v = m.sal(0, 332, 78, 72, 'dum', 5)             # Věž měsíce
    m.propast(-44, 134, 44, 179, 'propast', [(-22, 134, 22, 134, 0), (-32, 179, 32, 179, pi)], 'hrana_morgul')
    m.tvar(4, 0, 131, 0, 182, 3.5)
    for i in range(8):
        m.dej('morgul_most', 0, 136.5 + i * 5.8, 0, 1)
    m.tvar(2, -34, 82, -10, 92, 3.2), m.tvar(2, 14, 62, 34, 68, 3.0), m.tvar(2, -50, 14, -40, 26, 3)
    m.cesta([(0, -4), (0, 44), (0, 78), (0, 112), (0, 130)], 2.4), m.cesta([(0, 181), (0, 216), (0, 254), (0, 290), (0, 326)], 2.8), m.cesta([(-48, 256), (0, 254), (48, 250)], 2.0)
    m.steny({'skala': styl_skal('morgul', prez=['utes_morgul', 'skala_morgul1'], dal2=5), 'nizka': dict(styl_skal('morgul'), my=(0.6, 0.8)), 'zed': styl_zdi('morgul_zed'), 'dum': styl_zdi(['morgul_dum0', 'morgul_dum1', 'morgul_dum2'], 'morgul_zed', prez=['morgul_dum1', 'morgul_dum0'], dal2=7), 'propast': dict(dily=['utes_morgul'], krok=8, sire=8.6, m=(1, 1.1), my=(1.2, 1.4), venku=1, y=-21)})
    # schody k Cirith Ungolu
    m.znak('schody_ungol', 28.4, 197, -pi / 2, 1.1)
    zel = lambda body, **k: ohne(m, 'ohniste_morgul', body, **k)
    zel([(-8, 2), (8, 22), (-8, 40), (-34, 10), (-44, 28), (10, 56), (-10, 70), (26, 80), (-26, 64), (12, 98), (-24, 100), (54, 72), (54, 90), (-8, 126), (8, 126)])
    for q, k in ((a, 8), (a2, 6), (b, 7), (b2, 5), (p, 4), (t, 6)):
        m.nasyp(q, ['mrtvy0', 'mrtvy1'], k, 2, (0.9, 1.4), kruh=0.6, rozestup=1.2)
        m.nasyp(q, tri('kamen_morgul') + ['jehla_morgul'], k, 1.5, (0.7, 1.4), kruh=1.0, kde='kraj')
        m.nasyp(q, ['trava_sucha', 'suti_morgul', 'kosti'], k * 3, 1, (0.8, 1.4))
    m.nasyp(b, 'kvety_morgul', 120, 1, (0.9, 1.7)), m.nasyp(b2, 'kvety_morgul', 36, 1, (0.9, 1.7)), m.nasyp(a, 'kvety_morgul', 24, 1, (0.9, 1.5)), m.nasyp(a2, 'kvety_morgul', 16, 1, (0.9, 1.5))
    for x, z in ((-7, 118), (7, 118), (-7, 186), (7, 186), (-10, 52), (10, 48)):
        m.dej('chrlic', x, z, math.atan2(-x, -14) if z in (118, 52, 48) else pi - x * 0.05, 1.15, kruh=1.3)
    # zelené mlhy, které berou životy: dají se obejít
    m.mlhy = [[-18, 78, 7], [18, 84, 7], [-4, 92, 5.5], [50, 82, 8], [-38, 20, 7], [-12, 246, 6.5], [16, 262, 7], [-52, 258, 8], [54, 250, 8], [-20, 320, 7], [22, 340, 7]]
    # brána
    m.dej('morgul_brana', 0, 209, pi, 1.15), m.kruhy.extend([[-5.8, 209, 1.7, 0], [5.8, 209, 1.7, 0]])
    m.veci.append(['vrata', 0, 211, 0, 9])
    for x in (-22, 22):
        m.dej('morgul_vez', x, 206, 0, 0.72, 0.72, kruh=2.8)
    zel([(-12, 200), (12, 200), (-24, 190), (24, 190)])
    # dolní město
    for x, z in ((-22, 236), (22, 236), (-24, 272), (24, 272)):
        m.dej('morgul_vez_mala', x, z, x, 1.25, kruh=3.1)
    for x, z in ((-12, 236), (12, 236), (-14, 254), (14, 252), (-12, 272), (12, 272), (-52, 244), (52, 262)):
        m.dej('chrlic', x, z, math.atan2(-x, 254 - z), 1.1, kruh=1.3)
    for x, z in ((-28, 254), (28, 252), (-60, 262), (62, 244)):
        m.dej('hrobka', x, z, pi / 2, 1.5, tint=1.35, kruh=2.1)
    zel([(-8, 244), (8, 244), (-18, 262), (18, 246), (-8, 264), (-44, 246), (-62, 252), (44, 260), (62, 256), (0, 276)])
    m.nasyp(d, ['suti_morgul', 'kosti', 'klec', 'mrtvy1'], 24, 2, (0.9, 1.3)), m.nasyp(d2, ['kosti', 'klec', 'suti_morgul'], 10, 2), m.nasyp(d3, ['kosti', 'klec', 'suti_morgul'], 10, 2)
    # věž měsíce
    m.dej('mesicni_vez', 0, 358, pi, 1.0, kruh=6.6), m.dej('morgul_paprsek', 0, 358, 0, 1, y=37.5), m.ohen(0, 350, 5, 1.6)
    for i in range(10):
        f = i * pi / 5 + pi / 10
        x, z = sin(f) * 30, 330 + cos(f) * 27
        m.dej('chrlic', x, z, f + pi, 1.35, kruh=1.6)
    zel([(-20, 308), (20, 308), (-28, 332), (28, 332), (-20, 352), (20, 352)], sila=1.3)
    m.nasyp(v, ['suti_morgul', 'kosti', 'kvety_morgul'], 30, 3, (0.9, 1.5))
    m.opary = [[x, z, r + 1.5] for x, z, r in m.mlhy] + [[0, 156, 26], [0, 14, 18], [0, 78, 22], [0, 332, 26]]
    kolem_hor(m, 'hory', 2.0, 58, 1.5, 11), hor(m, 'morgul_mesto', [(0, 436, pi, 1.6)], 10)
    m.uloz([0, -3, 0], [0, 330], [-16, 320, 0, 347])


# ============================================================ Minas Tirith
def minas_tirith():
    m = Mapa('minas_tirith', knihovna.KNIH, 91)
    m.prazdno = [[0, -3, 3], [-4, 364, 6], [-18, 356, 4], [10, 356, 4]]
    a = m.sal(0, 24, 84, 66, 'pole', 0)             # Pelennor
    m.mistnost(-6, 53, 6, 72, 'cerna', 0)           # Velká brána
    p1 = m.sal(-8, 88, 76, 40, 'dum', 1)            # 1. patro
    m.mistnost(-44, 100, -32, 124, 'zed', 1)
    p2 = m.sal(-16, 138, 70, 38, 'dum', 2)          # 2. patro
    p2b = m.sal(34, 138, 38, 28, 'dum', 2)
    m.mistnost(6, 153, 18, 174, 'zed', 2)
    p3 = m.sal(-4, 188, 72, 38, 'dum', 3)           # 3. patro
    m.mistnost(-38, 203, -26, 224, 'zed', 3)
    p4 = m.sal(-20, 240, 60, 42, 'dum', 4)          # Domy uzdravování
    p4b = m.sal(28, 240, 44, 32, 'zed', 4)
    m.mistnost(-10, 257, 2, 278, 'zed', 4)
    c = m.sal(-4, 296, 56, 44, 'zed', 5)            # Citadela
    m.mistnost(-10, 314, 2, 334, 'zed', 5)
    n = m.sal(-4, 366, 72, 72, 'okraj', 6)          # Nádvoří Bílého stromu
    m.cesta([(0, -4), (0, 62), (-6, 88), (-38, 94), (-38, 112), (-36, 138), (0, 140), (12, 156), (12, 186), (-20, 190), (-32, 206), (-32, 232), (-8, 242), (-4, 268), (-4, 324), (-4, 360)], 2.8)
    m.cesta([(0, 140), (34, 138)], 2.2), m.cesta([(-8, 242), (28, 240)], 2.2)
    domy = dict(dily=['gondor_dum0', 'gondor_dum1', 'gondor_dum_hori'], krok=6.0, sire=6.0, m=(1, 1), my=(1.05, 1.25), venku=0.1, uzsi='gondor_zed', sire_uzsi=6.0, prez=['gondor_zed', 'gondor_vez', 'gondor_dum1'], dal2=6)
    m.steny({'pole': dict(dily=tri('skala_tirith'), krok=7, sire=7.6, m=(1, 1.1), my=(0.35, 0.6), venku=1, natoc=0.2), 'cerna': styl_zdi('gondor_zed_cerna'), 'dum': domy, 'zed': styl_zdi('gondor_zed'), 'okraj': dict(dily=['gondor_zed'], krok=6, sire=6, m=(1, 1), my=(0.24, 0.24), venku=0.1, uzsi='gondor_zed', sire_uzsi=6)})
    # známá místa: Grond před branou, obléhací věže, trůn králů a křeslo správce, Denethorova hranice
    m.znak('grond', 9.5, 33, -0.08, 1.0)
    m.kruhy += [[9.5, q, 2.9, 0] for q in (29, 33, 37, 40.5)]
    m.ohen(9, 43, 3, 1.4)
    m.znak('oblehaci_vez', -21, 42, 0.05, 1.05, kruh=3.5), m.znak('oblehaci_vez', 25, 41, -0.08, 1.05, kruh=3.5), m.dej('oblehaci_vez', -33, 50, 0.1, 1.0, kruh=3.4)
    m.znak('trun_gondor', -26, 296, pi / 2, 0.95, kruh=4.2), m.ohen(-21, 296, 4, 1.0)
    m.znak('hranice', 30, 251, 0, 1.1, kruh=2.0), m.ohen(30, 251, 2.4, 1.3)
    # hradba prvního kruhu za Pelennorem
    for s in (-1, 1):
        for i in range(6):
            m.dej('gondor_zed_cerna', s * (12 + i * 6), 57.6, pi, 1, 1.7)
        m.dej('gondor_vez', s * 13, 58, 0, 1.15, tint=0.35, kruh=3.1), m.dej('gondor_vez', s * 34, 58, 0, 1.1, tint=0.35, kruh=2.9)
    # brány pater
    for i, (x, z, u) in enumerate(((0, 60, 0), (-38, 112, 0), (12, 163.5, 0), (-32, 213.5, 0), (-4, 267.5, 0), (-4, 324, 0))):
        m.dej('gondor_oblouk', x, z, u, 1.12, tint=0.45 if i == 0 else None)
        m.kruhy += [[x - 4.9, z, 1.5, 0], [x + 4.9, z, 1.5, 0]]
        m.veci.append(['vrata', x, z + 1.0, 0, 7])
        for s in (-1, 1):
            m.dej('prapor_gondor', x + s * 5.0, z - 5.6, 0, 1.1)
    # Pelennor
    for x, z in ((-30, 8), (28, 6), (-32, 36), (32, 34)):
        m.dej('trebuchet', x, z, math.atan2(-x * 0.1, 40), 1.25, kruh=2.8)
    m.nasyp(a, ['trava_sucha', 'suti_tirith', 'kosti'], 60, 2, (0.9, 1.5)), m.nasyp(a, ['ostny'], 9, 6, (1, 1.2), u=pi)
    m.nasyp(a, ['mrtvy_popel', 'kamen_tirith0', 'kamen_tirith2'], 14, 2, (0.8, 1.3), kruh=0.9)
    ohne(m, 'ohen_tabor', [(-14, 6), (14, 14), (-20, 26), (20, 30), (-10, 42), (10, 46), (-36, 20), (36, 20), (-26, 48), (26, 50)], 0.75, 0.8, 1.3)
    m.dej('prapor_mordor', -5, 6, 0, 1.2), m.dej('prapor_mordor', 6, 24, 0, 1.2), m.dej('prapor_mordor', -16, 34, 0, 1.2)
    # patra: kašny, sochy, ohniště, trosky
    for x, z in ((14, 88), (-38, 142 - 4), (-10, 188), (-22, 240)):
        m.dej('fontana', x, z, 0, 0.95, kruh=3.2) if x != -38 else None
    for x, z, u in ((-24, 80, 0.6), (4, 98, 2.6), (-20, 146, 2.4), (0, 130, 0.2), (18, 182, 3.6), (-26, 182, 0.8), (-40, 232, 1.0), (0, 250, 3.6)):
        m.dej('gondor_socha', x, z, u, 1.0, kruh=1.6)
    ohne(m, 'ohniste_gondor', [(-10, 76), (10, 76), (-30, 88), (24, 96), (-44, 94), (-8, 100), (-46, 134), (-26, 126), (-6, 150), (12, 128), (28, 146), (44, 130), (4, 178), (20, 196), (-14, 200), (-34, 178), (26, 178), (-40, 226), (-24, 256), (-2, 228), (20, 230), (40, 250), (-14, 262)])
    for q in (p1, p2, p2b, p3, p4):
        m.nasyp(q, ['suti_tirith', 'bedna', 'sud', 'kosti'], 16, 1.6, (0.9, 1.4))
        m.nasyp(q, ['bedna', 'sud', 'kamen_tirith0'], 7, 1.6, (1, 1.3), kruh=0.85, kde='kraj')
        m.nasyp(q, ['prapor_gondor'], 4, 1.4, (0.9, 1.1), kde='kraj')
    # trh, vozy, studny a zátarasy obránců proti branám
    for j, x, z, u, R in (('stanek0', -36, 74, 0.5, 2.0), ('stanek1', -28, 72, 0.1, 2.0), ('stanek_spaleny', 20, 74, -0.3, 2.0), ('stanek0', 27, 78, -1.1, 2.0), ('trosky_gondor', 24, 88, 3.6, 2.9), ('trosky_gondor', -20, 101, 2.4, 2.9), ('vuz_rozbity', -14, 92, 1.0, 1.8), ('zataras', -30, 99, 3.5, 2.2), ('zataras', -46, 100, 2.7, 2.2),
                          ('studna', -30, 134, 0.4, 1.6), ('stanek1', -44, 144, 1.4, 2.0), ('stanek0', -10, 152, 3.1, 2.0), ('vuz', 10, 128, 2.2, 1.8), ('zataras', 4, 148, 3.9, 2.2), ('trosky_gondor', -8, 124, 0.3, 2.9), ('studna', 44, 142, 1.0, 1.6), ('vuz', 32, 130, 0.7, 1.8), ('stanek_spaleny', 48, 132, -1.5, 2.0),
                          ('stanek1', 24, 188, -1.5, 2.0), ('trosky_gondor', -28, 176, 0.9, 2.9), ('vuz_rozbity', -2, 196, 2.0, 1.8), ('zataras', -24, 200, 3.7, 2.2), ('zataras', -40, 200, 2.6, 2.2), ('studna', 14, 200, 0.2, 1.6),
                          ('vuz', -36, 252, 2.6, 1.8), ('stanek0', -44, 244, 1.5, 2.0), ('zataras', -16, 254, 3.5, 2.2), ('zataras', 3, 252, 2.7, 2.2), ('studna', -8, 228, 0.6, 1.6), ('trosky_gondor', -40, 260, 1.2, 2.9)):
        if m.volno(x, z, R) and m.zem(x, z) != 'cesta':
            m.dej(j, x, z, u, 1.05, kruh=R)
    for x, z in ((36, 240), (22, 246), (44, 232)):
        m.dej('elf_stul', x, z, 0, 1.3, kruh=1.7)
    m.nasyp(p4b, ['ker_kvet', 'ker', 'strom_elf1'], 14, 2, (0.8, 1.1), kde='kraj')
    # Citadela: sál se sochami králů
    for z in (284, 296, 308):
        for s in (-1, 1):
            (s, z) != (-1, 296) and (m.dej('gondor_socha', -4 + s * 20, z, -s * pi / 2, 1.3, kruh=2.0), m.dej('trp_sloup_moria', -4 + s * 11, z, 0, 1.0, tint=3.2, kruh=1.7))
    ohne(m, 'ohniste_gondor', [(-19, 290), (11, 290), (-19, 302), (11, 302), (-12, 278), (6, 278), (-14, 314), (8, 314)])
    # Nádvoří: Bílý strom, fontána, věž
    m.dej('strom_bily', -4, 378, 0, 1.6, kruh=1.4), m.dej('fontana', -4, 386, 0, 1.0, kruh=3.4)
    m.dej('gondor_vez', -4, 408, 0, 2.6, 3.2)
    for x, z in ((-34, 340), (26, 340), (-34, 392), (26, 392)):
        m.dej('gondor_vez', x, z, 0, 0.85, 0.9, kruh=2.4)
    for i in range(8):
        f = i * pi / 4 + pi / 8
        x, z = -4 + sin(f) * 25, 366 + cos(f) * 25
        m.dej('gondor_socha', x, z, f + pi, 1.05, kruh=1.6)
    ohne(m, 'ohniste_gondor', [(-22, 350), (14, 350), (-26, 368), (18, 368), (-20, 388), (12, 388)], sila=1.3)
    m.nasyp(n, ['trava', 'ker_kvet', 'prapor_gondor'], 26, 1.5, (0.8, 1.1), kde='kraj')
    m.opary = [[0, 24, 28], [-8, 88, 18], [-16, 138, 18]]
    kolem_hor(m, 'hory', 2.0, 70, 1.6, 11), hor(m, 'tirith_dalka', [(-8, 500, pi, 1.7)], 6)
    m.uloz([0, -3, 0], [-4, 364], [-18, 356, 10, 356])


# ============================================================ Mordor
def mordor():
    m = Mapa('mordor', knihovna.KNIH, 101)
    m.prazdno = [[0, -3, 3], [0, 346, 6], [-16, 336, 4], [40, 344, 6]]
    a = m.sal(0, 18, 64, 54, 'skala', 0)            # Černá brána
    m.mistnost(-7, 41, 7, 64, 'zed', 0)
    b = m.sal(0, 96, 84, 74, 'skala', 1)            # Gorgoroth
    m.mistnost(-66, 92, -38, 106, 'skala', 1)
    c = m.sal(-92, 100, 62, 62, 'skala', 2)         # Haradský tábor
    c2 = m.sal(-138, 96, 40, 36, 'skala', 2)
    m.mistnost(-98, 127, -84, 150, 'skala', 2)
    d = m.sal(-90, 174, 64, 56, 'skala', 3)         # Popelavé hřbety
    d2 = m.sal(-138, 180, 42, 36, 'skala', 3)
    m.mistnost(-62, 172, -36, 186, 'skala', 3)
    e = m.sal(0, 182, 80, 70, 'skala', 4)           # Lávová pole
    e2 = m.sal(56, 188, 42, 36, 'skala', 4)
    m.mistnost(-7, 213, 7, 234, 'skala', 4)
    f_ = m.sal(0, 242, 50, 24, 'skala', 5)          # Most k Barad-dûru
    m.mistnost(-4.5, 248, 4.5, 306, None, 5)
    g = m.sal(0, 344, 96, 84, 'zed', 6)             # Úpatí věže
    m.propast(-50, 253, 50, 302, 'propast', [(-26, 253, 26, 253, 0), (-49, 302, 49, 302, pi)], 'hrana_mordor')
    m.tvar(4, 0, 250, 0, 305, 4.2)
    for i in range(9):
        m.dej('cerny_most', 0, 255.5 + i * 5.6, 0, 1)
    for t in ((-30, 160, -8, 172, 4), (-8, 172, 6, 160, 3), (12, 196, 34, 206, 4.5), (-34, 200, -18, 208, 4), (24, 158, 34, 172, 4), (56, 178, 70, 196, 3.5), (-24, 80, -14, 74, 2.5), (22, 116, 34, 120, 3), (-108, 160, -112, 178, 3), (-40, 330, -34, 360, 4), (40, 330, 34, 360, 4)):
        m.tvar(2, *t)
        m.ohen((t[0] + t[2]) / 2, (t[1] + t[3]) / 2, 0.6, 1.8), m.ohen(t[0], t[1], 0.5, 1.3), m.ohen(t[2], t[3], 0.5, 1.3)
    m.cesta([(0, -4), (0, 52), (0, 92), (-50, 99), (-88, 102), (-91, 138), (-88, 172), (-48, 179), (0, 184), (0, 224), (0, 250)], 2.8), m.cesta([(0, 304), (0, 336)], 3.0), m.cesta([(0, 184), (54, 188)], 2.0)
    m.steny({'skala': styl_skal('mordor', prez=['utes_mordor', 'skala_mordor2'], dal2=5.5), 'zed': styl_zdi('mordor_zed'), 'propast': dict(dily=['utes_mordor'], krok=8, sire=8.6, m=(1, 1.1), my=(1.0, 1.2), venku=1, y=-21)})
    # známá místa: Zuby Mordoru u Černé brány, vchod do Pukliny osudu, bubny
    m.dej('zub_vez', -20, 53, pi, 1.25, y=-0.5), m.dej('zub_vez', 20, 53, pi, 1.25, y=-0.5)
    m.znak('sammath_naur', 75.5, 188, -pi / 2, 0.85), m.ohen(71, 188, 3, 2.2)
    for x, z in ((-15, 86), (17, 94), (-128, 186), (-10, 238), (10, 238)):
        m.znak('buben', x, z, x, 1.35, kruh=1.45)
    for q, k in ((a, 8), (b, 14), (c, 6), (c2, 5), (d, 13), (d2, 7), (e, 13), (e2, 6), (f_, 3)):
        m.nasyp(q, 'jehla_mordor', k // 2 + 1, 3, (0.8, 1.5), kruh=1.5)
        m.nasyp(q, tri('kamen_mordor') + ['mrtvy_popel'], k, 1.5, (0.8, 1.9), kruh=0.9)
        m.nasyp(q, ['suti_mordor', 'kosti', 'trava_sucha'], k * 3, 1, (0.9, 1.6))
    ohn = lambda body, **k: ohne(m, 'ohniste_mordor', body, **k)
    # Černá brána
    m.dej('cerna_brana', 0, 46, pi, 1.2), m.kruhy.extend([[-7.6, 46, 2.7, 0], [7.6, 46, 2.7, 0]])
    m.veci.append(['vrata', 0, 48, 0, 10])
    ohn([(-12, 38), (12, 38), (-20, 12), (20, 12), (-10, 0), (10, 0)])
    for x, z in ((-16, 28), (16, 28), (-24, 34), (24, 34)):
        m.dej('ostny', x, z, pi, 1.4), m.dej('prapor_mordor', x * 0.8, z + 6, 0, 1.3)
    m.dej('trebuchet', -26, 6, 0.4, 1.2, kruh=2.8), m.dej('trebuchet', 26, 6, -0.4, 1.2, kruh=2.8)
    # Gorgoroth
    m.nasyp(b, 'lavova_puklina', 12, 5, (0.9, 1.5)), m.nasyp(d, 'lavova_puklina', 7, 5, (0.9, 1.4)), m.nasyp(e, 'lavova_puklina', 9, 5, (0.9, 1.6))
    m.dej('kostra_velka', 22, 92, 2.0, 2.0, kruh=2.2), m.dej('kostra_velka', -24, 112, 5.2, 1.8, kruh=2.0)
    ohn([(-10, 74), (12, 78), (-28, 96), (14, 104), (-6, 120), (32, 90), (-38, 110), (30, 72), (-52, 96)])
    # Haradský tábor
    for x, z in ((-112, 82), (-92, 78), (-72, 84), (-114, 104), (-108, 122), (-76, 122), (-142, 86), (-146, 104)):
        m.dej('stan_harad', x, z, math.atan2(-92 - x, 100 - z), 1.45, kruh=3.5)
    for x, z in ((-84, 92), (-100, 92), (-84, 114), (-102, 112), (-130, 98)):
        m.dej('prapor_harad', x, z, 0.4, 1.35)
    ohne(m, 'ohen_tabor', [(-92, 90), (-84, 104), (-102, 102), (-92, 116), (-132, 88), (-138, 98), (-70, 100), (-90, 138)], 0.75, 0.8, 1.4)
    m.nasyp(b, ['trosky_mordor', 'zataras', 'vuz_rozbity'], 6, 5, (1, 1.2), kruh=2.9), m.nasyp(d, ['trosky_mordor', 'prapor_mordor'], 6, 5, (1, 1.2), kruh=2.9), m.nasyp(e, ['trosky_mordor', 'zataras'], 5, 5, (1, 1.2), kruh=2.9)
    m.nasyp(c, ['vuz', 'vuz_rozbity', 'zataras'], 4, 4, (1, 1.1), kruh=2.3)
    m.nasyp(c, ['bedna', 'sud', 'truhla_zlato', 'zbran_stojan'], 18, 2, (1, 1.2)), m.nasyp(c2, ['bedna', 'sud', 'klec'], 9, 2)
    # hřbety a lávová pole
    ohn([(-74, 156), (-104, 152), (-72, 190), (-98, 194), (-128, 172), (-146, 188), (-50, 174), (-14, 186), (16, 180), (-10, 210), (10, 210), (28, 188), (48, 180), (66, 204), (-32, 184)])
    for x, z in ((-116, 164), (-66, 164), (-140, 176), (62, 176)):
        m.dej('klec', x, z, x, 1.25, kruh=0.9)
    # most
    ohn([(-7, 248), (7, 248), (-7, 307), (7, 307), (-18, 238), (18, 238)], sila=1.3)
    for x, z, h in ((-28, 268, 1.7), (24, 262, 1.5), (34, 286, 2.0), (-20, 290, 1.4), (-40, 284, 1.9)):
        m.dej('jehla_mordor', x, z, x, h * 1.7, h * 3.4, -24)
    # úpatí Temné věže
    for x, z in ((-30, 314), (30, 314), (-42, 346), (-30, 376), (30, 376)):
        m.dej('mordor_hrot', x, z, x, 1.0, kruh=2.0)
    ohn([(-16, 318), (16, 318), (-26, 340), (26, 340), (-16, 368), (16, 368)], sila=1.5)
    for x, z in ((-22, 312), (22, 312), (-44, 330), (44, 330)):
        m.dej('prapor_mordor', x, z, 0, 1.5)
    m.nasyp(g, ['suti_mordor', 'kosti', 'klec'], 34, 3, (1, 1.6)), m.nasyp(g, 'lavova_puklina', 8, 7, (1, 1.7))
    m.opary = [[0, 96, 30], [0, 182, 30], [0, 262, 24], [0, 290, 24], [-90, 174, 22], [0, 344, 30]]
    kolem_hor(m, 'hory_mordor', 2.0, 66, 1.6, 11), hor(m, 'hora_osudu', [(150, 260, 0, 1.9, 1.35)], -4), hor(m, 'baraddur', [(0, 414, pi, 1.9)], -2)
    m.dej('sammath_naur', 47.5, 344, -pi / 2, 0.75), m.ohen(43, 344, 3, 2.0)  # vchod na Horu osudu
    m.uloz([0, -3, 0], [0, 346], [-16, 336, 39.5, 344])


def veci():
    import dalsi  # noqa: F401 – leknín, žíla, vozík s prachem
    for j, f in knihovna.VECI.items():
        uloz_vec(j, f())


if __name__ == '__main__':
    import cesta  # až tady: cesta.py si bere pomocníky odsud
    import dalsi
    for j in sys.argv[1:]:
        (globals().get(j) or getattr(cesta, j, None) or getattr(dalsi, j))()
