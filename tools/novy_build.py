#!/usr/bin/env python3
"""Nastaví číslo verze hry a obnoví importmapu.

Použití:
  python3 tools/novy_build.py              # nové číslo podle data a času (RRRRMMDD-HHMM)
  python3 tools/novy_build.py 20261206-1200
  python3 tools/novy_build.py --jen-mapa   # jen obnoví importmapu se stávajícím číslem

Co dělá:
  * zapíše BUILD do js/config.js,
  * v index.html nastaví ?v=BUILD u CSS a main.js a <meta name="build">,
  * obnoví WebP verze obrázků (tools/obrazky.js),
  * vygeneruje <script type="importmap">, který ke každému modulu v js/ přidá ?v=BUILD.
    Díky tomu si prohlížeč po vydání nové verze stáhne nové soubory, i když má staré v cache.
Volej ho po každé změně, kterou nahráváš (pravidlo projektu: každý push = nový BUILD).
"""
import datetime
import json
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(REPO, "js", "config.js")
INDEX = os.path.join(REPO, "index.html")


def dosazitelne(moduly):
    """Moduly, které se načtou se hrou: main.js a vše, co (i nepřímo) staticky importuje."""
    vzor = re.compile(r"^\s*(?:import|export)\s[^'\";]*?from\s+'([^']+)'|^\s*import\s+'([^']+)'", re.M)
    videno = set()
    fronta = ["./js/main.js"]
    while fronta:
        m = fronta.pop()
        if m in videno or m not in moduly:
            continue
        videno.add(m)
        with open(os.path.join(REPO, m), encoding="utf-8") as f:
            for a, b in vzor.findall(f.read()):
                cil = os.path.normpath(os.path.join(os.path.dirname(m[2:]), a or b)).replace(os.sep, "/")
                fronta.append("./" + cil)
    return [m for m in moduly if m in videno]


def main():
    with open(CONFIG, encoding="utf-8") as f:
        cfg = f.read()
    m = re.search(r"export const BUILD\s*=\s*'([^']+)'", cfg)
    if not m:
        sys.exit("V js/config.js chybí řádek export const BUILD='...'")
    if len(sys.argv) > 1 and sys.argv[1] == "--jen-mapa":
        build = m.group(1)
    elif len(sys.argv) > 1:
        build = sys.argv[1]
    else:
        build = datetime.datetime.now().strftime("%Y%m%d-%H%M")
    if not re.fullmatch(r"[0-9A-Za-z._-]+", build):
        sys.exit("Neplatné číslo verze: " + build)
    cfg = cfg[:m.start(1)] + build + cfg[m.end(1):]
    with open(CONFIG, "w", encoding="utf-8") as f:
        f.write(cfg)

    # WebP verze obrázků (převádí jen změněné; bez knihovny sharp se přeskočí a hra použije originály)
    import subprocess
    try:
        subprocess.run(["node", os.path.join(REPO, "tools", "obrazky.js")], check=False)
    except FileNotFoundError:
        print("node není k dispozici – WebP obrázky se neobnovily")

    moduly = []
    for koren, _, soubory in os.walk(os.path.join(REPO, "js")):
        for s in soubory:
            if s.endswith(".js"):
                rel = os.path.relpath(os.path.join(koren, s), REPO).replace(os.sep, "/")
                moduly.append("./" + rel)
    moduly.sort()
    mapa = {"imports": {m: m + "?v=" + build for m in moduly}}
    blok = '<script type="importmap">\n' + json.dumps(mapa, ensure_ascii=False, indent=1) + "\n</script>"
    # modulepreload: prohlížeč stáhne všechny moduly, které main.js (i nepřímo) importuje, najednou,
    # místo aby je objevoval postupně import po importu (několik kol čekání na síť navíc)
    blok += "\n" + "\n".join(
        '<link rel="modulepreload" href="' + m + "?v=" + build + '">' for m in dosazitelne(moduly)
    )

    with open(INDEX, encoding="utf-8") as f:
        h = f.read()
    h = h.replace("@BUILD@", build)
    h = re.sub(r'\n<link rel="modulepreload"[^>]*>', "", h)
    if "<!--IMPORTMAP-->" in h:
        h = h.replace("<!--IMPORTMAP-->", blok)
    else:
        h = re.sub(r'<script type="importmap">.*?</script>', lambda _: blok, h, flags=re.S)
    h = re.sub(r'(href="css/hra\.css\?v=)[^"]*', r"\g<1>" + build, h)
    h = re.sub(r'(src="js/main\.js\?v=)[^"]*', r"\g<1>" + build, h)
    h = re.sub(r'(<meta name="build" content=")[^"]*', r"\g<1>" + build, h)
    with open(INDEX, "w", encoding="utf-8") as f:
        f.write(h)
    print("BUILD", build, "modulů", len(moduly))


if __name__ == "__main__":
    main()
