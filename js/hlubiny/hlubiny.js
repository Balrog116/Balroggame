/* Hlubiny – Útěk z hlubin: level na enginu akčních levelů (js/erebor/engine.js). Balrog utíká doprava vzhůru
   z hlubin, za ním se řítí zával (kdo v něm zůstane, je zraňován), skřeti útočí zezadu i zepředu, cestu
   přehrazují láva, valící se balvany a zavřené brány (mříže je třeba rozbít). V truhlách se vybírá vylepšení
   (1 ze 3). Na konci doupě lávového červa (boss, cerv.js). Data: data.js · zásahy: boj.js · kreslení: kresba.js.
   Souřadnice: pixely světa (jako Balrog v engine.js), polohy z dat v násobcích výšky obrazovky h. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { sfx } from '../zaklad/zvuk.js';
import { BUILD, CFG } from '../config.js';
import { varuj } from '../zaklad/util.js';
import { loadBoard, submitLevel } from '../ucet/zebricek.js';
import { dropLogReset, dropyKrok, dropyReset, seberDropy } from '../ucet/predmety.js';
import { G, zranBalroga } from '../erebor/souboj.js';
import {
  BALVAN,
  BODY_BRANA,
  BODY_CESTA,
  LAVA_DMG,
  LAVA_DMG_E,
  TYPY,
  TYPY_PORADI,
  USEKY,
  VYLEPSENI,
  ZAVAL_DMG,
  ZAVAL_START
} from './data.js';
import { cervKrok, cervReset, cervStart } from './cerv.js';
import { ohenZasahy, zranE } from './boj.js';

export const H = { on: false };
export const BRANA_OD = 0.45; // zavřená brána zastaví Balroga i nepřátele tak daleko před svým středem (h)
// obrázky: vrstvy pozadí, překážky, boss
export const OBR = {};
const SOUBORY = [
  'u1_hlubina',
  'u2_skaly',
  'u3_jeskyne',
  'u4_podlaha',
  'u5_popredi',
  'p_lava',
  'p_rimsa',
  'p_most',
  'p_balvan',
  'p_mriz',
  'p_truhla',
  'lavovy_cerv'
];
export function hlNacti() {
  for (const n of SOUBORY) {
    if (OBR[n]) continue;
    const i = new Image();
    i.src = 'obrazky/Hlubiny/' + n + '.webp?v=' + BUILD;
    OBR[n] = i;
  }
}
// obrazovka načítání čeká jen na to, co je vidět hned (pozadí a podlaha)
export const hlObrazky = () => ['u1_hlubina', 'u2_skaly', 'u3_jeskyne', 'u4_podlaha'].map(n => OBR[n]);
export function hlUvolni() {
  for (const k of Object.keys(OBR)) delete OBR[k];
}
export const hotovo = i => i && i.complete && i.naturalWidth > 0;
export const zv = k => {
  try {
    sfx[k]();
  } catch (e) {}
};

/* ---- trať: z dat úseků se jednou spočítají absolutní polohy (v h) ---- */
export const TRAT = { lava: [], plos: [], balv: [], mrize: [], truhly: [], useky: [], delka: 0, bossX: 0 };
function postavTrat() {
  const t = { lava: [], plos: [], balv: [], mrize: [], truhly: [], useky: [], delka: 0, bossX: 0 };
  let x0 = 0;
  USEKY.forEach((u, i) => {
    t.useky.push({ x0, x1: x0 + u.d, i });
    if (u.boss) t.bossX = x0;
    for (const p of u.prek) {
      const x = x0 + p[1];
      if (p[0] === 'lava') t.lava.push({ x0: x, x1: x + p[2] });
      else if (p[0] === 'rimsa' || p[0] === 'most') t.plos.push({ typ: p[0], x0: x, x1: x + p[2], alt: p[3] });
      else if (p[0] === 'balvan') t.balv.push({ x, stav: 'ceka', px: 0, hp: BALVAN.hp, rot: 0, hit: 0 });
      else if (p[0] === 'mriz') t.mrize.push({ x, hp: p[2], hpMax: p[2], t: -1, hit: 0 });
      else if (p[0] === 'truhla') t.truhly.push({ x, t: -1 });
    }
    x0 += u.d;
  });
  t.delka = x0;
  Object.assign(TRAT, t);
}
postavTrat();
export const sirkaPx = h => TRAT.delka * h;
export const hlSvet = (w, h) => Math.max(1.2, sirkaPx(h) / w);
// zavřená brána před bodem x (px): její poloha v px, nebo Infinity
export function branaPred(xpx, h) {
  let m = Infinity;
  for (const g of TRAT.mrize) if (g.hp > 0 && g.x * h > xpx - 1 && g.x * h < m) m = g.x * h;
  return m;
}
export function branaZa(xpx, h) {
  let m = -Infinity;
  for (const g of TRAT.mrize) if (g.hp > 0 && g.x * h < xpx + 1 && g.x * h > m) m = g.x * h;
  return m;
}
// výška plochy pod nohama (podíl h) pro někoho ve výšce alt; x v pixelech světa
export function pov(xpx, alt, h) {
  const u = xpx / h;
  let best = 0;
  for (const p of TRAT.plos) {
    if (u < p.x0 || u > p.x1) continue;
    if (p.alt <= alt + 0.025 && p.alt > best) best = p.alt;
  }
  return best;
}
export const hlPovrch = (x, alt, w, h) => pov(x * w, alt, h);
export const vLave = (xpx, h) => TRAT.lava.some(l => xpx >= l.x0 * h && xpx <= l.x1 * h);

