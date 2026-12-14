/* Erebor – drak složený z vrstev (obrazky/erebor/drak/, připravuje tools/drak_vrstvy.py) a jeho animace.
   Kreslí se do plátna scény Ereboru (erebor.js), které mu předá kontext, čas a ovládání. Na obrázku se
   drak dívá doleva. Akce: kousnutí, oheň, mávnutí křídly, vzlet. */
import { BUILD } from '../config.js';
import { DRAK_DILY } from './drak-dily.js';

const SPR_W = 1536,
  SPR_H = 1024; // spodek plátna = zem (drápy končí kolem y 1021)
/* klouby v souřadnicích plátna vrstev (1536 × 1024) – podle překryvu dílu s trupem */
const KLOUB = {
  trup: [800, 760], // dýchání
  hlava: [620, 520], // krk
  kridlo_leve: [540, 360],
  kridlo_prave: [900, 440],
  noha_leva_predni: [660, 670],
  noha_leva_zadni: [780, 735],
  noha_prava_predni: [905, 620],
  noha_prava_zadni: [1020, 620],
  ocas: [1040, 580]
};
const TLAMA = [468, 610];

const obr = {};
export function drakNacti() {
  Object.keys(DRAK_DILY).forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/drak/' + n + '.webp?v=' + BUILD;
    obr[n] = i;
  });
}
export const drakObrazky = () => Object.values(obr);
// po odchodu z Ereboru: zahodit díly draka a jejich rudé / zmenšené kopie (znovu se načtou při dalším vstupu)
export function drakUvolni() {
  for (const o of [obr, RUDA]) for (const k of Object.keys(o)) delete o[k];
  MALE.clear();
}
// předem připraví rudé kopie dílů (jinak by se tvořily až při prvním útoku a hra by škubla)
export function drakPriprav() {
  for (const [n, i] of Object.entries(obr)) if (i.complete && i.naturalWidth) rudaKopie(n, i);
}
// na telefonu bez filtru ztmavení vzdáleného draka (ctx.filter je tam pomalý)
const LEHKE = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
// stav draka; smer: −1 = doleva (jako na obrázku), 1 = doprava; sx = plynulé zrcadlení
export const D = {};
export function drakReset(x) {
  Object.assign(D, {
    x,
    smer: -1,
    sx: -1,
    otoc: -1,
    novy: -1,
    krok: 0,
    jde: 0,
    kous: -1,
    ohen: -1,
    kridla: -1,
    let: -1,
    vx: 0, // vodorovná rychlost ve vzduchu (obrazovky/s), nastavuje ji souboj
    zak: 0, // výška terénu pod nohama (podíl výšky obrazovky)
    omr: 0, // omráčení (s)
    pad: -1, // pád po stržení lanem: výška (podíl výšky skoku), −1 = nepadá
    padV: 0,
    zasah: 0, // záblesk po zásahu
    smrt: -1, // čas od smrti, −1 = žije
    vyska: 0, // poslední výška letu (pro stržení)
    // volný let řízený soubojem: vol = letí; y = výška nad podlahou (podíl h), z = hloubka 0 (vepředu)
    // … 1 (daleko vzadu – menší, tmavší, posouvá se pomaleji), mir = úhel plamene pod vodorovnou
    vol: false,
    y: 0,
    z: 0,
    mir: null,
    ocas: -1, // švih ocasem (s)
    strm: -1, // střemhlavý nálet shora (s) – pohyb řídí souboj, drak jen pózuje a rudne
    drap: -1, // úder drápem přední nohy (s): 0,5 s nápřah, pak úder
    ocasBod: null,
    udalosti: [] // 'kous' (cvaknutí čelistí), 'dopad' (přistání), 'srazen' (dopad po stržení)
  });
}
drakReset(0.7);

/* útoky mají zřetelný nápřah, aby měl hráč čas uskočit:
   drápy 0,5 s nápřah nohy, ocas 0,5 s nápřah, kousnutí 0,4 s stažení hlavy */
