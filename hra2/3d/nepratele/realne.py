"""Hra 2 – realistické postavy: stejná stavebnice jako v lide.py a zver.py, ale každý díl dostane malovanou látku, kov, kůži nebo srst.

Postavy v lide.py / zver.py volají Clovek a Model; postavy.py jim místo nich podstrčí Realny a RealneZvire. Ty podle barvy, povrchu a části těla
samy vyberou materiál z latky.py a tvář, vlasy, vousy, pláty a zbraně postaví podrobněji. Zlí mají temný styl (STYLY), hrdinové kovaný a zdobený.
"""
from latky import *
from durin import malba, lem_q, cepel as brit_sekery
from lide import KOZE, TMKOZE, ZELEZO, OCELB, ZLATO, STRIBRO, PLET, OCI, DREVO, KRUH, MANDLE, KROUZKY

B0 = (0.5, 0.5, 0.5)
ZLATA = (0.60, 0.36, 0.09)

# ozdoba lemů, zlacení, barva zlacení, zašlost kovu (otluk, rez, drsnost), kolikrát zesvětlit kov, svit run
STYLY = {
    'clovek': dict(lem=None, zl=0.0, zlato=ZLATA, otluk=1.0, rez=0.35, drs=0.34, jas=1.15, temny=False, svit=(0.45, 0.85, 1.0)),
    'trpaslik': dict(lem='hranoly', lem2='pletenec', zl=0.9, zlato=ZLATA, otluk=1.1, rez=0.35, drs=0.33, jas=1.5, temny=False, svit=(0.45, 0.85, 1.0)),
    'elf': dict(lem='uponky', lem2='uponky', zl=1.0, zlato=(0.66, 0.43, 0.13), otluk=0.4, rez=0.06, drs=0.25, jas=1.1, temny=False, svit=(0.55, 0.80, 1.0)),
    'gondor': dict(lem='hvezdy', lem2='hvezdy', zl=0.0, zlato=(0.70, 0.71, 0.75), otluk=0.8, rez=0.15, drs=0.28, jas=1.3, temny=False, svit=(0.6, 0.8, 1.0)),
    'harad': dict(lem='zuby', lem2='zuby', zl=0.9, zlato=(0.52, 0.27, 0.06), otluk=1.1, rez=0.30, drs=0.36, jas=1.0, temny=False, svit=(1, 0.4, 0.1)),
    'ork': dict(lem=None, zl=0.0, zlato=ZLATA, otluk=2.2, rez=0.95, drs=0.46, jas=1.05, temny=False, svit=(1, 0.3, 0.05)),
    'uruk': dict(lem=None, zl=0.0, zlato=ZLATA, otluk=1.8, rez=0.60, drs=0.40, jas=0.95, temny=False, svit=(1, 0.3, 0.05)),
    'temny': dict(lem='zuby', lem2='zuby', zl=0.0, zlato=(0.30, 0.31, 0.35), otluk=1.0, rez=0.2, drs=0.38, jas=1.0, temny=True, svit=(0.35, 0.90, 0.75)),
    'sauron': dict(lem='svit', lem2='zuby', zl=0.0, zlato=(0.30, 0.25, 0.22), otluk=1.0, rez=0.2, drs=0.36, jas=1.0, temny=True, svit=(1.0, 0.30, 0.04)),
}
STYL = {}  # jméno postavy → styl, plní postavy.py
TEXTURA = {}  # jméno postavy → velikost textury
seda = lambda b: max(b) - min(b) < 0.10 + 0.25 * max(b)


class Auto(Platno):
    """Výběr materiálu podle barvy, povrchu (telo.py) a průhlednosti a."""
    vych = None  # druh povrchu, když se nepozná

    def __init__(s, jmeno, *a, **k):
        s.styl = STYLY[STYL.get(jmeno, 'clovek')]
        k.setdefault('tex', TEXTURA.get(jmeno, 1024))
        s.MM, s.pevny, s.druh_, s.vzor, s.plet, s.r_drat = {}, None, None, None, [], 0.0068 if k['tex'] > 1024 else 0.0105
        super().__init__(jmeno, *a, **k)

    # ---- materiály ----
    def jako(s, co=None):
        """Další díly budou z tohohle materiálu (Mat nebo druh); bez parametru zase podle barvy."""
        s.pevny, s.druh_ = (None, co) if isinstance(co, str) else (co, None)
        return s

    def _pamet(s, klic, fn):
        if klic not in s.MM:
            s.MM[klic] = fn()
        return s.MM[klic]

    def kov(s, b, vzor=None, drs=None, cisty=False, hust=1.0, hl_=0.0016):
        """Kov ve stylu postavy; vzor viz pas_v."""
        S = s.styl
        b = tuple(b) if b and not callable(b) else (0.2, 0.2, 0.21)

        def udelej():
            c = tuple(min(0.75, x * (1 if cisty else S['jas'])) for x in b)
            if S['temny'] and not cisty:
                return malba(tuple(x * 0.85 for x in c), tuple(x * 3.4 + 0.035 for x in c), tuple(x * 0.14 for x in c), vzor, kv=0.75, drs=S['drs'], svit=S['svit'], zl=S['zlato'], hust=hust)
            zluty = b[0] > 1.6 * b[2]
            return kov_(c, vzor, S['otluk'] * (0.5 if cisty or zluty else 1), drs or S['drs'], rez=S['rez'] * (0.35 if cisty or zluty else 1), zlato=S['zlato'], svit=S['svit'], hust=hust, hl_=hl_)
        return s._pamet(('kov', tuple(round(x, 3) for x in b), id(vzor) if vzor else 0, cisty, hust), udelej)

    def pasy(s, sour, L):
        """Pásy ozdob ve stylu postavy; druh None = lem stylu."""
        S = s.styl
        V_ = [(t, w, d or S['lem'], S['zl'] if z is None else z) for t, w, d, z in L if d or S['lem']]
        return pas_v(sour, V_) if V_ else None

    def podle_druhu(s, d, barva=None):
        P_ = {'kuze': lambda: kuze_lid(), 'zla': lambda: kuze_zla(), 'slon': slon_, 'srst': lambda: srst_m(s.smer if hasattr(s, 'smer') else (1, 0.30, 0.55)), 'supiny': lambda: supiny_m(), 'chitin': lambda: chitin(1.3, 0.27, lambda P: nhl(0.50, 0.85, np.sin(np.abs(P[:, 0]) * 15 - P[:, 1] * 19 + 1.2 * sum_(P, 9, 3))) * nhl(0.25, 0.55, P[:, 1]) * nhl(1.50, 0.9, P[:, 1]) * nhl(0.42, 0.25, np.abs(P[:, 0])) * nhl(0.95, 1.15, P[:, 2])),
              'kura': lambda: kura_m(kolik=0.26), 'kost': kost_, 'maso': maso_, 'latka': lambda: cloth(s.blato), 'koze': lambda: koze_m(), 'drevo': drevo_m, 'blana': lambda: blana_m(), 'zar': zar_m, 'tma': tma_, 'drat': lambda: drat_m(s.sour_drat, s.r_drat), 'kov': lambda: s.kov(barva)}
        return s._pamet(d, P_[d]) if d != 'kov' else s.kov(barva)

    def sour_drat(s, P, Q):
        return svisle((0, 0), 0.22)(P, Q)

    def vyber(s, barva, a, povrch=None):
        if s.pevny:
            return s.pevny
        if s.druh_:
            return s.podle_druhu(s.druh_, barva)
        a = 0.3 if callable(a) else a
        b = None if callable(barva) or barva is None else barva
        jm = getattr(povrch, 'druh', None)
        if a >= 0.95:
            return s.podle_druhu('zar')
        if a > 0.5:
            return s.podle_druhu('drat') if jm in ('kuze', 'zahyby') and a < 0.8 and not s.styl['temny'] else s.kov(b, s.vzor)
        if b and max(b) < 0.002:
            return s.podle_druhu('tma')
        if s.vych:
            if b and s._z == HLADKY or (b and min(b) > 0.09 and seda(b) and not jm):
                return s.podle_druhu('kost')
            if b and b[0] > 2.6 * b[1] and b[0] > 0.08 and not jm:
                return s.podle_druhu('maso')
            if b and jm in ('zahyby', 'cuchta'):
                return s.podle_druhu('latka')
            if s.vych == 'chitin':
                return s.podle_druhu('chitin')
            return s.podle_druhu({'kuze': s.vych, 'zahyby': 'latka', 'cuchta': 'latka'}.get(jm, jm if jm in ('srst', 'supiny', 'kura') else s.vych))
        if b and any(max(abs(x - y * k) for x, y in zip(b, p)) < 0.004 for p in s.plet for k in (1.0, 0.8, 0.7)):
            return s.podle_druhu('zla' if s.styl in (STYLY['ork'], STYLY['uruk']) else 'kuze')
        if jm in ('zahyby', 'cuchta'):
            return s.podle_druhu('latka')
        if jm == 'srst':
            return s.podle_druhu('srst')
        if jm == 'supiny':
            return s.podle_druhu('koze')
        if jm == 'kuze':
            return s.podle_druhu('koze')
        if s._z == HLADKY:
            return s.podle_druhu('kost')
        if s._z == LATKA:
            return s.podle_druhu('latka')
        if s._z == DREVO or (b and b[2] > 0.008 and 1.45 < b[0] / b[1] < 2.6 and b[1] / b[2] > 1.55 and b[0] > 0.08):
            return s.podle_druhu('drevo')
        if b and b[0] > 1.5 * b[2] and b[0] < 0.12:
            return s.podle_druhu('koze')
        return s.podle_druhu('latka')

    # ---- zásahy do stavby ----
    def pridej(s, P, N, T, cast, barva, a, vaha, spina=None, Q=None):
        if a is not None and Q is None and not s._mam:
            s.mat(s.vyber(barva, a))
        super().pridej(P, N, T, cast, barva, a, vaha, spina, Q)

    _mam = False

    def hmota(s, cast, barva, povrch=hladky, a=0.3, troj=900, voxel=0.010, hladit=6, vaha=1.0, dulky=()):
        M = s.vyber(barva, a, povrch)
        jm = getattr(povrch, 'druh', None)
        if jm in ('kuze', 'kura', 'srst', 'supiny'):  # drobné vrásky jsou už v textuře, do tvaru jen trochu
            p0, k = povrch, {'kuze': 0.35, 'kura': 0.75, 'srst': 0.55, 'supiny': 0.25}[jm]
            povrch = lambda p, n: (p0(p, n)[0] * k, 0)
        h = super().hmota(cast, barva, povrch, a, troj, voxel, hladit, vaha, dulky)
        puv = h.hotovo

        def hotovo():
            s.mat(M)
            s._mam = True
            puv()
            s._mam = False
        h.hotovo = hotovo
        return h

    def plat(s, *a, **k):
        super().plat(*a, **k)

    def chomace(s, od, n, barva, dl=0.07, r=0.010, smer=(0, 1, -0.35), zved=0.35, seed=1, kde=None, a=0.3, rozptyl=0.35):
        """Srst z povrchu jako prameny; hustší než u starých postav."""
        import bisect
        nah, T, sm = random.Random(seed), s.T[od:], V(smer).normalized()
        vaha, c = [], 0.0
        for t in T:
            c += (s.P[t[1]] - s.P[t[0]]).cross(s.P[t[2]] - s.P[t[0]]).length
            vaha.append(c)
        M = s._mat
        s.mat(s._pamet('chlup', lambda: Vlas((0, 0, 0), (0, 0, 0))))
        hot = 0
        for _ in range(n * 6):
            if hot >= n:
                break
            t = T[min(len(T) - 1, bisect.bisect(vaha, nah.random() * c))]
            u, v = nah.random(), nah.random()
            if u + v > 1:
                u, v = 1 - u, 1 - v
            p = s.P[t[0]] * (1 - u - v) + s.P[t[1]] * u + s.P[t[2]] * v
            q = s.N[t[0]].normalized()
            if kde and not kde(p, q):
                continue
            d = sm + V((nah.uniform(-1, 1), nah.uniform(-1, 1), nah.uniform(-1, 1))) * rozptyl
            d = d - q * d.dot(q)
            if d.length < 1e-4:
                continue
            d = d.normalized()
            k = dl * nah.uniform(0.7, 1.4)
            b = barva(p) if callable(barva) else barva
            j = nah.uniform(0.6, 1.5)
            b = tuple(x * j for x in b)
            s.pramen([p - q * r * 0.4, p + d * k * 0.45 + q * k * zved * 0.55, p + d * k * (1 if zved < 0.8 else 0.75) + q * k * zved * (0.60 if zved < 0.8 else 1.15) - V((0, 0, k * 0.12))], [r * 0.9, r, 0.0009], 0.4, s.D[t[0]], s.W[t[0]], q, 3, hot * 1.37, b)
            hot += 1
        s._mat = M


