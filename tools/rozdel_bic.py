#!/usr/bin/env python3
"""Rozdělí sprite Balroga na tělo (bez biče) a samotný bič - stejné plátno, takže sedí přes sebe.
Použití: python3 tools/rozdel_bic.py   (vytvoří obrazky/balrog/balrog_tel.png + balrog_bic.png, totéž pro balrog2)
Trasa biče je ručně zadaná polyline v poměrech obrázku (0-1), pásmo kolem ní se vyjme."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
TR = [(235,432),(200,470),(150,520),(100,575),(50,632),(24,660),(60,662),(120,640),(200,610),(300,570),(400,545),(470,525),(540,500),(600,465),(640,420),(665,370),(672,310),(662,240),(635,175),(590,120),(530,78),(460,50),(390,38),(320,38),(250,50),(190,75),(140,115),(100,170),(80,230),(82,290),(110,340),(150,375),(195,390)]
REF = (715, 701)
EXC = [(225,102,30),(495,150,30)]   # plameny na špičkách křídel zůstanou v těle
TR3 = [(300,500),(230,570),(150,650),(80,730),(55,780),(100,745),(190,710),(300,680),(420,650),(520,620),(640,585),(730,520),(780,440),(795,350),(770,260),(710,170),(630,110),(520,78),(400,72),(290,95),(200,140),(140,210),(115,290),(118,370),(150,430),(215,455)]
REF3 = (899, 889); EXC3 = [(258,185,32),(535,175,34)]
def run(src, tel, bic, band=54, TR=TR, REF=REF, EXC=EXC, zone=None):
    im = Image.open(src).convert('RGBA'); a = np.array(im).astype(np.float32); H, W = a.shape[:2]
    sx, sy = W / REF[0], H / REF[1]
    pts = np.array([(x*sx, y*sy) for x, y in TR], np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.full((H, W), 1e9, np.float32)
    for p, q in zip(pts[:-1], pts[1:]):
        v = q - p; L2 = float(v @ v); t = np.clip(((xx-p[0])*v[0] + (yy-p[1])*v[1]) / L2, 0, 1)
        d = np.minimum(d, np.hypot(xx-(p[0]+t*v[0]), yy-(p[1]+t*v[1])))
    bandpx = band * (W / REF[0])
    w = np.clip((bandpx - d) / (bandpx * .35), 0, 1)
    for cx, cy, r in EXC:
        dd = np.hypot(xx-cx*sx, yy-cy*sy); w *= np.clip((dd - r*sx) / (r*sx*.4), 0, 1)
    A = a[..., 3]; lum = (a[..., 0]*.5 + a[..., 1]*.4 + a[..., 2]*.1) * A / 255
    dark = ((A > 200) & (lum < 70)).astype(np.float32)
    rho = ndi.uniform_filter(dark, int(26*sx))
    inside = np.clip((rho - .30) / .2, 0, 1)            # pixel leží uvnitř těla (bič přes nohu/křídlo)
    if zone:                                              # ručně zadaná oblast těla (elipsa cx,cy,rx,ry v px) - tělo se tam nikdy nevyřezává
        cx, cy, rx, ry = zone; r = np.hypot((xx-cx*sx)/(rx*sx), (yy-cy*sy)/(ry*sy)); inside = np.maximum(inside, np.clip((1.0 - r) / .12, 0, 1))
    glow = np.clip((lum - 22) / 55, 0, 1)                # jasné (zářící) pixely patří biči
    semi = np.clip((215 - A) / 60, 0, 1)                  # poloprůhledná záře kolem biče taky
    ww = w * np.maximum(glow, semi)                       # tmavé neprůhledné tělo zůstává v těle
    wh = a.copy(); wh[..., 3] = A * ww
    body = a.copy()
    body[..., 3] = A * (1 - ww * (1 - inside))
    body[..., :3] *= (1 - ww * inside * .95)[..., None]
    kw = {'quality': 90, 'method': 6} if bic.endswith('.webp') else {}
    Image.fromarray(np.clip(wh, 0, 255).astype('uint8')).save(bic, **kw)
    Image.fromarray(np.clip(body, 0, 255).astype('uint8')).save(tel, **kw)
    print(src, '->', tel, bic)
if __name__ == '__main__':
    run('obrazky/balrog/balrog.png', 'obrazky/balrog/balrog_tel.png', 'obrazky/balrog/balrog_bic.png')
    run('obrazky/balrog/balrog2.png', 'obrazky/balrog/balrog2_tel.png', 'obrazky/balrog/balrog2_bic.png')
    # balrog3: opravený obrázek ve vyšším rozlišení (2048 px, WebP); trasa a pásmo se přepočítají podle REF3
    run('obrazky/balrog/balrog3.webp', 'obrazky/balrog/balrog3_tel.webp', 'obrazky/balrog/balrog3_bic.webp', band=62, TR=TR3, REF=REF3, EXC=EXC3, zone=(500,470,310,320))
