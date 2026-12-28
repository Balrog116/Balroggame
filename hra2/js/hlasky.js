/* Hlášky postav: kdo co řekne, když se s Balrogem potká, když padne a co mu Balrog odpoví. Titulek kreslí rozhrani.js (rec),
   hlas zvuky/hlasy/<id>.mp3 vyrábí 3d/zvuky/hlasy.py. Věta bez nahrávky (není v MA) má jen titulek a Balrog u ní zavrčí.
   Věty jsou vlastní, ve stylu postav (ne opsané z filmů a knih). */
import { hlasPostavy, ticho, zvuk } from './zvuky.js';

const MA = new Set('b_moria b_most b_pad b_jezero b_vrchol b_let b_hvozd b_angmar b_glorfindel b_ugluk b_saruman b_strom b_smak b_odula b_nazgul b_aragorn b_usta b_khamul b_sauron b_popel b_dalsi b_hor b_nikdo b_smrt b_sin b_kov saruman_prichod saruman_smrt smak_prichod smak_smrt strom_prichod strom_smrt gandalf_most gandalf_pad gandalf_jezero gandalf_vrchol gandalf_smrt bily_prichod bily_smrt angmar_prichod okridlenec_prichod nazgul_prichod nazgul_smrt khamul_prichod sauron_prichod sauron_smrt ugluk_prichod usta_prichod skret_strach trpaslik_boj skret_boj aragorn_prichod aragorn_smrt glorfindel_prichod glorfindel_smrt legolas_boj odula_prichod'.split(' '));
const B = 'Balrog';
// druh bosse: [příchod, Balrogova odpověď, poslední slova, Balrog nad poraženým]; věta = [kdo, id, text]
const BOSS = {
  durin_film: [['Durin', '', 'Ty jsi ta zkáza, co spala pod mými sály. Tady skončíš!'], [B, '', 'Tvá hora. Tvůj hrob.'], ['Durin', '', 'Moria… odpusť…'], [B, 'b_moria', 'Moria je moje. A já mám hlad.']],
  hlidac: [[B, '', 'Něco se pod tou vodou hýbe. Něco starého.'], [B, '', 'Usekám ti jedno po druhém.'], null, [B, 'b_nikdo', 'Nikdo mě nezastaví.']],
  troll: [['Skřet', 'skret_boj', 'Je náš! Trhejte ho!'], [B, 'b_hor', 'Hoř!'], null, [B, 'b_nikdo', 'Nikdo mě nezastaví.']],
  gandalf: [['Gandalf', 'gandalf_most', 'Neprojdeš! Tady tvá cesta končí, stvůro z hlubin!'], [B, 'b_most', 'Tvé světlo zhasne dřív, než dopadneš.'], null, null],
  gandalf_pad: [['Gandalf', 'gandalf_pad', 'I pád má svůj konec, démone!'], [B, 'b_pad', 'Padej se mnou, starče!'], null, null],
  gandalf_jezero: [['Gandalf', 'gandalf_jezero', 'Tvůj oheň uhasl. Má hůl svítí dál.'], [B, 'b_jezero', 'Voda mě neuhasí navždy.'], null, null],
  gandalf_vrchol: [['Gandalf', 'gandalf_vrchol', 'Vrchol světa. Tady to skončíme.'], [B, 'b_vrchol', 'Vrchol hory bude tvůj hrob.'], ['Gandalf', 'gandalf_smrt', 'Já se vrátím…'], [B, 'b_let', 'Leť, čaroději!']],
  gandalf_bily: [['Gandalf Bílý', 'bily_prichod', 'Už jednou jsi mě svrhl. Smrt mě poslala zpátky.'], [B, 'b_hvozd', 'Zabil jsem tě jednou. Podruhé pořádně.'], ['Gandalf Bílý', 'bily_smrt', 'Světlo… nezhasne…'], [B, 'b_nikdo', 'Nikdo mě nezastaví.']],
  angmar: [['Černokněžný král', 'angmar_prichod', 'Angmar je můj. Klekni, nebo zmrzni.'], [B, 'b_angmar', 'Králi mrtvých, shoř podruhé.'], ['Černokněžný král', 'nazgul_smrt', 'Můj pán tě najde…'], [B, 'b_popel', 'Popel.']],
  kral_nazgulu: [['Král nazgúlů', 'nazgul_prichod', 'Vítej ve věži mrtvých. Odtud se nevychází.'], [B, 'b_nazgul', 'Pod tou kápí nic není. Ani odvaha.'], ['Král nazgúlů', 'nazgul_smrt', 'Můj pán tě najde…'], [B, 'b_popel', 'Popel.']],
  glorfindel: [['Glorfindel', 'glorfindel_prichod', 'Jednoho z vás jsem už srazil ze skály. Srazím i tebe.'], [B, 'b_glorfindel', 'Můj bratr tě strhl do hlubin. Já to dokončím.'], ['Glorfindel', 'glorfindel_smrt', 'Podruhé… už ne…'], [B, 'b_popel', 'Popel.']],
  ugluk: [['Uglúk', 'ugluk_prichod', 'Čerstvé maso! Do něj, skurut-hai!'], [B, 'b_ugluk', 'Bílá ruka? Udělám z ní černou.'], null, [B, 'b_dalsi', 'Další!']],
  saruman: [['Saruman', 'saruman_prichod', 'Moc mění každého. Přidej se ke mně, nebo shoř vlastním ohněm.'], [B, 'b_saruman', 'Tvá slova hoří rychleji než tvé knihy.'], ['Saruman', 'saruman_smrt', 'Ne! Moje věž…'], [B, 'b_popel', 'Popel.']],
  stromovous: [['Stromovous', 'strom_prichod', 'Oheň? V mém lese? Tentokrát pospíchat budu.'], [B, 'b_strom', 'Konečně pořádné poleno.'], ['Stromovous', 'strom_smrt', 'Les si to… zapamatuje.'], [B, 'b_popel', 'Popel.']],
  smak: [['Šmak', 'smak_prichod', 'Cítím dým, co není můj. Kdo se opovážil vzbudit draka?'], [B, 'b_smak', 'Dva ohně v jedné hoře jsou moc.'], ['Šmak', 'smak_smrt', 'Můj… poklad…'], [B, 'b_nikdo', 'Nikdo mě nezastaví.']],
  odula: [['Odula', 'odula_prichod', 'Pojď blíž, ohníčku. Dlouho jsem nejedla.'], [B, 'b_odula', 'Tvá tma je proti mé jen soumrak.'], null, [B, 'b_dalsi', 'Další!']],
  okridlenec: [['Nazgúl', 'okridlenec_prichod', 'Cítím tvůj strach, plameni.'], [B, 'b_nazgul', 'Pod tou kápí nic není. Ani odvaha.'], null, [B, 'b_dalsi', 'Další!']],
  aragorn: [['Aragorn', 'aragorn_prichod', 'Dokud stojí Bílé město, neustoupíme! Za Gondor!'], [B, 'b_aragorn', 'Králové hoří stejně jako sedláci.'], ['Aragorn', 'aragorn_smrt', 'Lidé… vytrvají…'], [B, 'b_popel', 'Popel.']],
  usta_saurona: [['Ústa Sauronova', 'usta_prichod', 'Můj pán tě zdraví. A přeje si tvou hlavu.'], [B, 'b_usta', 'Vyřiď svému pánovi, že jdu.'], null, [B, 'b_dalsi', 'Další!']],
  khamul: [['Khamûl', 'khamul_prichod', 'Východ dal Stínu mě. Tebe mu dám já.'], [B, 'b_khamul', 'Tohle je můj oheň, stíne.'], ['Khamûl', 'nazgul_smrt', 'Můj pán tě najde…'], [B, 'b_popel', 'Popel.']],
  boromir: [['Boromir', '', 'Dál neprojdeš, dokud dýchám! Gondor, ke mně!'], [B, '', 'Cítím z tebe strach. A touhu po něm. Po Prstenu.'], ['Boromir', '', 'Odpusťte… chtěl jsem jen zachránit svůj lid.'], [B, 'b_popel', 'Popel.']],
  cirdan: [['Círdan', '', 'Tisíc let stavím lodě pro ty, kdo odcházejí. Pro tebe žádnou nemám.'], [B, '', 'Neodcházím. Přišel jsem spálit přístav.'], ['Círdan', '', 'Poslední loď… už odplula.'], [B, 'b_dalsi', 'Další!']],
  bombadil: [['Tom Bombadil', '', 'Hola hou! Kdopak nám to tu dupe po trávě? Zhasni, ohníčku, ať nepopálíš kytky!'], [B, '', 'Co jsi zač, že se nebojíš?'], ['Tom Bombadil', '', 'Haha, dost už! Zlatěnka čeká s večeří. Tumáš pírko, ať ti nohy tančí!'], [B, '', 'Smál se. Celou dobu se mi smál.']],
  dain: [['Dáin', '', 'Mithril patří Durinovu rodu! Do zbraně, Železné pahorky!'], [B, '', 'Přišel jsi pro stříbro. Dostaneš oheň.'], ['Dáin', '', 'Ustupte… hora je ztracená.'], [B, 'b_moria', 'Moria je moje. A já mám hlad.']],
  sauron: [['Sauron', 'sauron_prichod', 'Morgoth je pryč. Teď jsem pánem já. Poklekni, Balrogu.'], [B, 'b_sauron', 'Sloužil jsem většímu, než jsi ty. Uhni z trůnu!'], ['Sauron', 'sauron_smrt', 'Mé oko… hasne…'], [B, 'b_nikdo', 'Nikdo mě nezastaví.']]
};
// výkřiky obyčejných nepřátel (jednou za čas)
const KRIK = {
  skret: [['Skřet', 'skret_strach', 'Balrog! Utíkejte!'], ['Skřet', 'skret_boj', 'Je náš! Trhejte ho!']],
  havir: [['Horník', '', 'Je vzhůru! Utíkejte!'], ['Horník', '', 'Kopali jsme moc hluboko!']],
  trpaslik_kuse: [['Střelec', '', 'Miřte na oči!']],
  trpaslik: [['Trpaslík', 'trpaslik_boj', 'Za Durina! Moria byla naše, ty přerostlý uhlíku!']],
  trpaslik_tezky: [['Železný gardista', 'trpaslik_boj', 'Za Durina! Moria byla naše, ty přerostlý uhlíku!']],
  gimli: [['Gimli', 'trpaslik_boj', 'Za Durina! Moria byla naše, ty přerostlý uhlíku!']],
  legolas: [['Legolas', 'legolas_boj', 'Mé šípy tě najdou i v kouři.']],
  elf_luk: [['Elfí lučištník', 'legolas_boj', 'Mé šípy tě najdou i v kouři.']],
  uruk: [['Skurut-hai', 'ugluk_prichod', 'Čerstvé maso! Do něj, skurut-hai!']]
};
const DOMA = [[B, 'b_moria', 'Moria je moje. A já mám hlad.'], [B, 'b_sin', 'Durinova síň má nového pána.']];
const KOVARNA = [B, 'b_kov', 'Kladivo a oheň. To stačí.'];
const SMRT = [B, 'b_smrt', 'Vrátím se… v plamenech.'];

