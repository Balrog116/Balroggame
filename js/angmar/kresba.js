/* Angmar – kreslení: pozadí jednání, svět (nepřátelé, ledová pole, texty) a HUD. */
import { fimg, img } from '../zaklad/grafika.js';
import { auraEnchant } from '../zaklad/aura.js';
import { ohFill } from '../zaklad/pismo.js';
import { kresliDropy } from '../ucet/predmety.js';
import { G } from '../erebor/souboj.js';
import { A, akt, angStrely, hotovo, ledy, nep, NOVE, OBR, sirkaSvetaPx } from './angmar.js';
import { MER, OHNISTE } from './data.js';

/* ---- kreslení ---- */
export function angPozadi(ctx, w, h, kam, kamY = 0) {
  const a = akt(),
    im = OBR[Math.min(A.akt | 0, 2)];
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, w, h);
  if (!hotovo(im)) return;
  const sw = sirkaSvetaPx(h),
    ih = a.sc * h,
    // malba se posouvá s kamerou 1:1 (po cestičkách se chodí, takže musí sedět přesně)
    x0 = -kam,
    y0 = a.dy * h + kamY;
  // kreslí se jen viditelný výřez malby (cílový obdélník nikdy nepřesáhne obrazovku – šetří paměť a grafiku telefonu)
  const T = ctx.getTransform ? ctx.getTransform() : null,
    lx0 = T && T.a ? -T.e / T.a : -1e9,
    lx1 = T && T.a ? (ctx.canvas.width - T.e) / T.a : 1e9,
    ly0 = T && T.d ? -T.f / T.d : -1e9,
    ly1 = T && T.d ? (ctx.canvas.height - T.f) / T.d : 1e9,
    vx0 = Math.max(x0, lx0),
    vx1 = Math.min(x0 + sw, lx1),
    vy0 = Math.max(y0, ly0),
    vy1 = Math.min(y0 + ih, ly1);
  if (vx1 > vx0 && vy1 > vy0) {
    const iw = im.naturalWidth,
      ihh = im.naturalHeight;
    ctx.drawImage(
      im,
      ((vx0 - x0) / sw) * iw,
      ((vy0 - y0) / ih) * ihh,
      ((vx1 - vx0) / sw) * iw,
      ((vy1 - vy0) / ih) * ihh,
      vx0,
      vy0,
      vx1 - vx0,
      vy1 - vy0
    );
  }
  if (a.sc > 1 && a.dy > -0.2) {
    // nad oříznutým pásem hradby: temné nebe
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, y0 + 0.36 * ih));
    g.addColorStop(0, '#05080d');
    g.addColorStop(1, 'rgba(5,8,13,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, Math.max(1, y0 + 0.36 * ih));
  }
  // mráz: modravý závoj; teplo u ohniště: oranžová záře
  if (A.mraz > 0) {
    ctx.fillStyle = 'rgba(80,150,230,' + (A.mraz / 100) * 0.22 + ')';
    ctx.fillRect(0, 0, w, h);
  }
}
const SK = (e, h) => e.t.vys * h;
export function angSvetKresli(ctx, w, h, dt, t, zem, kam) {
  const a = akt();
  if (A.debug) {
    ctx.save();
    ctx.lineWidth = 3;
    a.pl.forEach((q, i) => {
      const y0 = (q[2] * a.sc) / 100 + a.dy,
        y1 = ((q.length > 3 ? q[3] : q[2]) * a.sc) / 100 + a.dy;
      ctx.strokeStyle = 'hsl(' + ((i * 47) % 360) + ',100%,60%)';
      ctx.beginPath();
      ctx.moveTo((q[0] / 100) * sirkaSvetaPx(h), y0 * h);
      ctx.lineTo((q[1] / 100) * sirkaSvetaPx(h), y1 * h);
      ctx.stroke();
    });
    ctx.restore();
  }
  // záře ohnišť (teplo)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [bxp, byp] of a.braz) {
    const px = (bxp / 100) * sirkaSvetaPx(h),
      py = (byp * a.sc) / 100 + a.dy;
    if (px < kam - 300 || px > kam + w + 300) continue;
    const r = h * 0.32 * OHNISTE * (0.9 + 0.1 * Math.sin(t * 7 + px)),
      g = ctx.createRadialGradient(px, py * h, 0, px, py * h, r);
    g.addColorStop(0, 'rgba(255,150,40,.28)');
    g.addColorStop(1, 'rgba(255,100,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py * h - r, r * 2, r * 2);
    // malý plamen uprostřed ohniště (stejná animace jako oheň enchantu +10)
    const sz = h * 0.06,
      bb = { x: px - sz / 2, y: py * h - sz * 0.8, w: sz, h: sz };
    auraEnchant(ctx, 10, bb, false);
    auraEnchant(ctx, 10, bb, true);
  }
  ctx.restore();
  // ledová pole bosse
  for (const p of ledy) {
    const k = Math.min(1, p.t / p.d),
      y = zem - p.g * h;
    ctx.save();
    ctx.globalAlpha = p.zasah ? Math.max(0, 1 - (p.t - p.d) / 0.6) : 0.25 + 0.35 * k;
    ctx.fillStyle = p.zasah ? '#bfe8ff' : '#5ab4ff';
    ctx.beginPath();
    ctx.ellipse(p.x, y, h * 0.26 * MER, h * 0.05 * MER, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }
  // nepřátelé (zdálky dozadu podle výšky plochy: kdo stojí výš, je menší)
  const seznam = nep.slice().sort((p, q) => p.g - q.g);
  for (const e of seznam) {
    const obr = NOVE[e.typ] || img[e.t.obr],
      zastup = !NOVE[e.typ],
      vh = SK(e, h),
      y = zem - e.g * h;
    if (e.x < kam - 400 || e.x > kam + w + 400) continue;
    ctx.save();
    ctx.translate(e.x, y);
    // stín
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, vh * 0.22, vh * 0.04, 0, 0, 6.2832);
    ctx.fill();
    // varování před útokem: červená výstražná plocha na zemi, v dosahu úderu, a vykřičník nad hlavou
    const varuje = e.hp > 0 && (e.var > 0 || (e.utok >= 0 && !e.zasah));
    if (varuje) {
      const dosahPx = (e.t.dosah * h + (e.typ === 'boss' ? h * 0.1 * MER : 0)) * 1.25,
        p = e.var > 0 ? 1 - e.var / (e.typ === 'boss' ? 0.5 : 0.4) : 1,
        bl = 0.6 + 0.4 * Math.sin(A.t * 38);
      ctx.save();
      ctx.globalAlpha = (0.3 + 0.5 * p) * bl;
      ctx.fillStyle = '#ff1a1a';
      ctx.beginPath();
      ctx.ellipse(e.smer * dosahPx * 0.5, 0, dosahPx * 1.2, Math.max(14, vh * 0.13), 0, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, 0.4 + p);
      ctx.font = 'bold ' + Math.round(Math.max(26, vh * 0.28)) + 'px Georgia,serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff2a1a';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.strokeText('!', 0, -vh * 1.12);
      ctx.fillText('!', 0, -vh * 1.12);
      ctx.restore();
    }
    if (e.tp > 0) ctx.globalAlpha *= Math.abs(e.tp - 0.25) / 0.25; // teleport: zmizí a objeví se
    if (e.kouzlo > 0) {
      // nabíjení kouzla: fialový kruh kolem Čaroděje a vykřičník
      ctx.save();
      const q = 1 - e.kouzlo / 0.7;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + 0.4 * q;
      ctx.fillStyle = '#b040ff';
      ctx.beginPath();
      ctx.arc(0, -vh * 0.55, vh * (0.2 + 0.25 * q), 0, 6.2832);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.font = 'bold ' + Math.round(Math.max(26, vh * 0.28)) + 'px Georgia,serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff2a1a';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.strokeText('!', 0, -vh * 1.12);
      ctx.fillText('!', 0, -vh * 1.12);
      ctx.restore();
    }
    if (e.hp <= 0) ctx.globalAlpha = Math.max(0, 1 - e.smrtT / 0.8);
    if (obr && obr.naturalWidth) {
      const asp = obr.naturalWidth / obr.naturalHeight,
        kv = e.utok >= 0 ? 1 + 0.08 * Math.sin((e.utok / e.t.ruka) * Math.PI) : 1,
        bob = Math.abs(Math.sin(e.ph * (e.typ === 'skret' ? 9 : 4))) * vh * 0.02;
      ctx.translate(0, -bob);
      ctx.scale(zastup ? (e.smer < 0 ? 1 : -1) : e.smer < 0 ? 1 : -1, 1); // sprity jsou otočené doleva
      if (e.t.pruhl) ctx.globalAlpha *= e.t.pruhl;
      // barva typu, led a záblesk zásahu: sprite s filtrem spočítaný jednou (fimg), ne ctx.filter každý snímek
      let f = zastup && e.t.filtr ? e.t.filtr : e.led > 0 ? 'hue-rotate(160deg) saturate(1.3) brightness(1.1)' : '';
      if (e.hit > 0) f = (f ? f + ' ' : '') + 'brightness(1.8)';
      else if (varuje && Math.sin(A.t * 38) > 0) f = (f ? f + ' ' : '') + 'sepia(1) saturate(8) hue-rotate(-35deg) brightness(1.1)'; // zrudne
      if (e.stun > 0) ctx.rotate(0.06 * Math.sin(e.ph * 30));
      ctx.drawImage(fimg(obr, f), (-vh * asp * kv) / 2, -vh * kv, vh * asp * kv, vh * kv);
    } else {
      ctx.fillStyle = e.typ === 'boss' ? '#6a2aa0' : e.typ === 'troll' ? '#5a6a7a' : '#4a7a3a';
      ctx.fillRect(-vh * 0.2, -vh, vh * 0.4, vh);
    }
    ctx.restore();
    if (e.hp > 0 && e.typ !== 'skret' && e.typ !== 'boss') {
      ctx.fillStyle = '#000a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60, 6);
      ctx.fillStyle = e.led > 0 ? '#9fdcff' : '#e0401a';
      ctx.fillRect(e.x - 30, y - vh - 14, 60 * Math.max(0, e.hp / e.hpMax), 6);
    }
  }
  // kouzelné střely bosse: fialová koule s rudým jádrem a stopou
  for (const p of angStrely()) {
    if (p.t >= 99) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = p.r * (1 + 0.15 * Math.sin(p.t * 30));
    for (let i = 4; i >= 1; i--) {
      ctx.globalAlpha = 0.14 * (5 - i);
      ctx.fillStyle = '#a030ff';
      ctx.beginPath();
      ctx.arc(p.x - p.vx * 0.012 * i, p.y - p.vy * 0.012 * i, r * (1.2 - 0.12 * i), 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.5, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }
  kresliDropy('angmar', d => [Math.max(170, Math.min(sirkaSvetaPx(h) - 170, d.x)), d.y, 76], ctx);
}
// text se vejde do šířky (zmenší písmo)
function vejdi(ctx, t, x, y, px, maxW, bold = '') {
  ctx.font = bold + px + 'px Georgia,serif';
  const sirka = ctx.measureText(t).width;
  if (sirka > maxW) ctx.font = bold + Math.max(9, Math.floor((px * maxW) / sirka)) + 'px Georgia,serif';
  ohFill(ctx, t, x, y);
}
export function angHud(ctx, w, h) {
  ctx.save();
  ctx.textAlign = 'center';
  // jednání, vlna a skóre
  const ra = akt();
  ctx.fillStyle = '#bfe8ff';
  if (!G.konec) {
    const st = A.nekonecno
      ? 'Nekonečno · vlna ' + (A.nekVlna + 1)
      : A.stav === 'boss' || A.stav === 'konecBoss'
        ? 'Čaroděj z Angmaru'
        : ra.n + ' · vlna ' + Math.min(A.vlna + 1, ra.vlny.length) + '/' + ra.vlny.length;
    vejdi(ctx, st, w / 2, h < 520 ? 58 : 78, 15, w * 0.9);
  }
  // hlášení uprostřed
  if (A.hlasT > 0 && A.hlas) {
    ctx.globalAlpha = Math.min(1, A.hlasT);
    ctx.fillStyle = '#cfeaff';
    vejdi(ctx, A.hlas, w / 2, h * 0.4, Math.round(Math.min(46, w * 0.05)), w * 0.9, 'bold ');
    ctx.globalAlpha = 1;
  }
  // šipka k bráně
  if (A.stav === 'brana') {
    ctx.font = 'bold 40px Georgia,serif';
    ctx.fillStyle = '#ffd23a';
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 200);
    ohFill(ctx, '→', w - 60, h * 0.4);
    ctx.globalAlpha = 1;
  }
  // boss: pruh životů dole nahoře
  if (A.boss && A.boss.hp > 0) {
    const bw = Math.min(520, w * 0.5),
      x = w / 2 - bw / 2,
      y = 92;
    ctx.fillStyle = '#000a';
    ctx.fillRect(x - 2, y - 2, bw + 4, 14);
    ctx.fillStyle = '#8a2be2';
    ctx.fillRect(x, y, bw * (A.boss.hp / A.boss.hpMax), 10);
  }
  // upozornění: rozpracováno
  if (A.wipT > 0 && !G.konec) {
    ctx.globalAlpha = Math.min(1, A.wipT);
    ctx.fillStyle = '#ffd9a0';
    vejdi(
      ctx,
      'Angmar ještě není hotový – je v procesu (grafika a nepřátelé se doplňují).',
      w / 2,
      h - 60,
      14,
      w * 0.8
    );
    ctx.globalAlpha = 1;
  }
  // chladná mlha okrajů podle mrazu + info o teple
  if (A.mraz > 60) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, 'rgba(120,190,255,0)');
    g.addColorStop(1, 'rgba(120,190,255,' + ((A.mraz - 60) / 40) * 0.35 + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (A.teplo && !G.konec) {
    ctx.fillStyle = '#ffb060';
    vejdi(ctx, '🔥 U ohniště se zahřeješ', w / 2, h < 520 ? 74 : 100, 13, w * 0.8);
  }
  if (A.fade > 0) {
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, A.fade) + ')';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

// náhled během načítání Balroga: celá malba prvního jednání (stejný pohled jako začátek úvodního přiblížení)
export function angNahled(ctx, w, h) {
  const im = OBR[0];
  if (!hotovo(im)) return;
  const ih = (w * im.naturalHeight) / im.naturalWidth;
  ctx.drawImage(im, 0, (h - ih) / 2, w, ih);
}
