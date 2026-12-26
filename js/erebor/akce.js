/* Akční levely – akce Balroga z kláves/tlačítek: přepnutí postavy, režim, bič, oheň, skok, lano, křídla. */
import { pr } from '../ukoly/pravidla.js';
import { S } from '../zaklad/stav.js';
import { sfx } from '../zaklad/zvuk.js';
import { varuj } from '../zaklad/util.js';
import { CFG } from '../config.js';
import { maKridla } from '../ucet/predmety.js';
import { cdE, dosahSkoku, G } from './souboj.js';
import { B, BIC_DAL, ODRAZ, ereborClose, ES, klavesy, L, LANO_HOD, LANO_ROV, nastavPauzu, novaHra, pauza, pauzaAkce, prepinac } from './engine.js';
import { pauzaPolozky } from './hud.js';

/* ---- akce ---- */
export function prepni() {
  if (G.rezim === 'hra' || !L.ukazka) return;
  ES.aktivni = ES.aktivni === 'balrog' ? 'drak' : 'balrog';
  if (prepinac) prepinac.textContent = ES.aktivni === 'balrog' ? 'Ovládáš: Balrog' : 'Ovládáš: Drak';
}
// P: přepnutí souboj ↔ volná ukázka animací
// ukázka animací (volné ovládání obou postav) jen pro účet TEST
export const jeTest = () => !!(S.acct && String(S.acct.nick || '').toLowerCase() === 'test');
export function rezim() {
  if (G.rezim === 'hra' && !jeTest()) return;
  G.rezim = G.rezim === 'hra' ? 'ukazka' : 'hra';
  novaHra();
}
export const muze = () => !(G.rezim === 'hra' && G.konec === 'prohra');
export function zvuk(k) {
  try {
    sfx[k]();
  } catch (e) {
    varuj('erebor/zvuk', e);
  }
}

export function bic() {
  if (ES.aktivni === 'drak') return L.ukazka.akce('kous') && zvuk('troll');
  // bič (E) se dá spamovat: série švihů (5 + stupně vylepšení), další švih po lusknutí předchozího
  // po přitažení lanem (Q) jde hned švihnout E: přeruší se dojezd lana (jinak by se E ztratilo)
  if (B.lano >= LANO_HOD + LANO_ROV && (B.lanoChyt || G.rezim === 'hra')) B.lano = -1;
  if ((B.bic >= 0 && B.bic < BIC_DAL) || B.lano >= 0 || !muze()) return;
  if (G.rezim === 'hra') {
    if (G.bicNab <= 0 || G.bicDobij) return; // zásobník se dobíjí: bič nejde použít, dokud se nedobije celý
    G.bicNab--;
    G.bicPauza = 0;
  }
  B.bic = 1; // jen druhý (krátký) švih
  ES.bicTrefa = false;
  zvuk('whipKratky');
}
export function ohen() {
  if (ES.aktivni === 'drak') return L.ukazka.akce('ohen') && setTimeout(() => zvuk('fire'), 450);
  if ((B.ohen >= 0 && B.ohen < 0.6) || !muze() || !pr('ohen')) return;
  if (G.rezim === 'hra') {
    if (G.ohenCd > 0) return; // oheň se nabíjí jako ve všech kolech
    G.ohenMax = 1.6 + (S.FCD || 480) / 60; // pauza po skončení plamene
    G.ohenCd = G.ohenMax;
    G.stit = 1.6; // ohnivý závoj po dobu plamene
  }
  // oheň míří na protivníka: Balrog se k němu otočí
  const cil = L.cil();
  if (cil && B.otoc < 0) {
    const sm = Math.sign(cil.x - B.x) || B.smer;
    if (sm !== B.smer) {
      B.otoc = 0;
      B.novy = sm;
    }
  }
  if (G.rezim === 'hra' && G.zar >= 100) {
    // plný ohnivý měřič: ohnivá vlna
    G.zar = 0;
    B.vlnaNova = true;
  } else B.ohen = 0;
  try {
    sfx.fire();
  } catch (e) {
    varuj('erebor/ohen', e);
  }
}
/* skok (Shift / 💨): bez směru rovně nahoru (na kámen), se směrem (A/D, joystick) rychlý úskok do strany –
   skok a výpad zároveň, s máchnutím křídel; i při úskoku se dá doskočit na kámen */
