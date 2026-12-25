/* Okno Úkoly a výzvy (Hra → Úkoly a výzvy): HTML vrstva nad plátnem jako Město. Záložky Dnes, Úspěchy, Statistiky,
   Síň slávy. Data dává server (ukoly_stav, vyzva_zebricek, sin_slavy); definice úkolů jsou v supabase/ukoly.sql. */
import { S } from '../zaklad/stav.js';
import { BUILD } from '../config.js';
import { rpc } from '../ucet/supabase.js';
import { levelPodle } from '../zaklad/registr-levelu.js';
import { hrajLevel } from '../zaklad/levely.js';
import { varuj } from '../zaklad/util.js';
import { ac } from '../zaklad/zvuk.js';
import { UK, cilTxt, cislo, hlaska, nactiTituly, nactiUkoly, odmena } from './vyzva.js';

const ZAL = [
    ['dnes', 'Dnes'],
    ['uspechy', 'Úspěchy'],
    ['staty', 'Statistiky'],
    ['sin', 'Síň slávy']
  ],
  DNY = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'],
  IK = {
    bez_ohne: '💨',
    horda: '👹',
    zbesili: '⚡',
    jeden_zivot: '❤️',
    tma: '🌑',
    tezky_dech: '⏳',
    drtive: '🔨'
  };
// O.klik volá i bot (testy/bot/bot.mjs, scénář vyzvy)
export const O = {
  koren: null,
  zal: 'dnes',
  chyba: '',
  zebr: null,
  sin: null,
  konec: 0,
  tik: 0,
  pad: 0,
  padB: {},
  spoustim: false
};
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export function ukolyOpen() {
  if (!O.koren) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'css/ukoly.css?v=' + BUILD;
    document.head.appendChild(l);
    O.koren = document.createElement('div');
    O.koren.id = 'ukoly';
    document.body.appendChild(O.koren);
    O.koren.addEventListener('click', klik);
  }
  S.ukolyOpen = true;
  if (!S.acct || UK.nick !== S.acct.nick) UK.stav = null; // stav jiného účtu neukazovat
  O.koren.hidden = false;
  O.zal = 'dnes';
  O.chyba = '';
  O.sin = null;
  O.spoustim = false;
  UK.pri = () => {
    O.konec = Date.now() + UK.stav.do_pulnoci * 1000;
    vykresli();
  };
  vykresli();
  obnov();
  clearInterval(O.tik);
  O.tik = setInterval(tik, 1000);
  clearInterval(O.pad);
  O.pad = setInterval(ovladac, 50);
  O.padB = { a: true, b: true }; // tlačítko, kterým se okno otevřelo, se nesmí hned počítat
}
export function ukolyClose() {
  S.ukolyOpen = false;
  UK.pri = null;
  clearInterval(O.tik);
  clearInterval(O.pad);
  if (O.koren) O.koren.hidden = true;
}
async function obnov() {
  const zebr = rpc('vyzva_zebricek', {}).catch(e => (varuj('ukoly/zebricek', e), null));
  const ok = await nactiUkoly();
  O.chyba = ok ? '' : 'Úkoly se nepodařilo načíst. Zkontroluj připojení a přihlášení.';
  O.zebr = await zebr;
  if (S.ukolyOpen) vykresli();
}
async function nactiSin() {
  try {
    O.sin = (await rpc('sin_slavy', {})) || [];
  } catch (e) {
    varuj('ukoly/sin', e);
    O.sin = [];
    O.chyba = 'Síň slávy se nepodařilo načíst.';
  }
  if (S.ukolyOpen) vykresli();
}
const zbyva = () => {
  const m = Math.max(0, Math.ceil((O.konec - Date.now()) / 60000));
  return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
};
function tik() {
  if (document.hidden || !UK.stav || !O.konec) return;
  if (Date.now() > O.konec + 1500) {
    O.konec = 0; // nový den: nové úkoly
    obnov();
    return;
  }
  const e = document.getElementById('uk-zbyva');
  if (e) e.textContent = zbyva();
}

