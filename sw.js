/* Service worker hry Balrog: rychlé druhé spuštění a hra i bez signálu (bez žebříčku a účtu).
   - soubory s ?v=BUILD (moduly, styly) – z cache, verze je v adrese, takže se nemění
   - stránka (index.html) – vždy nejdřív ze sítě, z cache jen offline
   - obrázky a zvuky – z cache hned; starší než den se na pozadí obnoví (stale-while-revalidate)
   - videa, server (Supabase), dotazy s ?c= nebo cache: 'no-store' (kontrola nové verze) – jen síť
   Stará verze modulů se smaže, když stránka pošle své BUILD (js/zaklad/offline.js). */
const CV = 'balrog-v', // verzované soubory
  CR = 'balrog-r', // ostatní (stránka, obrázky, zvuky)
  DEN = 24 * 3600 * 1000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('message', e => {
  const b = e.data && e.data.build;
  if (!b) return;
  e.waitUntil(
    caches.open(CV).then(c =>
      c.keys().then(ks =>
        Promise.all(ks.filter(r => new URL(r.url).searchParams.get('v') !== b).map(r => c.delete(r)))
      )
    )
  );
});

const ulozit = (jmeno, req, res) => {
  if (res && res.ok && res.status === 200 && res.type === 'basic') {
    const kopie = res.clone();
    caches.open(jmeno).then(c => c.put(req, kopie));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.cache === 'no-store' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.searchParams.has('c') || /\.(mp4|webm|mov)$/i.test(url.pathname)) return;
  if (url.searchParams.has('v')) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => ulozit(CV, req, res))));
    return;
  }
  if (req.mode === 'navigate' || /\.(html|json|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(req)
        .then(res => ulozit(CR, req, res))
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(r => {
      // čerstvá kopie (méně než den stará) se bere rovnou bez sítě – šetří data a baterii; starší se obnoví na pozadí
      const d = r && Date.parse(r.headers.get('date') || '');
      if (r && d && Date.now() - d < DEN) return r;
      const sit = fetch(req)
        .then(res => ulozit(CR, req, res))
        .catch(() => r);
      if (r) e.waitUntil(sit.then(() => {}));
      return r || sit;
    })
  );
});
