/* Akční levely – jeden snímek: smyčka, logika pohybu, kamera a vykreslení scény (volá háčky levelu L). */
import { kresliTmu, pr } from '../ukoly/pravidla.js';
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { SET } from '../zaklad/nastaveni.js';
import { preskocSnimek, zamek30 } from '../zaklad/snimky.js';
import { RAF } from '../zaklad/diag.js';
import { varuj } from '../zaklad/util.js';
import { EXTR1 } from '../khazad/balrog-kresleni.js';
import { DOTYK, dotykTlacitka } from './ovladani.js';
import {
  bicBod,
  bicTw,
  KR,
  naObr,
} from '../balrog/kresba.js';
import { kresliPostavu } from '../balrog/postava.js';
import { lehkaZare } from '../balrog/kresba.js';
import { barvaEnchantu, bleskyEnchant, chuchvalec, siluetaBarvy } from '../zaklad/aura.js';
import { nasazenyEnchant } from '../ucet/predmety.js';
import { castice, castice_, kresliCastice, krokCastic, mihot, zare, zareSprite } from './castice.js';
import { G, soubojKrok } from './souboj.js';
import { hud, hudPanel, hudSvet, kresliPauzu } from './hud.js';
import {
  B,
  BIC,
  ctx,
  cv,
  DOPAD,
  ES,
  hlad,
  hotovo,
  klavesy,
  KLOUB,
  kresliNacitani,
  L,
  LANO_DRZ,
  LANO_HOD,
  LANO_KONEC,
  LANO_ODHAL,
  LANO_ROV,
  novaHra,
  obr,
  ODRAZ,
  OTOC,
  panel,
  pctx,
  pripraveno,
  SKOK,
  skokStav,
  SPR_H,
  SPR_W,
  TELO_B,
  TLAMA,
  VYS_SKOK,
  ZEM
} from './engine.js';
import { jeTest, lano, muze, zvuk } from './akce.js';
const UVOD_DRZ = 1, // s celá mapa, pak se přiblíží
  UVOD_ZOOM = 1; // s přiblížení
const MAV = 0.32; // trvání jednoho mávnutí křídel při levitaci (s)

/* ---- jeden snímek ---- */
/* lano: rovný bič (obrazky/erebor/balrog/bic_rovny.webp, připravuje tools/bic_rovny.py) natažený
   od ruky k cíli po kouscích; dokud není napnutý, vlní se */
function kresliLano(hx, hy, cx, cy, k, alfa, zalfa = alfa) {
  const im = obr.bic_rovny;
  if (!hotovo(im) || (alfa <= 0.01 && zalfa <= 0.01)) return;
  const L = Math.hypot(cx - hx, cy - hy),
    th = im.naturalHeight * k;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(cy - hy, cx - hx));
  // úsek u rukojeti je v obrázku tenký a průsvitný – přímka se kreslí z jednolité části biče
  const s0 = Math.round(im.naturalWidth * 0.16),
    sw = im.naturalWidth - s0,
    H0 = im.naturalHeight;
  if (alfa > 0.01) {
    ctx.globalAlpha = alfa;
    ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(ES.t * 23));
    ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
  }
  zareLana(im, s0, sw, H0, L, th, k, zalfa);
  ctx.restore();
}
// záře enchantu biče i na natažené (rovné) lano: obarvená silueta v kroužku kolem, plamínky a (+11) blesky; kreslí se v souřadnicích
// lana (osa x = bič od ruky k cíli)
function zareLana(im, s0, sw, H0, L, th, k, alfa) {
  const en = nasazenyEnchant('bic');
  if (en < 4 || globalThis.__botBezZare) return;
  const c = barvaEnchantu(en),
    G = siluetaBarvy(im, c),
    tl = (SPR_W / 430) * k,
    sc = G.naturalWidth / im.naturalWidth,
    puls = Math.min(1, c.a + 0.1) * (0.85 + 0.15 * Math.sin(ES.t * 7));
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alfa * 0.5 * puls;
  ctx.drawImage(G, s0 * sc, 0, sw * sc, H0 * sc, 0, -th / 2, L, th);
  const kr = lehkaZare() ? [8, 18] : [5, 10, 16, 22],
    n = lehkaZare() ? 6 : 12;
  ctx.globalAlpha = alfa * (lehkaZare() ? 0.14 : 0.1) * puls;
  for (const r of kr)
    for (let q = 0; q < n; q++) {
      const an = (q * Math.PI * 2) / n + r;
      ctx.drawImage(G, s0 * sc, 0, sw * sc, H0 * sc, Math.cos(an) * r * tl, -th / 2 + Math.sin(an) * r * tl, L, th);
    }
  // plamínky stoupají od biče
  ctx.globalAlpha = alfa;
  const N = lehkaZare() ? 8 : 18;
  for (let i = 0; i < N; i++) {
    const faze = (ES.t * 0.7 * (0.6 + ((i * 37) % 10) / 20) + i / N) % 1,
      x = L * (0.08 + 0.9 * ((i * 0.618) % 1)),
      al = Math.min(1, c.a * (c.modra ? 1 : 0.8)) * Math.sin(Math.PI * Math.min(1, faze * 1.3));
    if (al > 0.01) chuchvalec(ctx, x, -th * 0.3 - faze * th * 5, th * (1.8 - faze), faze, al, c);
  }
  if (c.modra)
    bleskyEnchant(ctx, ES.t, 3, false, null, L, L, tl, null, null, nh => {
      const x0 = L * (0.1 + 0.5 * nh(0)),
        B = [];
      for (let q = 0; q < 6; q++) B.push([x0 + (L * 0.3 * q) / 5, (nh(q + 4) - 0.5) * th * 1.6]);
      return B;
    });
}
/* konec nataženého biče dvakrát obtočený kolem dračího krku: smyčky kolmo na krk (od těla k hlavě),
   zadní půlky smyček jsou za krkem (tmavší), přední přes něj. Kreslí se pruhem rovného biče po kouscích.
   P = bod, kde bič na krk dosedl (začátek smyček), prog = jak daleko je obtočený (0–1). */
