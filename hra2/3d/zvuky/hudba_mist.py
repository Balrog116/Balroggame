"""Hudba a ruchy každého místa: zvuky/hudba/<místo>.mp3 (smyčka asi 45 s) a zvuky/okoli/<druh>.mp3 (vítr, les, voda, láva…).
  blender --background --factory-startup --python-exit-code 1 --python 3d/zvuky/hudba_mist.py -- 3d/zvuky/nahravky [místa…]

Podklad = nahrávka (ElevenLabs) posunutá do jiné výšky a rychlosti; přes ni hrají nástroje složené tady: každé místo má vlastní motiv,
bicí a zvláštní nástroj (tabulka MISTA). Tóny motivu se přitáhnou k harmonii, která zrovna zní v podkladu, takže spolu ladí.
"""
import os
import sys

# společné nástroje ze zvuky.py (jen definice, nic nevyrábí)
_zdroj = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "zvuky.py"), encoding="utf-8").read()
exec(compile(_zdroj[: _zdroj.index("# ---------- nahrávky")], "zvuky.py", "exec"))  # noqa: S102
CHCI = sys.argv[sys.argv.index("--") + 2 :]


# ---------- nástroje ----------
def fletna(f, d):
    t = T(d)
    v = 1 + 0.006 * np.sin(2 * np.pi * 5.1 * t) * np.minimum(1, t / 0.5)
    p = 2 * np.pi * np.cumsum(f * v) / SR
    x = np.sin(p) + 0.28 * np.sin(2 * p) + 0.09 * np.sin(3 * p) + 0.5 * pasmo(sum_(d), f * 0.9, f * 2.2) * 0.35
    return norm(x * np.minimum(1, t / 0.09) * np.clip((d - t) / 0.25, 0, 1))


def harfa(f, d=1.8):
    t = T(d)
    return norm(sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (1.6 + h * 1.1)) / h**1.2 for h in range(1, 9)) * np.minimum(1, t / 0.004))


def pizz(f, d=0.5):
    t = T(d)
    return norm(sum(np.sin(2 * np.pi * f * h * t + h) * np.exp(-t * (9 + h * 4)) / h for h in range(1, 12)) * np.minimum(1, t / 0.002))


def smycce(f, d, jas=2200):
    t = T(d)
    x = np.zeros(len(t))
    for i, l in enumerate((0.994, 0.998, 1.003, 1.007)):
        p = (np.cumsum(np.full(len(t), f * l)) / SR + i * 0.27) % 1
        x += 2 * p - 1
    return norm(pasmo(x, f * 0.7, jas) * np.minimum(1, t / 0.05) * np.clip((d - t) / 0.12, 0, 1))


def varhany(f, d):
    t = T(d)
    x = sum(a * np.sin(2 * np.pi * f * h * t * (1 + 0.0007 * i)) for i, (h, a) in enumerate(((0.5, 0.7), (1, 1), (2, 0.6), (3, 0.3), (4, 0.35), (6, 0.15), (8, 0.18))))
    return norm(x * np.minimum(1, t / 0.08) * np.clip((d - t) / 0.3, 0, 1))


def zvon(f, d=4.0):
    return norm(kov([f, f * 2.0, f * 2.41, f * 3.01, f * 4.17, f * 5.43], d, d / 3.2))


def kovadlina(f=1.0):
    return norm(kov([1870 * f, 2790 * f, 4120 * f, 5630 * f], 0.9, 0.22) + 0.6 * norm(pasmo(sum_(0.9), 2500, 9000)) * obalka(int(0.9 * SR), 0.0005, 0.012))


def drevo(f=1.0):
    t = T(0.35)
    return norm((np.sin(2 * np.pi * 210 * f * t) + 0.6 * np.sin(2 * np.pi * 523 * f * t)) * np.exp(-t * 26))


def mumlani(f, d):
    """hluboký trpasličí brum"""
    return norm(pasmo(sbor(f, d), 50, 700))


