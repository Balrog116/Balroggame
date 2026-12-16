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
     klavesa(e), klik(x, y)     – klávesa / kliknutí do hry; vrátí true = spotřebováno (nejde do ovládání)
     menu()                     – level ukazuje nabídku (true = na dotyku schovat joystick a tlačítka)
     nazev2, vyhra              – 2. pád jména („Žebříček Ereboru“) a nápis po vítězství
     editor                     – editor levelu (TEST), nebo null: on(), klavesa(e) → spotřebováno?,
                                  mys(typ, x, y, h) v px světa, kresliSvet(o), kresliHud(ctx, w, h, dt)
   Ovládání: A/D chůze, Shift skok, E bič, Q natažený bič, mezerník oheň, F křídla, Esc zpět na mapu. */
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { ac, setMute } from '../zaklad/zvuk.js';
import { toggleFS } from '../zaklad/obrazovka.js';
import { loadBoard } from '../ucet/zebricek.js';
import { varuj } from '../zaklad/util.js';
import { BUILD } from '../config.js';
import { DILY } from './dily.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropLogReset } from '../ucet/predmety.js';
import { hlaskyNacti, hlaskyStop } from './hlasky.js';
import { level } from './level-zaklad.js';
import { DOTYK, dotykZapni, postavUI } from './ovladani.js';
import { KR, kresbaUvolni } from './balrog-kresba.js';
import { castice } from './castice.js';
import { G, soubojReset, soubojUvod } from './souboj.js';
import { smycka } from './snimek.js';
import { pauzaBox, pauzaPolozky } from './hud.js';
import { bic, jeTest, kridla, lano, ohen, prepni, rezim, skok } from './akce.js';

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
export const TLAMA = [830, 735];

S.ereborOpen = false;
export const obr = {};
// proměnné enginu zapisované i z dalších souborů (akce.js, snimek.js)
export const ES = {
  uvodT: 0, // s od začátku kola (úvodní přiblížení)
  pohE: 1, // 0 = celá mapa, 1 = běžná kamera
  T: null, // aktuální pohled { z, x, y } (úvod / editor)
  kamY: 0, // svislý posun kamery (px, kladný = svět posunut dolů); řídí ho háček levelu kameraY
  lanoRuka: null,
  kridloLposl: 0, // poslední natočení levého křídla (s rukou a bičem) – pro jiskry ze špičky
  VW: 1, // šířka a výška herního plátna (CSS px)
  VH: 1,
  posl: 0,
  t: 0,
  aktivni: 'balrog', // koho ovládají klávesy: 'balrog' | 'drak'
  SVET: 2,
  kam: 0,
  nacitani: false,
  nacitaniT: 0,
  rafE: 0,
  bicTrefa: false, // už tento švih zasáhl draka
  pauza: false, // pauza (Esc / P / ⏸): svět stojí, nabídka jako v ostatních kolech (hud.js: kresliPauzu)
  psel: 0, // vybraná položka nabídky pauzy
  pc: false, // „Zpět do menu“ čeká na potvrzení
  pzeb: false, // v pauze je otevřený žebříček
  lanoBuf: 0 // stisknuté Q během švihu bičem se krátce pamatuje a provede se po jeho dojezdu
};
export let cv = null,
  ctx = null,
  pomoc = null,
  panel = null, // pruh se životy a měřiči nad hrou (jen dotyk na výšku)
  pctx = null;
// stav Balroga
export const OTOC = 0.2, // s, otočka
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
  lt: false, // levituje (mává křídly ve vzduchu)
  ltV: 0, // svislá rychlost při levitaci (h/s)
  mav: -1, // mávnutí křídel (s), -1 = žádné
  otres: 0
};
export const klavesy = {};
export let prepinac = null;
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

export const ZEM = 0.86, // výška podlahy (podíl výšky obrazovky)
  TELO_B = 0.25, // výška těla Balroga (hlava–chodidla) = polovina draka
  VYS_SKOK = 0.26; // výška skoku (podíl výšky obrazovky) – stačí na plošiny

export let L = level({}); // aktuální level (háčky viz hlavička); otevírá ho otevriLevel z registru levelů
export const hotovo = i => i && i.complete && i.naturalWidth;
/* načtení předem: všechny obrázky (díly Balroga i draka, vrstvy pozadí) se stáhnou a dekódují dřív, než
   kolo začne – jinak by se v první vteřině postupně objevovaly. Začíná už na mapě světa (predNacti);
   když hráč otevře Erebor dřív, ukáže se krátká obrazovka načítání. */
const priprava = new Map(), // level → Promise načtení
  pripravenoL = new Set(); // levely, které mají všechno načtené

