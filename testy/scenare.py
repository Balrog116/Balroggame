"""Deterministické herní scénáře. Každý scénář vrací seznam otisků stavu.

Scénáře používají jen adaptér T (viz harness.py) a skutečné stisky kláves,
takže běží stejně na staré i nové verzi kódu.
"""
import os

from harness import maska_khazad, prehrat as _prehrat

# BEZ_OBRAZU=1: porovnává se jen stav hry, ne vykreslený obraz (např. po změně kvality obrázků)
BEZ_OBRAZU = os.environ.get('BEZ_OBRAZU') == '1'


def prehrat(hra, osa, celkem, kazdych, koreny):
    return _prehrat(hra, osa, celkem, kazdych, [k for k in koreny if not (BEZ_OBRAZU and k == '#obraz')])

MORIA_KORENY = ["#obraz", "state", "wave", "kills", "score", "lives", "balrog", "enemies", "bolts", "fires", "flame"]
KHAZAD_KORENY = ["#obraz", "EX"]


def moria(hra, snimku=2400):
    hra.js("()=>{T.startGame(false);T.startWave(1)}")
    hra.krok(40)
    hra.js("()=>{T.skipVideo();window.__seed(7)}")
    assert hra.js("()=>T.state") == "play", hra.js("()=>T.state")
    osa = [
        (0, "down", "ArrowRight"), (40, "down", "Space"), (90, "up", "ArrowRight"),
        (90, "down", "ArrowUp"), (160, "up", "ArrowUp"), (200, "up", "Space"),
        (220, "down", "ArrowLeft"), (230, "down", "ShiftLeft"), (240, "up", "ShiftLeft"),
        (300, "up", "ArrowLeft"), (320, "down", "Space"), (700, "up", "Space"),
        (720, "down", "ArrowDown"), (800, "up", "ArrowDown"), (820, "down", "Space"),
        (1400, "up", "Space"), (1420, "down", "ArrowRight"), (1500, "up", "ArrowRight"),
        (1520, "down", "Space"), (2300, "up", "Space"),
    ]
    return prehrat(hra, osa, snimku, 300, MORIA_KORENY)


def khazad(hra, snimku=3000):
    hra.js("""(M)=>{T.exMaskSet(M);T.exFlowReset();T.acct={nick:'T',vylepseni:{}};T.state='title';T.exOpen();window.__seed(11)}""",
           maska_khazad())
    osa = [
        (250, "down", "KeyD"), (330, "up", "KeyD"), (340, "down", "Space"), (520, "up", "Space"),
        (540, "down", "KeyW"), (600, "up", "KeyW"), (620, "down", "Space"), (900, "up", "Space"),
        (920, "down", "KeyA"), (1000, "up", "KeyA"), (1010, "down", "Space"), (1400, "up", "Space"),
        (1420, "down", "KeyS"), (1480, "up", "KeyS"), (1500, "down", "Space"), (2000, "up", "Space"),
        (2010, "down", "KeyD"), (2100, "up", "KeyD"), (2120, "down", "Space"), (2900, "up", "Space"),
    ]
    return prehrat(hra, osa, snimku, 300, KHAZAD_KORENY)


def khazad_vez(hra, snimku=700):
    """Teleport z věže, dopad s tlakovou vlnou, střelci, ložiska."""
    hra.js("""(M)=>{T.exMaskSet(M);T.exFlowReset();T.acct={nick:'T',vylepseni:{}};T.state='title';T.exOpen();
      const EX=T.EX;EX.zi=0;EX.wst='run';EX.wave=3;EX.left=60;window.__seed(5);
      EX.x=T.EXTWZ[0]*T.EXW/T.IMW;EX.y=T.EXTWZ[1]*T.EXW/T.IMW;if(!T.exWalk(EX.x,EX.y)){const n=T.exNearest(EX.x,EX.y);EX.x=n[0];EX.y=n[1]}}""",
           maska_khazad())
    osa = [
        (30, "down", "KeyT"), (34, "up", "KeyT"), (120, "down", "Digit2"), (124, "up", "Digit2"),
        (200, "down", "Space"), (420, "up", "Space"),
    ]
    return prehrat(hra, osa, snimku, 100, KHAZAD_KORENY)


UI_KORENY = ["#obraz", "state", "setOpen", "setMode", "setSel", "shopOpen", "ssel", "helpOpen", "helpPage",
             "mapOpen", "skinOpen", "msel", "menuSub", "invOpen", "invSel", "lvlOpen", "lvlSel", "paused", "psel"]


