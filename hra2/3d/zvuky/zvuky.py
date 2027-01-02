"""Zvuky Hry 2: zvuky/*.mp3 (hudba.mp3 = smyčka na pozadí)

Spouští se v Blenderu (má knihovny aud a numpy, nic dalšího není potřeba):
  blender --background --factory-startup --python-exit-code 1 --python 3d/zvuky/zvuky.py -- <složka s nahrávkami> [--bez-hudby] [--jen uskok,klik]

Nahrávky (ElevenLabs): bic, lano, ohen, vlna_ohne, skok, zraneni, prohra, hudba – tady se jen oříznou, srovnají
hlasitost a u hudby se udělá neslyšný spoj smyčky. Ostatní zvuky skládá skript (syntéza a úpravy těch samých nahrávek).
Když přibude nahrávka se jménem některého skládaného zvuku (třeba rev.mp3), vezme se místo něj. Ze společné nahrávky
(krok.mp3 pro krok1–3, stejně zasah, skret_smrt, skret_rev) se udělají tři verze s jinou výškou.
Zásah bičem (zasah1–5, hraje nejčastěji) a kritický se skládají z nahrávek slehnuti1–3 a rana1–3: krátké, teplé, bez řinčení.
hudba_moria je klidná smyčka do Morie. Zatím skládané (nahrávka chybí): posledni_vlna, klik, okoli, tlukot.
enchant_*.mp3 a drop_*.mp3 jsou kopie z Hry 1, ty skript nedělá.
"""
import os
import sys

import aud
import numpy as np

VSTUP = sys.argv[sys.argv.index("--") + 1]
KOREN = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VEN = os.path.join(KOREN, "zvuky")
HUDBA = os.path.join(KOREN, "zvuky", "hudba.mp3")
SR = 44100
rng = np.random.default_rng(3)


# ---------- základ ----------
def nacti(jmeno, stereo=False):
    cesta = os.path.join(VSTUP, jmeno + ".mp3")
    if not os.path.exists(cesta):
        return None
    z = aud.Sound.file(cesta)
    sr, _ = z.specs
    d = np.asarray(z.data(), dtype=np.float64)
    d = d.reshape(len(d), -1)
    if sr != SR:
        n = int(len(d) * SR / sr)
        t = np.arange(n) * sr / SR
        d = np.stack([np.interp(t, np.arange(len(d)), d[:, i]) for i in range(d.shape[1])], 1)
    return d if stereo else d.mean(1)


def uloz(cesta, d, kbit):
    d = np.asarray(d, dtype=np.float32)
    d = d.reshape(len(d), -1)
    z = aud.Sound.buffer(np.ascontiguousarray(d), SR)
    kan = aud.CHANNELS_STEREO if d.shape[1] == 2 else aud.CHANNELS_MONO
    z.write(cesta, SR, kan, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, kbit * 1000)


T = lambda s: np.arange(int(s * SR)) / SR
sum_ = lambda s: rng.standard_normal(int(s * SR))


def pasmo(x, od, do, kruh=False):
    """pásmová propust s měkkými hranami (kruh=True: konec navazuje na začátek)"""
    n = len(x) if kruh else len(x) + 4096
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-6
    h = 1 / np.sqrt(1 + (od / f) ** 6) / np.sqrt(1 + (f / do) ** 6)
    return np.fft.irfft(np.fft.rfft(x, n) * h, n)[: len(x)]


def obalka(n, nabeh, dozniv):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(nabeh, 1e-4)) * np.exp(-np.maximum(0, t - nabeh) / dozniv)


def vrstvy(*v):
    """(zvuk, začátek s, hlasitost) → součet"""
    n = max(int(z * SR) + len(x) for x, z, _ in v)
    o = np.zeros(n)
    for x, z, h in v:
        i = int(z * SR)
        o[i : i + len(x)] += x * h
    return o


norm = lambda x, s=1.0: x / (np.abs(x).max() + 1e-9) * s
drive = lambda x, k: np.tanh(x * k) / np.tanh(k)


def rana(f0, f1, delka, pokles):
    """hluboké dunění s klesající výškou"""
    t = T(delka)
    f = f1 + (f0 - f1) * np.exp(-t / pokles)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * obalka(len(t), 0.002, delka / 4.5)


