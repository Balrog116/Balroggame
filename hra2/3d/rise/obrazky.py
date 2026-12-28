"""Obrázky do okna Říše (js/rise-okno.js): stavby z dílů map, vojsko z hotových postav hry. Kreslí Cycles na průhledné pozadí.

Spuštění (z kořene hra2):  blender --background --factory-startup --python-exit-code 1 --python 3d/rise/obrazky.py -- [jména]
Bez jmen vyrobí všechny. Uloží obrazky/rise/<jméno>.webp (192 × 192)."""
import base64
import json
import sys
from math import cos, sin
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V

KOREN = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(KOREN / '3d/mista'))
import knihovna, znama, veze, cesta, realne_dily  # noqa: E401,E402,F401

VEL = 192
# jméno: (díly, natočení, sklon)
STAVBY = {
    'zlaty': (['truhla_zlato'], 0.5, 0.35), 'zelezny': (['vozik'], 0.7, 0.35), 'drevorubci': (['borovice0'], 0.8, 0.12), 'lom': (['stola_vchod'], 0.35, 0.15),
    'drahy': (['krystaly_zelene'], 0.4, 0.3), 'mithrilovy': (['krystaly_mithril'], 0.4, 0.3), 'svatyne': (['ohniste_mordor'], 0.5, 0.35), 'sklad': (['bedna'], 0.6, 0.4),
    'trun': (['trun_balrog'], 0.3, 0.12), 'mucirna': (['klec'], 0.5, 0.15), 'podmaneni': (['stanek_trp0'], 0.6, 0.3), 'kasarny': (['stan_skreti'], 0.6, 0.3),
    'jeskyne': (['dira_moria'], 0.4, 0.4), 'kovarna': (['kovadlina_obri'], 0.6, 0.35), 'zbrojnice': (['zbran_stojan'], 0.4, 0.2), 'valecna': (['buben'], 0.5, 0.3), 'draci': (['vyhen_obri'], 0.3, 0.12),
}
# jméno: (soubor, odkud je vidět (díl výšky), natočení, nádech, záře)
VOJSKO = {
    'skret': ('nep/skret0', 0.50, 0.45, None, 0), 'horsky': ('nep/skret1', 0.50, 0.45, None, 0), 'valecnik': ('nep/skret2', 0.50, 0.45, None, 0),
    'troll': ('troll', 0.45, 0.5, None, 0), 'bojovy': ('nep/troll_zbroj', 0.45, 0.5, None, 0), 'obr': ('troll', 0.52, -0.35, (0.75, 0.62, 0.50), 0),
    'ohniva': ('nep/duch', 0.35, 0.4, (1.0, 0.16, 0.02), 1.6), 'stin': ('nep/nazgul', 0.40, 0.45, None, 0),
    'nacelnik': ('nep/ugluk', 0.55, 0.45, None, 0), 'vudce': ('nep/troll_zbroj', 0.60, -0.4, None, 0), 'general': ('nep/khamul', 0.55, 0.45, None, 0),
}


def scena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine, s.cycles.samples, s.cycles.device, s.cycles.use_denoising = 'CYCLES', 40, 'CPU', True
    s.render.resolution_x = s.render.resolution_y = VEL
    s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    b = s.world.node_tree.nodes['Background'].inputs
    b[0].default_value, b[1].default_value = (0.32, 0.30, 0.34, 1), 0.7
    return s


