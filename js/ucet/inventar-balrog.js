/* Balrog v inventáři: stejné kreslení jako v Ereboru (díly těla, síť biče, oheň na hlavě, záře enchantů), stojí a dýchá,
   v klidu (zpomalené), otočí se po kliknutí na postavu. Kód Erebor se stahuje až při prvním otevření inventáře. */
import { di, fimg, img } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';

import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';

let mod = null,
  nacita = false,
  smer = 1, // směr, kam se Balrog dívá (otočí ho klik na postavu)
  ot = 1; // aktuální vodorovné měřítko (plynulé otočení)
export function otocBalroga() {
  smer = -smer;
}
// idx: index vzhledu (0 = výchozí = Balrog z Erebor); ostatní vzhledy a zamčené: nehybný obrázek s aurami
export function kresliBalroga(pb, sk, zam, idx) {
  if (!mod && !nacita) {
    nacita = true;
    import('../erebor/inventar-balrog.js').then(m => (mod = m), e => {
        console.error('inv-balrog import', e);
        nacita = false;
      });
  }
  if (mod) mod.pripravBalroga();
  if (idx !== 0 || zam || !mod) {
    const m = fimg(img[sk.im], zam ? 'grayscale(1) brightness(.4)' : sk.flt),
      aury = zam ? [] : auryVybaveni(sk);
    if (!m) return;
    for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, false, { bic: typ === 'bic' });
    di(m, pb.x, pb.y, pb.w, pb.h);
    for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, true, { bic: typ === 'bic' });
    return;
  }
  ot += (smer - ot) * 0.12;
  mod.kresliEreborBalroga(ctx, pb, Math.abs(ot) < 0.04 ? 0.04 * smer : ot);
}
