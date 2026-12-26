/* Kolo Balrog 3D (zkouška, vidí ho jen účet TEST): Balrog ve 3D brání síň v Morii proti vlnám skřetů.
   Neběží na enginu akčních levelů – má vlastní plátno (WebGL2, model.js, sin.js) i smyčku. Ovládání, ukazatele, životy, nabíjení,
   pauza a konec kola jsou ale TYTÉŽ jako v Ereboru a Angmaru: stav G a soubojKrok (js/erebor/souboj.js), hud.js, tlačítka #btns a #joy;
   hodnoty z vylepšení a inventáře (js/ucet/staty-boje.js). Hře pod ním hlásí S.ereborOpen a S.balrog3d (viz js/erebor/akce.js).
   Klávesy jako všude: WSAD běh, mezerník oheň, E bič, Q přitažení, Shift skok (ve vzduchu křídla), F křídla, Esc / P pauza;
   navíc tažení myší / prstem otáčí kameru, kolečko přibližuje. Boj a vlny: boj.js. Ladění pohybu: LADENI. */
import { BUILD, CFG } from '../config.js';
import { DOTYK } from '../balrog/data.js';
import { B, ES, nastavPauzu, pauzaAkce } from '../erebor/engine.js';
import { hud, hudPanel, hudSvet, kresliPauzu, pauzaBox, pauzaPolozky } from '../erebor/hud.js';
import { dotykTlacitka, dotykZapni } from '../erebor/ovladani.js';
import { G, soubojKrok, soubojReset } from '../erebor/souboj.js';
import { applyUpg } from '../ucet/obchod.js';
import { dropLogReset, maKridla } from '../ucet/predmety.js';
import { cdE, dosahSkoku } from '../ucet/staty-boje.js';
import { pr as pravidlo } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { SET } from '../zaklad/nastaveni.js';
import { ohFill } from '../zaklad/pismo.js';
import { preskocSnimek } from '../zaklad/snimky.js';
import { varuj } from '../zaklad/util.js';
import { vrVypni, vrZapnuto } from '../zaklad/vr.js';
import { ac } from '../zaklad/zvuk.js';
import { bojBic, bojDopad, bojKrok, bojLano, bojOhen, bojVlna, mimoPrekazky, nejblizsi, novyBoj, zahraj } from './boj.js';
import { nactiModel, nasob, novaPoza, novyKreslic, perspektiva, pohled, spocitejPozu } from './model.js';
import { CHRLI, dobijeniOhne, novyPlamen } from './plamen.js';
import { nactiSin, novaSin } from './sin.js';
import { barvyVybaveni } from './zare.js';

const LEVEL = { id: 'balrog3d', nazev2: 'Balroga 3D', vyhra: 'Síň je tvoje!' }; // pro ukazatele a závěr (hud.js)
const LADENI = {
  rychlost: 6.2, // m/s
  rozjezd: 26, // zrychlení (m/s²)
  brzda: 32,
  otaceni: 11, // jak rychle se tělo natočí do směru chůze (1/s)
  veVzduchu: 0.35 // podíl rozjezdu a otáčení ve skoku
};
const BEH = 5.21; // m/s při normálním tempu animace (vypisuje 3d/balrog/hra.py); tempo se řídí skutečnou rychlostí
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

S.balrog3d = false;
let K = null; // běžící kolo

function prvek(tag, css, text) {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}
const PLNE = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;border-radius:0;';

