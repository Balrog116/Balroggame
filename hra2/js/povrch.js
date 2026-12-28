/* Povrchy (kámen, zem, dřevo, kov, látka, listí, kůže…): textury z modely/povrch/ (počítá je 3d/textury/povrchy.py) složené do dvou polí
   a společné kousky shaderů: nanesení povrchu na tvar bez UV (ze tří stran), stín ze stínové mapy (stiny.js) a odlesk podle drsnosti.
   Používá je misto.js (stavby, zem) a sin.js (nepřátelé). */
import { pulka } from './vykon.js';
import { BUILD } from './verze.js';

const JMENA = ['skala', 'kvadry', 'kvadry_hladke', 'hladky', 'dlazba', 'hlina', 'trava', 'snih', 'popel', 'drevo', 'kura', 'kov', 'latka', 'listi', 'kuze', 'zlato',
    // 16–23 karty s průhledností (3d/textury/karty.py), 24–26 další povrchy; 30 = krajina a 31 = sklo v oknech jsou jen v misto.js
    'vetev_list', 'vetev_jehl', 'vetvicky', 'rakos', 'kapradi', 'lisejnik', 'brectan', 'pavucina', 'mech', 'bahno', 'sindel'],
  DLAZDICE = [4, 4.2, 3.4, 2.6, 4.4, 2.4, 1.6, 3, 3.6, 1.3, 1.5, 1.1, 0.55, 1.2, 0.5, 0.75, 1, 1, 1, 1, 1, 1, 1, 1, 1.1, 3, 2.4], // m, stejně jako v povrchy.py a karty.py
  VEL = 512;
const BARVY = 8, // jednotky textur, které už nikdo jiný nepoužívá
  TVARY = 9;
export const STIN = 10;

/* povrch(m, vlakno, p, n, w) nanese povrch m na bod p (m, osy dílu) s normálou n.
   vlakno: kterým směrem jdou léta dřeva (0 svisle, 1 podél x, 2 podél z). Výsledek: pB násobek barvy, pN normála, pV výška, pD drsnost, pA zastínění spár. */
export const POVRCH = `
uniform mediump sampler2DArray uBarvy,uTvary; uniform float uJednou;
const float DL[${DLAZDICE.length}]=float[${DLAZDICE.length}](${DLAZDICE.map(d => (1 / d).toFixed(4)).join()});
vec3 pB,pN; float pV,pD,pA;
void pVrstva(float m,vec2 uv,vec2 a,vec2 b,vec3 T,vec3 S,float w){
  vec4 c=textureGrad(uBarvy,vec3(uv,m),a,b),t=textureGrad(uTvary,vec3(uv,m),a,b); vec2 k=t.xy*2.-1.;
  pB+=c.rgb*c.rgb*2.*w; pV+=c.a*w; pN+=(T*k.x+S*k.y)*w; pD+=t.z*w; pA+=t.w*w; }
void povrch(int m,int vlakno,vec3 p,vec3 n,float mer,float sila){
  float k=DL[m]*mer; p*=k; vec3 a=dFdx(p),b=dFdy(p),w=abs(n); w*=w; w*=w; w/=w.x+w.y+w.z; if(uJednou>.5||dot(a,a)+dot(b,b)>5e-5) w=step(max(w.x,max(w.y,w.z)),w); else w=max(w-.17,0.); // z dálky stačí jedna strana
  w/=w.x+w.y+w.z;
  pB=vec3(0.); pN=vec3(0.); pV=pD=pA=0.; float l=float(m); const vec3 X=vec3(1.,0.,0.),Y=vec3(0.,1.,0.),Z=vec3(0.,0.,1.);
  if(w.x>0.){ if(vlakno==2) pVrstva(l,p.yz,a.yz,b.yz,Y,Z,w.x); else pVrstva(l,p.zy,a.zy,b.zy,Z,Y,w.x); }
  if(w.y>0.){ if(vlakno==1) pVrstva(l,p.zx,a.zx,b.zx,Z,X,w.y); else pVrstva(l,p.xz,a.xz,b.xz,X,Z,w.y); }
  if(w.z>0.){ if(vlakno==1) pVrstva(l,p.yx,a.yx,b.yx,Y,X,w.z); else pVrstva(l,p.xy,a.xy,b.xy,X,Y,w.z); }
  pN=normalize(n+pN*sila); }
// jemná struktura zblízka: tentýž povrch čtyřikrát menší, jen sklony a spáry
void jemne(int m,vec3 p,vec3 n,float sila){ vec3 w=abs(n); p*=DL[m]*4.3; vec2 u=w.y>w.x&&w.y>w.z?p.xz:w.x>w.z?p.zy:p.xy; vec4 t=texture(uTvary,vec3(u,float(m))); vec2 k=(t.xy*2.-1.)*sila;
  pN=normalize(pN+(w.y>w.x&&w.y>w.z?vec3(k.x,0.,k.y):w.x>w.z?vec3(0.,k.y,k.x):vec3(k.x,k.y,0.))); pA*=mix(1.,t.w,min(1.,sila*1.4)); }
`;
// stín slunce, měsíce nebo výhně: 0 = ve stínu, 1 = na světle. uStinP = [natočení vzorků, síla, dosah v m, velikost bodu mapy]
export const STINY = `
uniform highp sampler2DShadow uStin; uniform mat4 uStinM; uniform vec4 uStinP;
float stin(vec3 p,vec3 n,vec3 l){
  if(uStinP.y<.01) return 1.;
  vec3 q=(uStinM*vec4(p+n*.09+l*.05,1.)).xyz; float d=max(abs(q.x),abs(q.y)); if(d>1.||abs(q.z)>1.) return 1.;
  q=q*.5+.5; float s=0.,u=6.283*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); vec2 r=vec2(cos(u),sin(u))*uStinP.w; int k=uStinP.x>.5?5:2;
  for(int i=0;i<k;i++){ s+=texture(uStin,vec3(q.xy+r*(.55+.42*float(i)),q.z)); r=vec2(-.737*r.x-.676*r.y,.676*r.x-.737*r.y); }
  return mix(1.,s/float(k),uStinP.y*smoothstep(1.,.82,d)); }
// odlesk: d = drsnost 0–1, f = odrazivost zblízka
vec3 odlesk(vec3 n,vec3 o,vec3 l,float d,vec3 f){ vec3 h=normalize(l+o); float e=exp2(10.*(1.-d)+1.),b=max(dot(n,l),0.),x=1.-max(dot(l,h),0.); x*=x*x*x*x; return (f+(1.-f)*x)*pow(max(dot(n,h),0.),e)*(e+4.)*.10*b; }
`;

