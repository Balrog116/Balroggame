/* Angmar – třetí „akční“ level na enginu (js/erebor/engine.js: stejná chůze, skok, bič, lano, oheň a vylepšení
   z Inventáře). Engine volá háčky levelu (js/angmar/level-angmar.js → angPovrch, angPozadi, angKrok…); všechno, co je Angmar, je v tomto souboru:
   tři jednání (tři malby), vlny nepřátel (zatím skřet a troll), mráz (zpomaluje jen přebíjení), bossi, skóre a konec.
   Souřadnice: pixely světa (stejné jako Balrog v engine.js), výška nad podlahou = podíl výšky obrazovky (jako B.zak). */
import { S } from '../zaklad/stav.js';
import { img } from '../zaklad/grafika.js';
import { sfx } from '../zaklad/zvuk.js';
import { ohFill } from '../zaklad/pismo.js';
import { varuj } from '../zaklad/util.js';
import { BUILD, CFG } from '../config.js';
import { loadBoard, submitAngmar } from '../ucet/zebricek.js';
import { dropLogReset, dropyKrok, dropyReset, kresliDropy, seberDropy, zapisDrop, zkusDrop } from '../ucet/predmety.js';
import { G, ZMENA_D, dosahBice, zranBalroga } from '../erebor/souboj.js';
import { cislo, nactiMapu } from '../erebor/level-mapy.js';

export const A = { on: false };
const ZEM = 0.86; // stejná čára podlahy jako v engine.js
const OBR = [0, 1, 2].map(() => new Image());
let nacteno = false;
// obrázky se stahují až při vstupu do Angmaru (ne při startu hry)
function nacti() {
  if (nacteno) return;
  nacteno = true;
  OBR.forEach((i, k) => (i.src = 'obrazky/Angmar/Angmar ' + (k + 1) + '.webp?v=' + BUILD));
  // úpravy z editoru (chodníky, ohniště, vlny) – přednost před výchozími daty níže
  nactiMapu('angmar').then(d => d && angMapa(d));
  for (const [typ, n] of [['skret', 'skret'], ['troll', 'troll'], ['vlk', 'vlk'], ['privid', 'privid'], ['boss', 'carodej']]) {
    const i = new Image();
    i.onload = () => (NOVE[typ] = i);
    i.src = 'obrazky/Angmar/nepratele/' + n + '.webp?v=' + BUILD;
  }
}
// pro obrazovku načítání enginu: malba prvního jednání (další se dotáhnou během hry)
export const angNacti = nacti;
export const angObrazky = () => [OBR[0]];
const hotovo = i => i && i.complete && i.naturalWidth > 0;
const zv = k => {
  try {
    sfx[k]();
  } catch (e) {}
};

/* ---- jednání: obrázek, měřítko, chodníky (x %, y % obrázku; [x0,x1,y] rovně, [x0,x1,y0,y1] schody/šikmina) ---- */
const AKTY = [
  {
    n: 'I. Hradba Angmaru',
    sc: 1.6, // malba 1 má černé pruhy: ořízneme je (zvětšení, aby pás s hradbou zaplnil výšku)
    dy: -0.092,
    pl: [
      [0, 100, 59.5],
      [14, 17.5, 52],
      [17.5, 20, 52, 59.5],
      [26, 28, 59.5, 54.5],
      [28, 40, 54.5],
      [41, 49, 47.5],
      [58, 66, 50],
      [74, 80, 52]
    ],
    braz: [[4.5, 59], [13, 59], [25, 59], [68, 59], [77, 59], [97, 59]],
    vlny: [[5, 0], [7, 1], [6, 1, 3], [8, 2, 3]],
    mraz: 0.9
  },
  {
    n: 'II. Ledová jeskyně',
    sc: 1,
    dy: 0,
    pl: [
      [0, 100, 87],
      [0, 19, 83],
      [19, 26, 83, 66],
      [26, 36, 66],
      [36, 52, 54],
      [0, 20, 47],
      [20, 32, 37.5],
      [32, 36, 37.5, 30],
      [36, 43, 30],
      [52, 61, 46],
      [50, 61, 87, 62],
      [61, 68, 62],
      [68, 75, 62, 47],
      [61, 75, 41],
      [75, 100, 47]
    ],
    braz: [[2.5, 47], [11, 47], [5, 83], [15, 83], [30, 66], [41, 54], [57, 46], [66, 62], [69, 41], [86, 47], [96, 47]],
    vlny: [[8, 2, 2], [8, 3, 3, 1], [8, 3, 4, 2], [10, 4, 4, 3], [8, 5, 5, 4]],
    mraz: 1.6
  },
  {
    n: 'III. Propast Čaroděje',
    sc: 1,
    dy: 0,
    pl: [
      [0, 100, 88],
      [0, 14, 73],
      [11, 24, 72],
      [22, 30, 88, 72],
      [20, 31, 72, 62],
      [29, 41, 62],
      [41, 48, 61, 53],
      [46, 52, 52],
      [52, 58, 52, 43],
      [58, 66, 43],
      [60, 66, 43, 35],
      [66, 77, 35],
      [74, 80, 35, 27],
      [80, 100, 25]
    ],
    braz: [[1.5, 74], [7, 74], [13, 72], [26, 66], [36, 61], [48, 52], [57, 43], [70, 35], [78, 27], [90, 25], [95, 25]],
    vlny: [[8, 3, 4, 2], [8, 4, 5, 3], [10, 5, 6, 4]],
    mraz: 2.2
  }
];
const akt = () => AKTY[Math.min(A.akt | 0, AKTY.length - 1)];
const sirkaSvetaPx = h => akt().sc * 3 * h;
export const angSvet = (w, h) => Math.max(1.2, sirkaSvetaPx(h) / w);
// výška plochy pod nohama (podíl h nad podlahou) pro někoho ve výšce alt; x v pixelech světa
function pov(xpx, alt, h) {
  const a = akt(),
    u = (xpx / sirkaSvetaPx(h)) * 100;
  let best = null,
    low = 9;
  for (const s of a.pl) {
    if (u < s[0] || u > s[1]) continue;
    const y1 = s.length > 3 ? s[3] : s[2],
      y = s[2] + (y1 - s[2]) * ((u - s[0]) / Math.max(0.001, s[1] - s[0])),
      g = ZEM - (y * a.sc) / 100 - a.dy;
    low = Math.min(low, g);
    if (g <= alt + 0.025 && (best === null || g > best)) best = g;
  }
  return best === null ? (low === 9 ? 0 : low) : best;
}
export const angPovrch = (x, alt, w, h) => pov(x * w, alt, h);

