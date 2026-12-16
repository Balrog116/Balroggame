/* Kreslení Balroga v akčních levelech: síť biče (švih jako v Morii a Khazad-dûmu), oheň na hlavě, natažený bič
   (lano), díly těla kolem kloubů a aura enchantu. Engine nastavuje KR (kontext, čas, transformace světa,
   zmenšení předloh na mobilu, poloha Balroga v obrázku).
   Výkon: co se ve snímku nemění, se počítá jednou – vrcholy sítě biče pro pózu (SIT),
   zmenšené kopie dílů na telefonu (male), pokrytí sítě biče (bicPokryti). Vzhled ověřovat botem pixel po pixelu. */
import { DILY } from './dily.js';
import { DOTYK, PRSTEN, KLOUB, LANO_DRZ, LANO_HOD, LANO_ODHAL, LANO_ROV, SPR_H, SPR_W, hlad } from './data.js';
import { obr } from './obrazky.js';
import { EXTR1, exSwing, exWhipS } from '../khazad/balrog-kresleni.js';
import { auraNaBalrogovi, barvaEnchantu, bleskyEnchant, chuchvalec, siluetaBarvy, zareSit } from '../zaklad/aura.js';
import { SET } from '../zaklad/nastaveni.js';
import { nasazenyEnchant } from '../ucet/predmety.js';

// KR: stav kreslení, který nastavuje volající (engine levelu / Inventář); KR.B = stav Balroga (jde, nakl, lano, lanoCil, lanoChyt)
export const KR = { ctx: null, t: 0, mSvet: null, FJ: 1, mapa: null, B: { jde: 0, nakl: 0, lano: -1, lanoCil: null, lanoChyt: false } };
// po odchodu z levelu: zahodit zmenšené kopie a pomocné plátno ohně
export function kresbaUvolni() {
  MALE.clear();
  OHEN_PL.clear();
}
/* ---- bič: stejný švih jako v Morii a Khazad-dûmu (js/khazad/balrog-kresleni.js) ----
   Obrázek biče se kreslí jako deformovaná síť; každý bod sítě má „vzdálenost od ruky“ s (0 ruka … 1 špička)
   podle trasy EXTR1 a exSwing(s, P) mu dá natočení a roztažení kolem středu – po biči tak běží vlna
   od ruky ke špičce, na špičce lusknutí a pak doznívání. Dva švihy za sebou (fáze wph 0 → 1, každý 1 s). */
const BIC_N = DOTYK ? 20 : 30, // síť biče (na telefonu hrubší – méně kreslení, na malém obrazu stejné)
  BIC_C = [0.5, 0.52];
let bicS = null,
  bicKryti = null;
