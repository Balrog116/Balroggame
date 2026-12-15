/* Město Khazad-dûm – obrazovka města (HTML vrstva nad herním plátnem).
 *
 * Zdroj pravdy je server (RPC mesto_stav / mesto_stavet). Klient jen zobrazuje: suroviny si mezi
 * dotazy sám dopočítává podle produkce za hodinu (strop = kapacita skladu) a odpočítává časovače.
 * Když časovač stavby doběhne, zeptá se serveru znovu. Čas se řídí hodinami serveru (posun S_OFF).
 *
 * Dva pohledy (přepínač vpravo nahoře): obraz města s klikatelnými budovami a karty budov pod sebou.
 */
import { S } from '../zaklad/stav.js';
import { BUILD } from '../config.js';
import { rpc } from '../ucet/supabase.js';
import { invOpen } from '../ucet/inventar.js';
import { POZICE, SUROVINY, formatCas, formatCislo } from './data.js';
import { goTitle } from '../zaklad/menu.js';
import { aktualizujVypravy, stredozemPohled, vypravaDobehla } from './vypravy.js';

import { M, PRSTEN_N, armada, def, el, enDef, ikona, jdef, maxPocet, produkce, prstenBonus, suroviny, ted, tokenyTed, ulozPohled, zkusPng } from './jadro.js';
import { armadaPohled, obrJ } from './armada.js';
import { bocniStavby, bocniVycvik, fronta, karta } from './stavby.js';
import { hlidejUtoky, neprectena, oznamCteno, oznameniPohled, oznameniVrstva } from './oznameni.js';
import { nactiZebricek, zebricekPohled } from './zebricek.js';
import { tutorialVrstva } from './tutorial.js';

// pomocníci pro záložku Středozem (vypravy.js)
export const pom = () => ({ stav: M.stav, el, ikona, ted, armada, nacti, vykresli, obrJ });

S.mestoOpen = false;