/* ---- data pro editor (js/angmar/editor.js) ---- */
const VYCHOZI = JSON.stringify(AKTY.map(({ pl, braz, vlny }) => ({ pl, braz, vlny })));
export const angAkty = () => AKTY;
export const angAktIndex = () => Math.min(A.akt | 0, AKTY.length - 1);
// jen upravitelná data (pro uložení)
export const angData = () => ({ akty: AKTY.map(({ pl, braz, vlny }) => ({ pl, braz, vlny })) });
// převod: pixely světa ↔ procenta malby (x % šířky světa, y % výšky malby) aktuálního jednání
export function angNaProcenta(xpx, ypx, h) {
  const a = akt();
  return [(xpx / sirkaSvetaPx(h)) * 100, ((ypx / h - a.dy) * 100) / a.sc];
}
export function angNaPx(u, y, h) {
  const a = akt();
  return [(u / 100) * sirkaSvetaPx(h), ((y * a.sc) / 100 + a.dy) * h];
}
// převzetí dat (ze serveru / vrácení výchozích): každé jednání zvlášť, neplatné položky se vynechají
export function angMapa(d) {
  if (!d || !Array.isArray(d.akty)) return;
  d.akty.slice(0, AKTY.length).forEach((x, i) => {
    if (!x || typeof x !== 'object') return;
    const pole = (q, n, m, min, max) =>
      Array.isArray(q)
        ? q
            .filter(r => Array.isArray(r) && r.length >= n && r.length <= m)
            .map(r => r.map(v => cislo(v, min, max)))
            .filter(r => r.every(v => v !== null))
        : null;
    const pl = pole(x.pl, 3, 4, -20, 200),
      braz = pole(x.braz, 2, 2, -20, 200),
      vlny = pole(x.vlny, 2, 4, 0, 60);
    if (pl && pl.length) AKTY[i].pl = pl.map(r => (r[0] <= r[1] ? r : [r[1], r[0], ...r.slice(2).reverse()]));
    if (braz) AKTY[i].braz = braz;
    if (vlny && vlny.length) AKTY[i].vlny = vlny.slice(0, 20).map(r => r.map(v => Math.round(v)));
  });
}
export const angVychozi = () => angMapa({ akty: JSON.parse(VYCHOZI) });
// editor: skok na jednání i (začne od úvodu, bez nepřátel)
export function angSkokNaAkt(i) {
  A.akt = Math.max(0, Math.min(AKTY.length - 1, i | 0));
  A.stav = 'intro';
  A.t = 0;
  A.vlna = 0;
  nep = [];
  ledy = [];
  vlnaFr = [];
  hlas(akt().n, 2);
}

/* ---- stav ---- */
const TYPY = {
  skret: { hp: 100, v: 0.2, vys: 0.22, dosah: 0.075, dmg: 8, body: 100, obr: 'goblin', cd: 1.1, ruka: 0.5 },
  troll: { hp: 700, v: 0.09, vys: 0.4, dosah: 0.15, dmg: 20, body: 450, obr: 'troll', cd: 1.9, ruka: 0.8, chlad: 10 },
  // ledový vlk: rychlý, kousne a zchladí (zatím zástupná grafika skřeta)
  vlk: { hp: 70, v: 0.42, vys: 0.16, dosah: 0.07, dmg: 6, body: 120, obr: 'goblin', cd: 0.9, ruka: 0.35, chlad: 8, filtr: 'hue-rotate(170deg) saturate(1.4)' },
  // přízrak z mohyl: pomalý, dotek silně zchladí (zatím zástupná grafika skurutů)
  privid: { hp: 260, v: 0.12, vys: 0.3, dosah: 0.09, dmg: 10, body: 300, obr: 'skurut', cd: 1.4, ruka: 0.6, chlad: 16, filtr: 'hue-rotate(190deg) brightness(.8)', pruhl: 0.7 },
  boss: { hp: 30000, v: 0.1, vys: 0.5, dosah: 0.2, dmg: 28, body: 15000, obr: 'troll', cd: 1.5, ruka: 0.75, chlad: 10, filtr: 'hue-rotate(230deg) brightness(.75) saturate(1.3)' }
};
/* Vlastní grafika nepřátel: stačí vložit soubor (průhledné pozadí, postava čelem doleva) a nahradí zástupný obrázek:
   obrazky/Angmar/nepratele/vlk.webp · privid.webp · carodej.webp · (skret.webp, troll.webp) */
const NOVE = {};
let nep = [], // nepřátelé
  ledy = [], // ledová pole bosse
  vlnaFr = [], // fronta k vyvolání v aktuální vlně
  spawnT = 0,
  pauzaT = 0,
  odeslano = 0, // už odesláno do žebříčku
  skoreOdeslano = 0,
  texty = [];
