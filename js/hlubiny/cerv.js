/* Hlubiny – lávový červ (boss na konci Útěku): pod zemí se přesune k Balrogovi, praskliny v zemi varují, vynoří se
   (zraní, kdo stojí nad ním), venku kouše a plive lávové koule (dopadem vznikají kaluže), pak se zase zanoří.
   Zranitelný je jen nad zemí. Pod 50 % životů je rychlejší a plive tři koule. Data: CERV v data.js. */
import { fimg } from '../zaklad/grafika.js';
import { G } from '../erebor/souboj.js';
import { zkusDrop } from '../ucet/predmety.js';
import { CERV } from './data.js';
import {
  H,
  OBR,
  TRAT,
  hlas,
  hlVyhra,
  hotovo,
  koule,
  nep,
  nepFiltrKoule,
  nepPridejKaluz,
  nepPridejKouli,
  sirkaPx,
  text,
  vyvolej,
  zranB,
  zv
} from './hlubiny.js';

let C = null;
export function cervReset() {
  C = null;
}
export function cervStart(h, w, kam) {
  C = { x: kam + w * 0.8, stav: 'pod', t: 1.8, hp: CERV.hp, hpMax: CERV.hp, k: 0, smer: -1, utokT: 1.2, kous: -1, hit: 0, smrtT: 0 };
  H.boss = C;
  hlas('Země se chvěje… Lávový červ!', 3.5);
  zv('angBoss');
}
const venku = () => C && (C.stav === 'vynor' || C.stav === 'venku' || C.stav === 'zanor');
const faze2 = () => C.hp < C.hpMax * 0.5;
// bod hlavy (pro bič, lano, oheň); null, když je pod zemí
export function cervBod() {
  if (!venku() || C.hp <= 0) return null;
  const h = H.hh;
  return [C.x + C.smer * h * 0.12, H.zemY - CERV.vys * h * C.k * 0.75];
}
export function cervZasah(n, x, y) {
  if (!venku() || C.hp <= 0) return;
  C.hp -= n;
  C.hit = 0.15;
  text(x, y, '−' + Math.round(n), '#ffb060');
  if (C.hp <= 0) {
    C.hp = 0;
    C.stav = 'smrt';
    C.t = 0;
    hlas('Lávový červ padl!', 4);
    zv('troll');
    for (let i = 0; i < 4; i++) zkusDrop('hlubiny', C.x + (i - 1.5) * 50, H.zemY - 40);
  }
}
export function cervKrok(dt, o) {
  if (!C) return;
  const { B, w, h, bTelo, zem } = o;
  const bx = bTelo[0],
    f = faze2() ? 1 : 0;
  C.hit = Math.max(0, C.hit - dt);
  C.t -= dt;
  const minX = TRAT.bossX * h + h * 0.8,
    maxX = sirkaPx(h) - h * 0.5;
  switch (C.stav) {
    case 'pod':
      C.k = Math.max(0, C.k - dt * 3);
      if (C.t <= 0) {
        C.x = Math.max(minX, Math.min(maxX, bx + (Math.random() - 0.5) * h * 0.5));
        C.stav = 'varovani';
        C.t = CERV.varovani * (f ? 0.75 : 1);
        zv('troll');
      }
      break;
    case 'varovani':
      B.otres = Math.max(B.otres || 0, 0.25);
      if (C.t <= 0) {
        C.stav = 'vynor';
        C.t = 0.45;
        C.smer = Math.sign(bx - C.x) || -1;
        if (Math.abs(bx - C.x) < h * 0.22 && (B.alt || 0) < 0.2) {
          zranB(CERV.vyvrh, bTelo);
          B.otres = 1;
          B.x += (Math.sign(bx - C.x) || 1) * 0.06;
        }
        zv('angBoss');
      }
      break;
    case 'vynor':
      C.k = Math.min(1, 1 - C.t / 0.45);
      if (C.t <= 0) {
        C.stav = 'venku';
        C.t = CERV.venku[f];
        C.k = 1;
        C.utokT = 0.6;
      }
      break;
    case 'venku':
      C.smer = Math.sign(bx - C.x) || C.smer;
      if (C.kous >= 0) {
        C.kous += dt;
        if (C.kous >= 0.3 && !C.kousl) {
          C.kousl = true;
          if (Math.abs(bx - (C.x + C.smer * h * 0.3)) < h * 0.3 && (B.alt || 0) < 0.35) {
            zranB(CERV.kous, bTelo);
            B.otres = 0.8;
          }
        }
        if (C.kous > 0.7) C.kous = -1;
      } else if ((C.utokT -= dt) <= 0) {
        C.utokT = f ? 1.1 : 1.6;
        if (Math.abs(bx - C.x) < h * 0.55) {
          C.kous = 0;
          C.kousl = false;
          zv('troll');
        } else plivni(bx, h, zem, f ? 3 : 1);
      }
      if (C.t <= 0 && C.kous < 0) {
        C.stav = 'zanor';
        C.t = 0.6;
      }
      break;
    case 'zanor':
      C.k = Math.max(0, C.t / 0.6);
      if (C.t <= 0) {
        C.stav = 'pod';
        C.t = CERV.pod[f];
        // pod zemí občas přivolá skřety z puklin
        if (nep.filter(e => e.hp > 0).length < 4 && Math.random() < 0.5) {
          vyvolej('skret', Math.max(minX, bx - w * 0.45), h);
          vyvolej('skret', Math.min(maxX, bx + w * 0.45), h);
        }
      }
      break;
    case 'smrt':
      C.smrtT += dt;
      C.k = Math.max(0, 1 - C.smrtT / 2.5);
      if (C.smrtT > 2.6) {
        C.stav = 'konec';
        hlVyhra(CERV.body);
      }
      break;
  }
  // lávové koule
  for (const q of koule) {
    q.t += dt;
    q.vy += h * 2.2 * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (!q.pryc && Math.hypot(q.x - bx, q.y - bTelo[1]) < h * 0.1) {
      q.pryc = true;
      zranB(CERV.plivanec, bTelo);
    }
    if (!q.pryc && q.y >= zem) {
      q.pryc = true;
      nepPridejKaluz({ x: q.x, t: 0, d: 3 });
    }
  }
  nepFiltrKoule(q => !q.pryc && q.t < 4);
  if (G.konec && C.stav === 'venku') C.t = Math.min(C.t, 0.5);
}
function plivni(bx, h, zem, n) {
  const hx = C.x + C.smer * h * 0.12,
    hy = zem - CERV.vys * h * 0.75;
  for (let i = 0; i < n; i++) {
    const cil = bx + (i - (n - 1) / 2) * h * 0.35,
      tlet = 1 + i * 0.1,
      vx = (cil - hx) / tlet,
      vy = (zem - hy - 0.5 * h * 2.2 * tlet * tlet) / tlet;
    nepPridejKouli({ x: hx, y: hy, vx, vy, t: 0 });
  }
  zv('whip');
}