/* ---------- server ---------- */
export async function nacti(akce, budova, pocet, extra) {
  if (!S.acct || !S.acct.pin) {
    M.zprava = 'Pro město se musíš přihlásit (nick + PIN).';
    vykresli();
    return;
  }
  M.nacitam = true;
  const poradi = ++M.pozadavek;
  try {
    const t0 = Date.now();
    const a = { p_nick: S.acct.nick, p_pin: S.acct.pin };
    const r =
      akce === 'stavet'
        ? await rpc('mesto_stavet', { ...a, p_budova: budova })
        : akce === 'cvicit'
          ? await rpc('mesto_cvicit', { ...a, p_jednotka: budova, p_pocet: pocet, p_platba: extra || 'suroviny' })
          : akce === 'vyslat'
            ? await rpc('mesto_vyslat', { ...a, p_kraj: budova, p_jednotky: pocet })
            : akce === 'dokoncit'
              ? await rpc('mesto_dokoncit', { ...a, p_id: budova })
              : akce === 'zrusit'
                ? await rpc('mesto_zrusit', { ...a, p_id: budova })
                : akce === 'zkratit'
                  ? await rpc('mesto_zkratit', { ...a, p_id: budova })
                  : akce === 'posun'
                    ? await rpc('mesto_fronta_posun', { ...a, p_id: budova, p_smer: pocet })
                  : akce === 'enchant'
                    ? await rpc('mesto_enchant', { ...a, p_id: budova })
                    : akce === 'smena'
                      ? await rpc('mesto_smena', { ...a, p_z: budova, p_na: pocet.na, p_kolik: pocet.kolik })
                      : await rpc('mesto_stav', a);
    /* starší odpověď (např. běžná obnova těsně před kliknutím na stavbu) nesmí přepsat novější stav ani lištu surovin */
    if (poradi !== M.pozadavek) return;
    if (r && r.ok) {
      hlidejUtoky(M.stav, r);
      M.stav = r;
      if (S.acct && r.tokeny != null) S.acct.tokeny = +r.tokeny || 0; // obchod a město sdílejí tokeny
      M.sOff = Date.parse(r.cas) - (t0 + Date.now()) / 2;
      if (akce === 'stavet') ukaz('Stavba zařazena: ' + def(budova).nazev);
      if (akce === 'cvicit') ukaz('Výcvik zahájen: ' + pocet + '× ' + jdef(budova).nazev);
      if (akce === 'vyslat')
        ukaz('Výprava vyrazila: ' + ((r.kraje.seznam.find(k => k.id === budova) || {}).nazev || budova));
      if (akce === 'dokoncit') ukaz('Stavba dokončena.');
      if (akce === 'zrusit') ukaz('Stavba zrušena, suroviny se vrátily.');
      if (akce === 'zkratit') ukaz('Stavba zkrácena o 20 % zbývajícího času.');
      if (akce === 'posun') ukaz('Pořadí staveb změněno.');
      if (akce === 'enchant') ukaz('Runa posílena: ' + (enDef(budova) || {}).nazev);
      if (akce === 'smena') ukaz('Směna hotová.');
      if (akce === 'stav' && r.tutorial === false && !M.tutorialStrana) M.tutorialStrana = 1;
    } else ukaz(chyba(r && r.chyba, r && r.surovina));
  } catch (e) {
    if (poradi !== M.pozadavek) return;
    ukaz('Nepodařilo se spojit se serverem. Zkus to znovu.');
  }
  M.nacitam = false;
  vykresli();
}
export function chyba(c, s) {
  return (
    {
      pin_spatny: 'Přihlášení neplatí – přihlas se znovu.',
      bez_prstenu: 'Město odemkne Durinův prsten – poraz Durina v Khazad-dûmu.',
      fronta_plna: 'Fronta staveb je plná (max ' + ((M.stav && M.stav.def.fronta) || 2) + ').',
      max_uroven: 'Budova má nejvyšší úroveň.',
      malo_tokenu: 'Nemáš dost temné energie (tokenů).',
      malo_surovin: 'Nedostatek suroviny: ' + (SUROVINY[s] || s) + '.',
      neznama_budova: 'Neznámá budova.',
      vycvik_plny:
        'Fronta výcviku v této budově je plná (max ' + ((M.stav && M.stav.def.vycvik_fronta) || 2) + ').',
      bez_budovy: 'Nejdřív obnov kasárny pro tuto jednotku.',
      spatny_pocet: 'Neplatný počet jednotek.',
      neznama_jednotka: 'Neznámá jednotka.',
      malo_jednotek: 'Tolik jednotek doma nemáš.',
      vypravy_plne: 'Všechny výpravy jsou venku (max ' + ((M.stav && M.stav.vypravy_max) || 2) + ').',
      neznamy_kraj: 'Neznámý kraj.',
      moc_casu: 'Dokončit jde stavba, které zbývá nejvýš minuta.',
      jeste_neza: 'Stavba ještě nezačala.',
      neni_ve_fronte: 'Stavba už ve frontě není.',
      nelze_presunout: 'Tuhle stavbu nejde posunout (probíhající stavba se nepřesouvá, jen čekající).',
      max_zkraceni: 'Tuhle stavbu už jde zkrátit jen třikrát – další zkrácení není.',
      stejna_budova: 'Úrovně stejné budovy musí jít po sobě.',
      neznamy_enchant: 'Neznámá runa.',
      bez_trhu: 'Nejdřív postav Tržiště.',
      bez_svatyne: 'Nejdřív obnov Temnou svatyni.',
      spatna_smena: 'Vyber dvě různé suroviny.',
      malo_na_smenu: 'Za tolik nic nedostaneš – dej víc.',
      sklad_plny: 'Sklad na ' + (SUROVINY[s] || s) + ' je plný.'
    }[c] || 'Něco se nepovedlo.'
  );
}
export function ukaz(t) {
  M.zprava = t;
  M.zpravaT = Date.now() + 4000;
}

