/* Vytvoří zmenšené WebP verze obrázků hry (volá ho tools/novy_build.py, ručně: node tools/obrazky.js).
 *
 * Zdroj: obrazky/{spolecne,balrog,moria,khazad}/*.png|jpg (sem nahrávej originály jako dosud).
 * Výstup: obrazky/web/<podsložka>/<jméno>.webp + js/zaklad/obrazky-web.js (seznam převedených souborů
 * s otiskem zdroje). Hra načte WebP, pokud k obrázku existuje a sedí otisk; jinak původní soubor.
 * Převádí se jen to, co se změnilo. Rozměry zůstávají stejné, průhlednost (alfa) se zachová bezeztrátově.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let sharp;
for (const p of ['sharp', '/opt/npm-tools/node_modules/sharp']) {
  try { sharp = require(p); break; } catch (e) {}
}
if (!sharp) { console.log('obrazky.js: knihovna sharp není k dispozici – WebP se nepřevádí (hra použije originály)'); process.exit(0); }

const REPO = path.dirname(__dirname);
const SLOZKY = ['spolecne', 'balrog', 'moria', 'khazad'];
const MANIFEST = path.join(REPO, 'js', 'zaklad', 'obrazky-web.js');

const CACHE = path.join(REPO, 'obrazky', 'web', 'otisky.json'); // otisky všech převedených zdrojů
let stary = {};
try { stary = JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch (e) {}
try {
  const t = fs.readFileSync(MANIFEST, 'utf8');
  for (const m of t.matchAll(/['"]([^'"]+\.(?:png|jpe?g))['"]\s*:\s*['"]([0-9a-f]+)['"]/gi)) stary[m[1]] = m[2];
} catch (e) {}

async function psnr(a, b) {
  const A = await sharp(a).ensureAlpha().raw().toBuffer(), B = await sharp(b).ensureAlpha().raw().toBuffer();
  let se = 0, n = 0;
  for (let i = 0; i < A.length; i += 4) {
    if (A[i + 3] <= 16) continue; // průhledné pixely nevidíš
    for (let c = 0; c < 3; c++) { const d = A[i + c] - B[i + c]; se += d * d; n++; }
  }
  return n && se ? 10 * Math.log10((255 * 255) / (se / n)) : 99;
}

(async () => {
  const novy = {}, otisky = {};
  let prevedeno = 0, puv = 0, nov = 0;
  for (const sl of SLOZKY) {
    const d = path.join(REPO, 'obrazky', sl);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).sort()) {
      if (!/\.(png|jpe?g)$/i.test(f)) continue;
      const zdroj = path.join(d, f), rel = sl + '/' + f;
      const data = fs.readFileSync(zdroj);
      const otisk = crypto.createHash('sha1').update(data).digest('hex').slice(0, 12);
      const cil = path.join(REPO, 'obrazky', 'web', sl, f.replace(/\.(png|jpe?g)$/i, '.webp'));
      if (stary[rel] === otisk + ':vetsi') { otisky[rel] = stary[rel]; puv += data.length; nov += data.length; continue; } // WebP by nebyl menší
      if (!(stary[rel] === otisk && fs.existsSync(cil))) {
        fs.mkdirSync(path.dirname(cil), { recursive: true });
        // zkouší kvalitu od nejúspornější; bere první, která drží věrnost barev aspoň 34 dB (okem nerozeznatelné)
        const meta = await sharp(data).metadata();
        const volby = meta.hasAlpha
          ? [{ quality: 90 }, { quality: 96 }, { nearLossless: true, quality: 80 }]
          : [{ quality: 84 }, { quality: 92 }];
        let vysl = null;
        for (const v of volby) {
          const buf = await sharp(data).webp({ ...v, alphaQuality: 100, effort: 6, smartSubsample: true }).toBuffer();
          const db = await psnr(data, buf);
          vysl = buf;
          if (db >= 34) break;
        }
        fs.writeFileSync(cil, vysl);
        prevedeno++;
      }
      const vel = fs.statSync(cil).size;
      // WebP použít, jen když je opravdu menší; jinak ho smazat a zapamatovat si to
      if (vel < data.length * 0.95) { novy[rel] = otisk; otisky[rel] = otisk; }
      else { fs.unlinkSync(cil); otisky[rel] = otisk + ':vetsi'; }
      puv += data.length; nov += Math.min(vel, data.length);
    }
  }
  // smazat WebP, ke kterým už není zdroj
  const web = path.join(REPO, 'obrazky', 'web');
  if (fs.existsSync(web))
    for (const sl of fs.readdirSync(web))
      for (const f of fs.statSync(path.join(web, sl)).isDirectory() ? fs.readdirSync(path.join(web, sl)) : []) {
        const ma = ['.png', '.jpg', '.jpeg'].some(x => fs.existsSync(path.join(REPO, 'obrazky', sl, f.replace(/\.webp$/, x))));
        if (!ma) fs.unlinkSync(path.join(web, sl, f));
      }
  const txt = '/* Vygenerováno nástrojem tools/obrazky.js – neupravuj ručně.\n' +
    ' * Obrázky, které mají menší WebP verzi v obrazky/web/ (klíč = cesta zdroje, hodnota = otisk zdroje). */\n' +
    'export const OBR_WEB = ' + JSON.stringify(novy, null, 1) + ';\n';
  fs.writeFileSync(MANIFEST, txt);
  fs.writeFileSync(CACHE, JSON.stringify(otisky, null, 1) + '\n');
  console.log(`obrázky: převedeno ${prevedeno}, WebP pro ${Object.keys(novy).length}, celkem ${(puv / 1048576).toFixed(1)} MB → ${(nov / 1048576).toFixed(1)} MB`);
})();