function text(x, y, s, barva = '#ffd23a') {
  G.texty.push({ x, y, s, barva, t: 0 });
}
export function angReset() {
  nacti();
  Object.assign(A, {
    on: true,
    akt: 0,
    vlna: 0,
    stav: 'intro',
    t: 0,
    mraz: 0,
    boss: null,
    bossMrtvy: false,
    nekonecno: false,
    nekVlna: 0,
    bezZasahu: true,
    hlas: '',
    hlasT: 0,
    fade: 0,
    fadeDo: -1,
    kills: 0,
    wipT: 8
  });
  nep = [];
  ledy = [];
  vlnaFr = [];
  spawnT = 0;
  pauzaT = 0;
  odeslano = 0;
  skoreOdeslano = 0;
  texty = [];
  G.angmar = true;
  G.pravy = null;
  dropyReset();
  dropLogReset();
  hlas(akt().n, 3.2);
  zv('angVlk');
}
function hlas(s, t = 2.5) {
  A.hlas = s;
  A.hlasT = t;
}
function vyvolej(typ, xpx, h, w, strana) {
  const t = TYPY[typ];
  const x = Math.max(80, Math.min(sirkaSvetaPx(h) - 80, xpx));
  const e = {
    typ,
    t,
    x,
    g: pov(x, (A.altB || 0) + 0.12, h),
    hp: t.hp,
    hpMax: t.hp,
    smer: strana,
    vz: 0,
    stun: 0,
    utok: -1,
    cd: Math.random() * 0.6,
    led: typ === 'troll' ? 1 : 0, // ledový krunýř: bič ho téměř nebere, dokud ho oheň neroztaví
    tavT: 0,
    hit: 0,
    ph: Math.random() * 6.28
  };
  nep.push(e);
  return e;
}
function pripravVlnu(i) {
  const [s, t, v = 0, pr = 0] = akt().vlny[i];
  vlnaFr = [];
  for (let k = 0; k < s; k++) vlnaFr.push('skret');
  for (const [n, typ] of [[t, 'troll'], [v, 'vlk'], [pr, 'privid']])
    for (let k = 0; k < n; k++) vlnaFr.splice(Math.floor(Math.random() * (vlnaFr.length + 1)), 0, typ);
  spawnT = 1.2;
}
function pripravNekonecno(i) {
  vlnaFr = [];
  const s = 8 + i * 2;
  for (let k = 0; k < s; k++) vlnaFr.push('skret');
  for (const [n, typ] of [[2 + Math.floor(i * 0.8), 'troll'], [2 + i, 'vlk'], [Math.floor(i * 0.7), 'privid']])
    for (let k = 0; k < n; k++) vlnaFr.splice(Math.floor(Math.random() * (vlnaFr.length + 1)), 0, typ);
  spawnT = 1;
}

/* ---- zásahy ---- */
function zranE(e, n, x, y, krit = false) {
  if (e.hp <= 0) return;
  n *= ZMENA_D / 25; // 1 = „bič 4 → 100“ jako u draka
  n *= 1 + ((S.UP && S.UP.poskozeni) | 0) * 0.05;
  n *= prstenPoskozeni();
  if (e.led > 0) n *= 0.25;
  if (n >= 1 && (krit || Math.random() < ((S.UP && S.UP.kriticky) | 0) * 0.01)) {
    n *= 5;
    text(x, y - 34, 'KRITICKÝ ZÁSAH!', '#ff3a1a');
    zv('critical');
  }
  e.hp -= n;
  e.hit = 0.15;
  text(x, y, '−' + Math.round(n), e.led > 0 ? '#9fdcff' : '#ffb060');
  if (e.hp <= 0) smrt(e);
}
function smrt(e) {
  const kombo = Math.min(15, Math.max(1, G.bicKombo));
  G.skore += e.t.body * (1 + 0.1 * (kombo - 1));
  A.kills++;
  e.hp = 0;
  e.smrtT = 0;
  zv(e.typ === 'skret' || e.typ === 'vlk' ? 'eat' : 'troll');
  if (e.typ === 'boss') {
    A.boss = null;
    A.bossMrtvy = true;
    hlas('Čaroděj z Angmaru padl!', 5);
    for (let i = 0; i < 5; i++) zkusDrop('angmar', e.x + (i - 2) * 50, A.zemY - e.g * A.hh - 30);
  } else zkusDrop('angmar', e.x, A.zemY - e.g * A.hh - 30);
}
function prstenId() {
  return S.acct && S.acct.pin && typeof S.acct.prsten === 'string' ? S.acct.prsten : '';
}
function prstenInfo() {
  const p = S.acct && S.acct.inventar && S.acct.inventar.prsteny && S.acct.inventar.prsteny.angmar,
    test = S.acct && String(S.acct.nick || '').toLowerCase() === 'test';
  if (prstenId() !== 'angmar' || (!p && !test) || (p && p.ztracen)) return null;
  return { en: (p && p.en) | 0 };
}
const prstenPoskozeni = () => (prstenInfo() ? 1.1 : 1);
const prstenMraz = () => {
  const p = prstenInfo();
  return p ? Math.max(0.2, 1 - 0.5 - 0.03 * p.en) : 1;
};
function blizko(e, bx, rozsah) {
  return Math.abs(e.x - bx) < rozsah;
}
// bič: kruh kolem těla Balroga (jako u draka)
export function angBic(bTelo, h) {
  const dr = h * 0.2 * dosahBice();
  let trefa = false;
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const vys = e.t.vys * h,
      ey = A.zemY - e.g * h - vys / 2;
    if (Math.abs(e.x - bTelo[0]) < dr + vys * 0.25 && Math.abs(ey - bTelo[1]) < dr + vys / 2) {
      if (!trefa) {
        G.bicKombo++;
        G.bicKomboMax = Math.max(G.bicKomboMax, G.bicKombo);
        G.bicT = 0;
        zv('soulShot');
      }
      trefa = true;
      zranE(e, 100, e.x, ey - vys / 2);
      e.x += Math.sign(e.x - bTelo[0] || 1) * h * (e.typ === 'skret' ? 0.05 : 0.015);
      e.stun = Math.max(e.stun, 0.25);
      G.zar = Math.min(100, G.zar + 4);
      if (G.bicKombo >= 2) text(bTelo[0], bTelo[1] - h * 0.2, 'Kombo ' + G.bicKombo + '×', '#ffd24a');
    }
  }
  return trefa;
}
export function angVlna(bTelo, h) {
  for (const e of nep) {
    if (e.hp <= 0 || Math.hypot(e.x - bTelo[0], A.zemY - e.g * h - bTelo[1]) > h * 0.95) continue;
    e.led = 0;
    zranE(e, e.typ === 'boss' ? 30 : 300, e.x, A.zemY - e.g * h - e.t.vys * h * 0.5);
    e.stun = Math.max(e.stun, 1.2);
    e.x += Math.sign(e.x - bTelo[0] || 1) * h * 0.15;
  }
  A.mraz = Math.max(0, A.mraz - 40);
}
// lano: chytí nejbližšího nepřítele v dosahu, přitáhne ho a omráčí
export function angLano(x, y, h) {
  let nej = null,
    dn = 1e9;
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const ey = A.zemY - e.g * h - e.t.vys * h * 0.5,
      d = Math.hypot(e.x - x, ey - y);
    if (d < h * 0.45 + e.t.vys * h * 0.3 && d < dn) {
      dn = d;
      nej = e;
    }
  }
  if (!nej) return false;
  A.drzi = nej;
  nej.pritah = 0.35;
  nej.stun = nej.typ === 'boss' ? 0.8 : 1.6;
  zranE(nej, 60, nej.x, A.zemY - nej.g * h - nej.t.vys * h);
  text(nej.x, A.zemY - nej.g * h - nej.t.vys * h - 30, 'Přitažen!', '#ffe680');
  return true;
}
export function angLanoCil(ruka, dosah, B) {
  if (A.drzi && A.drzi.hp > 0) return [A.drzi.x, A.zemY - A.drzi.g * A.hh - A.drzi.t.vys * A.hh * 0.55];
  // míří na nejbližšího nepřítele před Balrogem, jinak šikmo vzhůru
  let nej = null,
    dn = 1e9;
  for (const e of nep) {
    if (e.hp <= 0 || Math.sign(e.x - ruka[0]) !== B.smer) continue;
    const d = Math.abs(e.x - ruka[0]);
    if (d < dn && d < dosah) {
      dn = d;
      nej = e;
    }
  }
  if (nej) return [nej.x, A.zemY - nej.g * A.hh - nej.t.vys * A.hh * 0.55];
  return null;
}

