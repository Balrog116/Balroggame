/* AI draka v souboji (Erebor): přesuny, výběr a průběh útoků, zuřivost. Data útoků: drak-data.js. */
import { pr } from '../ukoly/pravidla.js';
import { D, drakAkce } from './drak.js';
import { G, ZIVOT_D, hra, hrej, o, text } from './souboj.js';
import { KOMBA, RAGE_DALSI, RAGE_NALET, STRM_D, STRM_N, UTOKY } from './drak-data.js';

const hladk = x => x * x * (3 - 2 * x);
function presun(ai, x1, y1, z1, T) {
  ai.od = [D.x, D.y, D.z];
  ai.k = [x1, y1, z1];
  ai.T = T;
  ai.u = 0;
}
function pohyb(ai, dt, oblouk = 0) {
  ai.u = Math.min(ai.T, ai.u + dt);
  const p = hladk(ai.u / ai.T);
  D.x = ai.od[0] + (ai.k[0] - ai.od[0]) * p;
  D.y = ai.od[1] + (ai.k[1] - ai.od[1]) * p + Math.sin(p * Math.PI) * oblouk;
  D.z = ai.od[2] + (ai.k[2] - ai.od[2]) * p;
  return ai.u >= ai.T;
}
export function drakNaLet() {
  // začátek souboje: drak krouží vzadu
  Object.assign(D, { vol: true, y: 0.45, z: 0.85, mir: null, ocas: -1, drap: -1 });
  G.ai = { stav: 'kruh', t: 2.2, vx: -0.25, smer: -1 };
}
// kam se má drak postavit pro útok (D.x), ze které strany a kam se dívat
function cilUtoku(ai, B, w, h, svet) {
  const U = UTOKY[ai.utok],
    hk = h / w,
    d = U.odstup * hk,
    min = 0.25,
    max = svet - 0.25;
  let strana = ai.strana || Math.sign(D.x - B.x) || 1;
  // u kraje arény se postaví z druhé strany
  if (B.x + strana * d < min || B.x + strana * d > max) strana = -strana;
  ai.strana = strana;
  ai.smerU = U.cela ? -strana : strana; // ocas: zády k Balrogovi
  return Math.max(min, Math.min(max, B.x + strana * d));
}
function zacniNalet(ai, B, w, h, svet, T) {
  const U = UTOKY[ai.utok],
    y = ai.utok === 'kous' ? Math.max(0, B.alt - 0.12) : ai.utok === 'ohen' ? U.y + B.zak : U.y;
  presun(ai, cilUtoku(ai, B, w, h, svet), y, 0, T);
  ai.stav = 'nalet';
}
const ragePodle = () =>
  G.zD <= ZIVOT_D * 0.1 ? 3 : G.zD <= ZIVOT_D * 0.3 ? 2 : G.zD <= ZIVOT_D * 0.5 ? 1 : 0;
