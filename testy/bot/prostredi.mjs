/* Náhrada prohlížeče pro bota: plátna (@napi-rs/canvas), obrázky ze souborů, DOM jen „na oko“, zvuk bez výstupu,
   virtuální čas a seedovaná náhoda. Načti PŘED hrou (import './prostredi.mjs'). Hra pak běží v node stejně jako
   v prohlížeči, jen bez videí, sítě a skutečného zvuku. Chyby hry se sbírají do P.chyby. */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { createCanvas, Image: NImage } = require('@napi-rs/canvas');
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') + '/';
const noop = () => {};

/* ---- sběr chyb: console.error / console.warn (varuj) / nezachycené výjimky ---- */
export const P = { chyby: [], faze: '', posluchaci: {}, platna: [], vlozena: new Set(), raf: [], cas: 0 };
const zapis = (druh, a) => {
  const t = a.map(x => (x && x.stack) || String(x)).join(' ');
  P.chyby.push({ faze: P.faze, druh, text: t.slice(0, 1500) });
};
console.warn = (...a) => zapis('varovani', a);
console.error = (...a) => zapis('chyba', a);
process.on('uncaughtException', e => zapis('vyjimka', [e]));
process.on('unhandledRejection', e => zapis('promise', [e]));

/* ---- seedovaná náhoda (stejný průběh při každém spuštění) ---- */
let seed = 20261214;
Math.random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

/* ---- virtuální čas: performance.now / Date.now jdou jen s krokem bota ---- */
const start = Math.floor(Date.now() / 3600000) * 3600000; // celá hodina: blikání podle Date.now() % 400 apod. je v každém běhu stejné
globalThis.performance.now = () => P.cas;
const RDate = Date;
globalThis.Date = class extends RDate {
  constructor(...a) {
    super(...(a.length ? a : [start + P.cas]));
  }
  static now() {
    return start + P.cas;
  }
};
globalThis.requestAnimationFrame = f => (P.raf.push(f), P.raf.length);
globalThis.cancelAnimationFrame = id => {
  if (id > 0 && id <= P.raf.length) P.raf[id - 1] = null;
};

