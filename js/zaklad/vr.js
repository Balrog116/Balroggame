/* VR režim (zkouška) pro brýle na telefon (např. Shinecon SC-G04E): celá hra zůstává stejná, jen se její obraz
   promítne na velkou zakřivenou „obrazovku“ před očima – dvakrát vedle sebe (každé oko půlka displeje), s úpravou
   pro čočky a s otáčením pohledu podle gyroskopu telefonu. Hraje se ovladačem (ten už hra podporuje).
   Zapíná se v Nastavení → VR brýle (klepnutím, kvůli povolení gyroskopu na iPhonu), pak se telefon vloží do brýlí.
   Ovladač ve VR: pravá páčka nahoru/dolů = velikost obrazovky, vlevo/vpravo = zakřivení čoček (zkreslení),
   L3 (stisk levé páčky) = vycentrovat pohled, R3 nebo podržet Select/Start 1,5 s = konec VR.
   Obraz bere ze hlavního plátna hry (nebo z plátna akčního levelu); nic z herní logiky se nemění. */
import { cv } from './platno.js';
import { S } from './stav.js';
import { varuj } from './util.js';
import { drzDisplej } from './telefon.js';
import { SET } from './nastaveni.js';

const VR = { on: false, k1: 0.28, k2: 0.1, theta: 1.9, ipd: 0.1, df: 3, db: 7, sep: 0, yaw0: 0, pitch0: 0, sa: 0, sb: 90, sg: 0, orient: 90, a: 0, b: 90, g: 0, dev: false, t0: 0, drzT: 0 };
try {
  Object.assign(VR, JSON.parse(localStorage.getItem('balrog_vr') || '{}'), { on: false });
} catch (e) {
  varuj('zaklad/vr', e);
}
const uloz = () => {
  try {
    localStorage.setItem('balrog_vr', JSON.stringify({ k1: VR.k1, k2: VR.k2, theta: VR.theta, sep: VR.sep, ipd: VR.ipd }));
  } catch (e) {
    varuj('zaklad/vr', e);
  }
};
export const vrZapnuto = () => VR.on;

/* ---- matice 3×3 (po řádcích) ---- */
const mul = (A, B) => {
  const R = new Array(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return R;
};
const Rx = t => [1, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t)];
const Ry = t => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];
const Rz = t => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1];
const RAD = Math.PI / 180;
// natočení hlavy (kamera → svět) z úhlů gyroskopu: stejný postup jako three.js DeviceOrientationControls
function hlava() {
  const o = (VR.orient || 0) * RAD;
  let M = mul(Ry(VR.sa * RAD), Rx(VR.sb * RAD));
  M = mul(M, Rz(-VR.sg * RAD));
  M = mul(M, Rx(-Math.PI / 2));
  M = mul(M, Rz(-o));
  return M;
}
const smerVpred = M => [-M[2], -M[5], -M[8]];
function vycentruj() {
  VR.sa = VR.a;
  VR.sb = VR.b;
  VR.sg = VR.g;
  const f = smerVpred(hlava());
  VR.yaw0 = Math.atan2(f[0], -f[2]);
  VR.pitch0 = Math.asin(Math.max(-1, Math.min(1, f[1]))); // i při předklonu / záklonu hlavy se tento směr stane středem
}
export const vrPrekresli = () => VR.on && okno();
export const vrCentruj = () => VR.on && vycentruj();
const matice = () => (SET.vrh === 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : mul(Rx(-VR.pitch0), mul(Ry(VR.yaw0), hlava())));
export const vrMatice = matice; // pro zkoušky
const uhel = (c, k, dt) => c + (((k - c + 540) % 360) - 180) * (1 - Math.exp(-dt * 28)); // vyhlazení šumu gyroskopu (kratší cestou přes 360°)

/* ---- WebGL ---- */
let gl, prog, tex, texBg, texHud, ov, loc, raf, bgcv, hudcv, hudSnap, g2 = false, aniso = null;
let lastZ = null, bgT = 0, bgNove = false, hudT = 0, hudNove = false;
function nastavTex() {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, g2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
}
// nahraje zdroj do textury na dané jednotce (ve WebGL2 s mipmapami – obraz zmenšený na displeji zůstane ostrý)
function nahraj(jednotka, t, zdroj) {
  gl.activeTexture(gl.TEXTURE0 + jednotka);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, zdroj);
  if (g2) gl.generateMipmap(gl.TEXTURE_2D);
}
/* Ukazatele (Moria): hra je nakreslí do pruhu nahoře, pruh se uloží zvlášť a vrátí se pod ním původní obraz.
   Ve VR se zobrazí zvětšené nad mapou. */
