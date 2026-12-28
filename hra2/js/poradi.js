/* Pořadí trojúhelníků pro grafickou kartu: sousední jdou po sobě, takže se každý bod počítá jednou, a ne třikrát
   (Tipsify, Sander a kol. 2007). Tvar se nemění, jen je kreslení rychlejší. */
export function serad(I, bodu, pamet = 20) {
  const nt = I.length / 3,
    zivych = new Uint32Array(bodu),
    od = new Uint32Array(bodu + 1);
  for (let i = 0; i < I.length; i++) zivych[I[i]]++;
  for (let i = 0; i < bodu; i++) od[i + 1] = od[i] + zivych[i];
  const kam = od.slice(0, bodu),
    u = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) u[kam[I[i]]++] = (i / 3) | 0;
  const cas = new Uint32Array(bodu),
    hotovo = new Uint8Array(nt),
    zas = [],
    ven = new I.constructor(I.length);
  let v = I[0],
    s = pamet + 1,
    n = 0,
    dalsi = 0;
  while (v >= 0) {
    const okoli = [];
    for (let j = od[v]; j < od[v + 1]; j++) {
      const t = u[j];
      if (hotovo[t]) continue;
      hotovo[t] = 1;
      for (let c = 0; c < 3; c++) {
        const b = I[t * 3 + c];
        ven[n++] = b;
        zas.push(b);
        okoli.push(b);
        zivych[b]--;
        if (s - cas[b] > pamet) cas[b] = s++;
      }
    }
    v = -1;
    let nej = -1;
    for (const b of okoli) {
      if (!zivych[b]) continue;
      const p = s - cas[b] + 2 * zivych[b] <= pamet ? s - cas[b] : 0;
      if (p > nej) {
        nej = p;
        v = b;
      }
    }
    while (v < 0 && zas.length) {
      const b = zas.pop();
      if (zivych[b]) v = b;
    }
    while (v < 0 && dalsi < bodu) {
      if (zivych[dalsi]) v = dalsi;
      dalsi++;
    }
  }
  return ven;
}