/* ---- DOM ---- */
// posluchač si pamatuje fázi (capture = true / {capture: true}); při rozesílání jdou capture posluchači první
const posluchac = klic => (t, f, o) => {
  const cap = o === true || !!(o && o.capture);
  const l = (P.posluchaci[klic + t] = P.posluchaci[klic + t] || []);
  const p = { f, cap };
  // { once: true } – po prvním zavolání se posluchač odebere
  if (o && o.once)
    p.f = e => {
      const i = l.indexOf(p);
      if (i >= 0) l.splice(i, 1);
      f(e);
    };
  l.push(p);
  l.sort((a, b) => b.cap - a.cap);
};
const styl = () => ({ setProperty: noop, getPropertyValue: () => '', removeProperty: noop });
const tridy = () => {
  const s = new Set();
  return { add: (...a) => a.forEach(x => s.add(x)), remove: (...a) => a.forEach(x => s.delete(x)), toggle: (x, on) => ((on ?? !s.has(x)) ? s.add(x) : s.delete(x)), contains: x => s.has(x), s };
};
function prvek(tag) {
  const o = {
    tagName: String(tag || 'div').toUpperCase(),
    style: styl(),
    classList: tridy(),
    dataset: {},
    children: [],
    childNodes: [],
    hidden: false,
    appendChild(c) {
      this.children.push(c);
      if (c && c.getContext) P.vlozena.add(c); // plátno akčního levelu v rámečku hry (#wrap, telefon)
      return c;
    },
    insertBefore(c) {
      this.children.push(c);
      if (c && c.getContext) P.vlozena.add(c);
      return c;
    },
    append: noop,
    prepend: noop,
    after: noop,
    before: noop,
    remove: noop,
    replaceChildren: noop,
    addEventListener: noop,
    removeEventListener: noop,
    setAttribute: noop,
    getAttribute: () => null,
    removeAttribute: noop,
    querySelector: () => prvek(),
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1422, height: 800, right: 1422, bottom: 800 }),
    play: () => Promise.resolve(),
    pause: noop,
    load: noop,
    focus: noop,
    blur: noop,
    click: noop,
    closest: () => null,
    contains: () => false,
    getContext: () => null
  };
  return new Proxy(o, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'then' || typeof k === 'symbol') return undefined;
      return noop;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    }
  });
}
function platno() {
  const c = createCanvas(300, 150);
  c.style = styl();
  c.classList = tridy();
  c.dataset = {};
  c.addEventListener = posluchac('cv:');
  c.removeEventListener = noop;
  // na výšku má plátno skutečný poměr stran (výška se mění podle režimu), ať jde zkoušet přepočet dotyků
  c.getBoundingClientRect = () => {
    const h = process.argv.includes('--vyska') ? c.height * 1422 / c.width : 800;
    return { left: 0, top: 0, width: 1422, height: h, right: 1422, bottom: h };
  };
  c.setPointerCapture = c.releasePointerCapture = c.focus = c.blur = c.remove = noop;
  c.appendChild = noop;
  c.after = noop;
  P.platna.push(new WeakRef(c)); // slabý odkaz: dočasná plátna (mezipaměti hry) smí uvolnit garbage collector
  if (P.platna.length > 500) P.platna = P.platna.filter(r => r.deref());
  return c;
}
let hlavni = null;
const telo = prvek('body');
// plátna vložená do stránky (vlastní obrazovky jako Erebor) – bot z nich bere snímky
telo.appendChild = c => {
  if (c && c.getContext) P.vlozena.add(c);
  return c;
};
globalThis.window = globalThis;
globalThis.document = {
  createElement: t => (t === 'canvas' ? platno() : prvek(t)),
  createElementNS: t => prvek(t),
  createTextNode: () => prvek('text'),
  getElementById: id => (id === 'c' ? hlavni || (hlavni = platno()) : prvek('div')),
  querySelector: () => prvek(),
  querySelectorAll: () => [],
  documentElement: prvek('html'),
  head: prvek('head'),
  body: telo,
  addEventListener: posluchac('doc:'),
  removeEventListener: noop,
  hasFocus: () => true,
  visibilityState: 'visible',
  hidden: false,
  fullscreenElement: null
};
// --vyska: telefon na výšku (dotyk + portrait) – zkouška rozhraní pro výšku (zaklad/pv.js); rozměry běžného telefonu
const VYSKA = process.argv.includes('--vyska'),
  RASTER = process.argv.includes('--raster');
globalThis.innerWidth = VYSKA ? 390 : 1280;
globalThis.innerHeight = VYSKA ? 844 : 720;
globalThis.devicePixelRatio = VYSKA ? 3 : 1;
globalThis.getComputedStyle = () => ({});
globalThis.matchMedia = q => ({ matches: VYSKA && /coarse|portrait/.test(String(q)) && !/landscape/.test(String(q)), addEventListener: noop, removeEventListener: noop });
globalThis.addEventListener = posluchac('win:');
globalThis.removeEventListener = noop;
globalThis.dispatchEvent = ev => (P.posluchaci['win:' + ev.type] || []).slice().forEach(p => p.f(ev));
globalThis.scrollTo = noop;
globalThis.Event = class {
  constructor(t) {
    this.type = t;
  }
};
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
globalThis.BroadcastChannel = class {
  postMessage() {}
  close() {}
};
globalThis.WebSocket = class {
  send() {}
  close() {}
};
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => [], vibrate: noop, userAgent: 'node-bot', maxTouchPoints: 0, platform: 'node' },
  configurable: true
});
globalThis.screen = { orientation: { lock: () => Promise.reject(new Error('ne')) } };
globalThis.location = { search: '', hash: '', href: 'http://bot/', pathname: '/', protocol: 'http:', reload: noop, replace: noop };
const uloziste = () => {
  const d = {};
  return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => (d[k] = String(v)), removeItem: k => delete d[k], clear: () => Object.keys(d).forEach(k => delete d[k]) };
};
globalThis.localStorage = uloziste();
globalThis.sessionStorage = uloziste();
URL.createObjectURL = () => 'blob:bot';
URL.revokeObjectURL = noop;
// síť: server neodpovídá (žádné skutečné dotazy na Supabase), hra má běžet i tak
globalThis.fetch = () => new Promise(() => {});

