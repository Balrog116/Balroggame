/* Multiplayer online: spojení, zprávy, lobby, odpojení. */
import { S } from '../zaklad/stav.js';
import { exAs, exChkOut } from '../khazad/hraci.js';
import { exOpen } from '../khazad/khazad.js';
import { exApply } from '../khazad/sit.js';
import { EX } from '../khazad/svet.js';
import { reviveKey } from '../moria/coop.js';
import { saveBest, startGame } from '../moria/hra.js';
import { doDash, doShrink, doWhip } from '../moria/schopnosti.js';
import { netApply } from './moria-sit.js';
import { lbHostStart, lbStopHost } from './seznam-her.js';
import { SB_KEY, SB_URL } from '../ucet/supabase.js';
import { cleanNick, saveAcct } from '../ucet/ucet.js';
import { submitScore } from '../ucet/zebricek.js';
import { PL, asP, assignCols, eachAll } from '../zaklad/hraci.js';
import { goTitle } from '../zaklad/menu.js';
import { fitFS } from '../zaklad/obrazovka.js';
import { W } from '../zaklad/platno.js';
import { clamp, varuj } from '../zaklad/util.js';

export const NET = {
  on: false,
  host: false,
  ws: null,
  code: '',
  topic: '',
  ref: 0,
  stage: '',
  ready: false,
  joined: false,
  started: false,
  id: '',
  peer: '',
  ev: [],
  rin: [0, 1, 2, 3].map(() => ({ dx: 0, dy: 0, f: 0 })),
  peers: [],
  me: 0,
  names: ['', '', '', ''],
  lastRx: 0,
  lastIn: 0,
  snapAt: 0,
  inAt: 0,
  hb: 0,
  helloAt: 0,
  tries: 0,
  myAcct: null,
  guestLost: false,
  ended: false,
  note: null,
  escT: 0,
  sx: 0,
  sy: 0,
  sf: 0
};
NET.rk = [{}, {}, {}, {}];
const NETC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ---- online (Supabase Realtime broadcast) ----
export const SLOTN = ['zlatý', 'modrý', 'zelený', 'červený'];
function rinReset() {
  NET.rin = [0, 1, 2, 3].map(() => ({ dx: 0, dy: 0, f: 0 }));
}
export function netSend(o) {
  const w = NET.ws;
  if (!w || w.readyState !== 1) return;
  try {
    w.send(
      JSON.stringify({
        topic: NET.topic,
        event: 'broadcast',
        payload: { type: 'broadcast', event: 'm', payload: o },
        ref: String(++NET.ref)
      })
    );
  } catch (e) {
    varuj('sit/sit', e);
  }
}
export function netKey(k, d) {
  if (S.state !== 'play' || !NET.joined) return;
  netSend({ t: 'k', id: NET.id, k, d: d ? [+(+d[0]).toFixed(2), +(+d[1]).toFixed(2)] : 0 });
}
function netOpen(code) {
  fitFS();
  NET.code = code;
  NET.topic = 'realtime:balrog-' + code;
  let ws;
  try {
    ws = new WebSocket(
      SB_URL.replace('https', 'wss') + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0'
    );
  } catch (e) {
    netFail('Připojení se nepodařilo.');
    return;
  }
  NET.ws = ws;
  const jr = String(++NET.ref);
  ws.onopen = () => {
    try {
      ws.send(
        JSON.stringify({
          topic: NET.topic,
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
          ref: jr,
          join_ref: jr
        })
      );
    } catch (e) {
      varuj('sit/sit', e);
    }
  };
  ws.onmessage = ev => {
    if (ws !== NET.ws) return;
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch (e) {
      return;
    }
    if (m.topic !== NET.topic) return;
    if (m.event === 'phx_reply' && m.ref === jr) {
      if (m.payload && m.payload.status === 'ok') {
        NET.ready = true;
        NET.lastRx = performance.now();
        NET.hb = performance.now();
        NET.helloAt = 0;
      } else netFail('Server odmítl připojení.');
    } else if (m.event === 'broadcast') {
      const p = m.payload;
      if (p && p.event === 'm' && p.payload && typeof p.payload === 'object') netMsg(p.payload);
    } else if (m.event === 'phx_error' || m.event === 'phx_close') {
      if (NET.on) netLost('Spojení se serverem se přerušilo.');
    }
  };
  ws.onerror = () => {
    if (ws === NET.ws && NET.on && !NET.ready) netFail('Nepodařilo se spojit se serverem.');
  };
  ws.onclose = () => {
    if (ws === NET.ws && NET.on) {
      if (!NET.ready) netFail('Nepodařilo se spojit se serverem.');
      else netLost('Spojení se serverem se přerušilo.');
    }
  };
}
export function netHost() {
  netLeave();
  NET.on = true;
  NET.host = true;
  NET.me = 0;
  NET.peers = [];
  NET.id = Math.random().toString(36).slice(2, 8);
  let c = '';
  for (let i = 0; i < 5; i++) c += NETC[Math.floor(Math.random() * NETC.length)];
  NET.stage = 'wait';
  NET.lastRx = performance.now();
  rinReset();
  netOpen(c);
  lbHostStart();
}
export function netJoin(c) {
  netLeave();
  NET.on = true;
  NET.host = false;
  NET.me = -1;
  NET.id = Math.random().toString(36).slice(2, 8);
  NET.stage = 'join';
  NET.tries = 0;
  NET.lastRx = performance.now();
  NET.names = ['', '', '', ''];
  netOpen(c);
}
export function sendHello() {
  const a = NET.myAcct || S.acct || {};
  netSend({
    t: 'hello',
    id: NET.id,
    cl: S.mSkin,
    nick: a.nick || 'Hráč',
    up: a.vylepseni || {},
    dok: !!a.dokoncil
  });
}
const peerOf = id => NET.peers.find(p => p.id === id);
export function lobbyNames() {
  const n = [(S.acct && S.acct.nick) || 'Hráč 1', '', '', ''];
  NET.peers.forEach(p => {
    n[p.slot] = p.nick;
  });
  return n;
}
export function hostCols() {
  return assignCols([
    S.mSkin,
    ...[1, 2, 3].map(i => {
      const p = NET.peers.find(q => q.slot === i);
      return p ? p.pref : undefined;
    })
  ]);
}
export function sendLobby() {
  NET.names = lobbyNames();
  S.COL = hostCols();
  netSend({ t: 'lobby', names: NET.names, cols: S.COL, map: NET.map || 'm' });
}
export function hostStart() {
  if (!NET.on || !NET.host || NET.stage !== 'wait' || !NET.peers.length) return;
  NET.stage = '';
  NET.started = true;
  NET.W = W;
  S.NP = 1 + Math.max(...NET.peers.map(p => p.slot));
  S.coop = true;
  if (NET.map === 'k') {
    S.state = 'title';
    S.launched = true;
    S.mapOpen = false;
    exOpen();
  } else startGame(true);
}
export function netAfterInit() {
  for (let i = 1; i < S.NP; i++) {
    const p = NET.peers.find(q => q.slot === i);
    if (!p || p.lost)
      asP(i, () => {
        S.out = true;
        S.lives = 0;
        S.gone = true;
        S.deadT = 0;
        S.subd = true;
      });
  }
  S.COL = hostCols();
  NET.ev.push(['go', S.NP, lobbyNames(), S.COL, W]);
}
export function netFail(msg) {
  NET.note = { s: msg, t: 320 };
  netLeave();
}
export function netLost(msg) {
  const inGame = NET.stage === '' && NET.joined;
  NET.note = { s: msg, t: 320 };
  netLeave();
  if (inGame || S.state !== 'title') goTitle();
}
export function leaveOnline() {
  try {
    eachAll(() => {
      if (!S.subd && S.score > 0) {
        saveBest();
        S.subd = true;
        submitScore(false);
      }
    });
  } catch (e) {
    varuj('sit/sit', e);
  }
  goTitle();
}
export function netLeave() {
  const was = NET.on;
  if (was && NET.host) lbStopHost();
  if (was && NET.joined) netSend({ t: 'bye', id: NET.id, h: NET.host ? 1 : 0 });
  try {
    if (NET.ws) {
      const w = NET.ws;
      NET.ws = null;
      w.onclose = w.onerror = w.onmessage = null;
      w.close();
    }
  } catch (e) {
    varuj('sit/sit', e);
  }
  if (was) {
    if (!NET.host && NET.myAcct) {
      S.acct = NET.myAcct;
      saveAcct();
    }
    for (let i = 1; i < 4; i++) PL[i].acct = null;
    S.coop = false;
    S.NP = 2;
  }
  NET.on = false;
  NET.W = 0;
  NET.host = false;
  NET.stage = '';
  NET.ready = false;
  try {
    fitFS();
  } catch (e) {
    varuj('sit/sit', e);
  }
  NET.joined = false;
  NET.started = false;
  NET.peer = '';
  NET.peers = [];
  NET.me = 0;
  NET.ev = [];
  rinReset();
  NET.myAcct = null;
  NET.ended = false;
}
function netMsg(m) {
  if (NET.host) {
    if (m.t === 'hello') {
      let p = peerOf(m.id);
      if (!p) {
        if (NET.started || NET.stage !== 'wait') {
          netSend({ t: 'deny', to: m.id, why: 'Hra už běží.' });
          return;
        }
        if (NET.peers.length >= 3) {
          netSend({ t: 'deny', to: m.id, why: 'Hra je plná (4 hráči).' });
          return;
        }
        let slot = 1;
        while (NET.peers.some(q => q.slot === slot)) slot++;
        p = {
          id: m.id,
          slot,
          nick: cleanNick(m.nick) || 'Hráč ' + (slot + 1),
          lastRx: performance.now(),
          lastIn: performance.now(),
          lost: false,
          pref: Number.isInteger(m.cl) && m.cl >= 0 && m.cl < 4 ? m.cl : null
        };
        NET.peers.push(p);
        NET.joined = true;
        PL[slot].acct = {
          nick: p.nick,
          pin: '',
          tokeny: 0,
          vylepseni: m.up && typeof m.up === 'object' ? m.up : {},
          dokoncil: !!m.dok,
          remote: true
        };
        S.coop = true;
      }
      netSend({ t: 'welcome', to: m.id, slot: p.slot, nick: (S.acct && S.acct.nick) || 'Hráč 1' });
      sendLobby();
      return;
    }
    const p = peerOf(m.id);
    if (!p) return;
    p.lastRx = performance.now();
    if (m.t === 'i') {
      p.lastIn = p.lastRx;
      NET.rin[p.slot] = { dx: clamp(+m.dx || 0, -1, 1), dy: clamp(+m.dy || 0, -1, 1), f: m.f ? 1 : 0 };
    } else if (m.t === 'k' && !p.lost && NET.started) {
      const sl = p.slot;
      if (m.k === 'd') {
        let d = null;
        if (Array.isArray(m.d)) {
          const x = +m.d[0] || 0,
            y = +m.d[1] || 0,
            l = Math.hypot(x, y);
          if (l > 0.01) d = [x / l, y / l];
        }
        asP(sl, () => doDash(d));
      } else if (m.k === 'q') asP(sl, () => doShrink());
      else if (m.k === 'e') {
        if (!reviveKey(sl, 'w')) asP(sl, () => doWhip());
      } else if (m.k === 'f') reviveKey(sl, 'f');
    } else if (m.t === 'xk' && !p.lost && NET.started) {
      if (m.k === 'd' || m.k === 'e' || m.k === 'q' || m.k === 't') NET.rk[p.slot][m.k] = 1;
      else if (m.k === 'p' && m.d) NET.rk[p.slot].p = (m.d[0] | 0) + 1;
    } else if (m.t === 'bye') {
      if (NET.stage === 'wait') {
        NET.peers = NET.peers.filter(q => q !== p);
        PL[p.slot].acct = null;
        NET.joined = NET.peers.length > 0;
        sendLobby();
      } else netGuestGone(p, p.nick + ' odešel ze hry.');
    }
  } else {
    if (m.t === 'welcome' && m.to === NET.id && !NET.joined) {
      NET.lastRx = performance.now();
      NET.joined = true;
      NET.me = m.slot | 0;
      NET.peer = m.nick;
      NET.myAcct = S.acct;
      PL[NET.me].acct = NET.myAcct;
      S.acct = {
        nick: cleanNick(m.nick) || 'Hráč 1',
        pin: '',
        tokeny: 0,
        vylepseni: {},
        offline: true,
        remote: true
      };
      S.coop = true;
    } else if (m.t === 'lobby' && NET.joined) {
      NET.lastRx = performance.now();
      if (Array.isArray(m.names)) NET.names = m.names;
      if (Array.isArray(m.cols)) S.COL = m.cols;
      if (m.map) NET.map = m.map;
    } else if (m.t === 'deny' && m.to === NET.id && !NET.joined)
      netFail(m.why || 'Připojení bylo odmítnuto.');
    else if (m.t === 's' && NET.joined) {
      NET.lastRx = performance.now();
      netApply(m);
    } else if (m.t === 'x' && NET.joined) {
      NET.lastRx = performance.now();
      exApply(m);
    } else if (m.t === 'bye' && m.h && NET.joined) netLost('Hostitel ukončil hru.');
  }
}
export function netGuestGone(p, msg) {
  if (p.lost) return;
  p.lost = true;
  if (EX.on) {
    exAs(p.slot, () => {
      if (!EX.out) {
        EX.out = true;
        exChkOut();
      }
    });
    EX.msg = { s: msg, t: 150 };
  }
  NET.rin[p.slot] = { dx: 0, dy: 0, f: 0 };
  asP(p.slot, () => {
    if (!S.out) {
      S.out = true;
      S.lives = 0;
    }
    S.gone = true;
    S.deadT = 0;
    S.subd = true;
    S.flame = null;
  });
  S.pops.push({ x: W / 2, y: 130, t: 170, s: msg, c: '#6cf', z: 30 });
}