/* ---- akce ---- */
function klik(e) {
  const t = e.target.closest('[data-a]');
  if (!t || t.disabled) return;
  ac();
  const [a, x] = t.dataset.a.split(':');
  if (a === 'zavri') ukolyClose();
  else if (a === 'zal') zalozka(x);
  else if (a === 'hrat') hratVyzvu();
  else if (a === 'znovu') {
    O.chyba = '';
    vykresli();
    obnov();
  } else if (a === 'titul') nastavTitul(x);
}
function zalozka(z) {
  O.zal = z;
  O.koren.scrollTop = 0;
  vykresli();
  if (z === 'sin' && !O.sin) nactiSin();
}
async function hratVyzvu() {
  const a = S.acct;
  if (O.spoustim || !a || !a.pin) return;
  O.spoustim = true;
  vykresli();
  let r = null;
  try {
    r = await rpc('vyzva_start', { p_nick: a.nick, p_pin: a.pin });
  } catch (e) {
    varuj('ukoly/start', e);
  }
  O.spoustim = false;
  if (!S.ukolyOpen) return; // mezitím zavřel okno
  if (!r || !r.ok) {
    O.chyba = 'Výzvu se nepodařilo spustit, zkus to znovu.';
    vykresli();
    return;
  }
  spustVyzvu(r.vyzva);
}
export function spustVyzvu(v) {
  ukolyClose();
  S.coop = false;
  S.vyzva = v;
  hlaska('Denní výzva: ' + v.n, v.d + ' Cíl: ' + cilTxt(v) + '.', { t: 7000, druh: 'vyzva' });
  hrajLevel(v.level);
}
async function nastavTitul(id) {
  const a = S.acct;
  try {
    const r = await rpc('nastav_titul', { p_nick: a.nick, p_pin: a.pin, p_id: id || '' });
    if (r && r.ok) {
      UK.stav.titul = r.titul;
      O.sin = null;
      nactiTituly(true);
    } else O.chyba = 'Titul se nepodařilo uložit.';
  } catch (e) {
    varuj('ukoly/titul', e);
    O.chyba = 'Titul se nepodařilo uložit.';
  }
  vykresli();
}

O.klik = klik;

/* ---- vykreslení ---- */
const pruh = (stav, cil) =>
  '<div class="uk-pruh"><i style="width:' +
  Math.min(100, (100 * stav) / Math.max(1, cil)).toFixed(1) +
  '%"></i></div>';
const ukol = u => {
  const ok = u.stav >= u.cil;
  return (
    '<li class="uk-ukol' +
    (ok ? ' ok' : '') +
    '"><div class="uk-r"><b>' +
    esc(u.n) +
    '</b><span class="uk-stav">' +
    (ok ? 'Splněno' : cislo(u.stav) + ' / ' + cislo(u.cil)) +
    '</span></div>' +
    pruh(u.stav, u.cil) +
    '<small>' +
    esc(odmena(u)) +
    '</small></li>'
  );
};
function dnes(d) {
  const v = d.vyzva,
    l = levelPodle(v.level) || { n: v.level },
    ok = v.stav >= v.cil,
    splneno = d.dny.filter(Boolean).length,
    propadl = d.dny.some((x, i) => !x && i < d.den_i);
  const nic = !O.zebr ? 'Načítám…' : O.zebr.length ? '' : 'Dnes ještě nikdo nehrál. Buď první.';
  return (
    '<section><h2>Týden bez vynechání</h2><div class="uk-dny">' +
    DNY.map(
      (n, i) =>
        '<div class="' +
        (d.dny[i] ? 'ok' : i < d.den_i ? 'ne' : '') +
        (i === d.den_i ? ' dnes' : '') +
        '"><span>' +
        n +
        '</span><b>' +
        (d.dny[i] ? '✓' : i < d.den_i ? '✕' : i === d.den_i ? 'dnes' : '·') +
        '</b></div>'
    ).join('') +
    '</div><p>' +
    (d.blessed
      ? 'Celý týden splněn, Blessed Enchant máš v Inventáři.'
      : propadl
        ? 'Tento týden už některý den chybí. V pondělí začíná nový pokus o Blessed Enchant.'
        : 'Splň každý den od pondělí do neděle aspoň jeden denní úkol nebo denní výzvu a dostaneš Blessed Enchant. Hotovo ' +
          splneno +
          ' ze 7.') +
    '</p></section>' +
    '<section class="uk-vyzva"' +
    (l.obrazek ? ' style="--obr:url(\'../' + l.obrazek + '\')"' : '') +
    '><h2>Denní výzva</h2><div class="uk-vn">' +
    (IK[v.pravidlo] || '') +
    ' ' +
    esc(v.n) +
    ' <em>' +
    esc(l.n) +
    '</em></div><p>' +
    esc(v.d) +
    ' Všichni hrají se stejně silným Balrogem, vylepšení ani předměty se nepočítají.</p><p><b>Cíl: ' +
    cilTxt(v) +
    '</b> · odměna ' +
    esc(odmena(v)) +
    '</p>' +
    pruh(v.stav, v.cil) +
    '<div class="uk-r"><span>' +
    (ok ? 'Splněno · ' : '') +
    (v.nej ? 'tvé nejlepší skóre ' + cislo(v.nej) : 'zatím jsi nehrál') +
    '</span><button class="uk-hlavni" data-a="hrat"' +
    (O.spoustim ? ' disabled' : '') +
    '>' +
    (O.spoustim ? 'Spouštím…' : ok || v.nej ? 'Hrát znovu' : 'Hrát') +
    '</button></div>' +
    '<h3>Dnešní pořadí</h3>' +
    (nic ? '<p>' + nic + '</p>' : tabulka(O.zebr, r => cislo(r.skore))) +
    '</section>' +
    '<section><h2>Denní úkoly <small>nové za <span id="uk-zbyva">' +
    zbyva() +
    '</span></small></h2><ul>' +
    d.denni.map(ukol).join('') +
    '</ul></section>' +
    '<section><h2>Týdenní úkoly <small>do neděle</small></h2><ul>' +
    d.tydenni.map(ukol).join('') +
    '</ul></section>' +
    '<p class="uk-pozn">Odměny se připisují samy hned po uložení kola.</p>'
  );
}
const jsemJa = n => S.acct && String(n).toLowerCase() === String(S.acct.nick).toLowerCase();
const tabulka = (radky, hodnota) =>
  '<ol class="uk-tab">' +
  radky
    .map(
      (r, i) =>
        '<li' +
        (jsemJa(r.nick) ? ' class="ja"' : '') +
        '><span>' +
        (i + 1) +
        '.</span><b>' +
        esc(r.nick) +
        (r.titul ? ' <em>' + esc(r.titul) + '</em>' : '') +
        '</b><span>' +
        hodnota(r) +
        '</span></li>'
    )
    .join('') +
  '</ol>';
