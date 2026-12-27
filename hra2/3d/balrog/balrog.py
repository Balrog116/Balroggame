"""Balrog – 3D postava (do 20 000 trojúhelníků), celá postavená skriptem.

Spuštění (z kořene projektu):
  blender --background --factory-startup --python 3d/balrog/balrog.py -- [--bez-renderu] [--vzorky 48] [--vystup SLOZKA]

Výstup vedle skriptu: balrog.blend, balrog.glb, textury/*.png, rendery/krok8_*.png
Jiná barva ohně (třeba modrá): změnit PALETA_OHNE a spustit znovu.
Osy: Z nahoru, postava se dívá k -Y. Její pravá ruka (bič) je na -X, levá (meč) na +X. 1 jednotka = 1 m.
Bič a meč jsou samostatné objekty: počátek mají v dlani a rukojeť míří podél místní osy Z.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

KROK = '8'
SLOZKA = Path(__file__).resolve().parent
ARGY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if __name__ == '__main__' and '--vystup' in ARGY:  # zkouška mimo projekt
    SLOZKA = Path(ARGY[ARGY.index('--vystup') + 1])
VZORKY = int(ARGY[ARGY.index('--vzorky') + 1]) if '--vzorky' in ARGY else 48
V = Vector

# ---------- póza: klouby levé (+X) strany, pravá je zrcadlová ----------
ZV = 0.74  # o kolik je trup výš, než jak jsou zapsané jeho tvary (dlouhé nohy, ať není zavalitý)
RAMENO = V((1.04, 0.04, 3.24))
LOKET = V((1.48, 0.22, 2.53))
ZAPESTI = V((1.74, -0.12, 1.84))
DLAN = V((1.82, -0.25, 1.60))
KYCEL = V((0.40, 0.05, 2.06))
KOLENO = V((0.66, -0.32, 1.32))
KOTNIK = V((0.62, 0.32, 0.62))  # noha šelmy: pata vysoko vzadu
KOPYTO = V((0.67, 0.0, 0.0))
OSA_MECE = V((0.08, -0.94, -0.34)).normalized()
OSA_BICE = V((-0.70, -0.60, -0.38)).normalized()

OCAS = [(0, 0.26, 2.08, 0.32), (0, 0.62, 1.80, 0.27), (0.03, 1.04, 1.30, 0.21), (0.16, 1.52, 0.74, 0.155),
        (0.46, 1.98, 0.32, 0.110), (0.92, 2.24, 0.15, 0.075), (1.38, 2.16, 0.30, 0.045), (1.64, 1.96, 0.64, 0.0)]

BIC_STRAN, BIC_PRSTENCU = 6, 52  # síť biče; čte je i pohyby.py


KRIDLO_KOREN, KRIDLO_K = V((0.30, 0.45, 3.29)), 1.22


def na_kridlo(p):
    """Křídla jsou zapsaná v menší velikosti; tady se zvětší a posadí na záda (levá strana). Čte to i pohyby.py."""
    return KRIDLO_KOREN + (V(p) - V((0.26, 0.42, 2.52))) * KRIDLO_K


# ---------- pomocné funkce ----------
def zrc(p):
    return V((-p[0], p[1], p[2]))


def material(jmeno, barva, drsnost=0.85):
    m = bpy.data.materials.new(jmeno)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*barva, 1)
    b.inputs['Roughness'].default_value = drsnost
    m.diffuse_color = (*barva, 1)
    return m


def objekt(jmeno, bm, mat, normaly=True):
    if normaly:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(jmeno)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(jmeno, me)
    bpy.context.collection.objects.link(o)
    return o


def krivka(body, n):
    """Hladká křivka (Catmull-Rom) přes body; body mohou nést i poloměr jako 4. číslo."""
    b = [tuple(p) for p in body]
    b = [tuple(2 * x - y for x, y in zip(b[0], b[1]))] + b + [tuple(2 * x - y for x, y in zip(b[-1], b[-2]))]
    useku, ven = len(b) - 3, []
    for i in range(n):
        t = i / (n - 1) * useku
        k = min(int(t), useku - 1)
        t -= k
        ven.append(tuple(
            0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
            for p0, p1, p2, p3 in zip(*b[k:k + 4])))
    return ven


def trubka(bm, body, stran, plochost=1.0, nahoru=V((0, 0, 1))):
    """Trubka podél bodů (x, y, z, r); velmi malý poloměr na konci = špička."""
    P = [V(b[:3]) for b in body]
    R = [max(b[3], 0.0) for b in body]
    prsteny, u = [], None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if u is None:
            u = d.cross(nahoru)
            if u.length < 0.05:
                u = d.cross(V((1, 0, 0)))
        u = (u - d * u.dot(d)).normalized()
        w = d.cross(u)
        if R[i] < 0.004:
            prsteny.append([bm.verts.new(p)])
        else:
            prsteny.append([bm.verts.new(p + (u * math.cos(a) + w * math.sin(a) * plochost) * R[i])
                            for a in (2 * math.pi * (j + 0.5) / stran for j in range(stran))])
    for a, b in zip(prsteny, prsteny[1:]):
        for j in range(stran):
            k = (j + 1) % stran
            if len(a) == 1 and len(b) == 1:
                continue
            if len(b) == 1:
                bm.faces.new((a[j], a[k], b[0]))
            elif len(a) == 1:
                bm.faces.new((a[0], b[k], b[j]))
            else:
                bm.faces.new((a[j], a[k], b[k], b[j]))
    for r in (prsteny[0], prsteny[-1]):
        if len(r) > 2:
            bm.faces.new(r)


def trn(bm, pata, smer, delka, r, stran=5, ohyb=None):
    """Trn: u paty mohutný, ke špičce prohnutý."""
    p, d = V(pata), V(smer).normalized()
    o = V(ohyb) if ohyb is not None else V((0, 0, 0))
    trubka(bm, [(*p, r), (*(p + d * delka * 0.45 + o * 0.15), r * 0.54), (*(p + d * delka + o), 0.0)], stran)


def elipsoid(bm, stred, polomery, smer=None):
    m = Matrix.Translation(stred)
    if smer is not None:
        m = m @ V(smer).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=m @ Matrix.Diagonal((*polomery, 1)))


def sval(bm, a, b, ra, rb, bricho=0.0):
    """Kužel z koulí od a do b, uprostřed volitelně vyboulený."""
    a, b = V(a), V(b)
    n = max(3, int((b - a).length / 0.05))
    for i in range(n + 1):
        t = i / n
        r = ra + (rb - ra) * t + bricho * math.sin(math.pi * t)
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(a.lerp(b, t)))


def slit(jmeno, bm, mat, voxel, trojuhelniku, hlazeni):
    """Spojí překryté tvary do jedné sítě, zjednoduší pravou půlku a přesně ji ozrcadlí."""
    o = objekt(jmeno, bm, mat)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    o.data.remesh_voxel_size = voxel
    o.data.remesh_voxel_adaptivity = 0
    bpy.ops.object.voxel_remesh()
    h = o.modifiers.new('hlazeni', 'SMOOTH')
    h.factor, h.iterations = 0.5, hlazeni
    bpy.ops.object.modifier_apply(modifier=h.name)

    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-5,
                           plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bmesh.ops.triangulate(b, faces=b.faces)
    pocet = len(b.faces)
    b.to_mesh(o.data)
    b.free()
    d = o.modifiers.new('zjednoduseni', 'DECIMATE')
    d.ratio = trojuhelniku / 2 / pocet
    bpy.ops.object.modifier_apply(modifier=d.name)

    b = bmesh.new()
    b.from_mesh(o.data)
    for v in b.verts:
        if v.is_boundary or v.co.x < 0.004:
            v.co.x = 0
    bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=0.004)
    bmesh.ops.mirror(b, geom=b.verts[:] + b.edges[:] + b.faces[:], merge_dist=0.001, axis='X')
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()
    o.select_set(False)
    return o


# ---------- díly ----------
def telo(mat):
    bm = bmesh.new()

    def T(p):  # trup: širší ramena a hrudník, posazený na dlouhé nohy
        return V((p[0] * (1.0 + 0.16 * max(0.0, min(1.0, (p[2] - 1.65) / 0.5))), p[1] * 1.08, p[2] + ZV))

    # trup: pánev, pas, hrudník, hrb
    elipsoid(bm, T((0, 0.06, 1.36)), (0.38, 0.29, 0.25))
    elipsoid(bm, T((0, 0.03, 1.66)), (0.32, 0.24, 0.36))
    elipsoid(bm, T((0, 0.07, 2.14)), (0.70, 0.42, 0.46))
    elipsoid(bm, T((0, 0.24, 2.48)), (0.68, 0.36, 0.35))
    sval(bm, T((0, 0.12, 2.52)), T((0, -0.44, 2.46)), 0.35, 0.23)  # krk dopředu
    for s in (1, -1):
        z = (lambda p: V(p)) if s == 1 else zrc
        zt = lambda p: z(T(p))

        def podel(a, b, t, posun, polomery):  # sval podél kosti a–b, posunutý z její osy
            elipsoid(bm, z(a.lerp(b, t) + V(posun)), polomery, z(b - a))

        # hruď: horní a dolní prsní sval, klíční kost, žebra
        elipsoid(bm, zt((0.30, -0.25, 2.29)), (0.34, 0.18, 0.13), z((0.35, 0.0, 1.0)))
        elipsoid(bm, zt((0.29, -0.29, 2.09)), (0.31, 0.17, 0.16))
        sval(bm, zt((0.07, -0.32, 2.43)), zt((0.66, -0.17, 2.60)), 0.045, 0.065)
        for i in range(5):
            elipsoid(bm, zt((0.41 - 0.036 * i, -0.17 + 0.012 * i, 1.95 - 0.090 * i)), (0.040, 0.06, 0.18), z((0.75, 0.40, 0.38)))
        # břicho: čtyři řady
        for i, (zz, sir) in enumerate(((1.88, 0.120), (1.72, 0.110), (1.56, 0.105), (1.40, 0.115))):
            elipsoid(bm, zt((0.108, -0.215 + 0.012 * i, zz)), (sir - 0.016, 0.085, 0.080 if i < 3 else 0.12))
        elipsoid(bm, zt((0.27, -0.09, 1.58)), (0.095, 0.12, 0.25), z((0.12, 0.05, 1)))  # šikmý sval břišní
        # záda: sloupce podél páteře, lopatka, široký sval
        for a, b, ra, rb in (((0.10, 0.23, 1.42), (0.115, 0.37, 1.90), 0.10, 0.12), ((0.115, 0.37, 1.90), (0.14, 0.50, 2.36), 0.12, 0.14)):
            sval(bm, zt(a), zt(b), ra, rb)
        elipsoid(bm, zt((0.40, 0.46, 2.44)), (0.20, 0.13, 0.26), z((0.45, 0.0, 1)))
        elipsoid(bm, zt((0.46, 0.22, 2.04)), (0.25, 0.26, 0.44), z((0.32, 0.05, 1)))
        elipsoid(bm, zt((0.37, 0.34, 2.12)), (0.14, 0.13, 0.36), z((0.45, 0.10, 1)))
        # trapéz a tři hlavy ramene
        sval(bm, zt((0.18, 0.20, 2.70)), z(RAMENO + V((0, 0, 0.04))), 0.25, 0.27)
        sval(bm, zt((0.12, 0.02, 2.62)), zt((0.55, 0.02, 2.64)), 0.14, 0.17)
        elipsoid(bm, z(RAMENO + V((0.04, 0, 0.03))), (0.33, 0.32, 0.35))
        podel(RAMENO, LOKET, 0.05, (-0.02, -0.21, 0.03), (0.175, 0.17, 0.34))
        podel(RAMENO, LOKET, 0.02, (0.22, -0.01, 0.06), (0.175, 0.19, 0.38))
        podel(RAMENO, LOKET, 0.05, (0.02, 0.22, 0.03), (0.170, 0.17, 0.34))
        # paže: dvě hlavy bicepsu, triceps
        sval(bm, z(RAMENO), z(LOKET), 0.21, 0.150, 0.02)
        podel(RAMENO, LOKET, 0.60, (-0.060, -0.135, 0), (0.105, 0.120, 0.28))
        podel(RAMENO, LOKET, 0.57, (0.070, -0.125, 0), (0.100, 0.120, 0.29))
        podel(RAMENO, LOKET, 0.52, (0.10, 0.110, 0), (0.115, 0.12, 0.32))
        podel(RAMENO, LOKET, 0.50, (-0.06, 0.13, 0), (0.110, 0.12, 0.30))
        elipsoid(bm, z(LOKET + V((0.02, 0.10, 0.0))), (0.105, 0.11, 0.12))
        # předloktí mohutnější než paže: vřetenní sval, ohybače, natahovače
        sval(bm, z(LOKET), z(ZAPESTI), 0.170, 0.130, 0.035)
        podel(LOKET, ZAPESTI, 0.24, (0.105, -0.060, 0.02), (0.115, 0.125, 0.32))
        podel(LOKET, ZAPESTI, 0.36, (-0.090, -0.040, 0), (0.105, 0.120, 0.32))
        podel(LOKET, ZAPESTI, 0.38, (0.05, 0.115, 0), (0.095, 0.095, 0.34))
        sval(bm, z(ZAPESTI), z(DLAN + V((-0.03, 0.035, 0.10))), 0.135, 0.145)  # hřbet ruky
        # nohy: stehno klínovitě ke kolenu, holeň šlachovitá, vysoká pata
        elipsoid(bm, z(KYCEL + V((-0.11, 0.18, -0.05))), (0.25, 0.26, 0.29))  # hýždě
        elipsoid(bm, z(KYCEL + V((0.02, 0.04, 0.03))), (0.16, 0.22, 0.25))
        sval(bm, z(KYCEL), z(KOLENO), 0.29, 0.185, 0.04)
        podel(KYCEL, KOLENO, 0.40, (0.185, -0.05, 0), (0.150, 0.21, 0.43))  # stehno zvenku
        podel(KYCEL, KOLENO, 0.40, (0.04, -0.22, 0), (0.145, 0.15, 0.43))  # vpředu
        podel(KYCEL, KOLENO, 0.74, (-0.08, -0.12, 0), (0.095, 0.10, 0.20))  # slza nad kolenem
        podel(KYCEL, KOLENO, 0.28, (-0.11, -0.01, 0), (0.135, 0.17, 0.32))  # zevnitř
        podel(KYCEL, KOLENO, 0.48, (0.09, 0.18, 0), (0.125, 0.15, 0.40))  # zadní svaly
        podel(KYCEL, KOLENO, 0.48, (-0.07, 0.18, 0), (0.120, 0.15, 0.38))
        elipsoid(bm, z(KOLENO + V((0.0, -0.130, 0.02))), (0.130, 0.100, 0.155))  # čéška
        sval(bm, z(KOLENO), z(KOTNIK), 0.215, 0.135, 0.02)
        podel(KOLENO, KOTNIK, 0.32, (0.105, 0.08, 0.08), (0.130, 0.15, 0.32))  # lýtko
        podel(KOLENO, KOTNIK, 0.34, (-0.095, 0.08, 0.08), (0.120, 0.15, 0.31))
        podel(KOLENO, KOTNIK, 0.42, (0.0, -0.10, -0.10), (0.065, 0.080, 0.34))  # holenní hrana
        elipsoid(bm, z(KOTNIK + V((0, 0.06, 0.03))), (0.130, 0.13, 0.15))  # pata
        sval(bm, z(KOTNIK), z(KOPYTO + V((0, 0.05, 0.27))), 0.155, 0.175)
        sval(bm, z(KOTNIK + V((0, -0.13, 0.02))), z(KOPYTO + V((0, -0.09, 0.30))), 0.065, 0.080)  # šlacha na nártu
        # šlachy na krku
        sval(bm, zt((0.30, -0.02, 2.64)), zt((0.16, -0.46, 2.52)), 0.11, 0.075)
        sval(bm, zt((0.22, -0.16, 2.36)), zt((0.12, -0.46, 2.38)), 0.10, 0.075)
    sval(bm, V(OCAS[0][:3]) + V((0, -0.06, 0.04)), V(OCAS[1][:3]) + V((0, -0.04, 0.02)), 0.31, 0.24)  # kořen ocasu
    return slit('Balrog_telo', bm, mat, 0.017, 5300, 3)



def pul_prurez(bm, rezy):
    """Tažení přes souměrné průřezy; každý řez = body pravé půlky od osy k ose."""
    prsteny = []
    for r in rezy:
        prsteny.append([bm.verts.new(p) for p in r] + [bm.verts.new(zrc(p)) for p in reversed(r[1:-1])])
    n = len(prsteny[0])
    for a, b in zip(prsteny, prsteny[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(prsteny[0])
    bm.faces.new(prsteny[-1])


def kosoctverec(bm, stred, dlouha, siroka, hluboka):
    """Osmistěn se zadanými poloosami (oči, nozdry)."""
    c = V(stred)
    d, w, h = (V(x) for x in (dlouha, siroka, hluboka))
    p, m, e, f, g, i = (bm.verts.new(c + x) for x in (d, -d, w, -w, h, -h))
    for a, b in ((p, e), (e, m), (m, f), (f, p)):
        bm.faces.new((a, b, g))
        bm.faces.new((b, a, i))


def hlava(mat, mat_zare, mat_zub):
    """Podle obrazky/spolecne/balrog_nahled_novy.jpg: rohatá lebka – široké čelo, krátký čenich, velké nozdry, drobné zuby.
    Tlama je vymodelovaná otevřená; zavírá ji kost čelisti (pohyby.py, ZAKLAD)."""
    bm = bmesh.new()
    # lebka a horní čelist: (y, [temeno, obočí, spánek, líce, pysk, patro] jako (x, z))
    lebka = [
        (-1.03, [(0, 2.44), (0.055, 2.44), (0.090, 2.39), (0.110, 2.33), (0.108, 2.27), (0, 2.30)]),
        (-0.97, [(0, 2.57), (0.085, 2.57), (0.130, 2.47), (0.145, 2.37), (0.142, 2.26), (0, 2.31)]),
        (-0.88, [(0, 2.68), (0.15, 2.70), (0.225, 2.55), (0.200, 2.40), (0.178, 2.27), (0, 2.33)]),
        (-0.72, [(0, 2.74), (0.23, 2.79), (0.32, 2.58), (0.262, 2.42), (0.218, 2.29), (0, 2.34)]),
        (-0.48, [(0, 2.79), (0.22, 2.80), (0.31, 2.59), (0.28, 2.40), (0.22, 2.24), (0, 2.22)]),
        (-0.28, [(0, 2.74), (0.18, 2.72), (0.24, 2.56), (0.22, 2.38), (0.16, 2.24), (0, 2.18)]),
    ]
    pul_prurez(bm, [[(x, y, z) for x, z in r] for y, r in lebka])

    def cel(p, k=0.76):  # zkrácení dolní čelisti směrem ke kloubu
        return (p[0], -0.42 + (p[1] + 0.42) * k, 2.27 + (p[2] - 2.27) * k)

    def hrana(b, body, n=9, stran=6):  # vystouplý hřeben kůže
        trubka(b, krivka(body, n), stran)

    oko, oko_d, oko_s = V((0.185, -0.915, 2.535)), V((0.074, 0.046, 0.040)), V((-0.012, 0.0, 0.025))  # šikmé, pod obočím do V
    noz, noz_d, noz_s = V((0.055, -1.022, 2.415)), V((0.022, -0.012, -0.082)), V((0.034, 0.014, 0.0))  # velké, jako díry v lebce
    # čelní hřeben
    hrana(bm, [(0, -1.02, 2.47, 0.022), (0, -0.90, 2.60, 0.034), (0, -0.70, 2.72, 0.046), (0, -0.45, 2.80, 0.05)])
    for s in (1, -1):
        zr = lambda b: [(s * x, *zb) for x, *zb in b]
        # obočí do V, plynule přechází v roh; nad ním druhý val
        hrana(bm, zr([(0.012, -1.02, 2.47, 0.030), (0.12, -0.950, 2.560, 0.056), (0.28, -0.82, 2.665, 0.090), (0.47, -0.75, 2.72, 0.07), (0.62, -0.72, 2.72, 0.012)]), 11)
        hrana(bm, zr([(0.05, -0.90, 2.62, 0.018), (0.15, -0.78, 2.72, 0.034), (0.27, -0.64, 2.78, 0.045), (0.36, -0.50, 2.78, 0.02)]))
        # lícní kost, horní pysk, vrásky na čenichu
        hrana(bm, zr([(0.13, -0.965, 2.41, 0.016), (0.225, -0.83, 2.445, 0.034), (0.295, -0.66, 2.49, 0.046), (0.31, -0.46, 2.52, 0.03)]))
        hrana(bm, zr([(0.02, -1.045, 2.285, 0.020), (0.115, -1.03, 2.275, 0.026), (0.170, -0.93, 2.268, 0.026), (0.205, -0.80, 2.295, 0.026), (0.23, -0.64, 2.31, 0.024)]))
        for i in range(3):
            hrana(bm, zr([(0.095, -1.02 + 0.012 * i, 2.395 - 0.033 * i, 0.007), (0.140, -0.965, 2.375 - 0.030 * i, 0.013), (0.195, -0.86, 2.390 - 0.026 * i, 0.007)]), 5, 5)
        # víčka a okraje nozder: oči i nozdry pak sedí v důlku
        for c, d, w, r, n in ((oko, oko_d * 1.20, oko_s * 2.1, 0.017, 10), (noz, noz_d * 1.15, noz_s * 1.25, 0.012, 9)):
            kruh = [c + d * math.cos(u) + w * math.sin(u) for u in (2 * math.pi * i / n for i in range(n + 1))]
            trubka(bm, [(s * p.x, p.y + 0.012, p.z, r) for p in kruh], 5)
    o_hlava = slit('Balrog_hlava', bm, mat, 0.0085, 1900, 2)

    # dolní čelist: od kloubu šikmo dolů dopředu, uvnitř žlab
    bm = bmesh.new()
    celist = []
    for y, z, s, stena, dno in ((-0.42, 2.27, 0.245, 0.07, 0.08), (-0.60, 2.12, 0.225, 0.10, 0.07), (-0.80, 1.93, 0.165, 0.10, 0.07),
                                (-0.93, 1.80, 0.120, 0.10, 0.075), (-1.00, 1.75, 0.085, 0.085, 0.05)):
        _, y, z = cel((0, y, z))
        b = lambda x, h: (x, y - 0.707 * h, z + 0.707 * h)
        celist.append([b(0, -dno), b(s * 0.72, -dno), b(s, 0), b(s * 0.98, stena), b(s * 0.70, stena), b(s * 0.58, 0.02), b(0, 0.0)])
    pul_prurez(bm, celist)
    for s in (1, -1):
        for body in ([(0.235, -0.46, 2.25, 0.030), (0.222, -0.62, 2.12, 0.036), (0.165, -0.80, 1.94, 0.032), (0.11, -0.95, 1.80, 0.026), (0.03, -1.03, 1.76, 0.022)],
                     [(0.13, -0.50, 2.13, 0.024), (0.12, -0.68, 1.97, 0.030), (0.08, -0.88, 1.77, 0.026), (0.02, -0.97, 1.72, 0.016)]):
            hrana(bm, [(s * p[0], *cel(p)[1:], p[3]) for p in body])
    o_celist = slit('Balrog_celist', bm, mat, 0.0085, 800, 2)

    # napjatá kůže mezi lícní kostí a čelistí, na ní šlachy
    bm = bmesh.new()
    nu, nv = 4, 4
    dole = [V((0.245, -0.43, 2.22)), V(cel((0.214, -0.72, 2.03)))]
    for s in (1, -1):
        def kuze(u, v, dovnitr=0.0):
            p = V((0.275, -0.46, 2.44)).lerp(V((0.225, -0.80, 2.33)), u).lerp(dole[0].lerp(dole[1], u), v)
            luk = 4 * v * (1 - v)
            return V((s * (p.x - 0.014 * luk - dovnitr), p.y + 0.10 * u * luk, p.z))
        a, b = ([[bm.verts.new(kuze(i / nu, j / nv, d)) for j in range(nv + 1)] for i in range(nu + 1)] for d in (0.0, 0.03))
        for i in range(nu):
            for j in range(nv):
                bm.faces.new((a[i][j], a[i + 1][j], a[i + 1][j + 1], a[i][j + 1]))
                bm.faces.new((b[i][j + 1], b[i + 1][j + 1], b[i + 1][j], b[i][j]))
        okraj = [(0, j) for j in range(nv)] + [(i, nv) for i in range(nu)] + [(nu, j) for j in range(nv, 0, -1)] + [(i, 0) for i in range(nu, 0, -1)]
        for (i, j), (k, l) in zip(okraj, okraj[1:] + okraj[:1]):
            bm.faces.new((a[i][j], b[i][j], b[k][l], a[k][l]))
        for u in (0.30, 0.62, 0.97):
            trubka(bm, [(*(kuze(u, v) + V((s * 0.004, 0, 0))), 0.015 + 0.010 * abs(v - 0.5)) for v in (-0.06, 0.2, 0.5, 0.8, 1.06)], 5)
    o_lic = objekt('Balrog_lic', bm, mat)

    zare = bmesh.new()
    bmesh.ops.create_icosphere(zare, subdivisions=2, radius=1, matrix=Matrix.Translation((0, -0.56, 2.265)) @ Matrix.Diagonal((0.19, 0.10, 0.11, 1)))
    kosoctverec(zare, cel((0, -0.73, 2.02)), (0, -0.115, -0.109), (0.10, 0, 0), (0, -0.035, 0.035))  # žár na dně tlamy
    zub, zub_d = bmesh.new(), bmesh.new()
    _, dy, dz = V(cel((0, -1.0, 1.75))) - V((0, -1.0, 1.75))  # posun brady
    for s in (1, -1):
        kosoctverec(zare, (s * oko.x, oko.y, oko.z), (s * oko_d.x, oko_d.y, oko_d.z), (s * oko_s.x, 0.0, oko_s.z), (s * 0.018, -0.034, 0.0))  # oko u kořene rohu
        kosoctverec(zare, (s * noz.x, noz.y, noz.z), (s * noz_d.x, 0.0, noz_d.z), (s * noz_s.x, noz_s.y, 0.0), (0, -0.024, 0.006))  # nozdra
        # horní zuby: řezáky, velký tesák, stoličky
        for x, y, d, r in ((0.020, -1.030, 0.050, 0.015), (0.056, -1.030, 0.045 + 0.008 * s, 0.016), (0.100, -1.018, 0.125, 0.028),
                           (0.135, -0.965, 0.050, 0.017), (0.160, -0.905, 0.075, 0.020), (0.178, -0.845, 0.050, 0.017), (0.192, -0.785, 0.040, 0.015)):
            trubka(zub, [(s * x, y, 2.30, r), (s * (x + 0.004), y - 0.012, 2.285 - d * 0.50, r * 0.72), (s * (x - 0.012), y + 0.004, 2.275 - d, 0.0)], 5)
        for x, y, z, d in ((0.190, -0.71, 2.155, 0.05), (0.168, -0.80, 2.065, 0.06), (0.146, -0.89, 1.98, 0.05), (0.158, -0.965, 1.885, 0.15)):  # poslední = tesák přes horní pysk
            _, y, z = cel((x, y, z))
            trubka(zub_d, [(s * x, y, z - 0.02, 0.018 + d * 0.09), (s * x * 1.02, y - 0.022, z + d * 0.40, 0.010 + d * 0.07), (s * x * 0.98, y - 0.028, z + d, 0.0)], 5)
        trubka(zub_d, [(s * 0.035, -1.055 + dy, 1.80 + dz, 0.017), (s * 0.036, -1.08 + dy, 1.845 + dz, 0.011), (s * 0.034, -1.085 + dy, 1.89 + dz, 0.0)], 5)
        trubka(zub_d, [(s * 0.075, -1.035 + dy, 1.80 + dz, 0.015), (s * 0.077, -1.055 + dy, 1.835 + dz, 0.010), (s * 0.074, -1.06 + dy, 1.875 + dz, 0.0)], 5)
        trubka(zub_d, krivka([(s * 0.09, -0.99 + dy, 1.79 + dz, 0.034), (s * 0.165, -1.03 + dy, 1.80 + dz, 0.026), (s * 0.20, -1.06 + dy, 1.88 + dz, 0.0)], 5), 6)  # kly na bradě
    hotovo = [o_hlava, o_celist, o_lic, objekt('Balrog_zare_hlavy', zare, mat_zare), objekt('Balrog_zuby', zub, mat_zub), objekt('Balrog_zuby_dole', zub_d, mat_zub)]
    for o in hotovo:
        if o.name in ('Balrog_hlava', 'Balrog_zare_hlavy', 'Balrog_zuby'):
            for v in o.data.vertices:  # kratší čenich: dlouhý vypadal jako hadí
                if v.co.y < -0.80 and v.co.z > 2.10:
                    v.co.y = -0.80 + (v.co.y + 0.80) * 0.74
        zvetsi_hlavu(o)
    return hotovo


HLAVA_K, HLAVA_STRED, HLAVA_KAM = 0.90, V((0, -0.42, 2.44)), V((0, -0.54, 3.21))  # velikost hlavy i s rohy a kde sedí; čte je i pohyby.py


def zvetsi_hlavu(o, k=HLAVA_K, stred=HLAVA_STRED):
    for v in o.data.vertices:
        v.co = HLAVA_KAM + (v.co - stred) * k


def prstence(body, segmentu, vetsi, mensi):
    """Šupinaté dělení: každý článek začíná silnější a zužuje se, na dalším je schod."""
    jemne, ven = krivka(body, 400), []
    for i in range(segmentu):
        for t, k in ((i + 0.04, vetsi), (i + 0.96, mensi)):
            x, y, z, r = jemne[round(t / segmentu * 399)]
            ven.append((x, y, z, max(r * k, 0.005)))
    return [(*jemne[0][:3], jemne[0][3])] + ven + [(*jemne[-1][:3], 0.0)]


def rohy(mat):
    """Z obočí rovnou do stran, pak ohyb dolů a špička vytočená zase dolů (ne půlkruh)."""
    bm = bmesh.new()
    for s in (1, -1):
        body = [(0.08, -0.60, 2.57, 0.12), (0.34, -0.66, 2.69, 0.175), (0.60, -0.62, 2.71, 0.18), (0.84, -0.60, 2.60, 0.16),
                (0.97, -0.62, 2.37, 0.135), (0.89, -0.69, 2.11, 0.112), (0.69, -0.79, 1.95, 0.088), (0.49, -0.89, 1.87, 0.058), (0.41, -0.95, 1.70, 0.0)]
        trubka(bm, [(s * x, y, z, r) for x, y, z, r in prstence(body, 13, 1.10, 0.92)], 10, 1.12)
        k = krivka(body, 60)
        for i, d in ((9, 0.06), (14, 0.10), (19, 0.13), (24, 0.15), (29, 0.14), (34, 0.12), (39, 0.09), (44, 0.07)):  # trny po vnějším okraji
            p, r = V(k[i][:3]), k[i][3]
            ven = V((p.x - 0.42, 0, p.z - 2.30)).normalized()
            ven = (ven + (p - V(k[i - 1][:3])).normalized() * 0.35).normalized()
            podel = (V(k[i + 1][:3]) - p).normalized() * 0.03
            trn(bm, V((s * p.x, p.y, p.z)) + V((s * ven.x, 0, ven.z)) * r * 0.82, (s * ven.x, 0.1, ven.z), d * 0.62 + r * 0.24, r * 0.46, 5, (s * podel.x, podel.y, podel.z))
        # trny za lícní kostí
        for p, d, delka, r in (((0.29, -0.44, 2.50), (0.80, 0.55, 0.10), 0.20, 0.050), ((0.27, -0.42, 2.38), (0.80, 0.50, -0.25), 0.17, 0.044), ((0.24, -0.42, 2.28), (0.75, 0.45, -0.55), 0.14, 0.038)):
            trn(bm, (s * p[0], *p[1:]), (s * d[0], *d[1:]), delka, r, 5, (0, 0.02, -0.02))
    o = objekt('Balrog_rohy', bm, mat)
    zvetsi_hlavu(o)
    return o


def ocas(mat):
    bm = bmesh.new()
    trubka(bm, prstence(OCAS, 16, 1.05, 0.95), 10)
    return objekt('Balrog_ocas', bm, mat)


RUKA_K, MEC_K = 1.16, 1.20


def ruce(mat, mat_drap):
    """Prsty sevřené kolem rukojeti (osa podle zbraně), s klouby."""
    bm, bd = bmesh.new(), bmesh.new()
    for stred, osa, zap, s in ((DLAN, OSA_MECE, ZAPESTI, 1), (zrc(DLAN), OSA_BICE, zrc(ZAPESTI), -1)):
        hotove = set(bm.verts) | set(bd.verts)
        p = zap - stred
        p = (p - osa * p.dot(osa)).normalized()  # od rukojeti k zápěstí
        q = osa.cross(p) * s
        bod = lambda uhel, r, podel: stred + (p * math.cos(uhel) + q * math.sin(uhel)) * r + osa * podel
        # dlaň vyplňuje místo mezi zápěstím a rukojetí
        trubka(bm, [(*(stred + p * 0.085 + osa * d), r) for d, r in ((-0.18, 0.04), (-0.15, 0.080), (-0.07, 0.098), (0.07, 0.102), (0.15, 0.088), (0.19, 0.045))], 8)
        for i in range(4):
            podel = (i - 1.5) * 0.085
            b = [(0.25, 0.092, 0.050), (0.58, 0.108, 0.060), (0.90, 0.099, 0.048), (1.38, 0.096, 0.048), (1.62, 0.104, 0.055), (1.90, 0.097, 0.046), (2.55, 0.101, 0.050), (3.25, 0.095, 0.038)]
            trubka(bm, [(*bod(u, r, podel), t) for u, r, t in b], 6)
            trubka(bd, [(*bod(3.10, 0.095, podel), 0.036), (*bod(3.55, 0.112, podel), 0.030), (*bod(4.0, 0.122, podel), 0.017), (*bod(4.3, 0.125, podel), 0.0)], 5)
        b = [(-0.25, 0.095, 0.09, 0.056), (-0.60, 0.108, 0.12, 0.064), (-0.95, 0.103, 0.135, 0.053), (-1.45, 0.105, 0.14, 0.050), (-1.75, 0.115, 0.13, 0.056), (-2.2, 0.113, 0.12, 0.042)]
        trubka(bm, [(*bod(u, r, a), t) for u, r, a, t in b], 6)
        trubka(bd, [(*bod(-2.1, 0.115, 0.12), 0.037), (*bod(-2.45, 0.132, 0.113), 0.028), (*bod(-2.8, 0.145, 0.105), 0.014), (*bod(-3.0, 0.15, 0.10), 0.0)], 5)
        for v in (set(bm.verts) | set(bd.verts)) - hotove:  # mohutnější pěst
            v.co = stred + (v.co - stred) * RUKA_K
    return objekt('Balrog_prsty', bm, mat), objekt('Balrog_drapy', bd, mat_drap)


def kopyta(mat):
    """Mohutná trojcípá kopyta: pevná pata a tři hranaté špičaté cípy dopředu, nahoře věnec šupin."""
    bm = bmesh.new()

    def spoj(prsteny):
        for p, q in zip(prsteny, prsteny[1:]):
            n = len(p)
            for j in range(n):
                bm.faces.new((p[j], p[(j + 1) % n], q[(j + 1) % n], q[j]))
        bm.faces.new(prsteny[0])
        bm.faces.new(prsteny[-1])

    pata = [(math.sin(u) * 1.0, -math.cos(u)) for u in (math.pi / 6 * j for j in range(12))]
    cip = [(0.21, 0), (0.17, 0.045), (0.09, 0.098), (-0.02, 0.105), (-0.10, 0.070), (-0.10, -0.070), (-0.02, -0.105), (0.09, -0.098), (0.17, -0.045)]  # (dopředu, do strany)
    for s in (1, -1):
        bod = lambda x, y, z: (s * (KOPYTO.x + x), KOPYTO.y + 0.04 + y, z)
        spoj([[bm.verts.new(bod(x * r, y * r + dy, z)) for x, y in pata]
              for z, r, dy in ((0.38, 0.145, 0.0), (0.33, 0.178, 0.0), (0.25, 0.200, 0.0), (0.12, 0.214, 0.015), (0.03, 0.228, 0.03), (0.0, 0.215, 0.03))])
        for uhel in (-52, 0, 52):
            u = math.radians(uhel)
            dopredu, stranou = (math.sin(u), -math.cos(u)), (math.cos(u), math.sin(u))
            spoj([[bm.verts.new(bod(*(dopredu[o] * (vzdal + a * m) + stranou[o] * b * m for o in (0, 1)), z)) for a, b in cip]
                  for z, vzdal, m in ((0.345, 0.045, 0.46), (0.29, 0.085, 0.70), (0.225, 0.122, 0.84), (0.215, 0.120, 0.79), (0.12, 0.162, 0.97), (0.108, 0.160, 0.92), (0.0, 0.205, 1.08))])
        for i in range(9):
            u = 2 * math.pi * i / 9
            x, y = math.sin(u), -math.cos(u)
            trn(bm, bod(x * 0.135, y * 0.135, 0.43), (s * x * 0.55, y * 0.55, -1), 0.17 + 0.03 * (i % 2), 0.052, 5, (s * x * 0.035, y * 0.035, 0.01))
    for v in bm.verts:
        stred = V((math.copysign(KOPYTO.x, v.co.x), KOPYTO.y, 0))
        v.co = stred + (v.co - stred) * 1.10
    return objekt('Balrog_kopyta', bm, mat)


def kridla(mat_kost, mat_blana, mat_drap):
    koren, loket, zapesti = V((0.26, 0.42, 2.52)), V((0.98, 0.72, 2.86)), V((1.62, 0.74, 3.72))
    prsty = [  # od vnějšího k vnitřnímu, body od zápěstí ke špičce
        [(1.62, 0.74, 3.72), (2.45, 0.90, 3.72), (3.10, 0.92, 3.18), (3.42, 0.80, 2.42)],
        [(1.62, 0.74, 3.72), (2.18, 0.98, 3.18), (2.62, 1.02, 2.36), (2.78, 0.88, 1.46)],
        [(1.62, 0.74, 3.72), (1.80, 1.00, 2.94), (1.94, 1.04, 2.10), (1.92, 0.90, 1.16)],
    ]
    vnitrni = [zapesti, loket, koren, V((0.22, 0.40, 1.60))]
    na, nu = 11, 8
    bk, bb, bd = bmesh.new(), bmesh.new(), bmesh.new()
    lem = bb.verts.layers.float.new('okraj')  # 1 = potrhaný okraj, ten bude žhnout
    for s in (1, -1):
        z = lambda p: (s * p[0], p[1], p[2])
        # rameno křídla: svalnatý kořen, zesílený loket a zápěstí
        ruka = krivka([(*koren, 0.16), (*koren.lerp(loket, 0.45), 0.135), (*loket, 0.10), (*loket.lerp(zapesti, 0.45), 0.090), (*zapesti, 0.078)], 15)
        trubka(bk, [(*z(p[:3]), p[3] * (1.22 if i == 7 else 1.10 if i in (6, 8) else 1)) for i, p in enumerate(ruka)], 8)
        trubka(bk, [(*z(zapesti + V((d, 0, d * 1.15 - 0.01))), r) for d, r in ((-0.07, 0.05), (-0.04, 0.095), (0.0, 0.118), (0.04, 0.10), (0.07, 0.055))], 8)
        for i, delka in ((3, 0.13), (5, 0.16), (7, 0.24), (9, 0.17), (11, 0.13)):  # trny na náběžné hraně
            p, r = V(ruka[i][:3]), ruka[i][3]
            d = (V(ruka[i + 1][:3]) - V(ruka[i - 1][:3])).normalized()
            n = V((-0.55, -0.25, 0.8))
            n = (n - d * n.dot(d)).normalized()
            trn(bk, z(p + n * r * 0.8), z(n - d * 0.35), delka, 0.026 + r * 0.22, 5, z(d * -0.03))
        for p in prsty:
            n = 10
            trubka(bk, [(*z(bod_na(p, i / n)), 0.066 * (1 - i / n) ** 0.7 * {3: 1.24, 6: 1.32}.get(i, 1)) for i in range(n + 1)], 5)
        # velký dráp nahoře, zahnutý dopředu a dolů
        d = [(1.60, 0.72, 3.74, 0.075), (1.52, 0.60, 4.00, 0.062), (1.44, 0.38, 4.08, 0.045), (1.40, 0.18, 3.94, 0.0)]
        zaklad = V(d[0][:3])
        d = [(*(zaklad + (V(b[:3]) - zaklad) * 0.9), b[3] * 0.9) for b in d]  # o 10 % menší
        trubka(bd, [(*z(b[:3]), b[3]) for b in prstence(d, 3, 1.05, 0.95)], 6)
        # blána mezi prsty
        cary = prsty + [[tuple(b) for b in vnitrni]]
        nah = random.Random(7 if s == 1 else 12)  # každé křídlo potrhané trochu jinak
        for panel, (a, b, zub) in enumerate(zip(cary, cary[1:], (0.20, 0.22, 0.20))):
            trhlina = 2 * (1 + (panel + (s == 1)) % 2) + 1  # jen uvnitř panelu, špičky u kostí zůstanou ostré
            posun = [0] + [nah.uniform(-0.085, 0.075) for _ in range(nu - 1)] + [0]
            posun[trhlina] = -0.26
            dira = trhlina - 2 if panel == (s == 1) else -1  # jen jedna propálená trhlina v každém křídle
            mrizka = {}
            for i in range(1, na + 1):
                for j in range(nu + 1):
                    u, k = j / nu, i / na
                    luk = 4 * u * (1 - u)
                    t = k * (1 - zub * luk * k ** 2) + posun[j] * max(0.0, (k - 0.55) / 0.45) ** 1.5
                    p = V(bod_na(a, t)).lerp(V(bod_na(b, t)), u)
                    p += V((0, 0.13 * luk * math.sin(math.pi * min(1, t)) + (0.018 if j % 2 else -0.012) * luk * k, 0))  # vyduté, jemně zvlněné
                    mrizka[i, j] = bb.verts.new(z(p))
                    mrizka[i, j][lem] = 0.60 * max(0.0, (k - 0.88) / 0.12)
            if dira >= 0:  # protáhlá, na koncích sevřená, s křivými okraji a žhnoucím lemem
                for i, sevri, skluz in ((3, 0.46, -0.10), (4, 0.16, 0.12), (5, 0.22, -0.06), (6, 0.47, 0.10)):
                    l, r = mrizka[i, dira], mrizka[i, dira + 1]
                    d = r.co - l.co
                    l.co, r.co = l.co + d * (sevri + skluz), r.co - d * (sevri - skluz)
                    l[lem] = r[lem] = 0.58
            vrchol = bb.verts.new(z(zapesti))
            for j in range(nu):
                bb.faces.new((vrchol, mrizka[1, j], mrizka[1, j + 1]))
                for i in range(1, na):
                    if j == dira and i in (3, 4, 5):
                        continue
                    bb.faces.new((mrizka[i, j], mrizka[i + 1, j], mrizka[i + 1, j + 1], mrizka[i, j + 1]))
            for j in (trhlina - 2, trhlina + 1):  # visící cáry
                if 0 < j < nu - 1:
                    l, r = mrizka[na, j], mrizka[na, j + 1]
                    dolu = (l.co - mrizka[na - 1, j].co).normalized()
                    delka = nah.uniform(0.20, 0.36)
                    c = l.co.lerp(r.co, nah.uniform(0.3, 0.7)) + (dolu * 0.4 + V((0, 0, -0.6))) * delka
                    l2, r2, car = (bb.verts.new(p) for p in (l.co.lerp(c, 0.45) + V((0, 0.02, 0)), r.co.lerp(c, 0.55) + V((0, 0.02, 0)), c))
                    for v in (l2, r2, car):
                        v[lem] = 0.64
                    bb.faces.new((l, l2, r2, r))
                    bb.faces.new((l2, car, r2))
    bmesh.ops.remove_doubles(bb, verts=bb.verts, dist=0.002)
    bmesh.ops.delete(bb, geom=[v for v in bb.verts if not v.link_faces], context='VERTS')
    for v in (*bk.verts, *bb.verts, *bd.verts):
        v.co = na_kridlo(v.co) if v.co.x > 0 else zrc(na_kridlo(zrc(v.co)))
    return objekt('Balrog_kridla_kosti', bk, mat_kost), objekt('Balrog_kridla_blana', bb, mat_blana), objekt('Balrog_kridla_drapy', bd, mat_drap)


def trny(o_telo, mat):
    """Trny na předloktích, loktech, ramenou, zádech a ocasu; paty se hledají paprskem na povrchu těla."""
    strom = BVHTree.FromPolygons([v.co.copy() for v in o_telo.data.vertices], [tuple(p.vertices) for p in o_telo.data.polygons])
    bm = bmesh.new()

    def na_povrchu(stred, smer, dosah=1.2):
        d = V(smer).normalized()
        zasah = strom.ray_cast(V(stred) + d * dosah, -d)[0]
        if zasah is None:
            raise RuntimeError(f'trn mimo tělo: {stred}')
        return zasah - d * 0.035

    osa = (ZAPESTI - LOKET).normalized()
    ven = V((0.75, 0.75, 0.1))
    ven = (ven - osa * ven.dot(osa)).normalized()
    for s in (1, -1):
        z = (lambda p: V(p)) if s == 1 else zrc
        for t, delka, r in ((0.02, 0.36, 0.085), (0.24, 0.27, 0.07), (0.44, 0.22, 0.06), (0.62, 0.17, 0.05), (0.78, 0.13, 0.042)):  # předloktí od lokte
            p = na_povrchu(LOKET.lerp(ZAPESTI, t), ven, 0.6)
            trn(bm, z(p), z(ven - osa * 0.75), delka, r, 6, z(-osa * 0.05))
        for t in (0.30, 0.50, 0.70):  # druhá, menší řada
            v2 = (ven + osa.cross(ven) * 0.8).normalized()
            trn(bm, z(na_povrchu(LOKET.lerp(ZAPESTI, t), v2, 0.6)), z(v2 - osa * 0.6), 0.14, 0.045, 5)
        for smer, delka, r in (((0.70, 0.10, 0.80), 0.46, 0.105), ((0.95, 0.35, 0.40), 0.36, 0.090), ((0.35, 0.35, 0.95), 0.34, 0.085),
                               ((0.95, -0.25, 0.45), 0.24, 0.070), ((0.60, 0.70, 0.60), 0.26, 0.070), ((1.0, 0.10, 0.0), 0.18, 0.055)):  # ramena
            trn(bm, z(na_povrchu(RAMENO + V((0.05, 0, 0.02)), smer, 0.9)), z(smer), delka, r, 6, z((0.02, 0.02, 0.03)))
        for zz, delka in ((2.44, 0.13), (2.24, 0.14), (2.02, 0.12)):  # menší řada vedle páteře
            trn(bm, z(na_povrchu((0.20, 0.1, zz + ZV), (0.25, 1, 0.1))), z((0.35, 0.8, 0.45)), delka * 1.3, 0.055, 5)
    # hřeben na zádech a ocase
    for zz, delka in ((2.62, 0.22), (2.47, 0.27), (2.32, 0.29), (2.16, 0.27), (2.00, 0.24), (1.84, 0.21), (1.68, 0.18), (1.53, 0.15)):
        trn(bm, na_povrchu((0, 0.1, zz + ZV), (0, 1, 0)), (0, 0.8, 0.6), delka * 1.35, 0.080, 6, (0, 0.0, 0.05))
    k = krivka(OCAS, 40)
    for i in range(4, 34, 3):
        delka = 0.21 - 0.0042 * i
        p, r = V(k[i][:3]), k[i][3]
        d = (V(k[i + 1][:3]) - V(k[i - 1][:3])).normalized()
        n = (V((0, 0, 1)) - d * d.z).normalized()
        trn(bm, p + n * r * 0.85, n + d * 0.5, delka + r * 0.15, 0.03 + r * 0.2, 5, d * 0.03)
    return objekt('Balrog_trny', bm, mat)


def bod_na(body, t):
    n = 25
    k = krivka(body, n)
    x = t * (n - 1)
    i = min(int(x), n - 2)
    return V(k[i]).lerp(V(k[i + 1]), x - i)


def do_ruky(o, stred, osa, nahoru):
    """Místní Z = osa rukojeti, počátek v dlani."""
    y = (nahoru - osa * nahoru.dot(osa)).normalized()
    x = y.cross(osa)
    o.matrix_world = Matrix.Translation(stred) @ Matrix((x, y, osa)).transposed().to_4x4()


def mec(mat_cepel, mat_rukojet):
    bm = bmesh.new()
    # (z, levá hrana, pravá hrana, tloušťka) – zubatý obrys, uprostřed žlábek
    st = [(0.24, 0.10, 0.10, 0.036), (0.33, 0.13, 0.105, 0.036), (0.42, 0.155, 0.11, 0.036), (0.50, 0.125, 0.12, 0.035), (0.62, 0.105, 0.135, 0.034), (0.70, 0.10, 0.145, 0.034),
          (0.74, 0.135, 0.115, 0.033), (0.80, 0.165, 0.10, 0.032), (0.95, 0.125, 0.11, 0.031), (1.10, 0.11, 0.13, 0.031), (1.16, 0.10, 0.18, 0.030), (1.24, 0.105, 0.145, 0.029),
          (1.40, 0.115, 0.115, 0.027), (1.52, 0.13, 0.105, 0.026), (1.58, 0.175, 0.10, 0.025), (1.70, 0.12, 0.10, 0.023), (1.88, 0.08, 0.10, 0.020), (2.05, 0.045, 0.07, 0.014)]
    pr = [[bm.verts.new(c) for c in ((-l, 0, z), (-l * 0.52, -t, z), (-l * 0.16, -t * 0.55, z), (p * 0.16, -t * 0.55, z), (p * 0.52, -t, z),
                                     (p, 0, z), (p * 0.52, t, z), (p * 0.16, t * 0.55, z), (-l * 0.16, t * 0.55, z), (-l * 0.52, t, z))] for z, l, p, t in st]
    for a, b in zip(pr, pr[1:]):
        for j in range(10):
            bm.faces.new((a[j], a[(j + 1) % 10], b[(j + 1) % 10], b[j]))
    hrot = bm.verts.new((0.03, 0, 2.25))
    for j in range(10):
        bm.faces.new((pr[-1][j], pr[-1][(j + 1) % 10], hrot))
    bm.faces.new(pr[0])
    n = len(bm.faces)
    trubka(bm, [(0, 0, -0.27 + 0.51 * i / 8, 0.043 if i % 2 else 0.035) for i in range(9)], 8)  # omotaná rukojeť
    trubka(bm, [(0, 0, -0.42, 0.0), (0, 0, -0.35, 0.050), (0, 0, -0.31, 0.075), (0, 0, -0.27, 0.066), (0, 0, -0.24, 0.045)], 8)
    for s in (1, -1):  # záštita jako rohy
        trubka(bm, krivka([(0, 0, 0.23, 0.068), (s * 0.13, 0, 0.235, 0.056), (s * 0.25, 0, 0.27, 0.040), (s * 0.34, 0, 0.38, 0.0)], 7), 6)
        trn(bm, (s * 0.12, 0, 0.21), (s * 0.4, 0, -1), 0.12, 0.034, 5)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = 1
    for v in bm.verts:
        v.co *= MEC_K
    o = objekt('Mec', bm, mat_cepel)
    o.data.materials.append(mat_rukojet)
    do_ruky(o, DLAN, OSA_MECE, V((1, 0, 0)))  # ostřím svisle
    return o


def bic(mat_bic, mat_rukojet):
    stred = zrc(DLAN)
    me = bpy.data.objects.new('_pomoc', None)
    do_ruky(me, stred, OSA_BICE, V((0, 0, 1)))
    inv = me.matrix_world.inverted()
    bpy.data.objects.remove(me)
    k = stred + OSA_BICE * 0.27
    svet = [(*k, 0.040), (*(k + OSA_BICE * 0.30 + V((0, 0, -0.02))), 0.046), (-2.54, -0.84, 0.80, 0.046), (-2.76, -1.06, 0.27, 0.043), (-2.88, -1.38, 0.045, 0.040),
            (-2.68, -1.84, 0.04, 0.038), (-2.16, -2.06, 0.04, 0.036), (-1.60, -1.88, 0.04, 0.034), (-1.40, -1.48, 0.04, 0.031), (-1.62, -1.12, 0.04, 0.028),
            (-2.04, -1.10, 0.035, 0.025), (-2.28, -1.40, 0.035, 0.021), (-2.08, -1.68, 0.03, 0.015), (-1.82, -1.58, 0.03, 0.0)]
    usek = krivka(svet, 200)
    print('DELKA BICE', round(sum((V(a[:3]) - V(b[:3])).length for a, b in zip(usek, usek[1:])), 2), 'm')
    bm = bmesh.new()
    body = krivka(svet, BIC_PRSTENCU + 1)
    trubka(bm, [(*(inv @ V(b[:3])), 0.0 if i == BIC_PRSTENCU else max(b[3], 0.006) * (1.10 if i % 2 else 0.90)) for i, b in enumerate(body)], BIC_STRAN)  # pletený: články
    n = len(bm.faces)
    trubka(bm, [(0, 0, -0.29, 0.030), (0, 0, -0.26, 0.055), (0, 0, -0.22, 0.050), (0, 0, -0.20, 0.036)]
           + [(0, 0, -0.17 + 0.40 * i / 6, 0.052 if i % 2 else 0.044) for i in range(7)] + [(0, 0, 0.25, 0.062), (0, 0, 0.29, 0.062)], 8)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = 1
    o = objekt('Bic', bm, mat_bic)
    o.data.materials.append(mat_rukojet)
    do_ruky(o, stred, OSA_BICE, V((0, 0, 1)))
    return o


# ---------- barvy a záře ----------
PALETA_OHNE = [(0.0, (0, 0, 0)), (0.10, (0.022, 0.0006, 0.0)), (0.36, (0.36, 0.014, 0.001)), (0.64, (0.95, 0.105, 0.005)),
               (0.84, (1.0, 0.28, 0.025)), (1.0, (1.0, 0.60, 0.24))]
SILA_ZARE = 2.0
KUZE, ROHOVINA, TRNY = (0.0011, 0.0007, 0.0007), (0.0022, 0.0014, 0.0012), (0.0032, 0.0020, 0.0016)  # černá jako tma, žádná šeď
ZUBY = (0.030, 0.018, 0.011)  # ohořelé, proti žhnoucímu chřtánu tmavé
# díl: (barva, síla prasklin); barva podle materiálu ve slotu
VZHLED = {
    'Balrog_telo': (KUZE, None),
    'Balrog_hlava': (KUZE, 0.30), 'Balrog_celist': (KUZE, 0.30), 'Balrog_lic': ((0.006, 0.0010, 0.0008), 0.40), 'Balrog_rohy': (ROHOVINA, None), 'Balrog_ocas': (KUZE, 0.40),
    'Balrog_prsty': (KUZE, 0.35), 'Balrog_trny': (TRNY, 0.0), 'Balrog_drapy': (TRNY, 0.0), 'Balrog_kridla_drapy': (TRNY, 0.0),
    'Balrog_kopyta': (ROHOVINA, 0.08), 'Balrog_zuby': (ZUBY, 0.0), 'Balrog_zuby_dole': (ZUBY, 0.0), 'Balrog_kridla_kosti': (KUZE, 0.16),
    'Balrog_kridla_blana': ((0.0032, 0.0006, 0.0006), 0.19), 'Balrog_zare_hlavy': ((0.3, 0.05, 0.01), 0.0),
    'Mec': ((0.0035, 0.0028, 0.0032), 0.30), 'Bic': ((0.3, 0.05, 0.01), 0.0),
}
# od jakého úhlu je hrana ostrá (jinak hladká) a jak hrubý je povrch dílu
HRANA = {'Balrog_telo': 75, 'Balrog_hlava': 40, 'Balrog_celist': 40, 'Balrog_rohy': 24, 'Balrog_ocas': 24, 'Balrog_kridla_blana': 60, 'Mec': 14}
HRUBOST = {'Balrog_telo': 1.0, 'Balrog_hlava': 0.60, 'Balrog_celist': 0.60, 'Balrog_lic': 0.5, 'Balrog_rohy': 0.55, 'Balrog_ocas': 0.8, 'Balrog_kopyta': 0.5,
           'Balrog_prsty': 0.5, 'Balrog_kridla_kosti': 0.6, 'Balrog_kridla_blana': 0.45, 'Balrog_trny': 0.35, 'Balrog_drapy': 0.3, 'Balrog_kridla_drapy': 0.35}
# kde na těle praskliny žhnou nejvíc: (střed, dosah, síla), zrcadlově
OHNISKA = [((0, -0.42, 2.84), 0.46, 0.75), ((0, -0.30, 2.38), 0.34, 0.40), (RAMENO, 0.50, 0.45), (LOKET.lerp(ZAPESTI, 0.55), 0.44, 0.58), (KYCEL.lerp(KOLENO, 0.45) + V((0.1, -0.2, 0)), 0.50, 0.45),
           (KOLENO.lerp(KOTNIK, 0.4), 0.40, 0.26), ((0, 0.45, 3.10), 0.60, 0.50)]


def sila_prasklin(jmeno, p):
    if jmeno == 'Balrog_telo':
        q = V((abs(p.x), p.y, p.z))
        return min(1.0, 0.06 + sum(s * math.exp(-((q - V(c)).length / d) ** 2) for c, d, s in OHNISKA))
    if jmeno == 'Balrog_rohy':  # jako na předloze: nejvíc na horním oblouku, špička tmavá
        return max(0.0, min(0.30, (p.z - HLAVA_KAM.z + 0.10) * 0.9))
    return VZHLED[jmeno][1]


def oznac(o):
    """Uloží do sítě barvu, sílu prasklin a místa, která svítí celá (jen pro pečení textur)."""
    me, nah = o.data, random.Random(o.name)
    barva = me.attributes.new('barva', 'FLOAT_COLOR', 'CORNER').data
    prask = me.attributes.new('prask', 'FLOAT', 'CORNER').data
    sviti = me.attributes.new('sviti', 'FLOAT', 'CORNER').data
    hrub = me.attributes.new('hrub', 'FLOAT', 'CORNER').data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(HRANA.get(o.name, 35)))
    if 'okraj' not in me.attributes:
        me.attributes.new('okraj', 'FLOAT', 'POINT')
    if o.name == 'Mec':  # žhnoucí ostří: hrany čepele
        ostri = {v for p in me.polygons if p.material_index == 0 for v in p.vertices if abs(me.vertices[v].co.y) < 1e-5}
        for v in ostri:
            me.attributes['okraj'].data[v].value = 1.0
    for p in me.polygons:
        c = VZHLED[o.name][0]
        zare = 0.0
        if o.name == 'Balrog_zare_hlavy':  # chřtán, dno tlamy, oči, nozdry
            zare = 0.78 if p.index < 80 else 0.27 if p.index < 88 else 0.94 if (p.index - 88) % 16 < 8 else 0.17
        if p.material_index == 1:  # rukojeť
            c, zare = (0.0040, 0.0024, 0.0018), 0.0
        k = nah.uniform(0.90, 1.12)
        for l in p.loop_indices:
            bod = o.matrix_world @ me.vertices[me.loops[l].vertex_index].co
            barva[l].color = (*(x * k for x in c), 1)
            prask[l].value = 0.0 if p.material_index == 1 else sila_prasklin(o.name, bod)
            if o.name == 'Bic' and p.material_index == 0:  # spletený ze žhavých a ohořelých pramenů, ke konci chladne
                prstenec, pramen = divmod(me.loops[l].vertex_index, BIC_STRAN)
                zare = (0.36 + 0.30 * math.cos(2 * math.pi * (pramen / BIC_STRAN + prstenec * 0.21))) * (1.0 - 0.25 * prstenec / BIC_PRSTENCU)
            sviti[l].value = zare
            hrub[l].value = HRUBOST.get(o.name, 0.0)


def pecici_material():
    """Žhavé žíly = zkroucené hrany Voronoiova vzoru v prostoru, takže navazují přes všechny díly."""
    m = bpy.data.materials.new('_peceni')
    m.use_nodes = True
    s = m.node_tree
    s.nodes.clear()

    def uzel(typ, vstupy=(), **vlast):
        n = s.nodes.new(typ)
        for k, v in vlast.items():
            setattr(n, k, v)
        for k, v in dict(vstupy).items():
            if isinstance(v, bpy.types.NodeSocket):
                s.links.new(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n

    def mat(op, a, b=0.0, omez=False):
        return uzel('ShaderNodeMath', {0: a, 1: b}, operation=op, use_clamp=omez).outputs[0]

    atr = {j: uzel('ShaderNodeAttribute', attribute_name=j) for j in ('barva', 'prask', 'sviti', 'okraj', 'hrub')}
    hodn = {j: atr[j].outputs['Fac'] for j in ('prask', 'sviti', 'okraj', 'hrub')}
    misto = uzel('ShaderNodeNewGeometry').outputs['Position']
    vlneni = uzel('ShaderNodeTexNoise', {'Vector': misto, 'Scale': 3.5, 'Detail': 2.0})
    posun = uzel('ShaderNodeVectorMath', {0: vlneni.outputs['Color'], 1: (0.5, 0.5, 0.5)}, operation='SUBTRACT').outputs[0]
    posun = uzel('ShaderNodeVectorMath', {0: posun, 'Scale': 0.28}, operation='SCALE').outputs[0]
    kde = uzel('ShaderNodeVectorMath', {0: misto, 1: posun}, operation='ADD').outputs[0]
    prerus = uzel('ShaderNodeTexNoise', {'Vector': misto, 'Scale': 2.1, 'Detail': 1.0}).outputs[0]
    prerus = uzel('ShaderNodeMapRange', {0: prerus, 1: 0.42, 2: 0.64, 3: 0.0, 4: 1.2}).outputs[0]
    sila = mat('MULTIPLY', hodn['prask'], prerus, True)

    def praskliny(meritko, sirka, mocnina):
        d = uzel('ShaderNodeTexVoronoi', {'Vector': kde, 'Scale': meritko}, feature='DISTANCE_TO_EDGE').outputs['Distance']
        w = mat('ADD', mat('MULTIPLY', mat('POWER', sila, mocnina), sirka * meritko), 1e-4)
        return d, mat('SUBTRACT', 1.0, mat('DIVIDE', d, w), True)

    d1, velke = praskliny(2.7, 0.036, 1.0)
    d2, male = praskliny(7.5, 0.015, 2.8)
    velke = mat('MULTIPLY', velke, mat('ADD', 0.45, mat('MULTIPLY', sila, 0.75)), True)
    odlesk = mat('MULTIPLY', mat('MULTIPLY', mat('SUBTRACT', 1.0, mat('DIVIDE', d1, 0.28), True), sila), 0.17)  # rozehřátá kůže kolem prasklin
    zrno = uzel('ShaderNodeTexNoise', {'Vector': misto, 'Scale': 7.0, 'Detail': 2.0}).outputs[0]
    lem = mat('MULTIPLY', mat('POWER', hodn['okraj'], 2.6), mat('ADD', 0.30, mat('MULTIPLY', zrno, 0.75)))
    cele = mat('MULTIPLY', hodn['sviti'], mat('ADD', 0.62, mat('MULTIPLY', zrno, 0.62)))
    teplo = mat('MAXIMUM', mat('MAXIMUM', velke, mat('MULTIPLY', male, 0.62)), mat('MAXIMUM', odlesk, mat('MAXIMUM', lem, cele)))
    ohen = uzel('ShaderNodeValToRGB', {0: teplo})
    body = ohen.color_ramp.elements
    while len(body) < len(PALETA_OHNE):
        body.new(0.5)
    for e, (kde_na, c) in zip(sorted(body, key=lambda e: e.position), PALETA_OHNE):
        e.position, e.color = kde_na, (*c, 1)
    skvrny = uzel('ShaderNodeMapRange', {0: zrno, 1: 0.3, 2: 0.7, 3: 0.7, 4: 1.3}).outputs[0]
    # povrch: hladká kůže s jemným zrnem, žíly pod ní lehce vystupují
    drsne = uzel('ShaderNodeTexNoise', {'Vector': misto, 'Scale': 26.0, 'Detail': 3.0}).outputs[0]
    vlakna = uzel('ShaderNodeTexNoise', {'Vector': uzel('ShaderNodeVectorMath', {0: misto, 1: (24.0, 24.0, 5.0)}, operation='MULTIPLY').outputs[0], 'Scale': 1.0, 'Detail': 2.0}).outputs[0]
    relief = mat('ADD', mat('ADD', mat('MULTIPLY', drsne, 0.16), mat('MULTIPLY', vlakna, 0.30)), mat('MULTIPLY', mat('MAXIMUM', velke, male), 0.35))
    hrbol = uzel('ShaderNodeBump', {'Strength': 1.0, 'Distance': 0.022, 'Height': mat('MULTIPLY', relief, hodn['hrub'])}).outputs[0]
    # stín v záhybech
    kout = uzel('ShaderNodeAmbientOcclusion', {'Distance': 0.16}, samples=16).outputs['AO']
    kout = uzel('ShaderNodeMapRange', {0: kout, 1: 0.25, 2: 0.95, 3: 0.15, 4: 1.0}).outputs[0]
    skvrny = mat('MULTIPLY', skvrny, kout)
    kuze = uzel('ShaderNodeVectorMath', {0: atr['barva'].outputs['Color'], 'Scale': skvrny}, operation='SCALE').outputs[0]
    vystup = uzel('ShaderNodeEmission')
    konec = uzel('ShaderNodeOutputMaterial')
    s.links.new(vystup.outputs[0], konec.inputs[0])
    povrch = uzel('ShaderNodeBsdfDiffuse', {'Normal': hrbol})
    obraz = s.nodes.new('ShaderNodeTexImage')
    s.nodes.active = obraz
    return m, vystup, {'barva': kuze, 'zare': ohen.outputs[0]}, obraz, lambda: s.links.new(povrch.outputs[0], konec.inputs[0])


def zapec(o, velikost, reliefu=0):
    """UV, zapečení barvy a záře do obrázků (a reliéfu kůže) a výsledný materiál, kterému rozumí GLB."""
    sc = bpy.context.scene
    for me_o in bpy.context.collection.objects:
        me_o.select_set(me_o == o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0018)
    bpy.ops.object.mode_set(mode='OBJECT')

    pec, vystup, zdroje, uzel_obr, na_relief = pecici_material()
    o.data.materials.clear()
    o.data.materials.append(pec)
    for p in o.data.polygons:
        p.material_index = 0
    sc.render.engine = 'CYCLES'
    sc.cycles.device = gpu()
    sc.cycles.samples = 16
    (SLOZKA / 'textury').mkdir(parents=True, exist_ok=True)
    obrazy = {}
    if reliefu:
        zdroje['relief'] = None
    for druh, zdroj in zdroje.items():
        v = reliefu if druh == 'relief' else velikost
        im = bpy.data.images.new(f'{o.name}_{druh}', v, v, alpha=False, is_data=druh == 'relief')
        uzel_obr.image = im
        if druh == 'relief':
            na_relief()
        else:
            pec.node_tree.links.new(zdroj, vystup.inputs['Color'])
        bpy.ops.object.bake(type='NORMAL' if druh == 'relief' else 'EMIT', margin=5, use_clear=True)
        im.filepath_raw = str(SLOZKA / 'textury' / f'{o.name}_{druh}.png')
        im.file_format = 'PNG'
        im.save()
        im.pack()
        obrazy[druh] = im
    m = material(o.name, (1, 1, 1), 0.72)
    m.use_backface_culling = False
    s = m.node_tree
    b = next(n for n in s.nodes if n.type == 'BSDF_PRINCIPLED')
    for druh, vstup in (('barva', 'Base Color'), ('zare', 'Emission Color')):
        n = s.nodes.new('ShaderNodeTexImage')
        n.image = obrazy[druh]
        n.location = (-400, 200 if druh == 'barva' else -200)
        s.links.new(n.outputs[0], b.inputs[vstup])
    if reliefu:
        n, nm = s.nodes.new('ShaderNodeTexImage'), s.nodes.new('ShaderNodeNormalMap')
        n.image = obrazy['relief']
        s.links.new(n.outputs[0], nm.inputs['Color'])
        s.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Emission Strength'].default_value = SILA_ZARE
    b.inputs['Specular IOR Level'].default_value = 0.05  # matná kůže, jinak černá šedne
    o.data.materials[0] = m
    bpy.data.materials.remove(pec)
    for a in ('barva', 'prask', 'sviti', 'okraj', 'hrub'):
        o.data.attributes.remove(o.data.attributes[a])


def spoj_telo():
    """Tělo do jednoho objektu (jeden materiál, jedno vykreslení); díly zůstanou jako skupiny vrcholů pro pozdější kostru."""
    dily = [o for o in bpy.context.collection.objects if o.name.startswith('Balrog_')]
    for o in bpy.context.collection.objects:
        o.select_set(o in dily)
    for o in dily:
        o.vertex_groups.new(name=o.name.replace('Balrog_', '')).add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    hlavni = next(o for o in dily if o.name == 'Balrog_telo')
    bpy.context.view_layer.objects.active = hlavni
    bpy.ops.object.join()
    hlavni.name = hlavni.data.name = 'Balrog'
    return hlavni


def bloom(sc):
    """Rozzáření jen pro obrázky – ve hře se přidá jako efekt."""
    ng = bpy.data.node_groups.new('Zareni', 'CompositorNodeTree')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    vrstva, g, ven = (ng.nodes.new(t) for t in ('CompositorNodeRLayers', 'CompositorNodeGlare', 'NodeGroupOutput'))
    g.inputs['Type'].default_value = 'Bloom'
    g.inputs['Threshold'].default_value = 0.9
    g.inputs['Strength'].default_value = 0.35
    g.inputs['Size'].default_value = 0.35
    ng.links.new(vrstva.outputs['Image'], g.inputs['Image'])
    ng.links.new(g.outputs[0], ven.inputs[0])
    sc.compositing_node_group = ng


# ---------- render ----------
def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    for typ in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = typ
            p.refresh_devices()
        except TypeError:
            continue
        karty = [d for d in p.devices if d.type == typ]
        if karty:
            for d in p.devices:
                d.use = d.type == typ
            print('RENDER NA:', typ, karty[0].name)
            return 'GPU'
    print('RENDER NA: procesor')
    return 'CPU'


def detaily(kam):
    sc = bpy.context.scene
    kam.data.lens = 85
    sc.render.resolution_x = sc.render.resolution_y = 700
    for jmeno, cil, odkud in (('hlava', (0, -0.6, 3.1), (-2.5, -6.5, 0.8)), ('noha', (0.3, 0, 1.2), (-4.5, -7, 0.5)),
                              ('zada', (0, 0.6, 2.4), (3.0, 9.0, 2.5))):
        kam.location = V(cil) + V(odkud)
        kam.rotation_euler = (-V(odkud)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(SLOZKA / f'detail_{jmeno}.png')
        bpy.ops.render.render(write_still=True)


def rendery():
    sc = bpy.context.scene
    kol = bpy.data.collections.new('Studio')  # světla a kamera, do GLB se neexportují
    sc.collection.children.link(kol)

    def pridej(jmeno, data, misto, cil):
        o = bpy.data.objects.new(jmeno, data)
        o.location = misto
        o.rotation_euler = (V(cil) - V(misto)).to_track_quat('-Z', 'Y').to_euler()
        kol.objects.link(o)
        return o

    cam = bpy.data.cameras.new('Kamera')
    cam.lens = 85
    kam = pridej('Kamera', cam, (0, -20, 2), (0, 0, 2))
    sc.camera = kam
    hl, dopl, obrys = (pridej(j, bpy.data.lights.new(j, 'AREA'), (0, 0, 5), (0, 0, 0)) for j in ('Hlavni', 'Doplnkove', 'Obrysove'))
    for o, w, vel in ((hl, 1900, 4), (dopl, 600, 6), (obrys, 3200, 3)):
        o.data.energy, o.data.size = w, vel
    dopl.data.color, obrys.data.color = (0.75, 0.82, 1.0), (1.0, 0.55, 0.35)
    w = sc.world or bpy.data.worlds.new('Svet')
    sc.world = w
    w.use_nodes = True
    pozadi = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    pozadi.inputs[0].default_value = (0.052, 0.036, 0.038, 1)
    pozadi.inputs[1].default_value = 0.9

    sc.render.engine = 'CYCLES'
    sc.cycles.device = gpu()
    sc.cycles.samples = VZORKY
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 1300, 1000
    bloom(sc)
    stred = V((0, 0.1, 2.4))
    (SLOZKA / 'rendery').mkdir(parents=True, exist_ok=True)
    pohledy = {'zepredu': (0, 0.06), 'zboku': (90, 0.06), 'zezadu': (180, 0.06), 'sikmo': (-35, 0.16)}
    for jmeno, (uhel, vyska) in pohledy.items():
        a = math.radians(uhel)
        dopredu, doprava = V((math.sin(a), -math.cos(a), 0)), V((math.cos(a), math.sin(a), 0))
        nahoru = V((0, 0, 1))
        for o, misto in ((kam, stred + (dopredu + nahoru * vyska) * 22.5), (hl, stred + dopredu * 6 - doprava * 5 + nahoru * 5),
                         (dopl, stred + dopredu * 6 + doprava * 6 + nahoru * 1), (obrys, stred - dopredu * 6 + doprava * 3 + nahoru * 5)):
            o.location = misto
            o.rotation_euler = (stred - misto).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(SLOZKA / 'rendery' / f'krok{KROK}_{jmeno}.png')
        bpy.ops.render.render(write_still=True)
    # malá velikost: vejde se postava čitelně do ikonky?
    kam.location = stred + (V((-0.57, -0.82, 0)) + V((0, 0, 0.16))) * 22.5
    kam.rotation_euler = (stred - kam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = 160, 124
    sc.render.filepath = str(SLOZKA / 'rendery' / f'krok{KROK}_maly.png')
    bpy.ops.render.render(write_still=True)
    if '--detaily' in ARGY:  # jen pro kontrolu, do dočasné složky
        detaily(kam)


# ---------- sestavení ----------
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    bpy.context.preferences.filepaths.save_version = 0
    kuze = material('Kuze', (0.16, 0.13, 0.125))
    rohovina = material('Rohovina', (0.36, 0.29, 0.24), 0.6)
    blana = material('Blana', (0.17, 0.065, 0.075))
    zare = material('Zare', (0.95, 0.32, 0.05))
    kamen = material('Cepel', (0.07, 0.065, 0.075), 0.45)
    rukojet = material('Rukojet', (0.20, 0.12, 0.08))

    o_telo = telo(kuze)
    trny(o_telo, rohovina)

    hlava(kuze, zare, rohovina)
    rohy(rohovina)
    ocas(kuze)
    ruce(kuze, rohovina)
    kopyta(rohovina)
    kridla(kuze, blana, rohovina)
    mec(kamen, rukojet)
    bic(zare, rukojet)

    celkem = 0
    for o in bpy.context.collection.objects:
        if o.type != 'MESH':
            continue
        t = sum(len(p.vertices) - 2 for p in o.data.polygons)
        celkem += t
        b = bmesh.new()
        b.from_mesh(o.data)
        print(f'DIL {o.name:22s} {t:5d} troj. | otevrenych hran {sum(e.is_boundary for e in b.edges)}, vadnych {sum(len(e.link_faces) > 2 for e in b.edges)}'
              f' | nulovych ploch {sum(f.calc_area() < 1e-7 for f in b.faces)}')
        b.free()
    print('CELKEM', celkem)

    bpy.context.view_layer.update()
    for o in bpy.context.collection.objects:
        oznac(o)
    zapec(spoj_telo(), 2048, 2048)
    zapec(bpy.data.objects['Mec'], 512)
    zapec(bpy.data.objects['Bic'], 256)
    for m in [m for m in bpy.data.materials if not m.users]:
        bpy.data.materials.remove(m)

    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.context.collection.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(SLOZKA / 'balrog.glb'), export_format='GLB', use_selection=True,
                              export_image_format='JPEG', export_jpeg_quality=88)
    if '--bez-renderu' not in ARGY:
        rendery()
    bpy.ops.wm.save_as_mainfile(filepath=str(SLOZKA / 'balrog.blend'), compress=True)
    print('HOTOVO')


main()
