/* Hlubiny – kreslení: vrstvy pozadí s parallaxou (u1–u3), podlaha s lávou, plošiny, brány, truhly, balvany,
   zával, nepřátelé, lávový červ, popředí (u5) a HUD (hlášky, nabídka truhly). */
import { fimg, img } from '../zaklad/grafika.js';
import { ohFill } from '../zaklad/pismo.js';
import { kresliDropy } from '../ucet/predmety.js';
import { G } from '../erebor/souboj.js';
import { BALVAN, USEKY } from './data.js';
import { H, OBR, TRAT, hotovo, kaluze, nep, sirkaPx } from './hlubiny.js';
import { cervKresli } from './cerv.js';

// vodorovně opakovaná vrstva (každá druhá dlaždice zrcadlově, ať navazuje), x0 = posun v px
function pas(ctx, im, x0, y, tw, th, od, doX) {
  if (!hotovo(im)) return;
  const i0 = Math.floor((od - x0) / tw),
    i1 = Math.floor((doX - x0) / tw);
  for (let i = i0; i <= i1; i++) {
    const x = x0 + i * tw;
    if (i & 1) {
      ctx.save();
      ctx.translate(x + tw, y);
      ctx.scale(-1, 1);
      ctx.drawImage(im, 0, 0, tw, th);
      ctx.restore();
    } else ctx.drawImage(im, x, y, tw, th);
  }
}
export function hlPozadi(ctx, w, h, kam) {
  ctx.fillStyle = '#0b0605';
  ctx.fillRect(0, 0, w, h);
  pas(ctx, OBR.u1_hlubina, -kam * 0.2, 0, h * 3, h, 0, w);
  pas(ctx, OBR.u2_skaly, -kam * 0.45, h * 0.02, h * 3, h, 0, w);
  pas(ctx, OBR.u3_jeskyne, -kam * 0.7, 0, h * 3, h, 0, w);
}
const PODLAHA_TOP = 0.553, // čára chůze ve vrstvě podlahy (podíl výšky obrázku)
  RIMSA_TOP = 0.3,
  MOST_TOP = 0.38,
  LAVA_TOP = 0.75;
