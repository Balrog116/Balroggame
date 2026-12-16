/* Bot: projde celou hru bez prohlížeče a hlídá chyby.
   Spuštění (z kořene repozitáře):  node --expose-gc testy/bot/bot.mjs [scénář …] [--rychle]
   Poprvé:                          (cd testy/bot && npm install)
   Scénáře: okna (klepnutí na tlačítka oken), uvod, moria, moria_test, khazad, erebor, angmar, editor, sablona, mapa, inventar (bez jmen = všechny).
   --rychle = méně snímků na scénář (rychlá kontrola před pushem). --vyska = telefon na výšku (390×844, dpr 3).
   --raster = čas snímku i s vyplňováním pixelů (plátno bota jinak kreslí odloženě a měří se jen JavaScript).
   Po běhu tabulka času snímku od nejpomalejšího (testy/vystup/casy*.json; --porovnej ji porovná se základem).
   --zaklad = snímky uložit i jako základ; --porovnej = porovnat je se základem pixel po pixelu (refaktoring:
   základ před změnou, porovnání po ní – se stejnými scénáři a stejným --rychle).
   Bot mačká náhodné klávesy (seedovaná náhoda – průběh je pokaždé stejný), přeskakuje videa a po každém scénáři
   uloží snímek obrazovky do testy/vystup/<scénář>.png. Na konci vypíše chyby (console.error, varování varuj(),
   výjimky ve smyčce); když nějaká je, skončí kódem 1. */
import fs from 'fs';
import { P, REPO, dotyk, hlavniPlatno, klavesa, klik, mys, snimek } from './prostredi.mjs';

const argv = process.argv.slice(2);
const RYCHLE = argv.includes('--rychle');
const VYBER = argv.filter(a => !a.startsWith('--'));
const N = n => (RYCHLE ? Math.ceil(n / 4) : n);
const VYSTUP = REPO + 'testy/vystup/';
fs.mkdirSync(VYSTUP, { recursive: true });

const imp = p => import(REPO + p);
globalThis.__botBezZare = true; // záře biče je v softwarovém plátně bota příliš pomalá (jen scénář 'bic' ji zapne)
const { S } = await imp('js/zaklad/stav.js');
await imp('js/main.js');
// hra se rozběhne (obrázky úvodní obrazovky, první snímek)
await new Promise(r => setTimeout(r, 300));
await P.nacitani();
const V = await imp('js/zaklad/video.js');
const H = { ...(await imp('js/moria/prubeh.js')), ...(await imp('js/moria/zasahy.js')) };
const K = await imp('js/khazad/khazad.js');
const { EX } = await imp('js/khazad/svet.js');
const R = await imp('js/zaklad/registr-levelu.js');
const ER = await imp('js/erebor/engine.js');
const M = await imp('js/zaklad/menu.js');
const MS = await imp('js/zaklad/mapa-sveta.js');
const INV = await imp('js/ucet/inventar.js');
const PA = await imp('js/zaklad/pauza.js');
// ostatní obrázky hry (načítají se až po úvodním videu – tady hned)
window.dispatchEvent(new window.Event('balrog-video'));
await new Promise(r => setTimeout(r, 300));
await P.nacitani();

// nechá doběhnout asynchronní práci hry (Promise, setTimeout) – smyčka bota jinak běží synchronně
const cekej = async (ms = 30) => {
  await new Promise(r => setTimeout(r, ms));
  await P.nacitani(); // obrázky, které hra mezitím začala načítat
  await new Promise(r => setTimeout(r, 0));
};
const bezVidea = () => S.vDone && V.endVideo();
// plátna @napi-rs/canvas drží nativní paměť, kterou garbage collector sám nevidí → uvolňovat ručně
const gc = globalThis.gc || (() => {});
let doGc = 0;
function kroky(n) {
  for (let i = 0; i < n; i++) {
    snimek();
    bezVidea();
    if (++doGc % 120 === 0) gc();
  }
}
// náhodné mačkání: klávesa se drží 1–6 snímků, občas Esc nebo klik
function bota(n, klavesy, { esc = 0, kliky = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const k = klavesy[(Math.random() * klavesy.length) | 0];
    klavesa(k);
    kroky(1 + ((Math.random() * 6) | 0));
    if (Math.random() < 0.75) klavesa(k, 'keyup');
    if (Math.random() < esc) {
      klavesa('Escape');
      kroky(2);
      klavesa('Escape', 'keyup');
    }
    if (Math.random() < kliky) klik(Math.random() * 1422, Math.random() * 800);
  }
  for (const k of klavesy) klavesa(k, 'keyup');
}
const HRA = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyQ', 'KeyE', 'ShiftLeft', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const MENU = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];
const EREBOR = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ShiftLeft', 'Space', 'KeyF', 'KeyW', 'KeyQ', 'KeyE'];

