/* Erebor – zatím jen ukázka (účet TEST): Balrog složený z HD vrstev (obrazky/erebor/balrog/, připravuje
   tools/erebor_vrstvy.py) a jeho animace. Vlastní plátno přes celou obrazovku a vlastní smyčka, aby se
   nemíchalo s hrou pod ním. Šipky = chůze, Shift = skok, mezerník = bič, F = oheň, W = mávnutí křídly, Esc = zpět na mapu. */
import { S } from '../zaklad/stav.js';
import { ac, sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { BUILD } from '../config.js';
import { DILY } from './dily.js';
import { drakAkce, drakKresli, drakNacti, drakReset } from './drak.js';

const SPR_W = 1610,
  SPR_H = 1586;
/* klouby v souřadnicích plátna vrstev (1610 × 1586) */
const KLOUB = {
  trup: [900, 1110], // dýchání – roztahuje se od pasu nahoru
  hlava: [830, 815], // krk
  ohen: [905, 585], // oheň sedí na temeni a plápolá nahoru
  kridlo_leve: [690, 610], // levé rameno (s rukou, která drží bič)
  kridlo_prave: [1045, 625],
  noha_leva: [765, 965],
  noha_prava: [955, 1015],
  ocas: [1000, 1115], // ocas vychází zpoza těla vpravo
  bic: [525, 1000] // ruka s bičem
};
const KONEC_BICE = [30, 1520], // špička bice (vlevo dole)
  TLAMA = [830, 735];

S.ereborOpen = false;
const obr = {};
let cv = null,
  ctx = null,
  pomoc = null,
  posl = 0,
  t = 0;
// stav Balroga
const OTOC = 0.4,
  VLNA = 0.55; // s, jak dlouho se rozpíná tlaková vlna biče
const B = {
  otoc: -1,
  novy: 1,
  vlna: -1, // čas od prásknutí bičem (tlaková vlna), −1 = žádná
  x: 0.5,
  smer: 1,
  sx: 1,
  nakl: 0,
  krok: 0,
  jde: 0,
  bic: -1,
  ohen: -1,
  kridla: -1,
  skok: -1,
  otres: 0
};
const klavesy = {};
let aktivni = 'balrog', // koho ovládají klávesy: 'balrog' | 'drak'
  prepinac = null;
const castice = [];

function nacti() {
  Object.keys(DILY).forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/balrog/' + n + '.webp?v=' + BUILD;
    obr[n] = i;
  });
}
function el(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}
function postav() {
  cv = el(
    'canvas',
    'position:fixed;inset:0;width:100vw;height:100vh;z-index:1000;background:#000;touch-action:none'
  );
  ctx = cv.getContext('2d');
  document.body.appendChild(cv);
  // tlačítka (hlavně pro dotyk)
  pomoc = el(
    'div',
    'position:fixed;left:0;right:0;bottom:10px;z-index:1001;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;' +
      'font:16px Georgia,serif;user-select:none'
  );
  const tl = (text, dolu, nahoru) => {
    const b = el(
      'button',
      'font:inherit;color:#ffd9a0;background:#3a1a08cc;border:1px solid #8a4a14;border-radius:8px;padding:10px 14px;' +
        'touch-action:none;cursor:pointer',
      text
    );
    b.onpointerdown = e => {
      e.preventDefault();
      dolu();
    };
    if (nahoru) b.onpointerup = b.onpointerleave = b.onpointercancel = nahoru;
    pomoc.appendChild(b);
  };
  tl(
    '◀',
    () => (klavesy.ArrowLeft = 1),
    () => (klavesy.ArrowLeft = 0)
  );
  tl(
    '▶',
    () => (klavesy.ArrowRight = 1),
    () => (klavesy.ArrowRight = 0)
  );
  tl('Ovládáš: Balrog', prepni);
  prepinac = pomoc.lastChild;
  tl('Bič / Kousnutí', bic);
  tl('Oheň', ohen);
  tl('Křídla', kridla);
  tl('Skok / Vzlet', skok);
  tl('Zpět na mapu', ereborClose);
  document.body.appendChild(pomoc);
}
export function ereborOpen() {
  ac();
  nacti();
  drakNacti();
  if (!cv) postav();
  cv.style.display = pomoc.style.display = '';
  S.ereborOpen = true;
  aktivni = 'balrog';
  drakReset(0.72);
  if (prepinac) prepinac.textContent = 'Ovládáš: Balrog';
  Object.assign(B, {
    x: 0.3,
    smer: 1,
    sx: 1,
    nakl: 0,
    otoc: -1,
    novy: 1,
    vlna: -1,
    krok: 0,
    jde: 0,
    bic: -1,
    ohen: -1,
    kridla: -1,
    skok: -1,
    otres: 0
  });
  castice.length = 0;
  posl = 0;
  requestAnimationFrame(smycka);
}
export function ereborClose() {
  S.ereborOpen = false;
  if (cv) cv.style.display = pomoc.style.display = 'none';
  Object.keys(klavesy).forEach(k => (klavesy[k] = 0));
}
/* ---- akce ---- */
function prepni() {
  aktivni = aktivni === 'balrog' ? 'drak' : 'balrog';
  if (prepinac) prepinac.textContent = aktivni === 'balrog' ? 'Ovládáš: Balrog' : 'Ovládáš: Drak';
}
function zvuk(k) {
  try {
    sfx[k]();
  } catch (e) {
    varuj('erebor/zvuk', e);
  }
}
function bic() {
  if (aktivni === 'drak') return drakAkce('kous') && zvuk('troll');
  if (B.bic >= 0 && B.bic < 0.5) return;
  B.bic = 0;
  try {
    sfx.whip();
  } catch (e) {
    varuj('erebor/bic', e);
  }
}
function ohen() {
  if (aktivni === 'drak') return drakAkce('ohen') && setTimeout(() => zvuk('fire'), 450);
  if (B.ohen >= 0 && B.ohen < 0.6) return;
  B.ohen = 0;
  try {
    sfx.fire();
  } catch (e) {
    varuj('erebor/ohen', e);
  }
}
function skok() {
  if (aktivni === 'drak') return drakAkce('let');
  if (B.skok >= 0) return;
  B.skok = 0;
}
function kridla() {
  if (aktivni === 'drak') return drakAkce('kridla');
  if (B.kridla >= 0 && B.kridla < 0.9) return;
  B.kridla = 0;
}
addEventListener(
  'keydown',
  e => {
    if (!S.ereborOpen) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    klavesy[e.code] = 1;
    if (e.repeat) return;
    if (e.code === 'Escape') ereborClose();
    else if (e.code === 'Space') bic();
    else if (e.code === 'KeyF') ohen();
    else if (e.code === 'KeyW' || e.code === 'ArrowUp') kridla();
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') skok();
    else if (e.code === 'Tab' || e.code === 'Digit1' || e.code === 'Digit2') {
      if (e.code === 'Tab' || (e.code === 'Digit1') !== (aktivni === 'balrog')) prepni();
    }
  },
  true
);
addEventListener(
  'keyup',
  e => {
    if (!S.ereborOpen) return;
    e.stopImmediatePropagation();
    klavesy[e.code] = 0;
  },
  true
);

