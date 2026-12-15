/* Khazad-dûm: HUD týmu a tlačítko mapy. */
import { exName, exPl } from './hraci.js';
import { EX, EXC } from './svet.js';
import { logoTxt, txt } from '../zaklad/grafika.js';
import { asP, pcol } from '../zaklad/hraci.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { PV, pvHud } from '../zaklad/pv.js';
import { S } from '../zaklad/stav.js';
import { NET } from '../sit/sit.js';
import { EXWC, exLk, exMult } from './khazad.js';
import { fireTxt } from '../moria/kresleni.js';
import { EXKQ, exWN, exWd } from './vlny.js';
import { exCas } from './kresleni-postavy.js';
import { EXZI } from './kamera.js';
import { exDrawTw } from './vez.js';
import { DCDV, SHRCD } from '../moria/schopnosti.js';
import { rekord } from '../zaklad/souhrn.js';
import { dropZaKolo } from '../ucet/predmety.js';

export function exTeamHud(LM) {
  for (let i = 0; i < EX.np; i++) {
    const p = exPl(i),
      y = LM ? 34 + i * 32 : 132 + i * 26,
      m = Math.min(11, 1 + Math.floor((p.cb | 0) / 5));
    txt(
      exName(i) +
        '   ' +
        (p.out
          ? p.gone
            ? 'mimo hru'
            : 'padl  ' + (p.deadT / 60).toFixed(1) + ' s'
          : '♥'.repeat(Math.max(0, Math.min(5, p.hp)))) +
        '   ' +
        (p.pts | 0) +
        (m > 1 ? '   ×' + m : ''),
      16,
      y,
      LM ? 22 : 18,
      pcol(i),
      'left',
      1
    );
  }
}
export const EXSTN = ['walk', 'mine', 'alert', 'wind', 'strike', 'xchg'],
  MPB = { x: W / 2 - 260, y: 672, w: 520, h: 46 },
  mapNm = m => (m === 'k' ? 'Khazad-dûm' : 'Moria');
