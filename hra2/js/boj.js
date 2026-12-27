/* Boj: skřeti a troll (vylézání z děr, běh, sek, odhození, smrt), postup síněmi, zásahy Balroga, označený nepřítel a kořist na zemi.
   Životy, měřič ohně, kombo a nabíjení jsou v souboj.js, Balrogovy hodnoty v hrdina.js, úrovně a věci v postava.js. Míry v metrech.
   Lokace buď je kruh (D.polomer), nebo řada místností za sebou (D.mistnosti, sudé = síně); z děr (D.diry) lezou skřeti, když se Balrog
   přiblíží, a v poslední síni čeká boss. Obtížnost se ladí v tabulce DRUHY. */
import { HRDINA } from './hrdina.js';
import { P, odmena, ziskej } from './postava.js';
import { def, losujDrop } from './predmety.js';
import { G, noveZivoty, text, vysaj, zranBalroga } from './souboj.js';
import { TYPY, nahodnyTyp, vyberUtok } from './nepratele.js';
import { MAX_SKRETU } from './sin.js';
import { DOTYK, S } from './stav.js';
import { nizka } from './vykon.js';
import { zvuk } from './zvuky.js';

// tl = o kolik je tlustší než skřet, r = poloměr proti zdem, vys = kde má hlavu, vaha = jak moc odolá odhození a omráčení
const DRUHY = {
  skret: { n: 'Skřet', hp: 110, hpVlna: 25, v: 3.9, dmg: 95, dosah: 2.7, sek: 0.85, cd: 1.1, tl: 0, r: 0.35, vys: 1.9, vaha: 1, xp: 8, zlato: 6, hlas: 1 },
  troll: { n: 'Jeskynní troll', hp: 13000, hpVlna: 0, v: 3.4, dmg: 340, dosah: 5, sek: 1.5, cd: 1.3, tl: 1.65, r: 1.3, vys: 6.1, vaha: 0.12, xp: 260, zlato: 400, hlas: 0.45, boss: true }
};
const NARAZ = () => (nizka() || DOTYK ? 22 : MAX_SKRETU - 6), // nejvíc živých najednou
  DIRA = { dosah: 20, za: 0.4, leze: 0.6 }, // kdy z díry začnou lézt, s mezi skřety, s než jeden vyleze
  DUP = { priprava: 1.5, cd: 9, dosah: 9, dmg: 420 }; // dupnutí trolla: kruh na zemi, jde vyskočit nebo utéct

export const novyBoj = (D, klid, kolo = 1) => {
  const diry = (D.diry || []).map(([x, z, ks]) => ({ x, z, ks, leze: false, za: 0, sin: mistnost(D, x, z, 0) >> 1 })),
    siny = Array.from({ length: D.mistnosti ? (D.mistnosti.length + 1) >> 1 : 0 }, (_, i) => ({ celkem: diry.reduce((s, d) => s + (d.sin === i ? d.ks : 0), 0), zabito: 0 }));
  if (siny.length) siny[siny.length - 1].celkem++; // boss
  return {
    D,
    klid, // ve městě se nebojuje
    nep: [],
    dropy: [], // kořist na zemi { id, x, z, t }
    kolo, // každé další kolo je těžší
    diry,
    siny,
    sin: -1, // ve které síni Balrog je
    boss: false, // boss už přišel
    hotovo: false, // boss padl
    napis: null // [malý, velký] nápis přes obrazovku
  };
};
export const hlas = (b, maly, velky) => (b.napis = [maly, velky]);