export function vrHud(kresli) {
  const w = cv.width,
    h = Math.ceil((160 * w) / 1422),
    m = cv.getContext('2d');
  if (!hudcv) {
    hudcv = document.createElement('canvas');
    hudSnap = document.createElement('canvas');
  }
  if (hudcv.width !== w || hudcv.height !== h) hudcv.width = hudSnap.width = w, hudcv.height = hudSnap.height = h;
  const hs = hudSnap.getContext('2d'),
    hc = hudcv.getContext('2d');
  hs.clearRect(0, 0, w, h);
  hs.drawImage(cv, 0, 0, w, h, 0, 0, w, h);
  m.save();
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, w, h);
  m.restore();
  kresli();
  hc.clearRect(0, 0, w, h);
  hc.drawImage(cv, 0, 0, w, h, 0, 0, w, h);
  m.save();
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, w, h);
  m.globalCompositeOperation = 'source-over';
  m.drawImage(hudSnap, 0, 0);
  m.restore();
  hudT = performance.now();
  hudNove = true;
}
/* Hloubka: hra po vykreslení pozadí zavolá vrBg() – pozadí se uloží zvlášť a plátno se vyčistí, takže popředí
   (postavy, podlaha, efekty, ukazatele) je průhledné. Každá vrstva leží na jiném válci (popředí blíž, pozadí dál),
   a protože každé oko vidí z jiného místa, vzniká skutečná hloubka. */
