/* Žebříček: načítání, odeslání skóre, kreslení. */
import { S } from '../zaklad/stav.js';
import { EX } from '../khazad/svet.js';
import { setTok } from '../moria/coop.js';
import { SB_URL, rpc, sbHead } from './supabase.js';
import { BLOCS, saveAcct } from './ucet.js';
import { prevezmi } from './predmety.js';
import { txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx, touch } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';
import { nactiTituly, poKole, titul } from '../ukoly/vyzva.js';

export async function loadBoard(m) {
  m = m || 'moria';
  S.boardFor = m;
  S.board = null;
  S.boardMsg = 'Načítám…';
  nactiTituly();
  if (m === 'urovne') {
    // úroveň z celkového počtu zabitých nepřátel ze všech kol (server, RPC zebricek_urovne)
    try {
      const r = await rpc('zebricek_urovne', {});
      S.board = (r || []).slice(0, 13);
      S.boardMsg = S.board.length ? '' : 'Zatím tu nikdo není.';
    } catch (e) {
      S.board = null;
      S.boardMsg = 'Žebříček se nepodařilo načíst.';
    }
    return;
  }
  if (m === 'stiny') {
    // strategická hra: body všech měst hráče (server, RPC mesto_zebricek)
    try {
      const r = await rpc('mesto_zebricek', {});
      S.board = (r || []).slice(0, 10);
      S.boardMsg = S.board.length ? '' : 'Zatím tu nikdo není.';
    } catch (e) {
      S.board = null;
      S.boardMsg = 'Žebříček se nepodařilo načíst.';
    }
    return;
  }
  try {
    const r = await fetch(
      SB_URL +
        '/rest/v1/skore?select=nick,skore,dokonceno,vlna,zabito_skret,zabito_troll,zabito_skurut&mapa=eq.' +
        m +
        '&order=skore.desc&limit=500',
      { headers: sbHead() }
    );
    if (!r.ok) throw 0;
    const rows = await r.json(),
      seenW = new Set(),
      seenL = new Set();
    S.board = [];
    // každý hráč: jen nejlepší výhra; hra bez výhry jen když má vyšší skóre než jeho nejlepší výhra (řádky jdou od nejvyššího)
    for (const x of rows) {
      const k = String(x.nick).toLowerCase();
      if (x.dokonceno) {
        if (seenW.has(k)) continue;
        seenW.add(k);
      } else {
        if (seenL.has(k) || seenW.has(k)) continue;
        seenL.add(k);
      }
      S.board.push(x);
      if (S.board.length >= 10) break;
    }
    S.boardMsg = S.board.length ? '' : 'Zatím tu nikdo není.';
  } catch (e) {
    S.board = null;
    S.boardMsg = 'Žebříček se nepodařilo načíst.';
  }
}
// řádek žebříčku Morie / Khazad-dûm: nový (ulozit_skore), nebo navýšení existujícího (navysit_skore, id řádku);
// vyzva = S.vyzva v době konce kola (Khazad odesílá až po čekání, kdy už může být pryč)
export function ulozSkore(
  a,
  { id = null, skore, dokonceno = false, vlna, skret = 0, troll = 0, skurut = 0, mapa = null, vyzva = S.vyzva }
) {
  const spol = {
    p_nick: a.nick,
    p_pin: a.pin,
    p_skore: skore,
    p_vlna: Math.max(1, Math.min(99, vlna | 0)),
    p_skret: skret,
    p_troll: troll,
    p_skurut: skurut
  };
  const p = id
    ? rpc('navysit_skore', { ...spol, p_id: id })
    : rpc('ulozit_skore', { ...spol, p_dokonceno: !!dokonceno, ...(mapa ? { p_mapa: mapa } : {}) });
  // po uložení: denní výzva a splněné úkoly (volající si nejdřív převezme svoji odpověď)
  p.then(r => r && r.ok && poKole(a, mapa || 'moria', vyzva, id || r.id)).catch(e => varuj('ucet/ukoly', e));
  return p;
}
export async function submitScore(won) {
  S.tokMsg = '';
  if (!S.acct || !S.acct.pin || !(S.score > 0)) return false;
  const a = S.acct,
    me = S.curP,
    s = Math.min(1000000, Math.round(S.score));
  try {
    const upd = S.ENDL && a.lastSid;
    const r = await ulozSkore(a, {
      id: upd ? a.lastSid : null,
      skore: s,
      dokonceno: won,
      vlna: S.wave,
      skret: S.kS,
      troll: S.kT,
      skurut: S.kK
    });
    if (r && r.ok && upd) {
      a.tokeny = +r.tokeny || 0;
      a.zabito = Math.max(a.zabito | 0, +r.zabito || 0);
      if (me === 0) saveAcct();
      setTok(me, 'Tokeny: +' + (r.pridano | 0) + '  (celkem ' + a.tokeny + ')');
      return true;
    }
    if (r && r.ok) {
      if (r.id) a.lastSid = r.id;
      // po vítězství server vrátí rupnutý prsten (+0) – inventář hned převzít, ať je vidět bez obnovení stránky
      if (r.inventar && typeof r.inventar === 'object') a.inventar = r.inventar;
      const was = a.dokoncil;
      a.tokeny = +r.tokeny || 0;
      a.zabito = Math.max(a.zabito | 0, +r.zabito || 0);
      a.dokoncil = !!r.dokoncil;
      if (!was && a.dokoncil && won) S.newSkin = true;
      if (me === 0) saveAcct();
      setTok(me, 'Tokeny: +' + s + '  (celkem ' + a.tokeny + ')');
      return true;
    }
  } catch (e) {
    varuj('ucet/zebricek', e);
  }
  return false;
}
// akční levely (Erebor, Angmar, další): jedno RPC ulozit_level, server podle p_level předá odměny levelu
// (supabase/ulozit_level.sql). tokeny = kolik z skóre přičíst (null = celé skóre).
// Vrací 'predmet' (padl nový předmět), true (uloženo) nebo false.
export async function submitLevel(level, skore, vyhra, kombo, tokeny = null) {
  const a = S.acct,
    vyzva = S.vyzva;
  if (!a || !a.pin || !(skore > 0)) return false;
  try {
    const r = await rpc('ulozit_level', {
      p_nick: a.nick,
      p_pin: a.pin,
      p_level: level,
      p_skore: Math.min(50000, Math.round(skore)),
      p_dokonceno: !!vyhra,
      p_kombo: Math.max(1, Math.min(99, kombo | 0)),
      p_tokeny: tokeny == null ? null : Math.max(0, Math.min(50000, Math.round(tokeny)))
    });
    if (r && r.ok) {
      poKole(a, level, vyzva, null).catch(e => varuj('ucet/ukoly', e));
      prevezmi(r); // tokeny a inventář (Dračí křídla, Prsten Angmaru)
      return r.novy_predmet ? 'predmet' : true;
    }
    return false;
  } catch (e) {
    varuj('ucet/zebricek', e);
    return false;
  }
}
export const submitErebor = (skore, vyhra, kombo) => submitLevel('erebor', skore, vyhra, kombo);
// Angmar: tokeny = jen přírůstek skóre od posledního odeslání (nekonečný režim po bossovi se posílá zvlášť)
export const submitAngmar = (skore, vyhra, kombo, tokeny) =>
  submitLevel('angmar', skore, vyhra, kombo, tokeny);
