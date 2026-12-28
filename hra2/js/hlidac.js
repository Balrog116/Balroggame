/* Hlídač ve vodě: boss bonusového kola před Západní branou Morie. Leží pod hladinou, kouká jen temeno a oči a bojuje chapadly.
   Když mu Balrog useká všechna, vynoří se hlava a chvíli je zranitelná; pak se potopí a chapadla dorostou (pokaždé o jedno víc).
   Chapadlo = nepřítel druhu 'chapadlo' (stojí na nejbližším místě chapadla k Balrogovi, ať ho jde seknout kdekoli) + tvar z chapadla.js. */
import { nejblizBod, noveChapadlo, ohniChapadlo, polomer } from './chapadla.js';
import { HNEDA, hrozbaNa, nah, prstenec, sila, strel, strelNa, VODA } from './boss.js';
import { povahaKrok } from './povahy.js';
import { G, zranBalroga } from './souboj.js';
import { nizka } from './vykon.js';
import { zvuk } from './zvuky.js';

const PENA = [0.2, 0.28, 0.35],
  VEN = 11.5, // s, jak dlouho je hlava venku
  DOLE = -4.55, // m, výška těla, když jen číhá
  NAHORE = -1.1,
  POD = -9.6,
  blizko = (a, b, k) => a + Math.max(-k, Math.min(k, b - a));

export function splouch(k, x, z, s = 1) {
  const n = Math.round((nizka() ? 7 : 14) * s);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 6.283,
      v = nah(0.6, 3.6) * s;
    strel(k.boj, { x: x + Math.sin(u) * 0.5 * s, y: 0.2, z: z + Math.cos(u) * 0.5 * s, vx: Math.sin(u) * v, vy: nah(5, 11) * Math.sqrt(s), vz: Math.cos(u) * v, tiha: 20, r: nah(0.08, 0.2) * Math.sqrt(s), dmg: 0, b: PENA, zivot: nah(0.6, 1.1), smouha: 0.05 });
  }
  for (const [v, max] of [[5, 3.4], [3, 2.2]]) prstenec(k, { x, z, T: { tl: 0 } }, { r: 0.6, v: v * s, max: max * s, dmg: 0, dal: true, b: PENA });
}
// hladina kolem bodu je do vzdálenosti r volná
const naVode = (k, x, z, r) => {
  const v = (a, b) => k.boj.naVode(a, b);
  return v(x, z) && (!r || (v(x + r, z) && v(x - r, z) && v(x, z + r) && v(x, z - r)));
};
function mistoVeVode(k, od, doo, r, mimo) {
  let nej = null,
    nv = 1e9;
  for (let i = 0; i < 60; i++) {
    const u = Math.random() * 6.283,
      d = od + Math.random() * (i < 30 ? doo - od : 8),
      x = k.x + Math.sin(u) * d,
      z = k.z + Math.cos(u) * d;
    if (!naVode(k, x, z, r) || !mimo(x, z)) continue;
    if (i < 30) return [x, z];
    if (d < nv) (nv = d), (nej = [x, z]);
  }
  return nej;
}

function noveTelo(k, e) {
  const h = (e.hl = { faze: 'prichod', t: 0, y: POD, kolo: 0, cd: 2.5, kcd: 6, posl: '', drzi: null, kruh: 0 });
  e.y = POD;
  e.huba = 1;
  // chapadla, která jen trčí z vody kolem hlavy
  h.ozdoba = Array.from({ length: nizka() ? 3 : 6 }, (_, i) => {
    const c = noveChapadlo(0, 0, nah(3.2, 4.4), nah(0.8, 1));
    c.kde = [(i / (nizka() ? 3 : 6)) * 6.283 + 0.5, nah(5.4, 7.6)];
    c.vynorit = 0.6 + i * 0.25;
    k.boj.chapadla.push(c);
    return c;
  });
}
function noveBojove(k, e) {
  const { boj: b } = k,
    m = mistoVeVode(k, 4.6, 8, 0.5, (x, z) => Math.hypot(x - e.x, z - e.z) > 6 && !b.chapadla.some(c => c.e && Math.hypot(c.x - x, c.z - z) < 3.6));
  if (!m) return null;
  const n = b.pridej('chapadlo', ...m),
    c = noveChapadlo(m[0], m[1], nah(3.9, 4.5));
  n.hp = n.hpMax = e.hpMax * 0.05;
  n.uroven = e.uroven;
  c.e = n;
  n.ch = c;
  c.vynorit = 0.5;
  c.cd = nah(1, 2.2);
  b.chapadla.push(c);
  hrozbaNa(b, m[0], m[1], 1.3, 0.55, 60, { b: VODA });
  return c;
}

