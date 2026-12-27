/* VR brýle. Dva druhy:
   'telefon' = telefon v brýlích s čočkami: obraz se rozdělí na dvě půlky a rozhlíží se otáčením hlavy (gyroskop); hraje se ovladačem,
   'xr' = opravdové brýle (Quest, PC VR) přes WebXR i s jejich ovladači.
   Kamera stojí za Balrogem ve stálé výšce a nikdy se sama nehýbe do stran ani netřese (dělá to nevolno); pravá páčka otáčí po 30°.
   Rozhraní visí před hráčem na průhledné tabuli (obtisk.js); v oknech jde vybírat i pohledem. Kreslí hra.js (oci() = co má které oko vidět). */
import { SET } from './nastaveni.js';
import { novyObtisk } from './obtisk.js';
import { horniOkno, pouzivaOvladac, vrOvladac, vyberPrvek } from './ovladac.js';
import { DOTYK, S, varuj } from './stav.js';

export const VR_VYSKA = 0.3; // rad, jak vysoko za Balrogem kamera stojí
const OCI = 0.1, // m mezi očima u telefonu (hráč je obr, hloubka je tak líp vidět)
  ZORNE = 0.86, // tangens půlky zorného pole do strany (telefon)
  TABULE = { dal: 6, sirka: 8.8, dolu: 0.5 }, // m
  BLIZKO = 0.3,
  DALEKO = 900;
let druhBryli = null, // co tohle zařízení umí
  session = null,
  prostor = null,
  snimekXR = null,
  hlava = [1, 0, 0, 0, 1, 0, 0, 0, 1], // matice otočení hlavy, sloupce doprava, nahoru, dozadu
  nula = 0, // kam hráč koukal při zapnutí = dopředu
  gyro = false,
  obtisk = null,
  gl = null,
  kresleni = null,
  pohledMinule = [0, 0],
  konecXR = () => {},
  zamek = null;

const jeHeadset = /OculusBrowser|Quest|Pico|Wolvic|\bVR\b/i.test(navigator.userAgent);
export async function zjistiVR() {
  try {
    if ((jeHeadset || !DOTYK) && navigator.xr && (await navigator.xr.isSessionSupported('immersive-vr'))) return (druhBryli = 'xr');
  } catch (e) {
    varuj('vr', e);
  }
  return (druhBryli = DOTYK ? 'telefon' : null);
}
// zapne nebo vypne; volat z kliknutí (prohlížeč to jinak nedovolí). Vrací '' nebo hlášku, proč to nejde
export async function prepniVR(k, smyckaXR) {
  if (S.vr) return vypniVR(), '';
  if (!druhBryli) return 'Nenašel jsem VR brýle. Zapni je a připoj k počítači, nebo hru otevři v prohlížeči brýlí či v telefonu.';
  gl = k.gl;
  try {
    if (druhBryli === 'xr') await zapniXR(smyckaXR);
    else await zapniTelefon();
  } catch (e) {
    varuj('vr', e);
    return 'VR brýle se nepodařilo zapnout.';
  }
  obtisk = obtisk || novyObtisk(document.getElementById('hra'));
  obtisk.zmena();
  document.body.classList.add('vr');
  document.body.classList.toggle('vr-telefon', S.vr === 'telefon');
  navigator.wakeLock && navigator.wakeLock.request('screen').then(z => (zamek = z), () => {});
  return '';
}
export function vypniVR() {
  if (!S.vr) return;
  if (session) return session.end();
  uklid();
}
function uklid() {
  S.vr = '';
  S.hlava = 0;
  session = snimekXR = null;
  vrOvladac(null);
  removeEventListener('deviceorientation', naklon);
  document.body.classList.remove('vr', 'vr-telefon');
  if (zamek) zamek.release().catch(() => {});
  zamek = null;
  if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
}

