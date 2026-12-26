/* Síň v Morii a skřeti pro kolo Balrog 3D: kreslení. Tvary jsou v modely/sin.json (staví 3d/sin/sin.py), bez textur.
   Levné pro telefon: celá síň je jedno volání kreslení a světlo ohnišť má spočítané předem; všichni skřeti jsou druhé
   volání a jejich běh, sek a pád počítá grafická karta (každý bod ví, ke které části těla patří). Místo stínů tmavá kola. */
import { DOLADENI, MLHA, program } from './model.js';

export const MAX_SKRETU = 40;
const NA_SKRETA = 11, // čísel na skřeta: x, y, z, úhel | fáze běhu, běh, sek, pád | zásah, hoří, světlo
  PLOCHA = 24, // světlo na zemi je spočítané pro čtverec ±24 m
  BODU = 128,
  PLAMENU = 7; // na jedno ohniště

export const nactiSin = (url, signal) =>
  fetch(url, { signal }).then(r => {
    if (!r.ok) throw new Error('síň ' + r.status);
    return r.json();
  });
// světlo všech ohnišť v místě (n = kam plocha kouká, jinak ze všech stran)
export function svetloOhnu(ohne, x, y, z, n) {
  let s = 0;
  for (const [ox, oz] of ohne) {
    const dx = ox - x,
      dy = 1.9 - y,
      dz = oz - z,
      d2 = dx * dx + dy * dy + dz * dz;
    s += (n ? Math.max(0.12, 0.2 + (0.8 * (n[0] * dx + n[1] * dy + n[2] * dz)) / Math.sqrt(d2)) : 0.7) / (1 + d2 / 7);
  }
  return s;
}

