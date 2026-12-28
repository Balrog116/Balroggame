"""Díly rozhraní (rámy, tlačítka, pruhy, kruhy) vymodelované jako kované železo a bronz a vykreslené shora v Cycles do obrazky/rozhrani/*.webp.
Použití z hra2/: blender --background --factory-startup --python-exit-code 1 --python 3d/rozhrani/rozhrani.py -- [jméno…]
Rozměry v bodech obrázku; css/hra.css je používá jako border-image (rohy se nenatahují) nebo pozadí."""
import random
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy
import numpy as np

KOREN = Path(__file__).resolve().parent.parent.parent
CIL = KOREN / 'obrazky' / 'rozhrani'
CIL.mkdir(parents=True, exist_ok=True)
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
Z = 0.01  # jednotek na bod


def cisto():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 110
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    # odraz: tmavá výheň, nahoře studený svit
    tc, sep, r = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    l.new(tc.outputs['Generated'], sep.inputs[0]), l.new(sep.outputs['Y'], r.inputs[0])
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (0.50, 0.17, 0.05, 1), (0.30, 0.31, 0.36, 1)
    e = r.color_ramp.elements.new(0.5)
    e.color = (0.05, 0.035, 0.03, 1)
    l.new(r.outputs[0], n['Background'].inputs[0])
    n['Background'].inputs[1].default_value = 0.7


def svetla(m):
    def s(jm, misto, vel, sila, barva):
        d = bpy.data.lights.new(jm, 'AREA')
        d.size, d.energy, d.color = vel, sila, barva
        o = bpy.data.objects.new(jm, d)
        o.location = misto
        o.rotation_euler = (-__import__('mathutils').Vector(misto)).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(o)
    s('hlavni', (-1.1 * m, 1.7 * m, 1.5 * m), m * 0.8, 95 * m * m, (1.0, 0.80, 0.60))
    s('druhe', (1.4 * m, -1.6 * m, 0.9 * m), m * 0.7, 42 * m * m, (1.0, 0.36, 0.12))


def uzel(m, typ, **k):
    x = m.node_tree.nodes.new(typ)
    for a, v in k.items():
        setattr(x, a, v)
    return x


