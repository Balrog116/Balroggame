"""Deterministické herní scénáře. Každý scénář vrací seznam otisků stavu.

Scénáře používají jen adaptér T (viz harness.py) a skutečné stisky kláves,
takže běží stejně na staré i nové verzi kódu.
"""
from harness import maska_khazad, prehrat

MORIA_KORENY = ["state", "wave", "kills", "score", "lives", "balrog", "enemies", "bolts", "fires", "flame"]
KHAZAD_KORENY = ["EX"]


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


VSECHNY = {"moria": moria, "khazad": khazad, "khazad_vez": khazad_vez}