def vyska(x, od, do=None):
    """změna výšky převzorkováním (do = plynulý sjezd na konci)"""
    do = od if do is None else do
    n = int(len(x) / ((od + do) / 2))
    poz = np.cumsum(np.linspace(od, do, n))
    return np.interp(poz, np.arange(len(x)), x, right=0)


def sin_dozvuk(x, delka=1.6, mira=0.3, tma=2600):
    """dozvuk kamenné síně"""
    t = T(delka)
    ir = pasmo(sum_(delka) * np.exp(-t / (delka / 5)), 120, tma)
    ir[: int(0.012 * SR)] = 0
    n = len(x) + len(ir)
    m = norm(np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n), np.abs(x).max())
    o = m * mira
    o[: len(x)] += x
    return o


def kov(freky, delka, doz):
    t = T(delka)
    return sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t / (doz / (1 + i * 0.35))) / (1 + i * 0.5) for i, f in enumerate(freky))


def zrnka(delka, kolik, od, do, kratke=0.012):
    """praskání ohně / padající kamínky"""
    o = np.zeros(int(delka * SR))
    for _ in range(kolik):
        d = kratke * rng.uniform(0.4, 2.2)
        g = pasmo(sum_(d + 0.01), od, do) * obalka(int((d + 0.01) * SR), 0.0006, d / 3)
        i = rng.integers(0, max(1, len(o) - len(g)))
        o[i : i + len(g)] += norm(g) * rng.uniform(0.15, 1) ** 2
    return o


def svist(delka, od, do, vrchol=0.5):
    """švih vzduchem: šum, jehož pásmo se zvedne a zase klesne"""
    x = sum_(delka)
    n = len(x)
    p = np.arange(n) / n
    k = np.where(p < vrchol, p / vrchol, (1 - p) / (1 - vrchol))
    pasy = np.geomspace(od, do, 7)
    o = np.zeros(n)
    for i in range(6):
        o += pasmo(x, pasy[i], pasy[i + 1]) * np.exp(-((k * 5.5 - i) ** 2) / 1.6)
    return norm(o * k**1.6)


def zest(f, delka, nabeh=0.09, jas=9, vibr=0.004, hrubost=0.0):
    """žesť / válečný roh: harmonické, vyšší naběhnou později a dřív zmizí"""
    t = T(delka)
    konec = np.clip((delka - t) / min(0.5, delka * 0.35), 0, 1) ** 1.5
    nab = 1 - np.exp(-t / nabeh)
    o = np.zeros(len(t))
    for ladeni in (0.996, 1.0, 1.005):
        w = 1 + vibr * np.sin(2 * np.pi * 4.7 * t) * np.minimum(1, t / 0.6) - 0.03 * np.exp(-t / 0.05)
        faze = 2 * np.pi * np.cumsum(f * ladeni * w) / SR
        for h in range(1, 22):
            if f * h > 9000:
                break
            o += np.sin(faze * h + h * ladeni * 9) * nab ** (1 + h * 0.28) * np.exp(-h / jas) * konec ** (1 + h * 0.08)
    if hrubost:
        o *= 1 + hrubost * pasmo(sum_(delka), 20, 70) * 4
    return norm(o)


def sbor(f, delka):
    """temné mužské „ó“"""
    t = T(delka)
    o = np.zeros(len(t))
    for i in range(6):
        w = 1 + 0.006 * np.sin(2 * np.pi * (4.2 + i * 0.3) * t + i) + (i - 2.5) * 0.0025
        faze = 2 * np.pi * np.cumsum(f * w) / SR
        for h in range(1, 26):
            fh = f * h
            zesil = np.exp(-(((fh - 430) / 130) ** 2)) + 0.6 * np.exp(-(((fh - 760) / 130) ** 2)) + 0.12 * np.exp(-(((fh - 2500) / 400) ** 2)) + 0.05
            o += np.sin(faze * h + i * 2 + h) * zesil / h**0.35
    return norm(o * np.minimum(1, t / 0.35) * np.clip((delka - t) / 1.2, 0, 1))


def buben(sila=1.0):
    return norm(vrstvy((rana(140, 46, 1.1, 0.045), 0, 1), (pasmo(sum_(0.12), 200, 1800) * obalka(int(0.12 * SR), 0.001, 0.02), 0, 0.35 * sila)))