export function novyPovrch(gl) {
  const novePole = (vel, hladin, zatim, ostrost = 2) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, hladin, gl.RGBA8, vel, vel, JMENA.length);
    if (zatim) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 1, 1, JMENA.length, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(JMENA.flatMap(() => zatim)));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, hladin > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an && hladin > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, pulka() ? 2 : ostrost);
    return t;
  };
  const drz = (b, t) => {
    gl.activeTexture(gl.TEXTURE0 + BARVY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, b);
    gl.activeTexture(gl.TEXTURE0 + TVARY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.activeTexture(gl.TEXTURE0);
  };
  gl.activeTexture(gl.TEXTURE0 + BARVY); // ať se nepřepíše, co je zrovna navázané jinde
  const b0 = novePole(1, 1, [180, 180, 180, 180]),
    t0 = novePole(1, 1, [128, 128, 200, 255]);
  drz(b0, t0);
  // políčka obrázku → barva + výška | sklony + drsnost + zastínění
  async function nacti() {
    const vel = pulka() ? VEL / 2 : VEL,
      platno = Object.assign(document.createElement('canvas'), { width: vel * 3, height: vel * 2 }),
      c = platno.getContext('2d', { willReadFrequently: true }),
      vrstvy = await Promise.all(
        JMENA.map(async j => {
          const r = await fetch('modely/povrch/' + j + '.webp?v=' + BUILD);
          if (!r.ok) throw new Error('povrch ' + j + ' ' + r.status);
          return r.blob();
        })
      );
    gl.activeTexture(gl.TEXTURE0 + BARVY);
    const hladin = Math.log2(vel) + 1,
      B = novePole(vel, hladin, null, 4),
      T = novePole(vel, hladin),
      d1 = new Uint8Array(vel * vel * 4),
      d2 = new Uint8Array(vel * vel * 4);
    drz(b0, t0);
    for (let i = 0; i < vrstvy.length; i++) {
      const im = await createImageBitmap(vrstvy[i]);
      c.drawImage(im, 0, 0, vel * 3, vel * 2);
      im.close();
      const D = c.getImageData(0, 0, vel * 3, vel * 2).data,
        radek = vel * 12,
        dolu = radek * vel;
      for (let y = 0, o = 0; y < vel; y++)
        for (let x = 0; x < vel; x++, o += 4) {
          const q = y * radek + x * 4;
          d1[o] = D[q];
          d1[o + 1] = D[q + 1];
          d1[o + 2] = D[q + 2];
          d1[o + 3] = D[q + vel * 4];
          d2[o] = D[q + dolu];
          d2[o + 1] = D[q + dolu + vel * 4];
          d2[o + 2] = D[q + vel * 8];
          d2[o + 3] = D[q + dolu + vel * 8];
        }
      gl.activeTexture(gl.TEXTURE0 + BARVY);
      for (const [t, d] of [[B, d1], [T, d2]]) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, vel, vel, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
      }
      drz(b0, t0);
    }
    gl.activeTexture(gl.TEXTURE0 + BARVY);
    for (const t of [B, T]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    drz(B, T);
    gl.deleteTexture(b0);
    gl.deleteTexture(t0);
  }
  return {
    hotovo: nacti(),
    // napojí textury do právě zapnutého programu
    uniformy(u) {
      gl.uniform1i(u.uBarvy, BARVY);
      gl.uniform1i(u.uTvary, TVARY);
      gl.uniform1f(u.uJednou, pulka() ? 1 : 0);
    }
  };
}