/* ---- jeden snímek logiky (po soubojKrok) ---- */
export function angKrok(dt, o) {
  const { B, w, h, castice, bTelo, zem, kam } = o;
  A.hh = h;
  A.zemY = zem;
  A.t += dt;
  G.angmar = true;
  const worldW = sirkaSvetaPx(h);
  const bx = bTelo[0];
  A.altB = B.alt || 0;
  A.bx = bx;
  // chladnutí přebíjení: mráz zpomalí nabíjení (jen přebíjení, ne chůzi ani skok)
  const f = 1 - 0.55 * (A.mraz / 100);
  if (f < 1) {
    for (const k of ['lanoCd', 'skokCd', 'ohenCd', 'bicCd']) if (G[k] > 0) G[k] += dt * (1 - f);
    if (G.bicDobij) G.bicProg = Math.max(0, G.bicProg - (dt / ((CFG_WHIP() * 1.5) / 5)) * (1 - f) * 0.5);
  }
  // mráz: roste v jeskyni, u ohňů (ohniska) a při chrlení ohně klesá
  const ra = akt();
  let teplo = 0;
  for (const [bxp, byp] of ra.braz) {
    const px = (bxp / 100) * sirkaSvetaPx(h);
    if (Math.abs(px - bx) < h * 0.2) teplo = 1;
    void byp;
  }
  if (!G.konec && A.stav !== 'prechod') {
    A.mraz += ra.mraz * prstenMraz() * dt * 1.5;
    if (teplo) A.mraz -= 14 * dt;
    if (B.ohen >= 0) A.mraz -= 9 * dt;
  }
  const mrazPred = A.mrazPred || 0;
  A.mraz = Math.max(0, Math.min(100, A.mraz));
  if (mrazPred < 70 && A.mraz >= 70) {
    zv('angMraz');
    text(bx, bTelo[1] - 100, 'Mráz zpomaluje přebíjení!', '#9fdcff');
  }
  A.mrazPred = A.mraz;
  A.teplo = teplo;

  // ohnivý proud zasahuje nepřátele (taví ledový krunýř)
  const rx = h * 0.1,
    ry = h * 0.15;
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const ey = zem - e.g * h - e.t.vys * h * 0.5;
    let v = 0;
    for (const c of castice) {
      if (c.b !== 1 || c.z !== 'b' || c.t / c.d > 0.75) continue;
      const a = (c.x - e.x) / (rx + e.t.vys * h * 0.12),
        b = (c.y - ey) / (ry + e.t.vys * h * 0.3);
      if (a * a + b * b <= 1) v++;
    }
    if (v) {
      e.tavT += dt;
      if (e.led > 0 && e.tavT > 0.8) {
        e.led = 0;
        text(e.x, ey - e.t.vys * h * 0.5, 'Led roztál!', '#ffcf80');
        zv('angLed');
      }
      e.pal = (e.pal || 0) + dt;
      if (e.pal > 0.12) {
        e.pal = 0;
        zranE(e, e.typ === 'boss' ? 6 : 18, e.x, ey - e.t.vys * h * 0.4);
      }
    }
  }

  /* --- průběh jednání --- */
  if (G.konec) {
    G.pravy = konecPravy();
  } else {
    switch (A.stav) {
      case 'intro':
        if (A.t > 3.2) {
          A.stav = 'vlny';
          A.vlna = 0;
          pripravVlnu(0);
          hlas('Vlna 1 / ' + ra.vlny.length);
        }
        break;
      case 'vlny':
      case 'nekonecno': {
        const zije = nep.filter(e => e.hp > 0).length;
        if (vlnaFr.length) {
          spawnT -= dt;
          if (spawnT <= 0 && zije < (A.nekonecno ? 12 : 9)) {
            const typ = vlnaFr.shift(),
              vpravo = Math.random() < 0.55;
            vyvolej(typ, vpravo ? kam + w + 90 : kam - 90, h, w, vpravo ? -1 : 1);
            spawnT = 0.7 + Math.random() * 0.9;
          }
        } else if (!zije) {
          pauzaT += dt;
          if (pauzaT > 2.4) {
            pauzaT = 0;
            if (A.nekonecno) {
              A.nekVlna++;
              G.skore += 250;
              pripravNekonecno(A.nekVlna);
              hlas('Nekonečno – vlna ' + (A.nekVlna + 1));
            } else if (A.vlna + 1 < ra.vlny.length) {
              A.vlna++;
              G.skore += 100 * (A.akt + 1);
              pripravVlnu(A.vlna);
              hlas('Vlna ' + (A.vlna + 1) + ' / ' + ra.vlny.length);
            } else if (A.akt < 2) {
              A.stav = 'brana';
              G.skore += 500 * (A.akt + 1) + (A.bezZasahu ? 1000 : 0);
              if (A.bezZasahu) text(bx, bTelo[1] - 80, 'Bez zásahu +1000', '#8fe8ff');
              hlas('Cesta je volná – pokračuj doprava →', 4);
              zv('angBrana');
            } else {
              A.stav = 'boss';
              hlas('Čaroděj z Angmaru!', 4);
              zv('angBoss');
              const b = vyvolej('boss', kam + w * 0.85, h, w, -1);
              b.fazeHl = 0;
              A.boss = b;
            }
          }
        }
        break;
      }
      case 'brana':
        if (bx > worldW - w * 0.3 || B.x > angSvet(w, h) - 0.3) {
          A.stav = 'prechod';
          A.fadeDo = 1;
        }
        break;
      case 'prechod':
        A.fade += dt * (A.fadeDo > 0 ? 1.2 : -1.2);
        if (A.fadeDo > 0 && A.fade >= 1) {
          A.akt++;
          A.vlna = 0;
          A.mraz = Math.max(0, A.mraz - 30);
          nep = [];
          vlnaFr = [];
          A.bezZasahu = true;
          B.x = 0.3;
          B.zak = pov(0.3 * w, 0.2, h);
          B.pada = false;
          B.skok = -1;
          A.fadeDo = -1;
          A.stav = 'intro';
          A.t = 0;
          hlas(akt().n, 3.2);
          zv(A.akt === 2 ? 'angVitr' : 'angVlk');
        } else if (A.fadeDo < 0 && A.fade <= 0) A.fade = 0;
        break;
      case 'boss':
        if (A.bossMrtvy) {
          A.stav = 'konecBoss';
          A.t2 = 0;
          odesliBossa();
        }
        break;
      case 'konecBoss':
        A.t2 += dt;
        if (A.t2 > 5) {
          A.stav = 'nekonecno';
          A.nekonecno = true;
          A.nekVlna = 0;
          pripravNekonecno(0);
          hlas('Nekonečný režim – vydrž co nejdéle', 4);
        }
        break;
    }
    G.pravy = pravyUkazatel();
  }
  if (A.fade > 0 && A.stav !== 'prechod') A.fade = Math.max(0, A.fade - dt * 2);
  if (A.hlasT > 0) A.hlasT -= dt;
  if (A.wipT > 0) A.wipT -= dt;

  /* --- nepřátelé --- */
  for (const e of nep) {
    e.ph += dt;
    e.hit = Math.max(0, e.hit - dt);
    if (e.hp <= 0) {
      e.smrtT += dt;
      continue;
    }
    // šikmé svislé: stoupá po schodech, ze hran padá
    const gg = pov(e.x, e.g, h);
    if (gg >= e.g - 0.02) {
      e.g = gg;
      e.vz = 0;
    } else {
      e.vz -= 12 * dt;
      e.g = Math.max(gg, e.g + e.vz * dt);
    }
    if (e.pritah > 0) {
      e.pritah -= dt;
      e.x += (bx + B.smer * h * 0.12 - e.x) * Math.min(1, dt * 9);
      if (e.pritah <= 0) A.drzi = null;
    }
    e.stun = Math.max(0, e.stun - dt);
    if (e.stun > 0) continue;
    const dx = bx - e.x,
      dgy = e.g - (B.alt || 0),
      smer = Math.sign(dx) || 1;
    e.smer = smer;
    const dosahPx = e.t.dosah * h + (e.typ === 'boss' ? h * 0.1 : 0);
    if (e.utok >= 0) {
      e.utok += dt;
      if (e.utok >= e.t.ruka * 0.6 && !e.zasah) {
        e.zasah = true;
        if (Math.abs(bx - e.x) < dosahPx * 1.25 && Math.abs(e.g - (B.alt || 0)) < 0.13) {
          A.bezZasahu = false;
          zranBalroga(e.t.dmg, bTelo);
          if (e.t.chlad) A.mraz = Math.min(100, A.mraz + e.t.chlad * (e.typ === 'boss' ? 1 : prstenMraz()));
          B.otres = Math.max(B.otres || 0, e.t.vys > 0.3 ? 0.7 : 0.2);
          if (e.t.vys > 0.3) B.x += Math.sign(bx - e.x || 1) * 0.04;
        } else if (G.nezr > 0 && B.uskok && B.skok >= 0 && Math.abs(bx - e.x) < dosahPx * 1.6) {
          G.zar = 100; // dokonalý úskok
          text(bx, bTelo[1] - 60, 'Dokonalý úskok!', '#ffd24a');
        }
      }
      if (e.utok >= e.t.ruka) {
        e.utok = -1;
        e.cd = e.t.cd * (0.8 + Math.random() * 0.5);
      }
      continue;
    }
    e.cd -= dt;
    const rychl = e.t.v * h * (A.boss && e.typ === 'boss' && A.boss.hp < A.boss.hpMax * 0.33 ? 1.5 : 1);
    if (Math.abs(dx) > dosahPx * 0.8) {
      // nesejde z útesu, když hráč není níž
      const nx = e.x + smer * rychl * dt,
        ng = pov(nx, e.g, h);
      if (ng >= e.g - 0.05 || (B.alt || 0) < e.g - 0.05) {
        e.x = Math.max(60, Math.min(worldW - 60, nx));
        e.zasekT = 0;
      } else e.zasekT = (e.zasekT || 0) + dt;
      // zaseknutý nepřítel (hráč je na jiném patře) se po chvíli objeví u hráče, ať vlna nikdy neuvízne
      if (Math.abs(dgy) > 0.1) e.zasekT = (e.zasekT || 0) + dt * 0.5;
      if ((e.zasekT || 0) > 5 || Math.abs(dx) > w * 2.2) {
        const vpravo = bx < worldW / 2 || Math.random() < 0.5;
        e.x = Math.max(80, Math.min(worldW - 80, bx + (vpravo ? 1 : -1) * w * 0.55));
        e.g = pov(e.x, (B.alt || 0) + 0.05, h);
        e.zasekT = 0;
      }
    } else if (e.cd <= 0 && Math.abs(dgy) < 0.13) {
      e.utok = 0;
      e.zasah = false;
      zv(e.typ === 'skret' ? 'whipKratky' : 'troll');
    }
    if (e.typ === 'boss') bossKrok(e, dt, B, bTelo, w, h);
  }
  nep = nep.filter(e => e.hp > 0 || e.smrtT < 0.8);
  // ledová pole bosse
  for (const p of ledy) {
    p.t += dt;
    if (!p.zasah && p.t >= p.d) {
      p.zasah = true;
      if (Math.abs(bx - p.x) < h * 0.26 && (B.alt || 0) < p.g + 0.1) {
        A.bezZasahu = false;
        zranBalroga(12, bTelo);
        A.mraz = Math.min(100, A.mraz + 25);
        zv('hit');
      }
    }
  }
  ledy = ledy.filter(p => p.t < p.d + 0.6);
  // sebrání dropu
  const vzal = seberDropy('angmar', bx, bTelo[1] + h * 0.1, h * 0.16);
  if (vzal) text(bx, bTelo[1] - 80, vzal.n, '#ffe680');
  dropyKrok(dt * 60);
  // pád Balroga mimo (bezpečnost): nic, podlaha je vždy
  void texty;
  // konec hry
  if (G.konec === 'prohra' && !skoreOdeslano) {
    skoreOdeslano = 1;
    odesliKonec();
  }
}
const CFG_WHIP = () => CFG.whipCd;
function bossKrok(e, dt, B, bTelo, w, h) {
  const p = e.hp / e.hpMax,
    faze = p > 0.66 ? 1 : p > 0.33 ? 2 : 3;
  if (faze !== e.fazeHl) {
    e.fazeHl = faze;
    if (faze > 1) {
      hlas(faze === 2 ? 'Ledová pole!' : 'Čaroděj zuří!', 3);
      zv('angBoss');
      e.led = 0;
    }
  }
  e.bossT = (e.bossT || 0) + dt;
  // vyvolá skřety
  e.sumT = (e.sumT || 6) - dt;
  if (e.sumT <= 0 && nep.filter(q => q.typ === 'skret' && q.hp > 0).length < 6) {
    e.sumT = faze === 1 ? 11 : 8;
    for (let i = 0; i < 2 + faze; i++) vyvolej('skret', e.x + (i - 2) * 90, h, w, 1);
    hlas('Přivolává služebníky', 2);
  }
  if (faze >= 2) {
    e.ledT = (e.ledT ?? 4) - dt;
    if (e.ledT <= 0) {
      e.ledT = faze === 2 ? 7 : 4.5;
      ledy.push({ x: bTelo[0], g: B.zak, t: 0, d: 1.2 });
      zv('whip');
    }
  }
}
function pravyUkazatel() {
  if (A.boss && A.boss.hp > 0) return { podil: A.boss.hp / A.boss.hpMax, barva: '#8a2be2', text: 'Čaroděj ' + Math.ceil(A.boss.hp) };
  return { podil: A.mraz / 100, barva: '#4cc8ff', text: 'Mráz ' + Math.round(A.mraz) + ' %' };
}
function konecPravy() {
  return { podil: 0, barva: '#4cc8ff', text: '', konecInfo: A.nekonecno ? 'Nekonečno: vlna ' + (A.nekVlna + 1) : A.bossMrtvy ? 'Čaroděj poražen' : 'Jednání ' + (A.akt + 1) + ' / 3' };
}

