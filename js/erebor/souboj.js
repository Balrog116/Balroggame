/* Erebor – souboj Balroga s drakem: rozhodování draka (AI), zásahy, životy, ohnivý měřič a ukazatele.
   Polohy postav: B.x a D.x v šířkách obrazovky, tělo a tlama v pixelech arény (erebor.js kreslí svět
   posunutý o kameru). Drak je ohnivzdorný – Balrogův oheň ho skoro nebolí; dračí oheň Balroga
   jen málo pálí a hlavně mu plní ohnivý měřič. Plný měřič = ohnivá vlna (F). */
import { D, drakAkce, drakSrazit } from './drak.js';
import { rekni } from './hlasky.js';

export const ZIVOT_B = 100,
  ZIVOT_D = 400;
export const G = {
  rezim: 'hra', // 'hra' = souboj s AI drakem, 'ukazka' = volné ovládání obou postav
  zB: ZIVOT_B,
  zD: ZIVOT_D,
  zar: 0, // ohnivý měřič Balroga 0–100
  nezr: 0, // krátká nezranitelnost Balroga po zásahu (s)
  bolest: 0, // rudý záblesk obrazovky
  lanoCd: 0, // nabíjení lana (s)
  konec: null, // null | 'vyhra' | 'prohra'
  konecT: 0,
  ai: { t: 2, couv: 0 },
  texty: [],
  rekl: {} // které jednorázové hlášky už v tomto souboji zazněly
};
export function soubojReset() {
  Object.assign(G, {
    zB: ZIVOT_B,
    zD: ZIVOT_D,
    zar: 0,
    nezr: 0,
    bolest: 0,
    lanoCd: 0,
    konec: null,
    konecT: 0,
    ai: { t: 2, couv: 0 },
    texty: [],
    rekl: {}
  });
}
// úvod souboje: Balrog provokuje, drak odpoví
export function soubojUvod() {
  if (G.rezim !== 'hra') return;
  rekni('b_melkor', 1);
  rekni('d_morgoth', 0.4);
}
function jednou(k, hlaska, pauza) {
  if (G.rekl[k]) return;
  G.rekl[k] = 1;
  rekni(hlaska, pauza);
}
const hra = () => G.rezim === 'hra' && !G.konec;
function text(x, y, s, barva = '#ffd23a') {
  G.texty.push({ x, y, s, barva, t: 0 });
}
function zranDraka(n, x, y) {
  if (!hra() || D.smrt >= 0) return;
  if (D.omr > 0) n *= 2; // omráčený drak dostane dvojnásob
  G.zD = Math.max(0, G.zD - n);
  D.zasah = 0.2;
  if (x !== undefined) text(x, y, '−' + Math.round(n), D.omr > 0 ? '#ffe680' : '#ffb060');
  if (G.zD <= ZIVOT_D / 2) jednou('pulka', 'b_udun', 0.2); // drak na půlce života
  if (G.zD <= 0) {
    D.smrt = 0;
    G.konec = 'vyhra';
    jednou('konec', 'b_zlato', 0.8);
  }
}
function zranBalroga(n, bTelo, nezr = 0.7) {
  if (!hra()) return;
  if (nezr && G.nezr > 0) return;
  G.zB = Math.max(0, G.zB - n);
  if (nezr) G.nezr = nezr;
  G.bolest = Math.max(G.bolest, Math.min(0.6, n / 25));
  if (n >= 1) text(bTelo[0], bTelo[1] - 40, '−' + Math.round(n), '#ff5a3a');
  if (G.zB <= 0) {
    G.konec = 'prohra';
    jednou('konec', 'd_trpaslici', 0.6);
  }
}
// je bod (x, y) v elipse těla draka? (rozměry podle výšky obrazovky h)
function vDrakovi(x, y, h, rez = 1, pridej = 0) {
  if (!D.telo) return false;
  const rx = h * 0.26 * rez + pridej,
    ry = h * 0.17 * rez + pridej,
    a = (x - D.telo[0]) / rx,
    b = (y - D.telo[1]) / ry;
  if (a * a + b * b <= 1) return true;
  const [mx, my] = D.tlamaBod || [0, 0];
  return Math.hypot(x - mx, y - my) < h * 0.1 * rez + pridej;
}

