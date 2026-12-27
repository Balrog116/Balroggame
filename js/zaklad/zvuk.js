/* Zvuk: Web Audio, syntetické efekty, načítání zvukových souborů, ztlumení. */
import { S } from './stav.js';
import { NET } from '../sit/sit.js';
import { SFXV } from './nastaveni.js';
import { cv } from './platno.js';
import { vid } from './video.js';
import { varuj } from './util.js';
import { BUILD } from '../config.js';

// ---- zvuk ----
S.AC = null;
S.muted = false;
export function ac() {
  if (!S.AC) {
    try {
      S.AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      varuj('zaklad/zvuk', e);
    }
  }
  if (S.AC && S.AC.state === 'suspended') S.AC.resume();
  return S.AC;
}
export function tone(f, d, type, vol, slide, delay) {
  if (S.muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + (delay || 0),
    o = a.createOscillator(),
    g = a.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + d);
  g.gain.setValueAtTime(vol || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g);
  g.connect(a.destination);
  o.start(t);
  o.stop(t + d);
}
function noise(d, vol) {
  if (S.muted) return;
  const a = ac();
  if (!a) return;
  const n = a.sampleRate * d,
    b = a.createBuffer(1, n, a.sampleRate),
    c = b.getChannelData(0);
  for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(),
    g = a.createGain();
  s.buffer = b;
  g.gain.value = vol;
  s.connect(g);
  g.connect(a.destination);
  s.start();
}
const synth = {
  whip: () => {
    noise(0.18, 0.3);
    tone(1400, 0.12, 'sawtooth', 0.08, -1000);
  },
  whipKratky: () => {
    noise(0.12, 0.3);
    tone(1400, 0.08, 'sawtooth', 0.08, -1000);
  },
  eat: () => tone(520, 0.08, 'square', 0.05, 300),
  troll: () => {
    tone(110, 0.25, 'sawtooth', 0.12, -60);
    noise(0.15, 0.15);
  },
  hit: () => {
    noise(0.4, 0.3);
    tone(200, 0.4, 'sawtooth', 0.12, -150);
  },
  boom: () => {
    noise(0.6, 0.35);
    tone(90, 0.5, 'sawtooth', 0.15, -60);
  },
  shoot: () => tone(900, 0.15, 'sine', 0.04, -500),
  level: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, 0, i * 0.12)),
  lose: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.1, 0, i * 0.25))
};
S.mstep = 0;
export const BASS = [110, 110, 130.8, 110, 98, 98, 123.5, 98],
  ARP = [220, 261.6, 329.6, 261.6];
/* zvuky: hudba (hudba*, prolog) je v zvuky/hudba/, ostatní efekty v zvuky/efekty/;
   videa podle úrovně ve videa/moria/ nebo videa/khazad/ */
// skladby, které mají jiný název souboru (podsložka, mezery v názvu)
const SOUBOR_HUDBY = { hudba_mesto: 'LineageII/' + encodeURIComponent('Lineage 2 - Giran Theme') };
export const zvukCesta = name =>
  'zvuky/' + (/^(hudba|prolog$)/.test(name) ? 'hudba/' : 'efekty/') + (SOUBOR_HUDBY[name] || name);
/* adresa souboru; efekty mají ?v=BUILD, aby prohlížeč po změně efektů nehrál starou verzi z cache
   (hudba ne – je velká; prolog ano, je malý a mění se a měnit se nemá, ať se nestahuje znovu po každém buildu) */
const zvukUrl = (name, ext) => zvukCesta(name) + '.' + ext + (/^hudba/.test(name) ? '' : '?v=' + BUILD);
const VIDEA_KHAZAD = new Set(['uvod_khazad', 'odletel']),
  VIDEA_SPOLECNE = new Set(['menu_top']);
export const videoCesta = name =>
  'videa/' + (VIDEA_SPOLECNE.has(name) ? 'spolecne/' : VIDEA_KHAZAD.has(name) ? 'khazad/' : 'moria/') + name;
