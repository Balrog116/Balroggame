/* Černý závoj kolem Balroga: hustý temný kouř se valí z těla, drží se u země a za běhu za ním vlaje.
   Kreslí se nadvakrát: před tělem postavy plně (závoj je za ní a obkresluje siluetu), po něm slabě a jen dole, aby zůstala
   vidět tvář, žíly a oheň. Navíc jedna vodorovná plocha mlhy u kopyt.
   Levné kreslení jako plamen.js: procesor zapíše pár nových chomáčů za snímek, zbytek počítá grafická karta;
   šum je hotová textura, ne výpočet v každém bodě. Slabší telefon (pul) má polovinu chomáčů. */
import { program } from './model.js';

const ZIVOT = 2.8, // s, jak dlouho žije jeden chomáč
  POCET = 96, // nejvíc chomáčů naráz
  HUSTOTA = 0.8, // krytí chomáče za tělem
  PRED = 0.42, // podíl krytí před tělem
  ZEM = 0.92, // krytí mlhy u země
  POLOMER = 6.2, // m, mlha u země
  PREDEK = 0.5, // jak daleko z toho sahá před Balroga,
  BOK = 0.7, // do stran (pod křídla)
  VZADU = 0.7; // a za něj, když stojí; za běhu se vzadu natáhne až na celou vzdálenost

const HLAVICKA = `#version 300 es
precision highp float;`;
const V = `${HLAVICKA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; layout(location=2) in vec4 aD;
uniform mat4 uPV; uniform vec3 uPrava,uNahoru; uniform float uCas;
out vec2 vR,vT; out float vA,vY;
void main(){
  float v=(uCas-aM.w)/${ZIVOT.toFixed(2)}; vR=aR;
  if(v<0.||v>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float r=mix(.75,2.0,sqrt(v))*(.8+.45*fract(aD.w*7.)), u=aD.w*6.283+(fract(aD.w*13.)-.5)*v*1.6;
  vec3 p=aM.xyz+aD.xyz*(1.-(1.-v)*(1.-v)); p.x+=sin(uCas*1.1+aD.w*30.)*.18*v; p.y=max(p.y,r*.45);
  vec3 q=p+(uPrava*aR.x+uNahoru*aR.y)*r; vY=q.y;
  vT=mat2(cos(u),sin(u),-sin(u),cos(u))*aR*.23+vec2(aD.w*5.,aD.w*9.);
  vA=smoothstep(0.,.16,v)*(1.-v)*(1.25-.25*v);
  gl_Position=uPV*vec4(q,1.);
}`;
const F = `${HLAVICKA}
in vec2 vR,vT; in float vA,vY; out vec4 ven;
uniform sampler2D uSum; uniform float uCas,uKryti,uStrop;
void main(){
  float d=dot(vR,vR); if(d>=1.) discard;
  float s=texture(uSum,vT+vec2(0.,uCas*.045)).r*.62+texture(uSum,vT*2.3-vec2(uCas*.07,0.)).r*.38;
  float a=smoothstep(.30,.78,s+.30-d*.5)*(1.-d)*(1.+d)*vA*uKryti*smoothstep(0.,.45,vY)*(1.-smoothstep(uStrop-1.3,uStrop,vY));
  // samotná čerň by splynula se stínem: hřebeny kouře chytají slabý rudý odlesk ohně, záhyby zůstávají černé
  float hreben=smoothstep(.42,.80,s); ven=vec4(mix(vec3(.010,.006,.008),vec3(.115,.056,.050),hreben*hreben)*a,a);
}`;
const V_ZEM = `${HLAVICKA}
layout(location=0) in vec2 aR; uniform mat4 uPV; uniform vec3 uKde; out vec2 vR,vS;
void main(){ vR=aR; vec3 p=uKde+vec3(aR.x,0.,aR.y)*${POLOMER.toFixed(1)}; vS=p.xz; gl_Position=uPV*vec4(p,1.); }`;
const F_ZEM = `${HLAVICKA}
in vec2 vR,vS; out vec4 ven; uniform sampler2D uSum; uniform float uCas,uKryti; uniform vec2 uSmer; uniform float uVzadu;
void main(){
  float vpred=dot(vR,uSmer),bok=vR.x*uSmer.y-vR.y*uSmer.x;
  float d=length(vec2(bok/${BOK.toFixed(2)},vpred/(vpred>0.?${PREDEK.toFixed(2)}:uVzadu))); if(d>=1.) discard;
  float s=texture(uSum,vS*.10+vec2(uCas*.022,-uCas*.015)).r*.6+texture(uSum,vS*.24-vec2(uCas*.03,uCas*.02)).r*.4;
  float a=smoothstep(.22,.70,s+.50-d*.62)*(1.-smoothstep(.45,1.,d))*uKryti;
  float hreben=smoothstep(.45,.85,s); ven=vec4(mix(vec3(.008,.005,.006),vec3(.095,.048,.043),hreben*hreben)*a,a);
}`;

