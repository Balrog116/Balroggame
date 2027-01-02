/* 3D model Balroga (bez knihoven): načtení GLB (kostry, pohyby, textury), prolínání pohybů a kreslení
   ve WebGL2. Umí jen to, co modely/balrog.glb potřebuje (staví ho 3d/balrog/hra.py): souvislé vzorky po stejných
   krocích, barva + záře, průhledný oheň. Osy: Y nahoru, postava v klidu kouká na +Z. */

import { barvaOhne, nastavOhen, OHEN_GLSL } from './barva-ohne.js';
import { novyZavoj } from './zavoj.js';
import { novaHriva } from './hriva.js';
import { F_ZARE, mistaZare, V_ZARE } from './zare.js';

/* ---- matice 4×4 po sloupcích ---- */
export function nasob(o, a, b) {
  for (let s = 0; s < 4; s++) {
    const x = b[s * 4],
      y = b[s * 4 + 1],
      z = b[s * 4 + 2],
      w = b[s * 4 + 3];
    for (let r = 0; r < 4; r++) o[s * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
  }
  return o;
}
export function perspektiva(o, fov, pomer, n, f) {
  const k = 1 / Math.tan(fov / 2);
  o.fill(0);
  o[0] = k / pomer;
  o[5] = k;
  o[10] = (f + n) / (n - f);
  o[11] = -1;
  o[14] = (2 * f * n) / (n - f);
  return o;
}
export function pohled(o, oko, cil) {
  let zx = oko[0] - cil[0],
    zy = oko[1] - cil[1],
    zz = oko[2] - cil[2];
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l;
  zy /= l;
  zz /= l;
  let xx = zz,
    xz = -zx;
  l = Math.hypot(xx, xz) || 1;
  xx /= l;
  xz /= l;
  const yx = zy * xz,
    yy = zz * xx - zx * xz,
    yz = -zy * xx;
  o.set([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0]);
  o[12] = -(xx * oko[0] + xz * oko[2]);
  o[13] = -(yx * oko[0] + yy * oko[1] + yz * oko[2]);
  o[14] = -(zx * oko[0] + zy * oko[1] + zz * oko[2]);
  o[15] = 1;
  return o;
}
function zTRS(o, p, i) {
  const x = p[i + 3],
    y = p[i + 4],
    z = p[i + 5],
    w = p[i + 6],
    a = p[i + 7],
    b = p[i + 8],
    c = p[i + 9];
  o[0] = (1 - 2 * (y * y + z * z)) * a;
  o[1] = 2 * (x * y + z * w) * a;
  o[2] = 2 * (x * z - y * w) * a;
  o[4] = 2 * (x * y - z * w) * b;
  o[5] = (1 - 2 * (x * x + z * z)) * b;
  o[6] = 2 * (y * z + x * w) * b;
  o[8] = 2 * (x * z + y * w) * c;
  o[9] = 2 * (y * z - x * w) * c;
  o[10] = (1 - 2 * (x * x + y * y)) * c;
  o[12] = p[i];
  o[13] = p[i + 1];
  o[14] = p[i + 2];
  o[3] = o[7] = o[11] = 0;
  o[15] = 1;
}

/* ---- GLB ---- */
const TYPY = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array },
  SLOZEK = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export async function nactiModel(url, postup, signal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('model ' + r.status);
  // postup stahování (délka nemusí být známá, např. u komprimovaného přenosu)
  const celkem = +r.headers.get('content-length') || 0;
  let buf;
  if (r.body && celkem) {
    const c = r.body.getReader(),
      dily = [];
    let n = 0;
    for (;;) {
      const { done, value } = await c.read();
      if (done) break;
      dily.push(value);
      n += value.length;
      postup(Math.min(1, n / celkem));
    }
    buf = await new Blob(dily).arrayBuffer();
  } else buf = await r.arrayBuffer();
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('model není GLB');
  const dj = dv.getUint32(12, true),
    j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, dj))),
    bin = 20 + dj + 8;
  const data = i => {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView],
      T = TYPY[a.componentType],
      n = SLOZEK[a.type],
      od = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (!T || (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT)) throw new Error('nepodporovaná data modelu');
    return new T(buf, od, a.count * n);
  };
  const N = j.nodes.length,
    rodic = new Int16Array(N).fill(-1),
    klid = new Float32Array(N * 10);
  j.nodes.forEach((u, i) => {
    (u.children || []).forEach(d => (rodic[d] = i));
    klid.set(u.translation || [0, 0, 0], i * 10);
    klid.set(u.rotation || [0, 0, 0, 1], i * 10 + 3);
    klid.set(u.scale || [1, 1, 1], i * 10 + 7);
  });
  const poradi = [], // rodiče před dětmi
    pridej = i => {
      poradi.push(i);
      (j.nodes[i].children || []).forEach(pridej);
    };
  for (let i = 0; i < N; i++) if (rodic[i] < 0) pridej(i);
  const KAM = { translation: 0, rotation: 3, scale: 7 };
  const pohyby = {};
  for (const a of j.animations) {
    let delka = 0;
    const kanaly = a.channels.map(c => {
      const s = a.samplers[c.sampler],
        t = data(s.input);
      delka = Math.max(delka, t[t.length - 1]);
      return { kam: c.target.node * 10 + KAM[c.target.path], rot: c.target.path === 'rotation', t0: t[0], t1: t[t.length - 1], n: t.length, h: data(s.output) };
    });
    pohyby[a.name] = { delka, kanaly };
  }
  const obrazky = await Promise.all(
    j.images.map(im => {
      const v = j.bufferViews[im.bufferView];
      return createImageBitmap(new Blob([new Uint8Array(buf, bin + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType }), {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none'
      });
    })
  );
  const kuze = (j.skins || []).map(s => {
    const inv = data(s.inverseBindMatrices);
    return { kosti: s.joints, inv: s.joints.map((_, i) => inv.subarray(i * 16, i * 16 + 16)) };
  });
  const casti = [];
  j.nodes.forEach((u, i) => {
    if (u.mesh === undefined) return;
    for (const p of j.meshes[u.mesh].primitives) {
      const m = j.materials[p.material],
        A = p.attributes,
        tx = t => (t ? j.textures[t.index].source : -1);
      casti.push({
        jmeno: u.name,
        uzel: i,
        kuze: u.skin ?? -1,
        misto: data(A.POSITION),
        normala: data(A.NORMAL),
        uv: data(A.TEXCOORD_0),
        klouby: A.JOINTS_0 === undefined ? null : data(A.JOINTS_0),
        vahy: A.WEIGHTS_0 === undefined ? null : data(A.WEIGHTS_0),
        indexy: data(p.indices),
        barva: tx(m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture),
        zare: tx(m.emissiveTexture),
        relief: tx(m.normalTexture),
        sila: ((m.extensions || {}).KHR_materials_emissive_strength || { emissiveStrength: 1 }).emissiveStrength,
        pruhledna: m.alphaMode === 'BLEND',
        oboustranna: !!m.doubleSided
      });
    }
  });
  casti.sort((a, b) => a.pruhledna - b.pruhledna); // oheň až po těle
  const M = { N, rodic, klid, poradi, pohyby, obrazky, kuze, casti, jmena: j.nodes.map(u => u.name || '') };
  ohenNaTelo(M);
  // horní půlka těla (švih bičem za běhu); křídla, nohy a ocas jedou podle běhu
  M.horni = Uint8Array.from(M.jmena, n => (/^(pater|hrud|krk|hlava|celist|klicek|paze|predlokti|ruka|bic\d)/.test(n) ? 1 : 0));
  M.kridla = Uint8Array.from(M.jmena, n => (/^(kridlo|prst)/.test(n) ? 1 : 0));
  M.hlava = M.jmena.indexOf('hlava');
  M.celist = M.jmena.indexOf('celist');
  M.rohy = najdiRohy(casti.find(c => c.jmeno === 'Balrog'));
  {
    // mohutnější rohy: u hlavy drží, dál od ní jsou o třetinu větší
    const m = casti.find(c => c.jmeno === 'Balrog').misto;
    for (let i = 0; i < M.rohy.length; i++) {
      if (!M.rohy[i]) continue;
      const o = i * 3,
        x = Math.abs(m[o]),
        t = Math.min(1, Math.max(0, (x - 0.12) / 0.4)),
        k = 1 + 0.36 * t * t * (3 - 2 * t);
      m[o] = Math.sign(m[o]) * (0.12 + (x - 0.12) * k);
      m[o + 1] = 3.4 + (m[o + 1] - 3.4) * k + 0.05 * t;
      m[o + 2] = 0.74 + (m[o + 2] - 0.74) * k;
    }
  }
  M.pazeMec = M.jmena.indexOf('paze.L');
  M.loketMec = M.jmena.indexOf('predlokti.L');
  M.trup = M.jmena.indexOf('hrud');
  M.pazeBic = M.jmena.indexOf('paze.R');
  M.loketBic = M.jmena.indexOf('predlokti.R');
  M.bic = M.jmena.indexOf('bic0');
  M.stehna = M.jmena.flatMap((n, i) => (/^stehno/.test(n) ? [i] : []));
  M.krk = M.jmena.indexOf('krk');
  M.letky = M.jmena.map(n => (/^kridlo1/.test(n) ? (/L$/.test(n) ? 1 : -1) : 0));
  M.konce = M.jmena.map(n => (/^kridlo2/.test(n) ? (/L$/.test(n) ? 1 : -1) : 0));
  M.ohen = Uint8Array.from(M.jmena, n => (/^(plamen|jiskra)/.test(n) ? 1 : 0));
  // hříva: uprostřed a po zádech vysoká, na ramenou jen nízké jazyky (pořadí plamenů je z ohen.py: střední, levé, pravé)
  M.plamen = M.jmena.map(n => /^plamen/.test(n) && [+n.slice(6, 8), +n.slice(9)]);
  M.hrudnik = M.jmena.indexOf('hrud');
  return M;
}
// které body těla patří rohům: souvislé kusy sítě po stranách hlavy (rohy a jejich trny); { [bod]: 1 }
function najdiRohy({ misto, indexy }) {
  const n = misto.length / 3,
    otec = new Int32Array(n),
    stejne = new Map(),
    najdi = i => {
      while (otec[i] !== i) i = otec[i] = otec[otec[i]];
      return i;
    };
  for (let i = 0; i < n; i++) {
    const k = Math.round(misto[i * 3] * 1e4) + ',' + Math.round(misto[i * 3 + 1] * 1e4) + ',' + Math.round(misto[i * 3 + 2] * 1e4);
    if (!stejne.has(k)) stejne.set(k, i);
    otec[i] = stejne.get(k);
  }
  for (let i = 0; i < indexy.length; i += 3) {
    otec[najdi(indexy[i])] = najdi(indexy[i + 1]);
    otec[najdi(indexy[i + 1])] = najdi(indexy[i + 2]);
  }
  const kusy = new Map(); // nejmenší a největší |x|, y, z kusu
  for (let i = 0; i < n; i++) {
    const r = najdi(i),
      q = kusy.get(r) || [9, -9, 9, -9, 9, -9];
    for (let c = 0; c < 3; c++) {
      const v = c ? misto[i * 3 + c] : Math.abs(misto[i * 3]);
      q[c * 2] = Math.min(q[c * 2], v);
      q[c * 2 + 1] = Math.max(q[c * 2 + 1], v);
    }
    kusy.set(r, q);
  }
  return Uint8Array.from({ length: n }, (_, i) => {
    const q = kusy.get(najdi(i));
    return q[1] > 0.4 && q[1] < 1.15 && q[2] > 2.5 && q[3] < 3.7 && q[4] > 0.5 && q[5] < 1.05 ? 1 : 0;
  });
}
/* Oheň má v souboru vlastní kostru ve světě. Tady se jeho pohyb přepočte na hruď a hlavu, aby na nich držel,
   i když se pohyby mísí (švih bičem za běhu). */