// nick v žebříčku; hráč s titulem (Úkoly a výzvy → Úspěchy) ho má drobně pod jménem
function nickTxt(nick, x, y, c) {
  const t = titul(nick);
  txt(String(nick), x, t ? y - 8 : y, t ? 24 : 26, c, 'left');
  if (t) txt(t, x, y + 8, 15, '#ffb45a', 'left');
}
S.boardPending = false;
export function openBoard(m) {
  if (S.state === 'play' && !S.paused) return; // z pauzy kola jde žebříček otevřít
  S.boardOpen = true;
  S.boardDirect = !!m;
  S.boardMap = m || null;
  if (m && S.boardFor !== m) loadBoard(m);
}
// řádky výběru lokace se vejdou nad nápovědu dole (S.H − 40), i když přibudou další
const BKROK = () => Math.min(47, 560 / BLOCS.length),
  BROW = i => ({ x: W / 2 - 280, y: 170 + i * BKROK(), w: 560, h: BKROK() - 6 });
function boardPick(i) {
  const l = BLOCS[i];
  if (!l) return;
  S.bsel = i;
  if (!l.id) return;
  S.boardMap = l.id;
  loadBoard(l.id);
}
function boardBack() {
  if (S.boardMap && !S.boardDirect) S.boardMap = null;
  else {
    S.boardOpen = false;
    S.boardMap = null;
  }
}
export function boardKey(c) {
  if (S.boardMap) {
    if (['Space', 'Enter', 'Escape', 'KeyB', 'Backspace'].includes(c)) boardBack();
    return;
  }
  if (c === 'ArrowUp' || c === 'KeyW') S.bsel = (S.bsel + BLOCS.length - 1) % BLOCS.length;
  else if (c === 'ArrowDown' || c === 'KeyS') S.bsel = (S.bsel + 1) % BLOCS.length;
  else if (c === 'Enter' || c === 'Space') boardPick(S.bsel);
  else if (c === 'Escape' || c === 'KeyB' || c === 'Backspace') S.boardOpen = false;
}
export function boardClick(e) {
  if (S.boardMap) {
    boardBack();
    return;
  }
  const [x, y] = cpos(e);
  for (let i = 0; i < BLOCS.length; i++) {
    const b = BROW(i);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      boardPick(i);
      return;
    }
  }
  S.boardOpen = false;
}
export function drawBoard() {
  if (!S.boardOpen) return;
  ctx.save();
  ctx.fillStyle = EX.on || S.paused ? '#060302' : 'rgba(6,3,2,.97)'; // z pauzy kola zakryje pauzu úplně
  ctx.fillRect(0, 0, W, S.H);
  if (!S.boardMap) {
    txt('Žebříček', W / 2, 110, 56, '#ff9a2e', 0, 1);
    txt('Vyber lokaci', W / 2, 150, 24, '#ffd9a0');
    BLOCS.forEach((l, i) => {
      const b = BROW(i),
        sel = i === S.bsel;
      ctx.fillStyle = sel ? 'rgba(255,138,32,.28)' : 'rgba(255,255,255,.06)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = sel ? '#ff9a2e' : '#5a3a1a';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      txt(l.n, b.x + 24, b.y + b.h / 2 + 9, 26, l.id ? '#fff' : '#777', 'left');
      if (!l.id) txt('ve vývoji', b.x + b.w - 20, b.y + b.h / 2 + 7, 18, '#777', 'right');
    });
    txt(
      touch ? 'Ťukni na lokaci   ·   ťukni mimo – zavřít' : '↑ ↓ výběr   Enter – otevřít   Esc – zavřít',
      W / 2,
      S.H - 40,
      22,
      '#ffd23a'
    );
    ctx.restore();
    return;
  }
  if (S.boardMap === 'urovne') {
    drawBoardUrovne();
    ctx.restore();
    return;
  }
  if (S.boardMap === 'stiny') {
    drawBoardStiny();
    ctx.restore();
    return;
  }
  const KH = S.boardMap === 'khazad',
    ER = S.boardMap === 'erebor';
  txt('Žebříček – ' + (KH ? 'Khazad-dûm' : ER ? 'Erebor' : 'Moria'), W / 2, 110, 50, '#ff9a2e', 0, 1);
  const x0 = W / 2 - 350,
    cw = [70, 300, 160, 130];
  txt('#', x0 + 30, 175, 22, '#bbb', 'center');
  txt('Nick', x0 + cw[0], 175, 22, '#bbb', 'left');
  txt('Skóre', x0 + 390, 175, 22, '#bbb', 'right');
  txt(ER ? 'Kombo' : 'Vlna', x0 + 460, 175, 22, '#bbb', 'right');
  txt(ER ? '' : KH ? 'Trpaslíci' : 'Zabití', x0 + 570, 175, 22, '#bbb', 'right');
  txt(ER ? 'Drak poražen' : 'Dokončil', x0 + 700, 175, 22, '#bbb', 'right');
  if (S.board)
    S.board.forEach((r, i) => {
      const y = 225 + i * 50,
        me = S.nick && String(r.nick).toLowerCase() === S.nick.toLowerCase();
      ctx.fillStyle = me ? 'rgba(255,138,32,.25)' : i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)';
      ctx.fillRect(x0 - 10, y - 30, 720, 42);
      const c = me ? '#ffd23a' : '#fff';
      txt(String(i + 1), x0 + 30, y, 26, c, 'center');
      nickTxt(r.nick, x0 + cw[0], y, c);
      txt(String(r.skore), x0 + 390, y, 26, c, 'right');
      txt(
        r.vlna ? (ER ? '×' + r.vlna : !KH && r.vlna >= 12 ? '∞' : String(r.vlna)) : '–',
        x0 + 460,
        y,
        26,
        c,
        'right'
      );
      const zb = KH
        ? r.zabito_skret | 0
        : (r.zabito_skret | 0) + (r.zabito_troll | 0) * 3 + (r.zabito_skurut | 0) * 5;
      if (!ER) txt(zb > 0 ? String(zb) : '–', x0 + 570, y, 26, c, 'right');
      txt(r.dokonceno ? 'ANO' : 'NE', x0 + 700, y, 26, r.dokonceno ? '#7f7' : '#f88', 'right');
    });
  if (S.boardMsg) txt(S.boardMsg, W / 2, 380, 30, '#ffd9a0');
  txt(
    S.boardDirect
      ? touch
        ? 'Ťukni – zavřít'
        : 'Mezerník / Esc – zavřít'
      : touch
        ? 'Ťukni – zpět na lokace'
        : 'Esc – zpět na lokace',
    W / 2,
    S.H - 50,
    24,
    '#ffd23a'
  );
  ctx.restore();
}

