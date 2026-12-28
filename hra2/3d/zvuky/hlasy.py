"""Hlasy postav: jedna nahrávka (ElevenLabs) = víc vět za sebou, časy jsou v hlasy_data.py. Skript ji rozdělí a každé větě dá barvu postavy.
  blender --background --factory-startup --python-exit-code 1 --python 3d/zvuky/hlasy.py -- [jen]
Nahrávky: 3d/zvuky/nahravky/hlasy/<hlas>.mp3 (jen na počítači), výsledek zvuky/hlasy/<věta>.mp3, texty v js/hlasky.js.
"""
import os
import sys

import aud
import numpy as np

KOREN = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR = 44100
rng = np.random.default_rng(5)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hlasy_data import HLASY  # noqa: E402


def nacti(cesta):
    z = aud.Sound.file(cesta)
    sr, _ = z.specs
    d = np.asarray(z.data(), dtype=np.float64)
    d = d.reshape(len(d), -1).mean(1)
    n = int(len(d) * SR / sr)
    return np.interp(np.arange(n) * sr / SR, np.arange(len(d)), d) if sr != SR else d


def uloz(cesta, d, kbit=64):
    z = aud.Sound.buffer(np.ascontiguousarray(d.astype(np.float32).reshape(-1, 1)), SR)
    z.write(cesta, SR, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, kbit * 1000)


def obalka(d, okno=0.02):
    n = int(SR * okno)
    k = len(d) // n
    return np.sqrt((d[: k * n].reshape(k, n) ** 2).mean(1)), n


def orez(q):
    e, n = obalka(q)
    j = np.nonzero(e > e.max() * 0.04)[0]
    q = q[max(0, (j[0] - 2) * n) : (j[-1] + 6) * n].copy()
    k = int(SR * 0.012)
    q[:k] *= np.linspace(0, 1, k)
    q[-k:] *= np.linspace(1, 0, k)
    return q


def zmen(d, v):
    """nižší hlas i trochu pomalejší (jako větší hrudník)"""
    return np.interp(np.arange(int(len(d) / v)) * v, np.arange(len(d)), d)


def pasmo(x, od, do):
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (od / f) ** 4) / np.sqrt(1 + (f / do) ** 4), len(x))


def barva(d, vyska, dozvuk, vrceni, dvojnik):
    x = zmen(d, vyska)
    if dvojnik:  # stejný hlas o oktávu níž, o chvilku později
        y = zmen(d, vyska * 0.62)
        y = np.interp(np.linspace(0, len(y) - 1, len(x)), np.arange(len(y)), y) if len(y) > len(x) * 3 else y[: len(x)] if len(y) >= len(x) else np.pad(y, (0, len(x) - len(y)))
        x = x + dvojnik * 0.7 * y
    if vrceni:
        t = np.arange(len(x)) / SR
        am = 0.5 + 0.5 * np.sin(2 * np.pi * 38 * t + 3 * np.sin(2 * np.pi * 3.1 * t))
        e = np.sqrt(np.maximum(0, pasmo(x * x, 0.01, 14)))
        x = x * (1 - 0.45 * vrceni * am) + vrceni * 0.9 * pasmo(rng.standard_normal(len(x)), 40, 210) * e * 2.2
        x = np.tanh(x * (2 + 2 * vrceni)) / 2
        x = x + 0.7 * vrceni * pasmo(x, 45, 190)
    if dozvuk:
        n = int(SR * (0.5 + 1.3 * dozvuk))
        h = pasmo(rng.standard_normal(n) * np.exp(-np.arange(n) / SR * (6.5 - 3.5 * dozvuk)), 120, 3200)
        h /= np.sqrt((h ** 2).sum())
        m = len(x) + n
        mok = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)
        x = np.pad(x, (0, n)) + mok * 0.55 * dozvuk
        k = int(SR * 0.4)
        x[-k:] *= np.linspace(1, 0, k)
    e, _ = obalka(x)
    cil = 0.17 / np.sqrt((e[e > e.max() * 0.15] ** 2).mean())
    return np.tanh(x * cil * 1.1) / 1.1


jen = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
for hlas, vety in HLASY.items():
    zdroj = os.path.join(KOREN, "3d", "zvuky", "nahravky", "hlasy", hlas + ".mp3")
    if (jen and hlas not in jen) or not os.path.exists(zdroj):
        continue
    d = nacti(zdroj)
    for veta, od, do, c in vety:
        k = orez(d[int(od * SR) : int(do * SR)])
        uloz(os.path.join(KOREN, "zvuky", "hlasy", veta + ".mp3"), barva(k, *c))
        print(f"{hlas}: {veta} {len(k) / SR:.1f} s")