/* ---- telefon ---- */
async function zapniTelefon() {
  const D = window.DeviceOrientationEvent;
  // iPhone se ptá na povolení senzorů; musí to být první věc po kliknutí
  if (D && D.requestPermission) await D.requestPermission().catch(() => 0);
  const e = document.documentElement;
  if (!document.fullscreenElement && e.requestFullscreen) await e.requestFullscreen().catch(() => 0);
  if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => 0);
  gyro = false;
  addEventListener('deviceorientation', naklon);
  S.vr = 'telefon';
}
// úhly telefonu → otočení hlavy (telefon na šířku před očima)
function naklon(e) {
  if (e.beta === null) return;
  const r = Math.PI / 180,
    [a, b, c] = [e.alpha * r, e.beta * r, e.gamma * r],
    o = ((screen.orientation ? screen.orientation.angle : window.orientation) || 0) * r,
    [ca, sa, cb, sb, cc, sc, co, so] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c), Math.cos(o), Math.sin(o)];
  // osy telefonu ve světě (x východ, y sever, z nahoru): R = Rz(alpha)·Rx(beta)·Ry(gamma)
  const X = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, -cb * sc],
    Y = [-sa * cb, ca * cb, sb],
    Z = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, cb * cc],
    svet = v => [v[0], v[2], -v[1]]; // do os hry: y nahoru
  // displej je proti telefonu pootočený o úhel obrazovky
  const x = svet(X.map((v, i) => v * co + Y[i] * -so)),
    y = svet(X.map((v, i) => v * so + Y[i] * co)),
    z = svet(Z);
  hlava = [...x, ...y, ...z];
  if (!gyro) {
    gyro = true;
    srovnejPohled();
  }
}
const uhelHlavy = () => Math.atan2(hlava[6], hlava[8]);
// kam hráč právě kouká, to je dopředu
export function srovnejPohled() {
  nula = uhelHlavy();
}

/* ---- brýle přes WebXR ---- */
async function zapniXR(smyckaXR) {
  const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
  await gl.makeXRCompatible();
  s.updateRenderState({ baseLayer: new XRWebGLLayer(s, gl, { framebufferScaleFactor: SET.kvalita === 2 ? 1 : 0.8 }), depthNear: BLIZKO, depthFar: DALEKO });
  prostor = await s.requestReferenceSpace('local');
  session = s;
  S.vr = 'xr';
  gyro = false;
  konecXR = smyckaXR.konec;
  s.addEventListener('end', () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    uklid();
    konecXR();
  });
  const naSnimek = (cas, f) => {
    if (!session) return;
    session.requestAnimationFrame(naSnimek);
    const p = f.getViewerPose(prostor);
    if (!p) return;
    snimekXR = p;
    const m = p.transform.matrix;
    hlava = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
    if (!gyro) {
      gyro = true;
      srovnejPohled();
    }
    vrOvladac(ovladaceXR());
    gl.bindFramebuffer(gl.FRAMEBUFFER, session.renderState.baseLayer.framebuffer);
    smyckaXR.snimek(cas);
  };
  s.requestAnimationFrame(naSnimek);
}
// ovladače brýlí převedené na tlačítka obyčejného ovladače (pořadí v ovladac.js)
function ovladaceXR() {
  const tl = Array(17).fill(false),
    osy = [0, 0, 0, 0];
  let je = false;
  for (const z of session.inputSources) {
    const p = z.gamepad;
    if (!p) continue;
    je = true;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed),
      x = p.axes[2] ?? p.axes[0] ?? 0,
      y = p.axes[3] ?? p.axes[1] ?? 0;
    if (z.handedness === 'left') {
      [tl[7], tl[4], tl[9], tl[5], tl[6]] = [b(0), b(1), b(3), b(4), b(5)];
      osy[0] = x;
      osy[1] = y;
    } else {
      [tl[2], tl[3], tl[8], tl[0], tl[1]] = [b(0), b(1), b(3), b(4), b(5)];
      osy[2] = x;
      if (Math.abs(y) > 0.75 && Math.abs(x) < 0.5) tl[y < 0 ? 12 : 14] = true;
      if (S.menu || S.okno || S.pauza) tl[0] = tl[0] || b(0); // v oknech potvrdí i spoušť
    }
  }
  return je ? { tl, osy } : null;
}