const vsechnyObr = lv => [...Object.values(obr), ...lv.obrazky()];
export const pripraveno = () => pripravenoL.has(L);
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
export function kresliNacitani(w, h) {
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

export function nacti() {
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
    pauza,
    mys: (typ, e) => {
      if (L.editor && L.editor.on()) {
        const T = ES.T || { z: 1, x: 0, y: 0 };
        L.editor.mys(typ, (e.clientX - T.x) / T.z + ES.kam, (e.clientY - T.y) / T.z, ES.VH);
      }
      else if (typ === 'pointerdown') klik(e);
    },
    klik
  });
  ({ cv, ctx, panel, pctx, pomoc, prepinac } = ui);
  KR.ctx = ctx;
  jenTest.push(...ui.jenTest);
}
// kliknutí / ťuknutí do hry (souřadnice plátna v CSS px) – level si ho může vzít (např. nabídka vylepšení)
function klik(e) {
  const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0 };
  if (ES.pauza) {
    const x = e.clientX - r.left,
      y = e.clientY - r.top;
    if (ES.pzeb) ES.pzeb = false;
    else
      for (let i = 0; i < pauzaPolozky().length; i++) {
        const b = pauzaBox(i, ES.VW, ES.VH);
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          ES.psel = i;
          pauzaAkce(i);
          break;
        }
      }
    return true;
  }
  return !!L.klik(e.clientX - r.left, e.clientY - r.top);
}
// libovolný level na tomto enginu (objekt z level({ … }), viz level-zaklad.js a level-sablona.js);
// hra ho otevírá přes spustLevel(id) z js/zaklad/registr-levelu.js (engine i level se stáhnou až tehdy)
export const otevriLevel = lv => otevri(lv);
function otevri(lv) {
  L = lv;
  G.lv = L; // ukazatele a závěrečná obrazovka (jméno levelu, žebříček)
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
  S.ereborZpet = () => (ES.pauza ? (nastavPauzu(false), null) : pauza()); // systémové Zpět (zaklad/zpet.js)
  ES.nacitani = !pripraveno(); // souboj (a úvodní hlášky) začne, až je všechno načtené
  ES.nacitaniT = 0;
  ES.uvodT = 0;
  ES.pohE = 0;
  if (!ES.nacitani) novaHra();
  ES.posl = 0;
  // rychlé zavření a znovuotevření: stará smyčka ještě čeká na snímek – zrušit ji, ať neběží dvě najednou
  cancelAnimationFrame(ES.rafE);
  ES.rafE = requestAnimationFrame(smycka);
}

// ⏸ na dotyku: během souboje pauza (odchod až potvrzením), po konci kola rovnou na mapu
export function pauza() {
  if (G.konec || ES.nacitani) ereborClose();
  else nastavPauzu(!ES.pauza);
}
export function nastavPauzu(on) {
  ES.pauza = on;
  ES.psel = 0;
  ES.pc = false;
  ES.pzeb = false;
}
// volba v nabídce pauzy (stejné položky jako v Moriji a Khazad-dûmu)
export function pauzaAkce(i) {
  if (i !== 4) ES.pc = false;
  if (i === 0) nastavPauzu(false);
  else if (i === 1) setMute(!S.muted);
  else if (i === 2) toggleFS();
  else if (i === 3) {
    const id = (L && L.id) || 'erebor';
    if (S.boardFor !== id) loadBoard(id);
    ES.pzeb = true;
  } else if (!ES.pc) ES.pc = true;
  else {
    nastavPauzu(false);
    ereborClose();
  }
}
// telefon zamknutý / přepnutá aplikace uprostřed souboje → pauza
addEventListener('visibilitychange', () => {
  if (document.hidden && S.ereborOpen && !G.konec && !ES.nacitani) nastavPauzu(true);
});
export function novaHra() {
  nastavPauzu(false);
  ES.aktivni = 'balrog';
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
  ES.kam = 0;
  ES.kamY = 0;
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
    lt: false,
    ltV: 0,
    mav: -1,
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
  cancelAnimationFrame(ES.rafE);
  uvolni(L);
}

/* ---- pomocné křivky ---- */
export const hlad = x => x * x * (3 - 2 * x);
/* skok (Shift): v podřepu se rozmáchne křídly nahoru (0–0,28 s), máchnutím dolů se odrazí (0,28–0,42 s),
   ve vzduchu křídla zase pomalu zvedne (plachtí), dopad 0,95 s a dopérování do 1,2 s.
   kr = poloha křídel: 1 rozmáchnutá nahoru, −1 máchnutá dolů */
export const SKOK = 1.2,
  ROZMACH = 0.28,
  ODRAZ = 0.42,
  DOPAD = 0.95;
export function skokStav(f) {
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