def kov(jm, barva, hrana, drsnost, zrno=1.0, rez=0.35, zar=None):
    """Kovaný kov: vtloučený povrch, ošoupané hrany, špína v koutech. zar = barva žhnutí (rozpálené železo)."""
    m = bpy.data.materials.new(jm)
    m.use_nodes = True
    L = m.node_tree.links.new
    b = m.node_tree.nodes['Principled BSDF']
    tc = uzel(m, 'ShaderNodeTexCoord')
    def sum_(mer, det=6, dis=0.0):
        x = uzel(m, 'ShaderNodeTexNoise')
        x.inputs['Scale'].default_value, x.inputs['Detail'].default_value, x.inputs['Distortion'].default_value = mer * zrno, det, dis
        L(tc.outputs['Object'], x.inputs['Vector'])
        return x.outputs[0]
    def mix(f, a, c):
        x = uzel(m, 'ShaderNodeMix', data_type='RGBA')
        L(f, x.inputs['Factor'])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: L(v, x.inputs[i])
        return x.outputs[2]
    def rampa(v, a, c):
        x = uzel(m, 'ShaderNodeMapRange')
        x.inputs[1].default_value, x.inputs[2].default_value = a, c
        L(v, x.inputs[0])
        return x.outputs[0]
    def krat(a, c, op='MULTIPLY'):
        x = uzel(m, 'ShaderNodeMath', operation=op)
        x.use_clamp = True
        L(a, x.inputs[0])
        if isinstance(c, (int, float)): x.inputs[1].default_value = c
        else: L(c, x.inputs[1])
        return x.outputs[0]
    bev = uzel(m, 'ShaderNodeBevel', samples=6)
    bev.inputs[0].default_value = 0.05
    geo = uzel(m, 'ShaderNodeNewGeometry')
    dot = uzel(m, 'ShaderNodeVectorMath', operation='DOT_PRODUCT')
    L(bev.outputs[0], dot.inputs[0]), L(geo.outputs['Normal'], dot.inputs[1])
    ostri = krat(rampa(dot.outputs['Value'], 0.985, 0.86), rampa(sum_(5.0), 0.38, 0.62))
    ao = uzel(m, 'ShaderNodeAmbientOcclusion', samples=8)
    ao.inputs['Distance'].default_value = 0.16
    kout = rampa(ao.outputs['AO'], 0.95, 0.45)
    c = mix(rampa(sum_(2.3, 8, 0.6), 0.35, 0.68), tuple(x * 0.55 for x in barva), tuple(x * 1.35 for x in barva))
    c = mix(krat(rampa(sum_(3.6, 9, 1.0), 0.52, 0.66), rez), c, (0.105, 0.036, 0.014))
    c = mix(ostri, c, hrana)
    c = mix(krat(kout, 0.85), c, (0.010, 0.007, 0.006))
    L(c, b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = 0.92
    r = uzel(m, 'ShaderNodeMapRange')
    r.inputs[3].default_value, r.inputs[4].default_value = drsnost - 0.14, drsnost + 0.24
    L(sum_(4.4, 8), r.inputs[0]), L(r.outputs[0], b.inputs['Roughness'])
    vor = uzel(m, 'ShaderNodeTexVoronoi', feature='SMOOTH_F1')  # stopy kladiva
    vor.inputs['Scale'].default_value = 5.2 * zrno
    L(tc.outputs['Object'], vor.inputs['Vector'])
    b1, b2, b3 = (uzel(m, 'ShaderNodeBump') for _ in range(3))
    for x, v, s, d in ((b1, vor.outputs[0], 0.42, 0.06), (b2, sum_(17, 8), 0.45, 0.022), (b3, sum_(60, 4), 0.35, 0.006)):
        x.inputs['Strength'].default_value, x.inputs['Distance'].default_value = s, d
        L(v, x.inputs['Height'])
    L(b1.outputs[0], b2.inputs['Normal']), L(b2.outputs[0], b3.inputs['Normal']), L(b3.outputs[0], b.inputs['Normal'])
    if zar:
        t = uzel(m, 'ShaderNodeValToRGB')
        E = t.color_ramp.elements
        E[0].position, E[0].color, E[1].position, E[1].color = 0.36, (0.10, 0.006, 0.0, 1), 0.74, (1.0, 0.42, 0.06, 1)
        e = E.new(0.55)
        e.color = (0.62, 0.075, 0.006, 1)
        L(sum_(1.7, 9, 0.8), t.inputs[0])
        L(t.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = zar
    return m


def zhave(jm='zhave', sila=1.0, barva=(0.95, 0.13, 0.008)):
    m = bpy.data.materials.new(jm)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.05, 0.01, 0, 1)
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*barva, 1), sila
    return m


def sit(jm, V, F, mat, bev=0.03, seg=3):
    me = bpy.data.meshes.new(jm)
    me.from_pydata(V, [], F)
    me.update()
    o = bpy.data.objects.new(jm, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat)
    if bev:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bev, seg, 'ANGLE', 0.6
    return o


def deska(P, z0, z1, mat, bev=0.03, diry=()):
    """Deska z obrysu P (body v bodech obrázku od středu, proti směru hodin); P2 = díra tvoří rám se stejným počtem bodů."""
    P = [(x * Z, y * Z) for x, y in P]
    n = len(P)
    if diry:
        Q = [(x * Z, y * Z) for x, y in diry]
        V = [(x, y, z) for z in (z0, z1) for R in (P, Q) for x, y in R]
        F = []
        for i in range(n):
            j = (i + 1) % n
            a, b, c, d = i, j, n + j, n + i
            F += [(d, c, b, a), (2 * n + a, 2 * n + b, 2 * n + c, 2 * n + d), (a, b, 2 * n + b, 2 * n + a), (c, d, 2 * n + d, 2 * n + c)]
    else:
        V = [(x, y, z) for z in (z0, z1) for x, y in P]
        F = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return sit('deska', V, F, mat, bev)


def rotace(profil, mat, n=96, bev=0, x=0, y=0):
    """Rotační těleso: profil [(poloměr v bodech, výška)]."""
    V = [(x * Z + r * Z * cos(i * 2 * pi / n), y * Z + r * Z * sin(i * 2 * pi / n), z) for r, z in profil for i in range(n)]
    k = len(profil)
    F = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(k - 1) for i in range(n)]
    o = sit('rot', V, F, mat, bev)
    for p in o.data.polygons:
        p.use_smooth = True
    m = o.modifiers.new('e', 'EDGE_SPLIT')
    m.split_angle = 0.7
    # normály ven
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    return o