def ui(hra):
    """Projde menu: podmenu Hra, levely, mapa světa, obchod, inventář, nápověda, nastavení, více hráčů, editor, pauza."""
    hra.js("()=>{T.acct={nick:'T',tokeny:0,vylepseni:{}};window.__seed(3)}")
    vysl = []

    def stisk(k, n=12):
        hra.klavesa(k, True)
        hra.krok(2)
        hra.klavesa(k, False)
        hra.krok(n)

    def bod(nazev):
        hra.pg.wait_for_timeout(700)  # dočíst obrázky, které se načítají až při otevření obrazovky
        hra.krok(1)
        hra.pg.wait_for_timeout(300)
        hra.krok(1)
        vysl.append((nazev, hra.otisk([k for k in UI_KORENY if not (BEZ_OBRAZU and k == '#obraz')])))

    hra.krok(30)
    bod("titul")
    # hlavní menu: Hra, Více hráčů, Příběh, Nápověda, Nastavení; podmenu Hra: Levely, Mapa, Stíny Středozemě,
    # Obchod, Inventář, Žebříčky, Zpět
    stisk("Enter"); bod("podmenu hra")
    stisk("Enter"); bod("levely"); stisk("ArrowDown"); bod("levely dolu"); stisk("Escape")
    stisk("ArrowDown"); stisk("Enter", 30); bod("mapa sveta"); stisk("ArrowRight"); bod("mapa vpravo"); stisk("Escape", 20); bod("zpet")
    stisk("ArrowDown"); stisk("ArrowDown"); stisk("Enter"); bod("obchod"); stisk("ArrowDown"); stisk("ArrowDown"); bod("obchod dolu"); stisk("Escape")
    stisk("ArrowDown"); stisk("Enter"); bod("inventar"); stisk("ArrowRight"); stisk("KeyE"); bod("inventar vzhled"); stisk("Escape")
    stisk("Escape"); bod("hlavni menu")
    stisk("ArrowDown"); stisk("ArrowDown"); stisk("ArrowDown"); stisk("Enter"); bod("napoveda"); stisk("ArrowRight"); bod("napoveda 2"); stisk("ArrowRight"); bod("napoveda 3"); stisk("Escape")
    stisk("ArrowDown"); stisk("Enter"); bod("nastaveni"); stisk("ArrowDown"); stisk("ArrowRight"); bod("nastaveni zmena"); stisk("Escape")
    stisk("ArrowUp"); stisk("ArrowUp"); stisk("ArrowUp")
    stisk("Enter"); bod("vice hracu"); stisk("ArrowDown"); bod("vice hracu dolu"); stisk("Escape")
    # editor mapy (profil TEST) a pauza v Khazad-dûm
    hra.js("(M)=>{T.exMaskSet(M);T.exFlowReset();T.acct={nick:'test',tokeny:0,vylepseni:{}};T.state='title';T.exOpen()}", maska_khazad())
    hra.krok(240); bod("khazad uvod")
    stisk("KeyG", 20); bod("editor"); stisk("Tab"); bod("editor mod 2"); stisk("Tab"); bod("editor mod 3"); stisk("Escape", 20); bod("editor zavren")
    stisk("Escape", 20); bod("pauza khazad"); stisk("ArrowDown"); bod("pauza dolu"); stisk("Escape", 20)
    return vysl


def coop_moria(hra, snimku=1500):
    """Lokální kooperace dvou hráčů na klávesnici v Morii."""
    hra.js("()=>{T.acct={nick:'T',tokeny:0,vylepseni:{}};T.locOpen();T.LOC.map='m';T.locStart()}")
    hra.krok(40)
    hra.js("()=>{T.skipVideo();window.__seed(21)}")
    osa = [
        (0, "down", "KeyD"), (0, "down", "ArrowLeft"), (30, "down", "Space"), (30, "down", "Enter"),
        (90, "up", "KeyD"), (90, "up", "ArrowLeft"), (100, "down", "KeyW"), (100, "down", "ArrowDown"),
        (160, "up", "KeyW"), (160, "up", "ArrowDown"), (400, "up", "Space"), (400, "up", "Enter"),
        (420, "down", "KeyA"), (420, "down", "ArrowRight"), (480, "up", "KeyA"), (480, "up", "ArrowRight"),
        (500, "down", "Space"), (500, "down", "Enter"), (1300, "up", "Space"), (1300, "up", "Enter"),
    ]
    return prehrat(hra, osa, snimku, 300, ["#obraz", "state", "coop", "NP", "PL", "enemies", "balrog", "score", "wave"])


def coop_khazad(hra, snimku=1800):
    """Lokální kooperace dvou hráčů na klávesnici v Khazad-dûmu."""
    hra.js("(M)=>{T.exMaskSet(M);T.exFlowReset();T.acct={nick:'T',tokeny:0,vylepseni:{}};T.locOpen();T.LOC.map='k';T.locStart();window.__seed(23)}",
           maska_khazad())
    osa = [
        (250, "down", "KeyD"), (250, "down", "ArrowLeft"), (320, "up", "KeyD"), (320, "up", "ArrowLeft"),
        (330, "down", "Space"), (330, "down", "Enter"), (700, "up", "Space"), (700, "up", "Enter"),
        (720, "down", "KeyS"), (720, "down", "ArrowUp"), (780, "up", "KeyS"), (780, "up", "ArrowUp"),
        (800, "down", "Space"), (800, "down", "Enter"), (1700, "up", "Space"), (1700, "up", "Enter"),
    ]
    return prehrat(hra, osa, snimku, 300, ["#obraz", "EX", "coop", "NP"])


VSECHNY = {"ui": ui, "coop_moria": coop_moria, "coop_khazad": coop_khazad, "moria": moria, "khazad": khazad, "khazad_vez": khazad_vez}
