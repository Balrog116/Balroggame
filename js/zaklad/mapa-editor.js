/* Editor poloh míst na mapě světa a mapě Mlžných hor (jen účet TEST, klávesa G při otevřené mapě).
   Táhni místo myší (nebo vyber Tabem a posouvej šipkami), L změní stranu popisku, Enter uloží pro všechny hráče
   (RPC uloz_mista → tabulka mapa_mista). Polohy čte mapa světa i strategická mapa Středozem (js/zaklad/mista.js).
   K přepne režim Hranice (jen mapa světa): táhni bod hranice říše – stejné body sousedních říší se posunou s ním,
   takže mezi říšemi nevznikne mezera. Enter uloží i hranice (RPC uloz_kraje). */
import { S } from './stav.js';
import { txt } from './grafika.js';
import { cpos } from './menu.js';
import { W, ctx } from './platno.js';
import { KRAJE_UPR, MISTA, MISTA0, misto, obrys } from './mista.js';
import { KRAJE } from '../mesto/kraje.js';
import { MAPS, mapRozmer, mapXY, poloha } from './mapa-sveta.js';
import { rpc } from '../ucet/supabase.js';

export const MED = {
  on: false,
  napoveda: true, // H skryje/ukáže řádek s klávesami
  rezim: 'mista', // 'mista' | 'hranice'
  sel: 0,
  vrchol: null, // vybraný bod hranice: [[id říše, index bodu], ...] – všechny říše, které ho sdílejí
  tah: false,
  undo: [],
  neulozeno: false,
  hraniceZmeneny: false,
  msg: '',
  msgT: 0
};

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
  MED.undo.push(JSON.stringify({ m: MISTA, k: KRAJE_UPR }));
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
    if (r && r.ok && MED.hraniceZmeneny) {
      const r2 = await rpc('uloz_kraje', { p_nick: S.acct.nick, p_pin: S.acct.pin, p_kraje: KRAJE_UPR });
      if (!(r2 && r2.ok))
        return zprava('Hranice se nepodařilo uložit (' + ((r2 && r2.chyba) || 'chyba') + ')', 400);
      MED.hraniceZmeneny = false;
    }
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
  else if (c === 'KeyH') MED.napoveda = !MED.napoveda;
  else if (c === 'KeyK') {
    if (S.mapLvl !== 0) return zprava('Hranice říší jdou upravovat jen na mapě světa');
    MED.rezim = MED.rezim === 'mista' ? 'hranice' : 'mista';
    MED.vrchol = null;
    zprava(MED.rezim === 'hranice' ? 'Režim Hranice: táhni bod hranice říše' : 'Režim Místa', 200);
  } else if (MED.rezim === 'hranice') hraniceKlavesa(e);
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
    const z = JSON.parse(u);
    for (const k of Object.keys(MISTA)) delete MISTA[k];
    Object.assign(MISTA, z.m);
    for (const k of Object.keys(KRAJE_UPR)) delete KRAJE_UPR[k];
    Object.assign(KRAJE_UPR, z.k);
    MED.neulozeno = MED.hraniceZmeneny = true;
  } else if (c === 'Enter') uloz();
}
export function medPtr(e, co) {
  if (MED.rezim === 'hranice' && S.mapLvl === 0) return hranicePtr(e, co);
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
    if (bi < 0) return false; // nic nechyceno → mapa se posune tažením
    MED.sel = bi;
    MED.tah = true;
    zaloha();
    return true;
  } else if (co === 'move' && MED.tah) {
    const m = B[MED.sel];
    nastav(m.id, (x - R.x) / R.w, (y - R.y) / R.h);
  } else if (co === 'up') MED.tah = false;
}
export function medDraw() {
  if (MED.rezim === 'hranice' && S.mapLvl === 0) return hraniceDraw();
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
  panel(
    'EDITOR MÍST (TEST)',
    m.n +
      '  ·  x ' +
      Math.round(m.x * im[0]) +
      '  y ' +
      Math.round(m.y * im[1]) +
      '  ·  popisek: ' +
      (m.lp || 'r'),
    'Táhni myší · Tab = další · šipky (Shift ×10) · L = strana popisku · R = výchozí · Z = zpět · K = hranice říší · Enter = uložit · G/Esc = konec'
  );
  if (MED.msgT > 0) {
    MED.msgT--;
    ctx.font = 'bold 24px Georgia,serif';
    const tw = ctx.measureText(MED.msg).width;
    ctx.fillStyle = 'rgba(30,16,6,.92)';
    ctx.fillRect(W / 2 - tw / 2 - 20, S.H - 130, tw + 40, 46);
    txt(MED.msg, W / 2, S.H - 98, 24, '#ffd9a0', 'center', 1);
  }
}