const OCAS = 1.1, // s, švih ocasem
  OCAS_N = 0.5, // nápřah ocasu
  DRAP = 1.05,
  DRAP_N = 0.5, // nápřah drápů
  KOUS_N = 0.4; // stažení hlavy před cvaknutím
const STRM = 1.35,
  STRM_N = 0.6,
  STRM_D = 0.85;
const OTOC = 0.2,
  KOUS = 0.95,
  OHEN = 2,
  KRIDLA = 1.2,
  LET = 2.6;
export function drakAkce(a) {
  if (D.smrt >= 0 || D.omr > 0 || D.pad >= 0) return false;
  if (a === 'ocas') {
    if (D.ocas >= 0) return false;
    D.ocas = 0;
    return true;
  }
  if (a === 'drap') {
    if (D.drap >= 0) return false;
    D.drap = 0;
    return true;
  }
  if (a === 'strmhlav') {
    D.strm = 0;
    return true;
  }
  if (a === 'kous' && D.kous < 0) D.kous = 0;
  else if (a === 'ohen' && D.ohen < 0) D.ohen = 0;
  else if (a === 'kridla' && D.kridla < 0) D.kridla = 0;
  else if (a === 'let' && D.let < 0) D.let = 0;
  else if (a === 'srazit') return false;
  else return false;
  return true;
}

const hlad = x => x * x * (3 - 2 * x);
const obl = (f, a, b) => Math.max(0, Math.min(1, (f - a) / (b - a))); // 0→1 mezi a a b
/* vzlet: v přikrčení se rozmáchne křídly nahoru, máchnutím dolů se odrazí do vzduchu, ve vzduchu mává
   (při každém máchnutí dolů ho to trochu nadzvedne), pak přistane a dopéruje.
   kr = poloha křídel: 1 nahoře, −1 dole */
const ROZMACH = 0.35,
  ODRAZ = 0.5,
  PRISTANI = 2.2;
function letStav(f) {
  if (f < 0) return { drep: 0, vyska: 0, vzduch: 0, kr: 0 };
  const obl_ = x => hlad(Math.max(0, Math.min(1, x)));
  if (f < ROZMACH) {
    const p = obl_(f / ROZMACH);
    return { drep: p, vyska: 0, vzduch: 0, kr: p };
  }
  if (f < PRISTANI) {
    const p = Math.max(0, (f - 0.38) / (PRISTANI - 0.38)),
      v = Math.min(1, Math.sin(p * Math.PI) * 1.4),
      kr = f < ODRAZ ? 1 - 2 * obl_((f - ROZMACH) / (ODRAZ - ROZMACH)) : -Math.cos((f - ODRAZ) * 9),
      drep = f < ODRAZ ? 1 - obl_((f - ROZMACH) / (ODRAZ - ROZMACH)) : 0;
    return { drep, vyska: Math.max(0, v - 0.05 * kr * Math.min(1, v * 3)), vzduch: Math.min(1, v * 2), kr };
  }
  const p = (f - PRISTANI) / (LET - PRISTANI);
  return { drep: Math.sin(p * Math.PI) * 0.8, vyska: 0, vzduch: 0, kr: 0.4 * Math.sin(p * Math.PI) };
}

/* zrudnutí části těla při nápřahu útoku (noha – drápy, ocas, hlava – kousnutí, celé tělo – nálet):
   přes díl se nakreslí jeho rudá kopie (předpřipravená jednou na pomocném plátně) */
const RUDA = {},
  rudy = {};
