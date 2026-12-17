/* Angmar – třetí „akční“ level na enginu (js/erebor/engine.js: stejná chůze, skok, bič, lano, oheň a vylepšení
   z Inventáře). Engine volá háčky levelu (js/angmar/level-angmar.js → angPovrch, angPozadi, angKrok…); všechno, co je Angmar, je v tomto souboru:
   tři jednání (tři malby), vlny nepřátel (zatím skřet a troll), mráz (zpomaluje jen přebíjení), bossi, skóre a konec.
   Souřadnice: pixely světa (stejné jako Balrog v engine.js), výška nad podlahou = podíl výšky obrazovky (jako B.zak). */
import { S } from '../zaklad/stav.js';
import { sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { BUILD, CFG } from '../config.js';
import { loadBoard, submitAngmar } from '../ucet/zebricek.js';
import { dropLogReset, dropyKrok, dropyMeritko, dropyReset, seberDropy, zapisDrop } from '../ucet/predmety.js';
import { G, zranBalroga } from '../erebor/souboj.js';
import { B as B_ } from '../erebor/engine.js';
import { nactiMapu } from '../erebor/level-mapy.js';
import { AKTY, MER, OHNISTE, TYPY } from './data.js';
import { prstenMraz, zranE } from './zasahy.js';
import { angMapa } from './mapa-akty.js';
import './kresba.js';

export const A = { on: false };
const ZEM = 0.86; // stejná čára podlahy jako v engine.js
export const OBR = [0, 1, 2].map(() => new Image());
let nacteno = false;
// obrázky se stahují až při vstupu do Angmaru (ne při startu hry)
function nacti() {
  if (nacteno) return;
  nacteno = true;
  OBR.forEach((i, k) => (i.src = 'obrazky/Angmar/Angmar ' + (3 - k) + '.webp?v=' + BUILD));
  // úpravy z editoru (chodníky, ohniště, vlny) – přednost před výchozími daty v data.js
  nactiMapu('angmar').then(d => d && angMapa(d));
  for (const [typ, n] of [['skret', 'skret'], ['troll', 'troll'], ['vlk', 'vlk'], ['privid', 'privid'], ['boss', 'carodej']]) {
    const i = new Image();
    i.onload = () => (NOVE[typ] = i);
    i.src = 'obrazky/Angmar/nepratele/' + n + '.webp?v=' + BUILD;
  }
}
// po odchodu z Angmaru: zahodit malby a obrázky nepřátel (paměť mobilu); při dalším vstupu se načtou znovu
export function angUvolni() {
  nacteno = false;
  OBR.forEach((_, k) => (OBR[k] = new Image()));
  for (const k of Object.keys(NOVE)) delete NOVE[k];
}
// pro obrazovku načítání enginu: malba prvního jednání (další se dotáhnou během hry)
export const angNacti = nacti;
export const angObrazky = () => [OBR[0]];
export const hotovo = i => i && i.complete && i.naturalWidth > 0;
export const zv = k => {
  try {
    sfx[k]();
  } catch (e) {}
};

export const akt = () => AKTY[Math.min(A.akt | 0, AKTY.length - 1)];
export const sirkaSvetaPx = h => akt().sc * 3 * h;
export const angSvet = (w, h) => Math.max(1.2, sirkaSvetaPx(h) / w);
// výška plochy pod nohama (podíl h nad podlahou) pro někoho ve výšce alt; x v pixelech světa
function pov(xpx, alt, h, ignor = 9) {
  const a = akt(),
    u = (xpx / sirkaSvetaPx(h)) * 100;
  let best = null,
    low = 9;
  for (const s of a.pl) {
    if (u < s[0] || u > s[1]) continue;
    const y1 = s.length > 3 ? s[3] : s[2],
      y = s[2] + (y1 - s[2]) * ((u - s[0]) / Math.max(0.001, s[1] - s[0])),
      g = ZEM - (y * a.sc) / 100 - a.dy;
    if (g >= ignor) continue; // propadnutí: přeskočená plocha
    low = Math.min(low, g);
    if (g <= alt + 0.025 && (best === null || g > best)) best = g;
  }
  return best === null ? (low === 9 ? 0 : low) : best;
}
/* mapa plošin pro hledání cesty nepřátel: sloupce po ~0,8 % šířky světa, v každém seřazené výšky ploch (g) */
const SL = 120;
let graf = null,
  grafT = -9;
function stavGraf(h) {
  if (graf && graf.akt === A.akt && graf.h === h && A.t - grafT < 1) return graf;
  const a = akt(),
    cols = [];
  for (let c = 0; c < SL; c++) {
    const u = (c * 100) / (SL - 1),
      gs = [];
    for (const s of a.pl) {
      if (u < s[0] || u > s[1]) continue;
      const y1 = s.length > 3 ? s[3] : s[2],
        g = ZEM - ((s[2] + (y1 - s[2]) * ((u - s[0]) / Math.max(0.001, s[1] - s[0]))) * a.sc) / 100 - a.dy;
      if (!gs.some(q => Math.abs(q - g) < 0.012)) gs.push(g);
    }
    cols.push(gs.sort((p, q) => p - q));
  }
  graf = { akt: A.akt, h, cols };
  grafT = A.t;
  return graf;
}
// nejbližší plocha ve sloupci k výšce g (index) nebo -1
const nejblizsi = (gs, g, tol) => {
  let b = -1;
  gs.forEach((q, i) => {
    if (Math.abs(q - g) <= tol && (b < 0 || Math.abs(q - g) < Math.abs(gs[b] - g))) b = i;
  });
  return b;
};
/* první krok nejkratší cesty (BFS) z plochy nepřítele k ploše Balroga: { druh: 'chuze' | 'skok' | 'pad' | 'propad', dc } nebo null */
function hledejCestu(e, bx, balt, h) {
  const { cols } = stavGraf(h),
    W = sirkaSvetaPx(h),
    col = x => Math.max(0, Math.min(SL - 1, Math.round((x / W) * (SL - 1)))),
    c0 = col(e.x),
    s0 = nejblizsi(cols[c0], e.g, 0.08),
    c1 = col(bx);
  if (s0 < 0) return null;
  const s1 = nejblizsi(cols[c1], balt, 0.15);
  if (s1 < 0) return null;
  const id = (c, s) => c * 12 + s,
    prev = new Map([[id(c0, s0), null]]);
  let fr = [[c0, s0]],
    cil = null;
  while (fr.length && !cil) {
    const dalsi = [];
    for (const [c, s] of fr) {
      if (Math.abs(c - c1) <= 2 && Math.abs(cols[c][s] - balt) < 0.12) {
        cil = [c, s];
        break;
      }
      const g = cols[c][s],
        sus = [];
      if (s > 0 && g - cols[c][s - 1] > 0.04) sus.push([c, s - 1, 'propad']);
      for (const dc of [-2, -1, 1, 2]) {
        const c2 = c + dc;
        if (c2 < 0 || c2 >= SL) continue;
        cols[c2].forEach((g2, s2) => {
          const d = g2 - g;
          // šikminy a schody (do ~0,13 h na sloupec) se chodí pěšky; skáče se jen přes skutečný stupeň
          if (Math.abs(dc) === 1 && Math.abs(d) <= 0.13) sus.push([c2, s2, 'chuze']);
          else if (d > 0.13 && d <= 0.22) sus.push([c2, s2, 'skok']);
          else if (Math.abs(dc) === 1 && d < -0.13 && !cols[c2].some(q => q < g - 0.13 && q > g2)) sus.push([c2, s2, 'pad']);
        });
      }
      for (const [c2, s2, druh] of sus) {
        const k = id(c2, s2);
        if (!prev.has(k)) {
          prev.set(k, { c, s, druh, c2 });
          dalsi.push([c2, s2]);
        }
      }
    }
    fr = dalsi;
  }
  if (!cil) return null;
  // zpět na první krok
  let k = id(cil[0], cil[1]),
    krok = null;
  while (prev.get(k)) {
    krok = prev.get(k);
    k = id(krok.c, krok.s);
  }
  return krok ? { druh: krok.druh, dc: krok.c2 - krok.c } : { druh: 'chuze', dc: Math.sign(c1 - c0) };
}
// nejvyšší plocha na daném x (px světa) nebo null
function nejvyssi(xpx, h) {
  const a = akt(),
    u = (xpx / sirkaSvetaPx(h)) * 100;
  let best = null;
  for (const s of a.pl) {
    if (u < s[0] || u > s[1]) continue;
    const y1 = s.length > 3 ? s[3] : s[2],
      g = ZEM - ((s[2] + (y1 - s[2]) * ((u - s[0]) / Math.max(0.001, s[1] - s[0]))) * a.sc) / 100 - a.dy;
    if (best === null || g > best) best = g;
  }
  return best;
}
// Balrog: A.pod = propadl se pod mapu (padá mimo obraz), A.propad = výška plochy, kterou propadává o patro níž
// svislá kamera: když je Balrog vysoko, svět se posune dolů (nejvýš po horní okraj malby)
export function angKameraY(B, h) {
  const a = akt(),
    kmax = Math.max(0, -((a.vrch || 0) * a.sc) / 100 - a.dy) * h;
  return Math.max(0, Math.min(kmax, (B.zak - 0.26) * h));
}
export const angPovrch = (x, alt, w, h) => (A.pod ? -0.7 : pov(x * w, alt, h, A.propad == null ? 9 : A.propad - 0.01));
// šipka dolu / S + skok: propadnutí o úroveň níž; na nejnižší úrovni pod mapu (objeví se nahoře, -1000 životů)
export function angPropad() {
  if (!A.on || A.stav === 'prechod' || A.pod || A.propad != null || !A.ww) return false;
  const xpx = B_.x * A.ww,
    zde = pov(xpx, B_.zak, A.hh),
    niz = pov(xpx, zde - 0.04, A.hh);
  if (Math.abs(zde - B_.zak) > 0.03) return false; // ve vzduchu nic
  if (niz < zde - 0.03) {
    A.propad = zde;
    A.propadT = 1.5;
  } else {
    A.pod = true;
    B_.pada = true;
    B_.skok = -1;
    B_.vz = -0.4;
    B_.padOd = B_.zak;
  }
  return true;
}

/* ---- stav ---- */
/* Vlastní grafika nepřátel: stačí vložit soubor (průhledné pozadí, postava čelem doleva) a nahradí zástupný obrázek:
   obrazky/Angmar/nepratele/vlk.webp · privid.webp · carodej.webp · (skret.webp, troll.webp) */
export const NOVE = {};
export const TYPY_ = TYPY; // pro testy
export let nep = [], // nepřátelé
  ledy = [], // ledová pole bosse
  strely = [], // kouzelné střely bosse (letí k Balrogovi)
  vlnaFr = [], // fronta k vyvolání v aktuální vlně
  spawnT = 0,
  pauzaT = 0,
  odeslano = 0, // už odesláno do žebříčku
  skoreOdeslano = 0,
  texty = [];
export function text(x, y, s, barva = '#ffd23a') {
  G.texty.push({ x, y, s, barva, t: 0 });
}
// okno změnilo velikost: pozice nepřátel, ledových polí, textů a dropů (px světa) se přepočítají
export const angStrely = () => strely;
export function angMeritko(r) {
  for (const e of nep) e.x *= r;
  for (const p of ledy) p.x *= r;
  for (const p of strely) {
    p.x *= r;
    p.y *= r;
    p.vx *= r;
    p.vy *= r;
  }
  for (const t of G.texty) {
    t.x *= r;
    t.y *= r;
  }
  A.bx *= r;
  dropyMeritko(r);
}
export function angReset() {
  nacti();
  Object.assign(A, {
    on: true,
    akt: 0,
    propad: null,
    pod: false,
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
  strely = [];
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
export function hlas(s, t = 2.5) {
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

// editor: skok na jednání i (začne od úvodu, bez nepřátel)
export function angSkokNaAkt(i) {
  A.akt = Math.max(0, Math.min(AKTY.length - 1, i | 0));
  A.stav = 'intro';
  A.t = 0;
  A.vlna = 0;
  nep = [];
  ledy = [];
  strely = [];
  vlnaFr = [];
  hlas(akt().n, 2);
}
/* ---- jeden snímek logiky (po soubojKrok) ---- */
const worldW0 = h => sirkaSvetaPx(h);
export function angKrok(dt, o) {
  const { B, w, h, castice, bTelo, zem, kam } = o;
  A.hh = h;
  A.ww = w;
  if (A.propad != null && (B.zak < A.propad - 0.04 || (A.propadT -= dt) <= 0)) A.propad = null;
  if (A.pod && B.zak < -0.45) {
    // spadl pod mapu: znovu se objeví nahoře na nejvyšší ploše, ztratí 1000 životů
    A.pod = false;
    let zg = null;
    for (let d = 0; zg === null && d < worldW0(h); d += 16) zg = nejvyssi(B.x * w + d, h) ?? nejvyssi(B.x * w - d, h);
    B.zak = zg === null ? 0 : zg;
    B.pada = false;
    B.skok = -1;
    B.vz = 0;
    zranBalroga(1000 / 10, bTelo, 0); // zranění se v souboji násobí ×10 (ZMENA) → skutečných 1000 životů
    zv('angLed');
  }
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
    if (Math.abs(px - bx) < h * 0.2 * MER * 1.6 * OHNISTE) teplo = 1;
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
  const rx = h * 0.1 * MER,
    ry = h * 0.15 * MER;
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
          // velké vlny (až 100 nepřátel): víc nepřátel naráz a rychlejší přísun
          const velka = Math.min(1, vlnaFr.length / 40);
          if (spawnT <= 0 && zije < (A.nekonecno ? 12 : 9) + Math.round(9 * velka)) {
            const typ = vlnaFr.shift(),
              vpravo = Math.random() < 0.55;
            vyvolej(typ, vpravo ? kam + w + 90 : kam - 90, h, w, vpravo ? -1 : 1);
            spawnT = (0.7 + Math.random() * 0.9) * (1 - 0.6 * velka);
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
          zv(A.akt === 0 ? 'angVitr' : 'angVlk');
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
    if (e.propad != null && (e.g < e.propad - 0.04 || (e.propT -= dt) <= 0)) e.propad = null;
    const gg = pov(e.x, e.g, h, e.propad == null ? 9 : e.propad - 0.01);
    if (gg >= e.g - 0.02 && e.vz <= 0) {
      e.g = gg;
      e.vz = 0;
    } else {
      e.vz -= 12 * dt;
      e.g = Math.max(gg, e.g + e.vz * dt);
    }
    if (e.pritah > 0) {
      e.pritah -= dt;
      // přitažení k Balrogovi: zdálky jen o kousek (zbývá e.pritahD px), zblízka až před něj
      const krok = (bx + Math.sign(e.x - bx || 1) * h * 0.12 * MER - e.x) * Math.min(1, dt * 9),
        mv = Math.min(Math.abs(krok), e.pritahD || 0);
      e.x += Math.sign(krok) * mv;
      e.pritahD = (e.pritahD || 0) - mv;
      if (e.pritah <= 0) A.drzi = null;
    }
    if (e.typ === 'boss' && bossAI(e, dt, B, bTelo, bx, w, h, worldW)) continue;
    e.stun = Math.max(0, e.stun - dt);
    if (e.stun > 0) continue;
    const dx = bx - e.x,
      dgy = e.g - (B.alt || 0),
      smer = Math.sign(dx) || 1;
    e.smer = smer;
    const dosahPx = e.t.dosah * h + (e.typ === 'boss' ? h * 0.1 * MER : 0);
    if (e.var > 0) {
      // varování před útokem (červené zablikání v kresba.js): nepřítel se napřáhne, pak teprve udeří
      e.var -= dt;
      if (e.var <= 0) {
        e.utok = 0;
        e.zasah = false;
        zv(e.typ === 'skret' ? 'angSkret' : 'troll');
      }
      continue;
    }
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
    // mezi patry: nepřítel hledá cestu k Balrogovi po plošinách (chůze, skok nahoru, seskok, propadnutí)
    let sm = smer,
      pruh = false;
    if (e.typ !== 'boss' && (Math.abs(dgy) > 0.1 || (e.zasekT || 0) > 1)) {
      if ((e.cestaT = (e.cestaT || 0) - dt) <= 0) {
        e.cestaT = 0.35;
        e.cesta = hledejCestu(e, bx, B.alt || 0, h);
      }
      const c = e.cesta;
      if (c) {
        pruh = true;
        if (c.druh === 'propad') {
          sm = 0;
          if (e.vz === 0) {
            e.propad = e.g;
            e.propT = 0.5;
          }
        } else {
          sm = Math.sign(c.dc) || smer;
          if (c.druh === 'skok' && e.vz === 0) {
            e.vz = 2.4; // skok (výška ~0,24 h)
            e.g += 0.03;
            e.skokSm = sm;
          }
        }
      }
    } else e.cesta = null;
    e.cd -= dt;
    const rychl = e.t.v * h * (A.boss && e.typ === 'boss' && A.boss.hp < A.boss.hpMax * 0.33 ? 1.5 : 1);
    if (e.vz !== 0 && e.skokSm) e.x = Math.max(60, Math.min(worldW - 60, e.x + e.skokSm * rychl * 2.5 * dt)); // ve skoku rychleji vpřed
    else if (e.vz === 0) e.skokSm = 0;
    if (pruh || Math.abs(dx) > dosahPx * 0.8) {
      // nesejde z útesu, když hráč není níž (po cestě mezi patry ano)
      const nx = e.x + sm * rychl * dt,
        ng = pov(nx, e.g, h);
      if (pruh || ng >= e.g - 0.05 || (B.alt || 0) < e.g - 0.05) {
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
      e.var = e.typ === 'boss' ? 0.5 : 0.4; // varování před útokem
    }
    if (e.typ === 'boss') bossKrok(e, dt, B, bTelo, w, h);
  }
  nep = nep.filter(e => e.hp > 0 || e.smrtT < 0.8);
  // kouzelné střely bosse: letí k Balrogovi, zasáhnou tělo (skokem se dá přeskočit)
  for (const p of strely) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.x - bTelo[0], p.y - bTelo[1]) < h * 0.09 * MER + p.r) {
      p.t = 99;
      A.bezZasahu = false;
      zranBalroga(p.dmg, bTelo);
      A.mraz = Math.min(100, A.mraz + 12);
      zv('hit');
      B.otres = Math.max(B.otres || 0, 0.4);
    }
  }
  strely = strely.filter(p => p.t < 4 && p.x > -200 && p.x < worldW + 200);
  // ledová pole bosse
  for (const p of ledy) {
    p.t += dt;
    if (!p.zasah && p.t >= p.d) {
      p.zasah = true;
      if (Math.abs(bx - p.x) < h * 0.26 * MER && (B.alt || 0) < p.g + 0.1) {
        A.bezZasahu = false;
        zranBalroga(12, bTelo);
        A.mraz = Math.min(100, A.mraz + 25);
        zv('hit');
      }
    }
  }
  ledy = ledy.filter(p => p.t < p.d + 0.6);
  // sebrání dropu
  const vzal = seberDropy('angmar', bx, bTelo[1] + h * 0.1 * MER, h * 0.16 * MER);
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
/* Čaroděj: teleportuje se (uhýbá útokům Balroga a čas od času se objeví u něj), sesílá střely a zuří podle fáze.
   Vrací true, dokud se teleportuje (běžná AI se přeskočí). */
function bossAI(e, dt, B, bTelo, bx, w, h, worldW) {
  const p = e.hp / e.hpMax,
    faze = p > 0.66 ? 1 : p > 0.33 ? 2 : 3;
  // teleport: 0,5 s – nejdřív zmizí, uprostřed se přesune, pak se objeví (po dobu zmizení je nezranitelný)
  if (e.tp > 0) {
    const pred = e.tp;
    e.tp -= dt;
    if (pred > 0.25 && e.tp <= 0.25) {
      e.x = Math.max(80, Math.min(worldW - 80, e.tpCil));
      e.g = pov(e.x, (B.alt || 0) + 0.12, h);
      e.vz = 0;
      e.smer = Math.sign(bx - e.x) || 1;
    }
    if (e.tp <= 0) {
      e.tp = 0;
      e.cd = Math.min(e.cd, 0.2); // po objevení hned útočí (s varováním)
    }
    return true;
  }
  e.tpCd = (e.tpCd ?? 3) - dt;
  e.tpIdle = (e.tpIdle ?? 6) - dt;
  const utoci = B.bic >= 0 || B.ohen >= 0 || B.lano >= 0 || B.vlnaNova,
    blizko = Math.abs(bx - e.x) < h * 0.6;
  const kam = v => {
    // vedle Balroga z libovolné strany (ne hned za zeď světa)
    let x = bx + (v ? 1 : -1) * w * (0.22 + 0.2 * Math.random());
    if (x < 120 || x > worldW - 120) x = bx - (v ? 1 : -1) * w * 0.3;
    return x;
  };
  const tp = x => {
    e.tp = 0.5;
    e.tpCil = x;
    e.utok = -1;
    e.var = 0;
    e.tpCd = faze === 3 ? 4.5 : faze === 2 ? 5.5 : 7;
    e.tpIdle = faze === 3 ? 7 : 11;
    zv('angBoss');
  };
  if (e.tpCd <= 0 && utoci && blizko && Math.random() < 0.9) {
    tp(kam(Math.random() < 0.5));
    text(e.x, A.zemY - e.g * h - e.t.vys * h, 'Uhnul!', '#d8a0ff');
    return true;
  }
  if (e.tpIdle <= 0 && e.tpCd <= 0 && e.stun <= 0) {
    tp(kam(bx > e.x)); // přenese se těsně k Balrogovi a udeří
    return true;
  }
  // kouzlo: krátké nabíjení (fialový kruh a vykřičník v kresba.js), pak střela (ve vyšších fázích salva)
  if (e.stun <= 0) {
    if (e.kouzlo > 0) {
      e.kouzlo -= dt;
      if (e.kouzlo <= 0) {
        const n = faze,
          sx = e.x,
          sy = A.zemY - e.g * h - e.t.vys * h * 0.62,
          ax = Math.atan2(bTelo[1] - sy, bx - sx),
          v = h * (0.75 + 0.12 * faze);
        for (let i = 0; i < n; i++) {
          const a = ax + (i - (n - 1) / 2) * 0.22;
          strely.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, r: h * 0.025, dmg: 12 + 3 * faze });
        }
        zv('angBoss');
        e.strT = faze === 1 ? 4.2 : faze === 2 ? 3.2 : 2.4;
      }
    } else {
      e.strT = (e.strT ?? 2.5) - dt;
      if (e.strT <= 0 && Math.abs(bx - e.x) > h * 0.25) e.kouzlo = 0.7;
    }
  }
  return false;
}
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
export const angNep = () => nep;