let fronta = [],
  zbyva = 0,
  bylBoss = null,
  krikCd = 6,
  smrtByla = false,
  hud = null;
export function rekni(...vety) {
  for (const v of vety) if (v) fronta.push(v);
}
export function hlaskyNove(k, klid) {
  fronta = [];
  zbyva = 0;
  bylBoss = null;
  krikCd = 5;
  smrtByla = false;
  hud = k.hud;
  hud.rec(null);
  ticho();
  if (klid) rekni(DOMA[(Math.random() * 2) | 0]);
}
export const rekniKovar = () => !fronta.length && zbyva <= 0 && rekni(KOVARNA);
export function hlaskyKrok(k, G, dt) {
  const b = k.boj,
    boss = b.nep.find(e => e.T.boss);
  if (boss && bylBoss !== boss) {
    bylBoss = boss;
    const v = BOSS[boss.druh];
    if (v) {
      fronta = [];
      rekni(v[0], v[1]);
    }
  }
  if (boss && boss.hp <= 0 && !boss.rozloucen) {
    boss.rozloucen = true;
    const v = BOSS[boss.druh];
    if (v) {
      fronta = [];
      zbyva = Math.min(zbyva, 0.2);
      rekni(v[2], v[3]);
    }
  }
  if (G.konec && !smrtByla) {
    smrtByla = true;
    fronta = [];
    zbyva = 0;
    rekni(SMRT);
  }
  if (!boss && !G.konec && (krikCd -= dt) < 0 && !fronta.length) {
    krikCd = 1;
    const e = b.nep.find(q => q.hp > 0 && !q.spi && KRIK[q.druh] && Math.hypot(q.x - k.x, q.z - k.z) < 14);
    if (e) {
      const L = KRIK[e.druh];
      rekni(L[(Math.random() * L.length) | 0]);
      krikCd = 24 + Math.random() * 20;
    }
  }
  if (zbyva > 0) {
    if ((zbyva -= dt) <= 0) hud.rec(null);
    return;
  }
  const v = fronta.shift();
  if (!v) return;
  const [kdo, id, t] = v;
  zbyva = Math.max(1.8, 1.1 + t.length * 0.066);
  hud.rec(kdo, t, kdo === B);
  if (MA.has(id)) hlasPostavy(id);
  else if (kdo === B) zvuk('rev', { vyska: 0.62, sila: 0.4 });
}