class RealneZvire(Auto, Model):
    vych = 'zla'

    def __init__(s, jmeno, kl, vel=1.0):
        s.vych = VYCHOZI.get(jmeno, 'zla')
        super().__init__(jmeno, kl)


VYCHOZI = {}


class Realny(Auto, Clovek):
    bez_prilby = False  # vlasy i na temeni

    def __init__(s, jmeno, *a, **k):
        super().__init__(jmeno, *a, **k)
        s.lok3 = {n: (s.q(n * 0.205, 0, 1.425), s.lok[n], s.dl[n]) for n in (-1, 1)}
        s.podrobne = s.TEX > 1024

    # ---- souřadnice ----
    def sour_drat(s, P, Q):
        x, t = svisle((0, 0), 0.20)(P, Q)
        return x, t

    def _ruka(s, P):
        """Pro každý bod: (kolem paže, podél, vzdálenost od zápěstí, je předloktí)."""
        S_, T_, Z_, F_ = (np.zeros(len(P), np.float32) for _ in range(4))
        for n in (-1, 1):
            q = (P[:, 0] > 0) == (n > 0)
            if not q.any():
                continue
            ram, lok, dl = s.lok3[n]
            os, op = (dl - lok).normalized(), (lok - ram).normalized()
            st = A(tuple((os + op).normalized()), np.float32)
            p = P[q]
            pr = (p - A(tuple(lok), np.float32)) @ st > 0
            a, b = kolem(ram, lok, 0.070)(p, None), kolem(lok, dl, 0.055)(p, None)
            S_[q], T_[q] = np.where(pr, b[0], a[0]), np.where(pr, b[1], a[1])
            Z_[q], F_[q] = np.where(pr, (p - A(tuple(dl), np.float32)) @ A(tuple(os), np.float32), -1), pr
        return S_, T_, Z_, F_

    # ---- tělo ----
    def trup(s, barva, povrch=None, a=0.3, r=1.0, troj=600, bricho=0.0):
        super().trup(barva, povrch, a, r, troj, bricho)

    def nohy(s, barva, bota=TMKOZE, vys=0.42, r=1.0, bosy=False, troj=520, povrch=None):
        z = vys * s.sz
        M1 = s.podle_druhu('zla') if bosy else s.podle_druhu('koze')
        M2 = s.vyber(barva, 0.28, povrch or zahyby(5, 0.005, 0.1, 0.9))
        s0 = s.pevny, s.druh_
        s.jako(podle(lambda P: P[:, 2] < z, M1, M2))
        super().nohy(barva, bota, vys, r, True, troj, povrch)
        s.pevny, s.druh_ = s0
        if not bosy:  # ohrnutá manžeta a řemeny kolem boty
            M = s._pamet('bota', lambda: koze_m(1.2))
            for n, c in ((-1, 6), (1, 7)):
                w = s.t * r
                o = lambda z_: s.q(n * 0.115, 0.012 if z_ < 0.4 else 0.005, z_)
                _jen(s, M, lambda: s.loft([(o(vys - 0.050), 0.068 * w, 0.072 * w), (o(vys - 0.045), 0.076 * w, 0.080 * w), (o(vys - 0.01), 0.078 * w, 0.083 * w), (o(vys + 0.012), 0.082 * w, 0.087 * w), (o(vys + 0.016), 0.074 * w, 0.078 * w)], mix(bota, KOZE, 0.6), c, 0.25, 16, uhel=60))
                for zz, ra in ((vys * 0.70, 0.066), (vys * 0.45, 0.058)):
                    _jen(s, M, lambda: s.loft([(o(zz - 0.012) + V((0, 0.008, 0)), ra * w, ra * 1.14 * w), (o(zz) + V((0, 0.008, 0)), (ra + 0.005) * w, (ra * 1.14 + 0.005) * w), (o(zz + 0.012) + V((0, 0.008, 0)), ra * w, ra * 1.14 * w)], KOZE, c, 0.25, 14))

    def ruce(s, barva, ruka=PLET, r=1.0, povrch=None, a=0.28, od=0.0, troj=560):
        kuz = s.vyber(ruka, 0.28, kuze()) if ruka in s.plet else s.podle_druhu('koze') if max(ruka) < 0.09 or ruka[0] > 1.5 * ruka[2] and max(ruka) < 0.12 else s.vyber(ruka, KOV)
        if a > 0.5 and not s.styl['temny'] and getattr(povrch, 'druh', '') == 'kuze':
            M = drat_m(lambda P, Q: s._ruka(P)[:2], s.r_drat)
        else:
            M = s.vyber(barva, a, povrch or zahyby(5, 0.004))
        s0 = s.pevny, s.druh_
        s.jako(podle(lambda P: s._ruka(P)[2] > -0.045, kuz, M) if kuz is not M else M)
        super().ruce(barva, ruka, r, povrch, a, od, troj)
        s.pevny, s.druh_ = s0

    def hlava(s, plet=PLET, oci=OCI, zornice=(0.05, 0.10, 0.15), typ='clovek', stari=0.0, sviti=False, troj=0, typ_='uruk', **k):
        s.plet.append(plet)
        if typ == 'ork':
            ork_hlava(s, plet, oci, typ_, troj=troj, **k)
        else:
            oblicej(s, plet, zornice, stari, usi='elf' if typ == 'elf' else 'clovek', troj=troj, **k)

    # ---- vlasy a vousy z pramenů ----
    def _vlas(s, barva, seda_=0.0):
        b = A(barva)
        return s._pamet(('vlas', tuple(barva), seda_), lambda: Vlas(tuple(b * 0.55), tuple(b * 1.75 + 0.012), seda_))

    def _jadro(s, barva):
        b = A(barva)
        M = s._pamet(('jadro', tuple(barva)), lambda: vlas_(tuple(b * 0.30), tuple(b * 0.95), 0.0, 0.7))
        pl = lambda P: np.column_stack([P[:, 0] + P[:, 1] * 0.6, P[:, 2], 0 * P[:, 0]]).astype(np.float32)
        return s._pamet(('jadro2', tuple(barva)), lambda: Mat(lambda P, N, Q: M.vyska(P, N, pl(P)), lambda P, N, Q, *z: M.barva(P, N, pl(P), *z), 0.6))

    def vlasy(s, barva, dolu=1.40, sire=1.0, vpredu=0.0, celo=1.745, troj=700, sila=0.007, seda_=0.0, kudrna=1.0, n=0):
        h, k, nah = s.h, s.hh, random.Random(len(s.P))
        wh = lambda p: 0.25 + 0.75 * hl(h(0, 0, 1.36).z, h(0, 0, 1.60).z, p.z)
        rr = lambda *x: tuple(y * k for y in x)
        s0 = s.pevny, s.druh_
        s.jako(s._jadro(barva))
        t = s.hmota(1, B0, hladky, 0.2, 420, 0.009, 4, wh)
        t.k(h(0, 0.013, 1.722), rr(0.083, 0.090, 0.080)), t.k(h(0, 0.048, 1.650), rr(0.078 * sire, 0.054, 0.085))
        if dolu < 1.50:
            t.k(h(0, 0.066, 1.53), rr(0.082 * sire, 0.036, 0.075))
        t.hotovo()
        s.pevny, s.druh_ = s0
        M = s._vlas(barva, seda_)
        n = n or (150 if s.podrobne else 64)
        sirk = 1.0 if s.podrobne else 1.55
        kr = 6 if s.podrobne else 5
        for i in range(n):  # od spánku přes týl k druhému
            f = pi * (0.36 + 1.28 * (i + nah.random()) / n)
            x, y, vr, fa = sin(f), -cos(f), nah.random(), nah.uniform(0, 6)
            zd = dolu - 0.05 + 0.10 * nah.random() + 0.04 * abs(x)
            z0 = (1.785 if s.bez_prilby else 1.742) - 0.030 * vr
            w = nah.uniform(0.0065, 0.0125) * k * sirk
            B, S = [], []
            for j in range(kr + 1):
                u = j / kr
                z = z0 + (zd - z0) * u
                hor = hl(1.70, 1.80, z)
                kd = kudrna * hl(0.1, 0.6, u)
                rx = (0.092 - 0.050 * hor + (0.024 * u + 0.012 * vr + 0.010 * sin(u * 8 + fa) * kd)) * (1 + (sire - 1) * u)
                ry = 0.098 - 0.045 * hor + 0.020 * u + 0.012 * vr + 0.008 * sin(u * 6 + fa * 2) * kd
                B.append(h(x * rx, 0.012 + max(-0.02 - 0.5 * hor, y) * ry + 0.02 * u - ((0.02 + 0.05 * vpredu) * u if y < 0.1 else 0), z)), S.append(w * (0.7, 1, 1, 0.95, 0.85, 0.6, 0.12)[j if kr == 6 else (0, 1, 2, 3, 5, 6)[j]])
            s.mat(M).pramen(B, S, 0.55, 1, wh, V((x, y, 0.15)), 5 if s.podrobne else 4, i * 2.11 + 0.3)
        if s.bez_prilby:  # temeno: prameny od pěšinky do stran a dozadu
            n2 = n * 2 // 3
            for i in range(n2):
                n_ = -1 if i % 2 else 1
                u0 = (i + nah.random()) / n2
                y0 = -0.076 + 0.150 * u0
                vr, fa = nah.random(), nah.uniform(0, 6)
                o = V((0, 0.006, 1.712))
                B, S = [], []
                w = nah.uniform(0.0075, 0.0130) * k * sirk
                uh = 0.35 * (1 - u0) - 0.30 * u0
                for j in range(6):
                    u = j / 5
                    f = 0.03 + 1.62 * u
                    R = 1.035 + 0.045 * vr + 0.02 * sin(u * 5 + fa)
                    yy = y0 + (0.030 + 0.045 * (1 - u0)) * u * u - uh * 0.03 * u
                    kk = math.sqrt(max(0.05, 1 - (yy / 0.108) ** 2))
                    B.append(h(n_ * sin(f) * 0.084 * R * kk, 0.006 + yy * R, 1.712 + cos(f) * 0.092 * R * kk - (0.05 * hl(0.8, 1, u)))), S.append(w * (0.55, 1, 1, 0.95, 0.8, 0.15)[j])
                s.mat(M).pramen(B, S, 0.42, 1, wh, lambda b, o=h(0, 0.006, 1.712): b - o, 4, i * 1.73 + 91)

    def oboci(s, barva, tl=0.007, seda_=0.0, huste=1.0):
        if not s.podrobne:
            return  # malované v obličeji (obo)
        nah, k = random.Random(5), s.hh
        H = s.HL
        M = s._vlas(barva, seda_)
        n_ = 20 if s.podrobne else 13
        for n in (-1, 1):
            for i in range(n_):
                u = (i + nah.random() * 0.6) / n_
                o = H(n * (0.010 + 0.047 * u), -0.1130 + 0.030 * u ** 2.2, 1.7010 + s.obl * 0.0065 * sin(pi * min(1, u * 1.25)) - 0.006 * u + nah.uniform(-0.002, 0.002))
                d = V((n * (0.75 + 0.4 * u), -0.16 + 0.30 * u, (0.55 if tl > 0.0065 and s.podrobne else 0.30) - 0.75 * u)).normalized()
                L = nah.uniform(0.012, 0.019) * k * (tl / 0.007) * huste
                w = (0.0030 if s.podrobne else 0.0038) * k * min(1.2, tl / 0.006)
                s.mat(M).pramen([o + V((0, 0.004, 0)), o + d * L * 0.5 + V((0, -0.0015, 0)), o + d * L + V((n * 0.002, 0.001, -0.003))], [w, w * 0.95, 0.0005], 0.6, 1, 1.0, V((0, -1, 0.2)), 4 if s.podrobne else 3, i * 3.3)

    def vous(s, barva, dolu=1.30, sire=1.0, troj=700, knir=True, sila=0.007, seda_=0.0, n=0):
        """Krátký vous (dolu nad 1,5) i dlouhý; tři vrstvy pramenů, knír."""
        h, k, H, nah = s.h, s.hh, s.HL, random.Random(9)
        rr = lambda *x: tuple(y * k for y in x)
        wv = lambda p: 0.35 + 0.65 * hl(dolu, 1.60, p.z / s.sz)
        kratky = dolu > 1.48
        M = s._vlas(barva, seda_)
        s0 = s.pevny, s.druh_
        si = min(1.25, sire)
        if not kratky:
            s.jako(s._jadro(barva))
            t = s.hmota(1, B0, hladky, 0.2, 480, 0.009, 4, wv)
            t.obe(h(0.056 * si, -0.030, 1.602), rr(0.016, 0.034, 0.038)), t.k(h(0, -0.074, 1.560), rr(0.052 * si, 0.032, 0.030))
            kon = dolu + 0.07
            for i in range(12):
                u = i / 11
                t.k(h(0, -0.080 - 0.046 * min(1, u * 2.4) + 0.012 * u, 1.560 + (kon - 1.560) * u), rr((0.066 - 0.034 * u) * si, 0.030 * (1 - 0.4 * u), 0.034))
            t.hotovo()
            s.pevny, s.druh_ = s0
        zak = 1.0 if s.podrobne else 0.42
        sirk = 1.0 if s.podrobne else 1.65
        kr = 7 if s.podrobne else 5
        vrstvy = ((58, 1.572, 0.006, 1.00), (40, 1.545, -0.006, 0.92), (50, 1.590, 0.013, 0.74)) if not kratky else ((120, 1.600, -0.002, 1.0), (110, 1.578, -0.005, 1.0))
        for vrst, (kolik, zr, od, dl_) in enumerate(vrstvy):
            kolik = max(10, int(kolik * zak * (0.6 + 0.4 * si) * (n or 1)))
            for i in range(kolik):
                f = (-1 + 2 * (i + nah.random()) / kolik) * 1.42
                x, y = sin(f), cos(f)
                w, fa, B, S = nah.uniform(0.0062, 0.0120) * k * sirk, nah.uniform(0, 6), [], []
                if kratky:
                    w *= 0.55
                    o = h(x * 0.064 * (1 + 0.02 * vrst), -0.016 - y * 0.078, zr - 0.010 * (1 - abs(x)) + 0.050 * abs(x) ** 2 + nah.uniform(-0.014, 0.010))
                    L = (1.585 - dolu) * nah.uniform(0.7, 1.2) * (0.6 + 0.4 * y)
                    B = [o + V((0, 0.006 * y, 0.006)), o + V((x * 0.004, -y * 0.006, -L * 0.45)) * k, o + V((-x * 0.004, -y * 0.004 + 0.004, -L)) * k]
                    s.mat(M).pramen(B, [w * 0.7, w * 0.8, 0.0006], 0.55, 1, wv, V((x, -y - 0.2, 0.1)), 4, 40 + i * 1.71 + vrst * 13)
                    continue
                konec = zr + (dolu - zr) * dl_ * (1 - 0.42 * abs(x) ** 1.6) * nah.uniform(0.86, 1.04)
                o = h(x * 0.070, -0.018 - y * 0.074, zr + 0.055 * abs(x) ** 2)
                for j in range(kr + 1):
                    u = j / kr
                    z = o.z + (h(0, 0, konec).z - o.z) * u
                    sir_ = 1 + 0.35 * sin(pi * min(1, u * 1.3)) * si - 0.55 * u * u
                    p = h((x * 0.070 * sir_ + 0.010 * sin(u * 9 + fa) * u) * (1 + (si - 1) * u), -0.018 - y * 0.076 - (0.050 * min(1, u * 2.2) + od) * (0.35 + 0.65 * y) - 0.006 * sin(u * 6 + fa * 2) * u, 1.5)
                    B.append(V((p.x, p.y, z))), S.append(w * (0.55, 0.95, 1, 1, 0.95, 0.85, 0.6, 0.10)[j if kr == 7 else (0, 1, 3, 5, 6, 7)[j]])
                s.mat(M).pramen(B, S, 0.58, 1, wv, V((x, -y - 0.2, 0.1)), 5 if s.podrobne else 4, 40 + i * 1.71 + vrst * 13)
        if knir:
            n_ = 18 if s.podrobne else 8
            dl_ = 1.0 if not kratky else 0.42
            for n in (-1, 1):
                for i in range(n_):
                    u0 = i / (n_ - 1)
                    B = [H(n * (0.004 + 0.015 * u0), -0.1185 + 0.006 * u0, 1.6225 + 0.003 * u0), H(n * (0.020 + 0.012 * u0), -0.1210 + 0.007 * u0, 1.6130 + 0.004 * u0), H(n * (0.034 + 0.012 * u0), -0.1130 + 0.008 * u0, 1.5960 + 0.006 * u0)]
                    if kratky:
                        w = 0.0042 * k * sirk
                        s.mat(M).pramen(B, [w * 0.55, w, 0.0006], 0.6, 1, wv, V((n * 0.35, -1, 0.35)), 4, 90 + i * 2.3 + n)
                        continue
                    B += [H(n * (0.047 + 0.012 * u0), -0.1150 + 0.004 * u0, 1.5650), H(n * (0.052 + 0.012 * u0), -0.1230, 1.5300 - 0.02 * u0), H(n * (0.047 + 0.012 * u0), -0.1290, 1.488 - 0.03 * nah.random())]
                    w = nah.uniform(0.0040, 0.0064) * k * sirk * 0.85
                    s.mat(M).pramen([b + V((0, nah.uniform(-0.003, 0.003), nah.uniform(-0.004, 0.004))) for b in B], [w * z for z in (0.55, 1, 1.05, 0.95, 0.7, 0.08)], 0.7, 1, wv, V((n * 0.35, -1, 0.35)), 5 if s.podrobne else 4, 90 + i * 2.3 + n)
        s.oboci(barva, seda_=seda_)

    # ---- oděv ----
    def roucho(s, barva, z0=0.03, z1=1.02, r0=0.30, r1=0.155, k=9, sila=0.022, a=0.25, troj=1500, cipy=0.0, ry=0.85, rozhal=0.0, vzor=None):
        s0 = s.pevny, s.druh_
        if a < 0.5 and not s.pevny and not s.druh_:
            lem = s.styl['lem']
            zl = (z0 + 0.055) * s.sz
            if lem and not s.styl['temny'] and s.styl is not STYLY['trpaslik']:
                f = DRUHY_PASU[lem]
                sou = svisle((0, 0), (r0 + r1) / 2 * s.sx)
                v0 = vzor
                vzor = lambda P, Q: np.maximum(f(sou(P, Q)[0], P[:, 2] - zl, 0.050) * (np.abs(P[:, 2] - zl) < 0.027), v0(P, Q) if v0 else 0)
            s.jako(cloth(max(s.blato, 0.0), vzor, tuple(s.styl['zlato']), tk=1.3))
        super().roucho(barva, z0, z1, r0, r1, k, sila * 1.15, a, troj, cipy, ry, rozhal)
        s.pevny, s.druh_ = s0

    def plast(s, barva, dolu=0.10, sirka=0.34, a=0.22, cipy=0.03, rub=None, odstup=0.16, ram=1.46, zada=0.105, znak_=None):
        """Těžký plášť se záhyby; čistý má vyšívaný lem, roztrhaný cípy."""
        nah = random.Random(len(s.jmeno))
        roz = [nah.random() for _ in range(64)]
        sir, dl = 2.2 * sirka * s.sx, (ram - dolu) * s.sz
        lem = s.styl['lem'] if cipy < 0.1 and not s.styl['temny'] else None

        def vz(P, Q):
            u, t = Q[:, 0], Q[:, 1]
            w = 0 * u
            if lem:
                f, w_ = DRUHY_PASU[lem], 0.052
                y = dl - 0.045 - t
                w = np.maximum(w, f(u, y, w_) * (np.abs(y) < w_ / 2))
                kr = np.minimum(u, sir - u) - 0.030
                w = np.maximum(w, nhl(0.0060, 0.0035, np.abs(np.abs(kr) - 0.010)))
            if znak_:
                w = np.maximum(w, znak_((u - sir / 2) / 0.17, (dl * 0.42 - t) / 0.17) * (np.hypot((u - sir / 2) / 0.17, (dl * 0.42 - t) / 0.17) < 1.15))
            return w
        M = s._pamet(('plast', dolu, sirka), lambda: cloth(max(s.blato, 0.22), vz if lem or znak_ else None, tuple(s.styl['zlato']), stare=0.8, tk=1.6))
        nu, nv = (36, 20) if s.podrobne else (26, 13)
        cely = cipy >= 0.1

        zada = max(zada, 0.158) if s.plech else zada
        bok = 0.050 if s.plech > 1 else 0.0

        def fn(u, v):
            f = 2 * u - 1
            dolu_ = dolu + (0.010 * sin(u * 31) if cipy < 0.05 else 0) + (0.9 * cipy * roz[int(u * nu * 0.5) % 60] if cipy >= 0.05 and int(round(u * nu)) % 2 else 0) * hl(0.72, 1.0, v) + (0.35 * cipy * roz[int(u * 7) + 40] * hl(0.5, 1, v) if cely else 0)
            y = zada + bok * hl(0.10, 0.36, v) + (odstup - 0.055) * (0.45 * hl(0.1, 0.5, v) + 0.55 * v) - 0.125 * abs(f) ** 2.4 * (1 - 0.28 * v) + (0.006 + 0.026 * v) * sin((u - 0.5) * 21 + 0.8 * sin(v * 3)) + 0.010 * v * sin(u * 44 + v * 2)
            return s.q(f * (0.200 + (sirka - 0.200) * v ** 0.7), y, ram + (dolu_ - ram) * v - 0.05 * abs(f) ** 2 * (1 - v))
        s.mat(M).plat(fn, nu, nv, 0, sir, dl, 0.005, 1.0, 0, ven=(0, -1.0, 0.8), barva=barva)

    def pelerina(s, barva, dolu=1.16, r=1.0, k=9, sila=0.012, troj=0, povrch=None):
        """Těžká látka přes ramena, od krku volně splývá; zlí ji mají potrhanou."""
        nah = random.Random(11)
        cip = [nah.random() for _ in range(80)] if s.styl['temny'] or s.styl in (STYLY['ork'], STYLY['uruk']) else None
        lem = s.styl['lem'] if not cip else None
        dl, ob = (1.50 - dolu) * s.sz, 2 * pi * 0.24 * s.sx

        def vz(P, Q):
            y = dl - 0.036 - Q[:, 1]
            return DRUHY_PASU[lem](Q[:, 0], y, 0.044) * (np.abs(y) < 0.022)
        nu, nv = (44, 12) if s.podrobne else (30, 9)

        def fn(u, v):
            g = 2 * pi * u + pi / 2  # šev vzadu
            t = min(1, v / 0.42)
            f = sin(t * pi / 2)
            sp = max(0.0, (v - 0.42) / 0.58)
            vl = (0.4 * sila + 0.016 * sp) * hl(0.15, 0.7, v) * (sin(k * g + 1.3 * sin(2 * g)) + 0.4 * sin((2 * k + 1) * g + v * 3))
            z = 1.500 - 0.070 * (1 - cos(t * pi / 2)) - 0.030 * t * abs(cos(g)) * f - (1.420 - dolu) * sp - 0.03 * max(0.0, -sin(g)) * (1 - t)
            if cip and v > 0.99:
                z += (1.45 - dolu) * 0.40 * cip[int(round(u * nu)) % nu]
            return s.q(cos(g) * (0.078 + 0.172 * f + 0.018 * sp + vl) * r, 0.010 + sin(g) * (0.078 + 0.088 * f + 0.022 * sp + vl) * r, z)
        s.mat(cloth(0, vz if lem else None, tuple(s.styl['zlato']), stare=0.8, tk=1.7)).plat(fn, nu, nv, 0, ob, dl, 0.005, 1.0, 0, ven=tuple(s.q(0, 0, 1.15)), barva=barva)

    def kapuce(s, barva, hlub=0.02, troj=0, spicka=0.0, okraj=None, povrch=None):
        """Hluboká kápě s přehnutým okrajem a sklopenou špičkou; uvnitř tma."""
        h, k = s.h, s.hh
        vk = lambda p: hl(h(0, 0, 1.44).z, h(0, 0, 1.58).z, p.z)

        def fn(u, v):
            a = (u - 0.5) * 2 * pi * 0.86
            R = math.sqrt(max(0.0, 1 - v ** 2.6))
            dole = hl(0.50, 1.0, abs(a) / (pi * 0.86))
            w = 0.0045 * sin(v * 15 + 5 * abs(a)) + 0.005 * sin(3 * a + v * 6) * hl(0, 0.3, v)
            return h(sin(a) * (0.116 + w) * R * (1 + 0.10 * dole * v), -0.108 - hlub + (0.245 + hlub + 1.2 * spicka) * v + 0.026 * abs(sin(a)) * (1 - v) - 0.022 * cos(a) * (1 - v) ** 2, 1.668 + cos(a) * (0.138 + w) * R - 0.030 * v * v - (1 - R) * spicka * 0.9)
        nu, nv = (26, 13) if s.podrobne else (20, 10)
        M = cloth(0, stare=0.8, tk=1.7)
        s.mat(M).plat(fn, nu, nv, 1, 0.55, 0.32, 0.005, vk, 0, ven=tuple(h(0, 0.02, 1.66)), barva=barva)
        _jen(s, M, lambda: s.tyc([(fn(i / nu, 0.0), 0.0085 * k) for i in range(nu + 1)], barva, 1, 0.25, 7, vaha=vk))

        def lim(u, v):  # límec pod bradou
            g = 2 * pi * u + pi / 2
            vl = 0.010 * sin(v * 9 + 1.5 * sin(g)) + 0.006 * sin(5 * g + 3 * v)
            return h(cos(g) * (0.088 + 0.066 * v ** 1.4 + vl), 0.012 + sin(g) * (0.094 + 0.044 * v ** 1.4 + vl), 1.615 + 0.065 * max(0.0, sin(g)) * (1 - v) - 0.150 * v - 0.030 * max(0.0, -sin(g)))
        s.mat(M).plat(lim, 22, 7, 1, 0.6, 0.17, 0.005, vk, 3, ven=tuple(h(0, 0.01, 1.53)), barva=barva)
        if hlub >= 0 or okraj:
            _jen(s, s.podle_druhu('tma'), lambda: s.koule(h(0, -0.012, 1.655), (0.090 * k, 0.080 * k, 0.115 * k), (0, 0, 0), 1, 0.0, 14))

    def pas(s, barva=KOZE, z=1.00, r=0.168, spona=OCELB, sirka=0.05, ry=0.80):
        q = s.q
        r = max(r, 0.172)
        kovovy = barva in (ZLATO, ZLATA)
        sou = svisle((0, 0), r * s.sx)
        zz = z * s.sz
        if kovovy:
            M = s.kov(barva, s.pasy(sou, [(zz, sirka * 0.8, None, 0.0)]))
        else:
            cv = lambda P, Q: np.sqrt(clip(1 - (np.hypot(((sou(P, Q)[0] / 0.040) % 1 - 0.5) * 0.040, np.abs(P[:, 2] - zz) - sirka * 0.26) / 0.0062) ** 2, 0, 1))
            M = koze_m(1.0, cvoky=cv)
        w = sirka / 2
        _jen(s, M, lambda: s.loft([(q(0, 0, z - w), r * s.sx, r * ry * s.sx), (q(0, 0, z - w * 0.88), (r + 0.007) * s.sx, (r * ry + 0.007) * s.sx), (q(0, 0, z + w * 0.88), (r + 0.007) * s.sx, (r * ry + 0.007) * s.sx), (q(0, 0, z + w), r * s.sx, r * ry * s.sx)], barva, 0, 0.3, 28, uhel=60))
        if spona:
            o = q(0, -(r * ry + 0.010) * 1.0, z)
            v = max(0.026, sirka * 0.62)
            s.loft([(o + V((0, 0.010, 0)), v * 1.02, v), (o, v * 1.06, v * 1.04), (o - V((0, 0.007, 0)), v * 0.94, v * 0.92), (o - V((0, 0.004, 0)), v * 0.62, v * 0.60)], spona, 0, OCEL, 16, (0, -1, 0), uhel=35)
            s.tyc([(o + V((-v * 0.9, -0.006, 0)), 0.004), (o + V((v * 0.2, -0.010, 0)), 0.0035)], spona, 0, OCEL, 6)

    # ---- zbroj ----
    def kyrys(s, barva=OCELB, a=KOV, povrch=None, r=1.0, troj=900, z0=1.03, vzor=None):
        s.plech = max(s.plech, 1)
        s0 = s.pevny, s.druh_
        kr = svisle((0, 0), 0.20 * s.sx)
        if a > 0.5 and not s.pevny:
            v1 = vzor or s.pasy(kr, [(1.40 * s.sz, 0.036, None, None), ((z0 + 0.072) * s.sz, 0.030, s.styl.get('lem2'), None), ((z0 + 0.110) * s.sz, 0.010, 'nyty', 0.0)] if s.styl['lem'] else [((z0 + 0.085) * s.sz, 0.012, 'nyty', 0.0), (1.395 * s.sz, 0.012, 'nyty', 0.0)])
            s.jako(s.kov(barva, v1, hust=1.15))
        super().kyrys(barva, a, povrch, r, troj, z0)
        s.pevny, s.druh_ = s0

    def ramena(s, barva=OCELB, a=KOV, r=1.0, vrstev=3, trny=0, povrch=None, tb=None):
        tab = ((-0.056, 0.101, 0.112), (-0.050, 0.104, 0.115), (-0.022, 0.099, 0.110), (0.012, 0.084, 0.095), (0.036, 0.056, 0.064), (0.046, 0.022, 0.028))
        for n, c in ((-1, 2), (1, 3)):
            for i in range(vrstev):
                o = s.q(n * (0.222 + 0.017 * i), 0, 1.446 - 0.048 * i)
                f = r * s.sx * (1 - 0.055 * i)
                if a > 0.5:
                    M = s.kov(barva, s.pasy(svisle((o.x, o.y), 0.10 * f), [(o.z - 0.038, 0.026, s.styl['lem2'] if i % 2 and s.styl['lem'] else None, None), (o.z - 0.016, 0.009, 'nyty', 0.0)]))
                else:
                    M = s._pamet('ram_koze', lambda: koze_m(1.2))
                _jen(s, M, lambda: s.loft([(o + V((-n * 0.12 * (z_ + 0.05), 0, z_)), x * f, y * f) for z_, x, y in tab], barva, c, a, 26 if s.podrobne else 18, uhel=60))
            for i in range(trny):
                y = (i - (trny - 1) / 2) * 0.055
                b = s.q(n * 0.262, y, 1.470)
                s.trn(b, b + V((n * 0.085, y * 0.5, 0.105 + 0.035 * (i % 2))) * r, 0.017 * r, tb or barva, c, (n * 0.018, 0, -0.012), 9, a if not tb or max(tb) < 0.2 else 0.3)

    def natepnik(s, barva=OCELB, a=KOV, r=1.0, od=0.12, do=0.80):
        for n, c in ((-1, 8), (1, 9)):
            lok, dl = s.lok[n], s.dl[n]
            os, L, f = (dl - lok).normalized(), (dl - lok).length, s.t * r * 1.03
            if a > 0.5:
                M = s.kov(barva, s.pasy(kolem(lok, dl, 0.066 * f), [((od + 0.07) * L, 0.022, None, None), (0.47 * L, 0.034, s.styl['lem2'] if s.styl['lem'] else None, None), ((do - 0.07) * L, 0.020, None, None)] if s.styl['lem'] else [((od + 0.07) * L, 0.009, 'nyty', 0.0), ((do - 0.07) * L, 0.009, 'nyty', 0.0)]))
            else:
                M = s._pamet('nat_koze', lambda: koze_m(1.2))
            _jen(s, M, lambda: s.loft([(lok.lerp(dl, od + (do - od) * u), z * f, z * f) for u, z in ((0, 0.062), (0.02, 0.071), (0.09, 0.071), (0.50, 0.060), (0.90, 0.049), (0.98, 0.052), (1, 0.045))], barva, c, a, 20 if s.podrobne else 15, os, uhel=55))
            if a > 0.5:  # loketní miska
                for r_, y_ in ((0.047, 0.016), (0.034, 0.032)):
                    _jen(s, s.kov(barva), lambda: s.koule(lok + V((n * (0.010 + 0.2 * y_), y_, 0)), (r_ * f, r_ * 0.62 * f, r_ * 1.05 * f), barva, c, a, 14))

    def holene(s, barva=OCELB, a=KOV, r=1.0):
        q, f = s.q, s.t * r * 1.03
        kr = svisle((0, 0), 0.24)
        M = s.kov(barva, s.pasy(kr, [(0.445 * s.sz, 0.024, None, None), (0.145 * s.sz, 0.020, None, None)] if s.styl['lem'] else [(0.43 * s.sz, 0.010, 'nyty', 0.0)]))
        for n, c in ((-1, 6), (1, 7)):
            _jen(s, M, lambda: s.loft([(q(n * 0.115, y, z), k * f, k * 1.08 * f) for z, y, k in ((0.105, 0.018, 0.050), (0.110, 0.018, 0.058), (0.15, 0.016, 0.055), (0.32, 0.006, 0.073), (0.44, -0.010, 0.073), (0.475, -0.012, 0.078), (0.480, -0.012, 0.070))], barva, c, a, 20 if s.podrobne else 15, uhel=55, tvar=lambda u: 1 + 0.09 * max(0, -sin(u)) ** 8))
            for z, k, y in ((0.505, 1.0, -0.060), (0.525, 0.72, -0.078)):
                _jen(s, s.kov(barva), lambda: s.koule(q(n * 0.115, y * f, z), (0.048 * f * k, 0.036 * f * k, 0.056 * k), barva, c, a, 14))

    plech = 0

    def tasety(s, barva=OCELB, a=KOV, n=8, z=1.0, dl=0.24, r=0.185):
        s.plech = 2
        for i in range(n):
            f = 2 * pi * (i + 0.5) / n
            w = pi / n * 1.12
            d = dl * (1 + 0.12 * sin(i * 2.7))
            sir, D = 2 * w * r * s.sx * 0.95, d * s.sz
            P = lambda u, rr, zz, f=f: s.q(cos(f + u) * rr, sin(f + u) * rr * 0.85, zz)
            if a > 0.5:
                lem = lem_q(sir, D, 0.0075, 'pletenec' if s.styl in (STYLY['trpaslik'], STYLY['elf']) else None) if s.styl['lem'] else lem_q(sir, D, 0.006)
                if not s.styl['zl']:
                    l0 = lem
                    lem = lambda P, Q, kde=False, l0=l0: l0(P, Q, True) if kde else (l0(P, Q)[0], 0 * Q[:, 0], 0 * Q[:, 0])
                M = s._pamet(('taset', n, round(D, 3)), lambda: s.kov(barva, lem))
            else:
                cv = lambda P, Q, sir=sir: np.sqrt(clip(1 - (np.hypot(np.abs(Q[:, 0] - sir / 2) - sir * 0.28, ((Q[:, 1] / 0.045) % 1 - 0.5) * 0.045) / 0.0068) ** 2, 0, 1))
                M = s._pamet(('taset', n), lambda: koze_m(1.2, cvoky=cv))
            s.mat(M).plat(lambda u, v: P((u - 0.5) * 2 * w * (1 - 0.25 * v), r + 0.05 * v + 0.014 * cos((u - 0.5) * pi) + 0.004 * hl(0.9, 1, v), z - d * v), 6, 6, lambda p, f=f: 0 if abs(cos(f)) < 0.3 else (4 if cos(f) < 0 else 5), sir, D, 0.0045, 0.45, i, ven=(0, 0, z * s.sz - 0.1), barva=barva)

    # ---- zbraně ----
    def _jilec(s, p, sm, ko, c, jilec, dl=0.10, hlavice='koule', sir=0.10):
        tv = kolem(p, p + sm, 0.015)
        om = Mat(lambda P, N, Q: 0.0022 * np.abs(np.sin((tv(P, Q)[1] * 260 + tv(P, Q)[0] * 120))) ** 0.6, koze_m().barva)
        _jen(s, s._pamet('omot', lambda: om), lambda: s.tyc([(p - sm * dl, 0.0135), (p - sm * 0.03, 0.0160), (p + sm * 0.07, 0.0140)], KOZE, c, n=12))
        J = s.kov(jilec, cisty=not s.styl['temny'])
        _jen(s, J, lambda: s.loft([(p - sm * (dl + z), r, r) for z, r in ((-0.004, 0.012), (0.002, 0.019), (0.012, 0.024), (0.022, 0.020), (0.030, 0.009), (0.034, 0.002))], jilec, c, OCEL, 14, sm, uhel=50))
        _jen(s, J, lambda: s.tyc([(p + sm * 0.074 - ko * sir * 1.04, 0.004), (p + sm * 0.074 - ko * sir, 0.0115), (p + sm * 0.080 - ko * sir * 0.6, 0.0085), (p + sm * 0.078, 0.0150), (p + sm * 0.080 + ko * sir * 0.6, 0.0085), (p + sm * 0.074 + ko * sir, 0.0115), (p + sm * 0.074 + ko * sir * 1.04, 0.004)], jilec, c, OCEL, 10, uhel=50))

    def cepel(s, o, sm, ko, dl, sir, tl, barva, c, zakriv=0.0, runy_=None, tvar=None, M=None, svit=None):
        """Čepel se žlábkem: tvar(u) = násobek šířky; runy_ = barva žhnoucích run, nebo True pro ryté."""
        tvar = tvar or (lambda u: (1 - 0.22 * u) * (1 if u < 0.84 else math.sqrt(max(0.0, 1 - ((u - 0.84) / 0.16) ** 2))))
        bok = sm.cross(ko).normalized()
        os_ = kolem(o, o + sm, 1.0)
        oa, sa, ka = (A(tuple(x), np.float32) for x in (o, sm, ko))

        def vz(P, Q, kde=False):
            x, y = (P - oa) @ sa, (P - oa) @ ka
            y = y - zakriv * (x / dl) ** 2
            r_ = nhl(1.25, 0.75, runy(x, y, sir * 0.95, 3)) * (np.abs(y) < sir * 0.5) * (x > 0.04) * (x < dl * 0.66)
            if kde:
                return 1.0 * (np.abs(y) < sir * 0.52)
            return -0.9 * r_, 0 * r_, r_ if svit else 0 * r_
        if not M:
            S = s.styl
            if svit:
                S0 = dict(S, svit=svit)
                s.styl, st = S0, S
                M = s.kov(barva, vz, cisty=True, drs=0.20, hust=1.4, hl_=0.0010)
                s.styl = st
            else:
                M = s.kov(barva, vz if runy_ else None, cisty=not (S in (STYLY['ork'], STYLY['uruk']) or S['temny']), hust=1.3, hl_=0.0010)
        nu = 14
        R = ((1.0, 0.0), (0.66, 0.62), (0.40, 1.0), (0.24, 0.62), (0.0, 0.55), (-0.24, 0.62), (-0.40, 1.0), (-0.66, 0.62), (-1.0, 0.0))
        P, T = [], []
        for z in (1, -1):
            for i in range(nu + 1):
                u = i / nu
                w = max(0.0004, sir * tvar(u))
                k = o + sm * dl * u + ko * zakriv * u * u
                tt = tl * (1 - 0.45 * u) * min(1, w / (sir * 0.55))
                P += [k + ko * w * a + bok * z * tt * b for a, b in R]
        n = len(R)
        for z in (0, 1):
            for i in range(nu):
                for j in range(n - 1):
                    x = z * (nu + 1) * n + i * n + j
                    q = [(x, x + 1, x + n + 1), (x, x + n + 1, x + n)]
                    g = (P[x + 1] - P[x]).cross(P[x + n] - P[x])
                    T += q if (g.dot(bok) > 0) == (z == 0) else [(a, d, b) for a, b, d in q]
        _jen(s, M, lambda: s.sit(P, T, c, barva, OCEL, 1.0, 24))

    def mec(s, dl=0.85, sir=0.030, barva=STRIBRO, jilec=ZLATO, n=-1, zakriv=0.0, sviti=None, zar=0.0, runy_=None):
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        s._jilec(p, sm, ko, c, jilec)
        s.cepel(p + sm * 0.082, sm, ko, dl, sir, 0.0065, barva or (0.62, 0.66, 0.72), c, zakriv, runy_, svit=sviti)

    def kopi(s, dl=1.9, barva=OCELB, n=-1, hrot=0.22):
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        _jen(s, s.podle_druhu('drevo'), lambda: s.tyc([(p - sm * dl * 0.35, 0.012), (p, 0.0145), (p + sm * dl * 0.60, 0.0135)], DREVO, c, n=10))
        o = p + sm * dl * 0.60
        s.loft([(o + sm * z, r, r) for z, r in ((-0.10, 0.015), (-0.095, 0.021), (-0.075, 0.018), (-0.02, 0.018), (-0.01, 0.024), (0.0, 0.020), (0.04, 0.012))], ZELEZO, c, KOV, 12, sm, uhel=40)
        s.loft([(p - sm * dl * (0.35 + z), r, r) for z, r in ((-0.03, 0.012), (-0.028, 0.018), (0.0, 0.017), (0.04, 0.002))], ZELEZO, c, KOV, 10, -sm, uhel=40)
        s.cepel(o - sm * 0.005, sm, ko, hrot * 1.15, 0.036, 0.010, barva, c, tvar=lambda u: (0.38 + 0.62 * hl(0.0, 0.26, u)) * (1 - hl(0.30, 1.05, u) ** 0.9))

    def sekera(s, dl=0.75, vel=1.0, dvoj=True, barva=OCELB, n=-1):
        """Sekera s vykrojeným břitem, topůrko ovinuté kůží, kované prsteny."""
        p, sm, ko = s.osa(n)
        c = 8 if n < 0 else 9
        a0, a1 = (-0.32, 0.62) if s.uchop == 'obe' else (-0.14, dl * 0.75)
        _jen(s, s.podle_druhu('drevo'), lambda: s.tyc([(p + sm * a0, 0.016), (p + sm * (a0 + 0.12), 0.018), (p + sm * (a1 - 0.2), 0.017), (p + sm * a1, 0.019)], DREVO, c, n=12))
        for i in range(7):
            u = (-0.10 if s.uchop == 'obe' else -0.06) + 0.024 * i
            s.tyc([(p + sm * u, 0.0185), (p + sm * (u + 0.012), 0.0215), (p + sm * (u + 0.024), 0.0185)], KOZE, c, n=10, uhel=80)
        zl = ZLATO if s.styl['zl'] else ZELEZO
        for u in (a0 + 0.01, a1 - 0.19):
            s.loft([(p + sm * (u + z), w, w) for z, w in ((0, 0.019), (0.003, 0.025), (0.037, 0.025), (0.040, 0.019))], zl, c, OCEL, 14, sm, uhel=40)
        o = p + sm * (a1 - 0.07)
        oa, sa, ka = (A(tuple(x), np.float32) for x in (o, sm, ko))
        B = 0.262 * vel

        def ryt(P, Q, kde=False):
            x, y = (P - oa) @ sa, np.abs((P - oa) @ ka)
            g = B * (1 - 0.20 * (np.abs(x) / (0.17 * vel)) ** 2.2) - y
            a_ = pletenec(y - 0.03, x, 0.044 * vel) * (np.abs(x) < 0.024 * vel) * (y > 0.045) * (g > 0.075)
            l_ = nhl(0.0040, 0.0022, np.abs(g - 0.042 * vel))
            return 1.0 * ((np.abs(x) < 0.026 * vel) & (y < 0.18)) if kde else (np.maximum(a_, l_), 0.95 * np.maximum(a_, l_), 0 * x)
        M = s.kov(barva, ryt if s.styl['zl'] else None, cisty=bool(s.styl['zl']), hust=1.3)
        for z in ((1, -1) if dvoj else (1,)):
            _jen(s, M, lambda: brit_sekery(s, o, sm, ko * z, B, 0.042 * vel, 0.17 * vel, 0.018 * vel, 0.050 * vel, 10 if not s.podrobne else 14, 10 if not s.podrobne else 16, barva, OCEL, c))
        H_ = s.kov(ZELEZO, s.pasy(kolem(p, p + sm, 0.03), [((a1 - 0.07), 0.080, None, None)]) if s.styl['zl'] else None)
        _jen(s, H_, lambda: s.loft([(o + sm * z, w, w) for z, w in ((-0.080, 0.022), (-0.075, 0.034), (-0.050, 0.030), (0.050, 0.030), (0.075, 0.034), (0.080, 0.022))], ZELEZO, c, KOV, 8, sm, uhel=30))
        if not dvoj:  # vzadu bodec
            s.trn(o - ko * 0.02, o - ko * 0.15 * vel, 0.022, barva, c, n=7, a_=OCEL)
        s.trn(o + sm * 0.075, o + sm * 0.19, 0.020, barva, c, n=8, a_=OCEL)

    def hul(s, barva, n=1, dl=1.75, r=0.016):
        s0 = s.pevny, s.druh_
        if max(barva) > 0.05 and max(barva) < 0.3:
            s.jako('drevo')
        v = super().hul(barva, n, dl, r)
        s.pevny, s.druh_ = s0
        return v

    def stit(s, obrys, barva, okraj=None, vypuk=0.05, a=KOV, n=1, vel=1.0, znak_=None, zb=None, polomer=0.20, pas_=None):
        """Štít s okovanou hranou; znak_(X, Z) = vystouplý znak barvy zb, pas_ = ozdobný pruh kolem kraje kulatého štítu."""
        p = s.dl[n] + V((n * 0.03, -0.105, 0.0))
        u, v = V((1, n * 0.16, 0)).normalized(), V((0, 0, 1))
        pa, ua, va = (A(tuple(x), np.float32) for x in (p, u, v))
        zb = zb or s.styl['zlato']
        xy = lambda P: ((P - pa) @ ua, (P - pa) @ va)
        kovovy = a > 0.5
        ZK = kov_(zb, None, 0.6, 0.30, rez=0.2)
        K_ = kov_(tuple(x * 1.2 for x in barva), None, s.styl['otluk'] * 1.3, max(0.34, s.styl['drs']), rez=s.styl['rez']) if kovovy else None
        nyt = lambda x, y: np.sqrt(clip(1 - (np.hypot(((np.arctan2(x, y) * 0.27 * vel / 0.055) % 1 - 0.5) * 0.055, np.hypot(x, y) - 0.262 * vel) / 0.0085) ** 2, 0, 1)) if obrys is KRUH else 0 * x

        def zn(P):
            x, y = xy(P)
            w = znak_(x / polomer, y / polomer) if znak_ else 0 * x
            if pas_:
                r_ = np.hypot(x, y)
                f = DRUHY_PASU[pas_] if pas_ in DRUHY_PASU else hranoly
                w = np.maximum(w, f(np.arctan2(x, y) * 0.20 * vel, r_ - 0.205 * vel, 0.052 * vel) * (np.abs(r_ - 0.205 * vel) < 0.027 * vel))
            return np.maximum(w, nyt(x, y))

        def vy(P, N, Q):
            z = 0.0030 * zn(P)
            if K_:
                return z + K_.vyska(P, N, Q)
            x, y = xy(P)
            return z + 0.0012 * fbm(P, (24, 24, 90) if s.styl['otluk'] < 2 else (90, 24, 24), 3) - 0.0030 * np.exp(-((((x / 0.075) + 0.5) % 1 - 0.5) / 0.035) ** 2) - 0.0025 * np.exp(-(sum_(P, (50, 50, 12), 9) / 0.022) ** 2) * nhl(0, 0.4, sum_(P, 9, 4))

        def ba(P, N, Q, h, e, sp, st):
            w = nhl(0.2, 0.55, zn(P))
            if K_:
                b, d, k_, sv = K_.barva(P, N, Q, h, e, sp, st)
            else:  # malované dřevo
                n_, m = fbm(P, 7, 4, 3), fbm(P, (24, 24, 160), 3, 6)
                b = BV(Q) * (0.85 + 0.55 * n_ + 0.35 * m)[:, None]
                od = nhl(0.35, 0.60, fbm(P, 16, 4, 11) + 0.35 * e)
                b = nmix(b, A((0.085, 0.052, 0.030)) * (1 + 0.6 * m)[:, None], od)
                b = nmix(b, A((0.018, 0.012, 0.009)), 0.7 * np.exp(-(sum_(P, (50, 50, 12), 9) / 0.022) ** 2) * nhl(0, 0.4, sum_(P, 9, 4)))
                d, k_, sv = 0.55 + 0.15 * od, 0 * n_, 0 * n_
            z_ = ZK.barva(P, N, Q, h, e, sp, st)
            return nmix(b, z_[0], w), d + (z_[1] - d) * w, k_ + (z_[2] - k_) * w, sv
        s0 = s.pevny, s.druh_
        s.jako(Mat(vy, ba, 1.2))
        c = 8 if n < 0 else 9
        nn = V((n * 0.16, -1, 0)).normalized()
        s.deska([p + (u * x + v * y) * vel for x, y in obrys], 0.008, barva, c, nn, a, vypuk)
        s.pevny, s.druh_ = s0
        if okraj:  # kovaná obruč po kraji
            B = [(p + (u * x + v * y) * vel * 1.005, 0.0125 * vel) for x, y in obrys]
            s.tyc(B + [B[0]], okraj, c, OCEL, 7, uhel=70)
        return p, u, v, nn, c