export function skok() {
  if (ES.aktivni === 'drak') return L.ukazka.akce('let');
  // ve vzduchu s nasazenými křídly: každé zmáčknutí = jedno mávnutí (levitace)
  if (B.lt || B.pada || B.skok >= ODRAZ) {
    if (!muze() || !maKridla() || G.letNab <= 0) return;
    G.letNab--;
    if (!B.lt) {
      B.zak = B.alt || B.zak; // první mávnutí navazuje na skok z místa, kde Balrog právě je
      B.lt = true;
      B.skok = -1;
      B.pada = false;
      B.uskok = 0;
    }
    B.ltV = 0.55; // jen kousek nahoru a zadržení pádu
    B.mav = 0;
    zvuk('kridlaMavnuti');
    return;
  }
  if (B.skok >= 0 || !muze()) return;
  const sm =
    (klavesy.ArrowRight || klavesy.KeyD || S.joyX > 0.3 ? 1 : 0) -
    (klavesy.ArrowLeft || klavesy.KeyA || S.joyX < -0.3 ? 1 : 0);
  if ((klavesy.ArrowDown || klavesy.KeyS || S.joyY > 0.5) && L.propad()) return; // propadnutí o patro níž
  if (sm && G.skokCd > 0) return; // úskok se nabíjí
  B.skok = 0;
  B.uskok = sm * dosahSkoku() * L.skok;
  if (sm) {
    G.skokMax = cdE(CFG.dashCd, 'kridla');
    G.skokCd = G.skokMax;
    B.smer = sm; // úskok hned po směru, bez otáčení
    B.otoc = -1;
    if (G.rezim === 'hra') G.nezr = Math.max(G.nezr, 0.3); // krátce nezranitelný – dá se proskočit útokem
  }
}
// lano (E): bič natažený do délky, chytí draka – z letu ho strhne k zemi, na zemi ho omráčí

export function lano() {
  if (ES.aktivni === 'drak') return;
  if (B.lano >= 0 || !muze()) return;
  if (B.bic >= 0) {
    ES.lanoBuf = 0.4;
    return;
  }
  ES.lanoBuf = 0;
  if (G.rezim === 'hra' && G.lanoCd > 0) return;
  B.lano = 0;
  B.lanoCil = null;
  B.lanoChyt = false;
  G.lanoMax = cdE(CFG.whipCd, 'bic');
  G.lanoCd = G.lanoMax;
  zvuk('whip');
}
export function kridla() {
  if (ES.aktivni === 'drak') return L.ukazka.akce('kridla');
  if (B.kridla >= 0 && B.kridla < 0.9) return;
  B.kridla = 0;
}
addEventListener(
  'keydown',
  e => {
    if (!S.ereborOpen || S.balrog3d) return; // kolo Balrog 3D má vlastní ovládání (js/balrog3d/level.js)
    e.stopImmediatePropagation();
    e.preventDefault();
    klavesy[e.code] = 1;
    if (e.repeat) return;
    // editor levelu (jen TEST): klávesy, které si vezme, do hry nejdou
    if (L.editor && L.editor.klavesa(e)) {
      klavesy[e.code] = 0;
      return;
    }
    // level si klávesu může vzít sám (např. výběr vylepšení z truhly)
    if (L.klavesa(e)) {
      klavesy[e.code] = 0;
      return;
    }
    // nabídka pauzy: šipky + Enter, Esc / P = zpět
    if (ES.pauza) {
      klavesy[e.code] = 0;
      const n = pauzaPolozky().length;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (ES.pzeb) ES.pzeb = false;
        else nastavPauzu(false);
      } else if (ES.pzeb) ES.pzeb = false;
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') ES.psel = (ES.psel + n - 1) % n;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') ES.psel = (ES.psel + 1) % n;
      else if (e.code === 'Enter' || e.code === 'Space') pauzaAkce(ES.psel);
      return;
    }
    // stejné klávesy jako v ostatních kolech: WSAD chůze, mezerník oheň, E bič, Q natažený bič, Shift skok
    if (e.code === 'Escape') {
      if (G.konec || ES.nacitani) ereborClose();
      else pauza();
    } else if (e.code === 'KeyP' && !jeTest()) pauza();
    else if (e.code === 'Space') ohen();
    else if (e.code === 'KeyE') bic();
    else if (e.code === 'KeyQ') lano();
    else if (e.code === 'KeyF') kridla();
    else if (e.code === 'KeyP') rezim();
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') skok();
    else if (e.code === 'Tab' || e.code === 'Digit1' || e.code === 'Digit2') {
      if (e.code === 'Tab' || (e.code === 'Digit1') !== (ES.aktivni === 'balrog')) prepni();
    }
  },
  true
);
addEventListener(
  'keyup',
  e => {
    if (!S.ereborOpen || S.balrog3d) return; // kolo Balrog 3D má vlastní ovládání (js/balrog3d/level.js)
    e.stopImmediatePropagation();
    klavesy[e.code] = 0;
  },
  true
);
