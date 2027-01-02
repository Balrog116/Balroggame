/* Hra 2 – jádro: smyčka, ovládání, pohyb Balroga, schopnosti, přechod mezi lokacemi a kamera. Vlastní WebGL2 kreslení je v model.js a sin.js.
   Klávesy: WSAD běh, mezerník skok (ve vzduchu znovu; se směrem letu sám plachtí), Shift posun, E bič, Q přitažení, 1 přískok k označenému, 2 meč, 3 oheň, 4 vlna, 5 vír, 6 trhlina, 7 zkáza z nebes (schopnosti.js),
   Tab / kliknutí označí nepřítele, F použít (brána, obchod), I inventář, K schopnosti, Z kamera za Balroga, Esc / P pauza; tažení otáčí kameru, kolečko přibližuje.
   Ovladač řeší ovladac.js (NA_OVLADACI = co z něj hra umí).
   Na dotyku tlačítka #btns a joystick (dotyk.js). S.menu = za hlavním menu se Balrog jen ukazuje. Ladění pohybu: LADENI. */
import { DRUHY } from './druhy.js';
import { MORIA, MISTA, SINE, poskladej } from './mista.js';
import { bojNapreh, bojSleh, kopni, bojCukni, bojDopad, bojKrok, bojMec, bojOhen, bojPriskok, bojPritah, bojPust, bojVlna, daleko, hlas, hrozba, mimoPrekazky, nadPropasti, nejblizsi, novyBoj, oznac, seber, bojZreceni, otevriTruhlu, tezkeRany } from './boj.js';
import { HRDINA } from './hrdina.js';
import { NAVIC, novyBic, SLEHY } from './bic.js';
import { schopnostiKrok, schopnostiSvetla, VIR, zanekPrazdny, zaneprazdnen } from './schopnosti.js';
import { chomac, noveZivly, vybuch } from './zivly.js';
import { otevriOkno } from './inventar.js';
import { novaMlha } from './mlha.js';
import { otevriMapu } from './mapa.js';
import { nactiModel, nasob, novaPoza, novyKreslic, perspektiva, pohled, spocitejPozu } from './model.js';
import { SET, ulozNastaveni } from './nastaveni.js';
import { ovladacKrok } from './ovladac.js';
import { CHRLI, novyPlamen } from './plamen.js';
import { preletKrok, zacniPrelet } from './prelet.js';
import { nasazena, ozij, P, SKILLY, podoba, skonciVyuku, zacniVyuku } from './postava.js';
import { obarviOhen } from './barva-ohne.js';
import { otevrena } from './rise.js';
import { hlaskyKrok, hlaskyNove, rekniKovar } from './hlasky.js';
import { ukolKrok } from './ukol.js';
import { cisla, noveRozhrani, pauzaPolozky, znacky } from './rozhrani.js';
import { novyObraz } from './obraz.js';
import { nactiSin, novaSin } from './sin.js';
import { G, nabij, soubojKrok, soubojReset, text } from './souboj.js';
import { DOTYK, nastavPauzu, prepniObrazovku, S, varuj } from './stav.js';
import { novaStopa } from './stopa.js';
import { BUILD } from './verze.js';
import { pozy } from './nepratele.js';
import { jiskryKrok } from './jiskry.js';
import { kresliTabuli, naTabuli, oci, pripravTabuli, tabule, VR_VYSKA } from './vr.js';
import { hlidejVykon, preskocSnimek, pulka, rozliseni } from './vykon.js';
import { pribehKrok } from './pribeh.js';
import { novaVyuka, zacniFilm } from './vyuka.js';
import { vyskaV } from './vyska.js';
import { barvyVybaveni } from './zare.js';
import { hudbaMista, ac, zvuk, zvukyKrok } from './zvuky.js';

// start = [x, z, úhel]; siny = jména síní; mista = kde jde něco použít: { x, z, r, n (nápis), akce (popis tlačítka),
// jdi (lokace), dal (o kolo těžší), po (až padne boss) nebo okno }
export const LOKACE = {
  mesto: {
    n: 'Moria',
    klid: true,
    start: [0, 2, 0],
    vzhled: MORIA,
    mista: [
      { x: 0, z: 69, r: 5.5, vys: 8.5, n: 'Hlubší síně', akce: 'Vstoupit do síní', jdi: 'sin' },
      { x: 0, z: 39.5, r: 6, vys: 11.5, n: 'Teleporter', akce: 'Otevřít mapu', okno: 'mapa' },
      { x: -58, z: 22, r: 13, vys: 8, n: 'Trpasličí tržiště', akce: 'Prohlédnout poklady', okno: 'obchod' },
      { x: 58, z: 22, r: 12, vys: 8, n: 'Durinova výheň', akce: 'Kovat a vylepšovat', okno: 'vybava' },
      { x: 24, z: 48, r: 4.6, vys: 8, n: 'Most Khazad-dûm', akce: 'Vstoupit na most', jdi: 'most' },
      { x: -23.5, z: 48, r: 4.8, vys: 11, n: 'Západní brána', akce: 'Vyjít k jezeru', jdi: 'brana' },
      { x: 22.5, z: -4, r: 5, vys: 7.8, n: 'Důl pod Morií', akce: 'Zopakovat výuku', jdi: 'sachta' },
      { x: -22.5, z: -4, r: 5, vys: 7.8, n: 'Mithrilové žíly', akce: 'Bránit mithril', jdi: 'zily' },
      { x: 0, z: -11, r: 5.5, vys: 7, n: 'Trůn', akce: 'Usednout na trůn a vládnout', okno: 'rise' }
    ],
    lide: []
  },
  sin: {
    n: 'Síně Morie',
    bossRany: 0.5,
    start: [0, 7, 0],
    vzhled: SINE,
    siny: ['Vstupní síň', 'Velká síň Trpasluje', 'Síň obřích sloupů', 'Trollí doupě'],
    mista: [
      { x: 0, z: -5, r: 3.4, vys: 6.8, n: 'Moria', akce: 'Zpátky do Morie', jdi: 'mesto' },
      { x: 39.5, z: 122, r: 4.5, vys: 6.8, n: 'Moria', akce: 'Zpátky do Morie', jdi: 'mesto', po: true },
      { x: 56, z: 132.5, r: 4.5, vys: 6.8, n: 'Hlouběji', akce: 'Jít hlouběji (těžší kolo)', jdi: 'sin', dal: true, po: true }
    ],
    lide: []
  },
  ...MISTA // nová místa Středozemě (mista.js)
};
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
  MAVNUTI = 8.5, // m/s nahoru za každý další výskok ve vzduchu
  PAD = 7, // m/s nejrychlejší pád po něm
  NAKLON = 0.95, // rad, jak moc se při plachtění položí dopředu
  HRUD = 2.6, // m, kolem čeho se naklání
  // mávání při plachtění: klidné kmity a navíc síla po výskoku ve vzduchu (rad, kmitů za s); konec křídla jde o kus později
  MAVANI = { klid: 0.24, vyskok: 0.42, tempo: 0.62, rychleji: 0.75, zpozdeni: 0.95 },
  PLACHTENI = 2.4, // m/s klesání při plachtění; vodorovně letí o čtvrtinu rychleji, takže výška = dálka
  DASH = 0.2, // s, jak dlouho trvá posun
  CUK = [2.5, -0.9, -0.38], // rad, póza cuknutí: rameno, loket, trup
  MEC = { zasah: 0.28, konec: 0.7 }, // s rány mečem
  MEC3 = { zasah: 0.46, konec: 0.98 }, // třetí rána: napřáhne se a s celým tělem se otočí dokola
  // švih bičem (animace Svih_bicem): E krátký a rychlý, Q natažený bič; dalsi = od kdy jde švihnout znovu
  SVIH = {
    E: { od: 11 / 30, dalsi: 9, konec: 46 / 30, tempo: 2 }, // kdy jde navázat, řídí SLEHY (bic.js)
    T: { od: 3 / 30, dalsi: 9, konec: 46 / 30, tempo: 2.2 }, // třetí, těžký šleh: napřáhne se déle
    Q: { od: 4 / 30, dalsi: 40 / 30, konec: 50 / 30, tempo: 1.6 }
  },
  PRASK = 23 / 30, // kdy bič v animaci práskne = zásah
  LANO = { obmotani: 0.22, cuk: 0.27, pust: 0.7, konec: 0.95 }, // s přitažení (Q) od zásahu: omotá, cukne, pustí, stáhne se
  PAMET = 0.18; // stisk těsně před tím, než akce jde, se provede hned, jak to půjde

let K = null, // stav světa
  naMenu = () => {}, // co udělat při návratu do menu (main.js)
  naNastaveni = () => {},
  naNapovedu = () => {};

