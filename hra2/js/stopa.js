/* Sek mečem (2): ohnivý srp za čepelí, sálá až za její špičku, a žhavý zářez v zemi.
   Srp jde přesně po dráze skutečné čepele z posledních snímků; mezi snímky se poloha dopočítá otáčením kolem ramene, takže je oblouk
   hladký i při 30 fps. Plameny, rozpad i vychládání počítá grafická karta ze šumu, procesor posílá jen body dráhy. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { program } from './model.js';

const MISTA = 110, // bodů pásu nejvíc
  ZIVOT = 0.42, // s, za jak dlouho kousek srpu dohoří
  HUSTOTA = 0.0045, // s dráhy na jeden bod
  PRES = 0.48, // o kolik za špičku plamen sahá (násobek délky ruky s mečem)
  ZAREZ = 1.15; // s, za jak dlouho zářez v zemi vychladne
const V = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aS; uniform mat4 uPV; out vec3 vS;
void main(){ vS=aS; gl_Position=uPV*vec4(aP,1.); }`;
// vS: x 0 = u rukojeti, 1 = konec plamene; y stáří 0–1; z = ujetá dráha špičky v m
const F = `#version 300 es
precision highp float;
in vec3 vS; out vec4 ven; uniform sampler2D uSum; uniform vec4 uBarva; uniform float uSila,uCas;
${OHEN_GLSL}
void main(){ float s=vS.x,a=vS.y; float w=texture(uSum,vec2(vS.z*.060+uCas*.25,s*.55-a*.35)).r, z=texture(uSum,vec2(vS.z*.17-uCas*.5,s*1.5+w*.5-a*.5)).r;
  float brit=smoothstep(.50,.675,s)*smoothstep(.80,.685,s), ven_=smoothstep(.10,.72,s)*smoothstep(1.,.70,s+(w-.5)*.35); // břit = kudy letěla špička čepele
  float t=texture(uSum,vec2(vS.z*.46-uCas*.9,s*3.6+z*.7)).r, h=ven_*.62+brit*.62-a*1.15+(w-.5)*2.1+(z-.5)*1.9+(t-.5)*.9-.06; h*=smoothstep(.02,.22,s)*smoothstep(1.,.93,s); float ost=brit*smoothstep(.30,.0,a); h=max(h,ost); if(h<=0.) discard;
  h=min(1.,h); vec3 c=mix(vec3(.50,.035,.006),vec3(1.,.27,.030),smoothstep(.05,.75,h)); c=mix(c,vec3(1.,.56,.15),smoothstep(.72,1.25,h+(t-.5)*.8)*(1.-a)); c=mix(c,vec3(1.,.86,.58),ost*ost*.8);
  c=ohniva(c); c=mix(c,uBarva.rgb*(.06+.95*h*h)+c*ost*.5,uBarva.a*.42);
  float k=uSila*(1.-a*a); ven=vec4(c*h*k,h*k*.5); }`;
// zářez v zemi: srp před Balrogem (rány do kříže), nebo kruh kolem něj (třetí rána); uG = úhel, strana, poloměr, druh; uT = čas, od, do
const V_ZEM = `#version 300 es
precision highp float; uniform mat4 uPV; uniform vec3 uStred; uniform vec4 uG; out vec2 vQ;
void main(){ vec2 r=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; vQ=r*(uG.z+1.2); gl_Position=uPV*vec4(uStred.x+vQ.x,uStred.y+.065,uStred.z+vQ.y,1.); }`;
const F_ZEM = `#version 300 es
precision highp float; in vec2 vQ; out vec4 ven; uniform sampler2D uSum; uniform vec4 uG,uBarva; uniform vec3 uStred,uT; uniform float uCas;
${OHEN_GLSL}
void main(){ float r=length(vQ),s=sin(uG.x),c=cos(uG.x),u=atan(vQ.x*c-vQ.y*s,vQ.x*s+vQ.y*c)*uG.y; vec2 q=(uStred.xz+vQ)*.23; float w=texture(uSum,q).r,z=texture(uSum,q*2.9+w*.2).r;
  float x=clamp((uT.x-uT.y)/(uT.z-uT.y),0.,1.),kde,sir,R=uG.z,stari; x=x*x*(3.-2.*x);
  if(uG.w>1.5){ float d=mod(u-1.2,6.2832); kde=d/6.2832; if(kde>x) discard; sir=.34; stari=uT.x-uT.y-kde*(uT.z-uT.y); }
  else { kde=(1.15-u)/2.3; if(kde<0.||kde>1.||kde>x) discard; sir=.40*smoothstep(0.,.45,kde)*smoothstep(1.,.86,kde); R-=1.1*(1.-kde)*(1.-kde); stari=uT.x-uT.y-kde*(uT.z-uT.y); }
  float d=abs(r-R+(w-.5)*.34)+(z-.5)*.26, tep=max(0.,1.-stari/${ZAREZ.toFixed(2)}), jadro=smoothstep(sir*.42,sir*.05,d), okraj=smoothstep(sir*2.1,sir*.3,d), zil=1.-smoothstep(0.,.07,abs(z-.5));
  float h=(jadro*(.35+1.3*smoothstep(.30,.68,z))+okraj*okraj*(.22+1.1*zil*smoothstep(.35,.7,w)))*tep*tep; float tma=smoothstep(sir*2.8,sir*.4,d)*.6*min(1.,tep*2.5); if(h+tma<.01) discard;
  vec3 b=mix(vec3(.55,.040,.005),vec3(1.,.36,.05),min(1.,h)); b=mix(b,vec3(1.,.66,.26),jadro*tep*tep*tep*smoothstep(.40,.75,z)); b=ohniva(b); b=mix(b,uBarva.rgb*h,uBarva.a*.35); ven=vec4(b*h*.95,min(.75,tma+h*.3)); }`;

export function novaStopa(gl, M) {
  const { p, u } = program(gl, V, F),
    vao = gl.createVertexArray(),
    buf = gl.createBuffer(),
    data = new Float32Array(MISTA * 12),
    mec = M.casti.find(c => c.jmeno === 'Mec'),
    zem = program(gl, V_ZEM, F_ZEM),
    barva = new Float32Array(4), // barva enchantu a jestli nějaká je
    // body dráhy: x, y, z konce plamene, x, y, z u rukojeti, čas, ujetá dráha
    pruh = Array.from({ length: MISTA }, () => new Float32Array(8)),
    zarezy = [0, 1, 2].map(() => ({ t: 9, x: 0, z: 0, y: 0, uhel: 0, strana: 1, druh: 0, R: 4, od: 0, do: 1 })),
    ted = new Float32Array(9), // rameno, špička, půlka
    pred = new Float32Array(9);
  let spicka = [0, 0, 0],
    delka = 0;
  for (let i = 0; i < mec.misto.length; i += 3) {
    const l = Math.hypot(mec.misto[i], mec.misto[i + 1], mec.misto[i + 2]);
    if (l > delka) {
      delka = l;
      spicka = [mec.misto[i], mec.misto[i + 1], mec.misto[i + 2]];
    }
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);
  let n = 0, // kolik bodů pruhu je použito
    sek = false,
    cas = 0,
    drah = 0, // m, kolik už špička uletěla (podle toho jde šum plamenů)
    dalsi = 0;
  const doSveta = (kde, m, b, kam) => {
    const x = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12],
      y = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13],
      z = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14];
    for (let i = 0; i < 3; i++) ted[kam + i] = kde[i] * x + kde[4 + i] * y + kde[8 + i] * z + kde[12 + i];
  };
  const pul = [spicka[0] * 0.3, spicka[1] * 0.3, spicka[2] * 0.3],
    nula = [0, 0, 0];
  // bod mezi minulým a tímhle snímkem: směr od ramene se otočí, délka se prolne
  function mezi(t, od, ven, kam) {
    let la = 0,
      lb = 0,
      d = 0;
    for (let i = 0; i < 3; i++) {
      const a = pred[od + i] - pred[i],
        b = ted[od + i] - ted[i];
      la += a * a;
      lb += b * b;
      d += a * b;
    }
    la = Math.sqrt(la) || 1;
    lb = Math.sqrt(lb) || 1;
    const w = Math.acos(Math.max(-1, Math.min(1, d / la / lb))),
      s = Math.sin(w),
      fa = s < 0.01 ? 1 - t : Math.sin((1 - t) * w) / s,
      fb = s < 0.01 ? t : Math.sin(t * w) / s,
      l = la + (lb - la) * t;
    for (let i = 0; i < 3; i++) ven[kam + i] = pred[i] + (ted[i] - pred[i]) * t + (((pred[od + i] - pred[i]) / la) * fa + ((ted[od + i] - ted[i]) / lb) * fb) * l;
  }
  return {
    spicka: ted.subarray(3, 6), // kde je zrovna špička čepele
    pulka: ted.subarray(6, 9),
    // seka = čepel je zrovna v pohybu rány; volat až po spočítání pózy
    krok(P, kde, dt, seka) {
      cas += dt;
      for (const z of zarezy) z.t += dt;
      while (n && cas - pruh[0][6] > ZIVOT) {
        pruh.push(pruh.shift());
        n--;
      }
      doSveta(kde, P.svet[M.pazeMec], nula, 0);
      doSveta(kde, P.svet[mec.uzel], spicka, 3);
      doSveta(kde, P.svet[mec.uzel], pul, 6);
      if (!seka) {
        sek = false;
        return;
      }
      if (dt <= 0) return;
      if (!sek) n = 0;
      else {
        const DILU = Math.max(2, Math.min(14, Math.ceil(dt / HUSTOTA))),
          l = Math.hypot(ted[3] - pred[3], ted[4] - pred[4], ted[5] - pred[5]);
        for (let i = 1; i <= DILU; i++) {
          if (n === MISTA) pruh.push(pruh.shift());
          else n++;
          const b = pruh[n - 1];
          mezi(i / DILU, 3, b, 0);
          mezi(i / DILU, 6, b, 3);
          b[6] = cas - dt * (1 - i / DILU);
          b[7] = drah + (l * i) / DILU;
        }
        drah = (drah + l) % 1000;
      }
      sek = true;
      pred.set(ted);
    },
    // žhavý zářez do země, kudy rána právě jde: druh 0 srp před Balrogem, 2 kruh kolem něj; od, do = kdy tudy čepel letí (s od teď)
    zarez(x, y, z, uhel, strana, druh, R, od, doKdy) {
      const q = zarezy[(dalsi = (dalsi + 1) % zarezy.length)];
      q.t = 0;
      q.x = x;
      q.y = y;
      q.z = z;
      q.uhel = uhel;
      q.strana = strana;
      q.druh = druh;
      q.R = R;
      q.od = od;
      q.do = doKdy;
    },
    kresli(kam, obarvi, sum, vys) {
      const hori = zarezy.some(q => q.t < q.do + ZAREZ);
      if (n < 2 && !hori) return;
      barva.fill(0);
      if (obarvi) barva.set(obarvi), (barva[3] = 1);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      gl.bindVertexArray(vao);
      if (hori) {
        const { u } = zem;
        gl.useProgram(zem.p);
        gl.uniformMatrix4fv(u.uPV, false, kam.PV);
        gl.uniform1i(u.uSum, 0);
        gl.uniform4fv(u.uBarva, barva);
        nastavOhen(gl, u);
        for (const q of zarezy) {
          if (q.t < q.od || q.t > q.do + ZAREZ) continue;
          gl.uniform3f(u.uStred, q.x, vys(q.x, q.z), q.z);
          gl.uniform4f(u.uG, q.uhel, q.strana, q.R, q.druh);
          gl.uniform3f(u.uT, q.t, q.od, q.do);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      if (n > 1) {
        for (let i = 0; i < n; i++) {
          const b = pruh[i],
            a = Math.min(1, (cas - b[6]) / ZIVOT),
            ven = 1 + PRES + a * 0.16; // plameny se od čepele ještě kousek rozletí a stoupají
          for (let j = 0; j < 2; j++) {
            const o = i * 12 + j * 6,
              q = j ? 0.06 * a : ven;
            for (let c = 0; c < 3; c++) data[o + c] = b[3 + c] + (b[c] - b[3 + c]) * q;
            data[o + 1] = Math.max(0.12, data[o + 1] + a * a * 0.55);
            data[o + 3] = 1 - j;
            data[o + 4] = a;
            data[o + 5] = b[7];
          }
        }
        gl.useProgram(p);
        gl.uniformMatrix4fv(u.uPV, false, kam.PV);
        gl.uniform4fv(u.uBarva, barva);
        gl.uniform1i(u.uSum, 0);
        gl.uniform1f(u.uCas, cas % 60);
        nastavOhen(gl, u);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 12);
        // Balroga má hráč zezadu a sek jde před ním: srp slaběji prosvítá i přes jeho tělo a kouř
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1f(u.uSila, 0.4);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
        gl.enable(gl.DEPTH_TEST);
        gl.uniform1f(u.uSila, 0.75);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
    }
  };
}