function bicPokryti(im, n = BIC_N) {
  // které buňky sítě obsahují něco z obrázku (prázdné se nekreslí)
  const R = 64,
    c = document.createElement('canvas');
  c.width = c.height = R;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0, R, R);
  const d = x.getImageData(0, 0, R, R).data,
    k = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x0 = Math.max(0, Math.floor((i * R) / n) - 1),
        x1 = Math.min(R, Math.ceil(((i + 1) * R) / n) + 1),
        y0 = Math.max(0, Math.floor((j * R) / n) - 1),
        y1 = Math.min(R, Math.ceil(((j + 1) * R) / n) + 1);
      for (let yy = y0; yy < y1 && !k[j * n + i]; yy++)
        for (let xx = x0; xx < x1; xx++)
          if (d[(yy * R + xx) * 4 + 3] > 6) {
            k[j * n + i] = 1;
            break;
          }
    }
  return k;
}
// bod biče (u, v v poměrech obrázku) po švihu → souřadnice plátna vrstev
export function bicBod(u, v, s, P) {
  const d = DILY.bic,
    sw = exSwing(s, P),
    c = Math.cos(sw[0]),
    sn = Math.sin(sw[0]),
    dx = (u - BIC_C[0]) * sw[1],
    dy = (v - BIC_C[1]) * sw[1];
  return [d[0] + (BIC_C[0] + dx * c - dy * sn) * d[2], d[1] + (BIC_C[1] + dx * sn + dy * c) * d[3]];
}
export function bicSit(P, lano = null, im0 = null, kryti0 = null) {
  const im = im0 || obr.bic;
  if (!im || (!im0 && !im.complete) || !im.naturalWidth) return;
  const n = BIC_N;
  if (!bicS) bicS = exWhipS(n, EXTR1);
  if (!bicKryti)
    try {
      bicKryti = bicPokryti(im);
    } catch (e) {
      bicKryti = new Uint8Array(n * n).fill(1);
    }
  // vrcholy sítě: bez lana závisí jen na póze (P.t, P.wph) – ve snímku se síť kreslí až 4× (obálka záře, záře, bič,
  // rozzáření), spočítá se jen jednou; buffer se nealokuje znovu
  const klic = !lano && P.t === SIT.t && P.wph === SIT.wph;
  if (!SIT.V) SIT.V = new Float32Array((n + 1) * (n + 1) * 2);
  if (!lano && !SIT.L) SIT.L = new Float32Array(SIT.V.length);
  const V = lano ? SIT.V : SIT.L;
  // lano: rovná poloha (od ruky k cíli T) a míra narovnání každého bodu
  let rov = null;
  if (lano && lano.T) {
    if (!bicOds) bicOds = spoctiOdsazeni(n);
    const P0 = bicOds.P0,
      dx = lano.T[0] - P0[0],
      dy = lano.T[1] - P0[1],
      Ls = Math.hypot(dx, dy) || 1;
    rov = { P0, ux: dx / Ls, uy: dy / Ls, Ls };
  }
  if (klic) bicBox = SIT.box.slice();
  else {
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const id = j * (n + 1) + i,
          sv = bicS[id],
          q = bicBod(i / n, j / n, sv, P);
        if (rov) {
          // špička se připne první (a1·s³), pak se narovná celý bič (a2)
          const b = Math.max(lano.a1 * sv * sv * sv, lano.a2),
            d = bicOds.d[id],
            rx = rov.P0[0] + rov.ux * sv * rov.Ls - rov.uy * d,
            ry = rov.P0[1] + rov.uy * sv * rov.Ls + rov.ux * d;
          q[0] += (rx - q[0]) * b;
          q[1] += (ry - q[1]) * b;
        }
        V[id * 2] = q[0];
        V[id * 2 + 1] = q[1];
      }
    bicBox = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < V.length; k += 2) {
      bicBox[0] = Math.min(bicBox[0], V[k]);
      bicBox[1] = Math.min(bicBox[1], V[k + 1]);
      bicBox[2] = Math.max(bicBox[2], V[k]);
      bicBox[3] = Math.max(bicBox[3], V[k + 1]);
    }
    if (!lano) {
      SIT.t = P.t;
      SIT.wph = P.wph;
      SIT.box = bicBox.slice();
    } else SIT.t = NaN;
  }
  if (kryti0 === 'box') return; // jen obálka sítě (pro záři)
  let bunka = null;
  const s4 = (i, j) => {
    const a = j * (n + 1) + i;
    return [bicS[a], bicS[a + 1], bicS[a + n + 1], bicS[a + n + 2]];
  };
  if (rov && (lano.a1 > 0.02 || lano.a2 > 0.02))
    // buňky, kde se bič kříží sám se sebou (rohy z různých míst biče), by se při narovnání roztrhly
    bunka = (i, j) => {
      const q = s4(i, j);
      return Math.max(...q) - Math.min(...q) > 0.12 ? 0 : (lano.alfa ?? 1);
    };
  else if (lano && lano.celo !== undefined)
    // odhalování: vidět jen část biče, kam už doběhla tlaková vlna
    bunka = (i, j) => {
      const q = s4(i, j),
        sp = (q[0] + q[1] + q[2] + q[3]) / 4;
      return Math.max(0, Math.min(1, (lano.celo - sp) / 0.05));
    };
  sit(im, n, kryti0 || bicKryti, V, bunka);
}
/* pro každý bod sítě biče: kolmá vzdálenost od trasy biče (souřadnice vrstev) – aby měl narovnaný bič
   stejnou tloušťku a tvar */