def nyt(x, y, r, mat, z=0.0, v=0.6):
    return rotace([(r * cos(a), z + r * Z * v * sin(a)) for a in (0, 0.35, 0.7, 1.05, 1.35, 1.56)], mat, 20, 0, x, y)


def osmi(w, h, c):
    """Obdélník w × h (polovina) se sraženými rohy c."""
    return [(w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c), (-w + c, -h)]


def kosoctverec(x, y, r, mat, z0, z1, rx=None):
    rx = rx or r
    V = [((x + a) * Z, (y + b) * Z, z0) for a, b in ((rx, 0), (0, r), (-rx, 0), (0, -r))] + [(x * Z, y * Z, z1)]
    return sit('kos', V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], mat, 0)


def vykresli(jm, w, h, q=88, uprav=None):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c')
    c.type, c.ortho_scale = 'ORTHO', max(w, h) * Z
    o = bpy.data.objects.new('c', c)
    o.location = (0, 0, 10)
    bpy.context.collection.objects.link(o)
    s.camera = o
    svetla(max(w, h) * Z * 0.6 + 1)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    t = str(KOREN / '3d/rozhrani' / f'_{jm}.png')
    s.render.filepath = t
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(t)
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1].copy()
    if uprav:
        a = uprav(a)
    uloz(jm, a, q)
    Path(t).unlink()