def _jen(m, M, fn):
    """Spustí stavbu dílu s pevným materiálem."""
    s0 = m.pevny, m.druh_
    m.jako(M)
    fn()
    m.pevny, m.druh_ = s0


# ================================================================ tváře
def oko_m(m, ST, r, duha=(0.055, 0.105, 0.150), belmo=(0.56, 0.47, 0.40), zar=None, svisla=False):
    """Oči s duhovkou a odleskem; zar = barva, kterou duhovka žhne; svisla = kočičí zornička."""
    S_ = A([tuple(q) for q in ST], np.float32)
    d1, d2 = A(duha), A(duha) * 2.6 + 0.06

    def oko(P, N, Q, hv, e, sp, st):
        i = (P[:, 0] > 0).astype(int)
        D = (P - S_[i]) / r
        q = np.hypot(D[:, 0], D[:, 2] + 0.03)
        f = np.arctan2(D[:, 0], D[:, 2])
        vz = 0.5 + 0.5 * np.sin(f * 37 + 3 * np.sin(f * 11))
        b = nmix(A(belmo), A((0.40, 0.10, 0.07)), nhl(0.50, 1.05, q + 0.2 * sum_(P, 500)))
        b = nmix(b, nmix(d1, d2, vz * nhl(0.46, 0.22, q)), nhl(0.50, 0.47, q))
        b = nmix(b, d1 * 0.12, nhl(0.42, 0.48, q) * nhl(0.54, 0.49, q))
        zo = nhl(0.20, 0.17, q) if not svisla else nhl(0.085, 0.060, np.abs(D[:, 0]) + 0.10 * D[:, 2] ** 2) * nhl(0.44, 0.40, q)
        b = nmix(b, A((0.003, 0.003, 0.003)), zo) * nhl(0.65, -0.1, D[:, 2])[:, None]
        g = np.hypot(D[:, 0] + 0.16, D[:, 2] - 0.18)
        sv = 0 * q
        if zar is not None:
            sv = 1.0 * ((q < 0.47) & (zo < 0.5))
            b = nmix(b, A(zar) * (0.55 + 0.45 * vz * nhl(0.47, 0.2, q))[:, None], sv)
        return nmix(b, A((0.9, 0.9, 0.9)), 0.9 * nhl(0.10, 0.05, g) * (sv < 0.5)), 0 * q + 0.08, 0 * q, sv
    m.mat(Mat(lambda P, N, Q: 0 * P[:, 0], oko, 3.0))
    M0, m._mam = m._mam, True
    for q in ST:
        m.koule(q, r, B0, 1, 0.3, 14 if m.podrobne else 11)
    m._mam = M0