/* ---- kreslení ---- */
/* Kamera obou očí. stoj = kde stojí kamera, uhel = kam se dívá základ (kamUhel). Vrací [{ x, y, w, h, PV, oko, vpred, prava, nahoru, pul }]. */
export function oci(stoj, uhel, w, h) {
  const s = Math.sin(uhel),
    c = Math.cos(uhel),
    sn = Math.sin(nula),
    cn = Math.cos(nula),
    // srovnání (−nula) a pak otočení základu: osy základu jsou doprava (−c,0,s), nahoru, dozadu (−s,0,−c)
    doSveta = (x, y, z) => {
      const a = x * cn - z * sn,
        b = x * sn + z * cn;
      return [-c * a - s * b, y, s * a - c * b];
    },
    R = [0, 3, 6].map(i => doSveta(hlava[i], hlava[i + 1], hlava[i + 2]));
  S.hlava = Math.atan2(-R[2][0], -R[2][2]) - uhel;
  const oko = (posun, P, x, y, sw, sh) => {
    const o = [0, 1, 2].map(i => stoj[i] + posun[i]),
      V = [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, 0, 0, 0, 1];
    for (let i = 0; i < 3; i++) V[12 + i] = -(R[i][0] * o[0] + R[i][1] * o[1] + R[i][2] * o[2]);
    const PV = new Float32Array(16);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) PV[b * 4 + a] = P[a] * V[b * 4] + P[4 + a] * V[b * 4 + 1] + P[8 + a] * V[b * 4 + 2] + P[12 + a] * V[b * 4 + 3];
    return { x, y, w: sw, h: sh, PV, oko: o, vpred: R[2].map(q => -q), prava: R[0], nahoru: R[1], pul: [1 / P[0], 1 / P[5], P[8] / P[0], P[9] / P[5]] };
  };
  if (session) {
    const L = session.renderState.baseLayer;
    return snimekXR.views.map(v => {
      const q = v.transform.position,
        u = L.getViewport(v);
      return oko(doSveta(q.x, q.y - snimekXR.transform.position.y, q.z), v.projectionMatrix, u.x, u.y, u.width, u.height);
    });
  }
  const pul = w >> 1,
    ty = (ZORNE * h) / pul,
    posun = SET.vrPosun / 100;
  return [-1, 1].map((k, i) => {
    const P = [1 / ZORNE, 0, 0, 0, 0, 1 / ty, 0, 0, posun * k, 0, -(DALEKO + BLIZKO) / (DALEKO - BLIZKO), -1, 0, 0, (-2 * DALEKO * BLIZKO) / (DALEKO - BLIZKO), 0];
    return oko(
      R[0].map(q => (q * k * OCI) / 2),
      P,
      i * pul,
      0,
      pul,
      h
    );
  });
}
// tabule: { S střed, r doprava, n nahoru } a kamera, která by přes ni viděla celý obraz (pro čísla zásahů a popisky ve světě)
export function tabule(stoj, uhel, sirka, vyska) {
  const s = Math.sin(uhel),
    c = Math.cos(uhel),
    { dal, sirka: w, dolu } = TABULE,
    h = Math.min(5.4, (w * vyska) / sirka),
    r = [-c, 0, s],
    sw = (h * sirka) / vyska;
  return { stred: [stoj[0] + s * dal, stoj[1] - dolu, stoj[2] + c * dal], r, w: sw, h, stoj, vpred: [s, 0, c] };
}
// bod ve světě → bod na stránce, kudy by se na něj hráč díval skrz tabuli
export function naTabuli(t, x, y, z, sirka, vyska) {
  const d = [x - t.stoj[0], y - t.stoj[1], z - t.stoj[2]],
    dopredu = Math.max(0.1, d[0] * t.vpred[0] + d[2] * t.vpred[2]),
    m = TABULE.dal / dopredu;
  return [((d[0] * t.r[0] + d[2] * t.r[2]) * m / t.w + 0.5) * sirka, (0.5 - (d[1] * m + TABULE.dolu) / t.h) * vyska];
}
const V = `#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uPV; uniform vec3 uS,uR,uN; out vec2 vT;
void main(){ vT=vec2(aP.x*.5+.5,.5-aP.y*.5); gl_Position=uPV*vec4(uS+uR*aP.x+uN*aP.y,1.); }`,
  F = `#version 300 es
precision mediump float; in vec2 vT; out vec4 ven; uniform sampler2D uT; uniform float uBod;
void main(){ if(uBod>.5){ float r=length(vT-.5)*2.; ven=vec4(1.,.8,.4,1.)*smoothstep(1.,.7,r)*smoothstep(.35,.55,r); return; } ven=texture(uT,vT); }`;
function pripravKresleni() {
  const p = gl.createProgram();
  for (const [t, z] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) {
    const s = gl.createShader(t);
    gl.shaderSource(s, z);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textura = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    return t;
  };
  gl.activeTexture(gl.TEXTURE0);
  return { p, va, u: Object.fromEntries(['uPV', 'uS', 'uR', 'uN', 'uT', 'uBod'].map(j => [j, gl.getUniformLocation(p, j)])), ui: textura(), cisla: textura(), maUi: false };
}
// nahraje tabuli (jednou za snímek, před kreslením očí); cisla = plátno s čísly zásahů nebo null
export function pripravTabuli(cas, t, cisla, sirka, vyska) {
  kresleni = kresleni || pripravKresleni();
  const nahraj = (tex, c) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  };
  if (obtisk.krok(cas, sirka, vyska)) {
    nahraj(kresleni.ui, obtisk.cv);
    kresleni.maUi = true;
  }
  if ((kresleni.jsouCisla = !!cisla && cisla.width > 0)) nahraj(kresleni.cisla, cisla);
  // výběr pohledem: na co se hráč dívá, to se v okně označí
  const o = horniOkno();
  kresleni.bod = null;
  if (!o || !gyro) return;
  const v = [hlava[6], hlava[7], hlava[8]],
    a = Math.atan2(v[0], v[2]) - nula,
    vod = Math.hypot(v[0], v[2]),
    m = TABULE.dal / Math.max(0.1, vod * Math.cos(a)),
    x = -vod * Math.sin(a) * m,
    y = -v[1] * m + TABULE.dolu;
  kresleni.bod = [x, y];
  const bx = (x / t.w + 0.5) * sirka,
    by = (0.5 - y / t.h) * vyska;
  if (Math.hypot(bx - pohledMinule[0], by - pohledMinule[1]) < sirka * 0.025) return;
  pohledMinule = [bx, by];
  const e = bx > 0 && by > 0 && bx < sirka && by < vyska && document.elementFromPoint(bx, by),
    b = e && e.closest && e.closest('button:not(:disabled),input,select,.m2-radek');
  if (!b || !o.contains(b)) return;
  pouzivaOvladac(true);
  vyberPrvek(b.matches('.m2-radek') ? b.querySelector('input,select') : b, true);
}
export function kresliTabuli(oko, t) {
  const q = kresleni;
  gl.useProgram(q.p);
  gl.bindVertexArray(q.va);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(q.u.uT, 0);
  gl.uniform1f(q.u.uBod, 0);
  gl.uniformMatrix4fv(q.u.uPV, false, oko.PV);
  gl.uniform3fv(q.u.uS, t.stred);
  gl.uniform3fv(q.u.uR, t.r.map(x => (x * t.w) / 2));
  gl.uniform3f(q.u.uN, 0, t.h / 2, 0);
  for (const [je, tex] of [[q.jsouCisla, q.cisla], [q.maUi, q.ui]]) {
    if (!je) continue;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  if (q.bod) {
    const [x, y] = q.bod;
    gl.uniform1f(q.u.uBod, 1);
    gl.uniform3f(q.u.uS, t.stred[0] + t.r[0] * x, t.stred[1] + y, t.stred[2] + t.r[2] * x);
    gl.uniform3fv(q.u.uR, t.r.map(a => a * 0.09));
    gl.uniform3f(q.u.uN, 0, 0.09, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.enable(gl.DEPTH_TEST);
}