/* ---- místnosti ---- */
// ve které místnosti bod je; na průchodu té, která je blíž k místnosti pred; -1 = v žádné
function mistnost(D, x, z, pred) {
  let nej = -1;
  if (D.mistnosti)
    D.mistnosti.forEach(([a, b, c, d], i) => {
      if (x >= a && x <= c && z >= b && z <= d && (nej < 0 || Math.abs(i - pred) < Math.abs(nej - pred))) nej = i;
    });
  return nej;
}
// je mezi dvěma místy volno (žádná stěna)?
function vidi(D, a, b) {
  if (!D.mistnosti) return true;
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z));
  for (let i = 1; i < n; i++) if (mistnost(D, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0) < 0) return false;
  return true;
}
// Balrog je v jiné místnosti: jde se k průchodu do té další
function pruchod(D, e, kam) {
  const [a, b] = [D.mistnosti[e.m], D.mistnosti[e.m + Math.sign(kam - e.m)]],
    stred = (p, q, u) => (q - p > 4 ? Math.max(p + 1.6, Math.min(q - 1.6, u)) : (p + q) / 2);
  return [stred(Math.max(a[0], b[0]), Math.min(a[2], b[2]), e.x), stred(Math.max(a[1], b[1]), Math.min(a[3], b[3]), e.z)];
}

