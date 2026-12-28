/* Mithrilové žíly: obrana tří ložisek proti deseti vlnám trpaslíků (podle kola Khazad-dûm z Hry 1). Mapa zily v 3d/mista/dalsi.py, volá se z mista.js.
   Trpaslíci nejdou po Balrogovi, ale těžit: pochod a kopání vede tenhle modul (e.scena = true, boj.js je přeskočí), souboj převezme boj.js, když je Balrog blízko nebo je trefí.
   Oheň (3) u ložiska kolem něj zapálí ohnivou hradbu. Vozíky s prachem je třeba rozbít dřív, než dojedou. Bez ložisek je konec; po prohře i odchodu se pokračuje od předchozí vlny. */
import { hlas, mimoPrekazky, zranE } from './boj.js';
import { hrozbaNa, strel } from './boss.js';
import { P, ulozPostavu } from './postava.js';
import { stav } from './rise.js';
import { G, text } from './souboj.js';
import { SADY } from './utoky.js';
import { zvuk } from './zvuky.js';

const LOZISKA = [[-19, -8, 'Levá žíla'], [19, -8, 'Pravá žíla'], [0, 20, 'Horní žíla']];
// štoly: odkud vylezou a kudy na jeskyni
const STOLY = [
  { n: 'severní štola', x: 0, z: 58, ven: [0, 36] },
  { n: 'západní štola', x: -57, z: 8, ven: [-34, 8] },
  { n: 'východní štola', x: 57, z: 8, ven: [34, 8] }
];
// vlna: štoly (čísla), kdo přijde, kolik vozíků; na konci Dáin
const VLNY = [
  { s: [0], havir: 6 },
  { s: [1], havir: 7, trpaslik: 2 },
  { s: [0, 2], trpaslik: 5, trpaslik_kuse: 2, vozik: 1, rada: 'Rozbij vozík s prachem, než dojede k ložisku!' },
  { s: [1, 2], havir: 8, trpaslik: 4, rada: 'Oheň (3) u ložiska zapálí ohnivou hradbu.' },
  { s: [0, 1], trpaslik: 8, trpaslik_kuse: 3, trpaslik_tezky: 1, vozik: 1, rada: 'Štíty prorazíš zřícením: vyskoč a sekni mečem (2).' },
  { s: [0, 1, 2], havir: 12, trpaslik_tezky: 2 },
  { s: [1, 2], trpaslik: 9, trpaslik_kuse: 4, vozik: 2 },
  { s: [0], trpaslik_tezky: 5, trpaslik: 6 },
  { s: [0, 1, 2], havir: 8, trpaslik: 8, trpaslik_tezky: 3, vozik: 2 },
  { s: [0], trpaslik_tezky: 4, boss: true, rada: 'Král Železných pahorků je tady.' }
];
const KOPE = { havir: 0.75, trpaslik: 0.9, trpaslik_tezky: 1.5, trpaslik_kuse: 0.6, dain: 3 }; // % ložiska za ránu
let zacni = 0; // vlna, od které se po prohře pokračuje