/* ---------- režim Hranice: body obrysů říší (pixely mapy 1920 × 1080) ---------- */
const IDS = () => Object.keys(KRAJE);
const naPlatno = ([x, y]) => {
  const R = mapRozmer();
  return [R.x + (x / 1920) * R.w, R.y + (y / 1080) * R.h];
};
// všechny body se stejnými souřadnicemi (sdílené hranice sousedních říší)
function skupina(bod) {
  const g = [];
  for (const id of IDS())
    obrys(id).forEach((b, i) => {
      if (b[0] === bod[0] && b[1] === bod[1]) g.push([id, i]);
    });
  return g;
}
function zapsatObrys(id) {
  if (!KRAJE_UPR[id]) KRAJE_UPR[id] = obrys(id).map(b => b.slice());
  return KRAJE_UPR[id];
}
function posunVrchol(x, y) {
  if (!MED.vrchol) return;
  x = Math.max(0, Math.min(1920, Math.round(x)));
  y = Math.max(0, Math.min(1080, Math.round(y)));
  for (const [id, i] of MED.vrchol) zapsatObrys(id)[i] = [x, y];
  MED.neulozeno = MED.hraniceZmeneny = true;
}
function hranicePtr(e, co) {
  const [x, y] = cpos(e),
    R = mapRozmer();
  if (co === 'down') {
    let best = null,
      bd = 16;
    for (const id of IDS())
      obrys(id).forEach(b => {
        const [px, py] = naPlatno(b),
          d = Math.hypot(x - px, y - py);
        if (d < bd) {
          bd = d;
          best = b;
        }
      });
    if (!best) return false;
    MED.vrchol = skupina(best);
    MED.tah = true;
    zaloha();
    return true;
  } else if (co === 'move' && MED.tah) posunVrchol(((x - R.x) / R.w) * 1920, ((y - R.y) / R.h) * 1080);
  else if (co === 'up') MED.tah = false;
}
function hraniceKlavesa(e) {
  const c = e.code;
  if (c === 'Enter') return uloz();
  if (c === 'KeyZ' || c === 'KeyU') {
    const u = MED.undo.pop();
    if (!u) return zprava('Není co vracet');
    const z = JSON.parse(u);
    for (const k of Object.keys(MISTA)) delete MISTA[k];
    Object.assign(MISTA, z.m);
    for (const k of Object.keys(KRAJE_UPR)) delete KRAJE_UPR[k];
    Object.assign(KRAJE_UPR, z.k);
    MED.vrchol = null;
    MED.neulozeno = MED.hraniceZmeneny = true;
    return;
  }
  if (c === 'KeyR') {
    // všechny hranice zpět na výchozí
    zaloha();
    for (const k of Object.keys(KRAJE_UPR)) delete KRAJE_UPR[k];
    MED.vrchol = null;
    MED.neulozeno = MED.hraniceZmeneny = true;
    return zprava('Všechny hranice vráceny na výchozí – Enter uloží');
  }
  if (/^Arrow/.test(c) && MED.vrchol) {
    if (!e.repeat) zaloha();
    const k = e.shiftKey ? 10 : 1,
      [id, i] = MED.vrchol[0],
      b = obrys(id)[i];
    posunVrchol(
      b[0] + (c === 'ArrowLeft' ? -k : c === 'ArrowRight' ? k : 0),
      b[1] + (c === 'ArrowUp' ? -k : c === 'ArrowDown' ? k : 0)
    );
  }
}
function hraniceDraw() {
  const barvy = [
    '#ff5a3a',
    '#3aff7a',
    '#3ab4ff',
    '#ffd23a',
    '#ff3aff',
    '#3affff',
    '#ff9a2e',
    '#b07aff',
    '#ffffff'
  ];
  IDS().forEach((id, n) => {
    const B = obrys(id).map(naPlatno);
    if (!B.length) return;
    ctx.strokeStyle = barvy[n % barvy.length];
    ctx.lineWidth = 2;
    ctx.beginPath();
    B.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    const st = KRAJE[id].stit;
    if (st) txt(id, ...naPlatno(st), 16, barvy[n % barvy.length], 'center', 1);
  });
  const vyb = MED.vrchol && MED.vrchol[0] && obrys(MED.vrchol[0][0])[MED.vrchol[0][1]];
  for (const id of IDS())
    for (const b of obrys(id)) {
      const [x, y] = naPlatno(b),
        sel = vyb && b[0] === vyb[0] && b[1] === vyb[1];
      ctx.fillStyle = sel ? '#ff2a1a' : '#fff';
      ctx.fillRect(x - (sel ? 6 : 4), y - (sel ? 6 : 4), sel ? 12 : 8, sel ? 12 : 8);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - (sel ? 6 : 4), y - (sel ? 6 : 4), sel ? 12 : 8, sel ? 12 : 8);
    }
  panel(
    'EDITOR HRANIC ŘÍŠÍ (TEST)',
    vyb
      ? 'Bod x ' + vyb[0] + '  y ' + vyb[1] + '  ·  sdílí: ' + MED.vrchol.map(v => v[0]).join(', ')
      : 'Klikni na bílý bod hranice',
    'Táhni bod myší · šipky = posun (Shift ×10) · Z = zpět · R = všechny hranice výchozí · K = zpět na místa · Enter = uložit · G/Esc = konec'
  );
  if (MED.msgT > 0) {
    MED.msgT--;
    ctx.font = 'bold 24px Georgia,serif';
    const tw = ctx.measureText(MED.msg).width;
    ctx.fillStyle = 'rgba(30,16,6,.92)';
    ctx.fillRect(W / 2 - tw / 2 - 20, S.H - 130, tw + 40, 46);
    txt(MED.msg, W / 2, S.H - 98, 24, '#ffd9a0', 'center', 1);
  }
}

/* Panel editoru: malý průhledný pruh dole vlevo (mapa nahoře zůstane volná); H skryje řádek s klávesami. */
function panel(nadpis, info, napoveda) {
  ctx.save();
  const radky = [
    [nadpis + (MED.neulozeno ? '  ·  neuloženo' : ''), 16, MED.neulozeno ? '#ffb13a' : '#7fffa0', 1],
    [info, 15, '#fff', 0]
  ];
  if (MED.napoveda) radky.push([napoveda + '  ·  H = skrýt nápovědu', 13, '#e6c999', 0]);
  else radky.push(['H = nápověda', 13, '#e6c999', 0]);
  let w = 0;
  for (const [t, sz, , b] of radky) {
    ctx.font = (b ? 'bold ' : '') + sz + 'px Georgia,serif';
    w = Math.max(w, ctx.measureText(t).width);
  }
  const h = radky.length * 20 + 10,
    y0 = S.H - h - 8;
  ctx.fillStyle = 'rgba(10,6,3,.62)';
  ctx.fillRect(8, y0, Math.min(W - 16, w + 20), h);
  radky.forEach(([t, sz, c, b], i) => txt(t, 18, y0 + 20 + i * 20, sz, c, 'left', b));
  ctx.restore();
}