/* ---- kreslení (ve světě, pod Balrogem) ---- */
export function cervKresli(ctx, h, zem, t) {
  if (!C) return;
  const im = OBR.lavovy_cerv;
  // varování: rozžhavené praskliny
  if (C.stav === 'varovani' || C.stav === 'pod') {
    const a = C.stav === 'varovani' ? 0.5 + 0.5 * Math.sin(t * 30) : 0.15;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(C.x, zem, 0, C.x, zem, h * 0.3);
    g.addColorStop(0, 'rgba(255,140,30,' + a * 0.8 + ')');
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(C.x - h * 0.3, zem - h * 0.3, h * 0.6, h * 0.4);
    ctx.restore();
  }
  if (C.k > 0 && hotovo(im)) {
    const vh = (CERV.vys * h) / 0.9,
      vw = (vh * im.naturalWidth) / im.naturalHeight,
      kous = C.kous >= 0 ? Math.sin((C.kous / 0.7) * Math.PI) : 0;
    ctx.save();
    // vynořování: obrázek vyjíždí ze země (pod čarou podlahy se ořízne)
    ctx.beginPath();
    ctx.rect(C.x - vw, zem - vh * 1.5, vw * 2, vh * 1.5 + h * 0.04);
    ctx.clip();
    ctx.translate(C.x, zem + h * 0.03 + (1 - C.k) * vh);
    ctx.scale(C.smer > 0 ? 1 : -1, 1); // obrázek: hlava vpravo
    ctx.rotate(kous * 0.25);
    // záblesk zásahu z předpočítaného obrázku (fimg); plynulé ztmavnutí při smrti jen krátce přes ctx.filter
    if (C.stav === 'smrt') ctx.filter = 'grayscale(.6) brightness(' + (0.5 + 0.5 * C.k) + ')';
    ctx.drawImage(C.hit > 0 && C.stav !== 'smrt' ? fimg(im, 'brightness(1.8)') : im, -vw * 0.45, -vh, vw, vh);
    ctx.filter = 'none';
    ctx.restore();
  }
  // lávové koule
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of koule) {
    const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, h * 0.05);
    g.addColorStop(0, 'rgba(255,230,140,1)');
    g.addColorStop(0.4, 'rgba(255,120,20,.9)');
    g.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(q.x - h * 0.05, q.y - h * 0.05, h * 0.1, h * 0.1);
  }
  ctx.restore();
}
