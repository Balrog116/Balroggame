/* Erebor – namluvené hlášky Balroga a draka (zvuky/erebor/, ElevenLabs). Balrog má hlas z prologu,
   drak jiný hrubý hlas. Mluví vždy jen jeden: další hláška počká ve frontě, až předchozí domluví. */
import { S } from '../zaklad/stav.js';
import { BUILD } from '../config.js';
import { varuj } from '../zaklad/util.js';

const SOUBORY = {
  b_melkor: 'zvuky/erebor/b_melkor.mp3', // „Kdysi jsme spolu hořeli pro Melkora. Dnes shoříš ty.“
  b_angband: 'zvuky/erebor/b_angband.mp3', // „Pamatuješ Angband, plaze? Tam ses plazil u našich nohou!“
  b_zlato: 'zvuky/erebor/b_zlato.mp3', // „Tvé zlato tě nezachrání. Roztavím ho… a utopím tě v něm!“
  b_udun: 'zvuky/erebor/b_udun.mp3', // „Jsem stín a plamen Udûnu. Ty jsi jen zloděj, co spí na cizím pokladu.“
  d_morgoth: 'zvuky/erebor/d_morgoth.mp3', // „Morgoth padl, démone. A ty ses schoval pod zem… jako krysa.“
  d_trpaslici: 'zvuky/erebor/d_trpaslici.mp3' // „Trpaslíci tě probudili, Balrogu. Já tě uložím zpátky ke spánku.“
};
const HLASITOST = 0.9;
const audio = {};
let fronta = [],
  hraje = null;
export function hlaskyNacti() {
  for (const [k, cesta] of Object.entries(SOUBORY)) {
    if (audio[k]) continue;
    const a = new Audio(cesta + '?v=' + BUILD);
    a.preload = 'auto';
    a.onended = () => {
      if (hraje === a) hraje = null;
      dalsi();
    };
    audio[k] = a;
  }
}
function dalsi() {
  if (hraje || !fronta.length) return;
  const [k, pauza] = fronta.shift(),
    a = audio[k];
  if (!a) return dalsi();
  hraje = a;
  setTimeout(() => {
    if (hraje !== a) return;
    try {
      a.currentTime = 0;
      a.volume = HLASITOST;
      a.muted = !!S.muted;
      const p = a.play();
      if (p && p.catch)
        p.catch(e => {
          varuj('erebor/hlaska', e);
          hraje = null;
          dalsi();
        });
    } catch (e) {
      varuj('erebor/hlaska', e);
      hraje = null;
      dalsi();
    }
  }, pauza * 1000);
}
// řekne hlášku (po pauze v s); když někdo mluví, počká ve frontě
export function rekni(k, pauza = 0.3) {
  fronta.push([k, pauza]);
  dalsi();
}
// ztichnout (nová hra, odchod z Ereboru)
export function hlaskyStop() {
  fronta = [];
  if (hraje) {
    hraje.pause();
    hraje = null;
  }
}
export const mluvi = () => !!hraje || fronta.length > 0;
