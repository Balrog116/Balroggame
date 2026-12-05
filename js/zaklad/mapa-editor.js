/* Editor poloh míst na mapě světa a mapě Mlžných hor (jen účet TEST, klávesa G při otevřené mapě).
   Táhni místo myší (nebo vyber Tabem a posouvej šipkami), L změní stranu popisku, Enter uloží pro všechny hráče
   (RPC uloz_mista → tabulka mapa_mista). Polohy čte mapa světa i strategická mapa Středozem (js/zaklad/mista.js). */
import { S } from './stav.js';
import { txt } from './grafika.js';
import { cpos } from './menu.js';
import { W, ctx } from './platno.js';
import { MISTA, MISTA0, misto } from './mista.js';
import { MAPS, mapRozmer, mapXY, poloha } from './mapa-sveta.js';
import { rpc } from '../ucet/supabase.js';

export const MED = { on: false, sel: 0, tah: false, undo: [], neulozeno: false, msg: '', msgT: 0 };

// místa jen pro strategickou mapu (na mapě světa se jinak nekreslí)
const NAVIC = [poloha('khazad', { n: 'Khazad-dûm (mapa Středozem ve městě)' })];
const body = () => (S.mapLvl === 0 ? [...MAPS[0].locs, ...NAVIC] : MAPS[S.mapLvl].locs);
const zprava = (t, n = 240) => {
  MED.msg = t;
  MED.msgT = n;
};

export const mapaTest = () => !!(S.acct && S.acct.pin && String(S.acct.nick || '').toLowerCase() === 'test');
export function medOpen() {
  MED.on = true;
  MED.sel = 0;
  MED.tah = false;
  zprava('Editor míst: táhni místo myší · Enter = uložit pro všechny', 300);
}
export function medClose() {
  MED.on = false;
  MED.tah = false;
  if (MED.neulozeno) zprava('Změny nejsou uložené – platí jen do obnovení stránky', 300);
}
function zaloha() {
  MED.undo.push(JSON.stringify(MISTA));
  if (MED.undo.length > 40) MED.undo.shift();
}
function nastav(id, x, y, lp) {
  MISTA[id] = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y)), lp || misto(id)[2]];
  if (!MISTA[id][2]) MISTA[id].length = 2;
  MED.neulozeno = true;
}
async function uloz() {
  zprava('Ukládám…', 600);
  try {
    const mista = {};
    for (const [k, v] of Object.entries(MISTA))
      mista[k] = v.map(n => (typeof n === 'number' ? Math.round(n * 10000) / 10000 : n));
    const r = await rpc('uloz_mista', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_mista: mista });
    if (r && r.ok) {
      MED.neulozeno = false;
      zprava('Uloženo – platí pro všechny hráče');
    } else zprava('Uložení se nepovedlo (' + ((r && r.chyba) || 'chyba') + ')', 400);
  } catch (e) {
    zprava('Uložení se nepovedlo (síť nebo databáze)', 400);
  }
}
export function medKey(e) {
  if (e.repeat && !/^Arrow/.test(e.code)) return;
  const B = body(),
    m = B[MED.sel] || B[0],
    c = e.code,
    krok = e.shiftKey ? 10 : 1,
    R = mapRozmer();
  if (c === 'Escape' || c === 'KeyG') medClose();
  else if (c === 'Tab') MED.sel = (MED.sel + (e.shiftKey ? B.length - 1 : 1)) % B.length;
  else if (/^Arrow/.test(c)) {
    if (!e.repeat) zaloha();
    const dx = c === 'ArrowLeft' ? -krok : c === 'ArrowRight' ? krok : 0,
      dy = c === 'ArrowUp' ? -krok : c === 'ArrowDown' ? krok : 0;
    nastav(m.id, m.x + dx / R.w, m.y + dy / R.h);
  } else if (c === 'KeyL') {
    zaloha();
    const st = ['r', 'l', 'u', 'd'],
      i = st.indexOf(m.lp || 'r');
    nastav(m.id, m.x, m.y, st[(i + 1) % 4]);
    if (MISTA[m.id][2] === 'r') MISTA[m.id].length = 2;
  } else if (c === 'KeyR') {
    zaloha();
    delete MISTA[m.id];
    MED.neulozeno = true;
    zprava('Výchozí poloha: ' + m.n);
  } else if (c === 'KeyZ' || c === 'KeyU') {
    const u = MED.undo.pop();
    if (!u) return zprava('Není co vracet');
    for (const k of Object.keys(MISTA)) delete MISTA[k];
    Object.assign(MISTA, JSON.parse(u));
    MED.neulozeno = true;
  } else if (c === 'Enter') uloz();
}
export function medPtr(e, co) {
  const [x, y] = cpos(e),
    R = mapRozmer(),
    B = body();
  if (co === 'down') {
    let bi = -1,
      bd = 40;
    B.forEach((m, i) => {
      const [mx, my] = mapXY(m),
        d = Math.hypot(x - mx, y - my);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0) return;
    MED.sel = bi;
    MED.tah = true;
    zaloha();
  } else if (co === 'move' && MED.tah) {
    const m = B[MED.sel];
    nastav(m.id, (x - R.x) / R.w, y / R.h);
  } else if (co === 'up') MED.tah = false;
}
export function medDraw() {
  const B = body(),
    im = MAPS[S.mapLvl].im === 'mapa' ? [1920, 1080] : [1365, 768];
  B.forEach((m, i) => {
    const [x, y] = mapXY(m),
      sel = i === MED.sel,
      zmeneno = MISTA[m.id] && JSON.stringify(MISTA[m.id]) !== JSON.stringify(MISTA0[m.id]);
    ctx.strokeStyle = sel ? '#ff2a1a' : zmeneno ? '#3aff7a' : '#00e5ff';
    ctx.lineWidth = sel ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, y + 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, sel ? 14 : 9, 0, 6.2832);
    ctx.stroke();
    if (m.id === 'khazad') txt('Khazad-dûm (Středozem)', x, y + 34, 18, '#00e5ff', 'center', 1);
  });
  // horní panel
  const m = B[MED.sel] || B[0];
  ctx.fillStyle = 'rgba(10,6,3,.88)';
  ctx.fillRect(0, 0, W, 92);
  txt(
    'EDITOR MÍST (TEST)' + (MED.neulozeno ? '  ·  neuloženo' : ''),
    16,
    30,
    22,
    MED.neulozeno ? '#ffb13a' : '#7fffa0',
    'left',
    1
  );
  txt(
    m.n +
      '  ·  x ' +
      Math.round(m.x * im[0]) +
      '  y ' +
      Math.round(m.y * im[1]) +
      '  ·  popisek: ' +
      (m.lp || 'r'),
    16,
    58,
    20,
    '#fff',
    'left'
  );
  txt(
    'Táhni myší · Tab = další · šipky = posun (Shift ×10) · L = strana popisku · R = výchozí · Z = zpět · Enter = uložit · G/Esc = konec',
    16,
    84,
    16,
    '#c9a979',
    'left'
  );
  if (MED.msgT > 0) {
    MED.msgT--;
    ctx.font = 'bold 24px Georgia,serif';
    const tw = ctx.measureText(MED.msg).width;
    ctx.fillStyle = 'rgba(30,16,6,.92)';
    ctx.fillRect(W / 2 - tw / 2 - 20, S.H - 80, tw + 40, 46);
    txt(MED.msg, W / 2, S.H - 48, 24, '#ffd9a0', 'center', 1);
  }
}
