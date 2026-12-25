/* Khazad-dûm: kreslení trpaslíků, bosse a celé scény. */
import { kresliTmu, pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { exLayers, exMesh, exMeshWhip, exPose, exZareBic } from './balrog-kresleni.js';
import { exDrawGh } from './boj.js';
import { exTel } from './durin.js';
import { ED, edWorld } from './editor.js';
import { exAs, exName, exPl } from './hraci.js';
import { exHud } from './hud.js';
import { exSc } from './khazad.js';
import { exDrawDep } from './loziska.js';
import { exDraw, EXS } from './mapa.js';
import { exDrawAr, XBC } from './strelci.js';
import { EX, exBF, exBV, EXH0, exK, EXW, IMW } from './svet.js';
import { TWFALL } from './vez.js';
import { exDrawCart } from './voziky.js';
import { NET } from '../sit/sit.js';
import { kresliDropy } from '../ucet/predmety.js';
import { skin } from '../ucet/skiny.js';
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { di, fimg, img, q8, scaled, txt } from '../zaklad/grafika.js';
import { pcol } from '../zaklad/hraci.js';
import { ctx, W } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';
import { drawDwarf, exAxes, exDI, exDrawBm, exDrawBoss, exDrawDy, exDrawPops } from './kresleni-postavy.js';
// 'rgba(c,a)' pro částice: stejný řetězec se jen jednou sestaví (méně práce pro garbage collector na telefonu)
const RGBA = new Map();
function rgbaZ(c, a) {
  const k = c + '|' + a;
  let v = RGBA.get(k);
  if (v === undefined) {
    if (RGBA.size > 4000) RGBA.clear();
    v = 'rgba(' + c + ',' + a + ')';
    RGBA.set(k, v);
  }
  return v;
}
export function drawEx() {
  if (!EX.on) return;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, S.H);
  const bg = img.khaz,
    b3 = img.khaz3;
  ctx.save();
  if (EX.shk > 0) ctx.translate(rnd(-1, 1) * EX.shk * 0.7, rnd(-1, 1) * EX.shk * 0.7);
  ctx.scale(S.EXZ, S.EXZ);
  if (b3 && b3.naturalWidth === 3840) {
    ctx.drawImage(
      b3,
      1084 + (EX.cx * 1672) / EXW,
      609 + (EX.cy * 941) / EXH0,
      (S.VW * 1672) / EXW,
      (S.VH * 941) / EXH0,
      0,
      0,
      S.VW,
      S.VH
    );
  } else if (bg && bg.naturalWidth) {
    const q = bg.naturalWidth / EXW,
      x0 = Math.max(0, EX.cx),
      y0 = Math.max(0, EX.cy),
      x1 = Math.min(EXW, EX.cx + S.VW),
      y1 = Math.min(EXH0, EX.cy + S.VH);
    ctx.drawImage(bg, x0 * q, y0 * q, (x1 - x0) * q, (y1 - y0) * q, x0 - EX.cx, y0 - EX.cy, x1 - x0, y1 - y0);
    const E = 180;
    [
      [0, 0, E, 0, -EX.cx, 0, E, S.VH, EX.cx < 0],
      [EXW, 0, EXW - E, 0, EXW - EX.cx - E, 0, E, S.VH, EX.cx + S.VW > EXW],
      [0, 0, 0, E, 0, -EX.cy, S.VW, E, EX.cy < 0],
      [0, EXH0, 0, EXH0 - E, 0, EXH0 - EX.cy - E, S.VW, E, EX.cy + S.VH > EXH0]
    ].forEach(z => {
      if (!z[8]) return;
      const g = ctx.createLinearGradient(z[0] - EX.cx, z[1] - EX.cy, z[2] - EX.cx, z[3] - EX.cy);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(z[4], z[5], z[6], z[7]);
    });
  }
  if (ED.on) edWorld();
  else if (EX.dbg) {
    const s = EXW / IMW;
    ctx.save();
    ctx.translate(-EX.cx, -EX.cy);
    exDraw(ctx, EXW / IMW, 'rgba(0,255,0,.28)');
    ctx.fillStyle = '#f22';
    EXS.forEach(q => {
      ctx.beginPath();
      ctx.arc(q[0] * s, q[1] * s, 18, 0, 6.2832);
      ctx.fill();
    });
    ctx.restore();
  }
  exTel();
  exDrawDep();
  exDrawCart();
  exDrawGh();
  exDrawAr();
  const L = [];
  EX.dw.forEach(d => L.push({ y: d.y, d }));
  if (EX.bs && EX.bs.hp > 0) L.push({ y: EX.bs.y, B: 1 });
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i);
    if (!p) continue;
    if (!p.out) L.push({ y: p.y, pi: i });
    else if (!p.gone && p.deadT > 0) L.push({ y: p.y, ci: i });
  }
  L.sort((a, b) => a.y - b.y);
  L.forEach(e => {
    if (e.B) exDrawBoss();
    else if (e.d) {
      const d = e.d,
        k = exK(d.y),
        sx = d.x - EX.cx,
        sy = d.y - EX.cy;
      if (sx < -300 || sx > S.VW + 300 || sy < -100 || sy > S.VH + 500) return;
      const h = 340 * k * (d.sh ? 1.08 : 1) * exBF(d.y);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, h * 0.3, h * 0.06, 0, 0, 6.2832);
      ctx.fill();
      const ph = EX.t * 0.25 + d.ph * 10,
        sg = d.f > 0 ? 1 : -1;
      let hop = 0,
        lean = 0,
        stx = 1,
        sty = 1;
      if (d.st === 'mine') {
        const c = ((d.mt || 0) % 30) / 30;
        lean =
          c < 0.55
            ? 0.05 - 0.23 * Math.sin((c / 0.55) * 1.5708)
            : c < 0.7
              ? -0.18
              : c < 0.85
                ? -0.18 + 0.48 * ((c - 0.7) / 0.15)
                : 0.3 - 0.25 * ((c - 0.85) / 0.15);
        sty = c < 0.55 ? 1 + 0.05 * c : 1;
      } else if (d.st === 'alert') {
        hop = -Math.sin((1 - d.al / 24) * 3.1416) * 16 * k;
      } else if (d.st === 'wind') {
        const q = 1 - d.at / 60;
        lean = -0.08 - 0.22 * q + Math.sin(EX.t * 1.2) * 0.02 * q;
        sty = 1 + 0.08 * q;
        hop = -q * 5 * k;
      } else if (d.st === 'strike') {
        lean = 0.38;
        sty = 0.94;
        stx = 1.08;
      } else if (d.st === 'xchg') {
        lean = -0.07;
        sty = 1.03;
        hop = -Math.sin(EX.t * 0.9) * 2 * k;
      } else {
        hop = -Math.abs(Math.sin(ph)) * 5 * k;
        lean = Math.sin(ph) * 0.05;
      }
      ctx.save();
      ctx.translate(sx, sy + hop);
      ctx.rotate(lean * sg);
      ctx.scale(stx, sty);
      const m = exDI(d);
      if (m && m.naturalWidth) {
        const w = (h * m.naturalWidth) / m.naturalHeight;
        if (d.sh || d.xb ? d.f < 0 : d.f > 0) ctx.scale(-1, 1);
        ctx.drawImage(
          scaled(
            d.hit > 0
              ? fimg(m, 'brightness(2.2)')
              : d.st === 'wind' && Math.floor(EX.t / 4) % 2
                ? fimg(m, 'sepia(1) saturate(5) hue-rotate(-35deg) brightness(1.1)')
                : m,
            q8(w * S.EXZ),
            q8(h * S.EXZ)
          ),
          -w / 2,
          -h,
          w,
          h
        );
      } else drawDwarf(h, d.f, EX.t + d.ph * 10, d.hit > 0, true);
      ctx.restore();
      exAxes(d, sx, sy, h, k);
      if (d.st === 'xchg') {
        const p = 1 - Math.max(0, d.xc || 0) / XBC,
          g = ctx.createRadialGradient(sx, sy - h * 0.78, 2, sx, sy - h * 0.78, (30 + 80 * p) * k * 1.6);
        g.addColorStop(0, 'rgba(255,230,200,' + (0.5 + 0.4 * p) + ')');
        g.addColorStop(0.35, 'rgba(255,50,30,' + (0.55 * p + 0.15) + ')');
        g.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy - h * 0.78, (30 + 80 * p) * k * 1.6, 0, 6.2832);
        ctx.fill();
        ctx.restore();
        txt('!', sx, sy - h - 6, Math.max(18, 40 * k), '#ff2a1a', 0, 1);
      } else if (d.st === 'wind') txt('!', sx, sy - h - 6, Math.max(18, 40 * k), '#ff3a2a', 0, 1);
      else if (d.st === 'alert') txt('!', sx, sy - h - 6, Math.max(16, 34 * k), '#ffd23a', 0, 1);
    } else if (e.ci != null)
      exAs(e.ci, () => {
        const k = exK(EX.y),
          sk = skin(),
          h = 600 * k * exBF(EX.y) * exBV(EX.y),
          w = h,
          sx = EX.x - EX.cx,
          sy = EX.y - EX.cy,
          f = Math.max(0, EX.deadT / 300);
        ctx.save();
        ctx.globalAlpha = 0.32 + 0.08 * Math.sin(EX.t * 0.25);
        ctx.translate(sx, sy);
        if (EX.face < 0) ctx.scale(-1, 1);
        di(fimg(img[sk.im], sk.flt), -w / 2, -h * 0.92, w, h);
        ctx.restore();
        ctx.save();
        ctx.lineWidth = 8 / S.EXZ;
        ctx.strokeStyle = f > 0.34 ? '#6cf' : '#f55';
        ctx.beginPath();
        ctx.arc(sx, sy - h * 0.45, w * 0.42, -Math.PI / 2, -Math.PI / 2 + 6.2832 * f);
        ctx.stroke();
        ctx.restore();
        txt((EX.deadT / 60).toFixed(1), sx, sy - h * 0.45 + 12 / S.EXZ, 36 / S.EXZ, '#fff', 'center', 1);
        txt('Postav se na něj a použij oheň = oživit', sx, sy - h * 1.02, 20 / S.EXZ, '#bfe9ff', 'center', 1);
      });
    else
      exAs(e.pi, () => {
        const k = exK(EX.y),
          sk = skin(),
          sc = exSc(),
          h = 600 * k * sc * exBF(EX.y) * exBV(EX.y),
          w = h,
          sx = EX.x - EX.cx,
          sy = EX.y - EX.cy,
          PO = exPose(k),
          bob = PO.by,
          lift =
            (EX.dT > 0 ? Math.sin((EX.dT / 16) * Math.PI) * 100 * k : 0) +
            (EX.fall > 0 ? Math.pow(EX.fall / TWFALL, 1.5) * 1400 * k : 0);
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, w * 0.34, h * 0.07, 0, 0, 6.2832);
        ctx.fill();
        ctx.save();
        if (EX.ghost > 0) ctx.globalAlpha = 0.5 + 0.15 * Math.sin(EX.t * 0.3);
        else if (EX.inv > 0 && Math.floor(EX.t / 4) % 2) ctx.globalAlpha = 0.45;
        ctx.translate(sx, sy - lift + bob);
        if (EX.face < 0) ctx.scale(-1, 1);
        ctx.translate(PO.ox * w, PO.oy * h);
        ctx.rotate(PO.rot);
        ctx.scale(PO.sx, PO.sy);
        const LY = exLayers(sk),
          bim = scaled(LY ? LY[0] : fimg(img[sk.im], sk.flt), q8(w * S.EXZ), q8(h * S.EXZ)),
          MP = exMesh(bim, w, h, PO, sk),
          // svítící enchanty nasazených křídel / biče (jen vlastní Balrog hráče s účtem)
          aury = S.LQ || NET.on || S.coop ? [] : auryVybaveni(sk),
          R = { x: -w / 2, y: -h * 0.92, w, h },
          tl = w / 430;
        // záře za Balrogem (bič se ve vrstvách švihá → jen plameny přes síť)
        for (const [en, vr, typ] of aury)
          if (!(LY && typ === 'bic')) auraNaBalrogovi(ctx, vr, R, en, false, { bic: typ === 'bic' });
        MP.draw();
        let WM = null;
        if (LY) {
          WM = exMeshWhip(scaled(LY[1], q8(w * S.EXZ), q8(h * S.EXZ)), w, h, PO, sk);
          for (const [en, vr, typ] of aury) if (typ === 'bic') exZareBic(ctx, en, vr, WM, sk, tl); // záře kolem biče
          WM.draw();
          // aktivní bič svítí ohněm: sytě oranžový prosvit a žhnutí celé vrstvy biče
          if (EX.wh > 0 && !S.LQ) {
            const pl = 0.5 + 0.2 * Math.sin(EX.t * 0.55);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = pl * 0.8; // jediné přikreslení bez shadowBlur (rozmazání každého trojúhelníku sítě hru zasekávalo)
            WM.draw();
            ctx.restore();
          }
          if (PO.wph >= 0 && PO.wph < 0.3 && !S.LQ) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55 * (1 - PO.wph / 0.3);
            WM.draw();
            ctx.restore();
          }
        }
        for (const [en, vr, typ] of aury) {
          const bic = WM && typ === 'bic';
          auraNaBalrogovi(ctx, vr, R, en, true, {
            pt: bic ? WM.ptT : MP.pt, // body vrstvy i s máváním křídel / švihem biče
            sil: bic ? () => {} : undefined, // nádech křídel celým obrázkem (síť by s průhledností dělala mřížku)
            bic: typ === 'bic',
            n: bic ? 26 : 30,
            tl
          });
        }
        if (sk.halo && sk.eyes && sk.mouth) {
          ctx.globalCompositeOperation = 'lighter';
          const t = EX.t,
            gl = (fx, fy, r, col, a) => {
              r *= w / 300;
              const q = MP.pt(fx, fy),
                x = q[0],
                y = q[1],
                gr = ctx.createRadialGradient(x, y, 0, x, y, r);
              gr.addColorStop(0, col.replace('A', a));
              gr.addColorStop(1, col.replace('A', 0));
              ctx.fillStyle = gr;
              ctx.beginPath();
              ctx.arc(x, y, r, 0, 6.28);
              ctx.fill();
            };
          gl(
            sk.halo[0],
            sk.halo[1],
            (70 + Math.sin(t * 0.21) * 8) * (1 + 0.5 * PO.fb),
            sk.c1,
            0.32 + Math.sin(t * 0.33) * 0.08 + 0.2 * PO.fb
          );
          const pe = 0.55 + Math.sin(t * 0.12) * 0.25;
          gl(sk.eyes[0][0], sk.eyes[0][1], 13, sk.c2, pe);
          gl(sk.eyes[1][0], sk.eyes[1][1], 13, sk.c2, pe);
          const rd =
            EX.fl > 0
              ? 1
              : EX.flC <= 0
                ? 0.35 + Math.sin(t * 0.15) * 0.15
                : 0.12 * (1 - EX.flC / (EX.flT || S.FCD));
          gl(sk.mouth[0], sk.mouth[1], 26 + (EX.fl > 0 ? 22 : 0), sk.c3, Math.min(1, Math.max(0, rd)));
          if (EX.hfl > 0) {
            ctx.globalAlpha = Math.min(1, EX.hfl / 14) * 0.7;
            MP.draw();
          }
        }
        ctx.restore();
        if (EX.np > 1) {
          ctx.save();
          ctx.strokeStyle = pcol(EX.cur);
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(sx, sy, w * 0.38, h * 0.09, 0, 0, 6.2832);
          ctx.stroke();
          ctx.restore();
          txt(exName(EX.cur), sx, sy - lift + bob - h * 0.97, 20 / S.EXZ, pcol(EX.cur), 0, 1);
        }
        EX.rings.forEach(r => {
          if (r.t < 0) return;
          const f = r.t / 22,
            R = 170 * (0.5 + 0.5 * k) * 2.1 * 1.5 * (0.15 + 0.85 * Math.sqrt(f)),
            ry = sy - 100 * k,
            al = (1 - f) * (r.w || 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = al * 0.45;
          ctx.strokeStyle = '#ff7a22';
          ctx.lineWidth = (22 * k + 8) * (1 - f * 0.5);
          ctx.beginPath();
          ctx.ellipse(sx, ry, R, R * 0.5, 0, 0, 6.2832);
          ctx.stroke();
          ctx.globalAlpha = Math.min(1, al * 1.1);
          ctx.strokeStyle = '#ffe69a';
          ctx.lineWidth = (7 * k + 2.5) * (1 - f * 0.6);
          ctx.beginPath();
          ctx.ellipse(sx, ry, R, R * 0.5, 0, 0, 6.2832);
          ctx.stroke();
          ctx.restore();
        });
      });
  });
  exDrawDy();
  exDrawBm();
  kresliDropy('khazad', d => {
    const k = exK(d.y);
    return [d.x - EX.cx, d.y - EX.cy - 50 * k, 170 * k + 30];
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // částice mimo výřez se nekreslí (nebyly by vidět); barvy rgba z mezipaměti – žádné nové řetězce každý snímek
  const vx1 = S.VW,
    vy1 = S.VH;
  EX.pt.forEach((p, pi) => {
    if (S.LQ && pi & 1 && !p.fi) return;
    const a = Math.max(0, p.l / p.m),
      x = p.x - EX.cx,
      y = p.y - EX.cy,
      r = p.s * (p.fi ? 0.75 + 0.25 * a : 0.4 + 0.6 * a);
    if (x < -r || y < -r || x > vx1 + r || y > vy1 + r) return;
    ctx.fillStyle = rgbaZ(p.c, (p.fi ? Math.min(0.85, 0.3 + 0.7 * a) : a * 0.8).toFixed(2));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
  });
  ctx.restore();
  if (pr('tma')) {
    const k = exK(EX.y);
    kresliTmu(ctx, EX.x - EX.cx, EX.y - EX.cy - 250 * k, 1150 * k + 150, -20, -20, S.VW + 20, S.VH + 20);
  }
  ctx.restore();
  exDrawPops();
  exHud();
  ctx.restore();
}