export function hlSvetKresli(ctx, w, h, dt, t, zem, kam) {
  const od = kam - h,
    doX = kam + w + h;
  // podlaha – mimo lávová jezírka
  const th = h * 0.5;
  ctx.save();
  ctx.beginPath();
  let x = od;
  const lavy = TRAT.lava.filter(l => l.x1 * h > od && l.x0 * h < doX).sort((a, b) => a.x0 - b.x0);
  for (const l of lavy) {
    const a = l.x0 * h + h * 0.06;
    if (a > x) ctx.rect(x, 0, a - x, h * 2);
    x = Math.max(x, l.x1 * h - h * 0.06);
  }
  if (doX > x) ctx.rect(x, 0, doX - x, h * 2);
  ctx.clip();
  pas(ctx, OBR.u4_podlaha, 0, zem - PODLAHA_TOP * th, th * 3, th, od, doX);
  ctx.restore();
  // láva
  for (const l of lavy) {
    const x0 = l.x0 * h,
      x1 = l.x1 * h,
      lt = h * 0.3;
    const g = ctx.createLinearGradient(0, zem, 0, h);
    g.addColorStop(0, '#ff6a10');
    g.addColorStop(0.25, '#a02a04');
    g.addColorStop(1, '#2a0602');
    ctx.fillStyle = g;
    ctx.fillRect(x0, zem + h * 0.02, x1 - x0, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, x1 - x0, h * 2);
    ctx.clip();
    pas(ctx, OBR.p_lava, x0 - ((t * h * 0.05) % (lt * 3)), zem + h * 0.03 - LAVA_TOP * lt, lt * 3, lt, x0, x1);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gz = ctx.createLinearGradient(0, zem - h * 0.25, 0, zem + h * 0.05);
    gz.addColorStop(0, 'rgba(255,90,10,0)');
    gz.addColorStop(1, 'rgba(255,110,20,' + (0.22 + 0.06 * Math.sin(t * 3 + x0)) + ')');
    ctx.fillStyle = gz;
    ctx.fillRect(x0, zem - h * 0.25, x1 - x0, h * 0.3);
    ctx.restore();
  }
  // lávové kaluže (po koulích červa)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const k of kaluze) {
    const a = Math.min(1, (k.d - k.t) / 0.6);
    const g = ctx.createRadialGradient(k.x, zem, 0, k.x, zem, h * 0.13);
    g.addColorStop(0, 'rgba(255,170,50,' + 0.8 * a + ')');
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(k.x - h * 0.13, zem - h * 0.05, h * 0.26, h * 0.1);
  }
  ctx.restore();
  // plošiny (římsy a mosty)
  for (const p of TRAT.plos) {
    const x0 = p.x0 * h,
      pw = (p.x1 - p.x0) * h;
    if (x0 > doX || x0 + pw < od) continue;
    const im = p.typ === 'most' ? OBR.p_most : OBR.p_rimsa,
      ph = pw / 3,
      top = p.typ === 'most' ? MOST_TOP : RIMSA_TOP;
    if (hotovo(im)) ctx.drawImage(im, x0 - pw * 0.03, zem - p.alt * h - top * ph, pw * 1.06, ph);
    else {
      ctx.fillStyle = '#3a2418';
      ctx.fillRect(x0, zem - p.alt * h, pw, h * 0.05);
    }
  }
  // truhly
  for (const tr of TRAT.truhly) {
    const tx = tr.x * h;
    if (tx < od || tx > doX) continue;
    const a = tr.t < 0 ? 1 : Math.max(0, 1 - tr.t / 1.2);
    if (a <= 0) continue;
    const th2 = h * 0.28,
      tw = (th2 * 1536) / 1024;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(tx, zem - th2 * 0.5, 0, tx, zem - th2 * 0.5, th2 * (1.2 + 0.1 * Math.sin(t * 4)));
    g.addColorStop(0, 'rgba(255,200,80,.35)');
    g.addColorStop(1, 'rgba(255,140,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - th2 * 1.5, zem - th2 * 2, th2 * 3, th2 * 2.4);
    ctx.globalCompositeOperation = 'source-over';
    if (hotovo(OBR.p_truhla)) ctx.drawImage(OBR.p_truhla, tx - tw / 2, zem - th2 + h * 0.02 - (tr.t > 0 ? tr.t * h * 0.15 : 0), tw, th2);
    ctx.restore();
  }
  // brány (mříže): po rozbití se zvednou a zmizí
  for (const g of TRAT.mrize) {
    const gx = g.x * h;
    if (gx < od - h || gx > doX + h || (g.hp <= 0 && g.t > 1)) continue;
    const gh = h * 0.8,
      gw = gh * 1.5;
    ctx.save();
    if (g.hp <= 0) {
      ctx.globalAlpha = Math.max(0, 1 - g.t);
      ctx.translate(0, -g.t * h * 0.4);
    }
    // záblesk zásahu: obrázek s filtrem spočítaný jednou (ctx.filter každý snímek je na telefonu drahý)
    if (hotovo(OBR.p_mriz))
      ctx.drawImage(g.hit > 0 ? fimg(OBR.p_mriz, 'brightness(1.7)') : OBR.p_mriz, gx - gw / 2, zem - gh + h * 0.03, gw, gh);
    else {
      ctx.fillStyle = '#3a3a40';
      ctx.fillRect(gx - h * 0.05, zem - gh, h * 0.1, gh);
    }
    ctx.restore();
    if (g.hp > 0 && g.hp < g.hpMax) {
      ctx.fillStyle = '#000a';
      ctx.fillRect(gx - 50, zem - gh - 14, 100, 8);
      ctx.fillStyle = '#ffb040';
      ctx.fillRect(gx - 50, zem - gh - 14, (100 * g.hp) / g.hpMax, 8);
    }
  }
  if (H.stav !== 'intro' && TRAT.mrize.some(g => g.hp > 0 && Math.abs(g.x * h - H.bx) < h * 0.5))
    nadpis(ctx, 'Rozbij bránu! (bič, oheň)', H.bx, h * 0.24, h);
  // balvany
  for (const b of TRAT.balv) {
    if (b.stav !== 'vali') continue;
    const r = BALVAN.r * h,
      im0 = OBR.p_balvan,
      im = b.hit > 0 && hotovo(im0) ? fimg(im0, 'brightness(1.7)') : im0;
    ctx.save();
    ctx.translate(b.px, zem - r + h * 0.01);
    ctx.rotate(b.rot);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 6.2832);
    ctx.clip();
    if (hotovo(im)) {
      const s = r / (0.42 * im.naturalWidth);
      ctx.drawImage(im, -0.5 * im.naturalWidth * s, -0.45 * im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s);
    } else {
      ctx.fillStyle = '#4a3020';
      ctx.fill();
    }
    ctx.restore();
  }
  cervKresli(ctx, h, zem, t);
  // nepřátelé
  for (const e of nep.slice().sort((p, q) => p.g - q.g)) {
    if (e.x < od - 300 || e.x > doX + 300) continue;
    const obr = img[e.t.obr],
      vh = e.t.vys * h,
      y = zem - e.g * h;
    ctx.save();
    ctx.translate(e.x, y);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, vh * 0.22, vh * 0.04, 0, 0, 6.2832);
    ctx.fill();
    if (e.hp <= 0) ctx.globalAlpha = Math.max(0, 1 - e.smrtT / 0.8);
    if (obr && obr.naturalWidth) {
      const asp = obr.naturalWidth / obr.naturalHeight,
        kv = e.utok >= 0 ? 1 + 0.08 * Math.sin((e.utok / e.t.ruka) * Math.PI) : 1,
        bob = Math.abs(Math.sin(e.ph * (e.typ === 'skret' ? 10 : 4))) * vh * 0.02;
      ctx.translate(0, -bob);
      ctx.scale(e.smer < 0 ? 1 : -1, 1);
      // barva typu a záblesk zásahu: sprite s filtrem spočítaný jednou (fimg), ne ctx.filter každý snímek
      const f = e.hit > 0 ? (e.t.filtr ? e.t.filtr + ' ' : '') + 'brightness(1.8)' : e.t.filtr;
      if (e.stun > 0) ctx.rotate(0.06 * Math.sin(e.ph * 30));
      ctx.drawImage(fimg(obr, f), (-vh * asp * kv) / 2, -vh * kv, vh * asp * kv, vh * kv);
    } else {
      ctx.fillStyle = e.typ === 'troll' ? '#6a4a3a' : '#7a4a2a';
      ctx.fillRect(-vh * 0.2, -vh, vh * 0.4, vh);
    }
    ctx.restore();
    if (e.hp > 0 && e.typ !== 'skret') {
      ctx.fillStyle = '#000a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60, 6);
      ctx.fillStyle = '#e0401a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60 * Math.max(0, e.hp / e.hpMax), 6);
    }
  }
  // zával: padající kamení a tma zleva
  const zx = H.zaval * h;
  if (zx > od - h) {
    const g = ctx.createLinearGradient(zx - h * 0.9, 0, zx + h * 0.15, 0);
    g.addColorStop(0, 'rgba(8,4,3,1)');
    g.addColorStop(0.75, 'rgba(20,10,6,.85)');
    g.addColorStop(1, 'rgba(20,10,6,0)');
    ctx.fillStyle = g;
    ctx.fillRect(zx - h * 0.9, 0, h * 1.05, h);
    ctx.fillStyle = '#080403';
    ctx.fillRect(od, 0, Math.max(0, zx - h * 0.9 - od), h);
    for (let i = 0; i < 14; i++) {
      const sx = zx - h * 0.05 - ((i * 0.137) % 1) * h * 0.6,
        r = h * (0.015 + ((i * 0.61) % 1) * 0.03),
        sy = ((t * h * (0.9 + (i % 3) * 0.3) + i * h * 0.29) % (zem + h * 0.1)) - h * 0.05;
      ctx.fillStyle = i % 4 ? '#2a1a12' : '#5a2a10';
      ctx.beginPath();
      ctx.moveTo(sx - r, sy);
      ctx.lineTo(sx, sy - r * 0.9);
      ctx.lineTo(sx + r * 0.9, sy + r * 0.2);
      ctx.lineTo(sx + r * 0.1, sy + r);
      ctx.closePath();
      ctx.fill();
    }
  }
  kresliDropy('hlubiny', d => [Math.max(170, Math.min(sirkaPx(h) - 170, d.x)), d.y, 76], ctx);
}
function nadpis(ctx, s, x, y, h) {
  ctx.save();
  ctx.font = 'bold ' + Math.round(h * 0.03) + 'px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23a';
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(Date.now() / 180);
  ohFill(ctx, s, x, y);
  ctx.restore();
}
// popředí přes Balroga (siluety skal): horní polovina (krápníky) na místě, spodní (stalagmity) posunutá
// dolů, ať nezakrývá podlahu, lávu a nohy
export function hlPopredi(ctx, w, h, kam) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.rect(0, 0, w, h * 0.5);
  ctx.clip();
  pas(ctx, OBR.u5_popredi, -kam * 1.3, -h * 0.04, h * 3, h, 0, w);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.rect(0, h * 0.5, w, h * 0.5);
  ctx.clip();
  pas(ctx, OBR.u5_popredi, -kam * 1.3, h * 0.13, h * 3, h, 0, w);
  ctx.restore();
}
function vejdi(ctx, t, x, y, px, maxW, bold = '') {
  ctx.font = bold + px + 'px Georgia,serif';
  const sirka = ctx.measureText(t).width;
  if (sirka > maxW) ctx.font = bold + Math.max(9, Math.floor((px * maxW) / sirka)) + 'px Georgia,serif';
  ohFill(ctx, t, x, y);
}
export function hlHud(ctx, w, h) {
  ctx.save();
  ctx.textAlign = 'center';
  // zával blízko: rudý okraj vlevo
  const blizko = H.bx - H.zaval * H.hh;
  if (!G.konec && blizko < h * 0.9) {
    const a = Math.max(0, 1 - blizko / (h * 0.9)) * 0.5;
    const g = ctx.createLinearGradient(0, 0, w * 0.3, 0);
    g.addColorStop(0, 'rgba(255,40,10,' + a + ')');
    g.addColorStop(1, 'rgba(255,40,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w * 0.3, h);
  }
  if (!G.konec) {
    ctx.fillStyle = '#ffd9a0';
    const st = USEKY[Math.min(H.usek, USEKY.length - 1)].n + ' · zabito ' + H.kills;
    vejdi(ctx, st, w / 2, h < 520 ? 58 : 78, 15, w * 0.9);
  }
  if (H.hlasT > 0 && H.hlas) {
    ctx.globalAlpha = Math.min(1, H.hlasT);
    ctx.fillStyle = '#ffcf80';
    vejdi(ctx, H.hlas, w / 2, h * 0.36, Math.round(Math.min(46, w * 0.05)), w * 0.9, 'bold ');
    ctx.globalAlpha = 1;
  }
  if (H.volba) kresliVolbu(ctx, w, h);
  else H.karty = null;
  ctx.restore();
}
// nabídka truhly: 3 karty (klávesy 1–3, kliknutí / ťuknutí)
function kresliVolbu(ctx, w, h) {
  const a = Math.min(1, H.volbaT * 3);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffd23a';
  vejdi(ctx, 'Truhla trpaslíků – vyber vylepšení', w / 2, h * 0.22, Math.round(Math.min(40, w * 0.045)), w * 0.9, 'bold ');
  const n = H.volba.length,
    kw = Math.min(260, (w * 0.86) / n - 14),
    kh = Math.min(h * 0.42, kw * 1.25),
    x0 = w / 2 - (n * kw + (n - 1) * 14) / 2,
    y0 = h * 0.3;
  H.karty = [];
  H.volba.forEach((v, i) => {
    const x = x0 + i * (kw + 14);
    H.karty.push([x, y0, kw, kh]);
    ctx.fillStyle = 'rgba(40,18,8,.92)';
    ctx.strokeStyle = '#d88a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y0, kw, kh, 14) : ctx.rect(x, y0, kw, kh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    vejdi(ctx, v.ikona, x + kw / 2, y0 + kh * 0.3, Math.round(kh * 0.18), kw * 0.8);
    ctx.fillStyle = '#ffd23a';
    vejdi(ctx, v.n, x + kw / 2, y0 + kh * 0.55, Math.round(Math.min(24, kw * 0.1)), kw * 0.9, 'bold ');
    ctx.fillStyle = '#ffd9a0';
    vejdi(ctx, v.p, x + kw / 2, y0 + kh * 0.7, Math.round(Math.min(16, kw * 0.07)), kw * 0.92);
    ctx.fillStyle = '#c8a070';
    vejdi(ctx, '[' + (i + 1) + ']', x + kw / 2, y0 + kh * 0.9, 16, kw * 0.9);
  });
  ctx.globalAlpha = 1;
}
