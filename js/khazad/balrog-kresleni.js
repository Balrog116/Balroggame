/* Khazad-dûm: kreslení a animace Balroga a biče. */
import { S } from '../zaklad/stav.js';
import { EXWP } from './khazad.js';
import { EX } from './svet.js';
import { di, fimg, img } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { rnd } from '../zaklad/util.js';

/* ---- Animace Balroga v Khazad-dûmu: sprite se kreslí jako deformovaná síť (mávání křídel, kroky, otočka biče, skok, oheň) ---- */
const sst=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const EXA1={amp:1,hx:.5,hy:.27,cx:.5,L:{px:.43,py:.34,reach:.3,vmax:.68},R:{px:.62,py:.34,reach:.36,vmax:.92}},EXA3={amp:.45,hx:.495,hy:.27,cx:.5,L:{px:.37,py:.42,reach:.3,vmax:.78},R:{px:.6,py:.4,reach:.38,vmax:.92}};
const EXMN=14,EXCOV=new Map();
function exCov(bim,n){let m=EXCOV.get(bim);if(!m)EXCOV.set(bim,m={});if(m[n])return m[n];const S=64,t=document.createElement('canvas');t.width=t.height=S;const x=t.getContext('2d');x.drawImage(bim,0,0,S,S);let d;try{d=x.getImageData(0,0,S,S).data}catch(e){d=null}const c=new Uint8Array(n*n).fill(1);if(d){for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=0;const x0=Math.max(0,Math.floor(i*S/n)-1),x1=Math.min(S,Math.ceil((i+1)*S/n)+1),y0=Math.max(0,Math.floor(j*S/n)-1),y1=Math.min(S,Math.ceil((j+1)*S/n)+1);for(let yy=y0;yy<y1&&!a;yy++)for(let xx=x0;xx<x1;xx++)if(d[(yy*S+xx)*4+3]>6){a=1;break}c[j*n+i]=a}}if(EXCOV.size>40)EXCOV.clear();m[n]=c;return c}
function exWarpD(u,v,P,A){let dx=0,dy=0;const am=A.amp;
const hm=sst(.2,.08,Math.abs(u-A.hx)-.1),wf=sst(A.hy+.08,A.hy-.12,v)*hm;
if(wf>0){dx+=Math.sin(P.t*.33+v*11+u*5)*.011*wf*(1+P.fb)*am;dy-=(.5+.5*Math.sin(P.t*.27+u*9))*.012*wf*(1+1.8*P.fb)*am}
for(const W of[A.L,A.R]){const sd=W===A.L?-1:1,side=sd<0?sst(W.px+.02,W.px-.05,u):sst(W.px-.02,W.px+.05,u),vm=sst(W.vmax+.05,W.vmax-.08,v),m=side*vm;if(m<=0)continue;const ddx=u-W.px,ddy=v-W.py,dd=Math.hypot(ddx,ddy),w=sst(0,W.reach,dd)*m,ag=(Math.max(-.6,Math.min(.8,P.flap))*(-sd)*w+P.fl2*Math.sin(P.t*.5+dd*9)*w*.5)*am,c=Math.cos(ag),sn=Math.sin(ag);dx+=ddx*c-ddy*sn-ddx;dy+=ddx*sn+ddy*c-ddy}
dx+=(P.tw*.05*(.85-Math.max(.1,v))+P.hk*sst(.55,.2,v)*.09*(.55-v))*am;
const lw=sst(.52,.78,v);if(lw>0){const g=sst(-.1,.1,u-A.cx);dy-=lw*((1-g)*P.stepL+g*P.stepR)*.055;dx+=lw*Math.sin(P.ph)*Math.tanh((u-A.cx)*7)*.022*P.av}
return[dx,dy]}
/* trasa biče (poměry obrázku) - z ní se počítá „vzdálenost od ruky“ s každého bodu biče */
const EXTR1=[[235,432],[200,470],[150,520],[100,575],[50,632],[24,660],[60,662],[120,640],[200,610],[300,570],[400,545],[470,525],[540,500],[600,465],[640,420],[665,370],[672,310],[662,240],[635,175],[590,120],[530,78],[460,50],[390,38],[320,38],[250,50],[190,75],[140,115],[100,170],[80,230],[82,290],[110,340],[150,375],[195,390]].map(q=>[q[0]/715,q[1]/701]);
const EXTR3=[[300,500],[230,570],[150,650],[80,730],[55,780],[100,745],[190,710],[300,680],[420,650],[520,620],[640,585],[730,520],[780,440],[795,350],[770,260],[710,170],[630,110],[520,78],[400,72],[290,95],[200,140],[140,210],[115,290],[118,370],[150,430],[215,455]].map(q=>[q[0]/899,q[1]/889]);
const EXWS=new Map();
function exWhipS(n,tr){const key=n+':'+tr.length;let a=EXWS.get(key);if(a)return a;const cum=[0];for(let i=1;i<tr.length;i++)cum.push(cum[i-1]+Math.hypot(tr[i][0]-tr[i-1][0],tr[i][1]-tr[i-1][1]));const L=cum[cum.length-1],SP=[];for(let k=1;k<tr.length;k++){const p=tr[k-1],q=tr[k],l=cum[k]-cum[k-1],m=Math.max(1,Math.round(l/L*160));for(let t=0;t<m;t++){const f=t/m;SP.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,(cum[k-1]+l*f)/L])}}
a=new Float32Array((n+1)*(n+1));const sg2=.075*.075;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=i/n,v=j/n;let sw=0,ss=0;for(const q of SP){const d2=(u-q[0])*(u-q[0])+(v-q[1])*(v-q[1]);if(d2>.09)continue;const w=Math.exp(-d2/sg2);sw+=w;ss+=w*q[2]}a[j*(n+1)+i]=sw>1e-9?ss/sw:0}EXWS.set(key,a);return a}
/* švih biče: konec biče se „rozvíjí“ s zpožděním – otočka a roztažení kolem těla, tlumený doznívající kmit */
function exSwing(s,P){const ph=P.wph;let rot,e;if(ph<0){rot=Math.sin(P.t*.09-s*4)*.05*s;e=1+.014*Math.sin(P.t*.07+s*3)}else{
/* švih: vlna běží od ruky (s=0) ke špičce (s=1), na špičce lusknutí, pak doznívání a stažení */
const f=sst(0,.42,ph)*1.3,d=s-f,fade=1-sst(.55,1,ph),pulse=Math.exp(-d*d/.035)*(1-.65*sst(.86,1,s)),tail=d<0?Math.exp(d*2.6)*Math.sin(d*-20)*.5:0,crack=.5*Math.exp(-((s-.9)*(s-.9))/.012)*Math.exp(-Math.pow((ph-.4)/.06,2));
const lash=(pulse+tail)*fade,rec=Math.sin(Math.min(1,ph/.12)*3.1416)*(1-sst(.12,.6,ph));
rot=.65*lash*(.3+s)-.3*rec*s+.3*crack;e=1+.32*lash+.25*crack+.1*rec*s}
return[rot,e]}
function exMeshBuild(bim,w,h,P,sk,n,tf){const A=sk.im==='balrog3'?EXA3:EXA1,V=new Float32Array((n+1)*(n+1)*2),ox=-w/2,oy=-h*.92;
const pt=(u,v)=>{const d=exWarpD(u,v,P,A);return[ox+(u+d[0])*w,oy+(v+d[1])*h]};
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){let u=i/n,v=j/n;if(tf){const q=tf(u,v,j*(n+1)+i);u=q[0];v=q[1]}const q=pt(u,v);V[(j*(n+1)+i)*2]=q[0];V[(j*(n+1)+i)*2+1]=q[1]}
const draw=()=>{if(!bim||!bim.naturalWidth)return;if(S.LQ){di(bim,ox,oy,w,h);return}const cov=exCov(bim,n),W0=bim.naturalWidth,H0=bim.naturalHeight,sw=W0/n,sh=H0/n,ex=1.6;
for(let j=0;j<n;j++)for(let i=0;i<n;i++){if(!cov[j*n+i])continue;const a=(j*(n+1)+i)*2,b=a+2,c=a+(n+1)*2,X0=i*sw,Y0=j*sh,ax=(V[b]-V[a])/sw,ay=(V[b+1]-V[a+1])/sw,cx=(V[c]-V[a])/sh,cy=(V[c+1]-V[a+1])/sh;
ctx.save();ctx.transform(ax,ay,cx,cy,V[a]-ax*X0-cx*Y0,V[a+1]-ay*X0-cy*Y0);ctx.drawImage(bim,X0-ex,Y0-ex,sw+2*ex,sh+2*ex,X0-ex,Y0-ex,sw+2*ex,sh+2*ex);ctx.restore()}};
return{pt,draw}}
export const exMesh=(bim,w,h,P,sk)=>exMeshBuild(bim,w,h,P,sk,EXMN,null);
export function exMeshWhip(bic,w,h,P,sk){const n=30,tr=sk.im==='balrog3'?EXTR3:EXTR1,S=exWhipS(n,tr),C=[.5,.52];return exMeshBuild(bic,w,h,P,sk,n,(u,v,idx)=>{const sw=exSwing(S[idx],P),c=Math.cos(sw[0]),sn=Math.sin(sw[0]),dx=(u-C[0])*sw[1],dy=(v-C[1])*sw[1];return[C[0]+dx*c-dy*sn,C[1]+dx*sn+dy*c]})}
export function exLayers(sk){const b=sk.im,t=img[b+'_tel'],w=img[b+'_bic'];if(t&&t.naturalWidth&&w&&w.naturalWidth)return[fimg(t,sk.flt),fimg(w,sk.flt)];return null}
export function exPose(k){const E=EX,t=E.t;let vx=0,vy=0;if(E.apx!=null){vx=E.x-E.apx;vy=E.y-E.apy;if(Math.abs(vx)+Math.abs(vy)>500)vx=vy=0}E.apx=E.x;E.apy=E.y;
const spd=(3+8.5*k)*1.25,ps=Math.min(1.5,Math.hypot(vx,vy)/spd);E.av=(E.av||0)+(ps-(E.av||0))*.16;const av=Math.min(1,E.av);E.aph=(E.aph||0)+.1+av*.46;E.alx=(E.alx||0)+(vx/spd-(E.alx||0))*.14;
const fc=E.face<0?-1:1,P={t,av,ph:E.aph,fb:0,fl2:0,tw:0,hk:0,wph:-1,flap:Math.sin(t*.06)*.1+Math.sin(E.aph*.5+.6)*.3*av,stepL:Math.max(0,Math.sin(E.aph))*av,stepR:Math.max(0,-Math.sin(E.aph))*av,sx:1,sy:1,ox:0,oy:0,rot:Math.max(-.13,Math.min(.13,E.alx*fc*.5)),
by:Math.sin(t*.1)*8*k*(1-av)-Math.abs(Math.sin(E.aph))*15*k*av};
P.sy+=Math.sin(t*.07)*.012-av*.02;P.sx-=Math.sin(t*.07)*.006;
if(av>.35){const sg=Math.sin(E.aph)>0?1:-1;if(E.asg!==sg&&E.asg!=null&&E.pt.length<900)for(let i=0;i<4;i++)E.pt.push({x:E.x+sg*30*k+rnd(-20,20),y:E.y+rnd(-6,6),vx:rnd(-1.5,1.5),vy:rnd(-3,-.5),l:rnd(12,22),m:22,s:rnd(3,6),c:'255,150,50'});E.asg=sg}else E.asg=null;
if(E.dT>0){const q=1-E.dT/16;if(!(E.adT>0)){exDust(E.x,E.y,k,10)}
if(q<.2){const c=q/.2;P.sy=1-.2*c;P.sx=1+.14*c;P.flap=-.25*c;P.oy=.012*c}else if(q<.85){const c=Math.sin((q-.2)/.65*Math.PI);P.sy=1.1+.1*c;P.sx=.94-.04*c;P.flap=.45+.25*c;P.stepL=P.stepR=0;P.rot+=E.alx*fc*.2;P.fl2=.15}else{const c=(q-.85)/.15;P.sy=1.1-.3*c;P.sx=.96+.18*c;P.flap=.5-.7*c;P.oy=.03*c}}
else if(E.adT>0){exDust(E.x,E.y,k,16);E.rings.push({t:8});P.sy=.82;P.sx=1.15}
E.adT=E.dT;
if(E.wh>0){const ph=1-Math.max(0,E.whK)/EXWP;P.wph=ph;let tw;if(ph<.18)tw=-1+2.4*Math.pow(ph/.18,1.6);else if(ph<.55)tw=1.4*Math.cos((ph-.18)/.37*1.57);else tw=-.5*sst(.55,1,ph);P.tw=tw;const sn=Math.max(0,1-Math.abs(ph-.14)/.2);P.sx+=.1*sn;P.sy-=.04*sn;P.flap+=.3+.4*sn;P.fl2+=.2;P.rot+=tw*.05*fc}
if(E.fl>0){const f=Math.min(1,(S.KFD-E.fl)/10+.3);P.fb=f;P.hk=-.9*f;P.flap+=.35*f;P.fl2+=.1*f;P.sy+=.015*f;P.ox-=Math.cos(E.fa||0)*.012*f*fc;P.rot-=Math.cos(E.fa||0)*.025*f*fc}
else if(E.fon){P.fb=.25;P.flap+=.1}
if(E.hfl>0){const f=Math.min(1,E.hfl/14);P.sx*=1+.1*f;P.sy*=1-.1*f;P.rot+=Math.sin(t*2.3)*.05*f;P.ox+=rnd(-.01,.01)*f}
return P}
export function exWaves(){EX.rings.push({t:0},{t:-4,w:.75},{t:-8,w:.5})}
export function exDust(x,y,k,n){const E=EX;if(E.pt.length>900)return;for(let i=0;i<n;i++){const a=rnd(0,6.2832);E.pt.push({x:x+Math.cos(a)*60*k,y:y+Math.sin(a)*22*k,vx:Math.cos(a)*rnd(1,3.5),vy:Math.sin(a)*rnd(.4,1.4)-rnd(.2,1),l:rnd(18,30),m:30,s:rnd(5,10),c:'210,160,100'})}}
function exLash(P,k,sx,sy){if(P.lash==null||P.lash>.45)return;const ph=P.lash,R=170*(.5+.5*k)*2.1*.55,cy=sy-120*k,a1=-1.57+ph/.45*6.2832*1.4,a0=a1-2.3;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
for(let i=0;i<14;i++){const f0=i/14,f1=(i+1)/14,aa=a0+(a1-a0)*f0,ab=a0+(a1-a0)*f1,al=f1*f1*(1-ph/.45*.5);ctx.strokeStyle='rgba(255,'+Math.round(120+110*f1)+','+Math.round(30+90*f1*f1)+','+al.toFixed(2)+')';ctx.lineWidth=(3+14*f1)*(.6+.4*k);ctx.beginPath();ctx.ellipse(sx,cy,R*(1+.06*f1),R*.5*(1+.06*f1),0,aa,ab);ctx.stroke()}ctx.restore()}
