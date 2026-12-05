"""Erebor: díly draka z obrazky/Drak/drak_*.png (všechny na plátně 1536 × 1024) oříznout a uložit jako WebP
do obrazky/erebor/drak/ + polohy do js/erebor/drak-dily.js. Spouštět z kořene repozitáře."""
import json, os
from PIL import Image

SRC, DST = 'obrazky/Drak', 'obrazky/erebor/drak'
DILY = ['trup', 'hlava', 'kridlo_leve', 'kridlo_prave', 'noha_leva_predni', 'noha_leva_zadni',
        'noha_prava_predni', 'noha_prava_zadni', 'ocas']
os.makedirs(DST, exist_ok=True)
poz = {}
for n in DILY:
    im = Image.open(f'{SRC}/drak_{n}.png').convert('RGBA')
    bb = im.split()[3].point(lambda v: 255 if v > 3 else 0).getbbox()
    im.crop(bb).save(f'{DST}/{n}.webp', 'WEBP', quality=88, method=6)
    poz[n] = list(bb[:2]) + [bb[2] - bb[0], bb[3] - bb[1]]
with open('js/erebor/drak-dily.js', 'w') as f:
    f.write('/* Vygenerováno tools/drak_vrstvy.py – oříznuté díly draka: [x, y, šířka, výška] na plátně 1536 × 1024. */\n')
    f.write('export const DRAK_DILY = ' + json.dumps(poz) + ';\n')
print(poz)
