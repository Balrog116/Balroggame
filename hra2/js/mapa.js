/* Mapa Středozemě u teleportéru v Morii (okno 'mapa'). Místa a jejich polohy jsou převzaté z Hry 1; Moria je jen jedna: most, síně, Západní brána a důl mají vchody přímo v její síni (hra.js).
   Kam se dá cestovat, říká lok (klíč do LOKACE v hra.js); bez něj je místo zamčené. Na telefonu se mapa posouvá prstem,
   na počítači tažením, kolečko a tlačítka přibližují. Vzhled css/hra.css (.m3). */
import { MISTA as MISTA_L } from './mista.js';
import { S } from './stav.js';
import { P } from './postava.js';
import { dalsiMisto, PRIBEH } from './ukol.js';
import { znak } from './rozhrani.js';
import { BUILD } from './verze.js';
import { zvuk } from './zvuky.js';

const TADY = 'moria';
// x, y = díl šířky a výšky mapy; s = strana popisku (l, r, u, d); obr = má obrázek
const MISTA = [
  { id: 'moria', n: 'Moria', x: 0.5198, y: 0.3395, s: 'l', obr: true },
  { id: 'angmar', lok: 'angmar', n: 'Angmar', x: 0.4651, y: 0.1115, s: 'r', obr: true },
  { id: 'erebor', lok: 'erebor', n: 'Erebor', x: 0.6703, y: 0.2083, s: 'u', obr: true },
  { id: 'roklinka', lok: 'roklinka', n: 'Roklinka', x: 0.5092, y: 0.2409, s: 'r', obr: true },
  { id: 'temny_hvozd', lok: 'temny_hvozd', chce: 'schody', n: 'Temný hvozd', x: 0.592, y: 0.292, s: 'r', obr: true },
  { id: 'mithlond', lok: 'pristavy', n: 'Šedé přístavy', x: 0.2562, y: 0.2287, s: 'u', obr: true },
  { id: 'stary_hvozd', lok: 'stary_hvozd', chce: 'pristavy', zamek: 'Lodníci v Šedých přístavech prý vědí, kdo tu bydlí. Zeptej se jich ohněm.', n: 'Starý hvozd', x: 0.4036, y: 0.273, s: 'l', obr: true },
  { id: 'amon_hen', lok: 'amon_hen', n: 'Amon Hen', x: 0.5985, y: 0.497, s: 'l', obr: true },
  { id: 'fangorn', lok: 'fangorn', n: 'Fangorn', x: 0.5267, y: 0.4415, s: 'r', obr: true },
  { id: 'zelezny_pas', lok: 'zelezny_pas', n: 'Železný pas', x: 0.4879, y: 0.4614, s: 'l', obr: true },
  { id: 'minas_tirith', lok: 'minas_tirith', n: 'Minas Tirith', x: 0.6134, y: 0.6088, s: 'l', obr: true },
  { id: 'minas_morgul', lok: 'minas_morgul', n: 'Minas Morgul', x: 0.6566, y: 0.6333, s: 'd', obr: true },
  { id: 'cirith_ungol', lok: 'cirith_ungol', n: 'Cirith Ungol', x: 0.656, y: 0.5622, s: 'u', obr: true },
  { id: 'barad_dur', lok: 'mordor', n: 'Mordor', x: 0.7296, y: 0.57, s: 'r', obr: true }
];
// některá místa se otevřou až po poraženém bossovi (chce = klíč do P.hotovo)
const volno = m => m.lok && (!m.chce || P.hotovo[m.chce]);
let okno,
  jdi = () => {},
  vybrano = TADY,
  zoom = 1;

