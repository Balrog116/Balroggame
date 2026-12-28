/* Texty nápovědy (okno kreslí menu.js). Ovládání se ukazuje podle toho, na čem se hraje: klávesnice, ovladač, dotyk. */
import { IKONY } from './rozhrani.js';

const r = (ik, n, kl, pad, t) => `<div class="n-radek"><span class="n-ik">${IKONY[ik] || ''}</span><div><b>${n}</b><p>${t}</p></div><kbd>${kl}</kbd><kbd class="n-pad">${pad}</kbd></div>`,
  bod = (n, t) => `<div class="n-bod"><h4>${n}</h4><p>${t}</p></div>`;
export const NAPOVEDA = [
  ['lebka', 'O co jde', () =>
    `<p class="n-uvod">Jsi Balrog, démon z hlubin Morie. Dobyj Středozem, místo po místě.</p>` +
    bod('1. Moria je tvůj domov', 'Kovárna na vylepšování, trpasličí tržiště, teleportér a patero dveří do podzemí.') +
    bod('Dveře v Morii', 'Vzadu Hlubší síně se skřety. Vlevo za žhavou spárou most a Gandalf. Vpravo svítící Západní brána k jezeru, kde něco číhá. U trůnu vpravo štola: zopakování výuky. Vlevo mithrilové žíly.') +
    bod('Mithrilové žíly', 'Deset vln trpaslíků ti kope mithril. Oheň (3) u žíly zapálí ohnivou hradbu, vozíky s prachem rozbij dřív, než dojedou, a na štíty skoč z výšky s mečem.') +
    bod('2. Vyber místo', 'U teleportéru se otevře mapa Středozemě. Zlatý ukazatel vlevo nahoře a na minimapě radí, kam jít teď.') +
    bod('3. Probij se k bossovi', 'Každé místo má několik částí. Na konci čeká boss a po něm portál domů, dál, nebo do těžšího kola.') +
    bod('4. Zesil', 'Zkušenosti dávají úrovně a body do schopností. Věci nasaď a v kovárně vylepši svitky.')],
  ['hrat', 'Ovládání', () =>
    `<p class="n-uvod n-dotyk">Na telefonu: palec vlevo dole je pohyb, tažení po obrazu otáčí kameru, tlačítka vpravo jsou schopnosti.</p>` +
    r('hrat', 'Pohyb', 'W A S D', 'L páčka', 'Kamera: táhni myší, kolečko přibližuje.') +
    r('skok', 'Skok a plachtění', 'Mezerník', 'A / ✕', 'Ve vzduchu znovu. Se směrem sám plachtí, i přes propasti.') +
    r('dash', 'Posun', 'Shift', 'B / ○', 'Rychle z cesty.') +
    r('bic', 'Bič', 'E', 'X / □', 'Tři šlehy před sebe, třetí práskne nejsilněji a nejdál. Pořád dokola slábne, střídej ho.') +
    r('pritah', 'Přitažení', 'Q', 'LB / L1', 'Bič omotá nepřítele a přitáhne ho.') +
    r('priskok', 'Přískok', '1', 'RB / R1', 'K označenému nepříteli. Označit: Tab nebo klik.') +
    r('mec', 'Meč', '2', 'Y / △', 'Tři rány po sobě, třetí je nejtěžší. Ve vzduchu se s ním zřítíš na zem.') +
    r('ohen', 'Oheň', '3', 'RT / R2', 'Chrlí oheň.') +
    r('vlna', 'Tlaková vlna', '4', 'LT / L2', 'Nabíjí ji ohnivý pruh ze zásahů.') +
    r('vir', 'Ohnivý vír', '5', 'D-pad ▶', 'Bič krouží kolem tebe, vtahuje nepřátele a nakonec je rozmetá. Od úrovně 8.') +
    r('trhlina', 'Trhlina', '6', 'D-pad ◀', 'Rána do země: láva vyhodí všechny v řadě před tebou. Od úrovně 11.') +
    r('udun', 'Zkáza z nebes', '7', 'L3', 'Hořící kameny z nebe a výbuch při dopadu. Od úrovně 14.') +
    r('brasna', 'Výbava, schopnosti', 'I, K', 'Back', 'Batoh, vylepšování, body.') +
    r('nastaveni', 'Použít · kamera · pauza', 'F, Z, Esc', '▲ · Start', 'Z drží kameru za zády.')],
  ['kriticky', 'Boj', () =>
    bod('Střídej útoky', 'Každý jiný útok zvyšuje zuřivost a s ní zranění. Jen bič pořád dokola ji shodí.') +
    bod('Dokonalý úskok', 'Uskoč (Posun) těsně před ranou: všichni se zpomalí a tvoje další rána je dvojnásobná.') +
    bod('Vykřičník a žlutý kruh', 'Nepřítel chystá těžkou ránu. Uhni, nebo ho dřív sraz mečem.') +
    bod('Zlom velké nepřátele', 'Světlý pruh pod životy bosse plní meč, přískok, vlna a dobré úskoky. Když se naplní, klesne: dobij ho mečem.') +
    bod('Slabina bosse', 'Každý boss má jinou zbroj a jiné schopnosti. Pod jeho jménem je napsáno, co ho nebolí a co na něj platí.') +
    bod('Štít bosse', 'Modrý pruh pod životy je štít. Dokud ho nerozbiješ, boss skoro nic necítí.') +
    bod('Když tě něco drží', 'Chapadlo nebo síť přetrhneš ranami: bij kolem sebe, co to jde.') +
    bod('Truhly', 'Stojí ve slepých uličkách a na minimapě svítí zlatě. Je v nich zlato, občas svitek nebo věc.') +
    bod('Kruhy na zemi', 'Ohlašují kouzlo bosse. Než se zaplní, uskoč nebo odleť.') +
    bod('Kombo a oheň', 'Zásahy bičem a mečem plní ohnivý pruh pod životy. Když svítí, máš tlakovou vlnu.') +
    bod('Vysávání životů', 'Pasivní schopnost: část zranění se ti vrátí jako životy.') +
    bod('Propasti', 'Nikdy tě nezabijí. Balrog se nad nimi vznáší.') +
    bod('Tajemství', 'V Šedých přístavech se dozvíš, kdo bydlí ve Starém hvozdu. A na Hoře osudu sleduj po boji žhavé stopy: kdo má Prsten, zvolí si jiný konec.') +
    bod('Těžší kolo', 'Po bossovi můžeš místo projít znovu: nepřátelé jsou silnější a odměny lepší.') +
    bod('Když padneš', 'Nic neztratíš. Začneš znovu na začátku místa, nebo v Morii.')],
  ['brasna', 'Věci a enchant', () =>
    bod('Pět míst na těle', 'Meč, bič, křídla, rohy a prsten. Padají z nepřátel, nejlepší z bossů.') +
    bod('Svitek vylepšení', 'Do bezpečného stupně nemůže selhat, výš může věc prasknout a zmizet. Riziko vidíš předem.') +
    bod('Požehnaný svitek', 'Nikdy nic nezničí. Je velmi vzácný.') +
    bod('Záře', 'Čím vyšší stupeň, tím silnější barva zbraní, křídel a rohů.')]
];