function ohenNaTelo(M) {
  const ohen = [],
    hrud = M.jmena.indexOf('hrud'),
    hlava = M.jmena.indexOf('hlava');
  M.jmena.forEach((n, i) => /^(plamen|jiskra)/.test(n) && ohen.push(i));
  if (!ohen.length || hrud < 0 || hlava < 0) return;
  const jeOhen = k => ohen.includes(Math.floor(k.kam / 10)),
    stav = new Float32Array(M.N * 10),
    svet = new Array(M.N),
    spocti = (jmeno, cas) => {
      vzorek(M, jmeno, cas, stav);
      for (const i of M.poradi) {
        const o = i * 10,
          p = [stav[o], stav[o + 1], stav[o + 2]],
          q = [stav[o + 3], stav[o + 4], stav[o + 5], stav[o + 6]],
          r = M.rodic[i] < 0 ? null : svet[M.rodic[i]];
        if (r) {
          const t = otocV(r.q, p);
          svet[i] = { p: [t[0] + r.p[0], t[1] + r.p[1], t[2] + r.p[2]], q: nasobQ(r.q, q) };
        } else svet[i] = { p, q };
      }
    };
  // plameny na temeni patří hlavě, ostatní hrudi
  spocti('Klid', 0);
  const celo = new Set(ohen.filter(i => /_0$/.test(M.jmena[i]) && svet[i].p[2] > 0.5 && Math.abs(svet[i].p[0]) < 0.3).map(i => M.jmena[i].slice(0, -2))),
        novy = ohen.map(i => (celo.has(M.jmena[i].slice(0, -2)) ? hlava : hrud));
  for (const jmeno in M.pohyby) {
    const a = M.pohyby[jmeno],
      vzor = a.kanaly.filter(jeOhen).sort((x, y) => y.n - x.n)[0];
    if (!vzor) continue;
    const { n, t0, t1 } = vzor,
      P = ohen.map(() => new Float32Array(n * 3)),
      Q = ohen.map(() => new Float32Array(n * 4));
    for (let f = 0; f < n; f++) {
      spocti(jmeno, n > 1 ? t0 + ((t1 - t0) * f) / (n - 1) : t0);
      ohen.forEach((i, x) => {
        const r = svet[novy[x]],
          s = svet[i],
          zpet = [-r.q[0], -r.q[1], -r.q[2], r.q[3]],
          q = nasobQ(zpet, s.q);
        P[x].set(otocV(zpet, [s.p[0] - r.p[0], s.p[1] - r.p[1], s.p[2] - r.p[2]]), f * 3);
        let d = 0;
        for (let c = 0; f && c < 4; c++) d += Q[x][f * 4 - 4 + c] * q[c];
        Q[x].set(d < 0 ? q.map(c => -c) : q, f * 4);
      });
    }
    a.kanaly = a.kanaly.filter(k => !(jeOhen(k) && k.kam % 10 < 7)); // velikost plamenů zůstává
    ohen.forEach((i, x) => a.kanaly.push({ kam: i * 10, rot: false, t0, t1, n, h: P[x] }, { kam: i * 10 + 3, rot: true, t0, t1, n, h: Q[x] }));
  }
  ohen.forEach((i, x) => (M.rodic[i] = novy[x]));
  M.poradi = [...M.poradi.filter(i => !ohen.includes(i)), ...ohen];
}
// otočení vektoru kvaternionem a násobení kvaternionů
function otocV(q, v) {
  const [x, y, z, w] = q,
    a = 2 * (y * v[2] - z * v[1]),
    b = 2 * (z * v[0] - x * v[2]),
    c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
}
function nasobQ(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
}

