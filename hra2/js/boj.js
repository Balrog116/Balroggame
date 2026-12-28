/* Boj: skřeti a troll (vylézání z děr, běh, sek, odhození, smrt), postup síněmi, zásahy Balroga, označený nepřítel a kořist na zemi.
   Životy, měřič ohně, kombo a nabíjení jsou v souboj.js, Balrogovy hodnoty v hrdina.js, úrovně a věci v postava.js. Míry v metrech.
   Lokace buď je kruh (D.polomer), nebo řada místností za sebou (D.mistnosti, sudé = síně); z děr (D.diry) lezou skřeti, když se Balrog
   přiblíží, a v poslední síni čeká boss. Nová místa (mista.js) mají místnosti větvené, části D.saly = seznamy jejich místností a nepřátele
   ve skupinách, které spí, dokud Balrog nepřijde. Druhy nepřátel a obtížnost jsou v druhy.js, kouzla bossů v boss.js. */
import { NAVIC, PUL, SLEHY, uhelSlehu } from './bic.js';
import { chapadlaKrok, hlidacKrok, hlidacUmira, useknuto } from './hlidac.js';
import { HRDINA } from './hrdina.js';
import { P, dokonceno, odmena, xpNa, ziskej } from './postava.js';
import { def, losujDrop, losujTruhlu } from './predmety.js';
import { G, noveZivoty, text, uder, vysaj, zranBalroga } from './souboj.js';
import { neumre, odolnost } from './povahy.js';
import { bossKrok, hrozbyKrok, novaKouzla, strel, strelNa, strelyKrok } from './boss.js';
import { DRUHY } from './druhy.js';
import { LEZI, VSTANE, naraz, padSmrti, vyberSmrt } from './nepratele.js';
import { TYPY, nahodnyTyp, vyberUtok } from './utoky.js';
import { jiskry } from './jiskry.js';
import { MAX_SKRETU } from './sin.js';
import { DOTYK, S } from './stav.js';
import { nizka } from './vykon.js';
import { vyskaV } from './vyska.js';
import { zvuk } from './zvuky.js';

const NARAZ = () => (nizka() || DOTYK ? 22 : MAX_SKRETU - 6), // nejvíc živých najednou
  DIRA = { dosah: 20, za: 0.4, leze: 0.6 }, // kdy z díry začnou lézt, s mezi skřety, s než jeden vyleze
  NAJEDNOU = 3, // kolik obyčejných nepřátel útočí zároveň; ostatní krouží kolem a čekají
  BOSS_HP = 1.7, // střídání útoků, odveta a poprava zraňují víc než dřív samotný bič, bossové proto vydrží víc
  ZLOM = 3.4, // s, jak dlouho je velký nepřítel zlomený (ukazatel pod životy naplní meč, přískok, vlna a odveta)
  DUP = { priprava: 1.5, cd: 9, dosah: 9, dmg: 420 }; // dupnutí trolla: kruh na zemi, jde vyskočit nebo utéct

// jak silný má být hráč úrovně u: zranění a výdrž proti úrovni 1 (změřeno s rozumně rozdanými body a běžnými věcmi)
const cekaSilu = u => 1 + 0.195 * (u - 1),
  cekaVydrz = u => 2000 + 400 * (u - 1);
// kdo je na místo moc silný, tomu nepřátelé zčásti přidají (0–1 = o kolik), ať není ani první místo bez boje
const PRIDAJI = 0.7;
function srovnej(L) {
  const u = Math.max(2, L.uroven || 0),
    H = HRDINA,
    s = (H.poskozeni * (H.bic.dmg / 120 + H.mec.dmg / 520)) / cekaSilu(u),
    z = H.zivoty / (1 - H.odolnost) / cekaVydrz(u);
  return [Math.pow(Math.max(1, s), PRIDAJI), Math.pow(Math.max(1, z), PRIDAJI)];
}
export const novyBoj = (D0, klid, kolo = 1, L = {}) => {
  const D = { ...D0, kruhy: [...D0.kruhy], stromy: (D0.stromy || []).map(q => q.slice(0, 3)) }, // brány a pavučiny v boji přidávají a berou překážky
    diry = (D.diry || []).map(([x, z, ks]) => ({ x, z, ks, leze: false, za: 0, sin: mistnost(D, x, z, 0) >> 1 })),
    n = D.saly ? D.saly.length : D.mistnosti ? (D.mistnosti.length + 1) >> 1 : 0,
    siny = Array.from({ length: n }, (_, i) => ({ celkem: diry.reduce((s, d) => s + (d.sin === i ? d.ks : 0), 0), zabito: 0 }));
  if (n) siny[n - 1].celkem++; // boss
  // násobek všech ran (souboj.js) podle místa: v síních 1, v Mordoru 4,6; u bosse podle jeho vlastního čísla
  const [navicHp, navicRany] = srovnej(L);
  G.rany = (1 + ((L.sila || 1) - 1) * 2.4) * navicRany;
  const b = {
    D,
    klid, // ve městě se nebojuje
    nep: [],
    dropy: [], // kořist na zemi { id, x, z, t }
    kolo, // každé další kolo je těžší
    diry,
    siny,
    tabory: [], // nová místa: skupiny, které přijdou na svět, až bude Balrog blízko { druh, x, z, ks, sin }
    boss1: L.boss || 'troll',
    padlo: L.padlo,
    sila: (L.sila || 1) * navicHp, // o kolik mají nepřátelé místa víc životů
    bossHp: L.bossHp || 1, // vyladění bosse: životy a síla ran
    bossRany: L.bossRany || 1,
    vyuka: L.vyuka, // výuka: zkušenosti dá až boss, přesně na novou úroveň
    odmena: Math.max(1, Math.pow((L.uroven || 0) / 5, 2)), // těžší místo dá víc zkušeností, ať hráč stíhá příběh
    uroven: L.uroven || 0,
    sin: -1, // ve které síni Balrog je
    kde: 0, // poslední místnost, ve které byl (nad propastí platí dál)
    boss: false, // boss už přišel
    hotovo: false, // boss padl
    napis: null, // [malý, velký] nápis přes obrazovku
    // nebezpečí z kouzel (boss.js)
    hrozby: [],
    prstence: [],
    strely: [],
    pozary: [],
    oblaky: [],
    chapadla: [], // tvary chapadel Hlídače (chapadla.js)
    naVode: (x, z) => vTekutine(D, x, z) && b.jeUvnitr(x, z),
    jeUvnitr: (x, z) => uvnitr(D, x, z) && (!D.vysky || Math.abs(vyskaV(D, x, z) - b.vys) < 6),
    vys: 0, // výška země pod Balrogem (věže)
    privolej: (k, druh, ks, e) => privolej(k, druh, ks, e),
    strel: o => strel(b, o),
    // jeden nepřítel přesně na místo (výuka)
    pridej(druh, x, z) {
      const e = prijde(b, druh, x, z, Math.max(0, sinMista(D, x, z)));
      e.leze = e.y = 0;
      if (!e.T.stat) b.siny[e.sin].celkem++;
      return e;
    },
    hlaska: (k, e, s) => napis(k, e, s, '#ffb060', 30),
    // true jednou za s sekund (jm = kdo se ptá)
    takt(e, s, jm = 'takt') {
      const T = (e.takty ??= {});
      if (k_cas - (T[jm] ?? -9) < s) return false;
      T[jm] = k_cas;
      return true;
    },
    znaky: [], // co leží na zemi a sebere se přejitím { x, z, r, b, n, t, vezmi(k) } (čepel z Mohyl, athelas)
    // volné místo ve vzdálenosti od–doo od Balroga
    misto(k, od, doo) {
      for (let i = 0; i < 30; i++) {
        const u = Math.random() * 6.283,
          r = od + Math.random() * (doo - od),
          x = k.x + Math.sin(u) * r,
          z = k.z + Math.cos(u) * r;
        if (b.jeUvnitr(x, z) && !nadPropasti(D, x, z) && !D.kruhy.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 1.2)) return [x, z];
      }
      return [k.x, k.z];
    }
  };
  if (L.nepratele) osadnici(b, L);
  // truhly s pokladem ve slepých uličkách (3d/mista/truhly.py)
  b.truhly = (D.truhly || []).map(([x, z, uhel]) => {
    const e = prijde(b, 'truhla', x, z, 0);
    b.nep.pop(); // kreslí se s nepřáteli, ale nebojuje
    D.kruhy.push([x, z, 1, 0]);
    return Object.assign(e, { uhel, leze: 0, y: 0, truhla: true, akce: 'Otevřít truhlu', n: 'Truhla', vys: 2.7, otevrena: false, viko: 0 });
  });
  return b;
};
let k_cas = 0; // s, čas boje
export const hlas = (b, maly, velky) => (b.napis = [maly, velky]);

