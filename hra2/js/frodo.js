/* Frodo s Jedním prstenem: po Khamûlovi se plíží Komorami ohně (Hora osudu). Je neviditelný, prozradí ho žhavé stopy a občasné zablýsknutí.
   Koho Balrog trefí nebo přitáhne (Q), ten Prsten upustí; sebrat ho = P.hotovo.frodo (prsteny moci v rise.js, druhý konec v konec.js). Volá se z mista.js. */
import { hlas } from './boj.js';
import { rekni } from './hlasky.js';
import { P, prepocitej, ulozPostavu } from './postava.js';
import { text } from './souboj.js';
import { zvuk } from './zvuky.js';

const DOBA = 60; // s, než uteče
const ZLATA = [1.6, 1, 0.2];
export function frodoKrok(k, dt) {
  const b = k.boj;
  if (!b.hotovo || P.hotovo.frodo) return;
  const f = (k.frodo ||= { t: 0, stopa: 0, e: null, pustil: 0 });
  f.t += dt;
  if (!f.e) {
    if (f.t < 5) return;
    f.t = 0;
    f.e = b.pridej('frodo', ...b.misto(k, 9, 15));
    f.e.hp = f.e.hpMax = 1e7; // neumírá, jen upustí Prsten
    zvuk('drop_padl');
    rekni(['Balrog', '', 'Zlato… Cítím ho. Někdo tu je.']);
    b.hlaska(k, f.e, 'Žhavé stopy!');
    return;
  }
  const { e } = f;
  e.strach = 9;
  e.stoji = 0; // zdí neprojde
  if (f.pustil) {
    e.skryt = false;
    if (f.t - f.pustil > 3 && e.hp > 0) {
      b.oblaky.push({ x: e.x, z: e.z, t: 0 });
      b.nep = b.nep.filter(q => q !== e);
      e.hp = 0;
    }
    return;
  }
  e.skryt = f.t % 3.2 > 0.45;
  if ((f.stopa -= dt) <= 0) {
    f.stopa = 0.16;
    b.strel({ x: e.x, y: 0.12, z: e.z, vx: 0, vy: 0, vz: 0, r: 0.2, dmg: 0, b: ZLATA, zivot: 2.6 });
  }
  if (e.hp < e.hpMax || e.pritah > 0 || Math.hypot(e.x - k.x, e.z - k.z) < 1.7) {
    f.pustil = f.t;
    rekni(['Frodo', '', 'Ne! Prsten… vrať mi ho!'], ['Balrog', '', 'Tak malý. A tolik v něm šeptá.']);
    b.hlaska(k, e, 'Upustil Prsten!');
    const u = Math.random() * 6.283,
      q = { x: e.x + Math.sin(u) * 2.4, z: e.z + Math.cos(u) * 2.4 };
    if (!b.jeUvnitr(q.x, q.z)) (q.x = e.x), (q.z = e.z);
    b.znaky.push({ ...q, r: 1.5, b: ZLATA, n: 'Jeden prsten', vezmi: seber });
  } else if (f.t > DOBA) {
    b.nep = b.nep.filter(q => q !== e);
    e.hp = 0;
    k.frodo = { t: -1e9 };
    text(k.bTelo[0], k.bTelo[1] - 80, 'Půlčík utekl. Příště ho chytíš.', '#ffe680');
  }
}
function seber(k) {
  P.hotovo.frodo = 1;
  prepocitej();
  ulozPostavu();
  hlas(k.boj, 'Prsten moci', 'Jeden prsten je tvůj');
  zvuk('vlna_hotova');
  k.otres = 0.8;
  k.rve = 1;
}
// kde se právě skrývá (ukazatel úkolu)
export const frodoUkol = k => {
  const f = k.frodo;
  if (!f || f.t < 0 || P.hotovo.frodo || !k.boj.hotovo) return null;
  if (!f.e) return null;
  const q = f.pustil ? k.boj.znaky[0] || f.e : f.e;
  return { n: 'Půlčík s Prstenem', t: f.pustil ? 'Seber Jeden prsten!' : `Jde po něm žhavá stopa. Tref ho nebo přitáhni (Q). Zbývá ${Math.max(0, Math.ceil(DOBA - f.t))} s.`, cil: [q.x, q.z] };
};
