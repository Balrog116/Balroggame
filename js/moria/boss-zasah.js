/* Moria – zásah Gandalfa (bosse) a odraz. */
import { S } from '../zaklad/stav.js';
import { endAll } from './coop.js';
import { W } from '../zaklad/platno.js';
import { cx, cy } from '../zaklad/util.js';
import { sfx } from '../zaklad/zvuk.js';
import { burst } from './zasahy.js';
import { mult } from './hra.js';
import { saveBest } from './prubeh.js';
import { vibruj } from '../zaklad/telefon.js';

// zásah do štítu: jen jiskry a záblesk, žádné poškození
export function gOdraz() {
  if (!S.g || S.g.shF > 0) return;
  S.g.shF = 14;
  burst(cx(S.g), cy(S.g), 10, ['#9cd8ff', '#fff'], 5);
}
export function hitBoss(touch) {
  if (S.g.sh > 0) return gOdraz();
  S.g.hp -= 1 + S.UP.poskozeni * 0.05; // vylepšení Poškození: bossové dostávají až o 25 % víc
  S.g.inv = 90;
  S.g.sh = 90 + 60; // po přemístění má ještě chvíli štít (1 s navíc po bliknutí)
  S.g.shc = Math.max(S.g.shc, 360);
  S.shake = 18;
  S.hitStop = Math.max(S.hitStop, 8);
  sfx.boom();
  S.boom = { x: cx(S.g) - 90, y: cy(S.g) - 90 };
  S.boomT = 45;
  burst(cx(S.g), cy(S.g), 40, ['#fff', '#6cf', '#ffd23a'], 8);
  S.bolts = [];
  if (S.g.hp <= 0) {
    vibruj([60, 40, 60, 40, 200]);
    S.score += 100 * mult();
    saveBest();
    endAll(true);
    sfx.win();
    S.state = 'win';
    S.stateT = 0;
    return;
  }
  const cs = [
    [0, 0],
    [W - S.g.w, 0],
    [0, S.H - S.g.h],
    [W - S.g.w, S.H - S.g.h]
  ];
  let bd = -1;
  cs.forEach(q => {
    const dd = Math.hypot(q[0] + S.g.w / 2 - cx(S.balrog), q[1] + S.g.h / 2 - cy(S.balrog));
    if (dd > bd) {
      bd = dd;
      S.g.x = q[0];
      S.g.y = q[1];
    }
  });
}