// opakovatelný měkký šum 128 × 128 (čtyři zjemnění), roztažený na celý rozsah; losuje se vždy stejně, ať je kouř po každém načtení stejně hustý
function sum(gl) {
  const n = 128,
    d = new Float32Array(n * n);
  let semeno = 7;
  const nahoda = () => (semeno = (semeno * 16807) % 2147483647) / 2147483647;
  for (let m = 4, sila = 1; m <= 32; m *= 2, sila *= 0.52) {
    const b = Float32Array.from({ length: m * m }, nahoda),
      hl = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const X = (x * m) / n,
          Y = (y * m) / n,
          i = X | 0,
          j = Y | 0,
          u = hl(X - i),
          w = hl(Y - j),
          i2 = (i + 1) % m,
          j2 = ((j + 1) % m) * m;
        d[y * n + x] += sila * ((b[j * m + i] * (1 - u) + b[j * m + i2] * u) * (1 - w) + (b[j2 + i] * (1 - u) + b[j2 + i2] * u) * w);
      }
  }
  let min = Infinity,
    max = -Infinity;
  for (const a of d) {
    if (a < min) min = a;
    if (a > max) max = a;
  }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    n,
    n,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    Uint8Array.from(d, a => ((a - min) / (max - min)) * 255)
  );
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return t;
}

