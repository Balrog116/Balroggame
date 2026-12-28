/* První kolo „Důl pod Morií“ (místo sachta): trpaslíci vykopou Balroga (film), on je pobije a krok za krokem se u toho naučí celou hru,
   na konci lehký boss Durin, nová úroveň, první věc a první enchant. Mapa 3d/mista/cesta.py (sachta).
   Kdo už má rozehráno (a účet TEST), hraje ho s cvičnou postavou; jeho vlastní se nezmění (postava.js zacniVyuku).
   Krok výuky = řádek v KROKY. k.film = kamera filmu (hra.js), k.ukol = co ukázat hráči (rozhrani.js), S.rada = rada v okně postavy (inventar.js). */
import { hlas } from './boj.js';
import { rekni } from './hlasky.js';
import { HRDINA } from './hrdina.js';
import { obnovOkno } from './inventar.js';
import { jiskry } from './jiskry.js';
import { nasazena, P } from './postava.js';
import { G } from './souboj.js';
import { S } from './stav.js';
import { klav } from './ukol.js';
import { SADY } from './utoky.js';
import { zvuk } from './zvuky.js';

/* ---- film: trpaslíci kopou, skála praskne a vstane Balrog ---- */
const SKALA = [0, 2],
  VYBUCH = 9.6;