def oblicej(m, plet, duha=(0.055, 0.105, 0.150), stari=0.3, usi='clovek', troj=0, nos=None, fx=None, oblouk=None, cer=0.5, saze=0.45, jizva=None, strniste=0.0, stin_oci=0.6, vousy=None, obo=None):
    """Lidská, trpasličí nebo elfí tvář; stari 0–1 řídí vrásky, váčky a skvrny."""
    h, k = m.h, m.hh
    elf, trp = usi == 'elf', m.styl is STYLY['trpaslik']
    fx = fx or (1.13 if trp else 0.95 if elf else 1.02)
    nos = nos if nos is not None else (1.0 if trp else 0.25 if elf else 0.5)
    oblouk = oblouk if oblouk is not None else (1.0 if trp else 0.35 if elf else 0.75)
    H = lambda x, y, z: h(x * fx, y, z)
    m.HL, m.obl = H, 1.5 if elf else 1.0
    r = lambda *x: (x[0] * k * fx, x[1] * k, x[2] * k)
    oci = [H(n * 0.0325, -0.090, 1.681) for n in (-1, 1)]
    O = A([tuple(o) for o in oci], np.float32)
    ny = 0.006 * nos  # o kolik nos vystupuje víc
    ZR, w0 = [], 0.25 + 0.9 * stari
    for n in (-1, 1):
        if stari > 0.15:
            for i in range(5):
                f = -0.55 + 0.32 * i
                ZR.append(([H(n * 0.054, -0.080, 1.681 + 0.004 * (i - 2)), H(n * 0.066, -0.066 + 0.002 * i, 1.681 + 0.016 * sin(f) + 0.003 * (i - 2)), H(n * 0.077, -0.045, 1.681 + 0.036 * sin(f))], 0.0016 * stari))
        for i, d in enumerate((0.0135, 0.0195, 0.0265)[:3 if stari > 0.4 else 1]):
            ZR.append(([H(n * (0.0325 + 0.020 * x), -0.100 + 0.012 * abs(x) + 0.004 * i, 1.681 - d * (1 - 0.45 * x * x)) for x in (-0.95, -0.5, 0, 0.5, 1.0)], (0.0019 - 0.0004 * i) * w0))
        ZR.append(([H(n * 0.020, -0.113, 1.650), H(n * 0.034, -0.107, 1.632), H(n * 0.045, -0.094, 1.610), H(n * 0.050, -0.082, 1.590)], (0.0010 if elf else 0.0016) + 0.0026 * stari))
        if stari > 0.3:
            ZR.append(([H(n * 0.052, -0.080, 1.655), H(n * 0.058, -0.070, 1.632), H(n * 0.059, -0.062, 1.606)], 0.0020 * stari))
            ZR.append(([H(n * 0.0075, -0.112, 1.700), H(n * 0.0085, -0.110, 1.716), H(n * 0.011, -0.104, 1.730)], 0.0030 * stari))
    if stari > 0.1:
        for i in range(4):
            z = 1.722 + 0.011 * i
            ZR.append(([H(x, -0.103 + 2.6 * x * x + 0.004 * i, z + 0.004 * sin(x * 60 + i) - 1.1 * x * x) for x in (-0.056, -0.035, -0.012, 0.012, 0.035, 0.056)], 0.0018 * stari))
    J_ = [H(*b) for b in jizva] if jizva else None
    c0 = A(tuple(h(0, 0, 0)), np.float32)

    def v(P, N, Q):
        d, w = krivky3(P, ZR)
        hh = -w * np.exp(-(d / 0.0021) ** 2) + 0.35 * w * np.exp(-((d - 0.0048) / 0.0026) ** 2)
        hh = hh + 0.00055 * (0.5 if elf else 1) * (bunky(P, N, 0.115, 1500, 3) - 0.7) + (0.0004 + 0.0006 * stari) * fbm(P, 60, 3) + (0.0006 + 0.0010 * stari) * fbm(P, 18, 2, 4)
        if J_:
            dj, wj = krivky3(P, [(J_, 1.0)])
            hh = hh - 0.0016 * wj * np.exp(-(dj / 0.0016) ** 2) + 0.0008 * wj * np.exp(-((dj - 0.004) / 0.002) ** 2)
        return hh

    def c(P, N, Q, hv, e, sp, st):
        L = (P - c0) / k
        x, y, z = np.abs(L[:, 0]) / fx, L[:, 1], L[:, 2]
        n, j = fbm(P, 26, 4, 2), fbm(P, 90, 3, 6)
        B = A(plet, np.float32)
        b = B * (1 + (0.10 + 0.10 * stari) * n + 0.08 * j)[:, None]
        ce = np.maximum(np.exp(-((x - 0.050) ** 2 + (z - 1.645) ** 2) / 0.022 ** 2), 1.15 * np.exp(-(x ** 2 + (z - 1.645) ** 2) / 0.021 ** 2) * (y < -0.095))
        b = nmix(b, B * A((1.12, 0.60, 0.55)), cer * clip(ce * (1 + 0.8 * n), 0, 1))
        d = np.minimum(np.linalg.norm((P - O[0]) * A([1, 1, 1.25]), axis=1), np.linalg.norm((P - O[1]) * A([1, 1, 1.25]), axis=1)) / k
        b = nmix(b, B * A((0.40, 0.31, 0.36)), stin_oci * nhl(0.034, 0.014, d))
        b = nmix(b, B * A((0.80, 0.42, 0.45)), 0.75 * nhl(0.0172, 0.0138, d))
        b = nmix(b, B * A((0.80, 0.42, 0.42)), 0.75 * nhl(0.012, 0.005, np.abs(z - 1.609)) * (x < 0.034) * (y < -0.07))
        b = b * (1 - 0.75 * nhl(0.0022, 0.0006, np.abs(z - 1.6075)) * (x < 0.026) * (y < -0.085))[:, None]  # čára mezi rty
        dv, w = krivky3(P, ZR)
        b = b * (1 - 0.50 * clip(w * 420, 0, 1) * np.exp(-(dv / 0.0022) ** 2))[:, None]
        if stari > 0.4:
            b = nmix(b, B * A((0.90, 0.24, 0.27)), 0.35 * ryhy(P, 210, 0.05, 11) * clip(ce, 0, 1))
            b = nmix(b, B * A((0.60, 0.60, 0.55)), 0.6 * nhl(0.42, 0.62, fbm(P, 95, 2, 13)))
        if strniste:
            vo = nhl(1.645, 1.612, z + 0.35 * np.maximum(0, x - 0.03) * -1) * (y < 0.01) * nhl(1.50, 1.56, z)
            b = nmix(b, B * A((0.24, 0.22, 0.24)), strniste * vo * (0.55 + 0.45 * nhl(-0.2, 0.3, sum_(P, 420, 3))))
        if obo:  # obočí
            u = clip((x - 0.010) / 0.047, 0, 1.2)
            zo = 1.7020 + (0.0060 if not elf else 0.0085) * np.sin(pi * np.minimum(1, u * 1.25)) - 0.0065 * u
            si = (0.0050 if not elf else 0.0034) * (1 - 0.62 * u)
            om = nhl(si * 1.35, si * 0.65, np.abs(z - zo) + 0.0011 * sum_(P, 500, 5)) * nhl(0.007, 0.011, x) * nhl(1.12, 1.0, u) * (y < -0.05)
            b = nmix(b, A(obo) * (0.6 + 0.7 * nhl(-0.5, 0.6, sum_(P * A([1, 1, 0.45], np.float32) + 0.6 * P[:, [2, 0, 1]], 420, 6)))[:, None], 0.93 * om)
        if vousy:  # podklad krátkého vousu
            hr = 1.608 + 1.15 * np.maximum(0, x - 0.034) + 0.006 * sum_(P, 90, 2)
            vo = nhl(hr + 0.005, hr - 0.004, z) * (y < 0.012) * nhl(1.520, 1.550, z)
            vo = np.maximum(vo * (1 - nhl(0.030, 0.022, x) * nhl(1.588, 1.594, z)), nhl(0.040, 0.030, x) * nhl(1.6165, 1.6195, z) * nhl(1.634, 1.628, z) * (y < -0.08))
            ch = 0.55 + 0.9 * nhl(-0.5, 0.7, sum_(P, (330, 330, 50), 4))
            b = nmix(b, A(vousy) * ch[:, None], 0.92 * vo)
        sz = nhl(0.05, 0.65, fbm(P, 13, 4, 21) + 0.25 * (z < 1.60))
        b = nmix(b, A((0.040, 0.030, 0.024)), saze * sz)
        if J_:
            dj, wj = krivky3(P, [(J_, 1.0)])
            b = nmix(b, B * A((1.15, 0.80, 0.85)), 0.8 * wj * nhl(0.0042, 0.0014, dj))
        lesk = 0.52 - 0.13 * np.exp(-(x ** 2 + (z - 1.65) ** 2) / 0.028 ** 2) + 0.18 * saze * sz + 0.08 * j - (0.06 if elf else 0)
        return b * (1 - 0.35 * sp)[:, None], lesk, 0 * n, 0 * n
    m.mat(Mat(v, c, 2.0))
    m._mam = True
    pr = m.podrobne
    du = [(o, (0.0190 * k, 0.020 * k, (0.0088 if elf else 0.0082) * k)) for o in oci] + [(H(n * 0.0095, -0.118 - ny, 1.6315), (0.0052 * k, 0.018 * k, 0.0045 * k)) for n in (-1, 1)] + [(H(0, -0.110, 1.6075), (0.026 * k, 0.012 * k, 0.0022 * k))]
    M_ = m._mat
    t = Hmota(m, 1, B0, hladky, 0.2, troj or (4000 if pr else 2000), (0.0031 if pr else 0.0036) * k, 3, lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), du)
    t.kost((h(0, 0.012, 1.45), (0.062 if trp else 0.054) * k * m.t), (h(0, 0.0, 1.59), (0.058 if trp else 0.050) * k))
    t.k(H(0, 0.005, 1.705), r(0.076, 0.095, 0.090)), t.k(H(0, -0.052, 1.708), r(0.054, 0.046, 0.026)), t.k(H(0, -0.030, 1.645), r(0.061, 0.066, 0.066)), t.k(H(0, -0.042, 1.603), r(0.050 + 0.006 * trp, 0.058, 0.042))
    t.k(H(0, -0.088 - 0.003 * elf, 1.578), r(0.021, 0.021, 0.019)), t.obe(H(0.047 if trp else 0.043, -0.018, 1.609), r(0.018, 0.038, 0.032))
    if trp:
        t.obe(H(0.046, -0.070, 1.657), r(0.020, 0.021, 0.014), (0, 0.25, 0.5)), t.obe(H(0.037, -0.076, 1.630), r(0.019, 0.017, 0.022))
    else:  # lícní kost plynule přechází do čelisti
        for n in (-1, 1):
            t.kost((H(n * 0.049, -0.054, 1.661), 0.0155 * k), (H(n * 0.040, -0.0690, 1.654), 0.0175 * k), (H(n * 0.032, -0.0745, 1.642), 0.0175 * k))
            t.kost((H(n * 0.045, -0.058, 1.655), 0.0165 * k), (H(n * 0.038, -0.062, 1.630), 0.0185 * k), (H(n * 0.031, -0.066, 1.604), 0.0185 * k))
            t.kost((H(n * 0.030, -0.072, 1.632), 0.0175 * k), (H(n * 0.022, -0.082, 1.612), 0.0165 * k))
    ob = 0.0082 + 0.0046 * oblouk
    for n in (-1, 1):
        t.kost((H(n * 0.010, -0.0968 - 0.0067 * oblouk, 1.7010), (ob - 0.001) * k), (H(n * 0.026, -0.0978 - 0.0077 * oblouk, 1.7060), ob * k), (H(n * 0.044, -0.0885 - 0.0075 * oblouk, 1.7040), (ob - 0.0010) * k), (H(n * 0.055, -0.0690 - 0.005 * oblouk, 1.6960), (0.0070 + 0.002 * oblouk) * k), (H(n * 0.060, -0.052, 1.690), 0.0070 * k))
        X = (-1, -0.6, -0.2, 0.2, 0.6, 1)
        t.kost(*[(H(n * (0.0325 + 0.0185 * x), -0.0985 + 0.0095 * x * x + 0.004 * max(0, x), 1.6805 + (0.0078 if elf else 0.0072) * (1 - x * x) - 0.0022 * x * (1 - 2 * elf)), 0.0050 * k) for x in X])
        t.kost(*[(H(n * (0.0325 + 0.0185 * x), -0.0955 + 0.0085 * x * x + 0.004 * max(0, x), 1.6795 - 0.0080 * (1 - x * x)), 0.0038 * k) for x in X])
        t.k(H(n * 0.034, -0.0885 - 0.003 * stari, 1.664), r(0.016, 0.010, 0.0065))
        wn = 0.80 + 0.20 * nos
        t.kost((H(n * 0.0150 * wn, -0.1050 - ny, 1.640), 0.0088 * k * wn), (H(n * 0.0150 * wn, -0.1130 - ny, 1.6385), 0.0080 * k * wn))
        if stari > 0.3:
            t.kost((H(n * 0.020, -0.107, 1.653), 0.0080 * k), (H(n * 0.040, -0.095, 1.622), 0.0092 * k), (H(n * 0.050, -0.083, 1.594), 0.0078 * k))
        if elf:
            t.kost((H(n * 0.076, 0.004, 1.645), 0.0070 * k), (H(n * 0.084, 0.016, 1.678), 0.0075 * k), (H(n * 0.087, 0.026, 1.708), 0.0058 * k), (H(n * 0.088, 0.036, 1.736), 0.0028 * k))
            t.kost((H(n * 0.080, 0.002, 1.660), 0.0045 * k), (H(n * 0.085, 0.008, 1.690), 0.0042 * k), (H(n * 0.088, 0.030, 1.728), 0.0030 * k))
        else:
            t.kost(*[(H(n * (0.078 + 0.008 * sin(f)), 0.010 - 0.021 * cos(f), 1.668 + 0.031 * sin(f)), 0.0052 * k) for f in (i * 0.5 - 0.9 for i in range(9))])
            t.k(H(n * 0.078, 0.004, 1.642), r(0.007, 0.010, 0.013))
    t.kost((H(0, -0.100, 1.697), 0.0095 * k), (H(0, -0.1100 - 0.6 * ny, 1.676), (0.0092 + 0.0026 * nos) * k), (H(0, -0.1165 - ny, 1.660), (0.0098 + 0.0037 * nos) * k), (H(0, -0.1210 - ny * 1.2, 1.645), (0.0118 + 0.0054 * nos) * k))
    t.k(H(0, -0.1225 - ny * 1.3, 1.6410), r(0.0118 + 0.0047 * nos, 0.0125 + 0.004 * nos, 0.0110 + 0.0035 * nos))
    rt = 1.0 - 0.25 * stari
    t.kost((H(-0.024, -0.093, 1.6130), 0.0056 * k), (H(-0.006, -0.1055, 1.6160), 0.0072 * k * rt), (H(0.006, -0.1055, 1.6160), 0.0072 * k * rt), (H(0.024, -0.093, 1.6130), 0.0056 * k))
    t.kost((H(-0.022, -0.093, 1.6015), 0.0062 * k), (H(0, -0.1065, 1.5995), 0.0090 * k * rt), (H(0.022, -0.093, 1.6015), 0.0062 * k))
    t.hotovo()
    m._mam = False
    m._mat = M_
    oko_m(m, [o + V((0, 0.0125 * k, 0)) for o in oci], 0.0150 * k, duha)
    return H