function rudaKopie(n, i) {
  if (RUDA[n]) return RUDA[n];
  const c = document.createElement('canvas');
  c.width = i.naturalWidth;
  c.height = i.naturalHeight;
  const x = c.getContext('2d');
  if (!x) return null;
  x.drawImage(i, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = '#ff2208';
  x.fillRect(0, 0, c.width, c.height);
  return (RUDA[n] = c);
}
// telefon: díly draka z předem zmenšených kopií (podle velikosti na displeji) – plynulejší kreslení
let FJ = 1;
const MALE = new Map();
function male(im) {
  if (FJ >= 0.9) return im;
  const f = Math.max(0.2, Math.round(FJ * 20) / 20),
    c = MALE.get(im);
  if (c && c.f === f) return c.c;
  const cc = document.createElement('canvas');
  cc.width = Math.max(1, Math.round(im.naturalWidth * f));
  cc.height = Math.max(1, Math.round(im.naturalHeight * f));
  const x = cc.getContext('2d');
  if (!x) return im;
  x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0, cc.width, cc.height);
  MALE.set(im, { c: cc, f });
  return cc;
}
function dil(ctx, n, uhel, sx = 1, sy = 1, dx = 0, dy = 0) {
  const i = obr[n],
    d = DRAK_DILY[n],
    [kx, ky] = KLOUB[n];
  if (!i || !i.complete || !i.naturalWidth) return;
  ctx.save();
  ctx.translate(kx + dx, ky + dy);
  ctx.rotate(uhel);
  ctx.scale(sx, sy);
  ctx.translate(-kx, -ky);
  ctx.drawImage(male(i), d[0], d[1], d[2], d[3]);
  const a = Math.max(rudy[n] || 0, rudy.vse || 0);
  if (a > 0.01) {
    const c = rudaKopie(n, i);
    if (c) {
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * Math.min(1, a);
      ctx.drawImage(c, d[0], d[1], d[2], d[3]);
      ctx.globalAlpha = ga;
    }
  }
  ctx.restore();
}

/* stržení lanem z letu: drak spadne z aktuální výšky; vrací true, když byl ve vzduchu */
export function drakSrazit() {
  if (D.smrt >= 0 || D.pad >= 0) return false;
  if (D.vol) {
    if (D.z > 0.4) return false; // vzadu na pozadí ho lano nedosáhne
    D.pad = 1;
  } else {
    if (D.vyska < 0.15) return false;
    D.pad = D.vyska;
  }
  D.padV = 0.5;
  D.let = -1;
  D.ohen = D.kous = D.ocas = D.drap = D.strm = -1;
  return true;
}
export const drakVeVzduchu = () => D.pad >= 0 || (D.vol ? D.y > 0.05 : D.vyska > 0.15);

/* jeden snímek draka. o = { ctx, w, h, t, dt, smer (−1/0/1 z ovládání), castice(x,y,vx,vy,r,zivot,typ) };
   vrací sílu otřesu obrazovky (dopad po vzletu, kousnutí) */
