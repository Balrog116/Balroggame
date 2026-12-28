/* Minimapa: místnosti, propasti, nepřátelé, místa a zlatý ukazatel cesty. Otáčí se s kamerou (nahoře je to, kam kamera kouká).
   Podklad se nakreslí jednou při vstupu, pak se jen otáčí; překresluje se asi 15× za sekundu. */
const PX = 3; // bodů podkladu na metr
export function novaMapka(cv) {
  const g = cv.getContext('2d', { willReadFrequently: false }),
    pod = document.createElement('canvas');
  let D = null,
    x0 = 0,
    z0 = 0,
    m = PX,
    cas = 0;
  function podklad(d) {
    D = d;
    const M = D.mistnosti || [[-D.polomer, -D.polomer, D.polomer, D.polomer]];
    x0 = Math.min(...M.map(q => q[0])) - 3;
    z0 = Math.min(...M.map(q => q[1])) - 3;
    const w = Math.max(...M.map(q => q[2])) + 3 - x0,
      h = Math.max(...M.map(q => q[3])) + 3 - z0;
    m = Math.min(PX, 1400 / Math.max(w, h));
    pod.width = Math.ceil(w * m);
    pod.height = Math.ceil(h * m);
    const c = pod.getContext('2d');
    c.setTransform(m, 0, 0, m, -x0 * m, -z0 * m);
    const obd = o => {
      c.beginPath();
      for (const [a, b, e, f] of M) c.rect(a - o, b - o, e - a + 2 * o, f - b + 2 * o);
      c.fill();
    };
    c.fillStyle = '#e08a3c';
    obd(0.7);
    c.fillStyle = '#3a221a';
    obd(0);
    c.fillStyle = 'rgba(0,0,0,.45)';
    for (const [x, z, r, volne] of D.kruhy)
      if (!volne && r > 0.9) {
        c.beginPath();
        c.arc(x, z, r, 0, 6.3);
        c.fill();
      }
  }
  return {
    krok(k, dt, mista) {
      if ((cas += dt) < 0.066) return;
      cas = 0;
      if (D !== k.boj.D) podklad(k.boj.D);
      const dpr = Math.min(2, devicePixelRatio || 1),
        sir = cv.clientWidth || 130,
        w = Math.round(sir * 0.79 * dpr); // zbytek je kovaný rám (padding v css)
      if (cv.width !== w) cv.width = cv.height = w;
      const R = w / 2,
        s = R / 30, // vidí 30 m kolem
        a = -Math.cos(k.kamUhel) * s,
        b = -Math.sin(k.kamUhel) * s,
        c = Math.sin(k.kamUhel) * s,
        d = -Math.cos(k.kamUhel) * s,
        na = (x, z) => [R + (x - k.x) * a + (z - k.z) * c, R + (x - k.x) * b + (z - k.z) * d];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, w, w);
      g.fillStyle = 'rgba(12,6,5,.8)';
      g.beginPath();
      g.arc(R, R, R - 1, 0, 6.3);
      g.fill();
      g.globalCompositeOperation = 'source-atop';
      const [ox, oy] = na(x0, z0);
      g.setTransform(a / m, b / m, c / m, d / m, ox, oy);
      g.drawImage(pod, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const tecka = (x, z, r, barva, obrys) => {
        const [px, py] = na(x, z);
        if (Math.hypot(px - R, py - R) > R) return;
        g.beginPath();
        g.arc(px, py, r * dpr, 0, 6.3);
        g.fillStyle = barva;
        g.fill();
        if (obrys) {
          g.lineWidth = 1.5 * dpr;
          g.strokeStyle = obrys;
          g.stroke();
        }
      };
      for (const q of mista) tecka(q.x, q.z, 4, '#5a2a10', '#ffc46b');
      for (const q of k.boj.truhly) if (!q.otevrena) tecka(q.x, q.z, 3.2, '#ffd15a', '#5a2a10');
      for (const q of k.boj.dropy) tecka(q.x, q.z, 2.4, '#ffe08a');
      for (const e of k.boj.nep) if (e.hp > 0) e.T.boss ? tecka(e.x, e.z, 5.5, '#ff2a12', '#ffd9a0') : !e.T.stat && tecka(e.x, e.z, 2.3, e.spi ? '#b0553c' : '#ff4a30');
      g.globalCompositeOperation = 'source-over';
      // cíl: kosočtverec, mimo mapku na okraji
      const u = k.ukol;
      if (u && u.bod) {
        let [px, py] = na(u.bod[0], u.bod[1]);
        const q = Math.hypot(px - R, py - R),
          kr = R - 7 * dpr;
        if (q > kr) {
          px = R + ((px - R) / q) * kr;
          py = R + ((py - R) / q) * kr;
        }
        const v = (5.5 + Math.sin(k.cas * 5)) * dpr;
        g.fillStyle = '#ffd15a';
        g.strokeStyle = '#2a0f04';
        g.lineWidth = 1.5 * dpr;
        g.beginPath();
        g.moveTo(px, py - v);
        g.lineTo(px + v, py);
        g.lineTo(px, py + v);
        g.lineTo(px - v, py);
        g.closePath();
        g.fill();
        g.stroke();
      }
      // Balrog: šipka, kam je natočený
      const r = k.uhel - k.kamUhel,
        cs = Math.cos(r),
        sn = -Math.sin(r);
      g.setTransform(cs * dpr, sn * dpr, -sn * dpr, cs * dpr, R, R);
      g.fillStyle = '#fff3dc';
      g.strokeStyle = '#7a2208';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -8);
      g.lineTo(5.5, 6);
      g.lineTo(0, 3);
      g.lineTo(-5.5, 6);
      g.closePath();
      g.fill();
      g.stroke();
    }
  };
}
