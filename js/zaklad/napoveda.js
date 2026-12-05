/* Obrazovka nápovědy. */
import { S } from './stav.js';
import { txt } from './grafika.js';
import { W, ctx, touch } from './platno.js';

const HELP = [
  [
    'Cíl hry',
    [
      'Přežij 10 vln a v 11. vlně zastav Gandalfa.',
      '',
      'Skřeti (1 bod) – neškodní, zabiješ je dotykem nebo ohněm.',
      'Trollové (5 bodů) – zabije je jen oheň nebo bič, dotyk trolla stojí život.',
      'Skuruti (10 bodů, od vlny 5) – střílejí šípy zpoza okraje, dotykem je zabiješ.',
      'Gandalf (100 bodů) – střílí kouzla, zasáhni ho dotykem nebo ohněm.',
      '',
      'Série zabití = combo: násobí skóre (až ×11) a zkracuje dobití ohně.',
      'Skřet, který proběhne, combo zruší!'
    ]
  ],
  [
    'Ovládání',
    touch
      ? [
          'Telefon:',
          'Joystick vlevo dole = pohyb',
          'Tlačítka vpravo: 🔥 oheň · 💨 skok · 🤏 zmenšení · ➰ bič',
          'Skok, zmenšení a bič se objeví po koupi v obchodě,',
          'barevné kolečko na tlačítku ukazuje dobíjení.',
          '⏸ vpravo nahoře = pauza',
          '',
          'Ovladač:',
          'Páčka = pohyb · A/✕ = oheň · B/○ = skok',
          '△ = zmenšení · □ = bič · Start/touchpad = pauza'
        ]
      : [
          'Klávesnice:',
          'Šipky / WASD = pohyb · mezerník = oheň (míří sám)',
          'Shift = skok · Q = zmenšení · E = bič',
          'Esc / P = pauza · M = zvuk · F = celá obrazovka',
          '',
          'Ovladač:',
          'Páčka / křížek = pohyb · A/✕ = oheň · B/○ nebo ramena = skok',
          '△ = zmenšení · □ = bič · Start / touchpad = pauza',
          '',
          'Skok, zmenšení a bič musíš nejdřív koupit v obchodě.'
        ]
  ],
  [
    'Více hráčů',
    [
      'Hlavní menu → „Více hráčů“: lokálně (až 4), nebo online (až 4).',
      '',
      'Lokálně: K = klávesnice pro 2 hráče, ovladače se přidají',
      'libovolným tlačítkem. Start na ovladači / Enter = spustit.',
      'Klávesnice 1: WASD, mezerník, Shift / Q / E',
      'Klávesnice 2: šipky, Enter, pravý Shift / , / .',
      'Online: „Hostovat“ ukáže kód, ostatní zvolí „Připojit se kódem“.',
      'Barvy: zlatý, modrý, zelený, červený. Každý má své skóre i životy.',
      'Oživení do 3 s: postav se na mrtvolu a zmáčkni oheň + bič naráz.',
      'Hra končí, až padnou všichni.'
    ]
  ],
  [
    'Účet, tokeny a obchod',
    [
      'Přihlas se nickem a 4místným PINem. Nový nick vytvoří nový účet – PIN si zapamatuj!',
      'Skóre z každé hry se ti přičte jako tokeny (i když hru nedohraješ).',
      '',
      'V obchodě za tokeny kupuješ:',
      'Vylepšení – rychlost, rychlejší oheň, dosah ohně.',
      'Schopnosti – skok, zmenšení (na 3 s) a prasknutí bičem (na 2 s).',
      'Extra životy – platí jen na jednu hru, pak se vynulují.',
      '',
      'Žebříček ukazuje skóre, vlnu, zabití (skřet 1 · troll 3 · skurut 5) a dokončení hry.'
    ]
  ]
];
export function helpNext() {
  if (S.helpPage >= HELP.length - 1) S.helpOpen = false;
  else S.helpPage++;
}
export function drawHelp() {
  const P = HELP[S.helpPage];
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.86)';
  ctx.fillRect(0, -S.vo, W, S.H + 2 * S.vo);
  txt('Nápověda – ' + P[0], W / 2, 130, 48, '#ff9a2e', 0, 1);
  P[1].forEach((l, i) =>
    txt(l, W / 2, 215 + i * 44, 25, /^(Klávesnice|Ovladač|Telefon):$|^V obchodě/.test(l) ? '#ffd23a' : '#fff')
  );
  txt(S.helpPage + 1 + ' / ' + HELP.length, W / 2, S.H - 95, 24, '#ff9a2e');
  txt(touch ? 'Ťukni – dál' : 'Mezerník – dál  ·  ← zpět  ·  Esc – zavřít', W / 2, S.H - 55, 24, '#ffd23a');
  ctx.restore();
}
