"""Porovná dvě verze hry (dvě složky) deterministickými scénáři.

Použití:  python3 testy/porovnej.py <slozka_A> <slozka_B> [scénář ...]
Bez druhé složky spustí scénáře dvakrát na stejné verzi (kontrola determinismu).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright

from harness import Hra, server
from scenare import VSECHNY


def beh(koren, jmeno):
    with server(koren) as url, sync_playwright() as pw:
        h = Hra(pw, url)
        try:
            o = VSECHNY[jmeno](h)
            return h.verze, o, h.chyby_vse()
        finally:
            h.zavri()


def main():
    a = sys.argv[1]
    b = sys.argv[2] if len(sys.argv) > 2 and os.path.isdir(sys.argv[2]) else a
    jmena = [x for x in sys.argv[2:] if x in VSECHNY] or list(VSECHNY)
    ok = True
    for j in jmena:
        va, oa, ea = beh(a, j)
        vb, ob, eb = beh(b, j)
        shoda = [x[1]["hash"] == y[1]["hash"] for x, y in zip(oa, ob)]
        print(f"{j}: {va} vs {vb}  shoda {sum(shoda)}/{len(shoda)}  chyby A={len(ea)} B={len(eb)}")
        for e in (ea + eb)[:5]:
            print("   chyba:", e[:300])
        if not all(shoda) or ea or eb:
            ok = False
            i = shoda.index(False) if False in shoda else None
            if i is not None:
                la, lb = oa[i][1]["lines"], ob[i][1]["lines"]
                print(f"   první rozdíl ve snímku {oa[i][0]}:")
                n = 0
                for x, y in zip(la, lb):
                    if x != y:
                        print("     A:", x[:160], "\n     B:", y[:160])
                        n += 1
                        if n > 6:
                            break
                if len(la) != len(lb):
                    print(f"     počet hodnot A={len(la)} B={len(lb)}")
    print("VÝSLEDEK:", "OK" if ok else "ROZDÍL")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
