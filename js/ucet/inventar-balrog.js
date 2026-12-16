/* Balrog v inventáři: stejné kreslení jako v Ereboru (díly těla, síť biče, oheň na hlavě, záře enchantů), stojí a dýchá,
   sám se plynule otáčí na obě strany (a po kliknutí na postavu). Kód Erebor se stahuje až při prvním otevření inventáře. */
import { di, fimg, img } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';

let mod = null,
  nacita = false,
  tOtoc = 0,
  smer = 1, // cílový směr
  ot = 1; // aktuální vodorovné měřítko
export function otocBalroga() {
  smer = -smer;
  tOtoc = performance.now();
}
export function kresliBalroga(pb, sk, zam) {
  if (zam || !mod) {
    // zamčený vzhled (šedý) a doba, než se načte Erebor: obyčejný obrázek
    if (!zam && !nacita) {
      nacita = true;
      import('../erebor/inventar-balrog.js').then(m => (mod = m), () => (nacita = false));
    }
    const m = fimg(img[sk.im], zam ? 'grayscale(1) brightness(.4)' : sk.flt);
    if (m) di(m, pb.x, pb.y, pb.w, pb.h);
    return;
  }
  const now = performance.now();
  if (!tOtoc) tOtoc = now;
  if (now - tOtoc > 5000) otocBalroga();
  ot += (smer - ot) * 0.12;
  mod.kresliEreborBalroga(ctx, pb, Math.abs(ot) < 0.04 ? 0.04 * smer : ot);
}