const HLAVA = `#version 300 es
precision highp float;`;
const V_SIN = `${HLAVA}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; layout(location=3) in float aS;
uniform mat4 uPV; out vec3 vP; flat out vec4 vB; out vec2 vS;
void main(){ vP=aP; vB=vec4(aB.rgb*aB.rgb,aB.a); vS=vec2(max(dot(aN,vec3(-.41,.73,.55)),0.)*.55+.32+.18*aN.y,aS); gl_Position=uPV*vec4(aP,1.); }`;
// co stojí mezi kamerou a Balrogem, se rozpustí, ať je na něj vidět
const F_SIN = `${HLAVA}
in vec3 vP; flat in vec4 vB; in vec2 vS; out vec4 ven; uniform vec3 uOko,uCil; uniform float uCas;
${DOLADENI}
void main(){
  vec3 d=uCil-uOko; float t=dot(vP-uOko,d)/dot(d,d);
  if(t<.86){ float r=length(vP-uOko-d*t); if(r<2.9&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<smoothstep(2.9,1.9,r)) discard; }
  float m=1.+.07*sin(uCas*9.+vP.x*.6)+.05*sin(uCas*15.7+vP.z*.6);
  vec3 c=vB.rgb*(vS.x*vec3(.80,.62,.60)*smoothstep(17.,1.,vP.y)+vS.y*6.*m*vec3(1.,.36,.10));
  if(vB.a>.5) c=vB.rgb*1.5*m;
  float f=1.-exp(-pow(length(vP-uOko)/46.,2.));
  ven=vec4(dolad(mix(c,vec3(${MLHA}),f)),1.);
}`;
const V_SKRET = `${HLAVA}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; layout(location=3) in float aC;
layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; layout(location=6) in vec3 aL;
uniform mat4 uPV; uniform vec3 uKl[8]; uniform vec3 uBal; out vec3 vP,vN; flat out vec4 vB; flat out vec3 vL;
vec3 p,n;
void ohni(vec3 k,float u){ float s=sin(u),c=cos(u); p-=k; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); p+=k; n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
void main(){
  p=aP; n=aN; int d=int(aC+.5); float f=aJ.x,b=aJ.y,u=aJ.z,pad=aJ.w;
  float str=(d==4||d==6)?1.:-1.;
  if(d>=6) ohni(uKl[d],(.18+1.15*max(0.,str*cos(f)))*b+.5*pad);
  if(d>=4) ohni(uKl[d-2-(d>=6?2:0)+2],-.95*str*sin(f)*b-.35*pad*str);
  else {
    float sek=-1.9*smoothstep(0.,.45,u)+2.5*smoothstep(.52,.68,u)-.6*smoothstep(.75,1.,u);
    if(d==2) ohni(uKl[2],.45*sin(f)*b+sek-1.1*pad);
    if(d==3) ohni(uKl[3],-.35*sin(f)*b-.9*pad);
    if(d==1) ohni(uKl[1],-.12*b+.08*sin(f*.5+aI.x));
    ohni(uKl[0],.26*b+.3*smoothstep(.5,.68,u)*(1.-smoothstep(.75,1.,u))-.5*aL.x);
  }
  p.y+=.07*abs(cos(f))*b;
  ohni(vec3(0.),-1.5*pad); p.y+=.17*pad;
  float s=sin(aI.w),c=cos(aI.w);
  p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);
  p+=aI.xyz; vP=p; vN=n; vB=vec4(aB.rgb*aB.rgb,aB.a); vL=aL; gl_Position=uPV*vec4(p,1.);
}`;
const F_SKRET = `${HLAVA}
in vec3 vP,vN; flat in vec4 vB; flat in vec3 vL; out vec4 ven; uniform vec3 uOko,uBal;
${DOLADENI}
void main(){
  vec3 n=normalize(vN),o=normalize(uOko-vP),k=uBal-vP; float d2=dot(k,k);
  float obrys=pow(1.-max(dot(n,o),0.),3.);
  vec3 c=vB.rgb*(vec3(1.7,1.4,1.3)*max(dot(n,vec3(-.41,.73,.55)),0.)+vec3(.55,.42,.42)*(.6+.4*n.y)
    +vL.z*4.*vec3(1.,.42,.14)*(.5+.5*n.y)+vec3(3.4,1.05,.26)*max(dot(n,k)/sqrt(d2)*.7+.3,0.)/(1.+d2*.12));
  c+=obrys*vec3(.05,.022,.012);
  if(vB.a>.5) c=vB.rgb*1.1;
  c+=vL.y*vec3(.75,.17,.02)*(.35+.65*max(n.y,0.)+obrys);
  c+=vL.x*vec3(.42,.15,.06);
  float f=1.-exp(-pow(length(vP-uOko)/46.,2.));
  ven=vec4(dolad(mix(c,vec3(${MLHA}),f)),1.);
}`;
const V_STIN = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uPV; out vec2 vR; flat out float vA;
void main(){ vR=aR; vA=clamp(1.+aI.y*1.6,0.,1.); float s=sin(aI.w),c=cos(aI.w); vec2 q=aR*vec2(.62,.62+.4*aJ.w)-vec2(0.,.7*aJ.w);
  gl_Position=uPV*vec4(aI.x+c*q.x+s*q.y,.025,aI.z-s*q.x+c*q.y,1.); }`;
const F_STIN = `${HLAVA}
in vec2 vR; flat in float vA; out vec4 ven; void main(){ float d=1.-dot(vR,vR); if(d<=0.) discard; ven=vec4(0.,0.,0.,.62*vA*min(1.,d*1.4)); }`;
// plameny ohnišť; s uVlna.z > 0 tytéž plamínky letí do kruhu = ohnivá vlna
const V_OHYNKY = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; uniform mat4 uPV; uniform vec3 uPrava,uNahoru; uniform float uCas; uniform vec4 uVlna;
out vec2 vR; out float vV,vN;
void main(){
  vR=aR; vN=aM.w*41.; vec3 p; float r;
  if(uVlna.z>0.){ float a=aM.w*6.2832; vV=uVlna.w; p=vec3(uVlna.x+cos(a)*uVlna.z,.5+.6*fract(aM.w*17.),uVlna.y+sin(a)*uVlna.z); r=(.7+1.1*uVlna.w)*(.8+.5*fract(aM.w*29.)); }
  else { vV=fract(uCas*(.9+.5*fract(aM.w*13.))+aM.w*7.); float a=aM.w*50.;
    p=aM.xyz+vec3(sin(a)*.2*(1.-vV),1.38+vV*1.15,cos(a)*.2*(1.-vV)); p.x+=.08*sin(uCas*5.+a+vV*4.); r=mix(.40,.16,vV); }
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.);
}`;
const F_OHYNKY = `${HLAVA}
in vec2 vR; in float vV,vN; out vec4 ven;
void main(){
  float a=1.-dot(vR,vR)-.25*(1.+sin(vR.x*4.6+vN)*sin(vR.y*5.2+vN*1.7+vV*5.)); if(a<=0.) discard;
  vec3 c=mix(vec3(1.,.42,.07),vec3(.75,.10,.012),vV);
  ven=vec4(c*min(1.,a*1.6)*.62*(1.-vV*vV)*smoothstep(0.,.08,vV),0.);
}`;
// natažený bič od ruky ke skřetovi (Q): pás k očím kamery, bez dat – body z gl_VertexID
const V_LANO = `${HLAVA}
uniform mat4 uPV; uniform vec3 uA,uB,uOko; uniform float uCas; out float vS;
void main(){ float t=float(gl_VertexID/2)/20.; vS=float(gl_VertexID%2)*2.-1.; vec3 p=mix(uA,uB,t); p.y-=sin(t*3.1416)*.22; p.y+=sin(t*22.-uCas*30.)*.05*sin(t*3.1416);
  vec3 s=normalize(cross(uB-uA,uOko-p)); gl_Position=uPV*vec4(p+s*vS*.17,1.); }`;
