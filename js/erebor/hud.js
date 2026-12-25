/* Akční levely – HUD souboje: čísla ve světě, pruhy životů a měřičů, panel nad hrou, konec hry. */
import { ohFill } from '../zaklad/pismo.js';
import { S } from '../zaklad/stav.js';
import { dropZaKolo, maKridla } from '../ucet/predmety.js';
import { rekord } from '../zaklad/souhrn.js';
import { bicSerie, G, letSerie, o, SRDCE, ZIVOT_D } from './souboj.js';
import { B, ES } from './engine.js';

/* ---- kreslení: vyskakující čísla ve světě a ukazatele na obrazovce ---- */
export function hudSvet(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia,serif';
  for (const tx of G.texty) {
    ctx.globalAlpha = Math.max(0, 1 - tx.t / 1.2);
    ohFill(ctx, tx.s, tx.x, tx.y);
  }
  ctx.restore();
}
function pruh(ctx, x, y, sirka, vyska, podil, barva, vpravo = false, popis = '') {
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - 2, y - 2, sirka + 4, vyska + 4);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(x, y, sirka, vyska);
  ctx.fillStyle = barva;
  const s = sirka * Math.max(0, Math.min(1, podil));
  ctx.fillRect(vpravo ? x + sirka - s : x, y, s, vyska);
  if (popis) {
    ctx.font = 'bold ' + Math.max(9, vyska - 3) + 'px Georgia,serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ohFill(ctx, popis, x + sirka / 2, y + vyska - 3);
  }
}
// bezPruhu: na dotyku jsou ukazatele v pruhu nad hrou (hudPanel), na hře zůstane jen záblesk a konec
export function hud(ctx, w, h, bezPruhu = false) {
  if (G.rezim !== 'hra') return;
  // rudý záblesk po zásahu
  if (G.bolest > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, 'rgba(160,0,0,0)');
    g.addColorStop(1, 'rgba(160,0,0,' + (G.bolest * 0.8).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (bezPruhu) return konecKresli(ctx, w, h);
  if (!G.konec && G.skore > 0) {
    // skóre a kombo uprostřed nahoře
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Georgia,serif';
    ctx.fillStyle = '#ffd9a0';
    ohFill(
      ctx,
      'Skóre ' + Math.round(G.skore) + (G.bicKombo > 1 ? '  ·  Kombo ×' + G.bicKombo : ''),
      w / 2,
      56
    );
  }
  // jen životy: Balrog vlevo nahoře, drak vpravo nahoře (úplně nahoře)
  const sw = Math.min(360, w * 0.36),
    y = 14;
  pruh(
    ctx,
    20,
    y,
    sw,
    16,
    G.zB / (G.zBmax || SRDCE),
    '#e0401a',
    false,
    Math.ceil(G.zB) + ' / ' + (G.zBmax || SRDCE)
  );
  if (G.angmar) {
    const p = G.pravy;
    if (p) pruh(ctx, w - 20 - sw, y, sw, 16, p.podil, p.barva, true, p.text);
  } else
    pruh(ctx, w - 20 - sw, y, sw, 16, G.zD / ZIVOT_D, '#8a2be2', true, Math.ceil(G.zD) + ' / ' + ZIVOT_D);
  // rozžhavení draka pod jeho životy; plné = drak žhne, dokud ho nepraštíš bičem (jistý kritický zásah)
  if (!G.angmar)
    pruh(
      ctx,
      w - 20 - sw * 0.7,
      y + 24,
      sw * 0.7,
      8,
      G.zarD / 100,
      G.drakZhav ? (Date.now() % 400 < 200 ? '#ff3a1a' : '#ff9a60') : '#d8431f',
      true
    );
  // ohnivý měřič (nabíjí ho dračí oheň) pod životy Balroga; plný = ohnivá vlna
  pruh(
    ctx,
    20,
    y + 24,
    sw * 0.7,
    8,
    G.zar / 100,
    G.zar >= 100 ? (Date.now() % 400 < 200 ? '#fff0a0' : '#ffb020') : '#ff8a20'
  );
  ctx.textAlign = 'left';
  // lišta schopností vlevo dole (jako v Morii)
  const BW = 150,
    by = h - 34;
  [
    [
      G.stit > 0 ? G.stit / 1.6 : 1 - G.ohenCd / (G.ohenMax || 8),
      '#ff8a20',
      'Mezerník – oheň',
      G.ohenCd <= 0 && G.stit <= 0
    ],
    [
      (G.bicNab + G.bicProg) / bicSerie(),
      '#ffd23a',
      'E – bič ' + G.bicNab + '/' + bicSerie(),
      G.bicNab > 0 && !G.bicDobij
    ],
    [1 - G.lanoCd / (G.lanoMax || 5), '#ffb347', 'Q – přitažení', G.lanoCd <= 0],
    maKridla() && (B.lt || B.skok >= 0 || B.pada)
      ? [G.letNab / letSerie(), '#8fe8ff', 'Shift – křídla ' + G.letNab + '/' + letSerie(), G.letNab > 0]
      : [1 - G.skokCd / (G.skokMax || 1), '#4cc8ff', maKridla() ? 'Shift – skok (křídla ' + letSerie() + '×)' : 'Shift – skok', G.skokCd <= 0]
  ].forEach((q, i) => {
    const x = 12 + i * (BW + 14),
      f = Math.max(0, Math.min(1, q[0]));
    ctx.fillStyle = '#000a';
    ctx.fillRect(x, by, BW, 18);
    ctx.globalAlpha = q[3] ? 1 : 0.55;
    ctx.fillStyle = q[1];
    ctx.fillRect(x, by, BW * f, 18);
    ctx.globalAlpha = 1;
    if (q[3]) {
      ctx.strokeStyle = q[1];
      ctx.lineWidth = 2;
      ctx.strokeRect(x, by, BW, 18);
    }
    ctx.textAlign = 'center';
    ctx.font = '14px Georgia,serif';
    ctx.fillStyle = '#fff';
    ohFill(ctx, q[2], x + BW / 2, by + 14);
  });
  konecKresli(ctx, w, h);
}
// horní pruh nad hrou na telefonu: životy obou, ohnivý měřič a nabíjení lana
export function hudPanel(ctx, w, h, prekryv = false) {
  if (!prekryv) ctx.clearRect(0, 0, w, h);
  const m = 6,
    sw = (w - 3 * m) / 2,
    yb = h * 0.42,
    vb = Math.max(7, h * 0.2),
    lista = (x, podil, barva, vpravo) => {
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(x - 1, yb - 1, sw + 2, vb + 2);
      ctx.fillStyle = '#2a0d05';
      ctx.fillRect(x, yb, sw, vb);
      ctx.fillStyle = barva;
      const d = sw * Math.max(0, Math.min(1, podil));
      ctx.fillRect(vpravo ? x + sw - d : x, yb, d, vb);
    };
  lista(m, G.zB / (G.zBmax || SRDCE), '#e0401a', false);
  lista(
    w - m - sw,
    G.angmar ? (G.pravy ? G.pravy.podil : 0) : G.zD / ZIVOT_D,
    G.angmar && G.pravy ? G.pravy.barva : '#8a2be2',
    true
  );
  ctx.font = 'bold ' + Math.max(8, vb) + 'px Georgia,serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ohFill(ctx, Math.ceil(G.zB) + ' / ' + (G.zBmax || SRDCE), m + sw / 2, yb + vb - 1);
  ohFill(
    ctx,
    G.angmar ? (G.pravy ? G.pravy.text : '') : Math.ceil(G.zD) + ' / ' + ZIVOT_D,
    w - m - sw / 2,
    yb + vb - 1
  );
  if (!G.angmar) {
    ctx.fillStyle = '#2a0d05';
    ctx.fillRect(w - m - sw * 0.7, yb + vb + 4, sw * 0.7, Math.max(4, h * 0.11));
    ctx.fillStyle = G.drakZhav ? '#ff3a1a' : '#d8431f';
    const dz = (sw * 0.7 * G.zarD) / 100;
    ctx.fillRect(w - m - dz, yb + vb + 4, dz, Math.max(4, h * 0.11));
  }
  // ohnivý měřič pod životy Balroga
  const ym = yb + vb + 4,
    vm = Math.max(4, h * 0.11);
  ctx.fillStyle = '#2a0d05';
  ctx.fillRect(m, ym, sw * 0.7, vm);
  ctx.fillStyle = G.zar >= 100 ? (Date.now() % 400 < 200 ? '#fff0a0' : '#ffb020') : '#ff8a20';
  ctx.fillRect(m, ym, (sw * 0.7 * Math.min(100, G.zar)) / 100, vm);
}
// žebříček levelu (top 10; načte se po odeslání skóre nebo z pauzy)
function zebricekKresli(ctx, w, h, y0, fk) {
    const lh = Math.max(18, Math.min(30, (h - y0 - 10) / 11)),
      f = Math.round(lh * 0.72),
      sx = Math.min(w - 20, 460 * Math.max(0.7, fk)),
      x0 = w / 2 - sx / 2;
    ctx.font = `bold ${f}px Georgia,serif`;
    ctx.fillStyle = '#ffb060';
    ctx.textAlign = 'center';
    const bid = (G.lv && G.lv.id) || 'erebor';
    ohFill(ctx, 'Žebříček ' + ((G.lv && G.lv.nazev2) || 'Ereboru'), w / 2, y0);
    const rad = (S.boardFor === bid && S.board) || [];
    if (!rad.length) {
      ctx.font = `${f}px Georgia,serif`;
      ctx.fillStyle = '#ffd9a0';
      ohFill(ctx, (S.boardFor === bid && S.boardMsg) || '', w / 2, y0 + lh);
    }
    ctx.font = `${f}px Georgia,serif`;
    rad.slice(0, 10).forEach((r, i) => {
      const y = y0 + (i + 1) * lh,
        me = S.nick && String(r.nick).toLowerCase() === String(S.nick).toLowerCase();
      ctx.fillStyle = me ? '#ffd23a' : '#fff';
      ctx.textAlign = 'left';
      ohFill(ctx, i + 1 + '. ' + r.nick, x0, y);
      ctx.textAlign = 'right';
      ohFill(ctx, r.skore + (r.vlna ? '  ×' + r.vlna : ''), x0 + sx, y);
    });
  ctx.textAlign = 'center';
}
function konecKresli(ctx, w, h) {
  if (G.konec) {
    const a = Math.min(1, G.konecT / 1.5),
      fk = Math.min(1, w / 800);
    ctx.fillStyle = 'rgba(0,0,0,' + (a * 0.55).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(64 * Math.max(0.55, fk))}px Georgia,serif`;
    ctx.fillStyle = G.konec === 'vyhra' ? '#ffd23a' : '#ff5a3a';
    ohFill(
      ctx,
      G.konec === 'vyhra' ? (G.lv && G.lv.vyhra) || (G.angmar ? 'Angmar padl!' : 'Drak padl!') : 'Balrog padl…',
      w / 2,
      h * 0.42 - 24 * Math.max(0.55, fk) // ať spodní tahy písmen nezasahují do řádku se skóre
    );
    ctx.font = `${Math.round(22 * Math.max(0.7, fk))}px Georgia,serif`;
    ctx.fillStyle = '#ffd9a0';
    const fy = Math.max(0.6, fk);
    ohFill(
      ctx,
      'Skóre: ' +
        Math.round(G.skore) +
        '  ·  Rekord: ' +
        rekord((G.lv && G.lv.id) || 'erebor', G.skore) +
        '  ·  nejvyšší kombo ×' +
        G.bicKomboMax +
        (G.angmar && G.pravy && G.pravy.konecInfo ? '  ·  ' + G.pravy.konecInfo : ''),
      w / 2,
      h * 0.42 + 26 * fy
    );
    ctx.fillStyle = '#ffd23a';
    ohFill(ctx, G.tokMsg || 'Tokeny: …', w / 2, h * 0.42 + 50 * fy);
    ohFill(ctx, 'Drop: ' + dropZaKolo(), w / 2, h * 0.42 + 74 * fy);
    ctx.fillStyle = '#ffd9a0';
    ohFill(ctx, o.dotyk ? 'Ťukni – znovu · ⏸ – mapa' : 'Esc – mapa', w / 2, h * 0.42 + 98 * fy);
    zebricekKresli(ctx, w, h, h * 0.42 + 128 * Math.max(0.6, fk), fk);
    ctx.textAlign = 'center';
    ctx.globalAlpha = 1;
  }
}

// pauza (Esc / P / ⏸): stejná nabídka jako v Moriji a Khazad-dûmu – Pokračovat, Zvuk, Celá obrazovka, Žebříček, Zpět do menu
export const pauzaPolozky = () => [
  'Pokračovat',
  'Zvuk: ' + (S.muted ? 'vypnutý' : 'zapnutý'),
  'Celá obrazovka: ' + (document.body.classList.contains('fs') ? 'zapnutá' : 'vypnutá'),
  'Žebříček ' + ((G.lv && G.lv.nazev2) || 'Ereboru'),
  ES.pc ? 'Opravdu? Potvrď' : 'Zpět do menu'
];
export function pauzaBox(i, w, h) {
  const bw = Math.min(w * 0.86, 440),
    bh = Math.max(34, Math.min(60, h * 0.095)),
    y0 = Math.max(bh * 1.2, h * 0.26);
  return { x: w / 2 - bw / 2, y: y0 + i * (bh + 10), w: bw, h: bh };
}
export function kresliPauzu(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const f = Math.max(16, Math.min(34, h * 0.07));
  ctx.font = 'bold ' + Math.round(f * 1.3) + 'px Georgia,serif';
  ctx.fillStyle = '#ff9a2e';
  ohFill(ctx, 'Pozastaveno', w / 2, pauzaBox(0, w, h).y - f * 1.1);
  if (ES.pzeb) {
    ctx.textBaseline = 'alphabetic';
    zebricekKresli(ctx, w, h, h * 0.2, Math.min(1, w / 800));
    ctx.textBaseline = 'middle';
    ctx.font = Math.round(f * 0.6) + 'px Georgia,serif';
    ctx.fillStyle = '#bbb';
    ctx.fillText(o.dotyk ? 'Ťukni – zpět' : 'Esc – zpět', w / 2, h - f);
    ctx.restore();
    return;
  }
  pauzaPolozky().forEach((t, i) => {
    const b = pauzaBox(i, w, h),
      sel = i === ES.psel;
    ctx.fillStyle = sel ? 'rgba(255,138,32,.9)' : 'rgba(40,24,14,.9)';
    ctx.strokeStyle = sel ? '#ffd23a' : '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.font = 'bold ' + Math.round(Math.min(f * 0.8, b.h * 0.5)) + 'px Georgia,serif';
    ctx.fillStyle = sel ? '#1a0d05' : '#ffd9a0';
    ctx.fillText(t, w / 2, b.y + b.h / 2);
  });
  ctx.font = Math.round(f * 0.55) + 'px Georgia,serif';
  ctx.fillStyle = '#bbb';
  const bl = pauzaBox(4, w, h);
  ctx.fillText(o.dotyk ? 'Ťukni na volbu' : 'Esc / P = pokračovat   ↑↓ + Enter = výběr', w / 2, bl.y + bl.h + f);
  ctx.restore();
}
