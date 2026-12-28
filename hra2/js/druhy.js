/* Druhy nepřátel: všechno, čím se liší. Boj je v boj.js, kouzla bossů v boss.js, pohyby v nepratele.js, tvary v modely/nep (3d/nepratele/*.py).
   n jméno · model soubor v modely/nep (bez něj skřet nebo troll) · vel zvětšení proti modelu (člověk 1,8 m) · sada útoků a postoj (nepratele.js)
   hp, hpVlna (přídavek za každou další část místa) · v rychlost · dmg rána · dosah · sek s na útok · cd s mezi útoky · tl o kolik je tlustší než skřet
   r poloměr proti zdem · vys výška hlavy · vaha jak odolá odhození (menší = těžší) · hlas výška hlasu · velky otáčí se pomalu a běhá rovně
   kryje 'stit' | 'obe' = umí se krýt (bič neprojde, prorazí ho meč a těžké rány) · mrstny 0–1 = jak často uskočí před mečem · bazlivy = sám a zraněný uteče
   strela { v, dmg, r, b barva } · ohen násobek zranění ohněm · stat jen stojí (brána, síť) · kouzla viz boss.js */
const clovek = o => ({ vel: 1.25, sada: 'mec', postoj: 'mec', hp: 190, hpVlna: 30, v: 4, dmg: 105, dosah: 2.9, sek: 0.85, cd: 1.1, tl: 0.15, r: 0.42, vys: 2.5, vaha: 0.8, xp: 12, zlato: 9, hlas: 0.9, ...o });
const boss = o => ({ boss: true, vel: 2, sada: 'mec', postoj: 'mec', hp: 16000, hpVlna: 0, v: 4.2, dmg: 260, dosah: 4, sek: 1.1, cd: 1.1, tl: 0.6, r: 0.75, vys: 4, vaha: 0.1, xp: 320, zlato: 500, hlas: 0.7, ...o });
const SIP = { v: 24, dmg: 70, r: 0.09, b: [0.75, 0.62, 0.42], smouha: 1.1 };

