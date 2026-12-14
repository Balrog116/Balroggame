/* Engine akčních levelů (Erebor, Angmar): Balrog složený z HD vrstev (obrazky/erebor/balrog/, připravuje
   tools/erebor_vrstvy.py), jeho ovládání a animace (chůze, skok, bič, natažený bič, oheň, křídla), částice,
   světlo ohně, kamera a vlastní plátno přes celou obrazovku s vlastní smyčkou (nemíchá se s hrou pod ním).
   Souboj (životy Balroga, nabíjení, skóre, ukazatele) je v souboj.js.

   Všechno, čím se levely liší, je v objektu levelu (L): js/erebor/level-erebor.js, js/angmar/level-angmar.js.
   Nový level: zkopírovat js/erebor/level-sablona.js, otevřít ho přes otevriLevel(NOVY). Objekt se zakládá
   přes level({ … }) – chybějící háčky doplní výchozí (js/erebor/level-zaklad.js). Háčky (o = kontext snímku:
   ctx, w, h, t, dt, zem, kam, SVET, B, castice, castice_, bTelo, smerD):
     id, nazev, nacitani        – jméno levelu a text obrazovky načítání
     nacti(), obrazky()         – začne načítat obrázky levelu / seznam, na který se čeká před startem
     poNacteni()                – po dekódování všech obrázků
     otevri(), zavri()          – vstup do levelu / odchod (Esc), např. uložení skóre
     predReset(), reset()       – nové kolo: před resetem souboje / po něm
     svet(w, h)                 – šířka arény v obrazovkách
     povrch(x, alt, w, h)       – výška plochy pod nohama (podíl výšky obrazovky) pro někoho ve výšce alt
     rizeni(dt, B, w, h, svet)  – AI protivníka v souboji (vrací jeho směr chůze)
     kamera(B, aktivni, hraje)  – střed záběru (v šířkách obrazovky) před omezením na arénu
     cil()                      – {x, bod} cíl ohně (Balrog se otočí, plamen na něj míří), nebo null
     pozadi(o), svetKresli(o)   – pozadí (bez kamery) / svět v souřadnicích arény (pod Balrogem)
     popredi(o), hud(ctx, w, h) – přes svět (siluety, záblesky) / ukazatele navíc
     lanoCil(ruka, dosah, B)    – kam míří natažený bič; krk() – geometrie ovinutí (nebo null)
     lano(x, y, h, zKamene), bic(bod, h), vlna(bTelo, h) – zásahy lanem, bičem, ohnivou vlnou
     krok(dt, o)                – logika levelu po kroku souboje (vlny, konec, uložení skóre)
     ukazka                     – {akce, x} ovládání protivníka v ukázce animací (TEST), nebo null
     editor                     – editor levelu (TEST), nebo null: on(), klavesa(e) → spotřebováno?,
                                  mys(typ, x, y, h) v px světa, kresliSvet(o), kresliHud(ctx, w, h, dt)
   Ovládání: A/D chůze, Shift skok, E bič, Q natažený bič, mezerník oheň, F křídla, Esc zpět na mapu. */
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { ac, sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { BUILD, CFG } from '../config.js';
import { DILY } from './dily.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropLogReset } from '../ucet/predmety.js';
import { EXTR1 } from '../khazad/balrog-kresleni.js';
import { hlaskyNacti, hlaskyStop } from './hlasky.js';
import { level } from './level-zaklad.js';
import { DOTYK, dotykTlacitka, dotykZapni, postavUI } from './ovladani.js';
import {
  KR,
  auraBic,
  auraDil,
  bicBod,
  bicSit,
  bicTw,
  dil,
  kresbaUvolni,
  lanoSit,
  naObr,
  ohenKresli,
  vKloubu
} from './balrog-kresba.js';
import { castice, castice_, kresliCastice, krokCastic, mihot, zare, zareSprite } from './castice.js';
import { G, hud, hudPanel, hudSvet, soubojKrok, soubojReset, soubojUvod, cdE, dosahSkoku } from './souboj.js';

export const SPR_W = 1610,
  SPR_H = 1586;
/* klouby v souřadnicích plátna vrstev (1610 × 1586) */
export const KLOUB = {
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
const TLAMA = [830, 735];

S.ereborOpen = false;
export const obr = {};
let lanoRuka = null,
  kridloLposl = 0, // poslední natočení levého křídla (s rukou a bičem) – pro jiskry ze špičky
  cv = null,
  ctx = null,
  pomoc = null,
  panel = null, // pruh se životy a měřiči nad hrou (jen dotyk na výšku)
  pctx = null,
  VW = 1, // šířka a výška herního plátna (CSS px)
  VH = 1,
  posl = 0,
  t = 0;
// stav Balroga
const OTOC = 0.2, // s, otočka
  BIC = 2, // s, bič: dva švihy po 1 s (jako v Morii a Khazad-dûmu); v Ereboru se spamuje jen druhý švih (B.bic 1 → 2)
  BIC_DAL = 1.55; // po lusknutí (B.bic ≥ 1,55) jde hned švihnout znovu
export const B = {
  otoc: -1,
  novy: 1,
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
/* natažený bič (Q): špička skutečného biče doletí na draka a připevní se (HOD), bič se postupně
   narovná do přímky (ROV), napnutý drží a přitahuje (DRZ), pak zmizí a znovu se objeví švihem
   s tlakovou vlnou od ruky – bič je vidět jen tam, kam už vlna doběhla (ODHAL) */
export const LANO_HOD = 0.3,
  LANO_ROV = 0.35,
  LANO_DRZ = 0.35,
  LANO_ODHAL = 1,
  LANO_KONEC = LANO_HOD + LANO_ROV + LANO_DRZ + LANO_ODHAL;
/* aréna: SVET obrazovek široká, kamera (kam, v pixelech) jede za ovládanou postavou;
   pozadí z vrstev s parallaxou (síň vzadu se posouvá pomaleji, siluety vpředu rychleji) */
let SVET = 2;
const ZEM = 0.86, // výška podlahy (podíl výšky obrazovky)
  TELO_B = 0.25, // výška těla Balroga (hlava–chodidla) = polovina draka
  VYS_SKOK = 0.26; // výška skoku (podíl výšky obrazovky) – stačí na plošiny
let kam = 0;
let L = level({}); // aktuální level (háčky viz hlavička); otevírá ho otevriLevel z registru levelů
const hotovo = i => i && i.complete && i.naturalWidth;
/* načtení předem: všechny obrázky (díly Balroga i draka, vrstvy pozadí) se stáhnou a dekódují dřív, než
   kolo začne – jinak by se v první vteřině postupně objevovaly. Začíná už na mapě světa (predNacti);
   když hráč otevře Erebor dřív, ukáže se krátká obrazovka načítání. */
const priprava = new Map(), // level → Promise načtení
  pripravenoL = new Set(); // levely, které mají všechno načtené
let nacitani = false,
  nacitaniT = 0;
const vsechnyObr = lv => [...Object.values(obr), ...lv.obrazky()];
const pripraveno = () => pripravenoL.has(L);
function priprav(lv = L) {
  nacti();
  lv.nacti();
  if (priprava.has(lv)) return;
  priprava.set(
    lv,
    Promise.all(vsechnyObr(lv).map(i => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}))).then(
      () => {
        if (!priprava.has(lv)) return; // mezitím uvolněno (hráč odešel během načítání)
        lv.poNacteni();
        pripravenoL.add(lv);
      }
    )
  );
}
/* uvolnění paměti po odchodu z levelu (mobil po několika levelech jinak padal): level zahodí své obrázky
   a předkreslená plátna (háček uvolni), engine díly Balroga, zmenšené kopie a pomocná plátna; plátno
   enginu se zmenší na 1 × 1. Při dalším vstupu se vše znovu stáhne (z cache prohlížeče) a dekóduje. */
function uvolni(lv) {
  priprava.delete(lv);
  pripravenoL.delete(lv);
  lv.uvolni();
  for (const k of Object.keys(obr)) delete obr[k];
  kresbaUvolni();
  castice.length = 0;
  if (cv) cv.width = cv.height = 1;
}
// načtení předem (už na mapě světa, viz predNactiLevel v js/zaklad/registr-levelu.js)
export function predNacti(lv) {
  priprav(lv);
  hlaskyNacti();
}
function kresliNacitani(w, h) {
  const im = vsechnyObr(L),
    n = im.filter(i => i.complete).length,
    p = im.length ? n / im.length : 0;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb060';
  ctx.font = `bold ${Math.round(Math.min(48, w * 0.09))}px Georgia,serif`;
  ohFill(ctx, L.nazev, w / 2, h * 0.42);
  const sw = Math.min(320, w * 0.6);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(w / 2 - sw / 2, h * 0.5, sw, 8);
  ctx.fillStyle = '#ff8a20';
  ctx.fillRect(w / 2 - sw / 2, h * 0.5, sw * p, 8);
  ctx.font = '16px Georgia,serif';
  ctx.fillStyle = '#c9b090';
  ohFill(ctx, L.nacitani, w / 2, h * 0.5 + 34);
}

function nacti() {
  [...Object.keys(DILY), 'bic_rovny'].forEach(n => {
    if (obr[n]) return;
    const i = new Image();
    i.src = 'obrazky/erebor/balrog/' + n + '.webp?v=' + BUILD;
    obr[n] = i;
  });
}
const jenTest = []; // tlačítka ukázky animací – jen pro účet TEST
// plátno, tlačítka a dotykové ovládání staví ovladani.js; engine mu předá akce
function postav() {
  const ui = postavUI({
    klavesy,
    bic,
    ohen,
    lano,
    kridla,
    skok,
    prepni,
    novaHra,
    rezim,
    zavri: ereborClose,
    mys: (typ, e) => {
      if (L.editor && L.editor.on()) L.editor.mys(typ, e.clientX + kam, e.clientY, VH);
    }
  });
  ({ cv, ctx, panel, pctx, pomoc, prepinac } = ui);
  KR.ctx = ctx;
  jenTest.push(...ui.jenTest);
}
// libovolný level na tomto enginu (objekt z level({ … }), viz level-zaklad.js a level-sablona.js);
// hra ho otevírá přes spustLevel(id) z js/zaklad/registr-levelu.js (engine i level se stáhnou až tehdy)
export const otevriLevel = lv => otevri(lv);
function otevri(lv) {
  L = lv;
  L.otevri();
  ac();
  priprav(L);
  hlaskyNacti();
  if (!cv) postav();
  cv.style.display = '';
  pomoc.style.display = jeTest() ? '' : 'none'; // dolní tlačítka jen v ukázce (TEST)
  if (DOTYK) dotykZapni(true, cv, panel);
  for (const b of jenTest) if (b && b.style) b.style.display = jeTest() ? '' : 'none';
  if (!jeTest()) G.rezim = 'hra';
  S.ereborOpen = true;
  nacitani = !pripraveno(); // souboj (a úvodní hlášky) začne, až je všechno načtené
  nacitaniT = 0;
  if (!nacitani) novaHra();
  posl = 0;
  // rychlé zavření a znovuotevření: stará smyčka ještě čeká na snímek – zrušit ji, ať neběží dvě najednou
  cancelAnimationFrame(rafE);
  rafE = requestAnimationFrame(smycka);
}
let rafE = 0;
function novaHra() {
  aktivni = 'balrog';
  L.predReset();
  try {
    applyUpg(); // vylepšení účtu (Životy, Poškození, Obrana…) platí i tady
  } catch (e) {
    varuj('erebor/engine', e);
  }
  soubojReset();
  dropLogReset();
  hlaskyStop();
  L.reset();
  soubojUvod();
  kam = 0;
  if (prepinac) prepinac.textContent = G.rezim === 'hra' ? 'Režim: souboj' : 'Ovládáš: Balrog';
  Object.assign(B, {
    x: 0.3,
    smer: 1,
    sx: 1,
    nakl: 0,
    otoc: -1,
    novy: 1,
    krok: 0,
    jde: 0,
    bic: -1,
    ohen: -1,
    kridla: -1,
    skok: -1,
    otres: 0,
    zak: 0,
    pada: false,
    vz: 0,
    padOd: 0,
    lano: -1,
    uskok: 0,
    altPred: 0,
    lanoCil: null,
    lanoChyt: false,
    vlnaNova: false,
    hl: 0
  });
  castice.length = 0;
}
export function ereborClose() {
  L.zavri();
  S.ereborOpen = false;
  hlaskyStop();
  if (cv) cv.style.display = pomoc.style.display = 'none';
  if (DOTYK && cv) dotykZapni(false, cv, panel);
  Object.keys(klavesy).forEach(k => (klavesy[k] = 0));
  cancelAnimationFrame(rafE);
  uvolni(L);
}
/* ---- akce ---- */
function prepni() {
  if (G.rezim === 'hra' || !L.ukazka) return;
  aktivni = aktivni === 'balrog' ? 'drak' : 'balrog';
  if (prepinac) prepinac.textContent = aktivni === 'balrog' ? 'Ovládáš: Balrog' : 'Ovládáš: Drak';
}
// P: přepnutí souboj ↔ volná ukázka animací
// ukázka animací (volné ovládání obou postav) jen pro účet TEST
const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
function rezim() {
  if (G.rezim === 'hra' && !jeTest()) return;
  G.rezim = G.rezim === 'hra' ? 'ukazka' : 'hra';
  novaHra();
}
const muze = () => !(G.rezim === 'hra' && G.konec === 'prohra');
function zvuk(k) {
  try {
    sfx[k]();
  } catch (e) {
    varuj('erebor/zvuk', e);
  }
}
let bicTrefa = false; // už tento švih zasáhl draka
function bic() {
  if (aktivni === 'drak') return L.ukazka.akce('kous') && zvuk('troll');
  // bič (E) se dá spamovat: série švihů (5 + stupně vylepšení), další švih po lusknutí předchozího
  // po přitažení lanem (Q) jde hned švihnout E: přeruší se dojezd lana (jinak by se E ztratilo)
  if (B.lano >= LANO_HOD + LANO_ROV && (B.lanoChyt || G.rezim === 'hra')) B.lano = -1;
  if ((B.bic >= 0 && B.bic < BIC_DAL) || B.lano >= 0 || !muze()) return;
  if (G.rezim === 'hra') {
    if (G.bicNab <= 0 || G.bicDobij) return; // zásobník se dobíjí: bič nejde použít, dokud se nedobije celý
    G.bicNab--;
    G.bicPauza = 0;
  }
  B.bic = 1; // jen druhý (krátký) švih
  bicTrefa = false;
  zvuk('whipKratky');
}
function ohen() {
  if (aktivni === 'drak') return L.ukazka.akce('ohen') && setTimeout(() => zvuk('fire'), 450);
  if ((B.ohen >= 0 && B.ohen < 0.6) || !muze()) return;
  if (G.rezim === 'hra') {
    if (G.ohenCd > 0) return; // oheň se nabíjí jako ve všech kolech
    G.ohenMax = 1.6 + (S.FCD || 480) / 60; // pauza po skončení plamene
    G.ohenCd = G.ohenMax;
    G.stit = 1.6; // ohnivý závoj po dobu plamene
  }
  // oheň míří na protivníka: Balrog se k němu otočí
  const cil = L.cil();
  if (cil && B.otoc < 0) {
    const sm = Math.sign(cil.x - B.x) || B.smer;
    if (sm !== B.smer) {
      B.otoc = 0;
      B.novy = sm;
    }
  }
  if (G.rezim === 'hra' && G.zar >= 100) {
    // plný ohnivý měřič: ohnivá vlna
    G.zar = 0;
    B.vlnaNova = true;
  } else B.ohen = 0;
  try {
    sfx.fire();
  } catch (e) {
    varuj('erebor/ohen', e);
  }
}
/* skok (Shift / 💨): bez směru rovně nahoru (na kámen), se směrem (A/D, joystick) rychlý úskok do strany –
   skok a výpad zároveň, s máchnutím křídel; i při úskoku se dá doskočit na kámen */
function skok() {
  if (aktivni === 'drak') return L.ukazka.akce('let');
  if (B.skok >= 0 || B.pada || !muze()) return;
  const sm =
    (klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3 ? 1 : 0) -
    (klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3 ? 1 : 0);
  if (sm && G.skokCd > 0) return; // úskok se nabíjí
  B.skok = 0;
  B.uskok = sm * dosahSkoku();
  if (sm) {
    G.skokMax = cdE(CFG.dashCd, 'kridla');
    G.skokCd = G.skokMax;
    B.smer = sm; // úskok hned po směru, bez otáčení
    B.otoc = -1;
    if (G.rezim === 'hra') G.nezr = Math.max(G.nezr, 0.3); // krátce nezranitelný – dá se proskočit útokem
  }
}
// lano (E): bič natažený do délky, chytí draka – z letu ho strhne k zemi, na zemi ho omráčí
let lanoBuf = 0; // stisknuté Q během švihu bičem se krátce pamatuje a provede se po jeho dojezdu
function lano() {
  if (aktivni === 'drak') return;
  if (B.lano >= 0 || !muze()) return;
  if (B.bic >= 0) {
    lanoBuf = 0.4;
    return;
  }
  lanoBuf = 0;
  if (G.rezim === 'hra' && G.lanoCd > 0) return;
  B.lano = 0;
  B.lanoCil = null;
  B.lanoChyt = false;
  G.lanoMax = cdE(CFG.whipCd, 'bic');
  G.lanoCd = G.lanoMax;
  zvuk('whip');
}
function kridla() {
  if (aktivni === 'drak') return L.ukazka.akce('kridla');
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
    // editor levelu (jen TEST): klávesy, které si vezme, do hry nejdou
    if (L.editor && L.editor.klavesa(e)) {
      klavesy[e.code] = 0;
      return;
    }
    // stejné klávesy jako v ostatních kolech: WSAD chůze, mezerník oheň, E bič, Q natažený bič, Shift skok
    if (e.code === 'Escape') ereborClose();
    else if (e.code === 'Space') ohen();
    else if (e.code === 'KeyE') bic();
    else if (e.code === 'KeyQ') lano();
    else if (e.code === 'KeyF') kridla();
    else if (e.code === 'KeyP') rezim();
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
export const hlad = x => x * x * (3 - 2 * x);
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
/* ---- jeden snímek ---- */
/* lano: rovný bič (obrazky/erebor/balrog/bic_rovny.webp, připravuje tools/bic_rovny.py) natažený
   od ruky k cíli po kouscích; dokud není napnutý, vlní se */
function kresliLano(hx, hy, cx, cy, k, alfa) {
  const im = obr.bic_rovny;
  if (!hotovo(im) || alfa <= 0.01) return;
  const L = Math.hypot(cx - hx, cy - hy),
    th = im.naturalHeight * k;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(cy - hy, cx - hx));
  // úsek u rukojeti je v obrázku tenký a průsvitný – přímka se kreslí z jednolité části biče
  const s0 = Math.round(im.naturalWidth * 0.16),
    sw = im.naturalWidth - s0,
    H0 = im.naturalHeight;
  ctx.globalAlpha = alfa;
  ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(t * 23));
  ctx.drawImage(im, s0, 0, sw, H0, 0, -th / 2, L, th);
  ctx.restore();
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
      ctx.globalAlpha = alfa * (0.35 + 0.15 * Math.sin(t * 23));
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
function smycka(now) {
  if (!S.ereborOpen) return;
  rafE = requestAnimationFrame(smycka);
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
  KR.t = t;
  const dpr = Math.min(DOTYK ? 1.5 : 2, devicePixelRatio || 1); // na telefonu menší rozlišení – plynulejší
  if (DOTYK) {
    VW = cv.clientWidth || innerWidth;
    VH = cv.clientHeight || VW;
    if (G.rezim !== 'hra') G.rezim = 'hra'; // na dotyku jen souboj
    dotykTlacitka(B);
  } else {
    VW = innerWidth;
    VH = innerHeight;
  }
  const w = VW,
    h = VH;
  SVET = L.svet(w, h);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // telefon: předlohy Balroga zmenšit na ~1,6× velikosti na displeji (ostré, ale lehké na kreslení)
  KR.FJ = DOTYK ? Math.min(1, ((h * TELO_B) / 964) * dpr * 1.6) : 1;
  if (nacitani) {
    nacitaniT += dt;
    if (!pripraveno && nacitaniT < 12) return kresliNacitani(w, h);
    nacitani = false;
    novaHra();
  }

  // pohyb
  const vlevo = klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3, // joystick na dotyku
    vpravo = klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3,
    smer = (vpravo ? 1 : 0) - (vlevo ? 1 : 0);
  const hraje = G.rezim === 'hra';
  if (hraje) aktivni = 'balrog';
  const smerB = aktivni === 'balrog' && muze() ? smer : 0,
    smerD = hraje ? L.rizeni(dt, B, w, h, SVET) : aktivni === 'drak' ? smer : 0;
  B.jde += ((smerB ? 1 : 0) - B.jde) * Math.min(1, dt * 6);
  /* otočení (0,2 s): v první půlce se zúží na třetinu šířky, v půlce se převrátí na druhou stranu
     a v druhé půlce se zase roztáhne; během otáčení stojí na místě */
  if (smerB && smerB !== B.smer && B.otoc < 0) {
    B.otoc = 0;
    B.novy = smerB;
  }
  const kroku = smerB * dt * 0.36 * (1 + 0.05 * ((S.UP && S.UP.rychlost) | 0)); // 3× rychlejší než dřív; vylepšení Rychlost
  const vSkoku = B.skok >= 0;
  if (B.otoc >= 0) {
    B.otoc += dt;
    if (B.otoc >= OTOC / 2) B.smer = B.novy;
    if (B.otoc >= OTOC) B.otoc = -1;
    if (vSkoku) B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + kroku)); // ve vzduchu se dá řídit i při otáčení
  } else if (smerB)
    // ve skoku se dá řídit vždy; při úskoku do strany jen napůl (úskok sám nese dopředu)
    B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + (B.uskok && vSkoku ? kroku * 0.5 : kroku)));
  // úskok: rychlý výpad do strany během skoku (~0,55 výšky obrazovky), nejrychleji při odrazu
  if (B.uskok && B.skok >= 0.2 && B.skok < DOPAD) {
    const f = (B.skok - 0.2) / (DOPAD - 0.2),
      v = (1.5 + 1.2 * Math.cos(f * Math.PI)) * (h / w); // šířky obrazovky za s
    B.x = Math.max(0.15, Math.min(SVET - 0.15, B.x + B.uskok * v * dt));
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
  B.otres = Math.max(0, B.otres - dt * 3);
  // svislý pohyb: výskok na plošinu, seskok, pád z hrany (B.zak = výška pod nohama, podíl h)
  const veSkoku = B.skok >= ODRAZ && B.skok < DOPAD,
    altNyni = B.zak + (veSkoku ? skokStav(B.skok).vyska * VYS_SKOK : 0),
    // plošina se počítá i když nohy mezi snímky proletěly přes její horní desku (pomalý telefon)
    g = L.povrch(B.x, Math.max(altNyni, veSkoku ? B.altPred || 0 : 0), w, h);
  B.altPred = altNyni;
  B.alt = altNyni; // výška nohou nad podlahou – souboj podle ní pozná přeskočení útoku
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
  } else if (!veSkoku) {
    if (g < B.zak - 0.02) {
      B.pada = true; // sešel z hrany
      B.vz = 0;
      B.padOd = B.zak;
    } else B.zak = g;
  }
  if (lanoBuf > 0) {
    lanoBuf -= dt;
    if (B.bic < 0 && B.lano < 0) lano();
  }
  if (B.lano >= 0) {
    const pred = B.lano;
    B.lano += dt;
    // minul: bič se vrátí a konec; chycený: po přitažení se bič znovu objeví švihem (zvuk švihu)
    if (!B.lanoChyt && B.lano >= LANO_HOD + LANO_ROV && pred >= LANO_HOD) B.lano = -1;
    else if (pred < LANO_HOD + LANO_ROV + LANO_DRZ && B.lano >= LANO_HOD + LANO_ROV + LANO_DRZ) zvuk('whip');
    if (B.lano >= LANO_KONEC) B.lano = -1;
  }
  // na plošině stojí kousek v pozadí (menší), na rovině vepředu
  B.hl += ((B.zak > 0.01 && !B.pada ? 1 : 0) - B.hl) * Math.min(1, dt * 6);

  // otřes obrazovky při prásknutí bičem
  const ot = B.otres * 10;
  ctx.save();
  if (ot) ctx.translate((Math.random() - 0.5) * ot, (Math.random() - 0.5) * ot);
  // kamera za ovládanou postavou
  const cx = L.kamera(B, aktivni, hraje);
  const cil = Math.max(0, Math.min(SVET - 1, cx)) * w;
  kam += (cil - kam) * Math.min(1, dt * 4);
  const zem = h * ZEM;
  const o = { ctx, w, h, t, dt, zem, kam, SVET, B, castice, castice_, smerD, bTelo: null };
  L.pozadi(o);
  ctx.save();
  ctx.translate(-kam, 0); // svět (postavy, částice, světlo) v souřadnicích arény
  KR.mSvet = ctx.getTransform ? ctx.getTransform() : null;
  L.svetKresli(o);

  // Balrog
  const k = ((h * TELO_B) / 964) * (1 - 0.15 * B.hl), // tělo na vrstvách: hlava (y 568) až chodidla (~1532)
    dech = Math.sin(t * 1.7),
    sk = B.pada ? { drep: 0, vyska: 0, let: 1, kr: 0.5 } : skokStav(B.skok),
    hup = Math.abs(Math.sin(B.krok)) * B.jde * (1 - sk.let),
    ox = w * B.x,
    oy = zem - B.zak * h - hup * h * 0.007 - sk.vyska * VYS_SKOK * h,
    sy = 1 - 0.07 * sk.drep; // přikrčení / pružení při dopadu
  KR.mapa = [ox, oy, k, B.sx, sy];
  // natažený bič: ruka, cíl (krk draka), zásah ve chvíli, kdy špička doletí
  lanoRuka = null;
  if (B.lano >= 0) {
    const [kx, ky] = KLOUB.kridlo_leve,
      u = kridloLposl,
      [rx, ry] = [529 - kx, 977 - ky],
      ruka = naObr(kx + rx * Math.cos(u) - ry * Math.sin(u), ky + rx * Math.sin(u) + ry * Math.cos(u)),
      dosah = (hotovo(obr.bic_rovny) ? obr.bic_rovny.naturalWidth : 4850) * k;
    lanoRuka = ruka;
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
  if (G.nezr > 0 && hraje) ctx.globalAlpha = Math.floor(t * 20) % 2 ? 0.55 : 1;
  if (hraje && G.konec === 'prohra') ctx.globalAlpha = Math.max(0.25, 1 - G.konecT * 0.5);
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
    wph =
      B.bic >= 0
        ? B.bic % 1
        : B.lano >= LANO_HOD + LANO_ROV + LANO_DRZ
          ? Math.min(1, (B.lano - LANO_HOD - LANO_ROV - LANO_DRZ) / LANO_ODHAL)
          : -1, // fáze švihu biče (0 → 1), −1 = klid
    bicP = { t: t * 60, wph },
    rukaU = bicTw(wph) * 0.06, // ruka s křídlem se při švihu napřáhne a švihne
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
    const pl = 1 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 13.1) + fo * 0.2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 + 0.1 * Math.sin(t * 9);
    ohenKresli(pl, fo, 0);
    // druhá vrstva s jiným fází – plameny se proplétají a nejsou jako gumová maska
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(t * 11);
    ohenKresli(pl * 1.04, fo, 2.7);
  });
  ctx.restore();

  dil('ocas', ocasU);
  auraDil('kridlo_prave', kridloP, false);
  dil('kridlo_prave', kridloP);
  auraDil('kridlo_prave', kridloP, true);
  dil('trup', 0, 1, 1 + 0.008 * dech);
  dil('noha_leva', nohaL);
  dil('noha_prava', nohaP);
  // levé křídlo s rukou a bičem
  kridloLposl = kridloL + rukaU;
  vKloubu('kridlo_leve', kridloL + rukaU, () => {
    auraDil('kridlo_leve', 0, false);
    dil('kridlo_leve', 0);
    auraDil('kridlo_leve', 0, true);
    if (B.lano < 0) {
      bicSit(bicP);
      auraBic(bicP);
    } else lanoSit(t);
    if (B.lano < 0 && wph >= 0 && wph < 0.3) {
      // rozzáření biče na začátku švihu (jako ve hře)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * (1 - wph / 0.3);
      bicSit(bicP);
      ctx.restore();
    }
  });
  // hlava
  ctx.save();
  ctx.translate(0, hlavaY);
  vKloubu('hlava', hlavaU, () => {
    dil('hlava', 0);
  });
  ctx.restore();
  ctx.restore(); // konec Balroga
  const bTelo = naObr(900, 820);

  // natažený bič: napnutý úsek kreslený rovným pruhem (během narovnání se do něj prolne síť biče)
  if (B.lano >= LANO_HOD && B.lanoChyt && B.lano < LANO_HOD + LANO_ROV + LANO_DRZ && lanoRuka) {
    const a2 = hlad(Math.min(1, (B.lano - LANO_HOD) / LANO_ROV));
    kresliLano(lanoRuka[0], lanoRuka[1], B.lanoCil[0], B.lanoCil[1], k, Math.max(0, (a2 - 0.7) / 0.3));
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
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && B.bic % 1 < 0.75 && !bicTrefa && (B.bic % 1) - dt * 1.5 >= 0.4)
    bicTrefa = L.bic(naObr(900, 820), h);
  if (B.bic < 0 || B.bic % 1 < 0.3) bicTrefa = false;
  if (B.bic >= 0 && B.bic % 1 >= 0.4 && (B.bic % 1) - dt * 1.5 < 0.4) {
    B.otres = Math.max(B.otres, 0.5);
    const kon = EXTR1[EXTR1.length - 1],
      [px, py] = bicBod(kon[0], kon[1], 1, { t: t * 60, wph: B.bic % 1 }),
      // bič je v kloubu levého křídla: přepočet přes jeho natočení
      [kx, ky] = KLOUB.kridlo_leve,
      u = kridloLposl,
      [bx, by] = naObr(
        kx + (px - kx) * Math.cos(u) - (py - ky) * Math.sin(u),
        ky + (px - kx) * Math.sin(u) + (py - ky) * Math.cos(u)
      );
    const trefa = (bicTrefa = L.bic(naObr(900, 820), h));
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
  const { sw, sx, sy2, mw, mx2, my2 } = krokCastic(dt, t);

  // (4) mihotavé světlo ohně na tělech a na zemi
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fl = mihot(t);
  zare(ctx, hlavaBod[0], hlavaBod[1] + 60 * k, 620 * k, 0.1 * fl);
  if (sw > 0) {
    const cx = sx / sw,
      cy = sy2 / sw,
      sila = Math.min(1, sw / 900),
      blizko = Math.max(0, Math.min(1, 1 - (zem - cy) / (h * 0.7)));
    zare(ctx, cx, cy, w * 0.32, 0.22 * sila * mihot(t, 2));
    // odlesk na zemi pod proudem
    ctx.save();
    ctx.translate(cx, zem);
    ctx.scale(1, 0.16);
    zare(ctx, 0, 0, w * 0.28, 0.45 * sila * blizko * mihot(t, 4), '255,110,20');
    ctx.restore();
  }
  if (mw > 0) {
    const sila = Math.min(1, mw / 120);
    zare(ctx, mx2 / mw, my2 / mw, 260 * k + 40, 0.35 * sila * mihot(t, 1), '255,200,110');
  }
  ctx.restore();

  // (3) částice: nejdřív dým (normálně, zakrývá), pak plameny a jiskry (sčítáním světla)
  kresliCastice(ctx);
  hudSvet(ctx);
  if (L.editor) L.editor.kresliSvet(o);
  ctx.restore(); // svět
  L.popredi(o);
  ctx.restore(); // otřes

  const pruhNad = DOTYK && panel.clientHeight > 0; // na výšku: ukazatele v pruhu nad hrou
  L.hud(ctx, w, h);
  if (L.editor) L.editor.kresliHud(ctx, w, h, dt);
  hud(ctx, w, h, DOTYK); // na dotyku jen jeden pruh ukazatelů (nad hrou / v horním okraji), ne velké pruhy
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
    ohFill(ctx, 'Ovládáš: ' + (aktivni === 'balrog' ? 'BALROGA' : 'DRAKA') + '   (jen účet TEST)', w / 2, 88);
  }
}