function seriePro(rage) {
  const k = KOMBA[Math.floor(Math.random() * KOMBA.length)].slice(),
    nah = a => a[Math.floor(Math.random() * a.length)];
  if (rage >= 1) k.push(nah(['drap', 'ocas']));
  if (rage >= 2) k.push(nah(['kous', 'strmhlav']));
  if (rage >= 3) k.push(nah(['ohen', 'strmhlav', 'drap']));
  return k;
}
// po omráčení (přitažení / stržení lanem) drak hned zaútočí: nápřah z blízka, bez odletu
function odveta(ai, B, w, h, svet) {
  ai.kombo = seriePro(Math.max(1, G.rage || 0)); // po omráčení vždy aspoň rozzuřená série
  ai.krok = 0;
  ai.strana = 0;
  ai.utok = ai.kombo[0];
  ai.imunita = 3; // další lano ho hned nechytí (ať se omráčení nezřetězí donekonečna)
  D.vol = true;
  zacniNalet(ai, B, w, h, svet, 0.35);
}
export function drakRizeni(dt, B, w, h, svet) {
  const ai = G.ai;
  if (!hra() || D.smrt >= 0) return D.smer;
  if (!ai.stav) drakNaLet();
  const rage = ragePodle(),
    kBal = (B.x - D.x) * w; // + = Balrog vpravo
  if (rage > (G.rage || 0) && D.telo) {
    // práh 50 / 30 / 10 % životů: drak zuří
    text(D.telo[0], D.telo[1] - h * 0.2, rage === 3 ? 'DRAK ZUŘÍ NAPLNO!' : 'DRAK ZUŘÍ!', '#ff3a1a');
    hrej('drakOhen');
  }
  G.rage = rage;
  // přitažený lanem z pozadí: přiletí před Balroga a tam leží omráčený (dá se zbičovat)
  if (ai.pritah) {
    const hk = h / w;
    if (ai.pritah === 1) {
      ai.pritah = 2;
      const strana = Math.sign(D.x - B.x) || 1;
      ai.strana = strana;
      ai.smer = -strana;
      presun(ai, Math.max(0.25, Math.min(svet - 0.25, B.x + strana * 0.3 * hk)), 0.1, 0, 0.6);
    }
    ai.zona = null;
    if (pohyb(ai, dt)) {
      ai.pritah = 0;
      ai.stav = 'odveta'; // po omráčení hned agresivně zaútočí
      ai.t = 0;
    }
    return ai.smer;
  }
  // omráčený u země (lanem): visí na místě a jen klesá, útok se nedokončí; pak pokračuje dál
  if (D.omr > 0 && D.vol && D.pad < 0) {
    D.y = Math.max(0, D.y - dt * 0.3);
    ai.zona = null;
    if (ai.stav === 'utok') ai.t = Math.min(ai.t, 0.01);
    return ai.smer || D.smer;
  }
  if (ai.stav !== 'utok') dt *= pr('rychlost'); // denní výzva Zběsilost: rychlejší přílety a kratší pauzy
  ai.t -= dt;
  ai.imunita = Math.max(0, (ai.imunita || 0) - dt);
  if (ai.zona) ai.zona.t += dt;
  switch (ai.stav) {
    case 'kruh': {
      // krátce krouží vzadu, mírně se vlní
      D.x += ai.vx * dt;
      if (D.x < 0.25 || D.x > svet - 0.25) ai.vx = -ai.vx;
      D.x = Math.max(0.2, Math.min(svet - 0.2, D.x));
      D.y += (0.42 + 0.08 * Math.sin(ai.t * 1.7) - D.y) * Math.min(1, dt * 2);
      D.z += (0.85 - D.z) * Math.min(1, dt * 1.5);
      ai.smer = Math.sign(ai.vx);
      if (ai.t <= 0) {
        // vybere sérii útoků; rozzuřený přidá ještě jeden
        ai.kombo = seriePro(rage);
        ai.krok = 0;
        ai.strana = 0;
        ai.utok = ai.kombo[0];
        zacniNalet(ai, B, w, h, svet, RAGE_NALET[rage]);
      }
      break;
    }
    case 'nalet': {
      // přilétá a cestou se navádí na Balroga (dokud nezačne nápřah)
      ai.k[0] = cilUtoku(ai, B, w, h, svet);
      if (ai.utok === 'kous') ai.k[1] = Math.max(0, B.alt - 0.12);
      const hotovo = pohyb(ai, dt, ai.krok ? 0.03 : 0.12);
      ai.smer = ai.u > ai.T * 0.5 ? ai.smerU : Math.sign(ai.k[0] - ai.od[0]) || ai.smerU;
      if (hotovo) {
        ai.smer = ai.smerU;
        drakAkce(ai.utok);
        const U = UTOKY[ai.utok];
        ai.t = U.T;
        ai.stav = 'utok';
        // místo, kam útok dopadne (svět v šířkách obrazovky); u náletu se určí až při nápřahu
        if (U.r && ai.utok !== 'strmhlav')
          ai.zona = {
            x: D.x - ai.strana * U.odstup * (h / w), // před tlamou / drápy, u ocasu za zády
            r: U.r,
            t: 0,
            utok: ai.utok
          };
        ai.mirOd = 0.2;
      }
      break;
    }
    case 'utok': {
      if (ai.utok === 'ohen') {
        // plamen nejdřív míří nad Balroga a pak se táhne po zemi přes něj
        const tb = D.tlamaBod || [D.x * w, 0],
          bx = B.x * w,
          by = o.zem - (B.zak + 0.12) * h,
          cil = Math.atan2(by - tb[1], Math.abs(bx - tb[0])),
          p = Math.max(0, Math.min(1, (UTOKY.ohen.T - ai.t - 0.45) / 1.2));
        D.mir = Math.max(0.05, Math.min(1.25, cil - 0.35 + p * 0.75));
      }
      if (ai.utok === 'strmhlav') {
        const e = UTOKY.strmhlav.T - ai.t, // čas od začátku útoku
          y0 = UTOKY.strmhlav.y;
        if (e < STRM_N) {
          // visí nad Balrogem a sleduje ho; těsně před vrhem si cíl zamkne
          if (e < STRM_N - 0.12) ai.cx = B.x;
          D.x += (ai.cx - D.x) * Math.min(1, dt * 4);
          D.y = y0 + 0.03 * Math.sin(e * 9);
          ai.smer = Math.sign(kBal) || ai.smer;
        } else if (e < STRM_D) {
          if (!ai.zona) {
            ai.zona = { x: ai.cx, r: UTOKY.strmhlav.r, t: 0, utok: 'strmhlav' };
            ai.vrhOd = [D.x, D.y];
          }
          const p = (e - STRM_N) / (STRM_D - STRM_N);
          D.x = ai.vrhOd[0] + (ai.cx - ai.vrhOd[0]) * p;
          D.y = ai.vrhOd[1] * (1 - p * p); // zrychluje k zemi
        } else {
          if (!ai.dopadl) {
            ai.dopadl = true;
            D.y = 0;
            D.udalosti.push('strmhlav');
          }
          D.y = Math.min(0.1, D.y + dt * 0.15);
        }
      }
      if (ai.t <= 0) {
        D.mir = null;
        ai.zona = null;
        ai.dopadl = false;
        ai.krok++;
        if (ai.krok < ai.kombo.length) {
          // hned další útok – rychlé přemístění
          ai.utok = ai.kombo[ai.krok];
          if (ai.utok !== 'ocas' && Math.random() < 0.5) ai.strana = -ai.strana; // přeletí na druhou stranu
          zacniNalet(ai, B, w, h, svet, RAGE_DALSI[rage]);
        } else {
          // po sérii na chvíli odletí
          ai.stav = 'odlet';
          const pryc = D.x < svet / 2 ? svet - 0.4 : 0.4;
          presun(ai, pryc, 0.45, 0.85, 1.1);
        }
      }
      break;
    }
    case 'odlet': {
      ai.smer = Math.sign(ai.k[0] - ai.od[0]) || ai.smer;
      if (pohyb(ai, dt, 0.1)) {
        ai.stav = 'kruh';
        ai.vx = 0.25 * (Math.sign(ai.k[0] - ai.od[0]) || 1);
        ai.t = [0.9, 0.5, 0.3, 0.1][rage] + Math.random() * [1, 0.6, 0.4, 0.2][rage];
      }
      break;
    }
    case 'odveta': {
      odveta(ai, B, w, h, svet); // (běží až po skončení omráčení)
      break;
    }
    case 'lezi': {
      // po stržení leží na zemi; až se probere, vzlétne zpátky na pozadí
      if (D.omr <= 0 && D.pad < 0) {
        D.y = 0;
        odveta(ai, B, w, h, svet); // probere se a hned zaútočí (neodletí)
      }
      break;
    }
  }
  // drak stržený lanem padá (řeší drak.js); po dopadu leží
  if (D.pad >= 0 || (!D.vol && ai.stav !== 'lezi')) {
    ai.stav = 'lezi';
    ai.zona = null;
    D.mir = null;
  }
  if (D.omr > 0) ai.zona = null; // omráčený útok nedokončí
  return ai.smer || Math.sign(kBal) || D.smer;
}