def chrapot(x, f=48, mira=0.55):
    """skřetí chraplák: rychlé chvění hlasitosti a zkreslení"""
    t = np.arange(len(x)) / SR
    m = 1 - mira * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.25 * np.sin(t * 19))) / SR)))
    m = np.convolve(m, np.ones(140) / 140, "same")
    return drive(norm(x) * m, 2.6)


# ---------- nahrávky ----------
def orez(x, prah=0.02):
    k = np.where(np.abs(x) > prah * np.abs(x).max())[0]
    return x[max(0, k[0] - 60) :]


def naraz(x, kdy):
    """posune zvuk tak, aby hlavní rána padla do času kdy (s) – stejně jako prásknutí v animaci"""
    e = np.convolve(np.abs(x), np.ones(400) / 400, "same")
    i = int(np.argmax(e)) - 200
    z = i - int(kdy * SR)
    print("  rána v", round(i / SR, 3), "s, cíl", kdy)
    return x[z:] if z >= 0 else np.concatenate([np.zeros(-z), x])


N = {j: nacti(j) for j in ("bic", "lano", "ohen", "vlna_ohne", "skok", "zraneni", "prohra")}
hlas = orez(N["zraneni"])
Z = {}
Z["bic"] = naraz(N["bic"], 0.2)
Z["lano"] = naraz(N["lano"], 0.39)
Z["ohen"] = orez(N["ohen"])
Z["vlna_ohne"] = orez(N["vlna_ohne"])
Z["skok"] = orez(N["skok"])
Z["zraneni"] = hlas
Z["prohra"] = orez(N["prohra"])

# ---------- skládané zvuky ----------
for i, (v, s) in enumerate(((1.0, 0), (0.86, 1), (1.13, 2)), 1):
    drt = pasmo(sum_(0.16), 350 * v, 3200 * v) * obalka(int(0.16 * SR), 0.0008, 0.028)
    plech = kov(np.array([437, 1013, 1571, 2390, 3307]) * v, 0.3, 0.06)
    syk = pasmo(sum_(0.5), 3500, 11000) * obalka(int(0.5 * SR), 0.02, 0.11)
    Z["zasah%d" % i] = drive(norm(vrstvy((rana(210 * v, 52, 0.32, 0.03), 0, 1), (norm(drt), 0, 0.9), (norm(plech), 0.002, 0.28), (norm(syk), 0.02, 0.13))), 2.2)
    grit = pasmo(sum_(0.2), 250, 2200) * obalka(int(0.2 * SR), 0.001, 0.035)
    Z["krok%d" % i] = drive(norm(vrstvy((rana(120 * v, 38, 0.36, 0.028), 0, 1), (norm(grit), 0.004, 0.22), (zrnka(0.3, 7, 900, 5000), 0.02, 0.09))), 1.6)
    # skřeti: démonův hlas výš, chraplavě, se sjezdem dolů
    smrt = chrapot(vyska(hlas, 1.75 * v, 1.05 * v), 44 + 7 * i, 0.6)
    Z["skret_smrt%d" % i] = vrstvy((pasmo(smrt, 170, 6500), 0, 1), (rana(130, 55, 0.25, 0.03), len(smrt) / SR * 0.8, 0.5), (norm(kov(np.array([620, 1430, 2210, 3480]) * v, 0.35, 0.07)), len(smrt) / SR * 0.82, 0.16))
    rev = chrapot(vyska(hlas[: int(0.62 * SR)], 1.45 * v, 1.9 * v), 58 + 6 * i, 0.5)
    Z["skret_rev%d" % i] = pasmo(rev, 200, 7000)

