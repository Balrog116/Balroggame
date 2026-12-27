"""Obrázek věci „Rohy“ do inventáře: vezme rohy z balrog.blend, rozžhaví praskliny a vyrenderuje obrazky/predmety/rohy.webp.
Spuštění (z kořene projektu):  blender --background --factory-startup --python 3d/balrog/rohy_ikona.py"""
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V

TADY = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(TADY / 'balrog.blend'))
o = bpy.data.objects['Balrog']
g = o.vertex_groups['rohy'].index
nech = {v.index for v in o.data.vertices if any(q.group == g for q in v.groups)}
bm = bmesh.new()
bm.from_mesh(o.data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in nech], context='VERTS')
# trny za lícní kostí patří hlavě
videno, pryc = set(), []
for v in bm.verts:
    if v in videno:
        continue
    kus, rada = [], [v]
    videno.add(v)
    while rada:
        w = rada.pop()
        kus.append(w)
        for e in w.link_edges:
            d = e.other_vert(w)
            if d not in videno:
                videno.add(d)
                rada.append(d)
    if max(abs(w.co.x) for w in kus) < 0.46 and max(w.co.z for w in kus) < 3.35:
        pryc += kus
bmesh.ops.delete(bm, geom=pryc, context='VERTS')
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
for p in bm.faces:
    p.smooth = True
ostre = bm.edges.layers.float.new('crease_edge')
for h in bm.edges:
    h.smooth = True
    h[ostre] = 0.75 if len(h.link_faces) == 2 and h.calc_face_angle() > 0.5 else 0.0
bm.to_mesh(o.data)
bm.free()
for q in list(bpy.data.objects):
    if q is not o:
        bpy.data.objects.remove(q)
o.modifiers.clear()
if 'custom_normal' in o.data.attributes:
    o.data.attributes.remove(o.data.attributes['custom_normal'])
hladky = o.modifiers.new('hladky', 'SUBSURF')
hladky.levels = hladky.render_levels = 2
m = bpy.data.materials.new('Rohy')
nt, L = m.node_tree, m.node_tree.links
b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
b.inputs['Base Color'].default_value = (0.03, 0.024, 0.026, 1)
b.inputs['Roughness'].default_value = 0.42
zrno = nt.nodes.new('ShaderNodeTexNoise')
zrno.inputs['Scale'].default_value = 4.5
zrno.inputs['Detail'].default_value = 1.5
kraj = nt.nodes.new('ShaderNodeValToRGB')  # tenké žhavé praskliny tam, kde šum prochází polovinou
kraj.color_ramp.elements[0].position, kraj.color_ramp.elements[0].color = 0.487, (0, 0, 0, 1)
kraj.color_ramp.elements[1].position, kraj.color_ramp.elements[1].color = 0.513, (0, 0, 0, 1)
kraj.color_ramp.elements.new(0.5).color = (1, 0.2, 0.02, 1)
geo = nt.nodes.new('ShaderNodeNewGeometry')
L.new(geo.outputs['Position'], zrno.inputs['Vector'])
L.new(zrno.outputs[0], kraj.inputs[0])
L.new(kraj.outputs[0], b.inputs['Emission Color'])
silne = nt.nodes.new('ShaderNodeTexNoise')  # někde praskliny pohasnou
silne.inputs['Scale'].default_value = 2.6
sila = nt.nodes.new('ShaderNodeMapRange')
sila.inputs['From Min'].default_value, sila.inputs['From Max'].default_value, sila.inputs['To Max'].default_value = 0.42, 0.62, 9
L.new(geo.outputs['Position'], silne.inputs['Vector'])
L.new(silne.outputs[0], sila.inputs['Value'])
L.new(sila.outputs[0], b.inputs['Emission Strength'])
jemne = nt.nodes.new('ShaderNodeTexNoise')
jemne.inputs['Scale'].default_value = 14
jemne.inputs['Detail'].default_value = 6
L.new(geo.outputs['Position'], jemne.inputs['Vector'])
hrbol = nt.nodes.new('ShaderNodeBump')
hrbol.inputs['Strength'].default_value = 0.9
hrbol.inputs['Distance'].default_value = 0.03
L.new(jemne.outputs[0], hrbol.inputs['Height'])
L.new(hrbol.outputs[0], b.inputs['Normal'])
o.data.materials.clear()
o.data.materials.append(m)
body = [o.matrix_world @ v.co for v in o.data.vertices]
stred = V([(min(p[i] for p in body) + max(p[i] for p in body)) / 2 for i in range(3)])
sirka = max(p.x for p in body) - min(p.x for p in body)
print('STRED', stred, sirka)


def svetlo(misto, sila, barva, vel):
    d = bpy.data.lights.new('s', 'AREA')
    d.energy, d.color, d.size = sila, barva, vel
    s = bpy.data.objects.new('s', d)
    bpy.context.collection.objects.link(s)
    s.location = stred + V(misto)
    s.rotation_euler = (stred - s.location).to_track_quat('-Z', 'Y').to_euler()


svetlo((-2, -3, 3), 260, (1, 0.93, 0.88), 1.5)
svetlo((2.5, -1, 1), 90, (0.7, 0.75, 1), 1)
svetlo((0, -0.6, -2), 120, (1, 0.25, 0.05), 1)
svetlo((0, 2, 2), 160, (1, 0.45, 0.2), 1)
kam = bpy.data.objects.new('kam', bpy.data.cameras.new('kam'))
bpy.context.collection.objects.link(kam)
kam.data.type = 'ORTHO'
kam.data.ortho_scale = sirka * 1.06
kam.location = stred + V((0, -6, 0.9))
kam.rotation_euler = (stred - kam.location).to_track_quat('-Z', 'Y').to_euler()
sc = bpy.context.scene
sc.camera = kam
sc.compositing_node_group = None
sc.render.engine = 'BLENDER_EEVEE'
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 256
sc.render.image_settings.file_format = 'WEBP'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.quality = 88
sc.render.filepath = str(TADY.parent.parent / 'obrazky' / 'predmety' / 'rohy.webp')
bpy.ops.render.render(write_still=True)