function uspechy(d) {
  const ma = d.uspechy.filter(u => u.ma),
    body = ma.reduce((s, u) => s + u.b, 0),
    vse = d.uspechy.reduce((s, u) => s + u.b, 0),
    sk = [...new Set(d.uspechy.map(u => u.sk))];
  return (
    '<section><h2>Úspěchy ' +
    ma.length +
    ' z ' +
    d.uspechy.length +
    ' <small>' +
    body +
    ' z ' +
    vse +
    ' bodů</small></h2>' +
    pruh(body, vse) +
    '<p>Titul u jména v žebříčcích: <b>' +
    (d.titul ? esc(d.titul) : 'žádný') +
    '</b>' +
    (d.titul ? ' <button data-a="titul:">Zrušit titul</button>' : '') +
    '</p></section>' +
    sk
      .map(
        k =>
          '<section><h2>' +
          esc(k) +
          '</h2><ul class="uk-mriz">' +
          d.uspechy
            .filter(u => u.sk === k)
            .map(
              u =>
                '<li class="uk-ukol' +
                (u.ma ? ' ok' : '') +
                '"><div class="uk-r"><b>' +
                esc(u.n) +
                '</b><span class="uk-stav">' +
                u.b +
                ' b.</span></div><p>' +
                esc(u.d) +
                '</p>' +
                (u.ma
                  ? ''
                  : pruh(u.stav, u.cil) + '<small>' + cislo(u.stav) + ' / ' + cislo(u.cil) + ' · </small>') +
                '<small>' +
                esc(odmena(u)) +
                (u.t ? ' · titul ' + esc(u.t) : '') +
                '</small>' +
                (u.ma && u.t
                  ? d.titul === u.t
                    ? '<small class="uk-nosim">Titul nosíš</small>'
                    : '<button data-a="titul:' + u.id + '">Nosit titul ' + esc(u.t) + '</button>'
                  : '') +
                '</li>'
            )
            .join('') +
          '</ul></section>'
      )
      .join('')
  );
}
function staty(d) {
  const m = d.statistiky,
    r = (n, v) => '<div><dt>' + n + '</dt><dd>' + cislo(v) + '</dd></div>',
    s = (n, x) => '<section><h2>' + n + '</h2><dl>' + x + '</dl></section>';
  return (
    s(
      'Celkem',
      r('Úroveň', m.uroven) +
        r('Odehraná kola', m.her) +
        r('Zabití nepřátelé', m.zabito) +
        r('Zabití trollové', m.troll) +
        r('Zabití skuruti', m.skurut) +
        r('Nejdelší kombo', m.kombo) +
        r('Nejvyšší enchant', m.enchant)
    ) +
    s(
      'Vítězství',
      r('Gandalf (Moria)', m.vyhra_moria) +
        r('Durin (Khazad-dûm)', m.vyhra_khazad) +
        r('Drak (Erebor)', m.vyhra_erebor) +
        r('Lávový červ (Hlubiny)', m.vyhra_hlubiny)
    ) +
    s(
      'Nejlepší skóre',
      r('Moria', m.max_moria) +
        r('Khazad-dûm', m.max_khazad) +
        r('Erebor', m.max_erebor) +
        r('Hlubiny', m.max_hlubiny)
    ) +
    s(
      'Výzvy',
      r('Splněné denní úkoly', m.ukolu) +
        r('Splněné denní výzvy', m.vyzev) +
        r('Celé týdny', m.tydnu) +
        r('Body města', m.mesto)
    )
  );
}
const sin = () =>
  '<section><h2>Síň slávy <small>body za úspěchy</small></h2>' +
  (!O.sin
    ? '<p>Načítám…</p>'
    : O.sin.length
      ? tabulka(O.sin, r => r.body + ' b. <small>(' + r.pocet + ')</small>')
      : '<p>Zatím tu nikdo není.</p>') +
  '</section>';
