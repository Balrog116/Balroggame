/* Zvuk: Web Audio, syntetické efekty, načítání zvukových souborů, ztlumení. */
import { S } from './stav.js';
import { NET } from '../sit/sit.js';
import { SFXV } from './nastaveni.js';
import { cv } from './platno.js';
import { vid } from './video.js';

// ---- zvuk ----
S.AC=null;S.muted=false;
export function ac(){if(!S.AC){try{S.AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(S.AC&&S.AC.state==='suspended')S.AC.resume();return S.AC}
export function tone(f,d,type,vol,slide,delay){if(S.muted)return;const a=ac();if(!a)return;const t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f+slide),t+d);g.gain.setValueAtTime(vol||.08,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d)}
function noise(d,vol){if(S.muted)return;const a=ac();if(!a)return;const n=a.sampleRate*d,b=a.createBuffer(1,n,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<n;i++)c[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource(),g=a.createGain();s.buffer=b;g.gain.value=vol;s.connect(g);g.connect(a.destination);s.start()}
const synth={whip:()=>{noise(.18,.3);tone(1400,.12,'sawtooth',.08,-1000)},eat:()=>tone(520,.08,'square',.05,300),troll:()=>{tone(110,.25,'sawtooth',.12,-60);noise(.15,.15)},hit:()=>{noise(.4,.3);tone(200,.4,'sawtooth',.12,-150)},boom:()=>{noise(.6,.35);tone(90,.5,'sawtooth',.15,-60)},shoot:()=>tone(900,.15,'sine',.04,-500),
level:()=>[392,494,587,784].forEach((f,i)=>tone(f,.25,'triangle',.1,0,i*.12)),lose:()=>[330,262,196,131].forEach((f,i)=>tone(f,.4,'sawtooth',.1,0,i*.25))};
S.mstep=0;
export const BASS=[110,110,130.8,110,98,98,123.5,98],ARP=[220,261.6,329.6,261.6];
export const SND='zvuky/',VID='videa/',EXT=['mp3','ogg','wav','m4a'],VEXT=['mp4','webm'];
export const snd={};
function loadSnd(name){const o={a:new Audio(),ok:false};let i=0;const a=o.a;a.preload='auto';
a.addEventListener('loadeddata',()=>{o.ok=true});
a.addEventListener('error',()=>{if(!o.ok&&++i<EXT.length)a.src=SND+name+'.'+EXT[i]});
a.src=SND+name+'.'+EXT[0];snd[name]=o;o.buf=null;
(function tryF(k){if(k>=EXT.length||!window.fetch||location.protocol==='file:')return;fetch(SND+name+'.'+EXT[k]).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>{const c=ac();if(!c)throw 0;return new Promise((res,rej)=>{const p=c.decodeAudioData(b,res,rej);if(p&&p.catch)p.catch(rej)})}).then(buf=>{o.buf=buf;o.ok=true}).catch(()=>tryF(k+1))})(0)}
S.mSrc=null;
export function stopSrc(){if(S.mSrc){try{S.mSrc.stop()}catch(e){}S.mSrc=null}}
export function playBuf(buf,vol,loop){const c=ac();if(!c||c.state!=='running')return null;const s=c.createBufferSource(),gn=c.createGain();s.buffer=buf;s.loop=!!loop;gn.gain.value=vol;s.connect(gn);gn.connect(c.destination);s.start();return s}
function unlockAudio(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}const c=ac();if(c){try{const b=c.createBuffer(1,1,22050),s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(0)}catch(e){}}}
['pointerdown','touchend','click','keydown'].forEach(ev=>document.addEventListener(ev,unlockAudio,true));
function applyMuteNow(){if(S.muted){stopSrc();for(const k in snd){const o=snd[k];if(o&&o.a&&!o.buf){try{o.a.pause()}catch(e){}}}}if(S.proVoice)S.proVoice.muted=S.muted;try{if(vid)vid.muted=S.muted}catch(e){}}
export function setMute(m){S.muted=m;applyMuteNow();document.getElementById('mute').textContent=m?'🔇':'🔊'}
document.getElementById('mute').onclick=e=>{e.stopPropagation();e.currentTarget.blur();cv.focus();ac();setMute(!S.muted);if(vid.muted!==undefined)vid.muted=S.muted};
synth.fire=()=>{noise(.12,.1);tone(170,.15,'sawtooth',.05,-90)};
synth.dash=()=>tone(300,.12,'sine',.06,600);
synth.win=synth.level;
synth.arrow=()=>tone(700,.1,'triangle',.05,-450);
synth.comboUp=()=>{tone(660,.1,'triangle',.06);tone(880,.15,'triangle',.06,0,.08)};
synth.comboLost=()=>tone(220,.35,'sawtooth',.07,-140);
// názvy souborů ve složce zvuky/ (přípona mp3, ogg, wav nebo m4a)
export const SFX_SOUBORY={fire:'plivani_ohne',dash:'skok',eat:'zabiti_skreta',troll:'zabiti_trolla',hit:'zraneni',boom:'zasah_gandalfa',shoot:'gandalf_strelba',level:'vlna_dokoncena',lose:'konec_hry',win:'vyhra',arrow:'skurut_strelba',comboUp:'combo_vyssi',comboLost:'combo_ztraceno',whip:'bic'};
export const sfx={};
Object.keys(SFX_SOUBORY).forEach(k=>{loadSnd(SFX_SOUBORY[k]);sfx[k]=()=>{const o=snd[SFX_SOUBORY[k]];if(o.ok){if(!S.muted&&SFXV()>0){if(o.buf)playBuf(o.buf,SFXV());else{const c=o.a.cloneNode();c.volume=SFXV();c.play().catch(()=>{})}}}else if(SFXV()>0)synth[k]()}});
// stejný zvuk nejvýš jednou za krátký okamžik (při hromadném zabití se jinak spouští desítky zvuků v jednom snímku)
const SFXT={},SFXGAP={eat:35,troll:40,comboUp:120,comboLost:150,hit:60};
Object.keys(sfx).forEach(k=>{const f=sfx[k];sfx[k]=()=>{const n=performance.now();if(n-(SFXT[k]||0)<(SFXGAP[k]||25))return;SFXT[k]=n;if(NET.host&&NET.joined&&NET.ev.length<90)NET.ev.push(['s',k]);f()}});
loadSnd('hudba');
loadSnd('hudba_boss');
loadSnd('prolog');
loadSnd('hudba_menu');
loadSnd('hudba_khazad');