ORCI = {  # šířka, nos (vystoupí, šířka, háček), čelist, oči (rozteč, velikost), uši, vrásky
    'uruk': dict(fx=1.10, ns=0.0, nw=1.0, hak=0.0, cel=1.0, ox=0.0325, oz=1.682, ov=0.92, ucho=0.65, kel=1.0, huba=1.0),
    'sekac': dict(fx=1.05, ns=-0.002, nw=1.15, hak=0.0, cel=0.85, ox=0.0350, oz=1.684, ov=1.12, ucho=1.25, kel=0.8, huba=1.05),
    'tlustoch': dict(fx=1.16, ns=0.004, nw=1.25, hak=0.0, cel=1.25, ox=0.0330, oz=1.690, ov=0.88, ucho=1.0, kel=1.7, huba=1.15),
    'hrdlorez': dict(fx=0.94, ns=0.016, nw=0.80, hak=1.0, cel=0.75, ox=0.0350, oz=1.682, ov=1.22, ucho=1.45, kel=0.6, huba=0.95),
}


def ork_hlava(m, plet, oci=(0.95, 0.52, 0.06), typ='uruk', troj=0, ruka=False, zar=(0.55, 0.20, 0.02)):
    """Skřetí hlava: těžký oblouk nad očima, rozervaný čenich, vyceněné zuby v dásních, potrhané uši."""
    h, k, X = m.h, m.hh, ORCI[typ]
    fx = X['fx']
    H = lambda x, y, z: h(x * fx, y, z)
    m.HL, m.obl = H, 0.3
    r = lambda *x: (x[0] * k * fx, x[1] * k, x[2] * k)
    oko = [H(n * X['ox'], -0.088, X['oz']) for n in (-1, 1)]
    O = A([tuple(o) for o in oko], np.float32)
    hu, ZR = X['huba'], []
    for n in (-1, 1):
        for i in range(4):  # nakrčený čenich
            ZR.append(([H(n * 0.003, -0.118, 1.690 - 0.008 * i), H(n * 0.012, -0.113, 1.693 - 0.008 * i), H(n * 0.021, -0.104, 1.689 - 0.009 * i)], 0.0026))
        for i in range(4):  # kolem očí
            f = -0.8 + 0.5 * i
            ZR.append(([H(n * (X['ox'] + 0.020), -0.082, X['oz'] + 0.004 * (i - 1.5)), H(n * (X['ox'] + 0.032), -0.068, X['oz'] + 0.016 * sin(f)), H(n * (X['ox'] + 0.042), -0.046, X['oz'] + 0.034 * sin(f))], 0.0024))
        for i in range(3):
            ZR.append(([H(n * (X['ox'] + 0.020 * x), -0.100 + 0.012 * abs(x) + 0.004 * i, X['oz'] - (0.015 + 0.007 * i) * (1 - 0.45 * x * x)) for x in (-0.95, -0.4, 0.3, 1.0)], 0.0026 - 0.0005 * i))
        for i in range(3):  # záhyby od nosu kolem huby
            ZR.append(([H(n * (0.022 + 0.007 * i), -0.112 + 0.004 * i, 1.655 - 0.002 * i), H(n * (0.041 + 0.007 * i), -0.099 + 0.006 * i, 1.630), H(n * (0.047 + 0.006 * i) * hu, -0.082 + 0.008 * i, 1.598), H(n * (0.040 + 0.006 * i), -0.078 + 0.01 * i, 1.572)], 0.0040 - 0.0008 * i))
        ZR.append(([H(n * 0.006, -0.112, 1.704), H(n * 0.009, -0.106, 1.722), H(n * 0.014, -0.096, 1.742)], 0.0042))
    for i in range(4):
        z = 1.722 + 0.012 * i
        ZR.append(([H(x, -0.100 + 2.6 * x * x + 0.006 * i, z - 0.004 * cos(x * 70 + i) + 0.8 * x * x) for x in (-0.055, -0.030, -0.010, 0.010, 0.030, 0.055)], 0.0030))
    jz = [[H(0.018, -0.108, 1.735), H(0.036, -0.100, 1.702), H(0.052, -0.084, 1.655), H(0.055, -0.076, 1.618)], [H(-0.050, -0.080, 1.665), H(-0.040, -0.090, 1.640), H(-0.046, -0.080, 1.600)]]
    Z_ = kuze_zla(0.75, 1.0, 0.0)
    c0 = A(tuple(h(0, 0, 0)), np.float32)

    def v(P, N, Q):
        d, w = krivky3(P, ZR)
        dj, wj = krivky3(P, [(j, 1.0) for j in jz])
        hh = Z_.vyska(P, N, Q) - w * np.exp(-(d / 0.0024) ** 2) + 0.40 * w * np.exp(-((d - 0.0055) / 0.0030) ** 2)
        return hh - 0.0022 * wj * np.exp(-(dj / 0.0018) ** 2) + 0.0012 * wj * np.exp(-((dj - 0.0045) / 0.0022) ** 2)

    def c(P, N, Q, hv, e, sp, st):
        L = (P - c0) / k
        x, y, z = np.abs(L[:, 0]) / fx, L[:, 1], L[:, 2]
        B = A(plet, np.float32)
        Q = np.array(Q)
        Q[:, 3:6] = B
        b, d_, _, _ = Z_.barva(P, N, Q, Z_.vyska(P, N, Q), e, sp, st)
        s_ = B.mean()
        d = np.minimum(np.linalg.norm(P - O[0], axis=1), np.linalg.norm(P - O[1], axis=1)) / k
        b = nmix(b, s_ * A((0.38, 0.22, 0.20)), 0.80 * nhl(0.040, 0.016, d))
        b = nmix(b, A((0.16, 0.030, 0.020)), 0.85 * nhl(0.0195, 0.0155, d))  # zanícené okraje očí
        b = nmix(b, s_ * A((1.5, 0.75, 0.62)), 0.45 * np.exp(-(x ** 2 + (z - 1.650) ** 2) / 0.022 ** 2) * (y < -0.09))
        dv, w = krivky3(P, ZR)
        b = b * (1 - 0.70 * clip(w * 330, 0, 1) * np.exp(-(dv / 0.0026) ** 2))[:, None]
        dj, wj = krivky3(P, [(j, 1.0) for j in jz])
        b = nmix(b, s_ * A((2.4, 1.35, 1.20)), 0.85 * wj * nhl(0.0055, 0.0018, dj))
        # huba: dásně a tma uvnitř, tmavé rozpraskané pysky
        q = np.hypot(x / (0.037 * hu), (z - 1.607) / 0.0155) + 0.05 * sum_(P, 120, 3)
        pred = y < -0.060
        b = nmix(b, s_ * A((0.55, 0.28, 0.26)), 0.8 * nhl(1.50, 1.15, q) * pred)
        b = nmix(b, A((0.115, 0.022, 0.018)), nhl(1.02, 0.92, q) * pred)
        b = nmix(b, A((0.010, 0.003, 0.003)), nhl(0.60, 0.40, q) * pred)
        d_ = np.where((q < 1.0) & pred, 0.20, d_)
        kv = 0 * x
        if ruka:  # bílá ruka Sarumanova, stará rozpraskaná barva
            X_, Zz = L[:, 0] / fx, z
            w = ruka_((X_ - 0.004) / 0.066, (Zz - 1.652) / 0.072) * (y < -0.03) * nhl(-0.45, 0.0, fbm(P, 45, 4, 3) + 0.25) * (d > 0.0175) * (q > 1.0)
            b = nmix(b, A((0.60, 0.57, 0.50)) * (0.8 + 0.5 * fbm(P, 60, 3, 9))[:, None], 0.90 * w)
            d_ = d_ + 0.25 * w
        return b, clip(d_, 0.15, 1), kv, kv
    m.mat(Mat(v, c, 2.0))
    M_ = m._mat
    m._mam = True
    pr = m.podrobne
    ov = X['ov']
    du = [(o, (0.0165 * k * ov, 0.022 * k, 0.0095 * k * ov)) for o in oko] + [(H(n * 0.0105 * X['nw'], -0.118 - X['ns'], 1.638), (0.0066 * k, 0.020 * k, 0.0062 * k)) for n in (-1, 1)] + [(H(0, -0.110, 1.607), (0.036 * k * hu * fx, 0.034 * k, 0.0150 * k))]
    t = Hmota(m, 1, B0, hladky, 0.2, troj or (4200 if pr else 2300), (0.0032 if pr else 0.0037) * k, 3, lambda p: hl(h(0, 0, 1.47).z, h(0, 0, 1.58).z, p.z), du)
    cl = X['cel']
    t.kost((h(0, 0.014, 1.45), 0.066 * k * m.t), (h(0, 0.0, 1.59), 0.062 * k))
    t.k(H(0, 0.014, 1.703), r(0.075, 0.095, 0.084)), t.k(H(0, -0.034, 1.650), r(0.062, 0.064, 0.062)), t.k(H(0, -0.048, 1.592), r(0.052 * (0.8 + 0.2 * cl), 0.056, 0.034))
    t.kost((H(-0.026 * cl, -0.084, 1.572), 0.0175 * k), (H(0, -0.094 - 0.006 * cl, 1.570), 0.019 * k), (H(0.026 * cl, -0.084, 1.572), 0.0175 * k))
    t.obe(H(0.053 * (0.75 + 0.25 * cl), -0.018, 1.604), r(0.019, 0.036, 0.036)), t.obe(H(0.048, -0.068, 1.660), r(0.022, 0.023, 0.014), (0, 0.3, 0.5))
    if typ == 'tlustoch':
        t.obe(H(0.050, -0.045, 1.575), r(0.026, 0.036, 0.030)), t.k(H(0, -0.045, 1.548), r(0.060, 0.050, 0.026))
    nw, ns = X['nw'], X['ns']
    for n in (-1, 1):
        t.kost((H(n * 0.008, -0.106, 1.695), 0.0140 * k), (H(n * 0.026, -0.107, 1.7025), 0.0150 * k), (H(n * 0.045, -0.094, 1.7085), 0.0130 * k), (H(n * 0.059, -0.072, 1.703), 0.0095 * k))
        XX = (-1, -0.5, 0, 0.5, 1)
        ox, oz = X['ox'], X['oz']
        t.kost(*[(H(n * (ox + 0.0175 * ov * x), -0.0970 + 0.0095 * x * x + 0.004 * max(0, x), oz + 0.0088 * ov * (1 - x * x) + 0.0025 * x), 0.0055 * k) for x in XX])
        t.kost(*[(H(n * (ox + 0.0175 * ov * x), -0.0950 + 0.0085 * x * x + 0.004 * max(0, x), oz - 0.0095 * ov * (1 - x * x) + 0.001 * x), 0.0050 * k) for x in XX])
        t.k(H(n * ox, -0.0900, oz - 0.0190), r(0.018, 0.012, 0.0080))
        t.kost((H(n * 0.0170 * nw, -0.104 - ns * 0.5, 1.647), 0.0100 * k), (H(n * 0.0165 * nw, -0.114 - ns * 0.7, 1.6445), 0.0088 * k))
        t.kost((H(n * 0.021, -0.106, 1.662), 0.0085 * k), (H(n * 0.040, -0.098, 1.635), 0.0100 * k), (H(n * 0.047 * hu, -0.082, 1.602), 0.0088 * k), (H(n * 0.040, -0.080, 1.578), 0.0075 * k))
        u = X['ucho']  # potrhané ucho
        t.k(H(n * (0.078 + 0.014 * u), 0.012 + 0.008 * u, 1.668 + 0.010 * u), r(0.012 + 0.024 * u, 0.0065, 0.022 + 0.006 * u), (0, -n * 0.55, n * 0.45))
        t.kost((H(n * 0.074, 0.0, 1.650), 0.0105 * k), (H(n * (0.080 + 0.018 * u), 0.010 + 0.012 * u, 1.688 + 0.004 * u), 0.0070 * k), (H(n * (0.084 + 0.048 * u), 0.016 + 0.030 * u, 1.700 + 0.016 * u), 0.0030 * k))
        t.kost((H(n * 0.075, 0.002, 1.640), 0.0085 * k), (H(n * (0.082 + 0.022 * u), 0.012 + 0.016 * u, 1.655), 0.0052 * k), (H(n * (0.084 + 0.036 * u), 0.016 + 0.024 * u, 1.676), 0.0028 * k))
    t.kost((H(0, -0.102, 1.696), 0.0115 * k), (H(0, -0.112 - ns * 0.5, 1.674), 0.0125 * k), (H(0, -0.117 - ns, 1.655), 0.0150 * k * min(1.1, nw)))
    if X['hak']:
        t.kost((H(0, -0.117 - ns, 1.655), 0.0125 * k), (H(0, -0.124 - ns, 1.640), 0.0095 * k), (H(0, -0.120 - ns, 1.628), 0.0060 * k))
    else:
        t.k(H(0, -0.1175 - ns, 1.6495), r(0.0175 * nw, 0.0140, 0.0105))
    z1, z2 = 1.6265, 1.5880
    t.kost(*[(H(x * 0.034 * hu, -0.103 + 0.016 * x * x, z1 - 0.010 * x * x + 0.004 * (abs(x) == 0.5)), 0.0058 * k) for x in (-1, -0.5, 0, 0.5, 1)])
    t.kost(*[(H(x * 0.034 * hu, -0.102 + 0.018 * x * x, z2 + 0.010 * x * x), 0.0066 * k) for x in (-1, -0.5, 0, 0.5, 1)])
    t.hotovo()
    m._mam = False
    oko_m(m, [o + V((0, 0.0115 * k, 0)) for o in oko], 0.0145 * k * ov, tuple(x * 0.35 for x in oci), (0.42, 0.34, 0.16), zar, typ != 'uruk')
    # zuby: nepravidelné, vyrůstají z dásní
    nah = random.Random(len(typ))
    m.mat(m.podle_druhu('kost'))
    m._mam = True
    nz = 11 if pr else 9
    for hor in (1, 0):
        for i in range(nz):
            x = (i - (nz - 1) / 2) / ((nz - 1) / 2)
            sp = abs(abs(x) - 0.62) < 0.12
            y = -0.0965 + 0.018 * x * x + (0.003 if hor else 0)
            a, z = (z1 - 0.0045 - 0.009 * x * x, -1) if hor else (z2 + 0.0045 + 0.009 * x * x, 1)
            d = (0.0125 if not sp else 0.0165) * nah.uniform(0.75, 1.15)
            if sp and not hor:
                d *= 1 + 0.75 * X['kel']
            b = tuple(q * nah.uniform(0.6, 1.1) for q in (0.40, 0.31, 0.15))
            m.trn(H(x * 0.031 * hu, y, a - 0.003 * z), H(x * 0.031 * hu + nah.uniform(-0.002, 0.002), y - (0.008 if sp and not hor else 0.002), a + z * d), (0.0048 if not sp else 0.0060) * k, b, 1, n=6)
    m._mam = False
    m._mat = M_
    return H