function prijde(b, druh, x, z, sin) {
  const T = DRUHY[druh],
    typ = T.boss ? 0 : nahodnyTyp(),
    hp = (T.hp + T.hpVlna * (sin + 1)) * (1 + 0.35 * (b.kolo - 1));
  b.nep.push({
    T,
    druh,
    typ, // 0 meč a štít, 1 sekera, 2 dýky (nepratele.js)
    sit: T.boss ? druh : druh + typ, // tvar v sin.js
    uroven: b.kolo * 2 - 1 + sin,
    sin, // ke které síni patří (ukazatel postupu)
    m: -1, // místnost, ve které je
    leze: T.boss ? 0 : DIRA.leze, // s, než vyleze z díry
    x,
    y: T.boss ? 0 : -1.8,
    z,
    uhel: Math.PI,
    hp,
    hpMax: hp,
    v: T.v * (T.boss ? 1 : (0.85 + Math.random() * 0.4) * TYPY[typ].v),
    faze: Math.random() * 6,
    beh: 0,
    utok: -1, // 0–1 průběh útoku
    druhUtoku: null,
    ran: 0, // kolik ran z útoku už dopadlo
    svihu: 0,
    hrozi: 0, // s, jak dlouho vyhrožuje mezi ranami
    sek: 0, // příprava dupnutí pro kreslení
    cd: Math.random() * 0.5,
    dup: -1, // s přípravy dupnutí, -1 = nedupe
    dupCd: 6,
    zavolal: false, // troll už přivolal skřety
    stun: 0,
    ox: 0, // odhození (m/s)
    oz: 0,
    pritah: 0,
    hit: 0,
    hori: 0,
    pal: 0,
    palS: 0,
    pad: 0,
    smrtT: -1,
    prek: null, // překážka, kterou právě obchází, a z které strany
    strana: Math.random() < 0.5 ? 1 : -1,
    stoji: 0 // s, jak dlouho se nemůže hnout
  });
}
// postup síněmi: nápis při vstupu, skřeti z děr poblízku, boss v poslední síni
function postup(k, dt) {
  const b = k.boj,
    m = mistnost(b.D, k.x, k.z, 0),
    posledni = b.siny.length - 1;
  if (m >= 0 && m % 2 === 0 && m >> 1 > b.sin) {
    b.sin = m >> 1;
    if (b.sin) hlas(b, b.kolo > 1 ? `Síně Morie · kolo ${b.kolo}` : 'Síně Morie', k.siny[b.sin]);
    if (b.sin) zvuk('vlna_zacina');
  }
  if (b.sin === posledni && !b.boss && k.z > b.D.mistnosti[posledni * 2][1] + 6) {
    const [x0, , x1, z1] = b.D.mistnosti[posledni * 2];
    b.boss = true;
    prijde(b, 'troll', (x0 + x1) / 2, z1 - 8, posledni);
    hlas(b, 'Boss', DRUHY.troll.n);
    zvuk('posledni_vlna');
    zvuk('skret_rev', { x: (x0 + x1) / 2, z: z1 - 8, vyska: 0.4, sila: 2.5 });
    S.tempo = 1.06;
  }
  for (const d of b.diry) {
    if (d.ks < 1) continue;
    if (!d.leze) {
      if (Math.hypot(d.x - k.x, d.z - k.z) > DIRA.dosah) continue;
      d.leze = true;
      zvuk('skret_rev', d);
    }
    if ((d.za -= dt) > 0 || b.nep.length >= MAX_SKRETU || zivi(k).length >= NARAZ()) continue;
    d.za = DIRA.za * (0.7 + Math.random() * 0.8);
    d.ks--;
    prijde(b, 'skret', d.x, d.z, d.sin);
    zvuk('leze', d);
  }
}
// směr k Balrogovi; stojí-li v cestě sloup, míří na jeho okraj (stranu si drží, dokud ho neobejde)
function cesta(D, e, dx, dz, d) {
  const u = Math.atan2(dx, dz);
  let nej = null,
    nl = 0,
    na = Math.min(d, 5);
  for (const p of D.kruhy) {
    if (p[3]) continue;
    const x = p[0] - e.x,
      z = p[1] - e.z,
      a = (x * dx + z * dz) / d,
      l = (x * dz - z * dx) / d;
    if (a < 0 || a - p[2] > na || Math.abs(l) > p[2] + 0.2 + e.T.r) continue;
    na = a - p[2];
    nej = p;
    nl = l;
  }
  if (nej !== e.prek) {
    e.prek = nej;
    e.strana = nl > 0 ? -1 : 1;
  }
  if (!nej) return u;
  const x = nej[0] - e.x,
    z = nej[1] - e.z;
  return Math.atan2(x, z) + e.strana * Math.asin(Math.min(1, (nej[2] + 0.25 + e.T.r) / Math.hypot(x, z)));
}
// vytlačí z překážky a drží v síni
export function mimoPrekazky(D, o, r, vyska = 0) {
  for (const [x, z, kr, volne] of D.kruhy) {
    if (volne) continue; // díra v zemi: jde se přes ni
    if (kr < 1.2 && vyska > 1.2) continue; // kameny a ohniště přeskočí
    const dx = o.x - x,
      dz = o.z - z,
      m = kr + r,
      d2 = dx * dx + dz * dz;
    if (d2 >= m * m) continue;
    const d = Math.sqrt(d2) || 0.01;
    o.x = x + (dx / d) * m;
    o.z = z + (dz / d) * m;
  }
  if (D.mistnosti) {
    // nejbližší místo uvnitř některé místnosti
    const m = 0.7 + r;
    let nx = 0,
      nz = 0,
      nd = 1e9;
    for (const [a, b, c, d] of D.mistnosti) {
      const x = Math.max(a + m, Math.min(c - m, o.x)),
        z = Math.max(b + m, Math.min(d - m, o.z)),
        q = (x - o.x) ** 2 + (z - o.z) ** 2;
      if (q < nd) [nx, nz, nd] = [x, z, q];
      if (!q) return;
    }
    o.x = nx;
    o.z = nz;
    return;
  }
  const h = Math.hypot(o.x, o.z),
    max = D.polomer - 0.7 - r;
  if (h > max) {
    o.x *= max / h;
    o.z *= max / h;
  }
}
const nad = (k, e) => k.naObraz(e.x, e.y + e.T.vys, e.z);
const napis = (k, e, s, barva, vys = 0) => {
  const [x, y] = nad(k, e);
  text(x, y - vys, s, barva);
};
export function zranE(k, e, n, tise = false) {
  if (e.hp <= 0 || G.konec) return 0;
  n *= HRDINA.poskozeni;
  if (Math.random() < HRDINA.kriticky) {
    n *= 5;
    napis(k, e, 'KRITICKÝ ZÁSAH!', '#ff3a1a', 34);
    zvuk('kriticky', e);
  }
  vysaj(Math.min(n, e.hp));
  e.hp -= n;
  e.hit = 0.15;
  if (!tise) napis(k, e, '−' + Math.round(n), '#ffb060');
  if (e.hp <= 0) padl(k, e);
  return n;
}
function padl(k, e) {
  const b = k.boj,
    { T } = e,
    sila = 1 + 0.3 * (b.kolo - 1),
    xp = Math.round((T.xp + e.sin + 1) * sila),
    zlato = Math.round(T.zlato * sila * (0.7 + Math.random() * 0.6) * HRDINA.zlato);
  e.hp = 0;
  e.smrtT = 0;
  e.utok = e.dup = -1;
  if (b.siny[e.sin]) b.siny[e.sin].zabito++;
  G.zabito++;
  G.xp += xp;
  G.zlato += zlato;
  zvuk('skret_smrt', { ...e, vyska: T.hlas, sila: T.boss ? 2 : 1 });
  if (T.boss) {
    k.otres = 1;
    zvuk('dopad', { vyska: 0.6 });
    zvuk('vyhra');
    S.tempo = 1;
    b.hotovo = true;
    hlas(b, 'Boss padl', 'Síně jsou tvoje');
  }
  const povysil = odmena(xp, zlato);
  if (povysil) {
    G.uroven += povysil;
    noveZivoty(true);
    hlas(b, 'Nový bod schopností i pasivek', 'Úroveň ' + P.uroven);
    zvuk('vlna_hotova');
  }
  const L = losujDrop({ boss: T.boss && e.druh, ma: [...P.veci, ...b.dropy].map(v => v.id) });
  L.forEach((id, i) => {
    const u = i * 2.4 + e.uhel,
      r = L.length > 1 ? 1.6 : 0,
      d = { id, x: e.x + Math.sin(u) * r, z: e.z + Math.cos(u) * r, t: 0 };
    mimoPrekazky(b.D, d, 1.2);
    b.dropy.push(d);
  });
  if (L.length) zvuk('drop_padl');
}
// kořist se sebere přejitím; vse = při odchodu z lokace, ať nic nepropadne
export function seber(k, vse) {
  const b = k.boj;
  b.dropy = b.dropy.filter(d => {
    if (!vse && (d.t < 0.4 || Math.hypot(d.x - k.x, d.z - k.z) > 2.2 || k.y > 3)) return true;
    ziskej(d.id);
    text(k.bTelo[0], k.bTelo[1] - 80, '+ ' + def(d.id).n, d.id === 'blessed' ? '#7da2ff' : '#ffd24a');
    zvuk('drop_sebran');
    return false;
  });
}
// prerus = false: rána nepřítele odstrčí, ale nezastaví jeho útok
const odhod = (k, e, sila, prerus = true) => {
  const dx = e.x - k.x,
    dz = e.z - k.z,
    d = Math.hypot(dx, dz) || 1;
  sila *= e.T.vaha;
  e.ox = (dx / d) * sila;
  e.oz = (dz / d) * sila;
  if (prerus && !e.T.boss) e.utok = -1;
};
const omrac = (e, s) => (e.stun = Math.max(e.stun, e.T.boss ? 0 : s));
const zivi = k => k.boj.nep.filter(e => e.hp > 0);
export const daleko = (k, e) => Math.max(0, Math.hypot(e.x - k.x, e.z - k.z) - e.T.tl); // k tělu nepřítele
const vpredu = (k, e) => Math.cos(Math.atan2(e.x - k.x, e.z - k.z) - k.uhel); // 1 = přímo před Balrogem
// nejbližší nepřítel do vzdálenosti; přednost má označený a ten, na kterého Balrog kouká. pred = nejmenší vpredu()
export function nejblizsi(k, dosah, pred = -1) {
  let nej = null,
    dn = 1e9;
  for (const e of zivi(k)) {
    const d = daleko(k, e),
      c = vpredu(k, e);
    if (d > dosah || c < pred || !vidi(k.D, k, e)) continue;
    const v = d + (1 - c) * 3 - (e === k.oznac ? 100 : 0);
    if (v < dn) {
      dn = v;
      nej = e;
    }
  }
  return nej;
}
// Tab: další nepřítel podle vzdálenosti; bod = místo na obrazovce, kam hráč klikl
export function oznac(k, bod) {
  const L = zivi(k).filter(e => vidi(k.D, k, e));
  if (bod) {
    let nej = null,
      dn = 60;
    for (const e of L) {
      const a = k.naObraz(e.x, e.y + 0.2, e.z),
        b = nad(k, e),
        u = Math.max(0, Math.min(1, (bod[1] - a[1]) / (b[1] - a[1] || 1))),
        d = Math.hypot(bod[0] - a[0] - (b[0] - a[0]) * u, bod[1] - a[1] - (b[1] - a[1]) * u) - (e.T.boss ? 40 : 0);
      if (d < dn) {
        dn = d;
        nej = e;
      }
    }
    if (nej) k.oznac = nej;
    return;
  }
  L.sort((a, b) => daleko(k, a) - daleko(k, b));
  k.oznac = L[(L.indexOf(k.oznac) + 1) % Math.min(6, L.length || 1)] || null;
}
function kombo() {
  G.bicKombo++;
  G.bicKomboMax = Math.max(G.bicKomboMax, G.bicKombo);
  G.bicT = 0;
}
// bič (E): kruh kolem těla
export function bojBic(k) {
  if (k.y > 3.2) return;
  let trefa = 0;
  for (const e of zivi(k)) {
    if (daleko(k, e) > HRDINA.bic.dosah) continue;
    if (!trefa++) kombo();
    zranE(k, e, HRDINA.bic.dmg);
    odhod(k, e, 2.5, false);
    G.zar = Math.min(100, G.zar + 3);
  }
  if (!trefa) return;
  zvuk('zasah', { sila: Math.min(1.25, 0.9 + trefa * 0.07) }); // jeden zvuk za švih, i když trefí víc skřetů
  k.otres = Math.max(k.otres, 0.25);
}
// meč (2): těžká rána před sebe
export function bojMec(k) {
  if (k.y > 4) return;
  let trefa = false;
  for (const e of zivi(k)) {
    if (daleko(k, e) > HRDINA.mec.dosah || (vpredu(k, e) < 0.45 && daleko(k, e) > 1)) continue;
    if (!trefa) kombo();
    trefa = true;
    zranE(k, e, HRDINA.mec.dmg);
    odhod(k, e, 11);
    omrac(e, 0.7);
    G.zar = Math.min(100, G.zar + 6);
  }
  if (trefa) zvuk('mec_zasah');
  zvuk('dopad', { sila: trefa ? 0.45 : 0.7, vyska: 0.8 });
  k.otres = Math.max(k.otres, trefa ? 0.5 : 0.25);
}
// dopad přískoku (1)
export function bojPriskok(k, e) {
  if (e.hp <= 0) return;
  zvuk('zasah', e);
  zranE(k, e, HRDINA.priskok.dmg);
  omrac(e, 1);
  k.otres = Math.max(k.otres, 0.4);
}
// natažený bič (Q): 1. omotá nepřítele vpředu, 2. Balrog cukne a přitáhne ho, 3. pustí ho a zraní (časy řídí hra.js, LANO)
export function bojPritah(k) {
  const e = nejblizsi(k, HRDINA.pritah.dosah, 0.4);
  if (!e) return false;
  zvuk('obmotani', e);
  if (!e.T.boss) {
    e.utok = -1;
    e.ox = e.oz = 0;
    omrac(e, 1.8);
  }
  return e;
}
export function bojCukni(k, e) {
  zvuk('cuknuti');
  k.otres = Math.max(k.otres, 0.35);
  if (e.T.boss) napis(k, e, 'Je moc těžký!', '#ffe680', 30);
  else e.pritah = 0.4;
}
export function bojPust(k, e) {
  e.pritah = 0;
  zvuk('zasah', { ...e, vyska: 0.9 });
  zranE(k, e, 60);
}
// tlaková vlna z plného ohnivého ukazatele
export function bojVlna(k) {
  for (const e of zivi(k)) {
    if (daleko(k, e) > HRDINA.vlna.dosah) continue;
    zranE(k, e, HRDINA.vlna.dmg);
    odhod(k, e, 15);
    omrac(e, 1.2);
    e.hori = 1;
  }
  k.vlna = { x: k.x, z: k.z, r: 0.5, v: 0, dosah: HRDINA.vlna.dosah };
  k.otres = 0.9;
}
// dopad z výšky (m)
export function bojDopad(k, vyska) {
  const n = (vyska - 0.9) * 70;
  if (n < 5) return;
  let trefa = false;
  for (const e of zivi(k)) {
    if (daleko(k, e) > 3) continue;
    zranE(k, e, n);
    odhod(k, e, 6);
    omrac(e, 0.5);
    trefa = true;
  }
  if (trefa) k.otres = Math.max(k.otres, 0.5);
}
// oheň z tlamy: kužel před Balrogem, zraňuje po 0,12 s (čísla se sčítají, ať jich není plná obrazovka)
export function bojOhen(k, dt) {
  const s = Math.sin(k.uhel),
    c = Math.cos(k.uhel),
    d = HRDINA.ohen.delka + 1.4;
  for (const e of zivi(k)) {
    const dx = e.x - k.x,
      dz = e.z - k.z,
      a = dx * s + dz * c;
    if (a < 0.2 || a > d + e.T.tl || k.y > 4 || Math.abs(dx * c - dz * s) > 0.7 + e.T.tl + a * 0.24 * HRDINA.ohen.sire) continue;
    e.hori = 1;
    if ((e.pal += dt) < 0.12) continue;
    e.pal = 0;
    e.palS += zranE(k, e, HRDINA.ohen.dmg, true);
    if (e.palS > 70 || e.hp <= 0) {
      napis(k, e, '−' + Math.round(e.palS), '#ff9a40');
      e.palS = 0;
    }
  }
}