/* ---- místnosti ---- */
// kolik průchodů je z místnosti do místnosti a kudy se jde (místnosti, které se překrývají, spolu sousedí)
const grafy = new WeakMap();
function graf(M) {
  let g = grafy.get(M);
  if (g) return g;
  const n = M.length,
    vedle = M.map((a, i) => M.flatMap((b, j) => (i !== j && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1 ? [j] : [])));
  g = { dal: M.map(() => new Uint8Array(n).fill(99)), pres: M.map(() => new Uint8Array(n)) };
  for (let kam = 0; kam < n; kam++) {
    const fronta = [kam];
    g.dal[kam][kam] = 0;
    for (const a of fronta)
      for (const b of vedle[a])
        if (g.dal[b][kam] === 99) {
          g.dal[b][kam] = g.dal[a][kam] + 1;
          g.pres[b][kam] = a;
          fronta.push(b);
        }
  }
  grafy.set(M, g);
  return g;
}
// ve které místnosti bod je; na průchodu té, která je blíž k místnosti pred; -1 = v žádné
function mistnost(D, x, z, pred) {
  let nej = -1;
  const M = D.mistnosti;
  if (M) {
    const g = graf(M);
    for (let i = 0; i < M.length; i++) {
      const [a, b, c, d] = M[i];
      if (x >= a && x <= c && z >= b && z <= d && (nej < 0 || g.dal[i][pred] < g.dal[nej][pred])) nej = i;
    }
  }
  return nej;
}
const vObd = (L, x, z) => {
  for (const [a, b, c, d] of L) if (x >= a && x <= c && z >= b && z <= d) return true;
  return false;
};
// uvnitř místa, i nad propastí
const uvnitr = (D, x, z) => !D.mistnosti || vObd(D.mistnosti, x, z) || (!!D.vzduch && vObd(D.vzduch, x, z));
// je mezi dvěma místy volno (žádná stěna)?
function vidi(D, a, b) {
  if (!D.mistnosti) return true;
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z));
  if (D.vysky && Math.abs(vyskaV(D, a.x, a.z) - vyskaV(D, b.x, b.z)) > n * 0.45 + 1.5) return false; // jiné patro věže
  for (let i = 1; i < n; i++) if (!uvnitr(D, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
  return true;
}
// Balrog je v jiné místnosti: jde se k průchodu do té další
function pruchod(D, e, kam) {
  const [a, b] = [D.mistnosti[e.m], D.mistnosti[graf(D.mistnosti).pres[e.m][kam]]],
    stred = (p, q, u) => (q - p > 4 ? Math.max(p + 1.6, Math.min(q - 1.6, u)) : (p + q) / 2);
  return [stred(Math.max(a[0], b[0]), Math.min(a[2], b[2]), e.x), stred(Math.max(a[1], b[1]), Math.min(a[3], b[3]), e.z)];
}
// nad čím bod je; tvary viz misto.js: 3 a 5 propast, 4 pevná zem v ní, 2 tekutina
function vTvaru([t, ax, az, bx, bz, r], x, z) {
  if (t === 5) return x > ax && x < bx && z > az && z < bz;
  const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) < r;
}
export function nadPropasti(D, x, z) {
  let je = false;
  for (const t of D.tvary || []) {
    if (t[0] === 4 && vTvaru(t, x, z)) return false;
    if (!je && (t[0] === 3 || t[0] === 5)) je = vTvaru(t, x, z);
  }
  return je;
}
export const vTekutine = (D, x, z) => (D.tvary || []).some(t => t[0] === 2 && vTvaru(t, x, z));
export const vObdelniku = (L, x, z) => !!L && vObd(L, x, z);

// nová místa: rozestaví skupiny podle tabulky místa (mista.js) do místností každé části
function osadnici(b, L) {
  const { D } = b;
  const volno = (x, z, r) => !D.kruhy.some(p => p[3] !== 1 && Math.hypot(p[0] - x, p[1] - z) < p[2] + r) && !nadPropasti(D, x, z);
  L.nepratele.forEach((radek, sin) => {
    const M = D.saly[sin].map(i => D.mistnosti[i]),
      plochy = M.map(m => (m[2] - m[0]) * (m[3] - m[1])),
      vse = plochy.reduce((a, c) => a + c, 0),
      skupiny = [];
    for (const [druh, kolik] of Object.entries(radek)) {
      const T = DRUHY[druh],
        po = T.velky || T.mini ? 1 : T.strela ? 2 : 3;
      for (let n = kolik; n > 0; n -= po) skupiny.push([druh, Math.min(po, n)]);
      b.siny[sin].celkem += kolik;
    }
    for (const [druh, ks] of skupiny) {
      let nej = null,
        nv = -1;
      const r = DRUHY[druh].r + 0.6;
      for (let p = 0; p < 40; p++) {
        let q = Math.random() * vse,
          i = 0;
        while (i < M.length - 1 && (q -= plochy[i]) > 0) i++;
        const m = M[i],
          x = m[0] + 1.5 + r + Math.random() * Math.max(0, m[2] - m[0] - 3 - 2 * r),
          z = m[1] + 1.5 + r + Math.random() * Math.max(0, m[3] - m[1] - 3 - 2 * r);
        if (!volno(x, z, r)) continue;
        const v = Math.min(12, ...b.tabory.map(t => Math.hypot(t.x - x, t.z - z))) + (Math.hypot(x - L.start[0], z - L.start[1]) < 16 ? -20 : 0);
        if (v > nv) [nv, nej] = [v, [x, z]];
      }
      if (nej) b.tabory.push({ druh, x: nej[0], z: nej[1], ks, sin });
      else b.siny[sin].celkem -= ks;
    }
  });
  // brány, pavučiny a vajíčka mají místo dané mapou: [druh, x, z, úhel, šířka průchodu]
  for (const [druh, x, z, uhel, sirka] of D.veci || []) {
    const e = prijde(b, druh, x, z, sinMista(D, x, z));
    e.uhel = uhel;
    e.leze = 0;
    e.y = 0;
    e.zataras = [];
    if (druh === 'vrata')
      for (let s = -sirka / 2; s <= sirka / 2; s += 1.4) e.zataras.push([x + Math.cos(uhel) * s, z - Math.sin(uhel) * s, 1.25, 0]);
    D.kruhy.push(...e.zataras);
  }
}
const sinMista = (D, x, z) => {
  const m = mistnost(D, x, z, 0),
    i = D.saly ? D.saly.findIndex(s => s.includes(m)) : m >> 1;
  return Math.max(0, i);
};
// posila, kterou si boss přivolal: vyleze ze země kolem něj
function privolej(k, druh, ks, e) {
  const b = k.boj;
  for (let i = 0; i < ks && b.nep.length < MAX_SKRETU; i++) {
    let x = e.x,
      z = e.z;
    for (let p = 0; p < 12; p++) {
      const u = Math.random() * 6.283,
        r = e.T.tl + 3 + Math.random() * 6;
      x = e.x + Math.sin(u) * r;
      z = e.z + Math.cos(u) * r;
      if (b.jeUvnitr(x, z) && mistnost(b.D, x, z, 0) >= 0 && !nadPropasti(b.D, x, z)) break;
    }
    const n = prijde(b, druh, x, z, e.sin);
    n.hp = n.hpMax *= 0.7;
    b.siny[e.sin].celkem++;
    zvuk('leze', n);
  }
}

const STEJNE = { v: 1, dmg: 1, sek: 1 },
  TYP = { mec: 0, obe: 1, kopi: 0, luk: 0 };