export const EXT = ['mp3', 'ogg', 'wav', 'm4a'],
  VEXT = ['mp4', 'webm'];
export const snd = {};
/* Hudba úrovní se stahuje až když je potřeba (nactiZvuk), ne při startu – šetří data i paměť
   (dekódovaná skladba zabere v paměti desítky MB). */
export const ODLOZENE = new Set(['hudba', 'hudba_boss', 'hudba_khazad', 'hudba_erebor', 'hudba_mesto', 'hudba_balrog3d']);
export function nactiZvuk(name) {
  const o = snd[name];
  if (o && o.odlozeno) {
    o.odlozeno = false;
    o.start();
  }
}
function loadSnd(name) {
  const o = { a: new Audio(), ok: false };
  const a = o.a;
  snd[name] = o;
  o.buf = null;
  if (ODLOZENE.has(name)) {
    o.odlozeno = true;
    o.start = () => stahni(name, o);
    a.preload = 'none';
    return;
  }
  stahni(name, o);
}
function stahni(name, o) {
  let i = 0;
  const a = o.a;
  a.preload = 'auto';
  a.addEventListener('loadeddata', () => {
    o.ok = true;
  });
  a.addEventListener('error', () => {
    if (!o.ok && ++i < EXT.length) a.src = zvukUrl(name, EXT[i]);
  });
  a.src = zvukUrl(name, EXT[0]);
  (function tryF(k) {
    if (k >= EXT.length || !window.fetch || location.protocol === 'file:') return;
    fetch(zvukUrl(name, EXT[k]))
      .then(r => {
        if (!r.ok) throw 0;
        return r.arrayBuffer();
      })
      .then(b => {
        const c = ac();
        if (!c) throw 0;
        return new Promise((res, rej) => {
          const p = c.decodeAudioData(b, res, rej);
          if (p && p.catch) p.catch(rej);
        });
      })
      .then(buf => {
        o.buf = buf;
        o.ok = true;
      })
      .catch(() => tryF(k + 1));
  })(0);
}
S.mSrc = null;
export function stopSrc() {
  if (S.mSrc) {
    try {
      S.mSrc.stop();
    } catch (e) {
      varuj('zaklad/zvuk', e);
    }
    S.mSrc = null;
  }
}
export function playBuf(buf, vol, loop) {
  const c = ac();
  if (!c || c.state !== 'running') return null;
  const s = c.createBufferSource(),
    gn = c.createGain();
  s.buffer = buf;
  s.loop = !!loop;
  gn.gain.value = vol;
  s._gn = gn; // hlasitost jde měnit za běhu (posuvník hudby)
  s.connect(gn);
  gn.connect(c.destination);
  s.start();
  return s;
}
function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {
    varuj('zaklad/zvuk', e);
  }
  const c = ac();
  if (c) {
    try {
      const b = c.createBuffer(1, 1, 22050),
        s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      s.start(0);
    } catch (e) {
      varuj('zaklad/zvuk', e);
    }
  }
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev =>
  document.addEventListener(ev, unlockAudio, true)
);
function applyMuteNow() {
  if (S.muted) {
    stopSrc();
    for (const k in snd) {
      const o = snd[k];
      if (o && o.a && !o.buf) {
        try {
          o.a.pause();
        } catch (e) {
          varuj('zaklad/zvuk', e);
        }
      }
    }
  }
  if (S.proVoice) S.proVoice.muted = S.muted;
  try {
    if (vid) vid.muted = S.muted;
  } catch (e) {
    varuj('zaklad/zvuk', e);
  }
}
export function setMute(m) {
  S.muted = m;
  applyMuteNow();
  document.getElementById('mute').textContent = m ? '🔇' : '🔊';
}
document.getElementById('mute').onclick = e => {
  e.stopPropagation();
  e.currentTarget.blur();
  cv.focus();
  ac();
  setMute(!S.muted);
  if (vid.muted !== undefined) vid.muted = S.muted;
};
synth.fire = () => {
  noise(0.12, 0.1);
  tone(170, 0.15, 'sawtooth', 0.05, -90);
};
synth.dash = () => tone(300, 0.12, 'sine', 0.06, 600);
synth.win = synth.level;
synth.arrow = () => tone(700, 0.1, 'triangle', 0.05, -450);
synth.comboUp = () => {
  tone(660, 0.1, 'triangle', 0.06);
  tone(880, 0.15, 'triangle', 0.06, 0, 0.08);
};
synth.soulShot = () => tone(520, 0.08, 'triangle', 0.04, 300);
synth.critical = () => {
  tone(180, 0.25, 'sawtooth', 0.07, -120);
  tone(900, 0.12, 'square', 0.04, 400, 0.03);
};
synth.soulCast = () => tone(600, 0.2, 'sine', 0.05, 500);
// Erebor: drak schytává Balrogův oheň (dokud chybí soubor drak_ohen, hraje syntetický skřek)
synth.drakOhen = () => {
  noise(0.25, 0.08);
  tone(420, 0.3, 'sawtooth', 0.06, -260);
};
// krystalový zvuk opevnění ložiska mithrilu (dokud chybí soubor stit_krystalu.mp3, hraje krátký syntetický cinkot)
synth.krystal = () => {
  tone(1040, 0.18, 'sine', 0.05, 380);
  tone(1560, 0.22, 'sine', 0.035, 300, 0.07);
};
// enchantování (dokud chybí soubory enchant_*.mp3, hrají syntetické náhrady)
// krátký praskot šumu s horní propustí (jiskra), d = délka, za = zpoždění v s
function praskot(za, d, vol, f) {
  if (S.muted) return;
  const a = ac();
  if (!a) return;
  const n = Math.max(1, Math.floor(a.sampleRate * d)),
    b = a.createBuffer(1, n, a.sampleRate),
    c = b.getChannelData(0);
  for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = a.createBufferSource(),
    hp = a.createBiquadFilter(),
    g = a.createGain();
  hp.type = 'highpass';
  hp.frequency.value = f || 3000;
  s.buffer = b;
  g.gain.value = vol;
  s.connect(hp);
  hp.connect(g);
  g.connect(a.destination);
  s.start(a.currentTime + za);
}
// čtverečky se přibližují: houstnoucí jiskření a stoupající třpyt (~1,6 s)
synth.enchJiskry = () => {
  for (let t = 0; t < 1.6;) {
    const k = t / 1.6;
    praskot(t, 0.012 + Math.random() * 0.02, 0.05 + 0.12 * k, 2500 + Math.random() * 3000);
    t += 0.09 - 0.07 * k + Math.random() * 0.03;
  }
  tone(700, 1.6, 'sine', 0.025, 1500);
  tone(1400, 1.6, 'sine', 0.012, 2600);
};
// úspěch: třpytivé zazvonění nahoru a jiskřivý výbuch
synth.enchOk = () => {
  praskot(0, 0.25, 0.25, 1500);
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, 0.9 - i * 0.12, 'triangle', 0.05, 0, i * 0.07));
  for (let i = 0; i < 14; i++) praskot(0.15 + Math.random() * 1.2, 0.02, 0.06, 5000);
};
// rupnutí: ostré prasknutí, hluchý tón dolů a dosyčení
synth.enchRup = () => {
  praskot(0, 0.07, 0.6, 1200);
  tone(180, 0.35, 'sawtooth', 0.07, -120);
  praskot(0.08, 0.5, 0.06, 600);
};
// drop: třpytivé zazvonění nahoru (dokud chybí soubor drop_padl.mp3 / drop_sebran.mp3)
synth.dropPadl = () => [880, 1318.5, 1760].forEach((f, i) => tone(f, 0.5, 'triangle', 0.05, 0, i * 0.08));
synth.dropSebran = () => [1046.5, 1568].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, 0, i * 0.07));
synth.angVlk = () => tone(420, 1.2, 'sine', 0.04, 260);
synth.angVitr = () => praskot(0, 0.6, 0.05, 300);
synth.angBoss = () => tone(90, 0.9, 'sawtooth', 0.08, -40);
synth.angBrana = () => tone(70, 1.2, 'sawtooth', 0.06, 20);
synth.angLed = () => praskot(0, 0.3, 0.05, 2500);
synth.angSkret = () => praskot(0, 0.15, 0.06, 900);
synth.kridlaMavnuti = () => praskot(0, 0.3, 0.05, 700);
synth.angMraz = () => praskot(0, 0.2, 0.04, 3500);
synth.menu = synth.eat; // původní pípnutí v menu (stejné jako dřív u sežrání skřeta)
synth.comboLost = () => tone(220, 0.35, 'sawtooth', 0.07, -140);
// názvy souborů ve složce zvuky/ (přípona mp3, ogg, wav nebo m4a)
export const SFX_SOUBORY = {
  fire: 'plivani_ohne',
  dash: 'skok',
  eat: 'zabiti_skreta',
  troll: 'zabiti_trolla',
  hit: 'zraneni',
  boom: 'zasah_gandalfa',
  shoot: 'gandalf_strelba',
  level: 'vlna_dokoncena',
  lose: 'konec_hry',
  win: 'vyhra',
  arrow: 'skurut_strelba',
  comboUp: 'combo_vyssi',
  comboLost: 'combo_ztraceno',
  whip: 'bic',
  whipKratky: 'bic_kratky', // jen druhý švih biče (Erebor: spamování E)
  krystal: 'stit_krystalu', // opevnění ložiska mithrilu (Khazad-dûm)
  menu: 'menu', // přejíždění tlačítek v menu
  enchJiskry: 'enchant_jiskreni', // enchant: čtverečky se přibližují
  enchOk: 'enchant_uspech', // enchant prošel
  enchRup: 'enchant_prasknuti', // předmět rupnul
  soulShot: 'soul_shot_shot', // Moria: skřet zabitý dotykem
  critical: 'critical_hit', // Moria: kritický zásah
  soulCast: 'soul_shot_cast', // nasazení předmětu v Inventáři
  drakOhen: 'drak_ohen', // Erebor: drak schytává Balrogův oheň
  dropPadl: 'drop_padl', // vzácný předmět vypadl z nepřítele
  dropSebran: 'drop_sebran', // vzácný předmět sebrán ze země
  angVlk: 'angmar_vlk', // Angmar: vlčí vytí (začátek jednání)
  angVitr: 'angmar_vitr', // Angmar: vichřice (přechod, silný mráz)
  angBoss: 'angmar_boss', // Angmar: řev Čaroděje
  angBrana: 'angmar_brana', // Angmar: otevírá se brána
  angLed: 'angmar_led', // Angmar: roztavil se ledový krunýř
  kridlaMavnuti: 'kridla_mavnuti', // mávnutí křídel při levitaci (všechny levely enginu)
  angSkret: 'skret_zasah', // Angmar: skřet zasáhl Balroga (tupý úder, ne prásknutí biče)
  angMraz: 'angmar_mraz' // Angmar: mráz přes 70 %
};
export const sfx = {};
// původní zvuk efektu: soubor ze zvuky/efekty/, když existuje, jinak syntetický zvuk
function hrajStary(k, vol) {
  const o = snd[SFX_SOUBORY[k]];
  if (o.ok) {
    if (!S.muted && vol > 0) {
      if (o.buf) playBuf(o.buf, vol);
      else {
        const c = o.a.cloneNode();
        c.volume = vol;
        c.play().catch(e => varuj('zaklad/zvuk', e));
      }
    }
  } else if (vol > 0) synth[k]();
}
/* ---- návrhy nových efektů (zvuky/navrhy/<jméno>_<verze>.mp3, verze 1–3) a volba starý/verze ----
   ZVOLBA[efekt] = číslo verze návrhu, která se má hrát ve hře; bez záznamu hraje starý zvuk
   (volba je v localStorage). Návrhy se stahují jen pro zvolené verze a při otevření porovnání. */
