/* Multiplayer: seznam veřejných her. */
import { S } from '../zaklad/stav.js';
import { NET, netJoin } from './sit.js';
import { SB_KEY, SB_URL } from '../ucet/supabase.js';
import { fbtn, txt } from '../zaklad/grafika.js';
import { cpos } from '../zaklad/menu.js';
import { W, ctx } from '../zaklad/platno.js';
import { varuj } from '../zaklad/util.js';

// ---- seznam otevřených her (bez kódu) ----
export const LB = { ws: null, open: false, ref: 0, games: {}, sel: 0, adv: null, advOn: false, hb: null };
function lbConn(onMsg) {
  lbClose();
  let ws;
  try {
    ws = new WebSocket(
      SB_URL.replace('https', 'wss') + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0'
    );
  } catch (e) {
    return;
  }
  LB.ws = ws;
  LB.ref = 0;
  const T = 'realtime:balrog-lobby';
  ws.onopen = () => {
    try {
      const r = String(++LB.ref);
      ws.send(
        JSON.stringify({
          topic: T,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false, ack: false },
              presence: { key: '' },
              postgres_changes: [],
              private: false
            },
            access_token: SB_KEY
          },
          ref: r,
          join_ref: r
        })
      );
    } catch (e) {
      varuj('sit/seznam-her', e);
    }
  };
  ws.onmessage = ev => {
    if (ws !== LB.ws) return;
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch (e) {
      return;
    }
    if (m.topic !== T) return;
    if (m.event === 'broadcast') {
      const p = m.payload;
      if (p && p.event === 'm' && p.payload && typeof p.payload === 'object' && onMsg) onMsg(p.payload);
    }
  };
  LB.hb = setInterval(() => {
    if (ws.readyState === 1)
      try {
        ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++LB.ref) }));
      } catch (e) {
        varuj('sit/seznam-her', e);
      }
  }, 20000);
}
function lbClose() {
  clearInterval(LB.hb);
  try {
    if (LB.ws) {
      const w = LB.ws;
      LB.ws = null;
      w.onclose = w.onerror = w.onmessage = null;
      w.close();
    }
  } catch (e) {
    varuj('sit/seznam-her', e);
  }
}
function lbSend(o) {
  const w = LB.ws;
  if (!w || w.readyState !== 1) return;
  try {
    w.send(
      JSON.stringify({
        topic: 'realtime:balrog-lobby',
        event: 'broadcast',
        payload: { type: 'broadcast', event: 'm', payload: o },
        ref: String(++LB.ref)
      })
    );
  } catch (e) {
    varuj('sit/seznam-her', e);
  }
}
export function lbHostStart() {
  lbStopHost(true);
  lbConn(null);
  LB.advOn = false;
  LB.adv = setInterval(() => {
    const ok = NET.on && NET.host && NET.stage === 'wait' && NET.ready && NET.peers.length < 3;
    if (ok) {
      LB.advOn = true;
      lbSend({ t: 'adv', c: NET.code, n: (S.acct && S.acct.nick) || 'Hráč', k: 1 + NET.peers.length });
    } else if (LB.advOn) {
      lbStopHost();
    }
  }, 1500);
}
export function lbStopHost(quiet) {
  clearInterval(LB.adv);
  LB.adv = null;
  if (LB.advOn && NET.code) lbSend({ t: 'gone', c: NET.code });
  LB.advOn = false;
  if (!LB.open)
    setTimeout(() => {
      if (!LB.adv && !LB.open) lbClose();
    }, 300);
}
export function lbOpen() {
  LB.open = true;
  LB.games = {};
  LB.sel = 0;
  lbConn(m => {
    if (m.t === 'adv' && typeof m.c === 'string' && m.c.length === 5)
      LB.games[m.c] = { c: m.c, n: String(m.n || 'Hráč').slice(0, 16), k: m.k | 0, t: performance.now() };
    else if (m.t === 'gone') delete LB.games[m.c];
  });
}
export function lbShut() {
  LB.open = false;
  if (!LB.adv) lbClose();
}
const lbList = () => {
  const n = performance.now();
  return Object.values(LB.games)
    .filter(g => n - g.t < 5000)
    .sort((a, b) => a.t - b.t)
    .slice(0, 6);
};
const LBB = i => ({ x: W / 2 - 220, y: 215 + i * 68, w: 440, h: 50 }),
  LBZ = { x: W / 2 - 110, y: S.H - 130, w: 220, h: 56 };
function lbJoin(c) {
  lbShut();
  netJoin(c);
}
export function lbClick(e) {
  const [x, y] = cpos(e),
    inB = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (inB(LBZ)) {
    lbShut();
    return;
  }
  const l = lbList();
  for (let i = 0; i < l.length; i++)
    if (inB(LBB(i))) {
      lbJoin(l[i].c);
      return;
    }
}
export function lbKey(e) {
  const l = lbList();
  if (e.code === 'Escape') lbShut();
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') LB.sel = Math.max(0, LB.sel - 1);
  else if (e.code === 'ArrowDown' || e.code === 'KeyS')
    LB.sel = Math.min(Math.max(0, l.length - 1), LB.sel + 1);
  else if (e.code === 'Enter' || e.code === 'Space') {
    if (l[LB.sel]) lbJoin(l[LB.sel].c);
  }
}
export function drawLb() {
  if (!LB.open) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,3,2,1)';
  ctx.fillRect(0, 0, W, S.H);
  txt('Připojit se ke hře', W / 2, 130, 56, '#ff9a2e', 0, 1);
  const l = lbList();
  if (LB.sel >= l.length) LB.sel = Math.max(0, l.length - 1);
  if (!l.length) {
    txt('Hledám otevřené hry' + '.'.repeat(1 + (Math.floor(S.animT / 20) % 3)), W / 2, 300, 30, '#ffd9a0');
    txt('Až někdo zvolí „Hostovat online“, objeví se tady.', W / 2, 345, 22, '#aaa');
  } else {
    txt('Vyber hru kamaráda:', W / 2, 185, 24, '#9cf');
    l.forEach((g, i) => {
      const b = LBB(i);
      fbtn(b, i === LB.sel);
      txt(g.n + '  –  ' + g.k + '/4 hráči', W / 2, b.y + b.h / 2 + 10, 26, i === LB.sel ? '#fff' : '#ffd9a0');
    });
  }
  ctx.fillStyle = 'rgba(40,24,14,.9)';
  [LBZ].forEach(b => {
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  });
  txt('Zpět (Esc)', LBZ.x + LBZ.w / 2, LBZ.y + 38, 24, '#ffd9a0');
  ctx.restore();
}