export function postavMapu(obal, cesta) {
  jdi = cesta;
  okno = document.createElement('div');
  okno.className = 'm3';
  okno.hidden = true;
  obal.appendChild(okno);
  okno.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const [co, arg] = b.dataset.a.split(':');
    if (co === 'zavri') return zavriMapu();
    if (co === 'jdi') {
      const m = MISTA.find(q => q.id === arg);
      zavriMapu();
      return jdi(m.lok);
    }
    zvuk('klik');
    if (co === 'zoom') return priblizit(+arg);
    vybrano = arg;
    vyber();
  });
  okno.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      priblizit(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
    },
    { passive: false }
  );
  setTimeout(() => (new Image().src = 'obrazky/mapa/stredozem.webp?v=' + BUILD), 5000); // ať se mapa u teleportéru ukáže hned
  // tažení myší (prstem posouvá sám prohlížeč)
  let drzi = null;
  okno.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.target.closest('.m3-mapa')) drzi = [e.clientX, e.clientY];
  });
  addEventListener('pointermove', e => {
    if (!drzi) return;
    const v = okno.querySelector('.m3-vyrez');
    v.scrollLeft -= e.clientX - drzi[0];
    v.scrollTop -= e.clientY - drzi[1];
    drzi = [e.clientX, e.clientY];
  });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => (drzi = null));
  addEventListener(
    'keydown',
    e => {
      if (S.okno !== 'mapa' || e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Enter', 'Space'].includes(e.code) || /^F\d+$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyF')) zavriMapu();
    },
    true
  );
}
export function otevriMapu() {
  S.okno = 'mapa';
  const [dalsi] = dalsiMisto() || [];
  vybrano = (MISTA.find(m => m.lok && m.lok === dalsi && volno(m)) || { id: TADY }).id;
  zoom = 1;
  {
    okno.innerHTML = `<div class="m3-vyrez"><div class="m3-mapa"><img src="obrazky/mapa/stredozem.webp?v=${BUILD}" alt="" draggable="false">${MISTA.map(
      m => `<button class="m3-misto m3-${m.s}${m.id === TADY ? ' m3-tady' : volno(m) ? (m.lok === dalsi ? ' m3-dal' : hotove(m) ? ' m3-hotovo' : '') : ' m3-zamek'}" style="left:${m.x * 100}%;top:${m.y * 100}%" data-a="vyber:${m.id}">
        <i${m.obr ? ` style="background-image:url(obrazky/mapa/${m.id}.webp?v=${BUILD})"` : ''}>${m.id === TADY || volno(m) ? '' : ZAMEK}</i><span>${m.n}</span></button>`
    ).join('')}</div></div>
      <header><h2>Teleporter</h2><button data-a="zoom:1.3" aria-label="Přiblížit">+</button><button data-a="zoom:0.77" aria-label="Oddálit">−</button><button data-a="zavri" aria-label="Zavřít">×</button></header>
      <div class="m3-karta"></div>`;
  }
  okno.hidden = false;
  okno.querySelector('.m3-mapa').style.setProperty('--z', 1);
  vyber();
  // začíná se nad Morií
  const v = okno.querySelector('.m3-vyrez'),
    m = MISTA.find(q => q.id === vybrano);
  v.scrollLeft = m.x * v.scrollWidth - v.clientWidth / 2;
  v.scrollTop = m.y * v.scrollHeight - v.clientHeight / 2;
  zvuk('portal');
}
export function zavriMapu() {
  S.okno = '';
  okno.hidden = true;
  zvuk('klik');
}
const hotove = m => P.hotovo[(PRIBEH.find(p => p[0] === m.lok) || [0, m.lok])[1]];
const ZAMEK = '<svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"><path d="M14 21v-6a10 10 0 0 1 20 0v6h3v21H11V21zm5 0h10v-6a5 5 0 0 0-10 0z"/></svg>';
function priblizit(kolik, x = innerWidth / 2, y = innerHeight / 2) {
  const v = okno.querySelector('.m3-vyrez'),
    z = Math.max(1, Math.min(2.4, zoom * kolik)),
    k = z / zoom,
    [sx, sy] = [v.scrollLeft + x, v.scrollTop + y];
  zoom = z;
  okno.querySelector('.m3-mapa').style.setProperty('--z', z);
  v.scrollLeft = sx * k - x;
  v.scrollTop = sy * k - y;
}
function vyber() {
  const m = MISTA.find(q => q.id === vybrano);
  okno.querySelectorAll('.m3-misto').forEach((b, i) => b.classList.toggle('je', MISTA[i] === m));
  okno.querySelector('.m3-karta').innerHTML = `<span class="m3-ik">${znak('znak-ohen')}</span><div><h3>${m.n}</h3><p>${m.id === TADY ? 'Tady jsi. Do síní, na most, k jezeru, do dolu i k mithrilu se chodí dveřmi v síni.' : volno(m) ? (hotove(m) ? 'Dobyto. Můžeš se vrátit do těžšího kola.' : MISTA_L[m.lok] ? `Úroveň nepřátel ${MISTA_L[m.lok].uroven}+ · ${MISTA_L[m.lok].siny.length} částí` : 'Portál je otevřený.') : m.zamek ? m.zamek : m.chce ? 'Portál se otevře, až svrhneš Gandalfa Šedého z hory. Začni na mostě Khazad-dûm.' : 'Portál je zatím zavřený. Tohle místo se připravuje.'}</p></div>${volno(m) ? `<button data-a="jdi:${m.id}">Přenést se</button>` : ''}`;
}