export function novaMlha(gl) {
  const chomace = program(gl, V, F),
    zem = program(gl, V_ZEM, F_ZEM),
    textura = sum(gl),
    data = new Float32Array(POCET * 8),
    buf = gl.createBuffer(),
    vao = gl.createVertexArray(),
    kdeZem = [0, 0.32, 0],
    smer = [0, 1]; // kam Balrog kouká
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (let i = 3; i < data.length; i += 8) data[i] = -99;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  for (const i of [1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let dalsi = 0,
    dluh = 0,
    cas = 0,
    nova = true,
    kryti = 1,
    uhel = 0, // natočení mlhy, plynule dojíždí za Balrogem
    vzadu = VZADU;
  // jeden chomáč někde u těla; vic = jak dávno vznikl (s)
  const chomac = (k, vic) => {
    const o = dalsi * 8,
      a = Math.random() * Math.PI * 2,
      r = 0.4 + Math.random() * 1.1,
      vys = Math.random() ** 1.4 * 3.8,
      bok = Math.sin(a) * r * 1.9 * BOK,
      dopredu = Math.cos(a) * r * 0.8 - 0.35, // víc za zády
      vpred = dopredu * (dopredu > 0 ? PREDEK : vzadu),
      s = Math.sin(k.uhel),
      c = Math.cos(k.uhel);
    data[o] = k.x + c * bok + s * vpred - k.vx * vic;
    data[o + 1] = k.y + 0.25 + vys;
    data[o + 2] = k.z - s * bok + c * vpred - k.vz * vic;
    data[o + 3] = cas - vic;
    const odplouva = dopredu > 0 ? 0 : vpred; // dopředu se nerozlévá
    data[o + 4] = (c * bok + s * odplouva) * 0.55 + k.vx * 0.15; // rozlévá se od těla a kus ho běh strhne s sebou
    data[o + 5] = 0.25 + Math.random() * 0.75;
    data[o + 6] = (-s * bok + c * odplouva) * 0.55 + k.vz * 0.15;
    data[o + 7] = Math.random();
    dalsi = (dalsi + 1) % POCET;
  };
  return {
    textura, // kreslí z ní i barevný kouř vybavení (zare.js)
    // k = stav kola, pul = slabší telefon
    krok(k, dt, pul) {
      if (nova) {
        nova = false;
        kdeZem[0] = k.x;
        kdeZem[2] = k.z;
        uhel = k.uhel;
        for (let i = pul ? 24 : 48; i > 0; i--) chomac(k, (i / (pul ? 24 : 48)) * ZIVOT); // začíná už zahalený
      }
      cas += dt;
      // za běhu závoj nezůstává daleko vzadu: Balrog ho strhává s sebou a kouř rychleji mizí
      const b = Math.min(1, Math.hypot(k.vx, k.vz) / 6);
      if (b > 0.02 && dt)
        for (let o = 0; o < data.length; o += 8) {
          data[o] += k.vx * dt * 0.5;
          data[o + 2] += k.vz * dt * 0.5;
          data[o + 3] -= dt * b * 1.3;
        }
      const f = 1 - Math.exp(-dt * 9);
      kdeZem[0] += (k.x - kdeZem[0]) * f; // mlha u země za ním kousek zaostává
      kdeZem[2] += (k.z - kdeZem[2]) * f;
      const zbyva = k.uhel - uhel;
      uhel += Math.atan2(Math.sin(zbyva), Math.cos(zbyva)) * (1 - Math.exp(-dt * 6)); // kratší stranou, bez přeskočení
      smer[0] = Math.sin(uhel);
      smer[1] = Math.cos(uhel);
      vzadu += (VZADU + (1 - VZADU) * b - vzadu) * (1 - Math.exp(-dt * 3));
      kryti = 1 / (1 + k.y * 0.6);
      dluh = Math.min(6, dluh + dt * (17 + 21 * b) * (pul ? 0.5 : 1));
      for (; dluh >= 1; dluh--) chomac(k, Math.random() * dt);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    },
    // pred = false: před kreslením těla, true: po něm
    kresli(kam, pred) {
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.bindVertexArray(vao);
      if (pred && !this.bezZeme) {
        gl.useProgram(zem.p);
        gl.uniformMatrix4fv(zem.u.uPV, false, kam.PV);
        gl.uniform3fv(zem.u.uKde, kdeZem);
        gl.uniform2fv(zem.u.uSmer, smer);
        gl.uniform1f(zem.u.uVzadu, vzadu);
        gl.uniform1i(zem.u.uSum, 0);
        gl.uniform1f(zem.u.uCas, cas);
        gl.uniform1f(zem.u.uKryti, ZEM * kryti);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const { p, u } = chomace;
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uPV, false, kam.PV);
      gl.uniform3fv(u.uPrava, kam.prava);
      gl.uniform3fv(u.uNahoru, kam.nahoru);
      gl.uniform1i(u.uSum, 0);
      gl.uniform1f(u.uCas, cas);
      gl.uniform1f(u.uKryti, pred ? HUSTOTA * PRED : HUSTOTA);
      gl.uniform1f(u.uStrop, pred ? 2.4 : 6);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, POCET);
      if (pred) return;
      gl.disable(gl.BLEND); // tělo postavy se kreslí plné
      gl.depthMask(true);
    }
  };
}
