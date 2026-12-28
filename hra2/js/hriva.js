/* Hořící hříva Balroga: měkké plameny, které vyrůstají z temene, šíje a páteře (místa a délky určuje kostra ohně v balrog.glb,
   model.js, HRIVA). U kořene jsou žluté, výš rudnou, trhají se a mění v černý kouř.
   Levné kreslení jako zavoj.js: jedno volání za snímek, pohyb počítá grafická karta. */
import { program } from './model.js';

const NA_PLAMEN = 7; // kolik obláčků má jeden plamen; slabší telefon má polovinu o něco větších

const V = (n, h) => `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aB;
uniform mat4 uPV; uniform vec3 uPrava,uNahoru,uOko,uVitr; uniform vec4 uKoren[${n}],uSpice[${n}]; uniform float uCas,uVel;
out vec2 vR,vT; out float vV,vN;
void main(){
  int i=int(aB.x); float n=uCas*(.85+.5*aB.z)+aB.y, v=fract(n), k=fract(sin((floor(n)+aB.y*7.)*12.9898+aB.z*78.2)*437.58);
  vec3 a=uKoren[i].xyz, s=uSpice[i].xyz; float d=uKoren[i].w; // délka plamene
  float o=(k*2.-1.)*3.14159;
  vec3 p=mix(a,s,v*1.12)+vec3(cos(o),0.,sin(o))*d*.13*(1.-v*.4)+uVitr*v*v*.6;
  p.x+=sin(uCas*5.+v*7.+aB.y*20.)*.05*v*d; p.z+=cos(uCas*4.3+v*6.+aB.z*20.)*.05*v*d;
  float r=uVel*d*(.17+.17*sin(min(1.,v*1.9+.35)*2.2)); // u kořene se rozšíří, ke špičce ztenčí
  vec3 sm=normalize(s-a); vec2 osa=vec2(dot(sm,uPrava),dot(sm,uNahoru)); osa=normalize(osa+vec2(0.,.001)); // jazyk se táhne ve směru plamene
  vec2 q=vec2(aR.x*.80,aR.y*1.55)*r; q=vec2(q.x*osa.y+q.y*osa.x,-q.x*osa.x+q.y*osa.y);
  vR=aR; vV=i>=${h}?mix(.22,1.,v):v; vN=k; vT=vec2(aR.x*.17,aR.y*.20-uCas*.42)+vec2(aB.y*5.,aB.z*9.+k);
  p+=uPrava*q.x+uNahoru*q.y; gl_Position=uPV*vec4(p,1.);
  vec4 b=uPV*vec4(p+normalize(uOko-p)*(i>=${h}?.55:d<.75?.0:.10),1.); gl_Position.z=b.z/b.w*gl_Position.w; // plamen nezmizí v těle
}`;
const F = `#version 300 es
precision highp float;
in vec2 vR,vT; in float vV,vN; out vec4 ven; uniform sampler2D uSum; uniform float uKryti;
void main(){
  float d=dot(vR,vR); if(d>=1.) discard;
  float s=texture(uSum,vT).r*.60+texture(uSum,vT*2.4+vec2(.3,.1)).r*.40;
  float tvar=smoothstep(.30,.66,s+.36-d*.52-vV*.16);                       // potrhané okraje
  float zar=clamp(tvar*(1.12-d*.55)-vV*.95+.18,0.,1.);                      // jak moc to tady žhne
  vec3 c=mix(vec3(.16,.012,.003),vec3(.92,.13,.012),smoothstep(.0,.38,zar)); c=mix(c,vec3(1.,.44,.06),smoothstep(.30,.72,zar)); c=mix(c,vec3(1.,.78,.32),smoothstep(.74,1.,zar));
  float kour=smoothstep(.55,.92,vV); c=mix(c,vec3(.020,.010,.009),kour);
  float a=tvar*smoothstep(0.,.10,vV)*(1.-smoothstep(.72,1.,vV))*uKryti;
  ven=vec4(c*a,a*mix(.62,.80,kour)); // žhavé jádro trochu přisvětluje, kouř zakrývá
}`;

