/* Výchozí háčky levelu na enginu akčních levelů (js/erebor/engine.js). Level se zakládá přes
   level({ … }): co v objektu chybí, doplní se odsud – nový level tak přepíše jen to, čím se liší.
   Výchozí level je plochá aréna (2 obrazovky) bez protivníka: Balrog chodí, skáče, švihá bičem a chrlí oheň.
   Popis všech háčků je v hlavičce engine.js, kostra nového levelu v level-sablona.js. */
import { D, drakReset } from './drak.js';

export const ZAKLAD = {
  id: '',
  dopad: () => {}, // dopad Balroga z výšky (výška pádu v podílu h, { B, w, h }): level může zranit nepřátele pod ním
  propad: () => false, // šipka dolu + skok: propadnutí o patro níž (level vrátí true, když ho zpracoval)
  rychlost: 1, // násobek rychlosti chůze
  skok: 1, // násobek dosahu úskoku
  telo: 1, // měřítko těla Balroga (1 = výchozí velikost, menší číslo = menší Balrog)
  nazev: 'Level',
  nacitani: 'Načítám…',
  nacti() {},
  obrazky: () => [],
  poNacteni() {},
  otevri() {},
  zavri() {},
  uvolni() {}, // po odchodu: zahodit obrázky a předkreslená plátna levelu (paměť mobilu)
  // drak (protivník Ereboru) se drží mimo hru – souboj.js s ním počítá jako s mrtvým
  predReset() {
    drakReset(1.55);
    Object.assign(D, { smrt: 9, telo: null, obal: null, tlamaBod: null, x: -9, vol: false });
  },
  reset() {},
  svet: () => 2,
  povrch: () => 0,
  rizeni: () => 0,
  uvodRam: null, // (w, h) → { x, y, w, h } celá mapa ve světových px: úvod ji ukáže celou a přiblíží k Balrogovi; stejný pohled má editor
  nahled: null, // (ctx, w, h) → kreslí celou mapu už během načítání dílů Balroga (místo černé obrazovky)
  kameraY: () => 0, // svislý posun kamery v px (kladný = svět dolů, Balrog nahoře je vidět); engine ho plynule dotahuje
  kamera: (B, aktivni, hraje) => (hraje || aktivni === 'balrog' ? B.x : D.x) - 0.5,
  cil: () => null,
  pozadi({ ctx, w, h }) {
    ctx.fillStyle = '#07060a';
    ctx.fillRect(0, 0, w, h);
  },
  svetKresli() {},
  popredi() {},
  hud() {},
  lanoCil: (ruka, dosah, B) => [ruka[0] + B.smer * dosah, ruka[1] - dosah * 0.5],
  krk: () => null,
  zmenaMeritka() {}, // okno změnilo velikost (otočení telefonu): přepočítat pozice v pixelech světa (r = nový / starý)
  lano: () => false,
  bic: () => false,
  vlna() {},
  krok() {},
  klavesa: () => false, // klávesa pro level (true = spotřebováno)
  klik: () => false, // kliknutí do hry v CSS px plátna (true = spotřebováno)
  menu: () => false, // level ukazuje nabídku: skryje joystick a tlačítka na dotyku
  ukazka: null,
  editor: null
};
export const level = def => ({ ...ZAKLAD, ...def });
