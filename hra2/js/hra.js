/* Hra 2 – jádro: smyčka, ovládání, pohyb Balroga a kamera. Vlastní WebGL2 kreslení je v model.js a sin.js.
   Klávesy: WSAD běh, mezerník oheň, E bič, Q přitažení, Shift skok (ve vzduchu křídla), F rozmáchnutí křídel, Esc / P pauza;
   tažení myší / prstem otáčí kameru, kolečko přibližuje. Na dotyku tlačítka #btns a joystick (dotyk.js).
   Zatím jediná lokace je zkušební síň se skřety (boj.js). S.menu = za hlavním menu se Balrog jen ukazuje. Ladění pohybu: LADENI. */
import { bojBic, bojDopad, bojKrok, bojLano, bojOhen, bojVlna, mimoPrekazky, nejblizsi, novyBoj } from './boj.js';
import { HRDINA } from './hrdina.js';
import { novaMlha } from './mlha.js';
import { nactiModel, nasob, novaPoza, novyKreslic, perspektiva, pohled, spocitejPozu } from './model.js';
import { SET, ulozNastaveni } from './nastaveni.js';
import { CHRLI, novyPlamen } from './plamen.js';
import { cisla, noveRozhrani, pauzaPolozky } from './rozhrani.js';
import { nactiSin, novaSin } from './sin.js';
import { G, soubojKrok, soubojReset } from './souboj.js';
import { DOTYK, nastavPauzu, prepniObrazovku, S, varuj } from './stav.js';
import { BUILD } from './verze.js';
import { hlidejVykon, preskocSnimek, pulka, rozliseni } from './vykon.js';
import { barvyVybaveni } from './zare.js';
import { ac, zvuk, zvukyKrok } from './zvuky.js';

const LOKACE = { id: 'sin', vyhra: 'Síň je tvoje!' };
const LADENI = {
  rozjezd: 26, // zrychlení (m/s²)
  brzda: 32,
  otaceni: 11, // jak rychle se tělo natočí do směru chůze (1/s)
  veVzduchu: 0.35 // podíl rozjezdu a otáčení ve skoku
};
const DOSLAP = 0.5; // posun zvuku kroku proti cyklu běhu (v polovinách cyklu)
const BEH = 6.67; // m/s při normálním tempu animace (vypisuje 3d/balrog/hra.py); tempo se řídí skutečnou rychlostí
// časy skoku podle animace Skok (3d/balrog/hra.py), v sekundách
const SKOK = { odraz: 3 / 30, mav: 5 / 30, let: 23 / 30, dopad: 25 / 30, konec: 40 / 30 },
  TIHA = 25.3, // m/s²; s odrazem 9,27 m/s vyskočí 1,7 m a letí stejně dlouho jako v animaci
  ODRAZ = 9.27,
  MAVNUTI = 7, // m/s nahoru za každé mávnutí křídel ve vzduchu
  PLACHTENI = 6, // m/s nejrychlejší pád po mávnutí
  // švih bičem (animace Svih_bicem): E krátký a rychlý, Q natažený bič; dalsi = od kdy jde švihnout znovu
  SVIH = {
    E: { od: 11 / 30, dalsi: 30 / 30, konec: 46 / 30, tempo: 2 },
    Q: { od: 4 / 30, dalsi: 40 / 30, konec: 50 / 30, tempo: 1.6 }
  },
  PRASK = 23 / 30, // kdy bič v animaci práskne = zásah
  PAMET = 0.18; // stisk těsně před tím, než akce jde, se provede hned, jak to půjde

let K = null, // stav světa
  naMenu = () => {}, // co udělat při návratu do menu (main.js)
  naNastaveni = () => {};