/* ---- stav kola ---- */
export let nep = [],
  koule = [], // lávové koule červa
  kaluze = []; // lávové kaluže po dopadu koulí
let spawnT = 0,
  odeslano = 0,
  skoreOdeslano = 0;
export function text(x, y, s, barva = '#ffd23a') {
  G.texty.push({ x, y, s, barva, t: 0 });
}
export function hlas(s, t = 2.5) {
  H.hlas = s;
  H.hlasT = t;
}
export function hlReset() {
  hlNacti();
  postavTrat();
  Object.assign(H, {
    on: true,
    stav: 'intro',
    t: 0,
    usek: 0,
    zaval: -ZAVAL_START, // poloha závalu (h)
    maxX: 0,
    vyl: {}, // vybraná vylepšení: id → počet
    volba: null, // nabídka truhly: [3 vylepšení]
    volbaT: 0,
    hlas: '',
    hlasT: 0,
    kills: 0,
    brany: 0,
    boss: null,
    bossMrtvy: false,
    vyhraT: 0,
    hh: 1,
    zemY: 0
  });
  nep = [];
  koule = [];
  kaluze = [];
  spawnT = 1.5;
  odeslano = 0;
  skoreOdeslano = 0;
  cervReset();
  G.angmar = true;
  G.pravy = null;
  dropyReset();
  dropLogReset();
  hlas(USEKY[0].n, 3);
}
// násobky z vylepšení
export const mBic = () => 1 + 0.35 * (H.vyl.bic | 0);
export const mOhen = () => 1 + 0.5 * (H.vyl.ohen | 0);
export function zranB(n, bTelo, nezr = 0.7) {
  zranBalroga(n * Math.pow(0.8, H.vyl.kuze | 0), bTelo, nezr);
}
export function vyvolej(typ, x, h) {
  const t = TYPY[typ];
  const e = { typ, t, x, g: pov(x, 0.3, h), hp: t.hp, hpMax: t.hp, smer: 1, vz: 0, stun: 0, utok: -1, cd: Math.random() * 0.6, hit: 0, ph: Math.random() * 6.28, lavaT: 0 };
  nep.push(e);
  return e;
}
function nahodnyTyp(mix) {
  let s = mix.reduce((a, b) => a + b, 0) * Math.random();
  for (let i = 0; i < mix.length; i++) if ((s -= mix[i]) < 0) return TYPY_PORADI[i];
  return 'skret';
}