/* ---- Balrogovy útoky ---- */
// lusknutí biče: bič opisuje kruh kolem Balroga (střed těla bTelo) – zasáhne, co je v jeho dosahu
export function zasahBicem(bTelo, h) {
  if (D.smrt < 0 && vDrakovi(bTelo[0], bTelo[1], h, 1, h * 0.22)) {
    zranDraka(7, D.telo[0], D.telo[1] - h * 0.12);
    return true;
  }
  return false;
}
// lano dolétlo k drakovi: ve vzduchu ho strhne k zemi, na zemi ho krátce omráčí
export function zasahLanem(x, y, h) {
  if (!hra() && G.rezim === 'hra') return false;
  if (drakSrazit()) {
    zranDraka(10, x, y);
    text(x, y - 50, 'Stržen!', '#ffe680');
    jednou('strzen', 'b_angband', 0.5); // poprvé stržený drak – Balrog se vysměje
    return true;
  }
  if (D.smrt < 0 && vDrakovi(x, y, h, 1.3)) {
    D.omr = Math.max(D.omr, 1.1);
    D.ohen = D.kous = -1;
    zranDraka(4, x, y);
    return true;
  }
  return false;
}
// ohnivá vlna z plného měřiče
export function ohnivaVlna(bTelo, h) {
  if (!D.telo || D.smrt >= 0) return;
  if (Math.hypot(D.telo[0] - bTelo[0], D.telo[1] - bTelo[1]) < h * 0.85) {
    zranDraka(30, D.telo[0], D.telo[1] - h * 0.1);
    D.omr = Math.max(D.omr, 1);
    D.ohen = D.kous = -1;
  }
}

/* ---- AI draka: vrací směr chůze (−1/0/1) a sám spouští útoky ---- */
export function drakRizeni(dt, B, w, h) {
  if (!hra() || D.smrt >= 0) {
    D.vx = 0;
    return 0;
  }
  const ai = G.ai,
    dxp = (B.x - D.x) * w, // + = Balrog vpravo od draka
    dist = Math.abs(dxp),
    chce = Math.sign(dxp) || 1,
    zuri = G.zD < ZIVOT_D * 0.5; // v druhé půlce života rychlejší a zuřivější
  // let: míří nad Balroga a dopadne na něj
  if (D.let >= 0) {
    D.vx = Math.max(-0.5, Math.min(0.5, (B.x - D.x) * 1.8));
    return 0;
  }
  D.vx = 0;
  if (D.omr > 0 || D.pad >= 0 || D.kous >= 0 || D.ohen >= 0) return 0;
  // otočit se k Balrogovi
  if (chce !== D.smer && dist > h * 0.12) return chce;
  ai.t -= dt;
  const kous = dist < h * 0.42,
    ohen = dist < h * 0.8;
  if (ai.t <= 0) {
    const r = Math.random(),
      cd = (zuri ? 0.65 : 1) * (1.1 + Math.random() * 1.1);
    ai.t = cd;
    if (kous) {
      // na dosah tlamy: hlavně kousat, občas spálit
      if (r < 0.6) drakAkce('kous');
      else if (r < 0.9) drakAkce('ohen');
      else ai.couv = 0.8;
      return 0;
    }
    if (ohen) {
      if (r < (zuri ? 0.6 : 0.5)) drakAkce('ohen');
      else if (r < (zuri ? 0.8 : 0.65)) drakAkce('let');
      else ai.t = 0.4; // ještě se přiblíží
      if (D.ohen >= 0 || D.let >= 0) return 0;
    } else if (r < (zuri ? 0.6 : 0.45)) {
      drakAkce('let'); // daleko: přiletí
      return 0;
    }
  }
  if (ai.couv > 0) {
    ai.couv -= dt;
    return 0; // (ustoupit neumí – otočil by se zády; jen vyčká)
  }
  // přibližovat se, dokud není na dosah tlamy
  if (dist > h * 0.38) return chce;
  return 0;
}