/* ---- útoky chapadel ---- */
const UTOKY = {
  // ohlásí se pruhem kruhů a zřítí se celou délkou; pak chvíli leží a dá se dobře sekat
  plesk(k, c) {
    const s = Math.sin(c.uhel),
      z = Math.cos(c.uhel);
    for (let d = 2; d < c.delka - 0.4; d += 1.9) hrozbaNa(k.boj, c.x + s * d, c.z + z * d, 1.45, 1.2, 165, { otres: d < 4 });
    return [['napreh', 1.02], ['plesk', 1.55]];
  },
  // přejede nízko nad zemí, musí se přeskočit
  svih(k, c) {
    c.strana = Math.random() < 0.5 ? -1 : 1;
    c.trefil = false;
    k.boj.hlaska(k, c.e, 'Přeskoč ho!');
    return [['stah', 0.95], ['svih', 1.15]];
  },
  // kruh jede za Balrogem; koho chytí, toho zvedne a táhne k tlamě
  stisk(k, c, e) {
    hrozbaNa(k.boj, k.x, k.z, 1.7, 0.75, 0, { za: 0.75, sleduj: true, b: [0.6, 0.15, 0.7], trefi: () => !e.hl.drzi && c.e.hp > 0 && chyt(k, c, e) });
    return [['napreh', 1.45], ['ovij', 0.7]];
  }
};
function chyt(k, c, e) {
  e.hl.drzi = { c, t: 0, x: k.x, z: k.z, y: k.y, hp: c.e.hp, ran: 0, cd: 0 };
  c.plan = [];
  c.kolem = [k.x, k.y + 2.2, k.z];
  poza(c, 'ovij');
  k.boj.hlaska(k, c.e, 'Chytil tě! Bij kolem sebe!');
  zvuk('obmotani', { vyska: 0.55, sila: 2 });
  k.otres = Math.max(k.otres, 0.6);
}
function pust(k, e, vysvobodil) {
  const { c } = e.hl.drzi,
    u = Math.atan2(k.x - e.x, k.z - e.z);
  e.hl.drzi = null;
  poza(c, 'klid');
  c.cd = 2.5;
  k.vy = 0;
  if (vysvobodil) {
    k.boj.hlaska(k, c.e, 'Vytrhl ses!');
    G.zar = Math.min(100, G.zar + 25);
    G.odveta = 3;
  } else {
    // kousne a odhodí ho
    zranBalroga(250 * sila(k), k.bTelo);
    k.odhozX = Math.sin(u) * 26;
    k.odhozZ = Math.cos(u) * 26;
    k.otres = 1;
    zvuk('dopad', { ...e, vyska: 0.5, sila: 2 });
  }
}
// drží ho nad vodou a táhne k tlamě; čtyři rány do chapadla ho vysvobodí
function drzeni(k, e, dt) {
  const q = e.hl.drzi,
    { c } = q;
  if (c.e.hp <= 0 || G.konec || e.hp <= 0) return pust(k, e, true);
  q.t += dt;
  q.cd -= dt;
  if (c.e.hp < q.hp - 1 && q.cd <= 0) (q.ran++, (q.cd = 0.16));
  q.hp = c.e.hp;
  const dx = e.x - q.x,
    dz = e.z - q.z,
    d = Math.hypot(dx, dz) || 1,
    v = q.t > 0.6 && d > e.T.tl + 2.6 ? Math.min(7, 2 + d * 0.5) * dt : 0;
  q.x += (dx / d) * v;
  q.z += (dz / d) * v;
  q.y += (2.3 + 0.35 * Math.sin(k.cas * 9) - q.y) * Math.min(1, dt * 5);
  k.x = q.x;
  k.z = q.z;
  k.y = q.y;
  k.vx = k.vz = k.vy = 0;
  // kořen se veze s ním
  const bx = q.x - (dx / d) * -5,
    bz = q.z - (dz / d) * -5;
  c.x = blizko(c.x, bx, 9 * dt);
  c.z = blizko(c.z, bz, 9 * dt);
  c.kolem = [q.x, q.y + 2.2, q.z];
  c.uhel = Math.atan2(q.x - c.x, q.z - c.z);
  if (q.ran >= 4) pust(k, e, true);
  else if (q.t > 4.2 || (d <= e.T.tl + 2.8 && q.t > 3)) pust(k, e, false);
}
const poza = (c, p) => {
  c.poza = p;
  c.t = 0;
};

