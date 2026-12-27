"""Balrog – oheň. Vezme balrog_pohyby.blend, přidá plameny a jiskry a uloží balrog_ohen.blend a balrog_ohen.glb.

Spuštění (z kořene projektu, nejdřív musí existovat balrog_pohyby.blend):
  blender --background --factory-startup --python 3d/balrog/ohen.py                                  postaví a uloží
  blender --background --factory-startup --python 3d/balrog/ohen.py -- --jen Klid,Rev [--detaily SLOZKA] [--video]
                                                                                                     jen kreslí z balrog_ohen.blend
Oheň je samostatný objekt Ohen s vlastní kostrou Ohen_kostra: když se smažou, zůstane Balrog bez ohně.
Každý plamen je jazyk, jehož střed kopíruje dráhu místa, ze kterého hoří – při prudkém pohybu tedy vlaje za tělem.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SLOZKA = Path(__file__).resolve().parent
ARGY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
V = Vector
P = {'__file__': str(SLOZKA / 'pohyby.py'), '__name__': 'balrog_pohyby'}
exec(compile((SLOZKA / 'pohyby.py').read_text(encoding='utf-8').rsplit('\nmain()', 1)[0], 'pohyby.py', 'exec'), P)
FPS, POHYBY = P['FPS'], P['POHYBY']

# ---------- ladění ----------
SILA_OHNE = 1.5      # jas
DOBA = 0.30          # jak dlouho plamen letí od kořene ke špičce (s) – víc = delší vlání
KLOUBY = (0.0, 0.33, 0.67, 1.0)
# místo (u párových jen levá strana), velikost plamene v metrech
# plameny stojí hustě u sebe, aby splynuly v jeden oheň; osamocené (na rukou, na ocase) vypadaly jako kuličky
STREDNI = [((0, -0.94, 3.75), 0.60), ((0, -0.74, 3.80), 0.84), ((0, -0.24, 3.80), 1.26), ((0, 0.12, 3.80), 1.18), ((0, 0.64, 3.25), 1.10), ((0, 0.72, 2.95), 0.95), ((0, 0.74, 2.65), 0.75)]
PAROVE = [((0.13, -0.80, 3.80), 0.60), ((0.18, -0.42, 3.80), 1.02), ((0.46, 0.05, 3.80), 1.16), ((0.84, 0.12, 3.80), 1.04), ((1.08, 0.10, 3.70), 0.86), ((1.30, 0.12, 3.50), 0.66),
          ((0.34, 0.60, 3.35), 0.98), ((0.24, 0.66, 3.05), 0.84)]
KRIDLA = []  # křídla nehoří (přání uživatele); zápis: ('kost', místo na kosti 0–1, velikost)
JISKER = 26
# zesílení ohně během pohybu: (snímek, síla)
SILA = {'Rev': [(0, 1), (16, 0.75), (28, 1.7), (58, 1.55), (84, 1)], 'Svih_bicem': [(0, 1), (17, 1.1), (25, 1.3), (54, 1)],
        'Sek_mecem': [(0, 1), (17, 1.1), (24, 1.3), (54, 1)]}


def ohniska(telo):
    """Body na povrchu, ze kterých hoří: (místo, normála, váhy kostí, velikost)."""
    cile = [(V(p), r) for p, r in STREDNI]
    par = [(V(p), r) for p, r in PAROVE]
    for j, t, r in KRIDLA:
        _, a, b = P['KOSTI'][j + '.L']
        par.append((a.lerp(b, t) + V((0, 0, 0.12)), r))
    cile += par + [(V((-p.x, p.y, p.z)), r) for p, r in par]
    me, inv = telo.data, telo.matrix_world.inverted()
    jm = {g.index: g.name for g in telo.vertex_groups}
    ven = []
    for p, r in cile:
        ok, bod, nor, plocha = telo.closest_point_on_mesh(inv @ p)
        w = {}
        for i in me.polygons[plocha].vertices:
            for g in me.vertices[i].groups:
                w[jm[g.group]] = w.get(jm[g.group], 0) + g.weight
        s = sum(w.values())
        ven.append((telo.matrix_world @ bod - nor * 0.03, nor.normalized(), {j: x / s for j, x in w.items()}, r))
    return ven


def drahy(ohn):
    """Pro každý pohyb poloha a normála ohnisek ve všech snímcích."""
    ven = {}
    for jmeno, (fce, n, _) in POHYBY.items():
        pol, nor = np.zeros((n + 1, len(ohn), 3)), np.zeros((n + 1, len(ohn), 3))
        vys = P['VYSKA_POHYBU'].get(jmeno, lambda f: 0.0)
        for f in range(n + 1):
            D = P['Poza'](*fce(f, n)).D
            for i, (p, m, w, _) in enumerate(ohn):
                pol[f, i] = sum((D[j] @ p * x for j, x in w.items()), V((0, 0, vys(f))))
                nor[f, i] = sum((D[j].to_3x3() @ m * x for j, x in w.items()), V((0, 0, 0)))
        ven[jmeno] = (pol, nor)
    return ven


def historie(dr, jmeno, f):
    """Stav v (i neceločíselném) snímku f; před začátkem úderu navazuje na Klid."""
    pol, nor = dr[jmeno]
    n = len(pol) - 1
    if f < 0:
        if POHYBY[jmeno][2]:
            f += n
        else:
            pol, nor = dr['Klid']
            f += len(pol) - 1
    a = min(int(f), len(pol) - 2)
    t = f - a
    return pol[a] * (1 - t) + pol[a + 1] * t, nor[a] * (1 - t) + nor[a + 1] * t


def sila(jmeno, f):
    k = SILA.get(jmeno)
    return 1.0 if not k else P['plynule']([(a, {'s': (b, 0, 0)}) for a, b in k], f)['s'][0]


# ---------- síť ----------
def textura():
    """Levá půlka = vnější plamen, pravá = žhavé jádro; svisle od kořene ke špičce."""
    n = 64
    t = np.linspace(0, 1, n)

    def prechod(body):
        return np.stack([np.interp(t, [b[0] for b in body], [b[1][k] for b in body]) for k in range(4)], 1)

    vnejsi = prechod([(0, (1, 0.22, 0.015, 0)), (0.16, (1, 0.17, 0.010, 0.55)), (0.42, (0.95, 0.085, 0.005, 0.62)), (0.75, (0.60, 0.025, 0.002, 0.45)), (1, (0.25, 0.005, 0.0, 0.0))])
    jadro = prechod([(0, (1, 0.36, 0.05, 0)), (0.20, (1, 0.42, 0.07, 0.70)), (0.55, (1, 0.24, 0.02, 0.65)), (1, (1, 0.10, 0.005, 0.0))])
    px = np.zeros((n, n, 4), np.float32)
    px[:, :n // 2], px[:, n // 2:] = vnejsi[:, None], jadro[:, None]
    # barvy jsou lineární, obrázek se ukládá v sRGB
    c = px[..., :3]
    px[..., :3] = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
    im = bpy.data.images.new('Ohen_barva', n, n, alpha=True)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels = px.ravel()
    im.filepath_raw = str(SLOZKA / 'textury' / 'Ohen_barva.png')
    im.file_format = 'PNG'
    im.save()
    im.pack()
    return im


def material(im):
    m = bpy.data.materials.new('Ohen')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = im
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Roughness'].default_value = 1.0
    b.inputs['Specular IOR Level'].default_value = 0.0
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Emission Strength'].default_value = SILA_OHNE
    m.surface_render_method = 'BLENDED'
    m.use_transparency_overlap = True
    m.use_backface_culling = True
    return m


def postav(ohn, jiskry):
    """Kostra ohně (kosti bez rodičů) a jedna síť se všemi plameny a jiskrami."""
    data = bpy.data.armatures.new('Ohen_kostra')
    ko = bpy.data.objects.new('Ohen_kostra', data)
    bpy.context.scene.collection.objects.link(ko)
    bpy.ops.object.select_all(action='DESELECT')
    ko.select_set(True)
    bpy.context.view_layer.objects.active = ko
    bpy.ops.object.mode_set(mode='EDIT')
    klid = {}
    for i, (p, _, _, r) in enumerate(ohn):
        for k, s in enumerate(KLOUBY):
            klid[f'plamen{i:02d}_{k}'] = p + V((0, 0, r * s))
    for i, j in enumerate(jiskry):
        klid[f'jiskra{i:02d}'] = ohn[j['o']][0] + V((0, 0, 0.3 + 0.01 * i))
    for j, p in klid.items():
        e = data.edit_bones.new(j)
        e.head, e.tail = p, p + V((0, 0, 0.1))
    bpy.ops.object.mode_set(mode='OBJECT')

    vrch, plo, uv, vahy = [], [], [], []

    def jazyk(i, p, r, sirka, vyska, stran, profil, u):
        zac = len(vrch)
        for s, w in profil:
            for q in range(stran if w > 0 else 1):
                a = 2 * math.pi * (q / stran + i * 0.37)
                vrch.append(p + V((math.cos(a) * w * sirka, math.sin(a) * w * sirka, r * vyska * s)))
                uv.append((u, 0.01 + 0.98 * s))
                x = s * vyska * 3
                k = min(2, int(x))
                vahy.append({f'plamen{i:02d}_{k}': 1 - (x - k), f'plamen{i:02d}_{k + 1}': x - k})
        for c in range(len(profil) - 1):
            for q in range(stran):
                a, b = zac + c * stran + q, zac + c * stran + (q + 1) % stran
                if profil[c + 1][1] > 0:
                    plo.append((a, b, b + stran, a + stran))
                else:
                    plo.append((a, b, zac + (c + 1) * stran))

    # jádra první: průhledné plochy se kreslí v pořadí, vnější plamen má být navrchu
    for i, (p, _, _, r) in enumerate(ohn):
        jazyk(i, p, r, r * 0.17, 0.62, 3, [(0, 1.0), (0.35, 1.0), (1, 0)], 0.75)
    for i, (p, _, _, r) in enumerate(ohn):
        jazyk(i, p, r, r * 0.36, 1.0, 5, [(0, 0.95), (0.25, 1.0), (0.60, 0.62), (1, 0)], 0.25)
    for i, j in enumerate(jiskry):
        p, z = klid[f'jiskra{i:02d}'], len(vrch)
        for q in range(3):
            a = 2 * math.pi * q / 3
            vrch.append(p + V((math.cos(a), math.sin(a), -0.5)) * j['r'])
        vrch.append(p + V((0, 0, 1.6)) * j['r'])
        uv.extend([(0.75, 0.35)] * 4)
        vahy.extend([{f'jiskra{i:02d}': 1.0}] * 4)
        plo.extend([(z, z + 1, z + 3), (z + 1, z + 2, z + 3), (z + 2, z, z + 3), (z, z + 2, z + 1)])
    me = bpy.data.meshes.new('Ohen')
    me.from_pydata(vrch, [], plo)
    vr = me.uv_layers.new(name='UV')
    for l in me.loops:
        vr.data[l.index].uv = uv[l.vertex_index]
    me.materials.append(material(textura()))
    me.shade_smooth()  # hra podle normál rozplývá okraje plamene
    o = bpy.data.objects.new('Ohen', me)
    bpy.context.scene.collection.objects.link(o)
    sk = {j: o.vertex_groups.new(name=j) for j in klid}
    for i, w in enumerate(vahy):
        for j, x in w.items():
            if x > 1e-4:
                sk[j].add([i], x, 'REPLACE')
    o.parent = ko
    o.modifiers.new('Ohen_kostra', 'ARMATURE').object = ko
    o.visible_shadow = False
    me.calc_loop_triangles()
    print('OHEN plamenu', len(ohn), 'jisker', len(jiskry), 'trojuhelniku', len(me.loop_triangles), 'kosti', len(klid))
    return ko, o, klid


# ---------- pohyb ohně ----------
def spocitej(jmeno, ohn, jiskry, dr):
    """{kost: (polohy, otočení, měřítka)} pro všechny snímky."""
    n = POHYBY[jmeno][1]
    vitr = min(2.0, P['rychlost_zeme'](jmeno))  # při běhu by jinak oheň ležel na zádech
    cyk = lambda hz: max(1, round(hz * n / FPS))  # celý počet kmitů = konec navazuje na začátek
    ven = {}
    nah = random.Random(7)
    vys = P['VYSKA_POHYBU'].get(jmeno, lambda f: 0.0)
    naklon = [nah.uniform(-0.35, 0.35) for _ in ohn]  # každý plamen se kloní trochu jinam
    faze = [[nah.uniform(0, 6.283) for _ in range(6)] for _ in ohn]
    klidove, klid_nor = zip(*[historie(dr, 'Klid', -s * DOBA * FPS) for s in KLOUBY])
    for f in range(n + 1):
        t = 2 * math.pi * f / n
        si = sila(jmeno, f)
        stavy = [historie(dr, jmeno, f - s * DOBA * FPS) for s in KLOUBY]
        # konec úderu plynule přejde do ohně, jaký hoří na začátku
        konec = 0.0 if POHYBY[jmeno][2] else max(0.0, (f / n - 0.72) / 0.28)
        konec = konec * konec * (3 - 2 * konec)
        for i, (_, _, _, r) in enumerate(ohn):
            a = faze[i]
            delka = r * si * (0.86 + 0.17 * math.sin(cyk(1.1) * t + a[0]) + 0.09 * math.sin(cyk(1.9) * t + a[1]))
            sire = si ** 0.5 * (0.95 + 0.10 * math.sin(cyk(1.4) * t + a[2]))
            body = []
            ted = stavy[0][0][i]
            for k, s in enumerate(KLOUBY):
                vlani = (stavy[k][0][i] - ted) * (1 - konec) + (klidove[k][i] - klidove[0][i]) * konec
                d = np.linalg.norm(vlani)
                if d > 1e-6:
                    vlani = vlani * (r * 0.95 * math.tanh(d / (r * 0.95)) / d)  # nenatáhne se donekonečna
                kmit = 0.17 * r * s
                body.append(V(ted + vlani + (stavy[k][1][i] * (1 - konec) + klid_nor[k][i] * konec) * 0.22 * r * math.sin(s * 1.6)) + V((
                    naklon[i] * r * s * s + kmit * math.sin(cyk(0.9) * t - 3.6 * s + a[3]), kmit * math.sin(cyk(1.1) * t - 3.3 * s + a[4]) + vitr * s * DOBA,
                    delka * s - vys(f))))
            for k in range(4):
                sm = (body[min(k + 1, 3)] - body[max(k - 1, 0)]).normalized()
                ven.setdefault(f'plamen{i:02d}_{k}', []).append((body[k], V((0, 0, 1)).rotation_difference(sm), sire * (1.0 if k < 3 else 0.6)))
        for i, j in enumerate(jiskry):
            u = (cyk(1 / j['doba']) * f / n + j['faze']) % 1
            vek = u * j['doba']
            p = historie(dr, jmeno, f - min(vek * FPS, POHYBY['Klid'][1] - 1) if not POHYBY[jmeno][2] else (f - vek * FPS) % n)[0][j['o']]
            if konec:
                p = p * (1 - konec) + historie(dr, 'Klid', -min(vek * FPS, POHYBY['Klid'][1] - 1))[0][j['o']] * konec
            sm = V((j['x'] * vek + 0.09 * math.sin(6 * vek + j['faze'] * 6), j['y'] * vek + 0.09 * math.sin(5 * vek + j['faze'] * 9) + vitr * vek, j['z'] * vek - vys(f)))
            ven.setdefault(f'jiskra{i:02d}', []).append((V(p) + sm, Quaternion((0, 0, 1), 9 * u), max(0.001, min(1, u / 0.12) * (1 - u) ** 0.7 * si)))
    return ven


def zapis(ko, klid, jmeno, vse):
    n = POHYBY[jmeno][1]
    ak = bpy.data.actions.new('Ohen_' + jmeno)
    ak.use_fake_user = True
    slot = ak.slots.new('OBJECT', 'Ohen_kostra')
    pas = ak.layers.new('Ohen').strips.new(type='KEYFRAME')
    ch = pas.channelbag(slot, ensure=True)
    q0 = {b.name: b.matrix_local.to_quaternion() for b in ko.data.bones}
    for j, snimky in vse.items():
        qi, minule, rada = q0[j].inverted(), None, np.zeros((n + 1, 10))
        for f, (p, q, s) in enumerate(snimky):
            r = qi @ q @ q0[j]
            if minule:
                r.make_compatible(minule)
            minule = r
            rada[f] = (*(qi @ (p - klid[j])), *r, s, s, s)
        for c in range(10):
            cesta, ix = ('location', c) if c < 3 else ('rotation_quaternion', c - 3) if c < 7 else ('scale', c - 7)
            fc = ch.fcurves.new(f'pose.bones["{j}"].{cesta}', index=ix)
            fc.keyframe_points.add(n + 1)
            co = np.empty((n + 1) * 2)
            co[0::2], co[1::2] = np.arange(n + 1), rada[:, c]
            fc.keyframe_points.foreach_set('co', co)
            fc.keyframe_points.foreach_set('interpolation', [1] * (n + 1))
            fc.update()
    return ak, slot


def nastav(jmeno):
    """Zapne stejný pohyb těla i ohně."""
    for o, a in ((bpy.data.objects['Balrog_kostra'], jmeno), (bpy.data.objects['Ohen_kostra'], 'Ohen_' + jmeno)):
        o.animation_data.action = bpy.data.actions[a]
        o.animation_data.action_slot = bpy.data.actions[a].slots[0]


def stavba():
    bpy.ops.wm.open_mainfile(filepath=str(SLOZKA / 'balrog_pohyby.blend'))
    bpy.context.preferences.filepaths.save_version = 0
    P['KOSTI'].update(P['definice_kosti']())
    telo, kostra = bpy.data.objects['Balrog'], bpy.data.objects['Balrog_kostra']
    kostra.animation_data.action = None
    for pb in kostra.pose.bones:
        pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
    bpy.context.view_layer.update()
    ohn = ohniska(telo)
    nah = random.Random(3)
    jiskry = [{'o': nah.randrange(len(ohn)), 'r': nah.uniform(0.020, 0.036), 'doba': nah.uniform(1.3, 2.0), 'faze': nah.random(),
               'x': nah.uniform(-0.35, 0.35), 'y': nah.uniform(-0.1, 0.4), 'z': nah.uniform(0.55, 1.0)} for _ in range(JISKER)]
    ko, ohen, klid = postav(ohn, jiskry)
    for pb in ko.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    dr, ad = drahy(ohn), ko.animation_data_create()
    prvni = {}
    for jmeno in POHYBY:
        vse = spocitej(jmeno, ohn, jiskry, dr)
        plam = {j: s for j, s in vse.items()}
        prvni.setdefault('z', {j: s[0][0] for j, s in plam.items()})
        print('NAVAZNOST', jmeno, 'zacatek/konec', round(max((s[0][0] - s[-1][0]).length for s in plam.values()), 4),
              '| proti Klidu', round(max((s[0][0] - prvni['z'][j]).length for j, s in plam.items()), 4))
        a, slot = zapis(ko, klid, jmeno, vse)
        t = ad.nla_tracks.new()
        t.name = jmeno
        t.strips.new(jmeno, 0, a).action_slot = slot
    bpy.ops.object.select_all(action='DESELECT')
    for j in ('Balrog_kostra', 'Balrog', 'Bic', 'Mec', 'Ohen_kostra', 'Ohen'):
        bpy.data.objects[j].select_set(True)
    for k in (kostra, ko):
        for t in k.animation_data.nla_tracks:
            t.mute = False
    bpy.context.scene.render.fps = FPS
    bpy.ops.export_scene.gltf(filepath=str(SLOZKA / 'balrog_ohen.glb'), export_format='GLB', use_selection=True, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=88)
    for k in (kostra, ko):
        for t in k.animation_data.nla_tracks:
            t.mute = True
    nastav('Klid')
    bpy.context.scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(SLOZKA / 'balrog_ohen.blend'), compress=True)


# ---------- obrázky ----------
def detaily(slozka, jmeno):
    sc, kam = P['priprav_studio']((640, 560))
    zabery = {'Klid': [(20, -35), (60, 180)], 'Chuze': [(5, -35), (24, 90)], 'Beh': [(4, -35), (12, 90)], 'Svih_bicem': [(22, -20), (26, -60)], 'Sek_mecem': [(17, 30), (24, -20)], 'Rev': [(40, -25), (50, 150)]}[jmeno]
    nastav(jmeno)
    for i, (f, u) in enumerate(zabery):
        P['kamera'](kam, u, 0.14, 15.5, V((0, -0.1, 2.7)))
        sc.frame_set(f)
        sc.render.filepath = str(Path(slozka) / f'ohen_{jmeno}_{i}.png')
        bpy.ops.render.render(write_still=True)


def videa(jmeno):
    sc, kam = P['priprav_studio']((880, 680))
    (SLOZKA / 'videa').mkdir(exist_ok=True)
    r = sc.render
    r.image_settings.media_type = 'VIDEO'
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'
    nastav(jmeno)
    P['kamera'](kam, -35, 0.20, 28 if jmeno == 'Svih_bicem' else 22, V((0, -0.2, 2.6)))
    sc.frame_start, sc.frame_end = 0, POHYBY[jmeno][1] - 1
    r.filepath = str(SLOZKA / 'videa' / f'{jmeno}_ohen.mp4')
    bpy.ops.render.render(animation=True)
    print('VIDEO', jmeno)


def main():
    if '--jen' not in ARGY:
        stavba()
    else:
        bpy.ops.wm.open_mainfile(filepath=str(SLOZKA / 'balrog_ohen.blend'))
        for jmeno in ARGY[ARGY.index('--jen') + 1].split(','):
            if '--detaily' in ARGY:
                detaily(ARGY[ARGY.index('--detaily') + 1], jmeno)
            if '--video' in ARGY:
                videa(jmeno)
    print('HOTOVO')


main()
