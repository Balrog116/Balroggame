"""Uloží spočítané povrchy (povrchy.py) jako WEBP do modely/povrch/. Spouští se v Blenderu na pozadí; za -- jména, jinak všechny. Náhled: --nahled soubor.png"""
import sys
from pathlib import Path

import bpy
import numpy as np

KOREN = Path(__file__).resolve().parent.parent.parent
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
CIL = KOREN / 'modely' / 'povrch'
CIL.mkdir(exist_ok=True)


def uloz(a, soubor, typ='WEBP', q=80):
    h, w = a.shape[:2]
    im = bpy.data.images.new('x', w, h, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    p = np.ones((h, w, 4), np.float32)
    p[..., :3] = a[::-1] / 255  # Blender ukládá odspodu
    im.pixels.foreach_set(p.ravel())
    im.file_format = typ
    im.filepath_raw = str(soubor)
    im.save(quality=q) if typ == 'WEBP' else im.save()
    bpy.data.images.remove(im)


V = sorted((KOREN / '3d/textury/_vysledek').glob('*.npy'))
if '--nahled' in arg:
    # osvětlený náhled všech povrchů vedle sebe
    D = []
    for f in V:
        a = np.load(f).astype(float) / 255
        n = a.shape[0] // 2
        b, nx, ny, ao, dr = 2 * a[:n, :n] ** 2, a[n:, :n, 0] * 2 - 1, a[n:, n:2 * n, 0] * 2 - 1, a[n:, 2 * n:, 0], a[:n, 2 * n:, 0]
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
        L = np.array([-0.5, 0.6, 0.62])
        kl = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
        c = b * (0.30 * (kl * 1.5 + 0.35 * ao))[..., None]
        D.append((np.sqrt(np.clip(c, 0, 1)) * 255)[::-1])
    while len(D) % 4:
        D.append(np.zeros_like(D[0]))
    uloz(np.concatenate([np.concatenate(D[i:i + 4], 1) for i in range(0, len(D), 4)], 0), arg[arg.index('--nahled') + 1], 'PNG')
else:
    for f in V:
        if not arg or f.stem in arg:
            uloz(np.load(f), CIL / (f.stem + '.webp'), q={'trava': 55, 'kuze': 70}.get(f.stem, 80))
            print(f.stem, (CIL / (f.stem + '.webp')).stat().st_size // 1024, 'kB')
