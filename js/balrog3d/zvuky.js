/* Zvuky kola Balrog 3D (zvuky/balrog3d/*.mp3, vyrábí je 3d/zvuky/zvuky.py; hudba zvuky/hudba/hudba_balrog3d.mp3 hraje přes
   js/zaklad/hudba.js). Stahují se až při otevření kola. zvuk(jméno, { x, z, sila }) = prostorový zvuk: z místa v síni je tišší podle
   vzdálenosti a zní zleva / zprava podle kamery, bez místa hraje naplno. Pokaždé trochu jiná výška, ať se zvuky neopakují.
   Zvuky společného souboje (zranění, kritický zásah…) si kolo přebírá přes S.zvuky3d (js/zaklad/zvuk.js), takže tu nehraje nic starého. */
import { BUILD } from '../config.js';
import { SFXV } from '../zaklad/nastaveni.js';
import { S } from '../zaklad/stav.js';
import { varuj } from '../zaklad/util.js';
import { ac } from '../zaklad/zvuk.js';

// jméno: [počet verzí souboru, hlasitost, rozptyl výšky, nejmenší rozestup v s]
const SEZNAM = {
  bic: [1, 0.75, 0.09, 0.05],
  lano: [1, 0.95, 0.05, 0.05],
  zasah: [3, 0.7, 0.08, 0.05],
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
// názvy zvuků ostatních kol, které spouští společný souboj
const SPOLECNE = { hit: 'zraneni', critical: 'kriticky', soulShot: 'zasah', menu: 'klik', level: 'vlna_zacina', win: 'vyhra', lose: 'prohra' };
const NAJEDNOU = 22; // nejvíc zvuků zároveň

let Z = null; // { buf, ven, posl, hraje, okoli, posluchac }

export function zvukyZapni(odpoj) {
  const a = ac();
  zvukyVypni();
  if (!a) return;
  const ven = a.createGain(),
    lis = a.createDynamicsCompressor(); // hlídá, ať se víc ran naráz nepřebuzí
  lis.threshold.value = -14;
  lis.ratio.value = 5;
  lis.attack.value = 0.004;
  lis.release.value = 0.18;
  ven.connect(lis);
  lis.connect(a.destination);
  const z = (Z = { a, ven, lis, buf: {}, posl: {}, hraje: 0, okoli: null, x: 0, z: 0, px: -1, pz: 0 });
  for (const j in SEZNAM)
    for (let i = 1; i <= SEZNAM[j][0]; i++) {
      const soubor = SEZNAM[j][0] > 1 ? j + i : j;
      fetch('zvuky/balrog3d/' + soubor + '.mp3?v=' + BUILD, { signal: odpoj })
        .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(soubor + ' ' + r.status))))
        .then(b => new Promise((ano, ne) => a.decodeAudioData(b, ano, ne)))
        .then(b => (z.buf[soubor] = b))
        .catch(e => e.name !== 'AbortError' && varuj('balrog3d/zvuky', e));
    }
  S.zvuky3d = k => (SPOLECNE[k] && zvuk(SPOLECNE[k]), true);
}
export function zvukyVypni() {
  S.zvuky3d = null;
  const z = Z;
  Z = null;
  if (!z) return;
  if (z.okoli) z.okoli.s.stop();
  // doznění posledního zvuku a pak odpojit
  z.ven.gain.setTargetAtTime(0, z.a.currentTime, 0.12);
  setTimeout(() => z.lis.disconnect(), 700);
}
export function zvuk(jmeno, { x, z, sila = 1, vyska = 1 } = {}) {
  const q = Z,
    s = SEZNAM[jmeno];
  if (!q || !s || S.muted || q.a.state !== 'running') return;
  const cas = q.a.currentTime;
  if (cas - (q.posl[jmeno] ?? -9) < s[3] || (q.hraje >= NAJEDNOU && s[1] < 0.6)) return;
  const b = q.buf[s[0] > 1 ? jmeno + (1 + Math.floor(Math.random() * s[0])) : jmeno];
  let hlas = s[1] * sila * SFXV(),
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
export function zvukyKrok(k, { ticho, slabost }) {
  const q = Z;
  if (!q) return;
  q.x = k.x;
  q.z = k.z;
  q.px = -Math.cos(k.kamUhel); // směr doprava na obrazovce
  q.pz = Math.sin(k.kamUhel);
  const chci = S.muted ? 0 : SEZNAM.okoli[1] * SFXV() * (ticho ? 0.35 : 1);
  if (!q.okoli && chci && q.buf.okoli && q.a.state === 'running') {
    const s = q.a.createBufferSource(),
      g = q.a.createGain();
    s.buffer = q.buf.okoli;
    s.loop = true;
    g.gain.value = 0;
    s.connect(g);
    g.connect(q.ven);
    s.start();
    q.okoli = { s, g, h: 0 };
  }
  if (q.okoli && q.okoli.h !== chci) {
    q.okoli.h = chci;
    q.okoli.g.gain.setTargetAtTime(chci, q.a.currentTime, 0.4);
  }
  if (slabost > 0 && !ticho && q.a.currentTime - (q.posl.tlukot ?? -9) > 1.15 - 0.45 * slabost) zvuk('tlukot', { sila: 0.6 + 0.4 * slabost });
}
