/* Kreslení živlů schopností 5–7: chomáče ohně a kouře (výbuchy, sloupy lávy, ocasy meteorů) a trhlina v zemi.
   Chomáče mají pevný počet a jedno volání kreslení; procesor zapíše jen vznik, let, růst, vyhasnutí i zčernání v kouř počítá grafická karta. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { program } from './model.js';
import { nizka } from './vykon.js';

const POCET = 260,
  CISEL = 12,
  data = new Float32Array(POCET * CISEL);
let dalsi = 0,
  cas = 0,
  dohori = 0, // čas, do kdy je co kreslit
  zmena = false;
// chomáč z bodu směrem (dx, dy, dz) m za svůj život; r0 → r1 poloměr, T s života, kour 0–1 = jak moc na konci zčerná, za = s zpoždění
export function chomac(x, y, z, dx, dy, dz, r0, r1, T, kour = 0.5, za = 0) {
  const o = dalsi * CISEL;
  dalsi = (dalsi + 1) % POCET;
  data[o] = x;
  data[o + 1] = y;
  data[o + 2] = z;
  data[o + 3] = cas + za;
  data[o + 4] = dx;
  data[o + 5] = dy;
  data[o + 6] = dz;
  data[o + 7] = Math.random();
  data[o + 8] = r0;
  data[o + 9] = r1;
  data[o + 10] = T;
  data[o + 11] = kour;
  dohori = Math.max(dohori, cas + za + T);
  zmena = true;
}
const nah = (a, b) => a + Math.random() * (b - a);
// výbuch: koule ohně, jazyky do stran a kouř nahoru; sila = poloměr v m
export function vybuch(x, y, z, sila, n = 16) {
  if (nizka()) n = Math.ceil(n * 0.55);
  for (let i = 0; i < n; i++) {
    const u = (i / n) * 6.283 + nah(-0.3, 0.3),
      v = sila * nah(0.35, 0.95);
    chomac(x, y + 0.2, z, Math.sin(u) * v, sila * nah(0.1, 0.75), Math.cos(u) * v, sila * 0.16, sila * nah(0.28, 0.5), nah(0.45, 0.95), 0.75);
  }
  chomac(x, y + 0.5, z, 0, sila * 0.5, 0, sila * 0.3, sila * 0.75, 0.42, 0.1);
}
// sloup lávy ze země
export function sloup(x, z, sila, za = 0) {
  const n = nizka() ? 4 : 7;
  for (let i = 0; i < n; i++) chomac(x + nah(-0.4, 0.4), 0.1, z + nah(-0.4, 0.4), nah(-0.7, 0.7), sila * (0.35 + 0.65 * (i / n)), nah(-0.7, 0.7), 0.3, nah(0.5, 0.95), nah(0.45, 0.85), 0.65, za + i * 0.022);
}

const V = `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; layout(location=2) in vec4 aD; layout(location=3) in vec4 aV;
uniform mat4 uPV; uniform vec3 uPrava,uNahoru; uniform float uCas; out vec2 vR; out float vV,vN,vK;
void main(){ float v=(uCas-aM.w)/max(aV.z,.01); vV=v; vN=aD.w*6.283; vR=aR; vK=aV.w; if(v<0.||v>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float r=mix(aV.x,aV.y,sqrt(v)); vec3 p=aM.xyz+aD.xyz*(1.-(1.-v)*(1.-v))+vec3(0.,.5*v*v,0.); p.y=max(p.y,r*.35);
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.); }`;
const F = `#version 300 es
precision highp float; in vec2 vR; in float vV,vN,vK; out vec4 ven; uniform sampler2D uSum;
${OHEN_GLSL}
void main(){ float d=dot(vR,vR); if(d>1.) discard; float s=sin(vN+vV*.8),q=cos(vN+vV*.8); vec2 p=vec2(q*vR.x-s*vR.y,s*vR.x+q*vR.y);
  float w=texture(uSum,p*.17+vN*1.7+vec2(0.,vV*.12)).r-.5,t=texture(uSum,p*.42+w*.7+vN).r-.5,u=texture(uSum,p*1.05+t*.5-vec2(vV*.3,vN)).r-.5; float a=(1.-d)*1.15+t*2.6+w*2.2+u*1.5-.28-vV*.45; if(a<=0.) discard; a=min(min(1.,a*2.2),(1.-d)*3.);
  float hor=1.-smoothstep(.12,.66,vV-t*.7-u*.5+d*.18), zar=smoothstep(.25,1.15,a*hor*(1.-d*.8)+t*.9+u*.6); vec3 c=mix(vec3(.42,.030,.005),vec3(1.,.25,.028),smoothstep(0.,.6,zar)); c=mix(c,vec3(1.,.60,.20),smoothstep(.62,1.,zar)*(1.-vV*1.6));
  float k=a*(1.-vV*vV)*smoothstep(0.,.04,vV); ven=vec4(ohniva(c)*hor*k*.72+vec3(.020,.013,.012)*(1.-hor)*k*vK,k*mix(.62,.80*vK,1.-hor)); }`;
// trhlina: pás po zemi [-1, 1] × [0, 1], tvar určí šum; uK = čas, délka, šířka, konec
const DILU = 40;
const V_TRH = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec2 aQ; uniform mat4 uPV; out vec2 vQ; out vec3 vP; void main(){ vQ=aQ; vP=aP; gl_Position=uPV*vec4(aP,1.); }`;
const F_TRH = `#version 300 es
precision highp float; in vec2 vQ; in vec3 vP; out vec4 ven; uniform sampler2D uSum; uniform vec4 uK; uniform float uCas;
${OHEN_GLSL}
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float lom(float x,float s){ float i=floor(x); return mix(h1(i+s*13.7),h1(i+1.+s*13.7),x-i)*2.-1.; } // lomená čára
void main(){ float m=vQ.y*uK.y, t=uK.x-vQ.y*.38; if(t<0.) discard; float x=vQ.x*uK.z;
  float w=texture(uSum,vP.xz*.31).r, z=texture(uSum,vP.xz*.83).r, o=lom(m*.37,1.)*.75+lom(m*1.15,7.)*.40+lom(m*3.1,5.)*.17;
  float otevr=min(1.,t*7.)*(1.-smoothstep(uK.w-1.,uK.w,uK.x)), sir=(.12+(.62+.26*lom(m*1.3,3.)+.12*lom(m*4.1,8.))*pow(sin(min(1.,vQ.y*.97+.03)*3.1416),.6))*otevr, d=abs(x-o)+(z-.5)*.12;
  float prask=0.; for(int i=0;i<2;i++){ float q=m*.55+float(i)*.5, c0=floor(q), r0=h1(c0+float(i)*31.), str=i==0?1.:-1., od=(q-c0-.5)/.55, l=(x-o)*str; float dr=od-(r0-.5)*.9-l*(.35+.5*h1(c0+9.))+lom(l*2.4,c0+float(i)*17.)*.28; prask=max(prask,smoothstep(.075,.0,abs(dr))*smoothstep(1.0+1.7*r0,.6+.9*r0,l)*step(0.,l)); }
  float jama=smoothstep(sir+.03,sir-.01,d), hrana=smoothstep(sir+.38,sir,d)*(1.-jama), lava=texture(uSum,vec2(x*.5,m*.23-uCas*.05)).r;
  float tep=(1.-smoothstep(uK.w*.35,uK.w,uK.x)); float hl=smoothstep(sir,sir*.35,d); vec3 c=mix(vec3(.10,.012,.004),mix(vec3(.85,.09,.010),vec3(1.,.50,.10),smoothstep(.45,.72,lava+hl*.12)),hl)*jama*(.35+.9*tep); // stěny pukliny tmavé, dole láva
  c+=vec3(1.,.20,.02)*(hrana*hrana*hrana*.55+prask*(1.-jama)*.8*otevr)*tep; float tma=smoothstep(1.9,.4,abs(x-o)+(w-.5)*1.6)*.62*otevr; ven=vec4(ohniva(c),max(jama*.96,tma)*smoothstep(1.,.96,abs(vQ.x))); }`;

export function noveZivly(gl) {
  const g = program(gl, V, F),
    tr = program(gl, V_TRH, F_TRH),
    vao = gl.createVertexArray(),
    buf = gl.createBuffer(),
    vTrh = gl.createVertexArray(),
    bTrh = gl.createBuffer(),
    pas = new Float32Array((DILU + 1) * 10);
  let mam = null; // trhlina, jejíž body jsou v paměti karty
  for (let i = 0; i < POCET; i++) data[i * CISEL + 3] = -99;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  for (const i of [1, 2, 3]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, CISEL * 4, (i - 1) * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(vTrh);
  gl.bindBuffer(gl.ARRAY_BUFFER, bTrh);
  gl.bufferData(gl.ARRAY_BUFFER, pas.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  return {
    krok(dt) {
      cas += dt;
      if (cas > 900 && cas > dohori) {
        cas = dohori = 0; // ať čas v kartě neztrácí přesnost
        for (let i = 0; i < POCET; i++) data[i * CISEL + 3] = -99;
        zmena = true;
      }
    },
    // t = { x, z, uhel, delka, t, trva } nebo null; vys(x, z) = o kolik je zem výš než pod Balrogem
    kresli(kam, sum, t, vys) {
      if (!t && cas >= dohori) return;
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      if (t) {
        const s = Math.sin(t.uhel),
          c = Math.cos(t.uhel),
          SIR = 3;
        for (let i = 0; i <= DILU; i++)
          for (let j = 0; j < 2; j++) {
            const a = 1 + (t.delka * i) / DILU,
              b = (j * 2 - 1) * SIR,
              x = t.x + s * a + c * b,
              z = t.z + c * a - s * b;
            pas.set([x, 0.055 + vys(x, z), z, j * 2 - 1, i / DILU], (i * 2 + j) * 5);
          }
        gl.bindVertexArray(vTrh);
        gl.bindBuffer(gl.ARRAY_BUFFER, bTrh);
        if (mam !== t || vys(t.x, t.z)) gl.bufferSubData(gl.ARRAY_BUFFER, 0, pas);
        mam = t;
        gl.useProgram(tr.p);
        gl.uniformMatrix4fv(tr.u.uPV, false, kam.PV);
        gl.uniform4f(tr.u.uK, t.t, t.delka, SIR, t.trva);
        gl.uniform1f(tr.u.uCas, cas % 60);
        gl.uniform1i(tr.u.uSum, 0);
        nastavOhen(gl, tr.u);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, DILU * 2 + 2);
      }
      if (cas < dohori) {
        gl.bindVertexArray(vao);
        if (zmena) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
          zmena = false;
        }
        gl.useProgram(g.p);
        gl.uniformMatrix4fv(g.u.uPV, false, kam.PV);
        gl.uniform3fv(g.u.uPrava, kam.prava);
        gl.uniform3fv(g.u.uNahoru, kam.nahoru);
        gl.uniform1f(g.u.uCas, cas);
        gl.uniform1i(g.u.uSum, 0);
        nastavOhen(gl, g.u);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, POCET);
      }
      gl.depthMask(true);
    }
  };
}