export function otevri() {
  if (K) zavri();
  if (vrZapnuto()) vrVypni(); // VR brýle tohle kolo neumí (obraz ani ovladač)
  ac();
  // na dotyku je hra v rámečku stránky jako ostatní kola (tlačítka a joystick jsou společné), na počítači přes celou obrazovku
  const obal = prvek('div', DOTYK ? 'contain:layout paint;background:#0b0504' : 'position:fixed;inset:0;z-index:1000;background:#0b0504;overflow:hidden');
  if (DOTYK) obal.className = 'erebor-c';
  const cv = prvek('canvas', PLNE),
    hc = prvek('canvas', PLNE + 'background:transparent'), // ukazatele
    panel = DOTYK ? prvek('canvas', '') : null,
    napis = prvek(
      'div',
      'position:absolute;left:0;right:0;top:44%;text-align:center;font:24px Georgia,serif;color:#ffb060;pointer-events:none',
      'Načítám Balroga…'
    );
  obal.append(cv, hc, napis);
  if (DOTYK) {
    panel.id = 'ereborPanel';
    const stary = document.getElementById('ereborPanel'); // pruh z dříve otevřeného Ereboru
    if (stary) stary.remove();
    dotykZapni(true, obal, panel);
  } else document.body.appendChild(obal);
  const odpoj = new AbortController();
  const k = {
    obal,
    cv,
    hc,
    ctx: hc.getContext('2d'),
    panel,
    pctx: panel && panel.getContext('2d'),
    odpoj,
    raf: 0,
    posl: 0,
    fps: 0,
    sni: {},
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
    dal: DOTYK ? 13 : 12,
    cil: [0, 2, 0],
    cas: 0,
    svit: { ...barvyVybaveni(), cas: 0, vitr: [0, 0, 0], pul: false }
  };
  K = k;
  S.ereborOpen = S.balrog3d = true;
  S.ereborHraje = false;
  S.ereborZpet = pauza; // systémové Zpět
  // žebříček na serveru tohle kolo zatím nemá: v pauze a na konci jen věta místo dotazu
  S.boardFor = LEVEL.id;
  S.board = [];
  S.boardMsg = 'Zkušební kolo zatím nemá žebříček.';
  nastavPauzu(false);
  G.rezim = 'hra';
  G.konec = null;
  ovladani(k);
  let gl = null;
  try {
    gl = cv.getContext('webgl2', { antialias: true, alpha: false });
  } catch (e) {
    varuj('balrog3d/level', e);
  }
  if (!gl) {
    napis.textContent = 'Tenhle prohlížeč neumí 3D (WebGL 2).';
    return Promise.resolve();
  }
  k.gl = gl;
  cv.addEventListener(
    'webglcontextlost',
    () => {
      cancelAnimationFrame(k.raf); // telefon sebral paměť grafiky
      k.kresli = null;
      napis.textContent = 'Obraz se ztratil. Otevři kolo znovu.';
      obal.append(napis);
    },
    { signal: odpoj.signal }
  );
  return Promise.all([
    nactiModel('modely/balrog.glb?v=' + BUILD, p => (napis.textContent = `Načítám Balroga… ${Math.round(p * 100)} %`), odpoj.signal),
    nactiSin('modely/sin.json?v=' + BUILD, odpoj.signal)
  ])
    .then(([M, D]) => {
      if (K !== k) return M.obrazky.forEach(o => o.close()); // hráč mezitím odešel
      k.D = D;
      k.poza = novaPoza(M);
      k.svit.plamen = novyPlamen(gl, M);
      k.svit.sin = novaSin(gl, D);
      k.poza.usta = 0; // 0–1 otevřená tlama
      k.kresli = novyKreslic(gl, M);
      k.pohyby = M.pohyby;
      k.ruka = M.jmena.findIndex(n => /^ruka.*R$/.test(n));
      novaHra(k);
      napis.remove();
      k.raf = requestAnimationFrame(smycka);
    })
    .catch(e => {
      if (K !== k) return; // zavřeno během stahování
      varuj('balrog3d/level', e);
      napis.textContent = 'Balroga se nepodařilo načíst. Zkus to znovu.';
    });
}
function novaHra(k) {
  try {
    applyUpg(); // vylepšení účtu platí i tady
  } catch (e) {
    varuj('balrog3d/level', e);
  }
  soubojReset();
  dropLogReset();
  G.angmar = true; // ukazatele bez draka: vpravo nahoře G.pravy (vlna)
  G.lv = LEVEL;
  G.pravy = null;
  G.tokMsg = 'Tokeny: zkušební kolo je zatím nedává';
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
    rychlost: LADENI.rychlost * (1 + (CFG.speed / 100) * ((S.UP && S.UP.rychlost) | 0)),
    kridla: maKridla(),
    boj: novyBoj(k.D)
  });
}
export function zavri() {
  const k = K;
  if (!k) return;
  K = null;
  cancelAnimationFrame(k.raf);
  k.odpoj.abort();
  if (k.gl) {
    const e = k.gl.getExtension('WEBGL_lose_context'); // uvolní paměť grafiky hned
    if (e) e.loseContext();
  }
  if (DOTYK) {
    dotykZapni(false, k.obal, k.panel);
    k.panel.remove();
  }
  k.obal.remove();
  nastavPauzu(false);
  G.konec = G.pravy = null;
  G.texty = [];
  S.boardFor = S.board = null; // ať si další okno žebříčku načte svůj
  S.vyzva = null;
  S.ereborOpen = S.balrog3d = S.ereborHraje = false;
  S.ereborZpet = null;
}