/* ---- pomocné křivky ---- */
const hlad = x => x * x * (3 - 2 * x);
/* skok (Shift): v podřepu se rozmáchne křídly nahoru (0–0,28 s), máchnutím dolů se odrazí (0,28–0,42 s),
   ve vzduchu křídla zase pomalu zvedne (plachtí), dopad 0,95 s a dopérování do 1,2 s.
   kr = poloha křídel: 1 rozmáchnutá nahoru, −1 máchnutá dolů */
const SKOK = 1.2,
  ROZMACH = 0.28,
  ODRAZ = 0.42,
  DOPAD = 0.95;
function skokStav(f) {
  if (f < 0) return { drep: 0, vyska: 0, let: 0, kr: 0 };
  const o = x => hlad(Math.max(0, Math.min(1, x)));
  if (f < ROZMACH) return { drep: o(f / ROZMACH), vyska: 0, let: 0, kr: o(f / ROZMACH) };
  if (f < DOPAD) {
    const p = Math.max(0, (f - 0.3) / (DOPAD - 0.3)),
      v = Math.sin(p * Math.PI),
      dolu = o((f - ROZMACH) / (ODRAZ - ROZMACH));
    return {
      drep: 1 - dolu,
      vyska: v,
      let: v,
      kr: f < ODRAZ ? 1 - 2 * dolu : mezi(-1, 0.25, o((f - ODRAZ) / 0.35))
    };
  }
  const p = (f - DOPAD) / (SKOK - DOPAD);
  return { drep: Math.sin(p * Math.PI) * (1 - p * 0.3), vyska: 0, let: 0, kr: 0.25 * (1 - p) };
}
const mezi = (a, b, x) => a + (b - a) * x;
/* průběh švihu bičem (0 → 1,1 s): napřáhnutí, prásknutí, dokmitání */
function svih(f) {
  if (f < 0) return 0;
  if (f < 0.28) return mezi(0, -0.18, hlad(f / 0.28));
  if (f < 0.4) return mezi(-0.18, 0.12, hlad((f - 0.28) / 0.12));
  if (f < 1.1) return 0.12 * Math.cos(((f - 0.4) / 0.7) * Math.PI * 2.5) * (1 - (f - 0.4) / 0.7);
  return 0;
}

