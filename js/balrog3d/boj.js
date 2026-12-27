/* Boj v kole Balrog 3D: skřeti (běh, sek, odhození, smrt), vlny a zásahy Balroga. Životy, měřič ohně, kombo, skóre a nabíjení
   jsou společné s ostatními akčními koly (G v js/erebor/souboj.js), poškození a pravidla podle Angmaru (js/angmar/zasahy.js).
   Míry v metrech. Obtížnost se ladí v tabulkách VLNY a SKRET. */
import { G, text, zBmax, zranBalroga } from '../erebor/souboj.js';
import { dosahBice, prstenPoskozeni } from '../ucet/staty-boje.js';
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { dosahOhne, sireOhne } from './plamen.js';
import { MAX_SKRETU } from './sin.js';
import { zvuk } from './zvuky.js';

export const VLNY = [6, 10, 15, 20, 28]; // skřetů ve vlnách
const SKRET = { hp: 100, hpVlna: 25, v: 3.5, dmg: 8, body: 100, dosah: 2.2, sek: 0.85, cd: 1.1 };
const NARAZ = () => (S.LQ || matchMedia('(pointer:coarse)').matches ? 22 : MAX_SKRETU - 6), // nejvíc živých najednou
  PAUZA = 2.6, // s mezi vlnami
  BIC_DOSAH = 3.7, // m kolem Balroga
  LANO_DOSAH = 9,
  VLNA_DOSAH = 9;

