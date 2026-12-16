/* Balrog v inventáři: stejné kreslení jako ve hrách (Moria/Khazad-dûm/Erebor) – vrstva těla + vrstva biče přes síť,
   dýchání (exPose), plynulé otáčení na obě strany a záře enchantů nasazených křídel a biče. */
import { auraNaBalrogovi, auryVybaveni } from '../zaklad/aura.js';
import { fimg, img, q8, scaled } from '../zaklad/grafika.js';
import { ctx } from '../zaklad/platno.js';
import { exLayers, exMeshWhip, exMesh, exPose, exZareBic } from '../khazad/balrog-kresleni.js';

const E = { t: 0, x: 0, y: 0, face: 1, dT: 0, adT: 0, wh: 0, whK: 0, fl: 0, fon: 0, hfl: 0, rings: [], pt: [] };
let tOtoc = 0, // kdy se naposled otočil
  smer = 1, // cílový směr (1 doprava, -1 doleva)
  ot = 1; // aktuální vodorovné měřítko (plynulé otočení)
export function otocBalroga() {
  smer = -smer;
  tOtoc = performance.now();
}
export function kresliBalroga(pb, sk, zam) {
  const now = performance.now();
  E.t = now / 16.667;
  if (!tOtoc) tOtoc = now;
  if (now - tOtoc > 5000) otocBalroga(); // sám se po pár vteřinách otočí na druhou stranu
  ot += (smer - ot) * 0.12;
  E.face = ot < 0 ? -1 : 1;
  const w = pb.w,
    h = pb.h,
    k = w / 430,
    zoom = 1.3,
    LY = zam ? null : exLayers(sk),
    PO = exPose(k, E),
    R = { x: -w / 2, y: -h * 0.92, w, h },
    aury = zam ? [] : auryVybaveni(sk);
  ctx.save();
  ctx.translate(pb.x + w / 2, pb.y + h * 0.92);
  ctx.scale(Math.abs(ot) < 0.04 ? 0.04 * smer : ot, 1);
  ctx.translate(PO.ox * w, PO.oy * h + PO.by);
  ctx.rotate(PO.rot);
  ctx.scale(PO.sx, PO.sy);
  let m = LY ? LY[0] : fimg(img[sk.im], sk.flt);
  if (zam) m = fimg(img[sk.im], 'grayscale(1) brightness(.4)');
  if (!m || !m.naturalWidth) {
    ctx.restore();
    return;
  }
  const MP = exMesh(scaled(m, q8(w * zoom), q8(h * zoom)), w, h, PO, sk);
  for (const [en, vr, typ] of aury) if (!(LY && typ === 'bic')) auraNaBalrogovi(ctx, vr, R, en, false, { bic: typ === 'bic' });
  MP.draw();
  let WM = null;
  if (LY) {
    WM = exMeshWhip(scaled(LY[1], q8(w * zoom), q8(h * zoom)), w, h, PO, sk);
    for (const [en, vr, typ] of aury) if (typ === 'bic') exZareBic(ctx, en, vr, WM, sk, k);
    WM.draw();
  }
  for (const [en, vr, typ] of aury) {
    const bic = WM && typ === 'bic';
    auraNaBalrogovi(ctx, vr, R, en, true, {
      pt: bic ? WM.ptT : MP.pt,
      sil: bic ? () => {} : undefined,
      bic: typ === 'bic',
      n: bic ? 26 : 30,
      tl: k
    });
  }
  ctx.restore();
}