/* ---------- otevření / zavření ---------- */
export function mestoOpen() {
  if (!M.koren) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'css/mesto.css?v=' + BUILD;
    document.head.appendChild(l);
    M.koren = el('div');
    M.koren.id = 'mesto';
    document.body.appendChild(M.koren);
    zkusPng();
  }
  S.mestoOpen = true;
  M.koren.hidden = false;
  M.detail = null;
  M.zprava = '';
  vykresli();
  nacti('stav');
  clearInterval(M.tik);
  M.tik = setInterval(obnov, 1000);
}
export function mestoClose() {
  S.mestoOpen = false;
  clearInterval(M.tik);
  if (M.koren) M.koren.hidden = true;
}
// klávesy nesmí ovládat hru pod městem; Esc zavře detail, pak město
addEventListener(
  'keydown',
  e => {
    if (!S.mestoOpen) return;
    e.stopImmediatePropagation();
    if (S.mestoVideo) {
      // video výpravy: Esc / mezerník / Enter ho přeskočí
      e.preventDefault();
      if (!e.repeat && ['Escape', 'Space', 'Enter'].includes(e.code)) S.mestoVideoStop();
      return;
    }
    if (e.code !== 'Escape' || e.repeat) return;
    if (M.tutorialStrana) return; // tutoriál se zavírá tlačítkem
    if (M.detail) {
      M.detail = null;
      vykresli();
    } else mestoClose();
  },
  true
);

/* každou sekundu: počítadla, časovače; doběhlá stavba → nový dotaz na server */
function obnov() {
  if (!S.mestoOpen || !M.stav || document.hidden) return; // na pozadí nic nepřekreslovat ani nestahovat
  if (
    !M.nacitam &&
    ([...M.stav.fronta, ...(M.stav.vycvik || [])].some(f => Date.parse(f.konec) <= ted()) ||
      vypravaDobehla(pom()))
  ) {
    nacti('stav');
    return;
  }
  if (M.oznameni.some(o => Date.now() > o.do)) {
    M.oznameni = M.oznameni.filter(o => Date.now() <= o.do);
    vykresli();
    return;
  }
  if (M.zprava && M.zpravaT && Date.now() > M.zpravaT) {
    M.zprava = '';
    M.zpravaT = 0;
    vykresli();
    return;
  }
  aktualizujCisla();
}