/* ---- truhla: nabídka 3 vylepšení ---- */
function otevriTruhlu() {
  const moznosti = VYLEPSENI.filter(v => !(v.id === 'zivot' && G.zB >= G.zBmax * 0.95));
  const vyber = [];
  while (vyber.length < 3 && moznosti.length) vyber.push(moznosti.splice(Math.floor(Math.random() * moznosti.length), 1)[0]);
  H.volba = vyber;
  H.volbaT = 0;
  zv('dropSebran');
}
export function hlVyber(i) {
  if (!H.volba || !H.volba[i] || H.volbaT < 0.3) return false;
  const v = H.volba[i];
  H.volba = null;
  if (v.id === 'zivot') G.zB = Math.min(G.zBmax, G.zB + G.zBmax * 0.5);
  else if (v.id === 'zar') G.zar = 100;
  else H.vyl[v.id] = (H.vyl[v.id] | 0) + 1;
  hlas(v.ikona + ' ' + v.n, 2);
  zv('critical');
  return true;
}

/* ---- jeden snímek logiky (po soubojKrok) ---- */
export function hlKrok(dt, o) {
  const { B, w, h, bTelo, zem, kam } = o;
  H.hh = h;
  H.zemY = zem;
  H.t += dt;
  G.angmar = true;
  const bx = bTelo[0];
  H.bx = bx;
  // volba vylepšení: svět stojí (Balrog se může hýbat, nepřátelé a zával čekají)
  if (H.volba) {
    H.volbaT += dt;
    G.pravy = pravyUkazatel();
    return;
  }
  // zavřená brána nepustí Balroga dál
  const br = branaPred(bx - 1, h);
  if (bx > br - h * BRANA_OD) B.x = (br - h * BRANA_OD) / w;
  // úsek a skóre za cestu
  const u = bx / h;
  const ui = TRAT.useky.findIndex(s => u >= s.x0 && u < s.x1);
  if (ui > H.usek) {
    H.usek = ui;
    hlas(USEKY[ui].n, 3);
    zv('angBrana');
  }
  if (u > H.maxX + 1) {
    const kroky = Math.floor(u - H.maxX);
    H.maxX += kroky;
    if (!G.konec) G.skore += kroky * BODY_CESTA;
  }
  const us = USEKY[H.usek];
  // vylepšení: rychlejší nabíjení, ohnivá aura, láva
  if (H.vyl.nabij) {
    const f = 0.25 * H.vyl.nabij;
    for (const k of ['lanoCd', 'skokCd', 'ohenCd', 'bicCd']) if (G[k] > 0) G[k] = Math.max(0, G[k] - dt * f);
    if (G.bicDobij) G.bicProg += (dt / ((CFG.whipCd * 1.5) / 5)) * f;
  }
  const naZemi = (B.alt || 0) < 0.03 && !B.pada;
  if (naZemi && vLave(bx, h) && !G.konec) {
    if (H.vyl.lava) G.zB = Math.min(G.zBmax, G.zB + 25 * dt);
    else {
      zranB(LAVA_DMG * dt, bTelo, 0);
      H.paliT = (H.paliT || 0) + dt;
      if (H.paliT > 0.6) {
        H.paliT = 0;
        text(bx, bTelo[1] - 90, 'Láva pálí!', '#ff7a2a');
      }
    }
  }
  // lávové kaluže po koulích červa
  for (const k of kaluze) {
    k.t += dt;
    if (naZemi && Math.abs(bx - k.x) < h * 0.12 && !H.vyl.lava && !G.konec) zranB(LAVA_DMG * 1.4 * dt, bTelo, 0);
  }
  kaluze = kaluze.filter(k => k.t < k.d);

  /* --- průběh --- */
  if (!G.konec) {
    switch (H.stav) {
      case 'intro':
        if (H.t > 2.6) {
          H.stav = 'utek';
          hlas('Utíkej! Zával se řítí za tebou →', 2.5);
          zv('angBoss');
        }
        break;
      case 'utek':
        H.zaval += us.zaval * dt;
        if (TRAT.bossX && u > TRAT.bossX + 0.9) {
          H.stav = 'boss';
          cervStart(h, w, kam);
        }
        break;
      case 'boss':
        cervKrok(dt, o);
        break;
      case 'vyhra':
        break;
    }
  }
  // zával: zraňuje a tlačí; v doupěti bosse se zastaví u vstupu
  if (TRAT.bossX) H.zaval = Math.min(H.zaval, TRAT.bossX - 0.6);
  if (!G.konec && bx < H.zaval * h + h * 0.15) {
    zranB(ZAVAL_DMG * dt, bTelo, 0);
    B.x = Math.max(B.x, (H.zaval * h + h * 0.1) / w);
    H.zavalT = (H.zavalT || 0) + dt;
    if (H.zavalT > 0.8) {
      H.zavalT = 0;
      text(bx, bTelo[1] - 100, 'Zával tě drtí!', '#ffb060');
      B.otres = Math.max(B.otres || 0, 0.4);
    }
  }
  // truhly
  for (const t of TRAT.truhly) {
    if (t.t >= 0) {
      t.t += dt;
      continue;
    }
    if (Math.abs(bx - t.x * h) < h * 0.2 && !G.konec) {
      t.t = 0;
      otevriTruhlu();
    }
  }
  // balvany: spustí se, když se k nim Balrog přiblíží; valí se proti němu (zprava doleva)
  for (const b of TRAT.balv) {
    if (b.stav === 'ceka' && bx > b.x * h - w * 0.55 && H.stav === 'utek') {
      b.stav = 'vali';
      b.px = Math.min(b.x * h + w * 0.7, branaPred(bx + 1, h) - h * 0.2);
      hlas('Balvan!', 1.2);
      zv('troll');
    }
    if (b.stav !== 'vali') continue;
    b.hit = Math.max(0, b.hit - dt);
    const v = BALVAN.v * h * dt;
    b.px -= v;
    b.rot -= v / (BALVAN.r * h);
    const r = BALVAN.r * h;
    if (Math.abs(b.px - bx) < r + h * 0.05 && (B.alt || 0) < BALVAN.r * 1.4 && !G.konec) {
      zranB(BALVAN.dmg, bTelo);
      B.otres = Math.max(B.otres || 0, 0.7);
      B.x = Math.max(0.15, (b.px - r - h * 0.08) / w);
    }
    for (const e of nep)
      if (e.hp > 0 && Math.abs(e.x - b.px) < r && e.g < 0.1) {
        zranE(e, BALVAN.dmgE, e.x, zem - e.t.vys * h, false, true);
        text(e.x, zem - e.t.vys * h - 20, 'Rozdrcen!', '#ffcf80');
      }
    if (b.px < H.zaval * h - r * 2 || b.px < kam - w) b.stav = 'pryc';
  }
  // nepřátelé: přicházejí zezadu (od závalu) i zepředu
  const zije = nep.filter(e => e.hp > 0).length;
  if (H.stav === 'utek' || H.stav === 'boss') {
    spawnT -= dt * pr('pocet');
    if (spawnT <= 0 && zije < us.max * pr('pocet')) {
      spawnT = us.spawn * (0.7 + Math.random() * 0.6);
      const typ = nahodnyTyp(us.mix);
      const zepredu = Math.random() < us.zepredu;
      const xz = Math.min(kam + w + 90, branaPred(bx + 1, h) - h * (BRANA_OD + 0.1), sirkaPx(h) - 80),
        xb = Math.max(kam - 90, H.zaval * h + h * 0.4, branaZa(bx - 1, h) + h * (BRANA_OD + 0.1));
      if (zepredu && xz > bx + h * 0.6) vyvolej(typ, xz, h);
      else if (xb < bx - h * 0.6) vyvolej(typ, xb, h);
      else if (xz > bx + h * 0.6) vyvolej(typ, xz, h);
    }
  }
  nepratele(dt * pr('rychlost'), o);
  ohenZasahy(dt, o);
  // sebrání dropu
  const vzal = seberDropy('hlubiny', bx, bTelo[1] + h * 0.1, h * 0.16);
  if (vzal) text(bx, bTelo[1] - 80, vzal.n, '#ffe680');
  dropyKrok(dt * 60);
  if (H.hlasT > 0) H.hlasT -= dt;
  G.pravy = G.konec ? konecPravy() : pravyUkazatel();
  if (G.konec === 'prohra' && !skoreOdeslano) {
    skoreOdeslano = 1;
    odesliKonec();
  }
}

