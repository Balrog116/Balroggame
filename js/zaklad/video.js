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
  vName = '';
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
  if (performance.now() - vStart > 600) endVideo();
}
let vShown = false;
// vol = hlasitost 0–1 (výchozí plná)
export function playVideo(name, done, once, vol) {
  if (once && seen.has(name)) {
    done();
    return;
  }
  seen.add(name);
  S.state = 'video';
  if (NET.host && NET.joined) NET.ev.push(['v', name]);
  S.vDone = done;
  vName = name;
  vi = 0;
  vStart = performance.now();
  vShown = false;
  delete vid.dataset.tapped;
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
    vh.style.display = 'block';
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
  vid.src = videoCesta(name) + '.' + VEXT[0];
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
