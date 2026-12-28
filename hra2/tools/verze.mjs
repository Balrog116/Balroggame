/* Nová verze Hry 2:  node hra2/tools/verze.mjs [RRRRMMDD-HHMM]   (bez čísla vezme dnešní datum a čas)
   Zapíše BUILD do js/verze.js a do index.html dá importmapu, aby si prohlížeč po vydání stáhl nové soubory. Hry 1 se netýká. */
import fs from 'node:fs';
const cesta = s => new URL('../' + s, import.meta.url),
  d = new Date(),
  dva = n => String(n).padStart(2, '0'),
  build = process.argv[2] || `${d.getFullYear()}${dva(d.getMonth() + 1)}${dva(d.getDate())}-${dva(d.getHours())}${dva(d.getMinutes())}`;
if (!/^\d{8}-\d{4}$/.test(build)) throw new Error('Číslo verze má být RRRRMMDD-HHMM: ' + build);
const uprav = (s, f) => fs.writeFileSync(cesta(s), f(fs.readFileSync(cesta(s), 'utf8')));
uprav('js/verze.js', t => t.replace(/BUILD = '[^']*'/, `BUILD = '${build}'`));
const moduly = fs
  .readdirSync(cesta('js'), { recursive: true })
  .map(m => './js/' + m.replace(/\\/g, '/'))
  .filter(m => m.endsWith('.js'))
  .sort();
const mapa = JSON.stringify({ imports: Object.fromEntries(moduly.map(m => [m, m + '?v=' + build])) }, null, 1),
  preload = moduly.map(m => `<link rel="modulepreload" href="${m}?v=${build}">`).join('\n');
uprav('index.html', t =>
  t
    .replace(/<!--mapa-->[\s\S]*<!--\/mapa-->/, `<!--mapa-->\n<script type="importmap">\n${mapa}\n</script>\n${preload}\n<!--/mapa-->`)
    .replace(/((?:css\/hra\.css|css\/kov\.css|js\/main\.js)\?v=)[^"]*/g, '$1' + build)
);
console.log('Hra 2, verze', build, '· modulů', moduly.length);
