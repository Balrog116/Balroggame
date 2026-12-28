/* Kreslení nových míst Středozemě (modely/mista/<id>.json, staví 3d/mista/*.py): stavby a příroda složené z dílů, země, propast, obloha, počasí a opar.
   Vzhled místa (světlo, mlha, obloha, země, počasí) je v mista.js, položka vzhled. Povrchy (textury) a stíny jsou v povrch.js a stiny.js.
   Levné pro telefon: díly se při vstupu jednou rozkopírují do sítě po místnostech a světlo ohňů se spočítá předem; kreslí se jen místnosti poblízku. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { DOLADENI, program } from './model.js';
import { novyPovrch, POVRCH, STINY } from './povrch.js';
import { serad } from './poradi.js';
import { noveStiny } from './stiny.js';
import { novaTrava } from './trava.js';
import { pulka } from './vykon.js';

export const bajty = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const HLAVA = `#version 300 es
precision highp float;`;
const SUM = `
float h(vec2 p){ p=fract(p*vec2(.3183,.3678)+.1); p+=dot(p,p+19.19); return fract(p.x*p.y*95.43); }
float sum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
// společné světlo místa; mlha se směrem k záři na obloze přibarví
const SVETLO = `uniform vec3 uKlic,uSmer,uOkoli,uOhen,uMlhaB,uZareB,uZareS; uniform float uMlhaD;
vec3 zamlz(vec3 c,vec3 d){ float l=length(d); return mix(c,uMlhaB+uZareB*.22*pow(max(dot(d/l,uZareS),0.),4.),1.-exp(-pow(l/uMlhaD,1.7))); }`;
const V = `${HLAVA}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aB; layout(location=3) in uvec4 aM;
uniform mat4 uPV; uniform float uCas; out vec3 vP,vN,vQ; out vec4 vB; out vec2 vU; out float vS; flat out ivec2 vM; flat out vec2 vO; invariant gl_Position;
void main(){ vP=aP; vN=aN.xyz; vS=aN.w; vB=vec4(aB.rgb*aB.rgb,aB.a); vM=ivec2(aM.x,aM.z); float u=float(aM.y)*.0245437; vO=vec2(cos(u),sin(u)); vU=vec2(0.);
  if(aM.x>15u&&aM.x<24u){ vU=vec2(aM.z&1u,aM.z>>1u); if(aM.x<22u) vP.xz+=vec2(.8,.45)*(sin(uCas*1.1+aP.x*.35+aP.z*.27)+.5*sin(uCas*2.7+aP.x*1.3+aP.z))*.045*(aM.x==21u?1.-vU.y:vU.y); } // karta: roh čtverce, špička se kýve ve větru
  vQ=vec3(vO.x*vP.x-vO.y*vP.z,vP.y,vO.y*vP.x+vO.x*vP.z); gl_Position=uPV*vec4(vP,1.); }`;
// kde je v obraze díra: průhled na Balroga (co stojí mezi ním a kamerou, se rozpustí), mezery v listí.
const DIRY = `
bool karta(int m){ return m>15&&m<24; }
float kryti(int m,vec2 u){ vec2 d=u*(uJednou>.5?256.:512.),a=dFdx(d),b=dFdy(d); return texture(uBarvy,vec3(u,float(m))).a*(1.+.32*max(0.,.5*log2(max(max(dot(a,a),dot(b,b)),1.)))); } // v dálce listí neprořídne
vec2 strana(vec3 q,vec3 n){ n=abs(n); return n.y>.6?q.xz:n.x>n.z?q.zy:q.xy; }`;
const DIRA = `
  { vec3 d=uCil-uOko; float t=dot(vP-uOko,d)/dot(d,d); bool li=vB.a>.06&&vB.a<.14;
  if(uDalka<.01&&t<.90){ float r=length(vP-uOko-d*t); float R=.35+4.1*t+14.*smoothstep(.56,.34,t); if(li) R=max(R,9.*(1.-t*2.)); if(r<R&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<smoothstep(R,R*.72,r)) discard; }
  if(li){ if(karta(vM.x)){ if(kryti(vM.x,vU)<.45) discard; } else if(texture(uBarvy,vec3(strana(vQ,vN)*.8333,13.)).a<.05+clamp((.128-vB.a)/.058,0.,1.)*.88) discard; } }`;
const F = `${HLAVA}
in vec3 vP,vN,vQ; in vec4 vB; in vec2 vU; in float vS; flat in ivec2 vM; flat in vec2 vO; out vec4 ven;
uniform vec3 uOko,uCil; uniform float uCas,uStmav,uDalka,uMokro; uniform vec4 uPokryv,uSpina; uniform ivec2 uTeren;
${DOLADENI}
${SUM}
${SVETLO}
${POVRCH}
${STINY}
${DIRY}
void main(){ ${DIRA}
  vec3 N=normalize(vN),K=vP-uOko; float dal=length(K); vec3 o=-K/dal; float a=vB.a, m=1.+.07*sin(uCas*9.+vP.x*.6)+.05*sin(uCas*15.7+vP.z*.6),da=uDalka>.01?uDalka:1.; int mt=vM.x;
  if(a>.95){ vec3 c=vB.rgb;
    if(mt==31){ vec2 q=strana(vQ,vec3(vO.x*N.x-vO.y*N.z,N.y,vO.y*N.x+vO.x*N.z)); vec2 k=vec2(q.x*1.6+q.y,q.x*1.6-q.y)*3.4,f=abs(fract(k)-.5); float hr=smoothstep(.40,.47,max(f.x,f.y))*smoothstep(26.,7.,dal),t=h(floor(k)+floor(k.yx)*.37); // okno: sklíčka v olovu, za nimi svíce
      c*=(.22+.55*t*t+.75*sum(q*1.7+sin(uCas*.7+vP.x)*.12))*(1.-.92*hr)*(.80+.20*sin(uCas*7.+vP.x*3.+vP.z*2.)*sin(uCas*3.1+vP.z)); c=c*.85+uOkoli*.10*t; }
    else if(mt==30){ // ohnivý závoj teleportéru: směr od středu je v normále, vzdálenost v červené barvě
      vec2 p=vec2(vO.x*vN.x-vO.y*vN.z,vN.y); float r=c.r; p*=r/max(length(p),.01); float u=2.7*log(r+.10)+uCas*.55,s=sin(u),q=cos(u); p=vec2(q*p.x-s*p.y,s*p.x+q*p.y);
      float n=sum(p*5.+uCas*.12)*.55+sum(p*11.-uCas*.2)*.28+sum(p*24.)*.17,f=pow(max(0.,1.-abs(n-.5)*7.),1.6),j=pow(max(0.,1.-abs(sum(p*7.+9.)-.5)*9.),2.);
      c=vec3(.050,.006,.001)+vec3(1.,.20,.018)*f*(.35+.65*r)+vec3(1.,.44,.07)*j*.55+vec3(1.,.30,.04)*(.55*exp(-r*r*26.)+.65*smoothstep(.80,1.,r)*n); c*=.85+.15*m; }
    else c*=(1.-.55*min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),.01))*(.75+.35*m)*(.45+.75*abs(dot(N,o)))*(.72+.5*sum(vP.xy*2.3+vP.zz*1.9));
    ven=vec4(dolad(zamlz(c,K*da)),1.); return; }
  bool listi=a>.06&&a<.14,kr=karta(mt),kov=a>.5,kamen=mt<5||mt==26;
  // povrch v osách dílu, ať zdivo i léta dřeva sedí na natočených stěnách
  vec3 Q=vec3(vO.x*N.x-vO.y*N.z,N.y,vO.y*N.x+vO.x*N.z),z=vB.rgb,n; float dr,ao,pok=0.;
  if(mt==30){ // krajina: na rovině země, na svahu skála
    povrch(0,0,vQ,Q,.45,1.15); vec3 b1=pB,n1=pN; float v1=pV,d1=pD,a1=pA; povrch(uTeren.x,0,vQ,Q,.62,1.);
    float k=smoothstep(-.10,.10,N.y-.80+(sum(vP.xz*.35)-.5)*.22+(pV-v1)*.14); z*=mix(b1,pB,k); n=normalize(mix(n1,pN,k)); dr=mix(d1,pD,k); ao=mix(a1,pA,k); }
  else if(kr){ vec4 c=texture(uBarvy,vec3(vU,float(mt))),t=texture(uTvary,vec3(vU,float(mt))); vec2 k=t.xy*2.-1.; z*=c.rgb*c.rgb*2.; // směry karty se dopočítají z okolních bodů
    vec3 e=dFdx(vP),f=dFdy(vP); vec2 s=dFdx(vU),q=dFdy(vU); float D=s.x*q.y-q.x*s.y; vec3 X=e*q.y-f*s.y,Y=f*s.x-e*q.x; n=N+(X/max(length(X),1e-6)*k.x+Y/max(length(Y),1e-6)*k.y)*sign(D)*.9; n=normalize(vec3(vO.x*n.x-vO.y*n.z,n.y,vO.y*n.x+vO.x*n.z)); dr=t.z; ao=t.w*(.72+.28*vU.y); pV=dot(c.rgb*c.rgb,vec3(.3333)); }
  else { povrch(mt,vM.y,vQ,Q,mt==0?.62:1.,listi?.9:1.15); if(!listi&&dal<9.&&uJednou<.5) jemne(mt,vQ,Q,.55*smoothstep(9.,4.,dal)); n=pN; dr=pD; ao=pA; z*=listi?mix(vec3(1.),pB,.9):mix(vec3(1.),pB,kov?.75:.92); if(listi) ao=.35+.65*pV; }
  if(!listi&&mt!=30&&uDalka<.01){ // stáří: stékance pod římsami, špína dole u země a ve spárách
    float sv=1.-abs(N.y),s1=sum(vec2((vP.x+vP.z)*2.3,vP.y*.20)),s2=sum(vec2((vP.x-vP.z)*7.1,vP.y*.55+3.)),v=smoothstep(.42,.86,s1*.62+s2*.38);
    z*=1.-(kamen?.50:.30)*v*sv; float u=uSpina.a*smoothstep(1.5,-.2,vP.y-1.3*sum(vP.xz*1.1+vP.y))*(.55+.45*sv)+(kamen?.55*(1.-pV)*smoothstep(.35,.75,sum(vP.xz*.5+vP.y*.4)):0.)*uSpina.a; z=mix(z,uSpina.rgb*(.55+.9*pV),clamp(u,0.,.86)); dr=mix(dr,.9,clamp(u,0.,.8)); }
  if(kr&&uPokryv.a<2.&&uTeren.y==7){ float s=smoothstep(uPokryv.a-.35,uPokryv.a+.1,N.y+(h(floor(vP.xz*9.))-.5)*.25+(dot(z,vec3(1.))-.1)*.8); z=mix(z,uPokryv.rgb*(.18+3.2*pV)*.8,s*.72); } // jehličí pod sněhem
  if(uPokryv.a<2.&&a<.94&&!listi){ // sníh nebo mech leží na vodorovných plochách a v prohlubních
    pok=smoothstep(uPokryv.a,uPokryv.a+.16,N.y+(n.y-Q.y)*.5+(sum(vP.xz*1.7+vP.y)-.5)*.30+(.5-pV)*.22);
    if(pok>.01){ povrch(uTeren.y,0,vQ,Q,1.,1.); z=mix(z,uPokryv.rgb*pB,pok); n=normalize(mix(n,pN,pok)); dr=mix(dr,pD,pok); ao=mix(ao,pA,pok); kov=kov&&pok<.5; } }
  if(uMokro>.01&&!listi){ float w=uMokro*(1.-pok*.7)*smoothstep(.30,.62,sum(vP.xz*.45+vP.y*.7)*.7+(1.-pV)*.35+max(N.y,0.)*.12); z*=1.-.38*w; dr=mix(dr,.34,w*.8); } // vlhký kámen se leskne
  n=vec3(vO.x*n.x+vO.y*n.z,n.y,vO.x*n.z-vO.y*n.x);
  z*=.74+.46*sum(vP.xz*.21+vP.y*.17); // velké skvrny, ať se povrch viditelně neopakuje
  float kl=max(dot(n,uSmer),0.),st=uDalka>.01?1.:stin(vP,N,uSmer); if(listi) kl=kl*.7+.28*max(dot(-n,uSmer),0.)+.10;
  vec3 b=uCil-vP; float d2=dot(b,b); vec3 bn=b/sqrt(d2);
  vec3 sv=uKlic*kl*st*1.12+(uOkoli*(.62+.38*n.y)+uKlic*.05)*ao+vS*5.5*m*uOhen*(.35+.65*ao)*(.62+.55*dot(n,N)*max(dot(n,o)*.5+.5,0.))+vec3(2.6,.80,.20)*max(dot(n,bn)*.7+.3,0.)/(1.+d2*.16);
  if(listi) sv+=uKlic*st*pow(max(dot(-o,uSmer),0.),4.)*vec3(.9,1.,.4)*.8; // slunce prosvítá listím
  vec3 c=z*sv, od=kov?z*1.5+.02:vec3(.035);
  vec3 r=reflect(-o,n); float fr=pow(1.-max(dot(n,o),0.),4.);
  if(kov) c=z*sv*.42+(z*1.1+.05*fr)*(uOkoli*2.1+uOhen*vS*7.*m)*(.30+.70*smoothstep(-.5,.9,r.y))*mix(1.25,.35,dr)*ao; // kov: odraz okolí
  else c+=(uOkoli*1.2+uMlhaB*1.6)*fr*(1.-dr)*.55*ao;
  c+=(odlesk(n,o,uSmer,dr,od)*uKlic*st*2.4+odlesk(n,o,bn,dr,od)*vec3(3.4,1.05,.26)*3./(1.+d2*.10))*ao*(listi?.5:1.);
  if(uStmav>0.) c*=smoothstep(uStmav,1.,vP.y);
  ven=vec4(dolad(zamlz(c,K*da)),1.);
}`;
// do stínové mapy stačí hloubka: listí má díry, co je nad uStrop, nestíní
const F_STINU = `${HLAVA}
in vec3 vP,vN,vQ; in vec4 vB; in vec2 vU; in float vS; flat in ivec2 vM; flat in vec2 vO; uniform float uStrop; uniform mediump sampler2DArray uBarvy;
void main(){ if(vP.y>uStrop||vB.a>.95) discard; if(vB.a>.06&&vB.a<.14){ if(vM.x>15&&vM.x<24){ if(texture(uBarvy,vec3(vU,float(vM.x))).a<.38) discard; } else { vec3 q=abs(vN); vec2 u=(q.y>.6?vQ.xz:q.x>q.z?vQ.zy:vQ.xy)*.8333; if(textureLod(uBarvy,vec3(u,13.),1.).a<.05+clamp((.128-vB.a)/.058,0.,1.)*.8) discard; } } }`;
const V_ZEM = `${HLAVA}
layout(location=0) in vec4 aP; uniform mat4 uPV; uniform vec3 uStred; uniform float uY,uSit; out vec3 vP; out float vCelo;
void main(){ vP=uSit>.5?aP.xyz:vec3(aP.x*220.+uStred.x,uY,aP.y*220.+uStred.z); vCelo=uSit>.5?aP.w:0.; gl_Position=uPV*vec4(vP,1.); }`;
// uTyp: 0 dlaždice, 1 sníh, 2 tráva a listí, 3 skála a popel, 4 zlato; uVrstvy = povrch země, druhý povrch ve skvrnách, cesta.
// Mapa: R světlo ohňů, G tma, B tekutina, A cesta; druhá mapa R = propast
const F_ZEM = `${HLAVA}
in vec3 vP; in float vCelo; out vec4 ven;
${OHEN_GLSL}
uniform float uSit,uHori,uPatro; uniform vec3 uStred,uOko,uZemA,uZemB,uCesta,uTekut,uHloubka; uniform float uVyska,uSvit,uCas,uSviti,uY; uniform vec4 uPlamen,uMapa,uOkrehek; uniform float uMokro; uniform int uTyp; uniform ivec3 uVrstvy; uniform sampler2D uPodlaha,uPropast;
${DOLADENI}
${SUM}
${SVETLO}
${POVRCH}
${STINY}
vec3 lava(vec2 p,out float z){ // žhavé praskliny mezi krami ztuhlé kůry
  vec2 w=p+vec2(sum(p*.9+uCas*.03),sum(p*.9+9.-uCas*.03))*.9; float a=sum(w*.55+vec2(uCas*.05,uCas*.025))*.6+sum(w*1.7-uCas*.06)*.4; z=smoothstep(.50,.06,abs(a-.5)*3.6+(sum(w*6.)-.5)*.20);
  vec4 k=texture(uBarvy,vec3(p*.33+uCas*.004,8.)),t=texture(uTvary,vec3(p*.33+uCas*.004,8.)); z=max(z,smoothstep(.75,.35,t.w)*.55*smoothstep(.75,.35,abs(a-.5)*3.)); return mix(uTekut*vec3(.05,.10,.2)*(k.rgb*1.6)*(.5+t.x),uTekut*1.35,z*z)+uTekut.r*vec3(.60,.24,.03)*pow(z,6.); }
// povrch položený na zem dvakrát, pokaždé jinak natočený, aby nebylo poznat, že se opakuje
void naZem(int m,vec2 x,float jinak){
  float k=DL[m]; vec2 u=x*k,a=dFdx(u),b=dFdy(u); const mat2 R=mat2(.8,.6,-.6,.8); float l=float(m);
  vec4 c=textureGrad(uBarvy,vec3(u,l),a,b),t=textureGrad(uTvary,vec3(u,l),a,b); t.xy=t.xy*2.-1.;
  if(jinak>.001&&uJednou<.5){ vec2 u2=R*u*.83+.37,a2=R*a*.83,b2=R*b*.83; vec4 c2=textureGrad(uBarvy,vec3(u2,l),a2,b2),t2=textureGrad(uTvary,vec3(u2,l),a2,b2); t2.xy=(t2.xy*2.-1.)*R; float q=smoothstep(-.12,.12,jinak-.5+(c2.a-c.a)*.5); c=mix(c,c2,q); t=mix(t,t2,q); }
  pB=c.rgb*c.rgb*2.; pV=c.a; pN=vec3(t.x,0.,t.y); pD=t.z; pA=t.w; }
void main(){
  vec2 x=vP.xz,uv=(x-uMapa.xy)*uMapa.zw;
  if(uSit>.5&&vP.y>uPatro+6.5&&length(x-uStred.xz)<17.) discard; // patro nad Balrogem nesmí zakrýt výhled
  if(uY<-1.&&vP.y<uY+.01){ float z; vec3 c=uHloubka*(.35+.9*sum(x*.06+uCas*.05)*sum(x*.17-uCas*.03)); if(uSviti>.5) c+=lava(x*.35,z)*.5; float pl=length(vP-uOko); ven=vec4(dolad(zamlz(c,(vP-uOko)*(.8+.7*smoothstep(35.,95.,pl)))),1.); return; } // z dálky propast splyne s mlhou
  float te0=texture(uPodlaha,uv).b,n1=sum(x*.23),n2=sum(x*1.3),n4=sum(x*.07+4.),okraj=(sum(x*1.1)-.5)*.30+(sum(x*4.)-.5)*.12;
  if(texture(uPropast,uv).r+okraj>.5) discard;
  vec4 sv=texture(uPodlaha,uv); float m=1.+.07*sin(uCas*9.+x.x*.6)+.05*sin(uCas*15.7+x.y*.6);
  vec2 kx=vCelo>.5?vec2(x.x+x.y,vP.y):x; bool dl=uTyp==0||uTyp==4;
  naZem(uVrstvy.x,kx,dl?0.:smoothstep(.35,.65,n4*.5+n1*.5)); vec3 z=mix(uZemA,uZemB,smoothstep(.35,.70,n1*.6+n2*.4))*pB*(dl?1.15:1.05),nn=pN; float vy=pV,dr=pD,ao=pA;
  if(uVrstvy.y>=0){ float k=smoothstep(.44,.60,n1*.55+n4*.45+(vy-.5)*-.10); if(k>.01){ naZem(uVrstvy.y,kx,0.); k=smoothstep(.35,.65,k+(pV-vy)*.55); z=mix(z,mix(uZemA,uZemB,.8)*pB*.95,k); nn=mix(nn,pN,k); vy=mix(vy,pV,k); dr=mix(dr,pD,k); ao=mix(ao,pA,k); } }
  float ce=sv.a+okraj*.6; if(ce>.30){ naZem(uVrstvy.z,kx,0.); ce=smoothstep(.40,.60,ce+(pV-vy)*.22); z=mix(z,uCesta*pB*1.12,ce); nn=mix(nn,pN,ce); dr=mix(dr,pD,ce); ao=mix(ao,pA,ce); }
  float breh=smoothstep(.10,.40,sv.b+okraj*.35)*(1.-uSviti); if(breh>.02&&te0<.99){ naZem(25,kx,0.); breh=smoothstep(.30,.70,breh+(pV-vy)*.5); z=mix(z,mix(uZemA,uZemB,.4)*pB*.75,breh); nn=mix(nn,pN,breh); dr=mix(dr,pD,breh); ao=mix(ao,pA,breh); vy=mix(vy,pV,breh); } // bahnitý břeh
  float vz=length(vP-uOko); if(vz<11.&&uJednou<.5){ vec4 t=texture(uTvary,vec3(kx*DL[uVrstvy.x]*4.7,float(uVrstvy.x))); float q=.6*smoothstep(11.,4.,vz); nn.xz+=(t.xy*2.-1.)*q; ao*=mix(1.,t.w,q); } // zrno zblízka
  float lz=uMokro>.01&&vCelo<.5?uMokro*smoothstep(.52,.66,n1*.42+n4*.38+(1.-vy)*.34):0.,vlh=uMokro*smoothstep(.25,.6,n1*.5+(1.-vy)*.5); z*=1.-.45*max(vlh,lz); dr=mix(dr,.34,vlh*.7); // vlhko a louže v prohlubních
  z*=.66+.60*n4; z/=1.+1.5*dot(z,vec3(.3333)); // sníh a světlá dlažba se na slunci nepřepálí
  vec3 N=vCelo>.5?normalize(vec3(uOko.x-vP.x,0.,uOko.z-vP.z)*vec3(abs(dFdx(vP.x))<1e-4&&abs(dFdy(vP.x))<1e-4?1.:0.,0.,abs(dFdx(vP.z))<1e-4&&abs(dFdy(vP.z))<1e-4?1.:0.)+vec3(0.,.001,0.)):vec3(0.,1.,0.);
  vec3 n=normalize(N+(vCelo>.5?vec3(0.,nn.z,0.):nn)*(uTyp==1?1.5:1.2)*(1.-.94*lz)); dr=mix(dr,.06,lz); ao=mix(ao,1.,lz);
  float te=smoothstep(.44,.56,sv.b+okraj*.5); vec3 o=normalize(uOko-vP),c;
  float d=length(x-uStred.xz),bal=exp(-d*d/30.)*uHori,st=stin(vP,vec3(0.,1.,0.),uSmer); vec3 bn=normalize(vec3(uStred.x-x.x,2.6,uStred.z-x.y));
  // odkud svítí ohně: kam v mapě světla přibývá
  vec2 e=vec2(.9,0.); vec3 on=normalize(vec3(texture(uPodlaha,uv+e.xy*uMapa.zw).r-texture(uPodlaha,uv-e.xy*uMapa.zw).r,.16+sv.r*.35,texture(uPodlaha,uv+e.yx*uMapa.zw).r-texture(uPodlaha,uv-e.yx*uMapa.zw).r));
  if(te>.5){ float zz; if(uSviti>.5){ c=lava(x,zz); }
    else { // voda: vlnky ve dvou směrech, odraz oblohy a světel
      float h1=sum(x*1.1+uCas*vec2(.35,.22)),h2=sum(x*2.6-uCas*vec2(.30,.45)),h3=sum(x*6.5+uCas*vec2(-.6,.5)); vec2 g=vec2(sum(x*1.1+vec2(.25,0.)+uCas*vec2(.35,.22))-h1,sum(x*1.1+vec2(0.,.25)+uCas*vec2(.35,.22))-h1)*1.5+vec2(sum(x*2.6+vec2(.3,0.)-uCas*vec2(.30,.45))-h2,sum(x*2.6+vec2(0.,.3)-uCas*vec2(.30,.45))-h2)*.8+(h3-.5)*.10;
      vec3 w=normalize(vec3(-g.x,2.4,-g.y)),r=reflect(-o,w); float fr=.03+.97*pow(1.-max(dot(w,o),0.),4.5);
      c=uTekut*(.45+.5*n1)*(.6+.4*st)+(uMlhaB*1.5+uOkoli*.7+uZareB*.6*pow(max(dot(r,uZareS),0.),6.))*fr*.95+min(odlesk(w,o,uSmer,.22,vec3(.03))*2.2,vec3(.28))*uKlic*st+odlesk(w,o,bn,.35,vec3(.03))*ohniva(vec3(4.,1.2,.3))*3./(1.+d*d*.06)*uHori+sv.r*uOhen*(.10+pow(max(dot(r,on),0.),24.)*1.6);
      if(uOkrehek.a>.01){ // bažina: okřehek, řasy a listí na hladině, hustší u břehu
        vec2 xo=x+vec2(sum(x*.4+uCas*.02),sum(x*.4+7.))*.8; float ok=sum(xo*.55)*.5+sum(xo*1.9)*.3+sum(xo*7.)*.2+smoothstep(.95,.5,sv.b+okraj*.3)*.22; naZem(24,xo*1.6,0.); ok=smoothstep(0.,.10,ok-(.80-.42*uOkrehek.a)+(pV-.5)*.16);
        vec3 no=normalize(vec3(0.,1.,0.)+pN*.55); vec3 co=uOkrehek.rgb*pB*(uKlic*max(dot(no,uSmer),0.)*st+uOkoli*pA+sv.r*m*uOhen*2.6+ohniva(vec3(1.6,.47,.13))*bal*.8); c=mix(c,co+odlesk(no,o,uSmer,.45,vec3(.04))*uKlic*st,ok*.96); } } }
  else { dr=mix(dr,.30,smoothstep(.12,.44,sv.b+okraj*.3)*(uSviti>.5?0.:1.)); // břeh je mokrý
    vec3 s=uKlic*max(dot(n,uSmer),0.)*st*1.1+(uOkoli*(.7+.3*n.y)+uKlic*.05)*ao+sv.r*m*uOhen*3.5*(.25+.95*max(dot(n,on),0.))*(.4+.6*ao)+ohniva(vec3(1.6,.47,.13))*bal*(.25+.95*max(dot(n,bn),0.))*ao;
    vec3 od=uTyp==4?z*1.2+.03:vec3(.04); if(uTyp==4) s*=.75;
    c=z*s+(odlesk(n,o,uSmer,dr,od)*uKlic*st*2.6+odlesk(n,o,bn,dr,od)*ohniva(vec3(3.4,1.05,.26))*bal*4.+odlesk(n,o,on,dr,od)*uOhen*sv.r*m*7.+uOkoli*pow(1.-max(dot(n,o),0.),4.)*(1.-dr)*.6)*ao;
    c*=1.-.55*smoothstep(.25,.44,sv.b+okraj*.5);
    if(lz>.02){ vec3 w=normalize(vec3((sum(x*3.+uCas*.4)-.5)*.05,1.,(sum(x*3.-uCas*.4+5.)-.5)*.05)),rr=reflect(-o,w); float fr=.04+.96*pow(1.-max(dot(w,o),0.),4.); c+=lz*fr*(uMlhaB*1.6+uOkoli*.8+uZareB*.7*pow(max(dot(rr,uZareS),0.),6.)+sv.r*uOhen*pow(max(dot(rr,on),0.),20.)*1.4); }
    if(uSviti>.5) c+=uTekut*.35*smoothstep(.05,.44,sv.b)*(.5+vy); }
  if(te<.5||uSviti<.5) c*=1.-(uStinP.y>.01?.45:.78-.10*uVyska)*exp(-d*d/(1.5+uVyska*.9));
  if(uSvit>.01){ vec2 a=x-uPlamen.xy,b=uPlamen.zw-uPlamen.xy; a-=b*clamp(dot(a,b)/dot(b,b),0.,1.); c+=(z*3.+.02)*vec3(1.,.36,.08)*uSvit*exp(-dot(a,a)/7.); }
  c*=sv.g*(1.-.50*vCelo);
  ven=vec4(dolad(zamlz(c*smoothstep(0.,.15,sv.g),vP-uOko)),1.);
}`;
const V_NEBE = `${HLAVA}
layout(location=0) in vec2 aP; out vec2 vS; void main(){ vS=aP; gl_Position=vec4(aP,1.,1.); }`;
// obloha: u obzoru barva mlhy, nahoře uNebe; záře (měsíc, sopka), mraky a hvězdy
const F_NEBE = `${HLAVA}
in vec2 vS; out vec4 ven; uniform vec3 uPrava,uNahoru,uVpred,uNebe; uniform vec4 uPul; uniform float uCas,uMraky,uHvezdy,uMesic,uBlesk,uHory;
${DOLADENI}
${SUM}
${SVETLO}
void main(){
  vec3 d=normalize(uVpred+uPrava*(vS.x*uPul.x+uPul.z)+uNahoru*(vS.y*uPul.y+uPul.w)); float y=max(d.y,0.),k=max(dot(d,uZareS),0.);
  vec3 c=mix(uMlhaB+uZareB*.22*pow(k,4.),uNebe,1.-exp(-y*3.2));
  if(uHvezdy>0.){ vec2 q=d.xz/(d.y+.35)*46.; float s=h(floor(q)); c+=uHvezdy*step(.988,s)*smoothstep(.35,.0,length(fract(q)-.5))*smoothstep(.06,.3,y)*(.5+.5*sin(uCas*2.+s*400.)); }
  c+=uZareB*(pow(k,12.)*.55+pow(k,90.)*.9); if(uMesic>0.) c+=uMesic*smoothstep(.9990,.9994,k)*(.75+.25*sum(d.xy*60.));
  if(uMraky>0.){ vec2 q=d.xz/(d.y+.22); float m=sum(q*1.5+uCas*.02)*.55+sum(q*3.7-uCas*.03)*.30+sum(q*9.)*.15; m=smoothstep(.42,.78,m)*uMraky*smoothstep(.0,.16,y); c=mix(c,uMlhaB*.75+uZareB*pow(k,5.)*.5+uBlesk*vec3(.5,.55,.7)*m,m*.85); }
  c+=uBlesk*vec3(.10,.11,.15);
  // daleká krajina: zem až k obzoru a tři řady hřebenů, ať mezi horami není nikdy prázdno
  if(d.y<.12){
    vec2 a=normalize(d.xz+vec2(.0001)); vec3 tma=uMlhaB*.42+uNebe*.12;
    if(d.y<-.01){ vec2 q=d.xz/-d.y; float m=sum(q*.05)*.6+sum(q*.17)*.4; c=mix(uMlhaB+uZareB*.22*pow(k,4.),tma*(.7+.7*m),smoothstep(.18,.55,-d.y)); } // pod obzorem stejná barva jako zem v mlze, ať není vidět, kde země končí
    for(int i=0;i<3;i++){ float f=float(i),r=uHory-.045*f+(sum(a*(2.6+f*1.3)+f*7.)-.5)*(.16-.02*f)+(sum(a*(11.+f*5.)+f*3.)-.5)*.035;
      c=mix(c,mix(uMlhaB+uZareB*.22*pow(k,4.),tma,.24+.15*f)*(.92+.16*sum(d.xz*9.+d.y*14.)),smoothstep(r,r-.004,d.y)*smoothstep(r-.30,r-.10,d.y)*smoothstep(-.03,.005,d.y)); }
  }
  ven=vec4(dolad(c),1.);
}`;
// počasí: vločky, popel, listí nebo jiskry v krabici kolem kamery
const V_POC = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; uniform mat4 uPV; uniform vec3 uOko,uPrava,uNahoru,uVitr; uniform float uCas,uVel,uToc; out vec2 vR; out float vA,vN;
void main(){ vec3 B=vec3(34.,18.,34.),p=aM.xyz*B+uVitr*uCas*(.7+.6*aM.w); p+=vec3(sin(uCas*1.3+aM.w*40.),0.,cos(uCas*1.1+aM.w*60.))*.6; vec3 s=uOko-vec3(0.,4.,0.); p=mod(p-s,B)-B*.5+s;
  float l=length(p-uOko); vA=smoothstep(17.,11.,l)*smoothstep(.8,2.5,l)*step(.05,p.y); vN=aM.w; float u=uCas*uToc*(aM.w*4.-2.)+aM.w*9.,c=cos(u),q=sin(u); vR=aR; vec2 r=mat2(c,q,-q,c)*(aR*vec2(1.,uToc>0.?abs(sin(u*1.7))*.8+.2:1.));
  gl_Position=uPV*vec4(p+(uPrava*r.x+uNahoru*r.y)*uVel*(.6+.8*aM.w),1.); }`;
const F_POC = `${HLAVA}
in vec2 vR; in float vA,vN; out vec4 ven; uniform vec4 uBarva; void main(){ float a=(1.-dot(vR,vR))*vA; if(a<=0.) discard; ven=vec4(uBarva.rgb*(.6+.7*vN)*min(1.,a*1.6),min(1.,a*1.6)*uBarva.a); }`;
// opar: velké měkké chuchvalce nad zemí
const V_OPAR = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; uniform mat4 uPV; uniform vec3 uOko,uPrava,uNahoru; uniform float uCas; out vec2 vR,vT; out float vA;
void main(){ float n=aM.w*7.31; vec3 p=vec3(aM.x+sin(uCas*.17+n)*1.6,aM.y,aM.z+cos(uCas*.13+n*2.)*1.6); float l=length(p-uOko); vA=smoothstep(2.5,8.,l)*smoothstep(70.,40.,l); vR=aR; vT=aR*1.3+vec2(n+uCas*.05,n*2.-uCas*.04);
  gl_Position=uPV*vec4(p+uPrava*aR.x*aM.w+uNahoru*aR.y*aM.w*.45,1.); }`;
const F_OPAR = `${HLAVA}
in vec2 vR,vT; in float vA; out vec4 ven; uniform vec4 uBarva;
${SUM}
void main(){ float a=1.-dot(vR,vR); if(a<=0.) discard; a*=smoothstep(.25,.85,sum(vT*2.)*.6+sum(vT*5.)*.4)*vA*uBarva.a; ven=vec4(uBarva.rgb*a,a*.8); }`;
// střely: šmouha od místa proti směru letu; barva s jasem
const V_STR = `${HLAVA}
layout(location=0) in vec2 aR; layout(location=1) in vec4 aM; layout(location=2) in vec4 aV; layout(location=3) in vec3 aB; uniform mat4 uPV; uniform vec3 uOko; out vec2 vR; out vec3 vB;
void main(){ vec3 b=aM.xyz-aV.xyz,p=mix(aM.xyz,b,aR.y*.5+.5),s=cross(length(aV.xyz)<1e-4?vec3(0.,1.,0.):aV.xyz,uOko-p); s/=max(length(s),1e-5); vec3 u=normalize(aV.xyz+vec3(0.,1e-5,0.)); vR=aR; vB=aB;
  gl_Position=uPV*vec4(p+s*aR.x*aM.w-u*aR.y*aM.w,1.); }`;
const F_STR = `${HLAVA}
in vec2 vR; in vec3 vB; out vec4 ven; void main(){ float a=max(0.,1.-dot(vR,vR)); ven=vec4(vB*a+vec3(1.)*max(vB.r,max(vB.g,vB.b))*pow(a,5.)*.6,0.); }`;

const DALEKO = 62,
  MAX_STREL = 160,
  CTVEREC = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

const BUNKA = 24,
  DROBNE = 0.21, // m, menší podrobnosti se v dálce slijí
  JEMNE = 0.055, // m, ještě menší nejsou vidět ani zblízka
  DALKA = 28, // odsud dál jen hrubé tvary
  ZBLIZKA = 6; // dál od Balroga se kreslí zjednodušené tvary
// zjednodušený tvar: body blízko sebe (DROBNE a podobný směr) splynou, trojúhelníky bez plochy zmizí; listí zůstává
function zjednodus(P, N, B, T, DROBNE, dalky) {
  const kam = new Uint16Array(P.length / 3),
    mam = new Map(),
    L = [];
  let list = 0,
    karta = 0; // karty (číslo povrchu 16–23) mají čtyři body za sebou, v dálce zmizí každá druhá
  const kart = new Uint16Array(kam.length);
  for (let i = 0; i < kam.length; i++) {
    const a = B[i * 14 + 13],
      p = B[i * 14 + 9];
    if ((p & 24) === 16) {
      if (!(p >> 5)) karta++;
      kart[i] = karta;
      kam[i] = i;
      continue;
    }
    if (a > 14 && a < 33) {
      // listí: ze šestiúhelníku trojúhelník (okraj má průhlednost 17)
      kam[i] = i && a === 17 && B[(i - 1) * 14 + 13] === 17 && kam[i - 1] === i - 1 ? i - 1 : i;
      continue;
    }
    // kůra a skály jsou oblé: slijí se víc a bez ohledu na směr plochy; ostatní jen body se stejným směrem (hrany domů zůstanou)
    const oble = (p & 31) === 10 || (dalky && !(p & 31)),
      sit = oble ? DROBNE * (dalky ? 1.15 : 1.7) : DROBNE;
    let n = oble ? 1 : 0;
    for (let c = 0; c < 3; c++) n = n * 1024 + Math.round(P[i * 3 + c] / sit) + 512;
    if (!oble) {
      const x = Math.abs(N[i * 3]),
        y = Math.abs(N[i * 3 + 1]),
        z = Math.abs(N[i * 3 + 2]);
      if (dalky) n = n * 7 + (y > x && y > z ? (N[i * 3 + 1] > 0 ? 1 : 2) : x > z ? (N[i * 3] > 0 ? 3 : 4) : N[i * 3 + 2] > 0 ? 5 : 6);
      else for (let c = 0; c < 3; c++) n = n * 3 + Math.round(N[i * 3 + c] * 0.8) + 1;
    }
    if (!mam.has(n)) mam.set(n, i);
    kam[i] = mam.get(n);
  }
  const stejny = (a, b) => Math.abs(P[a * 3] - P[b * 3]) + Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) + Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) < 1e-4;
  for (let i = 0; i < T.length; i += 3) {
    const a = kam[T[i]],
      b = kam[T[i + 1]],
      c = kam[T[i + 2]];
    if (!stejny(a, b) && !stejny(b, c) && !stejny(a, c)) {
      if (dalky && (kart[a] ? kart[a] % 2 : B[a * 14 + 13] > 14 && B[a * 14 + 13] < 33 && ++list % 2)) continue; // v dálce stačí půlka listí
      L.push(a, b, c);
    }
  }
  return serad(new Uint16Array(L), kam.length);
}
// je kvádr [x0, y0, z0, x1, y1, z1] aspoň zčásti v záběru kamery? (levá, pravá, dolní, horní a blízká rovina)
function vZaberu(M, k) {
  for (let i = 0; i < 5; i++) {
    const s = i & 1 ? -1 : 1,
      r = i >> 1,
      a = M[3] + s * M[r],
      b = M[7] + s * M[4 + r],
      c = M[11] + s * M[8 + r];
    if (a * k[a > 0 ? 3 : 0] + b * k[b > 0 ? 4 : 1] + c * k[c > 0 ? 5 : 2] + M[15] + s * M[12 + r] < 0) return false;
  }
  return true;
}

// špína na zdech podle druhu země: barva a síla
const SPINA = [[0.035, 0.028, 0.022, 0.55], [0.16, 0.17, 0.20, 0.35], [0.040, 0.046, 0.022, 0.75], [0.040, 0.030, 0.024, 0.75], [0.030, 0.026, 0.016, 0.45]];
// čím je pokrytá země (js/povrch.js): základ, skvrny (-1 = nejsou), cesta
const ZEME = [[4, -1, 4], [7, -1, 5], [6, 5, 5], [8, 5, 5], [15, -1, 4]];

export function novaMista(gl) {
  const povrch = novyPovrch(gl),
    stiny = noveStiny(gl),
    trava = novaTrava(gl),
    prS = program(gl, V, F_STINU),
    pr = program(gl, V, F),
    nastaveno = new Set(),
    prCele = program(gl, V, F.replace(DIRA, '')), // bez děr v obraze
    zem = program(gl, V_ZEM, F_ZEM),
    nebe = program(gl, V_NEBE, F_NEBE),
    poc = program(gl, V_POC, F_POC),
    opar = program(gl, V_OPAR, F_OPAR),
    str = program(gl, V_STR, F_STR);
  const buf = (d, jak = gl.STATIC_DRAW, kam = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(kam, b);
    gl.bufferData(kam, d, jak);
    return b;
  };
  const vao = (f = () => {}) => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    f();
    gl.bindVertexArray(null);
    return v;
  };
  const rohy = () => {
    buf(CTVEREC);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };
  const kus = (i, n, krok, od) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, krok, od);
    gl.vertexAttribDivisor(i, 1);
  };
  const plocha = vao(rohy),
    VLOCEK = 420,
    vPoc = vao(() => {
      rohy();
      buf(Float32Array.from({ length: VLOCEK * 4 }, () => Math.random()));
      kus(1, 4, 0, 0);
    }),
    strData = new Float32Array(MAX_STREL * 11);
  let strBuf;
  const vStr = vao(() => {
    rohy();
    strBuf = buf(strData.byteLength, gl.DYNAMIC_DRAW);
    kus(1, 4, 44, 0);
    kus(2, 4, 44, 16);
    kus(3, 3, 44, 32);
  });
  const dekoduj = s => {
    const B = bajty(s.body),
      T = bajty(s.troj),
      q = new DataView(B.buffer),
      P = new Float32Array(s.n * 3),
      N = new Float32Array(s.n * 3);
    let r = 0;
    for (let i = 0; i < s.n; i++) {
      for (let c = 0; c < 3; c++) {
        P[i * 3 + c] = (q.getInt16(i * 14 + c * 2, true) / 32767) * s.m;
        N[i * 3 + c] = q.getInt8(i * 14 + 6 + c) / 127;
      }
      r = Math.max(r, Math.hypot(P[i * 3], P[i * 3 + 2]));
    }
    const tr = zjednodus(P, N, B, new Uint16Array(T.buffer), JEMNE);
    return { n: s.n, P, N, B, T: tr, listi: B.some((b, i) => i % 14 === 13 && b > 14 && b < 33), L: zjednodus(P, N, B, tr, DROBNE), D: zjednodus(P, N, B, tr, Math.max(DROBNE, Math.min(0.9, s.m * 0.085)), true), r };
  };
  const mapaTex = (sir, hl, d) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sir, hl, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    for (const [k, h] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, h);
    return t;
  };

  // krajina nebo skalní masiv kolem mapy: za stěnami nikdy není prázdno. Výška roste se vzdáleností od místností.
  function teren(D, W, vsude, casti) {
    const K = 2, // m, krok sítě
      N = 12, // čtverec = N × N polí
      venku = W.venku || !!D.vysky,
      zaklad = D.vysky ? W.dno || -14 : 0,
      [vys, sirka] = W.teren || (venku ? [13, 26] : [20, 7]),
      kraj = venku ? 66 : 14,
      sumf = (x, z) => Math.sin(x * 0.061 + 1.3 * Math.sin(z * 0.047)) * 0.5 + Math.sin(z * 0.083 + 1.7 * Math.sin(x * 0.039 + 2)) * 0.3 + Math.sin((x + z) * 0.21 + Math.sin(x * 0.17)) * 0.13 + Math.sin(x * 0.53 - z * 0.47) * 0.07,
      daleko = (x, z) => {
        let n = 1e9;
        for (const m of vsude) {
          const dx = Math.max(m[0] - x, 0, x - m[2]),
            dz = Math.max(m[1] - z, 0, z - m[3]),
            d = dx * dx + dz * dz;
          if (d < n) n = d;
        }
        return Math.sqrt(n);
      },
      // co stojí dál od cesty (domy, věže), nesmí terén zasypat
      stoji = [];
    for (let i = 0; i < D.kusy.length; i += 9) {
      const x = D.kusy[i + 1] / 100,
        z = D.kusy[i + 2] / 100,
        y = D.kusy[i + 3] / 100;
      if (!D.kusy[i + 8] && y > -4 && daleko(x, z) > 7) stoji.push([x, z, y]);
    }
    const vyska = (x, z, d) => {
      const t = Math.min(1, Math.max(0, d - 2) / sirka),
        s = t * t * (3 - 2 * t),
        n = sumf(x, z);
      let h = venku ? 0.15 + vys * s * (0.62 + 0.55 * n) + 0.5 * n * Math.min(1, d / 6) : 11 + (vys - 11) * s + 2.6 * n;
      for (const [a, b, y] of stoji) {
        const q = Math.hypot(a - x, b - z);
        if (q < 16) h = Math.min(h, y - 0.1 + Math.max(0, q - 5) * 0.9);
      }
      return zaklad + h;
    };
    const x0 = Math.min(...vsude.map(m => m[0])) - kraj,
      z0 = Math.min(...vsude.map(m => m[1])) - kraj,
      nx = Math.ceil((Math.max(...vsude.map(m => m[2])) + kraj - x0) / K / N),
      nz = Math.ceil((Math.max(...vsude.map(m => m[3])) + kraj - z0) / K / N),
      S = nx * N + 1,
      L = nz * N + 1,
      H = new Float32Array(S * L),
      Dd = new Float32Array(S * L);
    for (let j = 0; j < L; j++)
      for (let i = 0; i < S; i++) {
        const x = x0 + i * K,
          z = z0 + j * K,
          d = (Dd[j * S + i] = daleko(x, z));
        H[j * S + i] = venku || d >= 2 ? vyska(x, z, d) : -12;
      }
    const vyr = (i, j) => H[Math.min(L - 1, Math.max(0, j)) * S + Math.min(S - 1, Math.max(0, i))],
      A = W.zem.a,
      B = W.zem.b;
    for (let cj = 0; cj < nz; cj++)
      for (let ci = 0; ci < nx; ci++) {
        const V = new ArrayBuffer((N + 1) * (N + 1) * 24),
          f = new Float32Array(V),
          i8 = new Int8Array(V),
          u8 = new Uint8Array(V);
        let y0 = 1e9,
          y1 = -1e9,
          blizko = 1e9,
          v = 0;
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= N; i++, v++) {
            const gi = ci * N + i,
              gj = cj * N + j,
              d = Dd[gj * S + gi],
              x = x0 + gi * K,
              z = z0 + gj * K,
              y = d < 2 ? zaklad - 12 : H[gj * S + gi];
            if (d >= 2) blizko = Math.min(blizko, d);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
            f.set([x, y, z], v * 6);
            const nxx = vyr(gi - 1, gj) - vyr(gi + 1, gj),
              nzz = vyr(gi, gj - 1) - vyr(gi, gj + 1),
              l = Math.hypot(nxx, 2 * K, nzz),
              ny = (2 * K) / l;
            i8[v * 24 + 12] = (nxx / l) * 127;
            i8[v * 24 + 13] = ny * 127;
            i8[v * 24 + 14] = (nzz / l) * 127;
            let sv = 0;
            if (d < 14)
              for (const o of D.ohne) {
                const d2 = (o[0] - x) ** 2 + (o[1] - z) ** 2 + ((o[2] ?? 1.9) - y) ** 2;
                if (d2 < 330) sv += 0.7 / (1 + d2 / 7);
              }
            i8[v * 24 + 15] = Math.min(127, sv * 64);
            const t = 0.5 + 0.5 * sumf(x * 1.7 + 40, z * 1.7),
              skala = Math.min(1, Math.max(0, (0.86 - ny) * 4));
            for (let c = 0; c < 3; c++) u8[v * 24 + 16 + c] = 255 * Math.sqrt(Math.min(1, (A[c] + (B[c] - A[c]) * t) * (1 - 0.35 * skala)));
            u8[v * 24 + 19] = 0.46 * 255;
            u8[v * 24 + 20] = 30;
          }
        if (blizko > kraj) continue;
        const I = [],
          ctverec = k => {
            for (let j = 0; j < N; j += k)
              for (let i = 0; i < N; i += k) {
                const a = j * (N + 1) + i,
                  b = a + k,
                  c = a + k * (N + 1),
                  d = c + k;
                I.push(a, c, b, b, c, d);
              }
            return I.length;
          },
          n = ctverec(1),
          vse = ctverec(2);
        let b1, b2;
        const va = vao(() => {
          b1 = buf(V);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12);
          gl.enableVertexAttribArray(2);
          gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
          gl.enableVertexAttribArray(3);
          gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 20);
          b2 = buf(new Uint32Array(I), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
        });
        casti.push({ va, b1, b2, n, nl: vse - n, nd: 0, m: [x0 + ci * N * K, y0, z0 + cj * N * K, x0 + (ci + 1) * N * K, y1, z0 + (cj + 1) * N * K], dalka: false, d: 0 });
      }
  }

  // data místa → sítě po místnostech, mapy země, ohně a opar
  function postav(D, W) {
    const dily = D.dily.map(dekoduj),
      M = D.mistnosti,
      vsude = [...M, ...(D.vzduch || [])],
      kos = new Map(); // čtverce po BUNKA metrech: kreslí se jen ty, které kamera vidí; 'dalka' = kulisy na obzoru
    for (let i = 0; i < D.kusy.length; i += 9) {
      const q = D.kusy.slice(i, i + 9),
        kl = q[8] ? 'dalka' : Math.floor(q[1] / 100 / BUNKA) + ',' + Math.floor(q[2] / 100 / BUNKA),
        d = dily[q[0]];
      if (!kos.has(kl)) kos.set(kl, { kusy: [], n: 0, t: 0, l: 0, d: 0 });
      const k = kos.get(kl);
      k.kusy.push(q);
      k.n += d.n;
      k.t += d.T.length + d.L.length + d.D.length;
      k.l += d.T.length;
      k.d += d.D.length;
    }
    const casti = [];
    kos.forEach((k, ki) => {
      const V = new ArrayBuffer(k.n * 24),
        f = new Float32Array(V),
        i8 = new Int8Array(V),
        u8 = new Uint8Array(V),
        I = new Uint32Array(k.t);
      let v = 0,
        t = 0,
        l = k.l, // za plnými trojúhelníky leží zjednodušené a za nimi tvary do dálky
        dl = k.t - k.d,
        x0 = 1e9,
        z0 = 1e9,
        x1 = -1e9,
        z1 = -1e9,
        y0 = 1e9,
        y1 = -1e9;
      for (const [di, X, Z, Y, U, SX, SY, tint] of k.kusy) {
        const d = dily[di],
          c = Math.cos(U / 1000),
          s = Math.sin(U / 1000),
          sx = SX / 1000,
          sy = SY / 1000,
          px = X / 100,
          py = Y / 100,
          pz = Z / 100,
          R = d.r * sx,
          natoceni = Math.round(U / 1000 / 0.0245437) & 255,
          jas = Math.sqrt(tint / 100),
          ohne = ki !== 'dalka' ? D.ohne.filter(o => Math.hypot(o[0] - px, o[1] - pz) < 16 + R) : [];
        x0 = Math.min(x0, px - R);
        x1 = Math.max(x1, px + R);
        z0 = Math.min(z0, pz - R);
        z1 = Math.max(z1, pz + R);
        for (let i = 0; i < d.T.length; i++) I[t++] = v + d.T[i];
        for (let i = 0; i < d.L.length; i++) I[l++] = v + d.L[i];
        for (let i = 0; i < d.D.length; i++) I[dl++] = v + d.D[i];
        for (let i = 0; i < d.n; i++, v++) {
          const ax = d.P[i * 3] * sx,
            az = d.P[i * 3 + 2] * sx,
            x = px + c * ax + s * az,
            y = py + d.P[i * 3 + 1] * sy,
            z = pz - s * ax + c * az;
          let nx = d.N[i * 3] / sx,
            ny = d.N[i * 3 + 1] / sy,
            nz = d.N[i * 3 + 2] / sx;
          const l = Math.hypot(nx, ny, nz) || 1;
          [nx, ny, nz] = [(c * nx + s * nz) / l, ny / l, (c * nz - s * nx) / l];
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
          f[v * 6] = x;
          f[v * 6 + 1] = y;
          f[v * 6 + 2] = z;
          i8[v * 24 + 12] = nx * 127;
          i8[v * 24 + 13] = ny * 127;
          i8[v * 24 + 14] = nz * 127;
          let sv = 0;
          for (const o of ohne) {
            const dx = o[0] - x,
              dy = (o[2] ?? 1.9) - y,
              dz = o[1] - z,
              d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < 330) sv += Math.max(0.12, 0.2 + (0.8 * (nx * dx + ny * dy + nz * dz)) / Math.sqrt(d2 + 0.01)) / (1 + d2 / 7);
          }
          i8[v * 24 + 15] = Math.min(127, sv * 64);
          const o = i * 14 + 10,
            a = d.B[o + 3];
          for (let q = 0; q < 3; q++) u8[v * 24 + 16 + q] = Math.min(255, d.B[o + q] * (a > 243 ? 1 : jas));
          u8[v * 24 + 19] = a;
          u8[v * 24 + 20] = d.B[i * 14 + 9] & 31;
          u8[v * 24 + 21] = natoceni;
          u8[v * 24 + 22] = d.B[i * 14 + 9] >> 5;
        }
      }
      let b1, b2;
      const va = vao(() => {
        b1 = buf(V);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 20);
        b2 = buf(I, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
      });
      casti.push({ va, b1, b2, n: k.l, nl: k.t - k.l - k.d, nd: k.d, listi: k.kusy.some(q => dily[q[0]].listi), m: [x0, y0, z0, x1, y1, z1], dalka: ki === 'dalka', d: 0 });
    });
    if (!W.pad) teren(D, W, vsude, casti);
    // mapa země
    const kr = W.venku ? 30 : 3,
      BOD = Math.max(0.4, Math.sqrt(((Math.max(...vsude.map(m => m[2])) - Math.min(...vsude.map(m => m[0])) + 2 * kr) * (Math.max(...vsude.map(m => m[3])) - Math.min(...vsude.map(m => m[1])) + 2 * kr)) / 900000)),
      x0 = Math.min(...vsude.map(m => m[0])) - kr,
      z0 = Math.min(...vsude.map(m => m[1])) - kr,
      sir = Math.ceil((Math.max(...vsude.map(m => m[2])) + kr - x0) / BOD),
      hl = Math.ceil((Math.max(...vsude.map(m => m[3])) + kr - z0) / BOD),
      sv = new Float32Array(sir * hl),
      tma = new Float32Array(sir * hl).fill(W.venku ? 1 : 0),
      te = new Uint8Array(sir * hl),
      ce = new Uint8Array(sir * hl),
      pr_ = new Uint8Array(sir * hl);
    const okoli = (ax, az, bx, bz, f) => {
      const i0 = Math.max(0, Math.floor((ax - x0) / BOD)),
        i1 = Math.min(sir - 1, Math.ceil((bx - x0) / BOD)),
        j1 = Math.min(hl - 1, Math.ceil((bz - z0) / BOD));
      for (let j = Math.max(0, Math.floor((az - z0) / BOD)); j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * sir + i, x0 + (i + 0.5) * BOD, z0 + (j + 0.5) * BOD);
    };
    if (!W.venku)
      for (const [a, b, c, d] of vsude)
        okoli(a - 1, b - 1, c + 1, d + 1, (i, x, z) => {
          tma[i] = Math.max(tma[i], Math.min(1, (Math.min(x - a, c - x, z - b, d - z) + 1) / 2.6));
        });
    for (const [ox, oz, , sila = 1] of D.ohne)
      okoli(ox - 17, oz - 17, ox + 17, oz + 17, (i, x, z) => {
        sv[i] += (0.7 * sila) / (1 + ((x - ox) ** 2 + (z - oz) ** 2 + 3.6) / 7) - 0.016;
      });
    for (const [kx, kz, r, volne] of D.kruhy)
      if (volne !== 3)
        okoli(kx - r - 3, kz - r - 3, kx + r + 3, kz + r + 3, (i, x, z) => {
          const d = Math.max(0, Math.hypot(x - kx, z - kz) - r * 0.8);
          if (d < 3) tma[i] *= 1 - 0.6 * Math.exp(-Math.pow(d / (0.3 + r * 0.4), 2));
        });
    // tvary: [druh, x0, z0, x1, z1, r] 1 cesta, 2 tekutina, 3 propast (úsečky s tloušťkou), 4 pevná zem v propasti, 5 propast jako obdélník
    for (const [t, ax, az, bx, bz, r] of D.tvary || [])
      okoli(Math.min(ax, bx) - r - 1, Math.min(az, bz) - r - 1, Math.max(ax, bx) + r + 1, Math.max(az, bz) + r + 1, (i, x, z) => {
        const u = t === 5 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1))),
          d = t === 5 ? Math.max(ax - x, x - bx, az - z, z - bz) : Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) - r,
          v = Math.max(0, Math.min(1, 0.5 - d / (t === 1 ? 1.6 : 1.1))) * 255;
        if (t === 1) ce[i] = Math.max(ce[i], v);
        else if (t === 2) te[i] = Math.max(te[i], v);
        else if (t === 4) pr_[i] = Math.min(pr_[i], 255 - v);
        else pr_[i] = Math.max(pr_[i], v);
      });
    const A = new Uint8Array(sir * hl * 4),
      B = new Uint8Array(sir * hl * 4);
    for (let i = 0; i < sir * hl; i++) {
      A[i * 4] = Math.min(255, Math.max(0, sv[i]) * 127);
      A[i * 4 + 1] = tma[i] * 255;
      A[i * 4 + 2] = te[i];
      A[i * 4 + 3] = ce[i];
      B[i * 4] = pr_[i];
    }
    const chuch = (D.opary || []).flatMap(([x, z, r]) =>
      Array.from({ length: Math.max(3, Math.round(r * 0.9)) }, () => {
        const u = Math.random() * 6.283,
          d = Math.sqrt(Math.random()) * r;
        return [x + Math.sin(u) * d, 0.5 + Math.random() * 1.6, z + Math.cos(u) * d, 2.6 + Math.random() * 2.6];
      })
    );
    let bOpar;
    const vOpar = vao(() => {
      rohy();
      bOpar = buf(new Float32Array(chuch.flat()));
      kus(1, 4, 0, 0);
    });
    // stoupající místa: podlahy a schody jako síť; čtvrté číslo = svislé čelo schodu
    let vSit = null,
      bSit = null,
      nSit = 0;
    if (D.vysky) {
      const Q = [],
        ctyr = (a, b, c, d, w) => Q.push(...a, w, ...b, w, ...c, w, ...b, w, ...d, w, ...c, w);
      D.vysky.forEach(([osa, p0, h0, p1, h1], i) => {
        const [ax, az, bx, bz] = D.mistnosti[i],
          bod = (p, h, s) => (osa ? [s ? bx : ax, h, p] : [p, h, s ? bz : az]),
          [q0, q1] = osa ? [az, bz] : [ax, bx],
          pas = (a, b, h) => ctyr(bod(a, h, 0), bod(b, h, 0), bod(a, h, 1), bod(b, h, 1), 0);
        if (h0 === h1) return pas(q0, q1, h0);
        const n = Math.max(1, Math.round(Math.abs(h1 - h0) / 0.42)),
          [pa, pb] = [Math.min(p0, p1), Math.max(p0, p1)],
          [ha, hb] = p0 < p1 ? [h0, h1] : [h1, h0];
        if (pa > q0) pas(q0, pa, ha);
        if (pb < q1) pas(pb, q1, hb);
        for (let j = 0; j < n; j++) {
          const a = pa + ((pb - pa) * j) / n,
            b = pa + ((pb - pa) * (j + 1)) / n,
            h = ha + ((hb - ha) * (j + 0.5)) / n,
            pred = j ? h - (hb - ha) / n : ha;
          pas(a, b, h);
          ctyr(bod(a, pred, 0), bod(a, pred, 1), bod(a, h, 0), bod(a, h, 1), 1);
        }
        const h = hb - (hb - ha) / n / 2;
        ctyr(bod(pb, h, 0), bod(pb, h, 1), bod(pb, hb, 0), bod(pb, hb, 1), 1);
      });
      nSit = Q.length / 4;
      vSit = vao(() => {
        bSit = buf(new Float32Array(Q));
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      });
    }
    return { D, W, casti, vrstvy: ZEME[W.zem.typ].map((v, i) => (i === 2 && v === 5 && W.zem.cesta && W.zem.cesta[0] > 0.2 && W.zem.typ > 1 ? 4 : v)), vSit, bSit, nSit, vOpar, bOpar, nOpar: chuch.length, podlaha: mapaTex(sir, hl, A), propast: mapaTex(sir, hl, B), jePropast: pr_.some(x => x > 127), mapa: [x0, z0, 1 / (sir * BOD), 1 / (hl * BOD)] };
  }
  const zahod = m => {
    for (const c of m.casti) {
      gl.deleteVertexArray(c.va);
      gl.deleteBuffer(c.b1);
      gl.deleteBuffer(c.b2);
    }
    if (m.vSit) {
      gl.deleteVertexArray(m.vSit);
      gl.deleteBuffer(m.bSit);
    }
    gl.deleteVertexArray(m.vOpar);
    gl.deleteBuffer(m.bOpar);
    gl.deleteTexture(m.podlaha);
    gl.deleteTexture(m.propast);
  };
  // světlo a mlha místa do programu
  const svetlo = (u, W, kam) => {
    const [sk, so] = stiny.sila(W); // když se kreslí stíny, svítí slunce víc a okolí míň, ať jsou vidět
    gl.uniform3f(u.uKlic, W.klic[0] * sk, W.klic[1] * sk, W.klic[2] * sk);
    gl.uniform3fv(u.uSmer, W.smerN);
    gl.uniform3f(u.uOkoli, W.okoli[0] * so, W.okoli[1] * so, W.okoli[2] * so);
    gl.uniform3fv(u.uOhen, W.ohen);
    gl.uniform3fv(u.uMlhaB, W.mlha);
    gl.uniform1f(u.uMlhaD, W.dal * kam.daleko);
    gl.uniform3fv(u.uZareB, W.zare);
    gl.uniform3fv(u.uZareS, W.zareN);
  };
  return {
    postav,
    zahod,
    povrch,
    stiny,
    // stavby a krajina kolem [x, y, z] do stínové mapy
    stin(m, M, dosah, strop, x, z, cas = 0) {
      gl.useProgram(prS.p);
      gl.uniformMatrix4fv(prS.u.uPV, false, M);
      gl.uniform1f(prS.u.uStrop, strop);
      gl.uniform1f(prS.u.uCas, cas);
      povrch.uniformy(prS.u);
      const zjed = pulka();
      for (const c of m.casti) {
        const [a, , b, d, , e] = c.m;
        if (c.dalka || Math.hypot(Math.max(a - x, 0, x - d), Math.max(b - z, 0, z - e)) > dosah * 1.45) continue;
        gl.bindVertexArray(c.va);
        gl.drawElements(gl.TRIANGLES, zjed ? c.nl : c.n, gl.UNSIGNED_INT, zjed ? c.n * 4 : 0);
      }
    },
    kresli(m, kam, cil, cas) {
      const { W } = m,
        dohled = Math.min(DALEKO, W.dal * 1.7) * kam.daleko;
      // přílet kouká daleko: mlha je řidší, měří se od oka a nic se nerozpouští
      if (kam.daleko > 1) cil = kam.oko.map((o, i) => o + (kam.cil[i] - o) * 0.01);
      for (const c of m.casti) {
        const [a, , b, d, , e] = c.m;
        c.d = c.dalka ? 999 : Math.hypot(Math.max(a - cil[0], 0, cil[0] - d), Math.max(b - cil[2], 0, cil[2] - e));
      }
      m.casti.sort((a, b) => a.d - b.d); // od nejbližších: co je zakryté, se nepočítá
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      const nastav = ({ p, u }) => {
        gl.useProgram(p);
        gl.uniformMatrix4fv(u.uPV, false, kam.PV);
        gl.uniform3fv(u.uOko, kam.oko);
        gl.uniform3fv(u.uCil, cil);
        gl.uniform1f(u.uCas, cas);
        gl.uniform1f(u.uStmav, W.stmav || 0);
        gl.uniform4fv(u.uPokryv, W.pokryv || [0, 0, 0, 9]);
        gl.uniform2i(u.uTeren, m.vrstvy[0], W.zem.typ === 1 ? 7 : W.pokryvDruh || 24);
        gl.uniform4fv(u.uSpina, W.spina || SPINA[W.zem.typ]);
        gl.uniform1f(u.uMokro, W.mokro || 0);
        povrch.uniformy(u);
        stiny.uniformy(u, false);
        svetlo(u, W, kam);
      };
      let ted = null;
      nastaveno.clear();
      const dira = Math.hypot(kam.oko[0] - cil[0], kam.oko[2] - cil[2]) + 6,
        blizko = pulka() ? 3 : ZBLIZKA,
        daleko = pulka() ? 18 : DALKA;
      const kusy = c => {
          gl.bindVertexArray(c.va);
          if (c.d > daleko && c.nd && !c.dalka && kam.daleko === 1) gl.drawElements(gl.TRIANGLES, c.nd, gl.UNSIGNED_INT, (c.n + c.nl) * 4);
          else if (c.d > blizko) gl.drawElements(gl.TRIANGLES, c.nl, gl.UNSIGNED_INT, c.n * 4);
          else gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0);
        },
        zapni = q => {
          if (q === ted) return;
          ted = q;
          if (!nastaveno.has(q)) nastaveno.add(q), nastav(q);
          else gl.useProgram(q.p);
        };
      // průhled na Balroga a listí mají v obraze díry, ostatní ne
      for (const c of m.casti) {
        c.vid = c.dalka || (c.d <= dohled && vZaberu(kam.PV, c.m));
        c.diry = c.listi || (!c.dalka && c.d <= dira);
      }
      m.casti.sort((a, b) => a.dalka - b.dalka || a.d - b.d); // odpředu dozadu: co je zakryté, se nepočítá
      for (const c of m.casti) {
        if (!c.vid) continue;
        const q = c.diry ? pr : prCele;
        zapni(q);
        gl.uniform1f(q.u.uDalka, c.dalka ? W.dalkaMlha || 0.3 : 0);
        kusy(c);
      }
      gl.disable(gl.CULL_FACE);
    },
    // země, dno propasti a obloha
    zem(m, kam, stred, vyska, plamen, cas) {
      const { W } = m;
      if (W.pad) stred = [stred[0], 0, stred[2]];
      gl.bindVertexArray(plocha);
      gl.useProgram(zem.p);
      const u = zem.u;
      gl.uniformMatrix4fv(u.uPV, false, kam.PV);
      gl.uniform3fv(u.uStred, stred);
      gl.uniform3fv(u.uOko, kam.oko);
      gl.uniform1f(u.uVyska, vyska);
      gl.uniform4f(u.uPlamen, plamen[0], plamen[1], plamen[2], plamen[3]);
      gl.uniform1f(u.uSvit, plamen[4]);
      gl.uniform1f(u.uHori, this.hori ?? 1);
      nastavOhen(gl, u);
      gl.uniform1f(u.uPatro, this.patro || 0);
      gl.uniform1f(u.uCas, cas);
      gl.uniform4fv(u.uMapa, m.mapa);
      gl.uniform1i(u.uTyp, W.zem.typ);
      gl.uniform3i(u.uVrstvy, ...m.vrstvy);
      povrch.uniformy(u);
      stiny.uniformy(u, false);
      gl.uniform3fv(u.uZemA, W.zem.a);
      gl.uniform3fv(u.uZemB, W.zem.b);
      gl.uniform3fv(u.uCesta, W.zem.cesta || [0.1, 0.09, 0.08]);
      gl.uniform3fv(u.uTekut, W.tekut || [0.02, 0.05, 0.07]);
      gl.uniform1f(u.uSviti, W.lava ? 1 : 0);
      gl.uniform1f(u.uMokro, W.mokro || 0);
      gl.uniform4fv(u.uOkrehek, W.okrehek || [0, 0, 0, 0]);
      gl.uniform3fv(u.uHloubka, W.hloubka || W.mlha);
      svetlo(u, W, kam);
      gl.uniform1i(u.uPodlaha, 0);
      gl.uniform1i(u.uPropast, 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, m.propast);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, m.podlaha);
      gl.uniform1f(u.uY, 0);
      gl.uniform1f(u.uSit, m.vSit ? 1 : 0);
      if (m.vSit) {
        gl.bindVertexArray(m.vSit);
        gl.drawArrays(gl.TRIANGLES, 0, m.nSit);
        gl.bindVertexArray(plocha);
        gl.uniform1f(u.uSit, 0);
      } else if (!W.pad) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      trava(m, kam, stred, cas, this.hori ?? 1, u => svetlo(u, W, kam), stiny);
      gl.useProgram(zem.p);
      gl.bindVertexArray(plocha);
      if (m.jePropast || W.dno) {
        gl.uniform1f(u.uY, W.dno || -26);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const n = nebe.u,
        z = kam.vpred || [kam.cil[0] - kam.oko[0], kam.cil[1] - kam.oko[1], kam.cil[2] - kam.oko[2]],
        l = Math.hypot(...z) || 1;
      gl.useProgram(nebe.p);
      gl.uniform3fv(n.uPrava, kam.prava);
      gl.uniform3fv(n.uNahoru, kam.nahoru);
      gl.uniform3f(n.uVpred, z[0] / l, z[1] / l, z[2] / l);
      gl.uniform4f(n.uPul, kam.pul[0], kam.pul[1], kam.pul[2] || 0, kam.pul[3] || 0);
      gl.uniform3fv(n.uNebe, W.nebe);
      gl.uniform1f(n.uCas, cas);
      gl.uniform1f(n.uMraky, W.mraky || 0);
      gl.uniform1f(n.uHory, W.venku || m.D.vysky ? 0.055 : -0.12); // pod střechou není nad zdí vidět krajina
      gl.uniform1f(n.uHvezdy, W.hvezdy || 0);
      gl.uniform1f(n.uMesic, W.mesic || 0);
      const b = W.blesky ? Math.max(0, Math.sin(cas * 0.9) * Math.sin(cas * 0.37 + 1) - 0.86) * 7 : 0;
      gl.uniform1f(n.uBlesk, b > 0 ? b * (0.5 + 0.5 * Math.sin(cas * 60)) : 0);
      svetlo(n, W, kam);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    // opar a počasí (po Balrogovi)
    vzduch(m, kam, cas, pul) {
      const { W } = m;
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      if (m.nOpar && W.opar) {
        gl.useProgram(opar.p);
        gl.uniformMatrix4fv(opar.u.uPV, false, kam.PV);
        gl.uniform3fv(opar.u.uOko, kam.oko);
        gl.uniform3fv(opar.u.uPrava, kam.prava);
        gl.uniform3fv(opar.u.uNahoru, kam.nahoru);
        gl.uniform1f(opar.u.uCas, cas);
        gl.uniform4fv(opar.u.uBarva, W.opar);
        gl.bindVertexArray(m.vOpar);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.nOpar);
      }
      const p = W.pocasi;
      if (!p) return;
      gl.useProgram(poc.p);
      gl.uniformMatrix4fv(poc.u.uPV, false, kam.PV);
      gl.uniform3fv(poc.u.uOko, kam.oko);
      gl.uniform3fv(poc.u.uPrava, kam.prava);
      gl.uniform3fv(poc.u.uNahoru, kam.nahoru);
      gl.uniform3fv(poc.u.uVitr, p.vitr);
      gl.uniform1f(poc.u.uCas, cas);
      gl.uniform1f(poc.u.uVel, p.vel);
      gl.uniform1f(poc.u.uToc, p.toc || 0);
      gl.uniform4fv(poc.u.uBarva, p.barva);
      gl.bindVertexArray(vPoc);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(VLOCEK, pul ? p.n >> 1 : p.n));
    },
    // střely a blesky: { x, y, z, dx, dy, dz (šmouha), r, b: [r,g,b] }; sčítá se se světlem
    strely(L, kam, vys) {
      const n = Math.min(MAX_STREL, L.length);
      if (!n) return;
      for (let i = 0; i < n; i++) {
        const s = L[i];
        strData.set([s.x, s.y + (vys ? vys(s.x, s.z) : 0), s.z, s.r, s.dx || 0, s.dy || 0, s.dz || 0, 0, s.b[0], s.b[1], s.b[2]], i * 11);
      }
      gl.useProgram(str.p);
      gl.uniformMatrix4fv(str.u.uPV, false, kam.PV);
      gl.uniform3fv(str.u.uOko, kam.oko);
      gl.bindBuffer(gl.ARRAY_BUFFER, strBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, strData, 0, n * 11);
      gl.bindVertexArray(vStr);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  };
}