Z["skret_sek"] = vrstvy((svist(0.3, 500, 6000, 0.45), 0, 1), (norm(kov(np.array([1900, 2870, 4310]), 0.35, 0.06)), 0.12, 0.1))
Z["dopad"] = drive(norm(vrstvy((rana(95, 27, 1.1, 0.06), 0, 1), (norm(pasmo(sum_(0.5), 60, 900) * obalka(int(0.5 * SR), 0.001, 0.07)), 0, 0.7), (norm(vyska(Z["vlna_ohne"][: int(0.7 * SR)], 0.8)), 0, 0.3), (zrnka(1.2, 34, 700, 5500, 0.018), 0.08, 0.22))), 1.8)
mav = pasmo(sum_(0.75), 55, 700)
tk = np.arange(len(mav)) / SR
Z["kridla"] = norm(vrstvy((norm(mav * (np.exp(-(((tk - 0.16) / 0.075) ** 2)) + 0.45 * np.exp(-(((tk - 0.45) / 0.11) ** 2)))), 0, 1), (rana(80, 36, 0.4, 0.05), 0.11, 0.55), (svist(0.35, 300, 2600), 0.02, 0.22)))
Z["kriticky"] = drive(norm(vrstvy((Z["zasah2"], 0, 1), (rana(260, 30, 1.0, 0.09), 0, 0.9), (norm(kov(np.array([523, 1187, 1741, 2633, 3919]), 1.1, 0.32)), 0.004, 0.34), (norm(vyska(Z["bic"][int(0.17 * SR) : int(0.7 * SR)], 0.8)), 0, 0.5))), 1.9)
t = T(0.8)
nab = np.sin(2 * np.pi * np.cumsum(70 * 2 ** (t / 0.8 * 1.6)) / SR) * (t / 0.8) ** 2
Z["nabito"] = sin_dozvuk(norm(vrstvy((norm(Z["ohen"][: int(0.8 * SR)][::-1] * (t / 0.8) ** 1.5), 0, 0.8), (nab, 0, 0.5), (buben(), 0.8, 1), (norm(sum(np.sin(2 * np.pi * f * T(1.2)) for f in (146.8, 220, 293.7)) * obalka(int(1.2 * SR), 0.01, 0.35)), 0.8, 0.4), (zrnka(0.9, 22, 1500, 8000), 0.8, 0.2))), 1.0, 0.25)
Z["uskok"] = sin_dozvuk(vrstvy((svist(0.55, 120, 1800, 0.35), 0, 1), (norm(kov(np.array([880, 1320, 1978, 2637]), 0.8, 0.2)), 0.12, 0.3)), 0.9, 0.3, 5000)
t = T(0.6)
nasav = pasmo(sum_(0.6), 300, 2600) * (t / 0.6) ** 2.5
puls = sum(np.sin(2 * np.pi * f * T(1.0)) * a for f, a in ((73.4, 1), (146.8, 0.7), (220, 0.45), (349.2, 0.2))) * obalka(SR, 0.03, 0.26)
Z["leceni"] = sin_dozvuk(vrstvy((norm(nasav), 0, 0.55), (norm(puls), 0.55, 1)), 1.2, 0.35)
roh = drive(vrstvy((zest(73.4, 2.3, 0.16, 7, 0.005, 0.18), 0, 1), (zest(110, 2.1, 0.2, 6, 0.005, 0.12), 0.12, 0.45)), 1.7)
Z["vlna_zacina"] = sin_dozvuk(norm(vrstvy((buben(), 0, 0.95), (roh, 0.06, 0.8), (buben(), 0.62, 0.6), (buben(), 0.86, 0.8))), 2.0, 0.4)
Z["posledni_vlna"] = sin_dozvuk(norm(vrstvy((buben(), 0, 1), (roh, 0.05, 0.7), (vyska(roh, 0.75), 0.9, 0.9), *[(buben(), 0.45 + i * 0.225, 0.55 + 0.09 * i) for i in range(6)])), 2.4, 0.45)
akord = lambda fs, d, j=8: norm(sum(zest(f, d, 0.05, j) for f in fs))
Z["vlna_hotova"] = sin_dozvuk(norm(vrstvy((buben(), 0, 1), (akord((73.4, 110, 146.8, 220), 1.3), 0, 0.75), (norm(kov(np.array([293.7, 589, 884, 1247, 1790]), 2.0, 0.6)), 0.02, 0.28))), 1.8, 0.35)
Z["vyhra"] = sin_dozvuk(norm(vrstvy(
    (buben(), 0, 1), (akord((73.4, 110, 146.8, 174.6), 1.05), 0, 0.7),
    (buben(), 0.9, 0.8), (akord((58.3, 116.5, 146.8, 233.1), 1.05), 0.9, 0.7),
    (buben(), 1.8, 0.8), (akord((65.4, 130.8, 164.8, 261.6), 1.05), 1.8, 0.75),
    (buben(), 2.55, 0.7), (buben(), 2.7, 1),
    (akord((73.4, 110, 146.8, 185, 293.7), 2.6, 10), 2.7, 1), (sbor(146.8, 2.8), 2.7, 0.5), (sbor(185, 2.8), 2.7, 0.35))), 2.4, 0.4)