// všechna chapadla: póza, vynoření, zásahy; běží i po smrti bosse
export function chapadlaKrok(k, dt) {
  const b = k.boj;
  b.chapadla = b.chapadla.filter(c => {
    if (c.vynorit > 0) {
      c.vynorit -= dt;
      if (c.vynorit <= 0) {
        splouch(k, c.x, c.z, c.e ? 1 : 0.7);
        zvuk('leze', { x: c.x, z: c.z, vyska: 0.55, sila: 1.4 });
      }
    } else if (c.pryc) {
      c.vynor -= dt / (c.poza === 'agonie' ? 2.4 : 0.9);
      if (c.vynor <= 0) {
        if (c.pryc !== 'zpet') return false;
        c.pryc = null; // vynoří se jinde
        c.vynor = 0;
        c.vynorit = 0.5;
        const m = mistoVeVode(k, 4.6, 8, 0.5, () => true);
        if (m) {
          [c.x, c.z] = m;
          hrozbaNa(b, c.x, c.z, 1.3, 0.55, 60, { b: VODA });
        }
        poza(c, 'klid');
      }
    } else c.vynor = Math.min(1, c.vynor + dt / 0.7);
    if (c.plan && c.plan.length && c.t >= c.plan[0][1]) {
      c.plan.shift();
      poza(c, c.plan.length ? c.plan[0][0] : 'klid');
      if (c.poza === 'ovij') c.kolem = [k.x, k.y + 2.2, k.z];
      if (c.poza === 'plesk') zvuk('bic', { x: c.x, z: c.z, vyska: 0.4, sila: 2 });
      if (c.poza === 'svih') zvuk('bic', { x: c.x, z: c.z, vyska: 0.5, sila: 2 });
    }
    if (c.poza === 'plesk' && !c.dopadl && c.t > 0.16) {
      c.dopadl = true;
      for (let i = 4; i < 12; i += 3) splouch(k, c.body[i * 4], c.body[i * 4 + 2], 0.7);
    }
    if (c.poza !== 'plesk') c.dopadl = false;
    ohniChapadlo(c, dt, k.cas);
    const { e } = c;
    c.hit = e ? Math.min(1, e.hit / 0.15) * 0.2 : 0;
    c.hori = e ? e.hori : 0;
    if (!e || c.poza === 'agonie') return true;
    const [x, y, z, d, i] = nejblizBod(c, k.x, k.z);
    e.x = x;
    e.z = z;
    e.y = 0;
    e.ox = e.oz = 0;
    // švih zasáhne tím, kudy opravdu letí
    if (c.poza === 'svih' && !c.trefil && c.t > 0.1 && c.t < 0.85 && d < 0.9 + polomer(c, i) && k.y < y + 0.35 && !G.konec) {
      c.trefil = true;
      if (G.nezr <= 0) {
        const u = c.uhel + (c.strana * Math.PI) / 2;
        k.odhozX = Math.sin(u) * 14;
        k.odhozZ = Math.cos(u) * 14;
      }
      zranBalroga(160 * sila(k), k.bTelo);
    }
    return true;
  });
}
// useknuté chapadlo (volá boj.js, když druhu 'chapadlo' dojdou životy)
export function useknuto(k, n) {
  const c = n.ch,
    e = k.boj.nep.find(q => q.T.hlidac);
  poza(c, 'agonie');
  c.plan = null;
  c.pryc = 'smrt';
  splouch(k, n.x, n.z, 0.9);
  zvuk('skret_rev', { x: n.x, z: n.z, vyska: 0.32, sila: 2 });
  if (!e || e.hp <= 0) return;
  e.hp = Math.max(1, e.hp - e.hpMax * 0.025);
  const zbyva = k.boj.chapadla.filter(q => q.e && q.e.hp > 0).length;
  k.boj.hlaska(k, n, zbyva ? 'Useknuto! Ještě ' + zbyva : 'Poslední! Vynořuje se!');
}

