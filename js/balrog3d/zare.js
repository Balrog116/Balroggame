/* Záře nasazených křídel a biče podle enchantu (+4 a víc, stejné barvy jako v Inventáři: js/zaklad/aura.js).
   Levné kreslení: pár desítek měkkých světelných bodů přilepených na kosti, pohyb počítá grafická karta,
   procesor jen pošle čas. Dvě volání kreslení za snímek, bez dalších průchodů obrazem. */
import { nasazenyEnchant } from '../ucet/predmety.js';
import { barvaEnchantu } from '../zaklad/aura.js';

export const V_ZARE = `#version 300 es
precision highp float;
layout(location=0) in vec2 aR; layout(location=1) in vec4 aB; layout(location=2) in vec2 aS;
uniform mat4 uPV,uM; uniform highp sampler2D uKosti; uniform vec3 uPrava,uNahoru,uVitr; uniform float uCas; uniform vec2 uVel;
out vec2 vR; out float vA;
void main(){
  int y=int(aB.w);
  mat4 k=mat4(texelFetch(uKosti,ivec2(0,y),0),texelFetch(uKosti,ivec2(1,y),0),texelFetch(uKosti,ivec2(2,y),0),texelFetch(uKosti,ivec2(3,y),0));
  vec3 p=(uM*k*vec4(aB.xyz,1.)).xyz;
  float r,s=1.;
  if(aS.y<.4){ r=uVel.x; vA=.30*(.82+.18*sin(uCas*1.3+aS.x*6.283)); }   // klidná záře
  else { float v=fract(uCas*(.35+.3*aS.y)+aS.x);                          // plamínek stoupá, zmenšuje se a bledne
    p+=vec3(.10*sin(v*5.+aS.x*40.),uVel.y*v,.10*cos(v*4.+aS.x*30.))+uVitr*v;
    r=uVel.x*mix(.55,.16,v); s=1.5; vA=.62*smoothstep(0.,.18,v)*(1.-v); }
  vR=aR; gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y*s)*r,1.);
}`;
export const F_ZARE = `#version 300 es
precision highp float;
in vec2 vR; in float vA; out vec4 ven; uniform vec3 uBarva;
void main(){ float a=max(0.,1.-dot(vR,vR)); ven=vec4(uBarva*(a*a*vA),0.); }`;

// barva záře (0–1, už vynásobená silou) pro nasazenou věc; null = nesvítí
function barva(typ) {
  const en = nasazenyEnchant(typ);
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

/* Místa záře: body sítě [x, y, z, kost, náhoda, druh] – střídají se klidné body a plamínky, takže slabší telefon
   může nakreslit jen první polovinu. */
export function mistaZare(M) {
  const skupiny = [];
  for (const [typ, cast, vzor, n, vel] of [
    ['kridla', 'Balrog', /^(prst|kridlo2)/, 72, [0.62, 0.75]],
    ['bic', 'Bic', /^bic([1-9]|1\d)$/, 44, [0.3, 0.42]]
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