let bicOds = null,
  bicBox = [0, 0, 0, 0];
// mezipaměť vrcholů sítě biče (V: s lanem, L: švih / klid) pro poslední pózu
const SIT = { V: null, L: null, t: NaN, wph: NaN, box: null };
function spoctiOdsazeni(n) {
  const [x0, y0, W, H] = DILY.bic,
    tr = EXTR1.map(q => [x0 + q[0] * W, y0 + q[1] * H]),
    cum = [0];
  for (let i = 1; i < tr.length; i++)
    cum.push(cum[i - 1] + Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]));
  const L = cum[cum.length - 1],
    SP = [];
  for (let k = 1; k < tr.length; k++) {
    const p = tr[k - 1],
      q = tr[k],
      l = cum[k] - cum[k - 1],
      tx = (q[0] - p[0]) / (l || 1),
      ty = (q[1] - p[1]) / (l || 1);
    for (let m = 0; m < 12; m++) {
      const f = m / 12;
      SP.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, (cum[k - 1] + l * f) / L, tx, ty]);
    }
  }
  const d = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const id = j * (n + 1) + i,
        vx = x0 + (i / n) * W,
        vy = y0 + (j / n) * H,
        sv = bicS[id];
      let nej = null,
        nc = Infinity;
      for (const q of SP) {
        const ds = (q[2] - sv) * L,
          c = (vx - q[0]) ** 2 + (vy - q[1]) ** 2 + ds * ds * 0.5;
        if (c < nc) {
          nc = c;
          nej = q;
        }
      }
      d[id] = Math.max(-110, Math.min(110, (vx - nej[0]) * -nej[4] + (vy - nej[1]) * nej[3]));
    }
  return { d, P0: tr[0] };
}
/* vykreslení obrázku deformovaného sítí: V = vrcholy (n+1)×(n+1) v souřadnicích plátna vrstev */
function sit(im, n, kryti, V, bunka) {
  const W0 = im.naturalWidth,
    H0 = im.naturalHeight,
    sw = W0 / n,
    sh = H0 / n,
    ex = 1.6,
    [src, q] = male(im),
    g = KR.ctx,
    // matice buňky se násobí základní maticí v JS a nastaví přímo (místo save/transform/restore u každé buňky)
    M = g.getTransform(),
    MA = M.a,
    MB = M.b,
    MC = M.c,
    MD = M.d,
    ME = M.e,
    MF = M.f,
    ga = g.globalAlpha;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (!kryti[j * n + i]) continue;
      const al = bunka ? bunka(i, j) : 1;
      if (al <= 0.003) continue;
      const a = (j * (n + 1) + i) * 2,
        b = a + 2,
        c = a + (n + 1) * 2,
        X0 = i * sw,
        Y0 = j * sh,
        ax = (V[b] - V[a]) / sw,
        ay = (V[b + 1] - V[a + 1]) / sw,
        cx = (V[c] - V[a]) / sh,
        cy = (V[c + 1] - V[a + 1]) / sh;
      const tx = V[a] - ax * X0 - cx * Y0,
        ty = V[a + 1] - ay * X0 - cy * Y0;
      g.globalAlpha = al < 1 ? ga * al : ga;
      g.setTransform(
        MA * ax + MC * ay,
        MB * ax + MD * ay,
        MA * cx + MC * cy,
        MB * cx + MD * cy,
        MA * tx + MC * ty + ME,
        MB * tx + MD * ty + MF
      );
      g.drawImage(
        src,
        (X0 - ex) * q,
        (Y0 - ex) * q,
        (sw + 2 * ex) * q,
        (sh + 2 * ex) * q,
        X0 - ex,
        Y0 - ex,
        sw + 2 * ex,
        sh + 2 * ex
      );
    }
  g.setTransform(MA, MB, MC, MD, ME, MF);
  g.globalAlpha = ga;
}
/* ---- oheň na hlavě: obrázek se překreslí po tenkých vodorovných proužcích do pomocného plátna –
   každý proužek se posune do strany a natáhne, spodek drží na temeni, špičky se kroutí a šlehají.
   Proužky na sebe přesně navazují (celé pixely), takže nevzniká žádná viditelná mřížka. ---- */
