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
  ai: {},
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
    ai: {},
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
  const kz = D.k ? (D.k * 720) / (0.5 * h) : 1, // drak v hloubce je menší
    rx = h * 0.26 * rez * kz + pridej,
    ry = h * 0.17 * rez * kz + pridej,
    a = (x - D.telo[0]) / rx,
    b = (y - D.telo[1]) / ry;
  if (a * a + b * b <= 1) return true;
  const [mx, my] = D.tlamaBod || [0, 0];
  return Math.hypot(x - mx, y - my) < h * 0.1 * rez * kz + pridej;
}

/* ---- Balrogovy útoky ---- */
// lusknutí biče: bič opisuje kruh kolem Balroga (střed těla bTelo) – zasáhne, co je v jeho dosahu
export function zasahBicem(bTelo, h) {
  if (D.smrt < 0 && (!D.vol || D.z < 0.3) && vDrakovi(bTelo[0], bTelo[1], h, 1, h * 0.22)) {
    zranDraka(7, D.telo[0], D.telo[1] - h * 0.12);
    return true;
  }
  return false;
}
// lano dolétlo k drakovi: ve vzduchu ho strhne k zemi, na zemi ho krátce omráčí
export function zasahLanem(x, y, h) {
  if (!hra() && G.rezim === 'hra') return false;
  if ((G.ai.imunita || 0) > 0) return false; // právě se zvedá ze země – vytrhne se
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

/* ---- AI draka: létá vzadu na pozadí (malý, tmavý), pak přiletí dopředu, kousne / chrlí oheň /
   švihne ocasem a zase odletí. Vepředu ho jde chytit lanem (Q) – spadne na zem a chvíli leží omráčený.
   Polohu (D.x, D.y, D.z) řídí přímo AI; vrací směr, kterým se má drak dívat (−1/1). ---- */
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
  Object.assign(D, { vol: true, y: 0.45, z: 0.85, mir: null, ocas: -1 });
  G.ai = { stav: 'kruh', t: 3, vx: -0.25, smer: -1 };
}
export function drakRizeni(dt, B, w, h, svet) {
  const ai = G.ai;
  if (!hra() || D.smrt >= 0) return D.smer;
  if (!ai.stav) drakNaLet();
  const zuri = G.zD < ZIVOT_D * 0.5,
    kBal = (B.x - D.x) * w; // + = Balrog vpravo
  ai.t -= dt;
  ai.imunita = Math.max(0, (ai.imunita || 0) - dt);
  switch (ai.stav) {
    case 'kruh': {
      // krouží vzadu sem a tam po celé aréně, mírně se vlní
      D.x += ai.vx * dt;
      if (D.x < 0.25 || D.x > svet - 0.25) ai.vx = -ai.vx;
      D.x = Math.max(0.2, Math.min(svet - 0.2, D.x));
      D.y += (0.42 + 0.08 * Math.sin(ai.t * 1.7) - D.y) * Math.min(1, dt * 2);
      D.z += (0.85 - D.z) * Math.min(1, dt * 1.5);
      ai.smer = Math.sign(ai.vx);
      if (ai.t <= 0) {
        // vybere útok a naplánuje přílet
        const r = Math.random();
        ai.utok = r < 0.38 ? 'kous' : r < 0.72 ? 'ohen' : 'ocas';
        const strana = Math.sign(D.x - B.x) || 1, // ze které strany přiletí
          hk = h / w; // převod podílu výšky na šířky obrazovky
        if (ai.utok === 'kous') presun(ai, B.x + strana * 0.36 * hk, Math.max(0, B.zak - 0.17), 0, 1.4);
        else if (ai.utok === 'ohen') presun(ai, B.x + strana * 0.8 * hk, 0.3 + B.zak, 0, 1.4);
        // ocas: proletí kolem Balroga a zastaví se za ním (zády k němu) – ocas pak švihne po něm
        else presun(ai, B.x - strana * 0.5 * hk, 0.04 + B.zak * 0.8, 0, 1.6);
        ai.k[0] = Math.max(0.25, Math.min(svet - 0.25, ai.k[0]));
        ai.stav = 'nalet';
      }
      break;
    }
    case 'nalet': {
      const hotovo = pohyb(ai, dt, ai.utok === 'ocas' ? 0.15 : 0.12);
      ai.smer = ai.utok === 'ocas' ? Math.sign(ai.k[0] - ai.od[0]) || 1 : Math.sign(kBal) || 1;
      if (hotovo) {
        ai.stav = 'utok';
        if (ai.utok === 'kous') drakAkce('kous');
        else if (ai.utok === 'ohen') drakAkce('ohen');
        else drakAkce('ocas');
        ai.t = ai.utok === 'ohen' ? 2 : ai.utok === 'kous' ? 0.8 : 1;
      }
      break;
    }
    case 'utok': {
      if (ai.utok === 'ohen') {
        // míří plamenem na Balroga
        const tb = D.tlamaBod || [D.x * w, 0],
          bx = B.x * w,
          by = o.zem - (B.zak + 0.12) * h;
        D.mir = Math.max(0.1, Math.min(1.2, Math.atan2(by - tb[1], Math.abs(bx - tb[0]))));
        ai.smer = Math.sign(kBal) || ai.smer;
      }
      if (ai.t <= 0) {
        D.mir = null;
        ai.stav = 'odlet';
        const pryc = D.x < svet / 2 ? svet - 0.4 : 0.4;
        presun(ai, pryc, 0.45, 0.85, 1.6);
      }
      break;
    }
    case 'odlet': {
      ai.smer = Math.sign(ai.k[0] - ai.od[0]) || ai.smer;
      if (pohyb(ai, dt, 0.1)) {
        ai.stav = 'kruh';
        ai.vx = 0.25 * (Math.sign(ai.k[0] - ai.od[0]) || 1);
        ai.t = (zuri ? 1.4 : 2.4) + Math.random() * (zuri ? 1.2 : 2);
      }
      break;
    }
    case 'lezi': {
      // po stržení leží na zemi; až se probere, vzlétne zpátky na pozadí
      if (D.omr <= 0 && D.pad < 0) {
        D.vol = true;
        D.y = 0;
        ai.imunita = 2.5; // po probrání se hned znovu chytit nedá
        ai.stav = 'odlet';
        presun(ai, D.x < svet / 2 ? svet - 0.4 : 0.4, 0.45, 0.85, 1.8);
      }
      break;
    }
  }
  // drak stržený lanem padá (řeší drak.js); po dopadu leží
  if (D.pad >= 0 || (!D.vol && ai.stav !== 'lezi')) {
    ai.stav = 'lezi';
    D.mir = null;
  }
  return ai.smer || D.smer;
}
const o = { zem: 0 }; // výška podlahy (px) – nastavuje soubojKrok

/* ---- jeden krok souboje: události draka, oheň, časovače ---- */
export function soubojKrok(dt, o_) {
  const { B, w, h, castice, bTelo } = o_;
  o.zem = o_.zem;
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
    } else if (u === 'ocas' && D.ocasBod) {
      if (Math.hypot(D.ocasBod[0] - bTelo[0], D.ocasBod[1] - bTelo[1]) < h * 0.2) {
        zranBalroga(16, bTelo);
        B.x += Math.sign(-dxp || 1) * 0.06; // odmrští ho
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
    G.zar >= 100 ? 'Ohnivý měřič – mezerník = ohnivá vlna!' : 'Ohnivý měřič'
  );
  pruh(ctx, w - 20 - sw, y, sw, 16, G.zD / ZIVOT_D, '#8a2be2', 'Drak', true);
  ctx.textAlign = 'left';
  ctx.font = '14px Georgia,serif';
  ctx.fillStyle = G.lanoCd > 0 ? '#8a7060' : '#ffd9a0';
  ctx.fillText(
    G.lanoCd > 0 ? 'Natažený bič (Q): ' + G.lanoCd.toFixed(1) + ' s' : 'Natažený bič (Q) připraven',
    20,
    y + 70
  );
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
