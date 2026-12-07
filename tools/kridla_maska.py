#!/usr/bin/env python3
"""Vyřízne křídla Balroga do samostatné vrstvy obrazky/balrog/<obrázek>_kridla.webp (pro záři enchantu křídel).
  balrog   – z ručně vyříznuté HD vrstvy obrazky/Balrog_hd_vrstvy/kridla.png (stejné rámování jako tools/balrog_hd.py)
  balrog2, balrog3 – vrstvu nemají: křídla = tmavé pixely uvnitř ručně zadaných obrysů (souřadnice v poměrech
                     obrázku), bez biče (<obrázek>_bic) a bez světlých plamenů.
Výstup je zmenšený (šířka 512 px) – hra ho používá jen jako masku pro záři, plameny a blesky.
Použití: python3 tools/kridla_maska.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
B = 'obrazky/balrog/'
SIRKA = 512
OBRYSY = {
    'balrog2': [
        [(0.27, 0.15), (0.32, 0.17), (0.37, 0.25), (0.41, 0.33), (0.38, 0.38), (0.34, 0.43), (0.31, 0.47),
         (0.3, 0.56), (0.26, 0.63), (0.2, 0.62), (0.19, 0.45), (0.2, 0.3), (0.24, 0.2)],
        [(0.63, 0.18), (0.7, 0.17), (0.8, 0.27), (0.9, 0.42), (0.96, 0.58), (0.95, 0.8), (0.94, 0.98),
         (0.86, 0.95), (0.83, 0.8), (0.78, 0.7), (0.72, 0.65), (0.68, 0.56), (0.66, 0.46), (0.63, 0.38),
         (0.61, 0.3)],
    ],
    'balrog3': [
        [(0.27, 0.18), (0.33, 0.2), (0.38, 0.29), (0.37, 0.36), (0.34, 0.42), (0.32, 0.5), (0.3, 0.55),
         (0.28, 0.62), (0.28, 0.72), (0.25, 0.73), (0.21, 0.65), (0.21, 0.4), (0.24, 0.27)],
        [(0.57, 0.19), (0.66, 0.2), (0.8, 0.3), (0.88, 0.45), (0.92, 0.6), (0.91, 0.8), (0.81, 0.91),
         (0.79, 0.83), (0.78, 0.68), (0.72, 0.61), (0.68, 0.56), (0.64, 0.5), (0.6, 0.42), (0.59, 0.3)],
    ],
}


def uloz(a, jmeno):
    im = Image.fromarray(a.astype('uint8'), 'RGBA')
    im = im.resize((SIRKA, round(SIRKA * im.height / im.width)), Image.LANCZOS)
    im.save(B + jmeno + '_kridla.webp', quality=80, method=6)
    print(jmeno + '_kridla.webp', im.size)


def z_obrysu(jmeno, pripona):
    im = np.asarray(Image.open(B + jmeno + pripona).convert('RGBA')).astype(np.float32)
    bic = np.asarray(Image.open(B + jmeno + '_bic' + pripona).convert('RGBA')).astype(np.float32)[..., 3] / 255
    h, w = im.shape[:2]
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    for o in OBRYSY[jmeno]:
        d.polygon([(x * w, y * h) for x, y in o], fill=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(w / 300)), dtype=np.float32) / 255
    jas = im[..., :3].max(axis=2)
    tma = np.clip((150 - jas) / 60, 0, 1)  # plameny a bič jsou světlé, křídla tmavá
    a = im[..., 3] / 255 * m * tma * np.clip(1 - bic * 1.5, 0, 1)
    out = im.copy()
    out[..., 3] = a * 255
    out[a < 0.02] = 0
    uloz(out, jmeno)


def z_hd():
    # rámování převezmeme z balrog_hd.py bez spuštění jeho výstupu
    src = open('tools/balrog_hd.py', encoding='utf8').read()
    ns = {}
    exec(src.split('tel_full =')[0], ns)
    c = ns['frame']('obrazky/Balrog_hd_vrstvy/kridla.png')
    uloz(np.asarray(c).astype(np.float32), 'balrog')


z_hd()
z_obrysu('balrog2', '.png')
z_obrysu('balrog3', '.webp')