/* ---- póza: vážený průměr pohybů ---- */
export function novaPoza(M) {
  return {
    M,
    jeden: new Float32Array(M.N * 10),
    p: new Float32Array(M.N * 10),
    lok: new Float32Array(16),
    pom: new Float32Array(16),
    svet: Array.from({ length: M.N }, () => new Float32Array(16)),
    telo: [0, 0, 0, 0], // hra.js teloKrok
    kosti: M.kuze.map(k => new Float32Array(k.kosti.length * 16))
  };
}
function vzorek(M, jmeno, cas, ven) {
  ven.set(M.klid);
  for (const k of M.pohyby[jmeno].kanaly) {
    const u = k.t1 > k.t0 ? Math.max(0, Math.min(1, (cas - k.t0) / (k.t1 - k.t0))) * (k.n - 1) : 0,
      a = Math.min(k.n - 2, Math.floor(u)),
      c = k.rot ? 4 : 3;
    if (k.n < 2) {
      for (let i = 0; i < c; i++) ven[k.kam + i] = k.h[i];
      continue;
    }
    const f = u - a;
    for (let i = 0; i < c; i++) ven[k.kam + i] = k.h[a * c + i] * (1 - f) + k.h[(a + 1) * c + i] * f;
  }
}
// otočení kosti kolem příčné osy postavy (kladný úhel = dolů), kloub zůstane na místě
function predklon(m, u) {
  const s = Math.sin(u),
    c = Math.cos(u);
  for (let i = 0; i < 12; i += 4) {
    const y = m[i + 1],
      z = m[i + 2];
    m[i + 1] = c * y - s * z;
    m[i + 2] = s * y + c * z;
  }
}
// totéž do strany (kolem osy dopředu)
function naklon(m, u) {
  const s = Math.sin(u),
    c = Math.cos(u);
  for (let i = 0; i < 12; i += 4) {
    const x = m[i],
      y = m[i + 1];
    m[i] = c * x - s * y;
    m[i + 1] = s * x + c * y;
  }
}
// a otočení kolem svislé osy (kladný úhel = doleva z pohledu postavy)
function otoceni(m, u) {
  const s = Math.sin(u),
    c = Math.cos(u);
  for (let i = 0; i < 12; i += 4) {
    const x = m[i],
      z = m[i + 2];
    m[i] = c * x + s * z;
    m[i + 2] = c * z - s * x;
  }
}
// mávnutí křídla v letu: otočení kolem osy letu. Balrog je při plachtění položený (sklon a), takže křídlo jde opravdu nahoru a dolů, ne dopředu a dozadu
function mavni(m, u, a) {
  const s = Math.sin(u),
    c = Math.cos(u),
    q = 1 - c,
    y = Math.sin(a),
    z = Math.cos(a);
  for (let i = 0; i < 12; i += 4) {
    const X = m[i],
      Y = m[i + 1],
      Z = m[i + 2],
      d = (y * Y + z * Z) * q;
    m[i] = X * c + (y * Z - z * Y) * s;
    m[i + 1] = Y * c + z * X * s + y * d;
    m[i + 2] = Z * c - y * X * s + z * d;
  }
}
const MOHUTNY = 1.1; // o kolik je trup s hlavou, rukama a křídly větší než nohy
export const HRIVA = [0.45, 0.8, 1.5, 1.7, 1.6, 1.45, 1.3, ...Array(2).fill([0.45, 1.3, 1.15, 0.62, 0.5, 0.45, 1.5, 1.4]).flat()]; // délka jednotlivých plamenů
const SLOZENI = [1.05, 0.6, -0.25]; // složená křídla: otočení dozadu (rad), zúžení, sklopení (rad)
const LETKY = -0.85; // o kolik se křídla při plachtění sklopí (rad)
// slozky: [[jméno, čas, váha], …] celé tělo; vrstvy: totéž, ale jen přes část kostí –
// výchozí M.horni (švih bičem za běhu, jen otočení), nebo čtvrtá položka M.ohen (oheň hoří dál i ve vzduchu)
export function spocitejPozu(P, slozky, vrstvy = []) {
  const { M, p, jeden } = P;
  let soucet = 0;
  for (const s of slozky) soucet += s[2];
  p.fill(0);
  for (const [jmeno, cas, vaha] of slozky) {
    if (vaha <= 0) continue;
    const w = vaha / soucet;
    vzorek(M, jmeno, cas, jeden);
    for (let i = 0; i < p.length; i += 10) {
      const zn = p[i + 3] * jeden[i + 3] + p[i + 4] * jeden[i + 4] + p[i + 5] * jeden[i + 5] + p[i + 6] * jeden[i + 6] < 0 ? -w : w;
      for (let c = 0; c < 10; c++) p[i + c] += jeden[i + c] * (c > 2 && c < 7 ? zn : w);
    }
  }
  for (let i = 0; i < p.length; i += 10) {
    const l = Math.hypot(p[i + 3], p[i + 4], p[i + 5], p[i + 6]) || 1;
    for (let c = 3; c < 7; c++) p[i + c] /= l;
  }
  for (const [jmeno, cas, w, kde = M.horni] of vrstvy) {
    if (w <= 0) continue;
    vzorek(M, jmeno, cas, jeden);
    for (let u = 0, i = 0; u < M.N; u++, i += 10) {
      if (!kde[u]) continue;
      if (kde === M.ohen) for (let c = 0; c < 10; c += c === 2 ? 5 : 1) p[i + c] += (jeden[i + c] - p[i + c]) * w;
      const zn = p[i + 3] * jeden[i + 3] + p[i + 4] * jeden[i + 4] + p[i + 5] * jeden[i + 5] + p[i + 6] * jeden[i + 6] < 0 ? -w : w;
      let l = 0;
      for (let c = 3; c < 7; c++) {
        p[i + c] = p[i + c] * (1 - w) + jeden[i + c] * zn;
        l += p[i + c] * p[i + c];
      }
      l = Math.sqrt(l) || 1;
      for (let c = 3; c < 7; c++) p[i + c] /= l;
    }
  }
  const letKridel = P.letKridel ?? P.let ?? 0; // při posunu za letu se křídla složí, tělo letí dál
  for (const i of M.poradi) {
    zTRS(P.lok, p, i * 10);
    if (M.rodic[i] < 0) P.svet[i].set(P.lok);
    else nasob(P.svet[i], P.svet[M.rodic[i]], P.lok);
    const u = P.usta && (i === M.celist ? 0.8 : i === M.hlava ? -0.16 : 0) * P.usta;
    if (u) predklon(P.svet[i], u); // chrlí oheň: otevře tlamu a zvedne hlavu
    if (P.mec) {
      // rána mečem [rameno, loket, trup, sklon rány do strany, zatočení paže, zatočení trupu, výpad]
      const s = P.mec;
      if (i === M.trup) {
        predklon(P.svet[i], s[2]);
        otoceni(P.svet[i], s[5]);
      } else if (i === M.krk) otoceni(P.svet[i], -0.65 * s[5]); // hlava se dívá dál na nepřítele
      else if (M.stehna.includes(i)) predklon(P.svet[i], (/L$/.test(M.jmena[i]) ? -1 : 1) * s[6]); // výpad: nohy od sebe
      else if (i === M.pazeMec) {
        predklon(P.svet[i], s[0]);
        naklon(P.svet[i], s[3]);
        otoceni(P.svet[i], s[4]);
      } else if (i === M.loketMec) {
        otoceni(P.svet[i], -s[4]); // loket se ohýbá ve stejné šikmé rovině jako paže
        naklon(P.svet[i], -s[3]);
        predklon(P.svet[i], s[1]);
        naklon(P.svet[i], s[3]);
        otoceni(P.svet[i], s[4]);
      }
    }
    if (P.telo && P.telo.je) {
      // váha těla navíc: rána, máchnutí bičem, rozběh a řev [předklon trupu, otočení trupu, předklon hlavy, obě paže od těla]
      const s = P.telo;
      if (i === M.trup) {
        predklon(P.svet[i], s[0]);
        otoceni(P.svet[i], s[1]);
      } else if (i === M.hlava) predklon(P.svet[i], s[2]);
      else if (s[3] && i === M.pazeMec) naklon(P.svet[i], s[3]);
      else if (s[3] && i === M.pazeBic) naklon(P.svet[i], -s[3]);
    }
    if (P.cuk) {
      // cuknutí bičem dozadu
      if (i === M.pazeBic) predklon(P.svet[i], P.cuk[0]);
      else if (i === M.loketBic) predklon(P.svet[i], P.cuk[1]);
      else if (i === M.trup) predklon(P.svet[i], P.cuk[2]);
    }
    if (P.slehni) {
      // šleh bičem a vír [rameno, loket, otočení trupu, paže do strany, otočení paže] (hra.js pozaSlehu)
      const s = P.slehni;
      if (i === M.trup) otoceni(P.svet[i], s[2]);
      else if (i === M.pazeBic) {
        predklon(P.svet[i], s[0]);
        naklon(P.svet[i], s[3]);
        otoceni(P.svet[i], s[4]);
      } else if (i === M.loketBic) predklon(P.svet[i], s[1]);
    }
    if (P.bezBice && i === M.bic) for (let c = 0; c < 12; c++) P.svet[i][c] *= 0.001; // bič je zrovna natažený
    if (i === M.hrudnik) for (let c = 0; c < 12; c++) c % 4 < 3 && (P.svet[i][c] *= MOHUTNY);
    if (M.letky[i]) {
      // křídla: větší a zvednutá do stran jako stín za rameny
      const q = P.sloz || 0, // 0–1 složená za zády
        v = 1 + 0.24 * (1 - letKridel * 0.6) - 0.34 * q;
      for (let c = 0; c < 12; c++) c % 4 < 3 && (P.svet[i][c] *= v);
      naklon(P.svet[i], M.letky[i] * 0.34 * (1 - letKridel) * (1 - q));
      if (q) {
        const [uh, uz, dolu] = SLOZENI;
        otoceni(P.svet[i], M.letky[i] * uh * q);
        predklon(P.svet[i], dolu * q - 0.9 * (P.skrci || 0)); // při posunu za letu přiléhají podél zad
        for (let c = 0; c < 12; c += 4) P.svet[i][c] *= 1 + (uz - 1) * q; // užší, blány se překryjí
      }
    }
    if (M.plamen[i]) {
      const [cislo, k] = M.plamen[i];
      if (!k) P.pata = i;
      else {
        const f = HRIVA[cislo] - 1,
          a = P.svet[P.pata],
          b = P.svet[i];
        for (let c = 12; c < 15; c++) b[c] += (b[c] - a[c]) * f;
      }
    }
    if (P.let) {
      // plachtění: nohy natažené dozadu, hlava kouká dopředu, křídla naplocho do stran
      if (M.stehna.includes(i)) predklon(P.svet[i], 0.7 * P.let);
      else if (i === M.krk) predklon(P.svet[i], -0.7 * P.let);
      else if (M.letky[i]) {
        naklon(P.svet[i], LETKY * M.letky[i] * letKridel);
        mavni(P.svet[i], M.letky[i] * P.mavy[0] * (1 - (P.sloz || 0)), P.sklon);
      } else if (M.konce[i]) mavni(P.svet[i], M.konce[i] * P.mavy[1] * (1 - (P.sloz || 0)), P.sklon); // konec křídla se za ramenem opožďuje, blána se prohne
    }
  }
  const m = P.pom;
  M.kuze.forEach((k, s) =>
    k.kosti.forEach((uzel, i) => {
      nasob(m, P.svet[uzel], k.inv[i]);
      P.kosti[s].set(m, i * 16);
    })
  );
}

