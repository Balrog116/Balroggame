/* Plátno (canvas): rozměry, 2D kontext, detekce dotykového zařízení. */
import { S } from './stav.js';

export const W = 1422,
  RS = 1.35;
S.H = 800;
export const cv = document.getElementById('c'),
  ctx = cv.getContext('2d');
cv.width = 1920;
cv.height = 1080;
export const touch = matchMedia('(pointer:coarse)').matches;
