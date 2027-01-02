/* Zvuky a hudba Hry 2 (zvuky/*.mp3, vyrábí je 3d/zvuky/zvuky.py). Stáhnou se po startu, hrají až po prvním kliknutí. zvuk(jméno, { x, z, sila }) =
   prostorový zvuk: z místa ve světě je tišší podle vzdálenosti a zní zleva / zprava podle kamery, bez místa hraje naplno.
   Pokaždé trochu jiná výška, ať se zvuky neopakují. Hlasitosti a ztlumení: SET (nastaveni.js), rychlost hudby S.tempo. */
import { SET } from './nastaveni.js';
import { S, varuj } from './stav.js';
import { BUILD } from './verze.js';

// jméno: [počet verzí souboru, hlasitost, rozptyl výšky, nejmenší rozestup v s]
const SEZNAM = {
  bic: [1, 0.75, 0.09, 0.05],
  prask: [3, 0.8, 0.05, 0.1], // šleh bičem (E): švih a za 0,2 s prásknutí
  sek: [2, 0.72, 0.06, 0.1], // rána mečem (2): svist s ohněm, čepel projede za 0,25 s
  sek_tezky: [1, 0.9, 0.03, 0.2],
  prask_tezky: [1, 0.95, 0.03, 0.2],
  vir: [1, 0.85, 0.02, 0.5],
  trhlina: [1, 1, 0.03, 0.4],
  meteor: [1, 0.6, 0.1, 0.09],
  obmotani: [1, 0.8, 0.05, 0.05],
  cuknuti: [1, 0.85, 0.05, 0.05],
  zasah: [5, 0.62, 0.07, 0.07], // nejčastější zvuk ve hře
  mec_zasah: [1, 0.8, 0.05, 0.1],
  kriticky: [1, 0.8, 0.04, 0.12],
  ohen: [1, 0.85, 0.05, 0.2],
  vlna_ohne: [1, 1, 0.03, 0.2],
  skok: [1, 0.6, 0.07, 0.1],
  dopad: [1, 0.75, 0.06, 0.1],
  kridla: [1, 0.7, 0.07, 0.1],
  krok: [3, 0.3, 0.07, 0.1],
  zraneni: [1, 0.75, 0.08, 0.2],
  skret_smrt: [3, 0.5, 0.12, 0.05],
  skret_rev: [3, 0.38, 0.14, 0.16],
  skret_sek: [1, 0.4, 0.14, 0.07],
  nabito: [1, 0.6, 0, 0.5],
  uskok: [1, 0.7, 0.03, 0.2],
  leze: [1, 0.4, 0.14, 0.18],
  portal: [1, 0.7, 0.02, 0.3],
  koupe: [1, 0.5, 0.04, 0.1],
  drop_padl: [1, 0.6, 0.03, 0.2],
  drop_sebran: [1, 0.6, 0.03, 0.08],
  enchant_jiskreni: [1, 0.7, 0, 0.2],
  enchant_uspech: [1, 0.85, 0, 0.2],
  enchant_prasknuti: [1, 0.85, 0, 0.2],
  leceni: [1, 0.65, 0.03, 0.2],
  vlna_zacina: [1, 0.7, 0, 1],
  posledni_vlna: [1, 0.8, 0, 1],
  vlna_hotova: [1, 0.65, 0, 1],
  rev: [1, 0.85, 0.02, 1],
  vyhra: [1, 0.85, 0, 1],
  prohra: [1, 0.85, 0, 1],
  tlukot: [1, 0.8, 0, 0.3],
  klik: [1, 0.5, 0.05, 0.03],
  okoli: [1, 0.22, 0, 0] // smyčka
};
const NAJEDNOU = 22; // nejvíc zvuků zároveň

