"""Balrog – 3D postava (low-poly), celá postavená skriptem.

Spuštění (z kořene projektu):
  blender --background --factory-startup --python 3d/balrog/balrog.py -- [--bez-renderu] [--vzorky 48]

Výstup vedle skriptu: balrog.blend, balrog.glb, textury/*.png, rendery/krok3_*.png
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

KROK = '6'
SLOZKA = Path(__file__).resolve().parent
ARGY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
VZORKY = int(ARGY[ARGY.index('--vzorky') + 1]) if '--vzorky' in ARGY else 48
V = Vector

# ---------- póza: klouby levé (+X) strany, pravá je zrcadlová ----------
RAMENO = V((0.86, 0.06, 2.42))
LOKET = V((1.27, 0.14, 1.84))
ZAPESTI = V((1.52, -0.10, 1.32))
DLAN = V((1.60, -0.20, 1.12))
KYCEL = V((0.43, 0.05, 1.30))
KOLENO = V((0.61, -0.20, 0.82))
KOTNIK = V((0.64, 0.17, 0.42))
KOPYTO = V((0.66, 0.0, 0.0))
OSA_MECE = V((0.08, -0.94, -0.34)).normalized()
OSA_BICE = V((-0.70, -0.60, -0.38)).normalized()

OCAS = [(0, 0.26, 1.34, 0.36), (0, 0.58, 1.07, 0.315), (0.03, 0.94, 0.68, 0.24), (0.16, 1.34, 0.34, 0.17),
        (0.46, 1.70, 0.17, 0.12), (0.90, 1.88, 0.14, 0.075), (1.30, 1.78, 0.32, 0.045), (1.50, 1.62, 0.62, 0.0)]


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


def trn(bm, pata, smer, delka, r, stran=4, ohyb=None):
    """Trn: rovný kužel, nebo se zadaným ohybem prohnutý."""
    p, d = V(pata), V(smer).normalized()
    if ohyb is None:
        trubka(bm, [(*p, r), (*(p + d * delka), 0.0)], stran)
    else:
        o = V(ohyb)
        trubka(bm, [(*p, r), (*(p + d * delka * 0.5), r * 0.62), (*(p + d * delka + o), 0.0)], stran)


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
    # trup: pánev, pas, hrudník, hrb
    elipsoid(bm, (0, 0.06, 1.36), (0.42, 0.31, 0.27))
    elipsoid(bm, (0, 0.02, 1.68), (0.40, 0.29, 0.34))
    elipsoid(bm, (0, 0.06, 2.14), (0.66, 0.42, 0.46))
    elipsoid(bm, (0, 0.24, 2.46), (0.60, 0.36, 0.34))
    sval(bm, (0, 0.12, 2.50), (0, -0.42, 2.44), 0.34, 0.24)  # krk dopředu
    for s in (1, -1):
        z = (lambda p: V(p)) if s == 1 else zrc
        elipsoid(bm, z((0.29, -0.24, 2.16)), (0.32, 0.19, 0.24))  # prsa
        elipsoid(bm, z((0.44, 0.20, 2.02)), (0.25, 0.28, 0.46))  # zádový sval
        elipsoid(bm, z((0.14, -0.22, 1.66)), (0.13, 0.10, 0.30))  # břicho
        sval(bm, z((0.18, 0.20, 2.66)), z(RAMENO), 0.25, 0.27)  # trapéz
        elipsoid(bm, z(RAMENO + V((0.05, 0, 0.02))), (0.36, 0.34, 0.37))  # rameno
        sval(bm, z(RAMENO), z(LOKET), 0.24, 0.17, 0.05)
        elipsoid(bm, z(RAMENO.lerp(LOKET, 0.55) + V((0, -0.09, 0))), (0.17, 0.16, 0.24), z(LOKET - RAMENO))
        sval(bm, z(LOKET), z(ZAPESTI), 0.19, 0.135, 0.055)  # předloktí
        sval(bm, z(ZAPESTI), z(DLAN + V((-0.03, 0.035, 0.09))), 0.13, 0.13)  # hřbet ruky
        elipsoid(bm, z((0.34, 0.22, 1.27)), (0.32, 0.29, 0.31))  # hýždě
        sval(bm, z(KYCEL), z(KOLENO), 0.34, 0.215, 0.075)  # mohutné stehno
        elipsoid(bm, z(KYCEL.lerp(KOLENO, 0.45) + V((0.07, -0.12, 0))), (0.27, 0.25, 0.36), z(KOLENO - KYCEL))
        sval(bm, z(KOLENO), z(KOTNIK), 0.21, 0.135, 0.05)
        sval(bm, z(KOTNIK), z(KOPYTO + V((0, 0.03, 0.24))), 0.145, 0.165)
    sval(bm, (0, 0.20, 1.38), (0, 0.55, 1.10), 0.36, 0.29)  # kořen ocasu
    return slit('Balrog_telo', bm, mat, 0.03, 1500, 5)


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
    """Podle obrazky/spolecne/balrog_nahled_novy.jpg: klínovité obočí, krátký čenich, dlouhá úzká čelist."""
    bm = bmesh.new()
    # lebka a horní čelist: (y, [temeno, obočí, spánek, líce, pysk, patro] jako (x, z))
    lebka = [
        (-1.03, [(0, 2.47), (0.05, 2.47), (0.095, 2.42), (0.125, 2.35), (0.125, 2.27), (0, 2.30)]),
        (-0.95, [(0, 2.56), (0.07, 2.555), (0.125, 2.47), (0.165, 2.37), (0.165, 2.26), (0, 2.31)]),
        (-0.85, [(0, 2.62), (0.12, 2.64), (0.20, 2.53), (0.215, 2.40), (0.195, 2.28), (0, 2.33)]),
        (-0.70, [(0, 2.70), (0.20, 2.75), (0.29, 2.57), (0.265, 2.42), (0.225, 2.31), (0, 2.34)]),
        (-0.48, [(0, 2.79), (0.22, 2.80), (0.31, 2.59), (0.28, 2.40), (0.22, 2.24), (0, 2.22)]),
        (-0.28, [(0, 2.74), (0.18, 2.72), (0.24, 2.56), (0.22, 2.38), (0.16, 2.24), (0, 2.18)]),
    ]
    pul_prurez(bm, [[(x, y, z) for x, z in r] for y, r in lebka])
    def cel(p, k=0.80):  # zkrácení dolní čelisti směrem ke kloubu
        return (p[0], -0.42 + (p[1] + 0.42) * k, 2.27 + (p[2] - 2.27) * k)

    # dolní čelist: od kloubu šikmo dolů dopředu, uvnitř žlab
    celist = []
    for y, z, s, stena, dno in ((-0.42, 2.27, 0.245, 0.07, 0.08), (-0.60, 2.12, 0.225, 0.10, 0.07), (-0.80, 1.93, 0.165, 0.10, 0.07),
                                (-0.93, 1.80, 0.120, 0.10, 0.075), (-1.00, 1.75, 0.085, 0.085, 0.05)):
        _, y, z = cel((0, y, z))
        b = lambda x, h: (x, y - 0.707 * h, z + 0.707 * h)
        celist.append([b(0, -dno), b(s * 0.72, -dno), b(s, 0), b(s * 0.96, stena), b(s * 0.72, stena), b(s * 0.62, 0.02), b(0, 0.0)])
    pul_prurez(bm, celist)
    for s in (1, -1):
        # obočí do V, plynule přechází v roh
        trubka(bm, [(s * x, y, z, r) for x, y, z, r in ((0.015, -1.00, 2.50, 0.028), (0.13, -0.91, 2.60, 0.055), (0.29, -0.79, 2.68, 0.085), (0.47, -0.75, 2.72, 0.06), (0.62, -0.72, 2.72, 0.0))], 5)
        # napjatá kůže mezi lícní kostí a čelistí
        vne = [(0.275, -0.46, 2.44), (0.225, -0.80, 2.33), (0.215, -0.635, 2.22), cel((0.212, -0.72, 2.03)), (0.25, -0.42, 2.22)]
        a = [bm.verts.new((s * x, y, z)) for x, y, z in vne]
        b = [bm.verts.new((s * (x - 0.05), y, z)) for x, y, z in vne]
        for i, j, k in ((0, 1, 2), (0, 2, 4), (2, 3, 4)):
            bm.faces.new((a[i], a[j], a[k]))
            bm.faces.new((b[k], b[j], b[i]))
        for i in range(5):
            bm.faces.new((a[i], b[i], b[(i + 1) % 5], a[(i + 1) % 5]))
    zare = bmesh.new()
    bmesh.ops.create_icosphere(zare, subdivisions=1, radius=1, matrix=Matrix.Translation((0, -0.56, 2.265)) @ Matrix.Diagonal((0.19, 0.10, 0.11, 1)))
    kosoctverec(zare, cel((0, -0.73, 2.02)), (0, -0.16, -0.152), (0.115, 0, 0), (0, -0.035, 0.035))  # žár na dně tlamy
    zub = bmesh.new()
    for s in (1, -1):
        kosoctverec(zare, (s * 0.187, -0.895, 2.535), (s * 0.068, 0.045, 0.036), (s * -0.016, 0.0, 0.032), (s * 0.018, -0.034, 0.0))  # oko u kořene rohu
        kosoctverec(zare, (s * 0.048, -1.018, 2.415), (s * 0.014, 0.0, -0.062), (s * 0.034, 0.012, 0.0), (0, -0.024, 0.006))  # nozdra
        horni = [(0.022, -1.02, 0.045, 0.018), (0.066, -1.02, 0.06, 0.02), (0.118, -1.00, 0.17, 0.034), (0.155, -0.92, 0.07, 0.022), (0.175, -0.84, 0.06, 0.02)]
        for x, y, d, r in horni:
            trubka(zub, [(s * x, y, 2.29, r), (s * (x - 0.012), y - 0.01, 2.27 - d, 0.0)], 3)
        for x, y, z in ((0.185, -0.77, 2.10), (0.155, -0.88, 1.99), (0.125, -0.97, 1.90)):
            _, y, z = cel((x, y, z))
            trubka(zub, [(s * x, y, z - 0.02, 0.022), (s * x, y - 0.035, z + 0.065, 0.0)], 3)
        _, dy, dz = V(cel((0, -1.0, 1.75))) - V((0, -1.0, 1.75))  # posun brady
        trubka(zub, [(s * 0.035, -1.055 + dy, 1.80 + dz, 0.018), (s * 0.035, -1.09 + dy, 1.87 + dz, 0.0)], 3)
        trubka(zub, [(s * 0.09, -0.99 + dy, 1.79 + dz, 0.034), (s * 0.165, -1.03 + dy, 1.80 + dz, 0.026), (s * 0.20, -1.06 + dy, 1.88 + dz, 0.0)], 4)  # kly na bradě
    hotovo = [objekt('Balrog_hlava', bm, mat), objekt('Balrog_zare_hlavy', zare, mat_zare), objekt('Balrog_zuby', zub, mat_zub)]
    for o in hotovo:
        zvetsi_hlavu(o)
    return hotovo


HLAVA_K, HLAVA_STRED = 0.84, V((0, -0.42, 2.44))  # velikost hlavy i s rohy; čte ji i pohyby.py


def zvetsi_hlavu(o, k=HLAVA_K, stred=HLAVA_STRED):
    for v in o.data.vertices:
        v.co = stred + (v.co - stred) * k


def rohy(mat):
    """Z obočí rovnou do stran, pak ohyb dolů a špička vytočená zase dolů (ne půlkruh)."""
    bm = bmesh.new()
    for s in (1, -1):
        body = [(0.08, -0.60, 2.57, 0.12), (0.34, -0.66, 2.69, 0.175), (0.60, -0.62, 2.71, 0.18), (0.84, -0.60, 2.60, 0.16),
                (0.97, -0.62, 2.37, 0.135), (0.89, -0.69, 2.11, 0.112), (0.69, -0.79, 1.95, 0.088), (0.49, -0.89, 1.87, 0.058), (0.41, -0.95, 1.70, 0.0)]
        k = krivka(body, 19)
        # rýhy: střídavě silnější a užší prstence
        trubka(bm, [(s * x, y, z, r * (1 if i in (0, 18) else 1.07 if i % 2 else 0.91)) for i, (x, y, z, r) in enumerate(k)], 6, 1.12)
        for i, d in ((4, 0.09), (6, 0.12), (8, 0.13), (10, 0.11), (12, 0.08)):  # hrboly po vnějším okraji
            i += i % 2 == 0
            p, r = V(k[i][:3]), k[i][3]
            ven = V((p.x - 0.42, 0, p.z - 2.30)).normalized()
            ven = (ven + (p - V(k[i - 1][:3])).normalized() * 0.35).normalized()
            trn(bm, V((s * p.x, p.y, p.z)) + V((s * ven.x, 0, ven.z)) * r * 0.85, (s * ven.x, 0.1, ven.z), d * 0.55 + r * 0.2, r * 0.5)
    o = objekt('Balrog_rohy', bm, mat)
    zvetsi_hlavu(o)
    return o


def ocas(mat):
    bm = bmesh.new()
    trubka(bm, krivka(OCAS, 15), 8)
    return objekt('Balrog_ocas', bm, mat)


def ruce(mat, mat_drap):
    """Prsty sevřené kolem rukojeti (osa podle zbraně)."""
    bm, bd = bmesh.new(), bmesh.new()
    for stred, osa, zap, s in ((DLAN, OSA_MECE, ZAPESTI, 1), (zrc(DLAN), OSA_BICE, zrc(ZAPESTI), -1)):
        p = zap - stred
        p = (p - osa * p.dot(osa)).normalized()  # od rukojeti k zápěstí
        q = osa.cross(p) * s
        bod = lambda uhel, r, podel: stred + (p * math.cos(uhel) + q * math.sin(uhel)) * r + osa * podel
        # dlaň vyplňuje místo mezi zápěstím a rukojetí
        trubka(bm, [(*(stred + p * 0.085 + osa * d), r) for d, r in ((-0.17, 0.05), (-0.13, 0.095), (0.13, 0.10), (0.18, 0.05))], 6)
        for i in range(4):
            podel = (i - 1.5) * 0.085
            r = [0.052, 0.056, 0.052, 0.045]
            uhly = [0.25, 1.35, 2.35, 3.25]
            b = [(*bod(u, 0.095, podel), r[k]) for k, u in enumerate(uhly)]
            trubka(bm, b, 4)
            trubka(bd, [(*bod(3.10, 0.095, podel), 0.036), (*bod(4.3, 0.125, podel), 0.0)], 4)
        b = [(*bod(-0.3, 0.10, 0.10), 0.062), (*bod(-1.3, 0.105, 0.14), 0.056), (*bod(-2.2, 0.115, 0.12), 0.046)]
        trubka(bm, b, 4)
        trubka(bd, [(*bod(-2.1, 0.115, 0.12), 0.037), (*bod(-3.0, 0.15, 0.10), 0.0)], 4)
    return objekt('Balrog_prsty', bm, mat), objekt('Balrog_drapy', bd, mat_drap)


def kopyta(mat):
    """Mohutná trojcípá kopyta: pevná pata a tři hranaté špičaté cípy dopředu."""
    bm = bmesh.new()

    def spoj(prsteny):
        for p, q in zip(prsteny, prsteny[1:]):
            n = len(p)
            for j in range(n):
                bm.faces.new((p[j], p[(j + 1) % n], q[(j + 1) % n], q[j]))
        bm.faces.new(prsteny[0])
        bm.faces.new(prsteny[-1])

    pata = [(math.sin(u) * 1.0, -math.cos(u)) for u in (math.pi / 4 * j for j in range(8))]
    cip = [(0.21, 0), (0.09, 0.105), (-0.10, 0.075), (-0.10, -0.075), (0.09, -0.105)]  # (dopředu, do strany)
    for s in (1, -1):
        bod = lambda x, y, z: (s * (KOPYTO.x + x), KOPYTO.y + 0.04 + y, z)
        spoj([[bm.verts.new(bod(x * r, y * r + dy, z)) for x, y in pata] for z, r, dy in ((0.37, 0.155, 0.0), (0.27, 0.20, 0.0), (0.0, 0.225, 0.03))])
        for uhel in (-52, 0, 52):
            u = math.radians(uhel)
            dopredu, stranou = (math.sin(u), -math.cos(u)), (math.cos(u), math.sin(u))
            spoj([[bm.verts.new(bod(*(dopredu[o] * (vzdal + a * m) + stranou[o] * b * m for o in (0, 1)), z)) for a, b in cip]
                  for z, vzdal, m in ((0.33, 0.055, 0.55), (0.14, 0.155, 0.95), (0.0, 0.205, 1.08))])
    return objekt('Balrog_kopyta', bm, mat)


def kridla(mat_kost, mat_blana, mat_drap):
    koren, loket, zapesti = V((0.26, 0.42, 2.52)), V((0.98, 0.72, 2.86)), V((1.62, 0.74, 3.72))
    prsty = [  # od vnějšího k vnitřnímu, body od zápěstí ke špičce
        [(1.62, 0.74, 3.72), (2.45, 0.90, 3.72), (3.10, 0.92, 3.18), (3.42, 0.80, 2.42)],
        [(1.62, 0.74, 3.72), (2.18, 0.98, 3.18), (2.62, 1.02, 2.36), (2.78, 0.88, 1.46)],
        [(1.62, 0.74, 3.72), (1.80, 1.00, 2.94), (1.94, 1.04, 2.10), (1.92, 0.90, 1.16)],
    ]
    vnitrni = [zapesti, loket, koren, V((0.22, 0.40, 1.60))]
    na, nu = 6, 4
    bk, bb, bd = bmesh.new(), bmesh.new(), bmesh.new()
    lem = bb.verts.layers.float.new('okraj')  # 1 = potrhaný okraj, ten bude žhnout
    for s in (1, -1):
        z = lambda p: (s * p[0], p[1], p[2])
        trubka(bk, [(*z(p[:3]), p[3]) for p in krivka([(*koren, 0.15), (*loket, 0.115), (*zapesti, 0.085)], 6)], 6)
        elipsa = [(*z(zapesti + V((-0.05, 0, -0.08))), 0.07), (*z(zapesti + V((0.01, 0, 0.02))), 0.115), (*z(zapesti + V((0.07, 0, 0.07))), 0.07)]
        trubka(bk, elipsa, 6)
        for p in prsty:
            trubka(bk, [(*z(bod_na(p, i / na)), 0.066 * (1 - i / na) ** 0.7) for i in range(na + 1)], 3)
        # velký dráp nahoře, zahnutý dopředu a dolů
        d = [(1.60, 0.72, 3.74, 0.075), (1.52, 0.60, 4.00, 0.062), (1.44, 0.38, 4.08, 0.045), (1.40, 0.18, 3.94, 0.0)]
        zaklad = V(d[0][:3])
        d = [(*(zaklad + (V(b[:3]) - zaklad) * 0.9), b[3] * 0.9) for b in d]  # o 10 % menší
        trubka(bd, [(*z(b[:3]), b[3]) for b in krivka(d, 5)], 5)
        # blána mezi prsty
        cary = prsty + [[tuple(b) for b in vnitrni]]
        nah = random.Random(7 if s == 1 else 12)  # každé křídlo potrhané trochu jinak
        for panel, (a, b, zub) in enumerate(zip(cary, cary[1:], (0.20, 0.22, 0.20))):
            trhlina = 1 + (panel + (s == 1)) % 2  # jen uvnitř panelu, špičky u kostí zůstanou ostré
            posun = [0] + [nah.uniform(-0.07, 0.07) for _ in range(nu - 1)] + [0]
            mrizka = {}
            for i in range(1, na + 1):
                for j in range(nu + 1):
                    u = j / nu
                    luk = 4 * u * (1 - u)
                    t = i / na * (1 - zub * luk * (i / na) ** 2) + (posun[j] if i == na else 0)
                    pa = V(bod_na(a, t))
                    pb = V(bod_na(b, t))
                    p = pa.lerp(pb, u) + V((0, 0.13 * luk * math.sin(math.pi * min(1, t)), 0))
                    mrizka[i, j] = bb.verts.new(z(p))
                    mrizka[i, j][lem] = 0.80 if i == na else 0.0
            vrchol = bb.verts.new(z(zapesti))
            for j in range(nu):
                bb.faces.new((vrchol, mrizka[1, j], mrizka[1, j + 1]))
                for i in range(1, na):
                    if i == na - 1 and j == trhlina:  # vytržený kus okraje
                        bb.faces.new((mrizka[i, j], mrizka[i + 1, j + 1], mrizka[i, j + 1]))
                    else:
                        bb.faces.new((mrizka[i, j], mrizka[i + 1, j], mrizka[i + 1, j + 1], mrizka[i, j + 1]))
                if j != trhlina and 0 < j < nu - 1:  # visící cár
                    l, r = mrizka[na, j], mrizka[na, j + 1]
                    dolu = (l.co - mrizka[na - 1, j].co).normalized()
                    c = l.co.lerp(r.co, nah.uniform(0.3, 0.7)) + (dolu * 0.4 + V((0, 0, -0.6))) * nah.uniform(0.22, 0.36)
                    car = bb.verts.new(c)
                    car[lem] = 0.92
                    bb.faces.new((l, car, r))
    bmesh.ops.remove_doubles(bb, verts=bb.verts, dist=0.002)
    bmesh.ops.delete(bb, geom=[v for v in bb.verts if not v.link_faces], context='VERTS')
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
        for t, delka, r in ((0.02, 0.34, 0.085), (0.26, 0.25, 0.07), (0.48, 0.21, 0.06), (0.68, 0.16, 0.05)):  # předloktí od lokte
            c = LOKET.lerp(ZAPESTI, t)
            p = na_povrchu(c, ven, 0.6)
            trn(bm, z(p), z(ven - osa * 0.75), delka, r, 4, z(-osa * 0.05))
        for t in (0.36, 0.60):  # druhá, menší řada
            v2 = (ven + osa.cross(ven) * 0.8).normalized()
            trn(bm, z(na_povrchu(LOKET.lerp(ZAPESTI, t), v2, 0.6)), z(v2 - osa * 0.6), 0.14, 0.045)
        for smer, delka, r in (((0.75, 0.05, 0.75), 0.24, 0.085), ((0.95, 0.35, 0.35), 0.20, 0.075), ((0.40, 0.30, 0.95), 0.19, 0.07)):  # ramena
            trn(bm, z(na_povrchu(RAMENO + V((0.05, 0, 0.02)), smer, 0.9)), z(smer), delka, r)
    # hřeben na zádech a ocase
    for zz, delka in ((2.58, 0.24), (2.36, 0.27), (2.13, 0.25), (1.90, 0.21), (1.68, 0.17)):
        trn(bm, na_povrchu((0, 0.1, zz), (0, 1, 0)), (0, 0.8, 0.6), delka, 0.075)
    k = krivka(OCAS, 40)
    for i, delka in ((5, 0.20), (9, 0.20), (13, 0.18), (17, 0.16), (21, 0.14), (25, 0.12), (29, 0.10)):
        p, r = V(k[i][:3]), k[i][3]
        d = (V(k[i + 1][:3]) - V(k[i - 1][:3])).normalized()
        n = (V((0, 0, 1)) - d * d.z).normalized()
        trn(bm, p + n * r * 0.85, n + d * 0.5, delka + r * 0.15, 0.03 + r * 0.2)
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
    # (z, levá hrana, pravá hrana, tloušťka) – zubatý obrys
    st = [(0.24, 0.10, 0.10, 0.035), (0.42, 0.15, 0.11, 0.035), (0.70, 0.10, 0.14, 0.033), (0.78, 0.16, 0.10, 0.032), (1.10, 0.11, 0.12, 0.030),
          (1.18, 0.10, 0.18, 0.029), (1.50, 0.12, 0.11, 0.026), (1.58, 0.17, 0.10, 0.025), (1.88, 0.08, 0.10, 0.020)]
    pr = [[bm.verts.new(c) for c in ((-l, 0, z), (0, -t, z), (p, 0, z), (0, t, z))] for z, l, p, t in st]
    for a, b in zip(pr, pr[1:]):
        for j in range(4):
            bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
    hrot = bm.verts.new((0.03, 0, 2.25))
    for j in range(4):
        bm.faces.new((pr[-1][j], pr[-1][(j + 1) % 4], hrot))
    bm.faces.new(pr[0])
    n = len(bm.faces)
    trubka(bm, [(0, 0, -0.27, 0.036), (0, 0, 0.24, 0.042)], 6)
    trubka(bm, [(0, 0, -0.40, 0.0), (0, 0, -0.31, 0.075), (0, 0, -0.24, 0.045)], 5)
    for s in (1, -1):  # záštita
        trubka(bm, [(0, 0, 0.23, 0.065), (s * 0.18, 0, 0.25, 0.05), (s * 0.33, 0, 0.36, 0.0)], 4)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = 1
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
    k = stred + OSA_BICE * 0.26
    svet = [(*k, 0.040), (*(k + OSA_BICE * 0.30 + V((0, 0, -0.02))), 0.046), (-2.36, -0.82, 0.56, 0.045), (-2.60, -1.02, 0.22, 0.042), (-2.72, -1.36, 0.045, 0.040),
            (-2.56, -1.80, 0.04, 0.038), (-2.10, -2.02, 0.04, 0.036), (-1.60, -1.88, 0.04, 0.034), (-1.40, -1.48, 0.04, 0.031), (-1.62, -1.12, 0.04, 0.028),
            (-2.04, -1.10, 0.035, 0.025), (-2.28, -1.40, 0.035, 0.021), (-2.08, -1.68, 0.03, 0.015), (-1.82, -1.58, 0.03, 0.0)]
    usek = krivka(svet, 200)
    print('DELKA BICE', round(sum((V(a[:3]) - V(b[:3])).length for a, b in zip(usek, usek[1:])), 2), 'm')
    bm = bmesh.new()
    trubka(bm, [(*(inv @ V(b[:3])), max(b[3], 0)) for b in krivka(svet, 38)], 4)
    n = len(bm.faces)
    trubka(bm, [(0, 0, -0.26, 0.055), (0, 0, -0.20, 0.038), (0, 0, 0.22, 0.042), (0, 0, 0.29, 0.060)], 6)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = 1
    o = objekt('Bic', bm, mat_bic)
    o.data.materials.append(mat_rukojet)
    do_ruky(o, stred, OSA_BICE, V((0, 0, 1)))
    return o


# ---------- barvy a záře ----------
PALETA_OHNE = [(0.0, (0, 0, 0)), (0.10, (0.03, 0.001, 0.0)), (0.34, (0.55, 0.035, 0.003)), (0.64, (1.0, 0.20, 0.012)),
               (0.84, (1.0, 0.40, 0.05)), (1.0, (1.0, 0.62, 0.27))]
SILA_ZARE = 2.0
KUZE, ROHOVINA, TRNY = (0.0075, 0.0052, 0.0050), (0.022, 0.0145, 0.0115), (0.036, 0.024, 0.018)
# díl: (barva, síla prasklin); barva podle materiálu ve slotu
VZHLED = {
    'Balrog_telo': (KUZE, None), 'Balrog_hlava': (KUZE, 0.20), 'Balrog_rohy': (ROHOVINA, None), 'Balrog_ocas': (KUZE, 0.36),
    'Balrog_prsty': (KUZE, 0.30), 'Balrog_trny': (TRNY, 0.0), 'Balrog_drapy': (TRNY, 0.0), 'Balrog_kridla_drapy': (TRNY, 0.0),
    'Balrog_kopyta': (ROHOVINA, 0.14), 'Balrog_zuby': ((0.42, 0.27, 0.13), 0.0), 'Balrog_kridla_kosti': (KUZE, 0.16),
    'Balrog_kridla_blana': ((0.020, 0.0032, 0.0036), 0.17), 'Balrog_zare_hlavy': ((0.3, 0.05, 0.01), 0.0),
    'Mec': ((0.010, 0.009, 0.011), 0.30), 'Bic': ((0.3, 0.05, 0.01), 0.0),
}
# kde na těle praskliny žhnou nejvíc: (střed, dosah, síla), zrcadlově
OHNISKA = [((0, -0.35, 2.10), 0.50, 0.65), (RAMENO, 0.42, 0.45), (LOKET.lerp(ZAPESTI, 0.5), 0.40, 0.60), (KYCEL.lerp(KOLENO, 0.45) + V((0.1, -0.2, 0)), 0.42, 0.45),
           ((0, 0.35, 2.55), 0.50, 0.55)]


def sila_prasklin(jmeno, p):
    if jmeno == 'Balrog_telo':
        q = V((abs(p.x), p.y, p.z))
        return min(1.0, 0.05 + sum(s * math.exp(-((q - V(c)).length / d) ** 2) for c, d, s in OHNISKA))
    if jmeno == 'Balrog_rohy':  # jako na předloze: nejvíc na horním oblouku, špička tmavá
        return max(0.0, min(0.42, (p.z - 2.15) * 0.75))
    return VZHLED[jmeno][1]


def oznac(o):
    """Uloží do sítě barvu, sílu prasklin a místa, která svítí celá (jen pro pečení textur)."""
    me, nah = o.data, random.Random(o.name)
    barva = me.attributes.new('barva', 'FLOAT_COLOR', 'CORNER').data
    prask = me.attributes.new('prask', 'FLOAT', 'CORNER').data
    sviti = me.attributes.new('sviti', 'FLOAT', 'CORNER').data
    if 'okraj' not in me.attributes:
        me.attributes.new('okraj', 'FLOAT', 'POINT')
    if o.name == 'Mec':  # žhnoucí ostří: hrany čepele
        ostri = {v for p in me.polygons if p.material_index == 0 for v in p.vertices if abs(me.vertices[v].co.y) < 1e-5}
        for v in ostri:
            me.attributes['okraj'].data[v].value = 1.0
    for p in me.polygons:
        c = VZHLED[o.name][0]
        zare = {'Balrog_zare_hlavy': 0.95, 'Bic': 0.74}.get(o.name, 0.0)
        if p.material_index == 1:  # rukojeť
            c, zare = (0.045, 0.022, 0.014), 0.0
        k = nah.uniform(0.72, 1.35)  # každá ploška trochu jiná, ať je vidět lámaný tvar
        for l in p.loop_indices:
            bod = o.matrix_world @ me.vertices[me.loops[l].vertex_index].co
            barva[l].color = (*(x * k for x in c), 1)
            prask[l].value = 0.0 if p.material_index == 1 else sila_prasklin(o.name, bod)
            sviti[l].value = zare


def pecici_material():
    """Praskliny = hrany Voronoiova vzoru v prostoru, takže navazují přes všechny díly."""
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

    atr = {j: uzel('ShaderNodeAttribute', attribute_name=j) for j in ('barva', 'prask', 'sviti', 'okraj')}
    hodn = {j: atr[j].outputs['Fac'] for j in ('prask', 'sviti', 'okraj')}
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

    d1, velke = praskliny(2.7, 0.042, 1.0)
    _, male = praskliny(7.5, 0.017, 2.8)
    velke = mat('MULTIPLY', velke, mat('ADD', 0.45, mat('MULTIPLY', sila, 0.75)), True)
    odlesk = mat('MULTIPLY', mat('MULTIPLY', mat('SUBTRACT', 1.0, mat('DIVIDE', d1, 0.34), True), sila), 0.20)  # rozehřátá kůže kolem prasklin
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
    kuze = uzel('ShaderNodeVectorMath', {0: atr['barva'].outputs['Color'], 'Scale': skvrny}, operation='SCALE').outputs[0]
    vystup = uzel('ShaderNodeEmission')
    s.links.new(vystup.outputs[0], uzel('ShaderNodeOutputMaterial').inputs[0])
    obraz = s.nodes.new('ShaderNodeTexImage')
    s.nodes.active = obraz
    return m, vystup, {'barva': kuze, 'zare': ohen.outputs[0]}, obraz


def zapec(o, velikost):
    """UV, zapečení barvy a záře do obrázků a výsledný materiál, kterému rozumí GLB."""
    sc = bpy.context.scene
    for me_o in bpy.context.collection.objects:
        me_o.select_set(me_o == o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0025)
    bpy.ops.object.mode_set(mode='OBJECT')

    pec, vystup, zdroje, uzel_obr = pecici_material()
    o.data.materials.clear()
    o.data.materials.append(pec)
    for p in o.data.polygons:
        p.material_index = 0
    sc.render.engine = 'CYCLES'
    sc.cycles.device = gpu()
    sc.cycles.samples = 4
    (SLOZKA / 'textury').mkdir(exist_ok=True)
    obrazy = {}
    for druh, zdroj in zdroje.items():
        im = bpy.data.images.new(f'{o.name}_{druh}', velikost, velikost, alpha=False)
        uzel_obr.image = im
        pec.node_tree.links.new(zdroj, vystup.inputs['Color'])
        bpy.ops.object.bake(type='EMIT', margin=5, use_clear=True)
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
    b.inputs['Emission Strength'].default_value = SILA_ZARE
    b.inputs['Specular IOR Level'].default_value = 0.10  # matná kůže, jinak černá šedne
    o.data.materials[0] = m
    bpy.data.materials.remove(pec)
    for a in ('barva', 'prask', 'sviti', 'okraj'):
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
    for jmeno, cil, odkud in (('hlava', (0, -0.6, 2.3), (-2.5, -6.5, 0.8)), ('predlokti', (1.35, 0, 1.75), (7, -1.5, 0.3)),
                              ('zada', (0, 0.6, 1.7), (3.0, 8.0, 2.5)), ('kridlo', (2.1, 0.8, 2.3), (1.5, -9, 0.5))):
        kam.location = V(cil) + V(odkud)
        kam.rotation_euler = (-V(odkud)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(Path(bpy.app.tempdir).parent / f'balrog_detail_{jmeno}.png')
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
    stred = V((0, 0.1, 1.86))
    (SLOZKA / 'rendery').mkdir(exist_ok=True)
    pohledy = {'zepredu': (0, 0.06), 'zboku': (90, 0.06), 'zezadu': (180, 0.06), 'sikmo': (-35, 0.16)}
    for jmeno, (uhel, vyska) in pohledy.items():
        a = math.radians(uhel)
        dopredu, doprava = V((math.sin(a), -math.cos(a), 0)), V((math.cos(a), math.sin(a), 0))
        nahoru = V((0, 0, 1))
        for o, misto in ((kam, stred + (dopredu + nahoru * vyska) * 17.5), (hl, stred + dopredu * 6 - doprava * 5 + nahoru * 5),
                         (dopl, stred + dopredu * 6 + doprava * 6 + nahoru * 1), (obrys, stred - dopredu * 6 + doprava * 3 + nahoru * 5)):
            o.location = misto
            o.rotation_euler = (stred - misto).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = str(SLOZKA / 'rendery' / f'krok{KROK}_{jmeno}.png')
        bpy.ops.render.render(write_still=True)
    # malá velikost: vejde se postava čitelně do ikonky?
    kam.location = stred + (V((-0.57, -0.82, 0)) + V((0, 0, 0.16))) * 17.5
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

    trny(telo(kuze), rohovina)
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
    zapec(spoj_telo(), 2048)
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