export function zilyKrok(k, dt) {
  const b = k.boj,
    q = k.zily || nove(k);
  q.t += dt;
  if (G.pravy && !b.hotovo) G.pravy.text = `Vlna ${Math.min(VLNY.length, q.vlna + 1)} / ${VLNY.length}`;
  for (const l of q.L) lozisko(k, l, dt);
  if (b.hotovo) return;
  if (q.faze === 'pauza') {
    if (q.t < (q.vlna === zacni ? 5 : 9)) return;
    pust(k, q);
  } else {
    // vylézají postupně, ať nejdou v jednom chumlu
    if (q.fronta.length && (q.dalsi -= dt) <= 0 && b.nep.filter(e => e.hp > 0).length < 20) {
      q.dalsi = 0.75;
      const [druh, i] = q.fronta.shift();
      vylez(k, q, druh, STOLY[i]);
    }
    if (!q.fronta.length && !b.nep.some(e => e.hp > 0)) {
      q.vlna++;
      q.faze = 'pauza';
      q.t = 0;
      for (const l of q.L) if (l.hp > 0) l.hp = Math.min(100, l.hp + 12);
      hlas(b, `Vlna ${q.vlna} z ${VLNY.length} odražena`, 'Žíly se hojí');
      zvuk('vlna_hotova');
    }
  }
  for (const e of b.nep)
    if (e.hp > 0) (e.T.id === 'prach' ? vozik : kopac)(k, q, e, dt);
    else {
      e.scena = false; // dál padá v boj.js
      if (e.T.id === 'prach' && !e.bouchl) (e.bouchl = true), vybuch(k, e);
    }
  if (q.L.every(l => l.hp <= 0) && !G.konec) {
    G.prohra = ['Mithril je pryč', `Trpaslíci vytěžili poslední žílu. Zkus to znovu od vlny ${zacni + 1}.`];
    G.konec = 'prohra';
    G.konecT = 0;
    zvuk('prohra');
  }
}
function nove(k) {
  const b = k.boj;
  b.boss = true; // Dáin nepřijde sám, až v poslední vlně
  const L = LOZISKA.map(([x, z, n]) => {
    const e = b.pridej('zila', x, z);
    b.nep.splice(b.nep.indexOf(e), 1);
    b.D.kruhy.push([x, z, 2.1, 0]);
    b.truhly.push(Object.assign(e, { otevrena: true, viko: -2, uhel: x })); // kreslí se s truhlami, Balrog do ní netluče
    return { e, x, z, n, hp: 100, hradba: 0, cd: 0, bliz: 0 };
  });
  k.zily = { t: 0, vlna: zacni, faze: 'pauza', fronta: [], dalsi: 0, L };
  hlas(b, 'Braň mithril', `Deset vln, tři žíly`);
  return k.zily;
}
function pust(k, q) {
  const v = VLNY[q.vlna],
    b = k.boj;
  q.faze = 'vlna';
  zacni = Math.max(0, q.vlna - 1);
  q.t = 0;
  let i = 0;
  for (const druh of ['trpaslik_kuse', 'havir', 'trpaslik', 'trpaslik_tezky']) for (let n = v[druh] || 0; n > 0; n--) q.fronta.push([druh, v.s[i++ % v.s.length]]);
  // zamíchat, ať nepřijdou po druzích
  q.fronta.sort((a, c) => (a[0] + a[1] < c[0] + c[1] ? -1 : 1) * (Math.random() - 0.35));
  for (let n = 0; n < (v.vozik || 0); n++) q.fronta.splice(3 + n * 5, 0, ['prach', v.s[n % v.s.length]]);
  if (v.boss) q.fronta.unshift(['dain', 0]);
  hlas(b, `Vlna ${q.vlna + 1} z ${VLNY.length}`, v.boss ? 'Dáin Železná noha' : v.s.length > 2 ? 'Ze všech štol!' : v.s.map(j => STOLY[j].n).join(' a ').replace(/^./, c => c.toUpperCase()));
  if (v.rada) k.zily.rada = v.rada;
  zvuk('vlna_zacina');
}
const cilKopace = (q, x, z) => q.L.filter(l => l.hp > 0).reduce((a, l) => (!a || Math.hypot(l.x - x, l.z - z) < Math.hypot(a.x - x, a.z - z) ? l : a), null);
function vylez(k, q, druh, s) {
  const e = k.boj.pridej(druh, s.x + (Math.random() - 0.5) * 3, s.z + (Math.random() - 0.5) * 3);
  e.uhel = Math.atan2(s.ven[0] - s.x, s.ven[1] - s.z);
  e.ven = s.ven;
  e.jinam = Math.random() * 6.283; // z které strany ložiska kope
  if (druh === 'dain') {
    q.boss = e;
    zvuk('posledni_vlna');
  } else if (druh !== 'prach') {
    e.scena = true;
    e.klidT = 0;
  } else e.zataras = [];
}
const otoc = (e, u, dt, v = 8) => (e.uhel += Math.atan2(Math.sin(u - e.uhel), Math.cos(u - e.uhel)) * Math.min(1, dt * v));
// pochod k ložisku a kopání
function kopac(k, q, e, dt) {
  if (e.T.boss) return;
  const d = Math.hypot(k.x - e.x, k.z - e.z),
    bojuje = e.stun > 0 || e.vzlet >= 0 || e.srazT >= 0 || e.pritah > 0 || e.strach > 0;
  if (e.scena) {
    // Balrog je u něj, nebo ho trefil: začne se rvát
    if (e.hit > 0.1 && d < 14) e.klidT = 5;
    if (bojuje || e.klidT > 0 || d < 4.2) {
      e.scena = false;
      e.klidT = Math.max(e.klidT, 2.5);
      if (!bojuje) e.utok = -1;
      return;
    }
  } else {
    e.klidT -= dt;
    if (e.hit > 0.1) e.klidT = 4;
    if (d < 6 || bojuje || e.klidT > 0 || e.utok >= 0) return;
    e.scena = true;
    e.zeton = e.tezky = false;
    e.ven = null;
    e.blok = 0;
  }
  const l = cilKopace(q, e.x, e.z);
  if (!l) return;
  let tx = l.x + Math.sin(e.jinam) * 3.1,
    tz = l.z + Math.cos(e.jinam) * 3.1;
  if (e.ven) {
    if (Math.hypot(e.ven[0] - e.x, e.ven[1] - e.z) < 4) e.ven = null;
    else [tx, tz] = e.ven;
  }
  const dx = tx - e.x,
    dz = tz - e.z,
    r = Math.hypot(dx, dz) || 0.01,
    uL = Math.hypot(l.x - e.x, l.z - e.z);
  let jde = 0;
  e.y = e.leze = 0;
  if (e.utok >= 0) {
    const U = e.druhUtoku;
    e.utok += dt / (U.cas || e.T.sek * U.sek);
    if (e.utok >= U.rany[0] && !e.ran) {
      e.ran = 1;
      l.hp = Math.max(0, l.hp - KOPE[e.druh]);
      l.kope = 0.4;
      if (d < 34) zvuk('mec_zasah', { ...e, vyska: 1.5, sila: 0.35 });
      if (Math.random() < 0.5) strel(k.boj, { x: l.x + (e.x - l.x) * 0.5, y: 1.4, z: l.z + (e.z - l.z) * 0.5, vx: (e.x - l.x) * 0.6, vy: 4, vz: (e.z - l.z) * 0.6, tiha: 14, r: 0.12, dmg: 0, b: [0.6, 0.9, 1.4], zivot: 0.6 });
    }
    if (e.utok >= 1) (e.utok = -1), (e.cd = 0.25 + Math.random() * 0.5);
    otoc(e, Math.atan2(l.x - e.x, l.z - e.z), dt);
  } else if (!e.ven && uL < 3.9) {
    otoc(e, Math.atan2(l.x - e.x, l.z - e.z), dt);
    if ((e.cd -= dt) <= 0) {
      const S = SADY[e.T.sada].filter(U => !U.strela);
      e.druhUtoku = (S.length ? S : SADY.krump)[0];
      e.utok = e.ran = e.svihu = 0;
    }
  } else {
    jde = 1;
    otoc(e, Math.atan2(dx, dz), dt);
    e.x += (dx / r) * e.v * dt;
    e.z += (dz / r) * e.v * dt;
    // ať nestojí v sobě
    for (const f of k.boj.nep) {
      if (f === e || f.hp <= 0) continue;
      const x = e.x - f.x,
        z = e.z - f.z,
        s = x * x + z * z;
      if (s < 1.3 && s > 1e-5) (e.x += (x / Math.sqrt(s)) * dt * 2.4), (e.z += (z / Math.sqrt(s)) * dt * 2.4);
    }
  }
  mimoPrekazky(k.D, e, e.T.r);
  e.beh += (jde - e.beh) * Math.min(1, dt * 9);
  e.faze = (e.faze + (dt * e.v * 2.6) / Math.max(1, e.T.vel * 0.8)) % (Math.PI * 200);
}
// vozík jede po kolejích a pak ke žíle; trefený vybuchne tam, kde je
function vozik(k, q, e, dt) {
  const l = cilKopace(q, e.x, e.z);
  if (!l) return;
  if (e.ven && Math.hypot(e.ven[0] - e.x, e.ven[1] - e.z) < 1.5) e.ven = null;
  const [tx, tz] = e.ven || [l.x, l.z],
    dx = tx - e.x,
    dz = tz - e.z,
    r = Math.hypot(dx, dz) || 0.01;
  e.x += (dx / r) * 2.9 * dt;
  e.z += (dz / r) * 2.9 * dt;
  otoc(e, Math.atan2(dx, dz), dt, 5);
  if (k.boj.takt(e, 0.07, 'jiskra')) strel(k.boj, { x: e.x, y: 3.4, z: e.z, vx: Math.random() - 0.5, vy: 1.5, vz: Math.random() - 0.5, r: 0.13, dmg: 0, b: [1.8, 0.8, 0.1], zivot: 0.4 });
  if (!e.ven && r < 3.6) {
    l.hp = Math.max(0, l.hp - 22);
    e.hp = 0;
    e.smrtT = 9;
    e.bouchl = true;
    vybuch(k, e);
    k.boj.hlaska(k, e, 'Žíla poškozená!');
  }
}
export function vybuch(k, e) {
  const b = k.boj;
  hrozbaNa(b, e.x, e.z, 5.5, 0.05, 160, { otres: true, ohen: true, b: [1, 0.4, 0.06] });
  for (let i = 0; i < 16; i++) {
    const u = i * 0.4,
      v = 5 + Math.random() * 6;
    strel(b, { x: e.x, y: 1.2, z: e.z, vx: Math.sin(u) * v, vy: 4 + Math.random() * 6, vz: Math.cos(u) * v, tiha: 15, r: 0.25 + Math.random() * 0.3, dmg: 0, b: [1.6, 0.55, 0.08], zivot: 0.8, smouha: 0.05 });
  }
  zvuk('vlna_ohne', { ...e, vyska: 0.7, sila: 2 });
  for (const f of [...b.nep]) if (f !== e && f.hp > 0 && f.T.id !== 'prach' && Math.hypot(f.x - e.x, f.z - e.z) < 6.5) zranE(k, f, f.T.boss ? 900 : 700, false, true, 2);
}
// ložisko: ohnivá hradba od Balrogova plamene a jak je vidět, že ho těží
function lozisko(k, l, dt) {
  const b = k.boj;
  l.kope = Math.max(0, (l.kope || 0) - dt);
  l.cd -= dt;
  l.e.hit = l.kope > 0.3 ? 0.12 : 0;
  l.e.y = l.hp > 0 ? 0 : Math.max(-4.6, l.e.y - dt * 1.4);
  if (l.hp <= 0 || !(k.ohen >= 0) || l.cd > 0 || Math.hypot(k.x - l.x, k.z - l.z) > 9) return;
  l.cd = 24;
  b.hlaska(k, l.e, 'Ohnivá hradba!');
  zvuk('vlna_ohne', { ...l, vyska: 0.9, sila: 1.2 });
  for (let i = 0; i < 7; i++) b.pozary.push({ x: l.x + Math.sin(i * 0.898) * 4.1, z: l.z + Math.cos(i * 0.898) * 4.1, r: 1.15, t: 14, pali: true, cd: i * 0.07 });
}
// po Dáinovi: mithril do skladu Říše (mista.js volá po výhře)
export function zilyOdmena(k) {
  if (k.zilyMa || !k.boj.hotovo) return;
  k.zilyMa = true;
  zacni = 0;
  const n = 40 + 20 * k.zily.L.filter(l => l.hp > 0).length;
  if (P.rise || P.hotovo.sachta) stav().sur.mithril = (stav().sur.mithril || 0) + n;
  ulozPostavu();
  text(k.sirka / 2, k.vyska * 0.36, `+ ${n} mithrilu do Říše`, '#d6ecff');
}
export function zilyUkol(k) {
  const q = k.zily;
  if (!q || k.boj.hotovo) return null;
  const st = q.L.map(l => (l.hp > 0 ? Math.ceil(l.hp) + ' %' : 'pryč')).join(' · '),
    v = k.boj.nep.find(e => e.T.id === 'prach' && e.hp > 0),
    zle = q.L.filter(l => l.hp > 0 && l.kope > 0).sort((a, c) => a.hp - c.hp)[0],
    s = STOLY[VLNY[Math.min(VLNY.length - 1, q.vlna)].s[0]],
    boss = q.boss && q.boss.hp > 0 && q.boss,
    c = v || zle || boss || (q.faze === 'pauza' ? { x: s.ven[0], z: s.ven[1] } : k.boj.nep.find(e => e.hp > 0) || { x: s.ven[0], z: s.ven[1] });
  return {
    n: `Vlna ${Math.min(VLNY.length, q.vlna + 1)} / ${VLNY.length}`,
    t: `Žíly: ${st}. ${v ? 'Rozbij vozík s prachem!' : zle ? 'Kopou, zažeň je!' : q.faze === 'pauza' ? 'Připrav se: ' + s.n + '.' : q.rada || 'Nepusť je k mithrilu.'}`,
    cil: [c.x, c.z]
  };
}
