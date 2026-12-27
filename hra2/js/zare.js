/* Barevný kouř z křídel a biče podle enchantu (+4 a víc; hrdina.js, enchant).
   Vypadá jako černý závoj (mlha.js, stejná textura šumu), jen svítí: žhavé jádro u věci, od něj se odvalují barevné chuchvalce.
   Levné kreslení: pár desítek chomáčů přilepených na kosti, pohyb počítá grafická karta, procesor jen pošle čas.
   Dvě volání kreslení za snímek, bez dalších průchodů obrazem. */
import { HRDINA } from './hrdina.js';

export const V_ZARE = `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aB; layout(location=2) in vec2 aS;
uniform mat4 uPV,uM; uniform highp sampler2D uKosti; uniform vec3 uPrava,uNahoru,uVitr; uniform float uCas; uniform vec2 uVel;
out vec2 vR,vT; out float vA,vJ;
void main(){
  int y=int(aB.w);
  mat4 k=mat4(texelFetch(uKosti,ivec2(0,y),0),texelFetch(uKosti,ivec2(1,y),0),texelFetch(uKosti,ivec2(2,y),0),texelFetch(uKosti,ivec2(3,y),0));
  vec3 p=(uM*k*vec4(aB.xyz,1.)).xyz;
  float r,o=aS.x*6.283;
  if(aS.y<.4){ r=uVel.x; vJ=1.; vA=.34*(.82+.18*sin(uCas*1.3+o)); o+=uCas*.12; } // klidná záře těsně u věci
  else { float n=uCas*(.26+.22*aS.y)+aS.x, v=fract(n); vJ=0.;                      // chomáč se odvalí, roste a rozplyne se
    p+=vec3(.22*sin(v*3.+aS.x*40.),uVel.y*v,.22*cos(v*2.6+aS.x*30.))*sqrt(v)+uVitr*v;
    r=uVel.x*mix(.55,1.35,sqrt(v)); o+=floor(n)*2.4+(aS.y-.7)*v*3.; vA=.80*smoothstep(0.,.22,v)*(1.-v)*(1.-.35*v); }
  vR=aR; vT=mat2(cos(o),sin(o),-sin(o),cos(o))*aR*.21+aS*vec2(5.,9.);
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.);
}`;
export const F_ZARE = `#version 300 es
precision highp float;
in vec2 vR,vT; in float vA,vJ; out vec4 ven; uniform vec3 uBarva; uniform sampler2D uSum; uniform float uCas;
void main(){
  float d=dot(vR,vR); if(d>=1.) discard;
  float s=texture(uSum,vT+vec2(0.,uCas*.05)).r*.62+texture(uSum,vT*2.3-vec2(uCas*.08,0.)).r*.38;
  float a=mix(smoothstep(.30,.78,s+.30-d*.5),.55+.45*s,vJ)*(1.-d)*(1.-d*vJ)*vA;
  float hreben=smoothstep(.40,.80,s);                                              // hřebeny svítí, záhyby jsou tmavé jako u kouře
  ven=vec4(uBarva*a*(.38+1.0*hreben*hreben),a*mix(.42,0.,vJ));
}`;

// +4 jemná zlatá … +9 ostrá oranžová, +10 rudá, +11 tmavě modrá: odstín, světlost, síla
function barvaEnchantu(en) {
  if (en >= 11) return { h: 226, l: 34, a: 0.9, modra: true };
  const q = Math.max(0, Math.min(1, (en - 4) / 6));
  return { h: 42 - 42 * q, l: 70 - 24 * q, a: en >= 10 ? 0.7 : 0.12 + 0.1 * (en - 4) };
}
// barva záře (0–1, už vynásobená silou) pro nasazenou věc; null = nesvítí
function barva(typ) {
  const en = HRDINA.enchant[typ];
  if (en < 4) return null;
  const c = barvaEnchantu(en),
    l = c.modra ? 0.52 : c.l / 100, // tmavě modrá by se při sčítání světla ztratila
    f = n => {
      const q = (n + c.h / 30) % 12;
      return l - Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1));
    },
    s = 0.25 + 0.95 * c.a; // +4 jemně … +11 naplno
  return [f(0) * s, f(8) * s, f(4) * s];
}
export const barvyVybaveni = () => ({ kridla: barva('kridla'), bic: barva('bic') });

/* Místa záře: body sítě [x, y, z, kost, náhoda, druh] – střídají se klidná záře a chomáče, takže slabší telefon
   může nakreslit jen první polovinu. */
export function mistaZare(M) {
  const skupiny = [];
  for (const [typ, cast, vzor, n, vel] of [
    ['kridla', 'Balrog', /^(prst|kridlo2)/, 72, [0.62, 0.95]],
    ['bic', 'Bic', /^bic([1-9]|1\d)$/, 44, [0.34, 0.6]]
  ]) {
    const c = M.casti.find(q => q.jmeno === cast && q.klouby);
    if (!c) continue;
    const jmena = M.kuze[c.kuze].kosti.map(u => M.jmena[u]),
      body = [];
    for (let i = 0; i < c.vahy.length; i += 4) {
      let m = 0;
      for (let q = 1; q < 4; q++) if (c.vahy[i + q] > c.vahy[i + m]) m = q;
      const kost = c.klouby[i + m],
        v = (i / 4) * 3;
      if (vzor.test(jmena[kost])) body.push([c.misto[v], c.misto[v + 1], c.misto[v + 2], kost]);
    }
    if (!body.length) continue;
    // rovnoměrně po ploše: další bod je vždy ten nejdál od už vybraných (i první polovina tak pokryje celek)
    const d = new Float32Array(n * 6),
      dal = body.map(() => Infinity);
    for (let i = 0, x = 0; i < n; i++) {
      const b = body[x];
      d.set([...b, (i * 0.7548777) % 1, i % 3 ? 0.4 + ((i * 0.569841) % 1) * 0.6 : 0], i * 6);
      body.forEach((c, j) => (dal[j] = Math.min(dal[j], (c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2 + (c[2] - b[2]) ** 2)));
      x = dal.indexOf(Math.max(...dal));
    }
    skupiny.push({ typ, n, vel, kuze: c.kuze, d });
  }
  return skupiny;
}