/* ---- odeslání do žebříčku a na server ---- */
function odesliBossa() {
  const s = Math.round(G.skore);
  odeslano = s;
  G.tokMsg = S.acct && S.acct.pin ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají';
  submitAngmar(s, true, G.bicKomboMax, s)
    .catch(e => {
      varuj('angmar/skore', e);
      return false;
    })
    .then(r => {
      if (r === 'predmet') {
        zapisDrop('Prsten Angmaru');
        hlas('Získal jsi Prsten Angmaru! (Inventář)', 5);
      }
      if (r && S.acct) G.tokMsg = 'Tokeny: +' + Math.min(50000, s) + '  (celkem ' + (S.acct.tokeny | 0) + ')';
      else if (S.acct && S.acct.pin) G.tokMsg = 'Tokeny: skóre se nepodařilo uložit';
    });
}
// odchod z levelu uprostřed hry (Esc): dosažené skóre se uloží také (tokeny jen za přírůstek)
export function angZavri() {
  if (!A.on || G.konec || skoreOdeslano) return;
  const s = Math.round(G.skore);
  if (s - odeslano < 100) return;
  const prirustek = s - odeslano;
  odeslano = s;
  skoreOdeslano = 1;
  submitAngmar(s, A.bossMrtvy, G.bicKomboMax, prirustek).catch(e => varuj('angmar/skore', e));
}
function odesliKonec() {
  const s = Math.round(G.skore),
    dok = A.bossMrtvy;
  S.board = null;
  S.boardFor = 'angmar';
  S.boardMsg = 'Načítám žebříček…';
  G.tokMsg = S.acct && S.acct.pin ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají';
  const prirustek = Math.max(0, s - odeslano);
  const hotovoPo = r => {
    if (r && S.acct) G.tokMsg = 'Tokeny: +' + Math.min(50000, prirustek) + '  (celkem ' + (S.acct.tokeny | 0) + ')';
    else if (S.acct && S.acct.pin) G.tokMsg = 'Tokeny: skóre se nepodařilo uložit';
    return loadBoard('angmar');
  };
  if (prirustek <= 0 && !dok) return hotovoPo(false);
  submitAngmar(s, dok, G.bicKomboMax, prirustek)
    .catch(e => {
      varuj('angmar/skore', e);
      return false;
    })
    .then(hotovoPo);
}

