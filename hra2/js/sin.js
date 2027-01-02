/* Lokace a nepřátelé: kreslení. Tvary nepřátel jsou v modely/nep/*.json (3d/nepratele/lide.py, zver.py), troll v modely/troll.json s vlastními texturami kůže,
   místa v modely/mista (kreslí je misto.js). Povrch (kůže, kov, látka…) dodá povrch.js, stíny stiny.js.
   Levné pro telefon: každý druh nepřítele je jedno volání a klouby ohýbá grafická karta (každý bod ví, ke které části těla patří; pózu počítá nepratele.js);
   dál od kamery má jednodušší tvar (DETAIL, SLITI). */
import { V_CHAPADLO } from './chapadla.js';
import { vyskaV, zvedni } from './vyska.js';
import { bajty, novaMista } from './misto.js';
import { DOLADENI, MLHA, program } from './model.js';
import { POVRCH, STINY } from './povrch.js';
import { POZA } from './utoky.js';
import { serad } from './poradi.js';
import { BUILD } from './verze.js';
import { pulka } from './vykon.js';

export const MAX_SKRETU = 40;
const DETAIL = [7, 18], // m od kamery, odkud se nepřátelé kreslí jednodušší a odkud hrubí (na telefonu blíž)
  SLITI = [0.034, 0.085], // m, jak blízké body se při tom slijí
  TMA = [0, 0, 0],
  MORIA = { klic: [2.1, 1.75, 1.6], smerN: [-0.41, 0.73, 0.55], okoli: [0.8, 0.62, 0.6], ohen: [1, 0.42, 0.14], mlha: MLHA.split(',').map(Number), dal: 46 }; // světlo na nepřátele v Morii; nová místa mají své (mista.js)
const NA_SKRETA = 24, // čísel na skřeta: x, y, z, úhel | zásah, hoří, světlo, pád | 16 čísel pózy
  BOD = 0.37, // m na jeden bod předem spočítaného světla na zemi
  DALEKO = 60, // vzdálenější místnosti se nekreslí (stejně by zmizely ve tmě)
  PLAMENU = 7, // na jedno ohniště
  BARVA = 5, // jednotky textur jen pro trolla: barva se stíny, vrásky (normály), jemné zrno kůže
  VRASKY = 6,
  KUZE = 7;

export const nactiSin = (url, signal) =>
  fetch(url, { signal }).then(r => {
    if (!r.ok) throw new Error('síň ' + r.status);
    return r.json();
  });
// světlo všech ohnišť v místě (n = kam plocha kouká, jinak ze všech stran)
export function svetloOhnu(ohne, x, y, z, n) {
  let s = 0;
  for (const [ox, oz] of ohne) {
    const dx = ox - x,
      dy = 1.9 - y,
      dz = oz - z,
      d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 400) continue;
    s += (n ? Math.max(0.12, 0.2 + (0.8 * (n[0] * dx + n[1] * dy + n[2] * dz)) / Math.sqrt(d2)) : 0.7) / (1 + d2 / 7);
  }
  return s;
}

