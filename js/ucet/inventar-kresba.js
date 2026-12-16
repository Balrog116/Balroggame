/* Inventář – kreslení: předměty, rámečky, plakety a celé okno (drawInv). */
import { S } from '../zaklad/stav.js';
import { CFG } from '../config.js';
import { di, fbtn, fimg, img, txt } from '../zaklad/grafika.js';
import { ohnivyText } from '../zaklad/pismo.js';
import { ctx, touch, W } from '../zaklad/platno.js';
import { auraEnchant } from '../zaklad/aura.js';
import { kresliBalroga } from './inventar-balrog.js';
import { bodyVolne, upCost, upLvl, xpInfo } from './obchod.js';
import { ENCH_MAX, predmetObr, prstenInfo } from './predmety.js';
import { SKINS, vzhledOdemcen, VZHLEDY } from './skiny.js';
import { kresliEnchant, svitek } from './enchant-okno.js';
import {
  bunka,
  jeNasazen,
  K,
  nasazenaVec,
  POSTAVA,
  prstenNasazeny,
  R,
  RA,
  RESET,
  resetArm,
  rozloz,
  DEL,
  OKR,
  SIPKA_L,
  SIPKA_P,
  SL,
  SLOT,
  SLOTY_VECI,
  upg,
  vlastni,
  VYL,
  vylBox,
  ZPET
} from './inventar.js';