rev = drive(norm(vrstvy((vyska(hlas, 0.42, 0.34), 0, 1), (vyska(hlas, 0.6, 0.44), 0.05, 0.7), (vyska(Z["ohen"], 0.8), 0.05, 0.5))), 2.0)
Z["rev"] = sin_dozvuk(pasmo(rev, 38, 5200), 2.2, 0.45)
Z["klik"] = vrstvy((norm(kov(np.array([1250, 2110, 3370]), 0.09, 0.014)), 0, 0.6), (rana(240, 110, 0.08, 0.012), 0, 0.7), (zrnka(0.14, 5, 2500, 9000, 0.006), 0.015, 0.22))
Z["tlukot"] = vrstvy((rana(75, 38, 0.32, 0.03), 0, 1), (rana(66, 34, 0.36, 0.03), 0.24, 0.75))
# okolí: oheň na zádech a hukot jeskyně; počítá se v kruhu, takže smyčka nemá spoj
n = 10 * SR
hukot = pasmo(rng.standard_normal(n), 30, 170, True)
vitr = pasmo(rng.standard_normal(n), 180, 520, True) * (0.6 + 0.4 * np.sin(2 * np.pi * np.arange(n) / n * 2))
plam = pasmo(rng.standard_normal(n), 250, 1500, True) * (0.65 + 0.35 * norm(pasmo(rng.standard_normal(n), 1, 6, True)))
Z["okoli"] = norm(norm(hukot, 0.8) + norm(vitr, 0.25) + norm(plam, 0.4) + zrnka(10, 150, 1200, 9000, 0.009) * 0.4)

# ---------- zásah bičem: krátké plesknutí kůže + měkká hluboká rána + tělo kolem 200 Hz (slyšet i na telefonu) ----------
konec = lambda x, s: x[: int(s * SR)] * np.clip((s - np.arange(min(len(x), int(s * SR))) / SR) / (s * 0.6), 0, 1) ** 1.5
nahr = lambda j, prah=0.12: orez(nacti(j), prah)
if nacti("slehnuti1") is not None:
    for i, (a, b, v) in enumerate(((1, 1, 1.0), (2, 2, 0.92), (3, 3, 1.07), (1, 3, 0.86), (3, 1, 1.13)), 1):
        plesk = norm(pasmo(konec(vyska(nahr("slehnuti%d" % a), v * 0.8), 0.13), 450, 3200))
        dunt = norm(pasmo(konec(vyska(nahr("rana%d" % b), v), 0.24), 70, 1100))
        telo = pasmo(sum_(0.14), 160 * v, 620 * v) * obalka(int(0.14 * SR), 0.002, 0.03)
        uhliky = pasmo(sum_(0.2), 2500, 6000) * obalka(int(0.2 * SR), 0.03, 0.05)
        Z["zasah%d" % i] = konec(drive(norm(vrstvy((dunt, 0, 0.8), (rana(260 * v, 95, 0.2, 0.035), 0, 0.55), (norm(telo), 0, 0.9), (plesk, 0.001, 1.0), (norm(uhliky), 0.02, 0.05))), 1.5), 0.26)
    Z["kriticky"] = konec(drive(norm(vrstvy((Z["zasah4"], 0, 1), (rana(230, 42, 0.8, 0.08), 0, 0.9), (norm(pasmo(vyska(nahr("slehnuti2"), 0.6), 300, 3000)), 0, 1.1), (norm(vyska(Z["ohen"][: int(0.6 * SR)], 0.85)) * obalka(len(vyska(Z["ohen"][: int(0.6 * SR)], 0.85)), 0.01, 0.16), 0.02, 0.4))), 1.6), 0.7)
    Z["obmotani"] = vrstvy(*[(svist(0.13, 350 + 150 * i, 2600 + 700 * i), i * 0.07, 0.35 + 0.12 * i) for i in range(3)], (norm(pasmo(nahr("obmotani"), 60, 5000)), 0.2, 1), (norm(konec(vyska(nahr("slehnuti1"), 0.7), 0.12)), 0.2, 0.25))
    Z["cuknuti"] = vrstvy((svist(0.4, 150, 1800, 0.35), 0, 0.8), (rana(150, 48, 0.3, 0.05), 0, 0.7), (norm(pasmo(vyska(nahr("slehnuti3"), 0.55), 250, 2600)), 0.02, 0.6))
    Z["mec_zasah"] = norm(pasmo(nahr("mec_zasah"), 50, 6500))
    Z["portal"] = nahr("portal", 0.03)
    Z["koupe"] = pasmo(vyska(nahr("koupe"), 0.62), 200, 7000)
    Z["leze"] = konec(pasmo(nahr("leze", 0.05), 90, 5000), 0.75)

