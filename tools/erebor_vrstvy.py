"""Erebor: z vrstev obrazky/Balrog_hd_vrstvy/ (všechny na plátně 1610 × 1586) připraví díly pro animaci.
Trup v PSD jako vrstva není, proto = celý obrázek bez ostatních dílů; díru po hlavě a nohách
u okraje dokreslí rozmazáním okolní barvy (aby při pohybu hlavy/nohou nebyla vidět mezera).
Díly se oříznou a uloží jako WebP do obrazky/erebor/balrog/ + js/erebor/dily.js (polohy)."""
import json, os
import numpy as np
from PIL import Image

SRC = 'obrazky/Balrog_hd_vrstvy'
DST = 'obrazky/erebor/balrog'
os.makedirs(DST, exist_ok=True)
nac = lambda f: np.array(Image.open(f'{SRC}/{f}.png').convert('RGBA'))
cel = nac('balrog_hd')
hlava, ohen, bic = nac('hlava'), nac('ohen'), nac('bic')
kl, kp = nac('kridlo_leve'), nac('kridlo_prave')
nl, np_, nohy = nac('noha_leva'), nac('noha_prava'), nac('nohy')
a = lambda x: x[..., 3].astype(np.float32) / 255

# ocas = nohy bez obou nohou
ocas = nohy.copy()
zbyt = np.clip(a(nohy) - np.maximum(a(nl), a(np_)), 0, 1)
ocas[..., 3] = (zbyt * 255).astype(np.uint8)

# trup = celek bez dílů (průhlednost se odečte)
pryc = np.maximum.reduce([a(hlava), a(ohen), a(bic), a(kl), a(kp), a(nohy)])
trup = cel.copy()
ta = np.clip(a(cel) - pryc, 0, 1)
ta[ta < 0.16] = 0  # zbytky záře bice a jiskry kolem dílů pryč
trup[..., 3] = (ta * 255).astype(np.uint8)

# dokreslení díry pod hlavou a nohama: šíření barvy z okraje dovnitř (jen úzký pruh u kloubů)
dira = np.maximum.reduce([a(hlava), a(nl), a(np_)]) > 0.3
rgb = trup[..., :3].astype(np.float32)
al = a(trup)
plne = al > 0.9
barva = rgb * plne[..., None]
vaha = plne.astype(np.float32)
def rozmaz(x, r=2):
    o = np.zeros_like(x)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            o += np.roll(np.roll(x, dy, 0), dx, 1)
    return o


for _ in range(10):  # pruh asi 20 px kolem okraje díry
    # rozmazání součtu barev a vah = průměr sousedů
    s, w = rozmaz(barva), rozmaz(vaha)
    nove = (~plne) & dira & (w > 0.05)
    barva[nove] = s[nove] / w[nove, None]
    vaha[nove] = 1
    plne = plne | nove
dopl = plne & (al < 0.9) & dira
trup[dopl, :3] = np.clip(barva[dopl], 0, 255).astype(np.uint8)
trup[dopl, 3] = 255

dily = {'trup': trup, 'hlava': hlava, 'ohen': ohen, 'bic': bic, 'kridlo_leve': kl,
        'kridlo_prave': kp, 'noha_leva': nl, 'noha_prava': np_, 'ocas': ocas}
poz = {}
for n, d in dily.items():
    im = Image.fromarray(d)
    bb = im.split()[3].point(lambda v: 255 if v > 3 else 0).getbbox()
    im.crop(bb).save(f'{DST}/{n}.webp', 'WEBP', quality=88, method=6)
    poz[n] = list(bb[:2]) + [bb[2] - bb[0], bb[3] - bb[1]]
with open('js/erebor/dily.js', 'w') as f:
    f.write('/* Vygenerováno tools/erebor_vrstvy.py – oříznuté díly Balroga: [x, y, šířka, výška] na plátně 1610 × 1586. */\n')
    f.write('export const DILY = ' + json.dumps(poz) + ';\n')
print(poz)