export const novyBoj = D => ({
  D,
  nep: [],
  vlna: 0, // pořadí vlny od 1
  celkem: 0,
  cekaji: 0, // kolik skřetů téhle vlny ještě nepřišlo
  zabito: 0,
  pauza: 1.2,
  dalsi: 0,
  napis: '',
  napisT: 0,
  drzi: null // skřet na nataženém biči
});
function novaVlna(b) {
  b.vlna++;
  b.celkem = b.cekaji = Math.max(1, Math.round(VLNY[b.vlna - 1] * pr('pocet')));
  b.zabito = 0;
  b.dalsi = 0;
  b.napis = b.vlna === VLNY.length ? 'Poslední vlna' : 'Vlna ' + b.vlna + ' / ' + VLNY.length;
  b.napisT = 2.4;
  zvuk(b.vlna === VLNY.length ? 'posledni_vlna' : 'vlna_zacina');
  S.hudbaTempo = b.vlna === VLNY.length ? 1.06 : 1;
}
function prijde(b) {
  const [x, z] = b.D.brany[Math.floor(Math.random() * b.D.brany.length)],
    stranou = (Math.random() - 0.5) * 2,
    r = Math.hypot(x, z);
  b.cekaji--;
  b.nep.push({
    x: x + (-z / r) * stranou,
    y: 0,
    z: z + (x / r) * stranou,
    uhel: Math.atan2(-x, -z),
    hp: SKRET.hp + SKRET.hpVlna * b.vlna,
    v: SKRET.v * (0.85 + Math.random() * 0.4) * pr('rychlost'),
    faze: Math.random() * 6,
    beh: 0,
    utok: -1,
    sek: 0, // 0–1 průběh seku pro kreslení
    zasah: false,
    cd: Math.random() * 0.5,
    stun: 0,
    ox: 0, // odhození (m/s)
    oz: 0,
    pritah: 0,
    hit: 0,
    hori: 0,
    pal: 0,
    palS: 0,
    pad: 0,
    smrtT: -1,
    prek: null, // překážka, kterou právě obchází, a z které strany
    strana: 1,
    stoji: 0 // s, jak dlouho se nemůže hnout
  });
}
// směr k Balrogovi; stojí-li v cestě sloup, míří na jeho okraj (stranu si drží, dokud ho neobejde)
function cesta(D, e, dx, dz, d) {
  const u = Math.atan2(dx, dz);
  let nej = null,
    nl = 0,
    na = Math.min(d, 5);
  for (const p of D.kruhy) {
    const x = p[0] - e.x,
      z = p[1] - e.z,
      a = (x * dx + z * dz) / d,
      l = (x * dz - z * dx) / d;
    if (a < 0 || a - p[2] > na || Math.abs(l) > p[2] + 0.55) continue;
    na = a - p[2];
    nej = p;
    nl = l;
  }
  if (nej !== e.prek) {
    e.prek = nej;
    e.strana = nl > 0 ? -1 : 1;
  }
  if (!nej) return u;
  const x = nej[0] - e.x,
    z = nej[1] - e.z;
  return Math.atan2(x, z) + e.strana * Math.asin(Math.min(1, (nej[2] + 0.6) / Math.hypot(x, z)));
}
// vytlačí z překážky a drží v síni
export function mimoPrekazky(D, o, r, vyska = 0) {
  for (const [x, z, kr] of D.kruhy) {
    if (kr < 1.2 && vyska > 1.2) continue; // kameny a ohniště přeskočí
    const dx = o.x - x,
      dz = o.z - z,
      m = kr + r,
      d2 = dx * dx + dz * dz;
    if (d2 >= m * m) continue;
    const d = Math.sqrt(d2) || 0.01;
    o.x = x + (dx / d) * m;
    o.z = z + (dz / d) * m;
  }
  const h = Math.hypot(o.x, o.z),
    max = D.polomer - 0.7 - r;
  if (h > max) {
    o.x *= max / h;
    o.z *= max / h;
  }
}
const nad = (k, e, v = 1.9) => k.naObraz(e.x, e.y + v, e.z);
const napis = (k, e, s, barva, vys = 0) => {
  const [x, y] = nad(k, e);
  text(x, y - vys, s, barva);
};
export function zranE(k, e, n, tise = false) {
  if (e.hp <= 0 || G.konec) return 0;
  n *= (1 + ((S.UP && S.UP.poskozeni) | 0) * 0.05) * prstenPoskozeni();
  if (Math.random() < ((S.UP && S.UP.kriticky) | 0) * 0.01) {
    n *= 5;
    napis(k, e, 'KRITICKÝ ZÁSAH!', '#ff3a1a', 34);
    zvuk('kriticky', e);
  }
  e.hp -= n;
  e.hit = 0.15;
  if (!tise) napis(k, e, '−' + Math.round(n), '#ffb060');
  if (e.hp <= 0) {
    G.skore += SKRET.body * (1 + 0.1 * (Math.min(15, Math.max(1, G.bicKombo)) - 1));
    k.boj.zabito++;
    e.hp = 0;
    e.smrtT = 0;
    e.utok = -1;
    zvuk('skret_smrt', e);
  }
  return n;
}
const odhod = (k, e, sila) => {
  const dx = e.x - k.x,
    dz = e.z - k.z,
    d = Math.hypot(dx, dz) || 1;
  e.ox = (dx / d) * sila;
  e.oz = (dz / d) * sila;
  e.utok = -1;
};
const zivi = k => k.boj.nep.filter(e => e.hp > 0);
const daleko = (k, e) => Math.hypot(e.x - k.x, e.z - k.z);
// nejbližší skřet do vzdálenosti; přednost má ten, na kterého Balrog kouká
export function nejblizsi(k, dosah) {
  let nej = null,
    dn = 1e9;
  for (const e of zivi(k)) {
    const d = daleko(k, e);
    if (d > dosah) continue;
    const c = Math.cos(Math.atan2(e.x - k.x, e.z - k.z) - k.uhel),
      v = d + (1 - c) * 3;
    if (v < dn) {
      dn = v;
      nej = e;
    }
  }
  return nej;
}
// bič (E): kruh kolem těla
export function bojBic(k) {
  if (k.y > 3.2) return;
  const dr = BIC_DOSAH * dosahBice();
  let trefa = false;
  for (const e of zivi(k)) {
    if (daleko(k, e) > dr) continue;
    if (!trefa) {
      trefa = true;
      G.bicKombo++;
      G.bicKomboMax = Math.max(G.bicKomboMax, G.bicKombo);
      G.bicT = 0;
    }
    zvuk('zasah', e);
    zranE(k, e, 100);
    odhod(k, e, 9);
    e.stun = Math.max(e.stun, 0.45);
    G.zar = Math.min(100, G.zar + 4);
  }
  if (!trefa) return;
  k.otres = Math.max(k.otres, 0.25);
  if (G.bicKombo >= 2) text(k.bTelo[0], k.bTelo[1] - 50, 'Kombo ' + G.bicKombo + '×', '#ffd24a');
}
// natažený bič (Q): chytí nejbližšího, přitáhne a omráčí; toho u těla vysaje a Balrogovi přidá životy
export function bojLano(k) {
  const e = nejblizsi(k, LANO_DOSAH * dosahBice());
  if (!e) return false;
  k.boj.drzi = e;
  e.utok = -1;
  e.stun = Math.max(e.stun, 1.8);
  if (daleko(k, e) < 3) {
    zranE(k, e, 100);
    G.zB = Math.min(zBmax(), G.zB + 100);
    text(k.bTelo[0], k.bTelo[1] - 60, '+ životy', '#ff6a6a');
  } else {
    zranE(k, e, 60);
    napis(k, e, 'Přitažen!', '#ffe680', 30);
  }
  zvuk('zasah', e);
  if (daleko(k, e) < 3) zvuk('leceni');
  e.pritah = 0.7;
  k.otres = Math.max(k.otres, 0.3);
  return true;
}
// ohnivá vlna z plného měřiče
export function bojVlna(k) {
  for (const e of zivi(k)) {
    if (daleko(k, e) > VLNA_DOSAH) continue;
    zranE(k, e, 300);
    odhod(k, e, 15);
    e.stun = Math.max(e.stun, 1.2);
    e.hori = 1;
  }
  k.vlna = { x: k.x, z: k.z, r: 0.5, v: 0, dosah: VLNA_DOSAH };
  k.otres = 0.9;
}
// dopad z výšky (m)
export function bojDopad(k, vyska) {
  const n = (vyska - 0.9) * 70;
  if (n < 5) return;
  let trefa = false;
  for (const e of zivi(k)) {
    if (daleko(k, e) > 3) continue;
    zranE(k, e, n);
    odhod(k, e, 6);
    e.stun = Math.max(e.stun, 0.5);
    trefa = true;
  }
  if (trefa) k.otres = Math.max(k.otres, 0.5);
}
// oheň z tlamy: kužel před Balrogem, zraňuje po 0,12 s (čísla se sčítají, ať jich není plná obrazovka)
export function bojOhen(k, dt) {
  const s = Math.sin(k.uhel),
    c = Math.cos(k.uhel),
    d = dosahOhne() + 1.4;
  for (const e of zivi(k)) {
    const dx = e.x - k.x,
      dz = e.z - k.z,
      a = dx * s + dz * c;
    if (a < 0.2 || a > d || k.y > 4 || Math.abs(dx * c - dz * s) > 0.7 + a * 0.24 * sireOhne()) continue;
    e.hori = 1;
    if ((e.pal += dt) < 0.12) continue;
    e.pal = 0;
    e.palS += zranE(k, e, 18, true);
    if (e.palS > 70 || e.hp <= 0) {
      napis(k, e, '−' + Math.round(e.palS), '#ff9a40');
      e.palS = 0;
    }
  }
}