# ---------- nový bič (prask1–3, prask_tezky) a schopnosti 5–7: švih začne hned, prásknutí padne přesně do zásahu ----------
if nacti("slehnuti_nove1") is not None:
    ohen_ = norm(Z["ohen"][: int(1.2 * SR)])
    for i, (a, v) in enumerate(((1, 0.84), (2, 0.92), (1, 1.0)), 1):
        p = norm(pasmo(orez(vyska(nacti("slehnuti_nove%d" % a), v), 0.12), 260, 9500))
        syk = ohen_[: int(0.4 * SR)] * obalka(int(0.4 * SR), 0.03, 0.10)
        Z["prask%d" % i] = konec(drive(norm(vrstvy((svist(0.27, 200, 3000, 0.62), 0, 0.40), (p, 0.20, 1.0), (rana(210 * v, 70, 0.22, 0.03), 0.20, 0.55), (norm(syk), 0.19, 0.22))), 1.5), 0.62)
    p = norm(pasmo(orez(vyska(nacti("slehnuti_nove2"), 0.7), 0.12), 160, 8500))
    t_ = norm(pasmo(orez(vyska(nacti("bic_tezky"), 0.8), 0.2), 50, 7000))
    Z["prask_tezky"] = konec(drive(norm(vrstvy((svist(0.4, 120, 2600, 0.7), 0, 0.5), (p, 0.30, 1.0), (t_, 0.30, 0.55), (rana(150, 34, 0.7, 0.05), 0.30, 0.95), (norm(ohen_ * obalka(len(ohen_), 0.03, 0.22)), 0.30, 0.35), (zrnka(0.6, 16, 700, 6000, 0.012), 0.36, 0.14))), 1.7), 1.15)
    ot = vrstvy(*[(svist(0.42, 130, 1700 + 160 * i, 0.5), i * 0.27, 0.55 + 0.06 * i) for i in range(9)])
    of = norm(vyska(Z["ohen"], 0.8))[: len(ot)]
    Z["vir"] = drive(norm(vrstvy((norm(ot), 0, 1), (of * np.linspace(0.5, 1, len(of)), 0, 0.6), (norm(pasmo(ot, 40, 220)), 0, 0.5))), 1.4)
    dun = pasmo(sum_(2.0), 28, 190) * obalka(int(2.0 * SR), 0.06, 0.55)
    kam = vrstvy(*[(norm(pasmo(sum_(0.16), 300 + 90 * i, 3600) * obalka(int(0.16 * SR), 0.001, 0.03)), 0.05 + i * 0.075, 0.8 - 0.06 * i) for i in range(8)])
    Z["trhlina"] = drive(norm(vrstvy((rana(120, 26, 1.0, 0.06), 0, 1), (norm(dun), 0, 0.8), (kam, 0, 0.55), (norm(vyska(Z["vlna_ohne"], 0.72)), 0.12, 0.65), (zrnka(1.7, 60, 500, 5000, 0.02), 0.15, 0.3))), 1.7)
    Z["meteor"] = naraz(nacti("meteor"), 0.5)
    # sek mečem (2): těžký svist s ohněm, čepel projede kolem 0,25 s; třetí rána je otočka, svist oběhne dokola
    for i, v in enumerate((0.95, 1.08), 1):
        hor = norm(vyska(ohen_, 0.9))[: int(0.5 * SR)]
        hor = hor * obalka(len(hor), 0.16, 0.14)
        Z["sek%d" % i] = konec(drive(norm(vrstvy((svist(0.46, 110 * v, 1900 * v, 0.54), 0, 1.0), (svist(0.30, 500 * v, 5200 * v, 0.6), 0.09, 0.30), (norm(hor), 0.06, 0.55), (rana(95 * v, 42, 0.3, 0.05), 0.22, 0.35))), 1.5), 0.6)
    hor = norm(vyska(ohen_, 0.72))[: int(1.0 * SR)]
    hor = hor * obalka(len(hor), 0.25, 0.3)
    Z["sek_tezky"] = konec(drive(norm(vrstvy((svist(0.5, 80, 1300, 0.6), 0.08, 1.0), (svist(0.44, 130, 2300, 0.55), 0.3, 1.0), (norm(hor), 0.1, 0.65), (rana(85, 30, 0.6, 0.06), 0.40, 0.6))), 1.6), 1.0)