// každá vrstva ohně má vlastní plátno: se společným se v Safari druhá vrstva musela čekat, až GPU dokreslí první
const OHEN_PL = new Map();
function ohenVrstva(fo, faze) {
  // telefon (lehkaZare): oheň v polovičním rozlišení – poloviční plátno i počet proužků, plamen je měkký
  const im = male(obr.ohen, lehkaZare() ? Math.min(0.5, KR.FJ) : KR.FJ)[0],
    Wi = im.width || im.naturalWidth,
    Hi = im.height || im.naturalHeight,
    padX = Math.round(Wi * 0.25),
    padY = Math.round(Hi * 0.5);
  let ohenPl = OHEN_PL.get(faze);
  if (!ohenPl) OHEN_PL.set(faze, (ohenPl = document.createElement('canvas')));
  if (ohenPl.width !== Wi + 2 * padX || ohenPl.height !== Hi + padY) {
    ohenPl.width = Wi + 2 * padX;
    ohenPl.height = Hi + padY;
  }
  const o = ohenPl.getContext('2d'),
    tt = KR.t + faze,
    vitr = -KR.B.jde * 0.1 - KR.B.nakl * 0.02, // při chůzi plameny vlají dozadu
    n = Math.ceil(Hi / (im === obr.ohen || !lehkaZare() ? 6 : 3)), // proužky po 6 px (telefon v polovičním rozlišení po 3 px – stejný počet)
    hs = Hi / n,
    hf = v => Math.pow(1 - v, 1.5), // nahoře se hýbe nejvíc, u kořene nic
    Y = new Array(n + 1);
  for (let j = 0; j <= n; j++) {
    const v = j / n,
      nat = 0.05 * (0.5 + 0.5 * Math.sin(tt * 6.1)) + 0.02 * Math.sin(tt * 11.7 - v * 4) + fo * 0.25; // natažení nahoru
    Y[j] = Math.round(padY + v * Hi - hf(v) * Hi * nat);
  }
  o.clearRect(0, 0, ohenPl.width, ohenPl.height);
  for (let j = 0; j < n; j++) {
    const y0 = Math.max(Y[j], j ? Y[j - 1] : 0),
      y1 = Y[j + 1];
    if (y1 <= y0) continue;
    const v = (j + 0.5) / n,
      f = hf(v),
      dx =
        f *
        Wi *
        (0.05 * Math.sin(tt * 4.7 + v * 8) +
          0.03 * Math.sin(tt * 7.9 - v * 13) +
          0.015 * Math.sin(tt * 13.3 + v * 21) +
          vitr),
      ws = 1 + f * (0.08 * Math.sin(tt * 6.3 + v * 10) + 0.04 * Math.sin(tt * 9.1 - v * 17));
    o.drawImage(im, 0, j * hs, Wi, hs, padX + (Wi * (1 - ws)) / 2 + dx, y0, Wi * ws, y1 - y0);
  }
  // barva ohně podle enchantu nasazeného prstenu (od +4: žlutá → rudá, +11 modrá); přes hotovou vrstvu (zakryje švy proužků)
  const en = PRSTEN.en();
  if (en >= 4) {
    const c = barvaEnchantu(en);
    o.globalCompositeOperation = 'source-atop';
    o.fillStyle = 'hsla(' + c.h + ',100%,' + (c.modra ? 46 : 50) + '%,' + Math.min(0.85, 0.3 + 0.08 * (en - 4)) + ')';
    o.fillRect(0, 0, ohenPl.width, ohenPl.height);
    o.globalCompositeOperation = 'source-over';
  }
  ohenPl.zdrojW = Wi; // rozměry zdroje (zmenšeného) pro měřítko při kreslení
  ohenPl.zdrojH = Hi;
  ohenPl.pad = [padX, padY];
  return [ohenPl, padX, padY];
}
export function ohenKresli(pl, fo, faze) {
  const im = obr.ohen;
  if (!im || !im.complete || !im.naturalWidth) return;
  // telefon: druhá (slabší) vrstva použije obrázek první vrstvy z téhož snímku – jen jinak zvětšený a průhlednější
  const prvni = lehkaZare() && faze ? OHEN_PL.get(0) : null,
    [pc, padX, padY] = prvni && prvni.pad ? [prvni, ...prvni.pad] : ohenVrstva(fo, faze),
    [x0, y0, W, H] = DILY.ohen,
    [kx, ky] = KLOUB.ohen,
    mx = W / (pc.zdrojW || im.naturalWidth),
    my = H / (pc.zdrojH || im.naturalHeight);
  KR.ctx.save();
  KR.ctx.translate(kx, ky);
  KR.ctx.scale(pl, pl);
  KR.ctx.translate(-kx, -ky);
  KR.ctx.drawImage(pc, x0 - padX * mx, y0 - padY * my, pc.width * mx, pc.height * my);
  KR.ctx.restore();
}