export const TIPSK = [
  'Khazad-dûm: trpaslíci jdou vždy po nejbližším Balrogovi – rozdělte se po mapě.',
  'Kdo padne, vrátí se po skončení vlny se 3 životy.',
  'Hra končí, když padnou všichni nebo trpaslíci vytěží mithril.',
  'Každý hráč má svou kameru, svoje combo i svoje skóre.',
  'Skóre každého hráče se zapíše do žebříčku Khazad-dûm.'
];
export function exMapBtn(m, act) {
  const b = MPB;
  ctx.fillStyle = 'rgba(40,24,14,.92)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = act ? '#ffd23a' : '#8a5a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  txt(
    'Mapa: ' + mapNm(m) + (act ? '     (M / klik = změnit)' : ''),
    W / 2,
    b.y + 31,
    24,
    m === 'k' ? '#9cf' : '#ffd9a0'
  );
}
// telefon na výšku: ukazatele v pruhu nad mapou
function exHudPv() {
  const m = exMult(),
    p = Math.max(0, EX.mit / EXC.max),
    wd = exWd(),
    need = 10 * wd,
    have = Math.max(0, Math.min(need, (EX.wk | 0) - EXKQ(wd - 1))),
    dur = EX.wave >= 11,
    b = EX.bs,
    rows = [
      [
        {
          s: EX.out ? (EX.gone ? 'Mimo hru' : 'Padl ' + (EX.deadT / 60).toFixed(0) + ' s') : '♥'.repeat(Math.max(0, Math.min(7, EX.hp))) || '✖',
          col: '#f33'
        },
        { s: 'Skóre ' + (EX.pts || 0), col: '#fff' },
        { s: 'Trpaslíci ' + EX.sc, col: '#ffd9a0' }
      ],
      [
        { s: 'Mithril ' + Math.ceil(p * 100) + ' %', col: '#cfe8ff', bar: p, barCol: p < 0.25 ? '#ff4a3a' : '#4a8cff' },
        EX.epi
          ? { s: 'Přežij! ' + exCas(EX.epiT), col: '#ff8a4a' }
          : dur
            ? { s: 'Vlna 11 – Durin', col: '#ff8a4a' }
            : { s: 'Vlna ' + wd + ' (' + have + '/' + need + ')', col: '#ffd9a0', bar: have / need }
      ]
    ];
  if (b && b.hp > 0)
    rows.push([{ s: 'DURIN' + (b.sh > 0 ? ' (štít!)' : ''), col: '#fff', bar: b.hp / b.mx, barCol: b.sh > 0 ? '#7fb8ff' : '#d93a2a' }]);
  else if (EX.cb > 0)
    rows.push([{ s: 'Combo ' + EX.cb + '   ×' + m, col: m > 1 ? '#ffd23a' : '#fff', bar: m >= 11 ? 1 : (EX.cb % 5) / 5, barCol: '#ff9a2e' }]);
  pvHud(rows);
}
// HUD nad scénou (ztmavení okrajů, životy, combo, mithril, schopnosti, konec hry) – volá drawEx
export function exHud() {
  const g = ctx.createRadialGradient(W / 2, S.H / 2, S.H * 0.45, W / 2, S.H / 2, S.H * 1.0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, S.H);
  const LM = EX.np > 1 && !NET.on,
    skryt = PV.on && !LM; // na výšku se ukazatele kreslí do pruhu nad mapou (exHudPv); původní jen proběhnou „naslepo“ kvůli stavu
  if (skryt) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 0, 0);
    ctx.clip();
  } else if (PV.on) {
    ctx.save();
    ctx.translate(0, -S.oy); // místní více hráčů: původní ukazatele do pruhu
  }
  if (EX.np > 1) exTeamHud(LM);
  if (!LM) {
    txt(
      EX.out
        ? EX.gone
          ? 'Jsi mimo hru'
          : 'Padl jsi – kamarád tě může oživit (' + (EX.deadT / 60).toFixed(1) + ' s)'
        : '♥'.repeat(Math.max(0, Math.min(7, EX.hp))),
      16,
      36,
      EX.out ? 22 : 28,
      '#f33',
      'left',
      1
    );
    txt('Trpaslíci: ' + EX.sc + '   Skóre: ' + (EX.pts || 0), 16, 66, 22, '#ffd9a0', 'left', 1);
  }
  if (!LM && EX.cb > 0) {
    const m = exMult();
    if (m >= 11)
      fireTxt('Combo ' + EX.cb + '   ×' + m, 16, 98, 28 * (1 + (EX.cbp || 0) / 40), 1, EX.t, 'left', true);
    else
      txt(
        'Combo ' + EX.cb + '   ×' + m,
        16,
        96,
        24 * (1 + (EX.cbp || 0) / 40),
        m > 1 ? '#ffd23a' : '#fff',
        'left',
        1
      );
    ctx.fillStyle = '#0008';
    ctx.fillRect(16, 104, 170, 8);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(16, 104, 170 * (m >= 11 ? 1 : (EX.cb % 5) / 5), 8);
    const ct = Math.max(0, 1 - (EX.cbt || 0) / 300);
    ctx.fillStyle = ct < 0.3 ? '#ff4a3a' : '#ffd9a0';
    ctx.fillRect(16, 115, 170 * ct, 4);
  }
  {
    const bw = 460,
      bx = W / 2 - bw / 2,
      by = 14,
      p = Math.max(0, EX.mit / EXC.max),
      g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#2a6cff');
    g.addColorStop(1, '#8fe6ff');
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(bx - 3, by - 3, bw + 6, 30);
    ctx.fillStyle = p < 0.25 && Math.floor(EX.t / 10) % 2 ? '#ff4a3a' : g;
    ctx.fillRect(bx, by, bw * p, 24);
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 24);
    txt('MITHRIL  ' + Math.ceil(p * 100) + ' %', W / 2, by + 18, 17, '#fff', 0, 1);
    {
      // lišta vln jako v Morii: „Vlna N (zabito/potřeba)“ a ukazatel postupu; vlna 11 = Durin
      const wd = exWd(),
        need = 10 * wd,
        have = Math.max(0, Math.min(need, (EX.wk | 0) - EXKQ(wd - 1))),
        dur = EX.wave >= 11;
      if (EX.wdPrev == null) EX.wdPrev = wd;
      if (wd !== EX.wdPrev) {
        if (wd === 10 && EX.wdPrev < 10 && !dur) EX.bn = 170;
        EX.wdPrev = wd;
      }
      logoTxt(
        EX.epi
          ? 'Přežij!   ' + exCas(EX.epiT)
          : dur
            ? 'Vlna 11 – Durin'
            : 'Vlna ' + wd + '  (' + have + '/' + need + ')',
        W / 2,
        60,
        20,
        EX.epi || dur ? '#ff8a4a' : '#ffd9a0',
        0,
        1
      );
      if (!EX.epi && !dur) {
        const pw = 260,
          px = W / 2 - pw / 2;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(px, 68, pw, 12);
        ctx.fillStyle = '#ff7a00';
        ctx.fillRect(px, 68, pw * (have / need), 12);
      }
    }
    const b = EX.bs;
    if (b && b.hp > 0) {
      const w2 = 520,
        x2 = W / 2 - w2 / 2,
        y2 = 80;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(x2 - 3, y2 - 3, w2 + 6, 26);
      ctx.fillStyle = b.sh > 0 ? '#7fb8ff' : '#d93a2a';
      ctx.fillRect(x2, y2, (w2 * b.hp) / b.mx, 20);
      ctx.strokeStyle = '#e9c46a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x2, y2, w2, 20);
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.lineWidth = 2;
      for (let i = 1; i < b.mx; i++) {
        ctx.beginPath();
        ctx.moveTo(x2 + (w2 * i) / b.mx, y2);
        ctx.lineTo(x2 + (w2 * i) / b.mx, y2 + 20);
        ctx.stroke();
      }
      txt('DURIN – Král pod horou' + (b.sh > 0 ? '  (štít!)' : ''), W / 2, y2 + 16, 15, '#fff', 0, 1);
    }
    if (PV.on) {
      ctx.restore();
      if (skryt) exHudPv();
    }
    if (EX.bn > 0) {
      EX.bn--;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, EX.bn / 40, (170 - EX.bn) / 30));
      logoTxt('Vlna 10', W / 2, S.H * 0.34, 76, '#ffcf5a', 0, 1);
      ctx.restore();
    }
    if (EX.wst === 'intro' && EX.wave >= 11) {
      const a = Math.max(0, Math.min(1, EX.wt / 40, (170 - EX.wt) / 30));
      ctx.save();
      ctx.globalAlpha = a;
      logoTxt('Vlna 11 – Durin', W / 2, S.H * 0.34, 76, '#ffcf5a', 0, 1);
      logoTxt('Durin se objevil!', W / 2, S.H * 0.34 + 42, 26, '#fff', 0, 1);
      ctx.restore();
    } else if (EX.wst === 'break') {
      const a = Math.min(1, EX.wt / 30, (230 - EX.wt) / 30);
      ctx.save();
      ctx.globalAlpha = a;
      logoTxt(
        exWN(EX.wave) + ' zvládnuty   ♥ +1' + (EX.mitH ? '   ·   mithril +' + EX.mitH + ' %' : ''),
        W / 2,
        S.H * 0.34,
        40,
        '#9fe08a',
        0,
        1
      );
      ctx.restore();
    }
    if (EX.tut && EX.zi > EXZI) {
      const TL = [
          'Uprostřed stojí velký krystal mithrilu – má životy, braň ho!',
          'Po mapě jsou menší ložiska, i ta musíš bránit před trpaslíky.',
          'Odolej 10 vlnám trpaslíků.',
          'Pohyb: šipky / WASD, mezerník = oheň, po 10. vlně přijde král Durin VI.'
        ],
        el = EX.zt - EX.zi,
        al = Math.min(1, el / 30, (EX.zi - EXZI) / 30);
      ctx.save();
      ctx.globalAlpha = Math.max(0, al);
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(W / 2 - 400, S.H * 0.12, 800, 56 + TL.length * 38);
      logoTxt('Jak hrát', W / 2, S.H * 0.12 + 44, 38, '#ff8a4a', 0, 1);
      TL.forEach((t, i) => txt(t, W / 2, S.H * 0.12 + 88 + i * 38, 22, '#fff', 0, 1));
      ctx.restore();
    }
    if (EX.msg) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, EX.msg.t / 25);
      logoTxt(EX.msg.s, W / 2, S.H * 0.5, 46, '#ff8a4a', 0, 1);
      ctx.restore();
    }
    if (EX.epi && EX.ban > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, EX.ban / 40, (520 - EX.ban) / 30);
      logoTxt('Získal jsi Durinův prsten moci!', W / 2, S.H * 0.3, 54, '#ffd35a', 0, 1);
      logoTxt('Můžeš nyní obnovit Moriu.', W / 2, S.H * 0.3 + 44, 30, '#fff', 0, 1);
      logoTxt(
        'Trpaslíci ale jdou dál – vydrž, jak dlouho to půjde!',
        W / 2,
        S.H * 0.3 + 84,
        24,
        '#ffd9a0',
        0,
        1
      );
      ctx.restore();
    }
  }
  exDrawTw();
  const B = asP(EX.view | 0, () => [
    ['Oheň (Mezerník)', EX.fl > 0 ? EX.fl / S.KFD : -1, EX.flC, EX.flT || S.FCD, 0],
    ['Bič (E)', EX.wh > 0 ? EX.wh / S.EXWT : -1, EX.whC, EXWC(), exLk('bic')],
    ['Zmenšení (Q)', EX.sh > 0 ? EX.sh / S.SHR_T : -1, EX.shC, SHRCD(), exLk('mensi')],
    ['Skok (Shift)', EX.dT > 0 ? EX.dT / 16 : -1, EX.dC, DCDV(), exLk('dash')]
  ]);
  if (!touch && !(EX.np > 1 && !NET.on))
    B.forEach((b, i) => {
      const x = 16,
        y = S.H - 30 - i * 26,
        r = b[1] >= 0 ? b[1] : 1 - Math.max(0, Math.min(1, b[2] / b[3]));
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(x, y, 190, 20);
      ctx.fillStyle = b[4] ? '#444' : b[1] >= 0 ? '#ffd23a' : r >= 1 ? '#ff9a2e' : '#7a5530';
      ctx.fillRect(x, y, 190 * (b[4] ? 1 : r), 20);
      txt(
        b[0] + (b[4] ? ' – zamčeno (obchod)' : ''),
        x + 95,
        y + 16,
        b[4] ? 13 : 15,
        b[4] ? '#999' : b[1] >= 0 ? '#1a0d05' : '#fff'
      );
    });
  if (!touch && EX.np < 2)
    txt('WASD / šipky = pohyb   Esc = pauza', W - 16, S.H - 14, 16, '#bbb', 'right', 1);
  if (EX.dead || EX.win) {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(0, 0, W, S.H);
    if (EX.win) {
      logoTxt('Vítězství!', W / 2, S.H / 2 - 30, 70, '#ffd35a', 0, 1);
      txt(
        'Durin padl a mithril je zachráněn  (zbývá ' + Math.ceil((EX.mit / EXC.max) * 100) + ' %)',
        W / 2,
        S.H / 2 + 20,
        26,
        '#fff',
        0,
        1
      );
      txt(
        (EX.np > 1
          ? ''
          : 'Skóre: ' +
            (EX.pts || 0) +
            '   –   Rekord: ' +
            rekord('khazad', EX.pts || 0) +
            '   –   zabito trpaslíků: ' +
            EX.sc +
            '   –   ') +
          (touch ? 'Ťukni = zpět na mapu' : 'Enter / mezerník = znovu, Esc = zpět'),
        W / 2,
        S.H / 2 + 60,
        24,
        '#ffd9a0',
        0,
        1
      );
      txt(EX.tok || (S.acct ? '' : 'Přihlas se, ať se skóre uloží do žebříčku'), W / 2, S.H / 2 + 100, 24, '#ffd23a', 0, 1);
      txt('Drop: ' + dropZaKolo(), W / 2, S.H / 2 + 134, 24, '#ffd23a', 0, 1);
    } else {
      logoTxt(
        EX.why === 'mit' ? 'Mithril je vytěžen' : EX.np > 1 ? 'Padli jste' : 'Padl jsi',
        W / 2,
        S.H / 2 - 20,
        64,
        '#ff6a2e',
        0,
        1
      );
      txt(
        EX.np > 1
          ? EX.why === 'mit'
            ? 'Trpaslíci ložisko vyplenili'
            : EX.epi
              ? 'Po Durinovi jste vydrželi ' + exCas(EX.epiT)
              : 'Dosáhli jste vlny ' + EX.wave
          : (EX.why === 'mit'
              ? 'Trpaslíci ložisko vyplenili'
              : EX.epi
                ? 'Po Durinovi jsi vydržel ' + exCas(EX.epiT)
                : 'Dosáhl jsi vlny ' + EX.wave) +
              '   –   zabito: ' +
              EX.sc +
              '   –   skóre: ' +
              (EX.pts || 0) +
              '   –   rekord: ' +
              rekord('khazad', EX.pts || 0),
        W / 2,
        S.H / 2 + 26,
        26,
        '#fff',
        0,
        1
      );
      txt(
        EX.gst
          ? touch
            ? 'Ťukni = konec'
            : 'Esc = konec (hostitel může hrát znovu)'
          : touch
            ? 'Ťukni vlevo = znovu, vpravo = zpět na mapu'
            : 'Enter / mezerník = znovu, Esc = zpět',
        W / 2,
        S.H / 2 + 64,
        24,
        '#ffd9a0',
        0,
        1
      );
      txt(
        EX.tok || (S.acct ? '' : 'Přihlas se, ať se skóre uloží do žebříčku'),
        W / 2,
        S.H / 2 + 104,
        22,
        '#ffd23a',
        0,
        1
      );
      txt('Drop: ' + dropZaKolo(), W / 2, S.H / 2 + 138, 22, '#ffd23a', 0, 1);
    }
    if (EX.np > 1)
      for (let i = 0; i < EX.np; i++) {
        const p = exPl(i);
        txt(
          exName(i) + ':   skóre ' + (p.pts | 0) + '   ·   trpaslíci ' + (p.sc | 0),
          W / 2,
          S.H / 2 + 180 + i * 32,
          24,
          pcol(i),
          0,
          1
        );
      }
  }
}