function vykresli() {
  const k = O.koren,
    d = UK.stav,
    posun = k.scrollTop;
  let telo;
  if (O.zal === 'sin') telo = sin();
  else if (!d) telo = O.chyba ? '' : '<p class="uk-pozn">Načítám…</p>';
  else telo = O.zal === 'uspechy' ? uspechy(d) : O.zal === 'staty' ? staty(d) : dnes(d);
  k.innerHTML =
    '<header><h1>Úkoly a výzvy</h1><button data-a="zavri">Zavřít</button><nav>' +
    ZAL.map(
      ([id, n]) =>
        '<button data-a="zal:' +
        id +
        '"' +
        (id === O.zal ? ' class="je" aria-current="page"' : '') +
        '>' +
        n +
        '</button>'
    ).join('') +
    '</nav></header><main>' +
    (O.chyba
      ? '<p class="uk-chyba">' + esc(O.chyba) + ' <button data-a="znovu">Zkusit znovu</button></p>'
      : '') +
    telo +
    '</main>';
  k.scrollTop = posun;
}

/* ---- klávesnice a ovladač ---- */
const posunZal = s => {
  const i = ZAL.findIndex(z => z[0] === O.zal);
  zalozka(ZAL[(i + s + ZAL.length) % ZAL.length][0]);
};
addEventListener(
  'keydown',
  e => {
    if (!S.ukolyOpen) return;
    e.stopImmediatePropagation(); // klávesy nesmí ovládat menu pod oknem
    if (e.code === 'Escape' && !e.repeat) ukolyClose();
    else if (e.code === 'ArrowLeft') posunZal(-1);
    else if (e.code === 'ArrowRight') posunZal(1);
    else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      O.koren.scrollTop += e.code === 'ArrowUp' ? -90 : 90;
      e.preventDefault();
    }
  },
  true
);
// hlavní smyčka pod oknem stojí (nečte ovladač), proto vlastní čtení: A = hrát výzvu, B = zavřít, do stran záložky, svisle posun
function ovladac() {
  let gp = null;
  try {
    gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
  } catch (e) {
    varuj('ukoly/ovladac', e);
  }
  if (!gp) return;
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed),
    x = gp.axes[0] || 0,
    y = gp.axes[1] || 0,
    n = { a: b(0), b: b(1), l: b(14) || b(4) || x < -0.6, r: b(15) || b(5) || x > 0.6 },
    p = O.padB;
  O.padB = n;
  if (b(12) || y < -0.4) O.koren.scrollTop -= 24;
  if (b(13) || y > 0.4) O.koren.scrollTop += 24;
  if (n.b && !p.b) ukolyClose();
  else if (n.l && !p.l) posunZal(-1);
  else if (n.r && !p.r) posunZal(1);
  else if (n.a && !p.a && O.zal === 'dnes' && UK.stav) hratVyzvu();
}
