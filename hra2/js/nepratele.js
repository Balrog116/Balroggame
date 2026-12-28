/* Pohyby nepřátel: z postoje, útoku a toho, co se tělu děje, spočítá cílovou pózu a každý kloub se k ní žene jako pružina –
   má váhu, dokmitne a na ránu odpoví podle toho, odkud přišla. Útoky a pózy jsou v utoky.js, výsledek kreslí sin.js. */
import { DUPNUTI, KLEK, KRYT, LET, NA_KOLENOU, OTOCKA, POZA, STRACH, UHYB, VSTAVA } from './utoky.js';
export { POZA };
const hladce = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x));
const C = new Float32Array(POZA); // póza, ke které tělo míří
const dej = (i, x) => (C[i] += x);
const smichej = (Q, w) => {
  for (let j = 0; j < OTOCKA; j++) C[j] += (Q[j] - C[j]) * w;
};
// přimíchá klíčové pózy v čase t vahou w; do první pózy a z poslední se přechází z postoje
// rany = kdy útok zasáhne: do rány se čepel rozjíždí a je nejrychlejší těsně před ní, jinak pohyb plyne
function klice(K, t, w, rany) {
  let i = 0;
  while (i < K.length && K[i][0] < t) i++;
  const a = K[Math.max(0, i - 1)],
    b = K[Math.min(K.length - 1, i)],
    m = a === b ? 0 : (t - a[0]) / (b[0] - a[0]);
  let s = m * m * (3 - 2 * m);
  if (rany) for (const r of rany) if (r > a[0] && r <= b[0] + 0.03) s = Math.pow(m, 2.3);
  for (let j = 0; j < POZA; j++) C[j] += (a[1][j] + (b[1][j] - a[1][j]) * s - C[j]) * (j === OTOCKA ? 1 : w);
}
function postoj(e, cas) {
  const f = e.faze,
    b = e.beh * (1 - 0.5 * (e.kr || 0)), // když krouží, drží střeh a jen přešlapuje
    st = 1 - b,
    dych = Math.sin(cas * 2.1 + e.x),
    post = e.T && e.T.postoj,
    typ = post === 'troll' ? -1 : e.typ;
  C.fill(0);
  if (POSTOJE[post]) return POSTOJE[post](e, cas, f, b, st, dych);
  // běh: nohy, protipohyb trupu, houpání
  const s = Math.sin(f),
    c = Math.cos(f);
  dej(10, -0.95 * s * b);
  dej(11, 0.95 * s * b);
  dej(12, (0.18 + 1.15 * Math.max(0, c)) * b);
  dej(13, (0.18 + 1.15 * Math.max(0, -c)) * b);
  dej(14, 0.07 * Math.abs(c) * b);
  dej(0, 0.05 * dych * st);
  dej(3, 0.08 * Math.sin(cas * 1.3 + e.z) - 0.12 * b);
  if (e.T && e.T.plast) {
    // dlouhé roucho: spíš pluje, než běží
    for (const i of [10, 11, 12, 13]) C[i] *= 0.45;
    dej(14, 0.03 * Math.sin(cas * 2 + e.x));
  }
  if (typ < 0) {
    // troll: těžká kolébavá chůze, ve stoje funí a pohupuje kyjem
    const h = Math.sin(cas * 1.4);
    dej(0, 0.28 * b + 0.12 * st);
    dej(1, 0.24 * s * b + 0.08 * h * st);
    dej(2, 0.12 * c * b + 0.05 * h * st);
    dej(3, -0.18);
    dej(4, 0.5 * s * b + 0.12 * h * st);
    dej(5, -0.18);
    dej(6, -0.55 * s * b - 0.1 * h * st);
    dej(7, 0.2);
    dej(10, 0.2 * st);
    dej(11, -0.25 * st);
    dej(12, 0.2 * st);
    dej(13, 0.35 * st);
    dej(14, -0.02 * st);
    if (e.hrozi > 0) {
      // zařve a bije se do prsou
      const w = Math.min(1, e.hrozi * 4) * st;
      dej(0, -0.35 * w);
      dej(3, 0.25 * w);
      dej(6, (-0.75 + 0.35 * Math.sin(cas * 16)) * w);
      dej(7, -0.9 * w);
      dej(9, -0.7 * w);
      dej(4, -0.9 * w);
      dej(5, -0.7 * w);
    }
    return;
  }
  dej(1, 0.2 * s * b);
  dej(2, 0.06 * c * b + 0.1 * (e.kr || 0) * e.strana);
  if (e.klid) {
    // obchodník: stojí klidně, zbraně dole
    dej(4, 0.1 + 0.03 * dych);
    dej(6, 0.1 - 0.03 * dych);
    dej(8, 0.75);
    dej(9, 0.75);
    return;
  }
  // bojový postoj na místě: pokrčená kolena, přešlapuje
  const pre = Math.sin(cas * 3.2 + e.strana * 2 + e.x) * st;
  dej(10, (0.28 + 0.05 * pre) * st);
  dej(11, (-0.42 + 0.05 * pre) * st);
  dej(12, 0.28 * st);
  dej(13, 0.5 * st);
  dej(14, (-0.06 + 0.012 * pre) * st);
  dej(2, 0.05 * pre);
  if (typ === 0) {
    // štít před tělem, meč připravený u ramene
    dej(0, 0.3 * b + 0.14 * st);
    dej(1, -0.3 * st);
    dej(4, 0.5 * s * b + 0.35 * st + 0.06 * dych);
    dej(8, -0.75 * st - 0.35 * b);
    dej(6, -0.2 - 0.12 * s * b);
    dej(7, -0.35);
  } else if (typ === 1) {
    // sekera v obou rukách, při běhu přes prsa
    dej(0, 0.34 * b + 0.12 * st);
    dej(1, -0.35 * st);
    for (const i of [4, 6]) dej(i, 0.12 * s * b + 0.05 * dych - 0.12);
    for (const i of [8, 9]) dej(i, -0.35 * b - 0.12 * st);
  } else {
    // přikrčený, dýky roztažené do stran
    dej(0, 0.5 * b + 0.36 * st);
    dej(3, -0.35);
    dej(4, 0.35 * b * (1 + s) + 0.1 * st + 0.08 * pre);
    dej(5, -0.4);
    dej(6, 0.35 * b * (1 - s) + 0.1 * st - 0.08 * pre);
    dej(7, 0.4);
    dej(8, -0.2);
    dej(9, -0.2);
  }
  if (e.hrozi > 0) {
    // mezi ranami vyhrožuje: tluče do štítu, mává sekerou, šermuje dýkami
    const w = Math.min(1, e.hrozi * 4) * st,
      r = Math.sin(cas * 15);
    if (typ === 0) {
      dej(5, 1.0 * w);
      dej(4, (-0.75 + 0.3 * r) * w);
      dej(7, -0.35 * w);
    } else if (typ === 1) for (const i of [4, 6]) dej(i, (-1.5 + 0.2 * r) * w);
    else {
      dej(4, (-0.5 + 0.35 * r) * w);
      dej(6, (-0.5 - 0.35 * r) * w);
    }
    dej(3, -0.25 * w);
  }
}

