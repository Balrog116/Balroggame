/* Skiny Balroga: definice, odemykání, výběrová obrazovka. */
import { S } from '../zaklad/stav.js';
import { di, img, txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';

const PALS = {
  o: {
    tr: ['#ff7a00', '#ffd23a'],
    sp: '#ffd23a',
    fl: ['#ff4a00', '#ff9a1a', '#ffd23a', '#fff2b0'],
    cn: ['rgba(255,210,90,.6)', 'rgba(255,60,0,0)'],
    wh: [
      [16, '#ff5a00', 0.35],
      [8, '#ffb02e', 0.8],
      [3, '#fff', 1]
    ]
  },
  b: {
    tr: ['#1a6bff', '#6fd8ff'],
    sp: '#6fd8ff',
    fl: ['#1a4bff', '#2f9bff', '#7fdcff', '#e6faff'],
    cn: ['rgba(150,215,255,.6)', 'rgba(30,90,255,0)'],
    wh: [
      [16, '#0a3cff', 0.35],
      [8, '#3aa8ff', 0.8],
      [3, '#e8fbff', 1]
    ]
  },
  g: {
    tr: ['#18c43a', '#9dff7a'],
    sp: '#9dff7a',
    fl: ['#0a8a2a', '#2fd64a', '#9dff7a', '#efffe0'],
    cn: ['rgba(170,255,140,.6)', 'rgba(20,160,40,0)'],
    wh: [
      [16, '#0a8a1a', 0.35],
      [8, '#3fe05a', 0.8],
      [3, '#eaffe0', 1]
    ]
  },
  r: {
    tr: ['#d01010', '#ff5a4a'],
    sp: '#ff6a5a',
    fl: ['#a00000', '#e01818', '#ff6a4a', '#ffd0c0'],
    cn: ['rgba(255,110,90,.6)', 'rgba(150,0,0,0)'],
    wh: [
      [16, '#a00000', 0.35],
      [8, '#ff3a2a', 0.8],
      [3, '#ffe0d8', 1]
    ]
  }
};
export const SKINS = [
  {
    im: 'balrog',
    pal: PALS.o,
    halo: [0.5, 0.27],
    eyes: [
      [0.509, 0.421],
      [0.538, 0.427]
    ],
    mouth: [0.51, 0.475],
    c1: 'rgba(255,170,40,A)',
    c2: 'rgba(255,60,20,A)',
    c3: 'rgba(255,200,90,A)'
  },
  {
    im: 'balrog2',
    blue: 1,
    pal: PALS.b,
    halo: [0.54, 0.27],
    eyes: [
      [0.515, 0.42],
      [0.555, 0.425]
    ],
    mouth: [0.513, 0.477],
    c1: 'rgba(60,150,255,A)',
    c2: 'rgba(70,210,255,A)',
    c3: 'rgba(150,220,255,A)'
  },
  {
    im: 'balrog',
    flt: 'hue-rotate(200deg)',
    pal: PALS.b,
    halo: [0.5, 0.27],
    eyes: [
      [0.509, 0.421],
      [0.538, 0.427]
    ],
    mouth: [0.51, 0.475],
    c1: 'rgba(60,150,255,A)',
    c2: 'rgba(70,210,255,A)',
    c3: 'rgba(150,220,255,A)'
  },
  {
    im: 'balrog',
    flt: 'hue-rotate(95deg)',
    pal: PALS.g,
    halo: [0.5, 0.27],
    eyes: [
      [0.509, 0.421],
      [0.538, 0.427]
    ],
    mouth: [0.51, 0.475],
    c1: 'rgba(80,230,70,A)',
    c2: 'rgba(120,255,100,A)',
    c3: 'rgba(190,255,150,A)'
  },
  {
    im: 'balrog',
    flt: 'hue-rotate(-28deg) saturate(1.6)',
    pal: PALS.r,
    halo: [0.5, 0.27],
    eyes: [
      [0.509, 0.421],
      [0.538, 0.427]
    ],
    mouth: [0.51, 0.475],
    c1: 'rgba(255,50,40,A)',
    c2: 'rgba(255,70,50,A)',
    c3: 'rgba(255,150,120,A)'
  },
  {
    im: 'balrog3',
    pal: PALS.o,
    halo: [0.495, 0.27],
    eyes: [
      [0.464, 0.388],
      [0.489, 0.388]
    ],
    mouth: [0.465, 0.427],
    c1: 'rgba(255,170,40,A)',
    c2: 'rgba(255,60,20,A)',
    c3: 'rgba(255,200,90,A)'
  }
];
let skinPick = 'premium';
S.newSkin = false;
try {
  skinPick = localStorage.getItem('balrog_skin') || 'premium';
} catch (e) {
  varuj('ucet/skiny', e);
}
export const skin = () =>
  S.coop
    ? SKINS[[0, 2, 3, 4][S.COL[S.curP]] || 0]
    : S.acct && S.acct.dokoncilK && skinPick === 'khazad'
      ? SKINS[5]
      : S.acct && S.acct.dokoncil && skinPick === 'premium'
        ? SKINS[1]
        : SKINS[[0, 2, 3, 4][S.mSkin]];
export const trailCol = () => {
  const t = skin().pal.tr;
  return t[Math.random() < 0.5 ? 0 : 1];
};

// ---- Vzhled (výběr skinu) ----
S.skinOpen = false;
S.skinSel = 0;
const SKB = i => ({ x: W / 2 - 430 + i * 300, y: 240, w: 260, h: 260 });
const SKN = ['klasik', 'premium', 'khazad'],
  skinUnlocked = (i = 1) =>
    i === 0 ? true : i === 2 ? !!(S.acct && S.acct.dokoncilK) : !!(S.acct && S.acct.dokoncil);
export const skinIdx = () => {
  const i = SKN.indexOf(skinPick);
  return i > 0 && skinUnlocked(i) ? i : 0;
};
export function skinClose() {
  S.skinOpen = false;
  S.setOpen = true;
  S.setMode = 2;
  S.setSel = 1;
}
export function skinChoose(i) {
  if (!skinUnlocked(i)) return;
  skinPick = SKN[i];
  try {
    localStorage.setItem('balrog_skin', skinPick);
  } catch (e) {
    varuj('ucet/skiny', e);
  }
}
export function skinClick(e) {
  const [x, y] = cpos(e);
  if (y > S.H - 110 && x < 260) {
    skinClose();
    return;
  }
  for (let i = 0; i < 3; i++) {
    const b = SKB(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      S.skinSel = i;
      skinChoose(i);
    }
  }
}
export function drawSkin() {
  if (!S.skinOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,1)';
  ctx.fillRect(0, 0, W, S.H);
  txt('Vzhled', W / 2, 140, 60, '#ff9a2e', 0, 1);
  const cur = skinIdx();
  for (let i = 0; i < 3; i++) {
    const b = SKB(i),
      lock = !skinUnlocked(i),
      sel = i === S.skinSel;
    ctx.fillStyle = sel ? 'rgba(255,138,32,.18)' : 'rgba(40,24,14,.7)';
    ctx.fillRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20);
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20);
    ctx.save();
    if (lock) {
      ctx.filter = 'grayscale(1) brightness(.45)';
    }
    di(img[['balrog', 'balrog2', 'balrog3'][i]], b.x, b.y, b.w, b.h);
    ctx.restore();
    if (lock) {
      const x = b.x + b.w / 2,
        y = b.y + b.h / 2;
      ctx.save();
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#cfcfcf';
      ctx.beginPath();
      ctx.arc(x, y - 14, 24, Math.PI, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#bdbdbd';
      ctx.fillRect(x - 34, y - 14, 68, 54);
      ctx.fillStyle = '#333';
      ctx.beginPath();
      ctx.arc(x, y + 8, 8, 0, 6.28);
      ctx.fill();
      ctx.fillRect(x - 3, y + 8, 6, 18);
      ctx.restore();
    }
    txt(
      ['Výchozí', 'Prémiový', 'Khazad-dûm'][i],
      b.x + b.w / 2,
      b.y + b.h + 52,
      30,
      lock ? '#888' : '#ffd9a0',
      0,
      1
    );
    txt(
      lock
        ? i === 2
          ? 'Zamčeno – dohraj Khazad-dûm'
          : 'Zamčeno – dohraj Morii'
        : cur === i
          ? 'Vybráno'
          : '',
      b.x + b.w / 2,
      b.y + b.h + 88,
      22,
      lock ? '#aaa' : '#9f9'
    );
  }
  ctx.fillStyle = 'rgba(40,24,14,.9)';
  ctx.fillRect(20, S.H - 90, 220, 56);
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, S.H - 90, 220, 56);
  txt('Zpět (Esc)', 130, S.H - 54, 24, '#ffd9a0');
  txt(touch ? 'Ťukni na vzhled' : '← → + Enter, nebo klikni', W / 2, S.H - 50, 22, '#bbb');
  ctx.restore();
}

