"""Truhly s pokladem: najde na hotové mapě slepé uličky (místa nejdál od cesty start → boss) a zapíše je do mapy jako truhly = [x, z, úhel].
Volá ho dilna.uloz() u každé mapy; samostatně doplní mapy, které už jsou hotové:
    python truhly.py [místo …]   (bez jména všechny v modely/mista)"""
import json, math, sys
from collections import deque
from pathlib import Path

import numpy as np

VYNECH = ('moria', 'pad')  # základna a pád: tady poklady nejsou


def najdi(D, jmeno=''):
    if jmeno in VYNECH:
        return []
    M = D['mistnosti']
    x0, z0 = min(m[0] for m in M), min(m[1] for m in M)
    w, h = int((max(m[2] for m in M) - x0) * 2) + 2, int((max(m[3] for m in M) - z0) * 2) + 2
    X, Z = np.meshgrid(x0 + np.arange(w) / 2, z0 + np.arange(h) / 2)
    ok = np.zeros((h, w), bool)
    for a, b, c, d in M:
        ok |= (X > a + 1.6) & (X < c - 1.6) & (Z > b + 1.6) & (Z < d - 1.6)
    lze = ok.copy()  # kde může truhla stát
    for a, b, r, v in D['kruhy']:
        if v != 1:
            q = (X - a) ** 2 + (Z - b) ** 2
            ok &= q > (r + 0.95) ** 2
            lze &= q > (r + 1.2) ** 2
    prop, zem = np.zeros_like(ok), np.zeros_like(ok)
    for t, ax, az, bx, bz, r, *_ in D['tvary']:
        if t == 5:
            prop |= (X > ax - 2) & (X < bx + 2) & (Z > az - 2) & (Z < bz + 2)
            continue
        l = (bx - ax) ** 2 + (bz - az) ** 2 or 1
        u = np.clip(((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / l, 0, 1)
        v = np.hypot(X - ax - (bx - ax) * u, Z - az - (bz - az) * u)
        if t in (2, 3):
            prop |= v < r + 1.5
        elif t == 4:
            zem |= v < r - 1.5
    lze &= ~prop | zem

    def vlna(zac):
        d, z = np.full((h, w), -1), {}
        f = deque(zac)
        for q in zac:
            d[q] = 0
        while f:
            j, i = f.popleft()
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (j + a, i + b)
                if 0 <= n[0] < h and 0 <= n[1] < w and ok[n] and d[n] < 0:
                    d[n] = d[j, i] + 1
                    z[n] = (j, i)
                    f.append(n)
        return d, z
    g = lambda x, zz: (int(round((zz - z0) * 2)), int(round((x - x0) * 2)))
    s = D['start']
    boss = D.get('boss') or [(M[-1][0] + M[-1][2]) / 2, (M[-1][1] + M[-1][3]) / 2]
    od, zpet = vlna([g(s[0], s[1])])
    q = g(*boss)
    if od[q] < 0:
        c = np.argwhere(od >= 0)
        q = tuple(c[np.argmin(((c - q) ** 2).sum(1))])
    cesta = [q]
    while cesta[-1] in zpet:
        cesta.append(zpet[cesta[-1]])
    dal, k = vlna(cesta)
    daleko_od = [(boss[0], boss[1], 14)] + [(D['vychod'][i], D['vychod'][i + 1], 9) for i in (0, 2) if D.get('vychod')] + [(x, z, 4) for _, x, z, *_ in D.get('veci', [])] + [(o[0], o[1], 1.6) for o in D['ohne']]
    muze = lze & (dal >= 0) & (od > 50)
    for x, z, r in daleko_od:
        muze &= (X - x) ** 2 + (Z - z) ** 2 > r * r
    ven = []
    for nej in (24, 14, 9):  # nejdřív opravdu dlouhé odbočky (půlmetry), pak kouty síní
        v = np.where(muze, dal, -1).astype(float)
        for x, z, _ in ven:
            v[(X - x) ** 2 + (Z - z) ** 2 < 26 ** 2] = -1
        while len(ven) < 6:
            q = np.unravel_index(np.argmax(v), v.shape)
            if v[q] < nej:
                break
            # čelem tam, odkud hráč přijde
            p = q
            for _ in range(9):
                p = k.get(p, p)
            x, z = x0 + q[1] / 2, z0 + q[0] / 2
            ven.append([round(x, 2), round(z, 2), round(math.atan2(p[1] - q[1], p[0] - q[0]), 3)])
            v[(X - x) ** 2 + (Z - z) ** 2 < 26 ** 2] = -1
        if len(ven) >= 3:
            break
    return ven


if __name__ == '__main__':
    slozka = Path(__file__).resolve().parents[2] / 'modely' / 'mista'
    for s in [slozka / (j + '.json') for j in sys.argv[1:]] or sorted(slozka.glob('*.json')):
        D = json.loads(s.read_text(encoding='utf-8'))
        D['truhly'] = najdi(D, s.stem)
        s.write_text(json.dumps(D, separators=(',', ':')), encoding='utf-8')
        print(s.stem, D['truhly'], flush=True)