/* ---- AI nepřátel (jako v Angmaru: chůze po plošinách, úder zblízka) ---- */
function nepratele(dt, o) {
  const { B, w, h, bTelo, zem } = o;
  const bx = bTelo[0];
  for (const e of nep) {
    e.ph += dt;
    e.hit = Math.max(0, e.hit - dt);
    if (e.hp <= 0) {
      e.smrtT += dt;
      continue;
    }
    // zával a láva
    if (e.x < H.zaval * h + h * 0.1) {
      e.hp = 0;
      e.smrtT = 0;
      continue;
    }
    const gg = pov(e.x, e.g, h);
    if (gg >= e.g - 0.02) {
      e.g = gg;
      e.vz = 0;
    } else {
      e.vz -= 12 * dt;
      e.g = Math.max(gg, e.g + e.vz * dt);
    }
    if (e.g < 0.02 && vLave(e.x, h)) {
      e.lavaT += dt;
      if (e.lavaT > 0.25) {
        e.lavaT = 0;
        zranE(e, LAVA_DMG_E * 0.25, e.x, zem - e.t.vys * h, false, true);
      }
    }
    if (H.vyl.aura && Math.abs(e.x - bx) < h * 0.3) {
      e.auraT = (e.auraT || 0) + dt;
      if (e.auraT > 0.3) {
        e.auraT = 0;
        zranE(e, 14 * H.vyl.aura, e.x, zem - e.g * h - e.t.vys * h * 0.6);
      }
    }
    if (e.pritah > 0) {
      e.pritah -= dt;
      e.x += (bx + B.smer * h * 0.12 - e.x) * Math.min(1, dt * 9);
      if (e.pritah <= 0) H.drzi = null;
    }
    e.stun = Math.max(0, e.stun - dt);
    if (e.stun > 0) continue;
    const dx = bx - e.x,
      smer = Math.sign(dx) || 1;
    e.smer = smer;
    const dosahPx = e.t.dosah * h;
    if (e.utok >= 0) {
      e.utok += dt;
      if (e.utok >= e.t.ruka * 0.6 && !e.zasah) {
        e.zasah = true;
        if (Math.abs(bx - e.x) < dosahPx * 1.25 && Math.abs(e.g - (B.alt || 0)) < 0.13) {
          zranB(e.t.dmg, bTelo);
          B.otres = Math.max(B.otres || 0, e.t.vys > 0.3 ? 0.7 : 0.2);
        } else if (G.nezr > 0 && B.uskok && B.skok >= 0 && Math.abs(bx - e.x) < dosahPx * 1.6) {
          G.zar = 100;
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
    if (Math.abs(dx) > dosahPx * 0.8) {
      const nx = e.x + smer * e.t.v * h * dt,
        ng = pov(nx, e.g, h);
      // brány nepustí ani nepřátele; z plošiny seskočí jen za Balrogem
      const zavreno = smer > 0 ? nx > branaPred(e.x, h) - h * BRANA_OD : nx < branaZa(e.x, h) + h * BRANA_OD;
      if (!zavreno && (ng >= e.g - 0.05 || (B.alt || 0) < e.g - 0.05)) {
        e.x = Math.max(40, Math.min(sirkaPx(h) - 40, nx));
        e.zasekT = 0;
      } else e.zasekT = (e.zasekT || 0) + dt;
      if ((e.zasekT || 0) > 6 || Math.abs(dx) > w * 2.5) {
        e.hp = 0; // uvízlý nebo daleko za kamerou: zmizí (bez bodů)
        e.smrtT = 0.8;
      }
    } else if (e.cd <= 0 && Math.abs(e.g - (B.alt || 0)) < 0.13) {
      e.utok = 0;
      e.zasah = false;
      zv(e.typ === 'skret' ? 'whipKratky' : 'troll');
    }
  }
  nep = nep.filter(e => e.hp > 0 || e.smrtT < 0.8);
}
export function nepPridejKouli(k) {
  koule.push(k);
}
export function nepPridejKaluz(k) {
  kaluze.push(k);
}
export function nepFiltrKoule(f) {
  koule = koule.filter(f);
}

/* ---- ukazatele a konec ---- */
function pravyUkazatel() {
  const c = H.boss;
  if (c && c.hp > 0) return { podil: c.hp / c.hpMax, barva: '#ff6a1a', text: 'Lávový červ ' + Math.ceil(c.hp) };
  const p = Math.min(1, H.maxX / Math.max(1, TRAT.bossX || TRAT.delka));
  return { podil: p, barva: '#ffb040', text: 'Cesta ' + Math.round(p * 100) + ' %' };
}
function konecPravy() {
  return {
    podil: 0,
    barva: '#ffb040',
    text: '',
    konecInfo: H.bossMrtvy ? 'Červ poražen · únik z hlubin' : USEKY[H.usek].n + ' · cesta ' + Math.round((H.maxX / Math.max(1, TRAT.bossX)) * 100) + ' %'
  };
}
export function hlBranaPadla(g) {
  H.brany++;
  G.skore += BODY_BRANA;
  hlas('Brána padla!', 1.8);
  zv('angBrana');
  void g;
}
// vítězství (zavolá cerv.js po smrti červa)
export function hlVyhra(body) {
  G.skore += body;
  H.bossMrtvy = true;
  H.stav = 'vyhra';
  G.konec = 'vyhra';
  G.konecT = 0;
  odesliKonec();
}
function odesliKonec() {
  const s = Math.round(G.skore),
    dok = H.bossMrtvy;
  skoreOdeslano = 1;
  S.board = null;
  S.boardFor = 'hlubiny';
  S.boardMsg = 'Načítám žebříček…';
  G.tokMsg = S.acct && S.acct.pin ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají';
  const prirustek = Math.max(0, s - odeslano);
  odeslano = s;
  const hotovoPo = r => {
    if (r && S.acct) G.tokMsg = 'Tokeny: +' + Math.min(50000, prirustek) + '  (celkem ' + (S.acct.tokeny | 0) + ')';
    else if (S.acct && S.acct.pin) G.tokMsg = 'Tokeny: skóre se nepodařilo uložit';
    return loadBoard('hlubiny');
  };
  if (prirustek <= 0 && !dok) return hotovoPo(false);
  submitLevel('hlubiny', s, dok, G.bicKomboMax, prirustek)
    .catch(e => {
      varuj('hlubiny/skore', e);
      return false;
    })
    .then(hotovoPo);
}
// odchod uprostřed hry (Esc): dosažené skóre se uloží také
export function hlZavri() {
  if (!H.on || G.konec || skoreOdeslano) return;
  const s = Math.round(G.skore);
  if (s - odeslano < 100) return;
  const prirustek = s - odeslano;
  odeslano = s;
  skoreOdeslano = 1;
  submitLevel('hlubiny', s, false, G.bicKomboMax, prirustek).catch(e => varuj('hlubiny/skore', e));
}