/* ---- částice (jiskry a plameny) ---- */
function castice_(x, y, vx, vy, r, zivot, barva) {
  if (castice.length > 500) return;
  castice.push({ x, y, vx, vy, r, t: 0, d: zivot, b: barva });
}
// bod z plátna vrstev → obrazovka (podle aktuální polohy Balroga, bez natočení dílů)
let mapa = null;
function naObr(px, py) {
  const [ox, oy, k, sx, sy] = mapa;
  return [ox + (px - SPR_W / 2) * k * sx, oy + (py - SPR_H) * k * sy];
}

/* ---- kreslení dílu kolem kloubu ---- */
function dil(n, uhel, sx = 1, sy = 1, dx = 0, dy = 0) {
  const i = obr[n],
    d = DILY[n],
    [kx, ky] = KLOUB[n];
  if (!i || !i.complete || !i.naturalWidth) return;
  ctx.save();
  ctx.translate(kx + dx, ky + dy);
  ctx.rotate(uhel);
  ctx.scale(sx, sy);
  ctx.translate(-kx, -ky);
  ctx.drawImage(i, d[0], d[1], d[2], d[3]);
  ctx.restore();
}
function vKloubu(n, uhel, fn) {
  const [kx, ky] = KLOUB[n];
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(uhel);
  ctx.translate(-kx, -ky);
  fn();
  ctx.restore();
}

/* ---- pozadí: síň pod Osamělou horou, hromady zlata ---- */
function pozadi(w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#07060a');
  g.addColorStop(0.6, '#1a1208');
  g.addColorStop(1, '#2b1d08');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // sloupy trpasličí síně
  for (let i = 0; i < 7; i++) {
    const x = ((i + 0.5) / 7) * w,
      sw = w * 0.045;
    const gs = ctx.createLinearGradient(x - sw, 0, x + sw, 0);
    gs.addColorStop(0, 'rgba(0,0,0,0)');
    gs.addColorStop(0.5, 'rgba(70,58,40,.35)');
    gs.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gs;
    ctx.fillRect(x - sw, 0, 2 * sw, h * 0.85);
  }
  // hromady zlata
  const hromada = (cx, sirka, vyska) => {
    const gz = ctx.createRadialGradient(cx, h, 0, cx, h, sirka);
    gz.addColorStop(0, 'rgba(255,200,80,.55)');
    gz.addColorStop(0.5, 'rgba(190,130,30,.35)');
    gz.addColorStop(1, 'rgba(90,60,10,0)');
    ctx.fillStyle = gz;
    ctx.beginPath();
    ctx.ellipse(cx, h, sirka, vyska, 0, Math.PI, 0);
    ctx.fill();
  };
  hromada(w * 0.15, w * 0.3, h * 0.22);
  hromada(w * 0.85, w * 0.32, h * 0.26);
  hromada(w * 0.5, w * 0.45, h * 0.14);
  // třpyt zlata
  for (let i = 0; i < 40; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * w,
      y = h - (Math.sin(i * 37.3) * 0.5 + 0.5) * h * 0.18,
      a = Math.max(0, Math.sin(t * 2 + i * 1.7)) * 0.8;
    ctx.fillStyle = 'rgba(255,240,170,' + a.toFixed(2) + ')';
    ctx.fillRect(x, y, 2, 2);
  }
}

