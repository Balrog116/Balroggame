/* Hořící hříva Balroga: šlehající jazyky ohně, které vyrůstají z temene, šíje a páteře (místa a délky určuje kostra ohně v balrog.glb,
   model.js, HRIVA). U kořene jsou žluté, výš rudnou, dělí se do cípů a mizí v kouři.
   Levné kreslení jako zavoj.js: jedno volání za snímek, pohyb počítá grafická karta. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { HRIVA, program } from './model.js';

const VYSKA = 0.62; // jak dlouhé plameny jsou proti kostře ohně v modelu
const NA_PLAMEN = 4, // kolik jazyků má jeden plamen; slabší telefon má polovinu
  DILKU = 7; // na kolik kusů je jazyk rozdělený, ať se umí stáčet

// Jazyk = pás od kořene ke špičce, natočený ke kameře. Tvar (tenké šlehající cípy, světlá vlákna uvnitř, rudé špičky)
// podle ohně na ikonce hlavy, kterou dodal uživatel.
const V = (n, h) => `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aB;
uniform mat4 uPV; uniform vec3 uPrava,uOko,uVitr; uniform vec4 uKoren[${n}],uSpice[${n}]; uniform float uCas,uVel;
out vec2 vR; out vec3 vS; out float vH;
void main(){
  int i=int(aB.x); vec3 a=uKoren[i].xyz, s=uSpice[i].xyz; float d=uKoren[i].w, y=aR.y; bool hr=i<${h};
  float o=aB.y*6.283, dych=.92+.08*sin(uCas*(.8+aB.z*.6)+aB.y*40.); // každý jazyk se zvolna natahuje a krčí
  vec3 osa=normalize(s-a), k=normalize(uOko-a), bok=normalize(cross(osa,k)+uPrava*.03);
  float l=d*(hr?mix(.62,1.22,aB.z):1.)*dych;
  vec3 p=a-osa*l*.10+(vec3(cos(o),0.,sin(o)))*d*(hr?.17:.04)+osa*l*1.18*y+uVitr*y*y*.5*d;
  p+=bok*l*y*y*.16*sin(aB.y*30.+aB.z*17.);                  // každý jazyk je jinak prohnutý, ale do stran se nekývá: pohyb je jen vzhůru (F)
  p+=bok*aR.x*uVel*l*(hr?.40:.28);
  vR=aR; vS=vec3(aB.y*7.3,aB.z*5.1,l); vH=hr?1.:0.;
  gl_Position=uPV*vec4(p,1.);
  vec4 b=uPV*vec4(p+normalize(uOko-p)*(!hr?.55:d<.75?.02:.12),1.); gl_Position.z=b.z/b.w*gl_Position.w; // plamen nezmizí v těle
}`;
const F = `#version 300 es
precision highp float;
in vec2 vR; in vec3 vS; in float vH; out vec4 ven; uniform sampler2D uSum; uniform float uKryti,uCas;
${OHEN_GLSL}
float sum(vec2 p){ return texture(uSum,p).r; }
void main(){
  float y=vR.y, t=uCas*.085;
  float w1=sum(vec2(vR.x*.10+vS.x,y*.34*vS.z-t*1.6)+vS.y)-.5, w2=sum(vec2(vR.x*.23+vS.y,y*.70*vS.z-t*2.8)+vS.x)-.5;
  float x=vR.x+(w1*.42+w2*.36)*(.10+y*.9);                                       // cípy se vlní a stáčejí
  float sire=mix(.72,.10,pow(y,.85))*smoothstep(-.05,.16,y);                  // dole široký, nahoře cíp
  float e=1.-abs(x)/max(.02,sire);                                            // 1 uvnitř, 0 na okraji
  float tr=sum(vec2(x*.34+vS.x*2.,y*.30*vS.z-t*1.7)+.37);
  e+=(tr-.5)*(1.6+2.2*y)-y*.42;                                               // trhliny, výš se plamen dělí
  float tvar=smoothstep(.0,.20,e); if(tvar<=.004) discard;
  float vl=sum(vec2(x*.62+w1*.7+vS.y*3.,y*.17*vS.z-t*1.35)); vl=1.-smoothstep(.0,.085,abs(vl-.5)); // světlá vlákna
  float zar=clamp(e*.60+vl*.44-y*.72+.32,0.,1.);
  vec3 c=mix(vec3(.30,.018,.004),vec3(.86,.12,.012),smoothstep(.0,.26,zar)); c=mix(c,vec3(1.,.36,.035),smoothstep(.22,.52,zar)); c=mix(c,vec3(1.,.70,.17),smoothstep(.50,.78,zar)); c=mix(c,vec3(1.,.93,.62),smoothstep(.80,1.,zar)); c=ohniva(c);
  float kour=smoothstep(.72,1.,y+(tr-.5)*.5)*vH; c=mix(c,vec3(.05,.022,.018),kour*.8);
  float a=tvar*smoothstep(0.,.10,y)*(1.-smoothstep(.80,1.,y))*mix(.62,1.,smoothstep(.12,.6,zar))*uKryti;
  ven=vec4(c*a,a*mix(.60,.72,kour)); // žhavé jádro přisvětluje, řídká místa prosvítají
}`;

export function novaHriva(gl, M) {
  // kosti kořenů a špiček plamenů
  const koreny = [],
    spice = [];
  M.jmena.forEach((n, i) => (/^plamen\d+_0$/.test(n) ? koreny.push(i) : /^plamen\d+_3$/.test(n) && spice.push(i)));
  const hriva = koreny.length;
  // Kořeny a směry plamenů jsou pevné vůči hrudi nebo hlavě (průměr z klidu). Kosti ohně se v modelu kývou ze strany na stranu, to nechceme.
  const stred = i => {
      const kanal = M.pohyby.Klid.kanaly.find(q => q.kam === i * 10),
        s = [0, 0, 0];
      if (!kanal) return [...M.klid.subarray(i * 10, i * 10 + 3)];
      for (let f = 0; f < kanal.n; f++) for (let c = 0; c < 3; c++) s[c] += kanal.h[f * 3 + c] / kanal.n;
      return s;
    },
    PEVNE = koreny.map((i, k) => {
      const a = stred(i),
        b = stred(spice[k]),
        f = HRIVA[M.plamen[i][0]];
      return [M.rodic[i], a, a.map((v, c) => v + (b[c] - v) * f)];
    });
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
    vao = gl.createVertexArray(),
    [X, Y, Z] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    naKosti = (m, p, o) => {
      for (let c = 0; c < 3; c++) o[c] = m[c] * p[0] + m[4 + c] * p[1] + m[8 + c] * p[2] + m[12 + c];
    };
  for (let j = 0, i = 0; j < NA_PLAMEN; j++)
    for (let k = 0; k < n; k++, i++) d.set([k, (i * 0.7548777) % 1, (i * 0.5698403) % 1, 0], i * 4); // i první polovina má všechny plameny
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: DILKU + 1 }, (_, i) => [-1, i / DILKU, 1, i / DILKU]).flat()), gl.STATIC_DRAW);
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
      const [kost, a, b] = PEVNE[k];
      naKosti(svet[kost], a, X);
      naKosti(svet[kost], b, Y);
      let l = 0;
      for (let c = 0; c < 3; c++) {
        A[k * 4 + c] = kde[c] * X[0] + kde[4 + c] * X[1] + kde[8 + c] * X[2] + kde[12 + c];
        Z[c] = kde[c] * (Y[0] - X[0]) + kde[4 + c] * (Y[1] - X[1]) + kde[8 + c] * (Y[2] - X[2]);
        l += Z[c] * Z[c];
      }
      l = Math.sqrt(l) * sila * VYSKA; // oheň stoupá vzhůru, i když se Balrog předkloní
      Z[1] += l * 0.6;
      const m = l / (Math.hypot(Z[0], Z[1], Z[2]) || 1);
      for (let c = 0; c < 3; c++) B[k * 4 + c] = A[k * 4 + c] + Z[c] * m;
      A[k * 4 + 3] = l;
    }
    LIZE.forEach(([i, j, t, delka], q) => {
      const a = svet[i],
        b = svet[j],
        k = hriva + q,
        plane = Math.max(0, Math.sin(svit.cas * (0.42 + (q % 5) * 0.08) + q * 2.4) + 0.25) * 0.8 * sila, // 0 = zrovna nehoří
        l = delka * plane;
      for (let c = 0; c < 3; c++) {
        const w = 12 + c,
          s = v => kde[c] * v[12] + kde[4 + c] * v[13] + kde[8 + c] * v[14] + kde[w];
        A[k * 4 + c] = s(a) + (s(b) - s(a)) * t;
        B[k * 4 + c] = A[k * 4 + c] + (c === 1 ? l : 0);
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
    nastavOhen(gl, u);
    gl.uniformMatrix4fv(u.uPV, false, kam.PV);
    gl.uniform3fv(u.uPrava, kam.prava);
    gl.uniform3fv(u.uOko, kam.oko);
    gl.uniform3fv(u.uVitr, svit.vitr);
    gl.uniform4fv(u['uKoren[0]'], A);
    gl.uniform4fv(u['uSpice[0]'], B);
    gl.uniform1f(u.uCas, svit.cas % 1000);
    gl.uniform1f(u.uVel, svit.pul ? 1.2 : 1);
    gl.uniform1f(u.uKryti, svit.pul ? 1 : 0.92);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, DILKU * 2 + 2, n * (svit.pul ? 2 : NA_PLAMEN));
  };
}