# ---------- uložit ----------
SMYCKA = {"okoli"}
VERZE = {"1": 1.0, "2": 0.88, "3": 1.13}  # výška tří verzí jedné nahrávky


def nahravka(j):
    """vlastní nahrávka místo skládaného zvuku, nebo None"""
    x = nacti(j)
    if x is not None:
        if j == "skret_sek":
            x = pasmo(x, 300, 12000)  # v nahrávce je silné hučení
        if j == "vlna_hotova":
            x = x - 0.75 * pasmo(x, 20, 200)  # skoro samé basy, na telefonu by nebyla slyšet
        if j == "uskok":  # nahrávka pomalu sílí a duní: pozpátku začne hned a doznívá, bez dunění je slyšet i na telefonu
            x = pasmo(x, 220, 12000)[::-1].copy()
            m = int(0.05 * SR)
            x[:m] *= np.linspace(0, 1, m) ** 2
            return sin_dozvuk(x, 0.7, 0.2, 5000)
        return orez(x)
    x = nacti(j[:-1]) if j[-1] in VERZE else None
    return None if x is None else vyska(orez(x), VERZE[j[-1]])


def sila(x):
    """hlasitost nejhlasitější desetiny vteřiny"""
    return float(np.sqrt(np.convolve(x**2, np.ones(4410) / 4410, "same").max()))


def srovnej(x, vzor):
    """nahrávku zhutní, ať zní stejně hlasitě jako skládaný zvuk, na který je vyladěná hlasitost ve hře"""
    x, cil = norm(x), sila(norm(vzor)) * 0.95
    k = 1.0
    while sila(norm(drive(x, k))) < cil and k < 6:
        k *= 1.08
    return norm(drive(x, k)) if k > 1 else x


