/* Moria: kreslení scény, nepřátel, Balroga, efektů. */
import { ohnivyText } from '../zaklad/pismo.js';
import { dropZaKolo, kresliDropy } from '../ucet/predmety.js';
import { S } from '../zaklad/stav.js';
import { exLayers, exMeshWhip } from '../khazad/balrog-kresleni.js';
import { EXWP } from '../khazad/khazad.js';
import { EX } from '../khazad/svet.js';
import { coopLines, drawCorpse, drawTag, nearB } from './coop.js';
import { ENDW } from './hra.js';
import { hud } from './hud.js';
import { BOSSW, HINT } from './konfig.js';
import { flameOrigin } from './plamen.js';
import { PROLOG_TEXT, prologText } from './prolog.js';
import { FWM, drawWhip } from './schopnosti.js';
import { NET } from '../sit/sit.js';
import { skin } from '../ucet/skiny.js';
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { di, fimg, img, panel, popDraw, q8, scaled, txt, wrap } from '../zaklad/grafika.js';
import { eachAll, eachP, pcol, scl } from '../zaklad/hraci.js';
import { drawMenu, drawSplash } from '../zaklad/menu.js';
import { drawHelp } from '../zaklad/napoveda.js';
import { SET } from '../zaklad/nastaveni.js';
import { W, ctx, touch, virt } from '../zaklad/platno.js';
import { cx, cy, rnd } from '../zaklad/util.js';
import { drawMenuFade, drawUvodOhen } from '../zaklad/uvod.js';

