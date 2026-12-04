/* Načítání obrázků a kreslicí pomocníci (text, panely, ohnivé číslice, filtry obrázků). */
import { S } from './stav.js';
import { fireTxt, fireTxtX } from '../moria/kresleni.js';
import { RS, W, ctx } from './platno.js';
import { loop } from './smycka.js';

const OBR={krystal:'krystal.png',crossbow:'crossbow.png',balrog_tel:'balrog_tel.png',balrog_bic:'balrog_bic.png',balrog2_tel:'balrog2_tel.png',balrog2_bic:'balrog2_bic.png',balrog3_tel:'balrog3_tel.png',balrog3_bic:'balrog3_bic.png',balrog:'balrog.png',balrog2:'balrog2.png',balrog3:'balrog3.png',gandalf:'gandalf.png',troll:'troll.png',goblin:'skret.png',background:'pozadi.png',bg1:'pozadi_vlny.jpg',bgg:'pozadi_gandalf.jpg',boom:'vybuch.png',skurut:'skurut.png',tlac:'tlacitko.png',mapa:'mapa.jpg',khaz:'khazad2.jpg',khaz3:'khazad3.jpg',trp:'trpaslik.png',trps:'trpaslik_stit.png',durin:'durin.png',mlz:'mlzne_hory.jpg'};
export const img={};
export function fbtn(b,sel,k){const m=img.tlac;if(!m||!m.naturalWidth){ctx.fillStyle=sel?'rgba(255,138,32,.92)':'rgba(40,24,14,.9)';ctx.fillRect(b.x,b.y,b.w,b.h);ctx.strokeStyle=sel?'#ffd23a':'#8a5a2a';ctx.lineWidth=2;ctx.strokeRect(b.x,b.y,b.w,b.h);return}const fw=b.w/.91,fh=b.h/.65;ctx.save();ctx.globalAlpha=sel?1:.6;if(sel)ctx.filter='brightness(1.35) saturate(1.2)';ctx.drawImage(m,b.x-.047*fw,b.y-.18*fh,fw,fh);ctx.restore();if(sel){ctx.save();ctx.globalAlpha=.18;ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ff9a2e';ctx.fillRect(b.x,b.y,b.w,b.h);ctx.restore()}}
let loaded=0;
const names=Object.keys(OBR);
const RIM={goblin:'#ff8a3a',troll:'#ff8a3a',skurut:'#ff8a3a'};
function rimify(i,col){try{const w=i.naturalWidth,h=i.naturalHeight,r=Math.max(2,Math.round(w/110)),c=document.createElement('canvas');c.width=w+2*r;c.height=h+2*r;const x=c.getContext('2d'),t=document.createElement('canvas');t.width=c.width;t.height=c.height;const y=t.getContext('2d');y.drawImage(i,r,r);y.globalCompositeOperation='source-in';y.fillStyle=col;y.fillRect(0,0,t.width,t.height);x.globalAlpha=.85;for(let k=0;k<16;k++){const q=k/16*6.2832;x.drawImage(t,Math.cos(q)*r,Math.sin(q)*r)}x.globalAlpha=1;x.filter='brightness(1.3) contrast(1.1)';x.drawImage(i,r,r);c.naturalWidth=c.width;c.naturalHeight=c.height;return c}catch(e){return i}}
names.forEach(n=>{const i=new Image();const f=()=>{if(RIM[n]&&i.naturalWidth)img[n]=rimify(i,RIM[n]);if(++loaded===names.length)requestAnimationFrame(loop)};i.onload=f;i.onerror=f;i.src='obrazky/'+OBR[n];img[n]=i});
const FIC=new Map();
function fmat(f){let M=[1,0,0,0,1,0,0,0,1];const mul=A=>{const r=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)r.push(A[i*3]*M[j]+A[i*3+1]*M[3+j]+A[i*3+2]*M[6+j]);M=r};
f.replace(/([a-z-]+)\(([-\d.]+)(deg)?\)/g,(_,n,v)=>{v=+v;if(n==='hue-rotate'){const a=v*Math.PI/180,c=Math.cos(a),s=Math.sin(a);mul([.213+c*.787-s*.213,.715-c*.715-s*.715,.072-c*.072+s*.928,.213-c*.213+s*.143,.715+c*.285+s*.14,.072-c*.072-s*.283,.213-c*.213-s*.787,.715-c*.715+s*.715,.072+c*.928+s*.072])}
else if(n==='saturate')mul([.213+.787*v,.715-.715*v,.072-.072*v,.213-.213*v,.715+.285*v,.072-.072*v,.213-.213*v,.715-.715*v,.072+.928*v]);else if(n==='brightness')mul([v,0,0,0,v,0,0,0,v]);
else if(n==='sepia'){const q=1-Math.min(1,v);mul([.393+.607*q,.769-.769*q,.189-.189*q,.349-.349*q,.686+.314*q,.168-.168*q,.272-.272*q,.534-.534*q,.131+.869*q])}else if(n==='grayscale'){const q=1-Math.min(1,v);mul([.2126+.7874*q,.7152-.7152*q,.0722-.0722*q,.2126-.2126*q,.7152+.2848*q,.0722-.0722*q,.2126-.2126*q,.7152-.7152*q,.0722+.9278*q])}});return M}
// obrázek s filtrem spočítaný jednou (rychlejší než ctx.filter každý snímek a funguje i v Safari bez ctx.filter)
export function fimg(im,f){if(!f||!im||!im.naturalWidth)return im;let m=FIC.get(im);if(!m){m={};FIC.set(im,m)}if(m[f])return m[f];
const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');let ok=false;
if('filter' in x){x.filter=f;ok=x.filter===f}x.drawImage(im,0,0);
if(!ok){try{const d=x.getImageData(0,0,c.width,c.height),a=d.data,M=fmat(f);for(let i=0;i<a.length;i+=4){const r=a[i],g=a[i+1],b=a[i+2];a[i]=M[0]*r+M[1]*g+M[2]*b;a[i+1]=M[3]*r+M[4]*g+M[5]*b;a[i+2]=M[6]*r+M[7]*g+M[8]*b}x.putImageData(d,0,0)}catch(e){}}
c.naturalWidth=c.width;c.naturalHeight=c.height;m[f]=c;return c}
// zmenšená kopie obrázku v cílové velikosti (prohlížeč pak nezmenšuje velký obrázek každý snímek)
export function scaled(im,w,h){if(!im||!im.naturalWidth||!(w>0)||!(h>0))return im;const tw=Math.max(1,Math.round(w*RS)),th=Math.max(1,Math.round(h*RS));if(tw>=im.naturalWidth*.85)return im;const key=tw+'x'+th;const m=im._sc||(im._sc=new Map());let c=m.get(key);if(c)return c;
let src=im,sw=im.naturalWidth,sh=im.naturalHeight;while(sw/2>tw*1.1&&sh/2>th*1.1){const t=document.createElement('canvas');t.width=Math.round(sw/2);t.height=Math.round(sh/2);const x=t.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,t.width,t.height);src=t;sw=t.width;sh=t.height}
c=document.createElement('canvas');c.width=tw;c.height=th;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,tw,th);c.naturalWidth=tw;c.naturalHeight=th;if(m.size>80)m.clear();m.set(key,c);return c}
export const q8=v=>Math.max(8,Math.round(v/8)*8);
export function di(im,...a){if(im&&im.naturalWidth)ctx.drawImage(im,...a)}
// předkreslené hořící číslo (12 snímků animace) – jedno drawImage místo desítek přechodů
const FSC=new Map();
S.FSB=0;
// kolik hořících čísel se smí v tomto snímku nově předkreslit
function fireSprite(s,z,fi){z=Math.max(9,Math.round(z/3)*3);const key=s+'|'+z+'|'+fi;let c=FSC.get(key);if(c)return c;if(S.FSB<=0)return null;S.FSB--;ctx.save();ctx.font='bold '+z+'px Georgia,serif';const w=ctx.measureText(s).width;ctx.restore();
const pw=w+z*1.4,ph=z*2.6+22,by=z*2.6;c=document.createElement('canvas');c.width=Math.ceil(pw*RS);c.height=Math.ceil(ph*RS);const x=c.getContext('2d');x.scale(RS,RS);fireTxtX(x,s,pw/2,by,z,1,fi*1.636,'center',false);c._w=pw;c._h=ph;c._by=by;if(FSC.size>600)FSC.clear();FSC.set(key,c);return c}
export function popDraw(s,x,y,z,c,a,tl,t){if(s[0]==='+'){const k=1+Math.max(0,(tl-48)/12)*.8,zz=z*.65,zq=Math.max(9,Math.round(zz/3)*3),sp=S.LQ?null:fireSprite(s,zz,Math.floor(Math.abs(t)/2)%12);if(a>0){if(sp){const kk=k*zz/zq;ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.drawImage(sp,x-sp._w/2*kk,y-sp._by*kk,sp._w*kk,sp._h*kk);ctx.restore()}else{ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.font='bold '+Math.round(zz*k)+'px Georgia,serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#2a0500';ctx.strokeText(s,x,y);ctx.fillStyle='#ffc21a';ctx.fillText(s,x,y);ctx.restore()}}}else if(s.indexOf('×11')>=0){const pop=1+Math.max(0,(tl-78)/12)*.6;fireTxt(s,x,y,z*.6*pop,a,t,'center',true)}else{ctx.globalAlpha=a;txt(s,x,y,z,c,0,1);ctx.globalAlpha=1}}
export function txt(s,x,y,size,col,al,bold){ctx.font=(bold?'bold ':'')+size+'px Georgia,serif';ctx.fillStyle=col||'#f3e6cf';ctx.textAlign=al||'center';ctx.fillText(s,x,y)}
export function wrap(s,x,y,mw,lh,size){ctx.font=size+'px Georgia,serif';let l='';s.split(' ').forEach(w=>{if(ctx.measureText(l+w).width>mw){txt(l,x,y,size);y+=lh;l=''}l+=w+' '});txt(l,x,y,size)}
export function panel(t,lines,sub,tc){ctx.fillStyle='rgba(8,4,2,.74)';ctx.fillRect(0,0,W,S.H);txt(t,W/2,230,64,tc||'#ff9a2e',0,1);lines.forEach((l,i)=>txt(l,W/2,310+i*44,28));
if(Math.floor(S.stateT/30)%2===0||S.state!=='title')txt(sub,W/2,650,30,'#ffd23a')}
