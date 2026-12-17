/* Angmar: editor chodníků, ohnišť a vln (jen účet TEST, klávesnice + myš). Zapíná se klávesou O přímo ve hře.
   Hra se při editaci zastaví (nepřátelé stojí), Balrog ale dál chodí a skáče – chodníky jdou hned vyzkoušet.
   Uložení platí pro všechny hráče (server, tabulka level_mapy); výchozí data jsou v AKTY v angmar.js.
   Engine volá háčky ANGMAR.editor: on(), klavesa(e), mys(typ, x, y, h), kresliSvet(o), kresliHud(ctx, w, h). */
import { S } from '../zaklad/stav.js';
import { ulozMapu } from '../erebor/level-mapy.js';
import { angAkty, angAktIndex, angData, angMapa, angNaProcenta, angNaPx, angVychozi } from './mapa-akty.js';
import { angSkokNaAkt } from './angmar.js';

const TYPY = ['skřet', 'troll', 'vlk', 'přízrak']; // pořadí čísel ve vlně [skřet, troll, vlk, přízrak]
const REZIMY = { Digit1: 'pl', Digit2: 'braz', Digit3: 'vlny' };
const NAZVY = { pl: 'chodníky', braz: 'ohniště', vlny: 'vlny' };
const ED = {
  on: false,
  rezim: 'pl',
  vyber: -1, // vybraný chodník / ohniště
  vlna: 0, // vybraná vlna
  typ: 0, // vybraný typ nepřítele ve vlně
  tah: null,
  undo: [],
  neulozeno: false,
  zprava: '',
  zpravaT: 0,
  h: 1,
  skryt: false // panel s nápovědou skrytý (H)
};
const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
const akt = () => angAkty()[angAktIndex()];
const zprava = (s, t = 3) => {
  ED.zprava = s;
  ED.zpravaT = t;
};
const r1 = v => Math.round(v * 2) / 2; // procenta po půl procentu
function snimek(stav = JSON.stringify(angData())) {
  ED.undo.push(stav);
  if (ED.undo.length > 60) ED.undo.shift();
  ED.neulozeno = true;
}
// chodník jako dva body [[x0, y0], [x1, y1]] (procenta) a zpět ([x0, x1, y] rovně, [x0, x1, y0, y1] šikmo)
const body = s => [
  [s[0], s[2]],
  [s[1], s.length > 3 ? s[3] : s[2]]
];
function zBodu(a, b) {
  if (a[0] > b[0]) [a, b] = [b, a];
  const x0 = r1(a[0]),
    x1 = r1(b[0]),
    y0 = r1(a[1]),
    y1 = r1(b[1]);
  return Math.abs(y0 - y1) < 0.6 ? [x0, x1, r1((y0 + y1) / 2)] : [x0, x1, y0, y1];
}
// vzdálenost bodu od úsečky (px)
function odUsecky(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy || 1,
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const vPx = (p, h) => angNaPx(p[0], p[1], h);

function prepni() {
  if (!ED.on && !jeTest()) return false;
  ED.on = !ED.on;
  ED.tah = null;
  zprava(ED.on ? 'Editor zapnut – hra stojí' : ED.neulozeno ? 'Editor vypnut – změny NEJSOU uložené (U)' : 'Editor vypnut');
  return true;
}
async function uloz() {
  zprava('Ukládám…', 9);
  const r = await ulozMapu('angmar', angData());
  if (r.ok) {
    ED.neulozeno = false;
    zprava('Uloženo – platí pro všechny hráče');
  } else zprava('Uložení se nepovedlo (' + r.chyba + ')', 5);
}

export const ANG_EDITOR = {
  on: () => ED.on,
  // vrací true, když klávesu spotřeboval editor (jinak jde do hry: chůze, skok…)
  klavesa(e) {
    const c = e.code;
    if (c === 'KeyO') return prepni();
    if (!ED.on) return false;
    if (c === 'Escape') return prepni();
    if (REZIMY[c]) {
      ED.rezim = REZIMY[c];
      ED.vyber = -1;
      return true;
    }
    if (c === 'PageUp' || c === 'PageDown' || c === 'Tab' || c === 'BracketLeft' || c === 'BracketRight') {
      const zpet = c === 'PageUp' || c === 'BracketLeft' || (c === 'Tab' && e.shiftKey);
      e.preventDefault();
      angSkokNaAkt(angAktIndex() + (zpet ? -1 : 1));
      ED.vyber = -1;
      ED.vlna = 0;
      return true;
    }
    if (c === 'KeyZ') {
      const u = ED.undo.pop();
      if (u) angMapa(JSON.parse(u));
      ED.vyber = -1;
      zprava(u ? 'Vráceno o krok zpět' : 'Není co vracet');
      return true;
    }
    if (c === 'KeyH') {
      ED.skryt = !ED.skryt;
      return true;
    }
    if (c === 'KeyU') {
      uloz();
      return true;
    }
    if (c === 'KeyR') {
      snimek();
      angVychozi();
      ED.vyber = -1;
      zprava('Výchozí data z kódu (všechna jednání) – trvale až po U');
      return true;
    }
    const a = akt();
    if (c === 'Delete' || c === 'Backspace') {
      if (ED.rezim === 'vlny') {
        if (a.vlny.length > 1) {
          snimek();
          a.vlny.splice(ED.vlna, 1);
          ED.vlna = Math.min(ED.vlna, a.vlny.length - 1);
        } else zprava('Jednání musí mít aspoň jednu vlnu');
      } else {
        const sez = ED.rezim === 'pl' ? a.pl : a.braz;
        if (ED.vyber >= 0 && ED.vyber < sez.length) {
          if (ED.rezim === 'pl' && sez.length < 2) zprava('Aspoň jeden chodník musí zůstat');
          else {
            snimek();
            sez.splice(ED.vyber, 1);
            ED.vyber = -1;
          }
        }
      }
      return true;
    }
    if (ED.rezim !== 'vlny') return false;
    // vlny: ↑↓ vlna, ←→ typ nepřítele, +/− počet, N nová vlna
    const v = a.vlny[ED.vlna];
    if (c === 'ArrowUp' || c === 'ArrowDown') ED.vlna = (ED.vlna + (c === 'ArrowUp' ? -1 : 1) + a.vlny.length) % a.vlny.length;
    else if (c === 'ArrowLeft' || c === 'ArrowRight') ED.typ = (ED.typ + (c === 'ArrowLeft' ? -1 : 1) + 4) % 4;
    else if (c === 'Equal' || c === 'NumpadAdd' || c === 'Minus' || c === 'NumpadSubtract') {
      const plus = c === 'Equal' || c === 'NumpadAdd';
      while (v.length <= ED.typ) v.push(0);
      const n = Math.max(0, Math.min(100, v[ED.typ] + (plus ? 1 : -1) * (e.shiftKey ? 10 : 1)));
      if (n !== v[ED.typ]) {
        snimek();
        v[ED.typ] = n;
      }
    } else if (c === 'KeyN') {
      if (a.vlny.length >= 20) zprava('Nejvíc 20 vln');
      else {
        snimek();
        a.vlny.splice(ED.vlna + 1, 0, v.slice());
        ED.vlna++;
      }
    } else return false;
    return true;
  },
  // myš v pixelech světa (x už s posunem kamery)
  mys(typ, x, y, h) {
    if (!ED.on || ED.rezim === 'vlny') return;
    ED.h = h;
    const a = akt(),
      [u, yp] = angNaProcenta(x, y, h);
    if (typ === 'pointerdown') {
      if (ED.rezim === 'braz') {
        let i = a.braz.findIndex(b => {
          const [bx, by] = vPx(b, h);
          return Math.hypot(bx - x, by - y) < 16;
        });
        let puv = JSON.stringify(angData());
        if (i < 0) {
          snimek(puv); // nové ohniště: krok zpět už je uložený
          puv = null;
          a.braz.push([r1(u), r1(yp)]);
          i = a.braz.length - 1;
        }
        ED.vyber = i;
        ED.tah = { druh: 'braz', i, puv };
        return;
      }
      // chodníky: konec vybraného → posun konce; úsek → výběr a posun; jinak nový úsek tažením
      if (ED.vyber >= 0 && a.pl[ED.vyber]) {
        const k = body(a.pl[ED.vyber]).findIndex(p => {
          const [px, py] = vPx(p, h);
          return Math.hypot(px - x, py - y) < 14;
        });
        if (k >= 0) {
          ED.tah = { druh: 'konec', i: ED.vyber, k, puv: JSON.stringify(angData()) };
          return;
        }
      }
      let nej = -1,
        d = 12;
      a.pl.forEach((s, i) => {
        const [p0, p1] = body(s).map(p => vPx(p, h)),
          dd = odUsecky(x, y, p0[0], p0[1], p1[0], p1[1]);
        if (dd < d) {
          d = dd;
          nej = i;
        }
      });
      if (nej >= 0) {
        ED.vyber = nej;
        ED.tah = { druh: 'cely', i: nej, z: [u, yp], b0: body(a.pl[nej]), puv: JSON.stringify(angData()) };
      } else ED.tah = { druh: 'novy', z: [u, yp], k: [u, yp] };
      return;
    }
    const t = ED.tah;
    if (!t) return;
    if (typ === 'pointermove') {
      // první posun: stav před tažením do „zpět“ (samotný klik/výběr nic nemění)
      if (t.puv) {
        snimek(t.puv);
        t.puv = null;
      }
      if (t.druh === 'braz') a.braz[t.i] = [r1(u), r1(yp)];
      else if (t.druh === 'konec') {
        const b = body(a.pl[t.i]);
        b[t.k] = [u, yp];
        a.pl[t.i] = zBodu(b[0], b[1]);
        // po prohození konců (táhne se přes druhý konec) držet stále stejný bod
        if (b[0][0] > b[1][0]) t.k = 1 - t.k;
      } else if (t.druh === 'cely') {
        const dx = u - t.z[0],
          dy = yp - t.z[1];
        a.pl[t.i] = zBodu([t.b0[0][0] + dx, t.b0[0][1] + dy], [t.b0[1][0] + dx, t.b0[1][1] + dy]);
      } else t.k = [u, yp];
    } else if (typ === 'pointerup') {
      if (t.druh === 'novy' && Math.abs(t.k[0] - t.z[0]) >= 1) {
        snimek();
        a.pl.push(zBodu(t.z, t.k));
        ED.vyber = a.pl.length - 1;
      } else if (t.druh === 'novy') ED.vyber = -1;
      ED.tah = null;
    }
  },
  // ve světě (posunutém kamerou): chodníky, ohniště, rozpracovaný úsek
  kresliSvet({ ctx, h }) {
    if (!ED.on) return;
    const a = akt();
    ctx.save();
    ctx.lineCap = 'round';
    a.pl.forEach((s, i) => {
      const [p0, p1] = body(s).map(p => vPx(p, h)),
        vyb = ED.rezim === 'pl' && i === ED.vyber;
      ctx.strokeStyle = vyb ? '#fff' : 'hsl(' + ((i * 47) % 360) + ',100%,60%)';
      ctx.lineWidth = vyb ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
      if (vyb)
        for (const p of [p0, p1]) {
          ctx.fillStyle = '#ffd23a';
          ctx.fillRect(p[0] - 7, p[1] - 7, 14, 14);
        }
    });
    if (ED.tah && ED.tah.druh === 'novy') {
      const [p0, p1] = [ED.tah.z, ED.tah.k].map(p => vPx(p, h));
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    a.braz.forEach((b, i) => {
      const [x, y] = vPx(b, h);
      ctx.strokeStyle = ED.rezim === 'braz' && i === ED.vyber ? '#fff' : '#ff9a2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, h * 0.2, 0, Math.PI * 2); // dosah tepla (jako v angKrok)
      ctx.globalAlpha = 0.25;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  },
  // panel s nápovědou a vlnami (souřadnice obrazovky)
  kresliHud(ctx, w, h, dt) {
    if (ED.zpravaT > 0) ED.zpravaT -= dt || 1 / 60;
    if (!ED.on) {
      if (ED.zpravaT > 0) radek(ctx, w / 2, h * 0.2, ED.zprava, '#ffd23a', 'center');
      return;
    }
    if (ED.skryt) {
      radek(ctx, 16, 132, 'EDITOR · ' + NAZVY[ED.rezim] + (ED.neulozeno ? ' · neuloženo' : '') + '   (H – nápověda)', '#ffd23a');
      if (ED.zpravaT > 0) radek(ctx, w / 2, h * 0.2, ED.zprava, '#ffd23a', 'center');
      return;
    }
    const a = akt(),
      x = 16,
      radky = [
        'EDITOR ' + (ED.neulozeno ? '· neuloženo' : '· uloženo') + '   ' + a.n,
        'Režim: ' + Object.entries(REZIMY).map(([k, r]) => (r === ED.rezim ? '[' : '') + k.slice(5) + ' ' + NAZVY[r] + (r === ED.rezim ? ']' : '')).join('  '),
        ED.rezim === 'pl'
          ? 'Táhni = nový chodník · klik = výběr · táhni úsek/konec = posun · Delete = smazat'
          : ED.rezim === 'braz'
            ? 'Klik = nové ohniště · táhni = posun · Delete = smazat'
            : '↑↓ vlna · ←→ nepřítel · + − počet (Shift = po 10, max 100) · N = kopie vlny · Delete = smazat vlnu',
        'PgUp/PgDn nebo Tab = další kolo · Z zpět · U uložit (pro všechny) · R výchozí · H skrýt · O / Esc konec'
      ];
    ctx.save();
    const vys = 22 * (radky.length + (ED.rezim === 'vlny' ? a.vlny.length + 1 : 0)) + 14;
    ctx.fillStyle = 'rgba(0,0,0,.72)';
    ctx.fillRect(x - 8, 110, Math.min(w - 16, 760), vys);
    radky.forEach((r, i) => radek(ctx, x, 132 + i * 22, r, i ? '#ffd9a0' : '#ffd23a'));
    if (ED.rezim === 'vlny')
      a.vlny.forEach((v, i) => {
        const t = TYPY.map((n, k) => {
          const s = n + ' ' + (v[k] | 0);
          return i === ED.vlna && k === ED.typ ? '[' + s + ']' : s;
        }).join('  ');
        radek(ctx, x, 132 + (radky.length + i + 0.5) * 22, 'Vlna ' + (i + 1) + ':  ' + t, i === ED.vlna ? '#fff' : '#c9b090');
      });
    if (ED.zpravaT > 0) radek(ctx, w / 2, h * 0.2, ED.zprava, '#ffd23a', 'center');
    ctx.restore();
  }
};
function radek(ctx, x, y, s, barva, zarovnani = 'left') {
  ctx.font = 'bold 16px Georgia,serif';
  ctx.textAlign = zarovnani;
  ctx.fillStyle = '#000';
  ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = barva;
  ctx.fillText(s, x, y);
}