function prijde(b, druh, x, z, sin) {
  const T = DRUHY[druh],
    typ = T.model || T.boss ? TYP[T.postoj] || 0 : nahodnyTyp(),
    N = T.model || T.boss ? STEJNE : TYPY[typ],
    hp = (T.hp + T.hpVlna * (sin + 1)) * (1 + 0.35 * (b.kolo - 1)) * b.sila * (T.boss ? b.bossHp * BOSS_HP : 1);
  if (druh === b.boss1) G.rany *= b.bossRany;
  const e = {
    N,
    T,
    druh,
    typ, // 0 meč a štít, 1 sekera, 2 dýky (nepratele.js)
    sit: T.sTrollem ? 'troll' : T.model || (T.boss ? druh : druh + typ), // tvar v sin.js
    sit2: T.sTrollem ? T.model : null, // druhý tvar přes první (zbroj)
    spi: false, // čeká, až Balrog přijde blíž
    kouzla: T.kouzla ? novaKouzla(T) : null, // s do dalšího použití
    kouzliCd: 2,
    uroven: b.uroven + b.kolo * 2 - 1 + sin,
    sin, // ke které síni patří (ukazatel postupu)
    m: -1, // místnost, ve které je
    leze: T.boss ? 0 : DIRA.leze, // s, než vyleze z díry
    x,
    y: T.boss ? 0 : -1.8,
    z,
    uhel: Math.PI,
    hp,
    hpMax: hp,
    v: T.v * (T.boss ? 1 : (0.85 + Math.random() * 0.4) * N.v),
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
    zlom: 0, // 0–1 u velkých: plný = zlomený, dá se popravit mečem
    rozbity: 0, // s, jak dlouho ještě je zlomený
    popraven: false,
    tezky: false, // právě chystá těžkou ránu (žlutý kruh)
    zeton: false, // smí útočit, jinak krouží
    kr: 0, // 0–1 jak moc krouží (póza)
    blok: 0, // s, jak dlouho se kryje štítem nebo zbraní
    odBice: 0, // kolikrát po sobě ho trefil bič: štítař se začne krýt
    odBiceT: 0,
    uskok: 0, // s odskoku dozadu, po tu dobu ho meč mine
    uskokCd: 2,
    strach: 0, // s útěku
    balSe: false,
    smrt: 0, // jak umírá (nepratele.js)
    srazT: -1, // s od dopadu po vyhození: leží a vstává
    vzlet: -1, // 0–1 let vzduchem po vyhození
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
  };
  b.nep.push(e);
  return e;
}
// postup síněmi: nápis při vstupu, skřeti z děr poblízku, boss v poslední síni
function postup(k, dt) {
  const b = k.boj,
    { D } = b,
    m = mistnost(D, k.x, k.z, 0),
    posledni = b.siny.length - 1;
  if (D.saly) return postupMista(k);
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
// totéž v nových místech
function postupMista(k) {
  const b = k.boj,
    { D } = b,
    posledni = b.siny.length - 1,
    s = D.saly.findIndex(L => L.includes(b.kde));
  if (s > b.sin) {
    b.sin = s;
    if (s) {
      hlas(b, k.nazev + (b.kolo > 1 ? ' · kolo ' + b.kolo : ''), k.siny[s]);
      zvuk('vlna_zacina');
    }
  }
  const [bx, bz] = D.boss;
  if (s === posledni && !b.boss && Math.hypot(k.x - bx, k.z - bz) < 30) {
    b.boss = true;
    const e = prijde(b, b.boss1, bx, bz, posledni);
    hlas(b, 'Boss', e.T.n);
    zvuk('posledni_vlna');
    zvuk('skret_rev', { x: bx, z: bz, vyska: e.T.hlas, sila: 2.5 });
    S.tempo = 1.06;
  }
  let volnych = Math.min(MAX_SKRETU - b.nep.length, NARAZ() - b.nep.filter(e => e.hp > 0 && !e.T.stat).length);
  for (const t of b.tabory) {
    if (t.ks > volnych || Math.hypot(t.x - k.x, t.z - k.z) > 36 || (D.vysky && Math.abs(vyskaV(D, t.x, t.z) - b.vys) > 12)) continue;
    for (let i = 0; i < t.ks; i++) {
      const u = i * 2.1 + t.x,
        r = i || t.ks > 1 ? 1 + DRUHY[t.druh].tl * 0.6 : 0,
        e = prijde(b, t.druh, t.x + Math.sin(u) * r, t.z + Math.cos(u) * r, t.sin);
      e.leze = e.y = 0;
      e.uhel = Math.random() * 6.283;
      e.spi = true;
    }
    volnych -= t.ks;
    t.ks = 0;
  }
  if (b.tabory.length) b.tabory = b.tabory.filter(t => t.ks > 0);
}
// probudí nepřítele i ty, co stojí u něj
function vzbud(k, e, dal = true) {
  if (!e.spi) return;
  e.spi = false;
  e.cd = 0.3 + Math.random() * 0.6;
  if (!dal) return;
  zvuk('skret_rev', { ...e, vyska: e.T.hlas });
  for (const f of k.boj.nep) if (f.spi && Math.hypot(f.x - e.x, f.z - e.z) < 9) vzbud(k, f, false);
}
const kUhlu = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // nejkratší cesta z úhlu a do b
// směr k Balrogovi; stojí-li v cestě sloup, míří na jeho okraj (stranu si drží, dokud ho neobejde)
function cesta(D, e, dx, dz, d) {
  const u = Math.atan2(dx, dz);
  let nej = null,
    nl = 0,
    na = Math.min(d, 5);
  for (const p of D.kruhy) {
    if (p[3] === 1) continue;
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
// letec = Balrog: smí i nad propast (D.vzduch)
export function mimoPrekazky(D, o, r, vyska = 0, letec = false) {
  for (const [x, z, kr, volne] of D.kruhy) {
    if (volne === 1 || (volne && letec)) continue; // díra v zemi: jde se přes ni; 2 = drží jen nepřátele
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
    for (const [a, b, c, d] of letec && D.vzduch ? [...D.mistnosti, ...D.vzduch] : D.mistnosti) {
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
// sila = jak moc ránu tělo ucítí, bokem = z které strany šla čepel (−1 až 1)
let ted = ''; // čím Balrog právě bije (bic, mec, mec3, zriceni, priskok, pritah, vlna, ohen, vir, trhlina, udun): zbroj a slabiny bossů v povahy.js
export function zranE(k, e, n, tise = false, ohen = false, sila = 0.6, bokem = 0) {
  if (e.hp <= 0 || G.konec) return 0;
  if (ohen) n *= e.T.ohen || 1;
  vzbud(k, e);
  n *= HRDINA.poskozeni * (e.rozbity > 0 ? 1.6 : 1);
  if (Math.random() < HRDINA.kriticky) {
    n *= 5;
    napis(k, e, 'KRITICKÝ ZÁSAH!', '#ff3a1a', 34);
    zvuk('kriticky', e);
  }
  if (e.T.boss) n = odolnost(k, e, n, ted);
  if (n <= 0) return 0;
  e.hp -= n;
  e.hit = 0.15;
  if (e.hp <= 0 && e.T.boss && neumre(k, e)) return n;
  const smer = Math.atan2(e.x - k.x, e.z - k.z) + bokem * 0.9;
  if (!tise) naraz(e, smer, sila);
  if (e.hp <= 0 && !T_stat(e)) {
    e.smrt = vyberSmrt(e, Math.cos(smer - e.uhel) > 0.3, sila > 1.3);
    e.pad0 = e.pad;
  }
  vysaj(Math.min(n, e.hp + n));
  if (!tise) napis(k, e, '−' + Math.round(n), '#ffb060');
  if (e.hp <= 0) padl(k, e);
  return n;
}
const T_stat = e => !!e.T.stat;
function padl(k, e) {
  const b = k.boj,
    { T } = e,
    sila = 1 + 0.3 * (b.kolo - 1),
    xp = b.vyuka ? (T.boss ? xpNa(P.uroven) - P.xp : 0) : Math.round((T.xp + e.sin + 1) * sila * b.odmena),
    zlato = Math.round(T.zlato * sila * (1 + b.uroven / 15) * (0.7 + Math.random() * 0.6) * HRDINA.zlato);
  e.hp = 0;
  e.smrtT = 0;
  e.utok = e.dup = -1;
  if (e.zataras) {
    b.D.kruhy = b.D.kruhy.filter(p => !e.zataras.includes(p));
    if (T.vypusti) for (let i = 0; i < T.vypusti[1]; i++) privolej(k, T.vypusti[0], 1, e);
  } else if (T.ohebne) useknuto(k, e);
  else if (b.siny[e.sin]) b.siny[e.sin].zabito++;
  G.zabito++;
  G.xp += xp;
  G.zlato += zlato;
  zvuk(T.stat ? 'dopad' : 'skret_smrt', { ...e, vyska: T.hlas, sila: T.boss ? 2 : 1 });
  if (T.boss) {
    k.otres = 1;
    zvuk('dopad', { vyska: 0.6 });
    zvuk('vyhra');
    S.tempo = 1;
    b.hotovo = true;
    hlas(b, b.padlo || 'Boss padl', k.vitez || 'Síně jsou tvoje');
    dokonceno(k.lokace, b.kolo);
    b.hrozby.length = b.prstence.length = b.strely.length = b.znaky.length = 0;
    k.tmaT = k.obracene = k.bezMece = k.krvaci = 0;
    e.skryt = false;
  }
  const povysil = odmena(xp, zlato);
  if (povysil) {
    G.uroven += povysil;
    noveZivoty(true);
    hlas(b, 'Nový bod schopností i pasivek', 'Úroveň ' + P.uroven);
    zvuk('vlna_hotova');
  }
  const L = T.bezKoristi ? [] : losujDrop({ boss: T.boss ? e.druh : T.mini && 'mini', stat: T.stat, ma: [...P.veci, ...b.dropy].map(v => v.id) });
  L.forEach((id, i) => {
    const u = i * 2.4 + e.uhel,
      r = L.length > 1 ? 1.6 : 0,
      d = { id, x: e.x + Math.sin(u) * r, z: e.z + Math.cos(u) * r, t: 0 };
    mimoPrekazky(b.D, d, 1.2);
    b.dropy.push(d);
  });
  if (L.length) zvuk('drop_padl');
}
// truhla se otevře tlačítkem, nebo když ji Balrog trefí
export function otevriTruhlu(k, e) {
  if (e.otevrena) return;
  e.otevrena = true;
  const b = k.boj,
    { zlato, veci } = losujTruhlu(b.uroven + (b.kolo - 1) * 3, [...P.veci, ...b.dropy].map(v => v.id)),
    z = Math.round(zlato * HRDINA.zlato);
  odmena(0, zlato);
  G.zlato += z;
  napis(k, e, `+ ${z} zlata`, '#ffd24a', 30);
  veci.forEach((id, i) => b.dropy.push({ id, x: e.x + Math.sin(e.uhel) * 2 + i * 0.9, z: e.z + Math.cos(e.uhel) * 2, t: -0.4 }));
  zvuk('dopad', { ...e, vyska: 1.5, sila: 0.7 });
  zvuk('drop_padl');
}
const truhlyRana = (k, dosah) => {
  for (const e of k.boj.truhly) if (!e.otevrena && daleko(k, e) < dosah) otevriTruhlu(k, e);
};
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
  if (prerus && e.T.vaha > 0.3) {
    e.utok = -1;
    e.tezky = false;
  }
};
// Kdo má štít nebo pevnou zbraň, umí se krýt: bič po krytu sklouzne, meč ho prorazí a těžké rány ho shodí. Vrací násobek zranění
function kryt(k, e, co) {
  if (!(e.blok > 0) || Math.cos(Math.atan2(k.x - e.x, k.z - e.z) - e.uhel) < 0.25) return 1;
  const kde = [e.x + (k.x - e.x) * 0.25, e.y + e.T.vys * 0.55, e.z + (k.z - e.z) * 0.25];
  if (co === 'bic' || co === 'mec') {
    jiskry(k, ...kde, co === 'bic' ? 5 : 9, [1.6, 1.1, 0.5]);
    zvuk('mec_zasah', { ...e, vyska: 1.7, sila: 0.7 });
    if (co === 'mec' && (e.blok -= 0.9) <= 0) return prorazil(k, e);
    if (k_cas - (e.krytT ?? -9) > 0.7) {
      e.krytT = k_cas;
      napis(k, e, 'Kryje se', '#b9c4d6', 14);
    }
    return co === 'bic' ? 0.12 : 0.45;
  }
  return prorazil(k, e);
}
function prorazil(k, e) {
  e.blok = 0;
  omrac(e, 1.5);
  naraz(e, Math.atan2(e.x - k.x, e.z - k.z), 1.6);
  napis(k, e, 'Kryt proražen!', '#ffd24a', 30);
  jiskry(k, e.x, e.y + e.T.vys * 0.55, e.z, 14, [2, 1.3, 0.5]);
  G.zar = Math.min(100, G.zar + 10);
  return 1.3;
}
// mrštní nepřátelé uhnou, když Balrog napřáhne meč
export function bojNapreh(k) {
  for (const e of k.boj.nep)
    if (e.hp > 0 && e.T.mrstny && e.uskokCd <= 0 && e.utok < 0 && !(e.stun > 0) && daleko(k, e) < HRDINA.mec.dosah && vpredu(k, e) > 0.5 && Math.random() < e.T.mrstny) odskoc(k, e);
}
function odskoc(k, e) {
  const u = Math.atan2(e.x - k.x, e.z - k.z) + (Math.random() - 0.5) * 1.2;
  e.ox = Math.sin(u) * 15;
  e.oz = Math.cos(u) * 15;
  e.uskok = 0.4;
  e.uskokCd = 3.5 + Math.random() * 2;
}
const omrac = (e, s) => (e.stun = Math.max(e.stun, e.T.boss || e.T.mini || e.T.stat ? 0 : e.T.velky ? s * 0.4 : s));
const zivi = k => k.boj.nep.filter(e => e.hp > 0);
export const daleko = (k, e) => Math.max(0, Math.hypot(e.x - k.x, e.z - k.z) - e.T.tl) + Math.max(0, e.y - k.y - 3) + (k.D.vysky && Math.abs(vyskaV(k.D, e.x, e.z) - k.boj.vys) > 5 ? 99 : 0); // k tělu nepřítele (letícímu je třeba vyskočit)
const vpredu = (k, e) => Math.cos(Math.atan2(e.x - k.x, e.z - k.z) - k.uhel); // 1 = přímo před Balrogem
// nejbližší nepřítel do vzdálenosti; přednost má označený a ten, na kterého Balrog kouká. pred = nejmenší vpredu()
export function nejblizsi(k, dosah, pred = -1) {
  let nej = null,
    dn = 1e9;
  for (const e of zivi(k)) {
    const d = daleko(k, e),
      c = vpredu(k, e);
    if (d > dosah || c < pred || !vidi(k.D, k, e)) continue;
    const v = d + (1 - c) * 3 - (e === k.oznac ? 100 : 0) + (e.T.stat ? 6 : 0);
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
// bič (E): tři šlehy. První dva jdou výsečí 90° před Balrogem a zraní každého, až když přes něj bič přejde (dráha uhelSlehu v bic.js),
// třetí práskne rovně dopředu, dosáhne dál, omráčí a zapálí. s = k.sleh { t, druh, uhel, strana, cislo, trefa, n }
const SILA_SLEHU = [1.25, 1.25, 2.3];
export function bojSleh(k, s) {
  ted = 'bic';
  const tezky_ = s.druh === 2,
    R = HRDINA.bic.dosah + (tezky_ ? NAVIC : 0),
    kde = tezky_ ? 9 : uhelSlehu(s.t);
  if (k.y > 3.2 || (tezky_ && s.t < SLEHY[2].zasah)) return;
  if (!s.truhly && s.t > SLEHY[s.druh].zasah - 0.05) {
    s.truhly = true;
    for (const e of k.boj.truhly) if (!e.otevrena && daleko(k, e) < R && Math.abs(kUhlu(s.uhel, Math.atan2(e.x - k.x, e.z - k.z))) < PUL) otevriTruhlu(k, e);
  }
  for (const e of zivi(k)) {
    if (e.sleh === s.cislo) continue;
    const d = daleko(k, e);
    if (d > R) continue;
    const dx = e.x - k.x,
      dz = e.z - k.z,
      l = Math.hypot(dx, dz) || 0.1,
      u = kUhlu(s.uhel, Math.atan2(dx, dz));
    if (tezky_) {
      if (Math.cos(u) * l < -0.4 || Math.abs(Math.sin(u) * l) > 1.25 + e.T.tl) continue;
    } else if (Math.abs(u) > PUL + Math.asin(Math.min(1, (e.T.tl + 0.35) / l)) && !(d < 0.8 && Math.abs(u) < 1.9)) continue;
    else if (u * s.strana > kde) continue; // bič u něj ještě není
    e.sleh = s.cislo;
    if (!s.trefa++) {
      kombo();
      s.n = sUderem(k, 'bic');
      zvuk('zasah', { sila: tezky_ ? 1.25 : 0.95, vyska: tezky_ ? 0.8 : 1 }); // jeden zvuk za švih, i když trefí víc skřetů
      k.otres = Math.max(k.otres, tezky_ ? 0.55 : 0.25);
      kopni(k, s.uhel + (tezky_ ? 0 : s.strana * 0.9), tezky_ ? 0.4 : 0.16);
      if (tezky_) k.stop = Math.max(k.stop, 0.07);
    }
    const kr = kryt(k, e, 'bic');
    zranE(k, e, HRDINA.bic.dmg * SILA_SLEHU[s.druh] * s.n * kr, false, false, kr < 1 ? 0.15 : tezky_ ? 1.3 : 0.55, tezky_ ? 0 : s.strana * 0.9);
    if (kr === 1) {
      zlom(k, e, (tezky_ ? 0.04 : 0.014) * s.n);
      odhod(k, e, tezky_ ? 6 : 2.5, tezky_);
      if (tezky_) omrac(e, 0.6), (e.hori = 1);
      G.zar = Math.min(100, G.zar + (tezky_ ? 5 : 3));
      jiskry(k, e.x, e.y + e.T.vys * 0.6, e.z, tezky_ ? 10 : 5, [1.9, 0.6, 0.14], tezky_ ? 0 : s.strana * 1.2);
    }
    e.odBiceT = 2.5;
    if (e.T.kryje && ++e.odBice >= 2 && e.utok < 0 && !(e.stun > 0) && !(e.blok > 0) && Math.random() < 0.6) {
      e.blok = 1.6 + Math.random();
      e.odBice = 0;
    }
  }
}
// násobek zranění za střídání a odvetu, odvetu ohlásí
function sUderem(k, co) {
  const odveta = G.odveta > 0,
    n = uder(co);
  if (odveta) {
    text(k.bTelo[0], k.bTelo[1] - 90, 'Odveta!', '#ffd24a');
    k.stop = 0.09;
  }
  return n;
}
// velcí nepřátelé: rány plní ukazatel zlomení; plný = klesnou, berou víc a meč je popraví
const veliky = e => !e.T.stat && (e.T.boss || e.T.mini || e.T.velky);
function zlom(k, e, n) {
  if (!veliky(e) || e.hp <= 0 || e.rozbity > 0) return;
  e.zlom = Math.min(1, e.zlom + n * (e.T.boss ? 1 : 1.8));
}
function rozbij(k, e) {
  e.rozbity = e.stun = ZLOM;
  e.popraven = false;
  e.utok = e.dup = -1;
  e.kouzli = null;
  e.y = 0;
  k.stop = 0.14;
  k.otres = 1;
  napis(k, e, 'ZLOMEN! Dobij ho mečem', '#ffe08a', 30);
  zvuk('dopad', { ...e, vyska: 0.6, sila: 2 });
  zvuk('skret_rev', { ...e, vyska: e.T.hlas * 0.8, sila: 2 });
}
function poprava(k, e) {
  if (!(e.rozbity > 0) || e.popraven || e.hp <= 0) return;
  e.popraven = true;
  napis(k, e, 'POPRAVA', '#ff3a1a', 60);
  k.stop = 0.2;
  k.otres = 1;
  zvuk('kriticky', e);
  zranE(k, e, (e.hpMax * (e.T.boss ? 0.06 : 0.45)) / HRDINA.poskozeni / 1.6);
  k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 5 };
}
// meč (2): tři rány po sobě; třetí je nejtěžší, seká kolem dokola a malé nepřátele vyhodí do vzduchu
const RANY = [0.5, 0.56, 1.2];
export function bojMec(k, rana = 0) {
  ted = rana === 2 ? 'mec3' : 'mec';
  if (k.y > 4) return;
  truhlyRana(k, HRDINA.mec.dosah);
  let trefa = false,
    n = RANY[rana];
  const posledni = rana === 2;
  const odkud = posledni ? 0.4 : -k.mecStrana;
  for (const e of zivi(k)) {
    if (e.uskok > 0) continue;
    if (daleko(k, e) > HRDINA.mec.dosah + (posledni ? 0.6 : 0) || (vpredu(k, e) < (posledni ? -0.3 : 0.45) && daleko(k, e) > 1)) continue;
    if (!trefa) {
      kombo();
      if (rana !== 1) n *= sUderem(k, posledni ? 'mec3' : 'mec');
    }
    trefa = true;
    const kr = kryt(k, e, posledni ? 'mec3' : 'mec');
    zranE(k, e, HRDINA.mec.dmg * n * kr, false, false, kr < 1 ? 0.4 : posledni ? 2 : 1.25, odkud);
    jiskry(k, e.x, e.y + e.T.vys * 0.55, e.z, posledni ? 12 : 8, [2.2, 0.8, 0.2], odkud);
    if (kr < 1) {
      odhod(k, e, 3);
      continue;
    }
    odhod(k, e, posledni ? 13 : 5);
    omrac(e, posledni ? 1.1 : 0.7);
    if (posledni) vyhod(e);
    zlom(k, e, (posledni ? 0.15 : 0.06) * Math.min(2, n / RANY[rana]));
    poprava(k, e);
    G.zar = Math.min(100, G.zar + (posledni ? 6 : 3));
  }
  if (trefa) k.stop = Math.max(k.stop, posledni ? 0.12 : 0.055);
  if (trefa) kopni(k, k.uhel - odkud * 0.8, posledni ? 0.55 : 0.28);
  if (trefa) zvuk('mec_zasah', posledni ? { vyska: 0.8, sila: 1.2 } : {});
  zvuk('dopad', { sila: trefa ? 0.45 : 0.7, vyska: 0.8 });
  k.otres = Math.max(k.otres, trefa ? 0.5 : 0.25);
}
// ťukne do kamery ve směru rány
export const kopni = (k, uhel, sila) => {
  k.kopX = Math.sin(uhel) * sila;
  k.kopZ = Math.cos(uhel) * sila;
};
const vyhod = e => !veliky(e) && !e.T.stat && e.vzlet < 0 && e.T.vaha > 0.3 && (e.vzlet = 0);
// meč ve vzduchu: Balrog se zřítí i s čepelí do země
export function bojZreceni(k, vyska) {
  ted = 'zriceni';
  const R = 4.6 + Math.min(1.6, vyska * 0.3);
  let trefa = false,
    n = 0.8 + Math.min(0.7, vyska * 0.12);
  for (const e of zivi(k)) {
    if (daleko(k, e) > R) continue;
    if (!trefa) {
      kombo();
      n *= sUderem(k, 'zriceni');
    }
    trefa = true;
    zranE(k, e, HRDINA.mec.dmg * n * kryt(k, e, 'zriceni'), false, false, 1.8);
    jiskry(k, e.x, 0.8, e.z, 8, [2.2, 0.8, 0.2]);
    odhod(k, e, 9);
    omrac(e, 1);
    vyhod(e);
    zlom(k, e, 0.2);
    poprava(k, e);
    G.zar = Math.min(100, G.zar + 5);
  }
  k.vlna = { x: k.x, z: k.z, r: 0.5, v: 0, dosah: R };
  k.otres = Math.max(k.otres, 0.85);
  if (trefa) k.stop = Math.max(k.stop, 0.1);
  zvuk('dopad', { sila: 1.5, vyska: 0.65 });
  if (trefa) zvuk('mec_zasah', { vyska: 0.75, sila: 1.2 });
}
// dopad přískoku (1)
export function bojPriskok(k, e) {
  ted = 'priskok';
  if (e.hp <= 0) return;
  zvuk('zasah', e);
  zranE(k, e, HRDINA.priskok.dmg * sUderem(k, 'priskok') * kryt(k, e, 'priskok'), false, false, 1.5);
  jiskry(k, e.x, e.y + e.T.vys * 0.5, e.z, 10, [2.2, 0.8, 0.2]);
  kopni(k, k.uhel, 0.35);
  zlom(k, e, 0.12);
  omrac(e, 1);
  k.otres = Math.max(k.otres, 0.4);
}
// natažený bič (Q): 1. omotá nepřítele vpředu, 2. Balrog cukne a přitáhne ho, 3. pustí ho a zraní (časy řídí hra.js, LANO)
export function bojPritah(k) {
  const e = nejblizsi(k, HRDINA.pritah.dosah, 0.4);
  if (!e) return false;
  zvuk('obmotani', e);
  if (!tezky(e)) {
    e.utok = -1;
    e.ox = e.oz = 0;
    omrac(e, 1.8);
  }
  return e;
}
const tezky = e => e.T.boss || e.T.stat || e.T.mini || e.T.vaha < 0.15;
export function bojCukni(k, e) {
  zvuk('cuknuti');
  k.otres = Math.max(k.otres, 0.35);
  if (tezky(e)) napis(k, e, 'Je moc těžký!', '#ffe680', 30);
  else e.pritah = 0.4;
}
export function bojPust(k, e) {
  ted = 'pritah';
  e.pritah = 0;
  zvuk('zasah', { ...e, vyska: 0.9 });
  zranE(k, e, 60 * sUderem(k, 'pritah') * kryt(k, e, 'pritah'), false, false, 1.2);
  zlom(k, e, 0.05);
}
// tlaková vlna z plného ohnivého ukazatele
export function bojVlna(k) {
  ted = 'vlna';
  const n = sUderem(k, 'vlna');
  for (const e of zivi(k)) {
    if (daleko(k, e) > HRDINA.vlna.dosah) continue;
    kryt(k, e, 'vlna');
    zranE(k, e, HRDINA.vlna.dmg * n, false, true, 2.2);
    zlom(k, e, 0.25);
    vyhod(e);
    odhod(k, e, 15);
    omrac(e, 1.2);
    e.hori = 1;
  }
  k.vlna = { x: k.x, z: k.z, r: 0.5, v: 0, dosah: HRDINA.vlna.dosah };
  k.otres = 0.9;
}
// živí nepřátelé v dosahu, na které vidí (terče hořících kamenů)
export const terce = (k, dosah) => zivi(k).filter(e => !e.T.ohebne && daleko(k, e) < dosah && vidi(k.D, k, e)).sort((a, b) => daleko(k, a) - daleko(k, b));
// 5: ohnivý vír vtahuje a pálí všechny kolem (schopnosti.js), konec = poslední rána je rozmetá
export function bojVir(k, konec) {
  ted = 'vir';
  const { dosah, dmg } = HRDINA.vir;
  let n = 0;
  truhlyRana(k, dosah);
  for (const e of zivi(k)) {
    const d = daleko(k, e);
    if (d > dosah + (konec ? 1 : 0)) continue;
    if (!n++) {
      if (G.posledni[0] !== 'vir') uder('vir');
      kombo();
      zvuk('zasah', { vyska: konec ? 0.75 : 0.95, sila: konec ? 1.2 : 0.8 });
    }
    zranE(k, e, dmg * (konec ? 2.5 : 1), false, true, konec ? 2.2 : 0.4, konec ? 0 : 1.2);
    jiskry(k, e.x, e.y + e.T.vys * 0.55, e.z, konec ? 8 : 3, [1.9, 0.6, 0.14], 1.4);
    e.hori = 1;
    zlom(k, e, konec ? 0.12 : 0.02);
    if (konec) {
      odhod(k, e, 15);
      omrac(e, 1.1);
      vyhod(e);
    } else {
      odhod(k, e, d > 1.6 ? -7 : 0, e.T.vaha > 0.5); // táhne je k Balrogovi
      omrac(e, 0.32);
    }
  }
  if (konec) (k.stop = Math.max(k.stop, n ? 0.09 : 0)), (k.otres = Math.max(k.otres, 0.8));
}
// 6: trhlina t = { x, z, uhel } mezi od a po metry od Balroga; puka = právě praská (velká rána), jinak jen pálí
export function bojTrhlina(k, t, od, po, puka) {
  ted = 'trhlina';
  const s = Math.sin(t.uhel),
    c = Math.cos(t.uhel);
  for (const e of zivi(k)) {
    const dx = e.x - t.x,
      dz = e.z - t.z,
      a = dx * s + dz * c;
    if (a < (od ? od : -0.5) - e.T.tl || a > po + 1 + e.T.tl || Math.abs(dx * c - dz * s) > 1.7 + e.T.tl) continue;
    if (!puka) {
      if (e.vzlet < 0) zranE(k, e, HRDINA.trhlina.dmg * 0.07, false, true, 0.2);
      e.hori = 1;
      continue;
    }
    if (e.trhlina === t) continue;
    e.trhlina = t;
    if (!t.trefa) {
      t.trefa = true;
      t.n = sUderem(k, 'trhlina');
      kombo();
      k.stop = Math.max(k.stop, 0.08);
    }
    kryt(k, e, 'trhlina');
    zranE(k, e, HRDINA.trhlina.dmg * t.n, false, true, 2);
    zlom(k, e, 0.2);
    omrac(e, 1.3);
    vyhod(e);
    e.hori = 1;
    zvuk('zasah', { ...e, vyska: 0.8 });
  }
}
// 7: dopad hořícího kamene m = { x, z } a závěrečný výbuch
export function bojMeteor(k, m) {
  ted = 'udun';
  for (const e of zivi(k)) {
    const d = Math.hypot(e.x - m.x, e.z - m.z) - e.T.tl;
    if (d > HRDINA.udun.kamen || Math.abs(vyskaV(k.D, e.x, e.z) - k.boj.vys) > 5) continue;
    if (G.posledni[0] !== 'udun') uder('udun');
    zranE(k, e, HRDINA.udun.dmg, false, true, 1.4);
    zlom(k, e, 0.03);
    omrac(e, 0.8);
    vyhod(e);
    e.hori = 1;
  }
  k.otres = Math.max(k.otres, 0.35);
}
export function bojZkaza(k) {
  ted = 'udun';
  truhlyRana(k, HRDINA.udun.dosah);
  for (const e of zivi(k)) {
    if (daleko(k, e) > HRDINA.udun.dosah) continue;
    kryt(k, e, 'udun');
    zranE(k, e, HRDINA.udun.dopad, false, true, 2.4);
    zlom(k, e, 0.2);
    omrac(e, 1.4);
    vyhod(e);
    odhod(k, e, 14);
    e.hori = 1;
  }
  kombo();
  k.vlna = { x: k.x, z: k.z, r: 0.5, v: 0, dosah: HRDINA.udun.dosah };
}
// dopad z výšky (m)
export function bojDopad(k, vyska) {
  ted = '';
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
  ted = 'ohen';
  if (k.tma > 0.25) (k.tma = Math.max(0.25, k.tma - dt * 2)), (k.tmaT = Math.min(k.tmaT, 1)); // plamen rozežene tmu
  const s = Math.sin(k.uhel),
    c = Math.cos(k.uhel),
    d = HRDINA.ohen.delka + 1.4;
  // stromy a sítě v kuželu chytnou
  for (const q of k.D.stromy || []) {
    if (q[3] > 0) continue;
    const dx = q[0] - k.x,
      dz = q[1] - k.z,
      a = dx * s + dz * c;
    if (a > 0 && a < d + 1 && Math.abs(dx * c - dz * s) < 1.2 + a * 0.3 && k.boj.pozary.length < 40) {
      q[3] = 1; // hoří, podruhé už ne
      for (let i = 0; i < 3; i++) k.boj.pozary.push({ x: q[0], y: i * 1.7, z: q[1], r: 1.1 + q[2] * 0.4, t: 9 + i, pali: !i });
    }
  }
  for (const e of zivi(k)) {
    const dx = e.x - k.x,
      dz = e.z - k.z,
      a = dx * s + dz * c;
    if (a < 0.2 || a > d + e.T.tl || k.y > 4 || Math.abs(dx * c - dz * s) > 0.7 + e.T.tl + a * 0.24 * HRDINA.ohen.sire) continue;
    e.hori = 1;
    if ((e.pal += dt) < 0.12) continue;
    e.pal = 0;
    if (G.posledni[0] !== 'ohen') uder('ohen');
    zlom(k, e, 0.004);
    e.palS += zranE(k, e, HRDINA.ohen.dmg, true, true);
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
  k_cas += dt;
  if (D.vysky) b.vys = vyskaV(D, k.x, k.z);
  for (const d of b.dropy) d.t += dt;
  for (const e of b.truhly) if (e.otevrena && e.viko > -1.75) e.viko = Math.max(-1.75, e.viko - dt * 4.5);
  if (!G.konec) {
    seber(k);
    postup(k, dt);
  }
  if (k.oznac && k.oznac.hp <= 0) k.oznac = null;
  if (D.saly) {
    const m = mistnost(D, k.x, k.z, b.kde);
    if (m >= 0) b.kde = m;
  }
  if (D.mistnosti) {
    b.znaky = b.znaky.filter(q => {
      if (q.t !== undefined && (q.t -= dt) <= 0) return false;
      if (Math.hypot(q.x - k.x, q.z - k.z) > q.r + 0.6 || k.y > 2.5) return true;
      q.vezmi(k);
      zvuk('drop_sebran');
      return false;
    });
    hrozbyKrok(k, dt);
    strelyKrok(k, dt);
    // hořící stromy pálí všechno kolem
    for (const o of b.pozary)
      if (o.pali && (o.cd = (o.cd || 0) - dt) <= 0) {
        o.cd = 0.5;
        ted = 'ohen';
        for (const e of zivi(k)) if (Math.hypot(e.x - o.x, e.z - o.z) < 3.4 + e.T.tl) (zranE(k, e, 45, false, true), (e.hori = 1));
      }
  }
  if (b.chapadla.length) chapadlaKrok(k, dt);
  let utoci = 0;
  for (const e of nep) if (e.zeton && e.hp > 0) utoci++;
  const kde = D.saly ? b.kde : Math.max(0, mistnost(D, k.x, k.z, 0));
  for (let i = nep.length - 1; i >= 0; i--) {
    const e = nep[i],
      { T } = e,
      zlost = 1 + 0.2 * (b.kolo - 1);
    e.hit = Math.max(0, e.hit - dt);
    e.hori = Math.max(0, e.hori - dt * (e.hp > 0 ? 2.2 : e.smrt === 3 && e.smrtT < 1 ? 0 : 0.6));
    if (e.blok > 0 && (e.blok -= dt) <= 0 && e.hp > 0) {
      e.cd = 0.1; // vykryl se a hned vrací ránu
      e.zeton = true;
    }
    if (e.odBiceT > 0 && (e.odBiceT -= dt) <= 0) e.odBice = 0;
    e.uskok = Math.max(0, e.uskok - dt);
    e.uskokCd -= dt;
    e.x += e.ox * dt;
    e.z += e.oz * dt;
    const brzda = Math.exp(-dt * 6);
    e.ox *= brzda;
    e.oz *= brzda;
    if (e.vzlet >= 0) {
      e.vzlet += dt / 0.72;
      e.y = e.vzlet < 1 ? 7.6 * e.vzlet * (1 - e.vzlet) : 0;
      if (e.hp > 0) e.pad = Math.min(1, e.vzlet * 1.25);
      if (e.vzlet >= 1) {
        e.vzlet = -1;
        if (e.hp > 0) {
          // dopadne na záda, chvíli leží a pak se sbírá
          e.srazT = 0;
          omrac(e, LEZI + VSTANE);
          zvuk('dopad', { ...e, vyska: 1.5, sila: 0.35 });
        }
      }
    } else if (e.srazT >= 0 && e.hp > 0) {
      e.srazT += dt;
      e.pad = Math.max(0, Math.min(1, 1 - (e.srazT - LEZI) / (VSTANE * 0.8)));
      if (e.srazT > LEZI + VSTANE) (e.srazT = -1), (e.pad = 0);
    }
    if (e.rozbity > 0 && (e.rozbity -= dt) <= 0) e.zlom = 0;
    else if (e.zlom >= 1 && !(e.rozbity > 0) && !e.vzduch && !e.let && !e.scena && e.hp > 0) rozbij(k, e);
    else if (!(e.rozbity > 0)) e.zlom = Math.max(0, e.zlom - dt * 0.012);
    if (e.scena) continue; // řídí ho příběh (pribeh.js)
    if (e.hp <= 0) {
      // svalí se (padSmrti), chvíli leží a propadne se do země
      e.smrtT += dt;
      if (T.ohebne || T.hlidac) {
        if (T.hlidac) hlidacUmira(k, e, dt);
        if (T.ohebne || e.y < -10) nep.splice(i, 1);
        continue;
      }
      e.pad = T.stat || T.naBok ? Math.min(1, Math.pow(e.smrtT / (T.boss ? 1.1 : 0.42), 2)) : padSmrti(e);
      e.beh = e.sek = 0;
      if (e.smrtT > (T.boss ? 5.5 : T.stat ? 1.3 : 2.4)) e.y -= dt * 0.7;
      if (e.y < -0.7 - T.tl) nep.splice(i, 1);
      else mimoPrekazky(D, e, T.r);
      continue;
    }
    if (T.stat) continue;
    if (T.hlidac) {
      hlidacKrok(k, e, dt);
      continue;
    }
    if (e.spi) {
      const q = Math.hypot(k.x - e.x, k.z - e.z);
      if (q < 17 + T.tl && !G.konec && vidi(D, k, e)) vzbud(k, e);
      e.beh *= 0.9;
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
    const velky = T.velky;
    let jde = 0,
      krouzi = 0,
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
    if (T.dupe && !(e.rozbity > 0)) boss(k, e, d, dt);
    const videt = !D.saly || (d < 40 && vidi(D, k, e)),
      sam = T.kouzla && bossKrok(k, e, d, dt, videt); // letí, skáče: hýbe se kouzlem
    e.strach = Math.max(0, e.strach - dt);
    if (sam) e.utok = e.kouzli ? e.utok : -1;
    else if (e.stun > 0) e.stun -= dt;
    else if (e.strach > 0) {
      // uteče od Balroga a kryje si hlavu
      e.uhel += kUhlu(e.uhel, Math.atan2(-dx, -dz)) * Math.min(1, dt * 9);
      e.x += Math.sin(e.uhel) * e.v * 1.15 * dt;
      e.z += Math.cos(e.uhel) * e.v * 1.15 * dt;
      jde = 1;
      e.utok = -1;
      e.zeton = false;
    }
    else if (e.dup < 0) {
      const r = (e.utok < 0 && (d > T.dosah || !videt) ? cesta(D, e, cx, cz, Math.hypot(cx, cz) || 0.01) : Math.atan2(dx, dz)) - e.uhel;
      e.uhel += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * (velky ? (e.utok > 0.35 ? 0 : 3.5) : 9));
      if (e.utok >= 0) {
        // napřáhne se a pak sekne: jde uhnout nebo vyskočit
        const U = e.druhUtoku,
          rana = U.rany[e.ran],
          dmg = T.dmg * zlost * U.dmg * e.N.dmg;
        e.utok += dt / ((U.cas || T.sek * U.sek * e.N.sek) * (e.tezky && !e.ran ? 1.5 : 1));
        // do rány vždycky vykročí, ať nemlátí do vzduchu
        if (!velky && !U.skok && !U.strela && rana && e.utok > rana * 0.5 && e.utok < rana && d > 2.2 + T.tl * 0.5) {
          const kus = Math.min(d - 2.2 - T.tl * 0.5, 3.4 * dt);
          e.x += (dx / d) * kus;
          e.z += (dz / d) * kus;
        }
        // rozběh nebo skok na Balroga
        const u = velky ? 2.15 + T.tl : 2.1 + T.tl * 0.5; // kde se zastaví
        if (U.skok && e.utok > U.skok[0] && e.utok < U.skok[1] && d > u) {
          const kus = Math.min(d - u, (velky ? 14 : 9) * dt);
          e.x += (velky ? Math.sin(e.uhel) : dx / d) * kus; // troll běží rovně, jde mu uhnout
          e.z += (velky ? Math.cos(e.uhel) : dz / d) * kus;
        }
        if (e.svihu < U.rany.length && e.utok >= U.rany[e.svihu] - 0.13) {
          e.svihu++;
          zvuk('skret_sek', { ...e, vyska: T.hlas, sila: T.boss ? 2.5 : 1 });
        }
        if (e.utok >= rana) {
          e.ran++;
          if (U.strela) {
            const { ks = 1, ...s } = T.strela;
            for (let i = 0; i < ks; i++) strelNa(k, e, { ...s, dmg: s.dmg, uhel: ks > 1 ? (i - (ks - 1) / 2) * 0.09 : (Math.random() - 0.5) * 0.05 });
            zvuk('skret_sek', { ...e, vyska: 1.7, sila: 1.2 });
          } else if (velky) {
            zvuk('dopad', { ...e, vyska: 0.7, sila: 1.6 });
            k.otres = Math.max(k.otres, 0.4);
          }
          if (U.strela) {
            // zraní až střela
          } else if (d < (U.zblizka ? 3.4 : T.dosah) + 0.4 && k.y - (T.vzduchem ? 1.5 : 0) < (velky ? 2.2 : 1.2) && (!velky || Math.cos(Math.atan2(dx, dz) - e.uhel) > 0.4)) {
            const bylo = G.zB;
            zranBalroga(e.tezky ? dmg * 1.7 : dmg, k.bTelo);
            if (G.zB < bylo) {
              k.otres = Math.max(k.otres, e.tezky ? 0.7 : 0.35);
              kopni(k, Math.atan2(-dx, -dz) + Math.PI, e.tezky ? 0.5 : 0.22);
              k.rana(Math.atan2(dx, dz), (e.tezky ? 1 : 0.5) * (T.boss || velky ? 1.4 : 1));
              if (e.tezky) {
                k.odhozX = (dx / d) * 13;
                k.odhozZ = (dz / d) * 13;
              }
            }
          } else if (e.ran === 1 && G.nezr > 0 && k.dash > -0.2 && d < T.dosah * 1.7) {
            G.zar = Math.min(100, G.zar + (e.tezky ? 60 : 35));
            G.odveta = 3; // další rána je dvojnásobná
            k.pomalu = 0.8; // nepřátelé se na chvíli zpomalí
            zlom(k, e, e.tezky ? 0.3 : 0.15);
            zvuk('uskok');
            text(k.bTelo[0], k.bTelo[1] - 60, 'Dokonalý úskok!', '#ffd24a');
          }
        }
        if (e.utok >= 1) {
          e.utok = -1;
          e.zeton = e.tezky = false;
          e.cd = T.cd * (0.8 + Math.random() * 0.8);
          if (Math.random() < 0.35) e.hrozi = e.cd * 0.8;
          if (T.mrstny && e.uskokCd <= 0 && d < 4 && Math.random() < 0.7) odskoc(k, e);
        }
      } else if (G.konec) jde = 0;
      else if (d > (D.saly ? 60 : 45)) jde = 0; // moc daleko: čeká
      else {
        const rozbeh = d > T.dosah - 0.25 || !videt;
        // obyčejní nepřátelé se střídají: kdo nemá povolení útočit, krouží mimo dosah biče
        if (e.zeton && (d > 13 || !videt)) e.zeton = false;
        const drobny = !velky && !T.boss && !T.mini && !T.strela && !T.odstup;
        if (drobny && !e.zeton && videt && d < 8.5) {
          if (utoci < NAJEDNOU + Math.min(2, b.kolo - 1) && e.cd <= 0) {
            e.zeton = true;
            utoci++;
          } else krouzi = 1;
        }
        if (krouzi) {
          const R = 5.2 + T.tl + (e.kruh ??= Math.random() * 1.7),
            ven = Math.max(-1, Math.min(1, (d - R) * 0.8)),
            v = e.v * 0.62 * dt;
          // obklíčí ho: krouží směrem od nejbližšího souseda
          if ((e.obklT = (e.obklT || 0) - dt) <= 0) {
            e.obklT = 0.5 + Math.random() * 0.5;
            const a = Math.atan2(-dx, -dz);
            let nej = 9,
              kam = e.strana;
            for (const f of nep) {
              if (f === e || f.hp <= 0 || f.T.stat || f.spi || Math.hypot(f.x - k.x, f.z - k.z) > 9) continue;
              const q = kUhlu(a, Math.atan2(f.x - k.x, f.z - k.z));
              if (Math.abs(q) < nej) (nej = Math.abs(q)), (kam = q > 0 ? -1 : 1);
            }
            if (nej < 0.7) e.strana = kam;
            else if (Math.random() < 0.15) e.strana *= -1;
            if (T.kryje && !(e.blok > 0) && d < 7 && Math.random() < 0.25) e.blok = 0.8 + Math.random() * 0.7;
          }
          if (T.bazlivy && !e.balSe && e.hp < e.hpMax * 0.4 && !nep.some(f => f !== e && f.hp > 0 && !f.T.stat && Math.hypot(f.x - e.x, f.z - e.z) < 11)) {
            e.balSe = true;
            e.strach = 2.4;
            zvuk('skret_rev', { ...e, vyska: T.hlas * 1.5 });
          }
          e.x += ((dx / d) * ven + (dz / d) * e.strana * 0.7) * v;
          e.z += ((dz / d) * ven - (dx / d) * e.strana * 0.7) * v;
        } else if (rozbeh) jde = 1;
        else if (T.odstup && d < T.odstup && d > T.dosah * 0.7) jde = -0.5; // čaroděj couvá
        // z dálky jen občas a jen ve stejné místnosti
        if (!krouzi && e.cd <= 0 && (!rozbeh || (d < (velky ? 12 + T.tl * 3 : T.model ? 8 : 5) && (!velky || d > 6) && videt && (D.saly || e.m === kde) && Math.random() < dt * (velky ? 0.7 : 1.2)))) {
          const U = vyberUtok(e, d, rozbeh);
          if (U) {
            e.druhUtoku = U;
            e.utok = e.ran = e.svihu = 0;
            jde = 0;
            e.tezky = !U.strela && !T.stat && Math.random() < (velky || T.boss || T.mini ? 0.38 : 0.2);
            if (e.tezky) {
              napis(k, e, '!', '#ffd24a', 24);
              zvuk('skret_rev', { ...e, vyska: T.hlas * 0.75, sila: 1.6 });
            }
            if (Math.random() < 0.45) zvuk('skret_rev', { ...e, vyska: T.hlas, sila: T.boss ? 2 : 1 });
          }
        }
      }
      if (jde) {
        const v = e.v * jde * (T.velky ? Math.max(0.3, Math.cos(e.uhel - Math.atan2(cx, cz))) : 1);
        e.x += Math.sin(e.uhel) * v * dt;
        e.z += Math.cos(e.uhel) * v * dt;
      }
    }
    e.sek = e.dup >= 0 ? Math.min(0.62, (e.dup / DUP.priprava) * 0.62) : 0;
    e.beh += ((Math.abs(jde) || krouzi * 0.7) - e.beh) * Math.min(1, dt * 9);
    e.kr += (krouzi - e.kr) * Math.min(1, dt * 7);
    e.faze = (e.faze + dt * (jde < 0 ? -0.6 : krouzi ? 0.6 : 1) * (e.v * 2.6) / (T.model ? Math.max(1, T.vel * 0.8) : T.boss ? 2.6 : 1)) % (Math.PI * 200);
    // rozestupy, ať nestojí v sobě ani v Balrogovi
    for (let j = 0; j < i; j++) {
      const f = nep[j],
        x = e.x - f.x,
        z = e.z - f.z,
        m = 0.9 + (T.velky ? T.tl * 0.8 : T.tl) + (f.T.velky ? f.T.tl * 0.8 : f.T.tl),
        q = x * x + z * z;
      if (f.hp <= 0 || f.T.stat || q > m * m || q < 1e-6) continue;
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
    const blizko = velky ? 1.3 + T.tl : 1.9 + T.tl * 0.5; // skřet nestojí v Balrogovi, ať je na něj vidět
    if (d < blizko && k.y < 1.5 && e.y < 1) {
      e.x -= (dx / d) * (blizko - d);
      e.z -= (dz / d) * (blizko - d);
    }
    if (e.stoji < 2.5) mimoPrekazky(D, e, T.r);
    // uvázl: zkusí druhou stranu, po chvíli překážkou projde
    if (jde > 0 && Math.hypot(e.x - x0, e.z - z0) < e.v * dt * 0.2) {
      const pred = e.stoji;
      e.stoji += dt;
      if (pred < 0.8 && e.stoji >= 0.8) e.strana *= -1;
    } else e.stoji = e.stoji > 2.5 && e.stoji < 3.5 ? e.stoji + dt : 0;
  }
  G.pravy = { siny: b.siny, sin: b.sin, zbyva: b.siny.reduce((s, q) => s + q.celkem - q.zabito, 0), kolo: b.kolo, slovo: D.saly ? 'Část' : 'Síň' };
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
// těžká rána se ohlásí žlutým kruhem pod nepřítelem, který se plní až do seku
export function tezkeRany(b, kam) {
  for (const e of b.nep)
    if (e.tezky && e.hp > 0 && e.utok >= 0 && !e.ran && kam.length < 24) kam.push([e.x, e.z, 1.1 + e.T.tl * 1.1, Math.min(1, e.utok / e.druhUtoku.rany[0]), [1, 0.72, 0.12]]);
}
// kruh dupnutí na zemi pro kreslení: [x, z, poloměr, 0–1]
export const hrozba = b => {
  const e = b.nep.find(q => q.dup >= 0);
  return e ? [e.x, e.z, DUP.dosah, e.dup / DUP.priprava] : null;
};
