/* Hlubiny – zásahy: zranění a smrt nepřátel, útoky Balroga (bič, natažený bič, ohnivá vlna, oheň) na nepřátele,
   brány, balvany a lávového červa. */
import { S } from '../zaklad/stav.js';
import { zkusDrop } from '../ucet/predmety.js';
import { dosahBice, G, ZMENA_D } from '../erebor/souboj.js';
import { BRANA_OD, H, TRAT, hlBranaPadla, mBic, mOhen, nep, text, zv } from './hlubiny.js';
import { cervZasah, cervBod } from './cerv.js';

// n = jednotky jako u draka (1 = „bič 4 → 100“); prostredi = láva / balvan (bez kritických zásahů a násobků)
export function zranE(e, n, x, y, krit = false, prostredi = false) {
  if (e.hp <= 0) return;
  if (!prostredi) {
    n *= ZMENA_D / 25;
    n *= 1 + ((S.UP && S.UP.poskozeni) | 0) * 0.05;
    if (n >= 1 && (krit || Math.random() < ((S.UP && S.UP.kriticky) | 0) * 0.01)) {
      n *= 5;
      text(x, y - 34, 'KRITICKÝ ZÁSAH!', '#ff3a1a');
      zv('critical');
    }
  }
  e.hp -= n;
  e.hit = 0.15;
  if (!prostredi) text(x, y, '−' + Math.round(n), '#ffb060');
  if (e.hp <= 0) smrt(e);
}
function smrt(e) {
  const kombo = Math.min(15, Math.max(1, G.bicKombo));
  G.skore += e.t.body * (1 + 0.1 * (kombo - 1));
  H.kills++;
  e.hp = 0;
  e.smrtT = 0;
  zv(e.typ === 'skret' ? 'eat' : 'troll');
  zkusDrop('hlubiny', e.x, H.zemY - e.g * H.hh - 30);
}
// brána a balvan: zásah (n = jednotky), vrací true, když trefil
function zranBranu(g, n) {
  g.hp -= n * (ZMENA_D / 25);
  g.hit = 0.15;
  if (g.hp <= 0) {
    g.hp = 0;
    g.t = 0;
    hlBranaPadla(g);
  }
}
function zranBalvan(b, n, h) {
  b.hp -= n * (ZMENA_D / 25);
  b.hit = 0.15;
  if (b.hp <= 0) {
    b.stav = 'pryc';
    G.skore += 150;
    text(b.px, H.zemY - h * 0.3, 'Balvan rozbit +150', '#ffcf80');
    zv('troll');
  }
}
// bič: kruh kolem těla Balroga
export function hlBic(bTelo, h) {
  const dr = h * 0.2 * dosahBice(),
    m = mBic();
  let trefa = false;
  const kombo = () => {
    if (!trefa) {
      G.bicKombo++;
      G.bicKomboMax = Math.max(G.bicKomboMax, G.bicKombo);
      G.bicT = 0;
      zv('soulShot');
    }
    trefa = true;
  };
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const vys = e.t.vys * h,
      ey = H.zemY - e.g * h - vys / 2;
    if (Math.abs(e.x - bTelo[0]) < dr + vys * 0.25 && Math.abs(ey - bTelo[1]) < dr + vys / 2) {
      kombo();
      zranE(e, 100 * m, e.x, ey - vys / 2);
      e.x += Math.sign(e.x - bTelo[0] || 1) * h * (e.typ === 'skret' ? 0.05 : 0.015);
      e.stun = Math.max(e.stun, 0.25);
      G.zar = Math.min(100, G.zar + 4);
      if (G.bicKombo >= 2) text(bTelo[0], bTelo[1] - h * 0.2, 'Kombo ' + G.bicKombo + '×', '#ffd24a');
    }
  }
  for (const g of TRAT.mrize)
    if (g.hp > 0 && Math.abs(g.x * h - bTelo[0]) < dr + h * (BRANA_OD + 0.1)) {
      kombo();
      zranBranu(g, 100 * m);
    }
  for (const b of TRAT.balv)
    if (b.stav === 'vali' && Math.abs(b.px - bTelo[0]) < dr + h * 0.13) {
      kombo();
      zranBalvan(b, 100 * m, h);
    }
  const c = cervBod();
  if (c && Math.abs(c[0] - bTelo[0]) < dr + h * 0.22 && bTelo[1] > c[1] - dr) {
    kombo();
    cervZasah(100 * m, bTelo[0], bTelo[1] - h * 0.2);
  }
  return trefa;
}
// ohnivá vlna z plného měřiče
export function hlVlna(bTelo, h) {
  for (const e of nep) {
    if (e.hp <= 0 || Math.hypot(e.x - bTelo[0], H.zemY - e.g * h - bTelo[1]) > h * 0.95) continue;
    zranE(e, 300 * mOhen(), e.x, H.zemY - e.g * h - e.t.vys * h * 0.5);
    e.stun = Math.max(e.stun, 1.2);
    e.x += Math.sign(e.x - bTelo[0] || 1) * h * 0.15;
  }
  for (const g of TRAT.mrize) if (g.hp > 0 && Math.abs(g.x * h - bTelo[0]) < h * 0.95) zranBranu(g, 400);
  for (const b of TRAT.balv) if (b.stav === 'vali' && Math.abs(b.px - bTelo[0]) < h * 0.95) zranBalvan(b, 600, h);
  const c = cervBod();
  if (c && Math.abs(c[0] - bTelo[0]) < h * 0.95) cervZasah(40 * mOhen(), c[0], c[1]);
}
// natažený bič: chytí nejbližšího nepřítele v dosahu, přitáhne ho a omráčí
export function hlLano(x, y, h) {
  let nej = null,
    dn = 1e9;
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const ey = H.zemY - e.g * h - e.t.vys * h * 0.5,
      d = Math.hypot(e.x - x, ey - y);
    if (d < h * 0.45 + e.t.vys * h * 0.3 && d < dn) {
      dn = d;
      nej = e;
    }
  }
  if (!nej) {
    const c = cervBod();
    if (c && Math.hypot(c[0] - x, c[1] - y) < h * 0.5) {
      cervZasah(80, c[0], c[1]);
      return true;
    }
    return false;
  }
  H.drzi = nej;
  nej.pritah = 0.35;
  nej.stun = 1.6;
  zranE(nej, 60 * mBic(), nej.x, H.zemY - nej.g * h - nej.t.vys * h);
  text(nej.x, H.zemY - nej.g * h - nej.t.vys * h - 30, 'Přitažen!', '#ffe680');
  return true;
}
export function hlLanoCil(ruka, dosah, B) {
  const hh = H.hh;
  if (H.drzi && H.drzi.hp > 0) return [H.drzi.x, H.zemY - H.drzi.g * hh - H.drzi.t.vys * hh * 0.55];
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
  if (nej) return [nej.x, H.zemY - nej.g * hh - nej.t.vys * hh * 0.55];
  const c = cervBod();
  if (c && Math.sign(c[0] - ruka[0]) === B.smer && Math.abs(c[0] - ruka[0]) < dosah) return c;
  return null;
}
// ohnivý proud z tlamy (částice) zasahuje nepřátele, brány, balvany a červa
export function ohenZasahy(dt, o) {
  const { h, castice, zem } = o;
  const rx = h * 0.1,
    ry = h * 0.15,
    mo = mOhen();
  const zasah = (x, y, sx, sy) => {
    for (const c of castice) {
      if (c.b !== 1 || c.z !== 'b' || c.t / c.d > 0.75) continue;
      const a = (c.x - x) / (rx + sx),
        b = (c.y - y) / (ry + sy);
      if (a * a + b * b <= 1) return true;
    }
    return false;
  };
  for (const e of nep) {
    if (e.hp <= 0) continue;
    const ey = zem - e.g * h - e.t.vys * h * 0.5;
    if (!zasah(e.x, ey, e.t.vys * h * 0.12, e.t.vys * h * 0.3)) continue;
    e.pal = (e.pal || 0) + dt;
    if (e.pal > 0.12) {
      e.pal = 0;
      zranE(e, 18 * mo, e.x, ey - e.t.vys * h * 0.4);
    }
  }
  for (const g of TRAT.mrize) {
    if (g.hp <= 0 || !zasah(g.x * h - h * (BRANA_OD - 0.1), zem - h * 0.35, h * 0.2, h * 0.3)) continue;
    g.pal = (g.pal || 0) + dt;
    if (g.pal > 0.12) {
      g.pal = 0;
      zranBranu(g, 14 * mo);
    }
  }
  for (const b of TRAT.balv) {
    if (b.stav !== 'vali' || !zasah(b.px, zem - h * 0.13, h * 0.12, h * 0.12)) continue;
    b.pal = (b.pal || 0) + dt;
    if (b.pal > 0.12) {
      b.pal = 0;
      zranBalvan(b, 20 * mo, h);
    }
  }
  const c = cervBod();
  if (c && zasah(c[0], c[1] + h * 0.1, h * 0.18, h * 0.25)) {
    H.cervPal = (H.cervPal || 0) + dt;
    if (H.cervPal > 0.12) {
      H.cervPal = 0;
      cervZasah(8 * mo, c[0], c[1]);
    }
  }
}