// načte svět a pustí smyčku; Balrog se zatím jen ukazuje za menu
export function priprav(obal, { menu, nastaveni, napoveda }) {
  naMenu = menu;
  naNastaveni = nastaveni;
  naNapovedu = napoveda;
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
        if (k.D && k.D.vysky) y += vyskaV(k.D, x, z) - vyskaV(k.D, k.x, k.z);
        if (S.vr && k.tabule) return naTabuli(k.tabule, x, y, z, k.sirka, k.vyska);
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
      okno: 0, // 0–1 kamera u otevřeného inventáře
      // po změně výbavy a schopností: nová barva záře a rychlost
      vybaveno: () => {
        Object.assign(k.svit, barvyVybaveni(), { maRohy: !!nasazena('rohy') });
        obarviOhen(podoba());
        k.rychlost = HRDINA.rychlost;
      },
      svit: { kruhy: [], cas: 0, vitr: [0, 0, 0], pul: false, hori: 1 } // hori = síla ohně na těle (0 = uhašený v jezeře)
    });
  k.hud = noveRozhrani(obal, { volba, odejit: doMenu, znovu, domu: () => vejdi('mesto'), pouzij, okno: co => stiskOkno(co) });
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
  const data = j => nactiSin(`modely/${j}.json?v=${BUILD}`);
  return Promise.all([nactiModel('modely/balrog.glb?v=' + BUILD, p => k.hud.nacitani(p)), data('mista/moria'), data('mista/sin'), data('troll'), Promise.all([0, 1, 2].map(i => data('nep/skret' + i))), data('nep/truhla')]).then(([M, mesto, sin, troll, skreti, truhla]) => {
    mesto.vzhled = LOKACE.mesto.vzhled;
    sin.vzhled = LOKACE.sin.vzhled;
    k.data = { mesto, sin };
    k.poza = novaPoza(M);
    k.svit.plamen = novyPlamen(gl, M);
    k.svit.stopa = novaStopa(gl, M);
    k.svit.slehBic = novyBic(gl);
    k.svit.zivly = noveZivly(gl);
    k.svit.sin = novaSin(gl, k.data, { ...Object.fromEntries(skreti.map((s, i) => ['skret' + i, { ...s, uv: !!s.textura, vel: 1.08 }])), troll: { ...troll, vel: 3.4 } });
    k.svit.sin.pridejDruh('truhla', { ...truhla, uv: !!truhla.textura, vel: DRUHY.truhla.vel });
    k.svit.mlha = novaMlha(gl);
    k.poza.usta = 0; // 0–1 otevřená tlama
    k.kresli = novyKreslic(gl, M);
    k.obraz = novyObraz(gl);
    k.svit.okno = [0, 0, 1, 1];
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
  if (S.vyuka) skonciVyuku();
  novaHra(k, 'mesto');
  k.prelet = null;
  k.hud.prelet(0);
  S.menu = true;
  S.tempo = 0.9;
  Object.assign(k, { x: 0, z: 0, uhel: 0, kamUhel: Math.PI, kamVyska: 0.16, dal: 11, cil: [0, 2.5, 0] });
  k.hud.ukaz(false);
  naMenu();
}
// začátek hry: městečko
export function hraj() {
  if (!K || !K.kresli) return;
  vejdi(P.hotovo.sachta ? 'mesto' : 'sachta'); // poprvé začíná výukou (vyuka.js)
}
export function znovuVyuku() {
  nastavPauzu(false);
  if (K && K.kresli) vejdi('sachta');
}
// do Morie se vrací dveřmi, kterými odešel (pokračování patří ke dveřím svého začátku)
const dvereZ = id => {
  while (LOKACE[id].rodic) id = LOKACE[id].rodic;
  return LOKACE.mesto.mista.find(m => m.jdi === id);
};
function postavKeDverim(k, m) {
  const u = Math.atan2(-m.x, 22 - m.z); // kouká do středu síně
  k.uhel = u;
  k.x = Math.abs(m.x) < 1 ? m.x : m.x - Math.sign(m.x) * 9.5;
  k.z = Math.abs(m.x) < 1 ? m.z - 9.5 : m.z;
}
// přejde do lokace; kořist, která ještě leží na zemi, si vezme s sebou
export function vejdi(id, kolo = 1) {
  const k = K,
    L = LOKACE[id];
  if (L.vzhled && (!k.data[id] || modelyMista(L).some(T => !k.svit.sin.maDruh(T.model)))) return nactiMisto(k, id, kolo);
  if (!S.menu && !G.konec) seber(k, true);
  const odkud = !S.menu && id === 'mesto' && dvereZ(k.lokace);
  if (id === 'sachta') zacniVyuku();
  else if (S.vyuka) skonciVyuku();
  novaHra(k, id, kolo);
  S.menu = false;
  if (odkud) postavKeDverim(k, odkud);
  k.kamUhel = k.uhel;
  k.kamVyska = !L.vzhled ? 0.5 : L.vzhled.venku ? 0.33 : 0.42; // venku níž, ať je vidět obzor a co na něm stojí
  k.dal = DOTYK ? 14.5 : 13.5;
  k.cil = [k.x, 2.5, k.z];
  hlas(k.boj, kolo > 1 ? 'Kolo ' + kolo : 'Vstupuješ', L.n);
  k.hud.prelet(0);
  k.prelet = kolo === 1 && !S.vr ? zacniPrelet(id) : null;
  if (S.vyuka) {
    novaVyuka();
    zacniFilm(k);
    return;
  }
  if (k.prelet) return k.hud.prelet(1, L.n); // nejdřív se kamera porozhlédne, vstup dokončí konecPreletu
  vstup(k);
}
// po smrti: v pokračování (věž, jezero…) znovu od jeho začátku, jinak v Morii
function znovu() {
  const zde = LOKACE[K.lokace].rodic || LOKACE[K.lokace].znovu;
  vejdi(zde ? K.lokace : 'mesto', zde ? K.boj.kolo : 1);
}
function vstup(k) {
  k.hud.ukaz(true);
  if (!LOKACE[k.lokace].klid && !S.vyuka) zvuk('rev'); // zařve až tam, kde se bojuje
}
export function konecPreletu() {
  if (K && K.film) return (K.film.preskoc = true);
  if (!K || !K.prelet) return false;
  K.prelet = null;
  K.kl = {};
  K.hud.prelet(0);
  vstup(K);
  return true;
}
const modelyMista = L => (L.druhy || []).map(j => DRUHY[j]).filter(T => T.model);
// nové místo se stahuje až při první cestě: mapa a nepřátelé, kteří tam žijí
function nactiMisto(k, id, kolo) {
  if (k.nacita) return;
  k.nacita = true;
  const L = LOKACE[id],
    chce = modelyMista(L).filter((T, i, V) => !k.svit.sin.maDruh(T.model) && V.findIndex(q => q.model === T.model) === i);
  let hotovo = 0;
  const stahni = u =>
    nactiSin(`modely/${u}.json?v=${BUILD}`).then(d => {
      k.hud.nacitani(++hotovo / (chce.length + 1), '', L.n);
      return d;
    });
  k.hud.nacitani(0.02, '', L.n);
  Promise.all([k.data[id] || stahni('mista/' + id), ...chce.map(T => stahni('nep/' + T.model))])
    .then(async ([D, ...modely]) => {
      k.svit.sin.nechDruhy(modelyMista(L).map(T => T.model));
      modely.forEach((s, i) => k.svit.sin.pridejDruh(chce[i].model, { ...s, uv: !!s.textura, vel: chce[i].vel, kridla: chce[i].kridla, naBok: chce[i].naBok, duch: chce[i].duch }));
      if (!k.data[id]) {
        k.data[id] = D;
        poskladej(L, D);
      }
      await k.svit.sin.obrazky(8000);
      k.nacita = false;
      k.hud.nacteno();
      vejdi(id, kolo);
    })
    .catch(e => {
      k.nacita = false;
      k.hud.nacteno();
      varuj('misto', e);
      text(k.sirka / 2, k.vyska * 0.3, 'Místo se nepodařilo načíst', '#ff8a5a');
    });
}
function novaHra(k, id, kolo) {
  soubojReset();
  S.tempo = 1;
  nastavPauzu(false);
  const L = LOKACE[id];
  const boj = novyBoj(k.data[id], L.klid, kolo, L);
  k.D = boj.D;
  k.film = null;
  S.vyuka = id === 'sachta';
  S.rada = null;
  k.svit.sin.lokace(id);
  k.vybaveno();
  Object.assign(k, {
    lokace: id,
    x: L.start[0],
    z: L.start[1],
    vx: 0,
    vz: 0,
    uhel: L.start[2],
    mir: null, // kam se má ve stoje natočit (cíl ohně)
    skok: -1, // čas animace skoku, -1 = na zemi
    y: 0,
    vy: 0,
    vrchol: 0,
    leti: false,
    mavl: false, // v tomhle skoku už mávl křídly
    drzi: false, // drží tlačítko skoku na dotyku
    drziBic: false,
    plachti: false,
    dash: -1, // zbývá s posunu, pod nulou je po něm
    dashX: 0,
    dashZ: 0,
    priskok: null, // přískok k nepříteli { e, t, T, x, z, y }
    mec: -1, // s od začátku rány mečem, -1 = nic
    mecBil: false,
    mecTed: 0,
    mecRada: 0, // kolikátá rána z trojice
    mecOkno: 0, // s, dokdy jde trojice navázat
    zriti: false, // padá i s mečem k zemi
    zritil: false, // poslední rána mečem bylo zřícení
    bicStrana: 1, // bič šlehá střídavě z jedné a z druhé strany
    vx0: 0, // rychlost v minulém snímku (váha těla)
    vz0: 0,
    rve: 0, // s řevu s rozpaženýma rukama
    kopX: 0, // ťuknutí do kamery od rány
    kopZ: 0,
    teloV: [0, 0, 0, 0],
    rana: (smer, sila) => ranaDoTela(k, smer, sila),
    stop: 0, // s zastavení obrazu při silném zásahu
    pomalu: 0, // s zpomalených nepřátel po dokonalém úskoku
    mecStrana: -1, // 1 = seká zleva nahoře doprava dolů, -1 = zprava nahoře doleva dolů; každá rána z druhé strany
    oznac: null, // označený nepřítel
    misto: null, // co jde právě použít (LOKACE.mista)
    skokZ: 0, // plynulé navázání animace při mávnutí: odkud a zbývající váha
    skokZv: 0,
    pamet: { skok: 0, dash: 0, bic: 0, pritah: 0, priskok: 0, mec: 0, ohen: 0, vlna: 0, vir: 0, trhlina: 0, udun: 0 },
    umi: zanekPrazdny(), // právě běžící schopnosti 5–7 (schopnosti.js)
    sleh: null, // šleh bičem (E) { t, druh, uhel, strana, cislo, trefa, n }
    slehRada: 0, // kolikátý šleh z trojice je na řadě
    slehOkno: 0,
    slehu: 0,
    bic: -1, // čas animace švihu, -1 = nešvihá
    druh: SVIH.E,
    prasklo: false,
    bicVaha: 0,
    bicZ: 0,
    bicZv: 0,
    ohen: -1, // s od začátku chrlení, -1 = nechrlí
    mava: -1, // s od F (rozmáchnutí křídel)
    vlna: null, // tlaková vlna { x, z, r, v }
    lano: null, // natažený bič { t, e, cukl, pustil }
    otres: 0,
    jde: 0, // 0–1 váha běhu
    vaha: 0, // 0–1 váha skoku
    tKlid: 0,
    tBeh: 0,
    mavT: 0, // fáze mávání křídly v letu a jak je zrovna silné
    mavS: 0,
    let: 0, // 0–1 položení do plachtění a náklon do zatáčky
    skrci: 0, // 0–1 křídla přitažená k tělu při posunu za letu
    bok: 0,
    siny: L.siny,
    mista: L.mista.filter(m => !m.po),
    lide: L.lide.map(l => ({ sit: 'skret2', typ: 2, klid: true, y: 0, faze: 0, beh: 0, pad: 0, hit: 0, hori: 0, ...l })),
    nazev: L.n,
    vitez: L.vitez,
    // co s Balrogem dělají bossové (kouzla.js): tma kolem, obrácené směry, zlomený meč, morgulská rána
    tma: 0,
    tmaT: 0,
    obracene: 0,
    bezMece: 0,
    krvaci: 0,
    cepel: false, // má čepel z Mohyl (Král nazgúlů)
    zpomalen: 0, // s, jak dlouho ještě vázne v síti nebo v mrazu
    odhozX: 0, // odhození kouzlem (m/s)
    odhozZ: 0,
    hodiny: null, // časovače místa (mista.js)
    scena: null, // příběh právě hraje (pribeh.js)
    scenaByla: false,
    frodo: null, // hon na půlčíka s Prstenem (frodo.js)
    konecByl: false, // volba konce už se ukázala (konec.js)
    konecT: 0,
    zily: null, // vlny trpaslíků (zily.js)
    zilyMa: false,
    pada: false,
    nad: false, // je nad propastí
    boj,
    kopyto: 0 // které kopyto došláplo naposled (zvuk kroku)
  });
  k.ukol = null;
  k.hud.nova();
  hlaskyNove(k, L.klid);
}
/* ---- ovládání ---- */
// Esc / P / ⏸ / systémové Zpět: pauza, po konci odchod do menu
export function pauza() {
  if (S.menu || !K || !K.kresli || konecPreletu()) return;
  if (G.konec) doMenu();
  else {
    nastavPauzu(!S.pauza);
    zvuk('klik');
  }
}
function volba(i) {
  const co = pauzaPolozky()[i][0];
  if (co !== 'menu') S.potvrd = false;
  if (co === 'hraj') nastavPauzu(false);
  else if (co === 'preskoc') {
    skonciVyuku(true);
    vejdi('mesto');
  } else if (co === 'napoveda') naNapovedu();
  else if (co === 'zvuk') {
    SET.ticho = SET.ticho ? 0 : 1;
    ulozNastaveni();
  } else if (co === 'cela') prepniObrazovku();
  else if (co === 'nastaveni') naNastaveni();
  else if (S.potvrd) doMenu();
  else S.potvrd = true;
}
// použít místo, u kterého Balrog stojí
function pouzij() {
  const m = K.misto;
  if (!m || S.okno || S.pauza || G.konec) return;
  if (m.truhla) return otevriTruhlu(K, m);
  if (m.podminka && !P.hotovo[m.podminka]) return text(k_x(), k_y(), m.podminka === 'schody' ? 'Nejdřív svrhni Gandalfa Šedého z hory (Most Khazad-dûm)' : 'Tahle cesta je zatím zavřená', '#ffe680');
  if (m.jdi) zvuk('portal');
  if (m.jdi) vejdi(m.jdi, m.dal ? K.boj.kolo + 1 : m.stejne ? K.boj.kolo : 1);
  else if (m.okno === 'mapa') otevriMapu();
  else {
    if (m.okno === 'vybava') rekniKovar();
    otevriOkno(m.okno === 'rise' && !otevrena() ? 'skilly' : m.okno);
  }
}
const k_x = () => K.sirka / 2,
  k_y = () => K.vyska * 0.3;
function stiskOkno(co) {
  if (K.film) return;
  if (!S.menu && !S.pauza && !G.konec) otevriOkno(co);
}
const KLAVESY = {
  Space: 'skok',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyE: 'bic',
  KeyQ: 'pritah',
  Digit1: 'priskok',
  Digit2: 'mec',
  Digit3: 'ohen',
  Digit4: 'vlna',
  Digit5: 'vir',
  Digit6: 'trhlina',
  Digit7: 'udun'
};
const TLACITKA = { bD: 'skok', bF: 'dash', bE: 'bic', bQ: 'pritah', b1: 'priskok', b2: 'mec', b3: 'ohen', b4: 'vlna', b5: 'vir', b6: 'trhlina', b7: 'udun' };
const stisk = (k, co) => !k.scena && !k.film && !S.pauza && !S.okno && !G.konec && (k.pamet[co] = PAMET);
function zaZady(k) {
  SET.zaZady = SET.zaZady ? 0 : 1;
  ulozNastaveni();
  k.srovnej = SET.zaZady ? 0.7 : 0; // hned po zapnutí se kamera rychle otočí za záda
  text(k.sirka / 2, k.vyska * 0.3, SET.zaZady ? 'Kamera drží za Balrogem' : 'Kamera volná', '#ffe680');
  zvuk('klik');
}
const NA_OVLADACI = {
  stisk: (k, co) => stisk(k, co),
  pouzij: () => (K.misto ? pouzij() : mavni(K)),
  pauza,
  zaZady,
  konecPreletu,
  oznac: k => oznac(k),
  okno: co => stiskOkno(co),
  kamera(k, x, y, dt) {
    if (S.vr) {
      // v brýlích se otáčí skokem, plynulé otáčení dělá nevolno
      if (Math.abs(x) > 0.6 && !k.skokem) k.kamUhel -= (Math.sign(x) * Math.PI) / 6;
      k.skokem = Math.abs(x) > (k.skokem ? 0.3 : 0.6);
      return;
    }
    k.kamUhel -= x * Math.abs(x) * dt * 3.4;
    k.kamVyska = Math.max(0.12, Math.min(1.25, k.kamVyska + y * dt * 1.3));
    if (x) k.padT = 0.8; // hráč si kameru natočil sám, chvíli ji nerovnat
    else k.padT = Math.max(0, (k.padT || 0) - dt);
  }
};
const mavni = k => !S.pauza && !G.konec && !(k.mava >= 0 && k.mava < 0.6) && (k.mava = 0);
function ovladani(k) {
  addEventListener(
    'keydown',
    e => {
      if (S.menu || S.nastaveni || S.okno) return; // klávesy má menu.js nebo inventar.js
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return; // zkratky prohlížeče nechat být
      e.preventDefault();
      if (e.repeat || konecPreletu()) return;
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
      else if (c === 'Enter' && G.konec && G.konecT > 1) znovu();
      else if (KLAVESY[c]) stisk(k, KLAVESY[c]);
      else if (c === 'KeyI') stiskOkno('vybava');
      else if (c === 'KeyK') stiskOkno('skilly');
      else if (c === 'KeyR' && otevrena() && !S.vyuka) stiskOkno('rise');
      else if (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === 'z' : c === 'KeyZ') {
        // podle písmene, ne podle místa: na české klávesnici je Z tam, kde má anglická Y
        zaZady(k);
      } else if (c === 'Tab') oznac(k);
      else if (c === 'KeyF') k.misto ? pouzij() : mavni(k);
    }
  );
  addEventListener('keyup', e => (k.kl[e.code] = false));
  addEventListener('blur', () => (k.kl = {})); // přepnutí okna: klávesa by jinak zůstala „stisknutá“
  document.addEventListener('visibilitychange', () => {
    k.kl = {};
    if (document.hidden && S.vr !== 'xr' && !S.menu && !G.konec) nastavPauzu(true);
  });
  // dotyková tlačítka schopností a ⏸
  for (const id in TLACITKA) {
    const b = document.getElementById(id);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      ac();
      stisk(k, TLACITKA[id]);
      if (id === 'bD') k.drzi = true;
      if (id === 'bE') k.drziBic = true;
    });
    for (const u of ['pointerup', 'pointercancel', 'pointerleave'])
      b.addEventListener(u, () => {
        if (id === 'bD') k.drzi = false;
        if (id === 'bE') k.drziBic = false;
      });
  }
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
      if (konecPreletu() || S.menu || S.pauza || S.okno || G.konec || kamera) return;
      if (k.hc.setPointerCapture) k.hc.setPointerCapture(e.pointerId);
      k.tahne = true;
      kamera = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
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
  // ťuknutí bez tažení označí nepřítele
  k.hc.addEventListener('pointerup', e => kamera && e.pointerId === kamera.id && Math.hypot(e.clientX - kamera.x0, e.clientY - kamera.y0) < 10 && oznac(k, [e.clientX, e.clientY]));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) k.hc.addEventListener(t, e => kamera && e.pointerId === kamera.id && ((kamera = null), (k.tahne = false)));
}
// směr z kláves / společného joysticku: [doprava, dopředu], délka nejvýš 1
function smer(k) {
  if (G.konec || k.scena || k.film) return [0, 0];
  const q = k.kl;
  let x = (q.KeyD || q.ArrowRight ? 1 : 0) - (q.KeyA || q.ArrowLeft ? 1 : 0),
    y = (q.KeyW || q.ArrowUp ? 1 : 0) - (q.KeyS || q.ArrowDown ? 1 : 0);
  if (!x && !y && (S.padX || S.padY)) {
    x = S.padX;
    y = -S.padY;
  }
  if (!x && !y) {
    x = S.joyX || 0;
    y = -(S.joyY || 0);
  }
  const l = Math.max(1, Math.hypot(x, y)) * (k.obracene > 0 ? -1 : 1);
  return [x / l, y / l];
}

