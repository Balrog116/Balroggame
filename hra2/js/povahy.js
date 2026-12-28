/* Povaha bosse: zbroj, slabina a zvláštnost podle Tolkienova světa. Každý ji má jinou; kouzla jsou v kouzla.js.
   zbroj a slabina = text pod jménem bosse (rozhrani.js) · co = násobek zranění podle útoku (bic mec mec3 zriceni priskok pritah vlna ohen vir trhlina udun)
   rana(k, e, n, co) změní zranění · krok(k, e, dt, d) běží pořád · neumre(k, e) = true: ještě nepadl · zlom(k, e) po zlomení */
import { hrozbaNa, strel } from './boss.js';
import { maPrsten } from './rise.js';
import { G, text, zranBalroga } from './souboj.js';
import { zvuk } from './zvuky.js';

const nah = (a, b) => a + Math.random() * (b - a);
const rekni = (k, e, s) => k.boj.hlaska(k, e, s);
// štít, který se musí rozbít: hp = díl životů bosse, na = násobky podle útoku
export function dejStit(e, dil, b, na = {}, n = 'Štít') {
  e.stit = { hp: e.hpMax * dil, max: e.hpMax * dil, b, na, n };
}
const otevren = (k, e, je, kolik, zavreno, slovo) => (n => {
  if (!je) return n * zavreno;
  if (k.cas - (e.slabT ?? -9) > 1.4) (e.slabT = k.cas), rekni(k, e, slovo);
  return n * kolik;
});