// záběr: do kdy trvá (s), oko a cíl na začátku a na konci
const ZABERY = [
  [3.4, [8.5, 6.4, -8.5], [0, 1.2, 2], [5.6, 4.4, -6], [0, 1.4, 2]],
  [6.6, [-6.4, 1.5, -1.6], [-1.6, 1.4, 2.6], [-5.2, 1.7, -2.6], [-1.2, 1.5, 2.4]],
  [VYBUCH - 0.15, [3.9, 1.3, 8.6], [0, 2.1, 2], [2.4, 1.5, 7.4], [0, 2.3, 2]],
  [13.4, [1.2, 1.1, 12.5], [0, 2.6, 2], [-1.4, 1.7, 14.5], [0, 3.5, 2]]
];
const VETY = [
  [0.3, ['', '', 'Hluboko pod Mlžnými horami spal oheň. Starší než slunce.']],
  [3.6, ['Horník', '', 'Kopejte! Tam dole se něco leskne. Mithril!']],
  [6.7, ['Horník', '', 'Počkat… ta skála je horká.']]
];
export function zacniFilm(k) {
  const b = k.boj,
    [x, z] = SKALA;
  k.film = { t: 0, oko: [0, 0, 0], cil: [0, 0, 0], tma: 1, veta: 0, kopaci: [], skala: b.pridej('zaval', x, z) };
  k.y = -60; // před výbuchem je hluboko, ať nesvítí zpod podlahy
  k.svit.hori = 0;
  for (let i = 0; i < 7; i++) {
    const u = 0.5 + i * 0.86,
      e = b.pridej('havir', x + Math.sin(u) * 3.9, z + Math.cos(u) * 3.9);
    Object.assign(e, { uhel: u + Math.PI, scena: true, druhUtoku: SADY.krump[i % 3 === 2 ? 1 : 0], posun: i * 0.29, hp: 40, hpMax: 40 });
    k.film.kopaci.push(e);
  }
  k.hud.ukaz(false);
  k.hud.prelet(1, 'Důl pod Morií');
}
function filmKrok(k, dt) {
  const f = k.film,
    [sx, sz] = SKALA;
  if (f.preskoc && f.t < VYBUCH) f.t = VYBUCH - 0.01;
  const pred = f.t;
  f.t += dt;
  G.nezr = 2;
  if (VETY[f.veta] && f.t > VETY[f.veta][0] && !f.preskoc) rekni(VETY[f.veta++][1]);
  if (f.t < VYBUCH) {
    const strach = f.t > 6.6;
    k.y = -60;
    f.skala.hori = Math.min(0.2, Math.max(0, (f.t - 5) * 0.05));
    k.svit.hori = 0;
    if (strach) k.otres = Math.max(k.otres, 0.12 + (f.t - 6.6) * 0.16);
    if (strach && pred <= 6.6) zvuk('dopad', { vyska: 0.4, sila: 1.2 });
    if (f.t > 8.6 && pred <= 8.6) zvuk('dopad', { vyska: 0.3, sila: 2 });
    for (const e of f.kopaci) {
      if (!strach) {
        // každý kope svým tempem; při ráně odletí jiskry ze skály
        const u = ((f.t + e.posun * 3) / 1.75) % 1,
          bylo = e.utok;
        e.utok = u;
        if (bylo >= 0 && bylo < 0.5 && u >= 0.5) {
          jiskry(k, e.x + (sx - e.x) * 0.42, 1.1, e.z + (sz - e.z) * 0.42, 5, [1.8, 0.9, 0.3], Math.PI, 0.7);
          zvuk('mec_zasah', { x: e.x, z: e.z, vyska: 0.8 + e.posun * 0.2, sila: 0.35 });
        }
      } else {
        e.utok = -1;
        const v = f.t > 7.4 ? 0.8 : 0;
        e.x -= (Math.sin(e.uhel) * v * dt) / 1;
        e.z -= Math.cos(e.uhel) * v * dt;
        e.beh = v ? 0.45 : 0;
        e.faze -= dt * v * 5;
        if (f.t > 8.7) e.strach = 0.3;
      }
    }
  } else if (pred < VYBUCH) vybuch(k, f);
  else {
    const u = Math.min(1, (f.t - VYBUCH) / 0.55);
    k.y = u < 1 ? -7 + 7 * (1 - (1 - u) ** 3) : 0;
    k.uhel = 0;
  }
  const i = ZABERY.findIndex(q => f.t < q[0]);
  if (i < 0 || (f.preskoc && f.t > VYBUCH + 0.7)) return konecFilmu(k);
  const od = i ? ZABERY[i - 1][0] : 0,
    [doo, a, b, c, d] = ZABERY[i],
    u = (f.t - od) / (doo - od),
    s = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
  for (let j = 0; j < 3; j++) {
    const tr = k.otres * k.otres * 0.3 * Math.sin(k.cas * (71 + j * 11));
    f.oko[j] = a[j] + (c[j] - a[j]) * s;
    f.cil[j] = b[j] + (d[j] - b[j]) * s + tr;
  }
  f.tma = i === 3 ? 0 : Math.max(0, 1 - (f.t - od) / 0.3, 1 - (doo - f.t) / 0.22);
}
function vybuch(k, f) {
  const b = k.boj,
    [x, z] = SKALA;
  b.nep.splice(b.nep.indexOf(f.skala), 1);
  k.vlna = { x, z, r: 0.5, v: 0, dosah: 12 };
  k.svit.hori = 0.35;
  k.otres = 1.1;
  k.rve = 2.4;
  k.mava = 0;
  zvuk('vlna_ohne', { vyska: 0.6, sila: 2 });
  zvuk('dopad', { vyska: 0.4, sila: 3 });
  zvuk('rev', { vyska: 0.85, sila: 1.4 });
  for (let i = 0; i < 26; i++) {
    const u = i * 0.77,
      v = 5 + Math.random() * 9;
    b.strel({ x: x + Math.sin(u) * 1.4, y: 1 + Math.random() * 3, z: z + Math.cos(u) * 1.4, vx: Math.sin(u) * v, vy: 5 + Math.random() * 9, vz: Math.cos(u) * v, tiha: 21, dmg: 0, r: 0.12 + Math.random() * 0.3, b: i % 3 ? [0.5, 0.13, 0.03] : [1.3, 0.5, 0.1], zivot: 1.5 });
  }
  jiskry(k, x, 2, z + 0.1, 40, [2.4, 0.9, 0.2], 0, 1.6);
  for (const e of f.kopaci) {
    const dx = e.x - x,
      dz = e.z - z,
      d = Math.hypot(dx, dz) || 1;
    Object.assign(e, { scena: false, strach: 0, utok: -1, vzlet: 0, ox: (dx / d) * 13, oz: (dz / d) * 13, cd: 1 });
  }
}
function konecFilmu(k) {
  k.film = null;
  k.y = 0;
  k.kl = {};
  k.kamUhel = 0;
  k.kamVyska = 0.42;
  k.cil = [k.x, 2.5, k.z];
  k.hud.prelet(0);
  k.hud.ukaz(true);
  for (const e of k.boj.nep) e.stun = Math.max(e.stun, 1.4);
  hlas(k.boj, 'Probudili tě', 'Znič je všechny');
}

/* ---- výuka krok za krokem ----
   [nadpis, text, { zac(k, m), hotovo(k, m), cil, tl = tlačítko k rozsvícení, okno = co zvýraznit v okně postavy }]; m = paměť kroku */
