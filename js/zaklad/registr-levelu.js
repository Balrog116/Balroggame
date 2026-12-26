/* Registr levelů – JEDEN seznam pro karty v Levelech (levely.js), mapu světa (mapa-sveta.js), záložky žebříčku
   (BLOCS v ucet/ucet.js) a bota (testy/bot). Akční levely (engine js/erebor/engine.js) se stahují až při vstupu:
   modul () => import(…) vrací level z level({ … }) jako `default` export.

   Nový akční level = soubor levelu (kopie js/erebor/level-sablona.js) + jeden řádek sem
   + řádek v tabulce `levely` na serveru (skóre ukládá společné RPC ulozit_level, viz supabase/ulozit_level.sql).

   Položky:
     id        klíč levelu (žebříček skore.mapa, ulozit_level p_level)
     n, d      název a popis (karta v Levelech)
     karta     pořadí karty v Hra → Levely (bez karty = jen na mapě / v žebříčku)
     zebricek  mít záložku v žebříčku (položka bez id = budoucí level: záložka jen s nápisem)
     Pořadí seznamu = pořadí záložek žebříčku (zhruba po mapě Středozemě).
     obrazek   obrázek karty (cesta), nebo obr: () => Image ze společné grafiky
     prihlasit level jde hrát jen přihlášený (server ukládá skóre)
     modul     akční level: () => import('…') s default exportem levelu
     samo      kolo s vlastním enginem: () => import('…') s funkcí otevri()
     jenTest   kartu vidí jen účet TEST (zkoušky) */

export const REGISTR = [
  {
    id: 'khazad',
    n: 'Khazad-dûm',
    d: 'Trpasličí říše pod horami · souboj s Durinem',
    karta: 1,
    zebricek: true
  },
  { id: 'moria', n: 'Moria', d: 'Vlny skřetů a trollů · Gandalf na mostě', karta: 2, zebricek: true },
  {
    id: 'hlubiny',
    n: 'Hlubiny',
    d: 'Útěk z hlubin · zával, láva, truhly s vylepšením a lávový červ',
    karta: 5,
    zebricek: true,
    prihlasit: true,
    obrazek: 'obrazky/Hlubiny/vstup.webp',
    modul: () => import('../hlubiny/level-hlubiny.js')
  },
  { n: 'Šedé přístavy', zebricek: true },
  {
    id: 'angmar',
    n: 'Angmar',
    d: 'Ledová říše Čaroděje · jeskyně, mráz a boss · ještě není hotovo (v procesu)',
    karta: 4,
    zebricek: true,
    prihlasit: true,
    obrazek: 'obrazky/mesto/mesta/angmar.webp',
    modul: () => import('../angmar/level-angmar.js')
  },
  { n: 'Roklinka', zebricek: true },
  {
    id: 'erebor',
    n: 'Erebor',
    d: 'Osamělá hora · souboj s drakem',
    karta: 3,
    zebricek: true,
    prihlasit: true,
    obrazek: 'obrazky/mesto/mesta/erebor.webp',
    modul: () => import('../erebor/level-erebor.js')
  },
  {
    id: 'balrog3d',
    n: 'Balrog 3D',
    d: 'Síň v Morii ve 3D · vlny skřetů · jen účet TEST',
    karta: 6,
    jenTest: true,
    obrazek: 'obrazky/balrog3d/karta.webp',
    samo: () => import('../balrog3d/level.js')
  },
  { n: 'Železný pas', zebricek: true },
  { n: 'Minas Tirith', zebricek: true },
  { n: 'Minas Morgul', zebricek: true },
  { n: 'Barad-dûr', zebricek: true }
];
export const levelPodle = id => REGISTR.find(l => l.id && l.id === id);
export const KARTY = REGISTR.filter(l => l.karta).sort((a, b) => a.karta - b.karta);

// engine a level se stáhnou až teď (dynamický import); druhé volání vrátí hotové moduly z cache prohlížeče
const nacteno = new Map();
export function nactiLevel(id) {
  const r = levelPodle(id);
  if (!r || !r.modul) return Promise.reject(new Error('neznámý akční level ' + id));
  if (!nacteno.has(id))
    nacteno.set(
      id,
      Promise.all([import('../erebor/engine.js'), r.modul()]).then(([E, m]) => ({ E, lv: m.default }))
    );
  return nacteno.get(id);
}
// otevře akční level (vrací Promise – bot na ni čeká)
export const spustLevel = id => {
  const r = levelPodle(id);
  if (r && r.samo) return r.samo().then(m => m.otevri());
  return nactiLevel(id).then(({ E, lv }) => E.otevriLevel(lv));
};
// stáhne kód i obrázky předem (mapa světa), aby se level otevřel hned
export const predNactiLevel = id => nactiLevel(id).then(({ E, lv }) => E.predNacti(lv));