export const POVAHY = {
  troll: { zbroj: 'Kůže jako skála', slabina: 'nech ho rozběhnout do zdi', co: { bic: 0.7, ohen: 1.25 } },
  durin_film: { zbroj: 'Mithrilová zbroj', slabina: 'přískok a zřícení z výšky', co: { bic: 0.65, priskok: 1.6, zriceni: 1.5 } },
  gandalf: { zbroj: 'Prsten Narya: oheň mu neublíží', slabina: 'meč rozbije štít světla', co: { ohen: 0.2, vlna: 0.5 } },
  gandalf_pad: { zbroj: 'Glamdring svítí i v pádu', slabina: 'strhni ho bičem (Q) a přískokem', co: { priskok: 1.6, pritah: 4, ohen: 0.4 } },
  gandalf_jezero: { zbroj: 'Voda je na jeho straně', slabina: 'meč', co: { mec: 1.25, mec3: 1.25, bic: 0.8 } },
  gandalf_vrchol: {
    zbroj: 'Čím je slabší, tím je rychlejší', slabina: 'plň světlý pruh, až klesne', co: { ohen: 0.5 },
    krok(k, e) {
      e.v = e.T.v * (1.35 - 0.45 * (e.hp / e.hpMax));
    }
  },
  gandalf_bily: {
    zbroj: 'Jednou se vrátí z mrtvých', slabina: 'tlaková vlna', co: { vlna: 2, ohen: 0.6 },
    neumre(k, e) {
      if (e.vratil) return false;
      e.vratil = true;
      e.hp = e.hpMax * 0.3;
      e.zlom = e.rozbity = e.stun = 0;
      e.utok = -1;
      rekni(k, e, 'Vrátil jsem se. Na přelomu přílivu.');
      k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 14 };
      k.otres = 1;
      zvuk('vlna_ohne', { ...e, vyska: 1.5, sila: 2 });
      const d = Math.hypot(k.x - e.x, k.z - e.z) || 1;
      k.odhozX = ((k.x - e.x) / d) * 24;
      k.odhozZ = ((k.z - e.z) / d) * 24;
      return true;
    }
  },
  smak: {
    zbroj: 'Pancíř z drahokamů', slabina: 'holé místo na hrudi, když chrlí nebo dosedne', co: { ohen: 0.15, vlna: 0.5 },
    rana: (k, e, n) => otevren(k, e, e.odkryt > 0 || e.rozbity > 0 || !!(e.kouzli && e.kouzli.poza === 'dech'), 1.7, 0.55, 'Holé místo!')(n),
    krok(k, e, dt) {
      if (e.vzduch) e.odkryt = 4;
      else e.odkryt = Math.max(0, (e.odkryt || 0) - dt);
    }
  },
  angmar: {
    zbroj: 'Krunýř z ledu', slabina: 'oheň ho rozpustí', co: { ohen: 1.6, vlna: 1.4, bic: 0.7 },
    krok(k, e, dt) {
      if (e.stit) return;
      if ((e.ledT = (e.ledT ?? 1) - dt) > 0) return;
      e.ledT = 22;
      dejStit(e, 0.07, [0.35, 0.75, 1.2], { ohen: 4, vlna: 4, bic: 0.4 }, 'Ledový krunýř');
      rekni(k, e, 'Ledový krunýř: spal ho!');
    }
  },
  // „Nezabije mě žádný muž“: v půlce ho chrání kouzlo, zlomí ho jen čepel z Mohyl, která leží na zemi
  kral_nazgulu: {
    zbroj: 'Nezabije ho žádný muž', slabina: 'čepel z Mohylových vrchů', co: { bic: 0.8, ohen: 1.2 },
    rana(k, e, n) {
      if (!e.kletba) return n;
      if (k.cepel) {
        k.cepel = false;
        e.kletba = false;
        e.zlom = 1;
        rekni(k, e, 'Kouzlo prasklo!');
        zvuk('kriticky', e);
        return n;
      }
      if (k.cas - (e.slabT ?? -9) > 1.6) (e.slabT = k.cas), rekni(k, e, 'Najdi čepel z Mohyl!');
      return 0;
    },
    krok(k, e, dt) {
      const pul = e.hp < e.hpMax * (e.kleteb ? 0.22 : 0.55);
      if (pul && !e.kletba && (e.kleteb || 0) < 2) {
        e.kleteb = (e.kleteb || 0) + 1;
        e.kletba = true;
        k.cepel = false;
        rekni(k, e, 'Hlupáku. Nezabije mě žádný muž!');
        e.cepelT = 0;
      }
      if (e.kletba && !k.cepel && !k.boj.znaky.length && (e.cepelT -= dt) <= 0) {
        e.cepelT = 1;
        const [x, z] = k.boj.misto(k, 9, 15);
        k.boj.znaky.push({ x, z, r: 1.7, b: [0.5, 1.1, 1.6], n: 'Čepel z Mohyl', vezmi: q => ((q.cepel = true), text(q.bTelo[0], q.bTelo[1] - 80, 'Máš čepel. Zasáhni ho!', '#9fdcff')) });
      }
      if (e.kletba && k.boj.takt(e, 0.07, 'p')) prsk(k, e, [0.25, 0.9, 0.35]);
    }
  },
  khamul: {
    zbroj: 'Stín východu, ve tmě ho nevidíš', slabina: 'oheň rozežene tmu', co: { ohen: 1.7, vlna: 1.4, bic: 0.8 },
    rana(k, e, n, co) {
      if (co === 'ohen' || co === 'vlna') k.tma = Math.min(k.tma, 0.3);
      return n;
    },
    krok(k, e) {
      e.skryt = k.tma > 0.4 && Math.hypot(k.x - e.x, k.z - e.z) > 5 && e.utok < 0;
    }
  },
  // Přemožitel Balrogů: přískok zná a v zlatém postoji vrací každou ránu
  glorfindel: {
    zbroj: 'Přemožitel Balrogů: přískok zná', slabina: 'bič a přitažení (Q)', co: { priskok: 0.25, bic: 1.45, pritah: 5, ohen: 0.8 },
    rana(k, e, n, co) {
      if (!(e.postoj > 0) || co === 'ohen') return n;
      if (k.cas - (e.vratilT ?? -9) > 0.6) {
        e.vratilT = k.cas;
        rekni(k, e, 'Odrazil to!');
        zvuk('mec_zasah', { ...e, vyska: 1.8, sila: 1.4 });
        const d = Math.hypot(k.x - e.x, k.z - e.z) || 1;
        k.odhozX = ((k.x - e.x) / d) * 15;
        k.odhozZ = ((k.z - e.z) / d) * 15;
        zranBalroga(170, k.bTelo);
      }
      return 0;
    },
    krok(k, e, dt) {
      if (!(e.postoj > 0)) return;
      e.postoj -= dt;
      e.stun = Math.max(e.stun, 0.05);
      e.blok = 0.1;
      if (k.boj.takt(e, 0.05, 'p')) prsk(k, e, [1.8, 1.2, 0.3]);
    }
  },
  ugluk: {
    zbroj: 'Těžké pláty Bílé ruky', slabina: 'když pije lektvar, mlať do něj', co: { bic: 0.6, mec3: 1.35, zriceni: 1.35 },
    rana(k, e, n) {
      if (!e.pije) return n;
      if ((e.pije.vydrzi -= n) <= 0) {
        e.pije = null;
        e.zlom = Math.min(1, e.zlom + 0.45);
        rekni(k, e, 'Lektvar rozbitý!');
        zvuk('dopad', { ...e, vyska: 1.7 });
      }
      return n * 1.3;
    },
    krok(k, e, dt) {
      if (!e.pije) return;
      e.stun = Math.max(e.stun, 0.05);
      e.hp = Math.min(e.hpMax, e.hp + (e.hpMax * 0.1 * dt) / 2.8);
      if (k.boj.takt(e, 0.12, 'p')) prsk(k, e, [1.1, 0.35, 0.05]);
      if ((e.pije.t -= dt) <= 0) e.pije = null;
    }
  },
  // Mnohobarevný plášť: chvíli odolává jednomu druhu útoku, pak změní barvu
  saruman: {
    zbroj: 'Mnohobarevný plášť', slabina: 'střídej útoky podle barvy', co: { vlna: 1.3 },
    popis: e => `Plášť teď odolá: ${['biči', 'meči', 'ohni'][e.barva || 0]}`,
    rana(k, e, n, co) {
      const druh = { bic: 0, pritah: 0, mec: 1, mec3: 1, zriceni: 1, priskok: 1, ohen: 2, vir: 0, trhlina: 2, udun: 2 }[co];
      return druh === (e.barva || 0) ? n * 0.2 : n * 1.15;
    },
    krok(k, e, dt) {
      if ((e.barvaT = (e.barvaT ?? 8) - dt) <= 0) {
        e.barvaT = 9;
        e.barva = ((e.barva || 0) + 1 + (Math.random() < 0.5 ? 1 : 0)) % 3;
        rekni(k, e, 'Plášť změnil barvu');
      }
      if (k.boj.takt(e, 0.16, 'p')) prsk(k, e, [[1.5, 0.35, 0.05], [0.5, 0.8, 1.7], [1.5, 1.1, 0.3]][e.barva || 0], 1);
    }
  },
  stromovous: {
    zbroj: 'Kůra stará jako svět', slabina: 'oheň', co: { ohen: 2, vlna: 1.6, bic: 0.5, mec: 0.7, mec3: 0.8 },
    rana(k, e, n, co) {
      if (co === 'ohen' && !(e.rozbity > 0)) e.zlom = Math.min(1, e.zlom + 0.006);
      return n;
    }
  },
  odula: {
    zbroj: 'Krunýř, který nic neprorazí', slabina: 'břicho, když se vztyčí k útoku', co: { ohen: 1.2 },
    rana: (k, e, n) => otevren(k, e, e.utok >= 0 || e.rozbity > 0 || !!e.let, 1.5, 0.55, 'Do břicha!')(n)
  },
  okridlenec: {
    zbroj: 'Kožnatá křídla ho nosí', slabina: 'spal mu křídla, pak nevzlétne', co: { ohen: 1.6, vlna: 1.3 },
    rana(k, e, n, co) {
      if (co !== 'ohen' && co !== 'vlna') return n;
      e.spaleno = (e.spaleno || 0) + n;
      if (!e.bezKridel && e.spaleno > e.hpMax * 0.09 && !e.vzduch) {
        e.bezKridel = true;
        e.kouzla.strmhlav = e.kouzla.uchop = 1e9;
        e.zlom = 1;
        e.hori = 1;
        rekni(k, e, 'Křídla shořela!');
      }
      return n;
    }
  },
  aragorn: {
    zbroj: 'Andúril, Plamen západu: oheň pohltí', slabina: 'zašlap mu athelas', co: { ohen: 0.15, vlna: 0.6, priskok: 1.25 },
    krok(k, e, dt) {
      const L = k.boj.znaky.filter(q => q.athelas).length;
      if (!L) return;
      e.hp = Math.min(e.hpMax, e.hp + e.hpMax * 0.006 * L * dt);
      if (k.boj.takt(e, 0.14, 'p')) prsk(k, e, [0.5, 1.3, 0.4], 1);
    }
  },
  usta_saurona: {
    zbroj: 'Ukradená mithrilová košile', slabina: 'třetí rána mečem mu zavře ústa', co: { bic: 0.6, mec: 0.85, mec3: 1.9, ohen: 0.8 },
    krok(k, e) {
      if (e.hp < e.hpMax * 0.5 && !e.kosile) {
        e.kosile = true;
        dejStit(e, 0.09, [1, 1.05, 1.2], { mec3: 3 }, 'Mithrilová košile');
        rekni(k, e, 'Poznáváš tu košili? Půlčík trpěl…');
      }
    }
  },
  // Jeden prsten: neviditelnost; když ho Balrog zlomí a sekne mečem, prsten je pryč
  sauron: {
    zbroj: 'Černá zbroj a Jeden prsten', slabina: 'zlom ho a mečem mu usekni prsten', co: { bic: 0.65, ohen: 0.3, vlna: 0.8 },
    popis: e => (e.bezPrstenu ? 'Prsten je pryč: rány ho bolí víc' : ''),
    rana(k, e, n, co) {
      if (e.bezPrstenu) return n * 1.3;
      if (e.rozbity > 0 && (co === 'mec' || co === 'mec3')) {
        e.bezPrstenu = true;
        e.skryt = false;
        e.kouzla.prsten = 1e9;
        rekni(k, e, 'Prsten odseknut!');
        k.otres = 1;
        k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 16 };
        zvuk('vlna_ohne', { ...e, vyska: 0.5, sila: 2.5 });
      }
      return n;
    },
    krok(k, e, dt) {
      if (!e.vita) {
        e.vita = true;
        // Prsten už vzal Frodovi Balrog (frodo.js)
        if (maPrsten('jeden')) (e.bezPrstenu = true), (e.kouzla.prsten = 1e9), rekni(k, e, 'Můj Prsten! Dej ho sem!');
      }
      if (!(e.neviditelny > 0)) return (e.skryt = false);
      e.neviditelny -= dt;
      e.skryt = e.utok < 0 && !(e.hit > 0);
      if (k.boj.takt(e, 0.28, 'p')) hrozbaNa(k.boj, e.x, e.z, 1.2, 0.5, 60, { b: [1, 0.4, 0.05], ohen: true }); // stopy ohně ho prozradí
    }
  },
  // Poslední boj na Amon Hen: vstává i se šípy v hrudi; když mu Prsten našeptává, přestane se krýt
  boromir: {
    zbroj: 'Štít Gondoru, padá až napotřetí', slabina: 'když mu šeptá Prsten, nekryje se', co: { bic: 0.75, mec3: 1.3, zriceni: 1.25 },
    rana(k, e, n) {
      if (e.silenstvi > 0) return n * 1.6;
      return n * 0.9;
    },
    krok(k, e, dt) {
      e.v = e.T.v * (e.silenstvi > 0 ? 1.45 : 1);
      if (!(e.silenstvi > 0)) return;
      e.silenstvi -= dt;
      e.blok = e.odBice = 0;
      if (k.boj.takt(e, 0.09, 'p')) prsk(k, e, [1.8, 1.1, 0.2]);
    },
    neumre(k, e) {
      if ((e.vstal = (e.vstal || 0) + 1) > 2) return false;
      e.hp = e.hpMax * (e.vstal === 1 ? 0.2 : 0.12);
      e.zlom = e.rozbity = e.stun = e.silenstvi = 0;
      e.utok = -1;
      rekni(k, e, e.vstal === 1 ? 'Šíp v hrudi, a on vstává!' : 'Druhý šíp. Pořád stojí!');
      zvuk('skret_rev', { ...e, vyska: 0.6, sila: 2.4 });
      k.vlna = { x: e.x, z: e.z, r: 0.5, v: 0, dosah: 9 };
      const d = Math.hypot(k.x - e.x, k.z - e.z) || 1;
      k.odhozX = ((k.x - e.x) / d) * 16;
      k.odhozZ = ((k.z - e.z) / d) * 16;
      return true;
    }
  },
  // Nejstarší z elfů vidí dopředu: ránu, kterou právě dostal, podruhé čeká
  cirdan: {
    zbroj: 'Vidí tvé rány dopředu', slabina: 'nikdy ne dvakrát stejný útok po sobě', co: { ohen: 0.9 },
    popis: e => (e.ceka ? `Teď čeká: ${{ bic: 'bič', mec: 'meč', mec3: 'meč', zriceni: 'meč', priskok: 'přískok', pritah: 'přitažení', vlna: 'vlnu', ohen: 'oheň', vir: 'vír', trhlina: 'trhlinu', udun: 'kameny' }[e.ceka] || 'další ránu'}` : ''),
    rana(k, e, n, co) {
      const druh = co === 'mec3' || co === 'zriceni' ? 'mec' : co;
      // jeden švih může trefit víckrát, počítá se jako jedna rána
      if (druh === e.ceka && k.cas - e.cekaT < 0.25) return (e.cekaT = k.cas), n * e.cekaN;
      e.cekaN = druh === e.ceka ? 0.3 : 1.35;
      e.ceka = druh;
      e.cekaT = k.cas;
      if (e.cekaN < 1 && k.boj.takt(e, 1.6, 'cekal')) rekni(k, e, 'Tohle čekal!');
      return n * e.cekaN;
    }
  },
  // Pán lesa, vody a kopce: dokud kvetou lekníny Zlatěnky, nic se ho nedotkne. Nikdy neumře, jen ho to přestane bavit
  bombadil: {
    zbroj: 'Nic se ho nedotkne', slabina: 'spal lekníny v tůních (3)', co: {},
    popis: e => (e.otevrenT > 0 ? `Lekníny shořely: ${Math.ceil(e.otevrenT)} s ho můžeš zranit` : `Lekníny ho chrání: zbývá ${(e.lekniny || []).filter(q => q.hp > 0).length}`),
    rana(k, e, n) {
      if (e.otevrenT > 0) return n * 1.5;
      if (k.boj.takt(e, 1.6, 'smich')) rekni(k, e, 'Ha! To lechtá!');
      return 0;
    },
    krok(k, e, dt) {
      if (e.otevrenT > 0) {
        if ((e.otevrenT -= dt) > 0) return;
        e.lekniny = null;
        rekni(k, e, 'Zlatěnka zpívá: lekníny znovu kvetou!');
      }
      if (!e.lekniny) {
        e.lekniny = (k.D.lekniny || []).map(([x, z]) => {
          const q = k.boj.pridej('leknin', x, z);
          q.zataras = []; // nepočítá se mezi nepřátele
          return q;
        });
        return;
      }
      if (e.lekniny.some(q => q.hp > 0)) return;
      e.otevrenT = 19;
      e.zlom = Math.min(1, e.zlom + 0.5);
      rekni(k, e, 'Lekníny shořely! Teď ho můžeš zranit');
      k.otres = 0.6;
    }
  },
  dain: {
    zbroj: 'Zvednutý štít nepustí nic', slabina: 'zřícení z výšky, přískok a tlaková vlna', co: { bic: 0.6, zriceni: 1.6, priskok: 1.3 },
    popis: e => (e.kryje > 0 ? 'Kryje se: doskoč na něj z výšky!' : ''),
    rana(k, e, n, co) {
      if (!(e.kryje > 0)) return n;
      if (co === 'zriceni' || co === 'priskok' || co === 'vlna') {
        e.kryje = 0;
        e.kryjeT = 13;
        e.zlom = Math.min(1, e.zlom + 0.45);
        rekni(k, e, 'Štít proražen!');
        zvuk('dopad', { ...e, vyska: 1.5, sila: 1.6 });
        return n * 1.5;
      }
      if (k.boj.takt(e, 1.3, 'stit')) rekni(k, e, 'Štít to nepustil');
      return n * 0.08;
    },
    krok(k, e, dt) {
      if (e.kryje > 0) {
        e.kryje -= dt;
        e.blok = 0.1;
        if (k.boj.takt(e, 0.09, 'p')) prsk(k, e, [1.6, 1.1, 0.4]);
      } else if ((e.kryjeT = (e.kryjeT ?? 7) - dt) <= 0 && !(e.rozbity > 0)) {
        e.kryje = 7;
        e.kryjeT = 13;
        rekni(k, e, 'Zvedá štít!');
      }
    }
  },
  hlidac: {
    zbroj: 'Slizké tělo pod hladinou', slabina: 'usekej chapadla, pak se vynoří hlava', co: { ohen: 0.6, vlna: 1.3 }
  }
};
// jiskry kolem těla (štít, kouzlo)
function prsk(k, e, b, n = 2) {
  for (let i = 0; i < n; i++) {
    const u = nah(0, 6.283),
      r = e.T.tl + 0.9;
    strel(k.boj, { x: e.x + Math.sin(u) * r, y: e.y + nah(0.3, e.T.vys), z: e.z + Math.cos(u) * r, vx: Math.cos(u) * 1.5, vy: 1.4, vz: -Math.sin(u) * 1.5, r: 0.17, dmg: 0, b, zivot: 0.45 });
  }
}
export function povahaKrok(k, e, dt, d) {
  const q = POVAHY[e.druh];
  if (e.stit && k.boj.takt(e, 0.045, 's')) prsk(k, e, e.stit.b, 3);
  if (q && q.krok) q.krok(k, e, dt, d);
}
// kolik z rány projde zbrojí a štítem
export function odolnost(k, e, n, co) {
  const q = POVAHY[e.druh];
  if (!q) return n;
  const m = (q.co && q.co[co]) ?? 1;
  n *= m;
  if (k.krvaci > 0) k.krvaci -= 0.5; // rány bossovi hojí morgulskou ránu
  if ((m <= 0.3 || m >= 1.5) && k.cas - (e.mT ?? -9) > 2.5) {
    e.mT = k.cas;
    rekni(k, e, m < 1 ? 'Tohle ho nebolí' : 'Slabina!');
  }
  if (q.rana) n = q.rana(k, e, n, co);
  const s = e.stit;
  if (s && n > 0) {
    s.hp -= n * (s.na[co] ?? 1);
    if (s.hp <= 0) {
      e.stit = null;
      e.zlom = Math.min(1, e.zlom + 0.35);
      rekni(k, e, s.n + ' praskl!');
      k.otres = Math.max(k.otres, 0.7);
      zvuk('dopad', { ...e, vyska: 1.6, sila: 1.6 });
      for (let i = 0; i < 14; i++) prsk(k, e, s.b, 1);
    }
    return n * 0.1;
  }
  return n;
}
export const neumre = (k, e) => {
  const q = POVAHY[e.druh];
  return !!(q && q.neumre && q.neumre(k, e));
};
// řádek pod jménem bosse
export function popisBosse(e, kratce) {
  const q = POVAHY[e.druh];
  if (!q) return '';
  if (e.stit) return `${e.stit.n}: ${Math.ceil((e.stit.hp / e.stit.max) * 100)} %`;
  if (e.kletba) return 'Nezranitelný: seber čepel z Mohyl';
  return (q.popis && q.popis(e)) || (kratce ? '' : q.zbroj + ' · ') + 'Slabina: ' + q.slabina;
}