/* ---------- vykreslení ---------- */
export function vykresli() {
  if (!M.koren) return;
  M.koren.replaceChildren();
  // horní lišta: název, suroviny, přepínač pohledu, zavřít (na mobilu suroviny pod nimi, na PC v jednom řádku)
  const horni = el('div', 'm-horni');
  horni.appendChild(el('span', 'm-nazev', 'Khazad-dûm'));
  if (M.stav && M.stav.body != null) {
    const b = el('span', 'm-body', '🏆 ' + formatCislo(M.stav.body) + ' b.');
    b.title = 'Body města (plně dostavěné: ' + (M.stav.body_max || 33000) + ')';
    horni.appendChild(b);
  }
  horni.appendChild(el('div', 'm-suroviny'));
  const prep = el('button', 'm-tl m-prepinac', M.pohled === 'obraz' ? '▦ Karty' : '▣ Obraz města');
  if (M.zalozka !== 'mesto') prep.hidden = true;
  prep.onclick = () => {
    M.pohled = M.pohled === 'obraz' ? 'karty' : 'obraz';
    ulozPohled(M.pohled);
    M.detail = null;
    vykresli();
  };
  const zavri = el('button', 'm-tl m-zavri', '✕');
  zavri.title = 'Zavřít město (Esc)';
  zavri.onclick = mestoClose;
  horni.append(prep, zavri);
  M.koren.appendChild(horni);

  const obsah = el('div', 'm-obsah');
  M.koren.appendChild(obsah);
  if (!M.stav) {
    obsah.appendChild(el('div', 'm-info', M.zprava || 'Načítám město…'));
  } else if (M.zalozka === 'armada') obsah.appendChild(armadaPohled());
  else if (M.zalozka === 'zebricek') obsah.appendChild(zebricekPohled());
  else if (M.zalozka === 'stredozem') obsah.appendChild(stredozemPohled(pom()));
  else if (M.zalozka === 'oznameni') obsah.appendChild(oznameniPohled());
  else {
    const siroky =
      M.pohled === 'obraz' && matchMedia('(min-width: 900px) and (orientation: landscape)').matches;
    if (M.stav.fronta.length && !siroky) obsah.appendChild(fronta());
    if (siroky) {
      /* PC: mapa přes celou výšku mezi horní a dolní lištou, vlevo stavby, vpravo výcvik vojáků */
      obsah.classList.add('s-obrazem', 's-siroky');
      obsah.style.backgroundImage = 'url(obrazky/mesto/mesto_pozadi_rozmazane.webp?v=' + BUILD + ')';
      const st = el('div', 'm-stred');
      st.appendChild(obraz());
      obsah.append(bocniStavby(), st, bocniVycvik());
    } else if (M.pohled === 'obraz') {
      // rozmazaná kopie obrázku města vyplní boky na širokém displeji
      obsah.classList.add('s-obrazem');
      obsah.style.backgroundImage = 'url(obrazky/mesto/mesto_pozadi_rozmazane.webp?v=' + BUILD + ')';
      obsah.appendChild(obraz());
    } else {
      const g = el('div', 'm-karty');
      for (const b of M.stav.def.budovy) g.appendChild(karta(b));
      obsah.appendChild(g);
    }
  }
  if (M.zprava && M.stav) M.koren.appendChild(el('div', 'm-zprava', M.zprava));
  if (M.detail && M.stav) {
    const pozadi = el('div', 'm-detail');
    pozadi.onclick = e => {
      if (e.target === pozadi) {
        M.detail = null;
        vykresli();
      }
    };
    pozadi.appendChild(karta(def(M.detail), true));
    M.koren.appendChild(pozadi);
  }
  M.koren.appendChild(navigace());
  if (M.oznameni.length) M.koren.appendChild(oznameniVrstva());
  if (M.tutorialStrana && M.stav) M.koren.appendChild(tutorialVrstva());
  aktualizujCisla();
}

function navigace() {
  const n = el('nav', 'm-nav');
  const prepni = z => () => {
    M.zalozka = z;
    M.detail = null;
    vykresli();
  };
  const polozky = [
    ['Město', prepni('mesto'), M.zalozka === 'mesto'],
    ['Armáda', prepni('armada'), M.zalozka === 'armada'],
    ['Středozem', prepni('stredozem'), M.zalozka === 'stredozem'],
    [
      'Oznámení',
      () => {
        M.zalozka = 'oznameni';
        M.detail = null;
        oznamCteno();
        vykresli();
      },
      M.zalozka === 'oznameni',
      neprectena()
    ],
    [
      'Žebříček',
      () => {
        M.zalozka = 'zebricek';
        M.detail = null;
        nactiZebricek();
        vykresli();
      },
      M.zalozka === 'zebricek'
    ],
    [
      'Menu',
      () => {
        // zpět do menu Hra (Levely, Mapa, Stíny Středozemě, …)
        mestoClose();
        goTitle();
        S.menuSub = 1;
      },
      false
    ]
  ];
  for (const [t, f, akt, pocet] of polozky) {
    const b = el('button', 'm-nav-tl' + (akt ? ' akt' : ''), t);
    if (pocet) b.appendChild(el('span', 'm-nav-pocet', String(pocet)));
    b.onclick = f;
    n.appendChild(b);
  }
  return n;
}

