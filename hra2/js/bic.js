/* Nový bič (E) a ohnivý vír (5): dlouhý hořící provaz, ohnivá plachta za ním a žhavá stopa na zemi.
   Celý tvar počítá grafická karta z jednoho času t (s od začátku švihu), procesor posílá jen pár čísel. Zásahy v boj.js (bojSleh)
   berou tutéž dráhu (uhelSlehu), takže nepřítele to zraní přesně ve chvíli, kdy přes něj bič přejde.
   druh: 0 zleva/zprava ve výseči 90° · 2 těžké prásknutí rovně dopředu · 3 vír kolem těla */
import { nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { program } from './model.js';

export const PUL = 0.785; // rad, půlka výseče (90°)
// od, do = kdy bič letí; zasah = kdy práskne; dalsi = kdy jde navázat; konec = kdy zmizí
export const SLEHY = [
  { od: 0.07, do: 0.23, zasah: 0.2, dalsi: 0.36, konec: 0.46 },
  { od: 0.07, do: 0.23, zasah: 0.2, dalsi: 0.36, konec: 0.46 },
  { od: 0.14, do: 0.3, zasah: 0.3, dalsi: 0.64, konec: 0.86 }
];
export const NAVIC = 2.4; // m, o kolik dál dosáhne těžké prásknutí
const PRES = PUL + 0.12; // bič švihne o kousek dál, než kam zraňuje
const hl = x => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
// kde je zrovna špička biče při švihu do strany (rad od osy, −PRES až PRES ve směru švihu)
export const uhelSlehu = t => -PRES + 2 * PRES * hl((t - 0.035 - SLEHY[0].od) / (SLEHY[0].do - SLEHY[0].od));

const DIL = 72, // dílků provazu
  PA = 34, // plachta: dílků podle stáří
  PS = 5; // a podél biče
const DRAHA = `#version 300 es
precision highp float;
uniform mat4 uPV; uniform vec3 uRuka,uStred,uOko; uniform vec4 uS; uniform vec4 uT; uniform float uCas; // uS = úhel, strana, dosah, druh; uT = čas, od, do, konec
float hl(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
// místo na biči: s 0 = ruka, 1 = špička; t = čas
vec3 bod(float s,float t){
  float L=uS.z, od=uT.y, k=uT.z, a=uS.x, r, y; vec3 p;
  if(uS.w>2.5){ // vír: spirála z ruky ven a dolů
    float m=hl(t/.35)*(1.-hl((t-uT.w+.3)/.3)); a+=uS.y*(t*9.2-s*s*1.9); r=L*s*m*(.94+.06*sin(t*7.)); y=mix(uRuka.y,mix(1.5,.75,m)+.35*sin(t*5.+s*3.),smoothstep(0.,.55,s));
    p=uStred+vec3(sin(a)*r,y,cos(a)*r);
  } else if(uS.w>1.5){ // shora dolů před sebe, pak leží na zemi a stáhne se
    float tl=t-.055*s*s, u=hl((tl-od)/(k-od)), e=mix(2.5,-.16,u*u), m=mix(.55,1.,hl((t-.02)/.2))*(1.-hl((t-k-.22)/(uT.w-k-.22))); r=L*s*m;
    y=2.7+sin(e)*r+.5*sin(s*9.-t*30.)*s*(1.-u)*.6; float lez=u*smoothstep(0.,.5,s); y=mix(y,.12+.22*abs(sin(s*11.-t*26.))*exp(-max(0.,t-k)*9.),lez);
    float v=cos(e)*r, b=.35*sin(s*8.-t*22.)*s*exp(-max(0.,t-k)*7.); p=uStred+vec3(sin(a)*v+cos(a)*b,y,cos(a)*v-sin(a)*b);
  } else { // vodorovný švih: špička se opožďuje a na konci práskne
    float tl=t-.05*s*sqrt(s), u=hl((tl-od)/(k-od)), m=mix(.45,1.,hl(t/.11))*(1.-hl((t-k-.05)/(uT.w-k-.05))); a+=uS.y*${PRES.toFixed(3)}*(2.*u-1.); r=L*s*m*(1.-.05*sin(u*3.14));
    y=mix(uRuka.y,mix(1.75,1.05,u),smoothstep(0.,.5,s))+.30*sin(s*10.-t*34.)*s*(1.-s*.4); a+=.10*sin(s*8.-t*40.)*s;
    p=uStred+vec3(sin(a)*r,y,cos(a)*r);
  }
  return mix(vec3(uRuka.x,uRuka.y+uStred.y,uRuka.z),p,smoothstep(0.,.34,s));
}`;
const V_PROVAZ = `${DRAHA}
uniform float uSirka; out vec2 vQ;
void main(){ float s=float(gl_VertexID/2)/${DIL}.,b=float(gl_VertexID%2)*2.-1.; vec3 p=bod(s,uT.x),d=bod(s+.01,uT.x)-bod(max(0.,s-.01),uT.x),o=uOko-p;
  vec3 n=cross(length(d)<1e-5?vec3(0.,1.,0.):d,o); n/=max(length(n),1e-5); vQ=vec2(s,b); gl_Position=uPV*vec4(p+n*b*uSirka*mix(1.,.38,s),1.); }`;
// provaz: tmavý spletený opasek, ve spárách žhne; kolem něj hoří plameny
const F_PROVAZ = `#version 300 es
precision highp float; in vec2 vQ; out vec4 ven; uniform sampler2D uSum; uniform float uCas,uSila,uDel;
${OHEN_GLSL}
void main(){ float a=abs(vQ.y), j=.26; float w=texture(uSum,vec2(vQ.x*2.1-uCas*.9,vQ.y*.16+uCas*.13)).r, z=texture(uSum,vec2(vQ.x*5.3-uCas*1.7,vQ.y*.3)).r;
  float pl=smoothstep(1.,.12,a+(w-.42)*1.5)*(.55+.9*z); vec3 c=mix(vec3(.85,.10,.012),vec3(1.,.46,.09),smoothstep(.2,.9,pl)); c=mix(c,vec3(1.,.80,.42),smoothstep(j+.12,j-.05,a)*.6);
  float pas=smoothstep(j,j-.10,a), spar=smoothstep(.16,.02,abs(fract(vQ.x*uDel*5.+a*.9)-.5))*smoothstep(.02,.12,a), zar=smoothstep(.48,.70,w); // články kůže, žhnou jen místy
  vec3 kuze=vec3(.045,.018,.012)*(1.-a/j*.7)+vec3(1.,.26,.03)*(spar*(.10+.75*zar)+.55*zar*zar);
  vec3 v=mix(ohniva(c)*pl*.85,ohniva(kuze),pas*.8); float kr=smoothstep(0.,.03,vQ.x)*uSila; ven=vec4(v*kr,mix(pl*.30,.92,pas)*kr); }`;
const V_PLACHTA = `${DRAHA}
uniform float uStari; out vec3 vQ;
void main(){ int q=gl_VertexID/6,r=gl_VertexID%6; ivec2 o=r==0?ivec2(0):r==1||r==3?ivec2(1,0):r==2||r==5?ivec2(0,1):ivec2(1); if(r==5) o=ivec2(0,1); if(r==4) o=ivec2(1,1);
  float a=float(q%${PA}+o.x)/${PA}.,s=mix(.30,1.,float(q/${PA}+o.y)/${PS}.); float t=uT.x-a*uStari; float nic=step(t,uS.w>2.5?0.:uT.y*.6);
  vec3 p=bod(s,max(t,uS.w>2.5?0.:uT.y*.6)); p.y+=a*a*.35; vQ=vec3(a,s,1.-nic); gl_Position=uPV*vec4(p,1.); }`;
const F_PLACHTA = `#version 300 es
precision highp float; in vec3 vQ; out vec4 ven; uniform sampler2D uSum; uniform float uCas,uSila; uniform vec4 uS;
${OHEN_GLSL}
void main(){ float a=vQ.x,s=vQ.y; float w=texture(uSum,vec2(a*.30+uCas*.35,s*1.5)).r, z=texture(uSum,vec2(a*.75-uCas*.6,s*4.4+w*.5)).r;
  float okraj=smoothstep(.45,.97,s)*smoothstep(1.,.985,s), h=okraj*1.05+.12-a*1.30+(w-.5)*1.5+(z-.5)*1.5; h*=smoothstep(.30,.55,s)*vQ.z; if(h<=0.) discard;
  h=min(1.,h); vec3 c=mix(vec3(.55,.045,.008),vec3(1.,.30,.035),smoothstep(.05,.5,h)); c=mix(c,vec3(1.,.62,.20),smoothstep(.72,1.,h)*(1.-a*1.6));
  float k=uSila*(1.-a*a); ven=vec4(ohniva(c)*h*k*.82,h*k*.45); }`;
// žhavá stopa na zemi: výseč, pruh nebo prstenec; ukazuje, kam bič dosáhl
const V_ZEM = `#version 300 es
precision highp float; uniform mat4 uPV; uniform vec3 uStred; uniform vec4 uS; out vec2 vQ;
void main(){ vec2 r=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; vQ=r*(uS.z+.6); gl_Position=uPV*vec4(uStred.x+vQ.x,.06,uStred.z+vQ.y,1.); }`;
const F_ZEM = `#version 300 es
precision highp float; in vec2 vQ; out vec4 ven; uniform sampler2D uSum; uniform vec4 uS,uT; uniform vec3 uStred; uniform float uCas,uSila;
${OHEN_GLSL}
void main(){ float r=length(vQ),L=uS.z,s=sin(uS.x),c=cos(uS.x),pr=vQ.x*s+vQ.y*c,bo=vQ.x*c-vQ.y*s,m; vec2 q=(uStred.xz+vQ)*.21;
  float w=texture(uSum,q).r,z=texture(uSum,q*2.7+w*.2).r,u=atan(bo,pr),stari=0.;
  if(uS.w>2.5){ m=smoothstep(L*.35,L*.95,r)*smoothstep(L+.25,L-.15,r)*.75; }
  else if(uS.w>1.5){ if(uT.x<uT.z) discard; stari=(uT.x-uT.z)*1.7; m=smoothstep(.75+w*.5,.1,abs(bo+(w-.5)*.9))*smoothstep(.6,1.6,pr)*smoothstep(L+.2,L-.5,pr)*1.6; }
  else { float k=${PUL.toFixed(3)}, kde=u*uS.y, ted=clamp((uT.x-uT.y-.03)/(uT.z-uT.y),0.,1.); float a=-k+2.*k*ted*ted*(3.-2.*ted); if(kde>a) discard; stari=max(0.,uT.x-uT.y-.03-(kde+k)/(2.*k)*(uT.z-uT.y))*2.6;
    m=smoothstep(k+.02,k-.10,abs(u))*(smoothstep(L*.55,L*.97,r)*smoothstep(L+.12,L-.12,r)*1.1+.20*smoothstep(1.,3.,r)*step(r,L)); }
  float zil=1.-smoothstep(0.,.075,abs(z-.5)), h=m*(.18+1.0*smoothstep(.42,.75,w)+1.5*zil)*max(0.,1.-stari*stari*.8); if(h<.01) discard;
  vec3 b=mix(vec3(.6,.05,.006),vec3(1.,.42,.07),min(1.,h)); ven=vec4(ohniva(b)*h*.8*uSila,min(.5,m*.35*max(0.,1.-stari))*uSila); }`;

export function novyBic(gl) {
  const provaz = program(gl, V_PROVAZ, F_PROVAZ),
    plachta = program(gl, V_PLACHTA, F_PLACHTA),
    zem = program(gl, V_ZEM, F_ZEM),
    vao = gl.createVertexArray();
  // b = { ruka [x, y nad Balrogem, z], stred [x, výška, z], uhel, strana, dosah, druh, t, od, do, konec, sila }
  return {
    kresli(kam, b, sum, cas) {
      gl.bindVertexArray(vao);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      const L = b.dosah + (b.druh === 2 ? NAVIC : 0);
      for (const g of [zem, plachta, provaz]) {
        const { u } = g;
        gl.useProgram(g.p);
        gl.uniformMatrix4fv(u.uPV, false, kam.PV);
        gl.uniform3fv(u.uStred, b.stred);
        gl.uniform4f(u.uS, b.uhel, b.strana, L, b.druh);
        gl.uniform4f(u.uT, b.t, b.od, b.do, b.konec);
        gl.uniform1i(u.uSum, 0);
        gl.uniform1f(u.uCas, cas % 60);
        gl.uniform1f(u.uSila, b.sila);
        nastavOhen(gl, u);
        if (g === zem) {
          if (b.stred[1] < 2.5) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          continue;
        }
        gl.uniform3fv(u.uRuka, b.ruka);
        gl.uniform3fv(u.uOko, kam.oko);
        if (g === plachta) {
          gl.uniform1f(u.uStari, b.druh === 3 ? 0.42 : 0.15);
          gl.drawArrays(gl.TRIANGLES, 0, PA * PS * 6);
        } else {
          gl.uniform1f(u.uSirka, 0.27);
          gl.uniform1f(u.uDel, L);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, DIL * 2 + 2);
        }
      }
      gl.depthMask(true);
    }
  };
}