// postoje těl, která nejsou člověk ani skřet
const POSTOJE = {
  nic() {},
  // Hlídač ve vodě: dolní pysk a blány po stranách (hlidac.js)
  hlidac(e, cas) {
    const v = e.blany || 0;
    dej(0, 0.03 * Math.sin(cas * 1.1));
    dej(2, 0.05 * Math.sin(cas * 0.7));
    dej(3, 0.5 * (e.huba || 0));
    dej(4, 0.75 * v + 0.08 * Math.sin(cas * 3.1));
    dej(6, 0.75 * v + 0.08 * Math.sin(cas * 2.9 + 1));
  },
  // lučištník a kopiník stojí jako lidé, jen jinak drží zbraň
  luk(e, cas, f, b, st, dych) {
    nohy(f, b, st, e, cas);
    dej(0, 0.2 * b + 0.05 * st);
    dej(1, -0.35 * st);
    dej(4, 0.45 * Math.sin(f) * b + 0.3 * st + 0.04 * dych);
    dej(8, -0.3);
    dej(6, 0.15 - 0.15 * Math.sin(f) * b);
    dej(9, 0.25);
  },
  kopi(e, cas, f, b, st, dych) {
    nohy(f, b, st, e, cas);
    dej(0, 0.28 * b + 0.12 * st);
    dej(1, -0.4 * st);
    dej(4, 0.2 + 0.05 * dych);
    dej(8, -0.25);
    dej(6, -0.15);
    dej(7, -0.3);
    if (e.hrozi > 0) dej(4, (-0.25 + 0.2 * Math.sin(cas * 12)) * Math.min(1, e.hrozi * 4) * st);
  },
  zver(e, cas, f, b, st, dych) {
    const v = [0, 0.7, 3.3, 4.0]; // cval: přední pár, zadní pár
    dej(4, -0.85 * Math.sin(f + v[0]) * b);
    dej(6, -0.85 * Math.sin(f + v[1]) * b);
    dej(8, (0.15 + 0.95 * Math.max(0, Math.cos(f + v[0]))) * b);
    dej(9, (0.15 + 0.95 * Math.max(0, Math.cos(f + v[1]))) * b);
    dej(10, -0.8 * Math.sin(f + v[2]) * b);
    dej(11, -0.8 * Math.sin(f + v[3]) * b);
    dej(12, (0.1 + 0.8 * Math.max(0, Math.cos(f + v[2]))) * b);
    dej(13, (0.1 + 0.8 * Math.max(0, Math.cos(f + v[3]))) * b);
    dej(0, 0.13 * Math.sin(f + 1) * b + 0.02 * dych * st);
    dej(14, 0.07 * Math.sin(f + 2.2) * b);
    dej(3, 0.12 * b - 0.1 * Math.sin(f + 1) * b + (0.1 + 0.07 * Math.sin(cas * 1.7 + e.z)) * st);
    dej(1, 0.12 * Math.sin(cas * 0.9 + e.x) * st);
    if (e.hrozi > 0) dej(3, -0.35 * Math.min(1, e.hrozi * 4) * st);
  },
  olifant(e, cas, f, b, st, dych) {
    for (const [i, j, p] of [[4, 8, 0], [6, 9, Math.PI], [10, 12, Math.PI + 0.6], [11, 13, 0.6]]) {
      dej(i, -0.38 * Math.sin(f + p) * b);
      dej(j, 0.45 * Math.max(0, Math.cos(f + p)) * b);
    }
    dej(2, 0.05 * Math.sin(f) * b);
    dej(3, 0.1 * Math.sin(cas * 1.1 + e.x) + 0.05 * dych);
    dej(1, 0.1 * Math.sin(cas * 0.7) * st);
  },
  pavouk(e, cas, f, b, st, dych) {
    const g = f * 1.6;
    dej(5, 0.32 * Math.sin(g) * b);
    dej(7, 0.32 * Math.sin(g + 2.6) * b);
    dej(4, -0.18 * Math.max(0, Math.cos(g)) * b);
    dej(6, -0.18 * Math.max(0, Math.cos(g + 2.6)) * b);
    dej(10, 0.3 * Math.sin(g + 1.6) * b);
    dej(11, 0.3 * Math.sin(g + 4.4) * b);
    dej(14, 0.02 * Math.sin(cas * 2.3 + e.x) + 0.02 * Math.abs(Math.sin(g)) * b);
    dej(3, 0.06 * Math.sin(cas * 5 + e.z) * st);
    if (e.hrozi > 0) {
      const w = Math.min(1, e.hrozi * 4) * st;
      dej(0, -0.25 * w);
      dej(4, (-0.7 + 0.15 * Math.sin(cas * 14)) * w);
      dej(6, (-0.7 - 0.15 * Math.sin(cas * 14)) * w);
    }
  },
  // drak na zemi drží křídla napůl složená, ve vzduchu (e.y) mává
  drak(e, cas, f, b, st, dych) {
    const l = Math.min(1, e.y / 2),
      m = Math.sin(cas * 5.2);
    dej(10, -0.55 * Math.sin(f) * b * (1 - l) + 0.7 * l);
    dej(11, 0.55 * Math.sin(f) * b * (1 - l) + 0.7 * l);
    dej(12, (0.55 * Math.max(0, Math.cos(f)) * b) * (1 - l) + 0.5 * l);
    dej(13, (0.55 * Math.max(0, -Math.cos(f)) * b) * (1 - l) + 0.5 * l);
    dej(14, 0.03 * Math.abs(Math.cos(f)) * b);
    for (const [r, o] of [[4, 8], [6, 9]]) {
      dej(r, (0.42 + 0.05 * dych) * (1 - l) + 0.75 * m * l);
      dej(o, -0.55 * (1 - l) + 0.35 * Math.sin(cas * 5.2 - 0.9) * l);
    }
    dej(3, 0.1 * Math.sin(cas * 1.2) * st + 0.12 * b);
    dej(1, 0.14 * Math.sin(cas * 0.8) * st + 0.08 * Math.sin(f) * b);
    dej(0, 0.03 * dych);
    if (e.hrozi > 0) dej(3, -0.45 * Math.min(1, e.hrozi * 4) * st);
  },
  truhla(e) {
    dej(3, e.viko || 0); // víko se otevírá dozadu
  },
  strom(e, cas, f, b, st, dych) {
    dej(10, -0.3 * Math.sin(f) * b);
    dej(11, 0.3 * Math.sin(f) * b);
    dej(0, 0.12 * b + 0.04 * dych);
    dej(2, 0.09 * Math.sin(f) * b + 0.05 * Math.sin(cas * 0.9 + e.x) * st);
    dej(4, 0.15 * Math.sin(cas * 1.1 + e.z));
    dej(6, 0.15 * Math.sin(cas * 1.3 + e.x));
  }
};
// nohy a houpání člověka v běhu, na místě pokrčený postoj
function nohy(f, b, st, e, cas) {
  const s = Math.sin(f),
    c = Math.cos(f),
    pre = Math.sin(cas * 3 + e.x) * st;
  dej(10, -0.9 * s * b + 0.25 * st);
  dej(11, 0.9 * s * b - 0.35 * st);
  dej(12, (0.18 + 1.1 * Math.max(0, c)) * b + 0.2 * st);
  dej(13, (0.18 + 1.1 * Math.max(0, -c)) * b + 0.4 * st);
  dej(14, 0.07 * Math.abs(c) * b + (-0.05 + 0.01 * pre) * st);
  dej(1, 0.18 * s * b);
  dej(3, 0.07 * Math.sin(cas * 1.3 + e.z) - 0.1 * b);
}