export function bojKrok(k, dt) {
  const b = k.boj,
    { nep, D } = b;
  if (b.klid) return;
  for (const d of b.dropy) d.t += dt;
  if (!G.konec) {
    seber(k);
    postup(k, dt);
  }
  if (k.oznac && k.oznac.hp <= 0) k.oznac = null;
  const kde = Math.max(0, mistnost(D, k.x, k.z, 0));
  for (let i = nep.length - 1; i >= 0; i--) {
    const e = nep[i],
      { T } = e,
      zlost = 1 + 0.2 * (b.kolo - 1);
    e.hit = Math.max(0, e.hit - dt);
    e.hori = Math.max(0, e.hori - dt * (e.hp > 0 ? 2.2 : 0.6));
    e.x += e.ox * dt;
    e.z += e.oz * dt;
    const brzda = Math.exp(-dt * 6);
    e.ox *= brzda;
    e.oz *= brzda;
    if (e.hp <= 0) {
      // spadne na záda, chvíli leží a propadne se do země
      e.smrtT += dt;
      e.pad = Math.min(1, Math.pow(e.smrtT / (T.boss ? 1.1 : 0.42), 2));
      e.beh = e.sek = 0;
      if (e.smrtT > (T.boss ? 5 : 1.3)) e.y -= dt * 0.7;
      if (e.y < -0.7 - T.tl) nep.splice(i, 1);
      else mimoPrekazky(D, e, T.r);
      continue;
    }
    if (e.leze > 0) {
      // vyskočí z díry směrem k Balrogovi
      const pred = 1 - e.leze / DIRA.leze,
        t = 1 - (e.leze = Math.max(0, e.leze - dt)) / DIRA.leze,
        u = Math.atan2(k.x - e.x, k.z - e.z),
        kus = 2 * (t * t - pred * pred);
      e.uhel = u;
      e.x += Math.sin(u) * kus;
      e.z += Math.cos(u) * kus;
      e.y = t < 1 ? -1.8 * (1 - t) + 1.5 * Math.sin(Math.PI * t) * t : 0;
      continue;
    }
    const x0 = e.x,
      z0 = e.z;
    const dx = k.x - e.x,
      dz = k.z - e.z,
      d = Math.hypot(dx, dz) || 0.01;
    let jde = 0,
      cx = dx, // kam jde: k Balrogovi, nebo k průchodu do další místnosti
      cz = dz;
    if (D.mistnosti) {
      const m = mistnost(D, e.x, e.z, kde);
      if (m >= 0) e.m = m;
      if (e.m >= 0 && e.m !== kde) {
        const [px, pz] = pruchod(D, e, kde);
        cx = px - e.x;
        cz = pz - e.z;
      }
    }
    e.cd = Math.max(0, e.cd - dt);
    e.hrozi = Math.max(0, e.hrozi - dt);
    if (e.pritah > 0) {
      e.pritah -= dt;
      const kus = Math.max(0, d - 2) * Math.min(1, dt * 10);
      e.x += (dx / d) * kus;
      e.z += (dz / d) * kus;
    }
    if (T.boss) boss(k, e, d, dt);
    if (e.stun > 0) e.stun -= dt;
    else if (e.dup < 0) {
      const r = (e.utok < 0 && d > T.dosah ? cesta(D, e, cx, cz, Math.hypot(cx, cz) || 0.01) : Math.atan2(dx, dz)) - e.uhel;
      e.uhel += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * (T.boss ? (e.utok > 0.35 ? 0 : 3.5) : 9));
      if (e.utok >= 0) {
        // napřáhne se a pak sekne: jde uhnout nebo vyskočit
        const U = e.druhUtoku,
          rana = U.rany[e.ran],
          dmg = T.dmg * zlost * U.dmg * TYPY[e.typ].dmg;
        e.utok += dt / (T.sek * U.sek * TYPY[e.typ].sek);
        // rozběh nebo skok na Balroga
        const u = T.boss ? 3.8 : 2.1; // kde se zastaví
        if (U.skok && e.utok > U.skok[0] && e.utok < U.skok[1] && d > u) {
          const kus = Math.min(d - u, (T.boss ? 14 : 9) * dt);
          e.x += (T.boss ? Math.sin(e.uhel) : dx / d) * kus; // troll běží rovně, jde mu uhnout
          e.z += (T.boss ? Math.cos(e.uhel) : dz / d) * kus;
        }
        if (e.svihu < U.rany.length && e.utok >= U.rany[e.svihu] - 0.13) {
          e.svihu++;
          zvuk('skret_sek', { ...e, vyska: T.hlas, sila: T.boss ? 2.5 : 1 });
        }
        if (e.utok >= rana) {
          e.ran++;
          if (T.boss) {
            zvuk('dopad', { ...e, vyska: 0.7, sila: 1.6 });
            k.otres = Math.max(k.otres, 0.4);
          }
          if (d < T.dosah + 0.4 && k.y < (T.boss ? 2.2 : 1.1) && (!T.boss || Math.cos(Math.atan2(dx, dz) - e.uhel) > 0.4)) {
            const bylo = G.zB;
            zranBalroga(dmg, k.bTelo);
            if (G.zB < bylo) k.otres = Math.max(k.otres, 0.35);
          } else if (e.ran === 1 && G.nezr > 0 && k.dash > -0.2 && d < T.dosah * 1.7) {
            G.zar = 100;
            zvuk('uskok');
            text(k.bTelo[0], k.bTelo[1] - 60, 'Dokonalý úskok!', '#ffd24a');
          }
        }
        if (e.utok >= 1) {
          e.utok = -1;
          e.cd = T.cd * (0.8 + Math.random() * 0.8);
          if (Math.random() < 0.35) e.hrozi = e.cd * 0.8;
        }
      } else if (G.konec) jde = 0;
      else if (d > 45) jde = 0; // moc daleko: čeká
      else {
        const rozbeh = d > T.dosah - 0.25;
        if (rozbeh) jde = 1;
        // z dálky jen občas a jen ve stejné místnosti
        if (e.cd <= 0 && (!rozbeh || (d < (T.boss ? 12 : 5) && (!T.boss || d > 6) && e.m === kde && Math.random() < dt * (T.boss ? 0.7 : 1.2)))) {
          const U = vyberUtok(e, d, rozbeh);
          if (U) {
            e.druhUtoku = U;
            e.utok = e.ran = e.svihu = 0;
            jde = 0;
            if (Math.random() < 0.45) zvuk('skret_rev', { ...e, vyska: T.hlas, sila: T.boss ? 2 : 1 });
          }
        }
      }
      if (jde) {
        e.x += Math.sin(e.uhel) * e.v * dt;
        e.z += Math.cos(e.uhel) * e.v * dt;
      }
    }
    e.sek = e.dup >= 0 ? Math.min(0.62, (e.dup / DUP.priprava) * 0.62) : 0;
    e.beh += (jde - e.beh) * Math.min(1, dt * 9);
    e.faze = (e.faze + dt * (e.v * 2.6) / (T.boss ? 2.6 : 1)) % (Math.PI * 200);
    // rozestupy, ať nestojí v sobě ani v Balrogovi
    for (let j = 0; j < i; j++) {
      const f = nep[j],
        x = e.x - f.x,
        z = e.z - f.z,
        m = 0.9 + T.tl + f.T.tl,
        q = x * x + z * z;
      if (f.hp <= 0 || q > m * m || q < 1e-6) continue;
      const l = Math.sqrt(q),
        p = ((m - l) / l) * 0.5 * Math.min(1, dt * 12);
      if (!T.boss) {
        e.x += x * p;
        e.z += z * p;
      }
      if (!f.T.boss) {
        f.x -= x * p;
        f.z -= z * p;
      }
    }
    const blizko = T.boss ? 1.3 + T.tl : 1.9; // skřet nestojí v Balrogovi, ať je na něj vidět
    if (d < blizko && k.y < 1.5) {
      e.x -= (dx / d) * (blizko - d);
      e.z -= (dz / d) * (blizko - d);
    }
    if (e.stoji < 2.5) mimoPrekazky(D, e, T.r);
    // uvázl: zkusí druhou stranu, po chvíli překážkou projde
    if (jde && Math.hypot(e.x - x0, e.z - z0) < e.v * dt * 0.3) {
      const pred = e.stoji;
      e.stoji += dt;
      if (pred < 0.8 && e.stoji >= 0.8) e.strana *= -1;
    } else e.stoji = e.stoji > 2.5 && e.stoji < 3.5 ? e.stoji + dt : 0;
  }
  G.pravy = { siny: b.siny, sin: b.sin, zbyva: b.siny.reduce((s, q) => s + q.celkem - q.zabito, 0), kolo: b.kolo };
}
// troll navíc: dupnutí (kruh na zemi se plní, pak rána všem na zemi) a v půlce životů si zavolá skřety
function boss(k, e, d, dt) {
  const b = k.boj;
  if (!e.zavolal && e.hp < e.hpMax / 2) {
    e.zavolal = true;
    b.siny[e.sin].celkem += 8;
    for (const q of b.diry) if (q.sin === e.sin) q.ks += 4;
    zvuk('skret_rev', { ...e, vyska: 0.4, sila: 2.5 });
    napis(k, e, 'Volá skřety!', '#ffb060', 30);
  }
  if (e.dup < 0) {
    e.dupCd -= dt;
    if (e.dupCd > 0 || e.utok >= 0 || d > DUP.dosah || G.konec) return;
    e.dup = 0;
    zvuk('skret_rev', { ...e, vyska: 0.45, sila: 2.5 });
  }
  if ((e.dup += dt) < DUP.priprava) return;
  e.dup = -1;
  e.dupCd = DUP.cd;
  e.cd = 1;
  k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: DUP.dosah };
  k.otres = 1;
  zvuk('vlna_ohne', { ...e, vyska: 0.7, sila: 1.5 });
  if (d < DUP.dosah && k.y < 0.8) zranBalroga(DUP.dmg * (1 + 0.2 * (b.kolo - 1)), k.bTelo);
}
// kruh dupnutí na zemi pro kreslení: [x, z, poloměr, 0–1]
export const hrozba = b => {
  const e = b.nep.find(q => q.dup >= 0);
  return e ? [e.x, e.z, DUP.dosah, e.dup / DUP.priprava] : null;
};
