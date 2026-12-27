/* Angmar – zásahy: zranění a smrt nepřátel, prsten, útoky Balroga (bič, vlna, lano). */
import { S } from '../zaklad/stav.js';
import { zkusDrop } from '../ucet/predmety.js';
import { dosahBice, G, ZMENA_D, zBmax } from '../erebor/souboj.js';
import { A, angStrely, hlas, nep, text, zv } from './angmar.js';
import { LANO_DRZ, LANO_ROV } from '../balrog/data.js';
import { MER } from './data.js';

/* ---- zásahy ---- */
export function zranE(e, n, x, y, krit = false) {
  if (e.hp <= 0) return;
  if (e.tp > 0) return; // teleportující se Čaroděj je nezranitelný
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
export const prstenMraz = () => {
  const p = prstenInfo();
  return p ? Math.max(0.2, 1 - 0.5 - 0.03 * p.en) : 1;
};
function blizko(e, bx, rozsah) {
  return Math.abs(e.x - bx) < rozsah;
}
// bič: kruh kolem těla Balroga (jako u draka)
export function angBic(bTelo, h) {
  const dr = h * 0.2 * MER * dosahBice();
  let trefa = false;
  // bič odrazí kouzelné střely v dosahu
  for (const p of angStrely()) {
    if (p.t < 99 && Math.hypot(p.x - bTelo[0], p.y - bTelo[1]) < dr * 1.3 + p.r) {
      p.t = 99;
      G.zar = Math.min(100, G.zar + 6);
      text(p.x, p.y - 20, 'Odraženo!', '#d8a0ff');
    }
  }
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
      e.x += Math.sign(e.x - bTelo[0] || 1) * h * MER * (e.typ === 'skret' ? 0.05 : 0.015);
      e.stun = Math.max(e.stun, 0.25);
      G.zar = Math.min(100, G.zar + 4);
      if (G.bicKombo >= 2) text(bTelo[0], bTelo[1] - h * 0.2 * MER, 'Kombo ' + G.bicKombo + '×', '#ffd24a');
    }
  }
  return trefa;
}
export function angVlna(bTelo, h) {
  for (const e of nep) {
    if (e.hp <= 0 || Math.hypot(e.x - bTelo[0], A.zemY - e.g * h - bTelo[1]) > h * 0.95 * MER) continue;
    e.led = 0;
    zranE(e, e.typ === 'boss' ? 30 : 300, e.x, A.zemY - e.g * h - e.t.vys * h * 0.5);
    e.stun = Math.max(e.stun, 1.2);
    e.x += Math.sign(e.x - bTelo[0] || 1) * h * 0.15 * MER;
  }
  A.mraz = Math.max(0, A.mraz - 40);
}
// lano: chytí nejbližšího nepřítele v dosahu, přitáhne ho a omráčí
export function angLano(x, y, h) {
  let nej = null,
    dn = 1e9;
  for (const e of nep) {
    if (e.hp <= 0 || e.tp > 0) continue;
    const ey = A.zemY - e.g * h - e.t.vys * h * 0.5,
      d = Math.hypot(e.x - x, ey - y);
    if (d < h * 0.45 * MER + e.t.vys * h * 0.3 && d < dn) {
      dn = d;
      nej = e;
    }
  }
  if (!nej) return false;
  A.drzi = nej;
  nej.pritah = LANO_ROV + LANO_DRZ; // drží a přitahuje po celou dobu napnutého biče
  nej.pritahD = h * 0.3; // zdálky se přitáhne jen o kousek
  nej.var = 0;
  nej.utok = -1; // přerušený útok
  nej.stun = Math.max(nej.stun, (nej.typ === 'boss' ? 0.8 : 1.6) + 0.2);
  const blizko_ = Math.abs(nej.x - A.bx) < h * 0.3 * MER + nej.t.vys * h * 0.25;
  if (blizko_) {
    // u Balroga: vysaje z nepřítele 100 HP a část vrátí Balrogovi
    zranE(nej, (100 * 25) / ZMENA_D, nej.x, A.zemY - nej.g * h - nej.t.vys * h);
    G.zB = Math.min(zBmax(), G.zB + 100);
    text(A.bx, A.zemY - h * 0.3, '+ životy', '#ff6a6a');
  } else {
    zranE(nej, 60 * 25 / ZMENA_D, nej.x, A.zemY - nej.g * h - nej.t.vys * h);
    text(nej.x, A.zemY - nej.g * h - nej.t.vys * h - 30, 'Přitažen!', '#ffe680');
  }
  return true;
}
// obtočení nataženého biče kolem trupu chyceného nepřítele (stejná smyčka jako u dračího krku v Ereboru, menší)
export function angKrk() {
  const e = A.drzi;
  if (!e || e.hp <= 0) return null;
  const h = A.hh,
    vys = e.t.vys * h,
    kx = e.x,
    ky = A.zemY - e.g * h - vys * 0.62,
    R = vys * 0.3,
    rozestup = vys * 0.085,
    nx = Math.sign(A.bx - e.x) || 1;
  return { cx: kx, cy: ky - rozestup * 0.5, ux: 0, uy: -1, nx, ny: 0, R, rozestup };
}
export function angLanoCil(ruka, dosah, B) {
  if (A.drzi && A.drzi.hp > 0) {
    const g = angKrk();
    return [g.cx + g.nx * g.R, g.cy + g.ny * g.R]; // bič se připne k první smyčce na trupu
  }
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

// dopad Balroga z výšky: nepřátelé pod ním (na stejné úrovni) dostanou poškození podle výšky pádu
export function angDopad(vyska, { B, w, h }) {
  const n = (vyska - 0.04) * 1500;
  if (n < 5) return;
  const bx = B.x * w;
  let trefa = false;
  for (const e of nep) {
    if (e.hp <= 0 || Math.abs(e.g - B.zak) > 0.12 || Math.abs(e.x - bx) > h * 0.3 * MER + e.t.vys * h * 0.2) continue;
    zranE(e, n, e.x, A.zemY - e.g * h - e.t.vys * h);
    e.stun = Math.max(e.stun, 0.5);
    trefa = true;
  }
  if (trefa) B.otres = Math.max(B.otres, 0.8);
}