// ---- váha těla ----
// jak rychle se klouby ženou za cílem (1/s): trup je těžký, předloktí a kolena švihnou
const TUHOST = [17, 19, 15, 15, 26, 24, 24, 22, 30, 28, 25, 25, 30, 30, 19, 17, 34],
  TLUMENI = 0.66; // pod 1 = kousek přejede a vrátí se
const velikost = e => (e.T.velky ? 0.62 : e.T.boss ? 0.82 : e.T.mini ? 0.9 : 1);
// rána do těla: smer = kam ho tlačí (rad ve světě), sila 0–2,5
export function naraz(e, smer, sila) {
  if (!e.poV || e.T.stat) return;
  const V = e.poV,
    u = smer - e.uhel,
    vpred = Math.cos(u),
    bok = Math.sin(u),
    n = (e.T.hlidac ? 0.1 : 1) * sila * velikost(e) * (e.T.boss || e.T.velky ? 0.55 : 1) * (POSTOJE[e.T.postoj] ? 0.6 : 1),
    r = () => 0.6 + Math.random() * 0.8;
  V[0] += 11 * vpred * n;
  V[1] += 9 * bok * n * r() + 4 * n * e.strana * (r() - 0.6);
  V[2] += 6 * bok * n;
  V[3] += 13 * vpred * n * r();
  V[4] -= 9 * n * r();
  V[5] -= 6 * n * r();
  V[6] -= 8 * n * r();
  V[7] += 6 * n * r();
  V[12] += 9 * n * r();
  V[13] += 9 * n * r();
  V[14] -= 1.6 * n;
  V[15] += 2.4 * vpred * n;
}
/* ---- pády ----
   e.smrt = jak umírá: 0 na záda, 1 na kolena a na obličej, 2 zatočí se a svalí, 3 hoří a mává rukama */