const HLAVA = `#version 300 es
precision highp float;`;
const V_SIN = `${HLAVA}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; layout(location=3) in float aS;
uniform mat4 uPV; out vec3 vP; flat out vec4 vB; out vec2 vS;
void main(){ vP=aP; vB=vec4(aB.rgb*aB.rgb,aB.a); vS=vec2(max(dot(aN,vec3(-.41,.73,.55)),0.)*.55+.32+.18*aN.y,aS); gl_Position=uPV*vec4(aP,1.); }`;
// co stojí mezi kamerou a Balrogem, se rozpustí, ať je na něj vidět
const F_SIN = `${HLAVA}
in vec3 vP; flat in vec4 vB; in vec2 vS; out vec4 ven; uniform vec3 uOko,uCil; uniform float uCas;
${DOLADENI}
void main(){
  vec3 d=uCil-uOko; float t=dot(vP-uOko,d)/dot(d,d);
  if(t<.86){ float r=length(vP-uOko-d*t); if(r<2.9&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<smoothstep(2.9,1.9,r)) discard; }
  float m=1.+.07*sin(uCas*9.+vP.x*.6)+.05*sin(uCas*15.7+vP.z*.6);
  vec3 c=vB.rgb*(vS.x*vec3(.80,.62,.60)*smoothstep(17.,1.,vP.y)+vS.y*6.*m*vec3(1.,.36,.10));
  if(vB.a>.5) c=vB.rgb*1.5*m;
  float f=1.-exp(-pow(length(vP-uOko)/46.,2.));
  ven=vec4(dolad(mix(c,vec3(${MLHA}),f)),1.);
}`;
// póza (nepratele.js) je v aK–aN: trup a hlava | ruce | lokty a stehna | kolena a posun; otočka celého těla je už v úhlu aI.w
const V_SKRET = `${HLAVA}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aB; layout(location=3) in float aC;
layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; layout(location=6) in vec4 aK; layout(location=7) in vec4 aL; layout(location=8) in vec4 aM; layout(location=9) in vec4 aO; layout(location=10) in vec2 aU;
uniform mat4 uPV; uniform vec3 uKl[10],uOko,uBal; uniform float uVel,uPredni,uKridla,uNaBok; out vec3 vP,vN; out vec3 vR,vM,vX,vY; out vec2 vU; out vec4 vB; flat out vec3 vL; flat out int vMt;
vec3 p,n,ex,ey; // ex, ey = kam se natočily osy těla, podle nich se natočí vrásky z textury
void ohni(vec3 k,float u){ float s=sin(u),c=cos(u); p-=k; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); p+=k; n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); ex.yz=vec2(c*ex.y-s*ex.z,s*ex.y+c*ex.z); ey.yz=vec2(c*ey.y-s*ey.z,s*ey.y+c*ey.z); }
void toc(vec3 k,float u){ float s=sin(u),c=cos(u); p-=k; p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); p+=k; n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); ex.xz=vec2(c*ex.x+s*ex.z,-s*ex.x+c*ex.z); ey.xz=vec2(c*ey.x+s*ey.z,-s*ey.x+c*ey.z); }
void valej(vec3 k,float u){ float s=sin(u),c=cos(u); p-=k; p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p+=k; n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); }
void main(){
  if(uPredni<1.5&&(dot(aI.xz-uBal.xz,uOko.xz-uBal.xz)>0.?1.:0.)!=uPredni){ gl_Position=vec4(2.,2.,2.,1.); return; }
  p=aP; n=aN.xyz; vR=aP; vM=n; vU=aU; ex=vec3(1.,0.,0.); ey=vec3(0.,1.,0.); float w=aN.w; int d=int(aC+.5); vMt=d>>4; d&=15; float pad=aJ.w;
  if(d>=4&&d<8){
    if(d>=6) ohni(uKl[d],(d==6?aO.x:aO.y)*w);
    ohni(uKl[d>=6?d-2:d],(d==4||d==6)?aM.z:aM.w);
  } else {
    if(uKridla>.5&&d!=0&&d!=1){ float z=d==2||d==8?-1.:1.; if(d>=8) valej(uKl[d],z*(d==8?aM.x:aM.y)*w); int r=d>=8?d-6:d; float u=r==2?aL.x:aL.z; valej(uKl[r],z*u); toc(uKl[r],r==2?aL.y:aL.w); }
    else {
    if(d>=8) ohni(uKl[d],(d==8?aM.x:aM.y)*w);
    if(d==2||d==8){ ohni(uKl[2],aL.x); toc(uKl[2],aL.y); }
    if(d==3||d==9){ ohni(uKl[3],aL.z); toc(uKl[3],aL.w); }
    }
    if(d==1){ ohni(uKl[1],aK.w*w); toc(uKl[1],-.75*aK.y*w); }
    toc(uKl[0],aK.y);
    float s=sin(aK.z),c=cos(aK.z); p-=uKl[0]; p.xy=vec2(c*p.x+s*p.y,-s*p.x+c*p.y); p+=uKl[0]; n.xy=vec2(c*n.x+s*n.y,-s*n.x+c*n.y); ex.xy=vec2(c*ex.x+s*ex.y,-s*ex.x+c*ex.y); ey.xy=vec2(c*ey.x+s*ey.y,-s*ey.x+c*ey.y);
    ohni(uKl[0],aK.x);
  }
  p.yz+=aO.zw;
  if(uNaBok>.5){ float u=1.5*pad,s=sin(u),c=cos(u); p.xy=vec2(c*p.x+s*p.y,-s*p.x+c*p.y); n.xy=vec2(c*n.x+s*n.y,-s*n.x+c*n.y); p.y+=.34*pad; }
  else { ohni(vec3(0.),-1.5*pad); p.y+=.17*abs(pad); } p*=uVel;
  toc(vec3(0.),aI.w);
  p+=aI.xyz; vP=p; vN=n; vX=ex; vY=ey; vB=vec4(aB.rgb*aB.rgb,aB.a); vL=aJ.xyz; gl_Position=uPV*vec4(p,1.);
}`;
// do stínové mapy stačí hloubka
const F_SKRET_STIN = `${HLAVA}
in vec4 vB; void main(){}`;
const F_SKRET = `${HLAVA}
flat in int vMt; uniform float uVel;
in vec3 vP,vN,vR,vM,vX,vY; in vec2 vU; in vec4 vB; flat in vec3 vL; out vec4 ven; uniform vec3 uOko,uBal; uniform sampler2D uKuze,uBarva,uVrasky; uniform float uHladka,uMlhaD,uDuch; uniform vec3 uKlic,uSmer,uOkoli,uOhen,uMlhaB,uZareB,uZareS; vec3 vS=vec3(0.); const float SKLON=40.;
${DOLADENI}
${POVRCH}
${STINY}
void main(){
  vec3 n=normalize(vN),o=normalize(uOko-vP),k=uBal-vP; float d2=dot(k,k),lesk=0.,ao=1.; vec3 zakl=vB.rgb,N=n; float st=stin(vP,N,uSmer);
  if(uDuch>.5&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>.38+.5*pow(1.-max(dot(normalize(vN),o),0.),1.5)) discard;
  if(uHladka>2.5){ // postavy s vlastní texturou (platno.py): barva, normála v klidové póze, lesk = drsnost, kov, stín (nad 0,88 žhne)
    vec3 q=texture(uVrasky,vU).xyz*2.-1.,b=texture(uBarva,vU).rgb,L=texture(uKuze,vU).rgb; bool vlas=vB.a<.5; zakl=b*b*vB.rgb*(vlas?1.8:1.); ao=min(1.,L.b/.8); float kov=L.g,dr=clamp(L.r,.2,1.);
    if(vlas){ vec3 a=dFdx(vP),e=dFdy(vP); vec2 s=dFdx(vU),t=dFdy(vU); float d=s.x*t.y-t.x*s.y; if(abs(d)>1e-12){ vec3 x=normalize((a*t.y-e*s.y)/d),y=normalize((e*s.x-a*t.x)/d); n=normalize(n*max(q.z,.3)+x*q.x+y*q.y); } }
    else n=normalize(vX*q.x+vY*q.y+cross(vX,vY)*q.z);
    float zar=vlas?0.:smoothstep(.86,.95,L.b); vec3 f0=mix(vec3(.045),zakl*1.4+.03,kov),syt=zakl;
    vS=(odlesk(n,o,normalize(k),dr,f0)*vec3(3.4,1.25,.42)*1.8/(1.+d2*.07)+odlesk(n,o,uSmer,dr,f0)*uKlic*st*2.2)*ao;
    vec3 rr=reflect(-o,n); float od=smoothstep(-.6,.9,rr.y);
    zakl=mix(zakl,zakl*(.13+uOkoli*(1.25*od*od+.12)+uKlic*pow(max(dot(rr,uSmer),0.),6.)*.55*st+uOhen*vL.z*2.*od)+zakl*vec3(3.4,1.05,.26)*pow(max(dot(rr,normalize(k)),0.),6.)*.55/(1.+d2*.07),kov); // kov: tmavý, svítí jen tam, kde se v něm něco odráží
    zakl*=ao*(1.-zar); vS+=syt*zar*2.4;
  } else if(uHladka>1.5){ // nové postavy: zrno, kov a žár podle průhlednosti barvy (telo.py)
    float kov=step(.5,vB.a)*step(vB.a,.95); vec3 M=normalize(vM); int m=vMt>0?vMt-1:kov>.5?11:14; if(m!=11&&m!=15) kov=0.;
    povrch(m,0,vR*uVel,M,m==14?.62:.85,1.); vec3 dn=pN-M*dot(pN,M); // sklon povrchu v klidové póze se otočí s tělem
    vec3 vx=normalize(vX),vy=normalize(vY),vz=cross(vx,vy); n=normalize(n+(vx*dn.x+vy*dn.y+vz*dn.z)*(kov>.5?.8:1.05)); zakl*=mix(vec3(1.),pB,kov>.5?.8:.9); ao=pA; float h=pV,dr=clamp(pD,kov>.5?.24:.42,1.);
    lesk=0.; vec3 lk=(odlesk(n,o,normalize(k),dr,kov>.5?zakl*1.4+.03:vec3(.05))*vec3(3.4,1.05,.26)*2.6/(1.+d2*.07)+odlesk(n,o,uSmer,dr,kov>.5?zakl*1.4+.03:vec3(.045))*uKlic*st*2.2)*ao;
    if(kov>.5){ vec3 rr=reflect(-o,n); float od=smoothstep(-.6,.9,rr.y); zakl=zakl*(.55+uOkoli*(1.1*od*od+.25)+uKlic*pow(max(dot(rr,uSmer),0.),10.)*.9+uOhen*vL.z*2.*od)+zakl*vec3(3.4,1.05,.26)*pow(max(dot(rr,normalize(k)),0.),8.)*1.2/(1.+d2*.07); }
    zakl*=ao; vS=lk;
  } else if(uHladka>.5){
    bool telo=vB.a>.9; // tělo má barvu a vrásky z textur, výstroj barvu bodů
    if(telo){ vec3 q=texture(uVrasky,vU).xyz*2.-1.; zakl=texture(uBarva,vU).rgb; zakl*=zakl*.625; n=normalize(vX*q.x+vY*q.y+cross(vX,vY)*q.z); }
    // jemné zrno kůže ze tří stran: natočí normálu a ztmaví spáry
    vec3 t=pow(abs(vM),vec3(4.)); t/=t.x+t.y+t.z; vec3 r=vR*(telo?6.:3.7);
    vec3 kx=texture(uKuze,r.zy).rgb*t.x,ky=texture(uKuze,r.xz+.37).rgb*t.y,kz=texture(uKuze,r.xy+.71).rgb*t.z;
    vec3 g=(vec3(0.,kx.b,kx.g)+vec3(ky.g,0.,ky.b)+vec3(kz.g,kz.b,0.)-.5*(1.-t))*SKLON; float h=kx.r+ky.r+kz.r,sila=telo?.45:vB.a*1.25;
    vec3 a=dFdx(vP),b=dFdy(vP),q=cross(b,n),w=cross(n,a); float det=dot(a,q);
    n=normalize(abs(det)*n-.036*sila*sign(det)*(dot(g,dFdx(r))*q+dot(g,dFdy(r))*w));
    zakl*=mix(1.,.38+1.1*h,sila);
    vec3 sv=normalize(normalize(k)+o),sh=normalize(vec3(-.41,.73,.55)+o);
    lesk=(pow(max(dot(n,sv),0.),22.)*1.1/(1.+d2*.05)+pow(max(dot(n,sh),0.),16.)*.10)*(.35+.65*h);
  }
  float obrys=pow(1.-max(dot(n,o),0.),3.);
  vec3 c=zakl*(uKlic*max(dot(n,uSmer),0.)*st*1.15+uOkoli*(.6+.4*n.y)*(.75+.25*st)
    +vL.z*4.*uOhen*(.5+.5*n.y)+vec3(2.9,.92,.25)*max(dot(n,k)/sqrt(d2)*.75+.25,0.)/(1.6+d2*.12));
  c+=vS; c+=obrys*(uOkoli*.05+vec3(.05,.020,.010))*ao;
  c+=lesk*vec3(.34,.17,.08); if(vB.a>.9&&(uHladka<.5||(uHladka>1.5&&uHladka<2.5&&vB.a>.96))) c=vB.rgb*(uHladka<.5?1.1:1.8); if(uDuch>.5) c+=vec3(.05,.13,.16)*(.6+2.*obrys);
  c+=vL.y*vec3(.75,.17,.02)*(.35+.65*max(n.y,0.)+obrys);
  c+=vL.x*vec3(.42,.15,.06);
  vec3 md=vP-uOko; float ml=length(md),f=1.-exp(-pow(ml/uMlhaD,1.7));
  ven=vec4(dolad(mix(c,uMlhaB+uZareB*.22*pow(max(dot(md/ml,uZareS),0.),4.),f)),1.);
}`;
const V_STIN = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uPV; uniform float uVel,uSvah,uMene; out vec2 vR; flat out float vA;
void main(){ vR=aR; vA=clamp(1.+aI.y*1.6,0.,1.); if(uSvah>.5) vA=1.; vA*=uMene; float s=sin(aI.w),c=cos(aI.w); vec2 q=aR*vec2(.62,.62+.4*abs(aJ.w))-vec2(0.,.7*aJ.w); q*=uVel;
  gl_Position=uPV*vec4(aI.x+c*q.x+s*q.y,uSvah>.5?aI.y+.04:.025,aI.z-s*q.x+c*q.y,1.); }`;
const F_STIN = `${HLAVA}
in vec2 vR; flat in float vA; out vec4 ven; void main(){ float d=1.-dot(vR,vR); if(d<=0.) discard; ven=vec4(0.,0.,0.,.62*vA*min(1.,d*1.4)); }`;
// plameny ohnišť; s uVlna.z > 0 tytéž plamínky letí do kruhu = ohnivá vlna
const V_OHYNKY = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; uniform mat4 uPV; uniform vec3 uPrava,uNahoru; uniform float uCas; uniform vec4 uVlna;
out vec2 vR; out float vV,vN;
void main(){
  vR=aR; vN=aM.w*41.; vec3 p; float r;
  if(uVlna.z>0.){ float a=float(gl_InstanceID)*2.39996; vV=uVlna.w; p=vec3(uVlna.x+cos(a)*uVlna.z,.5+.6*fract(aM.w*17.),uVlna.y+sin(a)*uVlna.z); r=(.7+1.1*uVlna.w)*(.8+.5*fract(aM.w*29.)); }
  else { vV=fract(uCas*(.9+.5*fract(aM.w*13.))+aM.w*7.); float a=aM.w*50.;
    p=aM.xyz+vec3(sin(a)*.2*(1.-vV),1.38+vV*1.15,cos(a)*.2*(1.-vV)); p.x+=.08*sin(uCas*5.+a+vV*4.); r=mix(.40,.16,vV); }
  gl_Position=uPV*vec4(p+(uPrava*aR.x+uNahoru*aR.y)*r,1.);
}`;
const F_OHYNKY = `${HLAVA}
in vec2 vR; in float vV,vN; out vec4 ven; uniform vec3 uO1,uO2;
void main(){
  float a=1.-dot(vR,vR)-.25*(1.+sin(vR.x*4.6+vN)*sin(vR.y*5.2+vN*1.7+vV*5.)); if(a<=0.) discard;
  vec3 c=mix(uO1,uO2,vV);
  ven=vec4(c*min(1.,a*1.6)*.62*(1.-vV*vV)*smoothstep(0.,.08,vV),0.);
}`;
// kruh na zemi: varování před dupnutím bosse (plní se) a značka pod označeným nepřítelem
const V_KRUH = `${HLAVA}
layout(location=0) in vec2 aR; uniform mat4 uPV; uniform vec4 uKruh; uniform float uY; out vec2 vR; void main(){ vR=aR; gl_Position=uPV*vec4(uKruh.x+aR.x*uKruh.z,.05+uY,uKruh.y+aR.y*uKruh.z,1.); }`;
const F_KRUH = `${HLAVA}
in vec2 vR; out vec4 ven; uniform vec4 uKruh; uniform float uCas; uniform vec3 uBarva;
void main(){ float r=length(vR); if(r>1.) discard;
  if(uKruh.w<0.){ float a=atan(vR.y,vR.x)+uCas*1.4; ven=vec4(vec3(1.,.42,.10)*smoothstep(.74,.80,r)*smoothstep(1.,.94,r)*(.35+.65*step(.35,fract(a*.6366))),0.); return; }
  float kraj=smoothstep(.95,.985,r)*smoothstep(1.,.99,r), pln=step(r,uKruh.w); ven=vec4(uBarva*(kraj*.9+.10+.22*pln+.35*smoothstep(uKruh.w-.08,uKruh.w,r)*pln),0.); }`;
