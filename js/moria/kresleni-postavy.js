/* Moria – kreslení postav a scény: nepřátelé, umírání, Balrog, boss, vyskakující čísla, efekty, pozadí. */
import { S } from '../zaklad/stav.js';
import { exLayers, exMeshWhip, exZareBic } from '../khazad/balrog-kresleni.js';
import { EXWP } from '../khazad/khazad.js';
import { nearB } from './coop.js';
import { BOSSW } from './konfig.js';
import { flameOrigin } from './plamen.js';
import { FWM } from './schopnosti.js';
import { NET } from '../sit/sit.js';
import { skin } from '../ucet/skiny.js';
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { di, fimg, img, popDraw, q8, scaled } from '../zaklad/grafika.js';
import { eachAll, eachP, scl } from '../zaklad/hraci.js';
import { ctx, W } from '../zaklad/platno.js';
import { cx, cy, rnd } from '../zaklad/util.js';
import { drawUvodOhen } from '../zaklad/uvod.js';
import { pvMimo } from '../zaklad/pv.js';

export function drawEnemy(e) {
  const ph = e.ph || 0;
  if (e.sk) {
    const w = e.sT < 700,
      r = w ? 1 - e.sT / 700 : 0;
    if (w) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,70,50,' + (0.15 + 0.55 * r) + ')';
      ctx.lineWidth = 2 + r * 2;
      ctx.setLineDash([12, 9]);
      ctx.beginPath();
      ctx.moveTo(cx(e), cy(e));
      ctx.lineTo(cx(S.balrog), cy(S.balrog));
      ctx.stroke();
      ctx.restore();
    }
    const br = 1 + Math.sin(S.animT * 0.08 + ph) * 0.015 + r * 0.05,
      jx = w ? rnd(-1, 1) * r * 3 : 0,
      fl = cx(nearB(cx(e), cy(e))) < cx(e);
    ctx.save();
    ctx.translate(e.x + e.w / 2 + jx, e.y + e.h);
    ctx.scale(fl ? -br : br, br);
    const ss = scaled(img.skurut, e.w, e.h);
    di(ss, -e.w / 2, -e.h, e.w, e.h);
    if (w) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = r * 0.5;
      di(ss, -e.w / 2, -e.h, e.w, e.h);
    }
    ctx.restore();
    return;
  }
  const im = e.troll ? img.troll : img.goblin,
    a = S.animT * (e.troll ? 0.1 : 0.33) + ph,
    bob = -Math.abs(Math.sin(a)) * (e.troll ? 9 : 7),
    rot = Math.sin(a) * (e.troll ? 0.05 : 0.13);
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h + bob);
  ctx.rotate(rot);
  if (e.vx > 0) ctx.scale(-1, 1);
  di(scaled(im, e.w, e.h), -e.w / 2, -e.h, e.w, e.h);
  ctx.restore();
}
export function drawDying() {
  S.dying.forEach(d => {
    const k = d.t / d.dur;
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    ctx.translate(d.x + d.w / 2, d.y + d.h / 2);
    ctx.rotate(d.rot * d.t * 0.25 * (d.fl ? -1 : 1));
    const s = 1 - k * 0.4;
    ctx.scale(d.fl ? -s : s, s);
    const dm = scaled(d.im, d.w, d.h);
    di(dm, -d.w / 2, -d.h / 2, d.w, d.h);
    if (k < 0.6 && !S.LQ) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k / 0.6) * 0.55;
      di(dm, -d.w / 2, -d.h / 2, d.w, d.h);
    }
    ctx.restore();
  });
}
export function stepDying(dt) {
  for (let i = S.dying.length - 1; i >= 0; i--) {
    const d = S.dying[i];
    d.t += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 0.25 * dt;
    if (d.t >= d.dur) S.dying.splice(i, 1);
  }
  for (let i = S.ghosts.length - 1; i >= 0; i--) {
    S.ghosts[i].t -= dt;
    if (S.ghosts[i].t <= 0) S.ghosts.splice(i, 1);
  }
  eachAll(() => {
    if (S.comboPulse > 0) S.comboPulse -= dt;
    if (S.hurtFlash > 0) S.hurtFlash -= dt;
    S.shownScore =
      S.shownScore < S.score
        ? Math.min(S.score, S.shownScore + Math.max(1, (S.score - S.shownScore) * 0.12 * dt))
        : S.score;
  });
  if (S.state === 'play' && Math.random() < 0.3 * dt && S.parts.length < 350)
    S.parts.push({
      x: rnd(0, W),
      y: S.H + 10,
      vx: rnd(-0.3, 0.3),
      vy: rnd(-1.6, -0.6),
      l: rnd(120, 200),
      m: 200,
      c: Math.random() < 0.5 ? '#ff9a2e' : '#ffd23a',
      s: rnd(2, 4),
      a: 0.55
    });
}
export function drawBalrog() {
  const b = S.balrog,
    t = S.animT,
    sk = skin();
  S.ghosts.forEach(q => {
    if (q.o !== S.curP) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (q.t / 16) * 0.35;
    di(scaled(img[sk.im], q8(b.w), q8(b.h)), q.x, q.y, b.w, b.h);
    ctx.restore();
  });
  if (S.invuln > 0 && Math.floor(S.invuln / 6) % 2) return;
  const bob = Math.sin(t * 0.05) * 5,
    br = 1 + Math.sin(t * 0.05 + 1) * 0.012,
    tilt = Math.max(-0.14, Math.min(0.14, S.bvx * 0.014));
  let ox = 0,
    oy = bob,
    sx = br,
    sy = br;
  if (S.flame) {
    ox -= Math.cos(S.flame.ang) * 7 + rnd(-1.5, 1.5);
    oy -= Math.sin(S.flame.ang) * 7 + rnd(-1.5, 1.5);
  }
  if (S.dashT > 0) {
    sx *= 1.16;
    sy *= 0.88;
  }
  sy *= 1 - Math.min(0.03, Math.hypot(S.bvx, S.bvy) * 0.004);
  ctx.save();
  ctx.translate(b.x + b.w / 2 + ox, b.y + b.h / 2 + oy);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);
  // velikost zaokrouhlená na 8 px: při zmenšování / zvětšování se zmenšená kopie nepřepočítává každý snímek
  const bim = scaled(fimg(img[sk.im], sk.flt), q8(b.w), q8(b.h)),
    LY = !S.LQ && S.whipT > 0 && exLayers(sk),
    // svítící enchanty nasazených křídel / biče (jen vlastní Balrog hráče s účtem)
    aury = S.LQ || NET.on || (S.coop && S.curP) ? [] : auryVybaveni(sk),
    R = { x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h },
    tl = b.w / 430;
  for (const [en, vr, typ] of aury)
    if (!(LY && typ === 'bic')) auraNaBalrogovi(ctx, vr, R, en, false, { bic: typ === 'bic' });
  if (LY) {
    const PO = {
      t: S.animT,
      av: 0,
      ph: 0,
      fb: 0,
      fl2: 0,
      tw: 0,
      hk: 0,
      wph: ((S.WHIP_T - S.whipT) % EXWP) / EXWP,
      flap: 0,
      stepL: 0,
      stepR: 0,
      sx: 1,
      sy: 1,
      ox: 0,
      oy: 0,
      rot: 0,
      by: 0
    };
    di(scaled(LY[0], q8(b.w), q8(b.h)), -b.w / 2, -b.h / 2, b.w, b.h);
    ctx.save();
    ctx.translate(0, b.h * 0.42);
    const WM = exMeshWhip(scaled(LY[1], q8(b.w), q8(b.h)), b.w, b.h, PO, sk);
    for (const [en, vr, typ] of aury) if (typ === 'bic') exZareBic(ctx, en, vr, WM, sk, tl); // záře kolem biče
    WM.draw();
    if (PO.wph < 0.3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * (1 - PO.wph / 0.3);
      WM.draw();
      ctx.restore();
    }
    // plameny enchantu ze švihajícího biče (body přes stejnou síť)
    for (const [en, vr, typ] of aury)
      if (typ === 'bic')
        auraNaBalrogovi(ctx, vr, { x: -b.w / 2, y: -b.h * 0.92, w: b.w, h: b.h }, en, true, {
          pt: WM.ptT,
          sil: () => {},
          bic: true,
          n: 26,
          tl
        });
    ctx.restore();
  } else di(bim, -b.w / 2, -b.h / 2, b.w, b.h);
  for (const [en, vr, typ] of aury)
    if (!(LY && typ === 'bic')) auraNaBalrogovi(ctx, vr, R, en, true, { n: 30, tl, bic: typ === 'bic' });
  ctx.filter = 'none';
  if (S.LQ) {
    ctx.restore();
    return;
  }
  ctx.globalCompositeOperation = 'lighter';
  const gl = (fx, fy, r, col, a) => {
    r *= b.w / 300;
    const x = (fx - 0.5) * b.w,
      y = (fy - 0.5) * b.h,
      gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col.replace('A', a));
    gr.addColorStop(1, col.replace('A', 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.28);
    ctx.fill();
  };
  gl(sk.halo[0], sk.halo[1], 70 + Math.sin(t * 0.21) * 8, sk.c1, 0.32 + Math.sin(t * 0.33) * 0.08);
  const pe = 0.55 + Math.sin(t * 0.12) * 0.25;
  gl(sk.eyes[0][0], sk.eyes[0][1], 13, sk.c2, pe);
  gl(sk.eyes[1][0], sk.eyes[1][1], 13, sk.c2, pe);
  const rd = S.flame ? 1 : S.fireCD <= 0 ? 0.35 + Math.sin(t * 0.15) * 0.15 : 0.12 * (1 - S.fireCD / S.FCD);
  gl(sk.mouth[0], sk.mouth[1], 26 + (S.flame ? 22 : 0), sk.c3, Math.min(1, rd));
  if (S.hurtFlash > 0) {
    ctx.globalAlpha = Math.min(1, S.hurtFlash / 14) * 0.7;
    di(bim, -b.w / 2, -b.h / 2, b.w, b.h);
    ctx.filter = 'none';
  }
  ctx.restore();
}
export function drawBoss() {
  const bob = Math.sin(S.animT * 0.06) * 6,
    cxg = S.g.x + S.g.w / 2,
    cyg = S.g.y + S.g.h / 2 + bob;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = S.g.w * 0.95 + Math.sin(S.animT * 0.1) * 10,
    gr = ctx.createRadialGradient(cxg, cyg, 0, cxg, cyg, r);
  gr.addColorStop(0, 'rgba(140,190,255,.32)');
  gr.addColorStop(1, 'rgba(140,190,255,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(cxg, cyg, r, 0, 6.28);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = S.g.inv > 0 && Math.floor(S.g.inv / 5) % 2 ? 0.35 : 1;
  di(img.gandalf, S.g.x, S.g.y + bob, S.g.w, S.g.h);
  if (S.g.inv > 80) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ((S.g.inv - 80) / 10) * 0.8;
    di(img.gandalf, S.g.x, S.g.y + bob, S.g.w, S.g.h);
  }
  ctx.restore();
  // štít: modrá bublina jako u Durina, při odraženém zásahu zazáří
  if (S.g.sh > 0) {
    const zac = Math.min(1, S.g.sh / 20);
    ctx.save();
    ctx.globalAlpha = zac * (0.28 + 0.12 * Math.sin(S.animT * 0.4) + (S.g.shF > 0 ? 0.3 : 0));
    ctx.fillStyle = '#6cf';
    ctx.beginPath();
    ctx.ellipse(cxg, cyg, S.g.w * 0.62, S.g.h * 0.66, 0, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = zac * 0.9;
    ctx.strokeStyle = '#cde';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
}
export function drawPops() {
  S.pops.forEach(q =>
    popDraw(q.s, q.x, q.y, q.z || 24, q.c, Math.min(1, q.t / 30), q.t, S.animT + q.x * 0.07)
  );
  ctx.globalAlpha = 1;
}
export function drawFx() {
  ctx.globalCompositeOperation = 'lighter';
  S.parts.forEach((p, pi) => {
    if (S.LQ && pi & 1) return;
    if (pvMimo(p.x - p.s, p.x + p.s)) return; // na výšku mimo výřez kamery
    ctx.globalAlpha = Math.max(0, p.l / p.m) * (p.a || 1);
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.s * (p.gr ? 0.1 + 0.9 * (1 - p.l / p.m) : 0.4 + (p.l / p.m) * 0.6), 0, 6.28);
    ctx.fill();
  });
  eachP(() => {
    if (S.flame && S.state === 'play' && S.balrog) {
      const [ox, oy] = flameOrigin();
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(S.flame.ang);
      const gr = ctx.createLinearGradient(0, 0, S.FL, 0);
      const cn = skin().pal.cn;
      gr.addColorStop(0, cn[0]);
      gr.addColorStop(1, cn[1]);
      ctx.globalAlpha = Math.min(1, (S.flame.dur - S.flame.t) / 20, S.flame.t / 6 + 0.3);
      ctx.fillStyle = gr;
      ctx.beginPath();
      const k0 = (12 * S.balrog.w) / 300;
      ctx.moveTo(0, -k0);
      ctx.lineTo(S.FL, -95 * scl() * FWM());
      ctx.lineTo(S.FL, 95 * scl() * FWM());
      ctx.lineTo(0, k0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
export function drawBg() {
  const bs = S.wave === BOSSW && (S.state === 'play' || S.state === 'clear'),
    uvod = ((S.state === 'title' && !S.launched) || S.uvodBezi) && img.menuTop && img.menuTop.naturalWidth,
    im = uvod
      ? img.menuTop
      : S.state === 'title' && img.background && img.background.naturalWidth
        ? img.background
        : bs
          ? img.bgg
          : img.bg1;
  if (!(im && im.naturalWidth)) {
    di(img.background, 0, (S.H - (W * 2) / 3) / 2, W, (W * 2) / 3);
    return;
  }
  const iw = im.naturalWidth,
    ih = im.naturalHeight,
    ar = W / S.H;
  let sw = iw,
    sh = iw / ar;
  if (sh > ih) {
    sh = ih;
    sw = ih * ar;
  }
  // úvodní snímek se ořezává stejně jako video (5 % zprava, viz #vid.uvod v hra.css), ať se při přechodu na video nezvětší
  const oz = uvod && !S.sqUI ? 0.95 : 1; // na výšku (cover) se video neořezává zprava
  // úvod na výšku: výřez posunutý doleva (UVOD_X < 0,5), stejně jako object-position videa v hra.css
  const sx0 = uvod && S.sqUI ? (iw - sw) * 0.46 : (iw - sw) / 2;
  ctx.drawImage(im, sx0, (ih - sh) * (bs ? 0.75 : 0.5), sw * oz, sh, 0, 0, W, S.H);
  if (uvod) {
    S.uvodFx = { m: ctx.getTransform(), a: [sx0, (ih - sh) * 0.5, sw * oz, sh] }; // pro vrstvu kouře nad videem po kliknutí
    drawUvodOhen(sx0, (ih - sh) * 0.5, sw * oz, sh);
  }
  if (bs) {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(0, 0, W, S.H);
  }
}
S.exPend = false;
