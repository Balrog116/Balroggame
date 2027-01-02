/* Volba Hra 1 / Hra 2: objeví se, až dohraje úvodní ukázka (uvod.js). Hra 1 = tahle původní hra, Hra 2 = samostatná hra ve složce hra2/
   (vlastní stránka, kód i pokyny, nic odsud nepoužívá). Volbu vidí každý přihlášený účet; kdo přihlášený není, jde rovnou do Hry 1 (Hra 2 přihlášení
   potřebuje a dělá se jen tady). */
import { S } from './stav.js';

let okno = null,
  vyber = 0,
  potvrdVyber = null;
export const vybira = () => !!(S.acct && S.acct.nick);
const CSS = `
@keyframes volbahry{from{opacity:0}}
#volbahry{position:fixed;inset:0;z-index:90;display:grid;place-content:center;gap:max(14px,2.4vmin);padding:16px;overflow:auto;
 background:radial-gradient(ellipse at 50% 60%,#2a0d06,#070302 70%);-webkit-user-select:none;user-select:none}
#volbahry button{animation:volbahry .9s ease-out;position:relative;width:min(680px,90vw);height:min(250px,38vh);padding:0 30px;border:2px solid #7a3a16;border-radius:8px;
 overflow:hidden;background:#140a07;color:#fff1dc;text-align:left;cursor:pointer;touch-action:manipulation}
#volbahry button::before,#volbahry i{content:'';position:absolute;inset:0}
#volbahry i{background:center/cover}
#volbahry i.zrcadlo{transform:scaleX(-1)}
#volbahry button::before{z-index:1;background:linear-gradient(90deg,rgba(8,3,2,.92),rgba(8,3,2,.55) 45%,transparent 80%)}
#volbahry button.je{border-color:#ffc46b;box-shadow:0 0 28px rgba(255,110,20,.45)}
#volbahry b,#volbahry span{position:relative;z-index:1;display:block}
#volbahry b{font:700 clamp(34px,8vmin,58px)/1.1 'Palatino Linotype',Palatino,Georgia,serif;text-shadow:0 2px 8px #000}
#volbahry span{margin-top:6px;font:600 clamp(15px,3vmin,19px)/1.3 'Segoe UI',system-ui,sans-serif;color:#ffd0a0}`;

/* Otevřená volba: klik, klávesa nebo ovladač na úvodní obrazovce potvrdí označenou hru. Vrátí true, když je otevřená. */
export function potvrdVolbu() {
  if (!okno) return false;
  potvrdVyber();
  return true;
}
/* Otevře volbu; vrátí false, když hráč nevybírá (není přihlášený). dal() = pokračovat do Hry 1. */
export function volbaHry(dal) {
  if (!vybira()) return false;
  if (okno) return true;
  okno = document.createElement('div');
  okno.id = 'volbahry';
  okno.innerHTML = `<style>${CSS}</style>
<button data-h="0"><i class="zrcadlo" style="background-image:url(obrazky/spolecne/balrog_nahled_novy.jpg)"></i><b>Hra 1</b><span>Původní Balrog</span></button>
<button data-h="1"><i style="background-image:url(hra2/obrazky/karta.webp?v=2);background-position:68%"></i><b>Hra 2</b><span>Balrog ve 3D</span></button>`;
  const oznac = i => {
    vyber = i;
    okno.querySelectorAll('button').forEach((b, j) => b.classList.toggle('je', i === j));
  };
  function potvrd() {
    if (vyber === 1) {
      location.href = 'hra2/index.html';
      return;
    }
    removeEventListener('keydown', klavesa, true);
    okno.remove();
    okno = null;
    dal();
  }
  potvrdVyber = potvrd;
  function klavesa(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) oznac(1 - vyber);
    else if (e.code === 'Digit1' || e.code === 'Digit2') oznac(+e.code.slice(5) - 1);
    else if (e.code === 'Enter' || e.code === 'Space') potvrd();
  }
  okno.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    oznac(+b.dataset.h);
    potvrd();
  });
  okno.addEventListener('pointerover', e => {
    const b = e.target.closest('button');
    if (b) oznac(+b.dataset.h);
  });
  addEventListener('keydown', klavesa, true);
  document.body.appendChild(okno);
  oznac(0);
  return true;
}

// návrat z Hry 2 (adresa s #volba): výběr se otevře hned, bez klikání a bez ukázky
export function volbaHned(dal) {
  if (typeof location === 'undefined' || location.hash !== '#volba') return;
  history.replaceState(null, '', location.pathname);
  setTimeout(() => volbaHry(dal), 0);
}