export function aktualizujCisla() {
  if (!M.stav || !M.koren) return;
  aktualizujVypravy(pom(), M.koren);
  const box = M.koren.querySelector('.m-suroviny');
  if (!box) return;
  const s = suroviny(),
    p = produkce(M.stav.budovy),
    cap = +M.stav.kapacita;
  box.replaceChildren();
  for (const id of [...M.stav.def.suroviny, 'tokeny']) {
    const c = el('div', 'm-sur');
    /* temná energie = tokeny hráče; svatyně je přičítá průběžně (bez omezení skladem) */
    const tok = id === 'tokeny',
      pr = tok ? p.temna || 0 : p[id] || 0,
      v = tok ? tokenyTed() : s[id];
    if (!tok && v >= cap) c.classList.add('plny');
    c.title =
      SUROVINY[id] +
      ' – ' +
      pr +
      '/h' +
      (tok ? '' : ', sklad ' + cap) +
      (prstenBonus() > 0
        ? ', ' + (PRSTEN_N[M.stav.prsten] || 'prsten') + ' +' + Math.round(prstenBonus() * 100) + ' %'
        : '');
    c.appendChild(ikona(id));
    const t = el('span', 'm-sur-t');
    t.appendChild(el('b', null, formatCislo(v)));
    t.appendChild(el('small', 'm-sur-n', tok ? 'Energie' : SUROVINY[id]));
    t.appendChild(el('small', null, (pr ? '+' + pr + '/h' : '—') + (!tok && v >= cap ? ' · plný' : '')));
    c.appendChild(t);
    box.appendChild(c);
  }
  // zkrácení stavby jde koupit jen s dost temné energie
  for (const b of M.koren.querySelectorAll('[data-zkr-cena]'))
    b.disabled = M.nacitam || tokenyTed() < +b.dataset.zkrCena;
  // časovače fronty
  for (const e of M.koren.querySelectorAll('[data-konec]')) {
    const k = Date.parse(e.dataset.konec),
      z = Date.parse(e.dataset.zacatek);
    const zbyva = (k - ted()) / 1000;
    const tx = e.querySelector('.m-cas');
    if (tx)
      tx.textContent =
        ted() < z ? 'čeká · ' + formatCas((k - z) / 1000) : zbyva > 0 ? formatCas(zbyva) : 'hotovo…';
    const dok = e.querySelector('.m-dokoncit');
    if (dok) dok.hidden = !(ted() >= z && zbyva > 0 && zbyva <= 60);
    const bar = e.querySelector('.m-bar i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, ((ted() - z) / (k - z)) * 100)) + '%';
  }
  // armáda a výcvik
  const a = armada();
  for (const e of M.koren.querySelectorAll('[data-armada]'))
    e.textContent = formatCislo(a[e.dataset.armada] || 0);
  for (const e of M.koren.querySelectorAll('[data-vycvik]')) {
    const v = (M.stav.vycvik || []).find(x => String(x.id) === e.dataset.vycvik);
    if (!v) continue;
    const z = Date.parse(v.zacatek),
      k = Date.parse(v.konec),
      t = (ted() - z) / 1000,
      hot = Math.max(0, Math.min(v.pocet, Math.floor(t / v.cas1)));
    const tx = e.querySelector('.m-cas');
    if (tx)
      tx.textContent =
        t < 0
          ? 'čeká · ' + formatCas((k - z) / 1000)
          : hot >= v.pocet
            ? 'hotovo…'
            : 'další za ' + formatCas(v.cas1 - (t % v.cas1)) + ' · vše za ' + formatCas((k - ted()) / 1000);
    const n = e.querySelector('.m-vyc-n');
    if (n) n.textContent = jdef(v.jednotka).nazev + ' ' + hot + '/' + v.pocet;
    const bar = e.querySelector('.m-bar i');
    if (bar) bar.style.width = Math.max(0, Math.min(100, (t / (v.cas1 * v.pocet)) * 100)) + '%';
  }
  for (const e of M.koren.querySelectorAll('[data-maxj]'))
    e.textContent = 'max ' + maxPocet(jdef(e.dataset.maxj));
  // dostupnost tlačítek podle aktuálních surovin (u platby temnou energií podle tokenů)
  s.tokeny = tokenyTed();
  const prod = produkce(M.stav.budovy),
    kap = +M.stav.kapacita;
  for (const e of M.koren.querySelectorAll('[data-cena]')) {
    const c = JSON.parse(e.dataset.cena);
    const chybi = [];
    let cekej = 0, // za jak dlouho (hodiny) se nasbírají všechny chybějící suroviny
      nikdy = false;
    for (const [k, v] of Object.entries(c)) {
      const chip = e.querySelector('[data-sur="' + k + '"]');
      if (chip) chip.classList.toggle('malo', s[k] < v);
      if (s[k] < v) {
        chybi.push(SUROVINY[k] + ' ' + formatCislo(Math.ceil(v - s[k])));
        if (k === 'tokeny') continue; // temná energie se nesbírá sama
        if (v > kap || !(prod[k] > 0)) nikdy = true;
        else cekej = Math.max(cekej, (v - s[k]) / prod[k]);
      }
    }
    // co přesně chybí, za jak dlouho se to obnoví a proč je tlačítko zašedlé
    let txt = chybi.length ? 'Chybí: ' + chybi.join(', ') : '';
    if (chybi.length)
      txt += nikdy ? ' · vylepši Sklad surovin / doly' : cekej > 0 ? ' · obnoví se za ' + formatCas(cekej * 3600) : '';
    const ch = e.parentElement && e.parentElement.querySelector('.m-chybi');
    if (ch && ch.textContent !== txt) ch.textContent = txt;
    const bt = e.parentElement && e.parentElement.querySelector('.m-stavet');
    if (bt && !bt.dataset.zamek) {
      bt.disabled = M.nacitam || chybi.length > 0;
      bt.title = txt;
    }
  }
}

export function doInventare() {
  mestoClose();
  S.mestoInv = true;
  S.invZpet = () => {
    S.mestoInv = false;
    mestoOpen();
  };
  invOpen();
}

function obraz() {
  const o = el('div', 'm-obraz' + (M.stav.fronta.length ? ' s-frontou' : ''));
  const url = 'url(obrazky/mesto/mesto_pozadi.webp?v=' + BUILD + ')';
  const plocha = el('div', 'm-plocha');
  plocha.style.backgroundImage = url;
  for (const b of M.stav.def.budovy) {
    const p = POZICE[b.id];
    if (!p) continue;
    const lvl = M.stav.budovy[b.id] | 0;
    const h = el('button', 'm-hot' + (lvl === 0 ? ' trosky' : ''));
    h.style.left = p[0] + '%';
    h.style.top = p[1] + '%';
    h.appendChild(el('b', null, lvl === 0 ? '·' : String(lvl)));
    h.appendChild(el('span', null, b.nazev));
    if (M.stav.fronta.some(f => f.budova === b.id)) h.classList.add('stavi');
    h.onclick = () => {
      M.detail = b.id;
      vykresli();
    };
    plocha.appendChild(h);
  }
  o.style.setProperty('--n', String(M.frontaOtv ? M.stav.fronta.length + 1 : 1));
  o.appendChild(plocha);
  // telefon na výšku: čtverec s posouváním – pamatovat posun, poprvé vycentrovat
  o.addEventListener('scroll', () => (M.posunObrazu = o.scrollLeft), { passive: true });
  requestAnimationFrame(() => {
    if (o.scrollWidth > o.clientWidth + 2)
      o.scrollLeft = M.posunObrazu != null ? M.posunObrazu : (o.scrollWidth - o.clientWidth) / 2;
  });
  return o;
}