// načte svět a pustí smyčku; Balrog se zatím jen ukazuje za menu
export function priprav(obal, { menu, nastaveni }) {
  naMenu = menu;
  naNastaveni = nastaveni;
  const cv = document.getElementById('svet'),
    hc = document.getElementById('cisla'),
    k = (K = {
      cv,
      hc, // čísla zásahů
      ctx: hc.getContext('2d'),
      posl: 0,
      fps: 60,
      kl: {},
      vyska: 1, // rozměr obrazu (CSS px)
      sirka: 1,
      bTelo: [0, 0], // střed Balroga na obrazovce
      naObraz: (x, y, z) => {
        const w = PV[3] * x + PV[7] * y + PV[11] * z + PV[15] || 1;
        return [
          ((PV[0] * x + PV[4] * y + PV[8] * z + PV[12]) / w / 2 + 0.5) * k.sirka,
          (0.5 - (PV[1] * x + PV[5] * y + PV[9] * z + PV[13]) / w / 2) * k.vyska
        ];
      },
      kamUhel: 0,
      kamVyska: 0.58, // sklon kamery (rad), víc = shora
      dal: 13.5,
      stranou: [0, 0], // posun obrazu v menu (m), aby Balrog stál vedle nabídky
      cil: [0, 2.5, 0],
      cas: 0,
      svit: { ...barvyVybaveni(), cas: 0, vitr: [0, 0, 0], pul: false }
    });
  k.hud = noveRozhrani(obal, { lokace: LOKACE, volba, odejit: doMenu, znovu: hraj });
  let gl = null;
  try {
    gl = cv.getContext('webgl2', { antialias: true, alpha: false });
  } catch (e) {
    varuj('hra', e);
  }
  if (!gl) return Promise.reject(new Error('Tenhle prohlížeč neumí 3D (WebGL 2).'));
  k.gl = gl;
  cv.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(k.raf); // telefon sebral paměť grafiky
    k.kresli = null;
    k.hud.nacitani(0, 'Obraz se ztratil. Načti stránku znovu.');
  });
  return Promise.all([nactiModel('modely/balrog.glb?v=' + BUILD, p => k.hud.nacitani(p)), nactiSin('modely/sin.json?v=' + BUILD)]).then(([M, D]) => {
    k.D = D;
    k.poza = novaPoza(M);
    k.svit.plamen = novyPlamen(gl, M);
    k.svit.sin = novaSin(gl, D);
    k.svit.mlha = novaMlha(gl);
    k.poza.usta = 0; // 0–1 otevřená tlama
    k.kresli = novyKreslic(gl, M);
    k.pohyby = M.pohyby;
    k.ruka = M.jmena.findIndex(n => /^ruka.*R$/.test(n));
    ovladani(k);
    doMenu();
    k.hud.nacteno();
    k.raf = requestAnimationFrame(smycka);
  });
}
// zpátky do hlavního menu: svět je prázdný a kamera krouží před Balrogem
export function doMenu() {
  const k = K;
  if (!k || !k.kresli) return;
  novaHra(k);
  S.menu = true;
  S.tempo = 0.9;
  k.boj.pauza = Infinity; // žádné vlny
  Object.assign(k, { kamUhel: Math.PI, kamVyska: 0.16, dal: 11 });
  k.hud.ukaz(false);
  naMenu();
}
// začátek hry ve zkušební síni
export function hraj() {
  const k = K;
  if (!k || !k.kresli) return;
  novaHra(k);
  S.menu = false;
  Object.assign(k, { kamUhel: 0, kamVyska: 0.58, dal: DOTYK ? 14.5 : 13.5 });
  k.hud.ukaz(true);
  zvuk('rev');
}
function novaHra(k) {
  soubojReset();
  S.tempo = 1;
  nastavPauzu(false);
  Object.assign(k, {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    uhel: 0,
    mir: null, // kam se má ve stoje natočit (cíl ohně)
    skok: -1, // čas animace skoku, -1 = na zemi
    y: 0,
    vy: 0,
    vrchol: 0,
    leti: false,
    mavl: false, // v tomhle skoku už mávl křídly (pak plachtí)
    uskok: false,
    vypad: 1, // zrychlení úskoku
    skokZ: 0, // plynulé navázání animace při mávnutí: odkud a zbývající váha
    skokZv: 0,
    pamet: { skok: 0, bic: 0, q: 0, ohen: 0 },
    bic: -1, // čas animace švihu, -1 = nešvihá
    druh: SVIH.E,
    prasklo: false,
    bicVaha: 0,
    bicZ: 0,
    bicZv: 0,
    ohen: -1, // s od začátku chrlení, -1 = nechrlí
    mava: -1, // s od F (rozmáchnutí křídel)
    vlna: null, // ohnivá vlna { x, z, r, v }
    lano: null, // natažený bič { t }
    otres: 0,
    jde: 0, // 0–1 váha běhu
    vaha: 0, // 0–1 váha skoku
    tKlid: 0,
    tBeh: 0,
    rychlost: HRDINA.rychlost,
    kridla: HRDINA.kridla.ma,
    boj: novyBoj(k.D),
    kopyto: 0 // které kopyto došláplo naposled (zvuk kroku)
  });
  k.hud.nova();
}
/* ---- ovládání ---- */
// Esc / P / ⏸ / systémové Zpět: pauza, po konci odchod do menu
export function pauza() {
  if (S.menu || !K || !K.kresli) return;
  if (G.konec) doMenu();
  else {
    nastavPauzu(!S.pauza);
    zvuk('klik');
  }
}
function volba(i) {
  if (i !== 4) S.potvrd = false;
  if (i === 0) nastavPauzu(false);
  else if (i === 1) {
    SET.ticho = SET.ticho ? 0 : 1;
    ulozNastaveni();
  } else if (i === 2) prepniObrazovku();
  else if (i === 3) naNastaveni();
  else if (S.potvrd) doMenu();
  else S.potvrd = true;
}
const stisk = (k, co) => !S.pauza && !G.konec && (k.pamet[co] = PAMET);
const mavni = k => !S.pauza && !G.konec && !(k.mava >= 0 && k.mava < 0.6) && (k.mava = 0);
function ovladani(k) {
  addEventListener(
    'keydown',
    e => {
      if (S.menu || S.nastaveni) return; // klávesy má menu.js
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return; // zkratky prohlížeče nechat být
      e.preventDefault();
      if (e.repeat) return;
      const c = e.code;
      if (S.pauza) {
        const n = pauzaPolozky().length;
        if (c === 'Escape' || c === 'KeyP') nastavPauzu(false);
        else if (c === 'ArrowUp' || c === 'KeyW') S.vyber = (S.vyber + n - 1) % n;
        else if (c === 'ArrowDown' || c === 'KeyS') S.vyber = (S.vyber + 1) % n;
        else if (c === 'Enter' || c === 'Space') volba(S.vyber);
        else return;
        zvuk('klik');
        return;
      }
      k.kl[c] = true;
      if (c === 'Escape' || c === 'KeyP') pauza();
      else if (c === 'Enter' && G.konec && G.konecT > 1) hraj();
      else if (c === 'Space') stisk(k, 'ohen');
      else if (c === 'KeyE') stisk(k, 'bic');
      else if (c === 'KeyQ') stisk(k, 'q');
      else if (c === 'ShiftLeft' || c === 'ShiftRight') stisk(k, 'skok');
      else if (c === 'KeyF') mavni(k);
    }
  );
  addEventListener('keyup', e => (k.kl[e.code] = false));
  addEventListener('blur', () => (k.kl = {})); // přepnutí okna: klávesa by jinak zůstala „stisknutá“
  document.addEventListener('visibilitychange', () => {
    k.kl = {};
    if (document.hidden && !S.menu && !G.konec) nastavPauzu(true);
  });
  // dotyková tlačítka schopností a ⏸
  for (const [id, co] of [['bF', 'ohen'], ['bE', 'bic'], ['bD', 'skok'], ['bQ', 'q']])
    document.getElementById(id).addEventListener('pointerdown', e => {
      e.preventDefault();
      ac();
      stisk(k, co);
    });
  document.getElementById('pause').addEventListener('click', pauza);
  k.hc.addEventListener('contextmenu', e => e.preventDefault());
  k.hc.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (S.menu) return;
      k.dal = Math.max(6, Math.min(20, k.dal * Math.exp(Math.sign(e.deltaY) * 0.1)));
    },
    { passive: false }
  );
  let kamera = null; // { id, x, y }
  k.hc.addEventListener(
    'pointerdown',
    e => {
      e.preventDefault();
      if (S.menu || S.pauza || G.konec || kamera) return;
      if (k.hc.setPointerCapture) k.hc.setPointerCapture(e.pointerId);
      kamera = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  );
  k.hc.addEventListener(
    'pointermove',
    e => {
      if (!kamera || e.pointerId !== kamera.id) return;
      k.kamUhel -= (e.clientX - kamera.x) * 0.006;
      k.kamVyska = Math.max(0.12, Math.min(1.25, k.kamVyska + (e.clientY - kamera.y) * 0.005));
      kamera.x = e.clientX;
      kamera.y = e.clientY;
    }
  );
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) k.hc.addEventListener(t, e => kamera && e.pointerId === kamera.id && (kamera = null));
}
// směr z kláves / společného joysticku: [doprava, dopředu], délka nejvýš 1
function smer(k) {
  if (G.konec) return [0, 0];
  const q = k.kl;
  let x = (q.KeyD || q.ArrowRight ? 1 : 0) - (q.KeyA || q.ArrowLeft ? 1 : 0),
    y = (q.KeyW || q.ArrowUp ? 1 : 0) - (q.KeyS || q.ArrowDown ? 1 : 0);
  if (!x && !y) {
    x = S.joyX || 0;
    y = -(S.joyY || 0);
  }
  const l = Math.max(1, Math.hypot(x, y));
  return [x / l, y / l];
}

