/* Service worker Hry 2 (jen složka hra2): rychlé druhé spuštění a hra bez signálu. Hra 1 má svůj v kořeni.
   Soubory s ?v=BUILD z cache (adresa se s verzí mění), stránka nejdřív ze sítě. */
const C = 'hra2-soubory';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  const b = e.data && e.data.build;
  if (!b) return;
  const stary = r => ![null, b].includes(new URL(r.url).searchParams.get('v'));
  e.waitUntil(caches.open(C).then(c => c.keys().then(ks => Promise.all(ks.filter(stary).map(r => c.delete(r))))));
});
const uloz = (req, res) => {
  if (res.status === 200 && res.type === 'basic') {
    const kopie = res.clone();
    caches.open(C).then(c => c.put(req, kopie));
  }
  return res;
};
self.addEventListener('fetch', e => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !req.url.startsWith(self.registration.scope)) return;
  const sit = () => fetch(req).then(res => uloz(req, res));
  e.respondWith(url.searchParams.has('v') ? caches.match(req).then(r => r || sit()) : sit().catch(() => caches.match(req).then(r => r || Response.error())));
});