export const LEZI = 0.55,
  VSTANE = 0.75; // s na zemi po vyhození a s vstávání
const DOBA = [0.45, 1.15, 0.7, 1.35];
export function vyberSmrt(e, zezadu, silne) {
  if (POSTOJE[e.T.postoj] && e.T.postoj !== 'luk' && e.T.postoj !== 'kopi') return 0;
  if (e.T.boss) return 1;
  if (e.vzlet >= 0 || e.pad > 0.3 || silne) return zezadu ? 1 : 0;
  if (e.hori > 0.4 && Math.random() < 0.6) return 3;
  return zezadu ? 1 : [0, 1, 2][Math.floor(Math.random() * 3)];
}
// jak moc tělo leží (0–1, záporné = na obličej); t = s od smrti
export function padSmrti(e) {
  const t = e.smrtT / (DOBA[e.smrt] * (e.T.boss ? 1.9 : 1)),
    od = [0, 0.55, 0.3, 0.6][e.smrt],
    q = Math.max(0, Math.min(1, (t - od) / (1 - od)));
  const p = q * q * (1 - 0.12 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 1) * 3)))); // dopadne a trochu se odrazí
  return (e.smrt === 1 || e.smrt === 3 ? -1 : 1) * Math.max(p, Math.abs(e.pad0 || 0) * (1 - q));
}
function umira(e, cas) {
  const boss = e.T.boss ? 1.9 : 1,
    t = e.smrtT / (DOBA[e.smrt] * boss),
    q = Math.abs(e.pad);
  if (e.smrt === 1) smichej(NA_KOLENOU, hladce(0, 0.32, t) * (1 - 0.8 * q));
  else if (e.smrt === 2) {
    smichej(LET, 0.7 * hladce(0, 0.3, t));
    C[OTOCKA] = e.strana * 2.6 * hladce(0, 1, t);
    dej(2, 0.4 * e.strana * hladce(0, 0.6, t));
    for (const i of [12, 13]) dej(i, 0.8 * hladce(0.1, 0.6, t));
    dej(14, -0.12 * hladce(0.1, 0.6, t));
  } else if (e.smrt === 3 && t < 0.75) {
    const w = 1 - hladce(0.55, 0.75, t);
    smichej(STRACH, 0.6 * w);
    dej(4, 0.9 * Math.sin(cas * 23) * w);
    dej(6, 0.9 * Math.cos(cas * 21) * w);
    dej(1, 0.6 * Math.sin(cas * 13) * w);
    dej(10, 0.7 * Math.sin(cas * 17) * w);
    dej(11, -0.7 * Math.sin(cas * 17) * w);
  }
  if (q > 0) {
    for (let j = 0; j < OTOCKA; j++) C[j] *= 1 - q;
    const zada = e.pad > 0;
    dej(1, 0.35 * e.strana * q);
    dej(3, (zada ? -0.3 : 0.25) * q);
    dej(4, (zada ? -1.1 : -1.9) * q);
    dej(5, -0.9 * q);
    dej(6, (zada ? -0.8 : -1.4) * q);
    dej(7, 0.9 * q);
    dej(e.strana > 0 ? 10 : 11, (zada ? -0.7 : -0.2) * q);
    dej(e.strana > 0 ? 12 : 13, (zada ? 1.0 : 0.5) * q);
  }
}