/* ---- pohyb ---- */
const kUhlu = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // nejkratší cesta z úhlu a do b
const blizko = (a, b, krok) => (a < b ? Math.min(b, a + krok) : Math.max(b, a - krok));
// skok ze země (za běhu je to úskok a dobíjí se) a mávnutí křídel ve vzduchu
function skokKrok(k, dt, jede, sx, sz) {
  const p = k.pamet;
  k.skokZv = Math.max(0, k.skokZv - dt * 8);
  if (p.skok > 0 && k.leti && k.kridla && G.letNab > 0 && !(k.vy < 0 && k.y < 0.5)) {
    p.skok = 0;
    G.letNab--;
    k.vy = Math.max(0, k.vy) * 0.3 + MAVNUTI;
    k.mavl = true;
    k.skokZ = k.skok;
    k.skokZv = 1;
    k.skok = SKOK.mav;
    zvuk('kridla');
  } else if (p.skok > 0 && !k.leti && (k.skok < 0 || k.skok >= SKOK.dopad) && !(jede && G.skokCd > 0)) {
    p.skok = 0;
    k.skok = 0;
    zvuk('skok');
    k.mavl = false;
    k.uskok = jede;
    if (jede) {
      k.vypad = 1 + 0.4 * HRDINA.skok.dosah;
      G.skokMax = G.skokCd = HRDINA.skok.dobijeni;
      G.nezr = Math.max(G.nezr, 0.3); // krátce nezranitelný – dá se proskočit útokem
      k.vx = sx * k.rychlost * k.vypad;
      k.vz = sz * k.rychlost * k.vypad;
    }
  }
  if (k.skok < 0) return;
  const pred = k.skok;
  k.skok += dt;
  if (!k.leti && pred < SKOK.odraz && k.skok >= SKOK.odraz) {
    k.leti = true;
    k.vy = ODRAZ;
    k.vrchol = 0;
  }
  if (k.leti) {
    k.y += k.vy * dt - 0.5 * TIHA * dt * dt;
    k.vy -= TIHA * dt;
    k.vrchol = Math.max(k.vrchol, k.y);
    if (k.mavl) k.vy = Math.max(k.vy, -PLACHTENI);
    k.skok = Math.min(k.skok, SKOK.let); // křídla drží rozevřená, dokud nedopadne
    if (k.y <= 0) {
      k.y = k.vy = 0;
      k.leti = k.uskok = false;
      k.vypad = 1;
      k.skok = SKOK.dopad;
      zvuk('dopad', { sila: Math.min(1, 0.45 + k.vrchol * 0.18) });
      bojDopad(k, k.vrchol);
    }
  } else if (k.skok >= SKOK.konec) k.skok = -1;
}
// bič: E série švihů se zásobníkem (dobíjí ho soubojKrok), Q natažený bič s vlastním dobíjením
function bicKrok(k, dt) {
  const p = k.pamet;
  k.bicZv = Math.max(0, k.bicZv - dt * 9);
  if (k.bic >= 0) k.bic += dt * k.druh.tempo;
  const q = p.q > 0 && G.lanoCd <= 0,
    e = p.bic > 0 && G.bicNab > 0 && !G.bicDobij;
  if ((q || e) && (k.bic < 0 || k.bic >= k.druh.dalsi)) {
    if (k.bic >= 0) {
      k.bicZ = k.bic;
      k.bicZv = 1;
    }
    k.druh = q ? SVIH.Q : SVIH.E;
    k.bic = k.druh.od;
    k.prasklo = false;
    if (q) {
      p.q = 0;
      G.lanoMax = G.lanoCd = HRDINA.lano.dobijeni;
      const cil = nejblizsi(k, 11);
      if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z);
    } else {
      p.bic = 0;
      G.bicNab--;
      G.bicPauza = 0;
    }
    zvuk(q ? 'lano' : 'bic');
  }
  if (k.bic >= PRASK && !k.prasklo) {
    k.prasklo = true;
    if (k.druh === SVIH.E) bojBic(k);
    else if (bojLano(k)) k.lano = { t: 0, e: k.boj.drzi };
  }
  if (k.lano && ((k.lano.t += dt) > 0.7 || k.lano.e.y < -0.05)) k.lano = null;
  if (k.bic >= k.druh.konec) k.bic = -1;
  k.bicVaha = blizko(k.bicVaha, k.bic >= 0 && k.bic < k.druh.konec - 0.25 ? 1 : 0, dt * (k.bic >= 0 ? 12 : 6));
}
// oheň: s plným měřičem ohnivá vlna, jinak chrlení (jde za běhu i ve vzduchu, míří tam, kam je natočený)
function ohenKrok(k, dt) {
  const p = k.pamet;
  if (p.ohen > 0 && k.ohen < 0 && G.ohenCd <= 0) {
    p.ohen = 0;
    G.ohenMax = G.ohenCd = CHRLI + HRDINA.ohen.dobijeni;
    G.stit = CHRLI;
    const cil = nejblizsi(k, 12);
    if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z); // ve stoje se otočí k nejbližšímu
    if (G.zar >= 100) {
      G.zar = 0;
      zvuk('vlna_ohne');
      bojVlna(k);
    } else {
      k.ohen = 0;
      k.svit.plamen.zacni();
      zvuk('ohen');
    }
  } else if (k.ohen >= 0) {
    if (k.ohen > 0.15) bojOhen(k, dt);
    if ((k.ohen += dt) >= CHRLI || G.konec === 'prohra') k.ohen = -1;
  }
  k.poza.usta = blizko(k.poza.usta, k.ohen >= 0 ? 1 : 0, dt * (k.ohen >= 0 ? 12 : 5));
  if (k.vlna) {
    k.vlna.v += dt / 0.55;
    k.vlna.r = 0.5 + k.vlna.dosah * Math.sqrt(k.vlna.v);
    if (k.vlna.v >= 1) k.vlna = null;
  }
}
export function krok(k, dt) {
  const [doprava, dopredu] = smer(k),
    s = Math.sin(k.kamUhel),
    c = Math.cos(k.kamUhel),
    sx = s * dopredu - c * doprava,
    sz = c * dopredu + s * doprava,
    cx = sx * k.rychlost * k.vypad,
    cz = sz * k.rychlost * k.vypad,
    jede = !!(doprava || dopredu),
    vzduch = k.leti ? LADENI.veVzduchu : 1;
  for (const i in k.pamet) k.pamet[i] = Math.max(0, k.pamet[i] - dt);
  // rychlost jde k cílové stálým zrychlením
  const dx = cx - k.vx,
    dz = cz - k.vz,
    d = Math.hypot(dx, dz),
    a = (jede ? LADENI.rozjezd : LADENI.brzda) * vzduch * dt;
  if (d <= a) {
    k.vx = cx;
    k.vz = cz;
  } else {
    k.vx += (dx / d) * a;
    k.vz += (dz / d) * a;
  }
  const x0 = k.x,
    z0 = k.z;
  k.x += k.vx * dt;
  k.z += k.vz * dt;
  mimoPrekazky(k.D, k, 0.95, k.y);
  if (jede) {
    k.uhel += kUhlu(k.uhel, Math.atan2(cx, cz)) * (1 - Math.exp(-LADENI.otaceni * vzduch * dt));
    k.mir = null;
  } else if (k.mir !== null) k.uhel += kUhlu(k.uhel, k.mir) * (1 - Math.exp(-14 * dt));
  skokKrok(k, dt, jede, sx, sz);
  bicKrok(k, dt);
  ohenKrok(k, dt);
  if (k.mava >= 0 && (k.mava += dt) > 1) k.mava = -1;
  k.otres = Math.max(0, k.otres - dt * 2.6);
  soubojKrok(dt, k.skok < 0 && !k.leti, k.bTelo);
  const byl = G.konec;
  bojKrok(k, dt);
  if (!byl && G.konec === 'prohra') {
    S.tempo = 0.8;
    zvuk('prohra');
  }
  // prolínání: skok naskočí hned, po dopadu při běhu rychle zmizí
  const v = Math.min(Math.hypot(k.vx, k.vz), Math.hypot(k.x - x0, k.z - z0) / dt), // o stěnu neběží na místě
    doskok = !k.leti && k.skok >= SKOK.dopad && v > 0.5,
    padl = G.konec === 'prohra' && !k.leti;
  if (padl) k.skok = SKOK.odraz; // padlý Balrog klesne do podřepu
  k.vaha = blizko(k.vaha, k.skok >= 0 && !doskok ? 1 : 0, dt * (padl ? 3 : k.skok >= 0 && !doskok ? 14 : 5.5));
  if (doskok && k.vaha <= 0) k.skok = -1;
  k.jde = blizko(k.jde, Math.min(1, v / (k.rychlost * 0.45)), dt * 6);
  k.tKlid = (k.tKlid + dt) % k.pohyby.Klid.delka;
  k.tBeh = (k.tBeh + (dt * v) / BEH) % k.pohyby.Beh.delka;
  // dvě došlápnutí za jeden cyklus běhu
  const kopyto = Math.floor((k.tBeh / k.pohyby.Beh.delka) * 2 + DOSLAP);
  if (kopyto !== k.kopyto) {
    k.kopyto = kopyto;
    if (v > 1.5 && k.skok < 0) zvuk('krok');
  }
}