const TEST_UCET = () => ({
  nick: 'TEST',
  pin: '0000',
  tokeny: 50000,
  zabito: 5000,
  vylepseni: { ohen: 3, bic: 3, dash: 3, mensi: 2, zivot: 3, obrana: 2, kriticky: 3, poskozeni: 2, rychlost: 2 },
  dokoncil: true,
  dokoncilK: true,
  inventar: {
    veci: [
      { u: 'a1', id: 'bic', en: 11 },
      { u: 'a2', id: 'kridla', en: 10 }
    ],
    nasazeno: { bic: 'a1', kridla: 'a2' },
    svitky: 3,
    prsteny: { moria: { en: 4 } }
  }
});

/* porovnání s uloženým základem: --zaklad uloží snímky jako základ, --porovnej je porovná pixel po pixelu
   (refaktoring nemá měnit obraz). Základ platí jen pro stejné scénáře ve stejném pořadí a stejný --rychle. */
const ZAKLAD = argv.includes('--zaklad'),
  POROVNEJ = argv.includes('--porovnej'),
  ZDIR = VYSTUP + 'zaklad-' + (VYBER.join('_') || 'vse') + (RYCHLE ? '-rychle' : '') + (argv.includes('--vyska') ? '-vyska' : '') + '/',
  porovnani = [];
if (ZAKLAD) fs.mkdirSync(ZDIR, { recursive: true });
function ulozSnimek(nazev, platno) {
  const c = platno || hlavniPlatno();
  try {
    if (!c || !(c.width > 0)) return;
    const png = c.toBuffer('image/png');
    fs.writeFileSync(VYSTUP + nazev + '.png', png);
    if (ZAKLAD) fs.writeFileSync(ZDIR + nazev + '.png', png);
    if (POROVNEJ) porovnani.push({ nazev, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data });
  } catch (e) {
    P.chyby.push({ faze: nazev, druh: 'snimek', text: String(e) });
  }
}
async function vyhodnotPorovnani() {
  const { loadImage, createCanvas } = (await import('module')).createRequire(import.meta.url)('@napi-rs/canvas');
  let rozdil = 0;
  console.log('\nPorovnání se základem (' + ZDIR.replace(REPO, '') + '):');
  for (const { nazev, data } of porovnani) {
    const f = ZDIR + nazev + '.png';
    if (!fs.existsSync(f)) {
      console.log('  ? ' + nazev + ' – základ chybí (spusť nejdřív se stejnými scénáři a --zaklad)');
      rozdil++;
      continue;
    }
    const im = await loadImage(fs.readFileSync(f)),
      c = createCanvas(im.width, im.height),
      x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    const z = x.getImageData(0, 0, im.width, im.height).data;
    let n = 0;
    if (z.length !== data.length) n = -1;
    else for (let i = 0; i < z.length; i += 4) if (z[i] !== data[i] || z[i + 1] !== data[i + 1] || z[i + 2] !== data[i + 2]) n++;
    console.log('  ' + (n ? '✗ ' : '✓ ') + nazev + (n ? (n < 0 ? ' – jiný rozměr' : ' – liší se ' + n + ' px') : ' – shodné'));
    if (n) rozdil++;
  }
  return rozdil;
}
// plátno Ereboru / Angmaru: největší plátno mimo hlavní
// herní plátno Ereboru / Angmaru: vložené do stránky a viditelné
const ereborPlatno = () => [...P.vlozena].find(c => c.style.display !== 'none');