let predtim = 0;
// spočítá pózu všem; volá se jednou za snímek před kreslením. tempo < 1 = zpomalení a zastavení při ráně
export function pozy(nep, cas, tempo = 1) {
  const dt = Math.max(0, Math.min(0.05, cas - predtim)) * tempo;
  predtim = cas;
  for (const e of nep) {
    const nova = !e.poza,
      P = e.poza || (e.poza = new Float32Array(POZA)),
      V = e.poV || (e.poV = new Float32Array(POZA)),
      zvire = !!POSTOJE[e.T.postoj] && e.T.postoj !== 'luk' && e.T.postoj !== 'kopi',
      zije = e.hp > 0;
    postoj(e, cas);
    const utoci = e.utok >= 0 && e.druhUtoku;
    if (e.blok > 0 && zije && !utoci) smichej(KRYT[e.T.kryje] || KRYT.stit, Math.min(1, e.blok * 6));
    if (utoci) klice(e.druhUtoku.klice, e.utok, Math.min(hladce(0, 0.16, e.utok), 1 - hladce(0.86, 1, e.utok)), e.druhUtoku.rany);
    else if (e.dup >= 0) klice(DUPNUTI, e.sek / 0.62, hladce(0, 0.3, e.sek));
    if (e.strach > 0 && zije && !zvire) smichej(STRACH, 0.75 * Math.min(1, e.strach * 4));
    if (e.uskok > 0 && zije && !zvire) smichej(UHYB, Math.min(1, e.uskok * 8));
    if (e.leze > 0) {
      // skok z díry: ruce nahoru, nohy skrčené
      dej(4, -1.3);
      dej(6, e.typ === 1 ? -1.3 : -1.0);
      for (const i of [10, 11]) dej(i, -0.6);
      for (const i of [12, 13]) dej(i, 0.8);
    }
    if (e.rozbity > 0 && zije && !zvire) {
      // zlomený: klesne na koleno a lapá po dechu
      smichej(KLEK, Math.min(1, e.rozbity * 2));
      dej(0, 0.07 * Math.sin(cas * 5));
      dej(3, 0.06 * Math.sin(cas * 5 + 1));
    } else if (e.stun > 0 && zije && !(e.vzlet >= 0) && !(e.srazT >= 0)) {
      // omráčený: podlamují se mu kolena a ruce visí
      const w = Math.min(1, e.stun * 4);
      dej(0, 0.25 * w);
      dej(2, 0.16 * Math.sin(cas * 5.5 + e.x) * w);
      dej(1, 0.2 * Math.sin(cas * 4 + e.z) * w);
      dej(3, 0.4 * w);
      dej(4, 0.35 * w);
      dej(6, 0.35 * w);
      dej(12, 0.35 * w);
      dej(13, 0.25 * w);
      dej(14, -0.05 * w);
    }
    if (zije && e.vzlet >= 0 && !zvire) {
      smichej(LET, 0.9);
      dej(10, 0.6 * Math.sin(cas * 15 + e.x));
      dej(11, -0.6 * Math.sin(cas * 15 + e.x));
      dej(4, 0.5 * Math.sin(cas * 12));
    } else if (zije && e.srazT >= 0 && !zvire) {
      // leží a sbírá se ze země
      const w = hladce(LEZI - 0.1, LEZI + 0.3, e.srazT) * (1 - hladce(LEZI + 0.35, LEZI + VSTANE, e.srazT));
      smichej(LET, 0.6 * (1 - hladce(LEZI * 0.6, LEZI, e.srazT)));
      smichej(VSTAVA, w);
    }
    if (!zije && !zvire) umira(e, cas);
    else if (e.pad > 0 && zvire) {
      // zvíře se svalí na bok, nohy povolí
      const q = e.pad;
      for (let j = 0; j < POZA; j++) C[j] *= 1 - q;
      if (!e.T.stat) for (const [i, u] of [[4, -0.4], [6, -0.7], [8, 0.6], [9, 0.8], [10, 0.4], [11, 0.7], [12, 0.5], [13, 0.8], [3, 0.3]]) dej(i, u * q * (e.T.kridla && i < 10 && i !== 3 ? -0.5 : 1));
    } else if (zije && e.pad > 0 && e.scena) for (let j = 0; j < OTOCKA; j++) C[j] *= 1 - 0.6 * e.pad;
    const o = C[OTOCKA] - P[OTOCKA];
    C[OTOCKA] = P[OTOCKA] + Math.atan2(Math.sin(o), Math.cos(o)); // nejkratší cestou
    if (nova) {
      P.set(C);
      continue;
    }
    const k = velikost(e) * (utoci ? 1.55 : 1);
    for (let j = 0; j < POZA; j++) {
      const w = TUHOST[j] * k,
        z = j === OTOCKA ? 1 : TLUMENI,
        n = Math.max(1, Math.ceil(dt * w * 1.3)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        V[j] += (w * w * (C[j] - P[j]) - 2 * z * w * V[j]) * h;
        P[j] += V[j] * h;
      }
    }
    P[OTOCKA] = P[OTOCKA] % 6.28318;
  }
}