def uloz(jm, a, q=88):
    h, w = a.shape[:2]
    im = bpy.data.images.new('v', w, h, alpha=True)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(np.clip(a, 0, 1)[::-1].astype(np.float32).ravel())
    im.file_format = 'WEBP'
    im.filepath_raw = str(CIL / f'{jm}.webp')
    im.save(quality=q)
    print(jm, w, h, (CIL / f'{jm}.webp').stat().st_size // 1024, 'kB')


def okraj_dokola(r, pas=40):
    """Rovné díly rámu navážou samy na sebe (border-image round); r = velikost rohu."""
    def f(a):
        for _ in range(2):
            n = a.shape[1] - 2 * r
            stred = a[:, r:r + n].copy()
            for i in range(pas):
                k = (i + 0.5) / pas * 0.5 + 0.5
                stred[:, i] = a[:, r + i] * k + a[:, r + n - 1 - i] * (1 - k)
                stred[:, n - 1 - i] = a[:, r + n - 1 - i] * k + a[:, r + i] * (1 - k)
            a[:, r:r + n] = stred
            a = a.transpose(1, 0, 2)
        return a
    return f


def materialy():
    return dict(
        zelezo=kov('zelezo', (0.050, 0.046, 0.046), (0.42, 0.37, 0.32), 0.44),
        tmave=kov('tmave', (0.022, 0.019, 0.019), (0.13, 0.10, 0.085), 0.56, 1.0, 0.25),
        bronz=kov('bronz', (0.30, 0.135, 0.040), (0.95, 0.62, 0.28), 0.36, 1.4, 0.15),
        horke=kov('horke', (0.08, 0.02, 0.01), (0.9, 0.45, 0.2), 0.5, 1.0, 0.1, 0.32),
        zar=zhave())


# ------------------------------------------------------------------ díly
def ram():
    """Rám oken 512 × 512, roh 128."""
    M = materialy()
    deska(osmi(238, 238, 6), 0, 0.17, M['zelezo'], 0.05, osmi(212, 212, 4))
    deska(osmi(214, 214, 4), 0, 0.10, M['tmave'], 0.02, osmi(200, 200, 4))
    deska(osmi(206, 206, 4), 0, 0.15, M['bronz'], 0.025, osmi(200, 200, 4))
    for sx in (-1, 1):
        for sy in (-1, 1):
            f = lambda P: [(sx * x, sy * y) for x, y in (P if sx * sy > 0 else P[::-1])]
            deska(f([(252, 160), (252, 238), (238, 252), (160, 252), (140, 236), (140, 214), (176, 210), (196, 196), (210, 176), (214, 140), (236, 140)]), 0.04, 0.27, M['zelezo'], 0.045)
            deska(f([(242, 178), (242, 232), (232, 242), (178, 242), (170, 232), (196, 222), (222, 196), (232, 170)]), 0.2, 0.33, M['bronz'], 0.03)
            deska(f([(234, 192), (234, 228), (228, 234), (192, 234), (208, 222), (222, 208)]), 0.3, 0.38, M['tmave'], 0.02)
            kosoctverec(sx * 224, sy * 224, 13, M['zar'], 0.34, 0.46)
            for a, b in ((232, 152), (152, 232)):
                nyt(sx * a, sy * b, 8, M['bronz'], 0.26)
    vykresli('ram', 512, 512, 86, okraj_dokola(128))


def tlacitko(jm, horke=False):
    """Kovaná deska 420 × 120, rohy 60 × 40."""
    M = materialy()
    deska(osmi(204, 54, 20), 0, 0.20, M['zelezo'], 0.05, osmi(194, 44, 16))
    deska(osmi(196, 46, 17), 0, 0.10, M['horke' if horke else 'tmave'], 0.02)
    deska(osmi(194, 44, 16), 0, 0.145, M['bronz'], 0.018, osmi(189, 39, 14))
    for s in (-1, 1):
        kosoctverec(s * 198, 0, 17, M['bronz'], 0.12, 0.34, 9)
    vykresli(jm, 420, 120, 88)


def pruh():
    """Kované pouzdro ukazatele 512 × 72, uvnitř prázdné; konce 56."""
    M = materialy()
    P = lambda w, h, s: [(w - s, -h), (w, 0), (w - s, h), (-w + s, h), (-w, 0), (-w + s, -h)]
    deska(P(250, 31, 24), 0, 0.20, M['zelezo'], 0.05, P(238, 20, 17))
    deska(P(240, 22, 18), 0, 0.12, M['bronz'], 0.02, P(233, 17, 15))
    for s in (-1, 1):
        kosoctverec(s * 243, 0, 15, M['bronz'], 0.12, 0.36, 12)
        nyt(s * 214, 26, 5, M['bronz'], 0.18), nyt(s * 214, -26, 5, M['bronz'], 0.18)
    vykresli('pruh', 512, 72, 88)


def kruh():
    """Objímka schopnosti 224 × 224: železný kruh, drážka pro dobíjení (poloměr 84–96), uvnitř tmavá miska."""
    M = materialy()
    rotace([(111, 0), (111, 0.12), (106, 0.20), (99, 0.20), (96, 0.13), (96, 0.03)], M['zelezo'])
    rotace([(97, 0.02), (84, 0.02)], M['tmave'])
    rotace([(85, 0.02), (84, 0.12), (81, 0.155), (77, 0.12), (76, 0.05)], M['bronz'])
    rotace([(77, 0.06), (60, 0.0), (35, -0.05), (0.1, -0.07)], M['tmave'])
    for i in range(4):
        f = i * pi / 2 + pi / 4
        kosoctverec(103 * cos(f), 103 * sin(f), 9, M['bronz'], 0.16, 0.30)
    vykresli('kruh', 224, 224, 88)


def kompas():
    """Kruh minimapy 400 × 400, uvnitř prázdno (poloměr 158)."""
    M = materialy()
    rotace([(190, 0), (190, 0.14), (183, 0.22), (172, 0.22), (167, 0.14), (167, 0)], M['zelezo'], 160)
    rotace([(168, 0), (167, 0.15), (163, 0.18), (159, 0.13), (158, 0)], M['bronz'], 160)
    for i in range(24):
        f = i * pi / 12
        if i % 6:
            nyt(178 * cos(f), 178 * sin(f), 4.5, M['bronz'], 0.21)
    for i in range(4):
        f = i * pi / 2
        c, s = cos(f), sin(f)
        o = [(199, 0), (184, 24), (164, 13), (156, 0), (164, -13), (184, -24)]
        deska([(a * c - b * s, a * s + b * c) for a, b in o], 0.08, 0.28, M['zelezo'], 0.035)
        kosoctverec(178 * c, 178 * s, 11, M['zar'] if i == 1 else M['bronz'], 0.26, 0.38)
    vykresli('kompas', 400, 400, 86)


def erb():
    """Objímka hlavy u životů 300 × 300: tmavý štít se železným okrajem a ostny."""
    M = materialy()
    for i in range(8):
        f = i * pi / 4 + pi / 8
        c, s = cos(f), sin(f)
        V = [(118, -15), (149, 0), (118, 15)]
        deska([(a * c - b * s, a * s + b * c) for a, b in V], 0, 0.14, M['zelezo'], 0.03)
    rotace([(130, 0), (130, 0.16), (123, 0.25), (110, 0.25), (105, 0.15), (105, 0.02)], M['zelezo'], 128)
    rotace([(106, 0.02), (105, 0.16), (101, 0.19), (97, 0.14), (96, 0.03)], M['bronz'], 128)
    rotace([(97, 0.04), (70, 0.0), (30, -0.04), (0.1, -0.05)], M['tmave'], 128)
    for i in range(16):
        f = i * pi / 8
        nyt(117 * cos(f), 117 * sin(f), 4.6, M['bronz'], 0.24)
    vykresli('erb', 300, 300, 88)


def pole():
    """Přihrádka na věc 160 × 160."""
    M = materialy()
    deska(osmi(78, 78, 9), 0, 0.16, M['zelezo'], 0.035, osmi(70, 70, 6))
    deska(osmi(71, 71, 6), 0, 0.10, M['bronz'], 0.015, osmi(68, 68, 5))
    deska(osmi(70, 70, 6), -0.04, 0.0, M['tmave'], 0.01)
    for a in (-1, 1):
        for b in (-1, 1):
            nyt(a * 71, b * 71, 4.5, M['bronz'], 0.15)
    vykresli('pole', 160, 160, 86)


def ozdoba():
    """Dělicí ozdoba pod nadpisy 640 × 56."""
    M = materialy()
    for s in (-1, 1):
        f = lambda P: [(s * x, y) for x, y in (P if s > 0 else P[::-1])]
        deska(f([(30, -7), (150, -4), (312, 0), (150, 4), (30, 7)]), 0, 0.12, M['bronz'], 0.02)
        deska(f([(40, -14), (84, -9), (108, 0), (84, 9), (40, 14), (54, 0)]), 0, 0.17, M['zelezo'], 0.03)
        kosoctverec(s * 124, 0, 8, M['bronz'], 0.05, 0.24, 13)
    deska([(32, 0), (0, 25), (-32, 0), (0, -25)], 0, 0.2, M['zelezo'], 0.04)
    kosoctverec(0, 0, 15, M['zar'], 0.18, 0.36, 19)
    vykresli('ozdoba', 640, 56, 88)


def knoflik():
    """Kulatý knoflík posuvníku a joysticku 128 × 128."""
    M = materialy()
    rotace([(62, 0), (62, 0.14), (55, 0.24), (46, 0.24), (43, 0.17), (43, 0.05)], M['zelezo'])
    rotace([(44, 0.08), (43, 0.2), (39, 0.24), (36, 0.18), (35, 0.08)], M['bronz'])
    rotace([(36, 0.10), (28, 0.17), (15, 0.22), (0.1, 0.24)], M['horke'])
    vykresli('knoflik', 128, 128, 88)


# ------------------------------------------------------------------ povrchy počítané z textur hry
def povrch(jm):
    im = bpy.data.images.load(str(KOREN / 'modely/povrch' / f'{jm}.webp'))
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1]
    n = h // 2
    return dict(b=2 * a[:n, :n, :3] ** 2, nx=a[n:, :n, 0] * 2 - 1, ny=a[n:, n:2 * n, 0] * 2 - 1, ao=a[n:, 2 * n:3 * n, 0], v=a[:n, n:2 * n, 0], dr=a[:n, 2 * n:3 * n, 0])