const prijdou = (k, druh, L, o = {}) => L.map(([x, z]) => Object.assign(k.boj.pridej(druh, x, z), o));
const zive = (k, druh) => k.boj.nep.filter(e => e.hp > 0 && !e.T.stat && (!druh || e.druh === druh));
const vrata = k => k.boj.nep.find(e => e.druh === 'vrata' && e.hp > 0);
const vec = () => P.veci.find(v => v.id === 'mec') || P.veci[0] || {};
const prvniTruhla = k => k.boj.truhly.reduce((a, t) => (!a || Math.hypot(t.x + 42, t.z - 86) < Math.hypot(a.x + 42, a.z - 86) ? t : a), null);
const KROKY = [
  ['Smeť je tlakovou vlnou', () => klav('Klávesa 4', 'Tlačítko s vlnou', 'LT'), {
    tl: 'vlna',
    zac: (k, m) => (m.n = G.zabito),
    hotovo: (k, m) => ((G.zar = Math.max(G.zar, G.zabito > m.n ? 0 : 100)), G.zabito > m.n)
  }],
  ['Utekli chodbou. Jdi za nimi!', () => klav('W A S D nebo šipky', 'Táhni palcem v levém dolním rohu', 'Levá páčka'), { cil: [0, 38], hotovo: k => k.z > 24 }],
  ['Rozhlédni se', () => klav('Drž tlačítko myši a táhni. Kolečko přibližuje', 'Táhni prstem po obrazu', 'Pravá páčka'), { cil: [0, 38], hotovo: (k, m) => ((m.b ??= k.kamUhel), Math.abs(k.kamUhel - m.b) > 0.6 || k.z > 41) }],
  ['Přeleť propast', () => klav('Mezerník, ve vzduchu znovu a drž W. Balrog plachtí', 'Šipka nahoru, ve vzduchu znovu, a drž směr', 'A, ve vzduchu znovu, a drž směr'), { tl: 'skok', cil: [0, 68], hotovo: k => k.z > 62.5 && !k.leti }],
  ['Uskoč těžké ráně', () => klav('Žlutý kruh = přijde těžká rána. Shift a směr těsně před ní', 'Žlutý kruh = přijde těžká rána. Ťukni na posun těsně před ní', 'Žlutý kruh = přijde těžká rána. B a směr těsně před ní'), {
    tl: 'dash',
    zac: k => prijdou(k, 'trpaslik_tezky', [[0, 82]]),
    hotovo(k, m) {
      const e = zive(k, 'trpaslik_tezky')[0];
      if (e && e.utok >= 0 && !e.ran && !e.tezky) e.tezky = true; // každá jeho rána je těžká a pomalá
      if (G.cd.dash > 0 && !m.byl) m.n = (m.n || 0) + (e && e.utok >= 0 ? 1 : 0.34);
      m.byl = G.cd.dash > 0;
      return k.pomalu > 0 || m.n >= 2 || !e;
    },
    konec: k => k.pomalu > 0 && hlas(k.boj, 'Dokonalý úskok', 'Čas se zpomalí a rána je dvojnásobná')
  }],
  ['Seber je bičem', () => klav('Drž E: šlehá před tebe, třetí šleh je nejsilnější', 'Drž velké tlačítko s bičem: šlehá před tebe, třetí šleh je nejsilnější', 'Drž X: šlehá před tebe, třetí šleh je nejsilnější'), {
    tl: 'bic',
    zac: (k, m) => ((m.n = G.zabito), prijdou(k, 'havir', [[-6, 100], [6, 100], [-10, 92], [10, 92], [0, 104]])),
    hotovo: (k, m) => G.zabito - m.n >= 4 || !zive(k, 'havir').length
  }],
  ['Přitáhni si střelce', () => klav('Pojď blíž, natoč se k němu a stiskni Q', 'Pojď blíž, natoč se k němu a ťukni na bič se smyčkou', 'Pojď blíž, natoč se k němu a stiskni LB'), {
    tl: 'pritah',
    cil: k => (zive(k, 'trpaslik_kuse')[0] ? [zive(k, 'trpaslik_kuse')[0].x, zive(k, 'trpaslik_kuse')[0].z] : null),
    zac: k => prijdou(k, 'trpaslik_kuse', [[14, 100]], { uroven: 1 }),
    hotovo: (k, m) => (!zive(k, 'trpaslik_kuse').length && !k.lano && prijdou(k, 'trpaslik_kuse', [[m.i++ % 2 ? 14 : -14, 100]]), !!(k.lano && k.lano.cukl))
  }],
  ['Skoč po dalším', () => klav('Označ ho (Tab nebo klik) a stiskni 1', 'Ťukni na něj a pak na tlačítko přískoku', 'Klikni pravou páčkou a stiskni RB'), {
    tl: 'priskok',
    cil: k => (zive(k, 'trpaslik_kuse')[0] ? [zive(k, 'trpaslik_kuse')[0].x, zive(k, 'trpaslik_kuse')[0].z] : null),
    zac: k => prijdou(k, 'trpaslik_kuse', [[-16, 104], [16, 80]]),
    hotovo: (k, m) => (!zive(k, 'trpaslik_kuse').length && !k.priskok && prijdou(k, 'trpaslik_kuse', [[m.i++ % 2 ? 14 : -14, 100]]), !!k.priskok)
  }],
  ['Proraz štíty mečem', () => klav('Klávesa 2 třikrát po sobě. Bič po štítu jen sklouzne', 'Třikrát tlačítko s mečem. Bič po štítu jen sklouzne', 'Třikrát Y. Bič po štítu jen sklouzne'), {
    tl: 'mec',
    zac: k => prijdou(k, 'trpaslik', [[-5, 103], [5, 103], [0, 106]], { blok: 2.5 }),
    hotovo(k, m) {
      const L = zive(k, 'trpaslik');
      for (const e of L) if (!m.prorazeno && e.utok < 0 && !(e.stun > 0) && e.blok < 0.4) e.blok = 0.6; // drží štíty, dokud je meč neprorazí
      if (k.mec >= 0 && k.mecBil && k.mecTed === 2) m.prorazeno = 1;
      if (!L.length && !m.prorazeno) prijdou(k, 'trpaslik', [[-5, 103], [5, 103]], { blok: 2.5 });
      return !!m.prorazeno;
    }
  }],
  ['Zřiť se na ně z výšky', () => klav('Vyskoč (mezerník) a ve vzduchu stiskni 2', 'Vyskoč a ve vzduchu ťukni na meč', 'Vyskoč (A) a ve vzduchu stiskni Y'), {
    tl: 'mec',
    zac(k) {
      k.zritil = false;
      prijdou(k, 'havir', [[-7, 100], [7, 100], [0, 104], [-10, 84]]);
    },
    hotovo: k => k.zritil
  }],
  ['Střídej útoky', () => 'Pokaždé jiný útok = roste zuřivost a s ní zranění. Jeden pořád dokola slábne.', {
    zac(k) {
      G.styl = 0;
      G.posledni = [];
      prijdou(k, 'havir', [[-9, 102], [9, 102], [12, 88]]);
      prijdou(k, 'trpaslik', [[0, 105], [-13, 90]]);
    },
    hotovo: k => G.styl >= 3 || !zive(k).length
  }],
  ['Vyber truhlu', () => klav('Bývají ve slepých chodbách. Dojdi k ní a stiskni F', 'Bývají ve slepých chodbách. Dojdi k ní a ťukni na Otevřít', 'Bývají ve slepých chodbách. Dojdi k ní a stiskni ▲'), {
    cil: k => (prvniTruhla(k) ? [prvniTruhla(k).x, prvniTruhla(k).z] : null),
    hotovo: k => k.boj.truhly.some(t => t.otevrena) || !k.boj.truhly.length || k.z > 122
  }],
  ['Durin čeká ve své síni', () => 'Král Morie. Ukaž mu, komu hora patří.', { cil: [0, 150], hotovo: k => k.boj.boss }],
  ['Poraz Durina', k => {
    const e = k.boj.nep.find(q => q.T.boss);
    return !e ? '' : e.rozbity > 0 ? klav('Klesl! Doraz ho mečem (2)', 'Klesl! Doraz ho mečem', 'Klesl! Doraz ho mečem (Y)') : e.tezky ? 'Těžká rána! Uskoč.' : k.boj.hrozby.length || k.boj.prstence.length ? 'Z rudých kruhů uteč, vlnu přeskoč.' : 'Meč, přískok a úskoky plní světlý pruh pod jeho životy. Až se naplní, klesne.';
  }, { boss: true, cil: k => { const e = k.boj.nep.find(q => q.T.boss); return e ? [e.x, e.z] : [0, 150]; }, hotovo: k => k.boj.hotovo }],
  ['Seber kořist', () => 'Věci seberš tím, že přes ně přejdeš.', {
    cil: k => (k.boj.dropy[0] ? [k.boj.dropy[0].x, k.boj.dropy[0].z] : null),
    hotovo: (k, m) => (m.t = (m.t || 0) + 1) > 60 && !k.boj.dropy.length
  }],
  ['Nová úroveň!', () => klav('Dostal jsi bod. Otevři schopnosti: K', 'Dostal jsi bod. Ťukni na brašnu', 'Dostal jsi bod. Tlačítko Back'), { tl: 'brasna', hotovo: () => S.okno === 'skilly' || S.okno === 'vybava' }],
  ['Nauč se Oheň', () => 'Vyber Oheň ve stromu a dej Naučit.', { okno: () => ['[data-a="nauc:ohen"]', '[data-a="skill:ohen"]', '[data-a="strom:schopnosti"]', '[data-a="karta:skilly"]'], hotovo: () => P.skilly.ohen > 0 }],
  ['Přidej pasivní schopnost', () => 'Pasivky platí pořád. Vyber jednu, třeba Životy.', { okno: () => ['[data-a="naucP:zivot"]', '[data-a="strom:pasivky"]', '[data-a="karta:skilly"]'], hotovo: () => P.bodyP < 1 }],
  ['Nasaď svou první věc', () => 'Ve Výbavě klikni na meč a dej Nasadit.', { okno: () => [`[data-a="nasad:${vec().u}"]`, `[data-a="vyber:${vec().u}"]`, '[data-a="karta:vybava"]'], hotovo: () => !vec().u || !!nasazena('mec') }],
  ['Vylepši ji svitkem', () => 'Do +3 bez rizika. Od +4 může věc rupnout, čím výš, tím spíš.', {
    okno: () => ['[data-a="vylepsi"]', `[data-a="doKovu:${vec().u}"]`, `[data-a="kov:${vec().u}"]`, `[data-a="vyber:${vec().u}"]`, '[data-a="karta:vybava"]'],
    hotovo: () => !vec().u || vec().en > 0 || !P.svitky.svitek
  }],
  ['Meč žhne silněji', () => 'Zavři okno a vyzkoušej ho.', { okno: () => ['[data-a="zavriKov"]', '[data-a="zavri"]'], hotovo: (k, m) => ((m.t = (m.t || 0) + 1), !S.okno && m.t > 5) }],
  ['Spal bránu', () => klav('Dojdi k ní a drž 3 = Oheň', 'Dojdi k ní a ťukni na Oheň', 'Dojdi k ní a stiskni RT'), {
    tl: 'ohen',
    cil: [0, 173.4],
    zac(k) {
      const e = vrata(k);
      if (e) e.hp = Math.min(e.hp, 260);
    },
    hotovo: k => !vrata(k)
  }],
  ['Cesta do Morie je volná', () => klav('Projdi portálem (F)', 'Projdi portálem', 'Projdi portálem (▲)'), { cil: [0, 190], hotovo: () => false }]
];

