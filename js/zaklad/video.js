/* Přehrávání videí (prolog, cutscény) a jejich přeskočení. */
import { S } from './stav.js';
import { NET } from '../sit/sit.js';
import { VEXT, videoCesta } from './zvuk.js';
import { varuj } from './util.js';

// ---- videa (složka videa/) ----
export const vid = document.getElementById('vid'),
  vh = document.getElementById('vidhint'),
  seen = new Set();
S.vDone = null;
let vTimer = 0,
  vStart = 0,
  vi = 0,
  vName = '',
  vNeskip = false; // krátké video, které se nepřeskakuje (úvod po otevření hry): bez nápovědy „Přeskočit“
export function endVideo() {
  if (!S.vDone) return;
  const f = S.vDone;
  S.vDone = null;
  clearTimeout(vTimer);
  vid.pause();
  vid.removeAttribute('src');
  vid.load();
  vid.style.display = vh.style.display = 'none';
  f();
}
export function skipVideo() {
  if (vNeskip) return;
  if (performance.now() - vStart > 600) endVideo();
}
let vShown = false;

/* Předběžné načtení úvodního videa hned po otevření stránky: celé se stáhne do paměti (blob), vloží do přehrávače
   a „zahřeje“ se dekodér (krátké tiché přehrání a návrat na začátek). Po kliknutí se pak nic nenačítá z disku ani
   ze sítě, takže se video nezasekává. Kdyby se předběžné načtení nepovedlo, přehraje se normálně ze souboru. */
const predem = {};
export function predNacti(name) {
  fetch(videoCesta(name) + '.' + VEXT[0])
    .then(r => (r.ok ? r.blob() : Promise.reject(new Error('http'))))
    .then(b => {
      const url = URL.createObjectURL(b);
      predem[name] = url;
      window.dispatchEvent(new window.Event('balrog-video'));
      if (S.vDone || vid.getAttribute('src')) return; // přehrávač už něco dělá
      vid.preload = 'auto';
      vid.muted = true;
      vid.src = url;
      vid.load();
      vid.addEventListener(
        'canplaythrough',
        () => {
          if (S.vDone || vid.src !== url) return;
          const p = vid.play();
          if (p && p.then)
            p.then(() => {
              if (!S.vDone && vid.src === url) {
                vid.pause();
                vid.currentTime = 0;
              }
            }).catch(() => {});
        },
        { once: true }
      );
    })
    .catch(e => {
      varuj('zaklad/video', e);
      window.dispatchEvent(new window.Event('balrog-video'));
    });
}
// až se načte úvodní obrazovka (grafika.js: S.uvodObr / událost balrog-uvod); po stažení videa se načtou ostatní obrázky
setTimeout(() => {
  if (S.uvodObr) predNacti('menu_top');
  else addEventListener('balrog-uvod', () => predNacti('menu_top'), { once: true });
}, 0);
// vol = hlasitost 0–1 (výchozí plná); neskip = video nejde přeskočit a nezobrazí se nápověda
export function playVideo(name, done, once, vol, neskip = false) {
  if (once && seen.has(name)) {
    done();
    return;
  }
  seen.add(name);
  vNeskip = !!neskip;
  S.state = 'video';
  if (NET.host && NET.joined) NET.ev.push(['v', name]);
  S.vDone = done;
  vName = name;
  vi = 0;
  vStart = performance.now();
  vShown = false;
  delete vid.dataset.tapped;
  vid.classList.remove('uvod');
  vid.muted = S.muted;
  vid.volume = vol === undefined ? 1 : vol;
  vid.ontimeupdate = null;
  vid.style.transition = vid.style.opacity = '';
  vid.style.display = 'none';
  vh.style.display = 'none';
  const show = () => {
    if (vShown || !S.vDone) return;
    vShown = true;
    vid.style.display = 'block';
    vh.style.display = vNeskip ? 'none' : 'block';
  };
  const go = () => {
    try {
      const p = vid.play();
      if (p && p.catch)
        p.catch(() => {
          vid.muted = true;
          try {
            const q = vid.play();
            if (q && q.catch) q.catch(() => {});
          } catch (e) {
            varuj('zaklad/video', e);
          }
        });
    } catch (e) {
      varuj('zaklad/video', e);
    }
  };
  vid.onerror = () => {
    if (++vi < VEXT.length) {
      vid.src = videoCesta(vName) + '.' + VEXT[vi];
      vid.load();
      go();
    } else endVideo();
  };
  vid.onended = endVideo;
  vid.onplaying = show;
  vid.onloadedmetadata = () => {
    go();
  };
  vid.onloadeddata = () => {
    show();
    go();
  };
  vid.oncanplay = () => {
    show();
    go();
  };
  clearTimeout(vTimer);
  vTimer = setTimeout(() => {
    if (!vShown) endVideo();
  }, 15000);
  if (predem[name] && vid.src === predem[name] && vid.readyState >= 2) {
    // už načtené a zahřáté předem: jen od začátku
    vid.currentTime = 0;
    vid.muted = S.muted;
    go();
    return;
  }
  vid.src = predem[name] || videoCesta(name) + '.' + VEXT[0];
  vid.load();
  go();
}
vid.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (vid.paused && vShown && !vid.ended && performance.now() - vStart < 20000 && !vid.dataset.tapped) {
    vid.dataset.tapped = '1';
    vid.muted = S.muted;
    const p = vid.play();
    if (p && p.catch) p.catch(() => {});
    return;
  }
  skipVideo();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (S.vDone && !vid.paused) vid.pause();
  } else if (S.vDone && vid.paused && vShown && !vid.ended) vid.play().catch(() => {});
});