/* ---- ovládání ---- */
// Esc / P / ⏸ / Zpět: pauza, po konci kola odchod (jako v ostatních akčních kolech)
function pauza() {
  if (!K) return;
  if (G.konec || !K.kresli) zavri();
  else nastavPauzu(!ES.pauza);
}
function volba(i) {
  if (i === 4 && ES.pc) zavri();
  else pauzaAkce(i);
}
const stisk = (k, co) => k.pamet && !ES.pauza && !G.konec && (k.pamet[co] = PAMET);
const mavni = k => k.mava !== undefined && !ES.pauza && !G.konec && !(k.mava >= 0 && k.mava < 0.6) && (k.mava = 0);
function ovladani(k) {
  const o = { signal: k.odpoj.signal },
    chyt = { signal: k.odpoj.signal, capture: true };
  addEventListener(
    'keydown',
    e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return; // zkratky prohlížeče nechat být
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const c = e.code;
      if (ES.pauza) {
        const n = pauzaPolozky().length;
        if (c === 'Escape' || c === 'KeyP') {
          if (ES.pzeb) ES.pzeb = false;
          else nastavPauzu(false);
        } else if (ES.pzeb) ES.pzeb = false;
        else if (c === 'ArrowUp' || c === 'KeyW') ES.psel = (ES.psel + n - 1) % n;
        else if (c === 'ArrowDown' || c === 'KeyS') ES.psel = (ES.psel + 1) % n;
        else if (c === 'Enter' || c === 'Space') volba(ES.psel);
        return;
      }
      k.kl[c] = true;
      if (c === 'Escape' || c === 'KeyP') pauza();
      else if (c === 'Space') stisk(k, 'ohen');
      else if (c === 'KeyE') stisk(k, 'bic');
      else if (c === 'KeyQ') stisk(k, 'q');
      else if (c === 'ShiftLeft' || c === 'ShiftRight') stisk(k, 'skok');
      else if (c === 'KeyF') mavni(k);
    },
    chyt
  );
  addEventListener(
    'keyup',
    e => {
      e.stopImmediatePropagation();
      k.kl[e.code] = false;
    },
    chyt
  );
  addEventListener('blur', () => (k.kl = {}), o); // přepnutí okna: klávesa by jinak zůstala „stisknutá“
  document.addEventListener(
    'visibilitychange',
    () => {
      k.kl = {};
      if (document.hidden && k.kresli && !G.konec) nastavPauzu(true);
    },
    o
  );
  // společná tlačítka schopností a ⏸ (stejná jako v ostatních kolech)
  const TLAC = { bF: 'ohen', bE: 'bic', bD: 'skok', bQ: 'q' };
  addEventListener(
    'pointerdown',
    e => {
      const b = e.target && e.target.closest && e.target.closest('#bF,#bE,#bD,#bQ,#pause');
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ac();
      if (b.id !== 'pause') stisk(k, TLAC[b.id]);
    },
    chyt
  );
  addEventListener(
    'click',
    e => {
      if (!e.target || !e.target.closest || !e.target.closest('#pause')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      pauza();
    },
    chyt
  );
  k.hc.addEventListener('contextmenu', e => e.preventDefault(), o);
  k.hc.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      k.dal = Math.max(6, Math.min(18, k.dal * Math.exp(Math.sign(e.deltaY) * 0.1)));
    },
    { signal: k.odpoj.signal, passive: false }
  );
  let kamera = null; // { id, x, y }
  k.hc.addEventListener(
    'pointerdown',
    e => {
      e.preventDefault();
      if (ES.pauza) {
        const r = k.hc.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top;
        if (ES.pzeb) ES.pzeb = false;
        else
          for (let i = 0; i < pauzaPolozky().length; i++) {
            const b = pauzaBox(i, k.sirka, k.vyska);
            if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
            ES.psel = i;
            volba(i);
            break;
          }
        return;
      }
      if (G.konec) {
        if (DOTYK && G.konecT > 1 && k.kresli) novaHra(k); // ťuknutí po konci = znovu
        return;
      }
      if (kamera) return;
      if (k.hc.setPointerCapture) k.hc.setPointerCapture(e.pointerId);
      kamera = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    o
  );
  k.hc.addEventListener(
    'pointermove',
    e => {
      if (!kamera || e.pointerId !== kamera.id) return;
      k.kamUhel -= (e.clientX - kamera.x) * 0.006;
      k.kamVyska = Math.max(0.12, Math.min(1.25, k.kamVyska + (e.clientY - kamera.y) * 0.005));
      kamera.x = e.clientX;
      kamera.y = e.clientY;
    },
    o
  );
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) k.hc.addEventListener(t, e => kamera && e.pointerId === kamera.id && (kamera = null), o);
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
// skok ze země (za běhu je to úskok a dobíjí se) a mávnutí křídel ve vzduchu – pravidla jako v Ereboru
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
    zahraj('kridlaMavnuti');
  } else if (p.skok > 0 && !k.leti && (k.skok < 0 || k.skok >= SKOK.dopad) && !(jede && G.skokCd > 0)) {
    p.skok = 0;
    k.skok = 0;
    k.mavl = false;
    k.uskok = jede;
    if (jede) {
      k.vypad = 1 + 0.4 * dosahSkoku();
      G.skokMax = G.skokCd = cdE(CFG.dashCd, 'kridla');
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
      G.lanoMax = G.lanoCd = cdE(CFG.whipCd, 'bic');
      const cil = nejblizsi(k, 11);
      if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z);
    } else {
      p.bic = 0;
      G.bicNab--;
      G.bicPauza = 0;
    }
    zahraj(q ? 'whip' : 'whipKratky');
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
  if (p.ohen > 0 && k.ohen < 0 && G.ohenCd <= 0 && pravidlo('ohen')) {
    p.ohen = 0;
    G.ohenMax = G.ohenCd = dobijeniOhne();
    G.stit = CHRLI;
    const cil = nejblizsi(k, 12);
    if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z); // ve stoje se otočí k nejbližšímu
    if (G.zar >= 100) {
      G.zar = 0;
      bojVlna(k);
    } else {
      k.ohen = 0;
      k.svit.plamen.zacni();
    }
    zahraj('fire');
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
  // společný souboj: nabíjení, kombo, texty (Balrog se mu hlásí stejně jako v Ereboru)
  B.lt = false;
  B.skok = k.skok;
  B.pada = k.leti;
  B.bic = k.bic >= 0 && k.druh === SVIH.E ? k.bic : -1;
  B.lano = k.lano ? 1 : -1;
  soubojKrok(dt, { B, w: k.sirka, h: k.vyska, castice: [], bTelo: k.bTelo, zem: 0 });
  const byl = G.konec;
  bojKrok(k, dt);
  if (!byl && G.konec === 'prohra') zahraj('lose');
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
}