// svitek enchantu hoří ve čtverečku světle modrými plameny
const SVITEK_BARVA = { h: 200, s: 100, l: 62, a: 0.5, sila: 0.85 };
// barva záře enchantu: +4 světlý jemný oheň → +10 ostře červená; +11 královsky modrá
const ZV = new Map();
function zareVeci(barva) {
  let c = ZV.get(barva);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    gr = g.createRadialGradient(64, 64, 64 / 60, 64, 64, 64); // vnitřní poloměr 2 z ~120 jako dřív
  gr.addColorStop(0, barva);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  ZV.set(barva, c);
  return c;
}
// svítící zlatý rámeček vybraného políčka: stín (shadowBlur) je v Safari drahý – předkreslí se jednou pro velikost
const RAMY = new Map();
function ramSvit(w, h, barva) {
  const M = ctx.getTransform(),
    k = Math.max(0.5, Math.ceil(Math.hypot(M.a, M.b) * 4) / 4),
    klic = w + ',' + h + ',' + barva + ',' + k;
  let r = RAMY.get(klic);
  if (r) return r;
  if (RAMY.size > 60) RAMY.clear();
  const P = 22,
    c = document.createElement('canvas');
  c.width = Math.ceil((w + 2 * P) * k);
  c.height = Math.ceil((h + 2 * P) * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.strokeStyle = barva;
  g.lineWidth = 3;
  g.shadowColor = '#ff9a2e';
  g.shadowBlur = 14; // stín se transformací neškáluje – stejně jako dřív
  g.strokeRect(P, P, w, h);
  r = { c, P, w: c.width / k, h: c.height / k };
  RAMY.set(klic, r);
  return r;
}
export function kresliVec(p, b, zar) {
  const m =
    p.druh === 'svitek' ? svitek() : p.druh === 'vec' ? fimg(predmetObr(p.id), p.f) : fimg(img.prsten, p.f);
  if (!m || !m.naturalWidth) return;
  const s = Math.min(b.w, b.h) * 0.8,
    h = (s * m.naturalHeight) / m.naturalWidth;
  ctx.save();
  if (zar) {
    const barva = p.blessed
      ? 'rgba(30,60,220,.6)'
      : (p.druh === 'prsten' && p.f) || p.druh === 'svitek'
        ? 'rgba(90,170,255,.45)'
        : p.druh === 'prsten'
          ? 'rgba(255,190,60,.45)'
          : 'rgba(255,110,30,.45)',
      R0 = b.w * 0.6,
      cx = b.x + b.w / 2,
      cy = b.y + b.h / 2,
      Z = zareVeci(barva),
      q = Z.width / (2 * R0); // pixely spritu na jednotku
    // výřez kruhové záře do obdélníku políčka (dřív radiální přechod každý snímek)
    ctx.drawImage(Z, (b.x - cx + R0) * q, (b.y - cy + R0) * q, b.w * q, b.h * q, b.x, b.y, b.w, b.h);
  }
  if (p.blessed) auraEnchant(ctx, ENCH_MAX, b, false);
  else if (p.druh === 'svitek') auraEnchant(ctx, 0, b, false, SVITEK_BARVA);
  else if (p.en >= 4) auraEnchant(ctx, p.en, b, false);
  ctx.drawImage(m, b.x + (b.w - s) / 2, b.y + (b.h - h) / 2, s, h);
  if (p.blessed) auraEnchant(ctx, ENCH_MAX, b, true);
  else if (p.druh === 'svitek') auraEnchant(ctx, 0, b, true, SVITEK_BARVA);
  else if (p.en >= 4) auraEnchant(ctx, p.en, b, true);
  // úroveň enchantu / počet svitků v rohu
  if (p.en > 0)
    txt(
      '+' + p.en,
      b.x + b.w - 6,
      b.y + 20,
      17,
      p.en >= ENCH_MAX ? '#7fa6ff' : p.en > 3 ? '#ff7a3a' : '#ffd23a',
      'right',
      1
    );
  if (p.druh === 'svitek' && p.pocet) txt('×' + p.pocet, b.x + b.w - 6, b.y + 20, 16, '#fff', 'right', 1);
  ctx.restore();
}
// rozdělí text na řádky do n znaků
function zalom(t, n) {
  const r = [];
  let l = '';
  t.split(' ').forEach(w => {
    if ((l + ' ' + w).trim().length > n) {
      r.push(l);
      l = w;
    } else l = (l + ' ' + w).trim();
  });
  if (l) r.push(l);
  return r.slice(0, 3);
}
export function ram(b, sel, barva) {
  if (sel) {
    const r = ramSvit(b.w, b.h, barva || '#ffd23a');
    ctx.drawImage(r.c, b.x - r.P, b.y - r.P, r.w, r.h);
    return;
  }
  ctx.save();
  ctx.strokeStyle = barva || 'rgba(255,140,40,.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}
function plaketa(i, vlevo, vpravo, xp) {
  // tři plakety pod postavou (staty)
  const b = R(345, 624 + i * 38, 530, 30),
    y = b.y + b.h / 2 + 7;
  txt(vlevo, b.x + 14, y, 19, '#ffd9a0', 'left');
  if (xp) {
    const bx = b.x + 150,
      bw = b.w - 165,
      by = b.y + 7,
      bh = b.h - 14;
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(bx, by, bw, bh);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#ff5a00');
    g.addColorStop(1, '#ffd23a');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, (xp.xp - xp.od) / (xp.do - xp.od))), bh);
    txt(xp.xp + ' / ' + xp.do + ' zabití', bx + bw / 2, by + bh - 1, 13, '#fff');
  } else txt(vpravo, b.x + b.w - 14, y, 19, '#fff', 'right');
}
export function drawInv() {
  if (!S.invOpen || S.navrhOpen) return;
  const r = rozloz();
  if (!r) return kresliInv();
  // telefon na výšku: půlky (postava / předměty) pod sebou – celé okno se nakreslí dvakrát, pokaždé oříznuté na jednu půlku
  ctx.save();
  ctx.fillStyle = '#080404';
  ctx.fillRect(0, -S.vo, W, S.CH || S.H + 2 * S.vo);
  const k = r.k,
    pruh = (sxz, dx) => {
      // pruh rámu z obrázku okna (sxz = začátek ve zdroji v jednotkách návrhu), dx = kam v souřadnicích kreslení
      const sw = OKR * (img.inventar.naturalWidth / 1672);
      ctx.drawImage(img.inventar, sxz * (img.inventar.naturalWidth / 1672), 0, sw, img.inventar.naturalHeight, dx, 0, OKR * k, (W * 941) / 1672);
    };
  for (const [x, y, xs, ox, sw, pr, pul] of [
    [r.xA, r.yA, 0, 0, DEL * k, [1672 - OKR, DEL * k], 1], // postava: okno + pruh rámu vpravo
    [r.xB, r.yB, r.xsB, DEL * k, (1672 - DEL) * k, [0, r.xsB], 2] // předměty: pruh rámu vlevo + okno
  ]) {
    ctx.save();
    ctx.translate(x - xs * r.f, y - r.y0 * r.f);
    ctx.scale(r.f, r.f);
    ctx.beginPath();
    ctx.rect(ox, r.y0, sw, r.h);
    ctx.rect(pr[1], r.y0, OKR * k, r.h);
    ctx.clip();
    kresliInv(pul);
    pruh(pr[0], pr[1]);
    ctx.restore();
  }
  kresliEnchant();
  ctx.restore();
}
function kresliInv(pulka) {
  ctx.save();
  ctx.fillStyle = '#080404';
  ctx.fillRect(0, 0, W, S.H);
  di(img.inventar, 0, 0, W, (W * 941) / 1672);
  // nadpis vpravo nahoře
  const k = K();
  txt('Inventář', 1257 * k, 160 * k, 34, '#ff9a2e', 0, 1);
  txt(
    S.acct && S.acct.pin ? 'Tokeny: ' + S.acct.tokeny : 'Nepřihlášen – nákup jen s účtem',
    1257 * k,
    197 * k,
    18,
    '#ffd9a0'
  );
  if (S.acct) txt('Hráč: ' + S.acct.nick, 130 * k, 160 * k, 18, '#ffd9a0', 'left');

  // ---- Balrog a vybraný vzhled ----
  const v = VZHLEDY[S.invSkin],
    sk = SKINS[v.s],
    zam = !vzhledOdemcen(S.invSkin),
    pb = POSTAVA();
  // stejný Balrog jako ve hrách (vrstvy těla a biče, dýchání, otáčení, záře enchantů)
  // telefon na výšku: v půlce s předměty je postava odříznutá – nekreslit ji podruhé (oheň, záře, bič = nejdražší část)
  if (pulka !== 2) kresliBalroga(pb, sk, zam, S.invSkin);
  // místo na prsten u ruky
  const sl = SLOT(),
    p = prstenNasazeny();
  ctx.fillStyle = 'rgba(10,5,3,.78)';
  ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
  ram(sl, !!p);
  if (p) kresliVec({ ...p, druh: 'prsten', en: prstenInfo(p.id).en | 0 }, sl, true);
  else txt('prsten', sl.x + sl.w / 2, sl.y + sl.h / 2 + 6, 15, 'rgba(255,217,160,.5)');
  for (const sv of SLOTY_VECI) {
    const b = sv.b(),
      q = nasazenaVec(sv.typ);
    ctx.fillStyle = 'rgba(10,5,3,.78)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ram(b, !!q);
    if (q) kresliVec(q, b, true);
    else txt(sv.n, b.x + b.w / 2, b.y + b.h / 2 + 6, 15, 'rgba(255,217,160,.5)');
  }
  // šipky a název vzhledu
  [SIPKA_L(), SIPKA_P()].forEach((b, i) => {
    ctx.fillStyle = 'rgba(10,5,3,.7)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ram(b, false);
    txt(i ? '▶' : '◀', b.x + b.w / 2, b.y + b.h / 2 + 10, 28, '#ffd23a');
  });
  const ny = SIPKA_L().y + 26;
  txt(v.n, 615 * k, ny, 24, zam ? '#999' : '#fff', 0, 1);
  txt(
    (zam ? '🔒 Zamčeno – ' + v.zam : 'Nasazeno') + (touch ? '' : '   ·   Q / E'),
    615 * k,
    ny + 22,
    15,
    zam ? '#c99' : '#9f9'
  );

  // ---- staty ----
  const xp = xpInfo(),
    ziv = 1 + upLvl('zivot'),
    cd = upLvl('ohen') * CFG.cdm;
  plaketa(0, 'Úroveň ' + xp.lvl, '', xp);
  plaketa(1, 'Dovednostní body', String(bodyVolne()));
  plaketa(
    2,
    '',
    '❤️ ' +
      ziv +
      '  🛡️ ' +
      upLvl('obrana') +
      '%  ⚔️ +' +
      upLvl('poskozeni') * 5 +
      '%  💥 ' +
      upLvl('kriticky') +
      '%  👣 +' +
      CFG.speed * upLvl('rychlost') +
      '%  ⏳ −' +
      cd +
      '%'
  );

  // ---- vylepšení: trvalá vlevo nahoře, schopnosti dole ----
  VYL.forEach((v, j) => {
    const b = vylBox(j),
      u = upg(v),
      l = upLvl(v.id),
      sel = S.invSel === 100 + j;
    ctx.fillStyle = sel ? 'rgba(255,120,20,.16)' : 'rgba(10,5,3,.35)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.save();
    ctx.globalAlpha = l ? 1 : 0.55;
    ctx.font =
      Math.round(b.h * 0.36) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(v.ik, b.x + b.w / 2, b.y + b.h * 0.47);
    ctx.restore();
    ohnivyText(ctx, v.n, b.x + b.w / 2, b.y + b.h * 0.72, b.w > 125 ? 15 : 14);
    // stupně jako tečky
    const zk = v.id === 'zivot' ? 1 : 0, // první život má každý hráč od začátku
      mx = (u ? u.mx : 5) + zk,
      d = Math.min(14, (b.w - 16) / mx);
    for (let q = 0; q < mx; q++) {
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2 + (q - (mx - 1) / 2) * d, b.y + b.h - 9, 4, 0, 6.2832);
      ctx.fillStyle = q < l + zk ? '#ffd23a' : 'rgba(255,255,255,.2)';
      ctx.fill();
    }
    if (sel) ram(b, true);
  });

  // ---- mřížka inventáře ----
  const mam = vlastni();
  for (let i = 0; i < SL * RA; i++) {
    const b = bunka(i),
      q = mam[i];
    if (q) kresliVec(q, b, jeNasazen(q));
    if (q && jeNasazen(q))
      txt(q.druh === 'vec' ? 'nasazeno' : 'nasazen', b.x + b.w / 2, b.y + b.h - 4, 12, '#9f9');
    if (i === S.invSel) ram(b, true);
  }
  // ---- detail vybraného předmětu / vylepšení ----
  const nb = R(975, 622, 132, 140),
    tx = 1140 * k,
    ty = 660 * k;
  if (S.invSel >= 100) {
    const v = VYL[S.invSel - 100],
      u = upg(v),
      l = upLvl(v.id),
      max = u && l >= u.mx,
      c = u ? upCost(u, l) : 0;
    ctx.save();
    ctx.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(v.ik, nb.x + nb.w / 2, nb.y + nb.h / 2 + 22);
    ctx.restore();
    txt(
      v.n + '  ·  ' + (l + (v.id === 'zivot' ? 1 : 0)) + '/' + ((u ? u.mx : 5) + (v.id === 'zivot' ? 1 : 0)),
      tx,
      ty,
      22,
      0,
      'left',
      1
    );
    zalom(u ? u.d : '', 34).forEach((r, j) => txt(r, tx, ty + 34 + j * 20, 15, 0, 'left'));
    txt(
      S.shopMsg ||
        (max
          ? 'Maximum'
          : (u && u.bod ? '1 bod (máš ' + bodyVolne() + ')' : 'Cena ' + c + ' tok.') +
            '  ·  ' +
            (touch ? 'ťukni znovu – ' : 'Enter / klik znovu – ') +
            (u && u.bod ? 'vylepšit' : 'koupit')),
      tx,
      ty + 86,
      15,
      0,
      'left'
    );
  } else {
    const q = mam[S.invSel];
    if (q) {
      kresliVec(q, nb, true);
      txt(
        q.n + (q.en ? '  +' + q.en : q.druh === 'svitek' ? '  ×' + q.pocet : ''),
        tx,
        ty - 14 * k,
        22,
        '#ff9a2e',
        'left',
        1
      );
      const radky = q.blessed
        ? ['Klikni a vylepši prsten, bič nebo křídla.', '100% úspěch – věc nikdy nerupne.']
        : q.druh === 'svitek'
          ? ['Klikni a vylepši prsten, bič nebo křídla.', 'Do +3 bez rizika, pak může věc rupnout.']
          : q.druh === 'vec'
            ? [
                ...zalom(q.d, 40),
                'Přebíjení −' +
                  Math.round((q.zk + 0.03 * q.en) * 100) +
                  ' %' +
                  (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
              ].slice(0, 3)
            : [
                ...q.d,
                q.mraz
                  ? 'Angmar: mráz −' + Math.round((q.mraz + 0.03 * q.en) * 100) + ' %, poškození +10 %'
                  : q.zk
                    ? 'Oheň: přebíjení −' +
                      Math.round((q.zk + 0.03 * q.en) * 100) +
                      ' %' +
                      (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
                    : 'Ve městě +' +
                      (q.sur + 3 * q.en) +
                      ' % surovin' +
                      (q.en ? ' (enchant +' + 3 * q.en + ' %)' : '')
              ];
      radky.forEach((r, j) => txt(r, tx, 700 * k + j * 22, 16, '#ffd9a0', 'left'));
      txt(
        S.shopMsg ||
          (q.druh === 'svitek'
            ? 'Klik – otevřít enchantování'
            : jeNasazen(q)
              ? touch
                ? 'Ťukni znovu – sundat'
                : 'Enter / klik – sundat'
              : touch
                ? 'Ťukni – nasadit'
                : 'Enter / klik – nasadit'),
        tx,
        700 * k + radky.length * 22 + 8,
        15,
        '#9f9',
        'left'
      );
    } else if (!mam.length)
      txt('Zatím žádné předměty – vyhraj Morii nebo Khazad-dûm', 1257 * k, 700 * k, 16, '#bbb');
    else txt('Prázdné místo', tx, 700 * k, 18, '#888', 'left');
  }

  const zb = ZPET();
  fbtn(zb, false);
  fbtn(RESET(), resetArm);
  txt(
    resetArm ? 'Potvrdit?' : 'Reset bodů',
    RESET().x + RESET().w / 2,
    RESET().y + RESET().h / 2 + 8,
    21,
    '#ffd9a0'
  );
  txt('Zpět' + (touch ? '' : ' (Esc)'), zb.x + zb.w / 2, zb.y + zb.h / 2 + 9, 24, '#ffd9a0');
  if (!pulka) kresliEnchant();
  ctx.restore();
}