const F_LANO = `${HLAVA}
in float vS; out vec4 ven; uniform float uSila; void main(){ float a=1.-abs(vS); ven=vec4((vec3(1.,.30,.04)*a*a+vec3(1.,.8,.4)*smoothstep(.72,.95,a))*uSila,0.); }`;

export function novaSin(gl, D) {
  const sin = program(gl, V_SIN, F_SIN),
    skret = program(gl, V_SKRET, F_SKRET),
    stin = program(gl, V_STIN, F_STIN),
    ohynky = program(gl, V_OHYNKY, F_OHYNKY),
    pas = program(gl, V_LANO, F_LANO),
    prazdne = gl.createVertexArray();
  const pole = (i, d, n, znorm = false, delic = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, d instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE, znorm, 0, 0);
    gl.vertexAttribDivisor(i, delic);
  };
  // data ze souboru (9 čísel v mm a 4 čísla barvy na trojúhelník) → body s normálou a barvou
  const sit = (s, ctvrte) => {
    const n = s.t.length / 3,
      P = Float32Array.from(s.t, x => x / 1000),
      N = new Float32Array(n * 3),
      C = new Uint8Array(n * 4),
      E = new Uint8Array(n);
    for (let i = 0; i < n; i += 3) {
      const q = i * 3,
        a = [P[q + 3] - P[q], P[q + 4] - P[q + 1], P[q + 5] - P[q + 2]],
        b = [P[q + 6] - P[q], P[q + 7] - P[q + 1], P[q + 8] - P[q + 2]],
        m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        l = Math.hypot(...m) || 1;
      for (let v = 0; v < 3; v++) {
        const j = i + v;
        for (let c = 0; c < 3; c++) N[j * 3 + c] = m[c] / l;
        for (let c = 0; c < 4; c++) C[j * 4 + c] = s.b[(i / 3) * 4 + c];
        E[j] = ctvrte(i / 3, P, N, j * 3);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    pole(0, P, 3);
    pole(1, N, 3);
    pole(2, C, 4, true);
    return { vao, n, E };
  };
  const S = sit(D.sin, (_, P, N, j) => Math.min(255, svetloOhnu(D.ohne, P[j], P[j + 1], P[j + 2], N.subarray(j, j + 3)) * 127));
  pole(3, S.E, 1, true);
  const K = sit(D.skret, i => D.skret.d[i]);
  pole(3, K.E, 1);
  const data = new Float32Array(MAX_SKRETU * NA_SKRETA),
    buf = gl.createBuffer();
  const poSkretech = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const [i, n, od] of [
      [4, 4, 0],
      [5, 4, 16],
      [6, 3, 32]
    ]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, NA_SKRETA * 4, od);
      gl.vertexAttribDivisor(i, 1);
    }
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  poSkretech();
  const CTVEREC = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    vStin = gl.createVertexArray(),
    vOhen = gl.createVertexArray(),
    N = D.ohne.length * PLAMENU;
  gl.bindVertexArray(vStin);
  pole(0, CTVEREC, 2);
  poSkretech();
  gl.bindVertexArray(vOhen);
  pole(0, CTVEREC, 2);
  pole(1, Float32Array.from({ length: N * 4 }, (_, i) => [D.ohne[(i >> 2) % D.ohne.length][0], 0, D.ohne[(i >> 2) % D.ohne.length][1], (i >> 2) / N][i % 4]), 4, false, 1);
  gl.bindVertexArray(null);
  // světlo ohnišť (R) a tma u sloupů a stěn (G) na zemi, předem spočítané do malé textury
  const zem = new Uint8Array(BODU * BODU * 4);
  for (let j = 0; j < BODU; j++)
    for (let i = 0; i < BODU; i++) {
      const x = ((i + 0.5) / BODU) * 2 * PLOCHA - PLOCHA,
        z = ((j + 0.5) / BODU) * 2 * PLOCHA - PLOCHA,
        r = Math.hypot(x, z);
      let tma = 1 - Math.min(1, Math.max(0, (r - D.polomer + 1.6) / 2.2)) * 0.9;
      for (const [kx, kz, kr] of D.kruhy) tma *= 1 - 0.75 * Math.exp(-Math.pow(Math.max(0, Math.hypot(x - kx, z - kz) - kr * 0.8) / (0.3 + kr * 0.4), 2));
      zem.set([Math.min(255, svetloOhnu(D.ohne, x, 0, z) * 127), tma * 255, 0, 255], (j * BODU + i) * 4);
    }
  const podlaha = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, podlaha);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, BODU, BODU, 0, gl.RGBA, gl.UNSIGNED_BYTE, zem);
  for (const [t, h] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
  ])
    gl.texParameteri(gl.TEXTURE_2D, t, h);
  const klouby = new Float32Array(D.klouby.flat());
  let pocet = 0;
  return {
    podlaha,
    // skřeti na tento snímek (boj.js: poloha a stav každého)
    nastav(nep) {
      pocet = Math.min(MAX_SKRETU, nep.length);
      for (let i = 0; i < pocet; i++) {
        const e = nep[i],
          o = i * NA_SKRETA;
        data[o] = e.x;
        data[o + 1] = e.y;
        data[o + 2] = e.z;
        data[o + 3] = e.uhel;
        data[o + 4] = e.faze;
        data[o + 5] = e.beh;
        data[o + 6] = e.sek;
        data[o + 7] = e.pad;
        data[o + 8] = Math.min(1, e.hit / 0.15);
        data[o + 9] = e.hori;
        data[o + 10] = svetloOhnu(D.ohne, e.x, 1, e.z);
      }
      if (!pocet) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, pocet * NA_SKRETA);
    },
    // neprůhledné věci (před Balrogem); cil = kam kouká kamera, cas = s
    kresli(kam, cil, cas) {
      gl.enable(gl.CULL_FACE);
      if (pocet) {
        gl.useProgram(skret.p);
        gl.uniformMatrix4fv(skret.u.uPV, false, kam.PV);
        gl.uniform3fv(skret.u['uKl[0]'], klouby);
        gl.uniform3fv(skret.u.uOko, kam.oko);
        gl.uniform3fv(skret.u.uBal, cil);
        gl.bindVertexArray(K.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, K.n, pocet);
      }
      gl.useProgram(sin.p);
      gl.uniformMatrix4fv(sin.u.uPV, false, kam.PV);
      gl.uniform3fv(sin.u.uOko, kam.oko);
      gl.uniform3fv(sin.u.uCil, cil);
      gl.uniform1f(sin.u.uCas, cas);
      gl.bindVertexArray(S.vao);
      gl.drawArrays(gl.TRIANGLES, 0, S.n);
      gl.disable(gl.CULL_FACE);
    },
    // tmavá kola pod skřety (až po zemi)
    stiny(kam) {
      if (!pocet) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(stin.p);
      gl.uniformMatrix4fv(stin.u.uPV, false, kam.PV);
      gl.bindVertexArray(vStin);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pocet);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    // světla navrch (po Balrogovi): ohniště, ohnivá vlna { x, z, r, v 0–1 } a natažený bič { a, b, sila }
    efekty(kam, cas, vlna, lano) {
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(ohynky.p);
      gl.uniformMatrix4fv(ohynky.u.uPV, false, kam.PV);
      gl.uniform3fv(ohynky.u.uPrava, kam.prava);
      gl.uniform3fv(ohynky.u.uNahoru, kam.nahoru);
      gl.uniform1f(ohynky.u.uCas, cas);
      gl.uniform4f(ohynky.u.uVlna, 0, 0, 0, 0);
      gl.bindVertexArray(vOhen);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
      if (vlna) {
        gl.uniform4f(ohynky.u.uVlna, vlna.x, vlna.z, vlna.r, vlna.v);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
      }
      if (lano) {
        gl.useProgram(pas.p);
        gl.uniformMatrix4fv(pas.u.uPV, false, kam.PV);
        gl.uniform3fv(pas.u.uA, lano.a);
        gl.uniform3fv(pas.u.uB, lano.b);
        gl.uniform3fv(pas.u.uOko, kam.oko);
        gl.uniform1f(pas.u.uCas, cas);
        gl.uniform1f(pas.u.uSila, lano.sila);
        gl.bindVertexArray(prazdne);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 42);
      }
    }
  };
}