/* ---- jeden snímek ---- */
function smycka(now) {
  if (!S.ereborOpen) return;
  requestAnimationFrame(smycka);
  try {
    snimek(now);
  } catch (e) {
    varuj('erebor/snimek', e);
  }
}
function snimek(now) {
  const dt = posl ? Math.min(0.05, (now - posl) / 1000) : 1 / 60;
  posl = now;
  t += dt;
  const dpr = Math.min(2, devicePixelRatio || 1),
    w = innerWidth,
    h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // pohyb
  const vlevo = klavesy.ArrowLeft || klavesy.KeyA,
    vpravo = klavesy.ArrowRight || klavesy.KeyD,
    smer = (vpravo ? 1 : 0) - (vlevo ? 1 : 0);
  const smerB = aktivni === 'balrog' ? smer : 0,
    smerD = aktivni === 'drak' ? smer : 0;
  B.jde += ((smerB ? 1 : 0) - B.jde) * Math.min(1, dt * 6);
  /* otočení (0,4 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne; během otáčení stojí na místě */
  if (smerB && smerB !== B.smer && B.otoc < 0) {
    B.otoc = 0;
    B.novy = smerB;
  }
  if (B.otoc >= 0) {
    B.otoc += dt;
    if (B.otoc >= OTOC / 2) B.smer = B.novy;
    if (B.otoc >= OTOC) B.otoc = -1;
  } else if (smerB) B.x = Math.max(0.15, Math.min(0.85, B.x + smerB * dt * 0.12));
  B.sx = B.smer * (1 - (2 / 3) * (B.otoc >= 0 ? 1 - Math.abs(1 - (2 * B.otoc) / OTOC) : 0));
  // náklon do chůze (B.nakl: −1 doleva … 1 doprava, plynule)
  B.nakl += (B.smer * B.jde - B.nakl) * Math.min(1, dt * 5);
  B.krok += dt * 5.5 * B.jde;
  if (B.bic >= 0 && (B.bic += dt) > 1.1) B.bic = -1;
  if (B.ohen >= 0 && (B.ohen += dt) > 1.6) B.ohen = -1;
  if (B.kridla >= 0 && (B.kridla += dt) > 1.4) B.kridla = -1;
  const predSkokem = B.skok;
  if (B.skok >= 0 && (B.skok += dt) > SKOK) B.skok = -1;
  B.otres = Math.max(0, B.otres - dt * 3);
  if (B.vlna >= 0 && (B.vlna += dt) > VLNA) B.vlna = -1;

  // otřes obrazovky při prásknutí bičem
  const ot = B.otres * 10;
  ctx.save();
  if (ot) ctx.translate((Math.random() - 0.5) * ot, (Math.random() - 0.5) * ot);
  pozadi(w, h);
  // drak (za Balrogem)
  B.otres = Math.max(B.otres, drakKresli({ ctx, w, h, t, dt, smer: smerD, castice: castice_ }));

  // Balrog
  const k = Math.min(h * 0.66, w * 0.42) / SPR_H,
    dech = Math.sin(t * 1.7),
    sk = skokStav(B.skok),
    hup = Math.abs(Math.sin(B.krok)) * B.jde * (1 - sk.let),
    ox = w * B.x,
    oy = h * 0.96 - hup * 14 - sk.vyska * h * 0.28,
    sy = 1 - 0.07 * sk.drep; // přikrčení / pružení při dopadu
  mapa = [ox, oy, k, B.sx, sy];
  // záře pod Balrogem
  const gz = ctx.createRadialGradient(ox, h * 0.95, 0, ox, h * 0.95, w * 0.3);
  gz.addColorStop(0, 'rgba(255,90,10,.35)');
  gz.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = gz;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(B.nakl * 0.045); // náklon do chůze (kolem nohou)
  ctx.scale(k * B.sx, k * sy);
  ctx.translate(-SPR_W / 2, -SPR_H);

  // úhly dílů
  const fk =
      (B.kridla >= 0 ? Math.sin((B.kridla / 1.4) * Math.PI * 2) * Math.sin((B.kridla / 1.4) * Math.PI) : 0) +
      -sk.kr * 1.3, // skok: kladné kr = křídla nahoru nad hlavu (úhel opačně než rozmáchnutí do stran)
    kridloL = -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3)) - fk * 0.28 - hup * 0.03 + B.jde * 0.05,
    kridloP = 0.03 + 0.035 * (0.5 + 0.5 * Math.sin(t * 1.3 + 0.3)) + fk * 0.28 + hup * 0.03 + B.jde * 0.05,
    sv = B.bic >= 0 ? svih(B.bic) : 0,
    bicU = 0.025 * Math.sin(t * 2.1) + sv,
    rukaU = sv * 0.25, // ruka s křídlem se při švihu trochu pohne
    nohaL = Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) - sk.let * 0.18,
    nohaP = -Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) + sk.let * 0.18,
    ocasU = 0.05 * Math.sin(t * 1.1) + Math.sin(B.krok * 0.5) * 0.05 * B.jde,
    fo = B.ohen >= 0 ? Math.sin(Math.min(1, B.ohen / 1.6) * Math.PI) : 0,
    // při chrlení ohně hlava míří tlamou po směru a trochu přejíždí plamenem
    hlavaU =
      0.025 * Math.sin(t * 0.9) * (1 - fo) +
      B.jde * 0.07 * (1 - fo) + // hlava po směru chůze (obrázek je zrcadlený, kladný úhel = dopředu)
      fo * (0.15 + 0.05 * Math.sin(B.ohen * 5)),
    hlavaY = -3 * dech + fo * 10 + sk.drep * 8;
  // oheň na hlavě – kreslí se za hlavou i tělem (spodek plamene je schovaný, při pohybu nevznikne mezera)
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    const pl = 1 + 0.05 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 13.1) + fo * 0.35;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 9);
    dil('ohen', 0.03 * Math.sin(t * 3.1), pl * (1 + 0.02 * Math.sin(t * 5)), pl);
  });
  ctx.restore();

  dil('ocas', ocasU);
  dil('kridlo_prave', kridloP);
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', nohaL);
  dil('noha_prava', nohaP);
  // levé křídlo s rukou a bičem
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    dil('kridlo_leve', 0);
    dil('bic', bicU);
  });
  // hlava
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    dil('hlava', 0);
  });
  ctx.restore();
  ctx.restore(); // konec Balroga

  // částice: žhavé uhlíky z ohně na hlavě
  const hlavaBod = naObr(KLOUB.ohen[0], KLOUB.ohen[1] - 160);
  if (Math.random() < dt * 30)
    castice_(
      hlavaBod[0] + (Math.random() - 0.5) * 120 * k,
      hlavaBod[1],
      (Math.random() - 0.5) * 30,
      -60 - Math.random() * 80,
      2 + Math.random() * 3,
      1 + Math.random(),
      0
    );
  // chrlení ohně z tlamy
  if (fo > 0.15) {
    // tlama natočená s hlavou kolem krku; plamen letí tam, kam hlava míří
    const [kx, ky] = KLOUB.hlava,
      c = Math.cos(hlavaU),
      sn = Math.sin(hlavaU),
      mx = TLAMA[0] - kx,
      my = TLAMA[1] - ky,
      [tx, ty] = naObr(kx + mx * c - my * sn, ky + mx * sn + my * c + hlavaY),
      smer = 0.6 - hlavaU * 2.6; // úhel letu pod vodorovnou
    for (let i = 0; i < 6; i++) {
      const u = smer + (Math.random() - 0.5) * 0.35,
        v = (300 + Math.random() * 350) * fo;
      castice_(
        tx,
        ty,
        B.smer * Math.cos(u) * v,
        Math.sin(u) * v,
        14 + Math.random() * 22,
        0.5 + Math.random() * 0.4,
        1
      );
    }
  }
  // dopad po skoku: otřes a jiskry od nohou
  if (predSkokem >= 0 && predSkokem < DOPAD && B.skok >= DOPAD) {
    B.otres = Math.max(B.otres, 0.6);
    const [nx, ny] = naObr(SPR_W / 2, SPR_H - 40);
    for (let i = 0; i < 30; i++)
      castice_(
        nx + (Math.random() - 0.5) * 300 * k,
        ny,
        (Math.random() - 0.5) * 400,
        -Math.random() * 160,
        2 + Math.random() * 3,
        0.4 + Math.random() * 0.5,
        0
      );
  }
  // prásknutí: jiskry ze špičky bice
  if (B.bic >= 0.36 && B.bic < 0.36 + dt) {
    B.otres = 1;
    B.vlna = 0;
    const [bx, by] = naObr(KONEC_BICE[0], KONEC_BICE[1]);
    for (let i = 0; i < 40; i++) {
      const u = Math.random() * Math.PI * 2,
        r = 80 + Math.random() * 300;
      castice_(
        bx,
        by,
        Math.cos(u) * r,
        Math.sin(u) * r - 100,
        2 + Math.random() * 4,
        0.4 + Math.random() * 0.6,
        0
      );
    }
  }
  // tlaková vlna biče (jako v Morii a Khazad-dûmu): bílý kruh se rozepne od Balroga a zlatý dozvuk
  if (B.vlna >= 0) {
    const q = B.vlna / VLNA,
      [vx, vy] = naObr(850, 900),
      R = 950 * k * (0.25 + 0.75 * (1 - (1 - q) * (1 - q)));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - q) * 0.9;
    ctx.lineWidth = 16 * (1 - q) + 2;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(vx, vy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = (1 - q) * 0.5;
    ctx.lineWidth = 34 * (1 - q) + 4;
    ctx.strokeStyle = '#ffb040';
    ctx.beginPath();
    ctx.arc(vx, vy, R * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    // vlna po zemi
    ctx.globalAlpha = (1 - q) * 0.6;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffd23a';
    ctx.beginPath();
    ctx.ellipse(mapa[0], h * 0.96, R * 1.3, R * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = castice.length - 1; i >= 0; i--) {
    const c = castice[i];
    c.t += dt;
    if (c.t >= c.d) {
      castice.splice(i, 1);
      continue;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += (c.b ? -40 : 30) * dt;
    const p = c.t / c.d,
      a = (1 - p) * (c.b ? 0.35 : 0.9),
      r = c.r * (c.b ? 1 + p * 2.5 : 1 - p * 0.5);
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
    g.addColorStop(0, 'rgba(255,230,150,' + a.toFixed(3) + ')');
    g.addColorStop(0.4, 'rgba(255,120,20,' + (a * 0.7).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(200,30,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - r, c.y - r, 2 * r, 2 * r);
  }
  ctx.restore();
  ctx.restore(); // otřes

  // popisky
  ctx.fillStyle = '#ffb060';
  ctx.font = 'bold 28px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.fillText('Erebor – ukázka animací Balroga a draka', w / 2, 40);
  ctx.font = '15px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ctx.fillText(
    'Tab – přepnout Balrog/drak · Šipky – chůze · Shift – skok/vzlet · Mezerník – bič/kousnutí · F – oheň · ' +
      'W – křídla · Esc – mapa',
    w / 2,
    66
  );
  ctx.fillStyle = '#ffd23a';
  ctx.fillText(
    'Ovládáš: ' + (aktivni === 'balrog' ? 'BALROGA' : 'DRAKA') + '   (vidí jen účet TEST)',
    w / 2,
    88
  );
}