export function novaHriva(gl, M) {
  // kosti kořenů a špiček plamenů
  const koreny = [],
    spice = [];
  M.jmena.forEach((n, i) => (/^plamen\d+_0$/.test(n) ? koreny.push(i) : /^plamen\d+_3$/.test(n) && spice.push(i)));
  const hriva = koreny.length;
  // malé plaménky po celém těle: [kost, další kost, jak daleko k ní, délka v m, posun ven]; každý chvíli hoří a pak zhasne
  const LIZE = [
    ...['L', 'R'].flatMap(s => [['paze.' + s, 'predlokti.' + s, 0.35, 0.95], ['paze.' + s, 'predlokti.' + s, 0.9, 0.7], ['predlokti.' + s, 'ruka.' + s, 0.55, 0.8], ['stehno.' + s, 'holen.' + s, 0.3, 0.95], ['stehno.' + s, 'holen.' + s, 0.85, 0.75], ['holen.' + s, 'kopyto.' + s, 0.6, 0.7], ['kridlo1.' + s, 'kridlo2.' + s, 0.45, 0.9]]),
    ['pater', 'hrud', 0.5, 0.9], ['panev', 'pater', 0.2, 0.8], ['ocas2', 'ocas3', 0.5, 0.7], ['ocas4', 'ocas5', 0.5, 0.6], ['ocas6', 'ocas7', 0.5, 0.5]
  ].map(([a, b, t, l]) => [M.jmena.indexOf(a), M.jmena.indexOf(b), t, l]).filter(q => q[0] >= 0 && q[1] >= 0);
  const n = hriva + LIZE.length;
  if (!hriva) return () => {};
  const { p, u } = program(gl, V(n, hriva), F),
    A = new Float32Array(n * 4),
    B = new Float32Array(n * 4),
    d = new Float32Array(n * NA_PLAMEN * 4),
    vao = gl.createVertexArray();
  for (let j = 0, i = 0; j < NA_PLAMEN; j++)
    for (let k = 0; k < n; k++, i++) d.set([k, (i * 0.7548777) % 1, (i * 0.5698403) % 1, 0], i * 4); // i první polovina má všechny plameny
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);
  // kde = matice postavy, svet = matice kostí, sila = 1 běžně, 0 = uhašený
  return (kam, kde, svet, svit, sila = 1) => {
    if (sila < 0.02) return;
    for (let k = 0; k < hriva; k++) {
      const a = svet[koreny[k]],
        b = svet[spice[k]];
      let l = 0;
      for (let c = 0; c < 3; c++) {
        A[k * 4 + c] = kde[c] * a[12] + kde[4 + c] * a[13] + kde[8 + c] * a[14] + kde[12 + c];
        const s = kde[c] * b[12] + kde[4 + c] * b[13] + kde[8 + c] * b[14] + kde[12 + c],
          r = (s - A[k * 4 + c]) * sila;
        B[k * 4 + c] = A[k * 4 + c] + r;
        l += r * r;
      }
      A[k * 4 + 3] = Math.sqrt(l);
    }
    LIZE.forEach(([i, j, t, delka], q) => {
      const a = svet[i],
        b = svet[j],
        k = hriva + q,
        plane = Math.max(0, Math.sin(svit.cas * (0.7 + (q % 5) * 0.13) + q * 2.4) + 0.25) * 0.8 * sila, // 0 = zrovna nehoří
        l = delka * plane;
      for (let c = 0; c < 3; c++) {
        const w = 12 + c,
          s = v => kde[c] * v[12] + kde[4 + c] * v[13] + kde[8 + c] * v[14] + kde[w];
        A[k * 4 + c] = s(a) + (s(b) - s(a)) * t;
        B[k * 4 + c] = A[k * 4 + c] + (c === 1 ? l : Math.sin(svit.cas * 1.7 + q * 1.3 + c) * l * 0.18);
      }
      A[k * 4 + 3] = Math.max(0.001, l);
    });
    gl.useProgram(p);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, svit.mlha.textura);
    gl.uniform1i(u.uSum, 0);
    gl.uniformMatrix4fv(u.uPV, false, kam.PV);
    gl.uniform3fv(u.uPrava, kam.prava);
    gl.uniform3fv(u.uNahoru, kam.nahoru);
    gl.uniform3fv(u.uOko, kam.oko);
    gl.uniform3fv(u.uVitr, svit.vitr);
    gl.uniform4fv(u['uKoren[0]'], A);
    gl.uniform4fv(u['uSpice[0]'], B);
    gl.uniform1f(u.uCas, svit.cas % 1000);
    gl.uniform1f(u.uVel, svit.pul ? 1.25 : 1);
    gl.uniform1f(u.uKryti, svit.pul ? 1 : 0.85);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * (svit.pul ? 4 : NA_PLAMEN));
  };
}
