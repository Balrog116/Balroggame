/* Kouřová skořepina: husté černé chomáče přilepené na povrch těla a křídel. Hýbou se s kostrou, takže Balrog je v kouři
   schovaný i za běhu a při švihu; prosvítají jen žíly, oči a oheň (kreslí se až po ní). Druhou půlku krytí dělá přímo
   kůže (model.js, F_TELO, uZavoj). Volný kouř okolo je v mlha.js.
   Levné kreslení jako zare.js: jedno volání za snímek, pohyb počítá grafická karta. Slabší telefon má polovinu o něco větších chomáčů. */
import { program } from './model.js';

const POCET = 120,
  VEL = 0.68, // m, poloměr chomáče
  KRYTI = 0.33, // krytí jednoho chomáče; s kůží dohromady zakryje asi 66 % postavy (změřeno z obrazu)
  KRYTI_PUL = 0.53, // totéž s polovinou chomáčů
  VPRED = 1.1; // m, o kolik blíž ke kameře se počítá hloubka, aby chomáč nezmizel v těle

const V = `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aB; layout(location=2) in vec2 aS;
uniform mat4 uPV,uM; uniform highp sampler2D uKosti; uniform vec3 uPrava,uNahoru,uVitr,uOko,uTvar; uniform float uCas,uVel;
out vec2 vR,vT; out float vA;
void main(){
  int y=int(aB.w);
  mat4 k=mat4(texelFetch(uKosti,ivec2(0,y),0),texelFetch(uKosti,ivec2(1,y),0),texelFetch(uKosti,ivec2(2,y),0),texelFetch(uKosti,ivec2(3,y),0));
  vec3 p=(uM*k*vec4(aB.xyz,1.)).xyz;
  float o=aS.x*6.283,r=uVel*(.85+.4*fract(aS.x*7.3));
  if(aS.y<.5){ vA=1.; p+=.08*vec3(sin(uCas*.9+o),sin(uCas*.7+o*2.),cos(uCas*.8+o)); o+=uCas*(fract(aS.x*5.)-.5)*.3; } // drží na těle
  else { float n=uCas*(.30+.25*fract(aS.x*3.7))+aS.x,v=fract(n);                                                    // odvaluje se vzhůru
    p+=vec3(.35*sin(v*3.+o*6.),.95*v,.35*cos(v*2.6+o*5.))*sqrt(v)+uVitr*v; r*=mix(.7,1.45,sqrt(v)); o+=floor(n)*2.4+v; vA=smoothstep(0.,.2,v)*(1.-v)*1.25; }
  p.y=max(p.y,r*.35); vA*=smoothstep(.6,2.1,distance(p,uTvar)); // kolem hlavy a ramen je kouř řidší, ať je vidět tvář, rohy a svaly v záři hřívy
  vR=aR; vT=mat2(cos(o),sin(o),-sin(o),cos(o))*aR*.20+aS.x*vec2(5.,9.);
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.);
  vec4 bliz=uPV*vec4(p+normalize(uOko-p)*${VPRED.toFixed(2)},1.); gl_Position.z=bliz.z/bliz.w*gl_Position.w;
}`;
const F = `#version 300 es
precision highp float;
in vec2 vR,vT; in float vA; out vec4 ven; uniform sampler2D uSum; uniform float uCas,uKryti;
void main(){
  float d=dot(vR,vR); if(d>=1.) discard;
  float s=texture(uSum,vT+vec2(0.,uCas*.040)).r*.62+texture(uSum,vT*2.3-vec2(uCas*.06,0.)).r*.38;
  float a=smoothstep(.22,.72,s+.34-d*.5)*(1.-d)*(1.+d)*vA*uKryti;
  float hreben=smoothstep(.46,.84,s); ven=vec4(mix(vec3(.006,.004,.005),vec3(.210,.125,.115),hreben*hreben)*a,a);
}`;

// body rozprostřené rovnoměrně po povrchu (bez hlavy, ať jsou vidět oči): [x, y, z, kost, náhoda, druh]; i první polovina pokryje celé tělo
function mista(c, jmena) {
  const m = c.misto.length / 3,
    d = new Float32Array(POCET * 6),
    dal = new Float32Array(m).fill(Infinity),
    hlava = jmena.map(j => /^(hlava|celist)$/.test(j));
  for (let j = 0; j < m; j++) if (hlava[c.klouby[j * 4]] && c.vahy[j * 4] > 0) dal[j] = -1;
  for (let i = 0, x = dal.indexOf(Infinity); i < POCET; i++) {
    let q = 0;
    for (let j = 1; j < 4; j++) if (c.vahy[x * 4 + j] > c.vahy[x * 4 + q]) q = j;
    const b = c.misto.subarray(x * 3, x * 3 + 3);
    d.set([...b, c.klouby[x * 4 + q], (i * 0.7548777) % 1, i % 4 === 3 ? 1 : 0], i * 6);
    let nej = -1;
    for (let j = 0; j < m; j++) {
      dal[j] = Math.min(dal[j], (c.misto[j * 3] - b[0]) ** 2 + (c.misto[j * 3 + 1] - b[1]) ** 2 + (c.misto[j * 3 + 2] - b[2]) ** 2);
      if (dal[j] > nej) {
        nej = dal[j];
        x = j;
      }
    }
  }
  return d;
}

export function novyZavoj(gl, M, kosti) {
  const c = M.casti.find(q => q.jmeno === 'Balrog' && q.klouby),
    { p, u } = program(gl, V, F),
    vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mista(c, M.kuze[c.kuze].kosti.map(i => M.jmena[i])), gl.STATIC_DRAW);
  for (const [i, n, od] of [
    [1, 4, 0],
    [2, 2, 16]
  ]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, od);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  // tvar = místo hlavy ve světě
  return (kam, kde, tvar, svit) => {
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, kosti[c.kuze]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, svit.mlha.textura);
    gl.uniform1i(u.uSum, 0);
    gl.uniform1i(u.uKosti, 2);
    gl.uniformMatrix4fv(u.uPV, false, kam.PV);
    gl.uniformMatrix4fv(u.uM, false, kde);
    gl.uniform3fv(u.uPrava, kam.prava);
    gl.uniform3fv(u.uNahoru, kam.nahoru);
    gl.uniform3fv(u.uOko, kam.oko);
    gl.uniform3fv(u.uTvar, tvar);
    gl.uniform3fv(u.uVitr, svit.vitr);
    gl.uniform1f(u.uCas, svit.cas);
    gl.uniform1f(u.uKryti, svit.pul ? KRYTI_PUL : KRYTI);
    gl.uniform1f(u.uVel, svit.pul ? VEL * 1.12 : VEL);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, svit.pul ? POCET >> 1 : POCET);
  };
}