/* záře, plameny a (u +11) blesky kolem ohně na hlavě podle prstenu – kreslí se PŘES hlavu, záře přesahuje na Balroga
   a plynule navazuje na oheň (v souřadnicích kloubu hlavy) */
let ZO = null;
function zareOhne(c) {
  const k = c.h + ',' + c.s + ',' + c.l;
  if (ZO && ZO.k === k) return ZO.c;
  const R = 128,
    cv = document.createElement('canvas');
  cv.width = cv.height = 2 * R;
  const x = cv.getContext('2d'),
    f = R / 1.1, // poloměr 1,05 W ve čtverci 2,2 W
    hsl = (l, a) => 'hsla(' + c.h + ',' + c.s + '%,' + l + '%,' + a + ')',
    gr = x.createRadialGradient(R, R, 0.05 * f, R, R, 1.05 * f);
  gr.addColorStop(0, hsl(c.l + 10, 1));
  gr.addColorStop(0.4, hsl(c.l, 0.55));
  gr.addColorStop(0.75, hsl(c.l, 0.18));
  gr.addColorStop(1, hsl(c.l, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 2 * R, 2 * R);
  ZO = { k, c: cv };
  return cv;
}
export function ohenZare() {
  const en = PRSTEN.en();
  if (en < 4 || !DILY.ohen) return;
  const c = barvaEnchantu(en),
    g = KR.ctx,
    [x0, y0, W, H] = DILY.ohen,
    t = KR.t,
    cx = x0 + W / 2,
    puls = 0.85 + 0.15 * Math.sin(t * 2.3),
    a0 = Math.min(0.75, c.a * 0.7) * puls;
  g.save();
  g.globalCompositeOperation = c.modra ? 'source-over' : 'lighter';
  // měkká záře: od středu ohně přes celé jeho tělo a dál na hlavu (bez ostrého okraje)
  // (předkreslený přechod pro barvu; průhlednost a0 přes globalAlpha – zastávky jsou jí úměrné)
  const gy = y0 + H * 0.82;
  g.globalAlpha = a0;
  g.drawImage(zareOhne(c), cx - W * 1.1, gy - W * 1.1, W * 2.2, W * 2.2);
  g.globalAlpha = 1;
  // šlehající plameny nad hlavou (stoupají od kořene ohně, jako u křídel)
  const n = 14,
    tp = t * 0.35;
  for (let i = 0; i < n; i++) {
    const rych = 0.6 + ((i * 37) % 10) / 20,
      faze = (tp * rych + i / n) % 1,
      strana = Math.sin(i * 7.31),
      x = cx + strana * W * 0.3 + Math.sin(t * 1.1 + i * 2.3) * W * 0.05,
      y = y0 + H * (0.95 - 0.12 * Math.abs(strana)) - faze * H * 0.8,
      r = W * 0.13 * (1 - faze * 0.6),
      al = Math.min(1, c.a * (c.modra ? 1 : 0.8)) * Math.sin(Math.PI * Math.min(1, faze * 1.3));
    if (al > 0.01) chuchvalec(g, x, y, r, faze, al, c);
  }
  if (c.modra)
    bleskyEnchant(
      g,
      t,
      3,
      false,
      nah => [x0 + W * (0.2 + 0.6 * nah(0)), y0 + H * (0.55 + 0.4 * nah(1))],
      H,
      W,
      SPR_W / 430
    );
  g.restore();
}

/* bič během nataženého biče (kreslí se v souřadnicích vrstev uvnitř kloubu levé ruky) */
export function lanoSit(tt) {
  const f = KR.B.lano,
    klid = { t: tt * 60, wph: -1 };
  if (f >= LANO_HOD + LANO_ROV + LANO_DRZ) {
    // znovu se objeví švihem: tlaková vlna od ruky, bič vidět jen za ní
    const wph = Math.min(1, (f - LANO_HOD - LANO_ROV - LANO_DRZ) / LANO_ODHAL),
      cs = Math.min(1, Math.max(0, wph / 0.42)),
      cel = cs * cs * (3 - 2 * cs) * 1.3;
    zareBic({ t: tt * 60, wph }, { celo: cel });
    bicSit({ t: tt * 60, wph }, { celo: cel });
    return;
  }
  if (!KR.B.lanoCil || !KR.mSvet || !KR.ctx.getTransform) return;
  // cíl ze světa do souřadnic vrstev (inverze aktuální transformace)
  const m0 = KR.ctx.getTransform();
  if (!m0.invertSelf) return;
  const inv = m0.invertSelf(),
    sx = KR.B.lanoCil[0],
    sy2 = KR.B.lanoCil[1],
    dx = KR.mSvet.a * sx + KR.mSvet.c * sy2 + KR.mSvet.e,
    dy = KR.mSvet.b * sx + KR.mSvet.d * sy2 + KR.mSvet.f,
    T = [inv.a * dx + inv.c * dy + inv.e, inv.b * dx + inv.d * dy + inv.f];
  let a1, a2;
  if (f < LANO_HOD) {
    a1 = hlad(f / LANO_HOD);
    a2 = 0;
  } else if (KR.B.lanoChyt) {
    a1 = 1;
    a2 = hlad(Math.min(1, (f - LANO_HOD) / LANO_ROV));
  } else {
    a1 = 1 - hlad(Math.min(1, (f - LANO_HOD) / LANO_ROV)); // minul: bič se stáhne zpátky
    a2 = 0;
  }
  if (f >= LANO_HOD + LANO_ROV && KR.B.lanoChyt) return; // napnutý – kreslí se rovným pruhem ve světě
  const lanoO = { T, a1, a2, alfa: 1 - Math.max(0, (a2 - 0.7) / 0.3) };
  zareBic(klid, lanoO);
  bicSit(klid, lanoO);
}
/* natočení ruky při švihu (jako P.tw v exPose): nápřah, švih, návrat */
export function bicTw(ph) {
  if (ph < 0) return 0;
  if (ph < 0.18) return -1 + 2.4 * Math.pow(ph / 0.18, 1.6);
  if (ph < 0.55) return 1.4 * Math.cos(((ph - 0.18) / 0.37) * 1.57);
  return -0.5 * hlad(Math.min(1, (ph - 0.55) / 0.45));
}

export function naObr(px, py) {
  const [ox, oy, k, sx, sy] = KR.mapa;
  return [ox + (px - SPR_W / 2) * k * sx, oy + (py - SPR_H) * k * sy];
}

/* ---- kreslení dílu kolem kloubu ---- */
/* telefon: obrázky Balroga se kreslí z předem zmenšených kopií (na velikost, v jaké jsou na displeji) –
   kreslení z velkých předloh do malého obrazu je na mobilu pomalé, vzhled zůstává stejný */
const MALE = new Map();
function male(im, f = KR.FJ) {
  if (f >= 0.9 || !im || !im.naturalWidth) return [im, 1];
  f = Math.max(0.15, Math.round(f * 20) / 20);
  const c = MALE.get(im);
  if (c && c.f === f) return [c.c, c.q];
  const cc = document.createElement('canvas');
  cc.width = Math.max(1, Math.round(im.naturalWidth * f));
  cc.height = Math.max(1, Math.round(im.naturalHeight * f));
  const x = cc.getContext('2d');
  if (!x) return [im, 1];
  x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0, cc.width, cc.height);
  const q = cc.width / im.naturalWidth;
  MALE.set(im, { c: cc, f, q });
  return [cc, q];
}
export function dil(n, uhel, sx = 1, sy = 1, dx = 0, dy = 0) {
  const i = obr[n],
    d = DILY[n],
    [kx, ky] = KLOUB[n];
  if (!i || !i.complete || !i.naturalWidth) return;
  KR.ctx.save();
  KR.ctx.translate(kx + dx, ky + dy);
  KR.ctx.rotate(uhel);
  KR.ctx.scale(sx, sy);
  KR.ctx.translate(-kx, -ky);
  KR.ctx.drawImage(male(i)[0], d[0], d[1], d[2], d[3]);
  KR.ctx.restore();
}
/* Telefon: lehká záře enchantů (Kvalita „vysoká“ ji vypne): halo biče z méně kopií v menším rozlišení,
   méně plamínků na křídlech i biči. Na iPhonu záře biče a křídel brala ~60 → 26 snímků/s. */
