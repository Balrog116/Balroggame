#!/usr/bin/env python3
"""Z ručně vyříznutých HD vrstev (obrazky/Balrog_hd_vrstvy/) udělá herní sprity Balroga ve vyšším rozlišení.
Výstup má STEJNÉ rámování i poměr stran jako původní sprity (715×701), jen 2× větší (1430×1402), takže animace
(mávání křídel, kroky, bič – souřadnice jsou v poměrech obrázku) zůstávají beze změny.
  balrog.png      = celý Balrog (balrog_hd.png)
  balrog_bic.png  = bič (bic.png)
  balrog_tel.png  = tělo bez biče: tam, kde bič nezasahuje tělo, je vyříznutý; kde přechází přes tělo, tělo zůstane
                    (jen ztmavne záře), aby při kmitání biče nevznikaly v těle díry – stejné pravidlo jako tools/rozdel_bic.py
Použití: python3 tools/balrog_hd.py"""
import numpy as np
from PIL import Image, ImageFilter
SRC = 'obrazky/Balrog_hd_vrstvy/'
OUT = 'obrazky/balrog/'
SC, TX, TY, OX, OY = 2.3838, 109.5, 0.5, 134, 41   # HD → rámec malého spritu (zjištěno zarovnáním), OX/OY = ořez HD
F = 2.0                                           # kolikrát větší než původní sprite
W, H = 715 * 2, 701 * 2
K = F / SC
def frame(path):
    im = Image.open(path).convert('RGBA')
    im = im.resize((round(im.width * K), round(im.height * K)), Image.LANCZOS)
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    c.alpha_composite(im, (round((OX - TX) * K), round((OY - TY) * K)))
    return c
tel_full = np.asarray(Image.open(SRC + 'balrog_hd.png').convert('RGBA')).astype(np.float32)
bic = np.asarray(Image.open(SRC + 'bic.png').convert('RGBA')).astype(np.float32)
A = tel_full[..., 3]; B = bic[..., 3] / 255
lum = (tel_full[..., 0] * .5 + tel_full[..., 1] * .4 + tel_full[..., 2] * .1) * A / 255
dark = ((A > 200) & (lum < 70)).astype(np.float32)
rho = np.asarray(Image.fromarray((dark * 255).astype('uint8')).filter(ImageFilter.BoxBlur(30)), dtype=np.float32) / 255
inside = np.clip((rho - .30) / .2, 0, 1)   # pixel leží uvnitř těla
tel = tel_full.copy()
tel[..., 3] = A * (1 - B * (1 - inside))
tel[..., :3] *= (1 - B * inside * .95)[..., None]
def save(arr, name):
    im = Image.fromarray(np.clip(arr, 0, 255).astype('uint8'), 'RGBA')
    tmp = '/tmp/_bal_tmp.png'; im.save(tmp)
    c = frame(tmp); a = np.asarray(c).copy(); a[a[..., 3] == 0] = 0
    Image.fromarray(a).save(OUT + name, optimize=True); print(name, c.size)
save(tel_full, 'balrog.png'); save(bic, 'balrog_bic.png'); save(tel, 'balrog_tel.png')