// natažený bič od ruky ke skřetovi (Q): pás k očím kamery, bez dat – body z gl_VertexID
// natažený bič: první díl jde z ruky k nepříteli, druhý ho ve třech závitech omotá (zadní půlku závitů schová hloubka)
const ZAVITY = 150;
const V_LANO = `${HLAVA}
uniform mat4 uPV; uniform vec3 uA,uB,uOko; uniform float uCas; uniform vec4 uO; uniform float uNapeti; out float vS; out float vT;
vec3 bod(float t){
  vec3 k=uA-uB; float u0=atan(k.z,k.x), r=uO.x; vec3 z=uB+vec3(cos(u0)*r,uO.y*.8,sin(u0)*r);
  float a=min(1.,t/.4), b=max(0.,(t-.4)/.6)*uO.z;
  vec3 p=mix(uA,z,a); float o=sin(a*3.1416)*(1.-uNapeti); p.y-=o*.3; p+=vec3(-k.z,0.,k.x)/max(1.,length(k))*o*.35*sin(a*9.-uCas*22.);
  if(t>.4){ float u=u0+b*18.85; p=uB+vec3(cos(u)*r,uO.y*(.8-1.6*b),sin(u)*r); }
  return mix(uA,p,uO.w); }
void main(){ float t=float(gl_VertexID/2)/${ZAVITY}.; vS=float(gl_VertexID%2)*2.-1.; vT=t;
  vec3 p=bod(t), d=bod(t+.004)-bod(t-.004), s=cross(length(d)<1e-5?uB-uA:d,uOko-p); s/=max(length(s),1e-5);
  gl_Position=uPV*vec4(p+s*vS*mix(.15,.085,t),1.); }`;
