/* Inventář – návrh (jen účet TEST, menu Hra → Inventář Návrh): jedna obrazovka se vším, co hráč potřebuje –
   úroveň a dovednostní body nahoře, vlevo postava s místy na výbavu a souhrnem hodnot, uprostřed seznam dovedností
   s tlačítkem „+“ a náhledem dalšího stupně, vpravo batoh s předměty a prsteny. Funguje se skutečnými daty účtu. */
import { S } from '../zaklad/stav.js';
import { CFG, CL, LRP } from '../config.js';
import { di, fimg, img, txt } from '../zaklad/grafika.js';
import { ohnivyText } from '../zaklad/pismo.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';
import { UPG, bodyVolne, buyUpg, resetBody, upLvl, xpInfo } from './obchod.js';
import { prepniPredmet } from './predmety.js';
import { SKINS, VZHLEDY, vzhledIdx, vzhledNastav, vzhledOdemcen } from './skiny.js';
import { invOpen, jeNasazen, nasazenaVec, nasazenyId, prstenNasazeny, ulozPrsten, vlastni } from './inventar.js';
import { kresliVec } from './inventar-kresba.js';

// ---- dovednosti: pořadí, ikona, popis efektu pro daný stupeň ----
const DOV = [
  { sk: 'Schopnosti (aktivní)', id: 'dosah', ik: '🔥', ef: l => (l ? '+' + 20 * l + ' % délka, +' + 12 * l + ' % šířka plamene' : 'základní plamen') },
  {
    id: 'bic',
    ik: '➰',
    ef: l => (l ? 'dosah biče ' + (80 + 10 * (l - 1)) + ' %, Erebor: série ' + Math.min(5, Math.max(1, l)) + ' švihů' : 'zamčeno – 1. stupeň odemkne bič')
  },
  {
    id: 'dash',
    ik: '🪽',
    ef: l => (l ? 'dosah skoku ' + (80 + 10 * (l - 1)) + ' %' : 'zamčeno – 1. stupeň odemkne skok')
  },
  {
    id: 'mensi',
    ik: '🤏',
    ef: l => (l ? 'zmenšení na ' + Math.round(LRP(CFG.shrSize[0], CFG.shrSize[1], CL(l - 1, 0, 4) / 4)) + ' %' : 'zamčeno – 1. stupeň odemkne zmenšení')
  },
  { sk: 'Vlastnosti (trvalé)', id: 'zivot', ik: '❤️', ef: l => (1 + l) + ' ♥  (Erebor ' + (1 + l) * 1000 + ' HP)' },
  { id: 'obrana', ik: '🛡️', ef: l => l + ' % šance vykrýt zásah · −' + 4 * l + ' % přijatého poškození' },
  { id: 'poskozeni', ik: '⚔️', ef: l => '+' + 5 * l + ' % poškození bossům i nepřátelům s více životy' },
  { id: 'kriticky', ik: '💥', ef: l => l + ' % šance na kritický zásah' },
  { id: 'rychlost', ik: '👣', ef: l => '+' + CFG.speed * l + ' % rychlost' },
  { id: 'ohen', ik: '⏳', ef: l => '−' + CFG.cdm * l + ' % přebíjecí doby' }
];
const def = id => UPG.find(u => u.id === id);
let sel = -1, // vybraná buňka batohu
  resetArm = false,
  msg = '',
  scroll = 0;
const SL = 4,
  RA = 5;

export function navrhOpen() {
  S.navrhOpen = S.invOpen = true; // invOpen drží ostatní obrazovky (menu, ovládání) stranou
  sel = -1;
  resetArm = false;
  msg = '';
  S.invSkin = vzhledIdx();
}
export function navrhClose() {
  S.navrhOpen = S.invOpen = false;
  S.invSkin = vzhledIdx();
}
const R = (x, y, w, h) => ({ x, y, w, h }),
  uvnitr = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
  radek = i => R(430, 150 + (i < 4 ? 28 : 56) + i * 56, 560, 52),
  plus = i => R(radek(i).x + radek(i).w - 50, radek(i).y + 6, 40, 40),
  bunka = i => R(1030 + (i % SL) * 86, 160 + Math.floor(i / SL) * 86, 80, 80),
  SLOTY = [
    { typ: 'kridla', n: 'křídla', b: R(46, 200, 84, 84) },
    { typ: 'bic', n: 'bič', b: R(300, 200, 84, 84) },
    { typ: 'prsten', n: 'prsten', b: R(173, 510, 84, 84) }
  ],
  SIP_L = R(56, 410, 50, 44),
  SIP_P = R(324, 410, 50, 44),
  RESET = R(1030, 725, 150, 46),
  ZPET = R(1200, 725, 170, 46),
  KLAS = R(1030, 665, 340, 44);