export const DRUHY = {
  skret: { n: 'Skřet', vel: 1, hp: 110, hpVlna: 25, v: 3.9, dmg: 95, dosah: 2.7, sek: 0.85, cd: 1.1, tl: 0, r: 0.35, vys: 1.9, vaha: 1, xp: 8, zlato: 6, hlas: 1, bazlivy: true },
  troll: { n: 'Jeskynní troll', vel: 3.4, sada: 'troll', postoj: 'troll', hp: 13000, hpVlna: 0, v: 3.4, dmg: 340, dosah: 5, sek: 1.5, cd: 1.3, tl: 1.65, r: 1.3, vys: 6.1, vaha: 0.12, xp: 260, zlato: 400, hlas: 0.45, boss: true, velky: true, dupe: true, kouzla: ['rozbeh', 'retez'] },

  // Moria a Erebor
  havir: clovek({ n: 'Horník', model: 'havir', sada: 'krump', postoj: 'obe', hp: 150, v: 3.7, dmg: 95, vys: 2.1, vaha: 0.75, hlas: 0.85, bazlivy: true }),
  trpaslik_kuse: clovek({ n: 'Trpasličí střelec', model: 'trpaslik_kuse', sada: 'kuse', postoj: 'luk', hp: 140, v: 3.4, dmg: 75, dosah: 16, cd: 1.6, sek: 1.05, strela: { ...SIP, v: 27, dmg: 80, r: 0.1 }, vys: 2.1, vaha: 0.75, hlas: 0.9 }),
  trpaslik: clovek({ n: 'Trpaslík', model: 'trpaslik', sada: 'trp', kryje: 'stit', hp: 210, v: 3.6, dmg: 110, vys: 2.1, vaha: 0.6, hlas: 0.8 }),
  trpaslik_tezky: clovek({ n: 'Železný gardista', model: 'trpaslik_tezky', sada: 'trp_obe', kryje: 'obe', postoj: 'obe', hp: 480, hpVlna: 60, v: 3.1, dmg: 170, dosah: 3.2, sek: 1, vys: 2.2, vaha: 0.35, xp: 22, zlato: 24, hlas: 0.65, ohen: 0.7 }),
  // Hlídač ve vodě (3d/nepratele/hlidac.py): řídí ho hlidac.js, chapadla se ohýbají v chapadla.js
  hlidac: boss({ n: 'Hlídač ve vodě', model: 'hlidac', postoj: 'hlidac', hlidac: true, kridla: true, vel: 4, hp: 17000, v: 0, tl: 3.4, r: 3.4, vys: 7.4, vaha: 0, hlas: 0.3, velky: true, ohen: 0.8, xp: 420, zlato: 700 }),
  chapadlo: clovek({ n: 'Chapadlo', model: 'chapadlo', stat: true, ohebne: true, bezKoristi: true, vel: 4.2, hp: 700, v: 0, tl: 0.6, r: 0.5, vys: 2.6, vaha: 0, xp: 14, zlato: 12, hlas: 0.35 }),
  // Durin, boss prvního kola (3d/nepratele/durin.py, uživatel vybral vzhled „film“)
  durin_film: boss({ n: 'Durin', model: 'durin_film', sada: 'trp_obe', postoj: 'obe', vel: 2.2, vys: 3.6, hlas: 0.62, kouzla: ['runy', 'kladivo', 'sekera'] }),
  gandalf: boss({ n: 'Gandalf Šedý', sada: 'mag', model: 'gandalf', kouzla: ['blesk', 'sisky', 'tajny_ohen', 'odraz'], hp: 17000, hlas: 0.75, plast: true }),
  // tentýž čaroděj na pokračování: v pádu, u jezera a na vrcholu hory; kořist dá až nakonec
  gandalf_pad: boss({ n: 'Gandalf Šedý', sada: 'mag', model: 'gandalf', kouzla: ['slunecni_kruh', 'vypad', 'glamdring'], hp: 9000, hlas: 0.75, plast: true, bezKoristi: true, vzduchem: true }),
  gandalf_jezero: boss({ n: 'Gandalf Šedý', sada: 'mag', model: 'gandalf', kouzla: ['blesk_do_vody', 'para', 'clona'], hp: 11000, hlas: 0.75, plast: true, bezKoristi: true }),
  gandalf_vrchol: boss({ n: 'Gandalf Šedý', sada: 'mag', model: 'gandalf', kouzla: ['bourka', 'lavina', 'posledni_sily'], hp: 21000, dmg: 290, v: 4.8, hlas: 0.75, plast: true }),
  gandalf_bily: boss({ n: 'Gandalf Bílý', sada: 'mag', model: 'gandalf_bily', vel: 2.1, kouzla: ['zlomeni', 'usvit', 'orli', 'stinovlas'], hp: 38000, v: 5, dmg: 330, sek: 0.95, cd: 0.9, hlas: 0.8, plast: true, xp: 600, zlato: 900 }),
  bezejmenny: clovek({ n: 'Bezejmenný tvor', model: 'pavouk', vel: 1.5, sada: 'pavouk', postoj: 'pavouk', hp: 190, v: 4.6, dmg: 95, dosah: 3, sek: 0.8, tl: 0.8, r: 0.7, vys: 2, vaha: 0.6, xp: 12, zlato: 8, hlas: 0.55 }),
  smak: boss({ n: 'Šmak', model: 'smak', kridla: true, naBok: true, vel: 3.3, sada: 'drak', postoj: 'drak', hp: 34000, v: 4, dmg: 380, dosah: 7.5, sek: 1.5, cd: 1.2, tl: 2.6, r: 2, vys: 6.5, vaha: 0.03, xp: 700, zlato: 2500, hlas: 0.35, velky: true, usta: [5.6, 5.6], kouzla: ['dech', 'nalet', 'poklad', 'draci_rec'] }),

  // Angmar
  vrrk: clovek({ n: 'Vrrk', model: 'vrrk', naBok: true, vel: 1.45, sada: 'zver', postoj: 'zver', hp: 170, v: 6.2, dmg: 90, dosah: 2.8, sek: 0.75, tl: 0.6, r: 0.6, vys: 2, vaha: 0.7, xp: 12, zlato: 4, hlas: 0.7 }),
  duch: clovek({ n: 'Mrtvý z Karn Dûmu', model: 'duch', sada: 'kosi', duch: true, plast: true, hp: 160, v: 3.4, dmg: 120, vys: 2.4, vaha: 0.5, hlas: 1.35, ohen: 1.6, zlato: 10 }),
  angmar: boss({ n: 'Černokněžný král', sada: 'kosi', model: 'angmar_led', vel: 2.25, plast: true, hp: 21000, dmg: 300, vys: 4.6, hlas: 0.55, kouzla: ['ledove_ostny', 'snehova_boure', 'mohyly', 'ledova_klec'] }),

  kral_nazgulu: boss({ n: 'Král nazgúlů', sada: 'kyj', model: 'angmar', vel: 2.4, plast: true, hp: 34000, v: 4.6, dmg: 350, vys: 4.9, hlas: 0.5, kouzla: ['palcat', 'cerny_dech', 'morgulska_rana', 'zmizeni'] }),

  // Roklinka
  elf_mec: clovek({ n: 'Elfí šermíř', model: 'elf_mec', sada: 'elf', mrstny: 0.4, hp: 200, v: 4.8, dmg: 120, sek: 0.7, cd: 0.8, vys: 2.7, hlas: 1.25 }),
  elf_luk: clovek({ n: 'Elfí lučištník', model: 'elf_luk', sada: 'luk', postoj: 'luk', hp: 130, v: 4.2, dmg: 70, dosah: 17, cd: 1.5, sek: 1.25, strela: SIP, vys: 2.6, hlas: 1.3 }),
  glorfindel: boss({ n: 'Glorfindel', sada: 'sermir', model: 'glorfindel', vel: 2.1, hp: 23000, v: 5.4, dmg: 280, sek: 0.85, cd: 0.8, vys: 4.3, hlas: 1.1, kouzla: ['zlaty_postoj', 'asfaloth', 'slunce', 'pad_gondolinu'] }),

  // Železný pas
  uruk: clovek({ n: 'Skurut-hai', model: 'uruk', sada: 'uruk', kryje: 'stit', hp: 260, hpVlna: 35, v: 4.2, dmg: 125, vaha: 0.6, hlas: 0.75, xp: 15 }),
  uruk_kopi: clovek({ n: 'Kopiník skurut-hai', model: 'uruk_kopi', sada: 'kopi', postoj: 'kopi', hp: 240, dmg: 130, dosah: 4, hlas: 0.75, xp: 15 }),
  vrrk_jezdec: clovek({ n: 'Jezdec na vrrkovi', model: 'vrrk_jezdec', naBok: true, vel: 1.45, sada: 'zver', postoj: 'zver', hp: 420, v: 7, dmg: 150, dosah: 3, sek: 0.8, tl: 0.7, r: 0.65, vys: 3.3, vaha: 0.45, xp: 26, zlato: 20, hlas: 0.65 }),
  ugluk: boss({ n: 'Uglúk, velitel skurut-hai', sada: 'uruk', kryje: 'stit', model: 'ugluk', vel: 2.1, hp: 21000, v: 5, dmg: 270, sek: 0.95, cd: 0.8, vys: 4.1, hlas: 0.6, kouzla: ['nalozi', 'skuruti', 'lektvar', 'beran'] }),
  saruman: boss({ n: 'Saruman', sada: 'mag', model: 'saruman', vel: 2.1, plast: true, hp: 22000, v: 3.6, dmg: 220, vys: 4.3, hlas: 0.8, odstup: 8, kouzla: ['hlas', 'ohen_orthanku', 'vrany', 'kameny'] }),

  // Fangorn
  huorn: clovek({ n: 'Huorn', model: 'huorn', vel: 1.9, sada: 'strom', postoj: 'strom', hp: 520, hpVlna: 40, v: 1.7, dmg: 150, dosah: 3.8, sek: 1.4, tl: 0.7, r: 0.7, vys: 4, vaha: 0.1, xp: 22, zlato: 12, hlas: 0.4, ohen: 2.6 }),
  ent: clovek({ n: 'Ent', model: 'ent', vel: 2.6, sada: 'ent', postoj: 'troll', hp: 1500, hpVlna: 120, v: 3.1, dmg: 230, dosah: 4.4, sek: 1.4, cd: 1.5, tl: 1.0, r: 0.9, vys: 5.6, vaha: 0.12, xp: 60, zlato: 45, hlas: 0.4, ohen: 2.4, velky: true }),
  stromovous: boss({ n: 'Stromovous', model: 'stromovous', vel: 3.5, sada: 'ent', postoj: 'troll', hp: 36000, v: 3.6, dmg: 360, dosah: 5.6, sek: 1.45, tl: 1.5, r: 1.3, vys: 7.4, vaha: 0.04, xp: 420, zlato: 600, hlas: 0.33, velky: true, kouzla: ['koreny', 'huorni', 'balvan', 'prehrada'] }),

  // Cirith Ungol
  pavouk: clovek({ n: 'Pavouk', model: 'pavouk', vel: 1.15, sada: 'pavouk', postoj: 'pavouk', hp: 130, v: 5.2, dmg: 80, dosah: 2.7, sek: 0.7, tl: 0.6, r: 0.6, vys: 1.6, vaha: 0.8, xp: 10, zlato: 4, hlas: 1.6, ohen: 1.7 }),
  odula: boss({ n: 'Odula', model: 'odula', vel: 3.5, sada: 'pavouk', postoj: 'pavouk', hp: 27000, v: 5, dmg: 330, dosah: 5.8, sek: 1.1, tl: 2.6, r: 1.9, vys: 4.6, vaha: 0.05, xp: 450, zlato: 500, hlas: 1.15, velky: true, kouzla: ['jed', 'site', 'pavouci', 'skok', 'nesvetlo'] }),

  // Minas Morgul
  nazgul: clovek({ n: 'Nazgúl', model: 'nazgul', sada: 'kosi', plast: true, vel: 1.6, hp: 1900, hpVlna: 160, v: 4.3, dmg: 210, dosah: 3.4, sek: 0.95, tl: 0.4, r: 0.55, vys: 3.4, vaha: 0.25, xp: 70, zlato: 60, hlas: 1.45, ohen: 1.4, kouzla: ['zmizeni_maly'] }),
  okridlenec: boss({ n: 'Nazgúl na okřídlené stvůře', model: 'okridlenec', kridla: true, naBok: true, vel: 2.7, sada: 'drak', postoj: 'drak', hp: 30000, v: 4.6, dmg: 340, dosah: 6.4, sek: 1.25, tl: 2, r: 1.7, vys: 6.8, vaha: 0.04, xp: 520, zlato: 800, hlas: 1.3, velky: true, usta: [5, 4.6], kouzla: ['strmhlav', 'skrek', 'uchop', 'zelene_koule'] }),

  // Minas Tirith
  gondor: clovek({ n: 'Gondorský voják', model: 'gondor', sada: 'gon', kryje: 'stit', hp: 240, dmg: 115, vaha: 0.65, vys: 2.6, hlas: 1.05, xp: 14, zlato: 12 }),
  gondor_kopi: clovek({ n: 'Kopiník Citadely', model: 'gondor_kopi', sada: 'kopi', postoj: 'kopi', hp: 230, dmg: 125, dosah: 4.1, vys: 2.6, hlas: 1.05, xp: 14, zlato: 12 }),
  legolas: clovek({ n: 'Legolas', model: 'legolas', vel: 1.5, sada: 'luk', postoj: 'luk', hp: 5200, v: 5.6, dmg: 90, dosah: 18, sek: 0.62, cd: 0.45, strela: { ...SIP, v: 30, dmg: 80, ks: 2 }, tl: 0.3, r: 0.5, vys: 3.1, vaha: 0.2, xp: 160, zlato: 220, hlas: 1.3, mini: true }),
  gimli: clovek({ n: 'Gimli', model: 'gimli', vel: 1.6, sada: 'trp_obe', postoj: 'obe', hp: 7000, v: 4.4, dmg: 230, dosah: 3.5, sek: 0.95, cd: 0.7, tl: 0.4, r: 0.6, vys: 2.7, vaha: 0.15, xp: 160, zlato: 220, hlas: 0.7, mini: true }),
  aragorn: boss({ n: 'Aragorn', sada: 'sermir', model: 'aragorn', vel: 2.1, hp: 30000, v: 5.2, dmg: 320, sek: 0.85, cd: 0.75, vys: 4.3, hlas: 0.95, kouzla: ['anduril', 'mrtvi', 'athelas', 'za_froda'] }),

  // Mordor
  haradsky: clovek({ n: 'Haradský', model: 'haradsky', sada: 'harad', mrstny: 0.3, bazlivy: true, hp: 250, v: 4.7, dmg: 120, sek: 0.75, vys: 2.6, hlas: 1, xp: 15, zlato: 16 }),
  troll_zbroj: { n: 'Obrněný troll', model: 'troll_zbroj', sTrollem: true, vel: 3.4, sada: 'troll', postoj: 'troll', hp: 3200, hpVlna: 200, v: 3.6, dmg: 280, dosah: 4.6, sek: 1.4, cd: 1.3, tl: 1.4, r: 1.15, vys: 5.3, vaha: 0.1, xp: 110, zlato: 90, hlas: 0.45, velky: true, ohen: 0.8 },
  olifant: clovek({ n: 'Olifant', model: 'olifant', naBok: true, vel: 3.4, sada: 'olifant', postoj: 'olifant', hp: 6500, hpVlna: 0, v: 4.2, dmg: 330, dosah: 8, sek: 1.6, cd: 1.6, tl: 2.7, r: 2, vys: 7.5, vaha: 0.02, xp: 220, zlato: 260, hlas: 0.35, velky: true }),
  khamul: boss({ n: 'Khamûl, Stín východu', sada: 'kosi', model: 'khamul', vel: 2.4, plast: true, hp: 33000, v: 4.9, dmg: 340, vys: 4.9, hlas: 0.6, kouzla: ['tma', 'cich', 'stiny', 'sipy_rhunu'] }),
  usta_saurona: boss({ n: 'Ústa Sauronova', sada: 'kosi', model: 'usta', vel: 2.2, plast: true, hp: 30000, v: 4.6, dmg: 330, vys: 4.5, hlas: 0.7, kouzla: ['lzi', 'posmech', 'trolli', 'klec_tmy'] }),
  sauron: boss({ n: 'Sauron', sada: 'kyj', model: 'sauron', vel: 3, hp: 48000, v: 4.2, dmg: 420, dosah: 5.6, sek: 1.25, cd: 0.9, tl: 1.1, r: 1.05, vys: 6.6, vaha: 0.03, xp: 1200, zlato: 4000, hlas: 0.4, kouzla: ['rozmach', 'oko', 'prsten', 'ohnive_sloupy', 'nazgulove'] }),

  // místa podle „bible“ Hry 1 (3d/mista/dalsi.py): Amon Hen, Šedé přístavy, Starý hvozd, Mithrilové žíly; Frodo na Hoře osudu (frodo.js)
  boromir: boss({ n: 'Boromir', model: 'boromir', sada: 'gon', kryje: 'stit', vel: 2.1, hp: 22000, v: 4.9, dmg: 280, sek: 0.95, cd: 0.85, vys: 4.2, hlas: 0.85, kouzla: ['roh_gondoru', 'naraz_stitem', 'hradba_stitu', 'sepot_prstenu'] }),
  cirdan: boss({ n: 'Círdan Stavitel lodí', model: 'cirdan', sada: 'kopi', postoj: 'kopi', plast: true, vel: 2.15, hp: 27000, v: 4.6, dmg: 310, dosah: 4.8, sek: 1, cd: 0.9, vys: 4.5, hlas: 0.85, kouzla: ['priliv', 'bila_lod', 'harpuna', 'zvony'] }),
  bombadil: boss({ n: 'Tom Bombadil', model: 'bombadil', sada: 'mag', vel: 2, hp: 24000, v: 4.6, dmg: 260, vys: 3.8, hlas: 1.05, kouzla: ['pisen', 'zlute_boty', 'vrbak', 'mohylove_duchy'] }),
  dain: boss({ n: 'Dáin Železná noha', model: 'dain', sada: 'trp_obe', postoj: 'obe', vel: 2.2, hp: 21000, v: 4.4, dmg: 290, vys: 3.7, hlas: 0.6, kouzla: ['zelezna_noha', 'katapulty', 'kanci', 'garda'] }),
  frodo: clovek({ n: 'Frodo', model: 'frodo', sada: 'dyky', bezKoristi: true, hp: 100, v: 4.7, dmg: 0, vys: 1.8, vaha: 0.5, xp: 0, zlato: 0, hlas: 1.5 }),
  leknin: clovek({ n: 'Leknín', model: 'leknin', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 900, hpVlna: 0, tl: 1.3, r: 0.5, vys: 1.6, vaha: 0, xp: 2, zlato: 0, hlas: 2, ohen: 7 }),
  zila: clovek({ n: 'Mithril', model: 'zila', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 1, tl: 1.8, r: 2, vys: 4, vaha: 0, xp: 0, zlato: 0 }),
  prach: clovek({ n: 'Vozík s prachem', model: 'prach', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 330, hpVlna: 0, tl: 1.1, r: 1, vys: 3.4, vaha: 0, xp: 12, zlato: 12, hlas: 0.7, ohen: 5 }),

  // věci, které stojí a dají se rozbít
  zaval: clovek({ n: 'Skála', model: 'zaval', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 1, tl: 1.8, r: 1.9, vys: 4.4, vaha: 0, xp: 0, zlato: 0 }),
  vrata: clovek({ n: 'Brána', model: 'vrata', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 1500, hpVlna: 350, tl: 2.2, r: 1.3, vys: 5.5, vaha: 0, xp: 15, zlato: 30, hlas: 0.4, ohen: 1.6 }),
  truhla: clovek({ n: 'Truhla', model: 'truhla', vel: 2, stat: true, sada: 'nic', postoj: 'truhla', hp: 1, tl: 0.5, r: 1, vys: 2, vaha: 0, xp: 0, zlato: 0 }),
  sit: clovek({ n: 'Pavučina', model: 'sit', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 320, hpVlna: 0, tl: 1.6, r: 1.3, vys: 4, vaha: 0, xp: 2, zlato: 0, hlas: 1.6, ohen: 9 }),
  kokon: clovek({ n: 'Vajíčka', model: 'kokon', vel: 2, stat: true, sada: 'nic', postoj: 'nic', hp: 240, hpVlna: 0, tl: 0.5, r: 0.8, vys: 1.8, vaha: 0, xp: 5, zlato: 4, hlas: 1.6, ohen: 5, vypusti: ['pavouk', 2] })
};
for (const j in DRUHY) DRUHY[j].id = j;
