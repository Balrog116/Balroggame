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

const VR = { on: false, k1: 0.28, k2: 0.1, theta: 1.9, sep: 0, yaw0: 0, orient: 90, a: 0, b: 90, g: 0, dev: false, t0: 0, drzT: 0 };
try {
  Object.assign(VR, JSON.parse(localStorage.getItem('balrog_vr') || '{}'), { on: false });
} catch (e) {
  varuj('zaklad/vr', e);
}
const uloz = () => {
  try {
    localStorage.setItem('balrog_vr', JSON.stringify({ k1: VR.k1, k2: VR.k2, theta: VR.theta, sep: VR.sep }));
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
  let M = mul(Ry(VR.a * RAD), Rx(VR.b * RAD));
  M = mul(M, Rz(-VR.g * RAD));
  M = mul(M, Rx(-Math.PI / 2));
  M = mul(M, Rz(-o));
  return M;
}
const smerVpred = M => [-M[2], -M[5], -M[8]];
function vycentruj() {
  const f = smerVpred(hlava());
  VR.yaw0 = Math.atan2(f[0], -f[2]);
}
export const vrMatice = () => mul(Ry(VR.yaw0), hlava()); // pro zkoušky

/* ---- WebGL ---- */
let gl, prog, tex, ov, loc, raf;
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D uTex;uniform vec2 uRes;uniform mat3 uR;uniform float uK1,uK2,uTheta,uSep,uAsp;
void main(){
  float hw=uRes.x*.5;
  bool lev=gl_FragCoord.x<hw;
  float cx=lev?hw*.5+uSep*hw:hw*1.5-uSep*hw;
  vec2 p=vec2((gl_FragCoord.x-cx)/(hw*.5),(gl_FragCoord.y-uRes.y*.5)/(hw*.5));
  float r2=dot(p,p);
  vec2 t=p*(1.+uK1*r2+uK2*r2*r2);
  vec3 d=uR*vec3(t.x,t.y,-1.);
  float fi=atan(d.x,-d.z);
  float yv=d.y/length(d.xz);
  float u=.5+fi/uTheta;
  float v=.5-yv*uAsp/uTheta;
  vec3 c=vec3(0.);
  if(u>0.&&u<1.&&v>0.&&v<1.&&d.z<0.)c=texture2D(uTex,vec2(u,v)).rgb;
  // okraj viditelného pole čoček do ztracena
  c*=1.-smoothstep(1.55,2.1,r2*1.0);
  gl_FragColor=vec4(c,1.);
}`;
function shader(t, z) {
  const s = gl.createShader(t);
  gl.shaderSource(s, z);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function zdroj() {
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
  const d = Math.min(devicePixelRatio || 1, 2);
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
  // po vložení telefonu do brýlí (5 s od zapnutí) se pohled vycentruje sám
  if (VR.t0 && now - VR.t0 > 5000) {
    VR.t0 = 0;
    vycentruj();
  }
  const z = zdroj();
  if (!z.width || !z.height) return;
  try {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, z);
  } catch (e) {
    return;
  }
  const M = mul(Ry(VR.yaw0), hlava()),
    c = [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]; // po sloupcích
  gl.uniform2f(loc.uRes, ov.width, ov.height);
  gl.uniformMatrix3fv(loc.uR, false, c);
  gl.uniform1f(loc.uK1, VR.k1);
  gl.uniform1f(loc.uK2, VR.k2);
  gl.uniform1f(loc.uTheta, VR.theta);
  gl.uniform1f(loc.uSep, VR.sep);
  gl.uniform1f(loc.uAsp, z.width / z.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/* zapnutí: voláno přímo z klepnutí (iPhone povolí gyroskop jen na pokyn uživatele) */
export async function vrZapni() {
  if (VR.on) return true;
  let ok = true;
  try {
    const DO = window.DeviceOrientationEvent;
    if (DO && typeof DO.requestPermission === 'function') ok = (await DO.requestPermission()) === 'granted';
  } catch (e) {
    ok = false;
  }
  if (!ok) {
    S.menuMsg = 'VR: gyroskop nepovolen (Nastavení → Safari)';
    S.menuMsgT = performance.now();
    return false;
  }
  try {
    ov = document.createElement('canvas');
    ov.id = 'vr';
    ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2000;background:#000;touch-action:none';
    document.body.appendChild(ov);
    gl = ov.getContext('webgl', { alpha: false, antialias: false });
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
    for (const n of ['uRes', 'uR', 'uK1', 'uK2', 'uTheta', 'uSep', 'uAsp']) loc[n] = gl.getUniformLocation(prog, n);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
  ov = gl = tex = null;
}