// ---- kresleni ----
// hořící text: plameny nad písmeny, ohnivý přechod, jiskry (čísla za zabití vždy, combo jen na ×11)
export function fireTxt(s, x, y, z, a, t, al, big) {
  fireTxtX(ctx, s, x, y, z, a, t, al, big);
}
export function fireTxtX(ctx, s, x, y, z, a, t, al, big) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, a);
  ctx.font = 'bold ' + z + 'px Georgia,serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(s).width,
    cx0 = al === 'left' ? x + w / 2 : al === 'right' ? x - w / 2 : x;
  const d0 = s.search(/[0-9]/),
    d1 = s.length - [...s].reverse().join('').search(/[0-9]/);
  const fx0 = d0 < 0 ? cx0 - w / 2 : cx0 - w / 2 + ctx.measureText(s.slice(0, d0)).width,
    fx1 = d0 < 0 ? cx0 + w / 2 : cx0 - w / 2 + ctx.measureText(s.slice(0, d1)).width,
    fw0 = Math.max(1, fx1 - fx0),
    fcx = (fx0 + fx1) / 2;
  ctx.globalCompositeOperation = 'lighter';
  // záře pod textem
  {
    const fl = 0.85 + 0.15 * Math.sin(t * 0.45),
      R = Math.max(fw0 * 0.75, z),
      g0 = ctx.createRadialGradient(fcx, y - z * 0.4, 0, fcx, y - z * 0.4, R);
    g0.addColorStop(0, 'rgba(255,140,30,' + (big ? 0.55 : 0.42) * fl + ')');
    g0.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g0;
    ctx.save();
    ctx.translate(fcx, y - z * 0.4);
    ctx.scale(1, 0.6);
    ctx.translate(-fcx, -(y - z * 0.4));
    ctx.beginPath();
    ctx.arc(fcx, y - z * 0.4, R, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }
  const n = Math.min(big ? 15 : 11, Math.max(2, Math.round(fw0 / (z * 0.26)) + 1)),
    by = y + 6;
  const tongue = (fx, fw, fh, sw, c0, c1, bj) => {
    const by2 = by + bj,
      gr = ctx.createLinearGradient(0, by2, 0, by2 - fh);
    gr.addColorStop(0, c0);
    gr.addColorStop(0.55, c1);
    gr.addColorStop(1, 'rgba(160,10,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(fx - fw / 2, by2);
    ctx.bezierCurveTo(fx - fw * 0.7, by2 - fh * 0.35, fx + sw - fw * 0.25, by2 - fh * 0.7, fx + sw, by2 - fh);
    ctx.bezierCurveTo(fx + sw + fw * 0.25, by2 - fh * 0.7, fx + fw * 0.7, by2 - fh * 0.35, fx + fw / 2, by2);
    ctx.closePath();
    ctx.fill();
  };
  for (let i = 0; i < n; i++) {
    const fx = fx0 + (n > 1 ? i / (n - 1) : 0.5) * fw0,
      ph = t * 0.32 + i * 1.9 + x * 0.013,
      fh =
        z *
        (big ? 1.75 : 1.3) *
        (0.72 + 0.18 * Math.sin(ph) + 0.12 * Math.sin(ph * 2.3 + 1) + 0.05 * Math.sin(ph * 5.1)),
      fw = (fw0 / Math.max(1, n - 1)) * 1.5,
      sw = Math.sin(ph * 1.3) * fw * 0.35;
    const bj = Math.sin(i * 2.17 + 1.3) * 3 + Math.sin(i * 5.3) * 1.5;
    tongue(fx, fw, fh + 6, sw, 'rgba(255,120,20,.95)', 'rgba(230,40,0,.55)', bj);
    tongue(fx, fw * 0.55, fh * 0.58 + 4, sw * 0.6, 'rgba(255,250,200,.95)', 'rgba(255,200,40,.7)', bj - 2);
  }
  for (let j = 0; j < (big ? 10 : 5); j++) {
    const L = z * (big ? 2.2 : 1.7),
      q = (t * (1.6 + j * 0.41) + j * 31) % L,
      ex = fx0 + ((j * 53 + Math.floor((t * (1.6 + j * 0.41) + j * 31) / L) * 37) % Math.max(1, fw0));
    ctx.fillStyle = 'rgba(255,' + (150 + j * 9) + ',50,' + (1 - q / L) + ')';
    ctx.beginPath();
    ctx.arc(ex + Math.sin(t * 0.2 + j) * 6, y - z * 0.6 - q, Math.max(1.8, z * 0.06), 0, 6.2832);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(0, y - z * 0.85, 0, y);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.4, '#ffd23a');
  g.addColorStop(0.75, '#ff7a10');
  g.addColorStop(1, '#d8300a');
  if (big) {
    ctx.shadowColor = '#ff4a00';
    ctx.shadowBlur = z * 0.6 * (0.8 + 0.2 * Math.sin(t * 0.5));
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.5, z * 0.12);
  ctx.strokeStyle = '#2a0500';
  ctx.strokeText(s, cx0, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = g;
  ctx.fillText(s, cx0, y);
  ctx.restore();
}
function drawEnemy(e) {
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
function drawDying() {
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
function drawBalrog() {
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
function drawBoss() {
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
function drawPops() {
  S.pops.forEach(q =>
    popDraw(q.s, q.x, q.y, q.z || 24, q.c, Math.min(1, q.t / 30), q.t, S.animT + q.x * 0.07)
  );
  ctx.globalAlpha = 1;
}
function drawFx() {
  ctx.globalCompositeOperation = 'lighter';
  S.parts.forEach((p, pi) => {
    if (S.LQ && pi & 1) return;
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
function drawBg() {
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
  const oz = uvod ? 0.95 : 1;
  ctx.drawImage(im, (iw - sw) / 2, (ih - sh) * (bs ? 0.75 : 0.5), sw * oz, sh, 0, 0, W, S.H);
  if (uvod) drawUvodOhen((iw - sw) / 2, (ih - sh) * 0.5, sw * oz, sh);
  if (bs) {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(0, 0, W, S.H);
  }
}
S.exPend = false;
export function draw() {
  if (S.exPend && !EX.on) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, S.H);
    return;
  }
  ctx.save();
  if (S.shake > 0 && SET.shk) ctx.translate(rnd(-S.shake, S.shake) * 0.5, rnd(-S.shake, S.shake) * 0.5);
  drawBg();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createRadialGradient(W / 2, S.H + 40, 50, W / 2, S.H + 40, 760);
  lg.addColorStop(0, 'rgba(255,110,30,' + (0.14 + Math.sin(S.animT * 0.03) * 0.05) + ')');
  lg.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, S.H);
  ctx.restore();
  if (!(S.state !== 'title' && S.balrog)) drawFx();
  if (S.state !== 'title' && S.balrog) {
    eachAll(drawCorpse);
    kresliDropy('moria', d => [d.x, d.y, 76]);
    eachP(() => {
      if (!S.balrog) return;
      drawWhip();
      drawBalrog();
      drawTag();
    });
    S.enemies.forEach(drawEnemy);
    drawDying();
    if (S.g) drawBoss();
    S.bolts.forEach(s => {
      if (s.k === 'a') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(Math.atan2(s.vy, s.vx));
        ctx.fillStyle = '#8a5a2b';
        ctx.fillRect(-26, -3, 52, 6);
        ctx.fillStyle = '#e6edf5';
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(-24, -6);
        ctx.lineTo(-24, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(36, 0);
        ctx.lineTo(24, -7);
        ctx.lineTo(24, 7);
        ctx.fill();
        ctx.restore();
        return;
      }
      const gr = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.8);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(0.4, '#8cf');
      gr.addColorStop(1, '#88ccff00');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 1.8, 0, 6.28);
      ctx.fill();
    });
    drawFx();
    drawPops();
    if (S.boomT > 0) {
      ctx.globalAlpha = Math.min(1, S.boomT / 20);
      di(img.boom, S.boom.x, S.boom.y, 180, 180 * (img.boom.naturalHeight / img.boom.naturalWidth || 1));
      ctx.globalAlpha = 1;
    }
    hud();
  }
  if (S.state === 'title' && !S.launched && !S.boardOpen) virt(drawSplash, S.vk);
  else if (S.state === 'title' && !S.helpOpen && !S.boardOpen) virt(drawMenu, S.vk);
  if (S.state === 'title') drawMenuFade();
  // telefon na výšku (čtvercové plátno): nápověda přes celý čtverec s větším písmem, jinak v pásu 16:9
  if (S.state === 'title' && S.helpOpen) S.sqUI ? drawHelp() : virt(drawHelp);
  if (S.state === 'prolog') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, -S.vo, W, S.H + 2 * S.vo);
    ctx.globalAlpha = prologText();
    txt('Durinova zhouba', W / 2, 220, 46, '#ff9a2e', 0, 1);
    wrap(PROLOG_TEXT, W / 2, 340, 900, 56, 36);
    ctx.globalAlpha = 1;
    txt(touch ? 'Ťukni – přeskočit' : 'Mezerník / Esc – přeskočit', W / 2, 670, 22, '#777');
  }
  if (S.state === 'over')
    panel(
      'Konec hry',
      S.coop
        ? coopLines().concat(['Drop: ' + dropZaKolo()])
        : [
            'Dostal ses do vlny ' + S.wave,
            'Skóre: ' + S.score,
            'Rekord: ' + S.best,
            S.tokMsg || (S.acct ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají'),
            'Drop: ' + dropZaKolo()
          ],
      NET.on && !NET.host
        ? 'Novou hru spustí hostitel  ·  Esc = menu'
        : touch
          ? 'Ťukni = znovu'
          : 'Mezerník = znovu  ·  Esc = menu',
      '#e33'
    );
  if (S.state === 'win') {
    ctx.fillStyle = 'rgba(8,4,2,.6)';
    ctx.fillRect(0, 0, W, S.H);
    txt('Vítězství!', W / 2, 200, 72, '#ffd23a', 0, 1);
    if (S.coop) {
      eachAll(() =>
        txt(
          ((S.acct && S.acct.nick) || 'Hráč ' + (S.curP + 1)) +
            ': ' +
            S.score +
            (S.tokMsg ? '  ·  ' + S.tokMsg : ''),
          W / 2,
          262 + S.curP * 42,
          26,
          pcol(S.curP)
        )
      );
      txt('Drop: ' + dropZaKolo(), W / 2, 262 + (S.NP | 0) * 42, 24, '#ffd23a');
    } else {
      txt('Skóre: ' + S.score + '   Rekord: ' + S.best, W / 2, 270, 30);
      txt(S.tokMsg || (S.acct ? 'Tokeny: …' : 'Tokeny: přihlas se, ať se ukládají'), W / 2, 312, 26, '#ffd23a');
      txt('Drop: ' + dropZaKolo(), W / 2, 348, 26, '#ffd23a');
    }
    wrap(
      'Gandalf padl a Durinův most je tvůj. Stín Balroga se šíří dál, ale Středozemě se tak snadno nevzdá.',
      W / 2,
      400,
      820,
      44,
      30
    );
    txt('Získáváš Naryu – Prsten ohně. Nasaď ho v Inventáři, oheň se bude dobíjet rychleji.', W / 2, 560, 26, '#ff9a3a', 0, 1);
    if (S.newSkin)
      txt('★ Odemčen prémiový skin Balroga – zapneš ho v Nastavení ★', W / 2, 600, 26, '#6cf', 0, 1);
    txt(
      NET.on && !NET.host
        ? 'Pokračovat může spustit hostitel'
        : 'Mezerník / Enter / ťuknutí = POKRAČOVAT v nekonečném boji',
      W / 2,
      650,
      28,
      '#ffd23a'
    );
    txt(
      'Skřetů, trollů i skurutů bude čím dál víc – jak dlouho vydržíš?   ·   Menu = konec',
      W / 2,
      690,
      20,
      '#ffd9a0'
    );
  }
  if (S.state === 'play' && S.bannerT > 0) {
    const k = Math.min(1, S.bannerT / 30, (210 - S.bannerT) / 20),
      fl = 0.85 + Math.random() * 0.15,
      tx =
        S.bannerW === BOSSW
          ? 'Vlna ' + BOSSW + ' – Gandalf'
          : S.bannerW === ENDW
            ? 'Nekonečný boj'
            : 'Vlna ' + S.bannerW;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.font = 'bold 96px Georgia,serif';
    ctx.textAlign = 'center';
    const gr = ctx.createLinearGradient(0, 250, 0, 350);
    gr.addColorStop(0, '#fff6b0');
    gr.addColorStop(0.45, '#ffb020');
    gr.addColorStop(1, '#e83a00');
    ctx.shadowColor = '#ff6a00';
    ctx.shadowBlur = 40 * fl;
    ctx.fillStyle = gr;
    ctx.fillText(tx, W / 2, 330);
    ctx.shadowBlur = 14;
    ctx.strokeStyle = 'rgba(120,20,0,.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(tx, W / 2, 330);
    const sub = S.bannerW === BOSSW ? 'Zasáhni ho 8× ohněm nebo bičem. Štít zásahy odráží, dotyk ti ubere život.' : HINT[S.bannerW];
    if (sub) {
      ctx.shadowBlur = 10;
      ctx.font = '28px Georgia,serif';
      ctx.fillStyle = '#ffd9a0';
      ohnivyText(ctx, sub, W / 2, 385, 28);
    }
    ctx.restore();
  }
  if (S.done && S.gainLife && S.doneT < 200) txt('+1 život', W / 2, 450, 40, '#f66', 0, 1);
  if (!document.hasFocus() && S.state !== 'title') {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(0, S.H - 70, W, 40);
    txt('Klikni do hry, aby fungovala klávesnice', W / 2, S.H - 42, 24, '#ffd23a');
  }
  ctx.restore();
}
