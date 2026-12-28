/* Živá tráva kolem Balroga na travnatých místech: trsy tenkých stébel, která se vlní ve větru a před Balrogem se ohnou.
   Žádná data: místo trsu se počítá z čísla kusu v shaderu, kde růst nemá (cesta, voda, propast, zdi), pozná z mapy podlahy. */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { DOLADENI, program } from './model.js';
import { STINY } from './povrch.js';
import { nizka, pulka } from './vykon.js';

const STEBEL = 9, // v jednom trsu
  BODU = STEBEL * 9; // stéblo = tři trojúhelníky
const V = `#version 300 es
precision highp float;
uniform mat4 uPV; uniform vec3 uStred,uOko,uZemA,uZemB,uVzhled; uniform float uCas; uniform vec3 uSit; uniform vec4 uMapa; uniform sampler2D uPodlaha,uPropast;
out vec3 vP,vN,vC; out float vV,vS;
float h(vec2 p){ p=fract(p*vec2(.3183,.3678)+.1); p+=dot(p,p+19.19); return fract(p.x*p.y*95.43); }
float sum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  int n=int(uSit.x); float kr=uSit.y; vec2 b=(floor(uStred.xz/kr)+vec2(gl_InstanceID%n-n/2,gl_InstanceID/n-n/2)); // čtverec sítě, stojí na místě ve světě
  vec2 r=vec2(h(b+3.1),h(b+17.7)),x=(b+r)*kr; float d=distance(x,uStred.xz);
  vec4 z=vec4(0.); float roste=0.; vec2 uv=(x-uMapa.xy)*uMapa.zw;
  if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.&&d<uSit.z){ z=textureLod(uPodlaha,uv,0.); float shluk=sum(x*.33)*.65+sum(x*1.1)*.35;
    roste=smoothstep(.34,.18,z.a)*smoothstep(.22,.08,z.b)*step(textureLod(uPropast,uv,0.).r,.2)*smoothstep(.30,.55,z.g)*smoothstep(.20,.42,shluk)*smoothstep(uSit.z,uSit.z*.72,d); }
  if(roste<.08||dot(x-uOko.xz,uStred.xz-uOko.xz)<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  int s=gl_VertexID/9,v=gl_VertexID%9; float q=h(b*1.7+float(s)*3.3),q2=h(b*2.3+float(s)*7.1),u=q*6.2832;
  // tři trojúhelníky: spodek, střed, špička
  float t=v<6?(v==0||v==1||v==3?0.:.52):(v==8?1.:.52), str=(v==0||v==2||v==3||v==5||v==6)?-1.:1.; if(v==3) str=1.; if(v==4) str=1.; if(v==5) str=-1.;
  if(v==1) str=1.; if(v==2) str=-1.;
  float vys=(uVzhled.x+uVzhled.y*q2*q2)*(.45+.55*roste)*(.7+.6*sum(x*.21)),sir=(.013+.011*q)*(1.-t*.75)*(1.+d*.05); if(v==8) str=0.;
  vec2 sm=vec2(cos(u),sin(u)),kol=vec2(-sm.y,sm.x);
  float ohyb=(.25+.55*q2)*t*t; vec2 vitr=vec2(.8,.45)*(sum(x*.16-uCas*vec2(.55,.35))-.35)*.55*t*t+kol*sin(uCas*2.1+q*20.)*.03*t;
  vec2 od=x-uStred.xz; float dl=length(od); vec2 slap=od/max(dl,.1)*smoothstep(2.3,.6,dl)*1.1*t; float dole=1.-.72*smoothstep(2.1,.5,dl);
  vec3 p=vec3(x.x,0.,x.y); p.xz+=sm*(.04+.13*q2)+(sm*ohyb+vitr+slap)*vys+kol*sir*str; p.y=vys*t*(1.-.35*ohyb)*dole-.01;
  vP=p; vN=normalize(vec3(kol.x*str*.55,.9,kol.y*str*.55)+vec3(sm.x,0.,sm.y)*-.35*(1.-t)); vV=t; vS=z.r;
  vec3 zel=mix(uZemA,uZemB,smoothstep(.35,.70,sum(x*.23)*.6+q*.4)); float such=step(uVzhled.z,q)*.8;
  vC=mix(zel*vec3(.92,1.12,.80),zel.ggb*vec3(1.15,.95,.55),such)*(.50+.95*t)*(.80+.4*q2)*z.g; gl_Position=uPV*vec4(p,1.); }`;
const F = `#version 300 es
precision highp float;
in vec3 vP,vN,vC; in float vV,vS; out vec4 ven;
uniform vec3 uOko,uStred,uKlic,uSmer,uOkoli,uOhen,uMlhaB,uZareB,uZareS; uniform float uMlhaD,uCas,uHori;
${OHEN_GLSL}
${DOLADENI}
${STINY}
void main(){
  vec3 n=normalize(vN),o=normalize(uOko-vP),d=vP-uOko; if(dot(n,o)<0.) n=normalize(n+o*.6);
  float st=stin(vP,vec3(0.,1.,0.),uSmer),pros=pow(max(dot(-o,uSmer),0.),3.),m=1.+.07*sin(uCas*9.+vP.x*.6); vec3 b=vec3(uStred.x,2.6,uStred.z)-vP; float d2=dot(b,b);
  vec3 c=vC*(uKlic*st*(max(dot(n,uSmer),0.)*.9+.25+pros*1.6*vV)+uOkoli*(.45+.65*vV)+vS*m*uOhen*3.6+ohniva(vec3(1.9,.58,.16))*uHori*(.35+.65*max(dot(n,normalize(b)),0.))*exp(-d2/34.));
  c+=vV*vV*uKlic*st*.045*pow(max(dot(n,normalize(uSmer+o)),0.),16.);
  float l=length(d); c=mix(c,uMlhaB+uZareB*pow(max(dot(d/l,uZareS),0.),4.)*.6,1.-exp(-pow(l/uMlhaD,2.)));
  ven=vec4(dolad(c),1.); }`;

export function novaTrava(gl) {
  let p = null;
  const prazdne = gl.createVertexArray();
  // spolecne(u) = světlo místa (misto.js), stiny = stínová mapa
  return (m, kam, stred, cas, hori, spolecne, stiny) => {
    const { W } = m;
    if (W.zem.typ !== 2 || m.D.vysky || nizka() || kam.daleko > 1) return;
    if (!p) p = program(gl, V, F);
    const { u } = p,
      [n, krok] = pulka() ? [44, 0.52] : [104, 0.32];
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(u.uPV, false, kam.PV);
    gl.uniform3fv(u.uOko, kam.oko);
    gl.uniform3fv(u.uStred, stred);
    gl.uniform1f(u.uCas, cas);
    gl.uniform1f(u.uHori, hori);
    nastavOhen(gl, u);
    gl.uniform3f(u.uSit, n, krok, (n * krok) / 2 - krok);
    gl.uniform3fv(u.uVzhled, W.trava || [0.17, 0.32, 0.93]); // výška, rozptyl výšky, od kolika je stéblo suché
    gl.uniform4fv(u.uMapa, m.mapa);
    gl.uniform3fv(u.uZemA, W.zem.a);
    gl.uniform3fv(u.uZemB, W.zem.b);
    spolecne(u);
    stiny.uniformy(u, false);
    gl.uniform1i(u.uPodlaha, 0);
    gl.uniform1i(u.uPropast, 1);
    gl.bindVertexArray(prazdne);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, BODU, n * n);
  };
}
