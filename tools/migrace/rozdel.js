/* Jednorázový migrační nástroj: rozdělí původní jednosouborový index.html na ES moduly.
 *
 *  node tools/migrace/rozdel.js <puvodni index.html> <cilova slozka repozitare>
 *
 * Postup:
 *  1. JS z <script> se naparsuje (acorn) a provede se analýza rozsahů (eslint-scope).
 *  2. Každá deklarace nejvyšší úrovně se přiřadí modulu podle tools/migrace/moduly.json.
 *  3. Proměnné `let`/`var`, které používá víc modulů, se přesunou do sdíleného stavu S
 *     (js/zaklad/stav.js) a všechny odkazy se přepíšou na S.jmeno.
 *  4. Konstanty a funkce, které používají jiné moduly, se exportují a v uživatelích importují.
 *  5. Vznikne index.html (kostra + importmapa s ?v=BUILD), css/hra.css a js/**.
 * Logika kódu se nemění – jen se přesouvá a přejmenovávají se odkazy.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const NM = '/opt/node-tools/node_modules/';
const acorn = require(NM + 'acorn');
const escope = require(NM + 'eslint-scope');
const estraverse = require(NM + 'estraverse');

const [, , VSTUP, CIL] = process.argv;
const CFGM = JSON.parse(fs.readFileSync(path.join(__dirname, 'moduly.json'), 'utf8'));
const html = fs.readFileSync(VSTUP, 'utf8');
const sA = html.indexOf('<script>') + 8, sB = html.lastIndexOf('</script>');
const src = html.slice(sA, sB);
const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script', ranges: true, locations: true });
const sm = escope.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' });
const gs = sm.globalScope;

/* ---------- 1. přiřazení uzlů modulům ---------- */
const rozsahy = CFGM.rozsahy;
const naRadku = {};
const uzelMod = new Map();
const jmenaUzlu = n => n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration' ? [n.id.name]
  : n.type === 'VariableDeclaration' ? n.declarations.map(d => d.id.name) : [];
for (const n of ast.body) {
  const L = n.loc.start.line;
  const idx = naRadku[L] = (naRadku[L] === undefined ? 0 : naRadku[L] + 1);
  let m = null;
  for (const [od, mod] of rozsahy) if (od <= L) m = mod;
  const j = jmenaUzlu(n);
  const pr = CFGM.prepisy;
  if (pr['L' + L + '#' + idx]) m = pr['L' + L + '#' + idx];
  for (const x of j) if (pr[x]) m = pr[x];
  uzelMod.set(n, m);
}
const top = ast.body;
const modUzluPos = pos => { // modul podle pozice v kódu
  let lo = 0, hi = top.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; const n = top[mid]; if (pos < n.start) hi = mid - 1; else if (pos >= n.end) lo = mid + 1; else return uzelMod.get(n); }
  throw new Error('pozice mimo uzly ' + pos);
};

/* ---------- 2. proměnné nejvyšší úrovně ---------- */
const promenne = new Map(); // jméno -> info
for (const v of gs.variables) {
  const def = v.defs[0];
  if (!def) continue;
  const node = def.type === 'Variable' ? def.parent : def.node;
  const home = modUzluPos(node.start);
  const druh = def.type === 'FunctionName' ? 'function' : def.type === 'ClassName' ? 'class' : def.parent.kind;
  const info = { jmeno: v.name, home, druh, refs: v.references, cizi: new Set(), zapisCizi: false, zapis: false };
  for (const r of v.references) {
    const m = modUzluPos(r.identifier.start);
    if (r.isWrite() && !(r.init && r.identifier === (def.name))) info.zapis = true;
    if (m !== home) { info.cizi.add(m); if (r.isWrite()) info.zapisCizi = true; }
  }
  promenne.set(v.name, info);
}
const sdilene = new Set();
for (const [j, i] of promenne) {
  const promenliva = i.druh === 'let' || i.druh === 'var' || ((i.druh === 'function' || i.druh === 'class') && i.zapis);
  if (promenliva && (i.cizi.size || CFGM.vynutit_sdilene.includes(j))) sdilene.add(j);
  if (i.druh === 'const' && i.zapis) throw new Error('zápis do const ' + j);
}
const exporty = new Set();
for (const [j, i] of promenne) if (!sdilene.has(j) && (i.cizi.size || CFGM.vynutit_export.includes(j))) exporty.add(j);