function kresliOvinuti(k, prog, alfa) {
  const im = obr.bic_rovny,
    g = L.krk();
  if (!hotovo(im) || !g || alfa <= 0.01 || prog <= 0) return;
  const { cx, cy, ux, uy, nx, ny, R, rozestup } = g,
    sirka = 0.38, // smyčka v perspektivě: jak moc se rozevře podél krku
    otacek = 2,
    N = Math.ceil(56 * otacek * prog),
    th = im.naturalHeight * k * 1.6,
    sw = im.naturalWidth,
    // od horního okraje přes přední stranu dolů, za krkem (neviditelně) zpět nahoru; každá další smyčka blíž k tělu
    bod = th_ => {
      const d = (th_ / (Math.PI * 2)) * rozestup,
        c = Math.cos(th_),
        sn = Math.sin(th_);
      return [cx + nx * R * c - ux * (R * sirka * sn + d), cy + ny * R * c - uy * (R * sirka * sn + d), sn];
    };
  const usek = (a, b, i, vzadu) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) return;
    ctx.save();
    ctx.translate(a[0], a[1]);
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    ctx.globalAlpha = alfa * (vzadu ? 0.55 : 1);
    const sx = sw * (0.4 + 0.3 * (i / N)), // prostřední, ještě silná část biče (ke konci tenčí)
      sl = Math.max(2, sw * 0.006);
    ctx.drawImage(im, sx, 0, sl, im.naturalHeight, 0, -th / 2, L + 1, th);
    if (!vzadu) {
      // rozžhavení jako u napnutého biče
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(ES.t * 23));
      ctx.drawImage(im, sx, 0, sl, im.naturalHeight, 0, -th / 2, L + 1, th);
    }
    ctx.restore();
  };
  const tmax = Math.PI * 2 * otacek * prog,
    body = [];
  for (let i = 0; i <= N; i++) body.push(bod((tmax * i) / N));
  // jen přední části – co je za krkem, z našeho pohledu vidět není
  for (let i = 0; i < N; i++) if (body[i][2] + body[i + 1][2] > -0.1) usek(body[i], body[i + 1], i, false);
}
const SNI = { posl: 0 };
export function smycka(now) {
  if (!S.ereborOpen) return;
  ES.rafE = requestAnimationFrame(smycka);
  if (preskocSnimek(SNI, now, false)) return; // telefon: na 120Hz displeji nekreslit dvakrát (baterie)
  try {
    snimek(now);
  } catch (e) {
    varuj('erebor/snimek', e);
  }
}
const FPS = { v: 60, js: 0, p: 0 };
function snimek(now) {
  const t0 = performance.now();
  const dt = ES.pauza ? 0 : ES.posl ? Math.min(0.05, (now - ES.posl) / 1000) : 1 / 60;
  ES.posl = now;
  ES.t += dt;
  KR.t = ES.t;
  // na telefonu menší rozlišení – plynulejší; úsporný režim (pomalé snímky / Kvalita: nízká) = 1×, vysoká = až 2×
  const dpr = Math.min(S.LQ ? 1 : DOTYK && SET.gr !== 2 ? 1.5 : 2, devicePixelRatio || 1);
  if (DOTYK) {
    ES.VW = cv.clientWidth || innerWidth;
    ES.VH = cv.clientHeight || ES.VW;
    if (G.rezim !== 'hra') G.rezim = 'hra'; // na dotyku jen souboj
    dotykTlacitka(B);
  } else {
    ES.VW = innerWidth;
    ES.VH = innerHeight;
  }
  const w = ES.VW,
    h = ES.VH;
  ES.SVET = L.svet(w, h);
  // otočení telefonu / změna okna uprostřed kola: pozice ve světě zůstanou na stejném místě mapy (jinak hráče přehodí jinam)
  if (ES.svetPred && Math.abs(ES.SVET * w - ES.svetPred * ES.wPred) > 0.5) {
    const r = (ES.SVET * w) / (ES.svetPred * ES.wPred);
    B.x *= ES.SVET / ES.svetPred;
    ES.kam *= r;
    L.zmenaMeritka(r);
  }
  ES.svetPred = ES.SVET;
  ES.wPred = w;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // telefon: předlohy Balroga zmenšit na ~1,6× velikosti na displeji (ostré, ale lehké na kreslení)
  KR.FJ = DOTYK ? Math.min(1, ((h * TELO_B * L.telo) / 964) * dpr * 1.6) : 1;
  if (ES.nacitani) {
    ES.nacitaniT += dt;
    if (!pripraveno() && ES.nacitaniT < 40) {
      // mapa levelu je už načtená: ukázat ji celou, díly Balroga se dotahují (potom se přiblíží k Balrogovi)
      if (L.nahled && L.obrazky().every(hotovo)) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        L.nahled(ctx, w, h);
        ctx.textAlign = 'center';
        ctx.font = '16px Georgia,serif';
        ctx.fillStyle = '#c9b090';
        ohFill(ctx, L.nacitani, w / 2, h - 28);
        return;
      }
      return kresliNacitani(w, h);
    }
    ES.nacitani = false;
    ES.uvodT = 0;
    ES.pohE = 0;
    novaHra();
  }
  ES.uvodT += dt;

  // pohyb
  const vlevo = klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3, // joystick na dotyku
    vpravo = klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3,
    smer = (vpravo ? 1 : 0) - (vlevo ? 1 : 0);
  const hraje = G.rezim === 'hra';
  S.ereborHraje = hraje && !G.konec && !ES.nacitani && !ES.pauza && !L.menu(); // joystick a tlačítka (zaklad/smycka.js)
  if (hraje) ES.aktivni = 'balrog';
  const smerB = ES.aktivni === 'balrog' && muze() ? smer : 0,
    smerD = hraje ? L.rizeni(dt, B, w, h, ES.SVET) : ES.aktivni === 'drak' ? smer : 0;
  B.jde += ((smerB ? 1 : 0) - B.jde) * Math.min(1, dt * 6);
  /* otočení (0,2 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne; během otáčení stojí na místě */
  if (smerB && smerB !== B.smer && B.otoc < 0) {
    B.otoc = 0;
    B.novy = smerB;
  }
  const kroku = smerB * dt * 0.36 * (1 + 0.05 * ((S.UP && S.UP.rychlost) | 0)) * L.rychlost; // 3× rychlejší než dřív; vylepšení Rychlost
  const vSkoku = B.skok >= 0;
  if (B.otoc >= 0) {
    B.otoc += dt;
    if (B.otoc >= OTOC / 2) B.smer = B.novy;
    if (B.otoc >= OTOC) B.otoc = -1;
    if (vSkoku) B.x = Math.max(0.15, Math.min(ES.SVET - 0.15, B.x + kroku)); // ve vzduchu se dá řídit i při otáčení
  } else if (smerB)
    // ve skoku se dá řídit vždy; při úskoku do strany jen napůl (úskok sám nese dopředu)
    B.x = Math.max(0.15, Math.min(ES.SVET - 0.15, B.x + (B.uskok && vSkoku ? kroku * 0.5 : kroku)));
  // úskok: rychlý výpad do strany během skoku (~0,55 výšky obrazovky), nejrychleji při odrazu
  if (B.uskok && B.skok >= 0.2 && B.skok < DOPAD) {
    const f = (B.skok - 0.2) / (DOPAD - 0.2),
      v = (1.5 + 1.2 * Math.cos(f * Math.PI)) * (h / w); // šířky obrazovky za s
    B.x = Math.max(0.15, Math.min(ES.SVET - 0.15, B.x + B.uskok * v * dt));
    if (Math.random() < dt * 40) {
      const [bx, by] = KR.mapa ? [KR.mapa[0], KR.mapa[1] - h * 0.12] : [B.x * w, h * 0.7];
      castice_(bx - B.uskok * h * 0.05, by, -B.uskok * 120, -30, 5 + Math.random() * 5, 0.5, 0, 'b');
    }
  }
  if (B.skok < 0 && !B.pada) B.uskok = 0;
  B.sx = B.smer * (1 - (2 / 3) * (B.otoc >= 0 ? 1 - Math.abs(1 - (2 * B.otoc) / OTOC) : 0));
  // náklon do chůze (B.nakl: −1 doleva … 1 doprava, plynule)
  B.nakl += ((B.uskok && B.skok >= 0 ? B.uskok * 2.6 : B.smer * B.jde) - B.nakl) * Math.min(1, dt * 8);
  B.krok += dt * 11 * B.jde; // rychlejší kroky k rychlejší chůzi
  if (B.bic >= 0 && (B.bic += dt * 1.5) > BIC) B.bic = -1; // švih 1,5× rychleji, ať jde spamovat
  if (B.ohen >= 0 && (B.ohen += dt) > 1.6) B.ohen = -1;
  if (B.kridla >= 0 && (B.kridla += dt) > 1.4) B.kridla = -1;
  const predSkokem = B.skok;
  if (B.skok >= 0 && (B.skok += dt * 2) > SKOK) B.skok = -1; // skok běží 2× rychleji
  if (B.mav >= 0 && (B.mav += dt) > MAV) B.mav = -1; // mávnutí křídel při levitaci
  B.otres = Math.max(0, B.otres - dt * 3);
  // svislý pohyb: výskok na plošinu, seskok, pád z hrany (B.zak = výška pod nohama, podíl h)
  const veSkoku = B.skok >= ODRAZ && B.skok < DOPAD,
    altNyni = B.zak + (veSkoku ? skokStav(B.skok).vyska * VYS_SKOK * L.skok : 0),
    // plošina se počítá i když nohy mezi snímky proletěly přes její horní desku (pomalý telefon)
    g = L.povrch(B.x, Math.max(altNyni, veSkoku ? B.altPred || 0 : 0), w, h);
  B.altPred = altNyni;
  if (B.lt) B.skok = -1;
  B.alt = altNyni; // výška nohou nad podlahou – souboj podle ní pozná přeskočení útoku
  // nejvyšší bod od odlepení od země (výška pádu pro poškození při dopadu)
  B.vrchol = B.skok >= 0 || B.pada || B.lt ? Math.max(B.vrchol || 0, altNyni) : B.zak;
  let dopadl = predSkokem >= 0 && predSkokem < DOPAD && B.skok >= DOPAD;
  if (veSkoku) {
    const alt = altNyni;
    if (B.skok > (ODRAZ + DOPAD) / 2 && alt <= g && g > B.zak) {
      B.zak = g; // doskočil na plošinu
      B.skok = DOPAD;
      dopadl = true;
    }
  } else if (dopadl && g < B.zak - 0.02) {
    // seskočil z plošiny: místo dopadu padá dál
    dopadl = false;
    B.skok = -1;
    B.pada = true;
    B.vz = -1.6;
    B.padOd = B.zak;
  }
  if (B.lt) {
    // levitace: každé mávnutí zvedne, mezi mávnutími pomalu klesá; po dosednutí na plochu přistane
    dopadl = false;
    B.ltV -= 2.6 * dt; // bez plachtění: rychlý pád, každé mávnutí ho jen na chvilku zadrží
    B.zak = Math.min(2, B.zak + B.ltV * dt);
    if (B.zak <= g && B.ltV <= 0) {
      B.zak = g;
      B.lt = false;
      B.ltV = 0;
      B.skok = DOPAD;
      dopadl = true;
    }
  }
  if (B.pada) {
    B.vz -= 12 * dt; // pád odpovídá 2× rychlejšímu skoku
    B.zak += B.vz * dt;
    if (B.zak <= g) {
      B.zak = g;
      B.pada = false;
      if (B.padOd - g > 0.05) {
        B.skok = DOPAD; // dopérování
        dopadl = true;
      }
    }
  } else if (!veSkoku && !B.lt) {
    if (g < B.zak - 0.02) {
      B.pada = true; // sešel z hrany
      B.vz = 0;
      B.padOd = B.zak;
    } else B.zak = g;
  }
  if (ES.lanoBuf > 0) {
    ES.lanoBuf -= dt;
    if (B.bic < 0 && B.lano < 0) lano();
  }
  if (B.lano >= 0) {
    const pred = B.lano;
    B.lano += dt;
    // minul: bič se vrátí a konec; chycený: po přitažení se bič znovu objeví švihem (zvuk 'whip' hraje jen jednou, od stisku Q)
    if (!B.lanoChyt && B.lano >= LANO_HOD + LANO_ROV && pred >= LANO_HOD) B.lano = -1;
    if (B.lano >= LANO_KONEC) B.lano = -1;
  }
  // na plošině stojí kousek v pozadí (menší), na rovině vepředu
  B.hl += (((B.lt ? g : B.zak) > 0.01 && !B.pada ? 1 : 0) - B.hl) * Math.min(1, dt * 6);

  // otřes obrazovky při prásknutí bičem
  const ot = B.otres * 10;
  ctx.save();
  if (ot) ctx.translate((Math.random() - 0.5) * ot, (Math.random() - 0.5) * ot);
  // kamera za ovládanou postavou
  const cx = L.kamera(B, ES.aktivni, hraje);
  const cil = Math.max(0, Math.min(ES.SVET - 1, cx)) * w;
  ES.kam += (cil - ES.kam) * Math.min(1, dt * 4);
  ES.kamY += (L.kameraY(B, h, ES.aktivni === 'balrog' && hraje) - ES.kamY) * Math.min(1, dt * 4);
  const zem = h * ZEM;
  // úvod: celá mapa, po 1 s se za další sekundu přiblíží k Balrogovi; editor vždy vidí celou mapu
  ES.T = null;
  const ram = L.uvodRam ? L.uvodRam(w, h) : null;
  if (ram) {
    const edit = !!(L.editor && L.editor.on()),
      u = Math.max(0, Math.min(1, (ES.uvodT - UVOD_DRZ) / UVOD_ZOOM)),
      ei = u * u * (3 - 2 * u),
      cilE = edit ? 0 : ei;
    ES.pohE = ES.uvodT < UVOD_DRZ + UVOD_ZOOM ? cilE : ES.pohE + (cilE - ES.pohE) * Math.min(1, dt * 6);
    if (ES.pohE < 0.999) {
      const z0 = Math.min(w / ram.w, h / ram.h),
        px = ram.x - ES.kam,
        py = ram.y + ES.kamY,
        e = ES.pohE,
        z = Math.pow(z0, 1 - e),
        tx = ((w - ram.w * z0) / 2 - z0 * px) * (1 - e),
        ty = ((h - ram.h * z0) / 2 - z0 * py) * (1 - e);
      ES.T = { z, x: tx, y: ty };
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(tx, ty);
      ctx.scale(z, z);
    }
  }
  const o = {
    ctx,
    w,
    h,
    t: ES.t,
    dt,
    zem,
    kam: ES.kam,
    kamY: ES.kamY,
    SVET: ES.SVET,
    B,
    castice,
    castice_,
    smerD,
    bTelo: null
  };
  L.pozadi(o);
  ctx.save();
  ctx.translate(-ES.kam, ES.kamY); // svět (postavy, částice, světlo) v souřadnicích arény
  KR.mSvet = ctx.getTransform ? ctx.getTransform() : null;
  L.svetKresli(o);

  // Balrog
  const k = ((h * TELO_B * L.telo) / 964) * (1 - 0.15 * B.hl), // tělo na vrstvách: hlava (y 568) až chodidla (~1532)
    dech = Math.sin(ES.t * 1.7),
    sk = B.lt
      ? { drep: 0, vyska: 0, let: 1, kr: B.mav >= 0 ? 0.9 * Math.cos((B.mav / MAV) * Math.PI * 2) + 0.15 : 0.3 + 0.15 * Math.sin(ES.t * 5) }
      : B.pada
        ? { drep: 0, vyska: 0, let: 1, kr: 0.5 }
        : skokStav(B.skok),
    hup = Math.abs(Math.sin(B.krok)) * B.jde * (1 - sk.let),
    ox = w * B.x,
    oy = zem - B.zak * h - hup * h * 0.007 - sk.vyska * VYS_SKOK * L.skok * h,
    sy = 1 - 0.07 * sk.drep; // přikrčení / pružení při dopadu
  KR.mapa = [ox, oy, k, B.sx, sy];
  // natažený bič: ruka, cíl (krk draka), zásah ve chvíli, kdy špička doletí
  ES.lanoRuka = null;
  if (B.lano >= 0) {
    const [kx, ky] = KLOUB.kridlo_leve,
      u = ES.kridloLposl,
      [rx, ry] = [529 - kx, 977 - ky],
      ruka = naObr(kx + rx * Math.cos(u) - ry * Math.sin(u), ky + rx * Math.sin(u) + ry * Math.cos(u)),
      dosah = (hotovo(obr.bic_rovny) ? obr.bic_rovny.naturalWidth : 4850) * k;
    ES.lanoRuka = ruka;
    const cilD = () => L.lanoCil(ruka, dosah, B);
    if (!B.lanoCil) {
      let [cx, cy] = cilD();
      const d = Math.hypot(cx - ruka[0], cy - ruka[1]);
      if (d > dosah) {
        cx = ruka[0] + ((cx - ruka[0]) / d) * dosah;
        cy = ruka[1] + ((cy - ruka[1]) / d) * dosah;
      }
      B.lanoCil = [cx, cy];
    }
    if (B.lano >= LANO_HOD && B.lano - dt < LANO_HOD) {
      B.lanoChyt = L.lano(B.lanoCil[0], B.lanoCil[1], h, B.zak > 0.01 || G.rezim !== 'hra');
      if (B.lanoChyt) B.otres = Math.max(B.otres, 0.5);
    }
    if (B.lanoChyt) B.lanoCil = cilD(); // drží draka a jede s ním
  }
  // záře pod Balrogem
  ctx.drawImage(zareSprite('255,80,6', [0.35, 0.175, 0]), ox - h * 0.35, oy - h * 0.35, h * 0.7, h * 0.7);

  ctx.save();
  // zásah: krátké blikání; prohra: Balrog pohasne
  if (G.nezr > 0 && hraje) ctx.globalAlpha = Math.floor(ES.t * 20) % 2 ? 0.55 : 1;
  if (hraje && G.konec === 'prohra') ctx.globalAlpha = Math.max(0.25, 1 - G.konecT * 0.5);

  // úhly dílů
  const fk =
      (B.kridla >= 0 ? Math.sin((B.kridla / 1.4) * Math.PI * 2) * Math.sin((B.kridla / 1.4) * Math.PI) : 0) +
      -sk.kr * 1.3, // skok: kladné kr = křídla nahoru nad hlavu (úhel opačně než rozmáchnutí do stran)
    kridloL = -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(ES.t * 1.3)) - fk * 0.28 - hup * 0.03 + B.jde * 0.05,
    kridloP = 0.03 + 0.035 * (0.5 + 0.5 * Math.sin(ES.t * 1.3 + 0.3)) + fk * 0.28 + hup * 0.03 + B.jde * 0.05,
    wph =
      B.bic >= 0
        ? B.bic % 1
        : B.lano >= LANO_HOD + LANO_ROV + LANO_DRZ
          ? Math.min(1, (B.lano - LANO_HOD - LANO_ROV - LANO_DRZ) / LANO_ODHAL)
          : -1, // fáze švihu biče (0 → 1), −1 = klid
    rukaU = bicTw(wph) * 0.06, // ruka s křídlem se při švihu napřáhne a švihne
    nohaL = Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) - sk.let * 0.18,
    nohaP = -Math.sin(B.krok) * 0.13 * B.jde * (1 - sk.let) + sk.let * 0.18,
    ocasU = 0.05 * Math.sin(ES.t * 1.1) + Math.sin(B.krok * 0.5) * 0.05 * B.jde,
    fo = B.ohen >= 0 ? Math.sin(Math.min(1, B.ohen / 1.6) * Math.PI) : 0,
    // při chrlení ohně hlava míří tlamou po směru a trochu přejíždí plamenem
    hlavaU =
      0.025 * Math.sin(ES.t * 0.9) * (1 - fo) +
      B.jde * 0.07 * (1 - fo) + // hlava po směru chůze (obrázek je zrcadlený, kladný úhel = dopředu)
      fo * (0.15 + 0.05 * Math.sin(B.ohen * 5)),
    hlavaY = -3 * dech + fo * 10 + sk.drep * 8;
  kresliPostavu(ctx, { ox, oy, k, sx: B.sx, sy, nakl: B.nakl, t: ES.t, dech, fo, wph, lano: B.lano >= 0, kridloL, kridloP, rukaU, nohaL, nohaP, ocasU, hlavaU, hlavaY });
  ES.kridloLposl = kridloL + rukaU;
  ctx.restore(); // konec Balroga
  const bTelo = naObr(900, 820);

  // natažený bič: napnutý úsek kreslený rovným pruhem (během narovnání se do něj prolne síť biče)
  if (B.lano >= LANO_HOD && B.lanoChyt && B.lano < LANO_HOD + LANO_ROV + LANO_DRZ && ES.lanoRuka) {
    const a2 = hlad(Math.min(1, (B.lano - LANO_HOD) / LANO_ROV));
    kresliLano(ES.lanoRuka[0], ES.lanoRuka[1], B.lanoCil[0], B.lanoCil[1], k, Math.max(0, (a2 - 0.7) / 0.3));
  }
  // konec biče se dvakrát obtočí kolem dračího krku (hned po zachycení, drží až do konce přitažení)
  if (B.lano >= LANO_HOD && B.lanoChyt && B.lano < LANO_HOD + LANO_ROV + LANO_DRZ && B.lanoCil) {
    const f = B.lano - LANO_HOD,
      konec = LANO_ROV + LANO_DRZ;
    kresliOvinuti(k, hlad(Math.min(1, f / 0.28)), Math.min(1, (konec - f) / 0.12));
  }
  // ohnivá vlna z plného měřiče
  if (B.vlnaNova) {
    B.vlnaNova = false;
    B.otres = Math.max(B.otres, 0.9);
    zvuk('fire');
    for (let i = 0; i < 160; i++) {
      const a = Math.PI + Math.random() * Math.PI, // horní půlkruh
        v = 500 + Math.random() * 500;
      castice_(
        bTelo[0],
        bTelo[1],
        Math.cos(a) * v,
        Math.sin(a) * v * 0.5,
        8 + Math.random() * 10,
        0.8 + Math.random() * 0.4,
        1,
        'v'
      );
    }
    L.vlna(bTelo, h);
  }
  soubojKrok(dt, { B, w, h, castice, bTelo, zem });
  o.bTelo = bTelo;
  const edituje = !!(L.editor && L.editor.on());
  if (!edituje) L.krok(dt, o); // při editaci hra stojí (Balrog chodí a zkouší chodníky)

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
      smer = 0.6 - hlavaU * 2.6, // úhel letu pod vodorovnou
      cilL = G.rezim === 'hra' ? L.cil() : null,
      cil = cilL && Math.sign(cilL.x - B.x) === B.smer ? cilL.bod : null;
    // úzký proud: hodně malých částic s malým rozptylem, rozšíří se až cestou (růst + turbulence)
    for (let i = 0; i < 14; i++) {
      // automatické míření: plamen letí k drakovi (pokud žije), jinak rovně po směru hlavy
      let ux = B.smer * Math.cos(smer),
        uy = Math.sin(smer);
      if (cil) {
        const dx = cil[0] - tx,
          dy = cil[1] - ty,
          dl = Math.hypot(dx, dy) || 1;
        ux = dx / dl;
        uy = dy / dl;
      }
      const ua = Math.atan2(uy, ux) + (Math.random() - 0.5) * 0.14,
        v = (520 + Math.random() * 300) * fo,
        vx = Math.cos(ua) * v,
        vy = Math.sin(ua) * v,
        o = Math.random() * dt; // rozprostřít po dráze snímku, ať proud nemá mezery
      castice_(tx + vx * o, ty + vy * o, vx, vy, 6 + Math.random() * 8, 0.85 + Math.random() * 0.4, 1, 'b');
    }
  }
  // dopad po skoku: otřes a jiskry od nohou
  if (dopadl) {
    B.otres = Math.max(B.otres, 0.6);
    L.dopad(Math.max(0, (B.vrchol || 0) - B.zak), { B, w, h });
    B.vrchol = B.zak;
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
  // lusknutí na špičce (fáze 0,4 každého švihu): jiskry a lehký otřes
  // bič zasáhne i když drak přijde do dosahu chvíli po lusknutí (po přitažení lanem se hýbe/zvedá)
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && B.bic % 1 < 0.75 && !ES.bicTrefa && (B.bic % 1) - dt * 1.5 >= 0.4)
    ES.bicTrefa = L.bic(naObr(900, 820), h);
  if (B.bic < 0 || B.bic % 1 < 0.3) ES.bicTrefa = false;
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && (B.bic % 1) - dt * 1.5 < 0.4) {
    B.otres = Math.max(B.otres, 0.5);
    const kon = EXTR1[EXTR1.length - 1],
      [px, py] = bicBod(kon[0], kon[1], 1, { t: ES.t * 60, wph: B.bic % 1 }),
      // bič je v kloubu levého křídla: přepočet přes jeho natočení
      [kx, ky] = KLOUB.kridlo_leve,
      u = ES.kridloLposl,
      [bx, by] = naObr(
        kx + (px - kx) * Math.cos(u) - (py - ky) * Math.sin(u),
        ky + (px - kx) * Math.sin(u) + (py - ky) * Math.cos(u)
      );
    const trefa = (ES.bicTrefa = L.bic(naObr(900, 820), h));
    for (let i = 0; i < (trefa ? 60 : 30); i++) {
      const a = Math.random() * Math.PI * 2,
        r = 80 + Math.random() * 260;
      castice_(
        bx,
        by,
        Math.cos(a) * r,
        Math.sin(a) * r - 80,
        2 + Math.random() * 4,
        0.4 + Math.random() * 0.5,
        0
      );
    }
  }
  // částice: pohyb (odpor, vztlak, turbulence) + těžiště plamenů pro světlo
  const { sw, sx, sy2, mw, mx2, my2 } = krokCastic(dt, ES.t);

  // (4) mihotavé světlo ohně na tělech a na zemi
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fl = mihot(ES.t);
  zare(ctx, hlavaBod[0], hlavaBod[1] + 60 * k, 620 * k, 0.1 * fl);
  if (sw > 0) {
    const cx = sx / sw,
      cy = sy2 / sw,
      sila = Math.min(1, sw / 900),
      blizko = Math.max(0, Math.min(1, 1 - (zem - cy) / (h * 0.7)));
    zare(ctx, cx, cy, w * 0.32, 0.22 * sila * mihot(ES.t, 2));
    // odlesk na zemi pod proudem
    ctx.save();
    ctx.translate(cx, zem);
    ctx.scale(1, 0.16);
    zare(ctx, 0, 0, w * 0.28, 0.45 * sila * blizko * mihot(ES.t, 4), '255,110,20');
    ctx.restore();
  }
  if (mw > 0) {
    const sila = Math.min(1, mw / 120);
    zare(ctx, mx2 / mw, my2 / mw, 260 * k + 40, 0.35 * sila * mihot(ES.t, 1), '255,200,110');
  }
  ctx.restore();

  // (3) částice: nejdřív dým (normálně, zakrývá), pak plameny a jiskry (sčítáním světla)
  kresliCastice(ctx);
  hudSvet(ctx);
  if (L.editor) L.editor.kresliSvet(o);
  if (pr('tma')) kresliTmu(ctx, bTelo[0], bTelo[1], h * 0.52, bTelo[0] - w * 3, -h * 2, bTelo[0] + w * 3, h * 3);
  ctx.restore(); // svět
  L.popredi(o);
  ctx.restore(); // otřes

  const pruhNad = DOTYK && panel.clientHeight > 0; // na výšku: ukazatele v pruhu nad hrou
  L.hud(ctx, w, h);
  if (L.editor) L.editor.kresliHud(ctx, w, h, dt);
  hud(ctx, w, h, DOTYK); // na dotyku jen jeden pruh ukazatelů (nad hrou / v horním okraji), ne velké pruhy
  if (ES.pauza) kresliPauzu(ctx, w, h);
  if (SET.fps) {
    // Nastavení → Zobrazit FPS (Erebor má vlastní plátno, hlavní ukazatel by tu nebyl vidět)
    if (FPS.p) FPS.v += (1000 / Math.max(1, now - FPS.p) - FPS.v) * 0.05;
    FPS.p = now;
    FPS.js += (performance.now() - t0 - FPS.js) * 0.05;
    ctx.save();
    ctx.font = '14px monospace';
    ctx.fillStyle = '#8f8';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(FPS.v) + ' FPS · rAF ' + Math.round(RAF.hz) + ' · JS ' + FPS.js.toFixed(1) + ' ms' + (zamek30(SNI, now) ? ' · stálých 30' : '') + (S.LQ ? ' · nižší kvalita (auto)' : ''), w - 8, h - 8);
    ctx.restore();
  }
  if (DOTYK) {
    if (!pruhNad) {
      // na šířku: jen tenký pruh se životy přímo v horním okraji hry
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(0, 0, w, 34);
      hudPanel(ctx, w, 34, true);
      ctx.restore();
      return;
    }
    const pw = panel.clientWidth || w,
      ph = panel.clientHeight || 40;
    if (panel.width !== Math.round(pw * dpr) || panel.height !== Math.round(ph * dpr)) {
      panel.width = Math.round(pw * dpr);
      panel.height = Math.round(ph * dpr);
    }
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudPanel(pctx, pw, ph);
    return;
  }
  // v souboji žádné popisky; text jen v ukázce animací (TEST)
  if (G.rezim === 'hra') return;
  ctx.fillStyle = '#ffb060';
  ctx.font = 'bold 28px Georgia,serif';
  ctx.textAlign = 'center';
  ohFill(ctx, L.nazev + (G.rezim === 'hra' ? ' – souboj' : ' – ukázka animací'), w / 2, 40);
  ctx.font = '15px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ohFill(
    ctx,
    G.rezim === 'hra'
      ? 'A/D – chůze · Shift – skok · E – bič · Q – natažený bič (z kamene) · Mezerník – oheň · ' +
          (jeTest() ? 'P – ukázka · ' : '') +
          'Esc – mapa'
      : 'Tab – přepnout Balrog/drak · A/D – chůze · Shift – skok/vzlet · E – bič/kousnutí · Mezerník – oheň · ' +
          'Q – natažený bič · F – křídla · P – souboj · Esc – mapa',
    w / 2,
    66
  );
  if (G.rezim !== 'hra') {
    ctx.fillStyle = '#ffd23a';
    ohFill(
      ctx,
      'Ovládáš: ' + (ES.aktivni === 'balrog' ? 'BALROGA' : 'DRAKA') + '   (jen účet TEST)',
      w / 2,
      88
    );
  }
}