export function lehkaZare() {
  return globalThis.__lehka !== undefined ? globalThis.__lehka : DOTYK && SET.gr !== 2;
}
/* svítící enchant nasazených křídel (vrstva dílu = maska) – stejná poloha jako dil(n, uhel) */
export function auraDil(n, uhel, vpredu) {
  const en = nasazenyEnchant('kridla'),
    i = obr[n],
    d = DILY[n],
    [kx, ky] = KLOUB[n];
  if (en < 4 || !i || !i.complete || !i.naturalWidth) return;
  KR.ctx.save();
  KR.ctx.translate(kx, ky);
  KR.ctx.rotate(uhel);
  KR.ctx.translate(-kx, -ky);
  auraNaBalrogovi(KR.ctx, i, { x: d[0], y: d[1], w: d[2], h: d[3] }, en, vpredu, {
    n: Math.round(((lehkaZare() ? 10 : 22) * d[2]) / 520),
    tl: SPR_W / 430,
    mer: SPR_W / d[2],
    kloub: [(kx - d[0]) / d[2], (ky - d[1]) / d[3]] // u spoje s tělem se barva plynule vytrácí (bez skoku)
  });
  KR.ctx.restore();
}
/* záře kolem biče: silueta vrstvy biče obarvená enchantem, vykreslená stejnou sítí jako bič (aura.js: zareSit) */
/* silueta biče pro záři: stejný švih, ale hrubší síť (záře je rozmazaná, jemnost sítě na ní není vidět;
   asi třetina kreslení proti síti biče) */