export function navrhClick(e) {
  const [x, y] = cpos(e);
  if (uvnitr(ZPET, x, y)) return navrhClose();
  if (uvnitr(KLAS, x, y)) {
    navrhClose();
    return invOpen();
  }
  if (uvnitr(RESET, x, y)) {
    if (resetArm) {
      resetArm = false;
      return resetBody().then(() => (msg = S.shopMsg));
    }
    resetArm = true;
    msg = 'Klikni znovu: vrátí se všechny dovednostní body.';
    return;
  }
  resetArm = false;
  if (uvnitr(SIP_L, x, y)) return skin(-1);
  if (uvnitr(SIP_P, x, y)) return skin(1);
  for (const s of SLOTY) {
    if (!uvnitr(s.b, x, y)) continue;
    if (s.typ === 'prsten') {
      if (nasazenyId()) ulozPrsten('');
    } else {
      const q = nasazenaVec(s.typ);
      if (q) prepniPredmet(q.v);
    }
    return;
  }
  for (let i = 0; i < DOV.length; i++)
    if (uvnitr(plus(i), x, y) || uvnitr(radek(i), x, y)) {
      const u = def(DOV[i].id);
      if (u && upLvl(u.id) < u.mx) buyUpg(UPG.indexOf(u)).then(() => (msg = S.shopMsg));
      return;
    }
  const mam = vlastni();
  for (let i = 0; i < SL * RA; i++)
    if (uvnitr(bunka(i), x, y)) {
      const q = mam[i + scroll * SL];
      if (!q) return (sel = -1);
      if (sel === i) return pouzij(q);
      sel = i;
      return;
    }
}
function pouzij(q) {
  if (q.druh === 'vec') prepniPredmet(q.v);
  else if (q.druh === 'prsten') ulozPrsten(nasazenyId() === q.id ? '' : q.id);
  else msg = 'Svitek použiješ v klasickém Inventáři (enchantování).';
}
function skin(d) {
  S.invSkin = (S.invSkin + d + VZHLEDY.length) % VZHLEDY.length;
  vzhledNastav(S.invSkin);
}
export function navrhKey(c) {
  if (c === 'Escape' || c === 'KeyB') navrhClose();
  else if (c === 'KeyQ') skin(-1);
  else if (c === 'KeyE') skin(1);
}
export function navrhWheel(dy) {
  const n = Math.max(0, Math.ceil(vlastni().length / SL) - RA);
  scroll = Math.max(0, Math.min(n, scroll + (dy > 0 ? 1 : -1)));
}