/* ---- kreslení ---- */
export function angPozadi(ctx, w, h, kam) {
  const a = akt(),
    im = OBR[Math.min(A.akt | 0, 2)];
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, w, h);
  if (!hotovo(im)) return;
  const sw = sirkaSvetaPx(h),
    ih = a.sc * h,
    // malba se posouvá s kamerou 1:1 (po cestičkách se chodí, takže musí sedět přesně)
    x0 = -kam,
    y0 = a.dy * h;
  ctx.drawImage(im, x0, y0, sw, ih);
  if (a.sc > 1) {
    // nad oříznutým pásem hradby: temné nebe
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, y0 + 0.36 * ih));
    g.addColorStop(0, '#05080d');
    g.addColorStop(1, 'rgba(5,8,13,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, Math.max(1, y0 + 0.36 * ih));
  }
  // mráz: modravý závoj; teplo u ohniště: oranžová záře
  if (A.mraz > 0) {
    ctx.fillStyle = 'rgba(80,150,230,' + (A.mraz / 100) * 0.22 + ')';
    ctx.fillRect(0, 0, w, h);
  }
}
const SK = (e, h) => e.t.vys * h;
export function angSvetKresli(ctx, w, h, dt, t, zem, kam) {
  const a = akt();
  if (A.debug) {
    ctx.save();
    ctx.lineWidth = 3;
    a.pl.forEach((q, i) => {
      const y0 = (q[2] * a.sc) / 100 + a.dy,
        y1 = ((q.length > 3 ? q[3] : q[2]) * a.sc) / 100 + a.dy;
      ctx.strokeStyle = 'hsl(' + ((i * 47) % 360) + ',100%,60%)';
      ctx.beginPath();
      ctx.moveTo((q[0] / 100) * sirkaSvetaPx(h), y0 * h);
      ctx.lineTo((q[1] / 100) * sirkaSvetaPx(h), y1 * h);
      ctx.stroke();
    });
    ctx.restore();
  }
  // záře ohnišť (teplo)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [bxp, byp] of a.braz) {
    const px = (bxp / 100) * sirkaSvetaPx(h),
      py = (byp * a.sc) / 100 + a.dy;
    if (px < kam - 300 || px > kam + w + 300) continue;
    const r = h * 0.32 * (0.9 + 0.1 * Math.sin(t * 7 + px)),
      g = ctx.createRadialGradient(px, py * h, 0, px, py * h, r);
    g.addColorStop(0, 'rgba(255,150,40,.28)');
    g.addColorStop(1, 'rgba(255,100,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py * h - r, r * 2, r * 2);
  }
  ctx.restore();
  // ledová pole bosse
  for (const p of ledy) {
    const k = Math.min(1, p.t / p.d),
      y = zem - p.g * h;
    ctx.save();
    ctx.globalAlpha = p.zasah ? Math.max(0, 1 - (p.t - p.d) / 0.6) : 0.25 + 0.35 * k;
    ctx.fillStyle = p.zasah ? '#bfe8ff' : '#5ab4ff';
    ctx.beginPath();
    ctx.ellipse(p.x, y, h * 0.26, h * 0.05, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }
  // nepřátelé (zdálky dozadu podle výšky plochy: kdo stojí výš, je menší)
  const seznam = nep.slice().sort((p, q) => p.g - q.g);
  for (const e of seznam) {
    const obr = NOVE[e.typ] || img[e.t.obr],
      zastup = !NOVE[e.typ],
      vh = SK(e, h),
      y = zem - e.g * h;
    if (e.x < kam - 400 || e.x > kam + w + 400) continue;
    ctx.save();
    ctx.translate(e.x, y);
    // stín
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, vh * 0.22, vh * 0.04, 0, 0, 6.2832);
    ctx.fill();
    if (e.hp <= 0) ctx.globalAlpha = Math.max(0, 1 - e.smrtT / 0.8);
    if (obr && obr.naturalWidth) {
      const asp = obr.naturalWidth / obr.naturalHeight,
        kv = e.utok >= 0 ? 1 + 0.08 * Math.sin((e.utok / e.t.ruka) * Math.PI) : 1,
        bob = Math.abs(Math.sin(e.ph * (e.typ === 'skret' ? 9 : 4))) * vh * 0.02;
      ctx.translate(0, -bob);
      ctx.scale(zastup ? (e.smer < 0 ? 1 : -1) : e.smer < 0 ? 1 : -1, 1); // sprity jsou otočené doleva
      if (e.t.pruhl) ctx.globalAlpha *= e.t.pruhl;
      if (zastup && e.t.filtr) ctx.filter = e.t.filtr;
      else if (e.led > 0) ctx.filter = 'hue-rotate(160deg) saturate(1.3) brightness(1.1)';
      if (e.hit > 0) ctx.filter = (ctx.filter === 'none' ? '' : ctx.filter + ' ') + 'brightness(1.8)';
      if (e.stun > 0) ctx.rotate(0.06 * Math.sin(e.ph * 30));
      ctx.drawImage(obr, (-vh * asp * kv) / 2, -vh * kv, vh * asp * kv, vh * kv);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = e.typ === 'boss' ? '#6a2aa0' : e.typ === 'troll' ? '#5a6a7a' : '#4a7a3a';
      ctx.fillRect(-vh * 0.2, -vh, vh * 0.4, vh);
    }
    ctx.restore();
    if (e.hp > 0 && e.typ !== 'skret' && e.typ !== 'boss') {
      ctx.fillStyle = '#000a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60, 6);
      ctx.fillStyle = e.led > 0 ? '#9fdcff' : '#e0401a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60 * Math.max(0, e.hp / e.hpMax), 6);
    }
  }
  kresliDropy('angmar', d => [Math.max(170, Math.min(sirkaSvetaPx(h) - 170, d.x)), d.y, 76], ctx);
}
// text se vejde do šířky (zmenší písmo)
function vejdi(ctx, t, x, y, px, maxW, bold = '') {
  ctx.font = bold + px + 'px Georgia,serif';
  const sirka = ctx.measureText(t).width;
  if (sirka > maxW) ctx.font = bold + Math.max(9, Math.floor((px * maxW) / sirka)) + 'px Georgia,serif';
  ohFill(ctx, t, x, y);
}
export function angHud(ctx, w, h) {
  ctx.save();
  ctx.textAlign = 'center';
  // jednání, vlna a skóre
  const ra = akt();
  ctx.fillStyle = '#bfe8ff';
  if (!G.konec) {
    const st = A.nekonecno
      ? 'Nekonečno · vlna ' + (A.nekVlna + 1)
      : A.stav === 'boss' || A.stav === 'konecBoss'
        ? 'Čaroděj z Angmaru'
        : ra.n + ' · vlna ' + Math.min(A.vlna + 1, ra.vlny.length) + '/' + ra.vlny.length;
    vejdi(ctx, st, w / 2, h < 520 ? 58 : 78, 15, w * 0.9);
  }
  // hlášení uprostřed
  if (A.hlasT > 0 && A.hlas) {
    ctx.globalAlpha = Math.min(1, A.hlasT);
    ctx.fillStyle = '#cfeaff';
    vejdi(ctx, A.hlas, w / 2, h * 0.4, Math.round(Math.min(46, w * 0.05)), w * 0.9, 'bold ');
    ctx.globalAlpha = 1;
  }
  // šipka k bráně
  if (A.stav === 'brana') {
    ctx.font = 'bold 40px Georgia,serif';
    ctx.fillStyle = '#ffd23a';
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 200);
    ohFill(ctx, '→', w - 60, h * 0.4);
    ctx.globalAlpha = 1;
  }
  // boss: pruh životů dole nahoře
  if (A.boss && A.boss.hp > 0) {
    const bw = Math.min(520, w * 0.5),
      x = w / 2 - bw / 2,
      y = 92;
    ctx.fillStyle = '#000a';
    ctx.fillRect(x - 2, y - 2, bw + 4, 14);
    ctx.fillStyle = '#8a2be2';
    ctx.fillRect(x, y, bw * (A.boss.hp / A.boss.hpMax), 10);
  }
  // upozornění: rozpracováno
  if (A.wipT > 0 && !G.konec) {
    ctx.globalAlpha = Math.min(1, A.wipT);
    ctx.fillStyle = '#ffd9a0';
    vejdi(ctx, 'Angmar ještě není hotový – je v procesu (grafika a nepřátelé se doplňují).', w / 2, h - 60, 14, w * 0.8);
    ctx.globalAlpha = 1;
  }
  // chladná mlha okrajů podle mrazu + info o teple
  if (A.mraz > 60) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, 'rgba(120,190,255,0)');
    g.addColorStop(1, 'rgba(120,190,255,' + ((A.mraz - 60) / 40) * 0.35 + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (A.teplo && !G.konec) {
    ctx.fillStyle = '#ffb060';
    vejdi(ctx, '🔥 U ohniště se zahřeješ', w / 2, h < 520 ? 74 : 100, 13, w * 0.8);
  }
  if (A.fade > 0) {
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, A.fade) + ')';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
export const angNep = () => nep;
