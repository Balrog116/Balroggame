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

def rozmaz(x, r=2):
    o = np.zeros_like(x)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            o += np.roll(np.roll(x, dy, 0), dx, 1)
    return o


def okno(maska, okraj):
    ys, xs = np.nonzero(maska)
    y0, x0 = max(0, ys.min() - okraj), max(0, xs.min() - okraj)
    return slice(y0, ys.max() + okraj + 1), slice(x0, xs.max() + okraj + 1)


def dopln(vrstva, oblast, kroku, znama=None, nastav_alfu=True):
    """Šíří barvu ze známých pixelů do `oblast` (každý krok asi o 2 px). Bez `znama` = plné pixely vrstvy.
    nastav_alfu: doplněné pixely budou neprůhledné (díra), jinak zůstane jejich průhlednost (přebarvení)."""
    if not oblast.any():
        return
    sl = okno(oblast, 2 * kroku + 4)
    v = vrstva[sl]
    al = v[..., 3].astype(np.float32) / 255
    zn = (al > 0.9) if znama is None else znama[sl]
    ob = oblast[sl] & ~zn
    barva = v[..., :3].astype(np.float32) * zn[..., None]
    vaha = zn.astype(np.float32)
    hotovo = zn.copy()
    for _ in range(kroku):
        sm, w = rozmaz(barva), rozmaz(vaha)
        nove = ~hotovo & ob & (w > 0.05)
        barva[nove] = sm[nove] / w[nove, None]
        vaha[nove] = 1
        hotovo |= nove
    d = hotovo & ob
    v[d, :3] = np.clip(barva[d], 0, 255).astype(np.uint8)
    if nastav_alfu:
        v[d, 3] = 255


def rozsir(maska, px):
    m = maska.astype(np.float32)
    for _ in range(max(1, px // 2)):
        m = (rozmaz(m, 1) > 0).astype(np.float32)
    return m > 0


# 1) díra v trupu pod hlavou a nohama: úzký pruh u kloubů (aby při pohybu nebyla vidět mezera)
# ručně domalovaný trup a ocas z Photoshopu (balrog_trup.png, balrog_ocas.png) mají přednost – pak se
# nedopočítávají ani nedokreslují
RUCNI_TRUP = os.path.exists(f'{SRC}/balrog_trup.png')
RUCNI_OCAS = os.path.exists(f'{SRC}/balrog_ocas.png')
if RUCNI_TRUP:
    trup = nac('balrog_trup')
else:
    dopln(trup, np.maximum.reduce([a(hlava), a(nl), a(np_)]) > 0.3, 10)

# 2) žlutá záře po biči na těle: v pruhu kolem bice stáhnout světlé barvy do barvy okolního těla;
#    jemná struktura kůže (poměr jasu k rozmazanému jasu) zůstane
def rozmaz_n(x, n, r=2):
    for _ in range(n):
        x = rozmaz(x, r) / (2 * r + 1) ** 2
    return x


pruh = rozsir(a(bic) > 0.05, 40)
for vr in [v for v, rucni in ((trup, RUCNI_TRUP), (nl, 0), (np_, 0), (ocas, RUCNI_OCAS), (kl, 0), (kp, 0)) if not rucni]:
    m = pruh & (vr[..., 3] > 8)
    if not m.any():
        continue
    sl = okno(m, 70)
    v = vr[sl]
    rgb = v[..., :3].astype(np.float32)
    zar = np.clip((np.maximum(rgb[..., 0], rgb[..., 1]) - 55) / 70, 0, 1) * m[sl]  # 0 = tělo, 1 = záře
    # barva těla: šíření z tmavých (nezářících) pixelů, pak vyhlazení
    ton = v.copy()
    dopln(ton, zar > 0.05, 60, znama=(v[..., 3] > 150) & (zar < 0.05), nastav_alfu=False)
    tb = np.stack([rozmaz_n(ton[..., k].astype(np.float32), 3) for k in range(3)], -1)
    jas = rgb.mean(-1)
    detail = np.clip((jas + 4) / (rozmaz_n(jas, 3) + 4), 0.6, 1.5)[..., None]
    nova = np.clip(tb * detail, 0, 255)
    f = zar[..., None]
    v[..., :3] = (rgb * (1 - f) + nova * f).astype(np.uint8)

# 3) ocas: dokreslit, co je schované za nohama (spojí kusy ocasu a napojí ho k tělu)
if RUCNI_OCAS:
    ocas = nac('balrog_ocas')
else:
    dopln(ocas, (np.maximum(a(nl), a(np_)) > 0.3) & rozsir(a(ocas) > 0.5, 20), 10)

# 4) oheň na hlavě prodloužit dolů (kreslí se za hlavou a tělem, při pohybu pak není vidět mezera)
ohen_d = np.zeros_like(ohen)
for posun in (90, 60, 30, 0):
    kus = np.zeros_like(ohen)
    kus[posun:] = ohen[: ohen.shape[0] - posun]
    m = a(kus)[..., None]
    ohen_d = (kus * m + ohen_d * (1 - m)).astype(np.uint8)
    ohen_d[..., 3] = np.maximum(ohen_d[..., 3], kus[..., 3])
ohen = ohen_d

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
