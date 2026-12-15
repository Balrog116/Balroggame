/* Obrazovka nápovědy. */
import { S } from './stav.js';
import { txt } from './grafika.js';
import { W, ctx, touch } from './platno.js';

/* Stránky nápovědy: [nadpis, řádky]. Řádek končící dvojtečkou je podnadpis (zlatě).
   Na stránku se vejde nejvýš 11 řádků (plátno 1422 × 800). */
const HELP = [
  [
    'Cesta hrou',
    [
      'Hra → Mapa → mapa Středozemě → Moria. Uvnitř hor vybíráš:',
      'Khazad-dûm – předehra: probuzený Balrog proti trpaslíkům a králi Durinovi.',
      'Moria – 10 vln skřetů, trollů a skurutů, v 11. vlně Gandalf na mostě.',
      'Město Khazad-dûm – strategická část Stíny Středozemě (otevřená všem přihlášeným).',
      '',
      'Prsteny moci:',
      'Porazíš Durina → Durinův prsten: otevře ti město Khazad-dûm.',
      'Porazíš Gandalfa → Narya, Prsten ohně: zkracuje dobití ohně ve všech levelech.',
      'Další prsteny (Král Nazgûlů, Jeden prsten) a jejich síla přijdou později.',
      '',
      'Hlavní města říší, Cirith Ungol a Starý hvozd (doplňková kola) se teprve staví.'
    ]
  ],
  [
    'Khazad-dûm',
    [
      'Trpaslíci se valí v 10 vlnách a chtějí tvůj mithril. Když ho vytěží, prohráváš.',
      '',
      'Ložiska mithrilu: oheň nebo bič postaví ohnivou bariéru –',
      'opevněné ložisko mithril doplňuje, trpaslíci ho ale umí rozbít.',
      'Důlní vozíky s prachem zapal ohněm – výbuch smete trpaslíky okolo.',
      'Pozor na kušníky a štítonoše – štítonoše zabije dopad z věže.',
      'Věž (T): přehled celé mapy a skok k ložisku, dopad z věže má velký dosah.',
      '',
      'Vlna 11: Durin, Král pod horou. Se štítem je nezranitelný – počkej, až ho sklopí.',
      'Výhra = Durinův prsten a odemčené město.'
    ]
  ],
  [
    'Moria',
    [
      'Přežij 10 vln a v 11. vlně zastav Gandalfa.',
      '',
      'Skřeti (1 bod) – neškodní, zabiješ je dotykem nebo ohněm.',
      'Trollové (5 bodů) – zabije je jen oheň nebo bič, dotyk trolla stojí život.',
      'Skuruti (10 bodů, od vlny 5) – střílejí šípy zpoza okraje, dotykem je zabiješ.',
      'Gandalf (100 bodů) – střílí kouzla, zasáhni ho ohněm nebo bičem. Dotyk tě stojí život!',
      '',
      'Série zabití = combo: násobí skóre (až ×11) a zkracuje dobití ohně.',
      'Skřet, který proběhne, combo zruší! Kritický zásah (až 5 %) zabije i okolí.',
      'Po vlnách 3, 6 a 9 +1 život (max 5). Po Gandalfovi nekonečný boj.',
      'Výhra = Narya, elfí Prsten ohně.'
    ]
  ],
  [
    'Ovládání',
    touch
      ? [
          'Telefon:',
          'Joystick vlevo dole = pohyb',
          'Tlačítka vpravo: 🔥 oheň · 💨 skok · 🤏 zmenšení · ➰ bič',
          'Skok, zmenšení a bič se objeví po odemčení v Inventáři,',
          'barevné kolečko na tlačítku ukazuje dobíjení.',
          '⏸ vpravo nahoře = pauza · v Khazad-dûmu ťukni na věž = přehled mapy',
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
          'Khazad-dûm: T u věže = přehled mapy, 1–9 = skok k ložisku',
          '',
          'Ovladač:',
          'Páčka / křížek = pohyb · A/✕ = oheň · B/○ nebo ramena = skok',
          '△ = zmenšení · □ = bič · Start / touchpad = pauza',
          '',
          'Skok, zmenšení a bič musíš nejdřív odemknout dovednostním bodem v Inventáři (Hra → Inventář).'
        ]
  ],
  [
    'Více hráčů',
    [
      'Hlavní menu → „Více hráčů“: lokálně (až 4), nebo online (až 4).',
      'Funguje v Morii i v Khazad-dûmu.',
      'Lokálně: K = klávesnice pro 2 hráče, ovladače se přidají',
      'libovolným tlačítkem. Start na ovladači / Enter = spustit.',
      'Klávesnice 1: WASD, mezerník, Shift / Q / E',
      'Klávesnice 2: šipky, Enter, pravý Shift / , / .',
      'Online: „Hostovat“ ukáže kód, ostatní zvolí „Připojit se kódem“.',
      'Barvy: zlatý, modrý, zelený, červený. Každý má své skóre i životy.',
      'Oživení: postav se na padlého kamaráda a použij oheň (jen pár sekund).',
      'Hra končí, až padnou všichni.'
    ]
  ],
  [
    'Účet, tokeny a vylepšení',
    [
      'Přihlas se nickem a 4místným PINem. Nový nick vytvoří nový účet – PIN si zapamatuj!',
      'Skóre z každé hry se ti přičte jako tokeny (i když hru nedohraješ).',
      '',
      'V Inventáři (Hra → Inventář) za tokeny kupuješ trvalá vylepšení:',
      'Životy (začínáš s 1, max 5), Poškození (až +25 % bossům i nepřátelům s více životy),',
      'Kritický zásah (až 5 %), Obrana (až 5 % vykrytí zásahu a −20 % přijatého poškození v levelech se životy), Rychlost, Přebíjecí doby.',
      'Schopnosti (Oheň, Bič, Křídla, Velikost) vylepšuješ dovednostními body:',
      'každá úroveň postavy dá 1 bod, stupeň schopnosti stojí 1 bod.',
      'Skok a Bič vylepšují dosah, pauzu zkracují nasazená Křídla a bič.',
      '',
      'Žebříčky: Khazad-dûm, Moria (skóre, vlna, zabití, dokončení)',
      'a Stíny Středozemě – body za postavené budovy ve městech.'
    ]
  ],
  [
    'Stíny Středozemě – město',
    [
      'Město Khazad-dûm otevře Durinův prsten. Čas běží, i když hru zavřeš.',
      '',
      'Suroviny:',
      'Zlato, železo, dřevo, hlína, drahokamy, mithril (jen v Morii) a temná energie.',
      'Doly je těží každou hodinu, sklad má strop – plný sklad už nepřibývá.',
      '',
      'Budovy:',
      '16 budov po 10 úrovních, obnovíš je z trosek. Najednou se staví 2 stavby.',
      'Každá úroveň dává body – plně dostavěné město má 33 000 bodů.',
      'Přepínač nahoře: obraz města, nebo karty budov.'
    ]
  ],
  [
    'Armáda a výpravy',
    [
      'Armáda: v kasárnách cvičíš skřety a jeskynní trolly (po jednom kuse).',
      'Kovárna +5 % útoku · Zbrojnice −4 % ztrát · Válečná síň víc výprav.',
      '',
      'Středozem:',
      '9 říší: Mlžné hory, Eriador, Arnor, Rhovanion, Rohan, Ithilien, Lindon, Mordor, Gondor.',
      'Pošli armádu rabovat: bitva se spočítá při příchodu, přeživší přinesou kořist.',
      'Barva říše = jak silná je proti tvé armádě. Vyrabovaná říše se obnoví za 24 h.',
      '',
      'Každou říši hlídá hlavní město s bossem – zaútočit na něj půjde jen Balrogem.',
      'Dobyté město půjde stavět a jeho body se přičtou (celá Středozem ≈ 300 000).'
    ]
  ]
];
export function helpNext() {
  if (S.helpPage >= HELP.length - 1) S.helpOpen = false;
  else S.helpPage++;
}
const podnadpis = l => /^[^ ]{0,30}( [^ ]+){0,3}:$/.test(l);
export function drawHelp() {
  if (S.sqUI) return drawHelpCtverec();
  const P = HELP[S.helpPage];
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.86)';
  ctx.fillRect(0, -S.vo, W, S.H + 2 * S.vo);
  txt('Nápověda – ' + P[0], W / 2, 130, 48, '#ff9a2e', 0, 1);
  P[1].forEach((l, i) => txt(l, W / 2, 215 + i * 44, 25, podnadpis(l) ? '#ffd23a' : '#fff'));
  txt(S.helpPage + 1 + ' / ' + HELP.length, W / 2, S.H - 95, 24, '#ff9a2e');
  txt(touch ? 'Ťukni – dál' : 'Mezerník – dál  ·  ← zpět  ·  Esc – zavřít', W / 2, S.H - 55, 24, '#ffd23a');
  ctx.restore();
}
/* telefon na výšku: čtvercové plátno, větší písmo, dlouhé řádky se zalomí; když se text nevejde, písmo se zmenší */
function drawHelpCtverec() {
  const P = HELP[S.helpPage];
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,.92)';
  ctx.fillRect(0, 0, W, S.H);
  txt(P[0], W / 2, 120, 72, '#ff9a2e', 0, 1);
  const mw = W - 120,
    zalom = size => {
      ctx.font = size + 'px Georgia,serif';
      const out = [];
      for (const l of P[1]) {
        if (!l) {
          out.push(['', 0]);
          continue;
        }
        let r = '';
        for (const w of l.split(' ')) {
          const t = r ? r + ' ' + w : w;
          if (r && ctx.measureText(t).width > mw) {
            out.push([r, podnadpis(l)]);
            r = w;
          } else r = t;
        }
        out.push([r, podnadpis(l)]);
      }
      return out;
    };
  let size = 50,
    radky = zalom(size);
  const volno = S.H - 200 - 200;
  while (size > 30 && radky.reduce((a, [t]) => a + (t ? 1.32 : 0.6), 0) * size > volno)
    radky = zalom((size -= 2));
  let y = 215;
  for (const [t, pod] of radky) {
    if (t) txt(t, W / 2, y, size, pod ? '#ffd23a' : '#fff');
    y += (t ? 1.32 : 0.6) * size;
  }
  txt(S.helpPage + 1 + ' / ' + HELP.length, W / 2, S.H - 120, 40, '#ff9a2e');
  txt('Ťukni – dál', W / 2, S.H - 60, 44, '#ffd23a');
  ctx.restore();
}