function drawBoardUrovne() {
  txt('Žebříček – Úrovně hráčů', W / 2, 110, 50, '#ff9a2e', 0, 1);
  txt('úroveň se počítá z celkového počtu zabitých nepřátel ze všech kol', W / 2, 145, 20, '#c9a979');
  const x0 = W / 2 - 300;
  txt('#', x0 + 30, 185, 22, '#bbb', 'center');
  txt('Nick', x0 + 70, 185, 22, '#bbb', 'left');
  txt('Úroveň', x0 + 400, 185, 22, '#bbb', 'right');
  txt('Zabito nepřátel', x0 + 600, 185, 22, '#bbb', 'right');
  if (S.board)
    S.board.forEach((r, i) => {
      const y = 225 + i * 42,
        me = S.nick && String(r.nick).toLowerCase() === S.nick.toLowerCase();
      ctx.fillStyle = me ? 'rgba(255,138,32,.25)' : i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)';
      ctx.fillRect(x0 - 10, y - 28, 620, 37);
      const c = me ? '#ffd23a' : '#fff';
      txt(String(i + 1), x0 + 30, y, 26, c, 'center');
      nickTxt(r.nick, x0 + 70, y, c);
      txt(String(r.uroven), x0 + 400, y, 26, c, 'right');
      txt(String(r.zabito), x0 + 600, y, 26, c, 'right');
    });
  if (S.boardMsg) txt(S.boardMsg, W / 2, 380, 30, '#ffd9a0');
  txt(
    S.boardDirect
      ? touch
        ? 'Ťukni – zavřít'
        : 'Mezerník / Esc – zavřít'
      : touch
        ? 'Ťukni – zpět na lokace'
        : 'Esc – zpět na lokace',
    W / 2,
    S.H - 50,
    24,
    '#ffd23a'
  );
}

