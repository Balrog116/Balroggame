/* Město Khazad-dûm: statická data klienta – názvy surovin, ikony (SVG), rozmístění budov v obrázku města,
   popisy budov a formátování času. Čísla (ceny, časy, produkce) posílá server (mesto_def v supabase/mesto.sql). */

import { OBR_WEB } from '../zaklad/obrazky-web.js';

export const SUROVINY = {
  zlato: 'Zlato',
  zelezo: 'Železo',
  drevo: 'Dřevo',
  hlina: 'Hlína',
  drahokamy: 'Drahokamy',
  mithril: 'Mithril',
  temna: 'Temná energie',
  tokeny: 'Temná energie (tokeny)'
};

/* Ikony surovin jako SVG (viewBox 0 0 100 100). Vlastní PNG v obrazky/mesto/ikony/<id>.png má přednost. */
const SVG = {
  zlato:
    '<ellipse cx="50" cy="72" rx="34" ry="11" fill="#8a5d10"/><rect x="16" y="60" width="68" height="12" fill="#b07a14"/><ellipse cx="50" cy="60" rx="34" ry="11" fill="#e8b23a"/><ellipse cx="50" cy="60" rx="22" ry="6" fill="none" stroke="#a8740e" stroke-width="2"/><ellipse cx="58" cy="42" rx="30" ry="10" fill="#8a5d10"/><rect x="28" y="30" width="60" height="12" fill="#b07a14"/><ellipse cx="58" cy="30" rx="30" ry="10" fill="#f5c84c"/><ellipse cx="58" cy="30" rx="19" ry="5" fill="none" stroke="#a8740e" stroke-width="2"/>',
  zelezo:
    '<polygon points="8,72 32,52 96,52 72,72" fill="#9aa3ad"/><polygon points="8,72 72,72 72,84 8,84" fill="#5f6770"/><polygon points="72,72 96,52 96,64 72,84" fill="#444b53"/><polygon points="18,50 42,30 94,30 70,50" fill="#b4bcc5"/><polygon points="18,50 70,50 70,60 18,60" fill="#6c757e"/><polygon points="70,50 94,30 94,40 70,60" fill="#4d545c"/><line x1="32" y1="42" x2="78" y2="36" stroke="#e6ecf2" stroke-width="2"/>',
  drevo:
    '<rect x="8" y="58" width="74" height="22" rx="11" fill="#7a4a24"/><ellipse cx="82" cy="69" rx="10" ry="11" fill="#d9a066"/><ellipse cx="82" cy="69" rx="5" ry="6" fill="none" stroke="#9b6a38" stroke-width="2"/><rect x="16" y="32" width="72" height="22" rx="11" fill="#8a5630"/><ellipse cx="88" cy="43" rx="10" ry="11" fill="#e3ad73"/><ellipse cx="88" cy="43" rx="5" ry="6" fill="none" stroke="#9b6a38" stroke-width="2"/><line x1="18" y1="66" x2="62" y2="66" stroke="#5c3518" stroke-width="2"/>',
  hlina:
    '<rect x="6" y="58" width="42" height="20" rx="3" fill="#a5532f"/><rect x="50" y="58" width="42" height="20" rx="3" fill="#b25f36"/><rect x="28" y="36" width="42" height="20" rx="3" fill="#c06a3e"/><rect x="6" y="58" width="42" height="5" fill="#cf7c4d"/><rect x="50" y="58" width="42" height="5" fill="#d98656"/><rect x="28" y="36" width="42" height="5" fill="#e09264"/>',
  drahokamy:
    '<polygon points="30,22 52,22 62,38 41,80 20,38" fill="#c0233a"/><polygon points="30,22 52,22 46,38 36,38" fill="#e8576b"/><polygon points="20,38 36,38 41,80" fill="#8c1527"/><polygon points="62,30 80,30 90,44 72,74 54,44" fill="#2a7bd8"/><polygon points="62,30 80,30 76,44 66,44" fill="#6fb2ff"/><polygon points="54,44 66,44 72,74" fill="#1a4f94"/>',
  mithril:
    '<polygon points="50,6 64,36 58,90 42,90 36,36" fill="#cfe6f5"/><polygon points="50,6 64,36 50,40" fill="#ffffff"/><polygon points="36,36 50,40 42,90" fill="#8fb6cf"/><polygon points="24,42 34,56 30,88 20,88 16,58" fill="#a9cbe0"/><polygon points="76,42 84,58 80,88 70,88 66,56" fill="#b9d8ea"/><circle cx="56" cy="22" r="3" fill="#fff"/>',
  temna:
    '<path d="M50 92 C24 92 18 68 30 52 C34 64 40 66 42 60 C38 44 46 26 60 10 C58 30 76 40 78 60 C80 78 70 92 50 92 Z" fill="#5b2a8c"/><path d="M50 88 C36 88 32 74 40 64 C44 72 48 72 50 66 C50 56 56 46 62 40 C62 54 72 62 70 74 C68 84 60 88 50 88 Z" fill="#9b4dff"/><circle cx="52" cy="74" r="6" fill="#e3c8ff"/>',
  tokeny:
    '<circle cx="50" cy="50" r="38" fill="#7a2a10"/><circle cx="50" cy="50" r="32" fill="#c2481a"/><path d="M50 78 C36 78 32 66 38 56 C40 62 44 62 45 58 C43 48 48 38 56 30 C55 42 66 48 66 60 C66 72 58 78 50 78 Z" fill="#ffb13a"/><circle cx="50" cy="50" r="38" fill="none" stroke="#ffcf6a" stroke-width="3"/>'
};
export function ikonaSvg(id) {
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' + (SVG[id] || '') + '</svg>';
}