export function vrBg() {
  if (!VR.on) return;
  if (!bgcv) bgcv = document.createElement('canvas');
  if (bgcv.width !== cv.width || bgcv.height !== cv.height) {
    bgcv.width = cv.width;
    bgcv.height = cv.height;
  }
  const c = bgcv.getContext('2d'),
    m = cv.getContext('2d');
  c.clearRect(0, 0, bgcv.width, bgcv.height);
  c.drawImage(cv, 0, 0);
  m.save();
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, cv.width, cv.height);
  m.restore();
  bgT = performance.now();
  bgNove = true;
}
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D uTex,uBg,uHud;uniform vec2 uRes;uniform mat3 uR;uniform float uK1,uK2,uTheta,uSep,uAsp,uIpd,uHasBg,uDf,uDb,uHasHud,uAspH;
vec4 vrstva(sampler2D t,vec3 o,vec3 d,float D,float asp,float yc){
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-D*D;
  float q=b*b-a*c;
  if(q<0.)return vec4(0.);
  float tt=(-b+sqrt(q))/a;
  vec3 h=o+tt*d;
  float fi=atan(h.x,-h.z);
  float u=.5+fi/uTheta;
  float v=.5-(h.y-yc)/(D*uTheta/asp);
  if(tt<0.||u<=0.||u>=1.||v<=0.||v>=1.)return vec4(0.);
  return texture2D(t,vec2(u,v),-.8);
}
void main(){
  float hw=uRes.x*.5;
  bool lev=gl_FragCoord.x<hw;
  float cx=lev?hw*.5+uSep*hw:hw*1.5-uSep*hw;
  vec2 p=vec2((gl_FragCoord.x-cx)/(hw*.5),(gl_FragCoord.y-uRes.y*.5)/(hw*.5));
  float r2=dot(p,p);
  vec2 t=p*(1.+uK1*r2+uK2*r2*r2);
  vec3 d=uR*normalize(vec3(t.x,t.y,-1.));
  vec3 o=uR*vec3(lev?-uIpd:uIpd,0.,0.);
  vec4 f=vrstva(uTex,o,d,uDf,uAsp,0.);
  vec3 c=f.rgb;
  if(uHasBg>.5)c+=vrstva(uBg,o,d,uDb,uAsp,0.).rgb*(1.-f.a);
  if(uHasHud>.5){
    float hm=uDf*uTheta/uAsp,hh=uDf*uTheta/uAspH;
    vec4 h=vrstva(uHud,o,d,uDf,uAspH,(hm+hh)*.5);
    c=h.rgb+c*(1.-h.a);
  }
  c*=1.-smoothstep(1.55,2.1,r2);
  gl_FragColor=vec4(c,1.);
}`;
function shader(t, z) {
  const s = gl.createShader(t);
  gl.shaderSource(s, z);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
let vidcv = null;
function zdroj() {
  const v = document.getElementById('vid');
  if (S.vDone && v && v.readyState >= 2 && v.videoWidth) {
    // úvodní videa a ukázky (HTML prvek nad plátnem): snímek se každé kolo překreslí do plátna, to se pak promítne jako textura
    if (!vidcv) vidcv = document.createElement('canvas');
    const k = Math.min(1, 1280 / v.videoWidth);
    vidcv.width = Math.round(v.videoWidth * k);
    vidcv.height = Math.round(v.videoHeight * k);
    vidcv.getContext('2d').drawImage(v, 0, 0, vidcv.width, vidcv.height);
    return vidcv;
  }
  if (S.ereborOpen) {
    let best = null;
    for (const c of document.querySelectorAll('canvas')) {
      if (c === ov || c === cv || c.style.display === 'none' || !c.width) continue;
      if (!best || c.width * c.height > best.width * best.height) best = c;
    }
    if (best) return best;
  }
  return cv;
}
function velikost() {
  const d = Math.min(devicePixelRatio || 1, SET.vrq === 0 ? 1.25 : 2); // VR kvalita: nízká = menší rozlišení výstupu (rychlejší)
  ov.width = Math.round(innerWidth * d);
  ov.height = Math.round(innerHeight * d);
  gl.viewport(0, 0, ov.width, ov.height);
}
function okno() {
  if (!VR.on) return;
  velikost();
  VR.orient = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 90;
}
function senzor(e) {
  if (e.alpha == null) return;
  VR.a = e.alpha;
  VR.b = e.beta;
  VR.g = e.gamma;
  VR.dev = true;
}
const prev = {};
function ovladac(dt) {
  const L = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const x of L)
    if (x && x.connected) {
      gp = x;
      break;
    }
  if (!gp) return;
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed),
    hr = i => {
      const v = gp.axes[i] || 0;
      return Math.abs(v) > 0.4 ? v : 0;
    };
  const ay = hr(3),
    ax = hr(2);
  if (ay) VR.theta = Math.max(1.1, Math.min(3.0, VR.theta + ay * dt * 0.8)); // nahoru = menší úhel = větší obraz
  if (ax) VR.k1 = Math.max(0, Math.min(0.8, VR.k1 + ax * dt * 0.25));
  if (ay || ax) VR.zmena = performance.now();
  else if (VR.zmena && performance.now() - VR.zmena > 600) {
    VR.zmena = 0;
    uloz();
  }
  if (b(10) && !prev[10]) vycentruj();
  if (b(11) && !prev[11]) vrVypni();
  prev[10] = b(10);
  prev[11] = b(11);
  // podržení Select / Start = konec VR
  if (b(8) || b(9)) {
    VR.drzT += dt;
    if (VR.drzT > 1.5) vrVypni();
  } else VR.drzT = 0;
}
function smycka(now) {
  if (!VR.on) return;
  raf = requestAnimationFrame(smycka);
  const dt = Math.min(0.1, (now - (VR.posl || now)) / 1000);
  VR.posl = now;
  ovladac(dt);
  if (SET.vrh !== 0) {
    VR.sa = uhel(VR.sa, VR.a, dt);
    VR.sb = uhel(VR.sb, VR.b, dt);
    VR.sg = uhel(VR.sg, VR.g, dt);
  }
  // po vložení telefonu do brýlí (5 s od zapnutí) se pohled vycentruje sám
  if (VR.t0 && now - VR.t0 > 5000) {
    VR.t0 = 0;
    vycentruj();
  }
  const z = zdroj();
  if (!z.width || !z.height) return;
  const sirka = z.videoWidth || z.width,
    vyska = z.videoHeight || z.height;
  try {
    const maBg = bgT && now - bgT < 150 && z === cv;
    if (!maBg || bgNove || z !== lastZ) nahraj(0, tex, z); // hra kreslí méně snímků než VR → stejný snímek se nenahrává znovu
    lastZ = z;
    if (bgNove) {
      nahraj(1, texBg, bgcv);
      bgNove = false;
    }
    if (hudNove) {
      nahraj(2, texHud, hudcv);
      hudNove = false;
    }
    gl.activeTexture(gl.TEXTURE0);
  } catch (e) {
    return;
  }
  const M = matice(),
    c = [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]; // po sloupcích
  gl.uniform2f(loc.uRes, ov.width, ov.height);
  gl.uniformMatrix3fv(loc.uR, false, c);
  gl.uniform1f(loc.uK1, VR.k1);
  gl.uniform1f(loc.uK2, VR.k2);
  gl.uniform1f(loc.uTheta, VR.theta);
  gl.uniform1f(loc.uSep, VR.sep);
  gl.uniform1f(loc.uAsp, sirka / vyska);
  gl.uniform1f(loc.uAspH, hudcv ? hudcv.width / hudcv.height : 1);
  gl.uniform1f(loc.uHasHud, hudT && now - hudT < 150 && z === cv ? 1 : 0);
  gl.uniform1i(loc.uHud, 2);
  gl.uniform1f(loc.uIpd, VR.ipd);
  gl.uniform1f(loc.uDf, VR.df);
  gl.uniform1f(loc.uDb, VR.db);
  gl.uniform1f(loc.uHasBg, bgT && now - bgT < 150 && z === cv ? 1 : 0);
  gl.uniform1i(loc.uTex, 0);
  gl.uniform1i(loc.uBg, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/* zapnutí: voláno přímo z klepnutí (iPhone povolí gyroskop jen na pokyn uživatele) */
export function vrZapni() {
  if (VR.on) return;
  const DO = window.DeviceOrientationEvent;
  if (!DO || typeof DO.requestPermission !== 'function') return start();
  // iPhone povolí gyroskop jen z klepnutí (click/touchend), ne z pointerdown, kterým se ovládá menu → počká na dokončení klepnutí
  let hotovo = false;
  const jdi = async () => {
    if (hotovo) return;
    hotovo = true;
    removeEventListener('click', jdi, true);
    removeEventListener('touchend', jdi, true);
    try {
      await DO.requestPermission();
    } catch (e) {
      varuj('zaklad/vr', e);
    }
    start(); // i bez povolení se VR spustí (jen se neotáčí pohled)
  };
  addEventListener('click', jdi, true);
  addEventListener('touchend', jdi, true);
  setTimeout(jdi, 1500);
}
async function start() {
  if (VR.on) return false;
  try {
    ov = document.createElement('canvas');
    ov.id = 'vr';
    ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2000;background:#000;touch-action:none';
    document.body.appendChild(ov);
    gl = ov.getContext('webgl2', { alpha: false, antialias: false });
    g2 = !!gl;
    if (!gl) gl = ov.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL není k dispozici');
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of ['uRes', 'uR', 'uK1', 'uK2', 'uTheta', 'uSep', 'uAsp', 'uIpd', 'uHasBg', 'uDf', 'uDb', 'uBg', 'uTex', 'uHud', 'uHasHud', 'uAspH']) loc[n] = gl.getUniformLocation(prog, n);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    [texBg, texHud, tex] = [1, 2, 0].map(j => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + j);
      gl.bindTexture(gl.TEXTURE_2D, t);
      nastavTex();
      return t;
    });
    gl.activeTexture(gl.TEXTURE0);
  } catch (e) {
    varuj('zaklad/vr', e);
    if (ov) ov.remove();
    ov = null;
    S.menuMsg = 'VR: nepodařilo se spustit';
    S.menuMsgT = performance.now();
    return false;
  }
  VR.on = true;
  VR.dev = false;
  VR.posl = 0;
  VR.t0 = performance.now();
  VR.drzT = 0;
  VR.sa = VR.a;
  VR.sb = VR.b;
  VR.sg = VR.g;
  VR.orient = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 90;
  velikost();
  window.addEventListener('deviceorientation', senzor);
  window.addEventListener('resize', okno);
  window.addEventListener('orientationchange', okno);
  document.body.classList.add('vr');
  drzDisplej(true);
  S.setOpen = false;
  raf = requestAnimationFrame(smycka);
  return true;
}
export function vrVypni() {
  if (!VR.on) return;
  VR.on = false;
  cancelAnimationFrame(raf);
  window.removeEventListener('deviceorientation', senzor);
  window.removeEventListener('resize', okno);
  window.removeEventListener('orientationchange', okno);
  document.body.classList.remove('vr');
  uloz();
  if (ov) ov.remove();
  ov = gl = tex = texBg = texHud = null;
}