/* ---- obrázky ze souborů repozitáře ---- */
// @napi-rs/canvas dekóduje obrázek asynchronně (do té doby se kreslí prázdný) – jako v prohlížeči je obrázek
// hotový (complete, naturalWidth) až po načtení; bot nechá načítání doběhnout přes await (cekej v bot.mjs)
const nacitane = new Set();
P.nacitani = () => Promise.all([...nacitane]);
globalThis.Image = class {
  constructor() {
    this.complete = false;
    this.naturalWidth = this.naturalHeight = this.width = this.height = 0;
    this._posl = { load: [], error: [] };
  }
  set src(v) {
    this._src = v;
    this.complete = false;
    const p = REPO + decodeURIComponent(String(v).split('?')[0]).replace(/^\.\//, '');
    const hotovo = ok => {
      this.complete = true;
      if (ok) {
        this.naturalWidth = this.width = this.n.width;
        this.naturalHeight = this.height = this.n.height;
      }
      const f = ok ? this.onload : this.onerror;
      if (f) f.call(this);
      for (const g of this._posl[ok ? 'load' : 'error']) g.call(this);
    };
    const pr = new Promise(r => {
      try {
        const n = new NImage();
        // data souboru držet: @napi-rs/canvas si je nekopíruje
        this._data = fs.readFileSync(p);
        n.onload = () => r(true);
        n.onerror = () => r(false);
        this.n = n;
        n.src = this._data;
      } catch (e) {
        r(false);
      }
    }).then(ok => {
      nacitane.delete(pr);
      hotovo(ok && this.n.width > 0);
    });
    nacitane.add(pr);
    this._pr = pr;
  }
  get src() {
    return this._src;
  }
  decode() {
    return (this._pr || Promise.resolve()).then(() => {
      if (!this.naturalWidth) throw new Error('obrázek se nenačetl: ' + this._src);
    });
  }
  addEventListener(t, f) {
    if (this._posl[t]) this._posl[t].push(f);
  }
  removeEventListener(t, f) {
    if (this._posl[t]) this._posl[t] = this._posl[t].filter(g => g !== f);
  }
};
const CTX = Object.getPrototypeOf(createCanvas(1, 1).getContext('2d'));
const kresli = CTX.drawImage,
  KANVAS = createCanvas(1, 1).constructor;
CTX.drawImage = function (im, ...a) {
  if (im && im.n) im = im.n;
  if (!im || !im.width || !im.height) return;
  // plátno na plátno: drawImage v @napi-rs/canvas pokaždé uniká kopii zdroje (stovky kB) → drawCanvas
  if (im instanceof KANVAS && this.drawCanvas) return this.drawCanvas(im, ...a);
  return kresli.call(this, im, ...a);
};
const vzor = CTX.createPattern;
CTX.createPattern = function (im, r) {
  if (im && im.n) im = im.n;
  return vzor.call(this, im, r);
};

/* ---- zvuk: Web Audio i <audio> bez výstupu ---- */
const param = () => ({ value: 1, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, setTargetAtTime: noop, cancelScheduledValues: noop });
const uzel = () => ({ connect: noop, disconnect: noop, start: noop, stop: noop, gain: param(), frequency: param(), detune: param(), Q: param(), playbackRate: param(), pan: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(), buffer: null, loop: false, onended: null });
globalThis.AudioContext = globalThis.webkitAudioContext = class {
  constructor() {
    this.state = 'running';
    this.sampleRate = 8000;
    this.destination = uzel();
  }
  get currentTime() {
    return P.cas / 1000;
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
  createBuffer(c, n) {
    return { duration: n / 8000, numberOfChannels: c, getChannelData: () => new Float32Array(n) };
  }
  decodeAudioData() {
    return new Promise(() => {});
  }
  createOscillator() {
    return uzel();
  }
  createBufferSource() {
    return uzel();
  }
  createGain() {
    return uzel();
  }
  createBiquadFilter() {
    return uzel();
  }
  createDynamicsCompressor() {
    return uzel();
  }
  createStereoPanner() {
    return uzel();
  }
  createConvolver() {
    return uzel();
  }
  createWaveShaper() {
    return uzel();
  }
  createDelay() {
    return uzel();
  }
};
globalThis.Audio = class {
  constructor() {
    this.volume = 1;
    this.paused = true;
    this.currentTime = 0;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {}
  addEventListener() {}
  removeEventListener() {}
};

/* ---- ovládání bota ---- */
export function hlavniPlatno() {
  return hlavni;
}
// jeden snímek: posune čas o 1/60 s a zavolá všechny čekající requestAnimationFrame
export function snimek() {
  P.cas += 1000 / 60;
  const f = P.raf;
  P.raf = [];
  const t0 = process.hrtime.bigint();
  for (const g of f) {
    if (!g) continue;
    try {
      g(P.cas);
    } catch (e) {
      zapis('smycka', [e]);
      if (!P.raf.includes(g)) P.raf.push(g); // smyčka hry nesmí po chybě zmizet (v prohlížeči by také běžela dál)
    }
  }
  // --raster: plátno @napi-rs/canvas kreslí odloženě (příkazy jen zaznamená) – přečtení pixelu vynutí skutečné
  // vykreslení, takže čas snímku zahrne i vyplňování pixelů (jinak jen JavaScript a záznam příkazů)
  if (RASTER && f.length && P.ft)
    for (const c of [hlavni, ...P.vlozena])
      if (c && c.style && c.style.display !== 'none' && c.width > 1) c.getContext('2d').getImageData(0, 0, 1, 1);
  if (f.length && P.ft) P.ft.push(Number(process.hrtime.bigint() - t0) / 1e6); // čas snímku (ms)
}
// rozeslání události jako v prohlížeči: capture posluchači okna → dokumentu → cíle → bublání zpět;
// stopImmediatePropagation / stopPropagation rozesílání zastaví
function rozesli(e, cile) {
  let stop = false;
  e.stopPropagation = e.stopImmediatePropagation = () => (stop = true);
  const faze = [];
  for (const k of cile) for (const p of P.posluchaci[k + e.type] || []) if (p.cap) faze.push(p);
  for (const k of [...cile].reverse()) for (const p of P.posluchaci[k + e.type] || []) if (!p.cap) faze.push(p);
  for (const p of faze) {
    p.f(e);
    if (stop) return;
  }
}
const udalost = (typ, o) => ({ type: typ, preventDefault: noop, repeat: false, target: {}, ...o });
export function klavesa(code, typ = 'keydown') {
  rozesli(udalost(typ, { code, key: code.replace(/^Key/, '').toLowerCase() }), ['win:', 'doc:']);
}
// jedna událost myši (pointerdown / pointermove / pointerup) na plátna
export function mys(typ, x, y) {
  const z = { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: 'mouse', isPrimary: true, target: hlavni };
  rozesli(udalost(typ, z), ['win:', 'doc:', 'cv:']);
}
// klepnutí prstem (pointerType 'touch') – jako klik, ale cestou dotyku
export function dotyk(x, y) {
  const z = { clientX: x, clientY: y, pointerId: 7, button: 0, pointerType: 'touch', isPrimary: true, target: hlavni };
  for (const t of ['pointerdown', 'pointerup', 'click']) rozesli(udalost(t, z), ['win:', 'doc:', 'cv:']);
}
export function klik(x, y) {
  const z = { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: 'mouse', isPrimary: true, target: hlavni };
  for (const t of ['pointerdown', 'pointerup', 'click']) rozesli(udalost(t, z), ['win:', 'doc:', 'cv:']);
}