/* Popis funkce budov (zobrazí se na kartě). */
export const POPIS = {
  dul_zlato: 'Těží zlato – základní měnu pro stavby a výcvik.',
  dul_zelezo: 'Železná ruda pro zbraně, zbroje a stavby.',
  drevorubci: 'Dřevo z podzemních hub a kmenů – v Morii vzácné.',
  lom_hlina: 'Hlína a kámen pro stavby. V Morii jí je málo.',
  dul_drahokamy: 'Drahokamy pro magii a pokročilé stavby. Moria jimi vyniká.',
  dul_mithril:
    'Mithril – nejcennější kov Středozemě. Těží se jen v Morii. Odemčeno Durinovým prstenem. Za mithril se tu kupují runy.',
  temna_svatyne:
    'Produkuje temnou energii (tokeny) – moc Balroga. Tokeny získáváš i hraním za Balroga. Tady se za ně kupuje vzácné zboží: bič, křídla a svitky enchantu.',
  sklad: 'Zvyšuje kapacitu všech surovin. Plný sklad zastaví těžbu.',
  trunni_sin:
    'Sídlo Balroga. Odtud se dostaneš do Inventáře – vybavení, vzhled a vylepšení Balroga za temnou energii (tokeny). Každá úroveň zkracuje stavbu ostatních budov (na úrovni 20 o 50 %).',
  kasarny_skreti: 'Cvičí skřety (levná pěchota). Vyšší úroveň zrychluje výcvik o 8 % a za každou novou úroveň dostaneš skřety zdarma.',
  kasarny_jeskynni: 'Cvičí jeskynní trolly (silné, pomalé jednotky). Vyšší úroveň zrychluje výcvik o 8 % a za každou novou úroveň dostaneš trolly zdarma.',
  zbrojnice: 'Snižuje ztráty tvé armády v bitvách. Čím vyšší úroveň, tím méně jednotek padne.',
  kovarna: 'Kovárna zbrojí armádu: zvyšuje její útok na výpravách (+5 % za úroveň).',
  valecna_sin: 'Velitelství armády: každé dvě úrovně přidají jednu souběžnou výpravu navíc.',
  mucirna: 'Výslechy zajatců prozradí úkryty zásob: kořist z výprav je větší (+4 % za úroveň).',
  sin_podmanenych:
    'Tržiště – směna surovin mezi sebou. Vzácnější suroviny mají větší hodnotu. Na 1. úrovni platíš poplatek 2 : 1, plně dostavěné tržiště mění 1 : 1.'
};

/* Pozice budov v obrázku města (obrazky/mesto/mesto_pozadi.webp, poměr 16:9), v procentech šířky/výšky. */
export const POZICE = {
  trunni_sin: [49, 15],
  temna_svatyne: [71, 17],
  valecna_sin: [30, 20],
  dul_mithril: [25, 8],
  dul_zelezo: [6, 16],
  sin_podmanenych: [31, 35],
  kasarny_jeskynni: [9, 50],
  kovarna: [53, 45],
  sklad: [76, 39],
  drevorubci: [93, 34],
  zbrojnice: [74, 62],
  kasarny_skreti: [18, 64],
  mucirna: [29, 78],
  dul_drahokamy: [53, 84],
  dul_zlato: [82, 85],
  lom_hlina: [8, 82]
};

/* Cena výcviku jednotky v temné energii (tokenech) za kus – stejně jako server (mesto_tokeny_cena). */
export const JEDNOTKA_TOKENY = { skret: 1000, troll: 3000 };

/* Obrázek jednotky: postavy z Morie (WebP verze, když existuje). Nová jednotka: přidej sem její obrázek. */
const OBR_JEDNOTEK = { skret: 'moria/skret.png', troll: 'moria/troll.png', skurut: 'moria/skurut.png' };
export function obrJednotky(id) {
  const o = OBR_JEDNOTEK[id] || 'moria/' + id + '.png';
  return OBR_WEB[o] ? 'obrazky/web/' + o.replace(/\.png$/, '.webp') : 'obrazky/' + o;
}

/* „2 h 35 min“, „45 min“, „12 s“ */
export function formatCas(s) {
  s = Math.max(0, Math.ceil(s));
  const d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600),
    m = Math.floor((s % 3600) / 60);
  if (d > 0) return d + ' d ' + h + ' h';
  if (h > 0) return h + ' h ' + (m ? m + ' min' : '');
  if (m > 0) return m + ' min' + (s < 600 && s % 60 ? ' ' + (s % 60) + ' s' : '');
  return s + ' s';
}

export function formatCislo(n) {
  n = Math.floor(n);
  return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.', ',') + ' tis.' : String(n);
}