def sit(P, T, N, barvy=None, uv=None, tex=None, nadech=None, zare=0):
    me = bpy.data.meshes.new('m')
    me.from_pydata([(x, -z, y) for x, y, z in P.tolist()], [], T.tolist())
    me.normals_split_custom_set_from_vertices([(x, -z, y) for x, y, z in N.tolist()])
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    m.use_backface_culling = False
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n['Principled BSDF']
    p.inputs['Roughness'].default_value = 0.62
    if tex:
        u = me.uv_layers.new(name='uv')
        ix = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', ix)
        u.data.foreach_set('uv', np.stack([uv[ix, 0], 1 - uv[ix, 1]], 1).astype(np.float32).ravel())
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(str(tex))
        ven = t.outputs['Color']
    else:
        a = me.color_attributes.new('b', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.clip(barvy, 0, 4).astype(np.float32).ravel())
        t = n.new('ShaderNodeVertexColor')
        t.layer_name = 'b'
        ven = t.outputs['Color']
        z = n.new('ShaderNodeMath')
        z.operation = 'GREATER_THAN'
        z.inputs[1].default_value = 0.95
        l.new(t.outputs['Alpha'], z.inputs[0])
        k = n.new('ShaderNodeMath')
        k.operation = 'MULTIPLY'
        k.inputs[1].default_value = 2.0
        l.new(z.outputs[0], k.inputs[0])
        l.new(ven, p.inputs['Emission Color'])
        l.new(k.outputs[0], p.inputs['Emission Strength'])
    if nadech:
        x = n.new('ShaderNodeMix')
        x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
        x.inputs[0].default_value = 1
        x.inputs[7].default_value = (*nadech, 1)
        l.new(ven, x.inputs[6])
        ven = x.outputs[2]
        if zare:
            l.new(ven, p.inputs['Emission Color'])
            p.inputs['Emission Strength'].default_value = zare
    l.new(ven, p.inputs['Base Color'])
    me.materials.append(m)
    o = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def foto(s, jm, stred, vyr, u, sk):
    """vyr = výška záběru v m"""
    d = vyr * 70 / 36
    kam = V((sin(u) * cos(sk), -cos(u) * cos(sk), sin(sk)))
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    c.data.lens, c.location, c.data.clip_end = 70, stred + kam * d, 1000
    c.rotation_euler = (-kam).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(c)
    s.camera = c
    for e, bar, vel, (a, b, z) in ((16, (1, 0.80, 0.58), 0.8, (-0.9, 1.3, 1.0)), (14, (1, 0.42, 0.14), 0.6, (1.1, -0.3, 0.5)), (9, (0.6, 0.75, 1), 0.8, (-0.8, -1.0, 0.8))):
        do_strany = V((cos(u), sin(u), 0))
        o = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA'))
        o.data.energy, o.data.color, o.data.size = e * vyr * vyr * 2.6, bar, vel * vyr
        o.location = stred + (do_strany * a + kam * b + V((0, 0, z))) * vyr
        o.rotation_euler = (stred - o.location).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(o)
    s.render.image_settings.file_format, s.render.image_settings.color_mode, s.render.image_settings.quality = 'WEBP', 'RGBA', 86
    s.render.filepath = str(KOREN / f'obrazky/rise/{jm}.webp')
    bpy.ops.render.render(write_still=True)
    print('OBR', jm, flush=True)


def stavba(jm):
    dily, u, sk = STAVBY[jm]
    s = scena()
    P, N, B, T, n = [], [], [], [], 0
    for j in dily:
        d = (knihovna.KNIH.get(j) or knihovna.VECI[j])()
        for a, b, c, t in zip(d.P, d.N, d.B, d.T):
            P.append(a), N.append(b), B.append(c)
        q = np.concatenate([np.asarray(x) for x in d.T])
        T.append(q + n)
        n = sum(len(x) for x in P)
    P, N, B, T = (np.concatenate(x) for x in (P, N, B, T))
    sit(P, T, N, barvy=B)
    X = P[:, 0] * cos(u) - P[:, 2] * -sin(u) * -1
    a, b = P.min(0), P.max(0)
    st = (a + b) / 2
    vys = max(np.ptp(P[:, 1]) * cos(sk) + np.hypot(b[0] - a[0], b[2] - a[2]) * sin(sk) * 0.7, abs(cos(u)) * (b[0] - a[0]) + abs(sin(u)) * (b[2] - a[2]))
    foto(s, jm, V((st[0], -st[2], st[1])), vys * 1.12, u, sk)


def vojak(jm):
    soubor, dil, u, nadech, zare = VOJSKO[jm]
    D = json.loads((KOREN / f'modely/{soubor}.json').read_text())
    s = scena()
    r = np.frombuffer(base64.b64decode(D['body']), 'u1').reshape(D['n'], 20)
    P = r[:, :6].copy().view('<i2').astype(float) / 10000
    N = r[:, 8:11].copy().view('i1').astype(float) / 127
    uv = r[:, 16:20].copy().view('<u2').astype(float) / 65535
    T = np.frombuffer(base64.b64decode(D['troj']), '<u2').reshape(-1, 3)
    tex = 'troll_barva' if soubor == 'troll' else f"nep/{D['textura']}_barva"
    sit(P, T, N, uv=uv, tex=KOREN / f'modely/{tex}.webp', nadech=nadech, zare=zare)
    h = P[:, 1].max()
    horni = P[P[:, 1] > h * (1 - dil)]
    st = V((float(np.median(horni[:, 0])), -float(np.median(horni[:, 2])), h * (1 - dil / 2)))
    foto(s, jm, st, h * dil * 1.06, u, 0.08)


for jm in sys.argv[sys.argv.index('--') + 1:] or [*STAVBY, *VOJSKO]:
    (stavba if jm in STAVBY else vojak)(jm)
