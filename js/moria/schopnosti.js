/* Moria: schopnosti Balroga – bič, zmenšení, skok. */
import { S } from '../zaklad/stav.js';
import { CF5, CFG, CL, LRP } from '../config.js';
import { nearB } from './coop.js';
import { burst, hitBoss, killEnemy } from './hra.js';
import { ptsOf } from './plamen.js';
import { NET, netKey } from '../sit/sit.js';
import { skin } from '../ucet/skiny.js';
import { img, txt } from '../zaklad/grafika.js';
import { PL, asP } from '../zaklad/hraci.js';
import { ctx, touch } from '../zaklad/platno.js';
import { cx, cy, rnd } from '../zaklad/util.js';
import { inputDir } from '../zaklad/vstup.js';
import { ac, sfx } from '../zaklad/zvuk.js';

S.kS=0;S.kT=0;S.kK=0;S.FL=150;S.shrinkT=0;S.shrinkCD=0;S.whipT=0;S.whipCD=0;
S.WHIP_T=120;S.SHR_T=180;S.KFD=120;
export const CDM=()=>1-CFG.cdm/100*S.UP.ohen,SHRCD=()=>Math.round(60*LRP(CFG.shrCd[0],CFG.shrCd[1],S.UP.ohen/5)),FWM=()=>LRP(CFG.fw[0],CFG.fw[1],S.UP.dosah/5)/190,SHSZ=()=>S.UP.mensi<1?1:LRP(CFG.shrSize[0],CFG.shrSize[1],CL(S.UP.mensi-1,0,4)/4)/100,MISS=()=>Math.round(60*CFG.missCd),exFR=k=>{const t=S.UP.dosah/5;return LRP(LRP(CFG.khB[0],CFG.khB[1],t),LRP(CFG.khF[0],CFG.khF[1],t),(k-.37)/.31)};
const WHIP_R=150,MN_=40,_masks=new Map();
function whipR(){return WHIP_R*(S.balrog?S.balrog.w/300:1)}
function maskOf(im){if(_masks.has(im))return _masks.get(im);let m=null;try{if(im&&im.naturalWidth){const c=document.createElement('canvas');c.width=c.height=MN_;const x=c.getContext('2d');x.drawImage(im,0,0,MN_,MN_);const d=x.getImageData(0,0,MN_,MN_).data;m=new Uint8Array(MN_*MN_);for(let i=0;i<m.length;i++)m[i]=d[i*4+3]>40?1:0}}catch(e){m=null}if(im&&im.naturalWidth)_masks.set(im,m);return m}
function whipTouch(im,rx,ry,rw,rh,flip,bx,by,R){const m=maskOf(im);if(!m){const nx=Math.max(rx,Math.min(bx,rx+rw)),ny=Math.max(ry,Math.min(by,ry+rh));return Math.hypot(nx-bx,ny-by)<R}
const R2=R*R;for(let j=0;j<MN_;j++){const y=ry+(j+.5)/MN_*rh,dy=y-by;if(dy*dy>R2)continue;for(let i=0;i<MN_;i++){if(!m[j*MN_+i])continue;const x=rx+((flip?MN_-1-i:i)+.5)/MN_*rw,dx=x-bx;if(dx*dx+dy*dy<=R2)return true}}return false}
function enemyIm(e){return e.sk?img.skurut:e.troll?img.troll:img.goblin}
function enemyFlip(e){return e.sk?cx(nearB(cx(e),cy(e)))<cx(e):e.vx>0}
export const whipCDV=()=>Math.round(60*LRP(CFG.whipM[0],CFG.whipM[1]/CF5(),CL(S.UP.bic-1,0,4)/4)*CDM());
export function doShrink(){if(NET.on&&!NET.host){netKey('q');return}if(S.out||S.state!=='play'||S.introT>0||S.UP.mensi<1||S.shrinkCD>0)return;S.shrinkT=S.SHR_T;S.shrinkCD=SHRCD();sfx.dash();burst(cx(S.balrog),cy(S.balrog),18,['#9cf','#fff'],5)}
export function doWhip(){if(NET.on&&!NET.host){netKey('e');return}if(S.out||S.state!=='play'||S.introT>0||S.UP.bic<1||S.whipCD>0)return;S.whipT=S.WHIP_T;S.whipCD=whipCDV();sfx.whip();S.shake=Math.max(S.shake,8);burst(cx(S.balrog),cy(S.balrog),22,['#ffd23a','#ff7a00','#fff'],7)}
export function whipTick(dt){const bx=cx(S.balrog),by=cy(S.balrog),R=whipR();
const a=S.animT*.45;if(Math.random()<.9*dt)S.parts.push({x:bx+Math.cos(a)*R,y:by+Math.sin(a)*R,vx:rnd(-1,1),vy:rnd(-1,1),l:14,m:14,c:Math.random()<.5?skin().pal.sp:'#fff',s:rnd(4,8)});
for(const e of S.enemies.slice()){if(whipTouch(enemyIm(e),e.x,e.y,e.w,e.h,enemyFlip(e),bx,by,R)){burst(cx(e),cy(e),e.troll?20:8,['#ffd23a','#fff'],5);killEnemy(e,ptsOf(e))}}
for(let i=S.bolts.length-1;i>=0;i--){const s=S.bolts[i];if(Math.hypot(s.x-bx,s.y-by)<R){burst(s.x,s.y,10,['#ffd23a','#fff'],4);S.bolts.splice(i,1)}}
if(S.g&&S.g.inv<=0&&whipTouch(img.gandalf,S.g.x,S.g.y,S.g.w,S.g.h,false,bx,by,R))hitBoss(false)}
export function drawWhip(){if(S.whipT<=0)return;const x=cx(S.balrog),y=cy(S.balrog),R=whipR(),el=S.WHIP_T-S.whipT,fade=.4*Math.min(1,S.whipT/16,el/4+.2);
ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fade;ctx.lineCap='round';
const a0=S.animT*.45;
for(let s=0;s<2;s++){const pts=[];for(let i=0;i<=44;i++){const u=i/44,ang=a0+s*Math.PI-u*4.6,r=R*(.62+.38*(1-u)**.7)+Math.sin(S.animT*.5+u*9+s)*4;pts.push([x+Math.cos(ang)*r,y+Math.sin(ang)*r])}
skin().pal.wh.forEach(q=>{ctx.beginPath();pts.forEach((o,i)=>i?ctx.lineTo(o[0],o[1]):ctx.moveTo(o[0],o[1]));ctx.lineWidth=q[0];ctx.strokeStyle=q[1];ctx.globalAlpha=fade*q[2];ctx.stroke()});
const h=pts[0];ctx.globalAlpha=fade;ctx.beginPath();ctx.arc(h[0],h[1],11,0,6.28);ctx.fillStyle='#fff';ctx.fill()}
ctx.globalAlpha=fade*.28;ctx.lineWidth=3;ctx.strokeStyle='#ffd23a';ctx.beginPath();ctx.arc(x,y,R*(1+.025*Math.sin(S.animT*.35)),0,6.28);ctx.stroke();
if(el<22){const q=el/22;ctx.globalAlpha=(1-q)*.9;ctx.lineWidth=14*(1-q)+2;ctx.strokeStyle='#fff';ctx.beginPath();ctx.arc(x,y,R*(.25+.75*q),0,6.28);ctx.stroke()}
ctx.restore()}
function drawAbil(){const A=[[S.UP.mensi,S.shrinkT,S.shrinkCD,SHRCD(),S.padRef?'△':'Q','Zmenšení',350,S.SHR_T],[S.UP.bic,S.whipT,S.whipCD,whipCDV(),S.padRef?'□':'E','Bič',520,S.WHIP_T]];
for(const[lv,act,cd,tot,k,n,x0,at]of A){if(lv<1)continue;ctx.fillStyle='#0008';ctx.fillRect(x0,S.H-34,150,18);ctx.fillStyle=act>0?'#ffd23a':cd>0?'#567':'#9f9';ctx.fillRect(x0,S.H-34,150*(act>0?act/at:1-cd/tot),18);txt((touch?'':k+' – ')+n,x0+75,S.H-20,15,act>0?'#1a0d05':'#fff')}}
export const DCDV=()=>Math.round(60*LRP(CFG.dashCd[0],CFG.dashCd[1]/CF5(),CL(S.UP.dash-1,0,4)/4)*CDM());
export function doDash(dir){if(NET.on&&!NET.host){const d0=dir||(PL[NET.me].balrog?asP(NET.me,inputDir):null);netKey('d',d0);asP(NET.me,()=>{if(S.out||S.state!=='play'||S.UP.dash<1||S.dashCD>0||S.dashT>0||!S.balrog)return;let d=d0;if(!d||(!d[0]&&!d[1]))d=[1,0];S.dashV=[d[0]*26,d[1]*26];S.dashT=7;S.dashCD=DCDV();sfx.dash()});return}if(S.out||S.state!=='play'||S.introT>0||S.UP.dash<1||S.dashCD>0||S.dashT>0)return;ac();let d=dir||inputDir();if(!d[0]&&!d[1])d=[1,0];S.dashV=[d[0]*26,d[1]*26];S.dashT=7;S.dashCD=DCDV();sfx.dash()}
