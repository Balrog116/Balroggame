/* Poslední úprava obrazu jako u filmové kamery: hra se nakreslí vyhlazená bokem, spočítá se zastínění koutů a míst, kde věci stojí na zemi (SSAO),
   záře kolem ohně a lávy (bloom) a barvy se lehce sladí. Slabý telefon (nizka) a VR kreslí rovnou na obrazovku. */
import { program } from './model.js';
import { nizka, pulka } from './vykon.js';

const H = `#version 300 es
precision highp float;`;
const V = `${H}
layout(location=0) in vec2 aP; out vec2 vU; void main(){ vU=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
// zastínění: kolem bodu se zkusí okolní body; co je blízko před plochou, bere jí světlo
const F_AO = `${H}
in vec2 vU; out vec4 ven; uniform highp sampler2D uHl; uniform vec2 uPul,uBod; uniform vec3 uProj; uniform float uKolik;
float dal(vec2 u){ return uProj.y/(textureLod(uHl,u,0.).r*2.-1.+uProj.x); }
vec3 misto(vec2 u){ float d=dal(u); return vec3((u*2.-1.)*uPul*d,d); }
void main(){
  vec3 p=misto(vU); if(p.z>70.){ ven=vec4(1.,1.,0.,1.); return; }
  vec2 b=uBod; vec3 l=p-misto(vU-vec2(b.x,0.)),r=misto(vU+vec2(b.x,0.))-p,d=p-misto(vU-vec2(0.,b.y)),h=misto(vU+vec2(0.,b.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(h.z)?d:h)); if(dot(n,p)>0.) n=-n;
  float s=0.,u=6.283*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))),R=1.15,a=0.; vec2 m=R/(uPul*p.z*2.); m=min(m,vec2(.22));
  for(float i=0.;i<uKolik;i++){ float t=(i+.5)/uKolik; vec2 q=vec2(cos(u),sin(u))*m*t; u+=2.4; vec3 v=misto(vU+q)-p; float vv=dot(v,v),vn=dot(v,n)-.012*p.z; float f=max(R*R-vv,0.)/(R*R); s+=f*f*max(vn/(sqrt(vv)+.05),0.); }
  ven=vec4(clamp(1.-s*2.6/uKolik,0.,1.),clamp(p.z/70.,0.,1.),0.,1.); }`;
// rozmazání zastínění 4 × 4, které nepřeteče přes okraj předmětu
const F_AO2 = `${H}
in vec2 vU; out vec4 ven; uniform sampler2D uT; uniform vec2 uBod;
void main(){ vec2 c=texture(uT,vU).xy; float s=0.,w=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=texture(uT,vU+(vec2(x,y)-1.5)*uBod).xy; float k=max(0.,1.-abs(q.y-c.y)*70./(.25+c.y*4.))+1e-3; s+=q.x*k; w+=k; } ven=vec4(s/w,c.y,0.,1.); }`;
const F_JAS = `${H}
in vec2 vU; out vec4 ven; uniform sampler2D uT; uniform vec2 uBod;
vec3 k(vec2 o){ vec3 c=min(texture(uT,vU+o*uBod).rgb,vec3(1.)); float j=max(c.r,max(c.g,c.b)); return c*c*smoothstep(.62,1.,j); }
void main(){ ven=vec4((k(vec2(-1.,-1.))+k(vec2(1.,-1.))+k(vec2(-1.,1.))+k(vec2(1.,1.)))*.25,1.); }`;
const F_DOLU = `${H}
in vec2 vU; out vec4 ven; uniform sampler2D uT; uniform vec2 uBod;
void main(){ vec3 c=texture(uT,vU).rgb*4.; c+=texture(uT,vU-uBod).rgb+texture(uT,vU+uBod).rgb+texture(uT,vU+vec2(uBod.x,-uBod.y)).rgb+texture(uT,vU+vec2(-uBod.x,uBod.y)).rgb; ven=vec4(c/8.,1.); }`;
const F_NAHORU = `${H}
in vec2 vU; out vec4 ven; uniform sampler2D uT; uniform vec2 uBod;
void main(){ vec2 b=uBod; vec3 c=texture(uT,vU+vec2(-b.x*2.,0.)).rgb+texture(uT,vU+vec2(b.x*2.,0.)).rgb+texture(uT,vU+vec2(0.,b.y*2.)).rgb+texture(uT,vU-vec2(0.,b.y*2.)).rgb;
  c+=2.*(texture(uT,vU+b).rgb+texture(uT,vU-b).rgb+texture(uT,vU+vec2(b.x,-b.y)).rgb+texture(uT,vU+vec2(-b.x,b.y)).rgb); ven=vec4(c/12.*.9,1.); }`;
const F_KONEC = `${H}
in vec2 vU; out vec4 ven; uniform sampler2D uT,uZ,uAO; uniform vec2 uBod; uniform float uMaAO,uCas;
void main(){
  vec3 c=texture(uT,vU).rgb;
  vec3 k=texture(uT,vU+vec2(uBod.x,0.)).rgb+texture(uT,vU-vec2(uBod.x,0.)).rgb+texture(uT,vU+vec2(0.,uBod.y)).rgb+texture(uT,vU-vec2(0.,uBod.y)).rgb; c=max(c+clamp((c-k*.25)*.45,-.06,.06),0.); // lehké doostření
  float j=max(c.r,max(c.g,c.b));
  if(uMaAO>.5){ float a=texture(uAO,vU).r; c*=mix(mix(vec3(a),vec3(1.),vec3(.10,.05,.0)),vec3(1.),smoothstep(.55,.95,j)); }
  c+=texture(uZ,vU).rgb*vec3(.78,.70,.66)*(1.-c*.6);
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); // barvy o chlup sytější
  c=mix(c,c*c*(3.-2.*c),.28);                              // filmový kontrast
  c+=(vec3(.012,.014,.022)*(1.-l)-.006*l);                 // stíny do modra
  vec2 q=vU-.5; c*=1.-dot(q,q)*.42;
  c+=(fract(52.98*fract(dot(gl_FragCoord.xy+floor(uCas*24.)*5.6,vec2(.0671,.00584))))-.5)/160.; // zrno, ať v tmavé mlze nejsou pruhy
  ven=vec4(c,1.); }`;

export function novyObraz(gl) {
  let P = null, // programy až při prvním použití
    w = 0,
    h = 0,
    ao = false,
    Q = null,
    bezi = false;
  const plocha = gl.createVertexArray();
  gl.bindVertexArray(plocha);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const cil = (W, H, format, filtr = gl.LINEAR, kam = gl.COLOR_ATTACHMENT0) => {
    const t = gl.createTexture(),
      f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, W, H);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, filtr],
      [gl.TEXTURE_MAG_FILTER, filtr],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, kam, gl.TEXTURE_2D, t, 0);
    return { t, f, w: W, h: H };
  };
  const zahod = () => {
    if (!Q) return;
    for (const q of [Q.barva, Q.hloubka, Q.ao1, Q.ao2, ...Q.zare])
      if (q) {
        gl.deleteTexture(q.t);
        gl.deleteFramebuffer(q.f);
      }
    gl.deleteRenderbuffer(Q.rb);
    gl.deleteRenderbuffer(Q.rh);
    gl.deleteFramebuffer(Q.scena);
    Q = null;
  };
  const postav = () => {
    zahod();
    gl.activeTexture(gl.TEXTURE0);
    const vz = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)),
      rb = gl.createRenderbuffer(),
      rh = gl.createRenderbuffer(),
      scena = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, scena);
    for (const [r, f, k] of [
      [rb, gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [rh, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]
    ]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, vz, f, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, k, gl.RENDERBUFFER, r);
    }
    const p = n => [Math.max(1, w >> n), Math.max(1, h >> n)];
    Q = { rb, rh, scena, barva: cil(w, h, gl.RGBA8), zare: [2, 3, 4, 5].map(n => cil(...p(n), gl.RGBA8)) };
    if (ao) {
      Q.hloubka = cil(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST, gl.DEPTH_ATTACHMENT);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      Q.ao1 = cil(...p(1), gl.RGBA8, gl.NEAREST);
      Q.ao2 = cil(...p(1), gl.RGBA8);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const pruchod = ({ p, u }, kam, T, ...dalsi) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, kam ? kam.f : null);
    gl.viewport(0, 0, kam ? kam.w : w, kam ? kam.h : h);
    gl.useProgram(p);
    [[u.uT || u.uHl, T], ...dalsi].forEach(([k, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.uniform1i(k, i);
    });
    gl.uniform2f(u.uBod, 1 / T.w, 1 / T.h);
    return u;
  };
  const kresli = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return {
    zacni(W, H, ano) {
      bezi = ano && !nizka();
      if (!bezi) return;
      const maAO = !pulka();
      if (!P) P = { ao: program(gl, V, F_AO), ao2: program(gl, V, F_AO2), jas: program(gl, V, F_JAS), dolu: program(gl, V, F_DOLU), nahoru: program(gl, V, F_NAHORU), konec: program(gl, V, F_KONEC) };
      if (!Q || w !== W || h !== H || ao !== maAO) {
        w = W;
        h = H;
        ao = maAO;
        postav();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, Q.scena);
    },
    // pul = [tan půlky zorného pole do šířky, do výšky], n a f = nejbližší a nejdál kreslené
    konec(pul, cas, n = 0.3, f = 900) {
      if (!bezi) return;
      bezi = false;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Q.scena);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Q.barva.f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (ao) {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Q.hloubka.f);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      }
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(plocha);
      if (ao) {
        const u = pruchod(P.ao, Q.ao1, Q.hloubka);
        gl.uniform2f(u.uPul, pul[0], pul[1]);
        gl.uniform3f(u.uProj, -(f + n) / (f - n), (-2 * f * n) / (f - n), 0);
        gl.uniform1f(u.uKolik, 14);
        kresli();
        pruchod(P.ao2, Q.ao2, Q.ao1);
        kresli();
      }
      const Z = Q.zare;
      pruchod(P.jas, Z[0], Q.barva);
      kresli();
      for (let i = 1; i < Z.length; i++) {
        pruchod(P.dolu, Z[i], Z[i - 1]);
        kresli();
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = Z.length - 1; i > 0; i--) {
        pruchod(P.nahoru, Z[i - 1], Z[i]);
        kresli();
      }
      gl.disable(gl.BLEND);
      const u = pruchod(P.konec, null, Q.barva, [P.konec.u.uZ, Z[0]], ...(ao ? [[P.konec.u.uAO, Q.ao2]] : []));
      if (!ao) gl.uniform1i(u.uAO, 1);
      gl.uniform1f(u.uMaAO, ao ? 1 : 0);
      gl.uniform1f(u.uCas, cas % 60);
      kresli();
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    }
  };
}
