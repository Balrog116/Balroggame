/* Kontrola, že každý obrázek a video, které hra načítá, existuje na disku.
 * Zvuky se jen vypíšou (chybějící efekt nahradí syntetický zvuk, není to chyba).
 *
 *   node testy/soubory.js
 *
 * Hledá v kódu přes parser (acorn), takže najde i volání rozdělená na víc řádků:
 *   playVideo('jmeno', …), loadSnd('jmeno'), tabulku OBR (grafika.js) a SFX_SOUBORY (zvuk.js).
 * Cesty počítá stejně jako hra: OBR → obrazky/<hodnota>, videoCesta/zvukCesta z js/zaklad/zvuk.js.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const NM = '/opt/node-tools/node_modules/';
const acorn = require(NM + 'acorn');
const walk = require(NM + 'acorn-walk');

const REPO = path.dirname(__dirname);
const soubory = [];
(function projdi(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) projdi(p);
    else if (f.endsWith('.js')) soubory.push(p);
  }
})(path.join(REPO, 'js'));

const videa = new Set(), zvuky = new Set(), obrazky = {};
for (const f of soubory) {
  const ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 2022, sourceType: 'module' });
  walk.full(ast, n => {
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.arguments[0]) {
      const a = n.arguments[0];
      const jmeno = a.type === 'Literal' && typeof a.value === 'string' ? a.value : null;
      if (n.callee.name === 'playVideo') {
        if (jmeno) videa.add(jmeno);
        else console.log('pozor: playVideo s proměnným jménem v ' + path.relative(REPO, f) + ' (nelze ověřit)');
      }
      if (n.callee.name === 'loadSnd' && jmeno) zvuky.add(jmeno);
    }
    if (n.type === 'VariableDeclarator' && n.id.name === 'OBR' && n.init.type === 'ObjectExpression')
      for (const p of n.init.properties) obrazky[p.key.name || p.key.value] = p.value.value;
    if (n.type === 'VariableDeclarator' && n.id.name === 'SFX_SOUBORY' && n.init.type === 'ObjectExpression')
      for (const p of n.init.properties) zvuky.add(p.value.value);
  });
}

// cesty stejně jako hra (funkce videoCesta/zvukCesta načteme z modulu)
const zvukJs = fs.readFileSync(path.join(REPO, 'js/zaklad/zvuk.js'), 'utf8');
const vk = /const VIDEA_KHAZAD = new Set\((\[[^\]]*\])\)/.exec(zvukJs);
const VIDEA_KHAZAD = new Set(JSON.parse(vk[1].replace(/'/g, '"')));
const vs = /VIDEA_SPOLECNE = new Set\((\[[^\]]*\])\)/.exec(zvukJs);
const VIDEA_SPOLECNE = new Set(vs ? JSON.parse(vs[1].replace(/'/g, '"')) : []);
const videoCesta = n => 'videa/' + (VIDEA_SPOLECNE.has(n) ? 'spolecne/' : VIDEA_KHAZAD.has(n) ? 'khazad/' : 'moria/') + n;
const sh = /const SOUBOR_HUDBY = (\{[^\n]*\});/.exec(zvukJs);
const SOUBOR_HUDBY = sh ? Function('return ' + sh[1])() : {};
const zvukCesta = n =>
  'zvuky/' + (/^(hudba|prolog$)/.test(n) ? 'hudba/' : 'efekty/') + decodeURIComponent(SOUBOR_HUDBY[n] || n);
const existuje = (zaklad, pripony) => pripony.some(p => fs.existsSync(path.join(REPO, zaklad + '.' + p)));

let chyb = 0;
for (const [k, v] of Object.entries(obrazky))
  if (!fs.existsSync(path.join(REPO, 'obrazky', v))) { console.log('CHYBÍ obrázek', k, '→ obrazky/' + v); chyb++; }
for (const v of videa)
  if (!existuje(videoCesta(v), ['mp4', 'webm'])) { console.log('CHYBÍ video', v, '→', videoCesta(v) + '.mp4'); chyb++; }
const web = fs.readFileSync(path.join(REPO, 'js/zaklad/obrazky-web.js'), 'utf8');
for (const m of web.matchAll(/['"]([^'"]+)\.(png|jpe?g)['"]\s*:/gi))
  if (!fs.existsSync(path.join(REPO, 'obrazky/web', m[1] + '.webp'))) { console.log('CHYBÍ WebP', 'obrazky/web/' + m[1] + '.webp'); chyb++; }
const chybiZvuky = [...zvuky].filter(z => !existuje(zvukCesta(z), ['mp3', 'ogg', 'wav', 'm4a']));
console.log(`obrázků ${Object.keys(obrazky).length}, videí ${videa.size}, zvuků ${zvuky.size} (zatím nenahráno ${chybiZvuky.length}: ${chybiZvuky.join(', ')})`);
console.log(chyb ? 'VÝSLEDEK: CHYBA' : 'VÝSLEDEK: OK');
process.exit(chyb ? 1 : 0);
