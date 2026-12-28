/* Výška země v místech, kde se stoupá (věže, schody, sopka). Boj a pohyb počítají pořád v rovině; výšku přidá až kreslení:
   svět se posune tak, aby zem pod Balrogem byla v nule (sin.js, model.js), ostatním se připočte rozdíl výšek.
   D.vysky = pro každou místnost [osa, p0, h0, p1, h1]: osa 0 = x, 1 = z; od p0 do p1 stoupá z h0 na h1, za konci je rovina. Mapy: 3d/mista/veze.py. */
export function vyskaV(D, x, z) {
  const L = D.vysky;
  if (!L) return 0;
  const M = D.mistnosti;
  let nej = 0,
    nd = 1e9,
    sikma = false;
  for (let i = 0; i < L.length; i++) {
    const m = M[i],
      dx = Math.max(m[0] - x, 0, x - m[2]),
      dz = Math.max(m[1] - z, 0, z - m[3]),
      d = dx * dx + dz * dz,
      s = L[i][2] !== L[i][4];
    if (d > nd || (d === nd && (sikma || !s))) continue;
    nd = d;
    nej = i;
    sikma = s;
  }
  const [osa, p0, h0, p1, h1] = L[nej];
  if (h0 === h1) return h0;
  const u = ((osa ? z : x) - p0) / (p1 - p0);
  return h0 + (h1 - h0) * Math.max(0, Math.min(1, u));
}
// kamera posunutá do souřadnic mapy: zem pod Balrogem leží ve výšce h
export function zvedni(kam, h) {
  if (!h) return kam;
  const PV = Float32Array.from(kam.PV);
  for (let i = 0; i < 4; i++) PV[12 + i] -= PV[4 + i] * h;
  return { ...kam, PV, oko: [kam.oko[0], kam.oko[1] + h, kam.oko[2]], cil: [kam.cil[0], kam.cil[1] + h, kam.cil[2]] };
}
