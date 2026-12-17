/* Angmar – data jednání pro editor (js/angmar/editor.js): převod souřadnic, převzetí a výchozí stav. */
import { cislo } from '../erebor/level-mapy.js';
import { AKTY } from './data.js';
import { A, akt, sirkaSvetaPx } from './angmar.js';

/* ---- data pro editor (js/angmar/editor.js) ---- */
const VYCHOZI = JSON.stringify(AKTY.map(({ pl, braz, vlny }) => ({ pl, braz, vlny })));
export const angAkty = () => AKTY;
export const angAktIndex = () => Math.min(A.akt | 0, AKTY.length - 1);
// jen upravitelná data (pro uložení)
export const angData = () => ({ akty: AKTY.map(({ pl, braz, vlny }) => ({ pl, braz, vlny })) });
// převod: pixely světa ↔ procenta malby (x % šířky světa, y % výšky malby) aktuálního jednání
export function angNaProcenta(xpx, ypx, h) {
  const a = akt();
  return [(xpx / sirkaSvetaPx(h)) * 100, ((ypx / h - a.dy) * 100) / a.sc];
}
export function angNaPx(u, y, h) {
  const a = akt();
  return [(u / 100) * sirkaSvetaPx(h), ((y * a.sc) / 100 + a.dy) * h];
}
// převzetí dat (ze serveru / vrácení výchozích): každé jednání zvlášť, neplatné položky se vynechají
export function angMapa(d) {
  if (!d || !Array.isArray(d.akty)) return;
  d.akty.slice(0, AKTY.length).forEach((x, i) => {
    if (!x || typeof x !== 'object') return;
    const pole = (q, n, m, min, max) =>
      Array.isArray(q)
        ? q
            .filter(r => Array.isArray(r) && r.length >= n && r.length <= m)
            .map(r => r.map(v => cislo(v, min, max)))
            .filter(r => r.every(v => v !== null))
        : null;
    const pl = pole(x.pl, 3, 4, -20, 200),
      braz = pole(x.braz, 2, 2, -20, 200),
      vlny = pole(x.vlny, 2, 4, 0, 100);
    if (pl && pl.length) AKTY[i].pl = pl.map(r => (r[0] <= r[1] ? r : [r[1], r[0], ...r.slice(2).reverse()]));
    if (braz) AKTY[i].braz = braz;
    if (vlny && vlny.length) AKTY[i].vlny = vlny.slice(0, 20).map(r => r.map(v => Math.round(v)));
  });
}
export const angVychozi = () => angMapa({ akty: JSON.parse(VYCHOZI) });