export function drakKresli(o) {
  const { ctx, w, h, t, dt } = o,
    zem = o.zem ?? h * 0.97, // výška podlahy na obrazovce
    svet = o.svet ?? 1, // šířka arény v obrazovkách
    teren = o.teren || (() => 0), // výška terénu (podíl h) v bodě x (obrazovky)
    kam = o.kam || 0; // posun kamery (pro parallaxu draka v hloubce)
  if (D.smrt >= 0) D.smrt += dt;
  D.omr = Math.max(0, D.omr - dt);
  D.zasah = Math.max(0, D.zasah - dt);
  let otres = 0,
    smer = o.smer;
  if (D.smrt >= 0 || D.omr > 0 || D.pad >= 0) smer = 0;
  // pohyb a časovače
  D.jde += ((smer ? 1 : 0) - D.jde) * Math.min(1, dt * 5);
  /* otočení (0,2 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne. Během otáčení stojí na místě. */
  if (smer && smer !== D.smer && D.otoc < 0) {
    D.otoc = 0;
    D.novy = smer;
  }
  if (D.otoc >= 0) {
    D.otoc += dt;
    if (D.otoc >= OTOC / 2) D.smer = D.novy;
    if (D.otoc >= OTOC) D.otoc = -1;
  } else if (smer && !D.vol) D.x = Math.max(0.25, Math.min(svet - 0.25, D.x + smer * dt * 0.1));
  D.sx = D.smer;
  const zuz = D.otoc >= 0 ? 1 - Math.abs(1 - (2 * D.otoc) / OTOC) : 0; // 0 → 1 (v půlce) → 0
  if (D.vol) D.jde = 0;
  D.krok += dt * 6 * D.jde;
  const predOcas = D.ocas;
  if (D.ocas >= 0 && (D.ocas += dt) > OCAS) D.ocas = -1;
  if (D.strm >= 0 && (D.strm += dt) > STRM) D.strm = -1;
  const predDrap = D.drap;
  if (D.drap >= 0 && (D.drap += dt) > DRAP) D.drap = -1;
  const predLetem = D.let,
    predKous = D.kous;
  if (D.kous >= 0 && (D.kous += dt) > KOUS) D.kous = -1;
  if (D.ohen >= 0 && (D.ohen += dt) > OHEN) D.ohen = -1;
  if (D.kridla >= 0 && (D.kridla += dt) > KRIDLA) D.kridla = -1;
  if (D.let >= 0 && (D.let += dt) > LET) D.let = -1;

  let L = letStav(D.let);
  // volný let: mává křídly; pád po stržení lanem: padá k zemi a přitom se přiblíží dopředu
  if (D.vol) {
    if (D.pad >= 0) {
      D.padV += 3.2 * dt;
      D.y -= D.padV * dt * 0.45;
      D.z = Math.max(0, D.z - dt * 2);
      if (D.y <= 0) {
        D.y = 0;
        D.z = 0;
        D.pad = -1;
        D.vol = false; // leží na zemi
        D.omr = 3;
        otres = 1.2;
        D.udalosti.push('srazen');
      }
    }
    // nálet: při nápřahu křídla vysoko nahoře, při vrhu přitažená
    const krStrm =
      D.strm >= 0 && D.strm < STRM_D ? (D.strm < STRM_N ? 0.9 + 0.1 * Math.sin(t * 12) : 0.55) : null;
    L = D.vol
      ? {
          drep: 0,
          vyska: 0,
          vzduch: 1,
          kr: D.pad >= 0 ? 0.7 + 0.2 * Math.sin(t * 20) : (krStrm ?? Math.sin(t * 6.5))
        }
      : letStav(-1);
  } else if (D.pad >= 0) {
    D.padV += 3.2 * dt;
    D.pad -= D.padV * dt;
    if (D.pad <= 0) {
      D.pad = -1;
      D.omr = 2.6;
      otres = 1.2;
      D.udalosti.push('srazen');
      L = letStav(-1);
    } else L = { drep: 0, vyska: D.pad, vzduch: 1, kr: 0.7 + 0.2 * Math.sin(t * 20) };
  }
  D.vyska = L.vyska;
  // ve vzduchu letí k cíli (rychlost mu dává souboj)
  if (!D.vol && L.vzduch > 0 && D.pad < 0)
    D.x = Math.max(0.25, Math.min(svet - 0.25, D.x + D.vx * dt * L.vzduch));
  // terén pod nohama (hromady zlata) – plynule
  D.zak += (teren(D.x) - D.zak) * Math.min(1, dt * 6);
  const smrtF = D.smrt >= 0 ? hlad(Math.min(1, D.smrt / 1.4)) : 0,
    omrF = Math.min(1, D.omr * 2);
  // na telefonu kreslit ze zmenšených předloh (podle velikosti draka vepředu)
  FJ = LEHKE ? Math.min(1, ((h * 0.5) / 720) * Math.min(1.5, devicePixelRatio || 1) * 1.6) : 1;
  const kz = D.vol ? 1 - 0.62 * D.z : 1, // zmenšení v hloubce
    k = ((h * 0.5) / 720) * kz, // tělo draka (hlava–drápy, 720 px vrstev) = polovina výšky obrazovky
    dech = Math.sin(t * 1.4),
    hup = Math.abs(Math.sin(D.krok)) * D.jde * (1 - L.vzduch),
    // kousnutí: výpad dopředu
    fk =
      D.kous >= 0
        ? D.kous < KOUS_N
          ? -0.4 * hlad(D.kous / KOUS_N)
          : Math.sin(obl(D.kous, KOUS_N, KOUS) * Math.PI)
        : 0,
    /* drápy: nápřah = přední noha se zvedá dopředu nahoru (tělo se trochu stáhne zpět),
       úder = prudce dolů s výpadem dopředu, pak návrat */
    drapU =
      D.drap >= 0
        ? D.drap < DRAP_N
          ? 1.15 * hlad(D.drap / DRAP_N)
          : D.drap < DRAP_N + 0.1
            ? 1.15 - 1.45 * hlad((D.drap - DRAP_N) / 0.1)
            : -0.3 * (1 - hlad(obl(D.drap, DRAP_N + 0.1, DRAP)))
        : 0,
    fd =
      D.drap >= 0
        ? D.drap < DRAP_N
          ? -0.4 * hlad(D.drap / DRAP_N)
          : D.drap < DRAP_N + 0.1
            ? -0.4 + 1.4 * hlad((D.drap - DRAP_N) / 0.1)
            : 1 - hlad(obl(D.drap, DRAP_N + 0.1, DRAP))
        : 0,
    vypad = Math.max(0, fk) * 60 + fd * 70,
    // oheň: napřáhnutí hlavy (0–0,45 s), chrlení (0,45–1,7 s), návrat
    fo = D.ohen >= 0 ? obl(D.ohen, 0.45, 0.6) * (1 - obl(D.ohen, 1.6, 1.85)) : 0,
    napr = D.ohen >= 0 ? Math.sin(obl(D.ohen, 0, 0.45) * Math.PI * 0.5) * (1 - obl(D.ohen, 0.45, 0.6)) : 0,
    // v hloubce: posouvá se s kamerou pomaleji (parallaxa) a stojí výš (dál k obzoru)
    ox = w * D.x + (D.vol ? kam * 0.6 * D.z : 0),
    oy = D.vol
      ? zem - D.z * h * 0.32 - D.y * h * kz
      : zem - D.zak * h - hup * 8 - L.vyska * h * 0.3 + smrtF * h * 0.05,
    sy = 1 - 0.06 * L.drep,
    zrc = -D.sx * (1 - (2 / 3) * zuz); // obrázek kouká doleva: sx = −1 → bez zrcadlení; při otáčení užší
  const naObr = (px, py) => [ox + (px - vypad - SPR_W / 2) * k * zrc, oy + (py - SPR_H) * k * sy];

  // stín na zemi
  ctx.save();
  ctx.globalAlpha = D.vol ? 0.45 * Math.max(0, 1 - D.y * 2 - D.z * 2) : 0.45 * (1 - L.vyska * 0.6);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(ox, zem - D.zak * h, w * 0.2 * (1 - L.vyska * 0.4), h * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(ox, oy);
  if (smrtF) ctx.rotate(-Math.sign(zrc) * smrtF * 0.12); // smrt: sesune se a hlavou k zemi
  // v hloubce tmavší a méně syté (vzduch v síni); Safari filtr nezná – pak jen bez ztmavení
  if (D.vol && D.z > 0.02 && !LEHKE)
    ctx.filter = `brightness(${(1 - 0.5 * D.z).toFixed(2)}) saturate(${(1 - 0.4 * D.z).toFixed(2)})`;
  ctx.scale(k * zrc, k * sy);
  ctx.translate(-SPR_W / 2 - vypad, -SPR_H); // výpad: dopředu = doleva v obrázku

  // úhly
  const mav =
      D.kridla >= 0
        ? Math.sin((D.kridla / KRIDLA) * Math.PI * 3) * Math.sin((D.kridla / KRIDLA) * Math.PI)
        : 0,
    m = mav * 0.45 + L.kr * 0.5 - smrtF * 0.5,
    klid = 0.04 * Math.sin(t * 1.1),
    kridloL = klid + m, // levé křídlo je vlevo od ramene: kladný úhel = nahoru
    kridloP = -klid * 1.2 - m,
    sklKr = 1 - 0.12 * Math.max(0, -m), // při máchnutí dolů se křídlo zkrátí (perspektiva)
    f1 = Math.sin(D.krok) * 0.16 * D.jde * (1 - L.vzduch),
    nohy = L.vzduch * 0.25, // ve vzduchu nohy visí / přitahuje je
    // švih ocasem: nápřah dolů, prudký švih nahoru a zpět
    ocasSv =
      D.ocas >= 0
        ? D.ocas < OCAS_N
          ? 0.45 * hlad(D.ocas / OCAS_N)
          : D.ocas < OCAS_N + 0.2
            ? 0.45 - 1.35 * hlad((D.ocas - OCAS_N) / 0.2)
            : -0.9 * (1 - hlad(obl(D.ocas, OCAS_N + 0.2, OCAS)))
        : 0,
    ocasU =
      0.06 * Math.sin(t * 1.3) +
      0.05 * Math.sin(D.krok * 0.5) * D.jde +
      L.vzduch * 0.1 * Math.sin(t * 4) +
      ocasSv,
    hlavaU =
      0.03 * Math.sin(t * 0.8) * (1 - fo) +
      napr * 0.22 -
      fo * (0.05 + 0.05 * Math.sin(D.ohen * 4)) -
      fk * 0.14 +
      Math.max(0, drapU) * 0.12 - // při nápřahu drápů zvedne hlavu
      Math.max(0, fd) * 0.08 -
      omrF * (0.22 + 0.05 * Math.sin(t * 3)) - // omráčený: hlava klesne a motá se
      smrtF * 0.45;
  // jak moc zrudne útočící část: sílí s nápřahem a pulzuje, po úderu rychle zmizí
  const rud = (f, n) =>
    f >= 0 && f < n + 0.12
      ? (0.3 + 0.55 * Math.min(1, f / n)) *
        (0.85 + 0.15 * Math.sin(t * 30)) *
        (f > n ? 1 - (f - n) / 0.12 : 1)
      : 0;
  rudy.noha_leva_predni = rud(D.drap, DRAP_N);
  rudy.noha_prava_predni = rudy.noha_leva_predni * 0.6;
  rudy.ocas = rud(D.ocas, OCAS_N);
  rudy.hlava = rud(D.kous, KOUS_N);
  rudy.vse = rud(D.strm, STRM_N) * 0.75;
  const telo = () => {
    dil(ctx, 'kridlo_prave', kridloP, 1, sklKr);
    dil(ctx, 'ocas', ocasU);
    dil(ctx, 'noha_prava_zadni', -f1 * 0.8 - nohy);
    dil(ctx, 'noha_leva_zadni', f1 * 0.8 - nohy);
    dil(ctx, 'trup', 0, 1, 1 + 0.012 * dech);
    dil(ctx, 'noha_prava_predni', f1 + nohy * 0.6 + drapU * 0.25);
    dil(ctx, 'kridlo_leve', kridloL, 1, sklKr);
    dil(ctx, 'hlava', hlavaU, 1, 1, 0, -2 * dech);
    dil(ctx, 'noha_leva_predni', -f1 + nohy * 0.6 + drapU);
  };
  telo();
  if (D.zasah > 0) {
    // záblesk zásahu: tělo ještě jednou přičtené světlem
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.6, D.zasah * 3);
    telo();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // tělo a tlama pro souboj (souřadnice arény v pixelech)
  D.telo = naObr(800, 600);
  // krk (kolem něj se obtočí natažený bič): střed a osa od těla k hlavě
  D.krk = naObr(735, 520);
  D.krkOsa = [naObr(820, 540), naObr(640, 500)];
  D.k = k;
  {
    // obálka celého draka (křídla, nohy, ocas, hlava) pro zásah bičem
    const a = naObr(280, 120),
      b = naObr(1500, SPR_H);
    D.obal = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  }
  {
    // špička ocasu (natočená se švihem) – pro zásah
    const [ox2, oy2] = KLOUB.ocas,
      cu = Math.cos(ocasU),
      su = Math.sin(ocasU),
      dx2 = 1440 - ox2,
      dy2 = 600 - oy2;
    D.ocasBod = naObr(ox2 + dx2 * cu - dy2 * su, oy2 + dx2 * su + dy2 * cu);
  }
  if (predOcas >= 0 && predOcas < OCAS_N + 0.12 && D.ocas >= OCAS_N + 0.12) {
    otres = Math.max(otres, 0.5);
    D.udalosti.push('ocas');
  }

  // tlama natočená s hlavou → obrazovka; oheň letí po směru hlavy
  const [kx, ky] = KLOUB.hlava,
    c = Math.cos(hlavaU),
    s = Math.sin(hlavaU),
    mx = TLAMA[0] - kx,
    my = TLAMA[1] - ky,
    tx = kx + mx * c - my * s,
    ty = ky + mx * s + my * c - 2 * dech,
    [px, py] = naObr(tx, ty),
    dopr = Math.sign(zrc) || 1; // dopředu na obrazovce: −1 doleva (obrázek), zrcadlený doprava
  if (fo > 0.1) {
    const uhel = D.mir ?? 0.35 - hlavaU * 1.8; // úhel pod vodorovnou (hlava nahoru = plamen výš)
    const dosah = 1.5 * Math.max(1, h / 900);
    for (let i = 0; i < 16; i++) {
      const u = uhel + (Math.random() - 0.5) * 0.12,
        v = (600 + Math.random() * 320) * fo * kz * dosah, // dosah: plamen o 50 % delší (a s větší obrazovkou)
        vx = -dopr * Math.cos(u) * v,
        vy = Math.sin(u) * v,
        q = Math.random() * dt;
      o.castice(
        px + vx * q,
        py + vy * q,
        vx,
        vy,
        (7 + Math.random() * 9) * kz,
        0.9 + Math.random() * 0.45,
        1,
        D.z < 0.3 ? 'd' : ''
      );
    }
  }
  // dýmání z nozder v klidu
  if (D.ohen < 0 && D.smrt < 0 && Math.random() < dt * 4)
    o.castice(px, py - 20 * k, -dopr * 30, -40 - Math.random() * 40, 6 + Math.random() * 6, 1.4, 2);
  // kousnutí – cvaknutí čelistí
  D.tlamaBod = [px, py];
  if (predDrap >= 0 && predDrap < DRAP_N + 0.08 && D.drap >= DRAP_N + 0.08) {
    otres = Math.max(otres, 0.6);
    D.udalosti.push('drap');
    // drápy škrábnou o zem – jiskry a prach
    const [fx, fy] = naObr(330, 1010);
    for (let i = 0; i < 18; i++)
      o.castice(fx, fy, (Math.random() - 0.5) * 400, -Math.random() * 260, 2 + Math.random() * 3, 0.5, 0);
  }
  if (predKous >= 0 && predKous < KOUS_N && D.kous >= KOUS_N) {
    otres = 0.4;
    D.udalosti.push('kous');
  }
  // dopad po vzletu
  if (predLetem >= 0 && predLetem < PRISTANI && (D.let >= PRISTANI || D.let < 0)) {
    otres = 1;
    D.udalosti.push('dopad');
    for (let i = 0; i < 40; i++)
      o.castice(
        ox + (Math.random() - 0.5) * w * 0.3,
        zem - D.zak * h - h * 0.01,
        (Math.random() - 0.5) * 500,
        -Math.random() * 200,
        2 + Math.random() * 3,
        0.4 + Math.random() * 0.5,
        0
      );
  }
  return otres;
}