/* ---- snímek ---- */
const PV = new Float32Array(16),
  pr = new Float32Array(16),
  po = new Float32Array(16),
  kde = new Float32Array(16);
function smycka(cas) {
  const k = K;
  if (!k) return;
  k.raf = requestAnimationFrame(smycka);
  if (preskocSnimek(k.sni, cas, false)) return; // telefon: na 120Hz displeji nekreslit dvakrát
  const dt = k.posl ? Math.min(0.05, (cas - k.posl) / 1000) : 1 / 60;
  if (k.posl) k.fps += (1000 / Math.max(1, cas - k.posl) - k.fps) * 0.05;
  k.posl = cas;
  S.ereborHraje = !G.konec && !ES.pauza; // joystick a tlačítka (zaklad/smycka.js)
  try {
    if (!ES.pauza && dt > 0) krok(k, dt);
    kresli(k, ES.pauza ? 0 : dt);
    ukazatele(k);
  } catch (e) {
    varuj('balrog3d/level', e);
  }
}
const rozmer = (c, w, h) => {
  if (c.width === w && c.height === h) return false;
  c.width = w;
  c.height = h;
  return true;
};
// ukazatele, pauza a konec: tatáž kresba jako v ostatních akčních kolech (js/erebor/hud.js)
function ukazatele(k) {
  const { ctx, sirka: w, vyska: h, boj } = k,
    dpr = Math.min(2, devicePixelRatio || 1);
  if (DOTYK) {
    dotykTlacitka(B);
    const pw = k.panel.clientWidth,
      ph = k.panel.clientHeight;
    if (ph) {
      rozmer(k.panel, Math.round(pw * dpr), Math.round(ph * dpr));
      k.pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudPanel(k.pctx, pw, ph);
    }
    k.pruh = !ph; // na šířku je pruh v horním okraji hry
  }
  // na telefonu se plátno ukazatelů překresluje, jen když na něm něco je
  const neco = !DOTYK || k.pruh || G.texty.length || G.bolest > 0 || G.konec || ES.pauza || boj.napisT > 0 || SET.fps;
  const novy = rozmer(k.hc, Math.round(w * dpr), Math.round(h * dpr));
  if (!neco && !k.neco && !novy) return;
  k.neco = neco;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  hudSvet(ctx);
  if (boj.napisT > 0 && !G.konec) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, boj.napisT * 1.6, (2.4 - boj.napisT) * 5);
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(Math.min(52, w * 0.1))}px Georgia,serif`;
    ctx.fillStyle = '#ffb060';
    ohFill(ctx, boj.napis, w / 2, h * 0.3);
    ctx.restore();
  }
  hud(ctx, w, h, DOTYK);
  if (k.pruh) {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, 0, w, 34);
    hudPanel(ctx, w, 34, true);
  }
  if (ES.pauza) kresliPauzu(ctx, w, h);
  if (SET.fps) {
    ctx.font = '14px Georgia,serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(Math.round(k.fps) + ' FPS', w - 10, h - 10);
  }
}
function kresli(k, dt) {
  const { gl, cv } = k,
    dpr = Math.min(S.LQ ? 1 : DOTYK && SET.gr !== 2 ? 1.5 : 2, devicePixelRatio || 1);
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
  k.cil[1] += (2 + y * 0.4 + Math.max(0, y - 2) * 0.4 - k.cil[1]) * f;
  k.cil[2] += (k.z - k.cil[2]) * f;
  k.cas = (k.cas + dt) % 1000;
  const pomer = w / h,
    dal = k.dal * (pomer < 1 ? 1.35 : 1), // na výšku se jinak křídla nevejdou
    v = Math.cos(k.kamVyska) * dal,
    tr = k.otres * k.otres * 0.35,
    cil = [k.cil[0] + tr * Math.sin(k.cas * 71), k.cil[1] + tr * Math.sin(k.cas * 93), k.cil[2] + tr * Math.sin(k.cas * 83)],
    oko = [cil[0] - Math.sin(k.kamUhel) * v, cil[1] + Math.sin(k.kamVyska) * dal, cil[2] - Math.cos(k.kamUhel) * v],
    FOV = 0.87;
  perspektiva(pr, FOV, pomer, 0.3, 300);
  pohled(po, oko, cil);
  nasob(PV, pr, po);
  k.bTelo = k.naObraz(k.x, y + 2.6, k.z);
  const sv = k.svit;
  sv.cas = k.cas;
  sv.vitr[0] = -k.vx * 0.12; // plamínky zůstávají za pohybem
  sv.vitr[1] = -k.vy * 0.06;
  sv.vitr[2] = -k.vz * 0.12;
  sv.pul = !!S.LQ || (DOTYK && SET.gr !== 2);
  sv.plamen.krok(k, dt, kde, sv.pul);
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
// pro bota a ladění
export const stav3d = () => K;