/* ---- pohyb ---- */
const kUhlu = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // nejkratší cesta z úhlu a do b
const blizko = (a, b, krok) => (a < b ? Math.min(b, a + krok) : Math.max(b, a - krok));
// skok ze země, další výskoky ve vzduchu (kolik, určuje schopnost) a plachtění
function skokKrok(k, dt, jede) {
  const p = k.pamet;
  k.skokZv = Math.max(0, k.skokZv - dt * 8);
  k.plachti = false;
  if (k.priskok || k.umi.udun) return;
  if (k.pada) {
    // vrhne se do propasti za čarodějem
    k.leti = k.plachti = true;
    k.skok = SKOK.let;
    return;
  }
  // nad propastí ho křídla nesou: nespadne a může přejít
  if ((k.nad = !!k.D.saly && (!!k.D.vzhled.pad || nadPropasti(k.D, k.x, k.z))) && k.y < 1.15) {
    if (k.skok < 0 || k.skok > SKOK.let) {
      k.skok = SKOK.mav;
      zvuk('kridla', { sila: 0.7 });
    }
    k.leti = true;
    k.vrchol = 0;
    k.vy = Math.max(k.vy, (1.25 - k.y) * 7);
  }
  if (p.skok > 0 && k.leti && G.letNab > 0 && !(k.vy < 0 && k.y < 0.5)) {
    p.skok = 0;
    G.letNab--;
    k.vy = Math.max(0, k.vy) * 0.3 + MAVNUTI;
    k.mavl = true;
    k.skokZ = k.skok;
    k.skokZv = 1;
    k.skok = SKOK.mav;
    k.mavS = 1;
    k.mavT = 1.2; // křídla už jsou nahoře, hned zaberou dolů
    zvuk('kridla');
  } else if (p.skok > 0 && !k.leti && (k.skok < 0 || k.skok >= SKOK.dopad)) {
    p.skok = 0;
    k.skok = 0;
    k.mavl = false;
    zvuk('skok');
  }
  if (k.skok < 0) return;
  const pred = k.skok;
  k.skok += dt;
  if (!k.leti && pred < SKOK.odraz && k.skok >= SKOK.odraz) {
    k.leti = true;
    k.vy = ODRAZ;
    k.vrchol = 0;
  }
  if (k.nad || k.priskok) k.zriti = false;
  if (k.leti) {
    if (k.zriti) k.vy -= 75 * dt;
    k.y += k.vy * dt - 0.5 * TIHA * dt * dt;
    k.vy -= TIHA * dt;
    k.vrchol = Math.max(k.vrchol, k.y);
    // se směrem letu se hned položí a plachtí sám, bez směru jen když hráč drží skok; těsně nad zemí se narovná na dopad
    k.plachti = !k.zriti && ((jede && (k.vy > 0 || k.y > 0.7 || k.nad)) || (k.vy < 0 && !!(k.kl.Space || k.drzi)));
    if (k.plachti) k.vy = Math.max(k.vy, -PLACHTENI);
    else if (k.mavl && !k.zriti) k.vy = Math.max(k.vy, -PAD);
    k.skok = Math.min(k.skok, SKOK.let); // křídla drží rozevřená, dokud nedopadne
    if (k.nad) k.y = Math.max(k.y, 0.05);
    if (k.y <= 0) {
      k.y = k.vy = 0;
      k.leti = false;
      k.skok = SKOK.dopad;
      zvuk('dopad', { sila: Math.min(1, 0.45 + k.vrchol * 0.18) });
      if (k.zriti) {
        k.zriti = false;
        k.zritil = true;
        kopni(k, 0, 0);
        k.mec = 0.2;
        k.mecBil = true;
        bojZreceni(k, k.vrchol);
        k.svit.stopa.zarez(k.x, 0, k.z, k.uhel, 1, 2, HRDINA.mec.dosah, 0, 0.12);
        vybuch(k.x + Math.sin(k.uhel) * 2.2, 0, k.z + Math.cos(k.uhel) * 2.2, 1.9, 10);
        for (let i = 0; i < 14; i++) {
          const u = i * 0.449;
          chomac(k.x + Math.sin(u) * 1.6, 0.2, k.z + Math.cos(u) * 1.6, Math.sin(u) * 3.2, 0.5 + Math.random() * 0.5, Math.cos(u) * 3.2, 0.4, 0.95, 0.5 + Math.random() * 0.25, 0.7);
        }
      } else bojDopad(k, k.vrchol);
    }
  } else if (k.skok >= SKOK.konec) k.skok = -1;
}
// Shift: rychlý posun ve směru kláves (ve stoje dopředu), chvilku je nezranitelný – dá se proskočit útokem
function dashKrok(k, dt, jede, sx, sz) {
  const p = k.pamet;
  if (p.dash > 0 && G.cd.dash <= 0 && !k.priskok && !zaneprazdnen(k)) {
    p.dash = 0;
    nabij('dash', HRDINA.dash.dobijeni);
    k.dash = DASH;
    const l = Math.hypot(sx, sz) || 1;
    k.dashX = jede ? sx / l : Math.sin(k.uhel);
    k.dashZ = jede ? sz / l : Math.cos(k.uhel);
    k.mava = 0.1;
    G.nezr = Math.max(G.nezr, DASH + 0.15);
    zvuk('kridla', { vyska: 1.35 });
  }
  if (k.dash > 0) {
    const v = HRDINA.dash.delka / DASH;
    k.vx = k.dashX * v;
    k.vz = k.dashZ * v;
    k.vy = Math.max(0, k.vy);
    if (k.dash <= dt) {
      k.vx = k.dashX * k.rychlost; // z posunu rovnou do běhu
      k.vz = k.dashZ * k.rychlost;
    }
  }
  k.dash = Math.max(-1, k.dash - dt);
}
// 1: obloukem přiskočí k označenému nepříteli (když žádný není, k nejbližšímu před sebou)
function priskokKrok(k, dt) {
  const p = k.pamet;
  if (p.priskok > 0 && G.cd.priskok <= 0 && !k.priskok && !zaneprazdnen(k)) {
    p.priskok = 0;
    const { dosah, dobijeni } = HRDINA.priskok,
      e = k.oznac || nejblizsi(k, dosah, 0),
      d = e ? daleko(k, e) : 0;
    if (!e || d > dosah) text(k.bTelo[0], k.bTelo[1] - 60, e ? 'Moc daleko' : 'Nikdo v dosahu', '#ffe680');
    else {
      nabij('priskok', dobijeni);
      k.oznac = e;
      k.priskok = { e, t: 0, T: Math.max(0.24, d / 30), x: k.x, z: k.z, y: k.y };
      k.leti = false;
      k.vy = 0;
      G.nezr = Math.max(G.nezr, k.priskok.T + 0.1);
      zvuk('kridla', { vyska: 1.15 });
    }
  }
  const q = k.priskok;
  if (!q) return;
  q.t = Math.min(q.T, q.t + dt);
  const u = q.t / q.T,
    dx = q.e.x - q.x,
    dz = q.e.z - q.z,
    d = Math.hypot(dx, dz) || 1,
    kus = (Math.max(0, d - 2.2 - q.e.T.tl) / d) * u;
  k.x = q.x + dx * kus;
  k.z = q.z + dz * kus;
  k.y = q.y * (1 - u) + Math.min(2.6, d * 0.22) * 4 * u * (1 - u);
  k.uhel = Math.atan2(dx, dz);
  k.vx = k.vz = 0;
  k.skok = SKOK.mav + (SKOK.let - SKOK.mav) * u;
  if (u < 1) return;
  k.priskok = null;
  k.y = 0;
  k.skok = SKOK.dopad;
  zvuk('dopad');
  mimoPrekazky(k.D, k, 0.95, 0, true);
  bojPriskok(k, q.e);
}
// 2: rána mečem před sebe; ve stoje se otočí k nepříteli
function mecKrok(k, dt) {
  if (zaneprazdnen(k)) return;
  const p = k.pamet;
  if (p.mec > 0 && k.bezMece > 0 && !k.zriti) {
    p.mec = 0;
    text(k.bTelo[0], k.bTelo[1] - 70, 'Meč je zlomený! Bij bičem', '#cfe4ff');
  }
  if (k.zriti) {
    k.mec = Math.min(k.mec + dt, 0.19); // čepel drží nad hlavou, dokud nedopadne
    return;
  }
  const M = k.mecTed === 2 ? MEC3 : MEC;
  // trojice ran: nenavázaná se nabíjí kratší dobu
  if (k.mecOkno > 0 && (k.mecOkno -= dt) <= 0 && k.mecRada) {
    nabij('mec', HRDINA.mec.dobijeni * 0.4 * k.mecRada);
    k.mecRada = 0;
  }
  if (p.mec > 0 && G.cd.mec <= 0 && k.leti && !k.nad && !k.priskok && k.y > 1) {
    p.mec = 0;
    nabij('mec', HRDINA.mec.dobijeni);
    k.zriti = true;
    k.mec = 0;
    k.mecRada = k.mecOkno = 0;
    k.vy = 3;
    zvuk('sek_tezky', { vyska: 1.15 });
    return;
  }
  if (p.mec > 0 && G.cd.mec <= 0 && (k.mec < 0 || k.mec > M.zasah + 0.13)) {
    p.mec = 0;
    k.zritil = false;
    k.mecTed = k.mecRada;
    k.mecRada = (k.mecRada + 1) % 3;
    k.mecOkno = k.mecRada ? 1.15 : 0;
    nabij('mec', k.mecRada ? 0.36 : HRDINA.mec.dobijeni);
    minulaPoza.set(uhlyMece);
    if (k.mec < 0) minulaPoza.fill(0);
    k.mec = 0;
    k.mecBil = false;
    k.mecStrana = k.mecTed ? -k.mecStrana : 1;
    bojNapreh(k);
    const e = nejblizsi(k, HRDINA.mec.dosah + 3.5);
    if (e) {
      // vykročí k nepříteli, ať rána dopadne
      const u = Math.atan2(e.x - k.x, e.z - k.z),
        kus = Math.max(0, Math.min(3.4, daleko(k, e) - 1.7));
      k.mir = u;
      if (kus > 0.2) {
        k.odhozX = Math.sin(u) * kus * 4.6;
        k.odhozZ = Math.cos(u) * kus * 4.6;
      }
    }
    if (k.mecTed === 2) k.mava = 0.12; // těžká rána: zabere i křídly
    zvuk(k.mecTed === 2 ? 'sek_tezky' : 'sek');
  }
  if (k.mec < 0) return;
  const pred = k.mec;
  k.mec += dt;
  const Z = k.mecTed === 2 ? MEC3 : MEC;
  if (pred < SEK[0] && k.mec >= SEK[0] && k.y < 0.6) {
    // čepel vyrazí: do země se za ní vypálí zářez
    if (k.mecTed === 2) k.svit.stopa.zarez(k.x, k.y, k.z, k.uhel, 1, 2, HRDINA.mec.dosah + 0.3, 0.02, 0.4);
    else k.svit.stopa.zarez(k.x, k.y, k.z, k.uhel, k.mecStrana, 0, HRDINA.mec.dosah + 0.5, 0, SEK[1] - SEK[0]);
  }
  if (k.mec >= Z.zasah && !k.mecBil) {
    k.mecBil = true;
    bojMec(k, k.mecTed);
  }
  if (k.mec >= Z.konec) k.mec = -1;
}
/* váha Balrogova těla: pružina, do které se opře rána, máchnutí bičem, rozběh i zařvání; model.js ji přičte k animaci (P.telo) */
function teloKrok(k, dt) {
  const T = k.poza.telo,
    V = k.teloV,
    s = Math.sin(k.uhel),
    c = Math.cos(k.uhel),
    zrych = dt > 0 ? ((k.vx - k.vx0) * s + (k.vz - k.vz0) * c) / Math.max(dt, 0.008) : 0, // rozběh a zabrzdění
    b = k.bic >= 0 && k.bicVaha > 0 ? Math.sin(Math.min(1, k.bic / PRASK) * Math.PI) * k.bicVaha : 0;
  k.vx0 = k.vx;
  k.vz0 = k.vz;
  k.rve = Math.max(0, k.rve - dt);
  const r = Math.min(1, k.rve * 3),
    cil = [Math.max(-0.12, Math.min(0.2, zrych * 0.006)) * (1 - k.let) - 0.32 * r, 0.3 * b * k.bicStrana, -0.35 * r, 0.75 * r];
  T.je = false;
  const n = dt > 0.02 ? 2 : 1,
    h = dt / n;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < n; j++) {
      V[i] += (190 * (cil[i] - T[i]) - 17 * V[i]) * h;
      T[i] += V[i] * h;
    }
    if (Math.abs(T[i]) > 0.002) T.je = true;
  }
  if (k.rve > 0) k.poza.usta = Math.max(k.poza.usta, r);
}
// rána do Balroga: smer = odkud letí dál (rad), sila 0–1,5
function ranaDoTela(k, smer, sila) {
  const u = smer - k.uhel;
  k.teloV[0] += 5.5 * Math.cos(u) * sila;
  k.teloV[1] += 6 * Math.sin(u) * sila;
  k.teloV[2] += 6 * Math.cos(u) * sila;
}
// úhly pro kreslení (model.js, P.mec): nápřah nahoře na jedné straně, šikmý sek přes tělo dolů na druhou, návrat
const SEK = [0.18, 0.31], // s, kdy čepel letí
  // [rameno, loket, trup, sklon rány do strany, zatočení paže, zatočení trupu] při nápřahu a po seku
  ZLEVA = [[-0.04, -0.81, -0.22, 0.24, -0.16, 0.66], [-0.36, 0.52, 0.44, -0.27, -0.88, -0.78]],
  ZPRAVA = [[-1.14, 0.2, -0.18, 0.51, -0.68, -0.68], [0.3, 0.02, 0.42, 0.07, -0.13, 0.64]],
  uhlyMece = new Float32Array(7),
  minulaPoza = new Float32Array(7); // kde paže skončila po předchozí ráně, další z toho plynule naváže
