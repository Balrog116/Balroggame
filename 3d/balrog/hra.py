"""Balrog – model pro hru (kolo Balrog 3D): z balrog.blend postaví tělo, kostru a oheň jen s pohyby, které hra používá
(Klid, Beh, Skok, Svih_bicem), a uloží modely/balrog.glb + obrázek karty obrazky/balrog3d/karta.webp.

Spuštění (z kořene projektu):  blender --background --factory-startup --python 3d/balrog/hra.py
Časování skoku musí sedět s js/balrog3d/level.js (SKOK).
"""
import shutil
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector as V

TADY = Path(__file__).resolve().parent
KOREN = TADY.parent.parent
O = {'__file__': str(TADY / 'ohen.py'), '__name__': 'balrog_ohen'}
exec(compile((TADY / 'ohen.py').read_text(encoding='utf-8').rsplit('\nmain()', 1)[0], 'ohen.py', 'exec'), O)
P = O['P']
obe = P['obe']

# skok: 0–3 podřep, 3 odraz, 25 dopad, 40 zpět v klidu (snímky, 30/s)
ODRAZ, DOPAD, KONEC, VYSKA = 3, 25, 40, 1.7


def vyska(f):
    u = (f - ODRAZ) / (DOPAD - ODRAZ)
    return 4 * VYSKA * u * (1 - u) if 0 < u < 1 else 0.0


SKOK = P['klicovy']([
    (0, {}),
    (3, {'POS': (0, 0.02, -0.20), 'panev': (6, 0, 0), 'pater': (6, 0, 0), 'hrud': (8, 0, 0), 'krk': (-10, 0, 0), 'hlava': (-6, 0, 0),
         **obe(paze=(22, -6, 0), predlokti=(-14, 0, 0), kridlo1=(0, -16, 6), kridlo2=(0, -6, 0), prst1a=(0, -10, 0), prst2a=(0, -6, 0)), 'ocas1': (4, 0, 0)}),
    (8, {'POS': (0, -0.04, 0.05), 'panev': (2, 0, 0), 'pater': (-2, 0, 0), 'hrud': (-4, 0, 0), 'krk': (-2, 0, 0), 'hlava': (-4, 0, 0), 'celist': (10, 0, 0),
         **obe(klicek=(0, -4, 0), paze=(-14, -22, 0), predlokti=(-12, 0, 0), kridlo1=(0, 22, 4), kridlo2=(0, 14, 0), prst1a=(0, 18, 0), prst2a=(0, 11, 0), prst3a=(0, 4, 0)),
         'ocas1': (-14, 0, 0), 'ocas3': (-5, 0, 0)}),
    (15, {'POS': (0, 0, 0.04), 'panev': (6, 0, 0), 'pater': (2, 0, 0), 'hrud': (2, 0, 0), 'krk': (-6, 0, 0), 'hlava': (-4, 0, 0), 'celist': (8, 0, 0),
          **obe(klicek=(0, -5, 0), paze=(-6, -30, 0), predlokti=(-18, 0, 0), kridlo1=(0, -8, 4), kridlo2=(0, -4, 0), prst1a=(0, -6, 0), prst2a=(0, -4, 0)),
          'ocas1': (2, 0, 0), 'ocas3': (3, 0, 0)}),
    (23, {'POS': (0, 0, 0.0), 'panev': (4, 0, 0), 'pater': (2, 0, 0), 'hrud': (4, 0, 0), 'krk': (-6, 0, 0), 'hlava': (-2, 0, 0), 'celist': (4, 0, 0),
          **obe(klicek=(0, -6, 0), paze=(2, -30, 0), predlokti=(-14, 0, 0), kridlo1=(0, -18, 2), kridlo2=(0, -8, 0), prst1a=(0, -12, 0), prst2a=(0, -8, 0)),
          'ocas1': (12, 0, 0), 'ocas3': (5, 0, 0)}),
    (28, {'POS': (0, 0.02, -0.26), 'panev': (8, 0, 0), 'pater': (8, 0, 0), 'hrud': (10, 0, 0), 'krk': (-10, 0, 0), 'hlava': (-4, 0, 0), 'celist': (8, 0, 0),
          **obe(paze=(4, -12, 0), predlokti=(-18, 0, 0), kridlo1=(0, 12, 4), kridlo2=(0, 8, 0), prst1a=(0, 10, 0), prst2a=(0, 6, 0)), 'ocas1': (6, 0, 0)}),
    (KONEC, {}),
], [
    (0, {'noha.L': (0, 0, 0), 'noha.R': (0, 0, 0), 'sklon.L': (0, 0, 0), 'sklon.R': (0, 0, 0)}),
    (ODRAZ, {}),
    (8, {'noha.L': (0, 0.10, 0.02), 'noha.R': (0, 0.16, 0.02), 'sklon.L': (32, 0, 0), 'sklon.R': (34, 0, 0)}),
    (15, {'noha.L': (0, -0.12, 0.42), 'noha.R': (0, 0.20, 0.34), 'sklon.L': (8, 0, 0), 'sklon.R': (30, 0, 0)}),
    (DOPAD, {}),
    (KONEC, {}),
])


