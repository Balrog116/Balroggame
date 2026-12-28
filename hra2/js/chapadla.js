/* Ohebná chapadla (Hlídač ve vodě): pohyb a tvar pro kreslení. Chapadlo je řetěz KUSU dílků; každý dílek má směr, který se jako pružina žene
   za cílovou pózou a směrem ke špičce se opožďuje, takže chapadlo švihá jako bič a nikdy se nenatáhne. Síť modely/nep/chapadlo.json je rovná
   a podél řetězu ji ohne shader V_CHAPADLO (sin.js). Kdy co dělá, řídí hlidac.js. */
export const KUSU = 12;
const DELKA = 2.85, // m modelu (3d/nepratele/hlidac.py), za ní už jsou jen prsty
  B = KUSU + 1;

export const V_CHAPADLO = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aB; layout(location=3) in float aC; layout(location=10) in vec2 aU;
uniform mat4 uPV; uniform float uVel; uniform vec4 uBod[${B}]; uniform vec3 uBok[${B}],uJas;
out vec3 vP,vN,vR,vM,vX,vY; out vec2 vU; out vec4 vB; flat out vec3 vL; flat out int vMt;
void main(){
  float t=clamp(aP.y/${DELKA.toFixed(2)},0.,1.)*${KUSU}.; int i=int(min(floor(t),${KUSU - 1}.)); float f=t-float(i);
  vec4 b=uBod[i],c=uBod[i+1],a=i>0?uBod[i-1]:2.*b-c,d=i<${KUSU - 1}?uBod[i+2]:2.*c-b;
  vec3 m=.5*(c.xyz-a.xyz),n=.5*(d.xyz-b.xyz); float g=f*f,h=g*f;
  vec3 C=(2.*h-3.*g+1.)*b.xyz+(h-2.*g+f)*m+(3.*g-2.*h)*c.xyz+(h-g)*n,T=normalize((6.*g-6.*f)*b.xyz+(3.*g-4.*f+1.)*m+(6.*f-6.*g)*c.xyz+(3.*g-2.*f)*n);
  vec3 X=mix(uBok[i],uBok[i+1],f); X=normalize(X-T*dot(X,T)); vec3 Z=cross(X,T); float w=mix(b.w,c.w,f)*uVel;
  vP=C+T*max(0.,aP.y-${DELKA.toFixed(2)})*uVel+(X*aP.x+Z*aP.z)*w; vN=normalize(X*aN.x+T*aN.y+Z*aN.z); vR=aP; vM=aN.xyz; vX=X; vY=T; vU=aU;
  vB=vec4(aB.rgb*aB.rgb,aB.a); vL=uJas; vMt=0; gl_Position=uPV*vec4(vP,1.);
}`;

const hl = x => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
// vel = zvětšení sítě, tloustka = násobek tloušťky; uhel = kam se kouká
export function noveChapadlo(x, z, vel, tloustka = 1) {
  const c = {
    x, z, y: -1, vel, tloustka, uhel: 0, faze: Math.random() * 6.28,
    dil: (DELKA * vel) / KUSU,
    delka: DELKA * vel,
    body: new Float32Array(B * 4), // x, y, z, tloušťka
    bok: new Float32Array(B * 3),
    smer: new Float32Array(KUSU * 3),
    rych: new Float32Array(KUSU * 3),
    chce: new Float32Array(KUSU * 3),
    vynor: 0, // 0 pod hladinou, 1 venku
    hit: 0,
    hori: 0,
    poza: 'klid',
    t: 0 // s od začátku pózy
  };
  for (let i = 0; i < KUSU; i++) c.smer[i * 3 + 1] = 1;
  return c;
}
export const polomer = (c, i) => (0.15 * Math.pow(1 - i / KUSU, 0.8) + 0.026) * c.vel * c.tloustka;
const dejSmer = (c, i, sklon, uhel) => {
  const s = Math.sin(sklon);
  c.chce[i * 3] = s * Math.sin(uhel);
  c.chce[i * 3 + 1] = Math.cos(sklon);
  c.chce[i * 3 + 2] = s * Math.cos(uhel);
};
/* pózy: i-tý dílek, s = 0–1 podél chapadla, t = s od začátku pózy */
const POZY = {
  // houpe se nad vodou, špičku má stočenou k Balrogovi
  klid(c, i, s, t, cas) {
    dejSmer(c, i, -0.55 * Math.sin(s * 3) + 2.5 * Math.pow(s, 2.4) + 0.24 * Math.sin(cas * 1.35 + c.faze - s * 4.2), c.uhel + 0.55 * Math.sin(cas * 0.8 + c.faze * 2 - s * 2.6));
  },
  // napřáhne se dozadu, pak se celou délkou zřítí na zem
  napreh: (c, i, s, t, cas) => dejSmer(c, i, -0.12 - 1.25 * s + 0.05 * Math.sin(cas * 22 + s * 9), c.uhel),
  plesk: (c, i) => dejSmer(c, i, [0.25, 0.85, 1.4, 1.66][Math.min(3, i)] - (i > 6 ? 0.06 : 0), c.uhel),
  // švih těsně nad zemí: nejdřív se stáhne ke straně, pak přejede obloukem (c.strana ±1)
  stah: (c, i, s) => dejSmer(c, i, [0.2, 0.8, 1.4, 1.52][Math.min(3, i)] - 0.25 * s, c.uhel - c.strana * (1.25 + 0.9 * s)),
  svih: (c, i, s, t) => dejSmer(c, i, [0.2, 0.8, 1.4, 1.57][Math.min(3, i)], c.uhel + c.strana * (-1.6 + 3.3 * hl((t - s * 0.16) / 0.62))),
  // ovine se kolem bodu c.kolem [x, y, z]
  ovij(c, i) {
    const [kx, ky, kz] = c.kolem,
      dx = kx - c.x,
      dz = kz - c.z,
      d = Math.hypot(dx, dz) || 1,
      u = Math.atan2(dx, dz),
      konec = KUSU - 5,
      kus = Math.max(1, Math.hypot(d, ky - c.y)),
      vys = Math.sqrt(Math.max(0.5, (konec * c.dil) ** 2 - kus * kus)) * 0.62,
      bod = j => {
        if (j <= konec) {
          const q = j / konec;
          return [c.x + dx * q * (1 - 1.1 / d), c.y + (ky - c.y) * q + vys * 4 * q * (1 - q) * 0.75, c.z + dz * q * (1 - 1.1 / d)];
        }
        const a = u + Math.PI + (j - konec) * 1.35;
        return [kx + Math.sin(a) * 1.15, ky - (j - konec) * 0.3, kz + Math.cos(a) * 1.15];
      },
      a = bod(i),
      b = bod(i + 1),
      q = [0, 1, 2].map(j => b[j] - a[j]),
      l = Math.hypot(...q) || 1;
    for (let j = 0; j < 3; j++) c.chce[i * 3 + j] = q[j] / l;
  },
  // useknuté: divoce sebou mlátí
  agonie: (c, i, s, t, cas) => dejSmer(c, i, 0.3 + 1.5 * s + 1.3 * s * Math.sin(cas * 15 + s * 7), c.uhel + 1.7 * s * Math.sin(cas * 12 + c.faze - s * 5))
};
const TUHOST = { klid: 5, napreh: 9, plesk: 26, stah: 10, svih: 24, ovij: 15, agonie: 20 };
const Z = [0, 0, 0];
export function ohniChapadlo(c, dt, cas) {
  c.t += dt;
  const { smer, rych, chce, body, bok } = c,
    f = POZY[c.poza],
    n = Math.max(1, Math.ceil(dt / 0.014)),
    h = dt / n;
  for (let i = 0; i < KUSU; i++) f(c, i, (i + 0.5) / KUSU, c.t, cas);
  for (let i = 0; i < KUSU; i++) {
    const w = TUHOST[c.poza] * (1.15 - (0.5 * i) / KUSU),
      j = i * 3;
    for (let q = 0; q < n; q++) for (let a = j; a < j + 3; a++) smer[a] += (rych[a] += (w * w * (chce[a] - smer[a]) - 1.35 * w * rych[a]) * h) * h;
    const l = Math.hypot(smer[j], smer[j + 1], smer[j + 2]) || 1;
    for (let a = j; a < j + 3; a++) smer[a] /= l;
  }
  // řetěz bodů od kořene; pod zem se nezaboří, jen kořen je pod hladinou
  let x = c.x,
    y = c.y - (1 - hl(c.vynor)) * (c.delka + 1.5),
    z = c.z;
  Z[0] = Math.sin(c.uhel);
  Z[1] = 0;
  Z[2] = Math.cos(c.uhel);
  for (let i = 0; i < B; i++) {
    const j = Math.min(i, KUSU - 1) * 3,
      tx = smer[j],
      ty = smer[j + 1],
      tz = smer[j + 2],
      o = Z[0] * tx + Z[1] * ty + Z[2] * tz;
    body[i * 4] = x;
    body[i * 4 + 1] = i > 2 && c.vynor >= 1 ? Math.max(polomer(c, i) * 0.7, y) : y;
    body[i * 4 + 2] = z;
    body[i * 4 + 3] = c.tloustka;
    // strana s přísavkami se nese podél chapadla, aby se nekroutilo
    Z[0] -= tx * o;
    Z[1] -= ty * o;
    Z[2] -= tz * o;
    const l = Math.hypot(...Z);
    if (l > 0.02) (Z[0] /= l), (Z[1] /= l), (Z[2] /= l);
    bok[i * 3] = ty * Z[2] - tz * Z[1];
    bok[i * 3 + 1] = tz * Z[0] - tx * Z[2];
    bok[i * 3 + 2] = tx * Z[1] - ty * Z[0];
    x += tx * c.dil;
    y = body[i * 4 + 1] + ty * c.dil;
    z += tz * c.dil;
  }
}
// nejbližší místo chapadla k bodu do výšky vys: [x, y, z, vzdálenost, index]
const NEJ = [0, 0, 0, 0, 0];
export function nejblizBod(c, px, pz, vys = 4) {
  NEJ[3] = 1e9;
  for (let i = 0; i < KUSU; i++)
    for (let u = 0; u < 1; u += 0.5) {
      const j = i * 4,
        x = c.body[j] + (c.body[j + 4] - c.body[j]) * u,
        y = c.body[j + 1] + (c.body[j + 5] - c.body[j + 1]) * u,
        z = c.body[j + 2] + (c.body[j + 6] - c.body[j + 2]) * u,
        d = Math.hypot(x - px, z - pz);
      if (y < vys && y > -0.6 && d < NEJ[3]) (NEJ[0] = x), (NEJ[1] = y), (NEJ[2] = z), (NEJ[3] = d), (NEJ[4] = i);
    }
  if (NEJ[3] > 1e8) (NEJ[0] = c.x), (NEJ[1] = 0), (NEJ[2] = c.z), (NEJ[3] = Math.hypot(c.x - px, c.z - pz)), (NEJ[4] = 0);
  return NEJ;
}
