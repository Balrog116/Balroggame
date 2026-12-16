/* Balrog v inventáři: kreslí ho společný kód postavy js/balrog/ (stejný jako v levelech), v klidu (zpomaleno),
   otočí se po kliknutí na postavu. Ostatní vzhledy (Prémiový, Khazad-dûm) a zamčené: nehybný obrázek s aurami. */
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { di, fimg, img } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { kresliKlidne } from '../balrog/postava.js';

let smer = 1, // kam se Balrog dívá
  ot = 1; // aktuální vodorovné měřítko (plynulé otočení)
export function otocBalroga() {
  smer = -smer;
}
// idx: index vzhledu (0 = výchozí = společná postava); ostatní vzhledy a zamčené: nehybný obrázek s aurami
export function kresliBalroga(pb, sk, zam, idx) {
  if (idx !== 0 || zam) {
    const m = fimg(img[sk.im], zam ? 'grayscale(1) brightness(.4)' : sk.flt),
      aury = zam ? [] : auryVybaveni(sk);
    if (!m) return;
    for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, false, { bic: typ === 'bic' });
    di(m, pb.x, pb.y, pb.w, pb.h);
    for (const [en, vr, typ] of aury) auraNaBalrogovi(ctx, vr, pb, en, true, { bic: typ === 'bic' });
    return;
  }
  ot += (smer - ot) * 0.12;
  kresliKlidne(ctx, pb, Math.abs(ot) < 0.04 ? 0.04 * smer : ot);
}
