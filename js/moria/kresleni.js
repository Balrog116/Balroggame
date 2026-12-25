/* Moria: kreslení scény, nepřátel, Balroga, efektů. */
import { kresliTmu, pr } from '../ukoly/pravidla.js';
import { ohnivyText } from '../zaklad/pismo.js';
import { dropZaKolo, kresliDropy } from '../ucet/predmety.js';
import { S } from '../zaklad/stav.js';
import { EX } from '../khazad/svet.js';
import { coopLines, drawCorpse, drawTag } from './coop.js';
import { ENDW } from './prubeh.js';
import { hud, hudVr } from './hud.js';
import { BOSSW, HINT } from './konfig.js';
import { PROLOG_TEXT, prologText } from './prolog.js';
import { drawWhip } from './schopnosti.js';
import { NET } from '../sit/sit.js';
import { di, img, panel, txt, wrap } from '../zaklad/grafika.js';
import { eachAll, eachP, pcol } from '../zaklad/hraci.js';
import { drawMenu, drawSplash } from '../zaklad/menu.js';
import { drawHelp } from '../zaklad/napoveda.js';
import { SET } from '../zaklad/nastaveni.js';
import { W, ctx, touch, virt } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';
import { PV, pvMimo } from '../zaklad/pv.js';
import { vrBg, vrHud, vrZapnuto } from '../zaklad/vr.js';
import { drawMenuFade } from '../zaklad/uvod.js';
import { drawBalrog, drawBg, drawBoss, drawDying, drawEnemy, drawFx, drawPops } from './kresleni-postavy.js';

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
// kamera hry na výšku: plynule za Balrogem doleva a doprava
function pvKamera() {
  const vw = W / PV.k,
    b = S.balrog,
    t = b ? Math.max(0, Math.min(W - vw, b.x + b.w / 2 - vw / 2)) : PV.cam;
  PV.cam = Math.abs(t - PV.cam) > vw ? t : PV.cam + (t - PV.cam) * 0.22;
}
let ZS = null;
function zareSpodek() {
  // oranžová záře zespodu přes celé plátno (v polovičním rozlišení – je to hladký přechod)
  if (ZS && ZS.H === S.H) return ZS.c;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W / 2);
  c.height = Math.ceil(S.H / 2);
  const g = c.getContext('2d');
  g.scale(0.5, 0.5);
  const lg = g.createRadialGradient(W / 2, S.H + 40, 50, W / 2, S.H + 40, 760);
  lg.addColorStop(0, 'rgba(255,110,30,1)');
  lg.addColorStop(1, 'rgba(255,110,30,0)');
  g.fillStyle = lg;
  g.fillRect(0, 0, W, S.H);
  ZS = { c, H: S.H };
  return c;
}
export function draw() {
  if (S.exPend && !EX.on) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, S.H);
    return;
  }
  ctx.save();
  if (S.shake > 0 && SET.shk) ctx.translate(rnd(-S.shake, S.shake) * 0.5, rnd(-S.shake, S.shake) * 0.5);
  // telefon na výšku: okno 3:4 ukazuje 600 jednotek šířky světa, kamera sleduje Balroga (hra je jinak beze změny)
  let kam = PV.on && !EX.on && S.state !== 'title';
  if (kam) {
    pvKamera();
    ctx.save();
    ctx.scale(PV.k, PV.k);
    ctx.translate(-PV.cam, 0);
    PV.kamOn = true; // kreslení může vynechat, co je mimo výřez (pvMimo)
  }
  drawBg();
  vrBg();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // pulz jen průhledností předkreslené záře (dřív nový radiální přechod přes celé plátno každý snímek)
  ctx.globalAlpha = 0.14 + Math.sin(S.animT * 0.03) * 0.05;
  ctx.drawImage(zareSpodek(), 0, 0, W, S.H);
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
    // na výšku je vidět jen ~42 % šířky světa: nepřátele mimo výřez nekreslit (skurut s varováním ano – kreslí čáru k Balrogovi)
    S.enemies.forEach(e => {
      if (!(e.sk && e.sT < 700) && pvMimo(e.x - e.w, e.x + 2 * e.w)) return;
      drawEnemy(e);
    });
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
    if (pr('tma') && S.balrog)
      kresliTmu(ctx, S.balrog.x + S.balrog.w / 2, S.balrog.y + S.balrog.h / 2, 370, -20, -20, W + 20, S.H + 20);
    if (kam) {
      ctx.restore();
      kam = false;
      PV.kamOn = false;
    }
    if (vrZapnuto() && !S.coop && !PV.on) vrHud(hudVr);
    else hud();
  }
  if (kam) ctx.restore();
  PV.kamOn = false;
  // telefon na výšku: nabídky a hlášky (ne svět) se kreslí do středu okna, jako 16:9 pás
  const pvUI = PV.on && !EX.on,
    pvOff = (PV.mapH - 800) / 2;
  if (pvUI) {
    ctx.save();
    ctx.translate(0, pvOff);
    S.vo = pvOff;
    if (S.state === 'over' || S.state === 'win' || S.state === 'prolog') {
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(0, -pvOff, W, PV.mapH);
    }
  }
  if (S.state === 'title' && !S.launched && !S.boardOpen) virt(drawSplash, S.vk);
  else if (S.uvodBezi && (S.state === 'title' || S.state === 'video')) {
    // úvodní video se rozjíždí: pod ním žádné menu ani ztmavení navíc (jen stejný závoj jako na úvodní obrazovce), ať je přechod plynulý
    ctx.fillStyle = 'rgba(8,4,2,.25)';
    ctx.fillRect(0, 0, W, S.CH || S.H);
  } else if (S.state === 'title' && !S.helpOpen && !S.boardOpen) virt(drawMenu, S.vk);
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
  if (pvUI) {
    S.vo = 0;
    ctx.restore();
  }
  ctx.restore();
}