let i = 0,
  m = {},
  cd = 0;
export function novaVyuka() {
  i = -1;
  m = {};
  cd = 0;
  S.rada = null;
}
// vrátí true, když hráč krok právě splnil
export function vyukaKrok(k, dt) {
  if (k.film) {
    k.ukol = null;
    if (!S.okno) filmKrok(k, dt);
    return false;
  }
  if (i < 0) nastav(k, 0);
  G.nesmrtelny = !k.boj.hotovo; // ve výuce se nedá prohrát
  if (!k.boj.hotovo) HRDINA.vlna.ma = true; // vlnu má zatím půjčenou
  // kdo běží napřed, tomu se výuka přizpůsobí
  const boss = KROKY.findIndex(q => q[2].boss);
  if (k.boj.boss && i < boss) nastav(k, boss);
  let splneno = false;
  if (KROKY[i][2].hotovo(k, m)) {
    if (KROKY[i][2].konec) KROKY[i][2].konec(k);
    nastav(k, i + 1);
    splneno = true;
  }
  if (!splneno && (cd -= dt) > 0) return false;
  cd = 0.15;
  const [n, t, o] = KROKY[i],
    cil = typeof o.cil === 'function' ? o.cil(k) : o.cil;
  k.ukol = { n, t: t(k), vyuka: `${i + 1} / ${KROKY.length}`, cil, tl: o.tl, boss: o.boss, stred: !o.boss };
  const rada = o.okno ? { n, t: t(k), co: o.okno() } : null;
  if (JSON.stringify(rada) !== JSON.stringify(S.rada || null)) {
    S.rada = rada;
    obnovOkno();
  }
  return splneno;
}
function nastav(k, j) {
  i = Math.min(j, KROKY.length - 1);
  m = { i: 0 };
  cd = 0;
  const { zac } = KROKY[i][2];
  if (zac) zac(k, m);
}
export const vVyuce = k => k && k.lokace === 'sachta';