/* ---- kreslení ---- */
const LAVA = [1, 0.12, 0.012]; // žár v nasazených rozích bez enchantu
const ZHAVE = [0.30, 0.036, 0.004]; // a ve vlastních
const KOUR_KUZE = 0.45; // jak moc kouř zakrývá samotnou kůži (0–1)
export const MLHA = '.016,.008,.007'; // barva dálky (lineární)
const SPOLECNE = `#version 300 es
precision highp float;`;
export const DOLADENI = `
vec3 dolad(vec3 c){ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
const V_TELO = `${SPOLECNE}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
layout(location=3) in uvec4 aK; layout(location=4) in vec4 aV;
uniform mat4 uPV,uM; uniform bool uKuze; uniform highp sampler2D uKosti;
out vec3 vN,vP; out vec2 vU;
mat4 kost(uint i){ int y=int(i); return mat4(texelFetch(uKosti,ivec2(0,y),0),texelFetch(uKosti,ivec2(1,y),0),texelFetch(uKosti,ivec2(2,y),0),texelFetch(uKosti,ivec2(3,y),0)); }
void main(){
  mat4 m=uM;
  if(uKuze) m=uM*(kost(aK.x)*aV.x+kost(aK.y)*aV.y+kost(aK.z)*aV.z+kost(aK.w)*aV.w);
  vec4 p=m*vec4(aP,1.); vP=p.xyz; vN=mat3(m)*aN; vU=aU; gl_Position=uPV*p;
}`;
const SUM = `
float h(vec2 p){ p=fract(p*vec2(.3183,.3678)+.1); p+=dot(p,p+19.19); return fract(p.x*p.y*95.43); }
float sum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
const F_TELO = `${SPOLECNE}
in vec3 vN,vP; in vec2 vU; out vec4 ven;
uniform sampler2D uB,uZ,uR,uSum; uniform float uSila,uCas,uZavoj; uniform bool uRelief; uniform vec3 uOko,uHriva; uniform float uHori;
${OHEN_GLSL}
${DOLADENI}
${SUM}
void main(){
  vec4 b=texture(uB,vU); vec3 z=texture(uZ,vU).rgb*uSila*.62;
  vec3 n=normalize(vN), o=normalize(uOko-vP); if(!gl_FrontFacing) n=-n;
  if(uRelief){ // reliéf kůže; směry textury se dopočítají z okolních bodů, síť je nemusí nést
    vec3 r=texture(uR,vU).xyz*2.-1., a=cross(dFdy(vP),n), c=cross(n,dFdx(vP)); vec2 s=dFdx(vU), d=dFdy(vU);
    vec3 T=a*s.x+c*d.x, B=a*s.y+c*d.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
    n=normalize(T*(r.x*k)-B*(r.y*k)+n*max(r.z,.2)); }
  float hlavni=max(dot(n,normalize(vec3(-.45,.8,.4))),0.), nebe=.5+.5*n.y;
  float obrys=pow(1.-max(dot(n,o),0.),3.);
  // tělo je tma: světlo na něm skoro není znát, svaly prozradí jen slabý rudý lesk a po obrysu olizuje žár
  float zar=sum(vec2((vP.x+vP.z)*2.6,vP.y*1.9-uCas*1.5));
  vec3 c=b.rgb*(vec3(2.4,2.1,2.0)*hlavni+mix(vec3(1.2,.36,.14),vec3(.45,.42,.50),nebe));
  c+=obrys*vec3(.110,.018,.004)*(.25+1.9*zar*zar);
  if(uRelief){ c+=vec3(.0085,.0036,.0026)*pow(max(dot(n,normalize(o+normalize(vec3(-.45,.8,.4)))),0.),14.); z*=(.95+1.75*zar)*(.12+.88*uHori)*mix(.30,1.,smoothstep(3.1,1.7,length(uHriva-vP))); } // žíly pulzují
  // hořící hříva osvětluje hlavu, rohy, ramena a kořeny křídel: z tmy vystoupí mohutný tvar
  vec3 l=uHriva-vP; float dl=length(l), sviti=max(dot(n,l/dl)*.75+.25,0.)/(1.+dl*dl*.55);
  c+=(b.rgb*9.+vec3(.030,.026,.024))*vec3(2.9,.62,.10)*sviti*sviti*(1.1+1.5*zar)*uHori;
  // kouř přímo na kůži (druhá půlka je zavoj.js): valí se vzhůru, žhavé oči a jádra žil jím prosvítají
  vec2 q=vec2((vP.x+vP.z*.8)*.20,vP.y*.17-uCas*.05); float s=texture(uSum,q).r*.6+texture(uSum,q*2.7+vec2(.3,-uCas*.05)).r*.4;
  float kryt=uZavoj*(.72+.28*smoothstep(.25,.60,s))*(1.-.75*smoothstep(.35,1.1,z.g))*mix(1.,.30,smoothstep(2.6,1.0,dl)), hr=smoothstep(.46,.84,s);
  vec3 v=mix(c+z,vec3(.006,.004,.004)+vec3(.012,.006,.005)*hr,kryt);
  // plameny olizují celé tělo: žhavá místa se pomalu stěhují, jazyky běží vzhůru a kolem nich na chvíli prosvítí kůže
  if(uHori>0.){
    float kde=sum(vec2((vP.x-vP.z)*.75+uCas*.23,vP.y*.62-uCas*.42))*.62+sum(vec2((vP.x+vP.z)*1.7-uCas*.3,vP.y*1.2-uCas*.9))*.38, m=smoothstep(.52,.80,kde)*uHori*mix(1.,.36,smoothstep(1.2,2.3,length(l.xz)));
    vec2 j=vec2((vP.x+vP.z*.8)*.95,vP.y*.42-uCas*.62); float f=texture(uSum,j).r*.55+texture(uSum,j*2.3+vec2(.2,-uCas*.25)).r*.45, t=smoothstep(.50,.80,f+m*.22);
    v+=m*((b.rgb*7.+vec3(.022,.016,.014))*vec3(2.2,.50,.09)*(.35+.65*max(n.y*.5+.5,0.))+t*(vec3(.36,.040,.004)+vec3(.30,.11,.012)*smoothstep(.6,1.,t*m)))*(.55+.8*obrys+.35*zar); }
  ven=vec4(dolad(ohniva(v)),1.);
}`;
// jiskry, které z Balroga létají (plameny kreslí hriva.js)
const F_JISKRY = `${SPOLECNE}
in vec3 vN,vP; in vec2 vU; out vec4 ven;
${DOLADENI}
${OHEN_GLSL}
void main(){ ven=vec4(dolad(ohniva(vec3(1.9,.52,.07))),1.); }`;
const JISKRY = 26 * 4 * 3; // poslední body sítě Ohen (ohen.py: 26 jisker po čtyřech trojúhelnících)
// nasazené rohy (predmety.js, typ rohy): o něco mohutnější a rozžhavené, v prasklinách teče láva (barva podle enchantu)
const V_ROHY = V_TELO.replace('vec4 p=m*vec4(aP,1.);', 'vQ=aP; vec4 p=m*vec4(aP+aN*.022,1.);').replace('out vec2 vU;', 'out vec2 vU; out vec3 vQ;');
const F_ROHY = `${SPOLECNE}
in vec3 vN,vP,vQ; in vec2 vU; out vec4 ven;
uniform sampler2D uB; uniform float uCas; uniform vec3 uOko,uZar;
${DOLADENI}
${SUM}
void main(){
  vec3 n=normalize(vN), o=normalize(uOko-vP);
  float konec=smoothstep(3.45,2.6,vQ.y)*smoothstep(.2,.6,abs(vQ.x)); // 0 u hlavy, 1 ke špičce
  vec2 q=vec2(vQ.x*sign(vQ.x)+vQ.z*.7,vQ.y); float a=sum(q*5.)*.72+sum(q*13.+3.)*.28;
  float zila=smoothstep(.05,.0,abs(a-.5))*(.15+.85*sum(q*3.-uCas*.5)), obrys=pow(1.-max(dot(n,o),0.),2.5);
  vec3 c=texture(uB,vU).rgb*(1.2+2.2*max(dot(n,normalize(vec3(-.45,.8,.4))),0.))+vec3(.007,.005,.0045);
  c+=uZar*(zila*(.40+.55*konec)+obrys*(.02+.10*konec)+.035*konec*konec);
  ven=vec4(dolad(c),1.);
}`;
const V_ZEM = `${SPOLECNE}
layout(location=0) in vec2 aP; uniform mat4 uPV; uniform vec3 uStred; out vec3 vP;
void main(){ vP=vec3(aP.x*140.+uStred.x,0.,aP.y*140.+uStred.z); gl_Position=uPV*vec4(vP,1.); }`;
// kamenné dlaždice (podle nich je vidět pohyb), stín pod postavou, světlo ohně kolem ní, do dálky mlha
const F_ZEM = `${SPOLECNE}
in vec3 vP; out vec4 ven; uniform vec3 uStred,uOko; uniform float uVyska,uSvit,uCas; uniform vec4 uPlamen; uniform sampler2D uPodlaha; uniform vec4 uMapa;
${DOLADENI}
float h(vec2 p){ p=fract(p*vec2(.3183,.3678)+.1); p+=dot(p,p+19.19); return fract(p.x*p.y*95.43); }
float sum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 q=vP.xz/2.4; float sirka=max(fwidth(q.x),fwidth(q.y)); q.x+=.5*mod(floor(q.y),2.); // šířka před posunem řady, jinak čárkuje
  vec2 f=abs(fract(q)-.5);
  float spara=smoothstep(.485-sirka,.485+sirka*.5,max(f.x,f.y))*clamp(1.3-sirka*3.,0.,1.);
  float s=.62+.38*h(floor(q))+.35*(sum(vP.xz*1.3)-.5)+.2*(sum(vP.xz*5.)-.5);
  vec2 sv=texture(uPodlaha,(vP.xz-uMapa.xy)*uMapa.zw).rg; float mihot=1.+.07*sin(uCas*9.+vP.x*.6)+.05*sin(uCas*15.7+vP.z*.6);
  vec3 c=(vec3(.026,.019,.018)+sv.r*mihot*vec3(.36,.115,.030))*s*(1.-.78*spara);
  float d=length(vP.xz-uStred.xz);
  c+=vec3(.075,.022,.006)*s*exp(-d*d/26.)*(1.-.7*spara);
  c*=1.-(.80-.10*uVyska)*exp(-d*d/(1.5+uVyska*.9));
  if(uSvit>.01){ // chrlený oheň svítí na zem podél plamene
    vec2 a=vP.xz-uPlamen.xy,b=uPlamen.zw-uPlamen.xy; a-=b*clamp(dot(a,b)/dot(b,b),0.,1.);
    c+=vec3(.20,.060,.012)*s*uSvit*exp(-dot(a,a)/7.)*(1.-.7*spara); }
  c*=sv.g;
  float m=1.-exp(-pow(length(vP-uOko)/52.,2.));
  ven=vec4(dolad(mix(c,vec3(${MLHA}),m)*smoothstep(0.,.15,sv.g)),1.);
}`;
const V_NEBE = `${SPOLECNE}
layout(location=0) in vec2 aP; out vec2 vS; void main(){ vS=aP; gl_Position=vec4(aP,1.,1.); }`;
const F_NEBE = `${SPOLECNE}
in vec2 vS; out vec4 ven; uniform float uObzor;
${DOLADENI}
void main(){ float y=max(0.,vS.y-uObzor); ven=vec4(dolad(mix(vec3(${MLHA}),vec3(.004,.003,.005),1.-exp(-y*1.5))),1.); }`;

