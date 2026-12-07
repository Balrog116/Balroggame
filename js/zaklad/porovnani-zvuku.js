/* Porovnání zvukových efektů: starý (soubor nebo syntetický) × verze 1–3 návrhu ze zvuky/navrhy/.
   Otevírá se z Nastavení → Porovnat zvuky. HTML vrstva nad plátnem (jako město). */
import { S } from './stav.js';
import {
  SFX_SOUBORY,
  ZVOLBA,
  ac,
  nactiNavrh,
  navrh,
  navrhKlic,
  prehrajPorovnani,
  ulozZvolbu
} from './zvuk.js';

const POPIS = {
  eat: 'Zabití skřeta',
  troll: 'Zabití trolla',
  hit: 'Balrog přišel o život',
  boom: 'Zásah Gandalfa (výbuch)',
  shoot: 'Gandalf vystřelí kouzlo',
  level: 'Dokončená vlna',
  lose: 'Prohra',
  win: 'Výhra nad Gandalfem',
  arrow: 'Skurut vystřelí šíp',
  comboUp: 'Vyšší combo',
  comboLost: 'Ztráta comba',
  fire: 'Chrlení ohně',
  dash: 'Skok',
  whip: 'Bič',
  menu: 'Přejíždění tlačítek v menu',
  enchJiskry: 'Enchant – jiskření čtverečků',
  enchOk: 'Enchant prošel',
  enchRup: 'Enchant – předmět rupnul'
};
// efekty, které se právě porovnávají, a kolik verzí návrhu mají (zvuky/navrhy/<jméno>_1..n.mp3)
const POROVNAT_POCET = {}, // teď nic – hotovo: zabití skřeta = verze 1, combo zůstalo původní
  POROVNAT = Object.keys(POROVNAT_POCET),
  verze = k => Array.from({ length: POROVNAT_POCET[k] }, (_, i) => i + 1);
let koren = null,
  poZavreni = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function styl() {
  const s = el('style');
  s.textContent = `
#porovnani{position:fixed;inset:0;z-index:1000;background:rgba(6,3,2,.96);color:#ffd9a0;font-family:Georgia,serif;
  overflow:auto;padding:16px;box-sizing:border-box}
#porovnani h2{color:#ff9a2e;text-align:center;margin:4px 0 4px;font-size:30px}
#porovnani .pz-nap{text-align:center;color:#bbb;font-size:15px;margin:0 auto 12px;max-width:760px}
#porovnani .pz-rad{display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:760px;margin:0 auto 8px;
  padding:8px 10px;border:1px solid #5a3412;border-radius:8px;background:rgba(40,18,6,.6)}
#porovnani .pz-jm{flex:1 1 200px;font-size:18px}
#porovnani .pz-jm small{display:block;color:#a98;font-size:12px}
#porovnani button{font:inherit;font-size:16px;color:#ffd9a0;background:#3a1a08;border:1px solid #8a4a14;border-radius:6px;
  padding:7px 12px;cursor:pointer;touch-action:manipulation}
#porovnani button:hover{background:#5a2a0c}
#porovnani button:disabled{opacity:.35;cursor:default}
#porovnani .pz-vol button.on{background:#c8601a;color:#fff;border-color:#ffb060}
#porovnani .pz-vol{display:flex;gap:0}
#porovnani .pz-vol button:first-child{border-radius:6px 0 0 6px}
#porovnani .pz-vol button:last-child{border-radius:0 6px 6px 0}
#porovnani .pz-dole{text-align:center;margin:14px auto;max-width:760px}
#porovnani .pz-souhrn{color:#bbb;font-size:14px;margin-top:10px;user-select:text}`;
  document.head.appendChild(s);
}
function vykresli() {
  koren.textContent = '';
  koren.appendChild(el('h2', '', 'Porovnání zvuků'));
  koren.appendChild(
    el(
      'p',
      'pz-nap',
      '▶ Starý = dnešní zvuk ve hře, ▶ 1 / 2 / 3 = nové návrhy z ElevenLabs. Dole v řádku vybereš, který ' +
        'zvuk se má ve hře opravdu používat – můžeš si to hned zahrát. Volba platí jen v tomto prohlížeči.'
    )
  );
  POROVNAT.forEach(k => {
    const ma = v => {
        const n = navrh[navrhKlic(k, v)];
        return !!(n && n.buf);
      },
      nacita = verze(k).some(v => {
        const n = navrh[navrhKlic(k, v)];
        return !n || n.stav === 'nacitam';
      }),
      pocet = verze(k).filter(ma).length,
      r = el('div', 'pz-rad'),
      jm = el('div', 'pz-jm', POPIS[k] || k);
    jm.appendChild(
      el(
        'small',
        '',
        SFX_SOUBORY[k] + (nacita ? ' · návrhy se načítají…' : pocet ? '' : ' · nové návrhy zatím nejsou')
      )
    );
    r.appendChild(jm);
    const bs = el('button', '', '▶ Starý');
    bs.onclick = () => prehrajPorovnani(k, 0);
    r.appendChild(bs);
    verze(k).forEach(v => {
      const b = el('button', '', '▶ ' + v);
      b.disabled = !ma(v);
      b.onclick = () => prehrajPorovnani(k, v);
      r.appendChild(b);
    });
    const vol = el('div', 'pz-vol'),
      zvol = ZVOLBA[k] > 0 ? ZVOLBA[k] : 0;
    [0, ...verze(k)].forEach(v => {
      const b = el('button', zvol === v ? 'on' : '', v ? String(v) : 'Ve hře: starý');
      if (v) b.disabled = !ma(v);
      b.onclick = () => {
        if (v) ZVOLBA[k] = v;
        else delete ZVOLBA[k];
        ulozZvolbu();
        vykresli();
      };
      vol.appendChild(b);
    });
    r.appendChild(vol);
    koren.appendChild(r);
  });
  const d = el('div', 'pz-dole'),
    z = el('button', '', 'Zavřít (Esc)');
  z.onclick = zvukyClose;
  d.appendChild(z);
  const nove = POROVNAT.filter(k => ZVOLBA[k] > 0);
  d.appendChild(
    el(
      'div',
      'pz-souhrn',
      !POROVNAT.length
        ? 'Teď nejsou žádné nové návrhy k porovnání.'
        : nove.length
          ? 'Nové ve hře: ' + nove.map(k => (POPIS[k] || k) + ' – verze ' + ZVOLBA[k]).join(', ')
          : 'Ve hře zatím hrají jen staré zvuky.'
    )
  );
  koren.appendChild(d);
}
export function zvukyOpen(zpet) {
  ac();
  poZavreni = zpet || null;
  if (!koren) {
    styl();
    koren = el('div');
    koren.id = 'porovnani';
    document.body.appendChild(koren);
  }
  S.zvukyOpen = true;
  koren.hidden = false;
  vykresli();
  // stáhnout všechny návrhy; po každém načtení překreslit
  POROVNAT.forEach(k =>
    verze(k).forEach(v =>
      nactiNavrh(k, v).then(() => {
        if (S.zvukyOpen) vykresli();
      })
    )
  );
}
export function zvukyClose() {
  S.zvukyOpen = false;
  if (koren) koren.hidden = true;
  if (poZavreni) poZavreni();
}
S.zvukyOpen = false;
// klávesy nesmí ovládat hru pod porovnáním; Esc zavře
addEventListener(
  'keydown',
  e => {
    if (!S.zvukyOpen) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape' && !e.repeat) zvukyClose();
  },
  true
);
