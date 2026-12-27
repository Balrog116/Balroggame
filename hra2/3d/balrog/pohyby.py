"""Balrog – kostra a pohyby. Vezme hotový balrog.blend a vytvoří balrog_pohyby.blend a balrog_pohyby.glb.

Spuštění (z kořene projektu, nejdřív musí existovat balrog.blend):
  blender --background --factory-startup --python 3d/balrog/pohyby.py -- [--prehled SLOZKA] [--video] [--zmer] [--jen Klid,Chuze]

Pohyby (30 snímků/s): Klid a Chuze se opakují dokola; Svih_bicem, Sek_mecem a Rev začínají i končí v postoji Klid.
Chůze je na místě, dopředný pohyb dodá hra (rychlost vypíše skript). Úhly jsou ve stupních kolem os světa:
+X = předklon, -Y = zvednutí levé ruky/křídla do strany, +Z = otočení doleva. Pravá strana se zadává stejně jako levá, zrcadlí se.
Bič se počítá jako provaz (tíha, zem, tření) a výsledek se uloží do kostí.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SLOZKA = Path(__file__).resolve().parent
ARGY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FPS = 30
V = Vector
# rozměry a pomocné funkce sdílíme s balrog.py (bez spuštění jeho stavby)
M = {'__file__': str(SLOZKA / 'balrog.py'), '__name__': 'balrog_model'}
exec(compile((SLOZKA / 'balrog.py').read_text(encoding='utf-8').rsplit('\nmain()', 1)[0], 'balrog.py', 'exec'), M)
RAMENO, LOKET, ZAPESTI, DLAN, KYCEL, KOLENO, KOTNIK, KOPYTO = (M[k] for k in ('RAMENO', 'LOKET', 'ZAPESTI', 'DLAN', 'KYCEL', 'KOLENO', 'KOTNIK', 'KOPYTO'))
zrc, krivka = M['zrc'], M['krivka']
na_kridlo, ZV = M['na_kridlo'], M['ZV']
BIC_KOSTI, OCAS_KOSTI = 14, 7


def vyska_hlavy(z):
    """Výška míst na hlavě platí pro velikost 1.04, tady se přepočte na tu skutečnou."""
    return M['HLAVA_KAM'].z + (z - M['HLAVA_STRED'].z) * M['HLAVA_K'] / 1.04


# ---------- kostra ----------
def bicova_osa():
    """Středy prstenců biče (svět) z hotové sítě; za nimi v síti následuje rukojeť."""
    o = bpy.data.objects['Bic']
    v = [o.matrix_world @ x.co for x in o.data.vertices]
    n, s = M['BIC_PRSTENCU'], M['BIC_STRAN']
    return [sum(v[s * i:s * i + s], V((0, 0, 0))) / s for i in range(n)] + [v[s * n]], s * n + 1


def rovnomerne(body, n):
    d = [0.0]
    for a, b in zip(body, body[1:]):
        d.append(d[-1] + (b - a).length)
    ven = []
    for i in range(n + 1):
        s = d[-1] * i / n
        k = min(max(j for j in range(len(d)) if d[j] <= s + 1e-9), len(d) - 2)
        ven.append(body[k].lerp(body[k + 1], (s - d[k]) / (d[k + 1] - d[k])))
    return ven, d


def definice_kosti():
    """jméno: (rodič, začátek, konec); v pořadí od rodičů k dětem."""
    HL = M['HLAVA_KAM']
    k = {
        'koren': (None, (0, 0, 0), (0, 0.4, 0)),
        'panev': ('koren', (0, 0.08, 1.36 + ZV), (0, 0.06, 1.62 + ZV)),
        'pater': ('panev', (0, 0.06, 1.62 + ZV), (0, 0.06, 1.96 + ZV)),
        'hrud': ('pater', (0, 0.06, 1.96 + ZV), (0, 0.12, 2.48 + ZV)),
        'krk': ('hrud', (0, -0.08, 2.48 + ZV), HL),
        'hlava': ('krk', HL, HL + V((0, -0.60, -0.05))),
        'celist': ('hlava', (0, HL.y, vyska_hlavy(2.27)), (0, HL.y - 0.38, vyska_hlavy(1.85))),
    }
    kor, lok, zap = (na_kridlo(p) for p in ((0.26, 0.42, 2.52), (0.98, 0.72, 2.86), (1.62, 0.74, 3.72)))
    prsty = [[(1.62, 0.74, 3.72), (2.45, 0.90, 3.72), (3.10, 0.92, 3.18), (3.42, 0.80, 2.42)],
             [(1.62, 0.74, 3.72), (2.18, 0.98, 3.18), (2.62, 1.02, 2.36), (2.78, 0.88, 1.46)],
             [(1.62, 0.74, 3.72), (1.80, 1.00, 2.94), (1.94, 1.04, 2.10), (1.92, 0.90, 1.16)]]
    prsty = [[tuple(na_kridlo(b)) for b in p] for p in prsty]
    for s, z in (('.L', V), ('.R', zrc)):
        k['klicek' + s] = ('hrud', z((0.26, 0.10, 2.54 + ZV)), z(RAMENO))
        k['paze' + s] = ('klicek' + s, z(RAMENO), z(LOKET))
        k['predlokti' + s] = ('paze' + s, z(LOKET), z(ZAPESTI))
        k['ruka' + s] = ('predlokti' + s, z(ZAPESTI), z(DLAN))
        k['stehno' + s] = ('panev', z(KYCEL), z(KOLENO))
        k['holen' + s] = ('stehno' + s, z(KOLENO), z(KOTNIK))
        k['kopyto' + s] = ('holen' + s, z(KOTNIK), z(KOPYTO + V((0, -0.12, 0.05))))
        k['kridlo1' + s] = ('hrud', z(kor), z(lok))
        k['kridlo2' + s] = ('kridlo1' + s, z(lok), z(zap))
        for i, p in enumerate(prsty, 1):
            stred = V(krivka(p, 7)[3])
            k[f'prst{i}a{s}'] = ('kridlo2' + s, z(p[0]), z(stred))
            k[f'prst{i}b{s}'] = (f'prst{i}a{s}', z(stred), z(p[3]))
    osa, _ = rovnomerne([V(b[:3]) for b in krivka(M['OCAS'], 60)], OCAS_KOSTI)
    for i in range(OCAS_KOSTI):
        k[f'ocas{i + 1}'] = ('panev' if i == 0 else f'ocas{i}', osa[i], osa[i + 1])
    k['mec'] = ('ruka.L', DLAN, DLAN + M['OSA_MECE'] * 0.4)
    k['bic0'] = ('ruka.R', zrc(DLAN), zrc(DLAN) + M['OSA_BICE'] * 0.26)
    osa, _ = rovnomerne(bicova_osa()[0], BIC_KOSTI)
    for i in range(BIC_KOSTI):
        k[f'bic{i + 1}'] = (f'bic{i}', osa[i], osa[i + 1])
    return {j: (r, V(a), V(b)) for j, (r, a, b) in k.items()}


KOSTI = {}


def postav_kostru():
    data = bpy.data.armatures.new('Kostra')
    o = bpy.data.objects.new('Balrog_kostra', data)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    for j, (rodic, a, b) in KOSTI.items():
        e = data.edit_bones.new(j)
        e.head, e.tail = a, b
        if rodic:
            e.parent = data.edit_bones[rodic]
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


# ---------- navázání sítě na kosti ----------
def vzdal(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - a - ab * t).length


POLOMERY = {'panev': 0.36, 'pater': 0.38, 'hrud': 0.56, 'krk': 0.28, 'klicek': 0.31, 'paze': 0.25, 'predlokti': 0.20, 'ruka': 0.16,
            'stehno': 0.30, 'holen': 0.16, 'kopyto': 0.15, 'ocas1': 0.28}


def podle_vzdalenosti(p, segmenty, moc):
    w = {}
    for j, a, b, r in segmenty:
        w[j] = w.get(j, 0) + 1.0 / ((vzdal(p, a, b) / r) ** moc + 1e-6)
    nej = sorted(w.items(), key=lambda x: -x[1])[:4]
    s = sum(x for _, x in nej)
    nej = [(j, x / s) for j, x in nej if x / s > 0.02]
    s = sum(x for _, x in nej)
    return {j: x / s for j, x in nej}


def strana(p):
    return '.L' if p.x >= 0 else '.R'


def vahy_tela(p):
    seg = []
    for zaklad, r in POLOMERY.items():
        for j in ([zaklad] if zaklad in KOSTI else [zaklad + strana(p)] if abs(p.x) > 0.02 else [zaklad + '.L', zaklad + '.R']):
            seg.append((j, KOSTI[j][1], KOSTI[j][2], r))
    return podle_vzdalenosti(p, seg, 5)


def vahy_ocasu(p):
    return podle_vzdalenosti(p, [(f'ocas{i}', *KOSTI[f'ocas{i}'][1:], 0.2) for i in range(1, OCAS_KOSTI + 1)] + [('panev', V((0, 0.0, 1.4 + ZV)), V((0, 0.24, 1.34 + ZV)), 0.2)], 4)


def vahy_kridla(p):
    s = strana(p)
    z = V if s == '.L' else zrc
    seg = [(j + s, *KOSTI[j + s][1:], 0.2) for j in ('kridlo1', 'kridlo2', 'prst1a', 'prst1b', 'prst2a', 'prst2b', 'prst3a', 'prst3b')]
    seg.append(('hrud', z(na_kridlo((0.20, 0.38, 2.45))), z(na_kridlo((0.22, 0.40, 1.60))), 0.2))
    return podle_vzdalenosti(p, seg, 4)


def souvisle_casti(me):
    rodic = list(range(len(me.vertices)))

    def koren(i):
        while rodic[i] != i:
            rodic[i] = rodic[rodic[i]]
            i = rodic[i]
        return i

    for e in me.edges:
        a, b = koren(e.vertices[0]), koren(e.vertices[1])
        rodic[max(a, b)] = min(a, b)
    casti = {}
    for i in range(len(me.vertices)):
        casti.setdefault(koren(i), []).append(i)
    return list(casti.values())


def navaz_telo(o, kostra):
    me = o.data
    dil = {g.index: g.name for g in o.vertex_groups}
    dil_vrcholu = [dil[v.groups[0].group] for v in me.vertices]
    vahy = {}
    for cast in souvisle_casti(me):
        d = dil_vrcholu[cast[0]]
        P = {i: o.matrix_world @ me.vertices[i].co for i in cast}
        stred = sum(P.values(), V((0, 0, 0))) / len(cast)
        for i, p in P.items():
            if d == 'telo':
                w = vahy_tela(p)
            elif d == 'ocas':
                w = vahy_ocasu(p)
            elif d == 'trny':  # trn se nehne, jen jede s místem, kde vyrůstá
                pata = sum((P[j] for j in cast[:4]), V((0, 0, 0))) / 4
                w = vahy_ocasu(pata) if pata.y > 0.58 and pata.z < 1.12 + ZV else vahy_tela(pata)
            elif d == 'lic':  # kůže mezi lící a čelistí se natahuje
                c = max(0.0, min(1.0, (vyska_hlavy(2.29) - p.z) / (0.17 * M['HLAVA_K'] / 1.04)))
                w = {'celist': c, 'hlava': 1 - c}
            elif d in ('celist', 'zuby_dole'):
                w = {'celist': 1.0}
            elif d in ('hlava', 'zuby'):
                w = {'hlava': 1.0}
            elif d == 'zare_hlavy':
                w = {'celist' if stred.z < vyska_hlavy(2.19) else 'hlava': 1.0}
            elif d == 'rohy':
                w = {'hlava': 1.0}
            elif d in ('prsty', 'drapy'):
                w = {'ruka' + strana(p): 1.0}
            elif d == 'kopyta':
                w = {'kopyto' + strana(p): 1.0}
            elif d == 'kridla_drapy':
                w = {'kridlo2' + strana(p): 1.0}
            else:
                w = vahy_kridla(p)
            vahy[i] = w
    zapis_vahy(o, vahy, kostra)


def navaz_bic(o, kostra):
    stredy, n = bicova_osa()
    _, d = rovnomerne(stredy, BIC_KOSTI)
    usek, vahy = d[-1] / BIC_KOSTI, {}
    for i in range(len(o.data.vertices)):
        if i >= n:
            vahy[i] = {'bic0': 1.0}
            continue
        u = d[min(i // M['BIC_STRAN'], len(d) - 1)] / usek - 0.5
        a = max(0, min(BIC_KOSTI - 1, math.floor(u)))
        f = max(0.0, min(1.0, u - a)) if a < BIC_KOSTI - 1 else 0.0
        vahy[i] = {f'bic{a + 1}': 1 - f}
        if f > 0:
            vahy[i][f'bic{a + 2}'] = f
    zapis_vahy(o, vahy, kostra)


def zapis_vahy(o, vahy, kostra):
    o.vertex_groups.clear()
    sk = {}
    for i, w in vahy.items():
        for j, x in w.items():
            if x > 0:
                sk.setdefault(j, o.vertex_groups.new(name=j) if j not in sk else sk[j]).add([i], x, 'REPLACE')
    m = o.matrix_world.copy()
    o.parent = kostra
    o.matrix_world = m
    o.modifiers.new('Kostra', 'ARMATURE').object = kostra


# ---------- výpočet pózy ----------
def otoc(uhly):
    x, y, z = (math.radians(u) for u in uhly)
    return Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y) @ Quaternion((1, 0, 0), x)


# základní postoj: lokty mírně ohnuté, zbraně připravené
ZAKLAD = {'paze.L': (-6, 4, 0), 'paze.R': (-6, 4, 0), 'predlokti.L': (-24, 0, 0), 'predlokti.R': (-14, 0, 0), 'krk': (-4, 0, 0), 'celist': (-35, 0, 0), 'POS': (0, 0, -0.04), 'ocas1': (2.5, 0, 0)}


def secti(*pozy):
    ven = {}
    for p in pozy:
        for j, u in p.items():
            s = ven.get(j, (0, 0, 0))
            ven[j] = tuple(a + b for a, b in zip(s, u))
    return ven


class Poza:
    """Dopředný výpočet kostry; nohy dopočítá tak, aby kopyta stála, kde mají."""

    def __init__(self, uhly, kopyta=None):
        self.q, self.D, self.R = {}, {}, {}
        self.posun = V(uhly.get('POS', (0, 0, 0)))
        kopyta = kopyta or {}
        for j, (rodic, a, b) in KOSTI.items():
            if j.startswith('bic') and j != 'bic0':
                continue
            Dr = self.D[rodic] if rodic else Matrix.Identity(4)
            Rr = Dr.to_quaternion()
            u = uhly.get(j, (0, 0, 0))
            q = otoc((u[0], -u[1], -u[2]) if j.endswith('.R') else u)
            if j[:-2] in ('stehno', 'holen', 'kopyto'):
                s = j[-2:]
                z = V if s == '.L' else zrc
                cil, sklon = kopyta.get(s, ((0, 0, 0), 0))
                kotnik = z(KOTNIK) + V(cil)
                if j.startswith('stehno'):
                    kyc = Dr @ a
                    l1, l2 = (KOLENO - KYCEL).length, (KOTNIK - KOLENO).length
                    sm = kotnik - kyc
                    d = min(sm.length, (l1 + l2) * 0.995)
                    sm.normalize()
                    c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
                    pol = z((0.30, -1, 0.1))
                    pol = (pol - sm * pol.dot(sm)).normalized()
                    self.kol = kyc + (sm * c + pol * math.sqrt(max(0, 1 - c * c))) * l1
                    kam = self.kol - kyc
                elif j.startswith('holen'):
                    kam = kotnik - Dr @ a
                if j.startswith('kopyto'):
                    q = Rr.inverted() @ Quaternion((1, 0, 0), math.radians(sklon))
                else:
                    q = (b - a).rotation_difference(Rr.inverted() @ kam)
            self.uloz(j, Dr, q, a, self.posun if j == 'panev' else None)

    def uloz(self, j, Dr, q, a, posun=None):
        self.q[j] = q
        m = Matrix.Translation(a) @ q.to_matrix().to_4x4() @ Matrix.Translation(-a)
        if posun is not None:
            m = Matrix.Translation(posun) @ m
        self.D[j] = Dr @ m

    def pridej_bic(self, uzly, zem=0.0):
        for i in range(1, BIC_KOSTI + 1):
            _, a, b = KOSTI[f'bic{i}']
            Dr = self.D[f'bic{i - 1}']
            zac, delka = Dr @ a, (b - a).length
            smer = (V(uzly[i]) - V(uzly[i - 1])).normalized()
            nejniz = max(-0.98, min(0.98, (zem + 0.055 - zac.z) / delka))
            if smer.z < nejniz:  # článek by zajel pod zem: položí se na ni
                vod = V((smer.x, smer.y, 0))
                vod = vod.normalized() if vod.length > 1e-4 else V((-1, 0, 0))
                smer = vod * math.sqrt(1 - nejniz ** 2) + V((0, 0, nejniz))
            kam = Dr.to_quaternion().inverted() @ smer
            self.uloz(f'bic{i}', Dr, (b - a).rotation_difference(kam), a)


# ---------- bič jako provaz ----------
class Provaz:
    def __init__(self):
        self.x = np.array([tuple(KOSTI[f'bic{i}'][1]) for i in range(1, BIC_KOSTI + 1)] + [tuple(KOSTI[f'bic{BIC_KOSTI}'][2])])
        self.delky = np.linalg.norm(np.diff(self.x, axis=0), axis=1)
        self.ob_dva = np.linalg.norm(self.x[2:] - self.x[:-2], axis=1) * 0.985
        self.stary = self.x.copy()
        self.konec = None

    def krok(self, poza, zem_y=0.0, sila=(0, 0, 0), vys=0.0, mimo=None):
        """Jeden snímek; zem_y = rychlost země pod nohama (při chůzi ubíhá dozadu); mimo = nejmenší odstup od středu těla do strany."""
        zac = poza.D['bic0'] @ KOSTI['bic1'][1] + V((0, 0, vys))
        smer = (poza.D['bic0'].to_quaternion() @ M['OSA_BICE']).normalized()
        if self.konec is None:
            self.konec = (zac.copy(), smer.copy())
        N = 12
        dt = 1 / FPS / N
        for k in range(1, N + 1):
            z = self.konec[0].lerp(zac, k / N)
            s = self.konec[1].lerp(smer, k / N).normalized()
            v = (self.x - self.stary) * 0.9965
            v = np.clip(v, -45 * dt, 45 * dt)
            nove = self.x + v + (np.array((0, 0, -9.8)) + np.array(sila)) * dt * dt
            leze = self.x[:, 2] < 0.055  # leží na zemi: drží ho tření
            if leze.any():
                zem = np.array((0, zem_y * dt, 0))
                nove[leze, :2] = self.x[leze, :2] + (v[leze, :2] - zem[:2]) * 0.96 + zem[:2]
            self.stary, self.x = self.x, nove
            for _ in range(24):
                self.x[0] = z
                self.x[1] = z + s * self.delky[0]
                for lich in (0, 1):
                    d = self.x[1:] - self.x[:-1]
                    L = np.linalg.norm(d, axis=1)[:, None] + 1e-9
                    opr = d * (1 - self.delky[:, None] / L) * 0.5
                    self.x[:-1][lich::2] += opr[lich::2]
                    self.x[1:][lich::2] -= opr[lich::2]
                # ohyb nesmí být ostřejší než ve schváleném tvaru
                for zac3 in range(3):
                    d = self.x[2:] - self.x[:-2]
                    L = np.linalg.norm(d, axis=1)[:, None] + 1e-9
                    opr = d * np.minimum(0, 1 - self.ob_dva[:, None] / L) * 0.35
                    self.x[:-2][zac3::3] += opr[zac3::3]
                    self.x[2:][zac3::3] -= opr[zac3::3]
                self.x[:, 2] = np.maximum(self.x[:, 2], 0.04)
                r = np.linalg.norm(self.x[:, :2], axis=1)
                uvnitr = (r < 0.95) & (self.x[:, 2] < 2.6)
                if uvnitr.any():
                    self.x[uvnitr, :2] *= (0.95 / (r[uvnitr] + 1e-9))[:, None]
                if mimo:  # při běhu nesmí pod nohy
                    self.x[2:, 0] = np.minimum(self.x[2:, 0], -mimo)
            self.x[0] = z
            self.x[1] = z + s * self.delky[0]
        self.konec = (zac.copy(), smer.copy())
        return self.x.copy()


# ---------- pohyby ----------
def plynule(klice, f):
    """Hladký průběh mezi klíčovými pózami bez překmitů (monotónní kubika)."""
    casy = [k for k, _ in klice]
    jmena = {j for _, p in klice for j in p}
    ven = {}
    for j in jmena:
        slozky = []
        for c in range(3):
            y = [p.get(j, (0, 0, 0))[c] for _, p in klice]
            h = [b - a for a, b in zip(casy, casy[1:])]
            s = [(b - a) / d for a, b, d in zip(y, y[1:], h)]
            m = [0.0] + [0.0 if s[i - 1] * s[i] <= 0 else 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]) for i in range(1, len(s))] + [0.0]
            i = max(0, min(len(h) - 1, sum(t <= f for t in casy) - 1))
            t = (f - casy[i]) / h[i]
            slozky.append((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])
        ven[j] = tuple(slozky)
    return ven


def obe(**k):
    return {f'{j}{s}': u for j, u in k.items() for s in ('.L', '.R')}


def klid(f, n):
    t = 2 * math.pi * f / n
    a, b = math.sin(t), 1 - math.cos(t)
    p = secti(ZAKLAD, {'hrud': (-1.6 * b, 0, 1.2 * a), 'pater': (0.8 * b, 0, 0), 'krk': (1.5 * b, 0, 0), 'hlava': (1.2 * a, 0, 4 * a), 'celist': (1.0 * b, 0, 0),
                       'POS': (0.015 * a, 0, -0.018 * b)},
              obe(klicek=(0, -1.6 * b, 0), paze=(1.5 * a, -1.5 * b, 0), predlokti=(-2 * b, 0, 0),
                  kridlo1=(0, 5 * b, 2 * a), kridlo2=(0, 3 * b, 0), prst1a=(0, 3 * b, 0), prst2a=(0, 2 * b, 0), prst1b=(0, 3.0 * a, 0), prst2b=(0, 2.5 * a, 0), prst3b=(0, 2 * a, 0)))
    return secti(p, vlna_ocasu(t, 5, 0)), {}


def vlna_ocasu(t, sila, zved):
    return {f'ocas{i}': (zved if i < 4 else 0, 0, sila * (0.4 + 0.18 * i) * (math.sin(t - 0.55 * i) + math.sin(0.55 * i))) for i in range(1, OCAS_KOSTI + 1)}


KROK_DELKA, STOJ = 0.78, 0.60


def chuze(f, n):
    fi = f / n
    t = 2 * math.pi * fi
    nohy = {}
    for s, posun in (('.L', 0.0), ('.R', 0.5)):
        p = (fi + posun) % 1
        if p < STOJ:
            u = p / STOJ
            nohy[s] = ((0, -KROK_DELKA / 2 + KROK_DELKA * u, 0), 0)
            if u > 0.8:  # odvíjí se přes špičku
                w = (u - 0.8) / 0.2
                nohy[s] = ((0, nohy[s][0][1] - 0.03 * w * w, 0.25 * w * w), 24 * w * w)
        else:
            u = (p - STOJ) / (1 - STOJ)
            h = u * u * (3 - 2 * u)
            nohy[s] = ((0, KROK_DELKA / 2 - 0.03 * (1 - u) - KROK_DELKA * h, 0.25 * (1 - u) ** 2 + 0.24 * math.sin(math.pi * u)), 24 * (1 - u) - 14 * math.sin(math.pi * u) * u)
    kyv = math.cos(2 * math.pi * (fi - STOJ / 2))  # +1 = stojí na levé
    tah = math.cos(t)  # +1 = levá noha vpředu
    dup = math.cos(2 * t - 1.2)
    p = secti(ZAKLAD, {
        'POS': (0.075 * kyv, -0.03, -0.075 - 0.035 * dup), 'panev': (4, 3.0 * kyv, -6 * tah), 'pater': (3, -2.5 * kyv, 4 * tah), 'hrud': (4 + 1.5 * dup, -2.0 * kyv, 8 * tah),
        'krk': (-6, 0, -3 * tah), 'hlava': (-3 - 1.5 * dup, 1.5 * kyv, -3 * tah), 'celist': (1 + dup, 0, 0),
        'paze.L': (14 * tah, 0, 0), 'paze.R': (-20 * tah, 0, 0), 'predlokti.L': (-8 + 7 * tah, 0, 0), 'predlokti.R': (-8 - 7 * tah, 0, 0)},
        obe(kridlo1=(0, 6 + 0.8 * dup, 6), kridlo2=(0, 8 + 0.6 * dup, 0), prst1a=(0, 10 + 0.8 * dup, 0), prst2a=(0, 6 + 0.6 * dup, 0), prst1b=(0, math.cos(2 * t - 2.4), 0),
            prst2b=(0, math.cos(2 * t - 2.4), 0)))
    oc = {f'ocas{i}': (0, 0, 6 * math.sin(t - 0.6 * i)) for i in range(1, OCAS_KOSTI + 1)}
    return secti(p, oc), nohy


BEH_KROKU = 3  # dvojkroků v jedné smyčce (delší smyčka = oheň může plápolat pomaleji než nohy)
BEH_DELKA, BEH_STOJ = 1.60, 0.36  # méně než půlka kroku na zemi = mezi kroky letí


def beh(f, n):
    fi = BEH_KROKU * f / n
    t = 2 * math.pi * fi
    nohy = {}
    for s, posun in (('.L', 0.0), ('.R', 0.5)):
        p = (fi + posun) % 1
        if p < BEH_STOJ:
            u = p / BEH_STOJ
            w = max(0.0, (u - 0.6) / 0.4)  # odraz přes špičku
            nohy[s] = ((0, -BEH_DELKA / 2 + BEH_DELKA * u, 0.29 * w * w), 32 * w * w)
        else:
            u = (p - BEH_STOJ) / (1 - BEH_STOJ)
            m = 0.35 * BEH_DELKA * (1 - BEH_STOJ) / BEH_STOJ  # noha chvíli dojíždí dozadu a před dopadem už se vrací
            y = BEH_DELKA / 2 * (1 - 6 * u * u + 4 * u ** 3) + m * (u - 3 * u * u + 2 * u ** 3)
            nohy[s] = ((0, y, 0.29 * (1 - u) ** 2 + 0.50 * math.sin(math.pi * u) ** 1.2), 32 * (1 - u) + 26 * math.sin(math.pi * u) * (1 - u) - 14 * math.sin(math.pi * u) * u)
    kyv = math.cos(2 * math.pi * (fi - BEH_STOJ / 2))  # +1 = stojí na levé
    tah = math.cos(t)  # +1 = levá noha vpředu
    dup = math.cos(2 * t - 2 * math.pi * BEH_STOJ)  # +1 = nejníž (váha na noze)
    p = secti(ZAKLAD, {
        'POS': (0.05 * kyv, -0.05, -0.07 - 0.06 * dup), 'panev': (8, 2.5 * kyv, -8 * tah), 'pater': (6, -2 * kyv, 5 * tah), 'hrud': (8 + 1.5 * dup, -1.5 * kyv, 9 * tah),
        'krk': (-12, 0, -3 * tah), 'hlava': (-8 - 1.5 * dup, 1.0 * kyv, -3 * tah), 'celist': (1.5 + dup, 0, 0),
        # ruka s mečem se kýve jen málo a zápěstí to srovnává, aby meč mířil pořád dopředu
        'paze.L': (10 * tah, 0, 0), 'predlokti.L': (-24, 0, 0), 'ruka.L': (-10 * tah - 1.5 * dup, 0, -6 * tah),
        # bič drží stranou a dozadu, aby vlál za ním a nepletl se pod nohy
        'paze.R': (4 - 14 * tah, -10, 16), 'predlokti.R': (-6 - 5 * tah, 0, 14), 'ruka.R': (0, 0, 34)},
        obe(kridlo1=(0, 7 + 0.8 * dup, 12), kridlo2=(0, 8 + 0.6 * dup, 0), prst1a=(0, 12 + 0.8 * dup, 0), prst2a=(0, 8 + 0.6 * dup, 0), prst1b=(0, 1.2 * math.cos(2 * t - 2.4), 0),
            prst2b=(0, math.cos(2 * t - 2.4), 0)))
    oc = {f'ocas{i}': (3 if i < 3 else 0, 0, 4 * math.sin(t - 0.6 * i)) for i in range(1, OCAS_KOSTI + 1)}
    return secti(p, oc), nohy


def rychlost_zeme(jmeno):
    """Jak rychle ubíhá zem pod nohama (m/s), aby kopyta neklouzala."""
    krok = {'Chuze': (KROK_DELKA, STOJ), 'Beh': (BEH_DELKA * BEH_KROKU, BEH_STOJ)}.get(jmeno)
    return krok[0] / (krok[1] * POHYBY[jmeno][1] / FPS) if krok else 0.0


def klicovy(klice, kopyta=None):
    klice = [(f, secti(ZAKLAD, p)) for f, p in klice]

    def pohyb(f, n):
        nohy = {}
        if kopyta:
            k = plynule(kopyta, f)
            nohy = {s: (k.get('noha' + s, (0, 0, 0)), k.get('sklon' + s, (0, 0, 0))[0]) for s in ('.L', '.R')}
        return plynule(klice, f), nohy

    return pohyb


SVIH = klicovy([
    (0, {}),
    (12, {'POS': (-0.06, 0.10, -0.06), 'panev': (-3, 0, -10), 'pater': (-5, 0, -10), 'hrud': (-10, 0, -20), 'krk': (4, 0, 14), 'hlava': (2, 0, 14), 'celist': (2, 0, 0),
          'klicek.R': (0, -14, 0), 'paze.R': (30, -92, 0), 'predlokti.R': (-38, -30, 0), 'ruka.R': (20, 0, 0),
          'paze.L': (-14, -6, 0), **obe(kridlo1=(0, -8, 8), prst1a=(0, -8, 0), prst2a=(0, -5, 0)), 'ocas1': (6, 0, 8), 'ocas3': (0, 0, 8), 'ocas5': (0, 0, 8)}),
    (17, {'POS': (-0.05, 0.08, -0.07), 'panev': (-3, 0, -12), 'pater': (-6, 0, -12), 'hrud': (-12, 0, -24), 'krk': (5, 0, 17), 'hlava': (2, 0, 17), 'celist': (2, 0, 0),
          'klicek.R': (0, -18, 0), 'paze.R': (38, -104, 0), 'predlokti.R': (-50, -34, 0), 'ruka.R': (28, 0, 0),
          'paze.L': (-18, -8, 0), **obe(kridlo1=(0, -12, 10), prst1a=(0, -10, 0), prst2a=(0, -6, 0)), 'ocas1': (6, 0, 10), 'ocas3': (0, 0, 10), 'ocas5': (0, 0, 10)}),
    (23, {'POS': (0.06, -0.20, -0.13), 'panev': (7, 0, 9), 'pater': (8, 0, 10), 'hrud': (13, 0, 20), 'krk': (-14, 0, -15), 'hlava': (-8, 0, -14), 'celist': (2, 0, 0),
          'klicek.R': (0, -8, 0), 'paze.R': (-78, -42, 12), 'predlokti.R': (-8, 0, 0), 'ruka.R': (-14, 0, 0),
          'paze.L': (22, -12, 0), **obe(kridlo1=(0, 14, 10), kridlo2=(0, 8, 0), prst1a=(0, 14, 0), prst2a=(0, 9, 0)), 'ocas1': (0, 0, -9), 'ocas3': (0, 0, -9), 'ocas5': (0, 0, -9)}),
    (31, {'POS': (0.07, -0.20, -0.14), 'panev': (7, 0, 10), 'pater': (8, 0, 11), 'hrud': (13, 0, 22), 'krk': (-14, 0, -16), 'hlava': (-8, 0, -14), 'celist': (2, 0, 0),
          'klicek.R': (0, -4, 0), 'paze.R': (-52, -20, 14), 'predlokti.R': (-6, 0, 0), 'ruka.R': (-6, 0, 0),
          'paze.L': (20, -10, 0), **obe(kridlo1=(0, 6, 8), kridlo2=(0, 5, 0), prst1a=(0, 6, 0), prst2a=(0, 4, 0)), 'ocas1': (0, 0, -6), 'ocas3': (0, 0, -7), 'ocas5': (0, 0, -7)}),
    (54, {}),
])
SEK = klicovy([
    (0, {}),
    (13, {'POS': (0.06, 0.10, -0.07), 'panev': (-3, 0, 10), 'pater': (-5, 0, 11), 'hrud': (-9, 0, 22), 'krk': (4, 0, -15), 'hlava': (2, 0, -15), 'celist': (2, 0, 0),
          'klicek.L': (0, -16, 0), 'paze.L': (22, -96, 0), 'predlokti.L': (-34, -22, 0), 'ruka.L': (6, -14, 0),
          'paze.R': (-16, -6, 0), **obe(kridlo1=(0, -8, 8), prst1a=(0, -8, 0), prst2a=(0, -5, 0)), 'ocas1': (6, 0, -8), 'ocas3': (0, 0, -8), 'ocas5': (0, 0, -8)}),
    (17, {'POS': (0.06, 0.11, -0.08), 'panev': (-3, 0, 12), 'pater': (-6, 0, 12), 'hrud': (-10, 0, 25), 'krk': (5, 0, -17), 'hlava': (2, 0, -17), 'celist': (2, 0, 0),
          'klicek.L': (0, -18, 0), 'paze.L': (26, -102, 0), 'predlokti.L': (-38, -24, 0), 'ruka.L': (6, -16, 0),
          'paze.R': (-18, -6, 0), **obe(kridlo1=(0, -12, 10), prst1a=(0, -10, 0), prst2a=(0, -6, 0)), 'ocas1': (6, 0, -10), 'ocas3': (0, 0, -10), 'ocas5': (0, 0, -10)}),
    (22, {'POS': (-0.03, -0.17, -0.13), 'panev': (6, 0, -4), 'pater': (8, 0, -5), 'hrud': (12, 0, -10), 'krk': (-13, 0, 8), 'hlava': (-7, 0, 8), 'celist': (2, 0, 0),
          'klicek.L': (0, -8, 0), 'paze.L': (-62, -34, -18), 'predlokti.L': (4, 0, 0), 'ruka.L': (10, 6, 0),
          'paze.R': (20, -10, 0), **obe(kridlo1=(0, 12, 10), kridlo2=(0, 8, 0), prst1a=(0, 14, 0), prst2a=(0, 9, 0)), 'ocas1': (0, 0, 6), 'ocas3': (0, 0, 6), 'ocas5': (0, 0, 6)}),
    (27, {'POS': (-0.07, -0.22, -0.18), 'panev': (9, 0, -11), 'pater': (11, 0, -13), 'hrud': (17, 0, -26), 'krk': (-18, 0, 18), 'hlava': (-10, 0, 17), 'celist': (2, 0, 0),
          'klicek.L': (0, 0, 0), 'paze.L': (-53, 8, -42), 'predlokti.L': (8, 0, -10), 'ruka.L': (16, 10, 0),
          'paze.R': (28, -14, 0), **obe(kridlo1=(0, 6, 8), kridlo2=(0, 6, 0), prst1a=(0, 6, 0), prst2a=(0, 4, 0)), 'ocas1': (0, 0, 9), 'ocas3': (0, 0, 9), 'ocas5': (0, 0, 9)}),
    (33, {'POS': (-0.07, -0.21, -0.17), 'panev': (9, 0, -11), 'pater': (10, 0, -13), 'hrud': (16, 0, -26), 'krk': (-18, 0, 18), 'hlava': (-9, 0, 17), 'celist': (2, 0, 0),
          'klicek.L': (0, 0, 0), 'paze.L': (-50, 10, -44), 'predlokti.L': (8, 0, -10), 'ruka.L': (14, 8, 0),
          'paze.R': (26, -12, 0), **obe(kridlo1=(0, 3, 5), kridlo2=(0, 3, 0), prst1a=(0, 3, 0)), 'ocas1': (0, 0, 7), 'ocas3': (0, 0, 8), 'ocas5': (0, 0, 9)}),
    (54, {}),
])
REV_ZAKLAD = klicovy([
    (0, {}),
    (16, {'POS': (0, 0.05, -0.20), 'panev': (8, 0, 0), 'pater': (12, 0, 0), 'hrud': (18, 0, 0), 'krk': (6, 0, 0), 'hlava': (10, 0, 0), 'celist': (0, 0, 0),
          **obe(klicek=(0, 8, 0), paze=(-24, 10, 0), predlokti=(-34, 0, 0), kridlo1=(0, 20, 16), kridlo2=(0, 16, 0), prst1a=(0, 26, 0), prst2a=(0, 16, 0), prst3a=(0, 6, 0)),
          'ocas1': (6, 0, 0), 'ocas3': (4, 0, 0)}),
    (27, {'POS': (0, 0.02, 0.03), 'panev': (-6, 0, 0), 'pater': (-10, 0, 0), 'hrud': (-16, 0, 0), 'krk': (-8, 0, 0), 'hlava': (-16, 0, 0), 'celist': (50, 0, 0),
          **obe(klicek=(0, -10, 0), paze=(16, -34, 0), predlokti=(-26, -8, 0), kridlo1=(0, -16, 4), kridlo2=(0, -8, 0), prst1a=(0, -14, 0), prst2a=(0, -9, 0), prst3a=(0, -3, 0)),
          'ocas1': (12, 0, 0), 'ocas3': (5, 0, 0), 'ocas5': (6, 0, 0)}),
    (60, {'POS': (0, -0.05, 0.0), 'panev': (-3, 0, 0), 'pater': (-6, 0, 0), 'hrud': (-10, 0, 0), 'krk': (-10, 0, 0), 'hlava': (-8, 0, 0), 'celist': (48, 0, 0),
          **obe(klicek=(0, -9, 0), paze=(12, -38, 0), predlokti=(-22, -8, 0), kridlo1=(0, -18, 2), kridlo2=(0, -9, 0), prst1a=(0, -15, 0), prst2a=(0, -10, 0), prst3a=(0, -3, 0)),
          'ocas1': (12, 0, 0), 'ocas3': (5, 0, 0), 'ocas5': (6, 0, 0)}),
    (84, {}),
])


def rev(f, n):
    p, nohy = REV_ZAKLAD(f, n)
    sila = max(0.0, min(1.0, (f - 23) / 6)) * max(0.0, min(1.0, (66 - f) / 10))  # chvění při řevu
    tres = sila * math.sin(f * 2.3)
    return secti(p, {'hlava': (1.6 * tres, 0, 7 * sila * math.sin((f - 23) * 0.24)), 'celist': (2.5 * tres, 0, 0), 'hrud': (0.8 * tres, 0, 0)},
                 obe(kridlo1=(0, 1.6 * tres, 0), prst1a=(0, 2.5 * sila * math.sin(f * 2.3 - 1), 0), prst2a=(0, 2 * sila * math.sin(f * 2.3 - 1.5), 0))), nohy


VYSKA_POHYBU = {}  # jméno: funkce(snímek) → výška nad zemí (skok); tělo zůstává na místě, zvedá ho hra
POHYBY = {'Klid': (klid, 96, True), 'Chuze': (chuze, 38, True), 'Beh': (beh, 20 * BEH_KROKU, True), 'Svih_bicem': (SVIH, 54, False), 'Sek_mecem': (SEK, 54, False), 'Rev': (rev, 84, False)}


def spocitej():
    """Pro každý pohyb seznam póz i s bičem."""
    ven, klidovy_bic = {}, None
    for jmeno, (fce, n, dokola) in POHYBY.items():
        pozy = [Poza(*fce(f, n)) for f in range(n + 1)]
        vys = VYSKA_POHYBU.get(jmeno, lambda f: 0.0)
        if dokola:
            zem = rychlost_zeme(jmeno)
            pr, kola = Provaz(), []
            for _ in range(5 if zem else 3):
                kola.append([pr.krok(p, zem, *(((-3, 9, 0), 0.0, 1.55) if jmeno == 'Beh' else ())) for p in pozy[:-1]])
            pred, posl = kola[-2] + [kola[-1][0]], kola[-1] + [None]
            body = []
            for f in range(n + 1):  # konec se plynule prolne do začátku
                w = f / n
                body.append(posl[f] * (1 - w) + pred[f] * w if f < n else pred[n])
            if jmeno == 'Klid':
                klidovy_bic = body[0]
        else:
            pr = Provaz()
            pr.x, pr.stary = klidovy_bic.copy(), klidovy_bic.copy()
            pr.konec = None
            body = [klidovy_bic]
            for f in range(1, n + 1):
                sila = (0, 0, 0)
                if jmeno == 'Svih_bicem' and 19 <= f <= 27:
                    sila = (4, -38, 0)  # švihnutí dopředu
                h = vys(f)
                body.append(pr.krok(pozy[f], 0.0, sila, h) - np.array((0, 0, h)))
            for f in range(n + 1):
                w = max(0.0, (f / n - 0.62) / 0.38)
                w = w * w * (3 - 2 * w)
                body[f] = body[f] * (1 - w) + klidovy_bic * w + np.array((0, 0, 0.25 * math.sin(math.pi * w))) * np.linspace(1, 0, BIC_KOSTI + 1)[:, None] * (0 < w < 1)
        for f, (p, b) in enumerate(zip(pozy, body)):
            b = b.copy()
            b[0] = p.D['bic0'] @ KOSTI['bic1'][1]
            p.pridej_bic(b, -vys(f))
        ven[jmeno] = pozy
    print('RYCHLOST', {j: round(rychlost_zeme(j), 2) for j in POHYBY if rychlost_zeme(j)}, 'm/s')
    return ven


def zapis_akce(kostra, vse):
    ad = kostra.animation_data_create()
    klid_q = {b.name: b.matrix_local.to_quaternion() for b in kostra.data.bones}
    for pb in kostra.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    akce = {}
    for jmeno, pozy in vse.items():
        a = bpy.data.actions.new(jmeno)
        a.use_fake_user = True
        ad.action = a
        minule = {}
        for f, p in enumerate(pozy):
            for j, q in p.q.items():
                if j in ('koren', 'mec', 'bic0'):
                    continue
                r = klid_q[j].inverted() @ q @ klid_q[j]
                if j in minule:
                    r.make_compatible(minule[j])
                minule[j] = r
                pb = kostra.pose.bones[j]
                pb.rotation_quaternion = r
                pb.keyframe_insert('rotation_quaternion', frame=f, group=j)
                if j == 'panev':
                    pb.location = klid_q[j].inverted() @ p.posun
                    pb.keyframe_insert('location', frame=f, group=j)
        akce[jmeno] = (a, ad.action_slot)
    for jmeno, (a, slot) in akce.items():
        t = ad.nla_tracks.new()
        t.name = jmeno
        s = t.strips.new(jmeno, 0, a)
        s.action_slot = slot
        t.mute = True
    return akce


# ---------- obrázky ----------
def priprav_studio(rozliseni):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 16
    sc.render.resolution_x, sc.render.resolution_y = rozliseni
    sc.render.resolution_percentage = 100
    for j, w in {'Hlavni': 1900, 'Doplnkove': 600, 'Obrysove': 3200}.items():
        bpy.data.objects[j].data.energy = w
    if 'Podlaha' not in bpy.data.objects:
        me = bpy.data.meshes.new('Podlaha')
        me.from_pydata([(6.5 * math.cos(i * math.pi / 48), 6.5 * math.sin(i * math.pi / 48), 0) for i in range(96)], [], [tuple(range(96))])
        mat = M['material']('Podlaha', (0.006, 0.0045, 0.0045), 1.0)
        mat.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.05
        me.materials.append(mat)
        bpy.data.collections['Studio'].objects.link(bpy.data.objects.new('Podlaha', me))
    kam = sc.camera
    kam.data.lens = 70
    return sc, kam


def kamera(kam, uhel, vyska=0.16, dal=21.5, stred=V((0, -0.2, 2.4))):
    a = math.radians(uhel)
    kam.location = stred + V((math.sin(a), -math.cos(a), vyska)) * dal
    kam.rotation_euler = (stred - kam.location).to_track_quat('-Z', 'Y').to_euler()
    for j, (dop, vpr, nah) in {'Hlavni': (6, -5, 5), 'Doplnkove': (6, 6, 1), 'Obrysove': (-6, 3, 5)}.items():
        o = bpy.data.objects[j]
        o.location = stred + V((math.sin(a), -math.cos(a), 0)) * dop + V((math.cos(a), math.sin(a), 0)) * vpr + V((0, 0, nah))
        o.rotation_euler = (stred - o.location).to_track_quat('-Z', 'Y').to_euler()


def zmer(kostra, akce, jen):
    """Nejnižší bod částí nad zemí v každém pohybu (záporné = pod zemí) a návaznost začátku na konec."""
    sc = bpy.context.scene
    for jmeno in jen:
        kostra.animation_data.action, kostra.animation_data.action_slot = akce[jmeno]
        nej, kraje = {}, []
        for f in range(POHYBY[jmeno][1] + 1):
            sc.frame_set(f)
            dg = bpy.context.evaluated_depsgraph_get()
            for j in ('Balrog', 'Bic', 'Mec'):
                o = bpy.data.objects[j]
                e = o.evaluated_get(dg)
                co = np.empty(len(e.data.vertices) * 3, dtype=np.float32)
                e.data.vertices.foreach_get('co', co)
                m = np.array(e.matrix_world)
                p = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
                if f in (0, POHYBY[jmeno][1]):
                    kraje.append(p)
                casti = {j: np.ones(len(p), bool)}
                if j == 'Balrog':
                    ko = np.array([o.vertex_groups[max(v.groups, key=lambda g: g.weight).group].name.split('.')[0] for v in o.data.vertices])
                    casti = {'kopyta': ko == 'kopyto', 'ocas': np.char.startswith(ko, 'ocas'), 'kridla': np.char.startswith(ko, 'prst')}
                for c, maska in casti.items():
                    z = float(p[maska, 2].min())
                    if z < nej.get(c, (9, 0))[0]:
                        nej[c] = (round(z, 3), f)
        skok = max(float(np.abs(a - b).max()) for a, b in zip(kraje[:3], kraje[3:]))
        print('MERENI', jmeno, nej, '| rozdil zacatek/konec', round(skok, 4))


def prehled(kostra, akce, slozka, jen):
    """Kontrolní archy: řádky = pohled šikmo a z boku, sloupce = snímky pohybu."""
    sirka, vyska, sloupcu = 400, 310, 5
    sc, kam = priprav_studio((sirka, vyska))
    for jmeno in jen:
        a, slot = akce[jmeno]
        kostra.animation_data.action = a
        kostra.animation_data.action_slot = slot
        n = POHYBY[jmeno][1]
        snimky = {'Svih_bicem': [10, 17, 20, 23, 26, 29, 33, 38, 44, 50], 'Sek_mecem': [8, 17, 20, 22, 24, 27, 33, 40, 46, 50]}.get(jmeno, [round(n * i / 10) for i in range(10)])
        arch = np.zeros((vyska * 4, sirka * sloupcu, 4), dtype=np.float32)
        for r, uhel in enumerate((-35, 80)):
            kamera(kam, uhel)
            for i, f in enumerate(snimky):
                sc.frame_set(f)
                cesta = str(Path(slozka) / f'_dil_{jmeno}.png')
                sc.render.filepath = cesta
                bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(cesta)
                px = np.array(im.pixels[:], dtype=np.float32).reshape(vyska, sirka, 4)
                bpy.data.images.remove(im)
                radek = 3 - (r * 2 + i // sloupcu)
                arch[radek * vyska:(radek + 1) * vyska, (i % sloupcu) * sirka:(i % sloupcu + 1) * sirka] = px
        im = bpy.data.images.new('arch', sirka * sloupcu, vyska * 4)
        im.pixels = arch.ravel()
        im.filepath_raw = str(Path(slozka) / f'arch_{jmeno}.png')
        im.file_format = 'PNG'
        im.save()
        bpy.data.images.remove(im)


def videa(kostra, akce, jen):
    sc, kam = priprav_studio((880, 680))
    (SLOZKA / 'videa').mkdir(exist_ok=True)
    sc.render.image_settings.media_type = 'VIDEO'
    sc.render.image_settings.file_format = 'FFMPEG'
    sc.render.ffmpeg.format = 'MPEG4'
    sc.render.ffmpeg.codec = 'H264'
    sc.render.ffmpeg.constant_rate_factor = 'HIGH'
    for jmeno in jen:
        kamera(kam, -35, 0.20, 28 if jmeno == 'Svih_bicem' else 23)
        a, slot = akce[jmeno]
        kostra.animation_data.action = a
        kostra.animation_data.action_slot = slot
        sc.frame_start, sc.frame_end = 0, POHYBY[jmeno][1] - 1
        sc.render.filepath = str(SLOZKA / 'videa' / f'{jmeno}.mp4')
        bpy.ops.render.render(animation=True)
        print('VIDEO', jmeno)


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SLOZKA / 'balrog.blend'))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.render.fps = FPS  # před exportem, jinak by v GLB byly pohyby pomalejší
    KOSTI.update(definice_kosti())
    kostra = postav_kostru()
    telo, bic, mec = (bpy.data.objects[j] for j in ('Balrog', 'Bic', 'Mec'))
    navaz_telo(telo, kostra)
    navaz_bic(bic, kostra)
    m = mec.matrix_world.copy()
    mec.parent, mec.parent_type, mec.parent_bone = kostra, 'BONE', 'mec'
    bpy.context.view_layer.update()
    mec.matrix_world = m
    bez = [sum(1 for v in o.data.vertices if not v.groups) for o in (telo, bic)]
    print('KOSTI', len(KOSTI), '| vrcholy bez kosti', bez, '| nejvic kosti na vrchol', max(len(v.groups) for v in telo.data.vertices))
    akce = zapis_akce(kostra, spocitej())

    jen = ARGY[ARGY.index('--jen') + 1].split(',') if '--jen' in ARGY else list(POHYBY)
    if '--jen' not in ARGY:
        uloz_soubory(kostra, akce, (kostra, telo, bic, mec))
    if '--zmer' in ARGY:
        zmer(kostra, akce, jen)
    if '--prehled' in ARGY:
        prehled(kostra, akce, ARGY[ARGY.index('--prehled') + 1], jen)
    if '--video' in ARGY:
        videa(kostra, akce, jen)
    print('HOTOVO')


def uloz_soubory(kostra, akce, objekty):
    kostra.animation_data.action = None
    for pb in kostra.pose.bones:
        pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objekty:
        o.select_set(True)
    for t in kostra.animation_data.nla_tracks:
        t.mute = False
    bpy.ops.export_scene.gltf(filepath=str(SLOZKA / 'balrog_pohyby.glb'), export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=88)
    for t in kostra.animation_data.nla_tracks:
        t.mute = True
    kostra.animation_data.action, kostra.animation_data.action_slot = akce['Klid']
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, POHYBY['Klid'][1]
    bpy.context.scene.render.fps = FPS
    bpy.context.scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(SLOZKA / 'balrog_pohyby.blend'), compress=True)


main()