export function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [t, z] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f]
  ]) {
    const s = gl.createShader(t);
    gl.shaderSource(s, z);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program');
  const u = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const n = gl.getActiveUniform(p, i).name;
    u[n] = gl.getUniformLocation(p, n);
  }
  return { p, u };
}
export function novyKreslic(gl, M) {
  const telo = program(gl, V_TELO, F_TELO),
    ohen = program(gl, V_TELO, F_JISKRY),
    zem = program(gl, V_ZEM, F_ZEM),
    nebe = program(gl, V_NEBE, F_NEBE),
    rohy = program(gl, V_ROHY, F_ROHY),
    teloStin = program(gl, V_TELO, `#version 300 es\nprecision mediump float; void main(){}`);
  const reliefy = new Set(M.casti.map(c => c.relief)); // směry, ne barvy: bez převodu sRGB
  const textury = M.obrazky.map((im, i) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, reliefy.has(i) ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (im.close) im.close();
    return t;
  });
  const kosti = M.kuze.map(k => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, k.kosti.length);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  });
  const pole = (i, d, n, cela) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    const typ = d instanceof Float32Array ? gl.FLOAT : d instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT;
    if (cela) gl.vertexAttribIPointer(i, n, typ, 0, 0);
    else gl.vertexAttribPointer(i, n, typ, typ !== gl.FLOAT, 0, 0);
  };
  const casti = M.casti.map(c => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    pole(0, c.misto, 3);
    pole(1, c.normala, 3);
    pole(2, c.uv, 2);
    if (c.klouby) {
      pole(3, c.klouby, 4, true);
      pole(4, c.vahy, 4);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.indexy, gl.STATIC_DRAW);
    const typ = c.indexy instanceof Uint32Array ? gl.UNSIGNED_INT : c.indexy instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE;
    return { ...c, vao, typ, n: c.indexy.length };
  });
  // rohy sdílejí body s tělem, mají jen vlastní seznam trojúhelníků
  const telesa = casti.find(c => c.jmeno === 'Balrog'),
    rohyI = Uint32Array.from(telesa.indexy.filter(i => M.rohy[i])),
    rohyVao = gl.createVertexArray();
  gl.bindVertexArray(rohyVao);
  pole(0, telesa.misto, 3);
  pole(1, telesa.normala, 3);
  pole(2, telesa.uv, 2);
  pole(3, telesa.klouby, 4, true);
  pole(4, telesa.vahy, 4);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rohyI, gl.STATIC_DRAW);
  const plocha = gl.createVertexArray();
  gl.bindVertexArray(plocha);
  pole(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2);
  gl.bindVertexArray(null);
  const zavoj = novyZavoj(gl, M, kosti),
    hriva = novaHriva(gl, M),
    zare = program(gl, V_ZARE, F_ZARE),
    svetla = mistaZare(M).map(s => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      pole(0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, s.d, gl.STATIC_DRAW);
      for (const [i, n, od] of [
        [1, 4, 0],
        [2, 2, 16]
      ]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, od);
        gl.vertexAttribDivisor(i, 1);
      }
      return { ...s, vao };
    });
  gl.bindVertexArray(null);
  gl.vertexAttribI4ui(3, 0, 0, 0, 0); // meč nemá kostru: klouby musí mít i tak celočíselný typ, jinak se nenakreslí
  const m = new Float32Array(16);
  function kresliRohy(kam, kde, svit) {
    const r = rohy.u;
    gl.useProgram(rohy.p);
    gl.uniformMatrix4fv(r.uPV, false, kam.PV);
    gl.uniformMatrix4fv(r.uM, false, kde);
    gl.uniform3fv(r.uOko, kam.oko);
    gl.uniform1f(r.uCas, svit.cas % 100);
    gl.uniform3fv(r.uZar, svit.rohy || barvaOhne(svit.maRohy ? LAVA : ZHAVE));
    gl.uniform1i(r.uKuze, 1);
    gl.uniform1i(r.uKosti, 2);
    gl.uniform1i(r.uB, 0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, kosti[telesa.kuze]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textury[telesa.barva]);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(rohyVao);
    gl.drawElements(gl.TRIANGLES, rohyI.length, gl.UNSIGNED_INT, 0);
  }
  // kam = { PV, oko, obzor }, kde = matice postavy, stred = místo postavy na zemi, vyska = výška nad zemí,
  // svit = { kridla, bic, mec: barva nebo null, cas, vitr, pul } – záře vybavení (zare.js), svit.plamen = chrlení ohně (plamen.js), svit.mlha = černý závoj (mlha.js),
  // svit.sin = síň a skřeti (sin.js), svit.vlna a svit.lano = ohnivá vlna a natažený bič
  return (P, kam, kde, stred, vyska, svit) => {
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    // nejdřív síň, pak země a pozadí: co zakryje stěna nebo sloup, se nepočítá
    gl.activeTexture(gl.TEXTURE2);
    kosti.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, M.kuze[i].kosti.length, gl.RGBA, gl.FLOAT, P.kosti[i]);
    });
    gl.activeTexture(gl.TEXTURE0);
    svit.sin.stinovaMapa(stred, vyska, svit.stiny, svit.okno, MB => {
      const { u } = teloStin;
      gl.useProgram(teloStin.p);
      gl.uniformMatrix4fv(u.uPV, false, MB);
      gl.uniform1i(u.uKosti, 2);
      gl.activeTexture(gl.TEXTURE2);
      for (const c of casti) {
        if (c.pruhledna) continue;
        gl.uniform1i(u.uKuze, c.kuze >= 0 ? 1 : 0);
        gl.uniformMatrix4fv(u.uM, false, c.kuze >= 0 ? kde : nasob(m, kde, P.svet[c.uzel]));
        if (c.kuze >= 0) gl.bindTexture(gl.TEXTURE_2D, kosti[c.kuze]);
        gl.bindVertexArray(c.vao);
        gl.drawElements(gl.TRIANGLES, c.n, c.typ, 0);
      }
      gl.activeTexture(gl.TEXTURE0);
    });
    svit.sin.kresli(kam, kam.cil, svit.cas);
    const stinV = vyska < -5 ? 7.8 : Math.min(7.8, Math.max(0, vyska)); // stín pod tělem: vysoko nad zemí (nebo schovaný pod ní) žádný, nikdy nesmí zesvětlovat
    const nove = svit.sin.nove; // nová místa mají vlastní zem a oblohu (misto.js)
    if (nove) svit.sin.zem(kam, stred, stinV, svit.plamen.svetlo, svit.cas);
    gl.bindVertexArray(plocha);
    if (!nove) {
    gl.useProgram(zem.p);
    gl.uniformMatrix4fv(zem.u.uPV, false, kam.PV);
    gl.uniform3fv(zem.u.uStred, stred);
    gl.uniform3fv(zem.u.uOko, kam.oko);
    gl.uniform1f(zem.u.uVyska, stinV);
    const sp = svit.plamen.svetlo;
    gl.uniform4f(zem.u.uPlamen, sp[0], sp[1], sp[2], sp[3]);
    gl.uniform1f(zem.u.uSvit, sp[4]);
    gl.uniform1f(zem.u.uCas, svit.cas);
    gl.uniform1i(zem.u.uPodlaha, 0);
    gl.uniform4fv(zem.u.uMapa, svit.sin.mapa);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, svit.sin.podlaha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(nebe.p);
    gl.uniform1f(nebe.u.uObzor, kam.obzor);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    svit.sin.stiny(kam);
    svit.mlha.kresli(kam, false);
    for (const { p, u } of [ohen, telo]) {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uPV, false, kam.PV);
      gl.uniform3fv(u.uOko, kam.oko);
      gl.uniform1i(u.uB, 0);
      gl.uniform1i(u.uZ, 1);
      gl.uniform1i(u.uKosti, 2);
      gl.uniform1f(u.uCas, svit.cas % 100);
      nastavOhen(gl, u);
      if (p === telo.p) {
        gl.uniform1i(u.uR, 3);
        gl.uniform1i(u.uSum, 4);
        gl.uniform1f(u.uHori, svit.hori);
        nasob(m, kde, P.svet[M.hrudnik]);
        const h = P.svet[M.hlava];
        gl.uniform3f(u.uHriva, m[12] * 0.35 + (kde[0] * h[12] + kde[4] * h[13] + kde[8] * h[14] + kde[12]) * 0.65, m[13] + 1.35, m[14] * 0.35 + (kde[2] * h[12] + kde[6] * h[13] + kde[10] * h[14] + kde[14]) * 0.65);
      }
    }
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, svit.mlha.textura);
    let zahaleny = false;
    for (const c of casti) {
      const u = (c.pruhledna ? ohen : telo).u;
      if (c.pruhledna && !zahaleny) {
        zahaleny = true;
        nasob(m, kde, P.svet[M.hlava]);
        zavoj(kam, kde, [m[12], m[13], m[14]], svit); // po těle, před ohněm: plameny kouřem svítí
        kresliRohy(kam, kde, svit); // i vlastní rohy mají žhavý lem, ať jsou v kouři vidět
        hriva(kam, kde, P.svet, svit, svit.hori);
        if (svit.hori < 0.5) continue;
      }
      if (c.pruhledna) gl.useProgram(ohen.p);
      gl.uniform1i(u.uKuze, c.kuze >= 0 ? 1 : 0);
      gl.uniformMatrix4fv(u.uM, false, c.kuze >= 0 ? kde : nasob(m, kde, P.svet[c.uzel]));
      gl.uniform1f(u.uSila, c.sila);
      if (c.kuze >= 0) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, kosti[c.kuze]);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textury[c.barva]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textury[c.zare]);
      if (!c.pruhledna) gl.uniform1f(u.uZavoj, c.jmeno === 'Balrog' ? KOUR_KUZE : 0);
      if (!c.pruhledna) gl.uniform1i(u.uRelief, c.relief >= 0 ? 1 : 0);
      if (c.relief >= 0) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, textury[c.relief]);
      }
      if (c.oboustranna) gl.disable(gl.CULL_FACE);
      else gl.enable(gl.CULL_FACE);
      if (c.pruhledna) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      gl.bindVertexArray(c.vao);
      if (c.pruhledna) gl.drawElements(gl.TRIANGLES, JISKRY, c.typ, (c.n - JISKRY) * (c.typ === gl.UNSIGNED_INT ? 4 : c.typ === gl.UNSIGNED_SHORT ? 2 : 1));
      else gl.drawElements(gl.TRIANGLES, c.n, c.typ, 0);
    }
    svit.mlha.kresli(kam, true);
    let zapnuto = false;
    for (const s of svetla) {
      const b = svit[s.typ];
      if (!b) continue;
      if (!zapnuto) {
        zapnuto = true;
        gl.useProgram(zare.p);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, svit.mlha.textura);
        gl.uniform1i(zare.u.uSum, 0);
        gl.uniformMatrix4fv(zare.u.uPV, false, kam.PV);
        gl.uniformMatrix4fv(zare.u.uM, false, kde);
        gl.uniform3fv(zare.u.uPrava, kam.prava);
        gl.uniform3fv(zare.u.uNahoru, kam.nahoru);
        gl.uniform3fv(zare.u.uVitr, svit.vitr);
        gl.uniform1f(zare.u.uCas, svit.cas);
        gl.uniform1i(zare.u.uKosti, 2);
        gl.activeTexture(gl.TEXTURE2);
      }
      gl.bindTexture(gl.TEXTURE_2D, kosti[s.kuze]);
      gl.uniform3fv(zare.u.uBarva, b);
      gl.uniform2fv(zare.u.uVel, s.vel);
      gl.bindVertexArray(s.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, svit.pul ? s.n >> 1 : s.n);
    }
    svit.sin.nepratele(kam, kam.cil, 1);
    svit.sin.efekty(kam, svit.cas, svit.vlna, svit.lano, svit.kruhy, svit.pozary, svit.strely, svit.pul);
    svit.zivly.kresli(kam, svit.mlha.textura, svit.trhlina, svit.sin.vys);
    if (svit.slehy) svit.slehBic.kresli(kam, svit.slehy, svit.mlha.textura, svit.cas);
    svit.plamen.kresli(kam, svit.mlha.textura);
    svit.stopa.kresli(kam, svit.mec, svit.mlha.textura, svit.sin.vys);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  };
}