function drawBoardStiny() {
  txt('Žebříček – Stíny Středozemě', W / 2, 110, 50, '#ff9a2e', 0, 1);
  txt('body za postavené budovy ve všech městech (Khazad-dûm max. 33 000)', W / 2, 145, 20, '#c9a979');
  const x0 = W / 2 - 300;
  txt('#', x0 + 30, 185, 22, '#bbb', 'center');
  txt('Nick', x0 + 70, 185, 22, '#bbb', 'left');
  txt('Města', x0 + 450, 185, 22, '#bbb', 'right');
  txt('Body', x0 + 600, 185, 22, '#bbb', 'right');
  if (S.board)
    S.board.forEach((r, i) => {
      const y = 232 + i * 50,
        me = S.nick && String(r.nick).toLowerCase() === S.nick.toLowerCase();
      ctx.fillStyle = me ? 'rgba(255,138,32,.25)' : i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)';
      ctx.fillRect(x0 - 10, y - 30, 620, 42);
      const c = me ? '#ffd23a' : '#fff';
      txt(String(i + 1), x0 + 30, y, 26, c, 'center');
      nickTxt(r.nick, x0 + 70, y, c);
      txt(String(r.mest), x0 + 450, y, 26, c, 'right');
      txt(String(r.body), x0 + 600, y, 26, c, 'right');
    });
  if (S.boardMsg) txt(S.boardMsg, W / 2, 380, 30, '#ffd9a0');
  txt(
    S.boardDirect
      ? touch
        ? 'Ťukni – zavřít'
        : 'Mezerník / Esc – zavřít'
      : touch
        ? 'Ťukni – zpět na lokace'
        : 'Esc – zpět na lokace',
    W / 2,
    S.H - 50,
    24,
    '#ffd23a'
  );
}