// klidná do města, dramatická do síní a menu; každé místo má svou (hudba/<místo>.mp3), stáhne se až při vstupu
const HUDBY = { hudba_moria: 0.9, hudba: 1 };
export const hudbaMista = id => (HUDBY['hudba/' + id] = 1) && 'hudba/' + id;
let OKOLI = 'okoli'; // ruch kolem: v síních hukot, jinde vítr, les, voda… (okoli/<druh>.mp3)
function dotahni(q, j) {
  if (q.buf[j] || q.taham[j]) return;
  q.taham[j] = 1;
  fetch(`zvuky/${j}.mp3?v=${BUILD}`)
    .then(o => (o.ok ? o.arrayBuffer() : Promise.reject(new Error(j + ' ' + o.status))))
    .then(b => new Promise((ano, ne) => q.a.decodeAudioData(b, ano, ne)))
    .then(b => (q.buf[j] = b))
    .catch(e => varuj('zvuky', e));
}
let A = null, // AudioContext
  Z = null;

// zvuk smí začít až po kliknutí / klávese, proto se volá z obsluhy ovládání
export function ac() {
  if (!A)
    try {
      A = new (window.AudioContext || window.webkitAudioContext)();
      document.addEventListener('visibilitychange', () => (document.hidden ? A.suspend() : A.resume()));
    } catch (e) {
      varuj('zvuky', e);
    }
  if (A && A.state !== 'running' && !document.hidden) A.resume();
  return A;
}
export function zvukyZapni() {
  const a = ac();
  if (Z || !a) return;
  const ven = a.createGain(),
    lis = a.createDynamicsCompressor(); // hlídá, ať se víc ran naráz nepřebuzí
  lis.threshold.value = -14;
  lis.ratio.value = 5;
  lis.attack.value = 0.004;
  lis.release.value = 0.18;
  ven.connect(lis);
  lis.connect(a.destination);
  const z = (Z = { a, ven, buf: {}, taham: {}, posl: {}, hraje: 0, smycky: {}, x: 0, z: 0, px: -1, pz: 0 }),
    soubory = ['hudba_moria', 'hudba'];
  for (const j in SEZNAM) for (let i = 1; i <= SEZNAM[j][0]; i++) soubory.push(SEZNAM[j][0] > 1 ? j + i : j);
  for (const soubor of soubory)
    fetch('zvuky/' + soubor + '.mp3?v=' + BUILD)
      .then(o => (o.ok ? o.arrayBuffer() : Promise.reject(new Error(soubor + ' ' + o.status))))
      .then(b => new Promise((ano, ne) => a.decodeAudioData(b, ano, ne)))
      .then(b => (z.buf[soubor] = b))
      .catch(e => varuj('zvuky', e));
}
// věta postavy (zvuky/hlasy/<id>.mp3): stáhne se, až když je potřeba; hudba při ní ztichne a nová věta utne tu starou
let mluvi = null;
export function hlasPostavy(id) {
  const q = Z;
  if (!q || SET.ticho || !SET.hlasy || q.a.state !== 'running') return;
  const j = 'hlas_' + id,
    hraj = b => {
      if (mluvi) mluvi.src.stop();
      const src = q.a.createBufferSource(),
        g = q.a.createGain();
      src.buffer = b;
      g.gain.value = (SET.hlasy / 100) * 1.15;
      src.connect(g);
      g.connect(q.a.destination);
      const m = (mluvi = { src, g });
      src.onended = () => {
        g.disconnect();
        if (mluvi === m) mluvi = null;
      };
      src.start();
    };
  if (q.buf[j]) return hraj(q.buf[j]);
  fetch(`zvuky/hlasy/${id}.mp3?v=${BUILD}`)
    .then(o => (o.ok ? o.arrayBuffer() : Promise.reject(new Error(id + ' ' + o.status))))
    .then(b => new Promise((ano, ne) => q.a.decodeAudioData(b, ano, ne)))
    .then(b => hraj((q.buf[j] = b)))
    .catch(e => varuj('hlasy', e));
}
export function ticho() {
  if (mluvi) mluvi.src.stop();
}
// nekonečný zvuk (hukot síně, hudba): spustí se, jakmile je načtený, a hlasitost plynule dojede
function smycka(q, jmeno, hlas, kam) {
  let s = q.smycky[jmeno];
  if (!s && hlas && q.buf[jmeno] && q.a.state === 'running') {
    const src = q.a.createBufferSource(),
      g = q.a.createGain();
    src.buffer = q.buf[jmeno];
    src.loop = true;
    g.gain.value = 0;
    src.connect(g);
    g.connect(kam);
    src.start();
    s = q.smycky[jmeno] = { src, g, h: 0 };
  }
  if (s && s.h !== hlas) {
    s.h = hlas;
    s.g.gain.setTargetAtTime(hlas, q.a.currentTime, 0.4);
  }
  return s;
}
export function zvuk(jmeno, { x, z, sila = 1, vyska = 1 } = {}) {
  const q = Z,
    s = SEZNAM[jmeno];
  if (!q || !s || SET.ticho || q.a.state !== 'running') return;
  const cas = q.a.currentTime;
  if (cas - (q.posl[jmeno] ?? -9) < s[3] || (q.hraje >= NAJEDNOU && s[1] < 0.6)) return;
  const b = q.buf[s[0] > 1 ? jmeno + (1 + Math.floor(Math.random() * s[0])) : jmeno];
  let hlas = s[1] * sila * (SET.efekty / 100),
    strana = 0;
  if (x !== undefined) {
    const dx = x - q.x,
      dz = z - q.z,
      d = Math.hypot(dx, dz);
    hlas /= 1 + (d / 7) * (d / 7);
    strana = d > 0.5 ? ((dx * q.px + dz * q.pz) / d) * Math.min(0.75, d / 8) : 0;
  }
  if (!b || hlas < 0.01) return;
  q.posl[jmeno] = cas;
  const src = q.a.createBufferSource(),
    g = q.a.createGain();
  src.buffer = b;
  src.playbackRate.value = vyska * (1 + (Math.random() * 2 - 1) * s[2]);
  g.gain.value = hlas;
  src.connect(g);
  if (strana && q.a.createStereoPanner) {
    const p = q.a.createStereoPanner();
    p.pan.value = strana;
    g.connect(p);
    p.connect(q.ven);
  } else g.connect(q.ven);
  q.hraje++;
  src.onended = () => {
    q.hraje--;
    g.disconnect();
  };
  src.start();
}
// každý snímek: kde stojí Balrog, kam kouká kamera (úhel), hukot ohně a síně, tlukot srdce při málo životech
export function zvukyKrok(k, { ticho, slabost, hudba, okoli = 'okoli' }) {
  const q = Z;
  if (!q) return;
  q.x = k.x;
  q.z = k.z;
  q.px = -Math.cos(k.kamUhel); // směr doprava na obrazovce
  q.pz = Math.sin(k.kamUhel);
  const chci = SET.ticho ? 0 : SEZNAM.okoli[1] * (SET.efekty / 100) * (ticho ? 0.35 : 1);
  if (okoli !== 'okoli') dotahni(q, okoli);
  if (OKOLI !== okoli && q.buf[okoli]) {
    smycka(q, OKOLI, 0, q.ven);
    OKOLI = okoli;
  }
  smycka(q, OKOLI, chci * (OKOLI === 'okoli' ? 1 : 1.6), q.ven);
  // než se stáhne hudba místa, hraje ta ze síní
  if (hudba !== 'hudba' && hudba !== 'hudba_moria') {
    dotahni(q, hudba);
    if (!q.buf[hudba]) hudba = 'hudba';
  }
  for (const j in HUDBY) {
    // druhá skladba se plynule ztiší, a když dozní, uvolní se
    const h = smycka(q, j, SET.ticho || hudba !== j ? 0 : HUDBY[j] * (SET.hudba / 100) * (S.pauza ? 0.5 : mluvi ? 0.4 : 1), q.a.destination);
    if (!h) continue;
    if (h.h) h.ticho = 0;
    else if (hudba !== j && (h.ticho = h.ticho || q.a.currentTime) < q.a.currentTime - 3) {
      h.src.stop();
      h.g.disconnect();
      delete q.smycky[j];
      if (j.includes('/')) (delete q.buf[j], delete q.taham[j]); // rozbalená hudba je velká, v paměti jen ta, co hraje
      continue;
    }
    if (j !== 'hudba_moria' && h.t !== S.tempo) h.src.playbackRate.value = h.t = S.tempo; // poslední vlna žene rychleji
  }
  if (slabost > 0 && !ticho && q.a.currentTime - (q.posl.tlukot ?? -9) > 1.15 - 0.45 * slabost) zvuk('tlukot', { sila: 0.6 + 0.4 * slabost });
}