/* ---- vzhledy pro šipky v Inventáři: klasický Balrog ve 4 barvách + odemykací skiny ---- */
export const VZHLEDY = [
  { n: 'Výchozí – zlatý', s: 0, m: 0 },
  { n: 'Výchozí – modrý', s: 2, m: 1 },
  { n: 'Výchozí – zelený', s: 3, m: 2 },
  { n: 'Výchozí – rudý', s: 4, m: 3 },
  { n: 'Prémiový', s: 1, k: 1, zam: 'dohraj Morii' },
  { n: 'Khazad-dûm', s: 5, k: 2, zam: 'dohraj Khazad-dûm' }
];
export const vzhledOdemcen = i => (VZHLEDY[i].k ? skinUnlocked(VZHLEDY[i].k) : true);
// právě nastavený vzhled (index do VZHLEDY)
export function vzhledIdx() {
  const k = skinIdx();
  return k === 1 ? 4 : k === 2 ? 5 : S.mSkin | 0;
}
export function vzhledNastav(i) {
  const v = VZHLEDY[i];
  if (!v || !vzhledOdemcen(i)) return false;
  if (v.k) skinChoose(v.k);
  else {
    skinPick = 'klasik';
    S.mSkin = v.m;
    try {
      localStorage.setItem('balrog_skin', skinPick);
      localStorage.setItem('balrog_mskin', S.mSkin);
    } catch (e) {
      varuj('ucet/skiny', e);
    }
  }
  return true;
}