/* ---------- 3. úpravy textu ---------- */
const rodic = new Map();
estraverse.traverse(ast, { enter(n, p) { rodic.set(n, p); }, fallback: 'iteration' });
const upravy = []; // [start, end, text]
for (const j of sdilene) {
  const i = promenne.get(j);
  for (const r of i.refs) {
    const id = r.identifier;
    const p = rodic.get(id);
    if (p && p.type === 'VariableDeclarator' && p.id === id) continue; // deklarace – řeší se zvlášť
    if (p && p.type === 'Property' && p.shorthand && p.value === id) upravy.push([p.start, p.end, j + ':S.' + j]);
    else upravy.push([id.start, id.end, 'S.' + j]);
  }
}
upravy.sort((a, b) => a[0] - b[0]);
const text = (a, b) => { // text úseku s aplikovanými úpravami
  let out = '', pos = a;
  for (const u of upravy) {
    if (u[0] < a || u[1] > b) continue;
    if (u[0] < pos) continue;
    out += src.slice(pos, u[0]) + u[2]; pos = u[1];
  }
  return out + src.slice(pos, b);
};
const textUzlu = n => {
  if (n.type === 'VariableDeclaration' && n.declarations.some(d => sdilene.has(d.id.name))) {
    const casti = []; let skup = [];
    const vyprazdni = () => { if (skup.length) { casti.push(n.kind + ' ' + skup.join(',') + ';'); skup = []; } };
    for (const d of n.declarations) {
      const ini = d.init ? text(d.init.start, d.init.end) : 'undefined';
      if (sdilene.has(d.id.name)) { vyprazdni(); casti.push('S.' + d.id.name + '=' + ini + ';'); }
      else skup.push(d.id.name + (d.init ? '=' + ini : ''));
    }
    vyprazdni();
    return casti.join('');
  }
  if (n.type === 'FunctionDeclaration' && sdilene.has(n.id.name)) {
    const f = text(n.start, n.end);
    return 'S.' + n.id.name + '=' + f + ';';
  }
  let t = text(n.start, n.end);
  const j = jmenaUzlu(n);
  if (j.some(x => exporty.has(x))) t = 'export ' + t;
  return t;
};

/* ---------- 4. sestavení modulů ---------- */
const moduly = new Map();
let predchozi = 0;
for (const n of top) {
  const m = uzelMod.get(n);
  if (!moduly.has(m)) moduly.set(m, { kod: [], importy: new Map(), stav: false });
  const mezera = src.slice(predchozi, n.start).replace(/^[ \t]*\n/, '');
  const komentar = mezera.trim() ? mezera.replace(/\s+$/, '') + '\n' : '';
  moduly.get(m).kod.push(komentar + textUzlu(n));
  predchozi = n.end;
}
for (const [j, i] of promenne) {
  for (const r of i.refs) {
    const m = modUzluPos(r.identifier.start);
    if (sdilene.has(j)) { moduly.get(m).stav = true; continue; }
    if (m === i.home) continue;
    const M = moduly.get(m);
    if (!M.importy.has(i.home)) M.importy.set(i.home, new Set());
    M.importy.get(i.home).add(j);
  }
}
const STAV = 'zaklad/stav.js';
const rel = (z, k) => { let r = path.posix.relative(path.posix.dirname(z), k); if (!r.startsWith('.')) r = './' + r; return r; };
const POPIS = JSON.parse(fs.readFileSync(path.join(__dirname, 'popisy.json'), 'utf8'));
const vystup = {};
for (const [m, M] of moduly) {
  const hl = [];
  hl.push('/* ' + (POPIS[m] || m) + ' */');
  if (M.stav) hl.push(`import { S } from '${rel(m, STAV)}';`);
  for (const [z, jm] of [...M.importy].sort((a, b) => a[0].localeCompare(b[0])))
    hl.push(`import { ${[...jm].sort().join(', ')} } from '${rel(m, z)}';`);
  vystup[m] = hl.join('\n') + '\n\n' + M.kod.join('\n') + '\n';
}
vystup[STAV] = `/* ${POPIS[STAV]} */\nexport const S = { __stav: true };\n`;

/* main.js: importuje všechny moduly v původním pořadí (kvůli pořadí spuštění) */
const poradi = [];
for (const n of top) { const m = uzelMod.get(n); if (!poradi.includes(m)) poradi.push(m); }
{
  const M = moduly.get('main.js');
  const imp = poradi.filter(m => m !== 'main.js').map(m => `import '${rel('main.js', m)}';`);
  vystup['main.js'] = vystup['main.js'].replace(/\n\n/, '\n' + imp.join('\n') + '\n\n');
}

for (const [m, t] of Object.entries(vystup)) {
  const f = path.join(CIL, 'js', m);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, t);
}

/* ---------- 5. CSS a index.html ---------- */
const css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'));
fs.mkdirSync(path.join(CIL, 'css'), { recursive: true });
fs.writeFileSync(path.join(CIL, 'css', 'hra.css'), css.trim() + '\n');
const hlava = html.slice(0, html.indexOf('<style>'));
const telo = html.slice(html.indexOf('</style>') + 8, html.indexOf('<script>'));
const kostra = hlava + '<link rel="stylesheet" href="css/hra.css?v=@BUILD@">\n<meta name="build" content="@BUILD@">\n<!--IMPORTMAP-->\n' + telo.replace('</head>', '</head>') +
  '<script type="module" src="js/main.js?v=@BUILD@"></script>\n</body></html>\n';
fs.writeFileSync(path.join(CIL, 'index.html'), kostra);

/* statistika */
console.log('modulů', Object.keys(vystup).length, 'sdílených proměnných', sdilene.size, 'exportů', exporty.size);
fs.writeFileSync('/tmp/r/sdilene.txt', [...sdilene].join('\n'));