export function bojKrok(k, dt) {
  const b = k.boj,
    { nep, D } = b;
  b.napisT = Math.max(0, b.napisT - dt);
  if (!G.konec) {
    if (b.pauza > 0) {
      if ((b.pauza -= dt) <= 0) novaVlna(b);
    } else if (b.cekaji > 0) {
      if ((b.dalsi -= dt) <= 0 && zivi(k).length < NARAZ() && nep.length < MAX_SKRETU) {
        prijde(b);
        b.dalsi = 0.28;
      }
    } else if (b.zabito >= b.celkem) {
      if (b.vlna >= VLNY.length) {
        G.konec = 'vyhra';
        zvuk('vyhra');
        S.hudbaTempo = 1;
      } else {
        b.pauza = PAUZA;
        zvuk('vlna_hotova');
      }
    }
  }
  if (b.drzi && (b.drzi.hp <= 0 || b.drzi.pritah <= 0)) b.drzi = null;
  for (let i = nep.length - 1; i >= 0; i--) {
    const e = nep[i];
    e.hit = Math.max(0, e.hit - dt);
    e.hori = Math.max(0, e.hori - dt * (e.hp > 0 ? 2.2 : 0.6));
    e.x += e.ox * dt;
    e.z += e.oz * dt;
    const brzda = Math.exp(-dt * 6);
    e.ox *= brzda;
    e.oz *= brzda;
    if (e.hp <= 0) {
      // spadne na záda, chvíli leží a propadne se do země
      e.smrtT += dt;
      e.pad = Math.min(1, Math.pow(e.smrtT / 0.42, 2));
      e.beh = e.sek = 0;
      if (e.smrtT > 1.3) e.y -= dt * 0.7;
      if (e.y < -0.7) nep.splice(i, 1);
      else mimoPrekazky(D, e, 0.35);
      continue;
    }
    const x0 = e.x,
      z0 = e.z;
    const dx = k.x - e.x,
      dz = k.z - e.z,
      d = Math.hypot(dx, dz) || 0.01;
    let jde = 0;
    e.cd = Math.max(0, e.cd - dt);
    if (e.pritah > 0) {
      e.pritah -= dt;
      const kus = Math.max(0, d - 2) * Math.min(1, dt * 8);
      e.x += (dx / d) * kus;
      e.z += (dz / d) * kus;
    }
    if (e.stun > 0) e.stun -= dt;
    else {
      const r = (e.utok < 0 && d > SKRET.dosah ? cesta(D, e, dx, dz, d) : Math.atan2(dx, dz)) - e.uhel;
      e.uhel += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, dt * 9);
      if (e.utok >= 0) {
        // napřáhne se a pak sekne: jde uhnout nebo vyskočit
        e.utok += dt / SKRET.sek;
        if (e.utok >= 0.48 && !e.svist) {
          e.svist = true;
          zvuk('skret_sek', e);
        }
        if (e.utok >= 0.62 && !e.zasah) {
          e.zasah = true;
          if (d < SKRET.dosah + 0.4 && k.y < 1.1) {
            const bylo = G.zB;
            zranBalroga(SKRET.dmg, k.bTelo);
            if (G.zB < bylo) k.otres = Math.max(k.otres, 0.35);
          } else if (G.nezr > 0 && k.uskok && d < SKRET.dosah * 1.7) {
            G.zar = 100;
            zvuk('uskok');
            text(k.bTelo[0], k.bTelo[1] - 60, 'Dokonalý úskok!', '#ffd24a');
          }
        }
        if (e.utok >= 1) {
          e.utok = -1;
          e.cd = SKRET.cd * (0.8 + Math.random() * 0.8);
        }
      } else if (G.konec) jde = 0;
      else if (d > SKRET.dosah - 0.25) jde = 1;
      else if (e.cd <= 0) {
        e.utok = 0;
        e.zasah = false;
        e.svist = false;
        if (Math.random() < 0.45) zvuk('skret_rev', e);
      }
      if (jde) {
        e.x += Math.sin(e.uhel) * e.v * dt;
        e.z += Math.cos(e.uhel) * e.v * dt;
      }
    }
    e.sek = e.utok >= 0 ? e.utok : 0;
    e.beh += (jde - e.beh) * Math.min(1, dt * 9);
    e.faze = (e.faze + dt * e.v * 2.6) % (Math.PI * 200);
    // rozestupy, ať nestojí v sobě ani v Balrogovi
    for (let j = 0; j < i; j++) {
      const f = nep[j],
        x = e.x - f.x,
        z = e.z - f.z,
        q = x * x + z * z;
      if (f.hp <= 0 || q > 0.81 || q < 1e-6) continue;
      const l = Math.sqrt(q),
        p = ((0.9 - l) / l) * 0.5 * Math.min(1, dt * 12);
      e.x += x * p;
      e.z += z * p;
      f.x -= x * p;
      f.z -= z * p;
    }
    if (d < 1.3 && k.y < 1.5) {
      e.x -= (dx / d) * (1.3 - d);
      e.z -= (dz / d) * (1.3 - d);
    }
    if (e.stoji < 2.5) mimoPrekazky(D, e, 0.35);
    // uvázl: zkusí druhou stranu, po chvíli překážkou projde
    if (jde && Math.hypot(e.x - x0, e.z - z0) < e.v * dt * 0.3) {
      const pred = e.stoji;
      e.stoji += dt;
      if (pred < 0.8 && e.stoji >= 0.8) e.strana *= -1;
    } else e.stoji = e.stoji > 2.5 && e.stoji < 3.5 ? e.stoji + dt : 0;
  }
  const zbyva = b.celkem - b.zabito;
  G.pravy = {
    podil: b.celkem ? zbyva / b.celkem : 0,
    vlna: b.vlna,
    vln: VLNY.length,
    zbyva
  };
}