export const ZVOLBA = {};
try {
  Object.assign(ZVOLBA, JSON.parse(localStorage.getItem('balrog_zvuky') || '{}'));
} catch (e) {
  varuj('zaklad/zvuk', e);
}
export function ulozZvolbu() {
  try {
    localStorage.setItem('balrog_zvuky', JSON.stringify(ZVOLBA));
  } catch (e) {
    varuj('zaklad/zvuk', e);
  }
}
export const navrh = {};
export const navrhKlic = (k, v) => k + '_' + v;
export function nactiNavrh(k, v) {
  const id = navrhKlic(k, v);
  if (navrh[id]) return navrh[id].p;
  const o = (navrh[id] = { buf: null, stav: 'nacitam' });
  o.p = fetch('zvuky/navrhy/' + SFX_SOUBORY[k] + '_' + v + '.mp3?v=' + BUILD)
    .then(r => {
      if (!r.ok) throw new Error('návrh chybí');
      return r.arrayBuffer();
    })
    .then(
      b =>
        new Promise((res, rej) => {
          const c = ac();
          if (!c) return rej(new Error('bez Web Audio'));
          const p = c.decodeAudioData(b, res, rej);
          if (p && p.catch) p.catch(rej);
        })
    )
    .then(buf => {
      o.buf = buf;
      o.stav = 'ok';
    })
    .catch(() => {
      o.stav = 'chybi';
    });
  return o.p;
}
// přehrání v porovnání: hraje i při vypnutém zvuku nebo efektech (hráč to výslovně chce slyšet)
// v = 0 starý zvuk, 1–3 verze návrhu
export function prehrajPorovnani(k, v) {
  const m = S.muted,
    vol = Math.max(SFXV(), 0.8);
  S.muted = false;
  try {
    if (v) {
      const n = navrh[navrhKlic(k, v)];
      if (n && n.buf) playBuf(n.buf, vol);
    } else hrajStary(k, vol);
  } finally {
    S.muted = m;
  }
}
// zvuk při přejíždění tlačítek v menu: vlastní efekt „menu“ (už ne stejný jako sežrání skřeta)
export function menuTik() {
  sfx.menu();
}
Object.keys(SFX_SOUBORY).forEach(k => {
  loadSnd(SFX_SOUBORY[k]);
  if (ZVOLBA[k] > 0) nactiNavrh(k, ZVOLBA[k]);
  sfx[k] = () => {
    const n = ZVOLBA[k] > 0 && navrh[navrhKlic(k, ZVOLBA[k])];
    if (n && n.buf) {
      if (!S.muted && SFXV() > 0) playBuf(n.buf, SFXV());
    } else hrajStary(k, SFXV());
  };
});
// stejný zvuk nejvýš jednou za krátký okamžik (při hromadném zabití se jinak spouští desítky zvuků v jednom snímku)
const SFXT = {},
  SFXGAP = { eat: 35, troll: 40, comboUp: 120, comboLost: 150, hit: 60 };
Object.keys(sfx).forEach(k => {
  const f = sfx[k];
  sfx[k] = () => {
    if (S.zvuky3d && S.zvuky3d(k)) return; // kolo Balrog 3D má všechny zvuky vlastní (js/balrog3d/zvuky.js)
    const n = performance.now();
    if (n - (SFXT[k] || 0) < (SFXGAP[k] || 25)) return;
    SFXT[k] = n;
    if (NET.host && NET.joined && k !== 'menu' && NET.ev.length < 90) NET.ev.push(['s', k]);
    f();
  };
});
loadSnd('hudba');
loadSnd('hudba_boss');
loadSnd('hudba_erebor');
loadSnd('prolog');
loadSnd('hudba_menu');
loadSnd('hudba_khazad');
loadSnd('hudba_mesto');
loadSnd('hudba_balrog3d');
