/* Celá obrazovka, přizpůsobení velikosti, iOS nápověda. */
import { S } from './stav.js';
import { W, cv } from './platno.js';
import { varuj } from './util.js';

export function fitFS() {
  const on = document.body.classList.contains('fs'),
    r = document.documentElement.style;
  if (on) {
    const q = getComputedStyle(document.getElementById('safe')),
      f = k => parseFloat(q[k]) || 0;
    r.setProperty('--sl', f('paddingLeft') + 'px');
    r.setProperty('--sr', f('paddingRight') + 'px');
    r.setProperty('--st', f('paddingTop') + 'px');
    r.setProperty('--sb', f('paddingBottom') + 'px');
  }
  r.setProperty('--ar', W / ((S.CH || S.H) + (S.oy || 0)));
}
export function setFS(on) {
  document.body.classList.toggle('fs', on);
  if (!on) document.body.classList.remove('fsios');
  fitFS();
}
addEventListener('resize', fitFS);
addEventListener('orientationchange', () => setTimeout(fitFS, 200));
export const IOS =
    /iP(hone|od|ad)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  STANDALONE = !!(
    navigator.standalone ||
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
    (window.matchMedia && matchMedia('(display-mode: fullscreen)').matches)
  );
function realFS() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
let wantFS = false;
function tryRealFS() {
  const el = document.documentElement,
    f = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!f || realFS()) return !!f;
  try {
    const r = f.call(el, { navigationUI: 'hide' });
    if (r && r.then)
      r.then(() => {
        wantFS = false;
        try {
          if (screen.orientation && screen.orientation.lock)
            screen.orientation.lock('landscape').catch(() => {});
        } catch (e) {
          varuj('zaklad/obrazovka', e);
        }
      }).catch(() => {});
    else wantFS = false;
  } catch (e) {
    varuj('zaklad/obrazovka', e);
  }
  return true;
}
['pointerup', 'touchend', 'click', 'keydown'].forEach(t =>
  document.addEventListener(
    t,
    () => {
      if (wantFS && document.body.classList.contains('fs')) tryRealFS();
    },
    true
  )
);
function iosHint() {
  const h = document.getElementById('iosfs');
  if (h) h.style.display = 'flex';
}
function iosHide() {
  const h = document.getElementById('iosfs');
  if (h) h.style.display = 'none';
}
{
  const h = document.getElementById('iosfs');
  if (h) h.addEventListener('click', iosHide);
  window.addEventListener(
    'scroll',
    () => {
      if (window.scrollY > 30) iosHide();
    },
    { passive: true }
  );
}
export function toggleFS() {
  const on = !document.body.classList.contains('fs');
  if (on) {
    setFS(true);
    if (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) {
      wantFS = true;
      tryRealFS();
    } else if (IOS && !STANDALONE) {
      document.body.classList.add('fsios');
      iosHint();
    }
  } else {
    wantFS = false;
    setFS(false);
    iosHide();
    window.scrollTo(0, 0);
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
    } catch (e) {
      varuj('zaklad/obrazovka', e);
    }
  }
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(t =>
  document.addEventListener(t, () => {
    if (
      !realFS() &&
      !wantFS &&
      document.body.classList.contains('fs') &&
      !(IOS && !document.documentElement.requestFullscreen)
    )
      setFS(false);
  })
);
document.getElementById('fs').onclick = e => {
  e.stopPropagation();
  toggleFS();
  e.currentTarget.blur();
  cv.focus();
};