const bojova = k => k.boj.chapadla.filter(c => c.e && c.e.hp > 0);
export function hlidacKrok(k, e, dt) {
  const b = k.boj;
  if (!e.hl) noveTelo(k, e);
  const h = e.hl,
    dx = k.x - e.x,
    dz = k.z - e.z,
    d = Math.hypot(dx, dz) || 0.01,
    zlost = e.hp < e.hpMax / 2;
  h.t += dt;
  povahaKrok(k, e, dt, d);
  e.uhel += Math.atan2(Math.sin(Math.atan2(dx, dz) - e.uhel), Math.cos(Math.atan2(dx, dz) - e.uhel)) * Math.min(1, dt * (h.faze === 'hlava' ? 2.2 : 1.1));
  e.odhalen = h.faze === 'hlava' && h.t > 0.7;
  let cil = DOLE,
    huba = 0.05 + 0.05 * Math.sin(k.cas * 1.4),
    blany = 0.12 + 0.1 * Math.sin(k.cas * 0.9);
  const jdi = (f, t = 0) => ((h.faze = f), (h.t = t));

  if (h.faze === 'prichod') {
    // vyrazí z hlubiny, zařve a potopí se
    cil = h.t < 2.6 ? NAHORE + 0.4 : DOLE;
    huba = h.t > 0.5 && h.t < 2.5 ? 1 : 0.1;
    blany = h.t < 2.7 ? 1 : 0.2;
    if (b.takt(e, 99, 'vynor')) splouch(k, e.x, e.z, 3.2), (k.otres = 1);
    if (h.t > 3.4) jdi('cihani');
  } else if (h.faze === 'cihani') {
    // drží se od Balroga, ale jen na hluboké vodě
    const chci = d < 11 ? -1 : d > 17 ? 1 : 0,
      nx = e.x + (dx / d) * chci * 2.6 * dt,
      nz = e.z + (dz / d) * chci * 2.6 * dt;
    if (chci && naVode(k, nx, nz, 4.4)) (e.x = nx), (e.z = nz);
    const L = bojova(k);
    if (!h.vyrostla) {
      h.kolik ??= Math.min(6, 3 + h.kolo + (b.kolo > 2 ? 1 : 0));
      if ((h.rust = (h.rust || 0) - dt) <= 0) {
        h.rust = 0.45;
        if (noveBojove(k, e) && --h.kolik <= 0) h.vyrostla = true;
      }
    } else if (!L.length) {
      h.vyrostla = false;
      h.kolik = undefined;
      h.kolo++;
      return jdi('ponor');
    }
    utoky(k, e, L, d, dt, zlost);
    if (h.vir > 0) {
      huba = 1;
      blany = 0.8;
      cil = DOLE + 0.7;
    }
  } else if (h.faze === 'ponor') {
    // zmizí a vynoří se blízko u Balroga
    cil = POD;
    if (h.t > 1.1 && !h.misto) {
      h.misto = mistoVeVode(k, 8.5, 12, 3, () => true) || [e.x, e.z];
      [e.x, e.z] = h.misto;
      e.uhel = Math.atan2(k.x - e.x, k.z - e.z);
      hrozbaNa(b, e.x, e.z, 5, 0.9, 150, { b: VODA, otres: true });
    }
    if (h.t > 1.9) {
      h.misto = null;
      splouch(k, e.x, e.z, 3);
      prstenec(k, e, { r: 3, v: 10, max: 18, dmg: 110, b: VODA });
      zvuk('skret_rev', { ...e, vyska: 0.26, sila: 3 });
      b.hlaska(k, e, 'Teď! Bij do hlavy!');
      h.kousCd = 2.4;
      jdi('hlava');
    }
  } else {
    // hlava venku: zranitelná, ale kouše
    cil = NAHORE + 0.25 * Math.sin(k.cas * 1.6);
    huba = 0.45 + 0.25 * Math.sin(k.cas * 3.1);
    blany = 0.75 + 0.25 * Math.sin(k.cas * 2.3);
    if (e.rozbity > 0) {
      cil -= 0.5;
      huba = 0.9;
      h.t = Math.min(h.t, VEN - 1.5);
      h.kousCd = Math.max(h.kousCd, 1);
      h.kous = 0;
    } else if (h.kous > 0) {
      const p = 1 - h.kous / 1.1;
      h.kous -= dt;
      huba = p < 0.72 ? 1 : 0;
      cil += p < 0.72 ? 0.9 * p : -0.6;
    } else if ((h.kousCd -= dt) <= 0) {
      h.kousCd = zlost ? 1.9 : 2.7;
      if (d < e.T.tl + 6) {
        h.kous = 1.1;
        const s = Math.sin(e.uhel),
          c = Math.cos(e.uhel);
        hrozbaNa(b, e.x + s * (e.T.tl + 2.2), e.z + c * (e.T.tl + 2.2), 3.1, 0.82, 230, { otres: true });
        zvuk('skret_rev', { ...e, vyska: 0.34, sila: 2 });
      } else strikot(k, e, 5);
    }
    if (h.t > VEN || G.konec) {
      splouch(k, e.x, e.z, 2.4);
      e.zlom = 0;
      b.hlaska(k, e, 'Potápí se');
      jdi('cihani');
    }
  }
  if (!e.odhalen) e.zlom = 0;
  if (h.drzi) {
    drzeni(k, e, dt);
    cil = DOLE + 2.6;
    huba = 1;
    blany = 0.9;
  }
  h.y += (cil - h.y) * Math.min(1, dt * (h.faze === 'ponor' ? 2.4 : 3.4));
  e.y = h.y;
  e.huba = huba;
  e.blany = blany;
  // do těla se nedá vejít
  if (h.y > -7 && !h.drzi) {
    const m = e.T.tl + 0.8;
    if (d < m) {
      k.x = e.x + (dx / d) * m;
      k.z = e.z + (dz / d) * m;
    }
  }
  for (const c of h.ozdoba) {
    const u = c.kde[0] + e.uhel;
    if (c.vynor <= 0 || h.faze === 'ponor') (c.x = e.x + Math.sin(u) * c.kde[1]), (c.z = e.z + Math.cos(u) * c.kde[1]);
    else (c.x = blizko(c.x, e.x + Math.sin(u) * c.kde[1], 3 * dt)), (c.z = blizko(c.z, e.z + Math.cos(u) * c.kde[1], 3 * dt));
    c.uhel = u;
    c.pryc = h.faze === 'ponor' ? 'ozdoba' : null;
    if (c.pryc && c.vynor < 0.1) c.vynor = 0.05; // čeká dole, až se hlava zase ukáže
  }
}
// kdo a čím zaútočí
function utoky(k, e, L, d, dt, zlost) {
  const h = e.hl;
  for (const c of L) {
    const dx = k.x - c.x,
      dz = k.z - c.z,
      q = Math.hypot(dx, dz);
    if (c.poza === 'klid') {
      c.uhel += Math.atan2(Math.sin(Math.atan2(dx, dz) - c.uhel), Math.cos(Math.atan2(dx, dz) - c.uhel)) * Math.min(1, dt * 4);
      c.cd -= dt;
      // utekl moc daleko: potopí se a vynoří blíž
      c.daleko = q > 11.5 ? (c.daleko || 0) + dt : 0;
      if (c.daleko > 1.6 && !c.pryc && mistoVeVode(k, 4.6, 8, 0.5, () => true)) (c.pryc = 'zpet'), (c.daleko = 0);
    }
  }
  if (G.konec) return;
  virKrok(k, e, dt, d);
  if ((h.cd -= dt) <= 0) {
    const volna = L.filter(c => c.poza === 'klid' && c.cd <= 0 && c.vynor >= 1 && !c.pryc && Math.hypot(k.x - c.x, k.z - c.z) < c.delka - 1.5);
    if (volna.length && L.filter(c => c.plan && c.plan.length).length < (zlost ? 3 : 2) && !h.drzi) {
      const c = volna[(Math.random() * volna.length) | 0],
        moz = ['plesk', 'plesk', 'svih', 'svih', 'stisk'].filter(j => j !== h.posl && (j !== 'stisk' || k.boj.takt(e, 9, 'stisk?'))),
        co = moz[(Math.random() * moz.length) | 0] || 'plesk';
      h.posl = co;
      c.uhel = Math.atan2(k.x - c.x, k.z - c.z);
      c.plan = UTOKY[co](k, c, e);
      poza(c, c.plan[0][0]);
      c.cd = nah(2.2, 3.6);
      h.cd = zlost ? nah(0.7, 1.2) : nah(1.1, 1.8);
      if (Math.random() < 0.5) zvuk('skret_rev', { ...e, vyska: 0.3, sila: 1.5 });
    } else h.cd = 0.3;
  }
  // kouzla těla: chrlí vodu, hází balvany ode dna, roztočí vír
  if ((h.kcd -= dt) <= 0 && !h.drzi) {
    h.kcd = zlost ? nah(5, 7) : nah(7, 9);
    const co = h.kouzlo === 'vir' || !k.boj.naVode(k.x, k.z) ? (Math.random() < 0.5 ? 'strikot' : 'balvany') : 'vir';
    h.kouzlo = co;
    if (co === 'vir') {
      h.vir = 3.2;
      k.boj.hlaska(k, e, 'Vír! Utíkej od něj!');
      zvuk('vlna_ohne', { ...e, vyska: 0.4, sila: 2 });
    } else if (co === 'strikot') strikot(k, e, 7);
    else balvany(k, e);
  }
}
function strikot(k, e, n) {
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < n; i++) strelNa(k, e, { v: 15 + r * 3, vys: 5.6, vpred: 1, uhel: (i / (n - 1) - 0.5) * 1.1 + r * 0.08, tiha: 13, r: 0.34, dmg: 75, b: VODA, zivot: 4, za: r * 0.5 + i * 0.03, volne: true, poDopadu: s => splouch(k, s.x, s.z, 0.35) });
  zvuk('vlna_ohne', { ...e, vyska: 0.75, sila: 1.4 });
}
function balvany(k, e) {
  k.boj.hlaska(k, e, 'Hází balvany!');
  for (let i = 0; i < 4; i++) {
    const x = k.x + (i ? nah(-6, 6) : k.vx * 0.4),
      z = k.z + (i ? nah(-6, 6) : k.vz * 0.4),
      T = 1.5 + i * 0.28,
      x0 = e.x + nah(-6, 6),
      z0 = e.z + nah(-3, 3);
    hrozbaNa(k.boj, x, z, 2.3, T, 175, { otres: true });
    strel(k.boj, { x: x0, y: 5, z: z0, vx: (x - x0) / T, vy: (-5 + 7 * T * T) / T, vz: (z - z0) / T, tiha: 14, r: 0.85, dmg: 0, b: HNEDA, zivot: T, volne: true });
  }
}
// vír táhne k tlamě a na konci vybuchne vlnou, kterou je třeba přeskočit
function virKrok(k, e, dt, d) {
  const h = e.hl;
  if (!(h.vir > 0)) return;
  h.vir -= dt;
  const v = k.y > 1 ? 1.6 : k.dash > 0 ? 0 : 4.6;
  if (d > e.T.tl + 1 && d < 26) {
    k.x += ((e.x - k.x) / d) * v * dt;
    k.z += ((e.z - k.z) / d) * v * dt;
  }
  if ((h.kruh -= dt) <= 0) {
    h.kruh = nizka() ? 0.09 : 0.045;
    const u = Math.random() * 6.283,
      r = nah(7, 17);
    strel(k.boj, { x: e.x + Math.sin(u) * r, y: 0.15, z: e.z + Math.cos(u) * r, vx: -Math.sin(u) * 6 + Math.cos(u) * 11, vy: 0, vz: -Math.cos(u) * 6 - Math.sin(u) * 11, r: 0.16, dmg: 0, b: PENA, zivot: 0.8, smouha: 0.12 });
  }
  if (h.vir <= 0) {
    prstenec(k, e, { v: 12, max: 24, dmg: 150, b: VODA });
    splouch(k, e.x, e.z, 2.6);
    k.otres = Math.max(k.otres, 0.7);
  }
}
// smrt: hlava klesá do hlubiny a chapadla s ní
export function hlidacUmira(k, e, dt) {
  const h = e.hl;
  if (h && !h.konec) {
    h.konec = true;
    if (h.drzi) pust(k, e, true);
    for (const c of k.boj.chapadla) {
      c.plan = null;
      c.pryc = 'smrt';
      poza(c, 'agonie');
      if (c.e && c.e.hp > 0) c.e.hp = 0;
    }
    splouch(k, e.x, e.z, 3.4);
  }
  e.huba = Math.max(0.3, 1 - e.smrtT * 0.3);
  e.blany = Math.max(0, 1 - e.smrtT * 0.4);
  e.pad = Math.min(0.32, e.smrtT * 0.12);
  e.y -= dt * (0.4 + e.smrtT * 0.55);
  if (k.boj.takt(e, 0.35, 'bubliny') && e.y > -8) splouch(k, e.x + nah(-4, 4), e.z + nah(-4, 4), 0.8);
}