const SCENARE = {
  uvodmenu() {
    kroky(90);
    klavesa('Enter');
    kroky(5);
    klavesa('Enter', 'keyup');
    kroky(60);
    if (!S.launched) throw new Error('po Enteru se úvod nespustil (S.launched je false)');
    bota(N(300), MENU, { esc: 0.05, kliky: 0.15 });
    M.goTitle();
    kroky(30);
    ulozSnimek('uvod');
  },
  moria() {
    M.goTitle();
    S.acct = null;
    H.startGame(false);
    kroky(60);
    if (S.state !== 'play') throw new Error('Moria se nespustila (stav ' + S.state + ')');
    bota(N(800), HRA);
    ulozSnimek('moria');
    klavesa('Escape');
    kroky(5);
    klavesa('Escape', 'keyup');
    if (S.state === 'play' && !S.paused) throw new Error('Esc nezapnul pauzu');
    // dotyk na tlačítko pauzy (na výšku je okno pauzy uprostřed výšky plátna a nahoře je pruh ukazatelů)
    klavesa('Escape');
    kroky(3);
    klavesa('Escape', 'keyup');
    if (S.paused) {
      const [bx, by, bw, bh] = PA.pauseBox(0);
      const vo = S.oy ? (S.CH - 800) / 2 : 0;
      klik(bx + bw / 2, by + bh / 2 + vo + (S.oy || 0));
      if (S.paused) throw new Error('klepnutí na „Pokračovat“ v pauze Morie nefunguje');
    }
    PA.setPause(false);
    // smrt: zásahy, dokud nedojdou životy
    for (let i = 0; i < 40 && S.state === 'play'; i++) {
      S.invuln = 0;
      S.dashT = 0;
      H.hurt();
      kroky(3);
    }
    kroky(120);
    if (S.state !== 'over') throw new Error('po ztrátě životů není konec hry (stav ' + S.state + ')');
    ulozSnimek('moria_konec');
  },
  moria_test() {
    M.goTitle();
    S.acct = TEST_UCET();
    H.startGame(false);
    kroky(60);
    if (!S.ENDL) throw new Error('účet TEST nezačal nekonečným bojem');
    bota(N(800), HRA);
    ulozSnimek('moria_test');
  },
  khazad() {
    M.goTitle();
    S.acct = TEST_UCET();
    K.exOpen();
    kroky(90);
    if (!EX.on) throw new Error('Khazad-dûm se neotevřel');
    bota(N(800), HRA);
    ulozSnimek('khazad');
    klavesa('Escape');
    kroky(5);
    klavesa('Escape', 'keyup');
    if (!S.paused) throw new Error('Esc v Khazad-dûmu nezapnul pauzu');
    bota(N(40), MENU);
    PA.setPause(false);
    K.exClose();
    kroky(10);
    if (EX.on) throw new Error('Khazad-dûm se nezavřel');
  },
  async erebor() {
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('erebor');
    // obrázky se dekódují přes Promise (decode) – bez čekání by zůstala obrazovka načítání
    await cekej();
    kroky(240);
    if (!S.ereborOpen) throw new Error('Erebor se neotevřel');
    bota(N(800), EREBOR);
    ulozSnimek('erebor', ereborPlatno());
    // pauza na dotyku (⏸): překryv dokreslený přímo na poslední snímek – bez dalších kroků, ať se nemění náhoda
    {
      const c = ereborPlatno();
      (await imp('js/erebor/hud.js')).kresliPauzu(c.getContext('2d'), ER.ES.VW, ER.ES.VH);
      ulozSnimek('erebor_pauza', c);
    }
    // Esc zapne pauzu (ne zavře level), Esc znovu ji vypne, v pauze projde nabídka až na „Zpět do menu“
    klavesa('Escape');
    kroky(3);
    klavesa('Escape', 'keyup');
    if (!ER.ES.pauza) throw new Error('Esc v Ereboru nezapnul pauzu');
    ER.pauzaAkce(1);
    ER.pauzaAkce(1);
    ER.pauzaAkce(3);
    kroky(3);
    ER.ES.pzeb = false;
    ER.pauzaAkce(0);
    if (ER.ES.pauza) throw new Error('Pokračovat nevypnulo pauzu');
    ER.nastavPauzu(true);
    ER.pauzaAkce(4);
    ER.pauzaAkce(4);
    if (S.ereborOpen) throw new Error('Zpět do menu nezavřelo level');
    if (S.ereborOpen) ER.ereborClose();
    kroky(10);
  },
  async angmar() {
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    // obrázky se dekódují přes Promise (decode) – bez čekání by zůstala obrazovka načítání
    await cekej();
    kroky(240);
    if (!S.ereborOpen) throw new Error('Angmar se neotevřel');
    bota(N(1200), EREBOR);
    ulozSnimek('angmar', ereborPlatno());
    ER.ereborClose();
    kroky(10);
  },
  // Hlubiny – Útěk z hlubin: běh doprava s útoky, volba z truhly, pak zkratka k lávovému červovi až do vítězství
  async hlubiny() {
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('hlubiny');
    await cekej();
    kroky(240);
    if (!S.ereborOpen) throw new Error('Hlubiny se neotevřely');
    const HL = await imp('js/hlubiny/hlubiny.js'),
      CV = await imp('js/hlubiny/cerv.js'),
      { G } = await imp('js/erebor/souboj.js');
    const BEH = ['ArrowRight', 'ArrowRight', 'ArrowRight', 'KeyE', 'Space', 'ShiftLeft', 'KeyQ', 'ArrowLeft'];
    let truhly = 0;
    for (let k = 0; k < 10; k++) {
      bota(N(120), BEH);
      if (HL.H.volba) {
        klavesa('Digit1');
        kroky(2);
        klavesa('Digit1', 'keyup');
        if (HL.H.volba) throw new Error('Hlubiny: klávesa 1 nevybrala vylepšení z truhly');
        truhly++;
      }
      G.zB = G.zBmax; // bot nemá umřít dřív, než projde celý level
    }
    ulozSnimek('hlubiny', ereborPlatno());
    const w = ER.ES.VW,
      h = ER.ES.VH,
      skoc = xh => {
        ER.B.x = (xh * h) / w;
        HL.H.zaval = Math.min(HL.H.zaval, xh - 3);
      };
    // truhla: nabídka vylepšení
    const tr = HL.TRAT.truhly.find(t => t.t < 0);
    skoc(tr.x - 0.1);
    kroky(30);
    if (!HL.H.volba) throw new Error('Hlubiny: truhla nenabídla vylepšení');
    ulozSnimek('hlubiny_truhla', ereborPlatno());
    klik(...HL.H.karty[1].slice(0, 2).map(v => v + 20));
    if (HL.H.volba) throw new Error('Hlubiny: kliknutí nevybralo vylepšení');
    // láva, římsa a valící se balvan
    skoc(HL.TRAT.balv[0].x - 2.2);
    kroky(70);
    ulozSnimek('hlubiny_balvan', ereborPlatno());
    // zavřená brána
    const g0 = HL.TRAT.mrize[0];
    skoc(g0.x - 0.6);
    bota(N(60), ['KeyE', 'Space', 'ArrowRight']);
    ulozSnimek('hlubiny_brana', ereborPlatno());
    // zkratka: brány otevřené, Balrog u doupěte červa
    for (const g of HL.TRAT.mrize) g.hp = 0;
    skoc(HL.TRAT.bossX + 1.5);
    for (let i = 0; i < 400 && HL.H.stav !== 'boss'; i++) kroky(2);
    if (HL.H.stav !== 'boss') throw new Error('Hlubiny: souboj s červem nezačal (' + HL.H.stav + ')');
    let fotka = 0;
    for (let i = 0; i < 3000 && !G.konec; i++) {
      G.zB = G.zBmax;
      if (!fotka && HL.H.boss && HL.H.boss.stav === 'venku' && HL.H.boss.t < 2) {
        fotka = 1;
        ulozSnimek('hlubiny_cerv', ereborPlatno());
      }
      if (fotka && CV.cervBod()) CV.cervZasah(700, 0, 0);
      if (HL.H.volba) HL.hlVyber(0);
      kroky(2);
    }
    if (G.konec !== 'vyhra') throw new Error('Hlubiny: červ nepadl / konec = ' + G.konec);
    kroky(120);
    ulozSnimek('hlubiny_konec', ereborPlatno());
    ER.ereborClose();
    kroky(10);
    if (!truhly) console.log('  (Hlubiny: bot nedošel k truhle)');
  },
  // Angmar: šipka dolů + Shift = propadnutí o patro níž; na nejnižší úrovni pod mapu (nahoře znovu, −1000 životů)
  async propad() {
    const AN = await imp('js/angmar/angmar.js');
    const SO = await imp('js/erebor/souboj.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    kroky(60);
    const zmackni = (k, n = 2) => {
      klavesa(k);
      kroky(n);
      klavesa(k, 'keyup');
    };
    // stav „intro“ přeskočit, nepřátelé nesmí rušit
    AN.A.stav = 'vlna';
    const log = [];
    for (let i = 0; i < 6; i++) {
      kroky(40);
      const z0 = ER.B.zak,
        hp0 = SO.G.zB;
      klavesa('ArrowDown');
      zmackni('ShiftLeft', 1);
      kroky(60);
      klavesa('ArrowDown', 'keyup');
      log.push([z0.toFixed(2), ER.B.zak.toFixed(2), hp0 - SO.G.zB, AN.A.pod ? 'pod' : '', AN.A.propad, ER.B.x.toFixed(2)]);
    }
    console.log('  propad [zak před, po, ztráta hp]:', JSON.stringify(log));
    ER.ereborClose();
    kroky(10);
  },
  // křídla: opakované mávnutí ve vzduchu (Shift) = levitace, série podle stupně vylepšení Skok
  async kridla() {
    const SO = await imp('js/erebor/souboj.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('erebor');
    await cekej();
    kroky(120);
    const zmackni = (k, n = 2) => {
      klavesa(k);
      kroky(n);
      klavesa(k, 'keyup');
    };
    const v = [];
    zmackni('ShiftLeft', 1);
    kroky(24); // odraz
    for (let i = 0; i < 8; i++) {
      zmackni('ShiftLeft', 1);
      kroky(6);
      v.push(+ER.B.zak.toFixed(2));
    }
    console.log('  kridla výška po mávnutích:', JSON.stringify(v), 'zbývá', SO.G.letNab, 'lt', ER.B.lt);
    ulozSnimek('kridla', ereborPlatno());
    kroky(400);
    console.log('  po přistání: zak', ER.B.zak.toFixed(2), 'lt', ER.B.lt, 'letNab', SO.G.letNab);
    ER.ereborClose();
    kroky(10);
  },
  // Angmar: dopad z výšky zraní nepřátele pod Balrogem
  async dopad() {
    const AN = await imp('js/angmar/angmar.js');
    const ZA = await imp('js/angmar/zasahy.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    kroky(60);
    AN.A.stav = 'vlna';
    const w = 1280,
      h = 720,
      e = { hp: 700, hpMax: 700, x: ER.B.x * w, g: ER.B.zak, t: { vys: 0.2, body: 0 }, led: 0, hit: 0, stun: 0, typ: 'troll', smer: 1 };
    AN.nep.push(e);
    ZA.angDopad(0.3, { B: ER.B, w, h });
    console.log('  dopad: hp po dopadu z 0,3 h:', Math.round(e.hp), 'z 700');
    if (e.hp >= 700) throw new Error('dopad nezranil nepřítele');
    ER.ereborClose();
    kroky(10);
  },
  // Angmar: nepřátelé se dostanou k Balrogovi i na jiném patře (skok nahoru, propadnutí dolů)
  async patra() {
    const AN = await imp('js/angmar/angmar.js');
    const SO = await imp('js/erebor/souboj.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    kroky(240);
    const w = ER.ES.VW,
      h = ER.ES.VH,
      W = AN.sirkaSvetaPx(h);
    const zkus = (nazev, bxp, exp, vteriny) => {
      AN.nep.length = 0;
      AN.A.stav = 'vlna';
      ER.B.x = (W * bxp) / 100 / w;
      ER.B.zak = AN.angPovrch(ER.B.x, 9, w, h);
      kroky(5);
      const t = AN.TYPY_.skret,
        x = (W * exp) / 100,
        e = { typ: 'skret', t, x, g: AN.angPovrch(x / w, 9, w, h), hp: 1e6, hpMax: 1e6, smer: 1, vz: 0, stun: 0, utok: -1, cd: 9, led: 0, tavT: 0, hit: 0, ph: 0 };
      AN.nep.push(e);
      let dosel = -1;
      for (let i = 0; i < vteriny * 60; i++) {
        SO.G.nezr = 5;
        SO.G.zB = 4000;
        kroky(1);
        if (dosel < 0 && Math.abs(e.x - ER.B.x * w) < h * 0.2 && Math.abs(e.g - ER.B.zak) < 0.1) dosel = i / 60;
        ER.B.x = (W * bxp) / 100 / w;
      }
      console.log('  patra', nazev + ': k Balrogovi došel za', dosel < 0 ? 'NEDOŠEL (g ' + e.g.toFixed(2) + ' vs ' + ER.B.zak.toFixed(2) + ')' : dosel.toFixed(1) + ' s');
    };
    zkus('nepřítel na horní plošině → Balrog nahoře vlevo', 35, 60, 25);
    zkus('Balrog vysoko uprostřed, nepřítel vpravo nahoře', 60, 92, 25);
    zkus('Balrog vpravo nahoře, nepřítel uprostřed', 90, 40, 25);
    ER.ereborClose();
    kroky(10);
  },
  // záře +11 kolem biče ve hře
  async bic() {
    globalThis.__botBezZare = false;
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('erebor');
    await cekej();
    kroky(120);
    klavesa('KeyE');
    kroky(2);
    klavesa('KeyE', 'keyup');
    kroky(14);
    {
      const AU = await imp('js/zaklad/aura.js');
      const z = AU.zareVrstvy(ER.obr.bic, 11);
      const d = z.g.getContext('2d').getImageData(0, 0, z.g.width, z.g.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++;
      console.log('  bic záře: pixelů s alfa >10:', n, 'z', d.length / 4, 'rozměr', z.g.width + 'x' + z.g.height);
    }
    ulozSnimek('bic_zare', ereborPlatno());
    globalThis.__botBezZare = true;
    ER.ereborClose();
    kroky(10);
  },
  // záře +11 kolem biče v Morii a Khazad-dûmu (vrstvený bič) – snímek uprostřed švihu
  async bic_hra() {
    globalThis.__botBezZare = false;
    M.goTitle();
    S.acct = TEST_UCET();
    H.startGame(false);
    kroky(60);
    for (let i = 0; i < 4; i++) {
      klavesa('KeyE');
      kroky(2);
      klavesa('KeyE', 'keyup');
      kroky(10 + i * 3);
    }
    ulozSnimek('bic_moria');
    S.state = 'title';
    M.goTitle();
    K.exOpen();
    kroky(90);
    for (let i = 0; i < 3; i++) {
      klavesa('KeyE');
      kroky(2);
      klavesa('KeyE', 'keyup');
      kroky(8 + i * 3);
    }
    ulozSnimek('bic_khazad');
    K.exClose();
    globalThis.__botBezZare = true;
  },
  // Angmar: úvod (celá mapa → přiblížení k Balrogovi) a editor s celou mapou
  async uvod() {
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    for (let i = 0; i < 5; i++) {
      kroky(i === 0 ? 20 : 30);
      ulozSnimek('uvod_' + i, ereborPlatno());
    }
    klavesa('KeyO');
    kroky(2);
    klavesa('KeyO', 'keyup');
    kroky(60);
    ulozSnimek('uvod_editor', ereborPlatno());
    // editor zavřít – jinak zůstane zapnutý a scénář editor ho klávesou O vypne
    klavesa('KeyO');
    kroky(2);
    klavesa('KeyO', 'keyup');
    ER.ereborClose();
    kroky(10);
  },
  // Angmar: svislá kamera – Balrog na nejvyšší plošině prvního kola musí být vidět
  async kamera() {
    const AN = await imp('js/angmar/angmar.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    kroky(60);
    AN.A.stav = 'vlna';
    const w = ER.ES.VW,
      h = ER.ES.VH;
    ER.B.x = (AN.sirkaSvetaPx(h) * 0.93) / w;
    ER.B.zak = 1.15;
    kroky(200);
    console.log('  kamera: kamY', Math.round(ER.ES.kamY), 'zak', ER.B.zak.toFixed(2));
    ulozSnimek('kamera_nahore', ereborPlatno());
    ER.B.x = 0.3;
    kroky(200);
    ulozSnimek('kamera_dole', ereborPlatno());
    ER.ereborClose();
    kroky(10);
  },
  // editor Angmaru (klávesa O, účet TEST): chodník tažením, ohniště, vlny, zpět, výchozí
  async editor() {
    // editor je nástroj pro počítač (klávesa O + myš); souřadnice tažení platí pro obraz na šířku
    if (argv.includes('--vyska')) return console.log('  editor: na výšku se netestuje (nástroj pro počítač)');
    const AN = await imp('js/angmar/mapa-akty.js');
    M.goTitle();
    S.acct = TEST_UCET();
    await R.spustLevel('angmar');
    await cekej();
    kroky(60);
    const zmackni = k => {
      klavesa(k);
      kroky(2);
      klavesa(k, 'keyup');
    };
    const a = () => AN.angAkty()[AN.angAktIndex()],
      pl0 = a().pl.length,
      br0 = a().braz.length;
    zmackni('KeyO');
    zmackni('Digit1');
    // nový chodník tažením přes prázdné místo nahoře
    mys('pointerdown', 300, 120);
    for (let x = 320; x <= 700; x += 40) mys('pointermove', x, 130);
    mys('pointerup', 700, 130);
    kroky(5);
    if (a().pl.length !== pl0 + 1) throw new Error('editor: tažením nevznikl chodník (' + a().pl.length + ')');
    // posun nového chodníku za střed
    mys('pointerdown', 500, 125);
    mys('pointermove', 520, 165);
    mys('pointerup', 520, 165);
    zmackni('Digit2');
    klik(900, 300);
    if (a().braz.length !== br0 + 1) throw new Error('editor: klikem nevzniklo ohniště');
    zmackni('Digit3');
    const v0 = a().vlny[0][0];
    zmackni('Equal');
    zmackni('Equal');
    if (a().vlny[0][0] !== v0 + 2) throw new Error('editor: + nepřidalo nepřítele do vlny');
    zmackni('KeyN');
    zmackni('BracketRight');
    zmackni('BracketLeft');
    kroky(20);
    ulozSnimek('editor', ereborPlatno());
    for (let i = 0; i < 6; i++) zmackni('KeyZ');
    if (a().pl.length !== pl0 || a().braz.length !== br0 || a().vlny[0][0] !== v0)
      throw new Error('editor: Z nevrátilo změny');
    zmackni('KeyR');
    zmackni('KeyO');
    bota(N(200), EREBOR); // hra po editaci běží dál
    ER.ereborClose();
    kroky(10);
  },
  // šablona nového levelu (js/erebor/level-sablona.js) musí jít spustit – ať se nerozbije s enginem
  async sablona() {
    const { SABLONA } = await imp('js/erebor/level-sablona.js');
    M.goTitle();
    S.acct = TEST_UCET();
    ER.otevriLevel(SABLONA);
    await cekej();
    kroky(120);
    if (!S.ereborOpen) throw new Error('šablona levelu se neotevřela');
    bota(N(400), EREBOR);
    ulozSnimek('sablona', ereborPlatno());
    ER.ereborClose();
    kroky(10);
  },
  // skutečná klepnutí na tlačítka oken: poloha tlačítka se vezme z toho, kam se opravdu nakreslilo (matice plátna),
  // a klepne se prstem – ověří, že zásah (cpos, vOff, S.vk, pruh S.oy) sedí s kreslením i na telefonu na výšku
  async okna() {
    M.goTitle();
    S.launched = true;
    kroky(20);
    const LV = await imp('js/zaklad/levely.js');
    const testy = [
      ['Levely', () => LV.levelyOpen(), () => !S.lvlOpen],
      ['Obchod', () => ((S.shopOpen = true), (S.ssel = 0)), () => !S.shopOpen],
      ['Nastavení', () => ((S.setOpen = true), (S.setMode = 0), (S.setSel = 0)), () => !S.setOpen],
      ['Inventář', () => INV.invOpen(), () => !S.invOpen],
      ['Skiny', () => ((S.skinOpen = true), (S.skinSel = 0)), () => !S.skinOpen]
    ];
    for (const [jm, otevri, zavreno] of testy) {
      otevri();
      kroky(3);
      const r = najdiPopisek('Zpět');
      if (!r) throw new Error(jm + ': tlačítko Zpět se nenakreslilo');
      dotyk(r.x, r.y);
      kroky(3);
      if (!zavreno()) throw new Error(jm + ': klepnutí na nakreslené Zpět (' + r.x.toFixed(0) + ', ' + r.y.toFixed(0) + ') okno nezavřelo');
      M.goTitle();
      kroky(3);
    }
    // pauza ve hře: Moria i Khazad-dûm (na výšku kreslí pauzu každá jinak – pás 16:9 / celá výška)
    S.acct = null;
    H.startGame(false);
    kroky(60);
    PA.setPause(true);
    kroky(3);
    let r = najdiPopisek('Pokračovat');
    if (!r) throw new Error('Pauza Morie: Pokračovat se nenakreslilo');
    dotyk(r.x, r.y);
    kroky(3);
    if (S.paused) throw new Error('Pauza Morie: klepnutí na Pokračovat (' + r.x.toFixed(0) + ', ' + r.y.toFixed(0) + ') pauzu nezrušilo');
    M.goTitle();
    kroky(3);
    K.exOpen();
    kroky(30);
    PA.setPause(true);
    kroky(3);
    r = najdiPopisek('Pokračovat');
    if (!r) throw new Error('Pauza Khazad-dûmu: Pokračovat se nenakreslilo');
    dotyk(r.x, r.y);
    kroky(3);
    if (S.paused) throw new Error('Pauza Khazad-dûmu: klepnutí na Pokračovat (' + r.x.toFixed(0) + ', ' + r.y.toFixed(0) + ') pauzu nezrušilo');
    K.exClose();
    M.goTitle();
    kroky(3);
    ulozSnimek('okna');
  },
  mapa() {
    M.goTitle();
    MS.worldOpen();
    kroky(30);
    bota(N(200), ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    ulozSnimek('mapa');
    MS.mapClose();
    kroky(10);
  },
  async inventar() {
    M.goTitle();
    S.acct = TEST_UCET();
    INV.invOpen();
    kroky(5);
    await new Promise(r => setTimeout(r, 1500)); // dynamický import a obrázky Balroga z Erebor
    kroky(30);
    await new Promise(r => setTimeout(r, 1500)); // obrázky dílů se začnou načítat až po načtení modulu
    bota(N(150), ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyQ', 'KeyE']);
    S.invSkin = 0;
    kroky(20);
    ulozSnimek('inventar');
    INV.invClose();
    kroky(10);
  }
};

function casy(a) {
  if (!a || !a.length) return { n: 0, prumer: 0, p95: 0, max: 0 };
  const t = [...a].sort((x, y) => x - y);
  return {
    n: t.length,
    prumer: t.reduce((x, y) => x + y, 0) / t.length,
    p95: t[Math.floor(t.length * 0.95)],
    max: t[t.length - 1]
  };
}
// popisek tlačítka (text začínající `co`) z jednoho snímku hlavního plátna → jeho střed v CSS px (podle matice plátna)
function najdiPopisek(co) {
  const c = hlavniPlatno(),
    x = c.getContext('2d'),
    zaz = [],
    ft = x.fillText;
  x.fillText = function (t, tx, ty, ...a) {
    if (String(t).startsWith(co)) {
      const m = x.getTransform(),
        vel = +((/(\d+(?:\.\d+)?)px/.exec(x.font) || [])[1] || 20),
        st = x.textBaseline === 'middle' ? 0 : -vel * 0.35, // střed písmen (u účaří je o ~třetinu výšky výš)
        cy = ty + st;
      zaz.push({ x: (m.a * tx + m.c * cy + m.e) * (1422 / c.width), y: (m.b * tx + m.d * cy + m.f) * (1422 / c.width) });
    }
    return ft.call(this, t, tx, ty, ...a);
  };
  try {
    kroky(2); // na telefonu se v menu kreslí jen každý druhý snímek (30 snímků/s, zaklad/snimky.js)
  } finally {
    delete x.fillText;
  }
  return zaz[zaz.length - 1] || null;
}
const jmena = VYBER.length ? VYBER : Object.keys(SCENARE);
const vysledky = [];
for (const j of jmena) {
  if (!SCENARE[j]) {
    console.log('Neznámý scénář: ' + j + ' (jsou: ' + Object.keys(SCENARE).join(', ') + ')');
    process.exit(2);
  }
  P.faze = j;
  P.ft = [];
  const t0 = process.hrtime.bigint(),
    c0 = P.chyby.length;
  let pad = null;
  try {
    await cekej(); // načtené obrázky z minulého scénáře / úvodu
    await SCENARE[j]();
  } catch (e) {
    pad = e;
    P.chyby.push({ faze: j, druh: 'scenar', text: (e.stack || String(e)).slice(0, 1500) });
  }
  // po scénáři zpátky do menu (další scénář začíná z čistého stavu)
  try {
    if (S.ereborOpen) ER.ereborClose();
    if (EX.on) K.exClose();
    if (S.paused) PA.setPause(false);
    M.goTitle();
    kroky(5);
  } catch (e) {
    P.chyby.push({ faze: j, druh: 'uklid', text: String(e.stack || e) });
  }
  const s = Number(process.hrtime.bigint() - t0) / 1e9;
  const ft = casy(P.ft);
  P.ft = null;
  vysledky.push({ j, chyb: P.chyby.length - c0, s, pad, ft });
  process.stdout.write(
    (P.chyby.length - c0 ? '✗ ' : '✓ ') +
      j.padEnd(11) +
      s.toFixed(1).padStart(6) +
      ' s  snímek ø ' +
      ft.prumer.toFixed(1).padStart(5) +
      ' ms, 95 % ' +
      ft.p95.toFixed(1).padStart(5) +
      ' ms (' +
      ft.n +
      ')' +
      (pad ? '  – ' + pad.message : '') +
      '\n'
  );
}
// čas snímku: tabulka od nejpomalejšího a porovnání se základem (testy/vystup/casy[-vyska].json, --zaklad / --porovnej)
{
  const soubor = VYSTUP + 'casy' + (argv.includes('--vyska') ? '-vyska' : '') + (argv.includes('--raster') ? '-raster' : '') + (RYCHLE ? '-rychle' : '') + '.json',
    zakl = soubor.replace('.json', '-zaklad.json'),
    data = Object.fromEntries(vysledky.map(v => [v.j, v.ft]));
  let z = null;
  try {
    z = JSON.parse(fs.readFileSync(zakl, 'utf8'));
  } catch (e) {
    z = null;
  }
  console.log('\nČAS SNÍMKU (bot, procesor + Skia; od nejpomalejšího):');
  for (const v of [...vysledky].sort((a, b) => b.ft.prumer - a.ft.prumer)) {
    const b0 = POROVNEJ && z && z[v.j];
    console.log(
      '  ' +
        v.j.padEnd(11) +
        ' ø ' +
        v.ft.prumer.toFixed(2).padStart(6) +
        ' ms  95 % ' +
        v.ft.p95.toFixed(2).padStart(6) +
        ' ms' +
        (b0 ? '   (základ ø ' + b0.prumer.toFixed(2) + ', 95 % ' + b0.p95.toFixed(2) + ' → ' + ((v.ft.prumer / b0.prumer - 1) * 100).toFixed(0) + ' %)' : '')
    );
  }
  fs.writeFileSync(soubor, JSON.stringify(data, null, 1));
  if (ZAKLAD) fs.writeFileSync(zakl, JSON.stringify(data, null, 1));
}
// stejné chyby jen jednou
const videno = new Set(),
  unik = P.chyby.filter(c => {
    const k = c.faze + c.text.split('\n')[0];
    if (videno.has(k)) return false;
    videno.add(k);
    return true;
  });
if (unik.length) {
  console.log('\nCHYBY (' + unik.length + '):');
  for (const c of unik) console.log('\n[' + c.faze + ' · ' + c.druh + ']\n' + c.text);
}
console.log('\nSnímky obrazovky: testy/vystup/' + (ZAKLAD ? '  (uloženy i jako základ: ' + ZDIR.replace(REPO, '') + ')' : ''));
if (POROVNEJ && (await vyhodnotPorovnani())) process.exitCode = 1;
process.exit(unik.length || process.exitCode ? 1 : 0);