// ---- kreslení ----
function panel(b, nadpis) {
  ctx.fillStyle = 'rgba(14,7,4,.88)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = 'rgba(255,140,40,.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = 'rgba(255,120,20,.9)';
  ctx.fillRect(b.x, b.y, b.w, 3);
  if (nadpis) txt(nadpis, b.x + 16, b.y + 30, 20, '#ff9a2e', 'left', 1);
}
function slot(b, q, popis) {
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = q ? '#ffd23a' : 'rgba(255,140,40,.4)';
  ctx.lineWidth = q ? 3 : 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  if (q) kresliVec(q, b, true);
  else txt('+', b.x + b.w / 2, b.y + b.h / 2 + 10, 30, 'rgba(255,217,160,.25)');
}
function tlacitko(b, s, aktivni, barva) {
  ctx.fillStyle = aktivni ? 'rgba(255,138,32,.35)' : 'rgba(40,24,14,.9)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = barva || (aktivni ? '#ffd23a' : '#8a5a2a');
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  txt(s, b.x + b.w / 2, b.y + b.h / 2 + 7, 20, '#ffd9a0');
}
export function drawNavrh() {
  if (!S.navrhOpen) return;
  ctx.save();
  ctx.fillStyle = '#080404';
  ctx.fillRect(0, 0, W, S.H);
  const g = ctx.createRadialGradient(W / 2, S.H + 80, 60, W / 2, S.H + 80, 900);
  g.addColorStop(0, 'rgba(255,90,10,.22)');
  g.addColorStop(1, 'rgba(255,90,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, S.H);

  // ---- hlavička: nick, úroveň a postup, body, tokeny ----
  const xp = xpInfo(),
    body = bodyVolne(),
    a = S.acct;
  txt('Inventář', 30, 52, 38, '#ff9a2e', 'left', 1);
  txt('NÁVRH' + (a ? '  ·  ' + a.nick : ''), 30, 78, 15, '#c9a979', 'left');
  const cx0 = 470;
  ctx.beginPath();
  ctx.arc(cx0, 56, 34, 0, 6.2832);
  ctx.fillStyle = 'rgba(40,16,6,.95)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd23a';
  ctx.stroke();
  txt(String(xp.lvl), cx0, 68, 34, '#ffd23a', 'center', 1);
  txt('ÚROVEŇ', cx0, 100, 12, '#c9a979', 'center');
  const bx = cx0 + 50,
    bw = 430,
    q = Math.max(0, Math.min(1, (xp.xp - xp.od) / (xp.do - xp.od)));
  ctx.fillStyle = 'rgba(0,0,0,.7)';
  ctx.fillRect(bx, 42, bw, 22);
  const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  gr.addColorStop(0, '#ff5a00');
  gr.addColorStop(1, '#ffd23a');
  ctx.fillStyle = gr;
  ctx.fillRect(bx, 42, bw * q, 22);
  ctx.strokeStyle = 'rgba(255,140,40,.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, 42, bw, 22);
  txt(xp.xp + ' / ' + xp.do + ' zabitých nepřátel', bx + bw / 2, 59, 14, '#fff', 'center');
  txt('Do další úrovně: ' + (xp.do - xp.xp) + ' zabití', bx, 84, 14, '#ffd9a0', 'left');
  // dovednostní body
  const pb = R(1030, 24, 200, 62);
  ctx.fillStyle = body ? 'rgba(255,138,32,.3)' : 'rgba(40,24,14,.8)';
  ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
  ctx.strokeStyle = body ? '#ffd23a' : '#8a5a2a';
  ctx.lineWidth = body ? 3 : 2;
  ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
  txt(String(body), pb.x + 42, pb.y + 44, 38, body ? '#ffd23a' : '#999', 'center', 1);
  txt('dovednostní', pb.x + 120, pb.y + 28, 16, '#ffd9a0', 'center');
  txt(body === 1 ? 'bod' : 'body', pb.x + 120, pb.y + 48, 16, '#ffd9a0', 'center');
  txt(a && a.pin ? 'Tokeny: ' + a.tokeny : 'Nepřihlášen', 1250, 52, 18, '#ffd9a0', 'left');

  // ---- vlevo: postava a výbava ----
  panel(R(30, 110, 380, 660), 'Postava');
  const v = VZHLEDY[S.invSkin],
    sk = SKINS[v.s],
    zam = !vzhledOdemcen(S.invSkin);
  let m = fimg(img[sk.im], sk.flt);
  if (zam) m = fimg(img[sk.im], 'grayscale(1) brightness(.4)');
  di(m, 70, 170, 290, 290);
  const ring = prstenNasazeny();
  slot(SLOTY[0].b, nasazenaVec('kridla'), 'křídla');
  slot(SLOTY[1].b, nasazenaVec('bic'), 'bič');
  slot(SLOTY[2].b, ring ? { ...ring, druh: 'prsten', en: 0 } : null, 'prsten');
  SLOTY.forEach(s => txt(s.n, s.b.x + s.b.w / 2, s.b.y + s.b.h + 16, 13, '#c9a979', 'center'));
  [SIP_L, SIP_P].forEach((b, i) => tlacitko(b, i ? '▶' : '◀', false));
  txt(v.n + (zam ? '  🔒' : ''), 215, 436, 18, zam ? '#999' : '#fff', 'center', 1);
  // souhrn hodnot (vše skutečné, včetně nasazené výbavy)
  const u = k => upLvl(k),
    sh = [
      ['Životy', '♥ ' + (1 + u('zivot')) + '  ·  Erebor ' + (1 + u('zivot')) * 1000 + ' HP'],
      ['Obrana', u('obrana') + ' % vykrytí · −' + 4 * u('obrana') + ' % poškození'],
      ['Poškození nepřátelům', '+' + 5 * u('poskozeni') + ' %'],
      ['Kritický zásah', u('kriticky') + ' %'],
      ['Rychlost', '+' + CFG.speed * u('rychlost') + ' %'],
      ['Přebíjecí doby', '−' + CFG.cdm * u('ohen') + ' %']
    ];
  // souhrn vlevo dole je v rámečku pod výbavou
  const sy = 655;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(46, sy - 22, 348, 108);
  sh.forEach(([n, h], i) => {
    const cxx = 52 + (i % 2) * 174,
      cy = sy + Math.floor(i / 2) * 34;
    txt(n, cxx, cy - 6, 12, '#c9a979', 'left');
    txt(h, cxx, cy + 10, 14, '#fff', 'left');
  });

  // ---- uprostřed: dovednosti ----
  panel(R(415, 110, 590, 660), 'Dovednosti  –  1 bod = 1 stupeň');
  DOV.forEach((d, i) => {
    const b = radek(i),
      uu = def(d.id),
      l = upLvl(d.id),
      max = l >= uu.mx,
      lze = !max && body > 0 && a && a.pin;
    if (d.sk) txt(d.sk, b.x, b.y - 8, 15, '#ffd9a0', 'left', 1);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.font = '30px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = l ? 1 : 0.6;
    ctx.fillText(d.ik, b.x + 10, b.y + 37);
    ctx.globalAlpha = 1;
    ohnivyText(ctx, uu.n.replace(/\s+\(.*\)/, ''), b.x + 58, b.y + 22, 17, 'left');
    // stupně
    for (let k = 0; k < uu.mx; k++) {
      ctx.fillStyle = k < l ? '#ffd23a' : 'rgba(255,255,255,.18)';
      ctx.fillRect(b.x + 330 + k * 24, b.y + 8, 18, 10);
    }
    txt(l + '/' + uu.mx, b.x + 330 + uu.mx * 24 + 6, b.y + 18, 13, '#c9a979', 'left');
    const tedy = d.ef(l),
      dal = max ? '' : '   →   ' + d.ef(l + 1);
    txt(tedy, b.x + 58, b.y + 43, 13, '#ffd9a0', 'left');
    if (dal) txt(dal.trim(), b.x + 58 + Math.min(260, tedy.length * 6.4) + 8, b.y + 43, 13, '#9f9', 'left');
    const pbn = plus(i);
    ctx.fillStyle = lze ? 'rgba(255,138,32,.5)' : 'rgba(40,24,14,.7)';
    ctx.fillRect(pbn.x, pbn.y, pbn.w, pbn.h);
    ctx.strokeStyle = lze ? '#ffd23a' : '#5a3a1a';
    ctx.lineWidth = 2;
    ctx.strokeRect(pbn.x, pbn.y, pbn.w, pbn.h);
    txt(max ? '✔' : '+', pbn.x + pbn.w / 2, pbn.y + 30, max ? 20 : 30, lze ? '#fff' : '#777', 'center', 1);
  });

  // ---- vpravo: batoh ----
  panel(R(1015, 110, 380, 660), 'Batoh');
  const mam = vlastni();
  for (let i = 0; i < SL * RA; i++) {
    const b = bunka(i),
      it = mam[i + scroll * SL];
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = i === sel ? '#ffd23a' : 'rgba(255,140,40,.3)';
    ctx.lineWidth = i === sel ? 3 : 1.5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    if (it) {
      kresliVec(it, b, jeNasazen(it));
      if (jeNasazen(it)) txt('✔', b.x + b.w - 12, b.y + 16, 16, '#9f9', 'center');
      if (it.druh === 'svitek') txt('×' + it.pocet, b.x + b.w - 8, b.y + b.h - 6, 14, '#fff', 'right');
    }
  }
  const it = sel >= 0 ? mam[sel + scroll * SL] : null;
  if (it) {
    txt(it.n + (it.en ? '  +' + it.en : ''), 1030, 600, 17, '#ff9a2e', 'left', 1);
    const d = Array.isArray(it.d) ? it.d.join(' ') : it.d || '';
    txt(d.slice(0, 48), 1030, 622, 13, '#ffd9a0', 'left');
    txt(
      it.druh === 'svitek' ? 'Enchantování je v klasickém Inventáři' : jeNasazen(it) ? 'Klik znovu – sundat' : 'Klik znovu – nasadit',
      1030,
      642,
      13,
      '#9f9',
      'left'
    );
  } else txt(mam.length ? 'Klikni na předmět' : 'Zatím žádné předměty', 1030, 600, 14, '#bbb', 'left');
  tlacitko(KLAS, 'Klasický Inventář (enchant)', false);
  tlacitko(RESET, resetArm ? 'Potvrdit?' : 'Reset bodů', resetArm);
  tlacitko(ZPET, 'Zpět (Esc)', false);
  if (msg) txt(msg, 710, 790, 16, '#ffd9a0', 'center');
  ctx.restore();
}