def plocha(jm, z, barva, sytost=0.35, lesk=0.0, sila=1.0, q=70):
    p = povrch(z)
    nz = np.sqrt(np.clip(1 - p['nx'] ** 2 - p['ny'] ** 2, 0, 1))
    N = np.stack([p['nx'] * sila, p['ny'] * sila, nz], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    L = np.array([-0.45, 0.62, 0.64])
    d = np.clip(N @ L, 0, 1)
    H = L + np.array([0, 0, 1.0])
    H /= np.linalg.norm(H)
    s = np.clip(N @ H, 0, 1) ** 40 * lesk
    b = p['b'].mean(-1, keepdims=True) * (1 - sytost) + p['b'] * sytost
    c = b * np.array(barva) * ((0.25 + 1.1 * d) * (0.35 + 0.65 * p['ao']))[..., None] + s[..., None] * np.array([1.0, 0.72, 0.5])
    a = np.ones((*c.shape[:2], 4), np.float32)
    a[..., :3] = np.sqrt(np.clip(c, 0, 1))
    uloz(jm, a, q)


def sum2(n, mx, my, sem, okt=5):
    """Šum, který na sebe na okrajích navazuje; n = (výška, šířka)."""
    r = np.random.default_rng(sem)
    v = np.zeros(n)
    s = 0
    for o in range(okt):
        gx, gy = mx << o, my << o
        g = r.random((gy, gx))
        y, x = np.mgrid[0:n[0], 0:n[1]]
        fx, fy = x / n[1] * gx, y / n[0] * gy
        ix, iy = fx.astype(int), fy.astype(int)
        tx, ty = fx - ix, fy - iy
        tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
        G = lambda j, i: g[j % gy, i % gx]
        v += (G(iy, ix) * (1 - tx) * (1 - ty) + G(iy, ix + 1) * tx * (1 - ty) + G(iy + 1, ix) * (1 - tx) * ty + G(iy + 1, ix + 1) * tx * ty) / 2 ** o
        s += 1 / 2 ** o
    return v / s


def tok(jm, barvy, sem):
    """Žhavá hmota v ukazateli 256 × 48, vodorovně navazuje."""
    n = (48, 256)
    a = sum2(n, 6, 2, sem)
    b = sum2(n, 10, 3, sem + 9, 4)
    zily = 1 - np.abs(a * 2 - 1) * 2.4  # tenké světlé proudy
    v = np.clip(0.42 * b + 0.62 * np.clip(zily, 0, 1) ** 2, 0, 1)
    y = np.linspace(-1, 1, n[0])[:, None]
    v = v * (1 - 0.35 * np.abs(y) ** 2) + 0.05
    B = np.array(barvy, float)
    k = np.linspace(0, 1, len(B))
    c = np.stack([np.interp(v, k, B[:, i]) for i in range(3)], -1)
    lesk = np.exp(-((y + 0.52) / 0.16) ** 2) * 0.20  # odlesk skla nahoře
    c = c * (1 - 0.45 * np.clip(np.abs(y) - 0.45, 0, 1)[..., None]) + lesk[..., None]
    o = np.ones((*n, 4), np.float32)
    o[..., :3] = np.clip(c, 0, 1)
    uloz(jm, o, 84)


def rozpal():
    """Nápis BALROG: rozpálené železo, dole žhavé, nahoře chladne; 512 × 256."""
    n = (256, 512)
    a, b = sum2(n, 8, 4, 3, 6), sum2(n, 5, 3, 20, 5)
    p = 1 - np.clip(np.abs(b * 2 - 1) * 7, 0, 1)
    y = np.linspace(0, 1, n[0])[:, None]
    zar_ = np.clip((y - 0.30) * 1.5 + (a - 0.5) * 1.1, 0, 1)
    zel = (0.30 + 0.75 * a)[..., None] * np.array([0.93, 0.84, 0.74])
    B = np.array([[0.42, 0.07, 0.02], [0.86, 0.22, 0.03], [1.0, 0.55, 0.12], [1.0, 0.86, 0.48]])
    z = np.stack([np.interp(np.clip(a * 0.9 + 0.30 * y - 0.05, 0, 1), np.linspace(0, 1, 4), B[:, i]) for i in range(3)], -1)
    c = zel * (1 - zar_[..., None]) + z * zar_[..., None]
    c = c * (1 - 0.0 * p[..., None]) + p[..., None] * np.array([1.0, 0.45, 0.08]) * 0.55
    o = np.ones((*n, 4), np.float32)
    o[..., :3] = np.clip(c, 0, 1)
    uloz('rozpal', o, 82)


DILY = {
    'ram': ram, 'tlacitko': lambda: tlacitko('tlacitko'), 'tlacitko_zar': lambda: tlacitko('tlacitko_zar', True), 'pruh': pruh, 'kruh': kruh, 'kompas': kompas,
    'erb': erb, 'pole': pole, 'ozdoba': ozdoba, 'knoflik': knoflik,
    'kamen': lambda: plocha('kamen', 'skala', (0.052, 0.041, 0.036), 0.3, 0.02, 1.2, 62),
    'kuze': lambda: plocha('kuze', 'kuze', (0.060, 0.031, 0.021), 0.4, 0.02, 1.0, 62),
    'krev': lambda: tok('krev', [[0.16, 0.0, 0.0], [0.45, 0.02, 0.01], [0.78, 0.09, 0.02], [1.0, 0.36, 0.06], [1.0, 0.72, 0.30]], 4),
    'lava': lambda: tok('lava', [[0.30, 0.05, 0.0], [0.72, 0.20, 0.01], [0.98, 0.46, 0.05], [1.0, 0.74, 0.20], [1.0, 0.95, 0.62]], 11),
    'rozpal': rozpal}
for jm in arg or DILY:
    cisto()
    DILY[jm]()