const F_LANO = `${HLAVA}
in float vS; in float vT; out vec4 ven; uniform float uCas; void main(){ float a=1.-abs(vS), p=.75+.25*sin(vT*90.-uCas*24.);
  ven=vec4((vec3(1.,.26,.03)*a*1.1+vec3(1.,.78,.36)*smoothstep(.5,.95,a))*p,0.); }`;

// lokace = { id: data z modely/<id>.json }, druhy = { skret0–2, troll }: { t, b, d, klouby, vel }
export function novaSin(gl, lokace, druhy) {
  const mista2 = novaMista(gl),
    skretStin = program(gl, V_SKRET, F_SKRET_STIN),
    chap = program(gl, V_CHAPADLO, F_SKRET), // ohebná chapadla (chapadla.js)
    chapStin = program(gl, V_CHAPADLO, F_SKRET_STIN),
    sin = program(gl, V_SIN, F_SIN),
    skret = program(gl, V_SKRET, F_SKRET),
    stin = program(gl, V_STIN, F_STIN),
    ohynky = program(gl, V_OHYNKY, F_OHYNKY),
    kruh = program(gl, V_KRUH, F_KRUH),
    pas = program(gl, V_LANO, F_LANO),
    prazdne = gl.createVertexArray();
  const pole = (i, d, n, znorm = false, delic = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, d instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE, znorm, 0, 0);
    gl.vertexAttribDivisor(i, delic);
  };
  // data ze souboru (9 čísel v mm a 4 čísla barvy na trojúhelník) → body s normálou a barvou
  const sit = (s, ctvrte) => {
    const n = s.t.length / 3,
      P = Float32Array.from(s.t, x => x / 1000),
      N = new Float32Array(n * 3),
      C = new Uint8Array(n * 4),
      E = new Uint8Array(n);
    for (let i = 0; i < n; i += 3) {
      const q = i * 3,
        a = [P[q + 3] - P[q], P[q + 4] - P[q + 1], P[q + 5] - P[q + 2]],
        b = [P[q + 6] - P[q], P[q + 7] - P[q + 1], P[q + 8] - P[q + 2]],
        m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        l = Math.hypot(...m) || 1;
      for (let v = 0; v < 3; v++) {
        const j = i + v;
        for (let c = 0; c < 3; c++) N[j * 3 + c] = m[c] / l;
        for (let c = 0; c < 4; c++) C[j * 4 + c] = s.b[(i / 3) * 4 + c];
        E[j] = ctvrte(i / 3, P, N, j * 3);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    pole(0, P, 3);
    pole(1, N, 3);
    pole(2, C, 4, true);
    return { vao, n, E };
  };
  const CTVEREC = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  // hladká síť (3d/sin/troll.py): body po 20 bajtech (místo, část těla, váha kloubu, normála, barva, místo v textuře) a trojúhelníky
  const hladka = s => {
    const B = bajty(s.body),
      velky = s.uv !== false, // troll má ještě místo v textuře
      krok = velky ? 20 : 16,
      T = bajty(s.troj),
      q = new DataView(B.buffer),
      P = new Float32Array(s.n * 3),
      N = new Float32Array(s.n * 4),
      C = new Uint8Array(s.n * 4),
      E = new Uint8Array(s.n),
      U = new Float32Array(s.n * 2);
    for (let i = 0; i < s.n; i++) {
      const o = i * krok;
      for (let c = 0; c < 3; c++) {
        P[i * 3 + c] = q.getInt16(o + c * 2, true) / 10000;
        N[i * 4 + c] = q.getInt8(o + 8 + c) / 127;
      }
      E[i] = B[o + 6] + (velky ? 0 : B[o + 11] * 16); // část těla + 16 × (povrch + 1)
      N[i * 4 + 3] = B[o + 7] / 255;
      for (let c = 0; c < 4; c++) C[i * 4 + c] = B[o + 12 + c];
      if (velky) for (let c = 0; c < 2; c++) U[i * 2 + c] = q.getUint16(o + 16 + c * 2, true) / 65535;
    }
    const I = serad(new Uint16Array(T.buffer), s.n),
      site = [I];
    // kusy textury (ostrovy): u malovaných postav se smí slévat jen body téhož kusu, jinak by se textura roztáhla přes celé tělo
    const kus = new Uint16Array(s.n);
    if (velky) {
      for (let i = 0; i < s.n; i++) kus[i] = i;
      const koren = i => {
        while (kus[i] !== i) i = kus[i] = kus[kus[i]];
        return i;
      };
      for (let i = 0; i < I.length; i += 3) {
        const a = koren(I[i]);
        kus[koren(I[i + 1])] = a;
        kus[koren(I[i + 2])] = a;
      }
      for (let i = 0; i < s.n; i++) kus[i] = koren(i);
    }
    // zjednodušené sítě do dálky: blízké body stejné části se slijí do jednoho
    if (!velky || s.textura) for (const sliti of SLITI) {
      const kos = new Map(),
      na = Uint16Array.from({ length: s.n }, (_, i) => {
        const j = [0, 1, 2].map(c => Math.round(P[i * 3 + c] / sliti)).join() + ',' + E[i] + ',' + (velky ? kus[i] : (C[i * 4 + 3] >> 5) + ',' + (C[i * 4] >> 6));
        if (!kos.has(j)) kos.set(j, i);
        return kos.get(j);
      }),
      J = [];
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [na[I[i]], na[I[i + 1]], na[I[i + 2]]];
      if (a !== b && b !== c && a !== c) J.push(a, b, c);
    }
      site.push(serad(new Uint16Array(J), s.n));
    }
    // všechny sítě mají společné body i jeden seznam trojúhelníků za sebou; vlastní mají jen polohy nepřátel
    const bufy = [P, N, C, U, E].map(D => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, D, gl.STATIC_DRAW);
        return b;
      }),
      seznam = gl.createBuffer(),
      vse = new Uint16Array(site.reduce((a, q) => a + q.length, 0));
    let od = 0;
    const urovne = site.map(q => {
      vse.set(q, od);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      for (const [i, b, n, t, norm] of [[0, 0, 3, gl.FLOAT], [1, 1, 4, gl.FLOAT], [2, 2, 4, gl.UNSIGNED_BYTE, true], [10, 3, 2, gl.FLOAT], [3, 4, 1, gl.UNSIGNED_BYTE]]) {
        if (i === 10 && !velky) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, bufy[b]);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, t, !!norm, 0, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, seznam);
      od += q.length;
      return { vao, n: q.length, od: (od - q.length) * 2 };
    });
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, vse, gl.STATIC_DRAW);
    return { urovne, E, hladka: s.textura ? 3 : velky ? 1 : 2 };
  };
  // textury postav (než se stáhnou, jsou hladké a šedé)
  const stahuje = new Set(); // rozdělané obrázky: hra začne, až když jsou hotové
  const textura = (jedn, soubor, zatim, uprav) => {
    const t = gl.createTexture(),
      s = f => {
        gl.activeTexture(gl.TEXTURE0 + jedn);
        gl.bindTexture(gl.TEXTURE_2D, t);
        f();
        gl.activeTexture(gl.TEXTURE0);
      };
    s(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(zatim)));
    const obr = new Image();
    stahuje.add(obr);
    obr.onerror = () => stahuje.delete(obr);
    obr.onload = () => {
      stahuje.delete(obr);
      if (!gl.isTexture(t)) return; // druh mezitím zmizel z paměti
      const w = pulka() ? Math.min(1024, soubor.endsWith('_barva') ? 1024 : obr.width >> (obr.width > 1024 ? 1 : soubor.startsWith('nep/') ? 1 : 0), obr.width) : soubor.endsWith('_lesk') ? Math.min(1024, obr.width) : obr.width, // na telefonu stačí poloviční
        c = Object.assign(document.createElement('canvas'), { width: w, height: w }).getContext('2d', { willReadFrequently: true });
      c.drawImage(obr, 0, 0, w, w);
      const D = c.getImageData(0, 0, w, w).data;
      if (uprav) uprav(D, w);
      s(() => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(D.buffer));
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      });
    };
    obr.src = 'modely/' + soubor + '.webp?v=' + BUILD;
    return t;
  };
  const TROLL = [textura(BARVA, 'troll_barva', [110, 112, 112, 255]), textura(VRASKY, 'troll_normala', [128, 200, 200, 255])];
  // R = výška, G a B = sklon do obou stran (0,5 = rovně); ze sklonu je zrno ostré i zblízka
  TROLL[2] = textura(KUZE, 'troll_kuze', [150, 128, 128, 255], (D, w) => {
    const V = Uint8Array.from({ length: w * w }, (_, i) => D[i * 4]),
      sklon = (a, b) => 127.5 + (((V[a] - V[b]) / 255) * (w / 2) * 255) / 40; // 40 = SKLON v shaderu
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        D[i * 4 + 1] = sklon(y * w + ((x + 1) % w), y * w + ((x + w - 1) % w));
        D[i * 4 + 2] = sklon(((y + 1) % w) * w + x, ((y + w - 1) % w) * w + x);
      }
  });
  // jeden druh nepřátel = jedna síť kreslená najednou pro všechny
  const druh = s => {
    const K = s.body ? hladka(s) : sit(s, i => s.d[i]);
    if (!s.body) pole(3, K.E, 1);
    const kusu = K.hladka === 1 ? 10 : MAX_SKRETU,
      urovne = K.urovne || [{ vao: K.vao, n: K.n, od: 0 }],
      hruba = urovne[urovne.length - 1], // do stínu stačí nejhrubší tvar
      spolecne = { hladka: K.hladka, tex: s.textura ? [[BARVA, 'barva', [90, 90, 90, 255]], [VRASKY, 'normala', [128, 200, 200, 255]], [KUZE, 'lesk', [160, 0, 200, 255]]].map(([j, x, z]) => textura(j, `nep/${s.textura}_${x}`, z)) : K.hladka === 1 ? TROLL : null, s, vel: s.vel, kusu, stinN: hruba.n, stinOd: hruba.od, klouby: new Float32Array(s.klouby.flat()) };
    const Z = urovne.map(L => {
      const data = new Float32Array(kusu * NA_SKRETA),
        buf = gl.createBuffer(),
        vStin = gl.createVertexArray();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(vStin);
      pole(0, CTVEREC, 2);
      for (const v of [L.vao, vStin]) {
        gl.bindVertexArray(v);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        for (let i = 0; i < 6; i++) {
          gl.enableVertexAttribArray(4 + i);
          gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, NA_SKRETA * 4, i * 16);
          gl.vertexAttribDivisor(4 + i, 1);
        }
      }
      return { ...spolecne, vao: L.vao, n: L.n, od: L.od, data, buf, vStin, pocet: 0, predni: 0 };
    });
    gl.bindVertexArray(null);
    return Z;
  };
  const D2 = Object.fromEntries(Object.entries(druhy).map(([j, s]) => [j, druh(s)])),
    vsechny = Object.values(D2).flat(),
    ohneBuf = new Float32Array(48 * PLAMENU * 4),
    vCtverec = gl.createVertexArray();
  gl.bindVertexArray(vCtverec);
  pole(0, CTVEREC, 2);
  const vPozary = gl.createVertexArray(),
    bPozary = gl.createBuffer();
  gl.bindVertexArray(vPozary);
  pole(0, CTVEREC, 2);
  gl.bindBuffer(gl.ARRAY_BUFFER, bPozary);
  gl.bufferData(gl.ARRAY_BUFFER, ohneBuf.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  const mista = {}; // připraví se až při prvním vstupu
  gl.bindVertexArray(null);
  let CH = []; // chapadla na tento snímek
  const kresliChapadla = (u, Z, je) => {
    for (const c of CH) {
      if (!je(c)) continue;
      gl.uniform1f(u.uVel, c.vel);
      gl.uniform4fv(u['uBod[0]'], c.body);
      gl.uniform3fv(u['uBok[0]'], c.bok);
      if (u.uJas) gl.uniform3f(u.uJas, c.hit, c.hori, c.svit);
      const K = Z[Math.min(Z.length - 1, c.uroven)];
      gl.bindVertexArray(K.vao);
      gl.drawElements(gl.TRIANGLES, K.n, gl.UNSIGNED_SHORT, K.od);
    }
  };
  let ted = null,
    vyB = 0; // výška země pod Balrogem
  const vys = (x, z) => (ted.D.vysky ? vyskaV(ted.D, x, z) - vyB : 0); // o kolik je tam zem výš

  // o kolik svět klesne pod Balroga; při volném pádu (vzhled.pad = m/s) naopak ubíhá vzhůru a po 19 m se opakuje
  const posun = cas => vyB - (ted.W && ted.W.pad ? (cas * ted.W.pad) % 19 : 0);
  function misto(D) {
    if (D.dily) {
      const vOhen = gl.createVertexArray(),
        N = Math.max(1, D.ohne.length) * PLAMENU;
      gl.bindVertexArray(vOhen);
      pole(0, CTVEREC, 2);
      pole(1, Float32Array.from({ length: N * 4 }, (_, i) => { const o = D.ohne[(i >> 2) % D.ohne.length] || [0, 0, -90]; return [o[0], (o[2] ?? 1.38) - 1.38, o[1], (i >> 2) / N][i % 4]; }), 4, false, 1);
      gl.bindVertexArray(null);
      const nove = mista2.postav(D, D.vzhled);
      return { D, W: D.vzhled, nove, vOhen, N, podlaha: nove.podlaha, mapa: nove.mapa };
    }
    const S = sit(D.sin, (_, P, N, j) => Math.min(255, svetloOhnu(D.ohne, P[j], P[j + 1], P[j + 2], N.subarray(j, j + 3)) * 127));
    pole(3, S.E, 1, true);
    const vOhen = gl.createVertexArray(),
      N = D.ohne.length * PLAMENU;
    gl.bindVertexArray(vOhen);
    pole(0, CTVEREC, 2);
    pole(1, Float32Array.from({ length: N * 4 }, (_, i) => [D.ohne[(i >> 2) % D.ohne.length][0], 0, D.ohne[(i >> 2) % D.ohne.length][1], (i >> 2) / N][i % 4]), 4, false, 1);
    // světlo ohnišť (R) a tma u sloupů a stěn (G) na zemi, předem spočítané do malé textury
    const M = D.mistnosti || [[-D.polomer, -D.polomer, D.polomer, D.polomer]],
      [x0, z0] = [0, 1].map(i => Math.min(...M.map(m => m[i])) - 2),
      [x1, z1] = [2, 3].map(i => Math.max(...M.map(m => m[i])) + 2),
      sir = Math.ceil((x1 - x0) / BOD),
      hl = Math.ceil((z1 - z0) / BOD),
      zem = new Uint8Array(sir * hl * 4);
    for (let j = 0; j < hl; j++)
      for (let i = 0; i < sir; i++) {
        const x = x0 + (i + 0.5) * BOD,
          z = z0 + (j + 0.5) * BOD,
          kraj = D.mistnosti ? Math.max(...M.map(m => Math.min(x - m[0], m[2] - x, z - m[1], m[3] - z))) : D.polomer - Math.hypot(x, z); // m od stěny
        if (kraj < -1) continue; // za stěnou je tma
        let tma = Math.min(1, Math.max(0, (kraj + 1) / 2.6));
        for (const [kx, kz, kr] of D.kruhy) {
          const d = Math.max(0, Math.hypot(x - kx, z - kz) - kr * 0.8);
          if (d < 3) tma *= 1 - 0.75 * Math.exp(-Math.pow(d / (0.3 + kr * 0.4), 2));
        }
        zem.set([Math.min(255, svetloOhnu(D.ohne, x, 0, z) * 127), tma * 255, 0, 255], (j * sir + i) * 4);
      }
    const podlaha = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, podlaha);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sir, hl, 0, gl.RGBA, gl.UNSIGNED_BYTE, zem);
    for (const [t, h] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ])
      gl.texParameteri(gl.TEXTURE_2D, t, h);
    let od = 0;
    const casti = (D.casti || [S.n / 3]).map((n, i) => ({ m: M[i], od: (od += n * 3) - n * 3, n: n * 3 }));
    gl.bindVertexArray(null);
    return { D, S, vOhen, N, podlaha, casti, mapa: [x0, z0, 1 / (sir * BOD), 1 / (hl * BOD)] };
  }
  return {
    vys: (x, z) => (ted ? vys(x, z) : 0),
    get podlaha() {
      return ted.podlaha;
    },
    // kde textura podlahy leží: x0, z0, 1/šířka, 1/hloubka
    get mapa() {
      return ted.mapa;
    },
    get nove() {
      return ted.nove;
    },
    hori(v) {
      mista2.hori = v;
      mista2.patro = vyB;
    },
    zem(kam, stred, vyska, plamen, cas) {
      mista2.zem(ted.nove, zvedni(kam, posun(cas)), stred, vyska, plamen, cas);
    },
    lokace(id) {
      // z nových míst zůstává v paměti jen to poslední
      for (const j in mista)
        if (j !== id && mista[j].nove && lokace[id].dily) {
          mista2.zahod(mista[j].nove);
          delete mista[j];
        }
      ted = mista[id] || (mista[id] = misto(lokace[id]));
    },
    maDruh: j => !!D2[j],
    pridejDruh(j, s) {
      // zapíše si, co druh zabral v paměti karty, ať to jde zase uvolnit
      const L = [];
      for (const n of ['Buffer', 'VertexArray', 'Texture'])
        gl['create' + n] = () => {
          const o = Object.getPrototypeOf(gl)['create' + n].call(gl);
          L.push([n, o]);
          return o;
        };
      try {
        D2[j] = druh(s);
      } finally {
        for (const n of ['Buffer', 'VertexArray', 'Texture']) delete gl['create' + n];
      }
      D2[j].pamet = L;
      vsechny.push(...D2[j]);
    },
    // nepřátelé z předchozích míst zmizí z paměti (telefon jí má málo); zůstanou ti v seznamu a ti, kteří se objevují všude
    nechDruhy(chce) {
      for (const j in D2) {
        const L = D2[j].pamet;
        if (!L || j === 'truhla' || chce.includes(j)) continue;
        for (const [n, o] of L) gl['delete' + n](o);
        for (const K of D2[j]) vsechny.splice(vsechny.indexOf(K), 1);
        delete D2[j];
      }
    },
    // počká, až se stáhnou obrázky na postavy (nejvýš ms)
    obrazky: ms =>
      new Promise(hotovo => {
        const konec = performance.now() + ms,
          f = () => (stahuje.size && performance.now() < konec ? setTimeout(f, 60) : hotovo());
        f();
      }),
    // kdo na tento snímek stojí ve světě (boj.js: poloha a stav každého)
    // nejdřív ti před Balrogem (predni), ať se druhé kreslení obejde bez ostatních; koho kamera nevidí, vynechá
    nastav(nep, [bx, bz] = [0, 0], oko, cil, zem = 0) {
      for (const K of vsechny) K.pocet = K.predni = 0;
      vyB = zem;
      const ox = oko[0] - cil[0],
        oz = oko[2] - cil[2],
        ol = Math.hypot(ox, oz) || 1,
        vepredu = e => (e.x - cil[0]) * ox + (e.z - cil[2]) * oz > 0;
      for (const kolo of [1, 0]) for (const e of nep) {
        if (e.skryt || e.T.ohebne) continue; // neviditelný (Sauronův prsten, Khamûl ve tmě)
        if (vepredu(e) !== !!kolo) continue;
        if (kolo && ((e.x - oko[0]) * ox + (e.z - oko[2]) * oz) / ol > 7) continue;
        const Z = D2[e.sit];
        if (!Z) continue;
        const d = (Math.hypot(e.x - oko[0], e.z - oko[2]) - Z[0].vel * 1.5) * (pulka() ? 1.4 : 1),
          K = Z[Math.min(Z.length - 1, d > DETAIL[1] ? 2 : d > DETAIL[0] ? 1 : 0)];
        const { data } = K;
        if (K.pocet >= K.kusu) continue;
        const o = K.pocet++ * NA_SKRETA;
        K.predni += kolo;
        data[o] = e.x;
        data[o + 1] = e.y + vys(e.x, e.z);
        data[o + 2] = e.z;
        data[o + 3] = e.uhel + e.poza[POZA - 1];
        data[o + 4] = Math.min(1, e.hit / 0.15) * (e.T.hlidac ? 0.1 : K.vel > 1.6 ? 0.35 : 0.6);
        data[o + 5] = e.hori;
        data[o + 6] = svetloOhnu(ted.D.ohne, e.x, 1 + vyB + vys(e.x, e.z), e.z);
        data[o + 7] = e.pad;
        for (let i = 0; i < 16; i++) data[o + 8 + i] = e.poza[i];
      }
      for (const K of vsechny) {
        if (!K.pocet) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, K.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, K.data, 0, K.pocet * NA_SKRETA);
      }
    },
    chapadla(L, oko, [bx, bz]) {
      CH = D2.chapadlo ? L.filter(c => c.vynor > 0) : [];
      for (const c of CH) {
        const x = c.body[24], // zhruba prostředek
          z = c.body[26],
          d = Math.hypot(x - oko[0], z - oko[2]) * (pulka() ? 1.4 : 1);
        c.uroven = d > 26 ? 2 : d > 13 ? 1 : 0;
        c.predni = (x - bx) * (oko[0] - bx) + (z - bz) * (oko[2] - bz) > 0;
        c.svit = svetloOhnu(ted.D.ohne, x, 1, z);
      }
    },
    // nepřátelé: za Balrogem (predni 0) se kreslí před ním, ti mezi ním a kamerou (1) až po jeho kouři, ať je vidět, jak útočí
    nepratele(kam, cil, predni) {
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      const W = ted.W || MORIA;
      const svetla = skret => {
        gl.useProgram(skret.p);
        gl.uniformMatrix4fv(skret.u.uPV, false, kam.PV);
        gl.uniform3fv(skret.u.uOko, kam.oko);
        gl.uniform3fv(skret.u.uBal, cil);
        gl.uniform1f(skret.u.uPredni, predni);
        mista2.povrch.uniformy(skret.u);
        mista2.stiny.uniformy(skret.u, true);
        gl.uniform1i(skret.u.uKuze, KUZE);
        gl.uniform1i(skret.u.uBarva, BARVA);
        gl.uniform1i(skret.u.uVrasky, VRASKY);
        const [sk, so] = mista2.stiny.sila(W);
        gl.uniform3f(skret.u.uKlic, W.klic[0] * sk, W.klic[1] * sk, W.klic[2] * sk);
        gl.uniform3fv(skret.u.uSmer, W.smerN);
        gl.uniform3f(skret.u.uOkoli, W.okoli[0] * so, W.okoli[1] * so, W.okoli[2] * so);
        gl.uniform3fv(skret.u.uOhen, W.ohen);
        gl.uniform3fv(skret.u.uMlhaB, W.mlha);
        gl.uniform1f(skret.u.uMlhaD, W.dal * (kam.daleko || 1));
        gl.uniform3fv(skret.u.uZareB, W.zare || TMA);
        gl.uniform3fv(skret.u.uZareS, W.zareN || W.smerN);
      };
      const textury = K => {
        K.tex.forEach((t, i) => {
          gl.activeTexture(gl.TEXTURE0 + BARVA + i);
          gl.bindTexture(gl.TEXTURE_2D, t);
        });
        gl.activeTexture(gl.TEXTURE0);
      };
      if (CH.length) {
        svetla(chap);
        textury(D2.chapadlo[0]);
        gl.uniform1f(chap.u.uHladka, 3);
        gl.uniform1f(chap.u.uDuch, 0);
        kresliChapadla(chap.u, D2.chapadlo, c => c.predni === !!predni);
      }
      svetla(skret);
      for (const K of vsechny) {
        const kusu = predni ? K.predni : K.pocet;
        if (!kusu) continue;
        gl.uniform3fv(skret.u['uKl[0]'], K.klouby);
        gl.uniform1f(skret.u.uVel, K.vel);
        gl.bindVertexArray(K.vao);
        if (K.tex) textury(K);
        gl.uniform1f(skret.u.uHladka, K.hladka || 0);
        gl.uniform1f(skret.u.uKridla, K.s.kridla ? 1 : 0);
        gl.uniform1f(skret.u.uNaBok, K.s.naBok ? 1 : 0);
        gl.uniform1f(skret.u.uDuch, K.s.duch ? 1 : 0);
        if (K.hladka) gl.drawElementsInstanced(gl.TRIANGLES, K.n, gl.UNSIGNED_SHORT, K.od, kusu);
        else gl.drawArraysInstanced(gl.TRIANGLES, 0, K.n, kusu);
      }
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
    },
    // stínová mapa (stiny.js); y = výška Balroga nad zemí, okno = kam se pak kreslí obraz, balrog(M) ho nakreslí do mapy
    stinovaMapa(kde, y, zapnuto, okno, balrog) {
      const { nove, W } = ted;
      if (!nove) return;
      const mista = (M, dosah, strop) => mista2.stin(nove, M, dosah, strop, kde[0], kde[2]);
      mista2.stiny.krok(nove, W, [kde[0], vyB, kde[2]], zapnuto, okno, mista, M => {
        balrog(M);
        gl.useProgram(skretStin.p);
        const { u } = skretStin;
        gl.uniformMatrix4fv(u.uPV, false, M);
        gl.uniform1f(u.uPredni, 2);
        for (const K of vsechny) {
          if (!K.pocet || K.s.duch) continue;
          gl.uniform3fv(u['uKl[0]'], K.klouby);
          gl.uniform1f(u.uVel, K.vel);
          gl.uniform1f(u.uKridla, K.s.kridla ? 1 : 0);
          gl.uniform1f(u.uNaBok, K.s.naBok ? 1 : 0);
          gl.bindVertexArray(K.vao);
          if (K.hladka) gl.drawElementsInstanced(gl.TRIANGLES, K.stinN, gl.UNSIGNED_SHORT, K.stinOd, K.pocet);
          else gl.drawArraysInstanced(gl.TRIANGLES, 0, K.n, K.pocet);
        }
        if (CH.length) {
          gl.useProgram(chapStin.p);
          gl.uniformMatrix4fv(chapStin.u.uPV, false, M);
          kresliChapadla(chapStin.u, [D2.chapadlo[1]], () => true);
        }
      });
    },
    stinU: u => mista2.stiny.uniformy(u, true),
    // neprůhledné věci (před Balrogem); cil = kam kouká kamera, cas = s
    kresli(kam, cil, cas) {
      this.nepratele(kam, cil, 0);
      if (ted.nove) {
        const h = posun(cas);
        return mista2.kresli(ted.nove, zvedni(kam, h), h ? [cil[0], cil[1] + h, cil[2]] : cil, cas);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.useProgram(sin.p);
      gl.uniformMatrix4fv(sin.u.uPV, false, kam.PV);
      gl.uniform3fv(sin.u.uOko, kam.oko);
      gl.uniform3fv(sin.u.uCil, cil);
      gl.uniform1f(sin.u.uCas, cas);
      gl.bindVertexArray(ted.S.vao);
      for (const { m, od, n } of ted.casti)
        if (Math.hypot(Math.max(m[0] - cil[0], 0, cil[0] - m[2]), Math.max(m[1] - cil[2], 0, cil[2] - m[3])) < DALEKO) gl.drawArrays(gl.TRIANGLES, od, n);
      gl.disable(gl.CULL_FACE);
    },
    // tmavá kola pod skřety (až po zemi)
    stiny(kam) {
      if (ted.W && ted.W.pad) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(stin.p);
      gl.uniformMatrix4fv(stin.u.uPV, false, kam.PV);
      gl.uniform1f(stin.u.uSvah, ted.D.vysky ? 1 : 0);
      gl.uniform1f(stin.u.uMene, mista2.stiny.P[1] > 0 ? 0.5 : 1);
      for (const K of vsechny) {
        if (!K.pocet) continue;
        gl.uniform1f(stin.u.uVel, K.vel);
        gl.bindVertexArray(K.vStin);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, K.pocet);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    // světla navrch (po Balrogovi): ohniště, ohnivá vlna { x, z, r, v 0–1 } natažený bič { a, b, r, v, obmotani, dosah, napeti }
    // a kruhy na zemi [x, z, poloměr, 0–1 plnost nebo -1 = značka]
    // pozary = [{ x, y, z }] ohně, které vznikly v boji, strely viz misto.js, pul = méně vloček
    efekty(kam, cas, vlna, lano, kruhy, pozary = [], strely = [], pul = false) {
      const kamV = zvedni(kam, vyB);
      if (ted.nove) mista2.vzduch(ted.nove, kamV, cas, pul);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      if (kruhy.length) {
        gl.useProgram(kruh.p);
        gl.uniformMatrix4fv(kruh.u.uPV, false, kam.PV);
        gl.uniform1f(kruh.u.uCas, cas);
        gl.bindVertexArray(vCtverec);
        for (const q of kruhy) {
          gl.uniform4f(kruh.u.uKruh, q[0], q[1], q[2], q[3]);
          gl.uniform1f(kruh.u.uY, vys(q[0], q[1]));
          gl.uniform3fv(kruh.u.uBarva, q[4] || [1, 0.1, 0.03]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      gl.useProgram(ohynky.p);
      gl.uniformMatrix4fv(ohynky.u.uPV, false, kamV.PV);
      gl.uniform3fv(ohynky.u.uPrava, kam.prava);
      gl.uniform3fv(ohynky.u.uNahoru, kam.nahoru);
      gl.uniform1f(ohynky.u.uCas, cas);
      gl.uniform4f(ohynky.u.uVlna, 0, 0, 0, 0);
      const [o1, o2] = (ted.W && ted.W.plamen) || [[1, 0.42, 0.07], [0.75, 0.1, 0.012]];
      gl.uniform3fv(ohynky.u.uO1, o1);
      gl.uniform3fv(ohynky.u.uO2, o2);
      gl.bindVertexArray(ted.vOhen);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ted.N);
      if (vyB) gl.uniformMatrix4fv(ohynky.u.uPV, false, kam.PV);
      gl.uniform3f(ohynky.u.uO1, 1, 0.42, 0.07);
      gl.uniform3f(ohynky.u.uO2, 0.75, 0.1, 0.012);
      if (pozary.length) {
        const n = Math.min(48, pozary.length);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < PLAMENU; j++) {
            const q = pozary[i],
              r = (q.r || 0.5) * ((j % 3) / 2),
              u = j * 2.4 + i;
            ohneBuf.set([q.x + Math.sin(u) * r, (q.y || 0) - 1.3 + vys(q.x, q.z), q.z + Math.cos(u) * r, ((i * 7.13 + j) / PLAMENU) % 1], (i * PLAMENU + j) * 4);
          }
        gl.bindBuffer(gl.ARRAY_BUFFER, bPozary);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ohneBuf, 0, n * PLAMENU * 4);
        gl.bindVertexArray(vPozary);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * PLAMENU);
      }
      mista2.strely(strely, kam, ted.D.vysky && vys);
      if (vlna) {
        gl.useProgram(ohynky.p);
        gl.bindVertexArray(ted.vOhen);
        gl.uniform4f(ohynky.u.uVlna, vlna.x, vlna.z, vlna.r, vlna.v);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(ted.N, 22)); // všechny plamínky místa by zem přepálily do bíla
      }
      if (lano) {
        gl.useProgram(pas.p);
        gl.uniformMatrix4fv(pas.u.uPV, false, kam.PV);
        gl.uniform3fv(pas.u.uA, lano.a);
        gl.uniform3fv(pas.u.uB, lano.b);
        gl.uniform3fv(pas.u.uOko, kam.oko);
        gl.uniform1f(pas.u.uCas, cas);
        gl.uniform4f(pas.u.uO, lano.r, lano.v, lano.obmotani, lano.dosah);
        gl.uniform1f(pas.u.uNapeti, lano.napeti);
        gl.bindVertexArray(prazdne);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, ZAVITY * 2 + 2);
      }
    }
  };
}