/* ---- jeden krok souboje: události draka, oheň, časovače ---- */
export function soubojKrok(dt, o) {
  const { B, w, h, castice, bTelo } = o;
  G.nezr = Math.max(0, G.nezr - dt);
  G.bolest = Math.max(0, G.bolest - dt * 1.5);
  G.lanoCd = Math.max(0, G.lanoCd - dt);
  if (G.konec) G.konecT += dt;
  for (const tx of G.texty) {
    tx.t += dt;
    tx.y -= 40 * dt;
  }
  G.texty = G.texty.filter(tx => tx.t < 1.2);
  // události draka
  const ud = D.udalosti || [];
  while (ud.length) {
    const u = ud.shift();
    const dxp = (B.x - D.x) * w;
    if (u === 'kous' && D.tlamaBod) {
      if (Math.hypot(D.tlamaBod[0] - bTelo[0], (D.tlamaBod[1] - bTelo[1]) * 0.6) < h * 0.2) {
        zranBalroga(14, bTelo);
        B.x += Math.sign(dxp || 1) * 0.04; // odhodí ho
      }
    } else if (u === 'dopad') {
      if (Math.abs(dxp) < h * 0.32) {
        zranBalroga(20, bTelo);
        B.x += Math.sign(dxp || 1) * 0.06;
      }
    }
  }
  if (!hra()) return;
  // oheň: dračí pálí Balroga (málo) a plní mu měřič, Balrogův drakovi skoro neublíží
  const rx = h * 0.1,
    ry = h * 0.15,
    k60 = dt * 60;
  let vB = 0,
    vD = 0;
  for (const c of castice) {
    if (c.b !== 1 || c.t / c.d > 0.75) continue;
    if (c.z === 'd') {
      const a = (c.x - bTelo[0]) / rx,
        b = (c.y - bTelo[1]) / ry;
      if (a * a + b * b <= 1) vB++;
    } else if (c.z === 'b' && vDrakovi(c.x, c.y, h)) vD++;
  }
  if (vB) {
    zranBalroga(vB * 0.0011 * k60, bTelo, 0);
    G.zar = Math.min(100, G.zar + vB * 0.006 * k60);
  }
  if (vD) zranDraka(vD * 0.0006 * k60);
}

/* ---- kreslení: vyskakující čísla ve světě a ukazatele na obrazovce ---- */
export function hudSvet(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia,serif';
  for (const tx of G.texty) {
    ctx.globalAlpha = Math.max(0, 1 - tx.t / 1.2);
    ctx.fillStyle = '#000';
    ctx.fillText(tx.s, tx.x + 2, tx.y + 2);
    ctx.fillStyle = tx.barva;
    ctx.fillText(tx.s, tx.x, tx.y);
  }
  ctx.restore();
}
function pruh(ctx, x, y, sirka, vyska, podil, barva, popis, vpravo = false) {
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - 2, y - 2, sirka + 4, vyska + 4);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(x, y, sirka, vyska);
  ctx.fillStyle = barva;
  const s = sirka * Math.max(0, Math.min(1, podil));
  ctx.fillRect(vpravo ? x + sirka - s : x, y, s, vyska);
  ctx.font = 'bold 15px Georgia,serif';
  ctx.textAlign = vpravo ? 'right' : 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(popis, vpravo ? x + sirka : x, y - 6);
}
export function hud(ctx, w, h) {
  if (G.rezim !== 'hra') return;
  // rudý záblesk po zásahu
  if (G.bolest > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, 'rgba(160,0,0,0)');
    g.addColorStop(1, 'rgba(160,0,0,' + (G.bolest * 0.8).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const sw = Math.min(360, w * 0.36),
    y = 118;
  pruh(ctx, 20, y, sw, 16, G.zB / ZIVOT_B, '#e0401a', 'Balrog');
  pruh(
    ctx,
    20,
    y + 40,
    sw * 0.7,
    9,
    G.zar / 100,
    G.zar >= 100 ? (Date.now() % 400 < 200 ? '#fff0a0' : '#ffb020') : '#ff8a20',
    G.zar >= 100 ? 'Ohnivý měřič – F = ohnivá vlna!' : 'Ohnivý měřič'
  );
  pruh(ctx, w - 20 - sw, y, sw, 16, G.zD / ZIVOT_D, '#8a2be2', 'Drak', true);
  ctx.textAlign = 'left';
  ctx.font = '14px Georgia,serif';
  ctx.fillStyle = G.lanoCd > 0 ? '#8a7060' : '#ffd9a0';
  ctx.fillText(G.lanoCd > 0 ? 'Lano (E): ' + G.lanoCd.toFixed(1) + ' s' : 'Lano (E) připraveno', 20, y + 70);
  if (G.konec) {
    const a = Math.min(1, G.konecT / 1.5);
    ctx.fillStyle = 'rgba(0,0,0,' + (a * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Georgia,serif';
    ctx.fillStyle = G.konec === 'vyhra' ? '#ffd23a' : '#ff5a3a';
    ctx.fillText(G.konec === 'vyhra' ? 'Drak padl!' : 'Balrog padl…', w / 2, h * 0.42);
    ctx.font = '22px Georgia,serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('R – znovu · Esc – mapa', w / 2, h * 0.42 + 50);
    ctx.globalAlpha = 1;
  }
}