HOTOVE = {"kriticky", "obmotani", "cuknuti", "mec_zasah", "portal", "koupe", "leze", "prask1", "prask2", "prask3", "prask_tezky", "vir", "trhlina", "meteor", "sek1", "sek2", "sek_tezky", *["zasah%d" % i for i in range(1, 6)]}  # už složené z nahrávek
SILA = {"okoli": 0.6, "klik": 0.6, "skret_sek": 0.7}
os.makedirs(VEN, exist_ok=True)
JEN = sys.argv[sys.argv.index("--jen") + 1].split(",") if "--jen" in sys.argv else sorted(Z)
for j in [j for j in JEN if j != "hudba_moria"]:
    vlastni = None if j in N or j in HOTOVE else nahravka(j)
    x = norm(Z[j] if vlastni is None else srovnej(vlastni, Z[j]), 0.92 * SILA.get(j, 1))
    if j not in SMYCKA:
        k = np.where(np.abs(x) > 0.004)[0][-1]
        x = x[: k + 1]
        m = min(len(x) // 4, int(0.05 * SR))
        x[-m:] *= np.linspace(1, 0, m)
    uloz(os.path.join(VEN, j + ".mp3"), x, 96)
    prvni = np.where(np.abs(x) > 0.1)[0][0] / SR
    print("%-14s %5.2f s  hlasitost %.3f  začne za %3d ms  %3d kB" % (j, len(x) / SR, np.sqrt((x**2).mean()), prvni * 1000, os.path.getsize(os.path.join(VEN, j + ".mp3")) // 1024))

# hudba: najde stejné místo na začátku a na konci skladby (rytmus i harmonie ve 24 pásmech) a prolne je
h = None if "--bez-hudby" in sys.argv or "--jen" in sys.argv else nacti("hudba", True)
if h is not None:
    k = np.where(np.abs(h).max(1) > 0.02)[0]
    h = h[k[0] : k[-1] + 1]
    kus, okn = 441, 2048  # snímek po 10 ms
    mono = h.mean(1)
    m = (len(mono) - okn) // kus
    sp = np.abs(np.fft.rfft(np.stack([mono[i * kus : i * kus + okn] for i in range(m)]) * np.hanning(okn), axis=1))
    hr = np.unique(np.geomspace(2, 600, 25).astype(int))
    pas = np.log(1e-3 + np.stack([sp[:, a:b].mean(1) for a, b in zip(hr[:-1], hr[1:])], 1))
    tok = np.maximum(0, np.diff(pas, axis=0))
    tok = (tok - tok.mean(0)) / tok.std(0)
    ton = (pas[1:] - pas.mean(0)) / pas.std(0)
    r = tok.mean(1)
    ac = [float((r[:-l] * r[l:]).mean()) for l in range(30, 90)]
    print("hudba: doba po", (30 + int(np.argmax(ac))) * 10, "ms,", round(len(h) / SR, 2), "s")
    okno = 600
    nejv = {True: (-9, 0, 0), False: (-9, 0, 0)}
    for a in range(0, 2000, 10):
        A1, A2 = tok[a : a + okno], ton[a : a + okno]
        for b in range(max(a + 5500, 0), len(tok) - okno, 2):
            s = float((A1 * tok[b : b + okno]).mean()) + 0.7 * float((A2 * ton[b : b + okno]).mean())
            takt = abs((b - a + 100) % 200 - 100) <= 3  # celé takty (4 doby po 0,5 s)
            nejv[takt] = max(nejv[takt], (s, a, b))
    print("hudba: celé takty", nejv[True], "jinak", nejv[False])
    s, a, b = nejv[True]
    b = max(range(b - 3, b + 4), key=lambda i: float((tok[a : a + okno] * tok[i : i + okno]).mean()) if i + okno <= len(tok) else -9)
    print("hudba: shoda", round(s, 3), "od", a / 100, "do", b / 100, "smyčka", (b - a) / 100)
    # spoj dát na nejsilnější úder v okně, začátek smyčky tak zní přirozeně
    u = int(np.argmax((r[a : a + 400] + r[b : b + 400])))
    a, b = (a + u - 2) * kus, (b + u - 2) * kus
    v = mono[a : a + SR]
    b += max(range(-kus, kus, 2), key=lambda q: float(np.dot(v, mono[b + q : b + q + SR])))
    P = int(0.12 * SR)
    smy = h[a:b].copy()
    w = np.linspace(0, 1, P)[:, None]
    smy[:P] = h[a : a + P] * np.sqrt(w) + h[b : b + P] * np.sqrt(1 - w)
    uloz(HUDBA, norm(smy, 0.9), 128)
    e = [round(float(np.sqrt((smy[int(i * SR * 5) : int((i + 1) * SR * 5)] ** 2).mean())), 3) for i in range(int(len(smy) / SR / 5))]
    print("hudba", round(len(smy) / SR, 2), "s", os.path.getsize(HUDBA) // 1024, "kB; hlasitost po 5 s", e)

# klidná hudba do Morie nemá rytmus: konec se jen dlouze prolne do začátku
h = None if "--bez-hudby" in sys.argv or ("--jen" in sys.argv and "hudba_moria" not in JEN) else nacti("hudba_moria", True)
if h is not None:
    k = np.where(np.abs(h).max(1) > 0.02)[0]
    h = h[k[0] : k[-1] + 1 - int(1.5 * SR)]  # bez posledního doznění
    P = 5 * SR
    w = np.linspace(0, 1, P)[:, None]
    smy = h[:-P].copy()
    smy[:P] = h[:P] * np.sqrt(w) + h[-P:] * np.sqrt(1 - w)
    uloz(os.path.join(VEN, "hudba_moria.mp3"), norm(smy, 0.8), 96)
    print("hudba_moria", round(len(smy) / SR, 1), "s; hlasitost po 5 s", [round(float(np.sqrt((smy[i * 5 * SR : (i + 1) * 5 * SR] ** 2).mean())), 3) for i in range(len(smy) // SR // 5)])