def chrest():
    return norm(pasmo(sum_(0.12), 3500, 11000) * obalka(int(0.12 * SR), 0.004, 0.03))


TON = {"roh": lambda f, d: zest(f, d, 0.09, 7), "sbor": sbor, "fletna": fletna, "harfa": lambda f, d: harfa(f, max(1.4, d)), "pizz": lambda f, d: pizz(f),
       "smycce": smycce, "varhany": varhany, "zvon": lambda f, d: zvon(f), "mumlani": mumlani}
UDER = {"B": lambda: buben(1.0), "b": lambda: buben(0.4) * 0.55, "K": lambda: kovadlina(), "k": lambda: kovadlina(1.22) * 0.5, "D": lambda: drevo(), "d": lambda: drevo(1.35) * 0.6, "c": chrest}

# ---------- místa ----------
# podklad (nahrávka, posun v půltónech, hlasitost), druhý podklad bez rytmu, bicí po osminách (dva takty), motiv [(doba, délka, půltóny od D)] na 4 takty,
# nástroj motivu, druhý nástroj ve druhé půlce, základní tón
M4 = 146.83  # d
MISTA = {
    "most": dict(od=0, p=("hudba", -2, 0.8), p2=("h_duchove", -5, 0.25), bici="B..b..B.B..bB.b.", motiv=[(0, 3, 0), (3, 1, 3), (4, 3, 2), (8, 2, 0), (10, 2, -4), (12, 4, -5)], nastroj="roh", druhy="mumlani", f=M4),
    "pad": dict(p=("h_pochod", 3, 0.85), p2=None, bici="B.bbB.bbB.bbBbbb", motiv=[(i, 1, 12 - i) for i in range(16)], nastroj="smycce", druhy="sbor", f=M4 * 2, vitr=0.5),
    "jezero": dict(p=("h_duchove", -5, 0.9), p2=("h_elfove", -7, 0.3), bici="b...............", motiv=[(0, 4, 0), (5, 3, 1), (8, 4, -2), (13, 3, -5)], nastroj="fletna", druhy="zvon", f=M4 * 2),
    "schody": dict(od=11, p=("hudba", -4, 0.75), p2=("h_elfove", -4, 0.3), bici="B...b...B...b.b.", motiv=[(i * 0.5, 0.5, (0, 3, 7, 12)[i % 4] + (i // 8) * 2) for i in range(32)], nastroj="smycce", druhy="roh", f=M4),
    "angmar": dict(p=("h_duchove", 0, 0.8), p2=("h_pochod", -7, 0.35), bici="B.......B...b...", motiv=[(0, 4, 12), (4, 4, 11), (8, 4, 8), (12, 4, 7)], nastroj="zvon", druhy="sbor", f=M4 * 2, vitr=0.35),
    "roklinka": dict(p=("h_elfove", 0, 0.9), p2=None, bici="b...c...b..c..c.", motiv=[(0, 1.5, 7), (1.5, .5, 8), (2, 2, 10), (4, 3, 12), (8, 1, 10), (9, 1, 7), (10, 2, 5), (12, 4, 3)], nastroj="fletna", druhy="harfa", f=M4 * 2, arp=True),
    "zelezny_pas": dict(p=("h_pochod", 0, 0.85), p2=None, bici="K.kK.kK.K.kKBkKk", motiv=[(0, 1, 0), (1, 1, 0), (2, 2, 1), (4, 1, 0), (5, 1, 0), (6, 2, -2), (8, 1, 0), (9, 1, 3), (10, 2, 1), (12, 4, -5)], nastroj="roh", druhy="mumlani", f=M4 / 2),
    "orthank": dict(p=("h_pochod", -4, 0.6), p2=("h_kral", -4, 0.3), bici="B.......B.....K.", motiv=[(0, 2, 0), (2, 2, 6), (4, 2, 7), (6, 2, 3), (8, 3, 1), (11, 1, 0), (12, 4, -1)], nastroj="varhany", druhy="sbor", f=M4),
    "fangorn": dict(p=("h_elfove", -5, 0.85), p2=("h_duchove", -8, 0.25), bici="D...d.D...d.D.d.", motiv=[(0, 4, 0), (4, 3, -2), (7, 1, 0), (8, 4, 3), (12, 4, -5)], nastroj="roh", druhy="fletna", f=M4),
    "temny_hvozd": dict(p=("h_duchove", 3, 0.65), p2=("h_elfove", 3, 0.5), bici="b.....b.b.......", motiv=[(0, 2, 7), (2, 2, 8), (4, 4, 11), (8, 2, 12), (10, 2, 8), (12, 4, 7)], nastroj="sbor", druhy="zvon", f=M4 * 2),
    "erebor": dict(p=("h_kral", -3, 0.8), p2=None, bici="B..K..k.B..K.kk.", motiv=[(0, 2, 0), (2, 1, 3), (3, 1, 5), (4, 4, 7), (8, 2, 5), (10, 1, 3), (11, 1, 2), (12, 4, 0)], nastroj="mumlani", druhy="roh", f=M4),
    "cirith_ungol": dict(p=("h_duchove", 5, 0.8), p2=("h_pochod", 5, 0.22), bici="b..d.d..b.d..d.d", motiv=[(i * 0.5, 0.5, (0, 1, 6, 1, 0, 8, 7, 1)[i % 8] + (0, 0, 1, -1)[i // 8]) for i in range(32)], nastroj="pizz", druhy="smycce", f=M4 * 2),
    "minas_morgul": dict(p=("h_duchove", -2, 0.75), p2=("h_kral", -2, 0.35), bici="B.....b.B.......", motiv=[(0, 3, 0), (3, 1, 1), (4, 4, 6), (8, 3, 5), (11, 1, 1), (12, 4, 0)], nastroj="sbor", druhy="zvon", f=M4),
    "minas_morgul_vez": dict(p=("h_pochod", 1, 0.7), p2=("h_duchove", 1, 0.5), bici="B...B.b.B...BbBb", motiv=[(0, 2, 12), (2, 2, 11), (4, 4, 6), (8, 2, 7), (10, 2, 6), (12, 4, 1)], nastroj="zvon", druhy="sbor", f=M4 * 2),
    "minas_tirith": dict(p=("h_kral", 0, 0.9), p2=None, bici="B..bB.b.B..bBbbb", motiv=[(0, 1.5, 0), (1.5, .5, 0), (2, 2, 7), (4, 3, 5), (7, 1, 3), (8, 1.5, 5), (9.5, .5, 7), (10, 2, 8), (12, 4, 7)], nastroj="roh", druhy="sbor", f=M4 * 2),
    "mordor": dict(p=("h_pochod", -2, 0.9), p2=("h_duchove", -2, 0.3), bici="B.BbB.b.B.BbBbBb", motiv=[(0, 3, 0), (3, 1, 1), (4, 3, 0), (7, 1, -1), (8, 4, -4), (12, 4, -5)], nastroj="mumlani", druhy="roh", f=M4 / 2),
    "hora_osudu": dict(od=22, p=("hudba", -5, 0.8), p2=("h_elfove", -5, 0.35), bici="B..BB..bB..BB.bb", motiv=[(0, 4, 0), (4, 2, 3), (6, 2, 2), (8, 4, 7), (12, 2, 6), (14, 2, 1)], nastroj="sbor", druhy="varhany", f=M4, rachot=0.5),
    "barad_dur": dict(p=("h_pochod", -5, 0.8), p2=("h_duchove", -5, 0.45), bici="B...B...B.B.BKBK", motiv=[(0, 2, 0), (2, 2, 1), (4, 4, 0), (8, 2, 6), (10, 2, 5), (12, 4, 1)], nastroj="varhany", druhy="sbor", f=M4 / 2, rachot=0.3),
}
DOBA = {"hudba": (110, 130), "h_pochod": (92, 108), "h_kral": (83, 97), "h_elfove": (74, 86), "h_duchove": (56, 64)}
_nahr = {}


def zdroj(j):
    """nahrávka bez ticha na krajích, doba v s a první doba"""
    if j not in _nahr:
        h = nacti(j, True)
        if h.shape[1] == 1:
            h = np.repeat(h, 2, 1)
        k = np.where(np.abs(h).max(1) > 0.03)[0]
        h = h[k[0] : k[-1] + 1]
        kus = 441
        m = len(h) // kus
        sp = np.abs(np.fft.rfft(h[: m * kus].mean(1).reshape(m, kus) * np.hanning(kus), axis=1))
        r = np.maximum(0, np.diff(np.log(1e-3 + sp), axis=0)).mean(1)
        r -= r.mean()
        nej = (-9, 1, 0)
        for bpm in np.arange(DOBA[j][0], DOBA[j][1], 0.25):
            d = 6000 / bpm  # snímků na dobu
            for f in np.arange(0, d, 1.0):
                i = (f + np.arange(int((len(r) - f) / d)) * d).astype(int)
                nej = max(nej, (float(r[i].mean()), d / 100, f / 100))
        # utišit konec skladby (doznění) – jen kde je hlasitost pod třetinou
        e = np.sqrt((h[: len(h) // SR * SR].reshape(-1, SR, 2) ** 2).mean((1, 2)))
        ok = np.where(e > e.max() * 0.3)[0]
        _nahr[j] = (h[: (ok[-1] + 1) * SR], nej[1], nej[2])
        print("  zdroj", j, "doba", round(60 / nej[1], 1), "BPM, délka", round(len(_nahr[j][0]) / SR, 1), "s")
    return _nahr[j]


def posun(h, pul):
    r = 2 ** (pul / 12)
    n = int(len(h) / r)
    t = np.arange(n) * r
    return np.stack([np.interp(t, np.arange(len(h)), h[:, i]) for i in range(2)], 1)


def smyc(h, n, prol):
    """úsek dlouhý n vzorků, konec se prolne do začátku; když je nahrávka kratší, opakuje se"""
    if len(h) < n + prol:
        zakl = smyc(h, len(h) - prol, prol)
        return np.tile(zakl, (n // len(zakl) + 1, 1))[:n]
    o = h[:n].copy()
    w = np.linspace(0, 1, prol)[:, None]
    o[:prol] = h[:prol] * np.sqrt(w) + h[n : n + prol] * np.sqrt(1 - w)
    return o


def dej(o, x, i, hlas, strana=0.0):
    """přičte zvuk do smyčky, co přeteče, hraje na začátku"""
    x = x * hlas
    n = len(o)
    i = int(i) % n
    for a in range(0, len(x), n):
        q = x[a : a + n]
        idx = (np.arange(len(q)) + i) % n
        o[idx, 0] += q * np.sqrt((1 - strana) / 2) * 1.41
        o[idx, 1] += q * np.sqrt((1 + strana) / 2) * 1.41


def chroma(x):
    s = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    f = np.fft.rfftfreq(len(x), 1 / SR)
    j = (f > 90) & (f < 1300)
    c = np.zeros(12)
    np.add.at(c, np.round(12 * np.log2(f[j] / 293.66)).astype(int) % 12, s[j] ** 2 / f[j])
    return np.sqrt(c / (c.max() + 1e-9))


def slozit(jm, C):
    j, pul, hl = C["p"]
    h, doba, f0 = zdroj(j)
    r = 2 ** (pul / 12)
    od = f0 + C.get("od", 0) * 4 * doba  # z dlouhé nahrávky jen kus, pokaždé jiný
    h = posun(h[int(od * SR) :][: 46 * SR], pul)
    doba /= r
    takty = int((len(h) / SR - 0.3) / (4 * doba) // 2 * 2)
    n1 = int(takty * 4 * doba * SR)
    pod = smyc(h, n1, int(min(0.12, doba / 5) * SR) if j not in ("h_elfove", "h_duchove") else int(max(0.2, len(h) / SR - n1 / SR - 0.05) * SR) if len(h) - n1 < 3 * SR else 3 * SR)
    opak = 2 if n1 / SR < 34 else 1
    n = n1 * opak
    srov = lambda x: x / (np.sqrt((x**2).mean()) + 1e-9) * 0.12
    o = np.tile(srov(pod), (opak, 1)) * hl
    pul_ = n // 2
    if opak == 2:  # poprvé temněji, podruhé naplno
        k = np.clip(np.minimum(np.arange(n) - pul_, n - np.arange(n)) / (2 * SR), 0, 1)[:, None]
        tm = np.stack([pasmo(o[:, i], 20, 1500, True) for i in range(2)], 1)
        o = o * k + (0.45 * o + 0.75 * tm) * (1 - k)
    if C.get("p2"):
        j2, p2, h2 = C["p2"]
        x = posun(zdroj(j2)[0], p2)
        x = np.stack([pasmo(x[:, i], 60, 3500) for i in range(2)], 1)
        o += smyc(srov(x), n, 3 * SR) * h2
    mono = o.mean(1)
    # motiv
    nas = np.zeros((n, 2))
    zakl = C["f"] * r
    while zakl < 62:
        zakl *= 2
    D = doba * SR
    for kolo in range(int(n / (16 * D))):
        druhy = kolo % 2 == 1 or kolo >= n / (16 * D) * 0.6
        nast = C["druhy"] if druhy else C["nastroj"]
        for t0, d, p in C["motiv"]:
            if druhy and d < 1 and nast not in ("pizz", "harfa", "smycce"):
                if t0 % 2:
                    continue
                d = 2
            i = (kolo * 16 + t0) * D
            a = int(i) % n
            us = mono[a : a + int(max(d, 1) * D)]
            c = chroma(us) if len(us) > 4000 else np.ones(12)
            # nejbližší tón, který v podkladu opravdu zní
            q = max(range(p - 2, p + 3), key=lambda s: c[int(round(s + pul)) % 12] - 0.16 * abs(s - p))
            x = TON[nast](zakl * 2 ** (q / 12) * (2 if nast in ("zvon", "harfa") and zakl < 200 else 1), max(0.3, d * doba * 1.05))
            dej(nas, x, i, {"pizz": 0.16, "zvon": 0.10, "harfa": 0.13, "smycce": 0.075, "varhany": 0.10, "sbor": 0.14, "mumlani": 0.2, "fletna": 0.12, "roh": 0.13}[nast], (-0.3, 0.35)[int(t0) % 2])
        if C.get("arp"):
            for i in range(32):
                a = int((kolo * 16 + i / 2) * D) % n
                c = chroma(mono[a : a + int(D)]) if a + int(D) <= n else np.ones(12)
                tony = np.sort(np.argsort(c)[-3:])
                s = tony[i % 3] + 12 * (i // 3 % 2)
                dej(nas, harfa(293.66 * 2 ** (s / 12), 1.4), a, 0.05 * (1 + (i % 4 == 0)), 0.5 * np.sin(i))
    # bicí po osminách, dva takty dokola; každý čtvrtý dvojtakt hustší
    bici = np.zeros((n, 2))
    zv = {z: UDER[z]() for z in set(C["bici"]) - {"."}}
    for i in range(int(n / (D / 2))):
        z = C["bici"][i % 16]
        if i // 16 % 4 == 3 and i % 16 >= 12 and z == ".":
            z = next((q for q in C["bici"] if q in "bdkc"), ".")
            if z not in zv:
                continue
        if z != ".":
            dej(bici, zv[z] * rng.uniform(0.85, 1), i * D / 2, {"B": 0.30, "b": 0.26, "K": 0.10, "k": 0.09, "D": 0.2, "d": 0.18, "c": 0.05}[z], {"K": 0.4, "k": -0.4, "d": 0.3, "c": 0.5}.get(z, 0))
    # společná síň: dozvuk dokola
    ir = pasmo(sum_(2.6) * np.exp(-T(2.6) * 2.1), 120, 3000)
    ir /= np.sqrt((ir**2).sum())
    for x, m in ((nas, 0.8), (bici, 0.35)):
        for k in range(2):
            y = np.zeros(n)
            y[: len(ir)] = np.roll(ir, k * 97)
            x[:, k] += m * np.fft.irfft(np.fft.rfft(x[:, k]) * np.fft.rfft(y), n)
    o += nas + bici
    if C.get("vitr") or C.get("rachot"):
        x = sum_(n / SR + 0.1)[:n]
        t = np.arange(n) / n * 2 * np.pi
        if C.get("vitr"):
            o += (norm(pasmo(x, 300, 1100, True)) * (0.5 + 0.5 * np.sin(5 * t) * np.sin(3 * t + 1)) * C["vitr"] * 0.16)[:, None]
        if C.get("rachot"):
            o += (norm(pasmo(x, 25, 90, True)) * (0.6 + 0.4 * np.sin(7 * t)) * C["rachot"] * 0.4)[:, None]
    o = np.tanh(o / np.sqrt((o**2).mean()) * 0.17 * 1.25) / 1.25
    o = norm(o, 0.9)
    ven = os.path.join(VEN, "hudba", jm + ".mp3")
    uloz(ven, o, 96)
    e = np.sqrt((o[: n // (5 * SR) * 5 * SR].reshape(-1, 5 * SR, 2) ** 2).mean((1, 2)))
    skok = float(np.abs(o[0] - o[-1]).max())
    print("%-17s %5.1f s  %3d BPM  %3d taktů  %4d kB  hlasitost %.2f–%.2f  spoj %.2f" % (jm, n / SR, 60 / doba, takty * opak, os.path.getsize(ven) // 1024, e.min(), e.max(), skok))


# ---------- ruchy kolem ----------
def ruch(jm):
    s = 14.0
    n = int(s * SR)
    t = np.arange(n) / SR
    w = 2 * np.pi * t / s
    o = np.zeros((n, 2))
    sum1 = lambda a, b: norm(pasmo(sum_(s)[:n], a, b, True))
    vlna = lambda a, b, f: 0.55 + 0.45 * np.sin(a * w + f) * np.sin(b * w + f * 2)
    if jm == "vitr":
        for k in range(2):
            o[:, k] = sum1(180, 700) * vlna(2, 3, k) + 0.5 * sum1(800, 1500) * vlna(3, 5, 1 + k) ** 2
    elif jm == "les":
        for k in range(2):
            o[:, k] = 0.35 * sum1(1200, 5000) * vlna(2, 3, k) + 0.25 * sum1(150, 500)
        for i, z in enumerate((2.1, 6.4, 7.0, 11.8)):  # sova
            d = 0.5 if i in (1, 3) else 0.9
            dej(o, fletna((392, 370, 349, 392)[i], d), z * SR, 0.10, (-0.7, 0.6, 0.6, -0.2)[i])
        for i in range(5):  # vrzání dřeva
            q = T(0.7)
            x = np.sin(2 * np.pi * np.cumsum(90 + 40 * np.sin(q * 4 + i)) / SR * (1 + 0.2 * np.sin(q * 230))) * np.sin(np.pi * q / 0.7) ** 2
            dej(o, norm(pasmo(np.sign(x) * np.abs(x) ** 3, 150, 1800)), rng.uniform(0, s) * SR, 0.09, rng.uniform(-0.8, 0.8))
    elif jm == "voda":
        for k in range(2):
            o[:, k] = 0.3 * sum1(80, 400) * vlna(2, 3, k) + 0.1 * sum1(900, 2600)
        for i in range(22):  # kapky v jeskyni
            q = T(0.12)
            f = rng.uniform(700, 1900)
            dej(o, sin_dozvuk(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.2 * q / 0.12)) / SR) * np.exp(-q * 38), 2.0, 0.7), rng.uniform(0, s) * SR, rng.uniform(0.06, 0.22), rng.uniform(-0.9, 0.9))
    elif jm == "lava":
        for k in range(2):
            o[:, k] = 0.8 * sum1(25, 110) * vlna(3, 4, k) + 0.12 * sum1(300, 900)
        dej(o, zrnka(s, 260, 900, 6000), 0, 0.25, -0.3)
        for i in range(26):  # bubliny
            q = T(0.25)
            dej(o, np.sin(2 * np.pi * np.cumsum(rng.uniform(60, 130) * (1 + q * 5)) / SR) * np.exp(-q * 18), rng.uniform(0, s) * SR, rng.uniform(0.1, 0.35), rng.uniform(-0.8, 0.8))
    elif jm == "duchove":
        for k in range(2):
            o[:, k] = 0.3 * sum1(70, 220) * vlna(1, 2, k)
            for f, a, b in ((620, 3, 5), (1150, 4, 7), (2500, 5, 8)):  # šepot
                o[:, k] += 0.3 * sum1(f * 0.85, f * 1.15) * np.maximum(0, np.sin(a * w + k + f) * np.sin(b * w + k)) ** 1.5
        for z in (3.0, 9.5):
            dej(o, sin_dozvuk(vyska(zest(330, 2.2, 0.5, 4), 1.0, 0.8), 2, 0.8), z * SR, 0.07, 0.5 if z < 5 else -0.6)
    elif jm == "valka":
        for k in range(2):
            o[:, k] = 0.3 * sum1(150, 600) * vlna(2, 3, k)
        for i in range(14):
            dej(o, pasmo(buben(), 30, 300), i * SR, 0.22 if i % 2 == 0 else 0.12, -0.5)
        for i, z in enumerate((4.0, 10.6)):
            dej(o, pasmo(sin_dozvuk(zest((147, 196)[i], 2.0, 0.2, 5), 2, 0.8), 100, 900), z * SR, 0.14, 0.6)
        for i in range(30):
            dej(o, pasmo(kovadlina(rng.uniform(0.7, 1.4)), 800, 3500), rng.uniform(0, s) * SR, 0.03, rng.uniform(-0.9, 0.9))
    elif jm == "dilny":
        for k in range(2):
            o[:, k] = 0.5 * sum1(35, 140) * vlna(3, 4, k) + 0.12 * sum1(400, 1200)
        for i in range(28):
            if i % 4 != 3:
                dej(o, sin_dozvuk(kovadlina(0.8 + 0.15 * (i % 3)), 1.2, 0.5), i * 0.5 * SR, 0.10 if i % 2 == 0 else 0.05, (-0.6, 0.5, 0.1)[i % 3])
        dej(o, zrnka(s, 120, 900, 5000), 0, 0.15, 0.4)
    ven = os.path.join(VEN, "okoli", jm + ".mp3")
    uloz(ven, norm(o, 0.8), 64)
    print("okolí %-8s %3d kB" % (jm, os.path.getsize(ven) // 1024))


for d in ("hudba", "okoli"):
    os.makedirs(os.path.join(VEN, d), exist_ok=True)
for jm in ("vitr", "les", "voda", "lava", "duchove", "valka", "dilny"):
    if not CHCI or jm in CHCI:
        ruch(jm)
for jm, C in MISTA.items():
    if not CHCI or jm in CHCI:
        slozit(jm, C)
