/* Obchod s vylepšeními a jejich aplikace na hodnoty hry. */
import { silaVyzvy } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { CFG, LRP } from '../config.js';
import { rpc } from './supabase.js';
import { prstenOhenCD } from './predmety.js';
import { saveAcct } from './ucet.js';
import { txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';

// každý stupeň každého vylepšení stojí 1 dovednostní bod (bod za každou úroveň postavy nad první)
export const UPG = [
  {
    id: 'zivot',
    n: 'Životy',
    d: 'Začínáš s 1 životem, každý stupeň přidá další (max 5)',
    mx: 4,
    bod: true
  },
  {
    id: 'poskozeni',
    n: 'Poškození',
    d: 'O 5 % víc poškození za stupeň (max +25 %): bossové (Gandalf, Durin, drak) i ostatní nepřátelé s více životy (Angmar, Hlubiny)',
    mx: 5,
    bod: true
  },
  {
    id: 'kriticky',
    n: 'Kritický zásah',
    d: 'Šance na kritický zásah +1 % za stupeň (max 5 %). Zabije i nepřátele okolo.',
    mx: 5,
    bod: true
  },
  {
    id: 'obrana',
    n: 'Obrana',
    d: 'Šance, že zásah vykryješ a o život nepřijdeš, +1 % za stupeň (max 5 %). Navíc −4 % přijatého poškození za stupeň (max −20 %) tam, kde se počítají životy (Erebor, Angmar, Hlubiny)',
    mx: 5,
    bod: true
  },
  {
    id: 'rychlost',
    n: 'Rychlost',
    d: 'Balrog je o 5 % rychlejší za stupeň',
    mx: 5,
    bod: true
  },
  {
    id: 'ohen',
    n: 'Zkrácení přebíjecích dob',
    d: 'Oheň, skok, zmenšení i bič se dobíjí o 5 % rychleji za stupeň (max −25 %)',
    mx: 5,
    bod: true
  },
  {
    id: 'dosah',
    n: 'Oheň',
    d: 'Plamen je za stupeň o 20 % delší a o 12 % širší',
    mx: 5,
    bod: true
  },
  {
    id: 'bic',
    n: 'Prasknutí bičem  (E / □)',
    d: '1. stupeň odemkne bič, který na chvíli skolí každého, koho se dotkneš, i Gandalfa. Každý stupeň prodlouží dosah biče (80 % → 120 %) a v Ereboru přidá jeden švih do série (1 → 5). Pauzu zkracuje nasazený bič.',
    mx: 5,
    bod: true
  },
  {
    id: 'dash',
    n: 'Skok  (Shift)',
    d: '1. stupeň odemkne skok; každý stupeň prodlouží jeho dosah (80 % → 120 %). Pauzu zkracují nasazená Křídla.',
    mx: 5,
    bod: true
  },
  {
    id: 'mensi',
    n: 'Zmenšení  (Q / △)',
    d: 'Na 3 s se Balrog zmenší o 10 % za stupeň (pak 10 s pauza)',
    mx: 5,
    bod: true
  }
];
S.UP = { rychlost: 0, ohen: 0, zivot: 0, dosah: 0, mensi: 0, bic: 0, dash: 0, poskozeni: 0, kriticky: 0, obrana: 0 };
S.shopOpen = false;
S.ssel = 0;
S.shopMsg = '';
let shopBusy = false;
export const upLvl = id => (S.acct && S.acct.vylepseni ? S.acct.vylepseni[id] | 0 : 0),
  upCost = (u, l) => (u.pr ? u.pr[Math.min(l, u.pr.length - 1)] : 0);
// úroveň z celkového počtu zabitých nepřátel ze všech kol (server ho sčítá ze záznamů skóre), takže nikdy neklesá.
// Každý hráč začíná na úrovni 1; úroveň 50 = 100 000 zabití, nad ní bez omezení. Křivka je konvexní (exponent 2,2):
// první úrovně jsou rychlé, další čím dál delší. Stejný vzorec je na serveru (hrac_uroven).
const prah = l => (l <= 1 ? 0 : Math.ceil(100000 * Math.pow((l - 1) / 49, 2.2) - 1e-6));
export function xpInfo() {
  const xp = S.acct ? S.acct.zabito | 0 : 0;
  let lvl = Math.max(1, 1 + Math.floor(49 * Math.pow(xp / 100000, 1 / 2.2) + 1e-9));
  while (xp < prah(lvl) && lvl > 1) lvl--;
  while (xp >= prah(lvl + 1)) lvl++;
  return { xp, lvl, od: prah(lvl), do: prah(lvl + 1) };
}
// volné dovednostní body: úroveň − 1 − už vložené do schopností
export function bodyVolne() {
  let v = 0;
  UPG.forEach(u => (v += upLvl(u.id)));
  return Math.max(0, xpInfo().lvl - 1 - v);
}
function cfgApply() {
  S.WHIP_T = Math.round(60 * CFG.whipDurM);
  S.SHR_T = Math.round(60 * CFG.shrDur);
  S.KFD = Math.round(60 * CFG.khDur);
  S.EXWT = Math.round(60 * CFG.whipDurK);
  UPG.forEach(u => {
    if (u.id === 'ohen') u.d = 'Oheň, skok, zmenšení i bič se dobíjí o ' + CFG.cdm + ' % rychleji za stupeň';
    if (u.id === 'rychlost') u.d = 'Balrog je o ' + CFG.speed + ' % rychlejší za stupeň';
  });
  try {
    applyUpg();
  } catch (e) {
    varuj('ucet/obchod', e);
  }
}
export async function loadCfg() {
  try {
    const r = await fetch('hodnoty.json?c=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json(),
      ok = v => typeof v === 'number' && isFinite(v);
    for (const k in CFG) {
      const v = j[k];
      if (v == null) continue;
      if (k === 'prices') {
        for (const id in CFG.prices) {
          const a = v[id];
          if (Array.isArray(a) && a.length === CFG.prices[id].length && a.every(ok)) CFG.prices[id] = a;
        }
      } else if (Array.isArray(CFG[k])) {
        if (Array.isArray(v) && v.length === CFG[k].length && v.every(ok)) CFG[k] = v;
      } else if (ok(v)) CFG[k] = v;
    }
    cfgApply();
  } catch (e) {
    varuj('ucet/obchod', e);
  }
}
export function applyUpg() {
  S.UP = S.vyzva ? silaVyzvy() : {
    rychlost: upLvl('rychlost'),
    ohen: upLvl('ohen'),
    zivot: upLvl('zivot'),
    dosah: upLvl('dosah'),
    mensi: upLvl('mensi'),
    bic: upLvl('bic'),
    dash: upLvl('dash'),
    poskozeni: upLvl('poskozeni'),
    kriticky: upLvl('kriticky'),
    obrana: upLvl('obrana')
  };
  S.FCD = Math.round(60 * LRP(CFG.fireCd[0], CFG.fireCd[1], S.UP.ohen / 5) * prstenOhenCD());
  S.FL = Math.round(LRP(CFG.fr[0], CFG.fr[1], S.UP.dosah / 5) * (S.coop ? CFG.coop / 100 : 1));
}
export async function buyUpg(i) {
  if (shopBusy) return;
  const u = UPG[i];
  if (!S.acct || !S.acct.pin) {
    S.shopMsg = 'Pro nákup se přihlas (nick + PIN).';
    return;
  }
  const l = upLvl(u.id);
  if (l >= u.mx) {
    S.shopMsg = 'Už máš maximum.';
    return;
  }
  if (u.bod ? bodyVolne() < 1 : S.acct.tokeny < upCost(u, l)) {
    S.shopMsg = u.bod ? 'Nemáš volný dovednostní bod (každá úroveň dává jeden).' : 'Nedostatek tokenů.';
    return;
  }
  shopBusy = true;
  S.shopMsg = 'Nakupuji…';
  let r = null;
  try {
    r = await rpc(u.bod ? 'schopnost' : 'koupit', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_id: u.id });
  } catch (e) {
    r = null;
  }
  shopBusy = false;
  if (r && r.ok) {
    S.acct.tokeny = +r.tokeny || 0;
    S.acct.zabito = Math.max(S.acct.zabito | 0, +r.zabito || 0);
    S.acct.vylepseni = r.vylepseni || {};
    saveAcct();
    applyUpg();
    S.shopMsg = (u.bod ? 'Vylepšeno: ' : 'Koupeno: ') + u.n + ' (stupeň ' + upLvl(u.id) + ')';
  } else if (r && r.chyba === 'tokeny') S.shopMsg = 'Nedostatek tokenů.';
  else if (r && r.chyba === 'body') S.shopMsg = 'Nemáš volný dovednostní bod.';
  else if (r && r.chyba === 'max') S.shopMsg = 'Už máš maximum.';
  else if (r && r.chyba === 'pin_spatny') S.shopMsg = 'PIN nesedí, přihlas se znovu.';
  else S.shopMsg = 'Nepodařilo se připojit (je v Supabase spuštěný SQL pro obchod?).';
}
const SROW = i => ({ x: W / 2 - 420, y: i ? 246 + (i - 1) * 66 + (i > 2 ? 24 : 0) : 164, w: 840, h: 58 }),
  SBACK = { x: W / 2 - 120, y: S.H - 100, w: 240, h: 54 };
export function shopHit(e) {
  const [x, y] = cpos(e);
  for (let i = 0; i < UPG.length; i++) {
    const b = SROW(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i;
  }
  return -1;
}
export function shopClick(e) {
  const [x, y] = cpos(e);
  if (x >= SBACK.x && x <= SBACK.x + SBACK.w && y >= SBACK.y && y <= SBACK.y + SBACK.h) {
    S.shopOpen = false;
    return;
  }
  const i = shopHit(e);
  if (i >= 0) {
    S.ssel = i;
    buyUpg(i);
  }
}
export function drawShop() {
  if (!S.shopOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,1)';
  ctx.fillRect(0, 0, W, S.H);
  txt('Obchod', W / 2, 100, 56, '#ff9a2e', 0, 1);
  txt(S.acct && S.acct.pin ? 'Tokeny: ' + S.acct.tokeny : 'Nepřihlášen', W / 2, 148, 28, '#ffd23a');
  UPG.forEach((u, i) => {
    const b = SROW(i),
      l = upLvl(u.id),
      sel = i === S.ssel,
      max = l >= u.mx,
      c = upCost(u, l),
      can = S.acct && S.acct.pin && !max && S.acct.tokeny >= c;
    ctx.fillStyle = sel ? 'rgba(255,138,32,.9)' : 'rgba(40,24,14,.9)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    const tc = sel ? '#1a0d05' : '#ffd9a0';
    txt(u.n, b.x + 24, b.y + 24, 25, tc, 'left', 1);
    txt(u.d, b.x + 24, b.y + 47, 17, sel ? '#3a2410' : '#bba', 'left');
    for (let k = 0; k < u.mx; k++) {
      ctx.beginPath();
      ctx.arc(b.x + 560 + k * 26, b.y + 20, 9, 0, 6.28);
      ctx.fillStyle = k < l ? (sel ? '#1a0d05' : '#ffd23a') : 'rgba(255,255,255,.18)';
      ctx.fill();
    }
    txt(
      max ? 'MAX' : c + ' tok.',
      b.x + b.w - 24,
      b.y + 44,
      25,
      max ? '#7f7' : can ? (sel ? '#1a0d05' : '#ffd23a') : '#f88',
      'right',
      1
    );
  });
  txt('Trvalá vylepšení', W / 2, 238, 15, '#a88');
  txt('Schopnosti', W / 2, 392, 15, '#a88');
  if (S.shopMsg) txt(S.shopMsg, W / 2, S.H - 125, 24, '#ffd9a0');
  ctx.fillStyle = 'rgba(40,24,14,.9)';
  ctx.fillRect(SBACK.x, SBACK.y, SBACK.w, SBACK.h);
  ctx.strokeStyle = '#8a5a2a';
  ctx.strokeRect(SBACK.x, SBACK.y, SBACK.w, SBACK.h);
  txt('Zpět', W / 2, SBACK.y + 36, 26, '#ffd9a0');
  ctx.restore();
}
// vrátí všechny vložené dovednostní body (zdarma)
export async function resetBody() {
  if (shopBusy) return;
  if (!S.acct || !S.acct.pin) {
    S.shopMsg = 'Pro reset se přihlas (nick + PIN).';
    return;
  }
  shopBusy = true;
  S.shopMsg = 'Resetuji…';
  let r = null;
  try {
    r = await rpc('body_reset', { p_nick: S.acct.nick, p_pin: S.acct.pin });
  } catch (e) {
    r = null;
  }
  shopBusy = false;
  if (r && r.ok) {
    S.acct.vylepseni = r.vylepseni || {};
    saveAcct();
    applyUpg();
    S.shopMsg = 'Dovednostní body vráceny (' + bodyVolne() + ').';
  } else S.shopMsg = 'Reset se nepodařil.';
}