// 20 dílků (s 14 byla záře biče kostrbatá); na telefonu 12 – lehká záře je v malém plátně rozmazaná, dílky nejsou vidět
const HRUBA = new Map();
function bicSitHruba(P, G, kryti) {
  const n = lehkaZare() ? 12 : 20;
  let H = HRUBA.get(n);
  if (!H) HRUBA.set(n, (H = { S: null, kryti: null, V: null }));
  if (!H.S) {
    H.S = exWhipS(n, EXTR1);
    try {
      H.kryti = bicPokryti(obr.bic, n);
    } catch (e) {
      H.kryti = new Uint8Array(n * n).fill(1);
    }
    H.V = new Float32Array((n + 1) * (n + 1) * 2);
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const id = j * (n + 1) + i,
        q = bicBod(i / n, j / n, H.S[id], P);
      H.V[id * 2] = q[0];
      H.V[id * 2 + 1] = q[1];
    }
  sit(G, n, kryti || H.kryti, H.V, null);
}
const MEKKA = new WeakMap();
function mekkaSilueta(G0) {
  let m = MEKKA.get(G0);
  if (m && m.zdroj === G0.width + 'x' + G0.height + G0.kl) return m;
  const w = G0.width,
    h = G0.height,
    r = w / 130; // rozšíření siluety (bič je v obrázku ~4 px z 520)
  m = document.createElement('canvas');
  m.width = w;
  m.height = h;
  const x = m.getContext('2d');
  // kroužky kopií slábnou směrem ven – okraj siluety plynule mizí (ostrý okraj při pohybu problikával)
  for (const [rr, a] of [
    [r * 0.8, 0.32],
    [r * 1.6, 0.2],
    [r * 2.5, 0.1],
    [r * 3.4, 0.05]
  ]) {
    x.globalAlpha = a;
    for (let k = 0; k < 10; k++) x.drawImage(G0, Math.cos((k * Math.PI) / 5 + rr) * rr, Math.sin((k * Math.PI) / 5 + rr) * rr);
  }
  x.globalAlpha = 1;
  x.drawImage(G0, 0, 0);
  m.naturalWidth = w; // síť čte rozměry jako u obrázku
  m.naturalHeight = h;
  m.complete = true;
  m.zdroj = w + 'x' + h + G0.kl;
  m.kryti = bicPokryti(m, 12); // buňky s rozšířenou siluetou (síť záře na telefonu má 12 dílků)
  MEKKA.set(G0, m);
  return m;
}
export function zareBic(P, lano = null) {
  if (globalThis.__botBezZare) return; // softwarové plátno testovacího bota je na to příliš pomalé
  const en = nasazenyEnchant('bic'),
    im = obr.bic;
  if (en < 4 || !bicS || !im || !im.complete || !im.naturalWidth) return;
  const c = barvaEnchantu(en),
    lehka = lehkaZare(),
    G0 = siluetaBarvy(im, c),
    // telefon: do malého pomocného plátna jde měkká rozšířená silueta – tenký bič v nízkém rozlišení mihotal
    // (problikával) a měl málo barvy
    G = lehka ? mekkaSilueta(G0) : G0,
    g = KR.ctx;
  bicSit(P, lano, G0, 'box'); // jen obálka sítě; bič se kreslí níže do pomocného plátna
  zareSit(g, c, SPR_W / 430, bicBox, lehka, og => {
    KR.ctx = og;
    try {
      if (lano) bicSit(P, lano, G, null); // lano (Q): záře sleduje bič, jak se natahuje, narovnává a vrací (jemná síť, jen na chvíli)
      else bicSitHruba(P, G, lehka ? G.kryti : null);
    } finally {
      KR.ctx = g;
    }
  });
}
/* plameny (a u +11 blesky) ze švihajícího biče – body přes stejnou síť jako bicSit */
export function auraBic(P) {
  const en = nasazenyEnchant('bic'),
    im = obr.bic;
  if (en < 4 || !bicS || !im || !im.complete || !im.naturalWidth) return;
  const n = BIC_N;
  auraNaBalrogovi(KR.ctx, im, { x: 0, y: 0, w: SPR_W, h: SPR_H }, en, true, {
    pt: (u, v) => bicBod(u, v, bicS[Math.round(v * n) * (n + 1) + Math.round(u * n)], P),
    sil: () => {},
    bic: true,
    n: lehkaZare() ? 12 : 26,
    tl: SPR_W / 430
  });
}
export function vKloubu(n, uhel, fn) {
  const [kx, ky] = KLOUB[n];
  KR.ctx.save();
  KR.ctx.translate(kx, ky);
  KR.ctx.rotate(uhel);
  KR.ctx.translate(-kx, -ky);
  fn();
  KR.ctx.restore();
}
