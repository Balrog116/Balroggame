/* Moria: úvodní prolog. */
import { S } from '../zaklad/stav.js';
import { goTitle } from '../zaklad/menu.js';
import { ac, snd } from '../zaklad/zvuk.js';

export const PROLOG = [
  'Pod Mlžnými horami leží Khazad-dûm, zvaný Morie. Trpaslíci tam kopali mithril – a kopali příliš hluboko.',
  'V hlubinách se probudil prastarý démon ohně a stínu. Říkali mu Durinova zhouba. Král padl, trpaslíci utekli a říše propadla skřetům.',
  'Roky tu vládla tma. Pak do Morie vstoupilo Společenstvo prstenu a v Síni Mazarbul je skřeti obklíčili. Z hlubin zaduněly bubny… a pak se ozval řev.',
  'Skřeti couvají a utíkají. To se zpod země probouzí Durinova zhouba. To jsi ty.'
];
export const proDur = i => 180 + PROLOG[i].length * 2.8;
export function endProlog() {
  if (S.proVoice) {
    S.proVoice.pause();
    S.proVoice = null;
  }
  const f = S.proDone;
  S.proDone = null;
  if (f) f();
}
export function nextPage() {
  if (S.proAge < 25) return;
  if (S.proVoice) {
    endProlog();
    return;
  }
  if (S.proT < 25) return;
  S.proPage++;
  S.proT = 0;
  if (S.proPage >= PROLOG.length) endProlog();
}
S.launched = false;
export function launchProlog() {
  if (S.launched) return;
  ac();
  S.launched = true;
  S.proSeen = true;
  S.proPage = 0;
  S.proT = 0;
  S.proAge = 0;
  S.proEndT = 0;
  S.proDone = () => goTitle();
  S.state = 'prolog';
  S.proVoice = null;
  const o = snd.prolog;
  if (o && o.ok && !S.muted) {
    S.proVoice = o.a;
    try {
      o.a.currentTime = 0;
    } catch (x) {}
    o.a.volume = 1;
    o.a.play().catch(() => {
      S.proVoice = null;
    });
  }
}
