/* Chrlení ohně z tlamy (klávesa 3 / tlačítko ohně). Délka a šířka plamene: hrdina.js (ohen).
   Levné kreslení: procesor jen zapíše pár nových plamínků za snímek (místo, směr, čas vzniku), jejich let, růst,
   barvu a vyhasnutí počítá grafická karta. Jedno volání kreslení a jen po dobu, co oheň hoří. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { HRDINA } from './hrdina.js';
import { program } from './model.js';

export const CHRLI = 1.6; // s, jak dlouho chrlí
const ZIVOT = 0.62, // s, jak dlouho letí jeden plamínek
  POCET = 80, // nejvíc plamínků naráz
  TLAMA = [0, 2.92, 0.98], // místo tlamy v klidové póze modelu (m)
  SKLON = -0.29; // oheň míří trochu k zemi

const V = `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; layout(location=2) in vec4 aD;
uniform mat4 uPV; uniform vec3 uPrava,uNahoru; uniform float uCas,uSire;
out vec2 vR; out float vV,vN;
void main(){
  float v=(uCas-aM.w)/${ZIVOT.toFixed(2)}; vV=v; vN=aD.w*6.283; vR=aR;
  if(v<0.||v>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float r=mix(.20,.95*uSire,sqrt(v))*(.8+.4*fract(aD.w*7.));
  vec3 p=aM.xyz+aD.xyz*(1.-(1.-v)*(1.-v))+vec3(0.,.7*v*v,0.);
  p.y=max(p.y,r*.55); // o zem se rozlije
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.);
}`;
const F = `#version 300 es
precision highp float;
in vec2 vR; in float vV,vN; out vec4 ven; uniform sampler2D uSum;
${OHEN_GLSL}
void main(){
  // potrhané cípy a světlá vlákna stejně jako hříva (hriva.js)
  float s=sin(vN),q=cos(vN); vec2 p=vec2(q*vR.x-s*vR.y,s*vR.x+q*vR.y);
  float w=texture(uSum,p*.13+vN*1.7+vec2(0.,vV*.16)).r-.5, tr=texture(uSum,p*vec2(.34,.15)+w*.35+vN).r;
  float a=(1.-dot(vR,vR))*1.15+(tr-.5)*2.6+w*1.2-.22-vV*.30;
  if(a<=0.||dot(vR,vR)>1.) discard;
  a=min(a,(1.-dot(vR,vR))*3.); float vl=1.-smoothstep(0.,.10,abs(tr-.53));
  vec3 c=mix(mix(vec3(1.,.50,.10),vec3(1.,.25,.025),min(1.,vV*2.2)),vec3(.42,.045,.01),smoothstep(.45,1.,vV));
  c=mix(c,vec3(1.,.72,.26),vl*.55*(1.-vV)); c=ohniva(c); ven=vec4(c*min(1.,a*2.2)*.44*smoothstep(0.,.025,vV)*(1.-vV*vV),0.);
}`;

export function novyPlamen(gl, M) {
  const { p, u } = program(gl, V, F),
    vao = gl.createVertexArray(),
    data = new Float32Array(POCET * 8),
    buf = gl.createBuffer(),
    hlava = M.jmena.indexOf('hlava'),
    kuze = M.kuze.findIndex(s => s.kosti.includes(hlava)),
    kost = M.kuze[kuze].kosti.indexOf(hlava) * 16,
    usta = [0, 0, 0],
    svetlo = new Float32Array(5); // světlo na zemi: odkud x, z, kam x, z, síla
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let dalsi = 0,
    dluh = 0,
    dohori = 0, // s, dokud je co kreslit
    cas = 0,
    sire = 1;
  return {
    svetlo,
    zacni() {
      for (let i = 3; i < data.length; i += 8) data[i] = -9;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      dluh = 1;
      cas = 0;
    },
    // k = stav kola, kde = matice postavy, pul = slabší telefon (polovina plamínků)
    krok(k, dt, kde, pul) {
      const chrli = k.ohen >= 0;
      if (chrli) dohori = ZIVOT;
      else if (dohori > 0) dohori -= dt;
      svetlo[4] += ((chrli ? 1 : 0) - svetlo[4]) * Math.min(1, dt * (chrli ? 9 : 5));
      if (dohori <= 0) return;
      cas += dt;
      if (!chrli) return;
      const m = k.poza.kosti[kuze],
        [x, y, z] = TLAMA;
      for (let i = 0; i < 3; i++) usta[i] = m[kost + i] * x + m[kost + 4 + i] * y + m[kost + 8 + i] * z + m[kost + 12 + i];
      const ux = kde[0] * usta[0] + kde[4] * usta[1] + kde[8] * usta[2] + kde[12],
        uy = kde[1] * usta[0] + kde[5] * usta[1] + kde[9] * usta[2] + kde[13],
        uz = kde[2] * usta[0] + kde[6] * usta[1] + kde[10] * usta[2] + kde[14],
        d = HRDINA.ohen.delka;
      sire = HRDINA.ohen.sire;
      svetlo[0] = ux;
      svetlo[1] = uz;
      svetlo[2] = ux + Math.sin(k.uhel) * d * 0.8;
      svetlo[3] = uz + Math.cos(k.uhel) * d * 0.8;
      dluh += dt * (pul ? 58 : 115);
      const od = dalsi;
      let n = 0;
      for (; dluh >= 1 && n < 12; dluh--, n++) {
        const o = dalsi * 8,
          a = k.uhel + (Math.random() - 0.5) * 0.36 * sire,
          s = SKLON - Math.min(0.35, k.y * 0.08) + (Math.random() - 0.5) * 0.2 * sire,
          l = d * (0.8 + Math.random() * 0.25),
          zpozdeni = Math.random() * dt;
        data[o] = ux;
        data[o + 1] = uy;
        data[o + 2] = uz;
        data[o + 3] = cas - zpozdeni;
        data[o + 4] = Math.sin(a) * Math.cos(s) * l + k.vx * ZIVOT * 0.8; // za běhu letí s ním
        data[o + 5] = Math.sin(s) * l;
        data[o + 6] = Math.cos(a) * Math.cos(s) * l + k.vz * ZIVOT * 0.8;
        data[o + 7] = Math.random();
        dalsi = (dalsi + 1) % POCET;
      }
      if (!n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (dalsi > od) gl.bufferSubData(gl.ARRAY_BUFFER, od * 32, data, od * 8, (dalsi - od) * 8);
      else gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    },
    // po těle a záři (sčítání světla, bez zápisu hloubky)
    kresli(kam, sum) {
      if (dohori <= 0) return;
      gl.useProgram(p);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.uniformMatrix4fv(u.uPV, false, kam.PV);
      gl.uniform3fv(u.uPrava, kam.prava);
      gl.uniform3fv(u.uNahoru, kam.nahoru);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      gl.uniform1i(u.uSum, 0);
      nastavOhen(gl, u);
      gl.uniform1f(u.uCas, cas);
      gl.uniform1f(u.uSire, sire);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, POCET);
    }
  };
}