def main():
    docas = Path(tempfile.mkdtemp(prefix='balrog_hra_'))
    try:
        (docas / 'textury').mkdir()
        shutil.copy(TADY / 'balrog.blend', docas)
        P['SLOZKA'] = O['SLOZKA'] = docas
        klid, beh, svih = (P['POHYBY'][j] for j in ('Klid', 'Beh', 'Svih_bicem'))
        P['POHYBY'].clear()  # stejný slovník čte i ohen.py
        P['POHYBY'].update({'Klid': klid, 'Beh': beh, 'Skok': (SKOK, KONEC, False), 'Svih_bicem': svih})
        P['VYSKA_POHYBU']['Skok'] = vyska
        P['main']()
        O['stavba']()
        (KOREN / 'modely').mkdir(exist_ok=True)
        shutil.copy(docas / 'balrog_ohen.glb', KOREN / 'modely' / 'balrog.glb')
        # obrázek karty: Balrog vpravo, vlevo místo na text
        (KOREN / 'obrazky' / 'balrog3d').mkdir(exist_ok=True)
        sc, kam = P['priprav_studio']((1100, 340))
        O['nastav']('Klid')
        sc.frame_set(20)
        P['kamera'](kam, -20, 0.10, 11.5, V((-1.3, 0, 2.35)))
        sc.render.image_settings.file_format = 'WEBP'
        sc.render.image_settings.quality = 85
        sc.render.filepath = str(KOREN / 'obrazky' / 'balrog3d' / 'karta.webp')
        bpy.ops.render.render(write_still=True)
        # kontrolní snímky skoku (jen na požádání): -- --kontrola SLOZKA
        if '--kontrola' in O['ARGY']:
            slozka = O['ARGY'][O['ARGY'].index('--kontrola') + 1]
            sc.render.image_settings.file_format = 'PNG'
            sc.render.resolution_x, sc.render.resolution_y = 480, 400
            for i, (j, f, u) in enumerate([('Klid', 0, 0), ('Klid', 0, 80), ('Skok', 15, 60), ('Beh', 0, -80), ('Beh', 13, -80), ('Beh', 26, -80), ('Beh', 5, 180), ('Beh', 32, 0), ('Beh', 45, 150)]):
                O['nastav'](j)
                sc.frame_set(f)
                h = vyska(f) if j == 'Skok' else 0
                bpy.data.objects['Podlaha'].location.z = -h
                P['kamera'](kam, u, 0.12, 15, V((0, 0, 2.0 - h * 0.5)))
                sc.render.filepath = f'{slozka}/skok_{i}.png'
                bpy.ops.render.render(write_still=True)
    finally:
        shutil.rmtree(docas, ignore_errors=True)
    print('HRA HOTOVO')


main()
