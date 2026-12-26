// Místní spuštění hry (index.html nejde otevřít dvojklikem, ES moduly potřebují http). Pouští ho „SPUSTIT HRU.bat“.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  { exec } = require('child_process');
const KOREN = path.resolve(__dirname, '..'),
  PORT = 8137,
  ADRESA = `http://localhost:${PORT}/`;
const TYPY = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary'
};
const otevri = () => process.argv.includes('--bez-prohlizece') || exec(`start "" "${ADRESA}"`);
const server = http.createServer((q, s) => {
  const konec = kod => (s.writeHead(kod), s.end());
  let u;
  try {
    u = decodeURIComponent(q.url.split('?')[0]);
  } catch (e) {
    return konec(400);
  }
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(KOREN, u);
  // sw.js schválně ne: offline kopie by po úpravách ukazovala starou hru
  if (!f.startsWith(KOREN + path.sep) || u === '/sw.js' || u.includes('/.')) return konec(404);
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) return konec(404);
    const h = { 'content-type': TYPY[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    const r = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); // přetáčení videa a zvuku
    const od = r ? +r[1] : 0,
      po = r && r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
    if (r && od > po) return konec(416);
    if (r) h['content-range'] = `bytes ${od}-${po}/${st.size}`;
    h['content-length'] = po - od + 1;
    s.writeHead(r ? 206 : 200, h);
    if (!st.size || q.method === 'HEAD') return s.end();
    fs.createReadStream(f, { start: od, end: po }).on('error', () => s.destroy()).pipe(s);
  });
});
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log('Hra uz bezi, jen otevru prohlizec.');
  otevri();
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Hra bezi na ${ADRESA}\n  Tohle okno nech otevrene. Az dohrajes, zavri ho.\n`);
  otevri();
});