// třetí rána: čepel vodorovně od těla, tělo se s ní otočí dokola (k.toci)
const DOKOLA = [[-0.35, -0.5, -0.1, 0.55, -0.55, -0.75], [-0.3, 0.42, 0.22, 1.05, 0.1, 0.5]];
// z letící čepele odlétají chomáče ohně
function jiskryCepele(s, dokola) {
  const n = pulka() ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const q = 0.35 + Math.random() * 0.75,
      a = s.pulka,
      b = s.spicka,
      r = () => Math.random() - 0.5;
    chomac(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, r() * 0.9, 0.2 + Math.random() * 0.6, r() * 0.9, 0.14, dokola ? 0.62 : 0.55, 0.3 + Math.random() * 0.25, 0.5);
  }
}
const toci = t => {
  const u = Math.max(0, Math.min(1, (t - 0.2) / 0.38));
  return u * u * (3 - 2 * u);
};
function pozaMece(t, strana, treti) {
  if (t < 0) {
    minulaPoza.fill(0);
    return null;
  }
  tvarMece(t, strana, treti);
  const x = Math.min(1, t / 0.15),
    z = 1 - x * x * (3 - 2 * x);
  if (z > 0) for (let i = 0; i < 7; i++) uhlyMece[i] += minulaPoza[i] * z;
  return uhlyMece;
}
function tvarMece(t, strana, treti) {
  if (treti) {
    const hl = x => x * x * (3 - 2 * x),
      od = (a, b) => hl(Math.max(0, Math.min(1, (t - a) / (b - a)))),
      zpet = 1 - od(0.7, MEC3.konec);
    uhlyMece[6] = (-0.22 * od(0, 0.18) * (1 - od(0.2, 0.3)) + 0.3 * od(0.2, 0.3)) * zpet;
    for (let i = 0; i < 6; i++) uhlyMece[i] = (DOKOLA[0][i] * od(0, 0.19) * (1 - od(0.19, 0.31)) + DOKOLA[1][i] * od(0.19, 0.31)) * zpet;
    return;
  }
  const hl = x => x * x * (3 - 2 * x),
    od = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))),
    nahoru = od(0, 0.17),
    dolu = od(...SEK),
    vlete = dolu * dolu * (2.2 - 1.2 * dolu), // rozjede se, v zásahu je nejrychlejší
    dojezd = 1 + 0.13 * Math.sin(3.1416 * od(0.29, 0.46)), // setrvačnost ho přetáhne a vrátí
    zpet = 1 - hl(od(0.46, MEC.konec)),
    [A, B] = strana > 0 ? ZLEVA : ZPRAVA;
  for (let i = 0; i < 6; i++) uhlyMece[i] = (A[i] * nahoru * (2 - nahoru) * (1 - vlete) + B[i] * vlete * dojezd) * zpet;
  uhlyMece[6] = (-0.12 * nahoru * (1 - vlete) + 0.34 * vlete * dojezd) * zpet * strana;
}
// Q: rameno, loket a trup při cuknutí bičem dozadu
function pozaCuku(l) {
  if (!l) return null;
  const u = Math.max(0, Math.min(1, (l.t - LANO.obmotani) / 0.13)),
    z = Math.max(0, Math.min(1, (l.t - LANO.pust) / (LANO.konec - LANO.pust))),
    s = u * u * (3 - 2 * u) * (1 - z * z * (3 - 2 * z));
  return s > 0.001 ? [CUK[0] * s, CUK[1] * s, CUK[2] * s] : null;
}
// paže s bičem při šlehu a víru (model.js, P.slehni): [rameno, loket, otočení trupu, zvednutí paže do strany, otočení paže]
const uhlySlehu = new Float32Array(5);
function pozaSlehu(k) {
  const s = k.sleh,
    v = k.umi.vir,
    U = uhlySlehu,
    hl = x => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
  if (v) {
    const m = hl(v.t / 0.2) * hl((VIR.trva - v.t) / 0.25),
      f = v.t * 9.2;
    U[0] = (-1.35 + 0.3 * Math.sin(f)) * m;
    U[1] = -0.35 * m;
    U[2] = 0.3 * Math.sin(f) * m;
    U[3] = (-0.5 + 0.35 * Math.cos(f)) * m;
    U[4] = 0.5 * Math.sin(f) * m;
    return U;
  }
  if (!s) return null;
  const { od, do: do_, konec } = SLEHY[s.druh],
    a = hl(s.t / od),
    b = hl((s.t - od) / (do_ - od)),
    z = 1 - hl((s.t - do_ - 0.04) / (konec - do_ - 0.04));
  if (s.druh === 2) {
    U[0] = (-1.5 * a + 1.55 * b) * z;
    U[1] = (-0.7 * a + 0.8 * b) * z;
    U[2] = (-0.25 * a + 0.4 * b) * z;
    U[3] = U[4] = 0;
  } else {
    const q = s.strana * (2 * b - a); // z jedné strany na druhou
    U[0] = -0.55 * a * z;
    U[1] = 0;
    U[2] = 0.42 * q * z;
    U[3] = -0.3 * a * z;
    U[4] = 0.75 * q * z;
  }
  return U;
}
// co má bic.js nakreslit; jeden objekt pořád dokola
const slehObraz = { ruka: [0, 0, 0], stred: [0, 0, 0], uhel: 0, strana: 1, dosah: 0, druh: 0, t: 0, od: 0, do: 0, konec: 1, sila: 1 };
function bicKresli(k, y) {
  const s = k.sleh,
    v = k.umi.vir,
    B = slehObraz;
  if ((!s && !v) || k.ruka < 0) return null;
  const r = k.poza.svet[k.ruka];
  for (let i = 0; i < 3; i++) B.ruka[i] = kde[i] * r[12] + kde[4 + i] * r[13] + kde[8 + i] * r[14] + kde[12 + i];
  B.ruka[1] -= y;
  B.stred[0] = k.x;
  B.stred[1] = y;
  B.stred[2] = k.z;
  const c = v ? { od: 0, do: 1, konec: VIR.trva } : SLEHY[s.druh];
  B.uhel = v ? v.uhel : s.uhel;
  B.strana = v ? 1 : s.strana;
  B.dosah = v ? v.dosah : HRDINA.bic.dosah;
  B.druh = v ? 3 : s.druh;
  B.t = v ? v.t : s.t;
  B.od = c.od;
  B.do = c.do;
  B.konec = c.konec;
  B.sila = Math.min(1, (c.konec - B.t) * 9);
  return B;
}
// bič: E tři šlehy před sebe (bic.js), Q natažený bič s dobíjením
function slehni(k) {
  const druh = k.slehOkno > 0 ? k.slehRada : 0,
    dosah = HRDINA.bic.dosah + (druh === 2 ? NAVIC : 0),
    stoji = Math.hypot(k.vx, k.vz) < 1,
    e = nejblizsi(k, dosah + 1.5, stoji ? -1 : 0.2), // za běhu míří jen dopředu, ve stoje se k nepříteli otočí
    uhel = e ? Math.atan2(e.x - k.x, e.z - k.z) : k.uhel;
  if (e && stoji) k.mir = uhel;
  k.bicStrana = druh === 1 ? -1 : 1;
  k.sleh = { t: 0, druh, uhel, strana: k.bicStrana, cislo: ++k.slehu, trefa: 0, n: 1, truhly: false, prasklo: false };
  k.slehRada = (druh + 1) % 3;
  k.slehOkno = 1.1;
  k.druh = druh === 2 ? SVIH.T : SVIH.E;
  zvuk(druh === 2 ? 'prask_tezky' : 'prask');
}
function slehKrok(k, dt) {
  k.slehOkno -= dt;
  const s = k.sleh;
  if (!s) return;
  const S0 = SLEHY[s.druh];
  s.t += dt;
  bojSleh(k, s);
  if (!s.prasklo && s.t >= S0.zasah) {
    // prásknutí špičky: záblesk ohně
    s.prasklo = true;
    const u = s.uhel + (s.druh === 2 ? 0 : s.strana * 0.8),
      R = HRDINA.bic.dosah + (s.druh === 2 ? NAVIC : 0),
      x = k.x + Math.sin(u) * R,
      z = k.z + Math.cos(u) * R;
    if (s.druh === 2) {
      vybuch(x, k.y, z, 1.7, 9);
      for (let a = 1.6; a < R - 0.6; a += 1.15) chomac(k.x + Math.sin(u) * a, k.y + 0.1, k.z + Math.cos(u) * a, 0, 0.9 + Math.random(), 0, 0.3, 0.75, 0.45 + a * 0.03, 0.5);
      k.otres = Math.max(k.otres, 0.35);
    } else for (let i = 0; i < 3; i++) chomac(x, k.y + 1, z, Math.random() - 0.5, 0.4 + Math.random() * 0.6, Math.random() - 0.5, 0.2, 0.6, 0.3, 0.3);
  }
  if (s.t >= S0.konec) k.sleh = null;
}
function bicKrok(k, dt) {
  const p = k.pamet;
  slehKrok(k, dt);
  k.bicZv = Math.max(0, k.bicZv - dt * 9);
  if (k.bic >= 0) k.bic += dt * k.druh.tempo;
  if (k.lano && !k.lano.pustil) k.bic = Math.min(k.bic, PRASK + 1 / 30); // drží nepřítele na biči
  const q = p.pritah > 0 && G.cd.pritah <= 0,
    e = !q && (p.bic > 0 || k.kl.KeyE || k.drziBic), // držením švihá pořád
    volny = k.sleh ? k.sleh.t >= SLEHY[k.sleh.druh].dalsi : k.bic < 0 || k.druh !== SVIH.Q || k.bic >= k.druh.dalsi;
  if ((q || e) && volny && !k.lano && !k.umi.vir && !zaneprazdnen(k)) {
    if (k.bic >= 0) {
      k.bicZ = k.bic;
      k.bicZv = 1;
    }
    if (q) {
      k.druh = SVIH.Q;
      k.bicStrana = -k.bicStrana;
      k.sleh = null;
    } else slehni(k);
    k.bic = k.druh.od;
    k.prasklo = false;
    if (q) {
      p.pritah = 0;
      nabij('pritah', HRDINA.pritah.dobijeni);
      const cil = nejblizsi(k, HRDINA.pritah.dosah, 0.4);
      if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z);
      zvuk('bic', { vyska: 0.8 });
    } else p.bic = 0;
  }
  if (k.bic >= PRASK && !k.prasklo) {
    k.prasklo = true;
    if (k.druh === SVIH.Q) {
      const e = bojPritah(k);
      if (e) k.lano = { t: 0, e, cukl: false, pustil: false };
    }
  }
  const l = k.lano;
  if (l) {
    l.t += dt;
    if (!l.pustil) k.mir = Math.atan2(l.e.x - k.x, l.e.z - k.z);
    if (l.e.hp <= 0 && !l.pustil) {
      l.pustil = true; // zabilo ho mezitím něco jiného
      l.t = LANO.pust;
    }
    if (!l.cukl && l.t >= LANO.cuk && !l.pustil) {
      l.cukl = true;
      bojCukni(k, l.e);
    }
    if (!l.pustil && l.t >= LANO.pust) {
      l.pustil = true;
      bojPust(k, l.e);
    }
    if (l.t >= LANO.konec) k.lano = null;
  }
  if (k.bic >= k.druh.konec) k.bic = -1;
  k.bicVaha = blizko(k.bicVaha, k.bic >= 0 && k.bic < k.druh.konec - 0.25 ? 1 : 0, dt * (k.bic >= 0 ? 12 : 6));
}
// oheň: chrlení (jde za běhu i ve vzduchu, míří tam, kam je natočený)
function ohenKrok(k, dt) {
  const p = k.pamet;
  if (zaneprazdnen(k)) p.vlna = p.ohen = 0;
  if (p.ohen > 0 && !HRDINA.ohen.ma) {
    p.ohen = 0;
    text(k.bTelo[0], k.bTelo[1] - 60, `Oheň se naučíš od úrovně ${SKILLY.find(s => s.id === 'ohen').od} (klávesa K)`, '#ffe680');
  }
  if (k.svit.hori < 0.3 && (p.ohen > 0 || p.vlna > 0)) {
    p.ohen = p.vlna = 0;
    text(k.bTelo[0], k.bTelo[1] - 60, 'Tvůj oheň uhasl. Vystoupej nahoru.', '#9fdcff');
  }
  if (p.ohen > 0 && k.ohen < 0 && G.cd.ohen <= 0) {
    p.ohen = 0;
    nabij('ohen', CHRLI + HRDINA.ohen.dobijeni);
    G.stit = CHRLI;
    const cil = nejblizsi(k, 12);
    if (cil) k.mir = Math.atan2(cil.x - k.x, cil.z - k.z); // ve stoje se otočí k nejbližšímu
    k.ohen = 0;
    k.svit.plamen.zacni();
    zvuk('ohen');
  } else if (k.ohen >= 0) {
    if (k.ohen > 0.15) bojOhen(k, dt);
    if ((k.ohen += dt) >= CHRLI || G.konec === 'prohra') k.ohen = -1;
  }
  k.poza.usta = blizko(k.poza.usta, k.ohen >= 0 ? 1 : 0, dt * (k.ohen >= 0 ? 12 : 5));
  // tlaková vlna: nemá dobíjení, chce plný ohnivý ukazatel
  if (p.vlna > 0) {
    p.vlna = 0;
    if (!HRDINA.vlna.ma) text(k.bTelo[0], k.bTelo[1] - 60, `Tlakovou vlnu se naučíš od úrovně ${SKILLY.find(s => s.id === 'vlna').od} (klávesa K)`, '#ffe680');
    else if (G.zar < 100) text(k.bTelo[0], k.bTelo[1] - 60, `Vlna je nabitá na ${Math.floor(G.zar)} %`, '#ffe680');
    else {
      G.zar = 0;
      k.mava = 0; // rozmáchne křídla
      k.rve = 0.8; // rozpaží se a zařve
      zvuk('vlna_ohne');
      bojVlna(k);
    }
  }
  if (k.vlna) {
    k.vlna.v += dt / 0.55;
    k.vlna.r = 0.5 + k.vlna.dosah * Math.sqrt(k.vlna.v);
    if (k.vlna.v >= 1) k.vlna = null;
  }
}
export function krok(k, dt) {
  const kde0 = k.lokace;
  const [doprava, dopredu] = smer(k),
    s = Math.sin(k.kamUhel + S.hlava),
    c = Math.cos(k.kamUhel + S.hlava),
    sx = s * dopredu - c * doprava,
    sz = c * dopredu + s * doprava,
    rychle = k.rychlost * (k.plachti ? 1.25 : 1) * (k.zpomalen > 0 ? 0.5 : 1) * (zaneprazdnen(k) ? 0 : k.umi.vir ? 0.85 : 1),
    jede = !!(doprava || dopredu),
    // se zamčenou kamerou do stran zatáčí obloukem, ať je pořád vidět zezadu (Shift uhýbá přímo do strany)
    bocne = SET.zaZady && !S.vr && !k.tahne && dopredu > -0.3 ? Math.atan2(doprava, Math.max(0, dopredu)) * 0.6 : 0,
    sb = Math.sin(bocne),
    cb = Math.cos(bocne),
    cx = (sx * cb + sz * sb) * rychle,
    cz = (sz * cb - sx * sb) * rychle,
    vzduch = k.plachti ? 0.7 : k.leti ? LADENI.veVzduchu : 1;
  for (const i in k.pamet) k.pamet[i] = Math.max(0, k.pamet[i] - dt);
  dashKrok(k, dt, jede, sx, sz);
  // rychlost jde k cílové stálým zrychlením
  const dx = cx - k.vx,
    dz = cz - k.vz,
    d = Math.hypot(dx, dz),
    a = (jede ? LADENI.rozjezd : LADENI.brzda) * vzduch * dt;
  if (k.dash > 0 || k.priskok) {
    // posun a přískok si pohyb řídí samy
  } else if (d <= a) {
    k.vx = cx;
    k.vz = cz;
  } else {
    k.vx += (dx / d) * a;
    k.vz += (dz / d) * a;
  }
  const x0 = k.x,
    z0 = k.z,
    uhel0 = k.uhel;
  k.x += (k.vx + k.odhozX) * dt;
  k.z += (k.vz + k.odhozZ) * dt;
  const brzdi = Math.exp(-dt * 4);
  k.odhozX *= brzdi;
  k.odhozZ *= brzdi;
  k.zpomalen = Math.max(0, k.zpomalen - dt);
  k.obracene = Math.max(0, k.obracene - dt);
  k.bezMece = Math.max(0, k.bezMece - dt);
  k.tmaT = Math.max(0, k.tmaT - dt);
  k.tmaV = (k.tmaV || 0) + ((k.tmaT > 0 ? k.tma : (k.tma = 0)) - (k.tmaV || 0)) * Math.min(1, dt * 3);
  if (k.krvaci > 0) {
    k.krvaci -= dt;
    G.zB = Math.max(1, G.zB - G.zBmax * 0.012 * dt);
  }
  if (!k.priskok) mimoPrekazky(k.D, k, 0.95, k.y, true);
  if (jede && !k.priskok) {
    k.uhel += kUhlu(k.uhel, Math.atan2(cx, cz)) * (1 - Math.exp(-LADENI.otaceni * vzduch * dt));
    k.mir = null;
  } else if (k.mir !== null) k.uhel += kUhlu(k.uhel, k.mir) * (1 - Math.exp(-14 * dt));
  priskokKrok(k, dt);
  skokKrok(k, dt, jede);
  // plachtění: položí se dopředu a v zatáčce se nakloní
  k.let += ((k.plachti ? 1 : 0) - k.let) * (1 - Math.exp(-dt * (k.leti ? 6 : 14)));
  k.bok += (Math.max(-0.45, Math.min(0.45, (kUhlu(uhel0, k.uhel) / dt) * -0.22)) * k.let - k.bok) * (1 - Math.exp(-5 * dt));
  bicKrok(k, dt);
  mecKrok(k, dt);
  ohenKrok(k, dt);
  schopnostiKrok(k, dt);
  G.vir = !!k.umi.vir;
  if (k.mava >= 0 && (k.mava += dt) > 1) k.mava = -1;
  k.otres = Math.max(0, k.otres - dt * 2.6);
  if (k.boj.hotovo && k.mista !== LOKACE[k.lokace].mista) k.mista = LOKACE[k.lokace].mista;
  k.misto = k.mista.find(m => Math.hypot(m.x - k.x, m.z - k.z) < m.r) || k.boj.truhly.find(t => !t.otevrena && Math.hypot(t.x - k.x, t.z - k.z) < 3.4) || null;
  soubojKrok(dt, k.skok < 0 && !k.leti, k.bTelo);
  const byl = G.konec;
  k.pomalu = Math.max(0, k.pomalu - dt);
  bojKrok(k, k.pomalu > 0 ? dt * 0.35 : dt);
  if (LOKACE[k.lokace].krok && !G.konec) LOKACE[k.lokace].krok(k, dt);
  if (!G.konec) pribehKrok(k, LOKACE[k.lokace], dt, vejdi);
  if (k.lokace !== kde0) return; // příběh ho právě přenesl jinam
  if (G.konec === 'prohra' && G.konecT < 0.1 && !G.prohra && ozij()) {
    // Srdce ohně: rovnou vstane a odhodí všechny kolem
    G.konec = null;
    G.zB = G.zBmax;
    G.nezr = 3;
    k.rve = 1.4;
    k.krvaci = k.zpomalen = 0;
    bojVlna(k);
    zvuk('rev', { vyska: 0.8, sila: 1.4 });
    text(k.bTelo[0], k.bTelo[1] - 90, 'Srdce ohně tě vrátilo!', '#ffb060');
  }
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
  if (!k.kresli || S.vr === 'xr') return; // brýle mají vlastní smyčku
  k.raf = requestAnimationFrame(smycka);
  if (!preskocSnimek(cas)) snimek(cas);
}
// smyčka pro brýle (vr.js): snímek na jejich povel a návrat na obrazovku
export const smyckaXR = {
  snimek: cas => K.kresli && snimek(cas),
  konec() {
    K.posl = 0;
    K.raf = requestAnimationFrame(smycka);
  }
};
function snimek(cas) {
  const k = K;
  const dt = k.posl ? Math.max(0, Math.min(0.05, (cas - k.posl) / 1000)) : 1 / 60,
    hraje = !S.menu && !S.pauza && !S.okno && !G.konec && !k.prelet && !k.film;
  if (k.posl) k.fps += (1000 / Math.max(1, cas - k.posl) - k.fps) * 0.05;
  k.posl = cas;
  ovladacKrok(k, dt, NA_OVLADACI);
  hlidejVykon(k.fps, dt);
  if (k.hraje !== hraje) document.body.classList.toggle('hraje', (k.hraje = hraje)); // tlačítka a joystick
  try {
    if (S.menu) {
      k.tKlid = (k.tKlid + dt) % k.pohyby.Klid.delka;
      k.kamUhel = S.vr ? Math.PI : Math.PI + 0.45 * Math.sin(k.cas * 0.16);
      const uzky = k.sirka < k.vyska;
      k.stranou = uzky ? [0, -1.5] : [-2.6, 0];
    } else {
      k.stranou = [0, 0];
      if (k.prelet && !S.pauza && !preletKrok(k.prelet, dt)) konecPreletu();
      if (!S.pauza && (!k.prelet || k.lokace === 'mesto')) hlaskyKrok(k, G, dt);
      if (S.okno || k.prelet) k.tKlid = (k.tKlid + dt) % k.pohyby.Klid.delka;
      else if (!S.pauza && dt > 0) {
        k.stop = Math.max(0, k.stop - dt);
        krok(k, k.stop > 0 ? dt * 0.08 : dt);
      }
      if (!S.pauza && !k.prelet && ukolKrok(k, LOKACE[k.lokace], dt)) k.hud.splneno();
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
  const L0 = LOKACE[k.lokace];
  zvukyKrok(k, { hudba: S.menu || k.lokace === 'sin' || S.vyuka ? 'hudba' : k.lokace === 'mesto' ? 'hudba_moria' : hudbaMista(L0.hudba || k.lokace), okoli: !S.menu && L0.ruch ? 'okoli/' + L0.ruch : 'okoli', ticho: S.menu || S.pauza || S.okno || !!G.konec, slabost: S.menu ? 0 : k.hud.krok(k, dt) });
  const { ctx, sirka: w, vyska: h } = k,
    dpr = S.vr ? 1 : Math.min(2, devicePixelRatio || 1),
    novy = rozmer(k.hc, Math.round(w * dpr), Math.round(h * dpr)),
    { mista } = k,
    neco = (G.texty.length > 0 || k.boj.dropy.length > 0 || k.boj.truhly.length > 0 || mista.length > 0) && !k.prelet && !k.film && !S.menu && !S.pauza && !S.okno && !(G.konec && G.konecT > 0.9);
  if (!neco && !k.neco && !novy) return;
  k.neco = neco;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!neco) return;
  znacky(ctx, dpr, k, mista);
  cisla(ctx, dpr, w);
}
function kresli(k, dt) {
  const { gl, cv } = k,
    dpr = rozliseni();
  k.sirka = Math.max(1, cv.clientWidth);
  k.vyska = Math.max(1, cv.clientHeight);
  const w = Math.round(k.sirka * dpr),
    h = Math.round(k.vyska * dpr);
  if (S.vr !== 'xr') rozmer(cv, w, h);
  gl.viewport(0, 0, w, h);
  const y = k.y,
    zv = k.skokZv * k.skokZv,
    f0 = k.mava >= 0 ? Math.min(1, k.mava * 8, (1 - k.mava) * 5) : 0;
  k.poza.mec = pozaMece(k.mec, k.mecStrana, k.mecTed === 2 && !k.zriti && k.mecRada === 0 && !k.zritil);
  teloKrok(k, dt);
  k.poza.cuk = pozaCuku(k.lano);
  k.poza.bezBice = !!(k.lano || k.sleh || k.umi.vir); // natažený bič kreslí sin.js (Q) a bic.js (E, 5)
  k.poza.slehni = pozaSlehu(k);
  k.poza.let = k.let > 0.01 ? k.let : 0;
  k.mavS = Math.max(0, k.mavS - dt * 0.9);
  k.mavT = k.poza.let ? k.mavT + dt * 6.283 * (MAVANI.tempo + MAVANI.rychleji * k.mavS) : 0;
  const rozmach = k.let * (MAVANI.klid + MAVANI.vyskok * k.mavS),
    faze = k.mavT + 0.35 * Math.cos(k.mavT); // dolů zabere rychleji, než se zvedá
  k.poza.mavy = [rozmach * Math.sin(faze), rozmach * 0.8 * Math.sin(faze - MAVANI.zpozdeni)];
  k.poza.sklon = NAKLON * k.let;
  k.slozena = blizko(k.slozena ?? 1, k.leti || k.priskok || k.mava >= 0 || k.vaha > 0.5 ? 0 : 1, dt * 4); // na zemi má křídla složená za zády, ať nezakrývají boj
  // posun za letu: křídla na okamžik přitáhne k tělu jako dravec a zase je rozevře
  k.skrci = blizko(k.skrci, k.dash > 0 && k.poza.let ? 1 : 0, dt * (k.dash > 0 ? 14 : 3));
  const skrci = k.skrci * k.skrci * (3 - 2 * k.skrci);
  k.poza.sloz = Math.max(k.slozena * k.slozena * (3 - 2 * k.slozena), skrci);
  k.poza.skrci = skrci;
  k.poza.letKridel = k.poza.let * (1 - skrci);
  spocitejPozu(
    k.poza,
    [
      ['Skok', Math.max(0, k.skok), k.vaha * (1 - zv)],
      ['Skok', k.skokZ, k.vaha * zv],
      ['Beh', k.tBeh, (1 - k.vaha) * k.jde],
      ['Klid', k.tKlid, (1 - k.vaha) * (1 - k.jde)]
    ],
    [
      ['Skok', k.mava < 0.6 ? 8 / 30 : 8 / 30 + (k.mava - 0.6) * 1.2, f0 * (1 - k.let), k.poza.M.kridla],
      ['Klid', k.tKlid, skrci, k.poza.M.kridla],
      ['Skok', SKOK.let, k.poza.letKridel, k.poza.M.kridla], // v letu křídla drží rozevřená, pohyb jim dá mávání
      ['Svih_bicem', k.bicZ, k.bicZv > 0 ? k.bicVaha : 0],
      ['Svih_bicem', k.bic >= 0 ? k.bic : k.druh.konec, k.bicVaha * (1 - k.bicZv)],
      ['Klid', k.tKlid, k.vaha * 0.8, k.poza.M.ohen]
    ]
  );
  const otoc = k.poza.mec && k.mecTed === 2 && !k.zriti && !k.zritil ? k.uhel + 6.2832 * toci(k.mec) : k.uhel,
    s = Math.sin(otoc),
    c = Math.cos(otoc);
  // otočení postavy × sklon dopředu a na bok kolem hrudi
  const a = NAKLON * k.let,
    sa = Math.sin(a),
    ca = Math.cos(a),
    sb = Math.sin(k.bok),
    cb = Math.cos(k.bok);
  kde.set([c * cb + s * sa * sb, ca * sb, c * sa * sb - s * cb, 0, s * sa * cb - c * sb, ca * cb, s * sb + c * sa * cb, 0, s * ca, -sa, c * ca, 0, 0, 0, 0, 1]);
  kde[12] = k.x - kde[4] * HRUD;
  kde[13] = y + HRUD - kde[5] * HRUD - k.poza.mavy[0] * 0.28; // záběr křídel ho nadnese
  kde[14] = k.z - kde[6] * HRUD;
  const dokola = k.mecTed === 2 && !k.zriti && !k.zritil,
    seka = dokola ? k.mec > 0.2 && k.mec < 0.62 : k.mec > SEK[0] - 0.02 && k.mec < SEK[1] + 0.07;
  k.svit.stopa.krok(k.poza, kde, dt, seka);
  if (seka && dt > 0) jiskryCepele(k.svit.stopa, dokola);
  // kamera jede za Balrogem s malým zpožděním, skok sleduje jen zčásti (je vidět, jak vysoko je)
  const f = 1 - Math.exp(-9 * dt),
    sl = k.scena && k.scena.co === 'vrchol' ? k.scena : null; // kamera se ohlédne za padajícím čarodějem
  // za padajícím čarodějem se ohlédne jen na chvíli a nejvýš 7 m
  const slK = sl ? (sl.t < 2.6 ? 1 : 0) * Math.min(0.55, 7 / (Math.hypot(sl.e.x - k.x, sl.e.z - k.z) || 1)) : 0;
  k.cil[0] += ((sl ? k.x + (sl.e.x - k.x) * slK : k.x) - k.cil[0]) * f;
  k.cil[1] += (2.5 + Math.max(k.pada ? -2 : -99, y) * 0.4 + Math.max(0, y - 2) * 0.4 - k.cil[1]) * f;
  k.cil[2] += ((sl ? k.z + (sl.e.z - k.z) * slK : k.z) - k.cil[2]) * f;
  k.cas = (k.cas + dt) % 1000;
  if (SET.zaZady && !S.vr && !k.tahne && !(k.padT > 0) && !S.menu && !S.okno) {
    // kamera za zády: za běhu dojíždí podle zatáčky (couvání ji neotočí), ve stoje se srovná úplně
    const r = kUhlu(k.kamUhel, k.uhel),
      bezi = Math.hypot(k.vx, k.vz) > 0.5;
    k.srovnej = Math.max(0, (k.srovnej || 0) - dt);
    k.kamUhel += k.srovnej > 0 ? r * (1 - Math.exp(-9 * dt)) : bezi ? Math.sin(r) * Math.min(1, dt * 3.2) : r * (1 - Math.exp(-6 * dt));
  }
  // otevřený inventář: kamera se plynule otočí k Balrogovi zepředu a posune ho vedle okna
  k.okno = blizko(k.okno, S.okno && !S.vr ? 1 : 0, dt * 3.5);
  const pomer = w / h,
    q = k.okno * k.okno * (3 - 2 * k.okno),
    kamUhel = k.kamUhel + kUhlu(k.kamUhel, k.uhel + Math.PI) * q,
    nadh = (k.nadhled = blizko(k.nadhled || 0, k.umi.udun ? 1 : 0, dt * 1.8)), // zkáza z nebes: kamera poodjede a podívá se shora
    kamVyska = S.vr ? VR_VYSKA : k.kamVyska + (0.16 * (k.bossK || 0) + 0.24 * nadh) * (1 - q) + (0.12 - k.kamVyska) * q,
    bl = (k.bossK = blizko(k.bossK || 0, !S.vr && !S.menu && k.boj.nep.some(e => e.T.boss && e.hp > 0 && Math.hypot(e.x - k.x, e.z - k.z) < 26) ? 1 : 0, dt * 0.8)), // u bosse kamera couvne a zvedne se, ať ho Balrog nezakryje
    dal = S.vr ? 12.5 : (k.dal + ((pomer < 1 ? 13 : 10.5) - k.dal) * q) * (pomer < 1 ? 1.35 : 1) + (3.5 * bl + 6 * nadh) * (1 - q), // na výšku se jinak křídla nevejdou
    v0 = Math.cos(kamVyska) * dal,
    v = S.vr || k.prelet || k.film ? v0 : volnoZa(k, kamUhel, v0, dt),
    vzhuru = Math.min((v0 - v) * 0.34, Math.max(0, (k.D.vysky ? 9.5 : 15) - Math.sin(kamVyska) * dal)), // u zdi se kamera místo couvání zvedne
    vpred = ((v0 - v) * 0.42 + 3.2 * nadh) * (1 - q), // a dívá se víc před něj
    tr = S.vr ? 0 : k.otres * k.otres * 0.35,
    [bok, vys] = pomer < 1 ? [k.stranou[0], k.stranou[1] - 4.6 * q] : [k.stranou[0] + 3.3 * q, k.stranou[1] + 0.4 * q],
    cil = [
      k.cil[0] + k.kopX + tr * Math.sin(k.cas * 71) - bok * Math.cos(kamUhel),
      k.cil[1] + tr * Math.sin(k.cas * 93) + vys,
      k.cil[2] + k.kopZ + tr * Math.sin(k.cas * 83) + bok * Math.sin(kamUhel)
    ],
    oko = [cil[0] - Math.sin(kamUhel) * v, cil[1] + Math.sin(kamVyska) * dal + vzhuru, cil[2] - Math.cos(kamUhel) * v],
    FOV = 0.87,
    pl = k.prelet || k.film;
  cil[0] += Math.sin(kamUhel) * vpred;
  cil[2] += Math.cos(kamUhel) * vpred;
  if (pl) {
    for (let i = 0; i < 3; i++) {
      oko[i] = pl.oko[i];
      cil[i] = pl.cil[i];
    }
    k.hud.prelet(1, '', pl.tma);
  }
  perspektiva(pr, FOV, pomer, 0.3, 900);
  pohled(po, oko, cil);
  nasob(PV, pr, po);
  k.bTelo = k.naObraz(k.x, y + 3.1, k.z);
  const sv = k.svit;
  sv.cas = k.cas;
  sv.vitr[0] = -k.vx * 0.12; // plamínky zůstávají za pohybem
  sv.vitr[1] = -k.vy * 0.06;
  sv.vitr[2] = -k.vz * 0.12;
  sv.pul = pulka();
  sv.sin.hori(sv.hori);
  sv.mlha.bezZeme = !!(k.D.vzhled && k.D.vzhled.pad);
  sv.plamen.krok(k, dt, kde, sv.pul);
  sv.mlha.krok(k, dt, sv.pul);
  const nep = k.lide.length ? k.lide : k.boj.truhly.length ? [...k.boj.nep, ...k.boj.truhly] : k.boj.nep;
  pozy(nep, k.cas, k.stop > 0 ? 0.12 : k.pomalu > 0 ? 0.45 : 1);
  sv.sin.nastav(nep.some(e => e.sit2) ? [...nep, ...nep.filter(e => e.sit2).map(e => ({ ...e, sit: e.sit2 }))] : nep, pl ? [oko[0], oko[2]] : [k.x, k.z], oko, cil, vyskaV(k.D, k.x, k.z));
  sv.sin.chapadla(k.boj.chapadla, oko, [k.x, k.z]);
  sv.kruhy.length = 0;
  if (k.oznac && k.oznac.hp > 0 && !k.oznac.skryt) sv.kruhy.push([k.oznac.x, k.oznac.z, 0.95 + k.oznac.T.tl, -1]);
  const hr = hrozba(k.boj);
  if (hr) sv.kruhy.push(hr);
  tezkeRany(k.boj, sv.kruhy);
  const { hrozby, prstence, strely, oblaky, pozary } = k.boj;
  for (const h of hrozby) if (h.t > 0 && sv.kruhy.length < 40) sv.kruhy.push([h.x, h.z, h.r, h.t / h.T, h.b]);
  for (const p of prstence) if (p.r > 0.5) sv.kruhy.push([p.x, p.z, p.r, 0.02, p.b]);
  sv.pozary = pozary;
  sv.strely = strely.filter(s => !(s.za > 0));
  for (const q of k.boj.znaky) {
    sv.kruhy.push([q.x, q.z, q.r, 0.5 + 0.5 * Math.sin(k.cas * 4), q.b]);
    for (let i = 0; i < 5; i++) sv.strely.push({ x: q.x + Math.sin(k.cas * 2 + i * 1.26) * 0.35, y: 0.5 + ((k.cas * 0.8 + i * 0.2) % 1) * 3, z: q.z + Math.cos(k.cas * 2 + i * 1.26) * 0.35, r: 0.24, b: q.b });
  }
  jiskryKrok(dt, sv.strely);
  const kopb = Math.exp(-dt * 11);
  k.kopX *= kopb;
  k.kopZ *= kopb;
  for (const o of oblaky) for (let i = 0; i < 6; i++) sv.strely.push({ x: o.x + Math.sin(i * 1.05) * o.t * 4, y: 0.6 + i * 0.5, z: o.z + Math.cos(i * 1.05) * o.t * 4, r: 0.9 * (1 - o.t / 0.6), b: [0.3, 0.12, 0.45] });
  schopnostiSvetla(k, sv.strely, sv.kruhy);
  sv.vlna = k.vlna;
  sv.trhlina = k.umi.trhlina;
  sv.zivly.krok(dt);
  sv.slehy = bicKresli(k, y);
  sv.lano = null;
  if (k.lano && k.ruka >= 0) {
    const r = k.poza.svet[k.ruka],
      { e, t } = k.lano,
      vel = 1 + e.T.tl * 0.75,
      hl = x => x * x * (3 - 2 * x),
      z = hl(Math.max(0, Math.min(1, (t - LANO.pust) / (LANO.konec - LANO.pust))));
    sv.lano = {
      a: [0, 1, 2].map(i => kde[i] * r[12] + kde[4 + i] * r[13] + kde[8 + i] * r[14] + kde[12 + i]),
      b: [e.x, e.y + (1.15 - 0.8 * Math.abs(e.pad)) * vel + (k.D.vysky ? vyskaV(k.D, e.x, e.z) - vyskaV(k.D, k.x, k.z) : 0), e.z],
      r: 0.5 * vel,
      v: 0.42 * vel, // půlka výšky závitů
      obmotani: hl(Math.min(1, t / LANO.obmotani)) * (1 - z), // 0–1 kolik závitů kolem nepřítele už je
      dosah: 1 - z, // po puštění se stáhne zpátky do ruky
      napeti: k.lano.cukl ? 1 : 0
    };
  }
  sv.stiny = S.vr !== 'xr' || !pulka();
  if (S.vr) return vObouOcich(k, w, h, oko, cil, kamUhel, y);
  sv.okno[2] = w;
  sv.okno[3] = h;
  const pul = [(Math.tan(FOV / 2) * k.sirka) / k.vyska, Math.tan(FOV / 2)];
  k.obraz.zacni(w, h, true);
  k.kresli(
    k.poza,
    { PV, oko, cil, daleko: pl ? (pl.daleko ?? 2.6) : 1, obzor: (oko[1] - cil[1]) / Math.max(0.1, Math.hypot(cil[0] - oko[0], cil[2] - oko[2])) / Math.tan(FOV / 2), prava: [po[0], po[4], po[8]], nahoru: [po[1], po[5], po[9]], pul },
    kde,
    [k.x, 0, k.z],
    y,
    sv
  );
  k.obraz.konec(pul, k.cas);
}
// jak daleko může kamera za Balroga, aby nevyjela ze zdí ven (zvenku by bylo vidět prázdno)
function volnoZa(k, uhel, chci, dt) {
  const s = Math.sin(uhel),
    c = Math.cos(uhel),
    M = k.D.mistnosti;
  let a = 0;
  if (k.D.vzhled && k.D.vzhled.pad) a = chci;
  else
    for (; a < chci; a += 0.5) {
      const x = k.x - s * (a + 0.8),
        z = k.z - c * (a + 0.8);
      let uvnitr = false;
      for (let i = 0; i < M.length && !uvnitr; i++) uvnitr = x > M[i][0] && x < M[i][2] && z > M[i][1] && z < M[i][3];
      if (!uvnitr) break;
    }
  a = Math.max(1.4, Math.min(chci, a));
  const skok = k.volnoX === undefined || Math.hypot(k.x - k.volnoX, k.z - k.volnoZ) > 5; // příchod do místa: hned
  k.volnoX = k.x;
  k.volnoZ = k.z;
  k.volno = skok ? a : k.volno + (a - k.volno) * (1 - Math.exp(-(a < k.volno ? 12 : 3) * dt));
  return Math.min(chci, k.volno);
}

// VR: totéž dvakrát, pro každé oko, a před tím tabule s ukazateli
function vObouOcich(k, w, h, oko, cil, uhel, y) {
  const { gl, sirka, vyska } = k;
  k.tabule = tabule(oko, uhel, sirka, vyska);
  pripravTabuli(performance.now(), k.tabule, k.neco ? k.hc : null, sirka, vyska);
  gl.enable(gl.SCISSOR_TEST);
  for (const o of oci(oko, uhel, w, h)) {
    gl.viewport(o.x, o.y, o.w, o.h);
    gl.scissor(o.x, o.y, o.w, o.h);
    k.svit.okno = [o.x, o.y, o.w, o.h];
    const sklon = -o.vpred[1] / Math.max(0.05, Math.hypot(o.vpred[0], o.vpred[2]));
    k.kresli(k.poza, { ...o, cil, daleko: 0.85, obzor: sklon / o.pul[1] }, kde, [k.x, 0, k.z], y, k.svit);
    kresliTabuli(o, k.tabule);
  }
  gl.disable(gl.SCISSOR_TEST);
}
// na ladění z konzole
export const svet = () => K;
