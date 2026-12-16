/* Diagnostika výkonu na telefonu: adresa s ?diag=ohen,aura,balrog vypne části kreslení postavy, aby šlo
   na skutečném zařízení změřit (Nastavení → Zobrazit FPS), co brzdí. Bez parametru nic nemění. */
const p = typeof location !== 'undefined' ? (location.search.match(/[?&]diag=([^&]*)/) || [])[1] : null;
export const DIAG = new Set((p || '').split(',').filter(Boolean));
// skutečná frekvence requestAnimationFrame (kolik snímků prohlížeč nabízí – iOS v úsporném režimu baterie jen 30)
export const RAF = { hz: 60, p: 0 };
export function rafTik(now) {
  if (RAF.p && now > RAF.p) RAF.hz += (1000 / (now - RAF.p) - RAF.hz) * 0.05;
  RAF.p = now;
}