/* ---- snímek ---- */
const PV = new Float32Array(16),
  pr = new Float32Array(16),
  po = new Float32Array(16),
  kde = new Float32Array(16);
function smycka(cas) {
  const k = K;
  if (!k.kresli) return;
  k.raf = requestAnimationFrame(smycka);
  if (preskocSnimek(cas)) return;
  const dt = k.posl ? Math.min(0.05, (cas - k.posl) / 1000) : 1 / 60,
    hraje = !S.menu && !S.pauza && !G.konec;
  if (k.posl) k.fps += (1000 / Math.max(1, cas - k.posl) - k.fps) * 0.05;
  k.posl = cas;
  hlidejVykon(k.fps, dt);
  if (k.hraje !== hraje) document.body.classList.toggle('hraje', (k.hraje = hraje)); // tlačítka a joystick
  try {
    if (S.menu) {
      k.tKlid = (k.tKlid + dt) % k.pohyby.Klid.delka;
      k.kamUhel = Math.PI + 0.45 * Math.sin(k.cas * 0.16);
      const uzky = k.sirka < k.vyska;
      k.stranou = uzky ? [0, -1.5] : [-2.6, 0];
    } else {
      k.stranou = [0, 0];
      if (!S.pauza && dt > 0) krok(k, dt);
    }
    kresli(k, S.pauza ? 0 : dt);
    ukazatele(k, dt);
  } catch (e) {
    varuj('hra', e);
  }
}
const rozmer = (c, w, h) => {
  if (c.width === w && c.height === h) return false;
  c.width = w;
  c.height = h;
  return true;
};
// ukazatele, pauza a konec kreslí rozhrani.js; na plátno jdou jen čísla zásahů (překresluje se, jen když nějaká jsou)
function ukazatele(k, dt) {
  zvukyKrok(k, { ticho: S.menu || S.pauza || !!G.konec, slabost: S.menu ? 0 : k.hud.krok(k, dt) });
  const { ctx, sirka: w, vyska: h } = k,
    dpr = Math.min(2, devicePixelRatio || 1),
    novy = rozmer(k.hc, Math.round(w * dpr), Math.round(h * dpr)),
    neco = G.texty.length > 0 && !S.pauza && !(G.konec && G.konecT > 0.9);
  if (!neco && !k.neco && !novy) return;
  k.neco = neco;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (neco) cisla(ctx, dpr, w);
}
function kresli(k, dt) {
  const { gl, cv } = k,
    dpr = rozliseni();
  k.sirka = Math.max(1, cv.clientWidth);
  k.vyska = Math.max(1, cv.clientHeight);
  const w = Math.round(k.sirka * dpr),
    h = Math.round(k.vyska * dpr);
  rozmer(cv, w, h);
  gl.viewport(0, 0, w, h);
  const y = k.y,
    zv = k.skokZv * k.skokZv,
    f0 = k.mava >= 0 ? Math.min(1, k.mava * 8, (1 - k.mava) * 5) : 0;
  spocitejPozu(
    k.poza,
    [
      ['Skok', Math.max(0, k.skok), k.vaha * (1 - zv)],
      ['Skok', k.skokZ, k.vaha * zv],
      ['Beh', k.tBeh, (1 - k.vaha) * k.jde],
      ['Klid', k.tKlid, (1 - k.vaha) * (1 - k.jde)]
    ],
    [
      ['Skok', k.mava < 0.6 ? 8 / 30 : 8 / 30 + (k.mava - 0.6) * 1.2, f0, k.poza.M.kridla],
      ['Svih_bicem', k.bicZ, k.bicZv > 0 ? k.bicVaha : 0],
      ['Svih_bicem', k.bic >= 0 ? k.bic : k.druh.konec, k.bicVaha * (1 - k.bicZv)],
      ['Klid', k.tKlid, k.vaha * 0.8, k.poza.M.ohen]
    ]
  );
  const s = Math.sin(k.uhel),
    c = Math.cos(k.uhel);
  kde.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, k.x, y, k.z, 1]);
  // kamera jede za Balrogem s malým zpožděním, skok sleduje jen zčásti (je vidět, jak vysoko je)
  const f = 1 - Math.exp(-9 * dt);
  k.cil[0] += (k.x - k.cil[0]) * f;
  k.cil[1] += (2.5 + y * 0.4 + Math.max(0, y - 2) * 0.4 - k.cil[1]) * f;
  k.cil[2] += (k.z - k.cil[2]) * f;
  k.cas = (k.cas + dt) % 1000;
  const pomer = w / h,
    dal = k.dal * (pomer < 1 ? 1.35 : 1), // na výšku se jinak křídla nevejdou
    v = Math.cos(k.kamVyska) * dal,
    tr = k.otres * k.otres * 0.35,
    [bok, vys] = k.stranou,
    cil = [
      k.cil[0] + tr * Math.sin(k.cas * 71) - bok * Math.cos(k.kamUhel),
      k.cil[1] + tr * Math.sin(k.cas * 93) + vys,
      k.cil[2] + tr * Math.sin(k.cas * 83) + bok * Math.sin(k.kamUhel)
    ],
    oko = [cil[0] - Math.sin(k.kamUhel) * v, cil[1] + Math.sin(k.kamVyska) * dal, cil[2] - Math.cos(k.kamUhel) * v],
    FOV = 0.87;
  perspektiva(pr, FOV, pomer, 0.3, 300);
  pohled(po, oko, cil);
  nasob(PV, pr, po);
  k.bTelo = k.naObraz(k.x, y + 3.1, k.z);
  const sv = k.svit;
  sv.cas = k.cas;
  sv.vitr[0] = -k.vx * 0.12; // plamínky zůstávají za pohybem
  sv.vitr[1] = -k.vy * 0.06;
  sv.vitr[2] = -k.vz * 0.12;
  sv.pul = pulka();
  sv.plamen.krok(k, dt, kde, sv.pul);
  sv.mlha.krok(k, dt, sv.pul);
  sv.sin.nastav(k.boj.nep);
  sv.vlna = k.vlna;
  sv.lano = null;
  if (k.lano && k.ruka >= 0) {
    const r = k.poza.svet[k.ruka],
      e = k.lano.e;
    sv.lano = {
      a: [kde[0] * r[12] + kde[8] * r[14] + k.x, r[13] + y, kde[2] * r[12] + kde[10] * r[14] + k.z],
      b: [e.x, e.y + 1.05 - 0.8 * e.pad, e.z],
      sila: Math.min(1, (0.7 - k.lano.t) * 5)
    };
  }
  k.kresli(
    k.poza,
    { PV, oko, cil, obzor: Math.tan(k.kamVyska) / Math.tan(FOV / 2), prava: [po[0], po[4], po[8]], nahoru: [po[1], po[5], po[9]] },
    kde,
    [k.x, 0, k.z],
    y,
    sv
  );
}
// na ladění z konzole
export const svet = () => K;
